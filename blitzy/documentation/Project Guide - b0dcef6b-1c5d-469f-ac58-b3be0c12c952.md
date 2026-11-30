# 1. Executive Summary

What the project delivered, how much of it is complete, and what stands between the current tree and a release.

## 1.1 Project Overview

Taskboard is a Flask task-management application: eleven routes over one SQLite file, 503 tests, documented as Python, SQL, HTML and CSS. This delivery adds a self-contained Node.js server in `nodejs-hello/` — three files, no dependency — answering `GET /hello` with `Hello world`, refusing other methods and paths as specified, and proven by a five-case suite on Node.js's own test runner. The existing application stays byte-identical.

## 1.2 Completion Status

The work is **65% complete**: 26 of 40 hours done, 14 remaining (26 ÷ 40 × 100 = 65.0%). Only specification-scoped and path-to-production work is counted.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Completion — 65% Complete
    "Completed Work (26h)" : 26
    "Remaining Work (14h)" : 14
```

| Metric | Hours |
|---|---|
| Total Hours | 40 |
| Completed Hours (Baseline: Human with agentic-assist) | 26 |
| Remaining Hours | 14 |

## 1.3 Key Accomplishments

- [x] `GET /hello` answers `200` with `Hello world` (11 bytes) under `text/plain; charset=utf-8` and an explicit `Content-Length`.
- [x] Other methods on `/hello` answer `405` with `Allow: GET`; other paths answer `404`, case-sensitively, with no trailing-slash tolerance.
- [x] `createHelloServer()` builds an `http.Server` without binding, so importing reads no environment and opens no port.
- [x] The port is the only input: 3000 by default, `PORT=0` announces the port actually bound, anything else fails startup with one stderr line and exit 1.
- [x] A five-case `node:test` suite drives the shipped routing over real loopback sockets: 5 of 5 pass, none skipped.
- [x] Three files, no dependency, no lockfile, no `node_modules`; the suite needs no install step.
- [x] The Taskboard application is byte-identical, still serves eleven routes and still collects 503 tests.

## 1.4 Critical Unresolved Issues

**6 of 27** requirements the work was scoped to leave an open item.

| Issue | Impact | Owner | ETA |
|---|---|---|---|
| Five of the 503 Taskboard tests fail on Windows (`tests/test_config.py`), because `app/config.py` and `app/db.py` format paths with the host separator; the whole-package gate exits non-zero. | A release check that reads only pytest's exit status blocks the release or blames the Node.js addition for a defect that predates it. | Backend engineer | 5h |
| No automated case enters the port resolver or the entry-point guard; startup behaviour is verified by hand only. | A regression in port validation, the bind announcement or the failure writer would pass every suite unnoticed. | Backend engineer | 3h |
| The documented stack still states the repository holds no JavaScript, while the tree now holds three `.js`/`.json` files. | Anyone reading the specification is misinformed about the tree they are about to change. | Tech lead | 2h |
| The Node.js runtime floor — 18.1.0, the release that introduced the `--test` flag — is declared in no manifest. | A run on 18.0.x or older fails with no prior warning. | Tech lead | 1h |
| A `PORT` value containing a newline makes the single startup-failure message span two physical lines. | A log parser or a line count sees two records where the contract promises one. | Backend engineer | 0.5h |
| The suite sets no per-case timeout. | A listener that accepts a request but never answers fails slowly — bounded only by the client's ~300 s header timeout — instead of fast. | Backend engineer | 1h |

## 1.5 Access Issues

No access issues identified: no credential, token or third-party account is needed — the loopback bind, the local SQLite file and the installed runtimes are the whole toolchain.

## 1.6 Recommended Next Steps

1. **[High]** Fix the Windows path handling failing five `tests/test_config.py` cases, then re-run the gate to zero failures.
2. **[Medium]** Extend the Node.js suite to cover the port domain and the startup path, so hand-verified behaviour cannot regress silently.
3. **[Medium]** Record the 18.1.0 Node.js floor in the manifest and reconcile the specification with the delivered program.
4. **[Medium]** Ratify the decimal-only `PORT` domain and replace the install check that cannot run on npm 10.9.x.
5. **[Low]** Escape control characters in the echoed `PORT` value; give the suite a per-case timeout.

# 2. Project Hours Breakdown

This section breaks the 40 project hours into the components that were completed and the categories that remain, so each hour traces to a requirement the technical specification sets or to work needed before release.

## 2.1 Completed Work Detail

| Component | Hours | Description |
|---|---|---|
| Package manifest and zero-dependency contract | 1 | `nodejs-hello/package.json` with the four fixed keys and the two run scripts, and the proof that nothing is installed: no dependency field, no lockfile, no `node_modules`, the suite runnable with no install step. |
| HTTP server: routing, framing and lifecycle | 9 | `nodejs-hello/server.js` in full — the module constants, the single response writer that derives `Content-Length` from the bytes it writes, WHATWG pathname resolution that drops the query and normalises dot segments, the path-before-method listener, `createHelloServer()`, and the entry-point guard that keeps the import side-effect free. |
| Port input domain and startup-failure path | 4 | Decimal-text validation of `PORT` across 0–65535 with the 3000 default and `PORT=0` announced truthfully, the single stderr writer behind both the malformed-value throw and the asynchronous `EADDRINUSE` event, and exit code 1 on either path. |
| Acceptance suite | 5 | `nodejs-hello/server.test.js` — three helpers and five `node:test` cases that bind the shipped server on an OS-assigned loopback port, drive it with the global `fetch` client, assert status, header values and body bytes in 13 strict assertions, and close every server in a `finally`. |
| Live wire-contract and configuration verification | 5 | The acceptance evidence gathered against a running process: the three responses with their exact headers and byte counts, the six-method spectrum, the path and query matrices, malformed and out-of-range `PORT` values, `PORT=0`, an occupied port, and the two log lines with their stream separation. |
| Preservation and collection verification of the Taskboard application | 2 | Byte-identical proof of every frozen path against the pre-work commit, the eleven-route count with no `/hello` rule, 503 collected tests with no Node.js entries, the 99.62% coverage gate, and a smoke run of the running Flask application. |
| **Total** | **26** | |

## 2.2 Remaining Work Detail

| Category | Hours | Priority |
|---|---|---|
| Restore the whole-package test gate to zero failures on Windows: normalise the relative-path join in `app/config.py:95`, stop `app/db.py:90/245` from doubling separators in the unusable-database message, and align the five affected expectations in `tests/test_config.py`. | 5 | High |
| Add automated coverage for the startup path: `node:test` cases for the port resolver (unset, empty, default, `0`, the 65535 boundary and the rejected forms) and for the entry-point guard, the bind announcement and the failure writer. | 3 | Medium |
| Declare the Node.js 18.1.0 runtime floor in the manifest and reconcile the technical specification, which still describes a repository with no JavaScript, with the delivered program. | 3 | Medium |
| Ratify the decimal-only `PORT` domain in the project's verification notes and replace the `npm --prefix <dir> install --dry-run` check, which cannot run on npm 10.9.x, with the in-directory form that does. | 1.5 | Medium |
| Escape control characters in the `PORT` value echoed by the startup-failure message so it is always one physical line. | 0.5 | Low |
| Give every suite case a per-case timeout so a hung listener fails fast rather than at the client's header timeout. | 1 | Low |
| **Total** | **14** | |

# 3. Test Results

Both suites were executed on this checkout (Node.js v22.23.5, npm 10.9.9, CPython 3.12.10) and the figures below are the totals those runs reported.

| Area / Category | Framework | Tests | Passed | Failed | Coverage | What This Proves |
|---|---|---|---|---|---|---|
| `nodejs-hello` HTTP contract | `node:test` (Node.js built-in runner) with `node:assert/strict` | 5 | 5 | 0 | Not measured — the coverage tool measures `app/` only | The shipped routing answers 200, 405 and 404 with the specified content type, `Allow` header and body bytes over a real loopback socket, and every case shuts its own server down. |
| Taskboard application | pytest 9.1.1 with pytest-cov 7.1.0 | 503 | 498 | 5 | 99.62% branch coverage of `app/`, against a floor of 85.00 compared at two decimals | The Flask routes, services, validation, configuration and data layers still behave exactly as they did before the Node.js program was added; the five failures are Windows path-separator assertions in `tests/test_config.py`. |
| Syntax and compile gates (static checks, not tests) | `node --check` on both modules; `compileall` over the Python tree | 3 checks | 3 | 0 | Not applicable | Both JavaScript modules parse as CommonJS and every Python module in the tree compiles without error. |

Collection isolation was checked alongside the suites: `pytest --collect-only` reports 503 tests with no entry under `nodejs-hello/`, and the Node.js runner sees only the five JavaScript cases, so neither runner can disturb the other's totals.

**Not Covered** — capabilities that were delivered but are exercised by no automated test, and what a human should run before release:

- **The port resolver.** No case enters `portFromEnvironment()`, so the default of 3000, the empty value, `PORT=0`, the 65535 boundary and every rejected form are verified by hand only. Run the startup matrix before release.
- **The entry-point guard and the startup log.** The bind announcement, the `EADDRINUSE` path and the single-line failure writer have no automated case; all three were driven by hand across accepting, rejecting and port-collision runs.
- **The 405 branch beyond `POST`.** `PUT`, `PATCH`, `DELETE`, `HEAD` and `OPTIONS` are covered by hand; the suite asserts the `POST` case only.
- **The `Content-Length` values themselves.** Case 1 asserts the body's byte length; none of the five asserts the header, so the 11/18/9 framing rests on the single-writer derivation in `server.js`.
- **Path edges beyond the four asserted paths.** `/`, `/HELLO`, `/hello/world`, dot-segment normalisation and unparsable request targets are hand-verified.
- **Coverage of the Node.js program.** None is measured — the coverage configuration and `testpaths` cover `app/` and `tests/` alone — so a deleted case or an unexercised branch fails nothing.

# 4. Runtime Validation & UI Verification

- ✅ **Server startup and bind announcement** — one stdout line, `Hello server listening on http://127.0.0.1:<port>`, empty stderr, on a fixed port and on `PORT=0` (announced the OS-assigned 37719, which is the port that answered).
- ✅ **`GET /hello`** — `HTTP/1.1 200 OK`, `Content-Type: text/plain; charset=utf-8`, `Content-Length: 11`, body `Hello world` at 11 bytes, plus Node.js's own `Date`, `Connection: keep-alive` and `Keep-Alive: timeout=5`.
- ✅ **Wrong method on `/hello`** — `POST` answers `405 Method Not Allowed` with `Allow: GET` and an 18-byte body; `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `TRACE` and `PROPFIND` reach the same branch; a raw-socket `HEAD` returns the same headers with zero body bytes.
- ✅ **Unknown paths** — `/`, `/nope`, `/hello/`, `/hello/world`, `/HELLO`, `/Hello`, `/hellO` and `//hello` all answer `404` with the 9-byte `Not Found`.
- ✅ **Query strings and dot segments** — `/hello?x=1` answers `200`; `/hello/../hello` and `/./hello` normalise to the greeting; `POST /nope` answers `404`, proving the path is decided before the method.
- ✅ **Port configuration** — `abc`, `0x1F90`, `1e3`, `" 3000"`, `+3000`, `-0`, `65536`, `80.5` and `3000abc` each exit 1 with zero stdout bytes and exactly one stderr line naming the offending value; `PORT=0` binds and announces truthfully; unset and empty mean 3000.
- ✅ **Occupied port** — a second instance on a bound port exits 1 with `Hello server failed to start: listen EADDRINUSE: address already in use 127.0.0.1:<port>`, zero stdout bytes, and leaves the incumbent serving.
- ✅ **Loopback-only reachability** — the listening socket is `127.0.0.1:<port>` only, and connections to the host's non-loopback addresses are refused.
- ✅ **Preserved Taskboard application** — the Flask app boots and serves `/` (200), `/tasks` (200) and `/tasks/new` (200) while answering `/hello` with 404; the seed command loads `1 project, 5 members, 12 tasks, 8 comments`.
- ⚠ **Protocol edges** — parser-level behaviour (a rejected method token answered `400`, `CONNECT` closed with no response, an oversized target answered `431` or a dropped connection) is exercised by hand only and varies with the Node.js release, not with this code.

**Never exercised at runtime:** no user interface exists to drive — every response is `text/plain` bytes, there is no rendered screen, no stylesheet and no client script, so there is no layout, responsive or accessibility surface to verify. Beyond that, two areas remain unexercised: Node.js releases below v22 (the 18.1.0 floor is declared nowhere in the repository and no older runtime was available), and the POSIX behaviour of writing the failure line to a piped stderr before `process.exit(1)`, which cannot be observed on this Windows host.

# 5. Compliance & Quality Review

This section records where each delivered capability stands against the project's quality and compliance benchmarks, and every place where the delivery departed from the technical specification or from the rules set for it.

## 5.1 Compliance Matrix

| Deliverable | Compliance benchmark | Status | Evidence |
|---|---|---|---|
| Deliverable containment | Exactly three files in one new root-level directory; nothing else created, modified or deleted anywhere in the tree | ✅ PASS | `git diff --name-status` against the pre-work commit shows three additions; `git status` is empty; every frozen path is byte-identical |
| Dependency hygiene | Built-in Node.js modules only; no dependency field, no lockfile, no `node_modules`; the suite runs with no install step | ✅ PASS | Four `require` specifiers, all built-ins or `./server.js`; manifest parsed to four keys; `npm install --dry-run` inside the package reports `up to date` and creates nothing |
| `GET /hello` response contract | `200`, `Content-Type: text/plain; charset=utf-8`, explicit `Content-Length: 11`, body `Hello world` with no trailing newline | ✅ PASS | Asserted by the suite and observed on the wire, body 11 bytes |
| Method handling | `405` with `Allow: GET` and an 18-byte body for every non-`GET` method on `/hello`; `HEAD` carries headers and no body bytes | ✅ PASS | Six enumerated methods plus `TRACE`/`PROPFIND` reach one branch; raw-socket `HEAD` returns `Content-Length: 18` and zero body bytes |
| Path matching | Exact, case-sensitive pathname equality with no trailing-slash tolerance; query string ignored; unparsable target answered rather than throwing | ✅ PASS | Ten path spellings answer 404; `/hello?x=1` answers 200; a malformed target answers 404 with the process healthy |
| Construction versus activation | Importing the module binds nothing and reads no environment; one exported factory is the only seam | ✅ PASS | Single `process.env.PORT` read and the only `listen()` inside the entry-point guard; `createHelloServer()` returns a non-listening server |
| Configuration input | One variable, a decimal integer in 0–65535, default 3000, `PORT=0` announced truthfully, anything else a startup failure on stderr with exit 1 | ✅ PASS | 36 accepting and 15 rejecting process runs; the announced port equals the bound port every time |
| Startup log discipline | One stdout line at bind, one stderr line on failure, exit code 1, nothing written per request, no path, stack or environment value in either stream | ✅ PASS | Stream separation held in every run; ten requests added zero bytes to either stream; capture scans found no path, stack frame or secret |
| Acceptance suite | Five cases over real loopback sockets on OS-assigned ports, strict assertions on status, header values and body bytes, nothing skipped or todo | ✅ PASS | 5 of 5 pass, exit 0, `# skipped 0`, `# todo 0`; stable across repeated and concurrent runs |
| Preservation of the existing application | Byte-identical tree, eleven routes, 503 tests collected with no Node.js entry, no `/hello` route in Flask | ✅ PASS | Pinned diff exits 0; `@bp.route` count 11; 503 collected with 0 Node.js entries; Flask serves `/hello` as 404 |
| Whole-package test gate | 503 cases, zero failures, coverage at or above 85.00% compared at two decimals | ⚠ PARTIAL | 99.62% coverage clears the floor, but 5 of 503 cases fail on Windows in frozen paths, so the gate exits non-zero |
| Endpoint security posture | Loopback-only bind, nothing caller-supplied read or echoed, no version banner, no CORS, TLS or authentication surface | ✅ PASS | One listening socket on `127.0.0.1`; 32 injection payloads and 26 framing cases answered with fixed bodies; one response-header set, no `Server` or `X-Powered-By` |

## 5.2 AAP & Rule Divergences and Gaps

| What the specification or rule required | What was delivered instead | Why it diverged | Impact | Remediation |
|---|---|---|---|---|
| §0.9.2 step 6: accept `PORT` whenever `Number(raw)` is an integer in 0–65535 | The string form is judged before conversion — only a plain decimal digit string is accepted (`nodejs-hello/server.js:113`), so `0x1F90`, `1e3`, `" 3000"`, `+3000`, `0b11`, `-0` and `" "` are rejected at startup | The literal mechanism contradicts the normative domain in §0.7.5 ("an integer in 0–65535 is accepted … any other value is a startup failure"); coercion let `0x1F90` bind 8080 and `1e3` bind 1000 while printing a success line | Accepted input domain is narrower than the literal wording; no wire behaviour changes; a deployment carrying a hex, signed or padded `PORT` now fails fast instead of binding a port nobody asked for | None required to ship. Record the decimal-only rule in the project's verification notes (1.5h) |
| §0.9.2 step 8: resolve the port inside its own `try`, before the server is built | The port is resolved as `listen()`'s argument inside the single `try` that wraps the call (`nodejs-hello/server.js:136-144`) | Removes an undefined-port fall-through and the dead code a separate `try` left after the exit call | No observable change: a malformed `PORT` still produces one stderr line, no bind and exit code 1 | None |
| §0.7.3 criterion 4: run the suite as `node --test nodejs-hello/` | Run as `npm --prefix nodejs-hello test`, `cd nodejs-hello; node --test`, or `node --test nodejs-hello/server.test.js` | **Sanctioned** by §0.1.4 Conflict B: on Node.js 22 a directory argument is loaded as a module and fails with `Cannot find module`, so the criterion is met through its own alternative | Same runner, same five cases, same counters; only the path spelling differs | None; use the documented forms |
| §0.3.2: prove nothing is installable with `CI=true npm --prefix nodejs-hello install --dry-run` | Proven with `cd nodejs-hello && npm install --dry-run` → `up to date`, exit 0, no `node_modules`, no lockfile | npm 10.9.x resolves the manifest from the working directory, so the prefix form exits ENOENT looking for a root `package.json` that the delivery must not create | The property is proven; the literal command still fails if copied from the specification | Replace the check with the in-directory form in the verification notes (part of the same 1.5h) |
| §0.6.2: the full suite runs 503 cases with zero failures, and coverage at or above 85.00% | 503 cases execute and coverage reaches 99.62%, but 5 cases fail in `tests/test_config.py` | Pre-existing Windows path-separator defects in `app/config.py:95` (`os.path.join` keeps the `/` inside a relative value) and `app/db.py:90/245` (`%r` doubles backslashes); the delivery's own preservation rule freezes both files byte-identical | The repository's gate exits non-zero; the five failures predate the Node.js program and touch no path it added | Normalise both formatters and align the five expectations (5h) |
| The documented stack records a repository with no `.js` or `.json` files and no Node.js runtime | Three JavaScript files and a Node.js program now live in `nodejs-hello/`; no documentation file was edited | **Sanctioned** by §0.1.4 Conflict A: the requirement was to add the program and leave every existing file byte-identical, so the conflict is surfaced rather than edited away | The specification now understates the tree; containment keeps every other statement in it true for the Flask application | Update the specification and README to name the Node.js program (part of 3h) |
| §0.7.2: the startup-failure message is one line — one call, one prefix | One `console.error` call, but the offending value is interpolated verbatim, so a `PORT` containing a newline produces two physical lines (`nodejs-hello/server.js:115,126`) | The same clause fixes the reason text as `got "<value>"` and specifies no sanitising of the value | A log parser or a `wc -l` assertion sees two records; the value is operator-owned and nothing remote reaches it | Escape control characters in the echoed value (0.5h) |

**Decimal-only `PORT` domain (input contract a human should ratify).** The specification states the port rule twice: as a normative domain in §0.7.5 — an integer in 0–65535 is accepted and anything else is a startup failure — and as an implementation sketch in §0.9.2 that converts with `Number(raw)` first. Those two cannot both hold: `Number("0x1F90")` is 8080, `Number("1e3")` is 1000 and `Number(" ")` is 0, so the sketch would bind ports the operator never named while printing the success line. The delivered code judges the text first with `/^[0-9]+$/` and keeps §0.9.2's range guard, its single throw and its exact reason text, so the normative rule holds and the sketch's mechanism does not (`nodejs-hello/server.js:108-118`). What a human must ratify is that the narrower domain stands; here the failure is immediate and visible rather than silent.

**The install dry-run check (validation that cannot run as written).** §0.3.2 proves the no-dependency claim with `CI=true npm --prefix nodejs-hello install --dry-run`. On npm 10.9.9 that command exits `ENOENT`: `install` resolves its project from the working directory and ignores `--prefix`, so it looks for a root `package.json` the delivery is forbidden to create. The property the check exists to prove was measured the only way this host allows — `cd nodejs-hello && npm install --dry-run` reports `up to date in 329ms`, exits 0, and leaves no `node_modules` and no lockfile, while the manifest parses to exactly four keys with no dependency field. A human should replace the un-runnable spelling in the project's verification notes rather than leave a check that fails on contact.

**The whole-package gate (the one release blocker).** `pytest` executes all 503 cases and reaches the coverage floor at 99.62% against 85.00, but five cases in `tests/test_config.py` fail, so the gate exits 1. The cause is two Windows path-separator defects in code the delivery was required to leave untouched: `app/config.py:95` returns `os.path.join(repository_root, path)`, which keeps a `/` inside a relative value, and `app/db.py:90` formats the unusable-database message with `%r`, which doubles backslashes so the resolved path is not a substring of its own message. Reproduce with `pytest tests/test_config.py -q --no-cov` → 5 failed, 11 passed. A human must decide whether to unfreeze those two files; no change inside `nodejs-hello/` can settle them.

**The documented stack (a specification decision, not a code defect).** The technical specification states the application is written in four languages "and deliberately in no fifth", with zero `.js`, `.json`, `.yml` or `.yaml` files in the checkout; the tree now holds three JavaScript files and one manifest. The delivery kept every existing file byte-identical and confined the program to `nodejs-hello/`, which is what the requirement asked for, so both statements remain true of the Flask application while the specification as a whole now understates the repository. A human has to reconcile the document — an edit the delivery was not permitted to make — before the next reader can trust it.

# 6. Risk Assessment

Risks below are forward-looking: what could still go wrong once this code is in use. Each is paired with the mitigation that keeps it contained and a status showing whether it is handled or still open.

| Risk | Category | Severity | Probability | Mitigation | Status |
|---|---|---|---|---|---|
| The whole-package gate stays red on Windows, so a release check that reads only pytest's exit status blocks the release or attributes five pre-existing failures to the Node.js program. | Technical | High | High | Fix the separator handling in `app/config.py` and `app/db.py` and align the five expectations; until then read the gate's case list, not just its exit code. | Open |
| A regression in the port domain, the bind announcement or the failure writer passes unnoticed because no automated case enters the startup path. | Operational | Medium | Medium | Add `node:test` coverage for the port resolver and the entry-point guard (3h). | Open |
| Nothing runs the Node.js suite automatically and no coverage floor applies to it, so a deleted case or an unused branch fails nothing. | Operational | Medium | Medium | Run `npm --prefix nodejs-hello test` in the pipeline that runs pytest, and add a coverage measurement for `nodejs-hello/` if the suite grows. | Open |
| The absence of authentication, TLS, CORS and rate limiting is sound only while the process binds the non-overridable `127.0.0.1`; any future host change turns it into an unauthenticated plain-text endpoint on the network. | Security | High | Low | Keep `HOST` a source constant; front the program with a proxy that terminates TLS and enforces policy if it ever must leave loopback. | Accepted |
| A `PORT` value containing a newline makes the one-line startup failure span two physical lines, so a log parser records two events. | Operational | Low | Low | Escape control characters in the echoed value (0.5h). | Open |
| A listener that accepts a request but never ends the response fails the suite slowly — bounded by the client's ~300 s header timeout — rather than fast. | Technical | Low | Low | Set a per-case timeout in the suite (1h). | Open |
| Node.js 18.x–20.x behaviour is unverified, and the 18.1.0 floor that the test runner needs is declared in no manifest. | Integration | Medium | Low | Declare the floor in the manifest and run the suite on the oldest supported release before relying on it. | Open |
| Every post-bind `error` event funnels through the single failure writer and exits the process, so local descriptor exhaustion ends the service. | Operational | Low | Low | Acceptable for a stateless loopback endpoint; distinguish post-listen errors from startup failures if uptime ever matters. | Accepted |

# 7. Visual Project Status

The two charts below show the same 40 hours from two angles: the split between completed and remaining work, and how the 14 remaining hours distribute across the categories in Section 2.2.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Hours Breakdown
    "Completed Work (26h)" : 26
    "Remaining Work (14h)" : 14
```

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Remaining Hours by Category
    "Windows test gate (5h)" : 5
    "Startup-path coverage (3h)" : 3
    "Runtime floor and documentation (3h)" : 3
    "Port domain and check text (1.5h)" : 1.5
    "Failure-line sanitising (0.5h)" : 0.5
    "Per-case timeout (1h)" : 1
```

| Category | Remaining hours | Priority |
|---|---|---|
| Windows test gate | 5 | High |
| Startup-path coverage | 3 | Medium |
| Runtime floor and documentation | 3 | Medium |
| Port domain and check text | 1.5 | Medium |
| Failure-line sanitising | 0.5 | Low |
| Per-case timeout | 1 | Low |
| **Total** | **14** | |

# 8. Summary & Recommendations

**What was delivered and verified.** The repository gained a self-contained HTTP program in `nodejs-hello/` — three files, no dependency, no build step — answering `GET /hello` with the 11-byte greeting under `text/plain; charset=utf-8` and an explicit `Content-Length`, refusing every other method on that path with `405` and `Allow: GET`, and answering every other pathname with a 9-byte `404`. The port is the only input: 3000 by default, `PORT=0` announced truthfully, everything else a one-line startup failure with exit code 1. A five-case `node:test` suite drives the shipped routing over real loopback sockets on OS-assigned ports and passes 5 of 5 with nothing skipped, and the Taskboard application it sits beside is byte-identical to the commit it was on before, still serving its eleven routes and still collecting 503 tests.

**What was exercised to prove it.** Every response was observed on the wire — status line, headers and body bytes — across the six-method spectrum, ten path spellings, query and dot-segment variants and malformed request targets. The configuration surface was driven through 51 process runs covering the default, the empty value, `PORT=0`, the range ends, and eighteen rejected forms, each of which exited 1 with empty stdout and exactly one stderr line; an occupied port produced the `EADDRINUSE` line with the address named. The endpoint was probed with 32 injection payloads and 26 raw-socket framing cases: every one was answered with a fixed member of the three bodies or the HTTP parser's `400`, the listening socket was loopback-only, and the process stayed healthy throughout. On the Python side the coverage gate was reached at 99.62% against a floor of 85.00.

**What remains, and the critical path.** The work stands at 65% of its 40 hours, with 26 completed and 14 remaining. The critical path is a single item: the whole-package test gate exits non-zero because five cases in `tests/test_config.py` fail on Windows, caused by separator handling in `app/config.py:95` and `app/db.py:90/245` — files the delivery was required to leave byte-identical — which is 5 hours of work and blocks any release decision taken from that gate's exit code. Behind it sit 3 hours for automated coverage of the startup path, 3 hours to declare the Node.js runtime floor and reconcile the specification with the delivered tree, 1.5 hours to ratify the decimal-only `PORT` domain and replace an install check that cannot run on npm 10.9.x, and 1.5 hours of low-priority hardening.

**Production readiness.** The Node.js program itself is ready for its stated purpose: stateless, dependency-free, loopback-only, with constant bodies, a bounded port input, one response writer so framing cannot drift, construction separated from activation so importing binds nothing, and a suite that exercises the shipped code with no mock. Success criteria for the release are the three passing responses, 5 of 5 suite cases, a 503-case Python gate with zero failures, and a single-command startup whose announcement always names the port actually bound. Three of those four hold today; the gate is the one that does not, and the repository should not be described as release-ready until it does.

# 9. Development Guide

Every command below was executed on a Windows host with PowerShell 5.1 and is copy-pasteable from the repository root.

**System prerequisites**

- CPython 3.12, reachable as `py -3.12` (measured: 3.12.10). The `python` on PATH may be a different, newer interpreter and is not this project's interpreter.
- Node.js 22.x on PATH (measured: v22.23.5) with npm (measured: 10.9.9). No Node.js package is ever installed.
- Git. No database server, message broker, container runtime or bundler is required: one Python process against one SQLite file, plus one standalone Node.js process with no state.

**Environment setup and dependency installation**

```powershell
cd <repository root>
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --no-input -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
```

`pip check` must print `No broken requirements found.` The install pins seven runtime packages (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and seven test packages (pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0). `.venv/` is gitignored. There is no build step for either program; the compile check is:

```powershell
.\.venv\Scripts\python.exe -m compileall -q app seed.py Welcome.py
node --check nodejs-hello\server.js
node --check nodejs-hello\server.test.js
```

All three exit 0 and print nothing.

**Running the Taskboard application**

```powershell
.\.venv\Scripts\python.exe -m flask --app app seed-db
.\.venv\Scripts\python.exe -m flask --app app run --host 127.0.0.1 --port 5000
```

`seed-db` prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` The schema is created automatically at start-up when the task table is missing, so the app serves empty states before seeding. Routes: `/`, `/tasks`, `/tasks/new`, `/tasks/<id>`, `/project`. `flask --app app routes` lists twelve rules — eleven application routes plus the static handler. There is no login: every route is public.

**Running the Node.js server**

```powershell
$env:PORT = "3000"
node nodejs-hello\server.js
```

It prints exactly one line to stdout — `Hello server listening on http://127.0.0.1:3000` — and nothing to stderr. Leave `PORT` unset for the same default, or set `PORT=0` to let the operating system choose and announce the port it picked. `npm --prefix nodejs-hello start` runs the same program through the manifest's `start` script; that form adds npm's own banner lines above the bind line, so take the last line if you are parsing the stream. Stop the process by its pid, not by name.

**Example usage**

```powershell
curl.exe -i http://127.0.0.1:3000/hello
curl.exe -s http://127.0.0.1:3000/hello | Measure-Object -Character
curl.exe -sS -D - -o NUL -X POST http://127.0.0.1:3000/hello
curl.exe -sS -o NUL -w "%{http_code}" http://127.0.0.1:3000/nope
curl.exe -sS -o NUL -w "%{http_code}" "http://127.0.0.1:3000/hello?x=1"
```

Expected: `200 OK` with `Content-Type: text/plain; charset=utf-8`, `Content-Length: 11` and the body `Hello world`; `11` characters; `405 Method Not Allowed` with `Allow: GET`, `Content-Length: 18` and `Method Not Allowed`; `404` for `/nope`; `200` for the query-string form.

**Running the tests**

```powershell
npm --prefix nodejs-hello test          # 5 tests, 5 pass, 0 fail, 0 skipped, exit 0
.\.venv\Scripts\python.exe -m pytest    # 503 collected, 498 passed, 5 failed, coverage 99.62%
```

Equivalent suite invocations are `cd nodejs-hello; node --test` and `node --test nodejs-hello/server.test.js`. The whole-package pytest run applies the configured coverage gate (`--cov=app --cov-branch --cov-report=term-missing`, floor 85.00 at two decimals) and reports `Required test coverage of 85.0% reached`.

**Troubleshooting**

- **`node --test nodejs-hello/` fails with `Cannot find module`** — on Node.js 22 a directory argument is loaded as a module. Use `npm --prefix nodejs-hello test`, `cd nodejs-hello; node --test`, or the explicit file path.
- **`npm --prefix nodejs-hello install --dry-run` fails with `ENOENT` looking for a root `package.json`** — `install` resolves its manifest from the working directory and ignores `--prefix`. Run `cd nodejs-hello; npm install --dry-run`, which reports `up to date` and creates nothing; there is nothing to install by design.
- **Five failures in `tests/test_config.py` on Windows** — `test_resolve_database_path_joins_a_relative_value`, `test_resolve_database_path_ignores_the_working_directory` and three `test_create_app_reports_an_unusable_database_on_one_line` variants. They are separator defects in `app/config.py:95` and `app/db.py:90/245`, not consequences of the Node.js program; reproduce with `pytest tests/test_config.py -q --no-cov` → 5 failed, 11 passed.
- **`Hello server failed to start: PORT must be an integer between 0 and 65535, got "<value>"`** — the port must be a plain decimal integer in range; hex, exponent, signed and whitespace-padded forms are rejected on purpose.
- **`Hello server failed to start: listen EADDRINUSE: address already in use 127.0.0.1:<port>`** — something already holds the port. Pick another with `PORT`, or stop the process that owns it (find it with `Get-NetTCPConnection -LocalPort <port> -State Listen`).
- **Pytest reports a temp-directory contention failure on a shared host** — pass a base directory of your own: `--basetemp=<your own temp path>`.

# 10. Appendices

Supporting reference material for operating, testing and extending the repository. Each table reflects the tree as it stands and the commands in Section 9 are the ones these entries were verified with.

## A. Command Reference

| Purpose | Command | Expected result |
|---|---|---|
| Build the Python environment | `py -3.12 -m venv .venv` | `.venv/` created, gitignored |
| Install pinned dependencies | `.\.venv\Scripts\python.exe -m pip install --no-input -r requirements-dev.txt` | Exit 0; 14 pins installed |
| Verify the environment | `.\.venv\Scripts\python.exe -m pip check` | `No broken requirements found.` |
| Compile the Python tree | `.\.venv\Scripts\python.exe -m compileall -q app seed.py Welcome.py` | Exit 0, silent |
| Syntax-check the server | `node --check nodejs-hello\server.js` | Exit 0, silent |
| Syntax-check the suite | `node --check nodejs-hello\server.test.js` | Exit 0, silent |
| Load the sample dataset | `.\.venv\Scripts\python.exe -m flask --app app seed-db` | `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| List the Flask routes | `.\.venv\Scripts\python.exe -m flask --app app routes` | Twelve rules listed |
| Start the Flask application | `.\.venv\Scripts\python.exe -m flask --app app run --host 127.0.0.1 --port 5000` | Serving on 127.0.0.1:5000 |
| Start the Node.js server | `$env:PORT = "3000"; node nodejs-hello\server.js` | One stdout bind line |
| Start via the manifest script | `npm --prefix nodejs-hello start` | npm banner, then the bind line |
| Run the Node.js suite | `npm --prefix nodejs-hello test` | 5 tests, 5 pass, exit 0 |
| Run the Node.js suite from the package | `cd nodejs-hello; node --test` | 5 tests, 5 pass, exit 0 |
| Run the Python suite (with gate) | `.\.venv\Scripts\python.exe -m pytest` | 503 executed, 498 passed, 5 failed, coverage 99.62% |
| Run one Python test file quickly | `.\.venv\Scripts\python.exe -m pytest tests/test_config.py -q --no-cov` | 5 failed, 11 passed |
| Count collected tests without coverage | `.\.venv\Scripts\python.exe -m pytest --collect-only -q --no-cov` | `503 tests collected` |
| List the manifest scripts | `npm --prefix nodejs-hello run` | `start` → `node server.js`, `test` → `node --test` |
| Prove nothing is installable | `cd nodejs-hello; npm install --dry-run` | `up to date`, exit 0, nothing created |

## B. Port Reference

| Port | Owner | How it is chosen | Notes |
|---|---|---|---|
| 5000 | Taskboard (Flask) | `flask --app app run --port` | Development default; the application binds `127.0.0.1` |
| 3000 | Node.js tutorial server | `PORT`, default 3000 | Bound on `127.0.0.1`; an occupied 3000 is a startup failure, not a fallback |
| Any free port | Node.js tutorial server | `PORT=<n>`, or `PORT=0` for an OS-assigned port | `PORT=0` prints the port actually bound, so the announcement is never wrong |
| Ephemeral | Both test suites | Bound by the kernel | The Node.js suite calls `listen(0, "127.0.0.1")` once per case, so it never collides with a running server or another suite invocation |

## C. Key File Locations

| Path | Role |
|---|---|
| `nodejs-hello/server.js` | The HTTP server: constants, the single response writer, pathname resolution, the listener, the port resolver, the failure writer and the entry point (148 lines) |
| `nodejs-hello/server.test.js` | The five-case `node:test` acceptance suite with its three helpers (131 lines) |
| `nodejs-hello/package.json` | The manifest: name, version, `private`, and the `start` and `test` scripts, with no dependency field |
| `app/__init__.py` | The Flask application factory and its error handlers |
| `app/config.py` | Configuration layer — reads `DATABASE` and `SECRET_KEY`; its relative-path join at line 95 is the source of two failing tests on Windows |
| `app/db.py` | The single SQLite access point; its unusable-database message at line 90 is the source of three failing tests on Windows |
| `app/blueprints/` | The eleven application routes (dashboard, project, tasks) |
| `app/services/` | The HTTP-free domain layer (tasks, comments, projects, members, metrics) |
| `tests/` | The 503-case pytest suite and its fixtures |
| `tests/test_config.py` | Holds the five cases that fail on Windows (path-separator assertions) |
| `pyproject.toml` | pytest and coverage configuration: `testpaths`, `addopts`, `fail_under = 85`, `precision = 2` |
| `requirements.txt`, `requirements-dev.txt` | The seven runtime and seven test pins |
| `seed.py` | The sample dataset loader behind `flask --app app seed-db` |
| `instance/taskboard.sqlite3` | The default database file, created on demand and gitignored |
| `README.md`, `blitzy/documentation/` | The documented contract and the technical specification |

## D. Technology Versions

| Component | Version in use | Notes |
|---|---|---|
| CPython | 3.12.10 | The project's interpreter, reachable as `py -3.12`; the project declares `requires-python = ">=3.12"` |
| Flask | 3.1.3 | Pinned |
| Werkzeug | 3.1.9 | Pinned |
| Jinja2 | 3.1.6 | Pinned |
| itsdangerous, MarkupSafe, click, blinker | 2.2.0, 3.0.4, 8.5.0, 1.9.0 | Pinned |
| pytest, pytest-cov, coverage | 9.1.1, 7.1.0, 7.17.0 | Pinned; coverage configured with `--cov=app --cov-branch`, floor 85.00 at two decimals |
| iniconfig, packaging, pluggy, Pygments | 2.3.1, 26.3, 1.7.0, 2.21.0 | Pinned test-time dependencies |
| Node.js | v22.23.5 | Floor for the program is 18; the `--test` flag that runs the suite arrived in 18.1.0. No repository file pins the version |
| npm | 10.9.9 | Used only to run the manifest scripts; no package is installed |
| SQLite | Bundled with CPython | One file at `instance/taskboard.sqlite3` |

## E. Environment Variable Reference

| Variable | Read by | Default | Effect |
|---|---|---|---|
| `PORT` | `nodejs-hello/server.js` (inside the entry-point guard only) | `3000` | The TCP port the Node.js server binds on `127.0.0.1`. A plain decimal integer in 0–65535 is accepted; `0` asks the operating system for a free port and the announcement names the port actually bound; any other value is a startup failure with one stderr line and exit 1. Importing the module reads no environment |
| `DATABASE` | `app/config.py` | `instance/taskboard.sqlite3` | The SQLite file the Flask application uses. Resolved against the repository root when relative |
| `SECRET_KEY` | `app/config.py` | A working development value | The Flask session signing key; set it before running the application anywhere but a workstation |

The two programs share no variable: the Node.js server reads only `PORT`, and the Flask application reads only `DATABASE` and `SECRET_KEY`. No environment variable or secret is required for the delivered work, and none is committed.

## F. Developer Tools Guide

| Tool | How to use it here | Why it matters |
|---|---|---|
| pytest | `.\.venv\Scripts\python.exe -m pytest` for the full gate, or `... -m pytest tests/test_tasks.py -q --no-cov` for one file | The gate applies the coverage floor inside the run; `--no-cov` is for fast iteration only |
| coverage report | Printed automatically by the gate (`term-missing`) | Shows which lines of `app/` are unreached; it measures `app/` only, never `nodejs-hello/` |
| `node --test` | `npm --prefix nodejs-hello test`, `cd nodejs-hello; node --test`, or `node --test nodejs-hello/server.test.js` | Node.js's built-in runner; `--test-name-pattern` filters by case name, and the TAP counters report pass, fail, skipped and todo |
| npm scripts | `npm --prefix nodejs-hello run`, `npm --prefix nodejs-hello start` | The manifest is the documented run contract; no package is installed by any of them |
| Flask CLI | `flask --app app routes`, `... seed-db`, `... run` | Route inventory, dataset loading and local serving |
| curl.exe | `curl.exe -i` for headers, `-D -` for a header-only view, `--path-as-is` to stop client-side normalisation, `-w "%{http_code}"` for status alone | The only way to see the response exactly as a client receives it; use `curl.exe`, not PowerShell's `curl` alias |
| `Get-NetTCPConnection` | `Get-NetTCPConnection -LocalPort 3000 -State Listen` | Names the process that owns a port, so a server is stopped by pid rather than by name |
| `git` | `git diff --exit-code <commit> -- <paths>` and `git status --porcelain -uall` | The preservation checks that prove no existing file moved |

## G. Glossary

| Term | Meaning in this repository |
|---|---|
| Entry-point guard | The `require.main === module` branch in `server.js` — the only code that reads `PORT`, binds a socket or writes the startup line, which is why importing the module has no side effect |
| Factory | `createHelloServer()` — builds and returns an `http.Server` without binding it; the single seam the suite uses |
| Single writer | The `send()` helper through which all three responses pass, so `Content-Type` and `Content-Length` are derived in one place and cannot drift |
| Byte count | The length of the exact body string written, computed with `Buffer.byteLength`; 11 for `Hello world`, 18 for `Method Not Allowed`, 9 for `Not Found` |
| OS-assigned port | The free port the operating system hands out when `PORT=0`; the announcement prints the port actually bound, never the requested one |
| `EADDRINUSE` | The error Node.js raises when the requested port is already bound; here it becomes one stderr line and exit code 1 |
| Loopback binding | Listening on `127.0.0.1` only — the program's entire reachability control, held as a source constant that no environment variable can widen |
| WHATWG `URL` parser | The standard parser used to reduce `req.url` to a pathname; it drops the query string and normalises dot segments before the comparison |
| TAP | The text protocol Node.js's test runner prints — `ok 1 - …`, `1..5`, and the `# tests`/`# pass`/`# fail` counters |
| Branch coverage | The percentage of decision branches executed by the tests; configured for `app/` only, with a floor of 85.00 compared at two decimals |
| Preservation check | The pinned `git diff --exit-code` against a named commit, plus a clean `git status`, proving no existing path changed |
| Frozen path | A path the delivery was required to leave byte-identical — the application, its tests, the seed and metadata files, and the documentation |
