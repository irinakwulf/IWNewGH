# Node.js Hello World HTTP Server

## Project purpose

A minimal Node.js HTTP server built directly on the built-in `http` module, with no
dependencies of any kind: no framework, no middleware, no routing library, no build step. It
is a teaching reference for `http.createServer()`, for matching a request against a route
and for a clean process lifecycle, and it is complete as it stands — two routes, one log
line per request, and a start and a stop you can run from any terminal.

The whole HTTP surface is two behaviours:

- **`GET /hello`** answers `200` with the plain-text body `Hello world`.
- **Every other method and path** — including a known path with an unknown method, such as
  `POST /hello` — answers `404` with the plain-text body `Not Found`. `HEAD` is the
  exception: it gets that same `404` status line and `Content-Type`, but no body, because a
  response to `HEAD` never includes one. There is no `405` and no `Allow` header; the
  catch-all is the contract.

Both responses carry exactly `Content-Type: text/plain`. Every request also writes one line
to the console before its response is sent, so a running server is observable as it works.

## Prerequisites

- **Node.js 18.0.0 or newer.** Check the version you have:

  ```bash
  node --version
  ```

  ```text
  v22.24.0
  ```

  The floor is recorded in `package.json` as `"engines": { "node": ">=18.0.0" }`. npm reads
  that field only to print an `EBADENGINE` warning at install time, and nothing in the
  project refuses to run on an older release, so this version check is the one that matters.
  Because there is nothing to install there is no install step for the warning to appear in.
- **npm**, only because `npm start` is offered as an alternative to `node server.js`. The
  package declares no dependencies, so npm installs nothing.
- **Nothing else**: no global package, no database, no service, no account, and no outbound
  network access — the server sends no request of its own and only answers the ones you send.

## Installation

There is nothing to install.

- No dependencies. `package.json` has no `dependencies` and no `devDependencies` key at all,
  so there is no `npm install` step, no lockfile and no `node_modules/` directory.
- No build. `server.js` is run exactly as written by `node`; there is no transpiler, no
  bundler and no generated artefact.
- No configuration file. The only setting is the `PORT` environment variable, documented
  below.

Put the three files — `server.js`, `package.json` and `README.md` — in a directory and the
project is ready to run.

## Execution

From the project directory, start the server in the foreground:

```bash
node server.js
```

`npm start` runs the same `node server.js` command that `package.json` declares:

```bash
npm start
```

Either way the server binds port `3000` by default, and success is this one line:

```text
Server listening on port 3000
```

`npm start` prints npm's own banner before it:

```text

> nodejs-tutorial-hello-world@1.0.0 start
> node server.js

Server listening on port 3000
```

Leave the server running in that terminal — it serves until you stop it — and use a second
terminal for the requests in the next section. If port `3000` is already taken, the server
refuses to start and says why; see Environment variable configuration.

Because the port is the only configurable value, there is no host or interface option: the
server listens on every network interface of the machine, IPv4 and IPv6 alike, on that port.
From the machine itself it answers at `http://localhost:3000`; from elsewhere on the network,
at this machine's address and the same port.

That reach matters because nothing guards it. There is no authentication of any kind, the
server speaks plain HTTP with no TLS, and it sets no limit on how many requests it accepts, so
anything that can reach the port can use it. Run it on a machine and network you trust, and do
not expose the port to the internet or to an untrusted network.

## Testing

Three `curl` requests cover the whole contract. Run them in a second terminal while the
server is running.

`GET /hello` succeeds with `200` and the body `Hello world`:

```bash
curl http://localhost:3000/hello
```

```text
Hello world
```

`GET /invalid` matches no route, so it answers `404` with the body `Not Found`:

```bash
curl -i http://localhost:3000/invalid
```

`POST /hello` matches the path but not the method, and the contract for that case is `404`
rather than `405`, so it answers `404` with the body `Not Found` and no `Allow` header:

```bash
curl -i -X POST http://localhost:3000/hello
```

`-i` prints the response headers too, and the complete `404` message — status line, headers
and body — is in Expected output examples. Both `404` requests produce it, differing only in
the `Date` header Node.js adds.

The status line, the `Content-Type: text/plain` header and the body are the contract. `Date`,
`Connection`, `Keep-Alive` and `Transfer-Encoding: chunked` are added by Node.js: the response
helper writes its one header before the body, so the body length is not known when the
headers are sent and the message is framed as chunked rather than with a `Content-Length`.
Every HTTP client decodes that, so the bodies read exactly as shown.

On Windows PowerShell, `curl` is an alias for `Invoke-WebRequest`, so type `curl.exe` in place
of `curl` and the three commands above behave as documented.

## Expected output examples

The startup line, the three request lines and the two responses below were captured from one
run of the three requests in Testing. The samples further down that name a different port or a
configuration failure — the `PORT=4000` and `PORT=8080` startup lines and the
configuration-error blocks — come from separate runs of their own. The `/hello` request ran
without `-i`, so its terminal output is the body alone; the two `404` requests ran with `-i`, so
the status line and headers appear with them. The server terminal printed the startup line and
then one line per request, in the order the requests were made:

```text
Server listening on port 3000
2026-12-15T20:50:03.732Z GET /hello
2026-12-15T20:50:03.790Z GET /invalid
2026-12-15T20:50:03.845Z POST /hello
```

A request line is the ISO-8601 timestamp, the HTTP method and the request target, one space
between each. The timestamp is `new Date().toISOString()` — UTC, millisecond precision,
`Z`-suffixed — and the target is the request URL exactly as the client sent it, query string
included, even though routing matches on the path alone. The line is written before the
response goes out, and unmatched requests are logged like any other, which is why the two
`404`s appear as well.

Because the target is logged exactly as it arrives, anything a client puts in the URL — a
token, an API key, a session value — is written to the server's console output in plain text.
Never send a credential as a query parameter to this server, and treat that console output as
sensitive.

The complete `200` response:

```text
HTTP/1.1 200 OK
Content-Type: text/plain
Date: Tue, 15 Dec 2026 20:50:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

Hello world
```

The complete `404` response:

```text
HTTP/1.1 404 Not Found
Content-Type: text/plain
Date: Tue, 15 Dec 2026 20:50:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

Not Found
```

Neither body carries a trailing newline: `Hello world` is 11 bytes and `Not Found` is 9.

A rejected configuration stops the process before anything is bound:

```bash
PORT=abc node server.js; echo "exit=$?"
```

```text
Error: invalid PORT "abc". PORT must be an integer between 1024 and 65535.
exit=1
```

## Shutdown

Press CTRL+C in the terminal running the server. It prints one line and the process exits
with status `0`:

```text
Server shutting down
```

You are back at a prompt with no stack trace, and nothing is listening on the port any more.
A request already in flight is allowed to finish: shutting down stops accepting new
connections and waits for the open ones to close. A second CTRL+C is ignored rather than
forcing a second, different exit path.

On Windows, that status is what `node server.js` returns. When the server was started with
`npm start`, CTRL+C also ends npm's own `npm.cmd` batch wrapper: `cmd.exe` asks
`Terminate batch job (Y/N)?` — answer `Y` to get your prompt back — and the shell then reports
status `1`, while the server itself still prints `Server shutting down` and exits with status
`0`.

One platform note. On Node.js 18.0.0 to 18.18.x, and again on 18.20.3 and the later 18.x
releases, an idle keep-alive connection can hold the process open for up to five seconds after
CTRL+C, because on those releases `server.close()` does not drop an idle connection itself.
Closing idle connections in `server.close()` arrived in Node.js 19.0.0, and a backport that
reached 18.19.0 to 18.20.2 was reverted in 18.20.3. The `v22.24.0` in Prerequisites is above
that boundary, so there the process exits as soon as the line is printed. `curl` closes its
connection after each request, so the flow above exits immediately on any supported version.

## Environment variable configuration

`PORT` is the only setting.

| Aspect | Behaviour |
|---|---|
| Source | `process.env.PORT`, read once at startup |
| Default | `3000`, used when `PORT` is unset or blank |
| Accepted | A whole decimal integer from `1024` to `65535`, whitespace around it ignored |
| Rejected | Any other value, such as `abc`, `1e3`, `0x10`, `+3000`, `30.5`, `30 00` |

To listen on another port, set the variable in front of the command:

```bash
PORT=4000 node server.js
```

```text
Server listening on port 4000
```

`curl http://localhost:4000/hello` then returns `Hello world`. The same works through npm:

```bash
PORT=8080 npm start
```

```text

> nodejs-tutorial-hello-world@1.0.0 start
> node server.js

Server listening on port 8080
```

A value that is not a number stops the server before it binds, quotes the offending value
and exits with status `1`:

```bash
PORT=abc node server.js; echo "exit=$?"
```

```text
Error: invalid PORT "abc". PORT must be an integer between 1024 and 65535.
exit=1
```

A number outside the accepted range stops it the same way:

```bash
PORT=65536 node server.js; echo "exit=$?"
```

```text
Error: PORT 65536 is out of range. Choose an integer between 1024 and 65535; ports below 1024 are privileged and require elevated system configuration.
exit=1
```

Ports below `1024` are privileged and refused, so `PORT=80` and `PORT=1023` print the same
out-of-range line with their own value and exit with status `1`. The edges of the range work:
`PORT=1024` and `PORT=65535` both start normally and serve `/hello`.

If the port is already taken, the server reports it on stderr, exits with status `1` and the
process that holds the port keeps serving. The message is printed exactly as shown, including
its own `PORT=<another port>` remedy wording:

```text
Error: port 3000 is already in use. Stop the process using it, or choose a free port and start the server with PORT=<another port>.
```

Any other bind failure — a port the operating system will not let the process have, for
example — prints `Error: failed to start the server on port <port> (<code or message>).` on
stderr and exits with status `1` as well. The parentheses hold the error code the operating
system reported, or its message when there is no code.

On Windows PowerShell the variable is set on its own line before the command, and the exit
status is `$LASTEXITCODE`:

```powershell
$env:PORT = "4000"; node server.js
$env:PORT = "abc"; node server.js; "exit=$LASTEXITCODE"
```
