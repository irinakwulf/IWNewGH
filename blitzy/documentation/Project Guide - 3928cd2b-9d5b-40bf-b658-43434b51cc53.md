# 1. Executive Summary

## 1.1 Project Overview

This project sets the repository's root `README.md` to read `NEW PRODUCT TEST` and nothing else: one plain-text line of 16 ASCII characters plus a single line feed — 17 bytes, no heading marker, no decoration, no second line — with every other path left byte-identical. It is a documentation-only change to a repository that otherwise holds a working Flask task-board application: 27 Python modules, 13 Jinja templates, a SQLite schema and a 503-test suite. Its audience is anyone who lands on the repository's front page.

## 1.2 Completion Status

8.0 hours completed out of 12.0 total hours = **67% complete** (8.0 ÷ (8.0 + 4.0) = 66.67%, rounded to 67%). All 21 requirements are delivered and verified; the 4.0 remaining hours are the reconciliation and hardening the change makes necessary.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Completion — 67% Complete
    "Completed Work (8h)" : 8
    "Remaining Work (4h)" : 4
```

| Metric | Value |
|---|---|
| Total Hours | 12.0 |
| Completed Hours (Baseline: Human with agentic-assist) | 8.0 |
| Remaining Hours | 4.0 |
| AAP-scoped Completion | 67% |

## 1.3 Key Accomplishments

- `README.md` reads exactly `NEW PRODUCT TEST` — 17 bytes, one line, no BOM, no CR, no decoration — proven by `cmp`, `od` and byte count.
- The 494-line predecessor was replaced wholesale in `8f4e70d` (+1 / −494); all 52 other tracked paths are byte-identical.
- Zero machine consumers: no packaging `readme` field, no runtime, template, CLI or CI reader — all 362 README reference lines are prose.
- A 12-mutant battery proves the checks discriminate: CRLF, BOM, heading, re-casing, NUL terminator, trailing space and empty file all caught.
- Whole-package gate green: 503 tests in 24.7 s at 99.62% coverage against an 85% floor.
- The application boots and serves 12 routes; seeding fills 1 project, 5 members, 12 tasks and 8 comments.
- The delivered bytes are what `origin/main` carries, so the change is live on the default branch.

## 1.4 Critical Unresolved Issues

**5 open items; none of the three requested requirements (R1, R2, R3) is open — all three are delivered and verified.**

| Issue | Impact | Owner | ETA |
|---|---|---|---|
| 258 line-range citations of the predecessor README (250 in `blitzy/documentation/Technical Specifications.md`, 8 across four `Project Guide` files) now point at content that no longer exists | Internal documentation describes a file shape the repository no longer has | Documentation owner | 2h |
| The docstring at `tests/test_seed.py:10-11` still names `README.md` as the source of the `init-db`/`seed-db` instructions | Misdirects a reader looking for operating guidance | Development | 0.5h |
| No automated guard on the 17-byte contract — no CI check, no `.gitattributes`, no test | A later edit can silently reintroduce a CRLF, BOM or heading marker | Repository maintainer | 0.5h |
| No test asserts the delivered content | The contract rests on manual byte checks rather than on the suite | Development | 0.5h |
| The README product name differs from the package identity in `pyproject.toml` (`name = "taskboard"` and its task-board description) | A future PEP 621 `readme` field would publish the three words as the package long description | Product owner | 0.5h |

## 1.5 Access Issues

No access issue was found: the project provisions from a local virtual environment and needs no server, broker, container or external endpoint.

| System/Resource | Type of Access | Issue Description | Resolution Status | Owner |
|---|---|---|---|---|
| Configured Python package index | Read access for `pip install -r requirements-dev.txt` | The pinned versions (`pytest 9.1.1`, `packaging 26.3`) are ahead of the public index line, so installation must use the environment's configured index rather than the public one | Verified — all 14 pins installed, `pip check` clean | Environment owner |

## 1.6 Recommended Next Steps

1. **[High]** Add an automated byte check for `README.md` so the contract cannot drift silently.
2. **[Medium]** Re-anchor the 258 predecessor-README citations.
3. **[Medium]** Add a test asserting the exact 17 bytes.
4. **[Low]** Decide the product identity: align `pyproject.toml`, or record the split as intended.
5. **[Low]** Refresh the README-citing docstring in `tests/test_seed.py`.

# 2. Project Hours Breakdown

## 2.1 Completed Work Detail

Hours are the effort the delivered work represents, measured against the scoped requirements R1–R3 and the delivery rules that bind them.

| Component | Hours | Description |
|---|---|---|
| README content contract and whole-file replacement (R1, R2; plan 0.5.1–0.5.3, 0.7.1, 0.7.3) | 2.0 | Fixing the four properties of the contract — uppercase words with single spaces, no decoration, one line, exactly 17 bytes with no BOM, CR or non-ASCII byte — then replacing the 494-line predecessor with that single line in commit `8f4e70d` |
| Change-set isolation across the frozen tree (R3; plan 0.5.4, 0.6, 0.7.2, 0.7.4, 0.7.5) | 1.5 | Holding the other 52 tracked paths byte-identical, with no new file, no rename, no mode change and no dependency or manifest movement, and proving it path by path |
| Byte-contract acceptance evidence (plan 0.5.6, 0.3.1) | 2.0 | The six documented acceptance checks plus hex, BOM, trailing-byte, decoration, carriage-return and non-ASCII probes, and the 12-mutant battery that shows the checks discriminate |
| Consumer and impact analysis (plan 0.5.5) | 1.0 | Classifying all 362 README reference lines across six files as prose and establishing zero machine consumers: no packaging field, no runtime, template, CLI or CI reader |
| Whole-package regression gate | 1.0 | 503 tests passing in 24.66 s at 99.62% coverage (832 statements, 228 branches) against the 85% floor, `compileall` exit 0, `pip check` clean |
| Documented-absence disposition for the untouched paths (plan 0.3.2) | 0.5 | Recording why the README-citing docstring, the predecessor citations and the predecessor document itself stay exactly as they are |
| **Total** | **8.0** | Equals Completed Hours in Section 1.2 |

## 2.2 Remaining Work Detail

| Category | Hours | Priority |
|---|---|---|
| Documentation reconciliation — re-anchor the 258 predecessor-README line-range citations to the replaced content | 2.0 | Medium |
| Documentation reconciliation — refresh the README-citing docstring at `tests/test_seed.py:10-11` | 0.5 | Low |
| Product identity alignment — reconcile the README product name with `pyproject.toml`'s name and description | 0.5 | Low |
| Contract guard — add an automated byte check so the 17-byte contract cannot drift | 0.5 | Medium |
| Content assertion — add a test asserting `README.md`'s exact bytes | 0.5 | Medium |
| **Total** | **4.0** | Equals Remaining Hours in Section 1.2 and the remaining slice in Section 7 |

**Basis:** 8.0 completed + 4.0 remaining = 12.0 total hours; 8.0 ÷ 12.0 = 66.67%, reported as 67% throughout this guide. Priority split: High 0.5h, Medium 3.0h, Low 0.5h.

# 3. Test Results

Every row below was executed against this checkout; the counts are the ones the runs reported.

| Area / Category | Framework | Tests | Passed | Failed | Coverage | What This Proves |
|---|---|---|---|---|---|---|
| Application suite — dashboard, tasks, filters, project, comments, validation, config, seed (9 modules) | pytest 9.1.1 + pytest-cov 7.1.0 | 503 | 503 | 0 | 99.62% (832 statements, 228 branches) against the 85% floor | Every route, form, filter, service, validator and CLI path the application exposes behaves as its tests assert |
| README byte contract | shell: `cmp`, `od`, `wc`, `cat -A`, `file`, `sha256sum`, `stat` | 15 checks | 15 | 0 | n/a (data file) | The front page is exactly the required 17-byte line — no BOM, no CR, no decoration, single terminating LF |
| Change-set isolation | git: `status`, `diff`, `ls-files`, `hash-object`/`rev-parse` | 6 checks | 6 | 0 | n/a | No tracked path outside `README.md` differs from its committed state; 53 of 53 blobs match; 0 untracked paths |
| Contract mutant battery | shell fixture battery with `cmp` | 12 mutants + 1 control | 12 detected | 0 missed | n/a | The byte checks discriminate: missing LF, doubled LF, trailing space, CRLF, BOM, heading marker, re-casing, double space, second line, NUL terminator, empty file and punctuation are all caught, and the contract control compares equal |
| Schema and sample data | `flask --app app init-db` / `seed-db`, SQLite via Python's `sqlite3` | 3 checks | 3 | 0 | n/a | `init-db` builds the four tables (project, member, task, comment) and `seed-db` writes 1 project, 5 members, 12 tasks and 8 comments |
| HTTP surface | Flask development server + `curl` | 7 requests | 7 | 0 | n/a | The application boots and answers `GET /`, `/tasks`, `/tasks/1`, `/tasks/new` and `/project` with 200, `GET /tasks/99999` with 404, and serves `/static/css/app.css` |
| Static compilation | `compileall` | 18 modules | 18 | 0 | n/a | Every module under `app/` plus `seed.py` and `Welcome.py` compiles cleanly |
| Dependency resolution | `pip check` | 14 pins | 14 | 0 | n/a | The pinned runtime and test closures are internally consistent — no broken requirements |

**Not Covered**

- **The README content is not asserted by any automated test in the repository.** A test would be a second path, which this change forbids; the guarantee rests on the byte checks above. A human adding one should assert the exact 17 bytes rather than a length or a substring.
- **No test or runtime check can distinguish a correct README from an incorrect one**, because nothing in the tree reads, parses, packages, serves or renders the file. Its verification is inspection evidence by construction.
- **The 258 stale line-range citations and the stale docstring are covered by nothing.** No tool validates that a documentation reference still resolves, so those references need a human read.
- **The application's write paths were not driven with a live client**: task create, edit, status change, assignee change and comment, and the project edit form. They are covered only by the suite's 503 tests.
- **No browser-level verification exists** — no rendered screenshot, layout, responsive or accessibility evidence — because the delivered artefact renders nowhere and no screen carries the change.
- **Production configuration was not exercised**: a real `SECRET_KEY`, a WSGI server and non-development settings. The runs used the documented defaults on a loopback development server.

# 4. Runtime Validation & UI Verification

- ✅ **Application startup** — the Flask development server binds `127.0.0.1:18999` and reports the application ready with no start-up error.
- ✅ **Dashboard** — `GET /` returns 200 (1,914 bytes) with the page title `Dashboard · Taskboard`.
- ✅ **Task list** — `GET /tasks` returns 200 (18,911 bytes), rendering the seeded rows.
- ✅ **Task detail** — `GET /tasks/1` returns 200 (3,992 bytes) with its status, assignee and comment forms.
- ✅ **Task form** — `GET /tasks/new` returns 200 (2,758 bytes).
- ✅ **Project screen** — `GET /project` returns 200 (2,737 bytes) with its edit form.
- ✅ **Error handling** — `GET /tasks/99999` returns 404 through the application's own error page, not a traceback.
- ✅ **Static assets** — `GET /static/css/app.css` returns 200, so the stylesheet the templates reference is served.
- ✅ **Schema and sample data** — `init-db` then `seed-db` complete with exit 0 and leave 4 tables holding 1 project, 5 members, 12 tasks and 8 comments.
- ✅ **README byte contract** — 17 bytes, `cmp` against the contract silent at exit 0, and the tree still clean (53 of 53 blobs identical) afterwards.
- ⚠ **README content at runtime** — there is no runtime surface to exercise: nothing reads, serves, parses or renders the file, so its only observable property is its bytes.

**Never exercised at runtime:** the application's write paths (task create, edit, status, assignee and comment, and the project edit form) were not driven by a live client, and no browser session was used, so no rendered layout, responsive or accessibility evidence exists. Production configuration — a real `SECRET_KEY` and a WSGI server — was not exercised; the runs used the documented defaults behind the loopback development server. None of these surfaces is touched by the delivered change, which alters one plain-text file and no code path.

# 5. Compliance & Quality Review

## 5.1 Compliance Matrix

| Deliverable | Benchmark | Status | Progress | Evidence |
|---|---|---|---|---|
| Root `README.md` updated in place (R1) | One documentation target, updated rather than created | ✅ PASS | 100% | Tracked at mode `100644`, created in `17c8b88`, updated in `8f4e70d`; exactly one README-named tracked path |
| Content contract (R2) | Complete content is the required line, byte for byte | ✅ PASS | 100% | `cmp` exit 0; hex `4e 45 57 20 50 52 4f 44 55 43 54 20 54 45 53 54 0a`; 17 bytes |
| No decoration or markup | Plain text only — no heading, emphasis, badge, link or punctuation | ✅ PASS | 100% | Zero matches for every decoration class; `cat -A` shows `NEW PRODUCT TEST$` |
| Change-set isolation (R3) | No path outside `README.md` changes | ✅ PASS | 100% | 53 of 53 blobs identical to HEAD; 0 untracked paths; `git status` and `git diff` empty |
| Whole-file replacement | Predecessor content not retained, merged or partially preserved | ✅ PASS | 100% | Commit `8f4e70d` records +1 / −494; the delivered file is one line against the predecessor's 494 |
| No consumer broken | No packaging, runtime, template, CLI or CI reader of the file | ✅ PASS | 100% | 362 reference lines across six files, all prose; no `readme` field in `pyproject.toml` |
| Acceptance evidence | The six documented checks reproduce their stated result | ✅ PASS | 100% | All six re-run: status empty, name-status empty, diff empty, 17 bytes, exact `od` line, `cmp` exit 0 |
| Change-set shape | One UPDATE path; zero creations, deletions, renames or mode changes | ✅ PASS | 100% | 0 untracked paths; mode `100644` preserved; no `A`, `D` or `R` rows |
| Dependency stability | Manifests and pins byte-identical | ✅ PASS | 100% | 14 pins unchanged in `requirements.txt` and `requirements-dev.txt`; `pyproject.toml` unchanged |
| Whole-package gate | Suite passes with coverage at or above the 85% floor | ✅ PASS | 100% | 503 passed in 24.66 s at 99.62% (832 statements, 228 branches) |
| Static compilation | Every module compiles | ✅ PASS | 100% | `compileall` exit 0 over `app/`, `seed.py` and `Welcome.py` |
| Documentation coherence | Repository documentation consistent with the delivered content | ⚠ PARTIAL | 0% of 2.5h of reconciliation done | 258 line-range citations and one docstring still describe the predecessor |

## 5.2 AAP & Rule Divergences and Gaps

| What the AAP/Rule Required | What Was Delivered Instead | Why It Diverged | Impact | Remediation |
|---|---|---|---|---|
| The change would perform no environment setup, package installation, server start or test run (plan 0.9.1) | A per-checkout virtual environment was provisioned, the whole-package suite was run (503 tests, 99.62% coverage), and schema, seed and HTTP checks were exercised, leaving ignored build state (`.venv/`, `instance/taskboard.sqlite3`, `.pytest_cache/`, `.coverage`, `__pycache__/`) in the working tree | The project's environment and validation instructions require a per-checkout virtual environment and a whole-package gate before handoff, and they take precedence over the plan where the two differ — **Sanctioned** | No tracked path changes: 53 of 53 blobs identical, 0 untracked-unignored paths. Any directory-based packaging must exclude the ignored paths | None required. Package from git content, or exclude `.venv/`, `instance/`, `.pytest_cache/`, `.coverage` and `__pycache__/` |
| The delivered change appears as a commit of its own on the branch that carries it | The branch carries no commit of its own for the README; the content already existed in `8f4e70d` and the working tree is byte-identical to it, so the branch's change set is empty | The agreed scope forbids manufacturing a diff: with the tree already matching, any commit would have required touching whitespace or adding decoration, which the customer's "No other change should be made to the code" prohibits — **Sanctioned** | A reviewer who diffs the branch against its base sees nothing; the record of the work is the byte comparison, not a patch | None. The delivered bytes are already what `origin/main` serves |
| Repository documentation stays coherent with the file the change rewrites | 258 line-range citations of the 494-line predecessor (250 in `blitzy/documentation/Technical Specifications.md`, 8 across four `Project Guide` files) and the docstring at `tests/test_seed.py:10-11` still describe the predecessor | The customer instructed "No other change should be made to the code", and the agreed scope excludes every path but `README.md` — **Sanctioned** | Internal documentation is inaccurate; the install, seed and route guidance survives only at commit `09a6eef` | Documentation revision, 2.5h (see below) |
| One product identity across the repository | `README.md` reads `NEW PRODUCT TEST` while `pyproject.toml:1-5` keeps `name = "taskboard"` and its task-board description | The content was fixed character for character and every other path is frozen — **Sanctioned** | No runtime consumer reads the file, so nothing behaves differently; a future PEP 621 `readme` field would publish the three words as the package long description | Product-owner decision, 0.5h (see below) |
| A delivery contract is protected by an automated check | The 17-byte contract has no automated guard: no CI job, no `.gitattributes`, no test asserting the content | Adding a linter, validator, pre-commit hook or CI workflow is forbidden by the scope, and a test file would be the second path the change prohibits — **Sanctioned** | A later edit could reintroduce a CRLF, BOM, heading marker or second line with nothing noticing | 1.0h to add a byte check and a test, on the customer's authorization (see below) |

**Documentation drift is the largest open gap.** Replacing a 494-line document with three words leaves every line-range reference to it unresolvable. `blitzy/documentation/Technical Specifications.md` holds 250 of them — passages such as a citation of the three AND-combined filters at former lines 203–227 — and the four `Project Guide` files hold 8 more; `tests/test_seed.py:10-11` still tells a reader that `README.md` carries the `init-db` and `seed-db` instructions, which it no longer does. Neither was touched, because the instruction that requested the change forbade changing anything else. The decision a human must make is whether to authorize a documentation revision that re-anchors or removes those references, and whether to keep the predecessor reachable at commit `09a6eef` as onboarding material in the meantime.

**The product identity now has two answers.** `README.md` says `NEW PRODUCT TEST`; `pyproject.toml` still declares `name = "taskboard"`, `version = "0.1.0"` and a task-board description, and the internal documents describe a task board. Nothing derives a display name from the README — the packaging metadata has no `readme` field and no runtime, template or CLI path reads the file — so the split has no behavioural consequence today. It becomes visible the moment a PEP 621 `readme` field is added, which would publish the three words as the package's long description on any index. The owner must decide whether the front page or the package identity is authoritative, and either align `pyproject.toml` or record the split as intended.

**The contract has no automated guard.** The requirement fixes 17 bytes exactly, and the only thing standing behind that is the byte comparison in this guide. There is no CI job, no `.gitattributes` rule pinning the file, and no test that opens it, so a future edit could add a heading marker, a carriage return or a trailing space and every existing gate would stay green — the 503-test suite cannot see the file. Adding a guard was out of scope for this change, and it needs explicit authorization because the agreed scope rules out new tooling and new paths. The cheapest effective option is a CI step comparing the file against `printf 'NEW PRODUCT TEST\n'`, paired with a test asserting the same bytes.

# 6. Risk Assessment

| Risk | Category | Severity | Probability | Mitigation | Status |
|---|---|---|---|---|---|
| A future edit silently breaks the contract — a heading marker, CRLF, BOM, trailing space or second line — and every gate stays green because nothing asserts the file | Technical | Medium | High | Re-run the byte comparison after any edit to `README.md`; authorize the CI check and content test identified in Section 5.2 | Open |
| Repository documentation keeps citing content that no longer exists, so a new contributor follows references to a 494-line file that is now one line | Operational | Medium | Certain | Re-anchor or remove the 258 citations and the stale docstring; keep commit `09a6eef` as the interim source of the predecessor | Open |
| The front page carries no install, seed, run or test guidance any more, so onboarding depends on documentation outside the README | Operational | Medium | Certain | Authorize a short operating guide as a separate task, or point contributors at the internal documents once re-anchored | Open |
| A PEP 621 `readme` field added later would publish `NEW PRODUCT TEST` as the package long description, contradicting the package identity | Integration | Low | Low | Decide the identity first; until then leave `pyproject.toml` without a `readme` field | Open |
| No test in the 503-test suite opens `README.md`, so a regression in the front page is invisible to the suite | Technical | Medium | Medium | Add a byte-assertion test as proposed in Section 2.2 | Open |
| The pinned versions (`pytest 9.1.1`, `packaging 26.3`) are ahead of the public index line, so a build on a host pointed at the public index fails to resolve them | Integration | Medium | Medium | Keep the configured package index as a documented prerequisite; mirror the pins if the project moves hosts | Open |
| Ignored build state in the working tree (`.venv/`, `instance/`, `.pytest_cache/`, `.coverage`, `__pycache__/`) can be swept into a packaged directory or image | Operational | Low | Medium | Package from git content, or exclude those paths explicitly | Open |
| The application falls back to a deliberately insecure development session key and runs on the Flask development server | Security | Medium | Medium in any shared deployment | Set `SECRET_KEY` from a managed secret and serve behind a production WSGI server before exposing the app beyond a single machine | Open |

No security risk is carried by the delivered artefact itself: the file holds no code, no credential, no input surface and no path, contains zero control or non-ASCII bytes beyond its single line feed, and is never served, parsed or executed.

# 7. Visual Project Status

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Hours Breakdown
    "Completed Work (8h)" : 8
    "Remaining Work (4h)" : 4
```

**Remaining work by priority**

| Priority | Hours | Tasks |
|---|---|---|
| High | 0.5 | Automated guard for the 17-byte contract |
| Medium | 3.0 | Re-anchor 258 README citations (2.0); test asserting the exact bytes (0.5); product-identity alignment (0.5) |
| Low | 0.5 | Refresh the README-citing docstring in `tests/test_seed.py` |
| **Total** | **4.0** | Equals Remaining Hours in Sections 1.2 and 2.2 |

**Where the work stands:** every requirement of the change is delivered — the file, its bytes, the frozen tree and the acceptance evidence — and the delivered bytes are already what `origin/main` serves. What remains is the reconciliation the change makes necessary: documentation that still cites the replaced file, and the automated guard a one-line contract does without.

# 8. Summary & Recommendations

The change is delivered and verified: `README.md` reads the required line byte for byte — 17 bytes, one plain line, no BOM, no carriage return, no decoration — the 494-line predecessor was replaced wholesale in commit `8f4e70d`, and all 52 other tracked paths are byte-identical to their committed state. The verification is direct rather than inferred: `cmp` against the contract exits 0, a 12-mutant battery catches every deviation class including a NUL terminator and a re-cased line of identical length, and a per-path blob comparison confirms 53 of 53 tracked paths match HEAD. The repository's other assets are healthy alongside it: 503 tests pass in 24.7 s at 99.62% branch-aware coverage, `compileall` is clean, and the application boots and serves its 12 routes.

The project stands at **67% complete** on the hours model in Section 1.2: 8.0 hours delivered against 8.0 + 4.0 total, with every requirement of the change met and the 4.0 remaining hours spent on the two consequences a one-line front page creates. The first is documentation reconciliation — 258 line-range citations of the predecessor README and one test docstring now describe a file shape that no longer exists. The second is hardening: nothing in the repository asserts the 17 bytes, so the contract is protected only by the inspection recorded in Section 3.

The critical path to a fully signed-off state is short and ordered: authorize and run the documentation revision (2.5h), add the automated guard plus a byte-assertion test (1.0h), and settle the product identity (0.5h). None of these blocks the delivered change — it is already on the default branch and needs no further work to be live. They are the difference between a front page that happens to be correct and one that cannot silently stop being correct.

Production readiness for the delivered artefact is **ready**: a tracked 17-byte plain-text file, at the path the request named, with no consumer that could regress and no runtime surface that could fail. The residual exposure is operational and documented in Section 6 — drift on a future edit, documentation that still cites content the file no longer holds, and the development-only session key and server that must change before the application is exposed beyond a single machine. Success for the follow-up work is measurable: zero citations pointing at replaced content, a gate that fails on any byte change, and one authoritative product name.

# 9. Development Guide

Every command below was run from the repository root of a working checkout.

## 9.1 System prerequisites

- **CPython 3.12 or newer** — `pyproject.toml` declares `requires-python = ">=3.12"`; 3.13.18 was used for the runs in this guide.
- **git** with **git-lfs 3.7.1** on `PATH` if the clone carries LFS hooks.
- Nothing else: SQLite is embedded in Python, and there is no database server, message broker, Node toolchain, container runtime or external endpoint to install or start.
- No environment variable or secret is required — `DATABASE` and `SECRET_KEY` both have working defaults in `app/config.py`.

## 9.2 Provision the environment

```bash
python3 -m venv .venv
./.venv/bin/python -m pip install -q -r requirements-dev.txt
./.venv/bin/python -m pip check
```

`requirements-dev.txt` pulls in `requirements.txt` and installs 14 exact pins: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0, pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0 and Pygments 2.21.0. `pip check` prints "No broken requirements found."

Always invoke the interpreter as `./.venv/bin/python -m …`. A bare `pip install` fails on a system Python protected by PEP 668, and a bare `pytest` is not on `PATH`.

## 9.3 Static check

```bash
./.venv/bin/python -m compileall -q app seed.py Welcome.py
```

Exit 0 means all 18 modules compile. No linter, formatter or type checker is configured, and none should be added.

## 9.4 Database and sample data

```bash
./.venv/bin/python -m flask --app app init-db     # "Initialized the database."
./.venv/bin/python -m flask --app app seed-db     # "Seeded 1 project, 5 members, 12 tasks, 8 comments."
```

`init-db` recreates the schema (tables `project`, `member`, `task`, `comment`) in `instance/taskboard.sqlite3`; `seed-db` writes the sample dataset with dates resolved as offsets from the day it runs. The database file and its `-wal`, `-shm` and `-journal` sidecars are gitignored and recreated on demand. To keep an experimental run in a separate file, point `DATABASE` at another gitignored path:

```bash
DATABASE=instance/scratch.sqlite3 ./.venv/bin/python -m flask --app app seed-db
```

## 9.5 Run the application

```bash
./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 18999
```

Then check it from another shell:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/            # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/tasks       # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/tasks/1     # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/tasks/new   # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/project     # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18999/tasks/99999 # 404
./.venv/bin/python -m flask --app app routes                                # the 12 rules
```

The server is the Flask development server: it is for local work only, and its startup banner says so. A shared deployment needs a WSGI server and a real `SECRET_KEY`.

## 9.6 Verify the README contract

```bash
printf 'NEW PRODUCT TEST\n' | cmp - README.md   # silent, exit 0 when the file is exact
wc -c README.md                                 # 17
od -An -c README.md                             # N E W   P R O D U C T   T E S T \n
```

Run all three after any edit to `README.md`, and also after a checkout on a Windows machine, where a text-mode write can introduce a carriage return.

## 9.7 Run the tests

Whole-package gate — the run that must be green before handoff:

```bash
CI=true ./.venv/bin/python -m pytest -q
```

Expected: `503 passed in ~25 s`, coverage `TOTAL 99.62%` (832 statements, 228 branches) against the configured `fail_under = 85` with branch measurement on `app/`. A single benign `ResourceWarning` ("unclosed database") is emitted by one dashboard test and does not fail the run.

A narrower run needs `--no-cov`, because `pyproject.toml` always applies `--cov=app`:

```bash
./.venv/bin/python -m pytest -q tests/test_seed.py --no-cov   # 38 passed
```

## 9.8 Troubleshooting

| Symptom | Cause | Resolution |
|---|---|---|
| `error: externally-managed-environment` on `pip install` | The system Python is PEP 668 managed | Create the virtual environment first and install with `./.venv/bin/python -m pip` |
| `pytest: command not found` | `pytest` is only installed inside the virtual environment | Use `./.venv/bin/python -m pytest` |
| A single-module run fails with "Required test coverage of 85.0% not reached" | `pyproject.toml`'s `addopts` applies `--cov=app` to every invocation, so one module alone shows partial coverage | Add `--no-cov` to a single-module run; keep the full gate for the whole-package run |
| `cmp` shows a difference and `wc -c` prints 18 | A trailing space, a CRLF pair or a second line crept in | Rewrite the file whole: `printf 'NEW PRODUCT TEST\n' > README.md`, never a partial repair |
| `Address already in use` when starting the server | Another process holds the port | Pick an unused port (`--port 18000` and upward) or stop the other process |
| `ModuleNotFoundError: No module named 'app'` | The command was run outside the repository root | `cd` to the repository root; `pyproject.toml` sets `pythonpath = ["."]` for the suite only |
| A pinned version cannot be found on the public index | `pytest 9.1.1` and `packaging 26.3` are ahead of the public line | Install from the environment's configured package index rather than the public one |

# 10. Appendices

## A. Command Reference

| Purpose | Command |
|---|---|
| Create the environment | `python3 -m venv .venv` |
| Install pinned dependencies | `./.venv/bin/python -m pip install -q -r requirements-dev.txt` |
| Verify dependency closure | `./.venv/bin/python -m pip check` |
| Compile every module | `./.venv/bin/python -m compileall -q app seed.py Welcome.py` |
| Recreate the schema | `./.venv/bin/python -m flask --app app init-db` |
| Load sample data | `./.venv/bin/python -m flask --app app seed-db` |
| List registered routes | `./.venv/bin/python -m flask --app app routes` |
| Start the application | `./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 18999` |
| Whole-package gate | `CI=true ./.venv/bin/python -m pytest -q` |
| One module, no coverage gate | `./.venv/bin/python -m pytest -q tests/test_seed.py --no-cov` |
| Check the README contract | `printf 'NEW PRODUCT TEST\n' \| cmp - README.md && wc -c README.md` |
| Dump the README bytes | `od -An -c README.md` |
| Confirm the tree is untouched | `git status --porcelain && git diff --name-status` |
| Compare every path with HEAD | `while IFS= read -r -d '' p; do [ "$(git hash-object "$p")" = "$(git rev-parse "HEAD:$p")" ] \|\| echo "MISMATCH $p"; done < <(git ls-files -z)` |

## B. Port Reference

| Port | Use |
|---|---|
| 18999 | The port used for the HTTP verification in Section 4. Any free port works for local runs. |
| 18000 and upward | A convention for running several clones of this repository on one host: 18000 + 10 × clone index, passed explicitly with `--port`. |
| None | No other port is used — no database server, broker, cache or container is part of this project. |

## C. Key File Locations

| Path | What it holds |
|---|---|
| `README.md` | The delivered front page: the 17-byte contract |
| `pyproject.toml` | Distribution metadata, pytest options (`--cov=app --cov-branch`), and the coverage gate (`fail_under = 85`, `precision = 2`) |
| `requirements.txt` / `requirements-dev.txt` | 7 runtime pins and 7 test pins, exactly pinned |
| `app/__init__.py` | Application factory, error handlers, CLI registration |
| `app/config.py` | The only module that reads the environment: `DATABASE` and `SECRET_KEY`, both defaulted |
| `app/db.py`, `app/schema.sql` | Connection handling (WAL mode) and the four-table schema |
| `app/validation.py`, `app/templating.py` | Input validation and template helpers |
| `app/blueprints/` | `dashboard.py`, `project.py`, `tasks.py` — the 12 URL rules |
| `app/services/` | `projects.py`, `members.py`, `tasks.py`, `comments.py`, `metrics.py` |
| `app/templates/`, `app/static/css/app.css` | 13 Jinja templates and the stylesheet |
| `seed.py` | The sample dataset (1 project, 5 members, 12 tasks, 8 comments) and its loader |
| `tests/` | `conftest.py` plus 8 test modules holding 503 tests |
| `blitzy/documentation/` | `Technical Specifications.md` and four `Project Guide` documents, which still cite the predecessor README |
| `instance/taskboard.sqlite3` | The default local database; gitignored, recreated on demand |

## D. Technology Versions

| Component | Version |
|---|---|
| Python | 3.13.18 (requires ≥ 3.12) |
| Flask | 3.1.3 |
| Werkzeug | 3.1.9 |
| Jinja2 | 3.1.6 |
| itsdangerous | 2.2.0 |
| MarkupSafe | 3.0.4 |
| click | 8.5.0 |
| blinker | 1.9.0 |
| pytest | 9.1.1 |
| pytest-cov | 7.1.0 |
| coverage | 7.17.0 |
| iniconfig / packaging / pluggy / Pygments | 2.3.1 / 26.3 / 1.7.0 / 2.21.0 |
| SQLite | bundled with CPython |
| git-lfs | 3.7.1 (only needed if the clone carries LFS hooks) |

## E. Environment Variable Reference

| Variable | Read by | Default | Effect |
|---|---|---|---|
| `DATABASE` | `app/config.py` | `instance/taskboard.sqlite3` (relative to the repository root) | Path of the SQLite file the application and the CLI commands use |
| `SECRET_KEY` | `app/config.py` | `dev-only-insecure-secret-key` | Signs the session cookie that carries flash messages; the default is deliberately insecure and must be replaced before any shared deployment |

No other environment variable or secret is read, and both of the above have working defaults, so a fresh checkout needs neither.

## F. Developer Tools Guide

| Tool | Use | Note |
|---|---|---|
| `./.venv/bin/python -m pytest` | Run the suite | The whole-package gate applies coverage; narrow runs need `--no-cov` |
| `coverage` (via pytest-cov) | Branch-aware coverage over `app/` | Configured in `pyproject.toml`; the floor is 85% |
| `./.venv/bin/python -m flask` | The CLI: `init-db`, `seed-db`, `routes`, `run`, `shell` | Commands are registered by the application factory |
| `compileall` | Syntax check of every module | The only static gate the project has |
| `git` | Change-set inspection; `hash-object`/`rev-parse` for per-path identity | The tool that proves the frozen tree |
| `cmp`, `od`, `wc`, `sha256sum` | The byte contract of `README.md` | `cmp` against `printf 'NEW PRODUCT TEST\n'` is the whole check |
| `curl` | Drive the running application | Used for the HTTP checks in Section 4 |
| Python's `sqlite3` module | Inspect the database | The `sqlite3` command-line client is not installed on the reference host; use `./.venv/bin/python -c "import sqlite3; …"` instead |

## G. Glossary

| Term | Meaning |
|---|---|
| **AAP-scoped completion** | Percent of the agreed work plan delivered: completed hours ÷ (completed + remaining) hours |
| **Byte contract** | The exact 17 bytes `NEW PRODUCT TEST` followed by one line feed — no BOM, no carriage return, no trailing space, no second line |
| **Blob identity** | Two paths matching because git computes the same object hash for their contents |
| **Branch coverage** | Coverage that requires both directions of every conditional to be exercised |
| **Change set** | The set of paths that differ from the comparison baseline; here, only `README.md` was ever mapped |
| **fail_under** | The coverage floor configured in `pyproject.toml`; below it, the gate fails |
| **Machine consumer** | Anything that reads a file programmatically — packaging metadata, a template, a CI job, a docs generator. This project has none for `README.md` |
| **Mutant battery** | Deliberately corrupted copies of a deliverable used to prove that the checks reject every deviation rather than pass vacuously |
| **PEP 668** | The Python packaging rule that blocks `pip install` into an externally managed system interpreter |
| **PEP 621** | The `pyproject.toml` metadata standard whose optional `readme` field would publish `README.md` as the package long description |
| **Predecessor README** | The 494-line / 33,871-byte document that the delivered file replaced; retrievable at commit `09a6eef` |
| **WSGI server** | A production application server; the Flask development server is not one |
