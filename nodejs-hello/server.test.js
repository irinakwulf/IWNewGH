"use strict";

// The acceptance suite for the tutorial server, run by Node.js's own test runner
// with no dependency of any kind. Every case imports the shipped
// createHelloServer(), binds it on a loopback port the operating system assigns,
// and drives it with the global fetch client over a genuine TCP connection, so
// what is asserted is the status line, the headers and the body bytes as an HTTP
// client sees them rather than what a handler function returns.
//
// Port 0 keeps the suite hermetic: five cases, five servers, five assigned ports,
// no shared state, and no dependence on the default port 3000 that a developer may
// already be using. Requiring ./server.js has no side effect -- only its
// require.main branch listens -- so no case reads an environment variable.

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createHelloServer } = require("./server.js");

/**
 * Starts a server on a loopback port the operating system assigns.
 *
 * @param {import("node:http").Server} server the server to bind.
 * @returns {Promise<import("node:http").Server>} the same server, listening.
 */
function listen(server) {
  return new Promise((resolve, reject) => {
    server.once("listening", () => resolve(server));
    server.once("error", reject);
    server.listen(0, "127.0.0.1");
  });
}

/**
 * Shuts a listening server down and settles once it has stopped accepting.
 *
 * Every case closes its own server in a finally block, so a failing assertion
 * cannot leave a socket listening behind for the rest of the run.
 *
 * @param {import("node:http").Server} server the server to close.
 * @returns {Promise<void>} settles when the server is closed.
 */
function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

/**
 * Issues one real HTTP request against a listening server.
 *
 * The URL is built from the port this server was actually given, and the request
 * is made with the global fetch client, so it reaches the routing code that ships
 * over a socket. No case calls the request listener directly.
 *
 * @param {import("node:http").Server} server the listening server to call.
 * @param {string} pathname the request target, query string included.
 * @param {string} [method] the HTTP method.
 * @returns {Promise<Response>} the client's response.
 */
function request(server, pathname, method = "GET") {
  return fetch(`http://127.0.0.1:${server.address().port}${pathname}`, { method });
}

// Each case reads the body before its first assertion: a consumed response lets
// close() settle immediately instead of waiting out the keep-alive timeout of a
// socket the client still holds, so a failing assertion fails fast.

test("GET /hello answers 200 with the exact greeting and an 11-byte body", async () => {
  const server = await listen(createHelloServer());
  try {
    const response = await request(server, "/hello");
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal(body, "Hello world");
    assert.equal(Buffer.byteLength(body), 11);
  } finally {
    await close(server);
  }
});

test("POST /hello answers 405 with Allow: GET and the method body", async () => {
  const server = await listen(createHelloServer());
  try {
    const response = await request(server, "/hello", "POST");
    const body = await response.text();

    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET");
    assert.equal(body, "Method Not Allowed");
  } finally {
    await close(server);
  }
});

test("GET /nope answers 404 with Not Found", async () => {
  const server = await listen(createHelloServer());
  try {
    const response = await request(server, "/nope");
    const body = await response.text();

    assert.equal(response.status, 404);
    assert.equal(body, "Not Found");
  } finally {
    await close(server);
  }
});

test("GET /hello/ answers 404 because the trailing slash is not the path", async () => {
  const server = await listen(createHelloServer());
  try {
    const response = await request(server, "/hello/");
    const body = await response.text();

    assert.equal(response.status, 404);
    assert.equal(body, "Not Found");
  } finally {
    await close(server);
  }
});

test("GET /hello?x=1 answers 200 because the query string is ignored", async () => {
  const server = await listen(createHelloServer());
  try {
    const response = await request(server, "/hello?x=1");
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.equal(body, "Hello world");
  } finally {
    await close(server);
  }
});
