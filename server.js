'use strict';

const http = require('http');

const DEFAULT_PORT = 3000;
const MIN_PORT = 1024;
const MAX_PORT = 65535;
const HELLO_PATH = '/hello';
const CONTENT_TYPE = 'text/plain';
const HELLO_BODY = 'Hello world';
const NOT_FOUND_BODY = 'Not Found';

let shuttingDown = false;

function resolvePort(rawPort) {
  const trimmed = rawPort === undefined ? '' : rawPort.trim();

  if (trimmed === '') {
    return DEFAULT_PORT;
  }

  if (!/^[0-9]+$/.test(trimmed)) {
    console.error(
      `Error: invalid PORT "${rawPort}". PORT must be an integer between ` +
        `${MIN_PORT} and ${MAX_PORT}.`
    );
    return null;
  }

  const port = Number(trimmed);

  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    console.error(
      `Error: PORT ${port} is out of range. Choose an integer between ${MIN_PORT} and ` +
        `${MAX_PORT}; ports below ${MIN_PORT} are privileged and require elevated ` +
        'system configuration.'
    );
    return null;
  }

  return port;
}

function logRequest(req) {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
}

function sendPlainText(res, statusCode, body) {
  res.writeHead(statusCode, { 'Content-Type': CONTENT_TYPE });
  res.end(body);
}

function handleHello(req, res) {
  sendPlainText(res, 200, HELLO_BODY);
}

function handleNotFound(req, res) {
  sendPlainText(res, 404, NOT_FOUND_BODY);
}

function routeRequest(req, res) {
  // Splitting the target on '?' keeps matching a plain string comparison: no
  // percent-decoding is done and no request target form can make it throw.
  const path = req.url.split('?')[0];

  if (req.method === 'GET' && path === HELLO_PATH) {
    return handleHello(req, res);
  }

  return handleNotFound(req, res);
}

function handleRequest(req, res) {
  logRequest(req);
  routeRequest(req, res);
}

function handleServerError(error, port) {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Error: port ${port} is already in use. Stop the process using it, or choose a free ` +
        'port and start the server with PORT=<another port>.'
    );
  } else {
    const detail = error.code || error.message;
    console.error(`Error: failed to start the server on port ${port} (${detail}).`);
  }

  process.exitCode = 1;
}

function shutdown(server) {
  // The guard makes shutdown one-shot: a second SIGINT can neither log a second line
  // nor race a second close() against the first.
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log('Server shutting down');

  // close() is the whole drain: it refuses new connections and lets open ones finish.
  // closeIdleConnections() and closeAllConnections() are not used because both arrived
  // in Node v18.2.0, above the >=18.0.0 floor this server supports.
  server.close((closeError) => {
    if (closeError) {
      return;
    }
    // Setting the status rather than calling process.exit() lets buffered stdout
    // flush before the event loop empties.
    if (process.exitCode === undefined) {
      process.exitCode = 0;
    }
  });
}

function startServer(port) {
  const server = http.createServer(handleRequest);
  let bound = false;

  // A bind failure is emitted asynchronously on 'error' and never through listen(),
  // so the listener is attached before the socket is bound.
  server.on('error', (error) => {
    if (!bound) {
      handleServerError(error, port);
    }
  });
  process.on('SIGINT', () => shutdown(server));

  server.listen(port, () => {
    bound = true;
    console.log(`Server listening on port ${port}`);
  });

  return server;
}

function main() {
  process.stdout.on('error', () => {});
  process.stderr.on('error', () => {});

  const port = resolvePort(process.env.PORT);

  if (port === null) {
    process.exitCode = 1;
    return;
  }

  startServer(port);
}

main();
