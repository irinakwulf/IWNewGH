"use strict";

// The tutorial server: one route, GET /hello, answered with the 11-byte plain-text
// body "Hello world". Construction and activation are separate on purpose --
// createHelloServer() builds an http.Server without binding anything and only the
// require.main branch listens -- so importing this module has no side effect, reads
// no environment variable and binds no port, while the test suite drives the very
// same routing code over a real socket on an operating-system assigned port.

const http = require("node:http");

// The loopback address is this program's entire reachability control, so it is a
// constant rather than an environment value: nothing a caller can set widens it.
const HOST = "127.0.0.1";
const DEFAULT_PORT = 3000;
const HELLO_PATH = "/hello";
const CONTENT_TYPE = "text/plain; charset=utf-8";
const BODY_HELLO = "Hello world";
const BODY_METHOD = "Method Not Allowed";
const BODY_NOT_FOUND = "Not Found";
const FAILED_PREFIX = "Hello server failed to start: ";

/**
 * Writes one plain-text response.
 *
 * Every response goes through here so the three statuses cannot drift apart in
 * framing: Content-Type is always this one value, and Content-Length is measured
 * with Buffer.byteLength on the same string that is written, which makes the
 * 11/18/9 byte counts part of the contract rather than an artefact of transfer
 * encoding. Content-Length is always set explicitly, never left chunked.
 *
 * @param {import("node:http").ServerResponse} res the response to write.
 * @param {number} status the HTTP status code.
 * @param {string} body the exact body bytes, as text.
 * @param {Record<string, string>} [extraHeaders] headers this response adds, such
 *   as the Allow header of a 405.
 */
function send(res, status, body, extraHeaders) {
  const headers = {
    "Content-Type": CONTENT_TYPE,
    "Content-Length": Buffer.byteLength(body),
  };
  if (extraHeaders !== undefined) {
    Object.assign(headers, extraHeaders);
  }
  res.writeHead(status, headers);
  res.end(body);
}

/**
 * The pathname of a request target, or null when the target cannot be parsed.
 *
 * Resolving through the WHATWG URL parser drops the query string before the
 * comparison, so "/hello?x=1" matches, and normalises dot segments, so
 * "/hello/../hello" matches too. Returning null instead of throwing means an
 * unparsable target is answered rather than crashing the listener.
 *
 * @param {string | undefined} url the raw req.url.
 * @returns {string | null} the pathname, or null.
 */
function pathnameOf(url) {
  try {
    return new URL(url, "http://" + HOST).pathname;
  } catch {
    return null;
  }
}

/**
 * Builds the tutorial server without binding it.
 *
 * The listener decides path first and method second, so a wrong method on any
 * other path is a 404 and only a non-GET on the exact /hello pathname produces a
 * 405. The comparison is exact and case-sensitive with no trailing-slash
 * tolerance: "/", "/nope", "/hello/", "/hello/world" and "/HELLO" are all 404.
 * Only req.method and req.url are read -- no header, body, cookie or query value.
 *
 * @returns {import("node:http").Server} a constructed, not yet listening server.
 */
function createHelloServer() {
  return http.createServer((req, res) => {
    if (pathnameOf(req.url) !== HELLO_PATH) {
      send(res, 404, BODY_NOT_FOUND);
      return;
    }
    if (req.method !== "GET") {
      send(res, 405, BODY_METHOD, { Allow: "GET" });
      return;
    }
    send(res, 200, BODY_HELLO);
  });
}

/**
 * The port to bind.
 *
 * PORT holds the TCP port: unset or empty means the default, "0" asks the
 * operating system for a free port, and a plain decimal digit string is accepted
 * when the integer it names lies in 0-65535. The string form is judged before any
 * conversion, so any other value -- including one Number() would happily coerce,
 * such as "0x1F90", "1e3", " 3000", " ", "+3000", "0b11" or "-0" -- throws,
 * making a malformed PORT a startup failure rather than a silent fallback to a
 * port the operator did not ask for.
 *
 * @returns {number} the port to bind.
 * @throws {Error} when PORT is set to anything but a decimal integer in 0-65535.
 */
function portFromEnvironment() {
  const raw = process.env.PORT;
  if (raw === undefined || raw === "") {
    return DEFAULT_PORT;
  }
  // Only plain decimal digits name a port. Number() on its own is too permissive:
  // it reads hex, binary, exponent, signed and whitespace-padded forms as well, so
  // the accepted domain is decided on the text before any conversion happens.
  const port = /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be an integer between 0 and 65535, got "${raw}"`);
  }
  return port;
}

/**
 * Reports a startup failure as exactly one stderr line and exits non-zero.
 *
 * @param {string} reason what went wrong, appended to the one fixed prefix.
 */
function fail(reason) {
  console.error(FAILED_PREFIX + reason);
  process.exit(1);
}

// The only branch that reads PORT, binds a socket or writes to stdout. Binding
// failures -- a port already in use, an unusable address -- arrive as an "error"
// event rather than a throw, so both paths report through fail() and exit 1.
if (require.main === module) {
  const server = createHelloServer();
  server.on("error", (error) => fail(error.message));
  try {
    server.listen(portFromEnvironment(), HOST, () => {
      // The bound address, not the requested port: PORT=0 announces the port the
      // operating system actually assigned.
      console.log(`Hello server listening on http://${HOST}:${server.address().port}`);
    });
  } catch (error) {
    fail(error.message);
  }
}

module.exports = { createHelloServer };
