# 1. Executive Summary

The repository's root README now carries the requested text and nothing else; the task board beside it is unchanged.

## 1.1 Project Overview

The work delivered one repository file: the root `README.md` reduced to the product name `NEW PRODUCT TEST`. The request was that the front page read that text and that nothing else change — no heading, badge, link or preserved prose, and no other file, dependency or configuration touched. A Flask and SQLite task board beside it had to stay unchanged. Success was byte-exact: 16 characters, one line feed, 17 bytes, no byte-order mark, one path in the change set.

## 1.2 Completion Status

It is complete and verified: one path in the change set carries the expected bytes and every acceptance read-back reproduces its output. The 0.5 remaining hours are release delivery.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Completion — 87.5% Complete
    "Completed Work (3.5h)" : 3.5
    "Remaining Work (0.5h)" : 0.5
```

| Metric | Hours |
|---|---|
| Total Hours | 4.0 |
| Completed Hours (Baseline: Human with agentic-assist) | 3.5 |
| Remaining Hours | 0.5 |

Completion is hours-based: **3.5 completed hours / 4.0 total hours = 87.5% complete**.

## 1.3 Key Accomplishments

- `README.md` reads exactly `NEW PRODUCT TEST`: 16 characters, one line feed, 17 bytes, no byte-order mark.
- The 494-line predecessor was replaced in full and remains retrievable at commit `09a6eef`.
- The change set holds one path — 1 insertion, 494 deletions — with all 51 tracked paths otherwise identical.
- Both acceptance read-backs reproduce exactly, and re-writing the bytes reproduces the file.
- GitHub renders it as one paragraph of body text and serves the identical 17 bytes.
- 37 deviation controls — omitted or doubled line feed, byte-order mark, CRLF, trailing space, re-casing, heading marker, NUL, unicode — are each rejected.
- The application is untouched: 503 tests pass, 99.62% branch coverage against an 85% floor.

## 1.4 Critical Unresolved Issues

**0 of 1 scoped deliverables open; 2 follow-up items remain open.** The one scoped deliverable — the root README's content — is delivered and verified; both items sit outside it.

| Issue | Impact | Owner | ETA |
|---|---|---|---|
| The commit sits on a feature branch, so the repository front page still renders the previous 494-line README | The requested text becomes what visitors see only once the branch is merged; the branch view and raw endpoint already show it | Repository maintainer | At merge — 0.5h |
| 252 line-number citations of the former README under `blitzy/documentation/` (`Technical Specifications.md` and the two project guides) now point at content that no longer exists | Project documentation reads as broken to a future reader; no runtime or build effect | Documentation owner | Next documentation revision — 1.0h |

## 1.5 Access Issues

No access issues identified — the repository is public and every check ran locally without credentials.

## 1.6 Recommended Next Steps

1. [High] Merge onto the default branch and confirm the front page and blob view render one paragraph.
2. [Medium] Re-anchor the 252 line-number citations of the former README under `blitzy/documentation/`.
3. [Low] Publish the install, seed and configuration guidance the front page no longer carries.

# 2. Project Hours Breakdown

Hours are attributed to the requirements the request set for this work. The totals below are the figures carried in Section 1.2 and used unchanged in Sections 7 and 8.

## 2.1 Completed Work Detail

| Component | Hours | Description |
|---|---|---|
| Root README content | 0.5 | `NEW PRODUCT TEST` plus one line feed: 16 characters, 17 bytes, UTF-8 without a byte-order mark, committed as `8f4e70d`; no heading, badge, link or preserved text |
| Replace-in-full, and the create-from-absent case | 0.5 | The 494-line predecessor was discarded rather than merged; the absence case reproduced byte-identical output in an empty directory, so both starting states converge |
| Change-set containment audit | 0.5 | One commit, one path, 1 insertion and 494 deletions across a 51-path tree; no manifest, lockfile, configuration, workflow, test, script or report artefact added |
| Byte-level acceptance verification | 0.5 | `cat`, `od -c`, `wc -c`, `wc -l`, `cmp` against an independently built reference, sha256, and a re-write that reproduces the same bytes |
| Rendered-output verification | 0.5 | CommonMark parse and a live repository-host render; the raw endpoint's bytes compared with the committed blob |
| Adversarial fidelity controls | 0.5 | 30 deviation mutants plus name, extension, competing-README and transport adversaries, each detected by the checks |
| Application regression baseline | 0.5 | Full suite over the untouched application: 503 tests, 99.62% branch coverage, 85% floor met |
| **Total** | **3.5** | |

## 2.2 Remaining Work Detail

| Category | Hours | Priority |
|---|---|---|
| Release delivery — merge the commit onto the default branch and confirm the repository front page renders `NEW PRODUCT TEST` as a single paragraph | 0.5 | High |
| **Total** | **0.5** | |

Section 2.1 (3.5h) plus Section 2.2 (0.5h) gives the 4.0h Total in Section 1.2. The two follow-up items in Section 1.4 — re-anchoring 252 citations (1.0h) and publishing successor documentation (1.0h) — lie outside the work the request scoped and are deliberately not counted here.

# 3. Test Results

90 verification cases were exercised across the deliverable's capabilities; all 90 passed and none failed. The application's own suite adds 503 executed tests. Every figure below was produced by running the checks against the tree as it stands.

| Area / Category | Framework | Tests | Passed | Failed | Coverage | What This Proves |
|---|---|---|---|---|---|---|
| Root README content and terminator | Shell byte checks: `cat`, `od -c`, `od -An -tx1`, `wc`, `cmp`, `sha256sum` | 22 | 22 | 0 | — | The file is exactly 16 characters plus one line feed, 17 bytes, with no byte-order mark, carriage return, trailing space or markup character |
| Replace-in-full and predecessor disposal | `git diff --name-status`/`--numstat`, token intersection | 17 | 17 | 0 | — | The 494-line predecessor is discarded rather than merged, no prose survives, and the create-from-absent case converges on the same bytes |
| Deviation and adversarial controls | Byte-level mutant harness on scratch copies | 37 | 37 | 0 | — | Each named deviation — omitted or doubled line feed, byte-order mark, CRLF, trailing space, re-casing, heading marker, NUL, unicode, blank lines — is detected, and name, extension and competing-README adversaries are absent |
| Rendering and host-served bytes | markdown-it-py 4.3.0 (CommonMark) and a headless browser session | 4 | 4 | 0 | — | The file renders as one paragraph of ordinary body text at 16px/400, and the host serves bytes identical to the committed blob |
| Change-set containment and integration | `git status`/`show`/`diff` filters, manifest and reader sweep | 10 | 10 | 0 | — | One path changed out of 51, no manifest, configuration, test or tooling artefact was added, and no code reads the file |
| Application regression suite | pytest 9.1.1 with pytest-cov 7.1.0 | 503 | 503 | 0 | 99.62% branch (832 statements, 228 branches) | The content change leaves the application and its 85% coverage floor unaffected |

**Not Covered**

- **The create-from-absent path inside the repository.** The file existed at `09a6eef`, so only the replace-in-full branch ran there; the absence case was reproduced in an empty directory and produced byte-identical output, which is the postcondition both branches share.
- **The repository home page on the default branch.** The branch view and the raw endpoint were exercised; the front page reflects the new content only after the merge.
- **No unit test asserts the README content.** It is a documentation artefact with no executable behaviour, and the byte-level checks above are its verification.
- **No linter, formatter or type checker covers the file.** The project configures none in any manifest, so there is no such gate to run.
- **Nothing in the application exercises the file at runtime.** No route, template, module or manifest reads or asserts `README.md`; the only tracked reference is a docstring sentence in `tests/test_seed.py` with no runtime effect.

# 4. Runtime Validation & UI Verification

The deliverable is a static text file: it has no server, endpoint, form or screen of its own. The runtime paths that exist for it are the repository host's renderer and its raw endpoint, and both were driven. The application beside it was started and served so that the change could be confirmed inert.

- ✅ Repository render — blob view of commit `8f4e70d`: `innerHTML` `<p dir="auto">NEW PRODUCT TEST</p>`, computed 16px/400, page chrome `1 lines (1 loc) · 17 Bytes`, 0 console errors, 0 of 119 requests at status 400 or above.
- ✅ Raw content endpoint — HTTP 200, 17 bytes, last byte `0x0a`, no carriage return or byte-order mark, sha256 equal to the committed blob.
- ✅ Local CommonMark parse — tokens `paragraph_open` / `inline` / `paragraph_close` only; output `<p>NEW PRODUCT TEST</p>`.
- ✅ Application start-up — dev server on `127.0.0.1:5099`, logged `Taskboard ready; database initialised from the configured DATABASE setting`, debug mode off.
- ✅ Dashboard and task list — `/` 200 (1914 bytes, title `Dashboard · Taskboard`), `/tasks` 200 (18,911 bytes).
- ✅ Task detail, edit and new-task forms — `/tasks/1` 200, `/tasks/1/edit` 200, `/tasks/new` 200.
- ✅ Project page and not-found handling — `/project` 200 (2737 bytes), `/tasks/999999` 404 through the error template.
- ✅ Seeded dataset — `flask --app app seed-db` printed `Seeded 1 project, 5 members, 12 tasks, 8 comments.`
- ⚠ Create-from-absent path — never exercised inside the repository, because the file existed; reproduced in an empty directory with byte-identical output.
- ⚠ Default-branch front page — still renders the previous README until the branch is merged.

Never exercised at runtime: the create-if-absent write inside the repository, the default branch's front page, and the 400 and 500 error templates. Everything else the project exposes was exercised — all six page routes and the not-found path were requested over HTTP during this validation.

# 5. Compliance & Quality Review

Every requirement the request set is met as written, and no divergence from it or from a user-specified rule was found. The matrix below states where each deliverable stands now.

## 5.1 Compliance Matrix

| Deliverable | Benchmark | Status | Evidence |
|---|---|---|---|
| README content fidelity | Byte-exact text, capitalisation and a single terminator | ✅ PASS | `README.md:1`; `od -c` reference triple ending `0000021`; sha256 `2236c7d1…e9cea6` |
| Encoding and byte identity | UTF-8 without byte-order mark, no carriage return, no trailing whitespace | ✅ PASS | First three bytes `4e 45 57`; 0 carriage returns; `cmp` against an independently built reference exits 0 |
| Replace-or-create semantics | Prior content discarded; one path, one content either way | ✅ PASS | 1 insertion / 494 deletions; the absence case reproduced byte-identically in an empty directory |
| Change-set containment | Only the named path created, modified, renamed or deleted | ✅ PASS | `git show --name-only HEAD` = `README.md`; 51 = 51 tracked paths; 0 tags; single parent |
| Acceptance read-backs | Both documented checks reproduce their expected output | ✅ PASS | `cat`, `od -c`, `wc -c` 17, `wc -l` 1; `git status --porcelain` empty |
| Rendered interpretation | One paragraph of ordinary body text, capitals as written | ✅ PASS | `<p dir="auto">NEW PRODUCT TEST</p>` at 16px/400; local parser and host renderer agree |
| Dependency and tooling neutrality | No package, manifest, lockfile or tool change | ✅ PASS | `requirements.txt` and `requirements-dev.txt` identical; `pyproject.toml` declares no readme field |
| Repository structure | Unchanged but for one file's content | ✅ PASS | No directory created, no file moved, no mode or type change |
| Secondary artefacts | No report, changelog, test, script, workflow or configuration file | ✅ PASS | The commit holds one path, and no such path exists in the tree |
| Secrets and personal data | None in the file | ✅ PASS | 11 letters, two spaces, one line feed; secret, PII, URL and HTML sweeps all 0 |
| Comment and placeholder hygiene | No commentary, note, TODO, placeholder or signature | ✅ PASS | Character census outside `NEWPRODUCTST`, the two spaces and the line feed = 0 bytes |
| Untouched application | Its suite and coverage floor still pass | ✅ PASS | 503 passed; 99.62% branch coverage against an 85% floor |

## 5.2 AAP & Rule Divergences and Gaps

**No divergences from the Agent Action Plan or user rules were identified.**

The basis for that conclusion:

- **No user-specified rules exist for this work.** None was provided, and no rules source exists anywhere in the checkout, so nothing could be overridden, narrowed or breached.
- **Every requirement the plan records is satisfied as written** — content, capitalisation, terminator, encoding, replace-or-create semantics, change boundary, both acceptance read-backs, rendered interpretation, dependency and tooling neutrality, repository structure, absence of secondary artefacts, exclusion of content enrichment, and secrecy of credentials. Section 5.1 carries the evidence for each.
- **Three omissions are consequences of the boundary, not departures from it.** The 252 line-number citations of the former README under `blitzy/documentation/` and the docstring at `tests/test_seed.py:10` were left untouched because the plan permits no edit outside `README.md`; no test file asserts the README content because a test file would itself be a second path; and no linter, formatter or type checker was run because the project configures none and installing one would introduce tooling the boundary excludes.
- **The one outstanding item is delivery mechanics, not a divergence.** The commit sits on a feature branch, so the default branch's front page still renders the previous README. Merging it is the 0.5 hours in Section 2.2, and the front-page loss of product documentation is the request's intended outcome, carried as a risk in Section 6 rather than a departure.

# 6. Risk Assessment

| Risk | Category | Severity | Probability | Mitigation | Status |
|---|---|---|---|---|---|
| The repository front page now carries no product, run or configuration information | Technical | Medium | High | Keep install, seed and configuration guidance in a project documentation file and point onboarding readers at it | Open — accepted, the request requires it |
| 252 line-number citations of the former README under `blitzy/documentation/` point at content that no longer exists | Technical | Low | High | Re-anchor the citations to section names, which survive content changes | Open |
| The front page keeps rendering the previous README until the branch is merged | Operational | Low | Medium | Merge, then re-check that both the blob view and the home page render one paragraph | Open |
| A later edit could reintroduce a heading, CRLF, trailing space or a second line feed; the repository pins no line-ending attributes | Technical | Low | Low | Run the byte checks (`od -c`, `wc -c`, `cmp`) before committing any future change to `README.md` | Monitor |
| A future PEP 621 `readme` field in `pyproject.toml` would publish `NEW PRODUCT TEST` as the package long description | Integration | Low | Low | Point any future readme field at a documentation file rather than the root README | Monitor |
| Readers who relied on the previous README for run instructions now find none, and guides that cited its line numbers mislead them | Operational | Low | Medium | The previous content remains retrievable at commit `09a6eef`; publish successor guidance as recommended in Section 1.6 | Accepted |
| No security exposure | Security | None identified | Negligible | The file holds 11 letters, two spaces and one line feed: no executable content, no input path, no credential, URL, HTML or dependency surface; secret, PII and injection sweeps all returned zero | Assessed — no action |

# 7. Visual Project Status

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'pie1': '#5B39F3', 'pie2': '#FFFFFF', 'pieStrokeColor': '#B23AF2', 'pieOuterStrokeColor': '#B23AF2'}}}%%
pie title Project Hours Breakdown
    "Completed Work (3.5h)" : 3.5
    "Remaining Work (0.5h)" : 0.5
```

Remaining effort falls in a single category, so the chart is dominated by completed work — 87.5% of 4.0 total hours.

| Remaining category | Hours | Priority |
|---|---|---|
| Release delivery — merge onto the default branch and confirm the front page renders the new content | 0.5 | High |
| **Total remaining** | **0.5** | |

# 8. Summary & Recommendations

The repository's front page now reads `NEW PRODUCT TEST` and nothing else: 16 characters, one terminating line feed, 17 bytes, UTF-8 without a byte-order mark, committed as `8f4e70d` at the root under that exact name. The 494-line predecessor was discarded in full rather than merged, the change set holds that one path out of 51 tracked paths, and both acceptance read-backs reproduce their expected output. Rendering was verified where it actually happens — the repository host shows one paragraph of ordinary body text at 16px/400 and serves the identical 17 bytes from its raw endpoint — and 37 deviation controls confirm the checks would catch an omitted or doubled line feed, a byte-order mark, CRLF, a trailing space, re-casing, a heading marker, a NUL byte, unicode or a blank line.

Nothing in the application was disturbed. Its 503 tests pass, branch coverage stands at 99.62% against an 85% floor, and the development server was started and served all six page routes plus the not-found path during validation. No module, template, manifest or test reads `README.md`, so the content change cannot alter behaviour anywhere in the codebase.

Completion of the scoped work is **87.5%** — 3.5 completed hours of a 4.0-hour total. Every requirement in scope is delivered; the 0.5 remaining hours are release delivery, because the commit sits on a feature branch and the default branch's front page still renders the previous README.

| Task | Priority | Hours | Scope |
|---|---|---|---|
| Merge onto the default branch and confirm the front page and blob view render one paragraph | High | 0.5 | Counted in Section 2.2 |
| Re-anchor the 252 line-number citations of the former README under `blitzy/documentation/` | Medium | 1.0 | Advisory, outside the scoped work |
| Publish the install, seed and configuration guidance the front page no longer carries | Low | 1.0 | Advisory, outside the scoped work |

**Production readiness: ready to merge.** Both acceptance checks pass on the committed tree, the change set is a single documentation path with no dependency, manifest, configuration, workflow or test change, and the application it sits beside is untouched and fully covered. The two advisory tasks improve maintainability after the merge; neither blocks it.

# 9. Development Guide

Every command below was run from the repository root in this environment and is copy-pasteable.

## Prerequisites

- **CPython 3.12** — `python3.12 -V` reports `Python 3.12.16`. The project declares `requires-python = ">=3.12"`.
- **pip and venv**, available through `python3.12 -m venv`; no compiler or system library is needed.
- **A POSIX shell** and git. No Node.js, Docker, database server, message broker or external service is involved: pages are server-rendered Jinja templates, styling is one CSS file, there is no JavaScript, and data lives in SQLite through the standard library. There is no build step.
- The system Python on many hosts is PEP 668 externally managed. Install nothing into it — every command below runs inside the project virtualenv.

## Environment setup

```bash
cd <repository root>
python3.12 -m venv .venv
```

`.venv/` is gitignored. Create one per checkout; never share or copy it between checkouts.

## Dependency installation

```bash
./.venv/bin/python -m pip install --no-input -r requirements-dev.txt
```

`requirements-dev.txt` pulls in `requirements.txt` and pins every package exactly: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0, plus pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0 and Pygments 2.21.0. Do not upgrade, downgrade or add packages.

## Database

```bash
./.venv/bin/python -m flask --app app seed-db      # sample board
./.venv/bin/python -m flask --app app init-db      # empty board
```

`seed-db` prints exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.` and writes `instance/taskboard.sqlite3` (gitignored). The schema also applies itself at start-up whenever the `task` table is absent, so a fresh clone serves the empty states with no command at all.

## Start the application

```bash
./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 5099
```

Expected output includes `Serving Flask app 'app'`, `Debug mode: off`, `Running on http://127.0.0.1:5099` and the log line `Taskboard ready; database initialised from the configured DATABASE setting`. Pick a port unique to your session — 5099 was used for the checks below; the documented scheme is `5000 + 10 × checkout index` so parallel checkouts never collide. Stop the server with `Ctrl+C`.

## Verification steps

With the server running, each route answers as observed:

```bash
for r in / /tasks /tasks/new /project /tasks/1 /tasks/1/edit; do
  printf '%-16s %s\n' "$r" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}B' http://127.0.0.1:5099$r)"
done
```

```
/                200 1914B
/tasks           200 18911B
/tasks/new       200 2758B
/project         200 2737B
/tasks/1         200 3992B
/tasks/1/edit    200 2864B
```

`curl -s http://127.0.0.1:5099/ | grep -o '<title>[^<]*</title>'` returns `<title>Dashboard · Taskboard</title>`, and an unknown id — `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5099/tasks/999999` — returns `404` through the error template. No page has a login, credential or session beyond flash-message signing, so nothing else needs configuring.

## Verify the README content

```bash
cat README.md                                   # NEW PRODUCT TEST
od -c README.md                                 # 0000000 N E W   P R O D U C T   T E S T
                                                # 0000020 \n
                                                # 0000021
wc -c < README.md                               # 17
wc -l < README.md                               # 1
printf 'NEW PRODUCT TEST\n' | cmp - README.md   # silent, exit 0
```

An omitted line feed gives 16 bytes, a doubled one gives 18, a CRLF shows as `\r` in `od -c`, and a byte-order mark shows `357 273 277` at the start — each is a failure of the intended content. To see how the file will render:

```bash
python3 -c "from markdown_it import MarkdownIt; print(repr(MarkdownIt('commonmark').render(open('README.md').read())))"
# '<p>NEW PRODUCT TEST</p>\n'
```

`markdown-it-py` is available on the host for this check; it is not a project dependency and must not be added to the manifests.

## Run the tests

```bash
./.venv/bin/python -m pytest                                   # full gate
./.venv/bin/python -m pytest -q --no-cov tests/test_seed.py    # one module, no coverage
```

The full gate runs every test and enforces the coverage floor configured in `pyproject.toml` (`--cov=app --cov-branch`, `fail_under = 85`, `precision = 2`). Expected baseline: `503 passed`, `Required test coverage of 85.0% reached. Total coverage: 99.62%`. The single-module form is the quick check for a change to one area — `tests/test_seed.py` reports `38 passed`.

## Troubleshooting

| Symptom | Cause and resolution |
|---|---|
| `error: externally-managed-environment` | You are installing into the system Python. Use `./.venv/bin/python -m pip …` instead. |
| `flask: command not found` | The console script is not on `PATH`. Invoke it as `./.venv/bin/python -m flask …`. |
| `ModuleNotFoundError: No module named 'flask'` | Dependencies are not installed in the interpreter you invoked; re-run the install step for that `.venv`. |
| `OSError: [Errno 98] Address already in use` | Another process holds the port; choose a free one and bind `127.0.0.1`. |
| Board is empty | Run `seed-db` for sample data or `init-db` for an empty schema. |
| `404` on `/tasks/<id>` | Seeded task ids run 1–12. |
| Coverage gate fails | The summary names the uncovered lines under `Missing`; the gate is `fail_under = 85` in `pyproject.toml`. |
| Byte checks fail on `README.md` | The file must hold exactly `NEW PRODUCT TEST` plus one line feed; rewrite it with `printf 'NEW PRODUCT TEST\n' > README.md`. |

# 10. Appendices

## A. Command Reference

| Purpose | Command |
|---|---|
| Create the virtualenv | `python3.12 -m venv .venv` |
| Install all pinned dependencies | `./.venv/bin/python -m pip install --no-input -r requirements-dev.txt` |
| Seed the sample dataset | `./.venv/bin/python -m flask --app app seed-db` |
| Create an empty schema | `./.venv/bin/python -m flask --app app init-db` |
| Serve locally | `./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 5099` |
| Full test gate with coverage floor | `./.venv/bin/python -m pytest` |
| Single module, no coverage | `./.venv/bin/python -m pytest -q --no-cov tests/test_seed.py` |
| Read the README | `cat README.md` |
| Byte dump the README | `od -c README.md` |
| Size and line count | `wc -c < README.md && wc -l < README.md` |
| Byte-equality check | `printf 'NEW PRODUCT TEST\n' \| cmp - README.md` |
| Paths in the change set | `git show --name-only HEAD` |
| Working-tree state | `git status --porcelain` |

## B. Port Reference

| Port | Bound by | Notes |
|---|---|---|
| 5099 | Development server used for the validation in Section 4 | Bound to `127.0.0.1` only |
| 5000 + 10 × checkout index | Documented scheme for parallel checkouts | e.g. index 0 → 5000, index 1 → 5010 |

No other port is opened by the project: there is no separate API, metrics, database or asset server, and SQLite is accessed in-process.

## C. Key File Locations

| Path | Contents |
|---|---|
| `README.md` | The deliverable: `NEW PRODUCT TEST` plus one line feed, 17 bytes |
| `app/__init__.py` | Application factory plus the `init-db` and `seed-db` CLI commands |
| `app/config.py`, `app/db.py` | `DATABASE` and `SECRET_KEY` settings; connection handling and schema application |
| `app/models.py`, `app/schema.sql` | Row models and the SQLite schema |
| `app/validation.py`, `app/templating.py` | Field validation and template helpers |
| `app/blueprints/` | Route modules: `dashboard.py`, `project.py`, `tasks.py` |
| `app/services/` | Domain logic: `tasks.py`, `projects.py`, `members.py`, `comments.py`, `metrics.py` |
| `app/templates/`, `app/static/css/app.css` | 14 Jinja templates including `errors/400.html`, `errors/404.html`, `errors/500.html`; one stylesheet |
| `seed.py`, `Welcome.py` | Sample dataset builder; a small console entry point |
| `tests/` | 8 test modules plus `conftest.py`; 225 test functions executing 503 cases |
| `pyproject.toml` | Project metadata (no `readme` field), pytest configuration, coverage floor of 85 |
| `requirements.txt`, `requirements-dev.txt` | Pinned runtime and test-time dependencies |
| `instance/taskboard.sqlite3` | Local database, gitignored |
| `blitzy/documentation/` | Technical specification and two project guides; their README line citations are stale |

## D. Technology Versions

| Component | Version |
|---|---|
| Python | 3.12.16 (declared `>=3.12`) |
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
| SQLite | Standard-library build of the Python above |
| markdown-it-py | 4.3.0 — present on the host for render checks only, not a project dependency |

## E. Environment Variable Reference

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3`, resolved against the repository root | SQLite path the application and CLI commands use; override with an absolute path inside the checkout |
| `SECRET_KEY` | `app.config.DEV_SECRET_KEY` | Signs the session cookie that carries flash messages; the default is for development only |

No `.env` file is shipped or needed, and no other variable is read.

## F. Developer Tools Guide

- **No linter, formatter or type checker is configured** in any manifest, and there is no CI configuration; the test suite with its coverage floor is the quality gate.
- **Coverage gate:** `pytest-cov` applies `[tool.coverage.report] fail_under = 85` with `precision = 2` and branch measurement over `app/`. A change that lowers coverage fails the run rather than warning.
- **Per-change loop:** run the affected module with `--no-cov` while iterating, then the full gate before committing.
- **Byte and render checks:** `od -c`, `wc -c`, `cmp` and the `markdown-it-py` one-liner in Section 9 verify the README without installing anything.
- **Git hooks:** `.git/hooks/pre-push` is the standard Git LFS wrapper; leave it in place. The repository tracks no LFS objects.

## G. Glossary

| Term | Meaning here |
|---|---|
| Byte-order mark (BOM) | The `EF BB BF` prefix some editors add; its absence is part of the content requirement |
| LF / CRLF | Line feed (`0x0a`) versus carriage-return-plus-line-feed; the file must end with a single LF |
| CommonMark | The Markdown specification the repository host renders; one unformatted line parses as one paragraph |
| Branch coverage | Whether both sides of every conditional are exercised; the project measures it and requires 85% |
| Coverage gate | The floor that makes a test run fail when coverage drops below it |
| Blueprint | Flask's unit for grouping routes; the app has three (`dashboard`, `project`, `tasks`) |
| Fixture | A pytest helper that builds shared state, defined in `tests/conftest.py` |
| Mutation control | A deliberately broken copy of the content, used to prove a check would catch the deviation |
| Idempotence | Re-writing the same content yields identical bytes |
| Change set | The set of paths a commit touches — here exactly one |
