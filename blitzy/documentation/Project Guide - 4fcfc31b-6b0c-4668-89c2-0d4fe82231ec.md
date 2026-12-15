# 1. Executive Summary

## 1.1 Project Overview

This project adds one standalone Python script to the taskboard repository, a Flask 3.1.3 task-management application with a 503-case test suite. `Welcome.py` at the repository root writes the single line `Welcome to Blitzy` to standard output and exits 0. It has no imports, configuration, input or state, so its only effect is one line on a terminal. The work covers the file, proof that it behaves as specified on every interpreter and environment available here, and proof that nothing else in the repository moved — leaving a dependency-free smoke check any environment can run to confirm a working Python interpreter.

## 1.2 Completion Status

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Completion — 75% Complete
    "Completed Work (9h)" : 9
    "Remaining Work (3h)" : 3
```

| Metric | Value |
|---|---|
| Total Hours | 12h |
| Completed Hours (Baseline: Human with agentic-assist) | 9h |
| Remaining Hours | 3h |
| Completion | 75.0% |

Completion is hours-based over the requirements this project was planned against plus the path-to-production work releasing them needs: 9h ÷ (9h + 3h) = 75.0%. All fourteen requirements are met; the 3h that remains is path-to-production coverage of behaviour already delivered.

## 1.3 Key Accomplishments

- **The requested program is in place** — `Welcome.py` at the repository root, 27 bytes over one line.
- **The greeting is proven by execution** — 18-byte stdout, empty stderr, exit 0.
- **Byte-identical across invocation forms** — direct run, `-I`, `-m Welcome` and `import Welcome`.
- **Portable** — identical output on CPython 3.13.18 and 3.14.4 and under `-I`, `-S`, `-E -s` and `env -i`.
- **Indifferent to its surroundings** — any arguments, any stdin, any working directory.
- **Repeatable** — 50 consecutive and 3 concurrent runs produce one digest.
- **Simplicity measured** — one statement, zero imports, zero comments, none of the thirteen ruled-out constructs.
- **Nothing else moved** — 54 tracked files byte-identical; the 503-test suite still passes at 99.62% coverage.

## 1.4 Critical Unresolved Issues

Three of the seventeen tracked items remain open; all fourteen requirements are met and the three open items are path-to-production checks.

| Issue | Impact | Owner | ETA |
|---|---|---|---|
| No automated test guards the printed line, which sits outside `testpaths = ["tests"]` and coverage `source = ["app"]` | An edit could pass every gate unnoticed | Application developer | 2.0h |
| The declared floor, CPython 3.12, is unexercised; only 3.13.18 and 3.14.4 exist here | A floor-specific regression would be invisible | Application developer | 0.5h |
| The Windows terminator case is unverified — text-mode stdout emits CRLF there | Byte-count expectations would be wrong on Windows | Application developer | 0.5h |

## 1.5 Access Issues

No access issues identified: the deliverable imports nothing, writes nothing and reaches no network, and every command in this guide runs unattended with the project-local interpreter and no credential.

## 1.6 Recommended Next Steps

1. **[High]** Add `tests/test_welcome.py` asserting stdout bytes, exit 0 and empty stderr, so the existing suite gate covers the behaviour.
2. **[Medium]** Exercise the acceptance commands under the declared floor, CPython 3.12.
3. **[Low]** Confirm the terminator case on Windows and keep byte-count assertions POSIX-scoped.
4. **[Low]** Note what the script is for wherever repository-level scripts are described.

# 2. Project Hours Breakdown

Completed work is grouped by the requirement it discharges, and every row traces to a requirement or constraint defined for this project. Remaining work is path-to-production only: it strengthens the coverage of behaviour that is already delivered and does not change what the script does.

## 2.1 Completed Work Detail

| Component | Hours | Description |
|---|---|---|
| Deliverable program | 0.5 | `Welcome.py` at the repository root holding the exact required bytes: one `print` call with the single literal, 27 bytes over one line. The existing content was carried over unchanged, as the plan's legacy-disposition rule directs. |
| Static conformance audit | 1.5 | AST, tokenizer and byte-level checks establishing one module-level statement, one positional argument, zero keywords, zero imports, zero comments, no docstring, no guard, ASCII-only bytes with a single trailing LF. |
| Runtime verification of the greeting | 2.5 | Six invocations establishing the 18-byte stdout, exit 0 and empty stderr, spanning plain execution, arguments, empty stdin and both error paths. |
| Portability and environment independence | 2.0 | Twelve invocations covering isolated, no-site, no-environment and empty-environment runs, three interpreters, a working-directory matrix, and 50-run plus 3-concurrent repeatability. |
| Repository integrity verification | 1.5 | A 54-file sha256 manifest, `git status` and `git diff` before and after every exercise, residue checks, and confirmation that no dependency, manifest, README, template or test moved. |
| Regression gate and toolchain verification | 1.0 | `pip check`, `compileall`, the full 503-case suite at 99.62% coverage against its 85% floor, and the seeded application boot with a route smoke test. |
| **Total** | **9.0** | |

## 2.2 Remaining Work Detail

| Category | Hours | Priority |
|---|---|---|
| Regression test guarding the printed line: a subprocess case asserting the exact stdout bytes, exit status 0 and empty stderr, plus an import-time case, placed in `tests/` so the existing suite gate enforces it | 2.0 | High |
| Exercise the declared CPython 3.12 floor and record the acceptance results | 0.5 | Medium |
| Confirm the Windows terminator case and keep byte-count assertions POSIX-scoped | 0.5 | Low |
| **Total** | **3.0** | |

## 2.3 Hours Calculation

| Step | Hours |
|---|---|
| Hours completed (Section 2.1) | 9.0 |
| Hours remaining (Section 2.2) | 3.0 |
| Total project hours | 12.0 |
| Completion: 9.0 ÷ (9.0 + 3.0) × 100 | 75.0% |

The completed figure is high-confidence: every row in Section 2.1 is backed by a command that ran in this checkout, so the estimate is anchored to observed work rather than to code volume. Of the remaining rows, the regression test is a well-understood two hours; the interpreter-floor and Windows checks carry medium confidence because provisioning a second interpreter or a Windows runner varies by environment, and each could take up to twice the estimate if a pipeline has to be built around it. No requirement of the project is counted as remaining, and nothing outside the delivered behaviour and its release checks is counted at all.

# 3. Test Results

Every case below was executed in this checkout against the delivered file; the totals are observed, not estimated.

| Area / Category | Framework | Tests | Passed | Failed | Coverage | What This Proves |
|---|---|---|---|---|---|---|
| Greeting output and exit contract | Direct execution, CPython 3.13.18 | 4 | 4 | 0 | n/a | Plain execution, any arguments and empty stdin all yield the 18-byte line, exit 0 and empty stderr |
| Invocation and placement forms | Direct execution | 5 | 5 | 0 | n/a | The script behaves identically as a file run, by absolute path from another directory, in isolated mode, via `-m Welcome`, and when imported |
| Interpreter and environment independence | Direct execution, CPython 3.13.18 / 3.14.4 | 5 | 5 | 0 | n/a | Output does not depend on the interpreter, site packages, environment variables or user site directories |
| Repeatability | Direct execution | 2 | 2 | 0 | n/a | 50 consecutive runs and 3 simultaneous runs produce one distinct output digest |
| Error-path behaviour | Direct execution | 2 | 2 | 0 | n/a | A closed stdout pipe and a full destination filesystem end at exit 120 with an interpreter diagnostic — no crash inside the program |
| Static conformance harness | CPython `ast` and `tokenize`, `wc`, `stat`, `grep`, byte scan | 10 | 10 | 0 | n/a | The file is one module-level `print` of the literal, 27 bytes over one line, ASCII, with no import, guard, docstring, annotation or comment |
| Application regression gate | pytest 9.1.1 with pytest-cov 7.1.0 and coverage 7.17.0 | 503 | 503 | 0 | 99.62% (floor 85%) | Nothing else in the repository moved: the whole suite still passes with coverage far above its floor |
| Application boot and route smoke | Flask 3.1.3 development server, `curl` | 8 | 8 | 0 | n/a | The documented start-up sequence seeds the dataset and serves seven routes with HTTP 200 |

**Totals: 539 cases executed, 539 passed, 0 failed.** The suite's two warnings are the known `ResourceWarning: unclosed database` messages from `tests/test_config.py`; they do not affect the result.

**Not Covered**

- **The printed line has no automated test.** `Welcome.py` sits outside pytest collection (`testpaths = ["tests"]`) and outside coverage measurement (`source = ["app"]`), so none of the 503 application tests would notice an edit to the greeting, its quotes or its trailing newline. Before release, a human should add the subprocess test described in Section 2.2.
- **CPython 3.12 itself.** The declared floor is `>=3.12`, but no 3.12 interpreter exists on this host; the behaviour is demonstrated at 3.13.18 and 3.14.4 only.
- **Windows and macOS terminators.** Only the POSIX 18-byte form was exercised; the CRLF form a Windows host produces is untested.
- **Caller-side stream handling beyond a single closed pipe.** One closed-pipe case and one full-filesystem case were observed; other misbehaving consumers are not covered.

# 4. Runtime Validation & UI Verification

- ✅ **Script execution** — `python3 Welcome.py` from the repository root: exit 0, 18-byte stdout (`Welcome to Blitzy` plus one LF), 0-byte stderr.
- ✅ **Isolated and minimal interpreters** — `-I`, `-S`, `-E -s` and `env -i` runs each produce byte-identical stdout and exit 0, so nothing depends on environment variables or user site packages.
- ✅ **Non-script invocation** — `-m Welcome`, `import Welcome` and `runpy` with `run_name="__main__"` each emit the line exactly once, confirming there is no entry-point guard.
- ✅ **Argument, stdin and directory indifference** — `--help`, three positional arguments, empty stdin, an absolute path launched from `/` and `./Welcome.py` all produce identical bytes.
- ✅ **Repeatability** — 50 consecutive runs and 3 simultaneous runs produce one output digest, with no residue in the checkout.
- ✅ **Application start-up** — the documented seed and run commands served `/`, `/tasks`, `/tasks/new`, `/tasks/1`, `/tasks/1/edit`, `/project` and `/static/css/app.css` at HTTP 200, with 12 route rules registered.
- ⚠ **Closed stdout pipe and full filesystem** — both end at exit 120 with an "Exception ignored on flushing sys.stdout" diagnostic. This is CPython's standard behaviour for a bare `print`; suppressing it needs exception handling that the simplicity constraint rules out.
- ⚠ **Second host interpreter** — `/usr/bin/python3` on this host is 3.14.4 and carries an unsatisfiable apt site hook, so it writes 297 bytes of unrelated startup noise to stderr for *any* program it runs (`python3.14 -c pass` reproduces it). Stdout bytes and exit status are unaffected; `-S`, `-I` or the project's own interpreter avoid it.
- ⚠ **Not exercised at runtime** — no Windows or macOS host was available, so the CRLF terminator form is unverified; CPython 3.12 is absent from the host; and the deliverable renders no user interface, so there is no screen, template or interaction to verify.
- ❌ **Failing** — none observed.

# 5. Compliance & Quality Review

## 5.1 Compliance Matrix

| Deliverable / Constraint | Benchmark | Status |
|---|---|---|
| File named exactly `Welcome.py`, capital W, at the repository root | Naming and placement | ✅ PASS — no other spelling or copy exists in the tree |
| Sole output is `Welcome to Blitzy` plus one newline, exit 0 | Output contract | ✅ PASS — 18 bytes, one LF, empty stderr, exit 0 on every invocation |
| Code kept simple: one module-level statement | Simplicity constraint | ✅ PASS — AST module body is a single `Expr` calling `print` with one literal |
| None of the thirteen ruled-out constructs present | Simplicity constraint, enumerated | ✅ PASS — no `main()`, no guard, no import, no `sys.stdout.write`, no `end=`/`flush=`, no argument parsing, no logging, no exception handling, no docstring, no annotations, no shebang, no encoding declaration |
| Runs on CPython >=3.12 with no third-party package | Portability | ✅ PASS — runs on 3.13.18 and 3.14.4 with an empty import closure |
| The printed line is the whole observable effect | Side-effect freedom | ✅ PASS — no file written, no socket, no spawn, no state changed |
| Root placement with no package layout | Repository layout convention | ✅ PASS — beside `seed.py`; the manifest declares no build system |
| No other tracked file changed | Change scoping | ✅ PASS — all 54 tracked files byte-identical, `git status` clean |
| No dependency, manifest, README or documentation change | Dependency and documentation hygiene | ✅ PASS — all three manifests and `README.md` byte-identical |
| No test module, lint, CI, packaging or `.gitignore` artefact added | Scope boundaries | ✅ PASS — none added anywhere |
| Source hygiene: ASCII, LF-terminated, no comments, no encoding declaration | Code quality | ✅ PASS — 27 bytes, 0 non-ASCII, 0 CR, 1 LF, 0 comment tokens |
| Whole-repository regression safety | Regression gate | ✅ PASS — 503 tests pass at 99.62% coverage against an 85% floor |

## 5.2 AAP & Rule Divergences and Gaps

No divergences from the Agent Action Plan or user rules were identified.

The basis for that conclusion: the delivered file matches the specified program byte for byte — `repr()` of its content is `'print("Welcome to Blitzy")\n'`, 27 bytes over one line, sha256 `79ad31b9…6360`, and its git blob is identical to the one committed at `6c4692c`, which is exactly the carry-over the plan's legacy-disposition rule directs. Every one of the fourteen requirements defined for this work is satisfied as written, no requirement was implemented differently, skipped or deferred, and no design decision was taken that the plan did not sanction: the absence of a test module, of lint and CI configuration, and of any README entry are each explicit exclusions in the plan rather than departures from it. All 54 tracked files are byte-identical to their previous state, so nothing outside the deliverable moved. No user rules were supplied for this project, so no rule departure is possible; the only guidance beyond the plan is enterprise-standard practice, which the delivered source satisfies (declared language level respected, pure ASCII, LF-terminated, single statement, no encoding declaration).

Two observations that are not divergences deserve naming so nobody mistakes them for one. First, the plan's prose records the reference host as running Python 3.12.3 with no virtual environment, while this host runs 3.13.18 and carries a gitignored `.venv/`; the interpreter floor is a minimum and holds at either version, so no delivered value changes. Second, the repository's habit is to test its root-level modules — `tests/test_seed.py` imports `seed` — and this deliverable has no such test; the plan excludes it deliberately because no configured gate can reach a root-level script, and the exclusion is carried forward here as the path-to-production item in Section 2.2 rather than as a deviation.

# 6. Risk Assessment

Risks below are forward-looking: what could still go wrong once the delivered behaviour is in use. The two most consequential are the absence of any automated guard on the greeting and the unexercised interpreter floor.

| Risk | Category | Severity | Probability | Mitigation | Status |
|---|---|---|---|---|---|
| The printed line is guarded by no test and no coverage gate, so an edit to the greeting, its quotes or its trailing newline passes every gate | Technical | Medium | Medium | Add `tests/test_welcome.py` as a subprocess assertion inside `tests/` (Section 2.2, High) | Open |
| The statement sits at module level, so any future importer of the module emits the line as a side effect | Technical | Low | Low | None available — a guard is ruled out by the simplicity constraint; tests must import through a subprocess | Accepted by design |
| The declared floor CPython 3.12 is unexercised; a floor-specific regression would be invisible | Technical | Low | Low | Run the acceptance commands under a 3.12 interpreter (Section 2.2, Medium) | Open |
| Every byte-count assertion is POSIX-scoped: on Windows the same program writes 19 bytes because text-mode stdout emits CRLF | Integration | Low | Medium | Assert decoded text rather than byte counts, and record the Windows result | Open |
| A closed stdout pipe or a full destination filesystem ends the process at exit 120 with a diagnostic, so a consumer that closes the pipe early sees a failure status | Operational | Low | Low | Consume stdout fully before closing; suppression needs exception handling the simplicity constraint rules out | Accepted by design |
| A host interpreter can inject startup noise on stderr — the second interpreter on this host writes 297 bytes about an unsatisfiable apt site hook before any script byte runs | Operational | Low | Medium | Invoke with `-S`, `-I`, or the project's own `.venv` interpreter | Open (environment) |
| Repository-level files sit outside every automated gate, and `README.md` is a 17-byte placeholder with no usage note, so nothing teaches a newcomer what the script is | Operational | Low | Medium | The regression test brings the script inside the suite gate; add a usage note if it gains consumers | Open |
| The file has zero input, zero imports and a constant output, so no attacker-reachable path exists today; the residual exposure is a future edit introducing I/O into a file no gate reviews | Security | Low | Low | Keep the file free of I/O and dependencies; the regression test also guards against drift | Mitigated by design |

# 7. Visual Project Status

The pie below repeats the hours split from Section 1.2 so the balance of delivered and outstanding work is visible at a glance.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Hours Breakdown
    "Completed Work (9h)" : 9
    "Remaining Work (3h)" : 3
```

The remaining 3h distributes across priority as follows.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#A8FDD9', 'pie3': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Remaining Work by Priority
    "High (2h)" : 2
    "Medium (0.5h)" : 0.5
    "Low (0.5h)" : 0.5
```

| Remaining Category | Hours | Priority |
|---|---|---|
| Regression test guarding the printed line | 2.0 | High |
| CPython 3.12 floor exercise | 0.5 | Medium |
| Windows terminator confirmation | 0.5 | Low |
| **Total** | **3.0** | |

# 8. Summary & Recommendations

The project delivered exactly what it was scoped to deliver: a single standalone script at the repository root whose whole behaviour is one line on standard output. `Welcome.py` is 27 bytes over one line, holding `print("Welcome to Blitzy")`, with no imports, no entry-point guard, no docstring and no configuration. All fourteen requirements defined for the work are satisfied as written, and the file's bytes are identical to the content the repository already carried at `6c4692c`, which is the outcome the plan's legacy-disposition rule directs for a file whose existing content is already the required program.

That behaviour was proven by execution rather than asserted. Direct execution produces exactly 18 bytes on stdout, nothing on stderr and exit status 0; isolated, no-site, no-environment and empty-environment runs produce byte-identical output on CPython 3.13.18 and 3.14.4; and `-m Welcome`, `import Welcome` and `runpy` as `__main__` each emit the line exactly once. Arguments, stdin content, the working directory, 50 consecutive runs and 3 simultaneous runs change nothing. Static inspection corroborates the simplicity constraint: the module body is one `Expr` calling `print` with one literal, with zero imports, zero comments and none of the thirteen constructs the specification ruled out.

Nothing else in the repository moved. All 54 tracked files are byte-identical to their previous state, no dependency, manifest, README, template or test changed, and the application's own gate is green: 503 tests pass at 99.62% coverage against an 85% floor, with the documented seed and run commands serving seven routes at HTTP 200. That regression evidence is what lets the delivery be called side-effect free with confidence rather than by inspection alone.

**Production readiness: ready as written, with one coverage gap to close before release.** The 75.0% completion figure reflects 9h of delivered and verified work against 3h of path-to-production coverage that remains — not missing functionality. The critical path is a single item: a `tests/test_welcome.py` that asserts the exact stdout bytes, exit status and empty stderr through a subprocess, which brings the delivered behaviour inside the existing coverage-floored suite gate (2.0h, High). The remaining two checks are confidence-building rather than blocking: exercising the declared CPython 3.12 floor (0.5h) and confirming the Windows terminator case (0.5h).

| Success Metric | Value |
|---|---|
| Requirements satisfied | 14 of 14 |
| Cases executed / passed | 539 / 539 |
| Application suite | 503 passed, 99.62% coverage (floor 85%) |
| Tracked files changed outside the deliverable | 0 of 54 |
| Completion (hours-based, requirements plus path-to-production) | 75.0% |
| Remaining work | 3.0h (2.0h High, 0.5h Medium, 0.5h Low) |

# 9. Development Guide

Every command below was executed from the repository root on this host and is copy-pasteable as written. The project-local interpreter is always `./.venv/bin/python`; a bare `python3`, `pip` or `pytest` picks up the system interpreter, which does not carry the project's packages.

## 9.1 System Prerequisites

- **CPython 3.12 or newer** — the manifest declares `requires-python = ">=3.12"` (`pyproject.toml:5`). Verified here on 3.13.18.
- **A POSIX shell and `git`** for the commands below.
- **No database server, message broker, container stack, credential or network access.** The application stores data in SQLite through the standard library's `sqlite3` module, and the deliverable imports nothing at all.
- **Ports** — the Flask development server binds one TCP port (Appendix B). The deliverable binds none.

## 9.2 Environment Setup

Create the virtual environment once per checkout; `.venv/` is gitignored and must never be committed.

```bash
cd /path/to/repository
python3 -m venv .venv
```

Verified: exit 0, and `.venv/bin/python -c "import sys; print(sys.version_info[:3])"` prints `(3, 13, 18)`.

## 9.3 Dependency Installation

One install brings both sets — the Flask 3.1.3 runtime closure from `requirements.txt` and the seven test pins from `requirements-dev.txt`, which pulls the runtime file in.

```bash
./.venv/bin/python -m pip install --no-input -r requirements-dev.txt
./.venv/bin/python -m pip check
```

Expected second command output: `No broken requirements found.` (verified, exit 0). Installing `requirements.txt` alone is enough to run the application but not to run the tests.

## 9.4 Verification Steps

```bash
./.venv/bin/python -m compileall -q app seed.py Welcome.py
```

Expected: no output, exit 0 (verified). This is the only compile step: the repository declares no build system.

```bash
CI=true ./.venv/bin/python -m pytest -q
```

Expected (verified): `503 passed, 2 warnings in 8.29s` and `Required test coverage of 85.0% reached. Total coverage: 99.62%`, exit 0. The two warnings are the known `ResourceWarning: unclosed database` entries from `tests/test_config.py` and do not affect the result. For a single module, add `--no-cov`, because the coverage floor is a whole-package measure:

```bash
./.venv/bin/python -m pytest -q tests/test_tasks.py --no-cov
```

Expected (verified): `130 passed`.

## 9.5 Running the Deliverable

```bash
./.venv/bin/python Welcome.py
```

Expected output — one line, nothing else (verified):

```text
Welcome to Blitzy
```

Verify the contract numerically as well as by eye (verified: `27`, `1`, and `grep` exits 1 with no match):

```bash
python3 Welcome.py | od -An -c        # W e l c o m e   t o   B l i t z y \n
python3 Welcome.py | wc -c            # 18 on a POSIX host
wc -c Welcome.py                      # 27
wc -l Welcome.py                      # 1
grep -n '^import\|^from' Welcome.py   # no match
python3 -I Welcome.py                 # identical stdout, exit 0
```

The script needs no virtual environment, no dependency and no argument. It ignores any argument and any stdin, works from any working directory, and exits 0 with empty stderr.

## 9.6 Running the Application

Seed the local SQLite database, then start the development server on a port of your choosing:

```bash
DATABASE=instance/taskboard.sqlite3 ./.venv/bin/python -m flask --app app seed-db
DATABASE=instance/taskboard.sqlite3 ./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 18000
```

`seed-db` prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` (verified, exit 0). With the server running, verify it from a second shell:

```bash
for p in / /tasks /tasks/new /tasks/1 /tasks/1/edit /project; do
  printf '%s -> %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:18000$p")"
done
```

Every route returns `200` (verified). `./.venv/bin/python -m flask --app app routes` lists 12 rules. The application has no authentication — every route is public — and no `/health` endpoint.

## 9.7 Example Usage: Confirming a Working Interpreter

The script's practical use is a smoke check. In a fresh environment, one command proves the interpreter runs, that its stdout is wired correctly and that the process exits cleanly:

```bash
./.venv/bin/python Welcome.py && echo "interpreter ok"
```

Expected: the welcome line followed by `interpreter ok`.

## 9.8 Troubleshooting

| Symptom | Cause | Resolution |
|---|---|---|
| `ModuleNotFoundError: No module named 'flask'` | The command used a bare `python3`, `pip` or `pytest`, not the project interpreter | Prefix every command with `./.venv/bin/python -m` |
| `python3 -m pip install ...` fails with "externally-managed-environment" | The host's system Python carries a PEP 668 marker | Install inside the virtual environment as shown in 9.3 |
| A single-module pytest run fails with "Required test coverage of 85.0% not reached" | The coverage floor is a whole-package measurement, so one module cannot reach it | Add `--no-cov` for a single module; run the full suite for the gate |
| The suite fails after adding an untested branch under `app/` | The 85% branch-aware floor is enforced on every run | Cover the new branch, or reconsider whether it is needed |
| Piping the script's stdout into a consumer that closes immediately, or writing it to a full disk, ends at exit 120 with "Exception ignored on flushing sys.stdout" | CPython's standard behaviour when stdout cannot be written | Expected: the simplicity constraint forbids the exception handling that would suppress it |
| An unfamiliar Python binary writes startup errors to stderr before the script runs | That interpreter carries a broken site hook — on this host `/usr/bin/python3` (3.14.4) writes 297 bytes about `_distutils_hack` for any program | Use `-S` or `-I`, or the project's `.venv` interpreter; the noise is unrelated to the script |
| `DATABASE=":memory:"` creates a file literally named `:memory:` | The application factory resolves the setting to a real path | Point `DATABASE` at a file under `instance/`, or at a pytest `tmp_path` |
| Two `ResourceWarning: unclosed database` messages appear | Known warnings from `tests/test_config.py` | Non-blocking; the suite passes |

# 10. Appendices

## A. Command Reference

| Purpose | Command |
|---|---|
| Create the virtual environment | `python3 -m venv .venv` |
| Install runtime and test dependencies | `./.venv/bin/python -m pip install --no-input -r requirements-dev.txt` |
| Verify the dependency closure | `./.venv/bin/python -m pip check` |
| Compile every Python source | `./.venv/bin/python -m compileall -q app seed.py Welcome.py` |
| Whole-package test gate | `CI=true ./.venv/bin/python -m pytest -q` |
| One test module without the coverage floor | `./.venv/bin/python -m pytest -q tests/test_tasks.py --no-cov` |
| Run the deliverable | `./.venv/bin/python Welcome.py` |
| Run the deliverable in isolated mode | `./.venv/bin/python -I Welcome.py` |
| Seed the local database | `DATABASE=instance/taskboard.sqlite3 ./.venv/bin/python -m flask --app app seed-db` |
| Start the development server | `DATABASE=instance/taskboard.sqlite3 ./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 18000` |
| List the application's routes | `./.venv/bin/python -m flask --app app routes` |
| Confirm the tracked tree is clean | `git status --porcelain` |

## B. Port Reference

| Port | Used by | Notes |
|---|---|---|
| 18000 | Flask development server in this guide | Any free port works; the examples use 18000 rather than Flask's default 5000, which collides when several checkouts run side by side |
| none | `Welcome.py` | The deliverable binds no socket and makes no network call |
| 5432 / 6379 / 27017 | not used | No PostgreSQL, Redis or MongoDB is part of this project; data lives in SQLite |

## C. Key File Locations

| Path | Purpose |
|---|---|
| `Welcome.py` | The deliverable: one `print` statement, 27 bytes |
| `pyproject.toml` | Interpreter floor, pytest configuration, coverage scope (`source = ["app"]`) and the 85% floor |
| `requirements.txt` / `requirements-dev.txt` | Flask 3.1.3 runtime closure; seven test pins |
| `app/__init__.py` | Application factory and CLI commands (`init-db`, `seed-db`) |
| `app/config.py`, `app/db.py`, `app/models.py`, `app/schema.sql` | Configuration, connection handling, row models and schema |
| `app/blueprints/` | `dashboard`, `project` and `tasks` route modules |
| `app/services/` | `comments`, `members`, `metrics`, `projects`, `tasks` business logic |
| `app/validation.py`, `app/templating.py` | Input validation and template helpers |
| `app/templates/`, `app/static/css/app.css` | Jinja templates and the stylesheet |
| `seed.py` | Sample-data seeder for the documented dataset |
| `tests/` | `conftest.py` plus eight test modules, 503 cases |
| `instance/taskboard.sqlite3` | Disposable local database, created and seeded by the commands in Section 9; gitignored |
| `blitzy/documentation/` | Project guides and the technical specifications of record |

## D. Technology Versions

| Component | Version | Source |
|---|---|---|
| CPython | 3.13.18 (floor >=3.12) | host interpreter; `pyproject.toml:5` |
| Flask | 3.1.3 | `requirements.txt` |
| Werkzeug | 3.1.9 | `requirements.txt` |
| Jinja2 | 3.1.6 | `requirements.txt` |
| itsdangerous | 2.2.0 | `requirements.txt` |
| MarkupSafe | 3.0.4 | `requirements.txt` |
| click | 8.5.0 | `requirements.txt` |
| blinker | 1.9.0 | `requirements.txt` |
| pytest | 9.1.1 | `requirements-dev.txt` |
| pytest-cov | 7.1.0 | `requirements-dev.txt` |
| coverage | 7.17.0 | `requirements-dev.txt` |
| iniconfig / packaging / pluggy / Pygments | 2.3.1 / 26.3 / 1.7.0 / 2.21.0 | `requirements-dev.txt` |
| SQLite | standard library `sqlite3` | no server component |

## E. Environment Variable Reference

| Variable | Default | Used by | Notes |
|---|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3` | application | Path to the SQLite file. Never set it to `:memory:` — the factory resolves that to a real file of that name |
| `SECRET_KEY` | development fallback | application | Signs the session cookie used for flash messages; set a real value for any shared deployment |
| `--app app` (CLI flag) | used in every command here | Flask CLI | The factory lives in `app/__init__.py` |
| none | — | `Welcome.py` | The script reads no environment variable; it behaves identically under `env -i` |

## F. Developer Tools Guide

- **Virtual environment** — `./.venv/` holds both dependency sets; recreate it rather than installing into the system interpreter.
- **pytest** — configuration lives entirely in `pyproject.toml`: `testpaths = ["tests"]`, `pythonpath = ["."]`, `--cov=app --cov-branch --cov-report=term-missing`, and an 85% floor at two-decimal precision. `--no-cov` is required for any run that does not cover the whole package.
- **Flask CLI** — `init-db` and `seed-db` are custom commands registered by the application factory; `flask --app app routes` lists all 12 rules.
- **`compileall`** — the only static check the repository performs; no linter, formatter or type checker is configured.
- **Verifying the deliverable** — `python3 Welcome.py`, `python3 -I Welcome.py`, `wc -c`, `wc -l` and a `grep` for imports are the complete acceptance set.

## G. Glossary

| Term | Meaning |
|---|---|
| **Deliverable** | `Welcome.py` at the repository root: one module-level `print` of the literal `Welcome to Blitzy` |
| **Module-level statement** | A statement executed when the file is run or imported, with no function or `__main__` guard around it |
| **Isolated mode (`-I`)** | CPython mode that ignores `PYTHON*` environment variables and the user site directory |
| **POSIX byte count** | The 18 bytes of `Welcome to Blitzy` plus one `\n`; a Windows host emits CRLF and would count 19 |
| **Terminator** | The line ending `print` writes: LF on POSIX, CRLF on Windows |
| **Legacy disposition** | The rule for a file that already exists: identical content is carried over unchanged, anything else is replaced with the required program |
| **Coverage floor** | The configured minimum total coverage, 85%, enforced by pytest-cov at two-decimal precision |
| **Path-to-production** | Release-readiness work outside the deliverable's code: guards, environment checks and platform confirmations |
