# 1. Executive Summary

## 1.1 Project Overview

Three files, no dependencies: a Node.js HTTP server written as a teaching reference on the built-in `http` module, a manifest declaring seven metadata fields and nothing else, and eight README sections that take a reader from a bare checkout to a verified run. It answers `GET /hello` with `200` `Hello world` and every other method and path with `404` `Not Found`, logs one ISO-8601 line per request, validates `PORT` before binding, and stops cleanly on CTRL+C at exit `0` — or exit `1` on a configuration or bind failure. A pre-existing Flask taskboard shares the repository, untouched by this work.

## 1.2 Completion Status

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Completion — 86% Complete
    "Completed Work (54h)" : 54
    "Remaining Work (9h)" : 9
```

| Measure | Hours |
|---|---|
| Total Hours | 63 |
| Completed Hours (Baseline: Human with agentic-assist) | 54 |
| Remaining Hours | 9 |

54 completed hours of 63 total = **86% complete** (54 ÷ 63 = 85.71%).

## 1.3 Key Accomplishments

- Two-route contract exact: `GET /hello` → `200`, `text/plain`, an 11-byte `Hello world`; everything else → `404` `Not Found`, no `405`, no `Allow`.
- Method participates: `HEAD`, `POST`, `PUT` and `OPTIONS` on `/hello`, a trailing slash and a case-varied path all reach the catch-all.
- One validated configuration point: default 3000, digit check, 1024–65535 before any socket exists, exact rejection wording at exit `1`, both range edges serving.
- Observable process behaviour: startup line on bind, one fixed-format line per request before routing, one shutdown line, distinct bind-failure lines.
- Clean signal path: CTRL+C drains and exits `0`; a second CTRL+C is ignored; a closed console pipe no longer ends the server.
- Targets met with margin: a 0.001176 s latency median against 0.010 s, `100 200` at concurrency 20, memory inside a 10,240 KiB bound.
- A manifest proving zero dependencies by absence, and 24 captured sample blocks that reproduce on a real run.

## 1.4 Critical Unresolved Issues

**3 of 41** requirements carry a residual, and six further items are open — **9 open items** in all.

| Issue | Impact | Owner | ETA |
|---|---|---|---|
| Release decisions (3): the post-bind `accept()` failure is silent and needs a decision; the sixteen gates have never run on Node 18.0.0 itself; clean-checkout hand-over and release tag | Unknown behaviour at the documented floor; a running-but-refusing server produces no signal | Backend engineer | 5h |
| Documentation and record gaps (4): the pre-existing taskboard lost its README to the new root README; three code-level deviations are unrecorded; the Windows `npm start` shell status of 1 is documented but not asserted; the independent zero-knowledge read is outstanding | A reader may read intended behaviour as drift; taskboard users have no documentation | Maintainer | 4h |
| Pre-existing repository conditions, outside this project's scope (2): five Windows-only assertions fail in `tests/test_config.py`; `pip install .` / `pip wheel .` fails on the flat layout | A whole-repository suite run is not green | Taskboard owner | Not scheduled |

## 1.5 Access Issues

No access issues identified. No repository permission, credential or network access was needed; every verification step ran locally against the checkout.

## 1.6 Recommended Next Steps

1. **[High]** Decide the silent post-bind `accept()` failure: accept it and record it, or add one bounded diagnostic.
2. **[High]** Run the sixteen acceptance gates on Node 18.0.0 itself, so the floor is proven rather than inferred.
3. **[Medium]** Restore a README for the Flask taskboard, or move the Node documentation into its own file.
4. **[Medium]** Hand over from a clean checkout and tag the release.
5. **[Low]** Record the three code-level deviations beside the specification, and read the README once as a newcomer.

# 2. Project Hours Breakdown

## 2.1 Completed Work Detail

| Component | Hours | Description |
|---|---|---|
| HTTP response contract and routing | 12 | The seven fixed literals, one shared response helper that writes the only header block and the only `end` per response, both route handlers, and the method-and-path dispatcher that derives the path once and cannot fall through. Covers the exact `200`/`404` contract, the routing matrix for unmatched methods and paths, and the guarantee that no request-derived value reaches a body or header. |
| Port configuration and validation | 6 | A single resolution point for `PORT`: absent and blank values default to 3000, the trimmed value is digit-checked then range-checked to 1024–65535 before any socket exists, and each rejection class carries its own fixed stderr line and exit status 1. Includes the 1024 and 65535 range edges and the proof that the raw environment string never reaches `listen()`. |
| Request, startup and shutdown logging | 6 | The startup line emitted from the listen callback, one ISO-8601-stamped method-and-target line per request written before routing so unmatched requests are logged too, the single shutdown line, and the console-write resilience that keeps the server serving when its output pipe closes. |
| Process lifecycle and fatal error handling | 8 | The one-shot `SIGINT` guard, the `server.close()` drain, the exit-status rule that never overwrites a fatal status, the `'error'` listener attached before the bind, the two distinct bind-failure messages, the classification of a post-bind `accept()` failure as a runtime rather than a start failure, and the startup sequence that wires both listeners before binding. |
| Manifest and zero-dependency posture | 3 | The seven declared fields, the deliberate absence of `dependencies` and `devDependencies`, the absent fields the minimalism mandate excludes, CommonJS resolution with no `type` field, and the `engines` floor documented rather than enforced. |
| README: eight sections and captured output | 10 | The eight required sections in order, 24 sample blocks captured from real runs, the end-to-end run path from `node --version` to the restored prompt, the invalid-`PORT` and bind-failure transcripts, and the platform notes for PowerShell and for the Windows `npm start` wrapper. |
| Acceptance gate execution and regression | 9 | The sixteen specification gates executed as ordered shell procedures (functional, performance, configuration, documentation) plus the both-product regression runs that kept the pre-existing taskboard's 503-test suite and its HTTP surface green throughout. |
| **Total** | **54** | |

## 2.2 Remaining Work Detail

| Category | Hours | Priority |
|---|---|---|
| Decide and, if adopted, diagnose the post-bind `accept()` failure that is currently silent | 2 | High |
| Run the sixteen acceptance gates on Node 18.0.0 itself to prove the documented floor | 2 | High |
| Restore documentation for the pre-existing taskboard displaced by the root README | 2 | Medium |
| Clean-checkout hand-over and release tag at the documented Node floor | 1 | Medium |
| Record the three code-level deviations in the specification kept beside the code | 1 | Low |
| Independent zero-knowledge read of the README, including the Windows exit-status caveat | 1 | Low |
| **Total** | **9** | |

## 2.3 Basis of the Estimate

Completed hours are measured from what the tree contains and what was exercised: 152 lines of deliberately contract-bound server code, a 376-byte manifest, a 320-line document whose samples are real captures, and a gate set that was executed repeatedly against the running server rather than once. Remaining hours cover only the six items above; each traces to a requirement in the specification (the floor in the portability requirement, the failure taxonomy in the lifecycle requirement, the three-file delivery in the structure requirement) or to the consequences of a recorded divergence. Confidence is high on completed hours, because file size, gate breadth and runtime evidence are directly observable, and medium on the two decision-dependent items, where the work depends on a choice the maintainer has not yet made.

# 3. Test Results

| Area / Category | Framework | Tests | Passed | Failed | Coverage | What This Proves |
|---|---|---|---|---|---|---|
| HTTP response contract and routing | Manual `curl` probes against the running server | 9 | 9 | 0 | N/A | `GET /hello` returns `200`, `Content-Type: text/plain` and exactly 11 body bytes; the catch-all returns `404`, `Not Found` and 9 body bytes for an unknown path, a wrong method, a trailing slash, a case-varied path, the root and a `HEAD` request, with no `Allow` header anywhere |
| Port configuration and fatal errors | Manual environment-variable runs | 12 | 12 | 0 | N/A | Eight invalid values (`abc`, `30.5`, `1e3`, `65536`, `80`, `1023`, `0`, `-1`) each exit 1 with the exact fixed message and empty stdout; the 1024 and 65535 edges bind and answer `200`; a duplicate bind exits 1 while the first server keeps serving |
| Process lifecycle and signals | Manual console and signal runs | 3 | 3 | 0 | N/A | A genuine console CTRL+C prints `Server shutting down` once, exits 0, leaves stderr empty and releases the port; `npm start` reaches the same startup line; a closed console pipe does not end the server |
| Performance targets | Manual loopback load runs | 3 | 3 | 0 | N/A | 50 measured requests give a 0.001176 s median against the 0.010 s threshold; 100 requests at concurrency 20 tally `100 200`; memory grows 2,120 KiB over 1,000 requests against a 10,240 KiB bound |
| Manifest and documentation gates | `node -e` manifest print, dependency-key grep, documented run walk | 4 | 4 | 0 | N/A | The manifest prints the seven specified values in order and contains no dependency field; every command the README publishes reproduces its documented output, including npm's leading blank line |
| Repository ignore rules | `git check-ignore` probes | 15 | 15 | 0 | N/A | All 26 ignore rules still match the artefacts they name, the three delivered files and the taskboard sources stay tracked, and no Node artefact rule was introduced |
| Taskboard unit and application suite | pytest 9 with coverage.py | 503 | 498 | 5 | 99.62% | The pre-existing taskboard's routes, services, validation, filters, seeding and configuration behave as their tests state, with the coverage floor of 85 % reached |
| Taskboard HTTP surface | Manual `curl` route probes | 11 | 11 | 0 | N/A | Seven pages and the stylesheet answer `200`, two unknown paths answer `404`, an invalid status filter answers `400` and a status change answers `302` |

Totals across everything executed: 560 checks, 555 passed, 5 failed. The 5 failures are the five Windows-only assertions in `tests/test_config.py` (`test_resolve_database_path_joins_a_relative_value`, `test_resolve_database_path_ignores_the_working_directory`, and the three `test_create_app_reports_an_unusable_database_on_one_line` cases); they assert POSIX separators against a value written with `/` and a raw path against a message where `%r` doubles every backslash. The three files involved are unchanged from the branch baseline, so the failures are that baseline's own Windows condition, not a regression.

**Not Covered**

- **Node 18.0.0 itself.** Every acceptance gate ran on Node v22.24.0. The floor is documented in `package.json` and the README but is not enforced by the runtime, and the shutdown/keep-alive behaviour was only measured on four separate 18.x builds. A human should run the sixteen gates once on 18.0.0 before release.
- **The shutdown close-callback's error branch (`server.js:106-108`).** The window that produces it — a `SIGINT` arriving between `listen()` and the `'listening'` tick — cannot be forced from outside the process. The branch body was exercised directly against a never-opened server; no product-level reproduction exists, and it is observationally equivalent to a normal drain (both end at exit 0).
- **The stderr stream's `'error'` listener (`server.js:137`).** Both of its write paths end the process by design, so a broken stderr pipe cannot be distinguished from a working one by output or exit status.
- **A post-bind `accept()` failure.** It is absorbed with no diagnostic, so there is nothing to observe; the only check available is that the server keeps answering after such a fault.
- **Malformed HTTP requests.** Parsing failures are delegated to the Node runtime's default `400`/`431` handling and were not asserted by any check executed here.
- **The `.gitignore` rationale comment.** No test reads it; only the ignore rules it explains are checked.
- **The Windows `npm start` wrapper status.** The `Terminate batch job (Y/N)?` prompt and shell status of 1 are documented from observation, not asserted by any automated check.
- **Automated coverage for the server itself.** No test framework, no `tests/` directory and no coverage figure exist for the Node deliverable, by design: the specification forbids a test dependency and substitutes the manual gate set above. Coverage is recorded as N/A rather than estimated.

# 4. Runtime Validation & UI Verification

The Node server has no user interface, no static assets and no browser surface — its entire interface is a TCP socket and two console streams — so no browser session or screenshot applies to it. The repository's other product, the Flask taskboard, does render pages, and those were driven over HTTP.

- ✅ **Server start-up and bind** — one stdout line naming the resolved port, empty stderr, and the listening socket owned by the launched process.
- ✅ **`GET /hello`** — `HTTP/1.1 200 OK`, `Content-Type: text/plain`, an 11-byte `Hello world` with no trailing newline.
- ✅ **Catch-all and method mismatch** — `404` `Not Found` for `/invalid`, `/hello/`, `/HELLO`, `/`, `/hel%6Co`, `POST`, `PUT` and `OPTIONS`; a `HEAD` request returns the headers with zero body bytes; no `Allow` header anywhere.
- ✅ **Per-request logging** — 1,111 lines in one session, zero format failures, the startup line first, and each request's line on disk before its response is readable.
- ✅ **Port override, range edges and rejection** — 32400, 32402, 1024 and 65535 each bound and served `200`; eight invalid values each exited 1 with the fixed message and bound nothing.
- ✅ **CTRL+C shutdown** — a genuine console control event to the server's own console printed `Server shutting down` once, exited 0, wrote nothing to stderr, released the port, and the follow-up connection was refused.
- ✅ **Duplicate bind** — a second instance printed the exact `EADDRINUSE` line, exited 1, and the first server kept answering `200`.
- ✅ **`npm start`** — npm's leading blank line and banner, then `> node server.js`, then the startup line, and `200` on the documented route.
- ⚠ **`npm start` shutdown on Windows** — the server itself exits 0 after the shutdown line, but the `npm.cmd` wrapper then asks `Terminate batch job (Y/N)?` and the shell reports status 1, exactly as the README states.
- ✅ **Taskboard pages over the seeded database** — `/`, `/tasks`, `/tasks/1`, `/tasks/new`, `/tasks/1/edit`, `/project` and `/static/css/app.css` at `200`, `/nope` and `/tasks/99999` at `404`, `/tasks?status=bogus` at `400`, and a status change at `302`.

**Never exercised at runtime:** the shutdown close-callback's error branch, a post-bind `accept()` failure, malformed HTTP request handling, and any run on Node 18.0.0 itself. The server has also never been driven by anything other than loopback `curl` clients and short concurrency bursts — no load generator, no long-duration soak, and no traffic from another interface beyond a single address-reachability probe.

# 5. Compliance & Quality Review

## 5.1 Compliance Matrix

| # | Deliverable | What it must satisfy | Verified status now | Progress |
|---|---|---|---|---|
| 1 | Response contract on two routes | `200` `Hello world` / `404` `Not Found`, `Content-Type: text/plain`, no `405`, no `Allow` | Pass — status line, header and body bytes observed on a live socket | ✅ 100% |
| 2 | Routing matrix and method matching | Exact, case-sensitive method-and-path match; query ignored; catch-all for everything else | Pass — nine distinct targets plus `HEAD` behave as specified | ✅ 100% |
| 3 | Port configuration and validation | Default 3000 once, digit check, 1024–65535, exact messages, exit 1 before bind | Pass — twelve runs against both branches and both range edges | ✅ 100% |
| 4 | Fatal error reporting | `EADDRINUSE` and generic bind failure on stderr, exit 1, no `close()`, no internal detail in a response | Pass — exact message, exit 1, first server unaffected | ✅ 100% |
| 5 | Clean shutdown | One-shot guard, drain through `server.close()`, exit 0, no output truncation | Pass — genuine console event, exit 0, empty stderr, port released | ✅ 100% |
| 6 | Observability contract | Startup, per-request and shutdown lines on stdout; two failure classes on stderr | Pass for all five named lines; a post-bind `accept()` failure produces no diagnostic (divergence 4) | ⚠ 85% |
| 7 | Console resilience | A closed output pipe must not end a serving process | Pass — three requests answered with the pipe read end closed | ✅ 100% |
| 8 | Manifest and zero-dependency posture | Seven fields exactly, no dependency fields, no lockfile | Pass — printed values match, dependency-key count is 0 | ✅ 100% |
| 9 | Documentation | Eight sections in order, captured samples, executable zero-knowledge path | Pass — 24 sample blocks against real runs, every documented command reproduced | ✅ 100% |
| 10 | Change-set containment | Only the three declared paths committed | Partial — a three-line comment correction in `.gitignore` is also committed (divergence 7) | ⚠ 85% |
| 11 | Portability to the documented floor | No API above Node 18.0.0, CommonJS, floor documented | Partial — surface inspection clean and four 18.x builds exercised for shutdown, but the gate set ran on v22.24.0 only | ⚠ 90% |
| 12 | Code quality | No placeholders, dead code or unfinished bodies; comments only where reasoning is non-obvious | Pass — zero placeholder hits, five rationale comment blocks, one module-level mutable binding plus one function-scoped flag | ✅ 100% |

## 5.2 AAP & Rule Divergences and Gaps

| # | What the AAP/Rule Required | What Was Delivered Instead | Why It Diverged | Impact | Remediation |
|---|---|---|---|---|---|
| 1 | Three files, all created, because "the checkout is empty, so nothing is updated or deleted" | `README.md` was updated, not created: the checkout tracked an 18-byte stub reading `NEW PRODUCT TEST`, which the eight-section document replaced (`README.md:1-320`) | The file the specification names already existed in a repository that also carries a pre-existing application | The Flask taskboard no longer has a README of its own; the root document describes only the Node server | Restore a taskboard README, or move the Node documentation into its own file |
| 2 | "The only mutable state is the `shuttingDown` boolean" | A function-scoped `let bound = false` inside `startServer` (`server.js:119`), set at `:131` once the bind completes | It is the only way to tell a pre-bind bind failure from a post-bind `accept()` failure without adding console output or a third exit status; the module-level mutable count is still one (`server.js:13`) | None observable at runtime | None, unless the sentence is meant to cover function-local bindings; then it needs a clause |
| 3 | The close callback's body is exactly `if (process.exitCode === undefined) { process.exitCode = 0; }` | The delivered callback prefixes `if (closeError) { return; }` before that statement (`server.js:106-108`) | The callback's parameter had to be read rather than left unused, and every other use would add output or an exit status the console and exit-status allowances forbid | None — a completed drain still exits 0, and a status already set is never overwritten | None; record it if the specification is kept beside the code |
| 4 | The failure table names only `PORT` validation and bind failures | A post-bind `accept()` failure is absorbed silently: no start-failure wording, no exit status, no diagnostic on either stream (`server.js:124-127`) | The console allowance fixes the surface at three stdout lines and two stderr classes, so a third class would depart from it | An operator sees no signal if the process ever exhausts descriptors; it keeps serving rather than exiting | Decide whether a diagnostic is worth departing from the fixed console contract, and add it deliberately |
| 5 | No line over ~100 characters | `README.md:293` is 151 characters and `:306` is 131 | Both are captured program messages whose wording the specification fixes character for character, which outranks the style target | Cosmetic only; both are verbatim program output | None |
| 6 | Eight README sections carrying the specified content | PowerShell equivalents (`$env:PORT = "4000"; node server.js`) and a `curl.exe` note were added inside two of the eight sections | Windows PowerShell 5.1 has no `VAR=value` command prefix and aliases `curl` to `Invoke-WebRequest`, so the documented commands were not executable as written on the host the gates ran on | None on the product; POSIX readers still get the documented commands unchanged | None |
| 7 | "Code generation commits only these three paths" | `.gitignore` also carries a three-line correction to its distribution-build rationale comment (blob `19492d2` → `1ac36bd`); no ignore rule was added, removed or renamed — 26 rules, same set and order | The comment described a build-backend state the delivered tree does not have, so it would have been a false statement directly above the rules it explains | None behavioural; a reader diffing the branch against the plan sees one unplanned path | Accept it, or revert the comment if three-path containment matters more than the note's accuracy |

No divergence from a user-specified rule is possible here: no user rules were supplied for this work, so the prohibitions in the specification are the operative constraint set.

**Divergence 4 — the silent post-bind failure.** The listener attaches an `'error'` handler before binding, which is exactly what the lifecycle requirement asks for, and that handler treats a bind failure correctly. A fault that arrives after the socket is bound — descriptor exhaustion surfacing on `accept()` — reaches the same handler but is deliberately classified as not-a-start-failure, so the server neither prints the start-failure wording nor sets an exit status; it keeps serving and says nothing. The choice is defensible: the console surface is fixed at five named lines, and adding a sixth class would break the observability contract the README publishes. What the reader must decide is whether silence is the right operational trade for a server that may be left running. The evidence to open is `server.js:119` (the `bound` flag), `server.js:124-127` (the classification) and `README.md:211` onwards (the published shutdown and failure narrative). The maintainer chooses between accepting the silence and recording it, or extending the contract.

**Divergence 1 — the displaced README.** The repository tracked an 18-byte `README.md` (`NEW PRODUCT TEST`) belonging to the pre-existing taskboard. The delivery replaced that content with the eight-section Node document, because the specification fixes `README.md` at the repository root as the place its documentation lives. The consequence is not cosmetic: a clone of this branch documents the tutorial server and nothing about the taskboard, whose users now have to read the code. The evidence is the baseline blob at `origin/main:README.md` and the delivered `README.md:1-320`, whose section list contains no taskboard content and whose text deliberately does not mention it. The maintainer decides whether the two products share one README or each gain their own.

**Divergences 2 and 3 — two lines beyond the specified code.** Both additions exist to satisfy a stronger requirement than the one they appear to violate. The bind-completion flag is the only mechanism that distinguishes a start failure from a runtime failure without new output, and the close-callback early return is the only way to read the callback's argument without adding a diagnostic. Neither changes an observable behaviour: a normal drain still exits 0, a close that could not run leaves the status unset, and a status a fatal path already set is never overwritten. The evidence is `server.js:106-108`, `:119`, `:124-127` and the single module-level `let` at `:13`. The maintainer's only task is to record them where the specification is kept, so a later reader does not mistake intended behaviour for drift.

**Divergence 7 — the fourth committed path.** The delivery's change set is four paths rather than three. The extra one is a three-line comment correction in `.gitignore`, made because the original note explained the distribution-build rules by pointing at a `[build-system]` table that the delivered tree does not declare. The ignore rules themselves are untouched: 26 rules, identical set and order, and `git check-ignore` confirms both that the delivered files stay tracked and that no Node artefact rule was introduced. The maintainer either accepts the correction as documentation accuracy or reverts it to keep the change set at exactly three paths.

# 6. Risk Assessment

| Risk | Category | Severity | Probability | Mitigation | Status |
|---|---|---|---|---|---|
| The documented Node floor has never been gate-tested: `engines.node` is advisory, npm only warns, and every acceptance run used v22.24.0 | Technical | Medium | Medium | Run the sixteen gates on Node 18.0.0 as part of the release checklist, or pin the runtime in whatever image the project ships | Open |
| A post-bind `accept()` failure is absorbed with no diagnostic and no exit status, so the process can stay up while refusing connections | Technical | Medium | Low | Monitor liveness from outside the process, or add one bounded diagnostic with the console-contract change that permits it | Open |
| The listener binds every interface with no authentication, and the per-request line logs the full request target, so a credential placed in a query string reaches captured stdout | Security | Medium | High | Bind loopback or put an authenticating proxy in front; keep secrets out of URLs; treat captured output as sensitive | Accepted and documented |
| Plaintext HTTP only — no TLS, no certificate handling | Security | Low | Low | Terminate TLS at a local proxy if the port is ever exposed beyond a workstation | Accepted by design |
| Log volume is unbounded: one line per request, no sampling, no rotation | Operational | Low | High | Redirect stdout to a rotating sink and age the files; the process itself retains nothing | Accepted by design |
| No supervision: no restart-on-crash, and `SIGTERM` is unhandled, so a supervisor that sends it will not run the drain | Operational | Low | Medium | Run under a supervisor configured to send `SIGINT` or to restart on exit | Accepted by design |
| On Windows, `npm start` plus CTRL+C reports shell status 1 through the `npm.cmd` wrapper although the server exits 0 | Operational | Low | High | Prefer `node server.js` in scripted contexts, and treat the wrapper's status as non-authoritative | Documented in the README |
| The pre-existing taskboard in the same repository has five failing Windows-only assertions and a packaging build that fails on the flat layout, so a whole-repository suite run is not green | Integration | Medium | High | Fix the path handling and the package layout in the taskboard, keeping the Node deliverable's own gate separate until then | Open, pre-existing |

# 7. Visual Project Status

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Hours Breakdown
    "Completed Work (54h)" : 54
    "Remaining Work (9h)" : 9
```

| Status | Hours | Share |
|---|---|---|
| Completed Work | 54 | 86% |
| Remaining Work | 9 | 14% |
| **Total** | **63** | **100%** |

**Remaining work by priority**

| Priority | Items | Hours |
|---|---|---|
| High | Decide the silent post-bind `accept()` failure; run the gates on Node 18.0.0 | 4 |
| Medium | Taskboard documentation; clean-checkout hand-over and tag | 3 |
| Low | Record the three code-level deviations; independent zero-knowledge read | 2 |

**Delivered capability at a glance**

| Capability | State |
|---|---|
| Two-route HTTP contract and catch-all | Complete and verified |
| Port configuration and validation | Complete and verified |
| Request, startup and shutdown logging | Complete and verified |
| Signal handling and clean drain | Complete and verified |
| Bind-failure reporting | Complete and verified |
| Manifest and zero-dependency posture | Complete and verified |
| Documentation with captured output | Complete and verified |
| Runtime failure diagnostics beyond the named classes | Silent by decision — open item |
| Portability proof at the documented floor | API-clean, gate run outstanding |

# 8. Summary & Recommendations

The project is **86% complete**: 54 of 63 hours of specification-scoped work are delivered and verified, with 9 hours remaining in six small, named items. What exists is a finished, runnable teaching artefact whose every published behaviour was driven on a live socket: the two-route contract, the catch-all that also covers a wrong method on the right path, one validated configuration point, three fixed console formats, a clean drain on CTRL+C, and two distinct bind-failure messages. The measured non-functional targets hold with margin — a 0.001176 s median against a 0.010 s threshold, `100 200` at concurrency 20, and 2,120 KiB of memory growth across 1,000 requests against a 10,240 KiB bound.

Documentation is the part most often left half-finished in work of this kind, and here it is the strongest asset: eight sections in the specified order, 24 sample blocks captured from real runs rather than written from the specification, and a run path that a reader with no prior knowledge can execute from `node --version` through to the restored shell prompt. The manifest proves the zero-dependency claim by absence rather than by assertion, and the repository's ignore rules still cover the pre-existing application's artefacts without a single Node rule being added.

The remaining work is decisions and proof, not implementation. Two items are worth scheduling first: the post-bind `accept()` failure is currently silent, which is defensible against a fixed five-line console contract but is an operational blind spot worth a deliberate choice; and the sixteen gates have only ever run on Node v22.24.0, so the documented 18.0.0 floor is proven by API inspection and by four targeted 18.x experiments rather than by the full gate set. Neither blocks a reader from using the server; both block a confident claim that the floor and the failure taxonomy are exactly as specified.

The critical path to a shippable hand-over is short: decide the failure-diagnostic question, run the gates once on the floor version, restore documentation for the taskboard that shares the repository, then hand over from a clean checkout and tag the release. That is five hours of the nine, and it converts an already-verified deliverable into one whose every claim has been executed on the runtime it names.

| Measure | Value |
|---|---|
| Specification requirements met | 38 of 41 fully, 3 partially, 0 not started |
| Acceptance gates executed | 16 of 16, all passing |
| Measured latency median | 0.001176 s against a 0.010 s threshold |
| Concurrency tally | `100 200` — 100 responses, all `200` |
| Memory growth per 1,000 requests | +2,120 KiB against a 10,240 KiB bound |
| Repository suite | 503 tests, 498 passed, 5 pre-existing Windows-only failures, 99.62 % coverage |
| Completion | 86% — 54 h of 63 h |

**Recommendations.** Treat the server as ready for its documented purpose — a foreground teaching reference on a developer workstation — and release it once the floor run and the diagnostic decision are closed. Do not add authentication, TLS, rate limiting, a process manager or a framework to close the accepted risks: each is explicitly out of scope, and the honest fix for an exposure concern is a loopback bind or an external proxy, not a change to this file. Keep the manual gate set executable as written — it is the only regression evidence the server has — and record the three code-level deviations where the specification lives, so the next reader spends their time on the remaining decisions rather than re-deriving why two lines exist.

# 9. Development Guide

This repository holds two products that share one checkout and one ignore file. The Node server is three files at the repository root; the pre-existing Flask taskboard is `app/`, `tests/`, `seed.py`, `Welcome.py`, `pyproject.toml` and its requirements files. Every command below was executed on this host in a checkout of this branch.

### 9.1 Prerequisites

- **Node.js 18.0.0 or newer** for the server (`node --version`; v22.24.0 was used for every run here).
- **npm** only because `npm start` is offered as an alternative to `node server.js`.
- **Python 3.12 or newer** for the taskboard (`pyproject.toml` requires `>=3.12`; 3.13.13 was used here), with `pip`.
- No global package, service, database server or credential. SQLite is embedded in CPython.

### 9.2 Line Endings

The committed blobs are LF. If a fresh checkout shows CRLF (`git ls-files --eol` reporting `w/crlf`), normalise it once before byte-level comparisons:

```powershell
git config --local core.autocrlf false
$files = git ls-files; foreach ($f in $files) { if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force } }
git checkout -- .
```

### 9.3 Environment Setup and Dependencies

The Node server needs nothing installed:

```powershell
cd <repository root>
node --check server.js        # the whole build; exit 0, no output
```

The taskboard needs a virtual environment and its pinned dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --no-input -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check        # "No broken requirements found."
```

`pip freeze` lists 15 packages, because pytest pulls the Windows-only `colorama`. There is no `pytest` on `PATH`: always invoke `.\.venv\Scripts\python.exe -m <tool>`, and always from the repository root.

### 9.4 Application Startup

Start the server (it stays in the foreground):

```powershell
node server.js
# Server listening on port 3000
```

Choose another port, or start it through npm:

```powershell
$env:PORT = "4000"; node server.js
npm start
```

Run the taskboard:

```powershell
.\.venv\Scripts\python.exe -m flask --app app init-db    # "Initialized the database."
.\.venv\Scripts\python.exe -m flask --app app seed-db    # "Seeded 1 project, 5 members, 12 tasks, 8 comments."
.\.venv\Scripts\python.exe -m flask --app app run --host 127.0.0.1 --port 3001
```

Stop a foreground server with CTRL+C — `Server shutting down`, exit status 0. To stop a background one, kill the pid that owns its port, never by image name:

```powershell
$pid = (Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess; taskkill /PID $pid /F
```

### 9.5 Verification Steps

Functional contract and logging:

```powershell
curl.exe -s -i http://127.0.0.1:3000/hello     # 200, Content-Type: text/plain, body Hello world
curl.exe -s -i http://127.0.0.1:3000/invalid   # 404, body Not Found
curl.exe -s -i -X POST http://127.0.0.1:3000/hello   # 404, no Allow header
```

Configuration rejection and exit status:

```powershell
$env:PORT = "abc"; node server.js; "exit=$LASTEXITCODE"
# stderr: Error: invalid PORT "abc". PORT must be an integer between 1024 and 65535.   exit=1
$env:PORT = "80"; node server.js; "exit=$LASTEXITCODE"
# stderr: Error: PORT 80 is out of range. Choose an integer between 1024 and 65535; ...
```

Bind failure — with the server already holding the port, start a second one:

```powershell
node server.js
# stderr: Error: port 3000 is already in use. Stop the process running it, or choose a free port ...
```

Latency and concurrency:

```powershell
1..55 | ForEach-Object { curl.exe -s -o NUL -w "%{time_total}`n" http://127.0.0.1:3000/hello } |
  Select-Object -Skip 5 | Sort-Object { [double]$_ } | Measure-Object -Average
```

```bash
# from Git bash: 100 requests, 20 at a time — expect a single line "100 200"
seq 1 100 | xargs -P 20 -I{} curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/hello | sort | uniq -c
```

Manifest and zero-dependency evidence:

```powershell
node -e "const p=require('./package.json'); console.log(JSON.stringify({n:p.name,v:p.version,d:p.description,m:p.main,s:p.scripts.start,e:p.engines.node,k:p.keywords}))"
(Select-String -Path package.json -Pattern '"(dependencies|devDependencies)"' | Measure-Object).Count   # 0
```

Taskboard routes and suite:

```powershell
foreach ($r in @('/','/tasks','/tasks/1','/tasks/new','/tasks/1/edit','/project','/static/css/app.css','/nope','/tasks/99999','/tasks?status=bogus','/tasks/1/status')) { "$r -> " + (curl.exe -s -o NUL -w "%{http_code}" "http://127.0.0.1:3001$r") }
```

```powershell
.\.venv\Scripts\python.exe -m pytest -q tests\test_seed.py --no-cov   # 38 passed
$env:CI="true"; .\.venv\Scripts\python.exe -m pytest -q               # 498 passed, 5 failed, 99.62 % coverage
```

### 9.6 Example Usage

In one terminal run `node server.js`; in a second, walk the documented path:

```powershell
curl.exe http://127.0.0.1:3000/hello
# Hello world

curl.exe -i http://127.0.0.1:3000/invalid
# HTTP/1.1 404 Not Found
# Content-Type: text/plain
# ...
# Not Found
```

The first terminal shows one line per request:

```
Server listening on port 3000
2026-12-16T01:23:52.081Z GET /hello
2026-12-16T01:23:52.111Z GET /invalid
```

Return to the first terminal and press CTRL+C: `Server shutting down`, then the prompt, exit status 0.

### 9.7 Troubleshooting

- **`curl` in PowerShell 5.1 fails with "missing mandatory parameters: Uri"** — `curl` is an alias for `Invoke-WebRequest`. Use `curl.exe`, as the README documents.
- **`$env:PORT` on one line and `node server.js` on the next** — PowerShell has no `VAR=value command` prefix. Set the variable in its own statement, or use Git bash where `PORT=4000 node server.js` works.
- **A script-delivered SIGINT does nothing** — `kill -INT` from Git bash and `process.kill(pid, 'SIGINT')` from Node both fail to reach the server on Windows. Press CTRL+C in a real console, or deliver a genuine `CTRL_C_EVENT` (`AttachConsole` + `GenerateConsoleCtrlEvent`) to the server's own console.
- **`npm start` then CTRL+C reports status 1** — the server exits 0; the `npm.cmd` wrapper raises `Terminate batch job (Y/N)?` and the shell reports 1. Answer `Y`; use `node server.js` where an exit status matters.
- **A run on `PORT=1024`–`1025` or another low port fails with `EACCES`** — the port is inside an OS-reserved range. Choose a higher port.
- **`ps -o rss=` fails with "unknown option -- o"** — MSYS `ps` rejects it. Read resident memory as `(Get-Process -Id <pid>).WorkingSet64/1024`.
- **The venv interpreter prints "Actual environment location may have moved…"** — harmless output of a checkout reached through a junction.
- **pytest reports 5 failures in `tests/test_config.py`** — expected on Windows: those assertions encode POSIX path separators and the raw form of a `%r`-quoted message. Fix the path handling in `app/config.py`, not the tests.
- **`pip install .` fails with "Multiple top-level packages discovered in a flat-layout"** — expected on this checkout; setuptools sees the extra top-level directories. Install from `requirements-dev.txt` instead.

# 10. Appendices

## Appendix A — Command Reference

| Purpose | Command |
|---|---|
| Build check for the server | `node --check server.js` |
| Run the server | `node server.js` |
| Run through npm | `npm start` |
| Override the port (PowerShell) | `$env:PORT = "4000"; node server.js` |
| Override the port (POSIX shell) | `PORT=4000 node server.js` |
| Contract probe | `curl.exe -s -i http://127.0.0.1:3000/hello` |
| Rejection probe | `$env:PORT = "abc"; node server.js; "exit=$LASTEXITCODE"` |
| Stop the process holding a port | `$pid = (Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess; taskkill /PID $pid /F` |
| Compile the taskboard sources | `.\.venv\Scripts\python.exe -m compileall -q app seed.py Welcome.py tests` |
| Initialise and seed the database | `.\.venv\Scripts\python.exe -m flask --app app init-db` then `seed-db` |
| Run the taskboard | `.\.venv\Scripts\python.exe -m flask --app app run --host 127.0.0.1 --port 3001` |
| Run one test module | `.\.venv\Scripts\python.exe -m pytest -q tests\test_seed.py --no-cov` |
| Run the whole suite with the coverage gate | `$env:CI="true"; .\.venv\Scripts\python.exe -m pytest -q` |
| Check installed dependencies | `.\.venv\Scripts\python.exe -m pip check` |
| Verify ignore rules | `git check-ignore -v <path>` |

## Appendix B — Port Reference

| Port | Used by | Notes |
|---|---|---|
| 3000 | Server default | Bound by `node server.js` and `npm start`; the address the README documents |
| 1024–65535 | Server accepted range | Inclusive; validation runs before any socket exists |
| below 1024 | Refused by validation | Privileged range, rejected with the out-of-range message and exit 1 |
| 4000, 8080 | Documented examples | The two override examples published in the README |
| 3001 | Taskboard development server | Any free port works; the README does not document the taskboard |
| 5000 | Flask's own default | Not used here; the commands above pass an explicit port |

## Appendix C — Key File Locations

| Path | Contents |
|---|---|
| `server.js` | The whole server: constants, port resolution, logging, response helper, both handlers, dispatcher, lifecycle and entry point (152 lines) |
| `package.json` | Seven metadata fields, `scripts.start`, `engines.node`; no dependency fields (376 bytes) |
| `README.md` | Eight sections with 24 captured sample blocks (320 lines) |
| `.gitignore` | 26 ignore rules for the Python product's artefacts; no Node rule, because the server generates nothing |
| `app/` | The pre-existing Flask taskboard: `config.py`, `db.py`, `models.py`, `templating.py`, `validation.py`, `blueprints/`, `services/` |
| `tests/` | Nine pytest modules covering the taskboard |
| `pyproject.toml` | Pytest options and the 85 % coverage floor |
| `requirements.txt`, `requirements-dev.txt` | Pinned runtime and development dependencies |
| `seed.py`, `Welcome.py` | Sample-data seeder and the taskboard entry point |
| `app/schema.sql` | Database schema applied at start-up |

## Appendix D — Technology Versions

| Component | Version used | Requirement |
|---|---|---|
| Node.js | v22.24.0 | 18.0.0 or newer; nothing above the 18.0.0 API surface is used |
| npm | 10.9.9 | Any version able to run `scripts.start` |
| Python | 3.13.13 | 3.12 or newer |
| Flask, pytest, coverage.py and the rest of the pinned set | 15 installed packages | As pinned in `requirements-dev.txt` |
| SQLite | Embedded in CPython | No server, no driver install |

## Appendix E — Environment Variable Reference

| Variable | Product | Default | Effect |
|---|---|---|---|
| `PORT` | Server | `3000` | Port to bind; must be a whole decimal integer in 1024–65535. Absent or blank means the default. An invalid value prints one stderr line and exits 1 before binding |
| `DATABASE` | Taskboard | `instance/taskboard.sqlite3` | SQLite file path; a relative value resolves against the repository root and the schema is applied on demand |
| `SECRET_KEY` | Taskboard | a visibly fake development value | Flask session signing key; set a real one before exposing the taskboard |
| `CI` | Test runs | unset | Set to `true` to keep pytest in non-interactive mode |

## Appendix F — Developer Tools Guide

| Need | Tool | Note |
|---|---|---|
| Syntax check | `node --check` | The entire build for the server; there is no bundler, transpiler or linter |
| HTTP client | `curl.exe` | Use the `.exe` form in PowerShell; `curl` there is an alias for `Invoke-WebRequest` |
| Concurrency and timing probes | `seq`, `xargs`, `sort`, `awk` from Git bash | Present in the Git installation; the `bash` on `PATH` is the WSL shell, which is different |
| Memory sampling | `(Get-Process -Id <pid>).WorkingSet64/1024` | MSYS `ps` rejects `-o rss=` |
| Signal testing | A real console, or `AttachConsole` + `GenerateConsoleCtrlEvent` | Scripted `kill -INT` does not reach the process on Windows |
| Python tooling | `.\.venv\Scripts\python.exe -m <tool>` | There is no `pytest` or `flask` executable on `PATH` |
| Style checking | None | The project ships no linter, formatter or type checker, and none should be added |

## Appendix G — Glossary

| Term | Meaning |
|---|---|
| AAP | Agent Action Plan — the technical specification this delivery was measured against |
| Catch-all | The single branch that answers every method and path other than `GET /hello` with `404` |
| Drain | The shutdown sequence: stop accepting connections, let open ones finish, then exit |
| `EADDRINUSE` | The error a bind raises when another process already holds the port |
| Gate | A named acceptance procedure with an exact command and an observable expected result |
| `HEAD` | An HTTP method identical to `GET` except that the response body is omitted |
| Keep-alive | A connection reused across requests; an idle one can hold a shutdown open on some Node versions |
| Zero-knowledge path | A documentation route a reader can follow with no prior knowledge of the repository |
