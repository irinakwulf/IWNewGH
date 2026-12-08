# Technical Specification

# 1. Introduction

## 1.1 Executive Summary

**Taskboard** is a self-contained, server-rendered task-management web application for exactly one project. `pyproject.toml` declares the distribution as package `taskboard`, version `0.1.0`, described as "A simple local task-management web application for a single project", with `requires-python = ">=3.12"` and no `[build-system]`, dependencies, license, classifiers or entry points. The application runs as one Flask 3.1.3 process over one SQLite file read and written through the standard-library `sqlite3` module, and its complete runtime closure is seven exactly pinned packages in `requirements.txt` (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0). There is no ORM, no form or CSS framework, no bundler, no client-side JavaScript, no migration tool and no external service.

The delivered surface is small enough to enumerate completely. Instantiating `create_app()` yields twelve URL rules: eleven application routes across three blueprints (`app/blueprints/dashboard.py`, `app/blueprints/project.py`, `app/blueprints/tasks.py`) plus Flask's own static route. Those routes serve five screens (`dashboard.html`, `tasks/list.html`, `tasks/form.html`, `tasks/detail.html`, `project.html`), three in-shell failure pages (`errors/400.html`, `errors/404.html`, `errors/500.html`), six success flash messages, four dashboard counts and two CLI commands (`init-db`, `seed-db`, registered by `app/db.py`). Every writing control is an HTML form post; every link is built by `url_for` or the `app_path` global; every figure shown is recomputed from the four tables on each request.

> Documentation status: the repository root's `README.md` holds a single line, `NEW PRODUCT TEST` (17 bytes; commit `8f4e70d` replaced an earlier 494-line README), and `Welcome.py` is a one-line `print`. Neither file documents the product. Every statement in this specification is traced instead to the application code, the test suite, the manifests, or the delivery set under `blitzy/documentation/`.

### Core Business Problem

The work of a single project is normally split across a task spreadsheet, a chat thread of discussion and a separate list of due dates, so no single view answers "what is in progress, who owns it, and what is late". Taskboard consolidates exactly four record sets — the project, its team members, the tasks and the comments on them (`app/schema.sql:22-82`) — behind one filterable task list and five screens, and derives every number it displays rather than storing it (`app/services/metrics.py`).

The problem it solves is bounded on purpose: one project (`CHECK (id = 1)` makes a second project row impossible, `app/schema.sql:23`), one team, one SQLite file on one machine, and no accounts. Within that boundary the application is complete: a seeded board exercises every status, the unassigned case and every deadline bucket, and a 503-case suite pins the behaviour of every route.

### Key Stakeholders and Users

| Audience | Relationship to the system | What they depend on |
|---|---|---|
| The single project's delivery team — the roles the sample data models: Product Owner, Frontend Engineer, Backend Engineer, Designer, QA Engineer (`seed.py:57-83`) | Day-to-day users. They plan work, assign it, move status, set deadlines, comment, and read the board. | The eleven HTML routes, the four dashboard counts that link into filtered rows, and the three AND-combined filters (`app/blueprints/tasks.py`, `app/templates/dashboard.html`) |
| The operator or developer | Installs the pinned dependencies, seeds the sample dataset, serves the application, and may set `DATABASE` and `SECRET_KEY`. | Start-up schema bootstrap (`db.ensure_schema` inside `create_app`), the `init-db` / `seed-db` commands, and defaults that let the application start with neither environment variable set (`app/config.py:54-58`) |
| The reviewer or acceptance tester | Confirms each control by hand against a deterministic board: dashboard Total 12, Completed 3, Pending 5, In progress 4. | The exact flash and empty-state wording, the in-shell 400/404/500 pages, and the 503-case automated suite as the authoritative behaviour record |
| The maintainer | Changes modules and templates under a branch-coverage gate configured in one manifest. | `[tool.coverage.report] fail_under = 85` with `precision = 2` (`pyproject.toml:20-30`), the single home for messages (`app/validation.py`) and for date/status rendering (`app/templating.py`) |

### Business Impact and Value Proposition

| Value | How the delivered code provides it |
|---|---|
| Minimal operational footprint — nothing to provision, compile or call out to | Seven exact runtime pins (`requirements.txt`), one hand-written 898-line stylesheet (`app/static/css/app.css`), no JavaScript, no database server, and no outbound client anywhere under `app/` or in `seed.py` |
| A demonstrable board in two commands after install | `flask --app app seed-db` prints exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`; deadlines are written as day offsets from the run date, so the overdue, due-today and due-this-week buckets are always populated (`seed.py:1-23`) |
| Figures that cannot go stale | Dashboard counts come from one grouped aggregate plus one `COUNT(*)` per render, and the schema's `CHECK (status IN (...))` makes the three status buckets exhaustive, so Total always equals the sum of its parts — measured 12 = 5 + 4 + 3 |
| One home per rule, so screens cannot disagree | Every submission is parsed and every message worded in `app/validation.py`; dates, timestamps, status labels and deadline states render only through `app/templating.py`; the status and deadline vocabularies are declared once in `app/models.py` and published to Jinja as globals by `app/__init__.py:154-160` |
| Verifiable behaviour rather than asserted behaviour | On this checkout the suite reports **503 passed in 21.64 s** (CPython 3.12.3, Flask 3.1.3); the delivery guide records **99.62% branch coverage** over `app/` against the enforced 85% floor (`blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md`) |
| A failure surface that stays inside the application | Malformed closed-set values answer 400 naming the parameter, an unknown task id answers 404 before the posted body is inspected, unexpected failures render the application's own 500 page, and a GET of a write-only task action redirects to that task's page (`app/__init__.py:180-214`) |
| Accessibility and layout as structure, not decoration | Every control carries a visible label, inline errors are bound with `aria-describedby` and `aria-invalid`, the current navigation link carries `aria-current="page"`, status meaning is carried in words beside colour, and one 640 px breakpoint reflows the board (`app/templates/`, `app/static/css/app.css`) |

The value is deliberately scoped to a **local, single-operator application**. Accounts, CSRF tokens, a production WSGI server, migrations, monitoring and a delivery pipeline are absent by design, not by omission; together with the nine robustness and documentation items the delivery guide records as remaining work, they are enumerated in 1.3.2.


## 1.2 System Overview

Taskboard is a greenfield, single-process application whose architecture is declared by three files: the application factory (`app/__init__.py`), the four-table schema (`app/schema.sql`) and the seven-pin manifest (`requirements.txt`). This sub-section places the system in context, describes what it is made of, and states how its success is measured.

### 1.2.1 Project Context

#### Business Context and Market Positioning

`pyproject.toml` carries no license, no classifiers, no dependencies and no build backend; it declares only the name, version, one-line description and Python floor. Positioning is therefore expressed in behaviour rather than in marketing copy, and it is deliberately narrow:

| Positioned as | Explicitly not | Evidence |
|---|---|---|
| A local board for exactly one project and its team | A multi-project or portfolio tracker — a second project row is rejected by the schema | `app/schema.sql:23` (`CHECK (id = 1)`) |
| A server-rendered HTML application | An API product — no response is JSON and every request body is form-encoded | `app/blueprints/` (no `jsonify` anywhere under `app/`) |
| Seven pinned packages over Flask and the standard-library `sqlite3` | A platform with an ORM, a form or CSS framework, or an asset pipeline | `requirements.txt`; `app/static/css/app.css` |
| A single-operator tool served on the loopback interface | A shared or networked service | Delivery guide run step: `flask --app app run`, then open `http://127.0.0.1:5000/` (`blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md:282-291`) |

Its proposition is transparency rather than feature breadth: a small dependency surface, one home per rule, and behaviour that the 503-case suite demonstrates rather than asserts.

#### Current System Limitations

No predecessor system exists in the repository: there is no migration script, no import or export path, no legacy adapter and no data-mapping module anywhere under `app/`, in `seed.py` or in `tests/`. The only data-loading path is `seed.seed_database(db_path)`, which drops the four tables, re-applies `app/schema.sql` and inserts the sample rows. "Current limitations" therefore refers to the boundaries of this implementation, each recorded in the code or in the delivery guide:

| Limitation | Consequence | Evidence |
|---|---|---|
| One SQLite file, with a 30-second busy timeout on writes that cannot take the lock | A write blocked past the timeout ends on the 500 page instead of a retry message; concurrency is that of one file, not of a database server | `app/db.py:62` (`BUSY_TIMEOUT_SECONDS = 30.0`); delivery guide Section 1.4 |
| The task list's result count and its rows are read in two statements | A write landing between the two reads can render a count that disagrees with the table for one request | Delivery guide Sections 1.4 and 2.2 |
| No accounts, no sign-in, no authorization, and therefore no CSRF tokens | Every write endpoint is open to anything that can reach the port; the session exists only to carry flash text | No session identity anywhere under `app/`; `app/config.py:56-57` sets only `SESSION_COOKIE_SAMESITE` and `SESSION_COOKIE_HTTPONLY` |
| One project row per database, and members that are read-only | No member administration exists; the five members arrive with the sample data | `app/services/members.py` exports only `get_member` and `list_members`; `app/schema.sql:46-52` |
| The only run mode is Flask's development server | No production WSGI server, container, pipeline, migration path or monitoring exists | `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` Sections 6 and 8 |
| The coverage floor compares the total only | A single module can erode while every run stays green | `pyproject.toml:20-30` |

#### Integration with the Existing Enterprise Landscape

There is nothing to integrate with, and the repository makes that a property of the code rather than an omission. The complete set of contact points is:

- **Two environment variables.** `DATABASE` (default `instance/taskboard.sqlite3`, a relative value resolved against the repository root by `config.resolve_database_path`) and `SECRET_KEY` (a visibly fake development fallback, `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`) are the only settings read; the remaining three configuration keys — `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True` and `TESTING = False` — are fixed defaults (`app/config.py:54-58`).
- **The Flask CLI.** `flask --app app run`, `flask --app app init-db` and `flask --app app seed-db` are the only operational entry points; the two database commands are registered by `db.init_app` (`app/db.py:249-292`, `app/__init__.py:146`).
- **One SQLite file on disk.** Any SQLite tool can read it, `seed.py` opens its own connection to the path it is handed outside any application context (`seed.py:19-22`), and `.gitignore` keeps `instance/` and `*.sqlite3*` out of version control, so the file is disposable.
- **No outbound integration of any kind.** No HTTP client, message broker, mail transport or identity provider appears in `requirements.txt` or anywhere under `app/`; a text search for `requests`, `urllib`, `http.client`, `smtplib` and `socket` across `app/` and `seed.py` finds nothing.

One integration gap is recorded rather than solved: the shell's link builder (`app_path` in `app/templating.py`) is exercised at the URL root only, so mounting the application behind a reverse proxy under a `SCRIPT_NAME` prefix is untested (delivery guide Sections 1.4 and 3).

### 1.2.2 High-Level Description

#### Primary System Capabilities

Eight capabilities define the product. Each has exactly one control surface and one rule that is enforced below the HTTP layer:

| Capability | Control | Rule enforced |
|---|---|---|
| Create a task with title, optional description, assignee, status and deadline | `GET /tasks/new` renders the form; `POST /tasks` writes it | Title required and capped at 200 characters, description at 2000; a deadline earlier than the project start date is rejected (`app/validation.py:142-147`, `:569-593`) |
| Assign a task to a team member, or clear the assignment | `POST /tasks/<id>/assign`, or the assignee field on either form | The posted id must resolve to a `member` row; an empty value clears it and every screen then reads "Unassigned" |
| Move a task through `pending`, `in_progress`, `completed` | `POST /tasks/<id>/status`, from a list row or the detail page | The status set is closed by a schema `CHECK`; every transition is allowed in both directions, so completed work can be reopened (`app/schema.sql:67-68`) |
| Set an optional date-only deadline | The create and edit forms | Stored as ISO-8601 `YYYY-MM-DD`; a deadline before the project start date is rejected with `MSG_DEADLINE_BEFORE_PROJECT_START` |
| Comment on a task | `POST /tasks/<id>/comments` | Author must be a member; the body is required and capped at 1000 characters; the conversation reads oldest first with author and timestamp (`app/services/comments.py`) |
| Keep the single project record | `GET` and `POST /project` | Name required and capped at 120 characters; an end date before the start date is rejected with nothing written; one upsert serves both the first save and later edits (`app/services/projects.py:63-75`) |
| Read four dashboard counts | `GET /` | Total, Completed, Pending and In progress are derived per request, and each card links into the list filtered to the rows behind it (`app/templates/dashboard.html:60-63`) |
| Filter the task list by status, assignee and deadline bucket | `GET /tasks?status=&assignee=&deadline=` | The three combine with `AND` in one parameterized `WHERE`; a value outside a control's allowed set answers 400 naming the parameter (`app/services/tasks.py:197-215`, `app/blueprints/tasks.py:96`) |

#### Major System Components

| Component | Location | Responsibility |
|---|---|---|
| Application factory | `app/__init__.py` (218 lines) | The single composition root: configuration, resolved database path and folder, data layer, template filters and globals, schema bootstrap, three blueprints and the 400/404/500/405 handlers, wired in that order |
| Configuration | `app/config.py` (95 lines) | The five-key default mapping and `resolve_database_path`, which resolves a relative `DATABASE` against the repository root rather than Flask's `instance_path` |
| Data access and DDL | `app/db.py` (292 lines), `app/schema.sql` (89 lines) | The only `sqlite3.connect` call under `app/`: one connection per request cached on `flask.g`, `sqlite3.Row` rows, `PRAGMA foreign_keys = ON`, WAL journal mode, a 30-second busy timeout; the DDL for `project`, `member`, `task` and `comment` plus four indexes |
| Domain services | `app/services/` (5 modules, 831 lines) | HTTP-free persistence and business rules: `tasks`, `comments`, `projects`, `members` (read-only) and `metrics`; SQL is static module text with every value bound, and results are frozen dataclasses, never raw rows |
| Value objects and vocabulary | `app/models.py` (180 lines) | Frozen dataclasses `Project`, `Member`, `Task`, `Comment`, plus `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS` — the single statement of each vocabulary |
| Input boundary | `app/validation.py` (691 lines) | Five parsers returning `(values, errors)`; all sixteen `MSG_*` sentences; `FIELD_LIMITS` 120/200/2000/1000; `ASSIGNEE_UNASSIGNED`; the member-existence check shared by the assignee field, the assignee filter and the comment author |
| HTTP layer | `app/blueprints/` (3 blueprints, 706 lines) | Parse one request, call exactly one service, then either flash and redirect (302) or re-render the template at 200 with per-field errors |
| Presentation vocabulary | `app/templating.py` (347 lines) | Four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), the `format_deadline` and `app_path` globals, and `reference_day`, which reads today once per request |
| Screens and styling | `app/templates/` (14 templates) and `app/static/css/app.css` (898 lines) | The shell, five views, five partials and three failure pages; one stylesheet with every value declared as a `:root` custom property and a single 640 px breakpoint |
| Sample dataset | `seed.py` (450 lines) | `SAMPLE_DATA` and `seed_database(db_path)`: one project, five members, twelve tasks and eight comments, with deadlines as day offsets from the run date |
| Verification suite | `tests/` (9 files, 8,260 lines) | `conftest.py` plus eight modules; one temporary SQLite database per test, with every write checked in the page and again in the database |

```mermaid
flowchart TD
    Browser["Browser: links and form posts only"]
    subgraph HTTP["HTTP layer: app/blueprints"]
        DashboardBP["dashboard.bp: GET /"]
        TasksBP["tasks.bp: list, create, detail, edit, status, assign, comment"]
        ProjectBP["project.bp: GET and POST /project"]
    end
    subgraph Boundary["Input boundary"]
        Validation["app/validation.py: five parsers, every message"]
    end
    subgraph Domain["Domain services: HTTP-free"]
        TaskSvc["services/tasks.py"]
        CommentSvc["services/comments.py"]
        ProjectSvc["services/projects.py"]
        MemberSvc["services/members.py"]
        MetricsSvc["services/metrics.py"]
    end
    subgraph DataAccess["Data access"]
        DBLayer["app/db.py: one connection per request, WAL, 30 s timeout"]
        SchemaFile["app/schema.sql: four tables, four indexes"]
        SQLiteFile[("instance/taskboard.sqlite3")]
    end
    subgraph Presentation["Presentation"]
        Templates["Jinja templates: 5 views, 5 partials, 3 error pages"]
        Templating["app/templating.py: filters, app_path, reference_day"]
        Stylesheet["static/css/app.css"]
    end
    Browser --> DashboardBP
    Browser --> TasksBP
    Browser --> ProjectBP
    TasksBP --> Validation
    ProjectBP --> Validation
    Validation --> MemberSvc
    TasksBP --> TaskSvc
    TasksBP --> CommentSvc
    TasksBP --> MemberSvc
    ProjectBP --> ProjectSvc
    DashboardBP --> MetricsSvc
    DashboardBP --> ProjectSvc
    TaskSvc --> DBLayer
    CommentSvc --> DBLayer
    ProjectSvc --> DBLayer
    MemberSvc --> DBLayer
    MetricsSvc --> DBLayer
    DBLayer --> SQLiteFile
    SchemaFile --> SQLiteFile
    TasksBP --> Templates
    ProjectBP --> Templates
    DashboardBP --> Templates
    Templates --> Templating
    Templates --> Stylesheet
```

#### Core Technical Approach

- **Application factory, not import-time global state.** `create_app(test_config=None)` is the only place the application is assembled, so the Flask CLI and each test build an application on demand and a test can hand it a temporary database path (`app/__init__.py:90-140`). Nothing runs at import time beyond definitions.
- **Strict layering with no web objects below the HTTP layer.** Blueprints parse and delegate; `app/services/` imports no Flask request-scoped helper and owns its parameterized SQL through `app.db.get_db()`; `app/validation.py` takes plain mappings, never `request`. That is why the parsers and services can be unit-tested with no client and no request.
- **One connection per request.** `get_db()` caches the handle on `flask.g` and teardown closes it, so a page that reads a task, its comments and its assignee uses one handle; `PRAGMA foreign_keys = ON` makes the schema's `REFERENCES` and `ON DELETE CASCADE` real, and WAL plus the 30-second timeout is the whole read/write contention strategy (`app/db.py:105-162`).
- **Schema bootstrap instead of a migration tool.** `app/schema.sql` carries its own drops and can therefore be executed repeatedly, so start-up creates a missing schema, `init-db` resets the board and `seed-db` restores the sample data through the same DDL (`app/schema.sql:1-14`, `app/__init__.py:168-172`).
- **Derived figures, never stored counters.** The dashboard runs one grouped aggregate plus one `COUNT(*)` inside a single read snapshot per request, so no write can leave a stale number on screen (`app/services/metrics.py`).
- **One reference day per request.** `templating.reference_day` reads today once and `services.tasks.list_tasks` accepts it as a keyword, so the deadline indicator and the deadline filter cannot disagree about which work is late or imminent.
- **Post/redirect/get on success, in-place re-render on rejection.** A successful write answers 302 with one flash message ("Task created.", "Task updated.", "Status updated to Completed.", "Assignee updated.", "Task unassigned.", "Comment added.", "Project details saved."); a rejected post re-renders the same form at 200 with the submitted values and one message per offending field; an out-of-set closed value answers 400 naming the parameter; an unknown task id answers 404; an unexpected failure answers 500 (`app/blueprints/`, `app/__init__.py:182-195`).
- **No JavaScript and no asset pipeline.** Every interaction is a link or a form post, and one hand-written stylesheet holds every design value.
- **Escape by default and parameterize everything.** Every template is `.html`, so Jinja autoescaping is on and no template applies `|safe` to submitted text; every SQL statement binds its values.

### 1.2.3 Success Criteria

#### Measurable Objectives

| Objective | Target | How it is verified |
|---|---|---|
| The whole product is reachable through one documented HTML contract | 11 application routes over 12 URL rules, form-encoded in and HTML out, with no request-supplied redirect target | The instantiated URL map against the 11 `@bp.route` decorators in `app/blueprints/` |
| The suite is green and the run itself enforces quality | Zero failures; branch coverage over `app/` at or above `fail_under = 85` with `precision = 2`, so an 84.5–85% total cannot round into a pass | `pyproject.toml:7-30`; on this checkout `python3 -m pytest` reported 503 passed in 21.64 s |
| The seeded board is deterministic and exercises every rule | Exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, and a dashboard reading Total 12, Completed 3, Pending 5, In progress 4 | `seed.seed_database` output and `metrics.dashboard_metrics()`, both measured on a fresh temporary database; `tests/test_seed.py`, `tests/test_dashboard.py` |
| A fresh checkout works without a manual setup step | Start-up applies the schema whenever it is missing, so an unseeded board renders zero counts and its own empty states | `app/__init__.py:168-172`; `tests/conftest.py` builds an unseeded client |
| One stated message per outcome, asserted verbatim | Six success flashes and the documented empty states ("No tasks yet.", "No tasks match these filters.", "No project details yet.", "No comments yet.") | Flash literals in `app/blueprints/*.py`; empty states in `app/templates/`; assertions in `tests/` |
| Every test is isolated from the real database | No test reads or writes `instance/taskboard.sqlite3`; each uses its own file under pytest's `tmp_path` | `tests/conftest.py` (`db_path`, `app`, `client`, `seeded_client` fixtures) |
| The failure surface stays inside the application shell | 400, 404 and 500 render the application's own pages; a GET of a write-only task action redirects to that task's page | `app/__init__.py:182-214`; measured: `/nope` → 404, `/tasks?status=bogus` → 400, `/tasks/1/status` → 302 to `/tasks/1` |

No latency, throughput, availability or data-volume target appears anywhere in the repository. The only time bound the code states is the 30-second SQLite busy timeout (`app/db.py:62`).

#### Critical Success Factors

| Factor | Why the system's promises depend on it | Where it is enforced |
|---|---|---|
| One home per rule and per vocabulary | The list cell and the detail value, the status badge and the status filter, the deadline indicator and the deadline bucket can only stay in agreement if each reads one definition | `app/models.py`, `app/validation.py`, `app/templating.py`, and the Jinja globals set in `app/__init__.py:154-160` |
| A closed, exhaustive status set | The dashboard's four figures reconcile (Total = Pending + In progress + Completed) only because status cannot hold a fourth value | `app/schema.sql:67-68` |
| A single reference day per request | "Due in N days" and the Due this week filter describe the same seven-day window only if both read the same `today` | `app/templating.py`, `app/services/tasks.py:166-173` |
| Post/redirect/get on every successful write | A refresh must re-read a page instead of resubmitting the write | `app/blueprints/*.py` |
| Submitted text is never trusted or unescaped | Titles, descriptions and comment bodies render as text, not as markup | Jinja autoescaping; no `|safe` in `app/templates/` |
| A disposable database | The board can be rebuilt at any time by one idempotent command, so no state in the repository is precious | `seed.py`, `app/db.py`, `.gitignore`'s `instance/` and `*.sqlite3*` rules |
| No network exposure beyond the loopback interface | The absence of authentication and CSRF tokens is only acceptable while nothing is reachable from the network | Delivery guide run step binding `127.0.0.1:5000`; delivery guide Sections 6 and 8 |

#### Key Performance Indicators

| Indicator | Target or baseline | Observed value |
|---|---|---|
| Automated cases passing | Zero failures | **503 passed, 0 failed** in 21.64 s on this checkout (CPython 3.12.3, Flask 3.1.3); the delivery guide records the same 503 cases in 24.83 s |
| Branch coverage over `app/` | ≥ 85%, enforced by the run | **99.62%** recorded against the floor in the delivery guide; `pytest-cov` is not installed in this inspection environment, so the gate itself did not execute here |
| Test modules and their scope | One module per risk area | 9 files, 8,260 lines: `conftest.py` plus `test_dashboard`, `test_tasks`, `test_comments`, `test_filters`, `test_validation`, `test_project`, `test_seed`, `test_config` |
| External contract size | Small and fully documented | 12 URL rules, of which 11 are application routes across 3 blueprints |
| Dependency surface | Pinned exactly, nothing unpinned | 7 runtime pins and 7 test-time pins (`requirements.txt`, `requirements-dev.txt`) |
| Seeded board reconciliation | Total = Pending + In progress + Completed | 12 = 5 + 4 + 3, measured from `metrics.dashboard_metrics()` |
| Implementation size | — | 12,071 Python lines in the tree: 3,360 under `app/`, 450 in `seed.py`, 8,260 in `tests/`, 1 in `Welcome.py` |


## 1.3 Scope

The boundary of this release is defined by what a request can reach. Anything a user can do through the application's eleven routes is in scope and verified; everything else is either a deliberate exclusion in the code and the delivery guide or recorded there as remaining work. The two lists below keep those cases apart.

### 1.3.1 In-Scope

#### Core Features and Functionalities

**Must-have capabilities.** Each capability has one control surface, one rule enforced below the HTTP layer, and at least one test module pinning it:

| Capability | What must hold | Delivered in |
|---|---|---|
| Create a task | Title required (≤ 200 characters), description optional (≤ 2000), assignee, status and deadline accepted; a valid post answers 302 to the new task with the flash "Task created."; an invalid one re-renders the form at 200 and writes nothing | `app/blueprints/tasks.py`, `app/validation.py:569-593` |
| Assign or clear an assignment | The posted id must resolve to a `member` row, and an empty value clears it; an unknown id answers 400 naming `assignee_id`; every screen reads "Unassigned" for a task with no assignee | `app/services/tasks.py`, `app/services/members.py` |
| Change status | Only `pending`, `in_progress` and `completed` are accepted; every transition works in both directions, so a completed task can be reopened; the flash names the new status | `app/models.py:32`, `app/schema.sql:67-68`, `app/blueprints/tasks.py` |
| Set a deadline | Optional and date-only, stored as ISO-8601 `YYYY-MM-DD`; a date earlier than the project start date is rejected with `MSG_DEADLINE_BEFORE_PROJECT_START` | `app/validation.py`, `app/schema.sql:69` |
| Comment on a task | Author must be a member and the body is required (≤ 1000 characters); the conversation renders oldest first with author and timestamp; a missing author or blank body is refused in place | `app/services/comments.py`, `app/validation.py:622-627` |
| Keep the project record | One row with name (≤ 120 characters), description, start date and end date; an end date before the start date is rejected with nothing written; one upsert covers the first save and every later edit | `app/services/projects.py:63-75`, `app/schema.sql:22-36` |
| Read the dashboard | Total, Completed, Pending and In progress derived per request; each card links into the list filtered to its rows; a board with no tasks reads zeros and its empty state | `app/services/metrics.py`, `app/templates/dashboard.html` |
| Filter the task list | Status, assignee (including Unassigned) and deadline bucket applied together with `AND` in one parameterized `WHERE`; a value outside a control's allowed set answers 400 naming the parameter | `app/services/tasks.py:197-215`, `app/validation.py:655-690` |

**Primary user workflows.** Each workflow is a path through the delivered interface, and each is exercised by the suite:

| Workflow | Path through the application | Outcome |
|---|---|---|
| Plan work | `/tasks/new` → `POST /tasks` → redirect to `/tasks/<id>` | The task exists, appears in the list and moves the dashboard counts; a rejection keeps every typed value beside its message |
| Hand work over | Task detail or a list row → assignee select → `POST /tasks/<id>/assign` | The assignee line and the list cell update; the flash reads "Assignee updated." or "Task unassigned." |
| Move work forward | A list row's status select or the detail page → `POST /tasks/<id>/status` | The badge, the deadline word and the dashboard figures follow |
| Triage by date | `/tasks?deadline=overdue` (or `today`, `week`, `none`) | Exactly the rows in that bucket; completed work is never listed as overdue |
| Discuss a task | Task detail → comment form → `POST /tasks/<id>/comments` | The comment appears last with its author and timestamp and the row's comment count rises |
| Keep the project record current | `/project` → `POST /project` | The stored details and the dashboard's project panel both show the new values |
| Read the board at a glance | `/` | Four counts, each card linking to the rows behind its number |

**Essential integrations.** There are no external integrations; these four internal contract points are the complete list:

| Integration point | Contract | Source |
|---|---|---|
| `DATABASE` environment variable | An absolute path is used as given; a relative one is resolved against the repository root; default `instance/taskboard.sqlite3` | `app/config.py:35`, `:65-95` |
| `SECRET_KEY` environment variable | Signs the session cookie that carries flash messages; a visibly fake development fallback ships so the application starts unconfigured | `app/config.py:32`, `:55` |
| Flask CLI | `flask --app app run`, `flask --app app init-db`, `flask --app app seed-db` | `app/db.py:249-292`, `app/__init__.py:146` |
| The SQLite file on disk | Readable and writable by any SQLite tool, rebuilt by `seed-db`, and excluded from version control by `.gitignore` | `seed.py:19-22`, `.gitignore` |

**Key technical requirements.** These are the constraints a change must not break:

| Requirement | Value or constraint | Source |
|---|---|---|
| Runtime | CPython ≥ 3.12 (`requires-python`), measured on 3.12.3; SQLite through the standard-library `sqlite3` module, needing ≥ 3.24 for the project upsert | `pyproject.toml:5`, `app/services/projects.py:63-75` |
| Dependency set | Seven exact runtime pins (Flask 3.1.3 and its closure) and seven exact test-time pins; no ORM, form framework, CSS framework, bundler or external service | `requirements.txt`, `requirements-dev.txt` |
| HTTP contract | Eleven application routes over twelve URL rules, `application/x-www-form-urlencoded` in and HTML out, no JSON endpoint and no request-supplied redirect target | `app/blueprints/`, `app/__init__.py:176-178` |
| Driver rules | Every successful write answers 302; every rejected data-entry post re-renders its own form at 200; an out-of-set closed value answers 400 naming the parameter; an unknown task id answers 404 before the body is inspected; an unexpected failure answers 500 in the shell | `app/blueprints/*.py`, `app/__init__.py:182-214` |
| Data integrity | `CHECK (status IN (...))`, `CHECK (id = 1)` on the project, unique member email, `ON DELETE CASCADE` on comments, ISO-8601 date checks in the schema, and `PRAGMA foreign_keys = ON` on every connection | `app/schema.sql`, `app/db.py:128` |
| Interface | No JavaScript and no build step; every `.html` template autoescapes; one stylesheet with all values as `:root` custom properties and a single 640 px breakpoint | `app/templates/`, `app/static/css/app.css` |
| Quality gate | Branch coverage over `app/` with `fail_under = 85` at `precision = 2`, applied by the default `addopts`; every test on its own temporary database | `pyproject.toml:7-30`, `tests/conftest.py` |

#### Implementation Boundaries

**System boundaries.** The application owns one process, one SQLite file, the folder that holds it, its templates and its stylesheet — nothing else. It starts no background job, holds no queue, makes no outbound network call, accepts no file upload (no template contains a file input or an `enctype`) and writes no file other than the database (no `send_file` and no `open()` under `app/`). Its only outputs besides HTML are the CLI's one-line confirmation (`Seeded 1 project, 5 members, 12 tasks, 8 comments.`) and the two start-up logging records the factory emits (`app/__init__.py:216-217`).

**User groups covered.** One person at a browser, acting on behalf of any member of the single project's team. The five roles the sample data models — Product Owner, Frontend Engineer, Backend Engineer, Designer and QA Engineer (`seed.py:57-83`) — are all served by the same undifferentiated interface: there is no sign-in, so there is no session identity, no role check and no distinction between an assignee, a comment author and the browser operator.

**Geographic and market coverage.** One host, one language, one clock:

| Dimension | Coverage | Source |
|---|---|---|
| Reachability | The documented run step serves on `127.0.0.1:5000`; nothing in the repository serves the application on a network interface | Delivery guide Sections 9 and 8 |
| Language | English only; month names come from a fixed `MONTHS` tuple rather than the process locale, so rendered dates cannot change with the host's `LC_TIME` | `app/templating.py:53-75` |
| Time | Timestamps are stored as UTC text by SQLite and displayed as written, with no time-zone conversion; deadlines are date-only with no clock component | `app/schema.sql:34-35`, `app/templating.py` |
| Scale | One SQLite file and one writer at a time, with WAL reads and a 30-second lock wait as the entire contention strategy | `app/db.py:62`, `:105-135` |

**Data domains included.** Four entities, and only four:

| Entity | Cardinality | Fields of note | Rules |
|---|---|---|---|
| `project` | Exactly one row | `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at` | `CHECK (id = 1)`; both dates ISO-8601 text for a real day |
| `member` | The five seeded rows | `name`, `role`, `email` (unique), `created_at` | Read-only in the application; `name` and `role` bounded to 1–80 characters in the schema |
| `task` | Unbounded | `title`, `description`, `assignee_id`, `status`, `deadline`, timestamps | Status closed to three values; nullable `assignee_id` means unassigned; nullable `deadline` |
| `comment` | Unbounded | `task_id`, `author_id`, `body`, `created_at` | Author required; `ON DELETE CASCADE` keeps no comment alive after its task |

Four indexes cover the read paths — one each for the status filter and dashboard aggregate, the assignee filter, the deadline buckets, and a task's comment list (`app/schema.sql:86-89`).

### 1.3.2 Out-of-Scope

#### Explicit Exclusions

| Excluded capability | Why it is out of scope | Where recorded |
|---|---|---|
| Accounts, sign-in and any authorization layer | No session identity exists anywhere under `app/`; the cookie carries flash text only | Absence of session writes under `app/`; `app/config.py:56-57` |
| CSRF tokens | Follows from having no authenticated session to forge, and from serving one operator on the loopback interface | `app/blueprints/` (no token field in any form) |
| More than one project | `CHECK (id = 1)` makes a second project row impossible, so cross-project reporting cannot exist | `app/schema.sql:23` |
| Member administration (create, edit, deactivate) | `app/services/members.py` exposes reads only, and no route addresses a member; the five members arrive with the sample data | `app/services/members.py`, route map |
| Task, comment and project deletion | No `DELETE FROM` statement and no delete route exists under `app/`; the schema's cascade only tidies comments if a task were removed out of band | `app/services/`, `app/blueprints/` |
| A JSON or other machine API | No response is JSON; every request is form-encoded and every response an HTML page | `app/blueprints/` (no `jsonify`) |
| Client-side JavaScript, a build step, a CSS framework | No `<script>` element, inline handler or event listener exists in any template; one hand-written stylesheet is the entire asset payload | `app/templates/`, `app/static/css/app.css` |
| Search, sorting, pagination and bulk actions | The list has three filters, a fixed `ORDER BY t.id` and no page-size control; no search parameter exists in the contract | `app/services/tasks.py:228-231` |
| Attachments, notifications, email, comments on anything but a task | No upload handling, no mail transport and no message entity exists | `requirements.txt`, `app/schema.sql` |
| An ORM, a migration framework, import/export tooling | `app/schema.sql` is the whole DDL, re-applied rather than migrated; the only load path is the sample dataset | `app/schema.sql:1-14`, `seed.py` |
| A production WSGI server, container, pipeline, monitoring, structured logging | The only run mode is Flask's development server; the factory emits two start-up records and nothing else | Delivery guide Sections 6 and 8; `app/__init__.py:216-217` |
| A multi-language UI or time-zone conversion | The interface ships in English only and prints stored wall-clock timestamps as written | `app/templating.py:53-75` |

#### Future Phase Considerations

The delivery guide accounts for 196 of 215 scoped hours (91%) with every scoped requirement delivered; the 19 remaining hours are robustness gaps, measurements and one documentation reconciliation rather than unbuilt features:

| Remaining item | Priority | Hours |
|---|---|---|
| Read the task list's rows and its result count consistently (currently two statements) | High | 2 |
| Answer an exhausted SQLite write-lock timeout without the 500 page | High | 4 |
| Cover the two uncovered lines (`app/db.py:216`, `app/services/members.py:57`) | Medium | 1.5 |
| Enforce the coverage floor per module rather than only in total | Medium | 3 |
| Decide and apply touch-target sizing against the 44 px house figure | Medium | 3 |
| Name the filter bar's form and the per-row status forms for assistive technology | Low | 1 |
| Reconcile the plan text and the README with the delivered interface, inventory and dataset | Low | 1 |
| Verify the shell's link builder under a `SCRIPT_NAME` URL prefix | Low | 2 |
| Bring the changed templates' single-line markup inside the 88-column house width | Low | 1.5 |

Beyond those items, the delivery guide treats production posture as new scope rather than unfinished work: accounts and CSRF tokens, a production WSGI server, a pipeline, migrations and monitoring would each have to be added before any shared deployment (`blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` Section 8).

#### Integration Points Not Covered

- **Reverse-proxy mounting under a URL prefix.** `app_path` is exercised at the URL root only; the `SCRIPT_NAME` case is untested.
- **Any identity provider, SSO or LDAP.** No authentication module exists to integrate one with.
- **Email, chat or webhook notification.** The application produces no outbound event of any kind.
- **Any third-party API, broker or message queue.** Nothing in `requirements.txt` could speak to one.
- **A second database engine.** Data access is `sqlite3`-specific: WAL, `datetime('now')`, `GLOB` checks and `INSERT … ON CONFLICT` are all SQLite constructs.
- **Import from an existing tracker or export to one.** No serialization, mapping or bulk-load path exists apart from `seed.py`.

#### Unsupported Use Cases

| Scenario | What happens today |
|---|---|
| Two projects tracked side by side | Impossible: the schema admits one project row, and a task's `project_id` either points at it or is `NULL` |
| Two people editing the same board at once, or a write during another write | Writes serialize against one file; a writer that cannot take the lock within 30 seconds ends on the 500 page rather than in a retry |
| Serving the board to a colleague over the network | Nothing in the repository binds beyond the loopback interface, and doing so would expose unauthenticated write routes with no CSRF defence |
| Distinguishing who did what | No actor is recorded: a task's assignee and a comment's author are form fields, validated against the member table but never tied to a session |
| A deadline time, a recurring task, a subtask, a dependency, a priority or a label | No such field exists in `app/schema.sql`; a deadline is a date with no clock component |
| Undoing a mistaken task or comment | No delete, archive or history path exists — only edit, re-status, reassign and comment |
| Rebuilding the board without losing data | `init-db` and `seed-db` both drop and recreate all four tables, so only `seed-db`'s sample rows survive |
| Checking rendered appearance, focus order or touch-target sizes automatically | No browser automation exists; the delivery guide covers those by manual runtime and UI verification (guide Section 4) |
| Independently enforcing the coverage floor per module | The floor compares the total only, so one module can erode while the run stays green |


## 1.4 References

- `pyproject.toml` — distribution metadata (`taskboard` 0.1.0, the one-line description, `requires-python = ">=3.12"`, no license, classifiers, dependencies or build system) and the test/coverage configuration (`testpaths`, `pythonpath`, `addopts` with `--cov=app --cov-branch`, branch measurement, `fail_under = 85`, `precision = 2`, `show_missing`).
- `requirements.txt` — the seven exact runtime pins and the role recorded for each (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0).
- `requirements-dev.txt` — the seven test-time pins layered over `requirements.txt` by reference, and the documented suite invocation.
- `README.md` — the placeholder at the repository root: a single line, `NEW PRODUCT TEST`, which carries no product documentation.
- `Welcome.py` — a one-line `print` script, unrelated to the application.
- `.gitignore` — the `instance/`, `*.sqlite3*`, virtual-environment, bytecode, build, coverage and `.env` rules that make the local database disposable.
- `seed.py` — `SAMPLE_DATA` and `seed_database(db_path)`: one project "Website Redesign", five named members with roles, twelve tasks, eight comments, offset-based deadlines resolved against one `date.today()`, and the rebuild of the schema it drives (module docstring lines 1-23; members at 57-83; schema drops at 362-365).
- `app/` — the single application package; its 3,360 Python lines, 14 templates and one stylesheet are the whole product.
- `app/__init__.py` — the application factory: configuration layering, repository-root database resolution and folder creation, `db.init_app` and `templating.init_app`, the five Jinja globals, schema bootstrap, the three blueprint registrations, the 400/404/500/405 handlers, the `_WRITE_ONLY_TASK_ENDPOINTS` redirect for a read of a write-only action, and the two start-up logging records.
- `app/config.py` — `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, the five-key `config_mapping` (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and `resolve_database_path`.
- `app/db.py` — the only SQLite entry point under `app/`: `BUSY_TIMEOUT_SECONDS = 30.0`, `PRAGMA foreign_keys = ON`, WAL journal mode, the `flask.g` connection cache, `init_db`, `ensure_schema`, `unusable_database_error`, and the `init-db` (echoing "Initialized the database.") and `seed-db` commands registered by `init_app`.
- `app/schema.sql` — the four tables with their `CHECK` constraints (`id = 1`, the three-value status set, ISO-8601 date checks), the unique member email, the comment cascade, the self-contained drops and the four read-path indexes.
- `app/models.py` — the frozen dataclasses `Project`, `Member`, `Task` and `Comment`, plus `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`.
- `app/validation.py` — the five parsers returning `(values, errors)`, the sixteen `MSG_*` messages, `FIELD_LIMITS` (120/200/2000/1000), `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED` and the shared member resolution.
- `app/templating.py` — `format_date`, `format_datetime`, `status_label`, `deadline_state`, the `format_deadline` and `app_path` globals, `reference_day`, `MONTHS` and `SOON_WINDOW_DAYS`.
- `app/blueprints/` — the three blueprints and every route of the HTTP contract (11 route decorators yielding twelve URL rules), plus the six success flash messages.
- `app/blueprints/tasks.py` — the task surface: list with its three filters, create, detail, edit and the three quick actions; the `_FILTER_KEYS` tuple and the two 400 descriptions.
- `app/services/` — the five HTTP-free domain modules and their signatures.
- `app/services/tasks.py` — `list_tasks` with its single parameterized `WHERE`, the fixed `ORDER BY t.id`, the deadline-bucket predicates and the shared `_TASK_SELECT` projection.
- `app/services/projects.py` — `get_project` and `save_project` over one `INSERT … ON CONFLICT(id) DO UPDATE` upsert.
- `app/services/members.py` — the read-only member surface (`get_member`, `list_members`).
- `app/services/comments.py` — the comment read and write paths, oldest-first ordering and the task-existence probe.
- `app/services/metrics.py` — `dashboard_metrics` and `total_task_count`: one grouped aggregate plus one `COUNT(*)` per render.
- `app/templates/` — the shell, five views, five partials and three in-shell failure pages.
- `app/templates/dashboard.html` — the four metric cards and the links they build into the filtered task list.
- `app/static/css/app.css` — 898 lines of hand-written CSS with every value as a `:root` custom property and a single 640 px breakpoint.
- `tests/` — `conftest.py` plus eight test modules, 8,260 lines and 503 collected cases.
- `tests/conftest.py` — the isolation contract (a SQLite file under `tmp_path` per test) and the `app`, `client` and `seeded_client` fixtures.
- `blitzy/documentation/` — the delivery documentation set for the product.
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the delivery report: 196 of 215 hours (91%), the 503-case run at 99.62% branch coverage, the recorded HTTP endpoint count, the nine open items (19 hours), the run and verification steps that serve `127.0.0.1:5000`, and the production-posture and not-covered lists.

No external web sources were consulted; every statement in this section rests on the repository sources listed above or on direct measurement of the checked-out code.


# 2. Product Requirements

## 2.1 Feature Catalog

### 2.1.1 Identification and Rating Conventions

| Convention | Definition |
|---|---|
| Feature ID | `F-XXX`, assigned in workflow order and never reused. Requirement IDs derive from it as `F-XXX-RQ-YYY`, counting from `001` inside each feature. |
| Category | One of Task Management, Project Administration, Team Data, Reporting, Data Management, Platform, User Interface. |
| Priority | **Critical** — a defining workflow cannot be performed without it. **High** — a documented workflow is incomplete without it. **Medium** — an operational or supporting capability. **Low** — a refinement with no workflow behind it. |
| Status | The fixed vocabulary Proposed / Approved / In Development / Completed. |

Every feature in this catalog is **Completed**: the code that delivers it is present in `app/`, and at least one module under `tests/` pins its behaviour. No feature is Proposed, Approved or In Development, and none is inferred from documentation — the repository's `README.md` is a placeholder (`NEW PRODUCT TEST`) and its `Welcome.py` prints one line, so the catalog is derived entirely from `app/blueprints/`, `app/services/`, `app/templates/`, `app/schema.sql` and the suite. Fourteen features cover the eleven application routes enumerated in 1.1 Executive Summary and the eight capabilities of 1.2 System Overview; the exclusions recorded in 1.3.2 (accounts, CSRF, member administration, deletion, search, pagination, a JSON API) are deliberately **not** features here.

### 2.1.2 Feature Summary

| Feature ID | Feature | Category | Priority · Status |
|---|---|---|---|
| F-001 | Single Project Record | Project Administration | Critical · Completed |
| F-002 | Task Creation | Task Management | Critical · Completed |
| F-003 | Task Editing | Task Management | Critical · Completed |
| F-004 | Task List and Filtering | Task Management | Critical · Completed |
| F-005 | Task Status Workflow | Task Management | Critical · Completed |
| F-006 | Task Assignment | Task Management | High · Completed |
| F-007 | Deadline Tracking and Indicators | Task Management | High · Completed |
| F-008 | Task Commenting | Task Management | High · Completed |
| F-009 | Dashboard Metrics | Reporting | High · Completed |
| F-010 | Team Member Directory | Team Data | High · Completed |
| F-011 | Sample Data Seeding and Schema Bootstrap | Data Management | Medium · Completed |
| F-012 | Runtime Configuration and Database Path Resolution | Platform | High · Completed |
| F-013 | Error Handling and HTTP Semantics | Platform | High · Completed |
| F-014 | Presentation Shell and Display Formatting | User Interface | Medium · Completed |

### 2.1.3 F-001 — Single Project Record

| Attribute | Value |
|---|---|
| Feature ID / Name | F-001 — Single Project Record |
| Category | Project Administration |
| Priority / Status | Critical / Completed |

**Overview.** The application records exactly one project — a name, an optional description and a start and end date — through one form served at `GET /project` and written by `POST /project` (`app/blueprints/project.py`, `app/templates/project.html`). `services.projects.save_project` issues a single `INSERT ... ON CONFLICT (id) DO UPDATE` against row 1 (`app/services/projects.py`), so one handler both creates the record and edits it afterwards.

**Business value.** The project's start date is the lower bound the task deadline rule compares against (`MSG_DEADLINE_BEFORE_PROJECT_START`, `app/validation.py`), so this record is what makes a task deadline checkable at all. The dashboard presents the same record as the board's context.

**User benefits.** One form, prefilled from the stored row on every later visit, that reports each rejected field beside its control and confirms a save with the flash "Project details saved."

**Technical context.** Exactly one row is enforced by the schema (`CHECK (id = 1)` in `app/schema.sql`); `get_project()` returns `None` before the first save, which is what the dashboard's "No project details yet." empty state and the project screen's own empty state render. Both dates are validated as ISO-8601 calendar days in `app/validation.py` and re-checked by the schema's `GLOB`/`IS date(...)` constraints.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (a resolved, usable database path) and F-011 (the `project` table must exist). |
| System dependencies | Flask 3.1.3 request/render pipeline; `app/models.Project`; `app/services/projects.py`; `app/templating.format_date`. |
| External dependencies | None. The feature reads and writes only the local SQLite file. |
| Integration requirements | The dashboard reads the record through `projects.get_project()`; the task form reads its start date to bound a deadline. |

### 2.1.4 F-002 — Task Creation

| Attribute | Value |
|---|---|
| Feature ID / Name | F-002 — Task Creation |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks/new` renders the create form and `POST /tasks` is its only write path; both share the endpoint name `tasks.create` (`app/blueprints/tasks.py`). A valid post inserts the row and answers 302 to the new task's detail page with the flash "Task created." A rejected post re-renders the same form at 200 with the submitted values and one message per offending field, writing nothing.

**Business value.** Creating a task is the entry point of every other workflow: a task is what the board counts, filters, assigns, dates, comments on and moves through status.

**User benefits.** Five fields with the status already defaulted to Pending, an Assignee select populated from the member table, and inline errors that preserve everything already typed.

**Technical context.** `app/validation.parse_task_form` returns `(values, errors)` and owns every bound and message; `app/services/tasks.create_task` binds the five values as parameters and re-reads the inserted row so the caller receives SQLite's `id`, `created_at` and `updated_at`. The `project_id` column is written as the single project row's id, and the deadline rule is skipped while no project record exists.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-011 (schema), F-012 (database), F-010 (assignee options), F-001 (deadline lower bound, when recorded). |
| System dependencies | `app/validation.parse_task_form`; `app/services/tasks.create_task`; `app/services/members.list_members`; `app/services/projects.get_project`; `app/templates/tasks/form.html`. |
| External dependencies | None. |
| Integration requirements | Shares `tasks/form.html` with F-003 and posts through the same `_render_task_form` helper; the created row immediately affects F-004, F-009 and F-007. |

### 2.1.5 F-003 — Task Editing

| Attribute | Value |
|---|---|
| Feature ID / Name | F-003 — Task Editing |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks/<id>/edit` renders the form prefilled from the stored task and `POST /tasks/<id>` saves it; both are the endpoint `tasks.edit`. An unknown id is a 404 on both methods, because the task is read before the method is examined. A valid post answers 302 to the detail page with "Task updated."; a rejected one re-renders the form at 200 with the submitted values and the stored task still behind the heading.

**Business value.** Work changes after it is recorded — a title is refined, a description gains detail, a deadline moves — and the board must stay accurate without deleting and re-creating the task, which would lose its comments.

**User benefits.** The same five fields as creation, prefilled, with the same messages; nothing typed is lost on a rejection.

**Technical context.** `app/services/tasks.update_task` sets all five editable columns plus `updated_at = datetime('now')` in one statement, so no partial update is possible. Creation and editing share `app/templates/tasks/form.html` and the blueprint's `_render_task_form`, differing only in heading, form action, Cancel target and whether the stored task is shown.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-010 (assignee options), F-001 (deadline lower bound). |
| System dependencies | `app/validation.parse_task_form`; `app/services/tasks.get_task` and `update_task`; `app/templates/tasks/form.html`. |
| External dependencies | None. |
| Integration requirements | Reachable from every task list row and from the detail page; shares the form template and validation path with F-002. |

### 2.1.6 F-004 — Task List and Filtering

| Attribute | Value |
|---|---|
| Feature ID / Name | F-004 — Task List and Filtering |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks` renders every task as one table row — title, assignee, status, deadline, comment count, actions — with three query-string filters for status, assignee and deadline bucket (`app/templates/partials/_filter_bar.html`, `app/templates/partials/_task_table.html`). Each row carries a status quick action and an Edit link.

**Business value.** This screen is where the project's work is compared and triaged: the three filters answer "what is in progress", "what is mine" and "what is late" without leaving the page.

**User benefits.** Filters combine with `AND`, an applied filter stays selected in its own control, the result line states the match count against the board total ("2 of 12 tasks match these filters"), and Clear filters restores the full list.

**Technical context.** `app/validation.parse_task_filters` accepts only a value in each control's published set and rejects anything else with 400 naming the parameter; `app/services/tasks.list_tasks` turns each filter into a bound parameter over static clause text and appends `ORDER BY t.id` so the rendered rows match the count line. An empty value is the "All" option and applies no clause.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (rows to list), F-005 (the per-row status action), F-006, F-007 and F-008 for the values each row displays. |
| System dependencies | `app/validation.parse_task_filters`; `app/services/tasks.list_tasks`; `app/services/metrics.total_task_count`; `app/services/members.list_members`; `app/templating.reference_day`. |
| External dependencies | None. |
| Integration requirements | Every dashboard metric card links here with its status filter; the quick actions post the applied filters back as hidden `filter_*` inputs so a write returns the reviewer to the same filtered page. |

### 2.1.7 F-005 — Task Status Workflow

| Attribute | Value |
|---|---|
| Feature ID / Name | F-005 — Task Status Workflow |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `POST /tasks/<id>/status` moves a task between the three statuses `pending`, `in_progress` and `completed`. The action is available from every list row (`partials/_task_table.html`) and from a select on the detail page, and confirms with "Status updated to <Label>."

**Business value.** The status is what makes the dashboard reconcile: because the set is closed at three values, Total always equals Pending + In progress + Completed. Every transition works in both directions, so finished work can be reopened.

**User benefits.** One control changes a status from wherever the reviewer already is, and a list-origin change returns them to the same filtered page rather than dropping their filters.

**Technical context.** `app/services/tasks.set_status` updates `status` and `updated_at` for one id. The view checks in a fixed order — task exists (404), status is in the closed set (400 naming `status`), carried filters are valid (400) — and only then writes, so a malformed request about where to return can never leave a row changed. `origin=list` selects the filtered-list redirect; any other value returns to the detail page.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-004 (the list-origin redirect target and its filters). |
| System dependencies | `app/models.TASK_STATUSES` and `STATUS_LABELS`; `app/services/tasks.set_status`; `app/validation.is_valid_status`. |
| External dependencies | None. The value is also constrained by the schema's `CHECK (status IN ('pending','in_progress','completed'))`. |
| Integration requirements | Feeds F-009 (the three status buckets), F-007 (a completed task is never overdue) and F-004 (the status filter and the per-row select). |

### 2.1.8 F-006 — Task Assignment

| Attribute | Value |
|---|---|
| Feature ID / Name | F-006 — Task Assignment |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** `POST /tasks/<id>/assign` sets or clears a task's assignee. The assignee is also settable on the create and edit forms. An empty submitted value clears the assignment; the detail page and the list both then read "Unassigned".

**Business value.** Ownership is the question the board exists to answer. Assignment is the only place self-service team data meets a task.

**User benefits.** A dedicated control on the detail page and a select on the form, with one confirmation for each outcome ("Assignee updated." or "Task unassigned.").

**Technical context.** The posted value must resolve to a `member` row through `app/validation.resolve_member_id`, the same rule the task form's Assignee field, the assignee filter and the comment author use, so this control accepts exactly their spellings rather than whatever `int()` would coerce. `app/services/tasks.set_assignee` writes the id or `NULL`; the read side joins `member` to supply `assignee_name`. NULL is the unassigned representation — no placeholder member exists.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-010 (the member rows an assignment resolves against), F-002 (a task must exist). |
| System dependencies | `app/validation.resolve_member_id`; `app/services/tasks.set_assignee`; `app/services/members`; `app/templating`. |
| External dependencies | None. `assignee_id` is a nullable foreign key to `member(id)`. |
| Integration requirements | Feeds F-004 (the Assignee column, select and filter), F-009 (assignment never changes a count) and F-008 (the member list also supplies comment authors). |

### 2.1.9 F-007 — Deadline Tracking and Indicators

| Attribute | Value |
|---|---|
| Feature ID / Name | F-007 — Deadline Tracking and Indicators |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** A task carries one optional date-only deadline, set on the create and edit forms and displayed on the list and the detail page as an absolute date plus, when it applies, the word "Overdue", "Due today" or "Due in N days".

**Business value.** A date alone does not communicate urgency; the indicator turns the stored date into the state a reviewer acts on, and the deadline filter turns it into a work queue.

**User benefits.** Urgency is stated in words as well as colour, "Due this week" and the "Due in N days" wording describe the same seven-day window, and finished work never reads as late.

**Technical context.** `app/templating.deadline_state` returns `overdue`, `today`, `soon` or nothing, suppressing every state for a completed task and for a date further out than `SOON_WINDOW_DAYS = 6` (`app/templating.py`). `format_deadline` builds the whole string so the list cell and the detail value cannot differ, and states a stored value it cannot parse as it is stored rather than blanking it. One `reference_day()` reading per request is passed into the filter, so the bucket a row is selected by and the word beside its date describe the same day.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 and F-003 (the field that stores the deadline), F-001 (the project start date bound), F-005 (status, which suppresses the indicator). |
| System dependencies | `app/templating.deadline_state`, `format_deadline`, `reference_day`; `app/services/tasks.list_tasks` deadline predicates; `app/models.DEADLINE_FILTER_LABELS`. |
| External dependencies | None. The value is stored as ISO-8601 text constrained by the schema's `GLOB` check. |
| Integration requirements | Owns the four deadline buckets of the F-004 filter and the per-row indicator in `partials/_task_table.html` and `tasks/detail.html`. |

### 2.1.10 F-008 — Task Commenting

| Attribute | Value |
|---|---|
| Feature ID / Name | F-008 — Task Commenting |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** `POST /tasks/<id>/comments` appends a comment to a task, attributed to a team member. The detail page lists the conversation oldest first with each author's name and timestamp, offers an add-comment form, and states "No comments yet." for a task with none; the list shows a per-task comment count.

**Business value.** Discussion stays attached to the work it concerns instead of moving to a separate channel, so a task's history is one page.

**User benefits.** The typed body survives a rejection, the new comment appears last with a confirmation of "Comment added.", and the row's count rises by one.

**Technical context.** `app/services/comments.add_comment` probes the task first so an unknown id returns `None` instead of raising a foreign-key error, then inserts and re-reads the row through a join that supplies `author_name`; `list_comments` issues exactly one ordered SELECT (`created_at ASC, id ASC`) with no per-row author query. The count column is a correlated `COUNT(*)` subquery inside the task select, so no second query is needed per row.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-010 (authors resolve against members). |
| System dependencies | `app/services/comments.py`; `app/validation.parse_comment_form`; `app/services/tasks.get_task`; `app/templates/tasks/detail.html`. |
| External dependencies | None. `comment.task_id` declares `ON DELETE CASCADE`. |
| Integration requirements | Supplies the comment count F-004 renders and the activity the detail page shows; shares the member list with F-006. |

### 2.1.11 F-009 — Dashboard Metrics

| Attribute | Value |
|---|---|
| Feature ID / Name | F-009 — Dashboard Metrics |
| Category | Reporting |
| Priority / Status | High / Completed |

**Overview.** `GET /` renders four counts — Total tasks, Completed, Pending, In progress — each as a card linking into the task list filtered to the rows behind it, followed by a task area with the create control and a project panel.

**Business value.** It is the one screen that answers "how much work is in each state right now" without reading the table, and every number is one click from its evidence.

**User benefits.** Counts are never stale because they are derived per render; an empty board shows zeros and both empty states rather than an error.

**Technical context.** `app/services/metrics.dashboard_metrics` runs one grouped aggregate plus one `COUNT(*)` inside a single deferred transaction — opened only when the connection has none open, and rolled back rather than committed because the statements only read — then seeds all four keys at `0` so every card always renders a number. `total_task_count` is shared with the task list, so the two screens cannot report different totals.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 and F-005 (rows and their statuses), F-001 (the project panel). |
| System dependencies | `app/services/metrics.py`; `app/templates/dashboard.html`; `app/templates/partials/_metric_card.html`. |
| External dependencies | None. |
| Integration requirements | Every card links into F-004 with its filter applied; the project panel reads `projects.get_project()`, the same read F-001's form uses. |

### 2.1.12 F-010 — Team Member Directory

| Attribute | Value |
|---|---|
| Feature ID / Name | F-010 — Team Member Directory |
| Category | Team Data |
| Priority / Status | High / Completed |

**Overview.** The application reads a team-member directory — name, role, email — and offers it wherever a person is named: the task form's Assignee select, the list's assignee filter and quick action, and the comment author select. There is no member administration: the reads are the entire surface, and the members arrive with the sample dataset.

**Business value.** Assignment, filtering and comment attribution all have one source of truth for "who", so a task's owner and a comment's author are drawn from the same rows.

**User benefits.** Selects are populated from the database and ordered by name, so the same options appear in the same order on every screen.

**Technical context.** `app/services/members.list_members()` runs one `ORDER BY name, id` statement and `get_member(id)` answers `None` before touching the database for an id outside SQLite's integer range. `app/schema.sql` bounds `name` and `role` to 1–80 characters and declares `email` UNIQUE, which is what lets the seed loader reference a member unambiguously by that column.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-011 (the member rows exist only through the sample dataset). |
| System dependencies | `app/services/members.py`; `app/models.Member`; the member table in `app/schema.sql`. |
| External dependencies | None. |
| Integration requirements | Consumed by F-002, F-003, F-004, F-006 and F-008; there is no route that addresses a member, so the feature is read-only by construction. |

### 2.1.13 F-011 — Sample Data Seeding and Schema Bootstrap

| Attribute | Value |
|---|---|
| Feature ID / Name | F-011 — Sample Data Seeding and Schema Bootstrap |
| Category | Data Management |
| Priority / Status | Medium / Completed |

**Overview.** Three paths produce a usable database: start-up applies `app/schema.sql` whenever the `task` table is missing, `flask --app app init-db` drops and re-creates the schema, and `flask --app app seed-db` loads the sample dataset. `seed.py` holds `SAMPLE_DATA` — one project, five members, twelve tasks and eight comments — and `seed_database(db_path)` writes exactly that set.

**Business value.** A fresh checkout serves every screen with working empty states and no setup step, and one command produces a board that exercises every status, the unassigned case and all four deadline buckets, which is what makes the product demonstrable and the suite deterministic.

**User benefits.** No migration tooling and no manual SQL: one documented command prints exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`

**Technical context.** `app/db.py` registers both commands once (`init_app`) and exposes `ensure_schema()`, which the factory calls inside an application context. `seed.py` imports nothing from `app` and needs no application context — it opens its own connection, executes the same DDL file and drops child tables first. Deadlines are stored as day offsets from the run date, so the overdue, due-today and due-this-week buckets are always populated, and re-running the command leaves the same dataset rather than duplicates.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (the resolved database path). |
| System dependencies | `app/db.py`; `app/schema.sql`; `seed.py`; Click 8.5.0 for the two commands. |
| External dependencies | None. `seed-db` raises a one-line `click.ClickException` rather than a traceback when `seed.py` cannot be imported. |
| Integration requirements | The suite's `seeded_client` fixture calls `seed.seed_database` directly, so the rows the application starts on and the rows the tests assert against are the same rows by construction. |

### 2.1.14 F-012 — Runtime Configuration and Database Path Resolution

| Attribute | Value |
|---|---|
| Feature ID / Name | F-012 — Runtime Configuration and Database Path Resolution |
| Category | Platform |
| Priority / Status | High / Completed |

**Overview.** Two environment variables — `DATABASE` and `SECRET_KEY` — are the entire configurable surface. `app/config.py` supplies defaults for both, so the application starts with neither set, and `create_app(test_config)` layers a caller's mapping over those defaults.

**Business value.** A working default means nothing must be configured before the product can be run or tested; a relative `DATABASE` resolves against the repository root, so the documented commands, the `instance/` ignore rule and the code all name one file whatever directory the process starts in.

**User benefits.** `flask --app app run`, `init-db` and `seed-db` all report a misconfigured `DATABASE` as a single `Error: ...` line naming the setting, the resolved path, the library's reason and the fix.

**Technical context.** `config_mapping` returns a fresh five-key dict each call — `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING = False` — with `os.environ.get(...) or default` semantics, so an empty variable counts as unset and a caller's mapping outranks the environment. `create_app` resolves the path against `os.path.dirname(app.root_path)`, writes the absolute result back into `app.config`, creates the parent folder, and translates an `OSError` or `sqlite3.Error` into `db.unusable_database_error`.

| Dependency | Detail |
|---|---|
| Prerequisite features | None. `app/config.py` imports only `os` and is the lowest layer the factory reads. |
| System dependencies | Python ≥ 3.12; Flask 3.1.3 configuration API; the session cookie that carries flash messages is signed with `SECRET_KEY`. |
| External dependencies | The two environment variables `DATABASE` and `SECRET_KEY`; the filesystem permission to create the database's parent folder. |
| Integration requirements | Every other feature depends on it: the resolved path is what `get_db()` opens and what `seed_database` writes. |

### 2.1.15 F-013 — Error Handling and HTTP Semantics

| Attribute | Value |
|---|---|
| Feature ID / Name | F-013 — Error Handling and HTTP Semantics |
| Category | Platform |
| Priority / Status | High / Completed |

**Overview.** The application defines its own 400, 404, 405 and 500 responses inside its own page shell, and it applies one write protocol: 302 with one flash on success, re-render at 200 with per-field messages on a rejected data-entry post, 400 naming the parameter for an out-of-set closed value, 404 for an unknown task id before the posted body is read, and 500 for an unexpected failure.

**Business value.** A visitor never leaves the product to read a framework error, and a refresh never resubmits a write.

**User benefits.** Every failure states what to fix and links back into the board; a bookmarked or hand-typed GET of a write-only action lands on the task page it belongs to instead of a bare 405.

**Technical context.** The handlers are installed on the application object — not a blueprint — so an error raised while building a URL still reaches them, and they render `errors/400.html`, `errors/404.html` and `errors/500.html` through `app_path` rather than `url_for`, so a request whose `Host` header cannot be encoded still gets a page. The 405 handler matches the path against the app's own URL map as the POST it would answer, and redirects only the three write-only task endpoints (`tasks.add_comment`, `tasks.set_assignee`, `tasks.set_status`) held in `_WRITE_ONLY_TASK_ENDPOINTS`.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (the application must be constructible). |
| System dependencies | Werkzeug 3.1.9 HTTP exceptions; Flask error-handler API; `app/templating.app_path`; `itsdangerous` for the flash-carrying session cookie. |
| External dependencies | None. |
| Integration requirements | Wraps F-001 to F-009: every view in `app/blueprints/` relies on this protocol for its rejected-post behaviour, and the task quick actions rely on the 405 handler for read requests. |

### 2.1.16 F-014 — Presentation Shell and Display Formatting

| Attribute | Value |
|---|---|
| Feature ID / Name | F-014 — Presentation Shell and Display Formatting |
| Category | User Interface |
| Priority / Status | Medium / Completed |

**Overview.** Every screen extends one shell — product name, the Dashboard / Tasks / Project navigation, the flash region, a content column and a footer — in `app/templates/base.html`, with five view templates, five partials and three failure pages. Display values are produced by four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`) and two globals (`format_deadline`, `app_path`) registered by `app/templating.init_app`.

**Business value.** One shell, one formatting module and one stylesheet mean a screen cannot format a date, label a status or mark a navigation link differently from another.

**User benefits.** Consistent formatting ("26 Oct 2026", "In progress"), a marked current navigation link, labelled controls whose errors are bound to them for assistive technology, and a layout that reflows at one 640 px breakpoint.

**Technical context.** There is no JavaScript, no build step and no third-party asset: a text search across `app/` finds no `<script` element, no inline handler and no `|safe` filter, so every `.html` template renders submitted text escaped. Bounds are published to Jinja as globals (`FIELD_LIMITS`, `TASK_STATUSES`, `DEADLINE_FILTERS`, `DEADLINE_FILTER_LABELS`, `ASSIGNEE_UNASSIGNED`), so a control's `maxlength` or option list reads the rule instead of restating it. Formatting uses a fixed `MONTHS` tuple rather than the process locale, so rendered dates cannot change with the host's `LC_TIME`.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 and F-013 (the shell the error pages render inside). |
| System dependencies | Jinja2 3.1.6 autoescaping; MarkupSafe 3.0.4; `app/templating.py`; `app/static/css/app.css` (898 lines, all values as `:root` custom properties). |
| External dependencies | None. The favicon is declared as an empty `data:` URI so no external request is made. |
| Integration requirements | Every view in F-001, F-002, F-003, F-004, F-005, F-008, F-009 and F-013 renders through this shell, and every displayed date, status and deadline goes through this module. |


## 2.2 Functional Requirements

### 2.2.1 Requirement Table Conventions

Each feature's requirements are stated once, with an acceptance criterion that names an observable outcome a test can assert. Priority uses the fixed scale **Must-Have / Should-Have / Could-Have**; complexity uses **High / Medium / Low**. The eight required attributes are carried across three four-column tables — requirement details, technical specifications and validation rules — with the data requirements stated once per feature beneath the technical table. Two properties hold for every requirement below and are therefore not repeated per row: no latency, throughput or availability target exists anywhere in the repository, so no requirement asserts one; and the application ships no authentication, authorization or CSRF token, which 1.3.2 records as a deliberate exclusion rather than a gap.

### 2.2.2 F-001 — Single Project Record Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-001-RQ-001 | Render the project form prefilled from the stored row. | `GET /project` answers 200 with the four controls; with a stored row each control carries the stored value, and with no row each carries an empty string rather than the text "None". | Must-Have / Low |
| F-001-RQ-002 | Require a project name. | A blank or whitespace-only name re-renders the form at 200, writes nothing, and shows "Enter a project name." beside the Name control. | Must-Have / Low |
| F-001-RQ-003 | Bound the project name at 120 characters and the description at 2000. | A 120-character name and a 2000-character description are accepted; 121 characters yields "Project names are limited to 120 characters." and 2001 yields "Descriptions are limited to 2000 characters." | Must-Have / Medium |
| F-001-RQ-004 | Accept only ISO-8601 calendar dates for both dates. | `2026-02-30`, `20260201`, `01/02/2026` and a day-first spelling each re-render with "Enter a valid date (YYYY-MM-DD)."; a real day is accepted. | Must-Have / Medium |
| F-001-RQ-005 | Refuse an end date earlier than the start date. | With end before start the form re-renders at 200 with "End date cannot be earlier than the start date." and the stored row is unchanged; equal dates are accepted. | Must-Have / Low |
| F-001-RQ-006 | Create row 1 on the first save and update it on every later save. | The first accepted post inserts row `id = 1` and answers 302; a second accepted post updates that row and leaves `created_at` unchanged; the row count stays 1. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-001-RQ-001 | None (GET); stored row via `services.projects.get_project()`. | `project.html` at 200 with `values` (four keys) and an empty `errors` mapping. | One `SELECT` per render, by primary key. |
| F-001-RQ-002 – RQ-005 | Form-encoded `name`, `description`, `start_date`, `end_date`. | Either `(values, errors)` from `parse_project_form`; on errors the form at 200, otherwise a 302 to `project.view`. | One parser call and no write on a rejected submission. |
| F-001-RQ-006 | The four parsed values. | The saved `Project` re-read after commit; flash "Project details saved." and 302 to `project.view`. | One `INSERT … ON CONFLICT` plus one read-back; a single upsert, so no read-then-write race. |

**Data requirements.** Reads and writes the one row of `project` (`id`, `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at`). `created_at` is preserved by the conflict clause and `updated_at` is rewritten to `datetime('now')`.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-001-RQ-002 – RQ-005 | A project record must carry a name, a start date and an end date on or after the start date; the description is optional. | Trimmed text; lengths measured after trimming; dates parsed character by character and rejected unless exactly ten characters in `YYYY-MM-DD` form naming a real day; a `NUL` character is stripped so the accepted value and the stored value are the same string. | Submitted text is escaped by Jinja autoescaping on every `.html` template; all four values reach SQLite as bound parameters; the schema re-checks both dates and `CHECK (id = 1)` limits the table to one row. No authentication or CSRF token exists (1.3.2); no regulatory obligation is recorded in the repository. |
| F-001-RQ-006 | One project per database, one row per project. | `CHECK (id = 1)` rejects a second row outright, whichever path writes it. | The upsert is the only write path and names row 1 as a literal constant (`_PROJECT_ID`), never a submitted value. |

### 2.2.3 F-002 — Task Creation Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-002-RQ-001 | Render an empty create form whose Status is already Pending. | `GET /tasks/new` answers 200 with all five controls labelled; the Status select reads Pending and the Assignee select reads Unassigned. | Must-Have / Low |
| F-002-RQ-002 | Create a task from a valid submission and confirm it. | `POST /tasks` with a title answers 302 to `/tasks/<new id>`, sets the flash "Task created.", and the row is readable with the submitted values. | Must-Have / Medium |
| F-002-RQ-003 | Require a title and bound the title and description. | A blank title yields "Enter a task title."; 201 characters yields "Task titles are limited to 200 characters."; 2001 description characters yields "Descriptions are limited to 2000 characters."; every typed value is echoed back. | Must-Have / Low |
| F-002-RQ-004 | Accept an assignee only when it names a member row, and an empty value as unassigned. | An unknown or unspellable id re-renders with "Select a team member from the list."; an empty value stores `NULL`; a valid id stores it. | Must-Have / Medium |
| F-002-RQ-005 | Accept a status only from the closed set, defaulting to Pending. | A status outside `pending`/`in_progress`/`completed` yields "Select a valid status."; an absent status stores `pending`. | Must-Have / Low |
| F-002-RQ-006 | Refuse a deadline earlier than the recorded project start date. | A deadline before the stored start date re-renders at 200 with `MSG_DEADLINE_BEFORE_PROJECT_START` and writes nothing; a deadline after the project end date is accepted. | Must-Have / Medium |
| F-002-RQ-007 | Permit creation while no project record exists. | With no project row, a post carrying a deadline succeeds and the row is created. | Should-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-002-RQ-001 | None (GET); member list. | `tasks/form.html` at 200 with `values` defaulted (`status = "pending"`, `assignee_id = None`). | One `SELECT` for member options. |
| F-002-RQ-002 – RQ-007 | Form-encoded `title`, `description`, `assignee_id`, `status`, `deadline`, plus the stored project for the deadline rule. | `(values, errors)` from `parse_task_form`; on errors the form at 200 with the submitted values, otherwise the created `Task` and a 302 to `tasks.detail`. | One insert plus one read-back in the same connection; no statement runs on a rejected submission. |

**Data requirements.** Inserts one row into `task` (`project_id` = the single project's id, `title`, `description`, `assignee_id`, `status`, `deadline`); `id`, `created_at` and `updated_at` come from the database. Reads the member list for the Assignee select and the project row for the deadline bound.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-002-RQ-003 – RQ-005 | A task must have a title; every other field is optional; status is one of three values. | All text trimmed and length-checked against `FIELD_LIMITS` (`title` 200, `description` 2000); `deadline` parsed as a real calendar day; `assignee_id` resolved against `member` before use; `NUL` stripped. | Values are bound as parameters, never concatenated into SQL; escaped on render; `CHECK (status IN (...))` re-enforces the closed set. No authentication or CSRF token (1.3.2). |
| F-002-RQ-006 – RQ-007 | A deadline may not precede the project start date; the rule is skipped while no project is recorded. | The comparison runs on ISO-8601 text, which orders by date, and only when both dates parsed. | The project start date is read from the database, not from the request, so a submission cannot widen its own bound. |

### 2.2.4 F-003 — Task Editing Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-003-RQ-001 | Prefill the edit form from the stored task. | `GET /tasks/<id>/edit` answers 200 with all five controls carrying the stored title, description, assignee, status and deadline; the stored task is shown behind the heading. | Must-Have / Low |
| F-003-RQ-002 | Save the edited values and confirm the save. | `POST /tasks/<id>` with a valid set answers 302 to the detail page, sets "Task updated.", and the row carries the new values with a later `updated_at`. | Must-Have / Medium |
| F-003-RQ-003 | Leave the stored task untouched when an edit is rejected. | A post with a blank title re-renders at 200 with the submitted values and the message, and the database row is byte-identical to its pre-post state. | Must-Have / Low |
| F-003-RQ-004 | Answer 404 for an unknown task id on both methods. | `GET /tasks/999999/edit` and `POST /tasks/999999` both answer 404; the posted body is never parsed for the missing task. | Must-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-003-RQ-001 | Path id, plus the member list. | `tasks/form.html` at 200 with `task` and prefilled `values`. | One `SELECT` by primary key plus one for member options. |
| F-003-RQ-002 – RQ-003 | Path id and the same five form fields as creation. | The updated `Task`, a flash and a 302; or the form at 200 with `errors`. | One `UPDATE` plus one read-back; no write on rejection. |
| F-003-RQ-004 | Path id only. | The 404 page from `errors/404.html` inside the shell. | One `SELECT`, and the id is range-checked before binding, so an unrepresentable id answers as unknown rather than raising. |

**Data requirements.** Reads and rewrites five columns of one `task` row and sets `updated_at = datetime('now')`; `id` and `created_at` are never written. The task's comments are untouched, which is why editing does not disturb the conversation.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-003-RQ-002 – RQ-003 | An edit is a full replacement of the five editable fields and obeys every creation rule. | Same parser, same bounds, same messages as F-002; an unparseable date keeps the submitted text so the form repopulates. | Bound parameters and Jinja autoescaping throughout; the task id in the path is validated as a SQLite integer before it is bound. No authentication or CSRF token (1.3.2). |
| F-003-RQ-004 | An id that names no row is reported as missing, never as an error. | Ids beyond SQLite's signed 64-bit range are treated as unknown rather than raising `OverflowError` at the bind. | The 404 page leaks no row data and no path. |

### 2.2.5 F-004 — Task List and Filtering Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-004-RQ-001 | Render one row per task with its assignee, status, deadline, comment count and actions. | `GET /tasks` answers 200 with a scoped table whose six headers are `Title`, `Assignee`, `Status`, `Deadline`, `Comments`, `Actions`; an unassigned task reads "Unassigned" and a task with no date reads "No deadline". | Must-Have / Medium |
| F-004-RQ-002 | Filter by status. | `?status=completed` returns exactly the completed rows and leaves the Status control showing Completed. | Must-Have / Medium |
| F-004-RQ-003 | Filter by assignee, including the "unassigned" bucket. | `?assignee=<member id>` returns exactly that member's rows; `?assignee=unassigned` returns exactly the rows with no assignee. | Must-Have / Medium |
| F-004-RQ-004 | Filter by deadline bucket. | `overdue` returns rows dated before today whose status is not completed; `today` the rows dated today; `week` the rows from today through today + 6; `none` the rows with no deadline. | Must-Have / High |
| F-004-RQ-005 | Combine applied filters with `AND`. | Two filters return their intersection; three return the intersection of all three; a combination that cannot match shows "No tasks match these filters." | Must-Have / Medium |
| F-004-RQ-006 | Reject a filter value outside its control's allowed set. | `?status=bogus` answers 400 with "Invalid value for filter 'status'."; two bad parameters are both named in one response. | Must-Have / Low |
| F-004-RQ-007 | State the match count against the board total. | The list reads "12 tasks" for the unfiltered seeded board, "1 task" for one row, and "2 of 12 tasks match these filters" when two of twelve match. | Should-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-004-RQ-001 | None; the applied filters and the board total. | `tasks/list.html` at 200 rendering `partials/_filter_bar.html` and `partials/_task_table.html`. | One task `SELECT` (with a correlated comment-count subquery and an assignee join), one member `SELECT` and one `COUNT(*)` per render. |
| F-004-RQ-002 – RQ-005 | Query-string `status`, `assignee`, `deadline`; each absent, empty or in its control's set. | A `WHERE` built from fixed clause fragments with every value bound; rows ordered by `t.id`; the parser's `values` mapping returned so the controls stay selected. | One statement per list render regardless of how many filters apply; the four indexes (`idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task`) serve the predicates. |
| F-004-RQ-006 | The same three parameters, possibly out of set. | The 400 page with a description joining `parameter: message` for every rejected parameter. | No list query runs when a parameter is rejected. |
| F-004-RQ-007 | The filtered rows and the unfiltered total. | The count sentence above the table. | The total comes from one `COUNT(*)` (`metrics.total_task_count`), not from a second pass over the filtered rows. |

**Data requirements.** Reads `task` joined to `member` for `assignee_name`, with a correlated `COUNT(*)` over `comment` per row. Applies filters over `task.status`, `task.assignee_id` (with `IS NULL` for unassigned) and `task.deadline` (compared against the request's single reference day).

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-004-RQ-002 – RQ-005 | Only the published filters apply, and an absent or empty filter applies none. | Each value is checked against the vocabulary its control renders: `TASK_STATUSES`, `DEADLINE_FILTERS`, a resolvable member id or the literal `unassigned`. | Clause text is fixed and values are bound; no user string reaches the statement as SQL. No authentication (1.3.2), so any filter is readable by anyone who can reach the port. |
| F-004-RQ-006 | A malformed request is a 400, not a silently unfiltered list. | The parser reports all three parameters independently; the service additionally raises on an unrecognised deadline bucket so the query fails closed rather than widening to the full table. | The 400 description quotes only the parameter name and the fixed message; no request text is reflected. |

### 2.2.6 F-005 — Task Status Workflow Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-005-RQ-001 | Change one task's status from the list or the detail page. | `POST /tasks/<id>/status` with a valid status answers 302, sets "Status updated to Completed." (or the matching label), and the row carries the new status with a later `updated_at`. | Must-Have / Medium |
| F-005-RQ-002 | Accept only the three closed-set values. | Any other value answers 400 with a description naming `status` and "Select a valid status.", and no row changes. | Must-Have / Low |
| F-005-RQ-003 | Allow every transition in both directions. | A completed task can be set back to `pending` or `in_progress`, and the detail page and list both then show the new label. | Must-Have / Low |
| F-005-RQ-004 | Return the reviewer to where they acted. | A body carrying `origin=list` redirects to the list with the carried filters re-applied and left out entirely when not applied; any other value redirects to the task's detail page. | Should-Have / Medium |
| F-005-RQ-005 | Check existence and validity before writing. | An unknown id answers 404 whatever the body says; a carried filter outside its allowed set answers 400 and the row is unchanged. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-005-RQ-001 – RQ-003 | Path id; form field `status`; optional `origin`. | The updated `Task`; one flash; a 302 to `tasks.detail` or the filtered list. | One existence `SELECT`, one `UPDATE`, one read-back when the service re-reads the row. |
| F-005-RQ-004 | Hidden `origin` and `filter_status`, `filter_assignee`, `filter_deadline`. | A URL built by `url_for` from already-validated values, with unapplied filters omitted so an unfiltered list is `/tasks` rather than `?status=`. | The carried filters are re-validated before the write, so a bad return target cannot leave a row changed. |
| F-005-RQ-005 | Path id and body. | 404, or 400 naming the offending parameter, or the redirect. | All three checks precede the write; each is a bounded lookup or a pure predicate. |

**Data requirements.** Writes `task.status` and `task.updated_at` for one id. Reads nothing else, so a status change cannot alter the deadline, the assignee or the comment count.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-005-RQ-002 | Status is a closed set of exactly three values, in both directions. | `is_valid_status` checks membership; the schema's `CHECK (status IN ('pending','in_progress','completed'))` re-enforces it against any other writer. | Bound parameter; the status label shown in the flash comes from `STATUS_LABELS`, never from the request. No authentication or CSRF token (1.3.2), so any reachable client can change a status. |
| F-005-RQ-004 | A redirect target is chosen from two the application names; it is never read from the request. | `origin` only selects between the two targets; the plain `status` name is never read as a filter, so the action's value cannot become a filter. | No open-redirect surface: no `next` parameter exists and every target is built by `url_for`. |

### 2.2.7 F-006 — Task Assignment Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-006-RQ-001 | Assign a task to a team member. | `POST /tasks/<id>/assign` with a valid member id answers 302, sets "Assignee updated.", and both the list cell and the detail value read the member's name. | Must-Have / Medium |
| F-006-RQ-002 | Clear an assignment with an empty value. | An empty `assignee_id` stores `NULL`, sets "Task unassigned." and every screen then reads "Unassigned". | Must-Have / Low |
| F-006-RQ-003 | Refuse an assignee that names no member. | An unknown, malformed or out-of-range id answers 400 with a description naming `assignee_id` and "Select a team member from the list." | Must-Have / Medium |
| F-006-RQ-004 | Keep the reviewer's filters when the action came from a filtered list. | A body carrying `origin=list` and the three `filter_*` values redirects to that same filtered list with the controls still selected. | Should-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-006-RQ-001 – RQ-003 | Path id; form field `assignee_id` (a member id or empty); optional `origin` and `filter_*`. | The updated `Task`; one flash chosen from two literals; a 302. | One existence `SELECT`, at most one member resolution, one `UPDATE`. |
| F-006-RQ-004 | The three `filter_*` fields. | A `url_for`-built list URL with unapplied filters omitted. | Carried filters are validated before the write, so a malformed return target cannot change a row. |

**Data requirements.** Writes `task.assignee_id` and `task.updated_at`. References `member(id)` as a nullable foreign key, so no assignment can name a member that does not exist once the id passes the resolution check.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-006-RQ-001 – RQ-003 | An assignment names an existing member or nobody; an empty value is the only non-id the control accepts. | `resolve_member_id` is the single authority — the same rule the task form's Assignee field, the assignee filter and the comment author use — and it rejects the spellings `int()` would otherwise coerce, plus ids beyond SQLite's signed 64-bit range. | Bound parameters; the member list is read from the database rather than from the request. No authentication or CSRF token (1.3.2), so anyone reachable can reassign work. |

### 2.2.8 F-007 — Deadline Tracking Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-007-RQ-001 | Store a deadline as a date-only ISO-8601 value or `NULL`. | An accepted date is stored as `YYYY-MM-DD`; an empty submission stores `NULL` and the task reads "No deadline" on both views. | Must-Have / Low |
| F-007-RQ-002 | State the deadline's state in words beside its date. | An unfinished task dated before today reads "… · Overdue"; today reads "… · Due today"; a date within six days reads "… · Due in N days" with N from 1 to 6; anything further out shows the date alone. | Must-Have / Medium |
| F-007-RQ-003 | Never describe completed work as late. | A completed task whose deadline has passed shows the formatted date with no state word and no `overdue` class. | Must-Have / Low |
| F-007-RQ-004 | State a stored value it cannot parse as stored. | A stored non-date text renders as its own text rather than a blank cell. | Should-Have / Low |
| F-007-RQ-005 | Measure a page against one day. | The deadline filter and every row's indicator on the same render are computed from a single reference day, so a row the filter selects as due today cannot be labelled overdue. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-007-RQ-002 – RQ-004 | A stored deadline and the task's status. | One string from `format_deadline`, plus one modifier state from `deadline_state` (`overdue`, `today`, `soon`, or none). | Pure computation per rendered row; no additional query. |
| F-007-RQ-005 | The request's reference day. | The same `date` passed to `list_tasks(filters, today=…)` and read by the indicator. | `reference_day` caches the day on the request so the clock is read once, which also removes a midnight-straddling inconsistency. |

**Data requirements.** Reads `task.deadline` and `task.status`; writes `deadline` only through the task form. The stored format is constrained by the schema's `GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'` check.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-007-RQ-001 | A deadline is a calendar day, not a timestamp, and may not precede the project start date. | Exactly ten characters, ASCII digits, hyphens in the two separator positions, and a day that exists; `date.fromisoformat`-only spellings such as `20260201` or an ISO week date are rejected. | Bound parameter; the state word and the day count are computed from the stored value, never from request text. No authentication (1.3.2). |
| F-007-RQ-002 – RQ-003 | Finished work is never late; urgency is stated in words as well as colour. | The window is `SOON_WINDOW_DAYS = 6`, giving today through today + 6 — the same span the `week` filter uses. | The status is read from the database, so a client cannot suppress or force an overdue state. |

### 2.2.9 F-008 — Task Commenting Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-008-RQ-001 | List a task's comments oldest first with author and timestamp. | The detail page renders each comment with its author's name and formatted timestamp in `created_at, id` order; a task with none reads "No comments yet." | Must-Have / Medium |
| F-008-RQ-002 | Require a member author and a non-blank body bounded at 1000 characters. | An absent author yields "Select a comment author."; a blank body yields "Enter a comment."; 1001 characters yields "Comments are limited to 1000 characters."; the typed body survives the rejection. | Must-Have / Low |
| F-008-RQ-003 | Store a valid comment and confirm it. | A valid post answers 302 to the detail page, sets "Comment added.", and the comment appears last with its author and timestamp. | Must-Have / Medium |
| F-008-RQ-004 | Show a per-task comment count in the list. | The list's Comments column equals the number of comments on that task and rises by one after a comment is added. | Should-Have / Low |
| F-008-RQ-005 | Answer 404 for a comment on an unknown task. | `POST /tasks/<unknown>/comments` answers 404 and writes nothing; an id beyond SQLite's integer range answers the same way. | Must-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-008-RQ-001 | Path id. | `tasks/detail.html` at 200 with `comments`, `members`, `values` and `errors`. | Exactly one comment `SELECT` with an author join and no per-row author query. |
| F-008-RQ-002 – RQ-003 | Form-encoded `author_id` and `body`. | `(values, errors)` from `parse_comment_form`; on errors the detail page at 200, otherwise the stored `Comment` re-read through the join and a 302. | One existence probe, one insert, one read-back; nothing is written on rejection. |
| F-008-RQ-004 | The task rows. | A `comment_count` integer on each `Task`. | A correlated `COUNT(*)` subquery inside the task select, so the count costs no extra round trip. |

**Data requirements.** Inserts one row into `comment` (`task_id`, `author_id`, `body`) and lets SQLite supply `id` and `created_at`; reads comments joined to `member` for `author_name`. `comment.task_id` declares `ON DELETE CASCADE`, so no comment outlives its task.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-008-RQ-002 – RQ-003 | Every comment names an existing member and carries text; the author is a form field, not a session identity. | `author_id` resolved against `member` before use; body trimmed, length-checked and `NUL`-stripped; the task is probed first so a missing parent returns `None` instead of raising a foreign-key error. | Comment text is escaped on render — a body containing markup is stored verbatim and displayed as text. No authentication, so authorship is asserted rather than proven (1.3.2). |
| F-008-RQ-005 | A nonexistent parent is a 404, not a constraint violation. | The id is range-checked and then looked up; no `IntegrityError` can reach the visitor. | The 404 page leaks no comment or task content. |

### 2.2.10 F-009 — Dashboard Metrics Requirements

**Requirement details**

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-009-RQ-001 | Show the four counts with all keys always present. | `GET /` renders Total tasks, Completed, Pending and In progress; a board with no tasks renders `0` in every card rather than omitting one. | Must-Have / Medium |
| F-009-RQ-002 | Make the total equal the sum of the three status buckets. | On the seeded board the four cards read 12, 3, 5 and 4. | Must-Have / Medium |
| F-009-RQ-003 | Link every card into the filtered list behind its number. | Each card's link opens the task list filtered to that status; the Total card opens the unfiltered list. | Should-Have / Low |
| F-009-RQ-004 | Derive the counts per render and show an empty state rather than an error. | Creating a task moves Total and Pending on the next load; completing one moves a single row and leaves Total unchanged; an empty board shows its own empty states for both the task area and the project panel. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-009-RQ-001 – RQ-002 | None; the current database state. | A mapping with exactly `total`, `completed`, `pending`, `in_progress`. | One grouped aggregate plus one `COUNT(*)`, read inside a single deferred transaction so the four numbers describe one snapshot. |
| F-009-RQ-003 | The derived counts. | Four `url_for('tasks.list', …)` links, one per card. | No query per card. |
| F-009-RQ-004 | None; the project row. | `dashboard.html` at 200 with `metrics` and `project`. | One extra project `SELECT`; the transaction is opened only when the connection has none open, and rolled back rather than committed because it only reads. |

**Data requirements.** Reads `task.status` in one `GROUP BY status` aggregate and `COUNT(*)` over `task`; reads the single `project` row for the context panel. Stores nothing: no counter table and no cached figure exists.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-009-RQ-001 – RQ-002 | The four figures are exhaustive and mutually exclusive, and Total counts every row whatever its status or assignee. | Buckets are filled by iterating `TASK_STATUSES` with a `0` default, so a status outside the closed set cannot enter a bucket; the total comes from its own `COUNT(*)`, so such a row cannot change it either. | Aggregate-only reads; no task text is selected, so the dashboard cannot leak a title or a comment. No authentication (1.3.2), so the counts are readable by anyone reachable. |

### 2.2.11 F-010 — Team Member Directory Requirements

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-010-RQ-001 | List every member ordered by name for every control that names a person. | The Assignee select on both forms, the assignee filter and the comment author select offer the same options in the same `name, id` order. | Must-Have / Low |
| F-010-RQ-002 | Provide no member administration. | No route addresses a member and `app/services/members.py` exports only `get_member` and `list_members`; the five members arrive with the sample dataset. | Should-Have / Low |
| F-010-RQ-003 | Bound and identify members at the schema level. | A member name or role shorter than 1 or longer than 80 characters is rejected by the database, and a duplicate email is refused. | Must-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-010-RQ-001 | None. | A list of `Member` dataclasses (`id`, `name`, `role`, `email`, `created_at`) ordered by `name, id`. | One `SELECT` per render; the order makes generated selects identical on every call. |
| F-010-RQ-003 | A member row written by the seed loader. | An `IntegrityError` at the database for a violating row, since only the loader writes members. | The checks are column constraints, so they cost nothing at read time. |

**Data requirements.** Reads `member` (`id`, `name`, `role`, `email`, `created_at`). `name` and `role` are bounded to 1–80 characters and `email` is `UNIQUE`; `get_member` answers `None` for an id outside SQLite's integer range without touching the database.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-010-RQ-001 – RQ-002 | Members are reference data: read-only in the application and unique by email. | The three constraints live in `app/schema.sql` rather than in `app/validation.py`, because no form posts a member and therefore no reviewer-facing message is owed. | Member names and roles are escaped on render. No authentication means a member row records who a task is for, not who acted (1.3.2). |

### 2.2.12 F-011 — Sample Data Seeding and Schema Bootstrap Requirements

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-011-RQ-001 | Apply the schema at start-up when it is missing. | A fresh checkout serves `/`, `/tasks` and `/project` with empty states and zero counts without any command being run. | Must-Have / Medium |
| F-011-RQ-002 | Reset the database on demand. | `flask --app app init-db` drops and re-creates the four tables and prints "Initialized the database."; running it twice in a row succeeds. | Should-Have / Low |
| F-011-RQ-003 | Load the sample dataset idempotently. | `flask --app app seed-db` prints exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`; a second run leaves the same row count and the same maximum id. | Must-Have / Medium |
| F-011-RQ-004 | Make every feature demonstrable from the seeded board. | The dataset uses all three statuses (5 pending, 4 in progress, 3 completed) and covers all four deadline buckets, including one task with no deadline and no assignee. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-011-RQ-001 | The resolved `DATABASE` path. | `True` when the schema was applied, `False` when the `task` table already existed. | One `sqlite_master` lookup per application construction, and the DDL only on the first. |
| F-011-RQ-002 – RQ-003 | The resolved `DATABASE` path. | The schema's four tables and four indexes; for `seed-db`, the sample rows plus one summary line on standard output. | `executescript` for the DDL, then one `executemany` per table; the whole load runs in one connection whose context manager commits on success and rolls back on error, so a half-written dataset is never left behind. |

**Data requirements.** `SAMPLE_DATA` holds one project (`Website Redesign`, start −14 days and end +45 days from the run date), five members (Product Owner, Frontend Engineer, Backend Engineer, Designer, QA Engineer), twelve tasks and eight comments. Deadlines are stored as day offsets resolved against a single `date.today()`, and a task names its assignee, and a comment its author, by the member's unique `email` rather than by insert position.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-011-RQ-001 – RQ-003 | The schema is the single home of the DDL and executing it repeatedly must succeed. | `app/schema.sql` carries its own child-first `DROP TABLE IF EXISTS` statements, so drop-and-recreate is complete without any Python-side drop path. | `seed.py` imports nothing from `app` and needs no application context, so seeding cannot acquire request state; `PRAGMA foreign_keys = ON` is set on the loader's own connection so the declared integrity is actually checked. `.gitignore` keeps `instance/` and `*.sqlite3*` out of version control, which is why no real data is in the repository. |

### 2.2.13 F-012 — Runtime Configuration Requirements

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-012-RQ-001 | Start with neither environment variable set. | `create_app()` with an empty environment produces a working application using `instance/taskboard.sqlite3` and the visibly fake development `SECRET_KEY`. | Must-Have / Low |
| F-012-RQ-002 | Let the environment and then the caller override the defaults. | `DATABASE` and `SECRET_KEY` are read when set; an empty value counts as unset; a caller's mapping outranks both; each call returns a fresh dict. | Must-Have / Low |
| F-012-RQ-003 | Resolve a relative database path against the repository root. | A relative `DATABASE` resolves to the same absolute file whatever the process working directory is; an absolute value is used unchanged. | Must-Have / Medium |
| F-012-RQ-004 | Report an unusable database on one line. | A `DATABASE` whose parent is a regular file, that is itself a directory, or that is not a SQLite database raises a `click.ClickException` naming the setting, the resolved path, the library's reason and `flask --app app seed-db`, leaving the offending file byte-identical. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-012-RQ-001 – RQ-002 | Optional `test_config` mapping; the two environment variables. | A five-key mapping: `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING = False`. | One `os.environ` read per key per call; no I/O. |
| F-012-RQ-003 | A path value and the repository root. | The absolute path as a `str`; no directory created and no file touched by the helper itself. | Pure path arithmetic. |
| F-012-RQ-004 | The resolved path and the `OSError` or `sqlite3.Error`. | `db.unusable_database_error(...)`, chained from the original failure. | The failure is translated once, at the factory, so every CLI entry point reports it identically. |

**Data requirements.** Reads no table. Determines the filesystem location of the one SQLite file, creates its parent folder with `os.makedirs(exist_ok=True)`, and writes the absolute path back into `app.config["DATABASE"]` so `get_db()` can use it exactly as configured.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-012-RQ-002 | Two settings are configurable; the other three are fixed defaults. | `os.environ.get(...) or default` semantics: an empty string is treated as unset, so a blank variable cannot produce an empty database path. | `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SAMESITE = "Lax"` are set for every run. The development `SECRET_KEY` is deliberately fake so it can never be mistaken for a real secret, and no real key is committed. No authentication exists to protect (1.3.2). |
| F-012-RQ-003 – RQ-004 | One database file, at one location, with one name. | `app.instance_path` is deliberately not the base, because for an installed distribution it shifts off the documented location; the resolved path is the single value every message names. | `~` is not expanded and no other environment variable is consulted, so a configured path means exactly what it says. |

### 2.2.14 F-013 — Error Handling Requirements

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-013-RQ-001 | Render 400, 404 and 500 inside the application's own shell. | Each answers with its own page (`errors/400.html`, `errors/404.html`, `errors/500.html`) carrying the header, navigation and footer; an unexpected exception renders 500 rather than a traceback. | Must-Have / Medium |
| F-013-RQ-002 | Send a read of a write-only task action to the task page. | `GET /tasks/<id>/status`, `/assign` and `/comments` each answer 302 to `/tasks/<id>`; any other method mismatch keeps the default 405 response. | Should-Have / Medium |
| F-013-RQ-003 | Follow post/redirect/get on every successful write. | Each of the seven successful writes answers 302 with exactly one flash message, so a refresh re-reads a page instead of resubmitting. | Must-Have / Medium |
| F-013-RQ-004 | Re-render a rejected data-entry post in place at 200. | The form returns at 200 on the same path with the submitted values and one message per offending field, and no row is written. | Must-Have / Medium |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-013-RQ-001 | An HTTP exception raised by the app or by Werkzeug. | `(rendered_page, status_code)` for 400, 404 and 500. | Handlers are registered on the application object, so an error raised while building a URL still reaches them. |
| F-013-RQ-002 | The request method and path. | A 302 `Location` built by `url_for("tasks.detail", task_id=…)`, or the framework's 405. | The path is matched against the app's own URL map as the POST it would answer; no request text is parsed by hand. |
| F-013-RQ-003 – RQ-004 | The request and the parser's `(values, errors)`. | Seven success flashes: "Task created.", "Task updated.", "Status updated to <Label>.", "Assignee updated.", "Task unassigned.", "Comment added.", "Project details saved." | One flash per write; the flash travels in the signed session cookie, so no server-side session store exists. |

**Data requirements.** Reads and writes no table itself. It determines what a failed or successful request does to the row the underlying feature owns, and it is the only place a status code other than 200 or 302 is produced by the application.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-013-RQ-001 – RQ-002 | A visitor never leaves the product to read a framework page, and the failure surface stays inside the shell. | The error templates render through `app_path`, not `url_for`, so a request whose `Host` header cannot be encoded still receives a page. | No traceback or filesystem path reaches a page; the 500 page carries no exception text. The description on a 400 is composed from fixed messages and parameter names only. |
| F-013-RQ-003 – RQ-004 | A refresh must never resubmit a write, and a rejection must never write. | The protocol is uniform across all seven writes; every rejection path returns before the service call. | `SECRET_KEY` signs the flash-carrying cookie; no redirect target is ever taken from request text, so there is no open-redirect surface. |

### 2.2.15 F-014 — Presentation Requirements

| Requirement ID | Requirement | Acceptance criteria | Priority / Complexity |
|---|---|---|---|
| F-014-RQ-001 | Render every screen inside one shell with the current section marked. | All five views and all three error pages extend `base.html`; the navigation marks exactly one link with `aria-current="page"` — Dashboard, Tasks or Project — and marks none on a request that matches no route. | Must-Have / Medium |
| F-014-RQ-002 | Escape every submitted value. | A task title, description, comment body or project field containing markup renders as text; no `.html` template applies `\|safe`. | Must-Have / Low |
| F-014-RQ-003 | Ship no client-side script and no build step. | No `<script` element, inline handler or event listener exists in any template; every interaction is a link or a form submit. | Must-Have / Low |
| F-014-RQ-004 | Bind every control to a label and every error to its control. | Each input, select and textarea has a visible label; a rejected field carries `aria-invalid` and `aria-describedby` pointing at its message. | Should-Have / Medium |
| F-014-RQ-005 | Format dates, timestamps, statuses and deadlines through one module. | Dates render as `26 Oct 2026` and timestamps as `26 Oct 2026, 14:03` on every screen; an unknown status renders as its own text; month names come from a fixed English tuple, not the process locale. | Must-Have / Low |
| F-014-RQ-006 | Style the product from one stylesheet with one breakpoint. | `app/static/css/app.css` is the only stylesheet; every design value is a `:root` custom property and the only media query is `max-width: 640px`. | Should-Have / Low |

**Technical specifications**

| Requirement ID | Input parameters | Output / response | Performance criteria |
|---|---|---|---|
| F-014-RQ-001 | `request.endpoint`. | `base.html` with the matching navigation link marked. | One string comparison per link; no request parameter is read by the shell. |
| F-014-RQ-002 – RQ-004 | Template context assembled by each view. | HTML with escaped values, linked labels and bound error messages. | No form performs client validation: `novalidate` keeps `required` and `maxlength` as semantics only, so the server's message is the one the reviewer sees. |
| F-014-RQ-005 – RQ-006 | Stored values and the published globals (`MONTHS`, `SOON_WINDOW_DAYS`, `FIELD_LIMITS`, `TASK_STATUSES`, `DEADLINE_FILTERS`, `DEADLINE_FILTER_LABELS`, `ASSIGNEE_UNASSIGNED`). | Formatted strings and control bounds read from one vocabulary. | Pure per-render computation; one 898-line stylesheet is the whole asset payload, and the favicon is an empty `data:` URI so no external request is made. |

**Data requirements.** Reads no table directly: every value arrives in the context a view assembles. It publishes the vocabularies that forms and filters render, so a bound or a bucket is never restated in a template.

**Validation rules**

| Requirement ID | Business rule | Data validation | Security / compliance |
|---|---|---|---|
| F-014-RQ-002 – RQ-003 | Submitted text is data, never markup or code. | Autoescaping is on because every template is `.html`, and no template opts out; the only script-free guarantee is structural — the application ships none. | This is the product's entire cross-site-scripting defence: no `\|safe`, no inline handler, no `javascript:` URL, and every link built by `url_for` or `app_path`. There is no CSRF token (1.3.2). |
| F-014-RQ-004 – RQ-006 | Meaning is carried in words and structure, not in colour alone. | Deadline state and status render as words beside the styled element; table headers carry `scope="col"` and the table a `<caption>`; headings form a complete outline with one level-one heading per page. | No external font, image or script is loaded, so the interface makes no outbound request and leaks no visitor information to a third party. |


## 2.3 Feature Relationships

### 2.3.1 Feature Dependency Map

Dependencies run in one direction only: a dependent feature calls what a prerequisite feature provides, never the reverse. The one exception is a deliberate, documented cycle between F-004 and F-005 — the task list hosts the per-row status action, and that action returns the reviewer to the filtered list it came from.

```mermaid
flowchart TD
    F012["F-012 Runtime Configuration"]
    F011["F-011 Schema Bootstrap and Seeding"]
    F010["F-010 Team Member Directory"]
    F001["F-001 Single Project Record"]
    F002["F-002 Task Creation"]
    F003["F-003 Task Editing"]
    F004["F-004 Task List and Filtering"]
    F005["F-005 Task Status Workflow"]
    F006["F-006 Task Assignment"]
    F007["F-007 Deadline Tracking"]
    F008["F-008 Task Commenting"]
    F009["F-009 Dashboard Metrics"]
    F013["F-013 Error Handling and HTTP Semantics"]
    F014["F-014 Presentation Shell"]

    F012 --> F011
    F012 --> F013
    F011 --> F010
    F011 --> F001
    F001 --> F002
    F010 --> F002
    F002 --> F003
    F001 --> F003
    F002 --> F004
    F005 --> F004
    F006 --> F004
    F007 --> F004
    F008 --> F004
    F002 --> F005
    F004 --> F005
    F010 --> F006
    F002 --> F006
    F001 --> F007
    F005 --> F007
    F002 --> F008
    F002 --> F009
    F005 --> F009
    F001 --> F009
    F013 --> F014
    F014 --> F004
```

| Dependent feature | Prerequisite | What crosses the edge | Evidence |
|---|---|---|---|
| F-011 | F-012 | The resolved absolute database path every schema write and seed load targets. | `config.resolve_database_path` called by `create_app`; `seed_database(db_path)` takes the same path. |
| F-001 | F-011 | The `project` table, whose `CHECK (id = 1)` is what makes "one project" a rule. | `app/schema.sql`, `app/services/projects.py`. |
| F-002 | F-001 | The project start date that bounds a deadline; `None` before the record exists, which disables the rule. | `parse_task_form(form, project)` receives `projects.get_project()`. |
| F-002, F-003, F-006, F-008 | F-010 | The member rows that an assignee, an author and the Assignee select resolve against. | `members.list_members()` supplies every person-facing control; `resolve_member_id` validates against `member`. |
| F-004 | F-005, F-006, F-007, F-008 | The per-row status action, the assignee cell, the deadline indicator and the comment count each row renders. | `app/templates/partials/_task_table.html`; `_TASK_SELECT` joins `member` and counts `comment`. |
| F-005 | F-004 | The filtered-list redirect target and the three filters a list-origin action carries back. | `_origin`, `_carried_filters`, `_list_url`, `_redirect_after_quick_action` in `app/blueprints/tasks.py`. |
| F-007 | F-005 | A completed task suppresses every deadline state, so the status is an input to the indicator. | `deadline_state(deadline, status)` returns `""` when `status == "completed"`. |
| F-009 | F-002, F-005, F-001 | The `task` rows and statuses the four counts aggregate, and the project panel's row. | `app/services/metrics.py`; `dashboard.html`. |
| F-014 | F-013 | The shell every failure page renders inside, and `app_path`, which those pages use instead of `url_for`. | `base.html`; `errors/400.html`, `errors/404.html`, `errors/500.html`. |
| F-013 | F-012 | A constructible application to install handlers on. | `create_app` registers the handlers last, after blueprint registration. |

### 2.3.2 Integration Points

All integration is in-process. There is no HTTP client, message broker, mail transport or identity provider in `requirements.txt` or anywhere under `app/`, so the complete list of contact points is the following. The runtime paths these points form are diagrammed in 1.2 System Overview, which carries the component and data-flow diagram for the same system.

| Integration point | Producer | Consumer | Contract |
|---|---|---|---|
| Route surface | `app/blueprints/*.py` (`bp` per module, no `url_prefix`) | Templates, redirects, the 405 handler | Eleven application routes over twelve URL rules; endpoint names are load-bearing because every link is built by `url_for` or `app_path`. |
| Template globals | `create_app` (`app.jinja_env.globals.update`) | All templates | Five names — `TASK_STATUSES`, `DEADLINE_FILTER_LABELS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `FIELD_LIMITS` — so no control restates a vocabulary or a bound. |
| Dashboard → task list | `dashboard.html` metric cards | `tasks.list` | Each card is a `url_for('tasks.list', status=…)` link carrying a database enum value the filter parser accepts. |
| List → quick action | `partials/_task_table.html` row form | `tasks.set_status`, `tasks.set_assignee` | Hidden `origin=list` plus `filter_status`, `filter_assignee` and `filter_deadline`; the prefixed names are the only filter source the action reads. |
| Detail → quick action | `tasks/detail.html` two forms | `tasks.set_status`, `tasks.set_assignee` | Hidden `origin=detail`, which selects the detail redirect; no `next` or redirect input exists. |
| Task form → project record | `tasks.create`, `tasks.edit` | `services.projects.get_project` | The stored start date is handed to `parse_task_form` as the lower bound for a deadline. |
| Flash channel | Every successful write | `partials/_flash.html` | One message per write, carried in the `itsdangerous`-signed session cookie and rendered once below the header. |
| CLI | `flask --app app` | `db.init_db_command`, `db.seed_db_command` | `init-db` and `seed-db` are registered once, by `db.init_app`; a second registration would make `flask --app app` fail. |
| SQLite file | `db.get_db` | Everything that reads or writes | One connection per application context cached on `flask.g`, `sqlite3.Row` rows, `PRAGMA foreign_keys = ON`, WAL journal mode, 30-second busy timeout. |
| Seed → schema | `seed.py` | `app/schema.sql` | The loader executes the DDL file rather than restating it, so the seeded and application-created databases cannot diverge. |

The write path every one of these points converges on is uniform, and 2.2.14 states it as F-013-RQ-003 and RQ-004:

```mermaid
flowchart TD
    Request["Request arrives"] --> Parse["Blueprint parses the request<br/>app/validation"]
    Parse --> Valid{"errors empty?"}
    Valid -- no --> Rerender["Re-render the same form at 200<br/>with values and per-field messages"]
    Valid -- yes --> Svc["Exactly one service call<br/>app/services"]
    Svc --> Flash["Flash one message"]
    Flash --> Redirect["302 to a url_for target"]
    Request --> Missing{"task id names no row?"}
    Missing -- yes --> NotFound["404 page inside the shell"]
    Request --> OutOfSet{"closed value out of set?"}
    OutOfSet -- yes --> BadRequest["400 page naming the parameter"]
```

### 2.3.3 Shared Components

| Shared component | Kind | Used by | Why one copy exists |
|---|---|---|---|
| `app/models.py` | Frozen dataclasses `Project`, `Member`, `Task`, `Comment`; vocabularies `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` | Every service, every template context | Services return these instead of raw `sqlite3.Row`, so no template indexes a database row and the status and deadline vocabularies are declared once. |
| `app/validation.py` | Five parsers returning `(values, errors)`; sixteen `MSG_*` constants; `FIELD_LIMITS`; `ASSIGNEE_UNASSIGNED` | F-001 to F-008 | Every reviewer-facing sentence and every bound lives here, so the message beside a field, the `maxlength` on its control and the schema's own limit cannot drift apart. |
| `app/templating.py` | Filters `format_date`, `format_datetime`, `status_label`, `deadline_state`; globals `format_deadline`, `app_path`; `reference_day` | F-004, F-007, F-009, F-014 | Dates, timestamps, status words and deadline states have one implementation, so the list cell and the detail value cannot describe the same row differently. |
| `app/templates/base.html` plus five partials | Shell, flash region, filter bar, task table, metric card, field errors | All five views and all three error pages | One shell, one flash region and one error-rendering partial keep every screen's structure identical. |
| `app/templates/tasks/form.html` | One template, two modes | F-002 and F-003 | Creation and editing are the same five fields, so one template and one `_render_task_form` helper serve both and a rule change cannot apply to only one of them. |
| `app/db.py` | `get_db`, `close_db`, `init_db`, `ensure_schema`, `is_sqlite_integer`, `unusable_database_error` | Every service, the factory, both CLI commands | It is the only module that calls `sqlite3.connect`, so the connection's pragmas and lifecycle have one home. |
| `app/services/metrics.total_task_count` | One `COUNT(*)` | F-004's result line and F-009's total | The list's board total and the dashboard's Total card are the same query, so they cannot report different numbers. |
| `app/static/css/app.css` | 898-line stylesheet, every value a `:root` custom property, one 640 px breakpoint | Every screen | The entire asset payload, so no screen can introduce a second visual vocabulary. |

### 2.3.4 Common Services

| Common service | Module | Callers | Guarantee it provides |
|---|---|---|---|
| `get_db()` | `app/db.py` | All five service modules, `ensure_schema`, `init_db` | One connection per application context, with foreign keys enforced and a 30-second lock wait, so a page that reads a task, its comments and its assignee uses one handle. |
| `is_sqlite_integer(value)` | `app/db.py` | `services/tasks`, `services/comments`, `services/members` | An id outside SQLite's signed 64-bit range answers exactly as a missing id, instead of raising `OverflowError` at the bind. |
| `resolve_member_id(raw)` | `app/validation.py` | Task form Assignee field, assignee filter, assign quick action, comment author | One authority on what an assignee or author spelling means, so all four controls accept exactly the same spellings. |
| `reference_day()` | `app/templating.py` | `tasks.task_list`, `deadline_state`, `format_deadline` | One reading of today per request, cached on the request, so the deadline filter and every row's indicator agree. |
| `total_task_count()` | `app/services/metrics.py` | `tasks.task_list`, `metrics.dashboard_metrics` | The unfiltered board total, from one `COUNT(*)` inside the caller's read snapshot. |
| `list_members()` / `get_member(id)` | `app/services/members.py` | Task form, task detail, task list filter bar, assign and comment actions | The same `name, id`-ordered options everywhere a person is named. |
| `get_project()` / `save_project(values)` | `app/services/projects.py` | Dashboard, project screen, task form (deadline bound) | One row, created and updated by a single upsert, so two concurrent saves cannot collide on the primary key. |


## 2.4 Implementation Considerations

### 2.4.1 Cross-Cutting Constraints and Assumptions

The following apply to every feature below and are therefore recorded once.

| Assumption or constraint | Statement | Basis |
|---|---|---|
| A-1 | Exactly one project exists in any database, and exactly one team. | `CHECK (id = 1)` in `app/schema.sql`; no member route exists. |
| A-2 | The interface is used by one operator at a time, on the host it is served from. | No authentication or CSRF token exists anywhere; the documented run step binds the development server to the loopback interface. |
| A-3 | The database file is disposable and may be rebuilt at any time. | `seed-db` and `init-db` both drop and re-create all four tables; `.gitignore` excludes `instance/` and `*.sqlite3*`. |
| A-4 | Python 3.12 or newer, with a SQLite build that supports `INSERT … ON CONFLICT` and WAL. | `requires-python = ">=3.12"` in `pyproject.toml`; the upsert in `app/services/projects.py`. |
| A-5 | The process clock is the single source of "today", and timestamps are stored and displayed as UTC text without conversion. | `templating.reference_day`; `datetime('now')` column defaults. |
| A-6 | No latency, throughput, availability or retention target is stated anywhere in the repository. | No such figure appears in `pyproject.toml`, `app/` or `seed.py`; this section therefore states observed behaviour, not commitments. |

| Global constraint | Consequence |
|---|---|
| Seven exactly pinned runtime packages, no ORM, no form framework, no CSS framework, no bundler, no build step. | Any new capability must be expressible in Flask, Jinja and the standard-library `sqlite3`, or it does not belong in this product. |
| Every write is a form post; no response is JSON. | There is no machine API to version, and no client-side state to synchronize. |
| Branch coverage over `app/` is gated at `fail_under = 85` with `precision = 2`. | A change that lowers total coverage below the floor fails the default `pytest` run; the floor compares the total only, so one module can erode while every run stays green. |
| One connection per application context, WAL, 30-second busy timeout. | Write contention is serialized on one file; a writer that cannot take the lock within 30 seconds ends on the 500 page. |

### 2.4.2 F-001 — Single Project Record

| Consideration | Detail |
|---|---|
| Technical constraints | One row only (`CHECK (id = 1)`); both dates are `TEXT NOT NULL` in ISO-8601 form; creation and editing share one upsert, so nothing reads before writing. |
| Performance requirements | One `SELECT` per render and one upsert plus one read-back per save; no stated latency target. |
| Scalability considerations | Constant cost — the table cannot grow. The single row is read on every dashboard and project render, which is one primary-key lookup. |
| Security implications | Four bound values; submitted text escaped on render. No authentication or CSRF token, so any client that can reach the port can rewrite the project record (1.3.2). |
| Maintenance requirements | The project's own form is the only writer, so the field list changes in one parser, one template and one service. The schema re-validates both dates, so the rules must be kept in step when either layer changes. |

### 2.4.3 F-002 — Task Creation

| Consideration | Detail |
|---|---|
| Technical constraints | The deadline rule needs the project row and is skipped when none exists; `project_id` is written from the single project, never from the request; status defaults to `pending` in the parser, the form and the column default. |
| Performance requirements | One insert, one read-back and one member `SELECT` per accepted submission; a rejected submission runs no statement beyond the member list. No stated latency target. |
| Scalability considerations | `task` is the only unbounded table; the insert is O(1) and nothing is counted or cached at write time, so count cost moves to the read side. |
| Security implications | Title and description bounds are enforced in `app/validation.py` only — the schema has no length `CHECK` on them, so a row written by another path could exceed them. Values are bound and escaped; there is no authentication or CSRF token. |
| Maintenance requirements | Creation and editing share `tasks/form.html` and `_render_task_form`, so a field added to the form must also be added to `parse_task_form`, `create_task` and `update_task`. The `maxlength` attributes read `FIELD_LIMITS`, so the bound has one home. |

### 2.4.4 F-003 — Task Editing

| Consideration | Detail |
|---|---|
| Technical constraints | A full replacement of five columns in one statement, with `updated_at` rewritten; the task is read before the method is examined, so an unknown id is a 404 on both GET and POST. |
| Performance requirements | One existence `SELECT`, one `UPDATE`, one read-back and one member `SELECT`. No stated latency target. |
| Scalability considerations | O(1) per edit by primary key; concurrent edits of the same row are last-writer-wins, and no version column or optimistic check exists. |
| Security implications | Same exposure as creation: bound parameters and escaped output, but no actor is recorded and no authorization check exists — any client can edit any task. |
| Maintenance requirements | The edit path must keep the same validation rules as creation; the shared template and helper are what make that structurally true. A new column would need `_stored_task_values` and `update_task` extended together. |

### 2.4.5 F-004 — Task List and Filtering

| Consideration | Detail |
|---|---|
| Technical constraints | Filters must come from the published vocabularies; the service fails closed on an unrecognised deadline bucket rather than dropping the clause; ordering is fixed to `t.id`, and no `LIMIT` or offset exists. |
| Performance requirements | Three statements per render — the task select (with a correlated comment-count subquery and an assignee join), the member select and the board `COUNT(*)` — served by the four indexes. The rows and the count come from two statements, so a write landing between them can disagree for one request. No stated latency target. |
| Scalability considerations | The whole filtered set is rendered with no pagination, so render cost and response size grow linearly with the number of tasks; the comment count is a correlated subquery per row, bounded by `idx_comment_task`. Addressing either would change the response contract, not just the query. |
| Security implications | Clause text is fixed and every value is bound, so a filter cannot inject SQL; the 400 description quotes fixed messages and parameter names only. Any filter is readable by anyone who can reach the port. |
| Maintenance requirements | A new filter requires a vocabulary entry in `app/models.py` or `app/validation.py`, a predicate in `list_tasks`, a control in `partials/_filter_bar.html` and a carried field in `partials/_task_table.html`. Missing the last one would silently drop the filter after a quick action. |

### 2.4.6 F-005 — Task Status Workflow

| Consideration | Detail |
|---|---|
| Technical constraints | The closed set is declared in `app/models.py`, mirrored by the schema `CHECK`, and published to Jinja; all three must stay identical. The check order — 404, then 400 on the status, then 400 on carried filters — is load-bearing. |
| Performance requirements | One existence `SELECT`, one `UPDATE` and one read-back per action; no stated latency target. |
| Scalability considerations | Every status change rewrites one row and invalidates nothing else, because no counter is stored; the dashboard absorbs the change on its next render. |
| Security implications | The status label in the flash comes from `STATUS_LABELS`, so request text never reaches the page. No authentication means any reachable client can move any task, in either direction. |
| Maintenance requirements | Adding a fourth status means changing `TASK_STATUSES`, `STATUS_LABELS`, the schema `CHECK` and the CSS badge set together; the dashboard's buckets follow automatically because they iterate `TASK_STATUSES`. |

### 2.4.7 F-006 — Task Assignment

| Consideration | Detail |
|---|---|
| Technical constraints | An empty value is the only non-id the control accepts; everything else must resolve through `resolve_member_id`. `assignee_id` is a nullable foreign key, and `NULL` — not a placeholder member — is the unassigned representation. |
| Performance requirements | One existence `SELECT`, one `UPDATE` and at most one member lookup; no stated latency target. |
| Scalability considerations | O(1) per action. The member list is read in full for each select rendered, which is bounded by the five seeded members. |
| Security implications | The member id is validated against the database rather than trusted, so an arbitrary integer cannot become an assignee. No authentication means attribution is asserted, not proven. |
| Maintenance requirements | Because four controls share `resolve_member_id`, a change to the accepted spelling rule applies to all of them at once — the reason no control parses an id itself. |

### 2.4.8 F-007 — Deadline Tracking

| Consideration | Detail |
|---|---|
| Technical constraints | The date must be exactly ten characters in `YYYY-MM-DD` form naming a real day; the "soon" window is `SOON_WINDOW_DAYS = 6`, the same span the `week` filter uses, and both must change together. |
| Performance requirements | Pure per-row formatting with no additional query; one clock read per request through `reference_day`. No stated latency target. |
| Scalability considerations | Formatting cost is linear in rendered rows and is the same cost whether the deadline filter is applied or not. |
| Security implications | The state is computed from the stored value and the status read from the database, so a client cannot force or suppress an "Overdue" indication. |
| Maintenance requirements | Two functions own the whole indicator: `deadline_state` for the modifier class and `format_deadline` for the words. A wording change belongs in the latter, and both the list and the detail page pick it up because neither writes its own day count. |

### 2.4.9 F-008 — Task Commenting

| Consideration | Detail |
|---|---|
| Technical constraints | The task is probed before the insert so a missing parent returns `None` rather than raising a foreign-key error; the ordering is `created_at ASC, id ASC`, with the id tie-break making the order deterministic inside one second. |
| Performance requirements | One existence probe, one insert, one read-back and one ordered `SELECT` per detail render; the list's count is a correlated subquery rather than a per-row query. No stated latency target. |
| Scalability considerations | Comments grow without bound and the detail page renders the entire conversation with no pagination, so the page cost is linear in a task's comment count. |
| Security implications | Body text is stored verbatim and escaped on render, so markup is displayed as text. Authorship is a form field, not a session identity; there is no CSRF token. |
| Maintenance requirements | `app/services/comments.py` is the only module that touches the `comment` table. `ON DELETE CASCADE` tidies comments only if a task were removed out of band, since no delete path exists. |

### 2.4.10 F-009 — Dashboard Metrics

| Consideration | Detail |
|---|---|
| Technical constraints | The four keys are always present, seeded at `0` and filled by iterating `TASK_STATUSES`; the grouped aggregate and the total must be read in one snapshot, and the transaction is opened only when the connection has none open. |
| Performance requirements | One grouped aggregate, one `COUNT(*)` and one project `SELECT` per render, all inside one deferred transaction that is rolled back because it only reads. No stated latency target. |
| Scalability considerations | Two aggregates over `task` per dashboard load; `idx_task_status` serves the grouped pass. With no stored counters, cost grows with the row count on every render rather than only on write. |
| Security implications | Only counts are selected, so no task text or comment content can leak through the dashboard. The figures are readable by anyone who can reach the port. |
| Maintenance requirements | Any new figure belongs in `dashboard_metrics`, not in the template: `dashboard.html` performs no arithmetic and holds no literal count. The transaction handling must be preserved if a statement is added, or the four numbers could describe different snapshots. |

### 2.4.11 F-010 — Team Member Directory

| Consideration | Detail |
|---|---|
| Technical constraints | Read-only by construction: `__all__` names two read functions and no route addresses a member. `name` and `role` are bounded to 1–80 characters and `email` is `UNIQUE` in the schema, not in `app/validation.py`, because no form posts a member. |
| Performance requirements | One `SELECT` ordered by `name, id` per render that needs options; `get_member` answers `None` for an out-of-range id without touching the database. No stated latency target. |
| Scalability considerations | The full list is read and rendered into every assignee, filter and author select, so option count multiplies through each screen; the five seeded members bound it today. |
| Security implications | Member names are escaped on render. Member email is stored but not displayed anywhere in the templates, and no member data is writable through the application. |
| Maintenance requirements | Adding member administration would mean a new service write path, a new route, new validation messages and new tests; the current bound placement (schema rather than parser) would have to move so the reviewer sees a sentence. |

### 2.4.12 F-011 — Sample Data Seeding and Schema Bootstrap

| Consideration | Detail |
|---|---|
| Technical constraints | The loader must import nothing from `app` and must work outside an application context; the DDL has exactly one home, `app/schema.sql`, executed rather than restated; both drops must be child-first for foreign keys to hold. |
| Performance requirements | One `executescript` for the DDL, one `executemany` per table and one id read-back; the whole load runs in one connection whose context manager commits on success and rolls back on error. No stated latency target. |
| Scalability considerations | The dataset is fixed at one project, five members, twelve tasks and eight comments, so the command's cost is constant. It is the only bulk-write path and it deliberately rebuilds rather than appends. |
| Security implications | The database file it writes is excluded from version control, and no real personal data is in the repository; the seeded names and emails are sample values. A `seed-db` run from the wrong directory raises a one-line `click.ClickException` naming the fix, not a traceback. |
| Maintenance requirements | `SAMPLE_DATA` uses day offsets, so the dataset stays meaningful on any run date; changing the schema means changing the DDL only, because the loader executes it. The suite's `seeded_client` fixture calls the same function, so a dataset change immediately affects the tests' expectations. |

### 2.4.13 F-012 — Runtime Configuration

| Consideration | Detail |
|---|---|
| Technical constraints | `app/config.py` imports only `os` and is the factory's lowest layer, so an import cycle cannot form. The path base is the repository root, not `app.instance_path`, and `~` is not expanded. |
| Performance requirements | One `os.environ` read per key per call and pure path arithmetic; one `os.makedirs(exist_ok=True)` at start-up. No stated latency target. |
| Scalability considerations | One file, one path, one process. Nothing in the configuration model supports a second database, a connection pool or a remote server, and changing that would touch `db.get_db` rather than `config.py`. |
| Security implications | `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SAMESITE = "Lax"` are fixed defaults. The shipped `SECRET_KEY` is visibly fake, so a deployment that does not set its own is insecure by inspection rather than by accident. Values are never logged at INFO — the resolved path appears only at DEBUG. |
| Maintenance requirements | A new setting belongs in `config_mapping` with a working default, so the application still starts unconfigured; the five-key set is asserted by `tests/test_config.py`, so the test must change with it. |

### 2.4.14 F-013 — Error Handling and HTTP Semantics

| Consideration | Detail |
|---|---|
| Technical constraints | Handlers are registered on the application object, not a blueprint; the error pages use `app_path` rather than `url_for` so an unencodable `Host` header still gets a page; the 405 handler matches against the URL map rather than parsing request text. |
| Performance requirements | One template render per failure; the 405 path costs one URL-map match. No stated latency target. |
| Scalability considerations | Failure cost is constant. The flash travels in the signed session cookie, so there is no server-side session store to scale or expire. |
| Security implications | No traceback, exception text or filesystem path reaches a page. No redirect target is taken from request text and no `next` parameter exists, so there is no open-redirect surface. There is no CSRF token on any of the seven writes (1.3.2). |
| Maintenance requirements | The protocol is uniform, so a new write must answer 302 on success and re-render at 200 on rejection to stay consistent with the seven existing ones. Adding a write-only endpoint requires adding it to `_WRITE_ONLY_TASK_ENDPOINTS` if a GET of it should redirect. |

### 2.4.15 F-014 — Presentation Shell and Display Formatting

| Consideration | Detail |
|---|---|
| Technical constraints | Four filters and two globals — the filter set is fixed, which is why `format_deadline` and `app_path` are globals rather than filters. Every template is `.html`, so autoescaping is on and no template opts out. |
| Performance requirements | Pure per-render formatting; one 898-line stylesheet is the whole asset payload, and the favicon is an empty `data:` URI so no external request is made. No stated latency target. |
| Scalability considerations | Server-side rendering of the full set per request means page size grows with the row count; the single 640 px breakpoint is the only responsive behaviour and no pagination exists to bound the payload. |
| Security implications | Escaping by default with no `|safe` anywhere is the product's entire cross-site-scripting defence, together with the absence of any script element or inline handler. No third-party font, image or script is loaded, so the interface makes no outbound request. |
| Maintenance requirements | `MONTHS` is a fixed tuple rather than the process locale, so rendered dates cannot change with `LC_TIME`. A new visual value belongs in the `:root` block of `app/static/css/app.css`; a new formatted value belongs in `app/templating.py`. Several templates carry long single-line markup, which the delivery set records as a pending width cleanup. |


## 2.5 Traceability Matrix

### 2.5.1 Requirement-to-Code-and-Test Matrix

Every requirement in 2.2 is traced below to the module that enforces it and the tests that verify it. The suite holds 225 test functions across eight modules, which parametrization expands to the 503 cases 1.2 System Overview records; each row names the module and the representative cases that would fail first if the requirement broke.

| Requirement IDs | Enforcing source | Verifying tests | Verdict |
|---|---|---|---|
| F-001-RQ-001 – RQ-006 | `app/blueprints/project.py`; `app/services/projects.py`; `app/validation.parse_project_form`; `app/schema.sql` | `tests/test_project.py` — `test_project_form_is_prefilled_with_the_stored_values`, `test_end_date_before_start_date_is_rejected`, `test_first_project_post_creates_the_single_row`, `test_second_project_post_updates_the_same_row`; `tests/test_validation.py`; `tests/test_seed.py` (project `CHECK` boundaries) | Verified |
| F-002-RQ-001 – RQ-007 | `app/blueprints/tasks.py` (`task_create`, `_render_task_form`); `app/services/tasks.create_task`; `app/validation.parse_task_form` | `tests/test_tasks.py` — `test_create_task_writes_the_row_and_confirms_it`, `test_rejected_create_rerenders_with_its_message`, `test_create_rejects_a_deadline_before_the_project_start`, `test_task_can_be_created_before_the_project_details_exist`, `test_a_posted_nul_in_the_title_is_not_stored`; `tests/test_validation.py` | Verified |
| F-003-RQ-001 – RQ-004 | `app/blueprints/tasks.py` (`task_edit`); `app/services/tasks.update_task`, `get_task` | `tests/test_tasks.py` — `test_edit_form_is_prefilled_with_the_stored_values`, `test_edit_writes_the_changed_values`, `test_rejected_edit_leaves_the_stored_task_unchanged`, `test_an_unknown_task_id_is_a_404`, `test_a_mutation_on_an_id_beyond_the_integer_range_writes_nothing` | Verified |
| F-004-RQ-001 – RQ-007 | `app/blueprints/tasks.py` (`task_list`); `app/services/tasks.list_tasks`; `app/validation.parse_task_filters`; `partials/_filter_bar.html`, `partials/_task_table.html`, `tasks/list.html` | `tests/test_filters.py` — `test_status_filter_returns_exactly_that_statuses_tasks`, `test_assignee_filter_returns_exactly_that_members_tasks`, `test_three_filters_together_return_their_intersection`, `test_an_invalid_filter_value_is_rejected_naming_its_parameter`, `test_the_query_refuses_a_deadline_bucket_outside_the_four`; `tests/test_tasks.py` — `test_filtered_task_list_counts_its_matches` | Verified |
| F-005-RQ-001 – RQ-005 | `app/blueprints/tasks.py` (`task_set_status`, `_origin`, `_carried_filters`, `_list_url`); `app/services/tasks.set_status`; `app/models.TASK_STATUSES`; `app/schema.sql` status `CHECK` | `tests/test_tasks.py` — `test_status_update_from_the_detail_view`, `test_a_completed_task_can_be_reopened`, `test_status_update_from_a_filtered_list_keeps_the_filters`, `test_an_invalid_status_on_a_quick_action_is_a_400`, `test_list_origin_status_update_rejects_a_carried_filter_out_of_set` | Verified |
| F-006-RQ-001 – RQ-004 | `app/blueprints/tasks.py` (`task_set_assignee`); `app/services/tasks.set_assignee`; `app/validation.resolve_member_id` | `tests/test_tasks.py` — `test_assigning_a_member_from_the_detail_view`, `test_clearing_the_assignee_reads_as_unassigned_on_both_views`, `test_assigning_an_unknown_member_is_a_400`, `test_assign_rejects_a_member_id_spelling_the_field_rejects`, `test_assigning_from_a_filtered_list_keeps_the_filters` | Verified |
| F-007-RQ-001 – RQ-005 | `app/templating.py` (`deadline_state`, `format_deadline`, `reference_day`, `SOON_WINDOW_DAYS`); `app/services/tasks.list_tasks`; `app/validation` date parsing; `app/schema.sql` deadline `GLOB` | `tests/test_tasks.py` — `test_deadline_indicator_states_its_state_in_words`, `test_a_completed_task_never_reads_as_overdue`, `test_the_deadline_reference_day_is_read_once_per_request`, `test_an_unreadable_stored_deadline_is_stated_on_both_views`; `tests/test_filters.py` — `test_overdue_excludes_finished_work`, `test_deadline_state_reads_the_deadline_and_the_status` | Verified |
| F-008-RQ-001 – RQ-005 | `app/blueprints/tasks.py` (`task_add_comment`, `_render_task_detail`); `app/services/comments.py`; `app/validation.parse_comment_form`; `tasks/detail.html` | `tests/test_comments.py` — `test_a_valid_comment_is_stored_and_listed_last`, `test_a_rejected_comment_writes_nothing`, `test_a_comment_on_an_unknown_task_is_a_404`, `test_detail_lists_the_seeded_conversation_oldest_first`, `test_the_list_comment_count_rises_by_one` | Verified |
| F-009-RQ-001 – RQ-004 | `app/blueprints/dashboard.py`; `app/services/metrics.py`; `dashboard.html`, `partials/_metric_card.html` | `tests/test_dashboard.py` — `test_seeded_total_is_the_sum_of_its_status_buckets`, `test_seeded_card_reports_its_derived_count_and_link`, `test_empty_dashboard_reports_zero_for_every_card`, `test_creating_a_task_moves_the_total_and_pending_cards` | Verified |
| F-010-RQ-001 – RQ-003 | `app/services/members.py`; `app/schema.sql` member constraints; `app/validation._resolve_member` | `tests/test_seed.py` (member 1–80 and `UNIQUE` boundaries); `tests/test_validation.py` (member-id spellings, out-of-range digit runs); `tests/test_filters.py` — `test_a_member_assignee_filter_stays_selected` | Verified, read-only by construction |
| F-011-RQ-001 – RQ-004 | `app/db.py` (`ensure_schema`, `init_db_command`, `seed_db_command`); `seed.py`; `app/schema.sql` | `tests/test_seed.py` — 19 cases including idempotency across two runs, the summary line, status coverage, the four deadline buckets and comment orphan-freedom; `tests/test_config.py` (start-up schema bootstrap) | Verified |
| F-012-RQ-001 – RQ-004 | `app/config.py`; `app/db.unusable_database_error`; `create_app` | `tests/test_config.py` — 13 cases covering defaults and the exact five-key set, both environment variables, a caller override, path resolution under `monkeypatch.chdir`, and the three unusable-`DATABASE` cases raising `click.ClickException` | Verified |
| F-013-RQ-001 – RQ-004 | `app/__init__.py` (four handlers, `_task_id_for_write_action`, `_WRITE_ONLY_TASK_ENDPOINTS`); `errors/400.html`, `errors/404.html`, `errors/500.html`; the seven write flashes in `app/blueprints/` | `tests/test_tasks.py` — `test_a_read_of_a_write_only_action_lands_on_its_task`, `test_a_method_mismatch_outside_the_task_actions_keeps_the_405`, `test_a_head_request_answers_the_form_a_get_renders`; `tests/test_dashboard.py` — `test_an_unhandled_failure_renders_the_500_page_inside_the_shell` | Verified |
| F-014-RQ-001 – RQ-006 | `app/templating.py`; `app/templates/base.html` and five partials; `app/static/css/app.css`; the Jinja globals set in `create_app` | `tests/test_filters.py` — `test_format_date_renders_a_stored_date`, `test_status_label_renders_the_label_of_every_status`, `test_deadline_state_reads_the_deadline_and_the_status`; `tests/test_tasks.py` — `test_task_form_labels_every_control`, `test_the_task_screens_mark_the_tasks_nav_link_current`, `test_a_task_title_is_escaped_when_rendered`; `tests/test_project.py` — `test_project_form_labels_every_control` | Verified |

### 2.5.2 Requirement Versions

| Requirement group | Version | State | Change rule |
|---|---|---|---|
| F-001 to F-014 (all requirements in 2.2) | 1.0 | Baseline, delivered and verified | No requirement has been revised or withdrawn; this specification is the first statement of them. |
| Any future revision | 1.1, 1.2 … | — | A changed acceptance criterion must change its test in the same change, because the suite is the authoritative record of behaviour; a requirement whose code and test both move keeps its ID, and one that is withdrawn keeps its ID marked withdrawn rather than being reused. |

### 2.5.3 Verification Gaps and Observations

| Observation | Effect on the matrix | Evidence |
|---|---|---|
| No CI pipeline exists: the repository holds no `.github` directory, so the coverage gate runs only when someone invokes `pytest`. | The "Verified" verdicts describe the suite, not an enforced merge gate. | Absence of any workflow file; `pyproject.toml` is the only place the gate is configured. |
| The coverage floor compares the total only. | One module can erode while every run stays green, so a per-feature verdict is stronger than the gate itself. | `[tool.coverage.report] fail_under = 85`, `precision = 2`; nothing under `[tool.pytest.ini_options]` scopes it per module. |
| The task list reads its rows and its board total in two statements. | F-004-RQ-007 is verified against a stable database; a concurrent write can still make the count line and the table disagree for one request. | `app/services/tasks.list_tasks` and `metrics.total_task_count` are separate calls in `task_list`. |
| Title and description bounds are enforced in `app/validation.py` only; the schema has no length `CHECK` on them. | F-002-RQ-003 and F-003-RQ-002 are verified through the HTTP boundary, not against a row written by another path. | `app/schema.sql` bounds the project dates, the member `name`/`role`, the status set and the deadline shape, but not `task.title` or `task.description`. |
| A write blocked past the 30-second busy timeout ends on the 500 page. | No requirement asserts a graceful contention path, so no verdict covers one. | `BUSY_TIMEOUT_SECONDS = 30.0`, `app/db.py`; recorded as remaining work in 1.3.2. |
| No browser automation exists. | F-014-RQ-004's accessibility bindings are asserted against template text; focus order, rendered appearance and touch-target size are not machine-verified. | No browser driver appears in `requirements-dev.txt`; 1.3.2 records the same limitation. |
| F-010 has no write path at all. | Its three requirements are verified at the schema and parser level rather than through a screen, because no route addresses a member. | `app/services/members.py` exports `get_member` and `list_members` only; the route map has no member endpoint. |


## 2.6 References

Every feature, requirement, relationship and consideration above was derived from the repository itself; no web source, external document or vendor page was consulted, and the repository's `README.md` documents nothing about the product.

**Repository files**

- `pyproject.toml` — package identity, `requires-python >=3.12`, pytest `testpaths`/`pythonpath`/`addopts`, and the coverage gate (`fail_under = 85`, `precision = 2`, branch measurement over `app`).
- `requirements.txt` — the seven exactly pinned runtime packages that bound every technical constraint in 2.4.
- `requirements-dev.txt` — the seven test-time pins and the documented suite invocation.
- `.gitignore` — `instance/` and `*.sqlite3*` exclusions that make the database disposable (assumption A-3).
- `app/__init__.py` — the application factory, the five Jinja globals, blueprint registration without `url_prefix`, the 400/404/405/500 handlers and `_WRITE_ONLY_TASK_ENDPOINTS`.
- `app/config.py` — the five-key `config_mapping`, `DEFAULT_DATABASE`, `DEV_SECRET_KEY` and `resolve_database_path` against the repository root.
- `app/db.py` — `get_db`, `close_db`, `init_db`, `ensure_schema`, `is_sqlite_integer`, `unusable_database_error`, `BUSY_TIMEOUT_SECONDS = 30.0` and the two CLI commands.
- `app/schema.sql` — the four tables, `CHECK (id = 1)`, the status enumeration, member name/role bounds, member email uniqueness, date and deadline `GLOB` checks, `ON DELETE CASCADE` and the four indexes.
- `app/models.py` — the four frozen dataclasses and the `TASK_STATUSES` / `STATUS_LABELS` / `DEADLINE_FILTER_LABELS` vocabularies.
- `app/validation.py` — the five parsers, all sixteen `MSG_*` sentences, `FIELD_LIMITS` (120/200/2000/1000), `ASSIGNEE_UNASSIGNED`, `resolve_member_id` and `parse_task_filters`.
- `app/templating.py` — the four filters, the `format_deadline` and `app_path` globals, `MONTHS`, `SOON_WINDOW_DAYS = 6` and `reference_day`.
- `app/blueprints/` — the HTTP layer; `dashboard.py` (GET `/`), `project.py` (GET/POST `/project`) and `tasks.py` (nine endpoints across seven views, `_origin`, `_carried_filters`, `_list_url`, `_redirect_after_quick_action`).
- `app/services/` — `tasks.py` (the AND-combined filter predicates), `comments.py` (oldest-first list, task-existence probe), `projects.py` (single-row upsert), `metrics.py` (the snapshot aggregate) and `members.py` (read-only directory).
- `app/templates/` — `base.html`, `dashboard.html`, `project.html`, `tasks/list.html`, `tasks/form.html`, `tasks/detail.html`, the five partials (`_filter_bar.html`, `_task_table.html`, `_metric_card.html`, `_flash.html`, `_field_errors.html`) and the three error pages; source of every empty-state sentence and every accessible binding cited in 2.2.
- `app/static/css/app.css` — the single 898-line stylesheet, its `:root` custom properties and its one `max-width: 640px` breakpoint.
- `seed.py` — `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments) and the idempotent `seed_database(db_path)` loader.
- `tests/` — the verification record behind every verdict in 2.5.1: `conftest.py` (the per-test temporary database), `test_config.py` (13 cases), `test_seed.py` (19), `test_validation.py` (57), `test_tasks.py` (61), `test_filters.py` (29), `test_project.py` (18), `test_dashboard.py` (16) and `test_comments.py` (12).
- `README.md`, `Welcome.py` — inspected and found to be a placeholder line and an unused one-line script; recorded so the absence of product documentation is explicit.

**Folders**

- `app/` — the single application package; established the layered order `config` → `db` → `templating` → schema → blueprints → handlers that 2.3.1's dependency map mirrors.
- `tests/` — the single test package; established the case-to-feature mapping in 2.5.1.

**Specification cross-references**

- 1.1 Executive Summary — the eleven routes, five screens, six success flashes and the measured 503-case suite; 2.1 adopts its capability inventory.
- 1.2 System Overview — the eight-capability table, the component inventory, the component and data-flow diagram and the observable targets that 2.1 and 2.2 partition into features and requirements.
- 1.3 Scope — the in-scope and out-of-scope tables, the documented exclusions (accounts, CSRF, member administration, deletion, search, pagination, JSON API) and the recorded remaining work that 2.1.1, 2.2.1 and 2.5.3 cite instead of restating.
- 1.4 References — the evidence set for Chapter 1.


# 3. Technology Stack

## 3.1 Programming Languages

Taskboard is implemented in one programming language. Every executable path in the repository — the application factory, the three blueprints, the five domain services, the validation layer, the SQLite data layer, the sample-data loader and the 503-case test suite — is Python, and the only declarative languages present are the Jinja2 template dialect, SQL in the SQLite dialect, and one hand-written stylesheet. There is no second runtime, no compile step, no client-side language and no generated code.

### 3.1.1 Adopted Stack at a Glance

| Layer | Adopted technology | Version | Detailed in |
|---|---|---|---|
| Language, server side | CPython | 3.12 or newer (`requires-python = ">=3.12"`); 3.12.3 measured | 3.1.2, 3.1.4 |
| Web framework | Flask | 3.1.3 | 3.2.1 |
| Template engine | Jinja2 (autoescaping on) | 3.1.6 | 3.2.2 |
| WSGI toolkit and development server | Werkzeug | 3.1.9 | 3.2.2 |
| CLI framework | click | 8.5.0 | 3.2.2 |
| Session-cookie signing | itsdangerous (via `SECRET_KEY`) | 2.2.0 | 3.2.3 |
| Escaping machinery | MarkupSafe | 3.0.4 | 3.2.2 |
| Signal support | blinker | 1.9.0 | 3.2.2 |
| Database | SQLite through the standard-library `sqlite3` module | SQLite 3.45.1, `sqlite3` module 2.6.0 | 3.5 |
| Styling | Hand-written CSS with `:root` custom properties | one 898-line file | 3.1.2 |
| Test tooling | pytest, pytest-cov, coverage | 9.1.1 / 7.1.0 / 7.17.0 | 3.3.3, 3.6.1 |
| Packaging and installation | pip plus two pinned `requirements` files; no build backend declared | — | 3.6.2 |
| Containerization, IaC, CI/CD | None present in the repository | — | 3.6.3, 3.6.4 |
| Third-party services | None | — | 3.4 |

### 3.1.2 Language Inventory by Component

| Component (path) | Language | Form and version evidence |
|---|---|---|
| Application package — 16 modules under `app/` | Python | 3.12+; `pyproject.toml:5` sets `requires-python = ">=3.12"`. `from __future__ import annotations` in every annotation-bearing module, PEP 604 unions (`dict[str, object] \| None` at `app/config.py:39` and `app/__init__.py:90`), frozen dataclasses at `app/models.py:68`, `:94`, `:116`, `:155` |
| Sample-data loader — `seed.py` | Python | 3.12+; imports only `contextlib`, `datetime`, `sqlite3` and `pathlib` (`seed.py:25-30`) and deliberately imports nothing from `app` |
| Test suite — 9 files under `tests/` | Python | 3.12+; `pytest` modules built on `unittest`-free plain asserts, the Flask test client and the Flask CLI test runner (`tests/conftest.py`) |
| Views — 14 templates under `app/templates/` | HTML5 inside Jinja2 template syntax | `app/templates/base.html:53-54` declares `<meta charset="utf-8">` and the viewport tag; every file is `.html`, which is what keeps Jinja autoescaping on |
| Data definition — `app/schema.sql` | SQL, SQLite dialect | `GLOB` patterns for date shape, `CHECK` constraints, `REFERENCES … ON DELETE CASCADE`, `datetime('now')` defaults (`app/schema.sql:22-89`) |
| Queries — SQL text inside `app/services/` | SQL, SQLite dialect | Static module-level statement text with every value bound; the only `sqlite3.connect` call is in `app/db.py:123` |
| Presentation — `app/static/css/app.css` | CSS | 898 lines; every visual value declared once as a custom property in the `:root` block and consumed through `var()`; a single `@media (max-width: 640px)` breakpoint at line 862 |
| Non-product script — `Welcome.py` | Python | 27 bytes, one statement `print("Welcome to Blitzy")`, imported by nothing |

Two absences are properties of the code rather than omissions in the inventory. **No JavaScript exists anywhere**: the checkout contains no `.js`, `.ts`, `.tsx` or `.jsx` file, no template carries a `<script>` element, an inline `on*=` handler or a `style=` attribute, `app/templates/base.html:15-17` states that the application "ships no JavaScript" so the navigation's active link is computed server-side from `request.endpoint`, and the favicon is an empty `data:` URI (`base.html:56`) so the page makes no third-party request. **No compiled language exists**: there is no `.c`, `.so`, `.m`, `.swift` or `.kt` source, no extension module and no cross-language bridge, so nothing in the repository requires a compiler beyond CPython's own wheel-installed dependencies.

### 3.1.3 Selection Criteria and Justification

The language choices are best read as consequences of four constraints the code enforces everywhere.

- **One runtime, one deployment artifact.** `pip install -r requirements-dev.txt` followed by `flask --app app run` is the entire setup and run procedure; `pyproject.toml` declares no `[build-system]`, so the package is imported in place rather than built. A single language means the process has one dependency resolver, one upgrade path and one failure mode.
- **Server-rendered HTML instead of a client application.** Every write in the product is a form submit and every navigation is a server-built URL; no response is JSON. That eliminates the need for a browser-side language, a bundler, a transpiler and an asset pipeline, and it is why HTML rendered by Jinja2 plus one stylesheet covers the whole interface.
- **SQL as the data language, without an ORM.** Queries are static SQL text in `app/services/` and the DDL is a single executed file (`app/schema.sql`, run through `current_app.open_resource` at `app/db.py:188-191` and through `Path` arithmetic in `seed.py:36`), so the database dialect is expressed directly and no mapping layer needs a Python type system of its own. The stdlib `sqlite3` module is sufficient because the product needs one file, not a client/server protocol.
- **Python's standard library carries everything else.** Configuration (`os`), date arithmetic (`datetime`), logging (`logging`), value objects (`dataclasses`), text parsing (`re`) and typing (`typing`) are all standard-library imports; no third-party non-framework library appears in `requirements.txt`.

The specific language features the code depends on are modern rather than incidental, which is why the floor is 3.12 and not the 3.9 that Flask itself supports:

- PEP 604 unions and built-in generics in signatures (`app/config.py:38-41`, `app/__init__.py:90`) evaluated lazily through `from __future__ import annotations`.
- `datetime.date.fromisoformat` (`app/validation.py:221`) **guarded by an explicit ASCII-shape check first** (`app/validation.py:176-188`, `:216-225`), because the standard-library parser accepts the basic form `20261026` and ISO week dates such as `2026-W43-1`, which are ten characters long and would compare wrongly against the ISO text the schema stores.
- `int` conversion bounded before it happens: member ids are capped at 19 digits (`app/validation.py:183-188`) so a longer run cannot reach CPython's 4300-digit conversion limit, a limit the tests exercise directly (`tests/test_validation.py:122`, `:1115`).

### 3.1.4 Language Constraints and Dependencies

| Constraint | Statement | Basis |
|---|---|---|
| Interpreter floor | CPython 3.12 or newer, with no upper bound declared | `pyproject.toml:5`; the inspected environment runs 3.12.3 |
| Interpreter ceiling (external) | The floor is the project's own choice, not Flask's: Flask 3.1.3 declares `requires_python >=3.9` | Flask 3.1.3 package metadata [web] |
| Interpreter support status (external) | Python 3.12 is upstream in security-fix-only status with an end-of-life of 2028-10; the unpinned `>=3.12` floor lets a newer interpreter be used without a manifest change | Python Software Foundation versions table [web] |
| SQLite feature floor | The build must support `INSERT … ON CONFLICT` upserts, `PRAGMA journal_mode = WAL`, `CHECK`, `GLOB` and `datetime('now')` | `app/services/projects.py` (upsert), `app/db.py:128-132`, `app/schema.sql:22-89` |
| SQLite version in use | 3.45.1, reached through the standard library — nothing to install, no server process | measurement on this checkout; delivery guide Appendix D |
| CPython implementation coupling | Behaviour relies on `sqlite3.Row` column access, the 4300-digit `int` conversion limit and `OverflowError` on an out-of-range bind | `app/db.py:126`, `:137-159`; `tests/test_validation.py:122` |
| Encoding | UTF-8 throughout: the schema file is decoded as UTF-8 before execution and the interface ships English month abbreviations as a fixed tuple rather than through `LC_TIME` | `app/db.py:189`; `app/templating.py:53-69` |
| No compiled code of its own | There is no extension module and no build backend, so no toolchain beyond CPython and pip is required | `pyproject.toml` (no `[build-system]`); file census shows no C/Cython source |

## 3.2 Frameworks &amp; Libraries

Flask is the only framework in the product and Jinja2 is its only template engine; everything else in `requirements.txt` is a member of Flask's own runtime closure, pinned directly so the whole surface is reproducible. The seven runtime pins and the seven test-time pins are enumerated in 3.3; this sub-section records what each library is used for and how the pieces must be wired to each other.

### 3.2.1 Core Framework: Flask 3.1.3

`Flask==3.1.3` (`requirements.txt:8`) supplies every web-facing facility the application uses. No Flask extension is installed — not Flask-SQLAlchemy, Flask-WTF, Flask-Migrate, Flask-Login or Flask-Admin — so each capability below is Flask's own API used directly.

| Flask facility | How Taskboard uses it | Evidence |
|---|---|---|
| Application factory | `Flask(__name__, instance_relative_config=True)`; configuration layered with `app.config.from_mapping(config.config_mapping(test_config))`, so the CLI and each test build an isolated application | `app/__init__.py:120-121` |
| Blueprints | Three blueprints — `dashboard`, `tasks`, `project` — registered with no `url_prefix` because each declares its full paths; their endpoint names are what every `url_for` resolves against | `app/blueprints/dashboard.py:34`, `app/blueprints/tasks.py:92`, `app/blueprints/project.py:41`; `app/__init__.py:176-178` |
| Request-scoped state | One SQLite handle per application context, cached on `flask.g` under the module constant `_DB_KEY` and closed by a `teardown_appcontext` hook | `app/db.py:69-71`, `:105-134`, `:162-176`, `:290` |
| Jinja integration | Five vocabulary globals published on `app.jinja_env.globals` and four filters registered with `app.add_template_filter` | `app/__init__.py:154-160`; `app/templating.py:342-345` |
| Package-relative resources | The DDL is read through `current_app.open_resource("schema.sql")`, so it resolves from the installed package rather than the working directory | `app/db.py:64-67`, `:188-191` |
| Flash messaging | Success flashes ride the signed session cookie (`itsdangerous`), which is why `SECRET_KEY` is a required configuration value | `app/config.py:54-57`; blueprints call `flash` before `redirect` |
| HTTP error handling | Four handlers registered on the application object — 400, 404, 500 and 405 — the last matching the request against `app.url_map` to redirect a read of a write-only action | `app/__init__.py:182-214` |
| CLI integration | `flask --app app` exposes `run`, plus the `init-db` and `seed-db` commands registered through `app.cli.add_command` and decorated with `flask.cli.with_appcontext` | `app/db.py:249-292` |
| Test hooks | `app.test_client()` and `app.test_cli_runner()` drive the whole suite; no Flask test plugin is needed | `tests/conftest.py` |
| Routing helpers | `url_for` for redirects, and `url_for` replacement by the `app_path` global for the shell and error pages so a page still renders when no URL adapter can be built | `app/__init__.py:213`; `app/templating.py` |

**Justification.** Flask is the smallest framework that satisfies the product's actual requirements — routing, form-encoded request parsing, server-rendered templates, flash messaging, a CLI and a test client — without imposing an ORM, a form layer, a project layout or a settings object. That matters here because the code deliberately places business rules in plain modules (`app/validation.py`, `app/services/`) that import no request-scoped helper, which is what lets 57 validation cases and the service tests run with no client at all. A larger framework would duplicate the layering the repository already enforces.

### 3.2.2 Supporting Libraries

| Library | Version | Role in this product | Evidence |
|---|---|---|---|
| Werkzeug | 3.1.9 | WSGI toolkit under Flask and the development server the documented run command uses. Supplies `HTTPException` for the typed error handlers and `url_map.bind_to_environ` for the 405 redirect; tests use `werkzeug.datastructures.MultiDict` and `werkzeug.exceptions.BadRequest` | `app/__init__.py:32`, `:79`; `requirements.txt:9` |
| Jinja2 | 3.1.6 | Template engine for all 14 templates. Autoescaping applies because every template is `.html`, and no template uses `\|safe`, so escaping is the product's entire cross-site-scripting defence | `app/templates/`; `requirements.txt:10` |
| MarkupSafe | 3.0.4 | The escaping primitives behind Jinja autoescaping (and a Werkzeug dependency) | `requirements.txt:12` |
| itsdangerous | 2.2.0 | Signs the session cookie that carries flash messages; unusable for real protection until `SECRET_KEY` is set to something other than `DEV_SECRET_KEY` | `app/config.py:32`, `:55`; `requirements.txt:11` |
| click | 8.5.0 | The CLI framework behind `init-db` and `seed-db`, and the exception type that turns an unusable database into a one-line `Error: …` instead of a traceback | `app/db.py:38-40`, `:221-246`, `:249-292` |
| blinker | 1.9.0 | Signal support Flask imports at start-up; imported by Flask, never by application code | `requirements.txt:14` |

**Justification of the closure.** Each of the four Pallets packages below Flask exists for a named reason in this codebase: Werkzeug for the exception types and the development server, Jinja2 and MarkupSafe for templating and escaping, itsdangerous for the flash cookie, click for the two commands. Pinning them directly — rather than letting `pip` resolve them from Flask's metadata — makes the runtime closure explicit and auditable, and `requirements.txt:2-5` instructs that the file is never installed alone.

### 3.2.3 Compatibility Requirements and Integration Contracts

| Flask 3.1.3 requirement | Floor | Pinned in this repository | Satisfied |
|---|---|---|---|
| `werkzeug` | `>=3.1.0` | 3.1.9 | Yes |
| `jinja2` | `>=3.1.2` | 3.1.6 | Yes |
| `itsdangerous` | `>=2.2.0` | 2.2.0 | Yes |
| `click` | `>=8.1.3` | 8.5.0 | Yes |
| `blinker` | `>=1.9.0` | 1.9.0 | Yes |
| `markupsafe` | `>=2.1.1` | 3.0.4 | Yes |
| `python` | `>=3.9` (Flask's own floor) | project floor `>=3.12` | Yes — the project is stricter than the framework |

Floors read from the installed Flask 3.1.3 distribution metadata [web]. Werkzeug 3.1.9 requires `markupsafe>=2.1.1` and Jinja2 3.1.6 requires `MarkupSafe>=2.0`, both satisfied by the single 3.0.4 pin.

The components only work in the arrangement the factory imposes, and these are the integration requirements a change must respect:

- **Configuration before everything else.** `SECRET_KEY` must be resolved before any view flashes, and `DATABASE` must be resolved to an absolute path before `db.init_app` runs, because `get_db()` uses the value exactly as configured (`app/__init__.py:135-146`, `app/db.py:119-125`).
- **Data layer before the schema bootstrap.** `ensure_schema()` runs inside an application context after `db.init_app`; a failure is translated through `db.unusable_database_error` into a `click.ClickException` (`app/__init__.py:168-172`). The same translation covers `OSError` from creating the database's folder (`:140-143`).
- **Vocabulary before the first render.** The five Jinja globals are published before blueprints are registered, so no template can render against a missing `FIELD_LIMITS` or `TASK_STATUSES` (`app/__init__.py:154-160`).
- **Blueprints without prefixes, endpoints fixed by name.** Templates and the 405 handler address `dashboard.index`, `tasks.list`, `tasks.detail`, `tasks.add_comment`, `tasks.set_assignee`, `tasks.set_status` and `project.view`; renaming a view breaks the shell's active-link logic and the redirect (`app/templates/base.html:64-66`, `app/__init__.py:58-60`).
- **Two commands registered exactly once.** `init-db` and `seed-db` are added by `db.init_app`; a second registration makes `flask --app app` fail with "Command already registered" (`app/db.py:283-292`, `app/__init__.py:20-22`).
- **The dev server is development-only.** Werkzeug's development server is what `flask --app app run` starts; upstream documentation states it is not designed to be secure, stable or efficient and must not be used in production [web]. Nothing in the repository configures an alternative.

### 3.2.4 Library Layering

```mermaid
flowchart TD
    subgraph Application["Taskboard application code - Python 3.12+"]
        AppPkg["app/ package: factory, blueprints, services, validation, templating, db"]
        SeedScript["seed.py: sample-data loader"]
        Templates["14 Jinja templates + app.css"]
    end
    subgraph Runtime["Runtime dependencies - requirements.txt"]
        Flask["Flask 3.1.3"]
        Werkzeug["Werkzeug 3.1.9 - WSGI toolkit and dev server"]
        Jinja2["Jinja2 3.1.6 - autoescaping template engine"]
        MarkupSafe["MarkupSafe 3.0.4 - escaping primitives"]
        ItsDangerous["itsdangerous 2.2.0 - signed session cookie"]
        Click["click 8.5.0 - CLI framework"]
        Blinker["blinker 1.9.0 - signals"]
    end
    subgraph Stdlib["Python standard library"]
        Sqlite3Mod["sqlite3 - the only database client"]
        OtherStdlib["os, datetime, re, logging, dataclasses, pathlib, typing"]
    end
    subgraph TestTime["Test-time dependencies - requirements-dev.txt"]
        Pytest["pytest 9.1.1"]
        PytestCov["pytest-cov 7.1.0"]
        CoveragePy["coverage 7.17.0"]
    end
    SqliteFile[("SQLite 3.45.1 file: instance/taskboard.sqlite3 plus -wal and -shm")]

    AppPkg --> Flask
    Templates --> Jinja2
    SeedScript --> Sqlite3Mod
    AppPkg --> OtherStdlib
    Flask --> Werkzeug
    Flask --> Jinja2
    Flask --> ItsDangerous
    Flask --> Click
    Flask --> Blinker
    Werkzeug --> MarkupSafe
    Jinja2 --> MarkupSafe
    AppPkg --> Sqlite3Mod
    Sqlite3Mod --> SqliteFile
    PytestCov --> Pytest
    PytestCov --> CoveragePy
    Pytest --> AppPkg
```

### 3.2.5 Deliberately Absent Frameworks and Libraries

Each absence below is a decision visible in the code rather than an unfinished integration; the column on the right records what performs the function instead.

| Not present | What stands in its place | Evidence |
|---|---|---|
| ORM or query builder (SQLAlchemy, Flask-SQLAlchemy) | Static SQL text in `app/services/` over the stdlib `sqlite3` module, with every value bound and results mapped to frozen dataclasses | `app/services/*.py`, `app/models.py:68-155`, `app/db.py:123` |
| Form or validation framework (WTForms, Flask-WTF) | Five hand-written parsers in `app/validation.py` returning `(values, errors)` plus all sixteen `MSG_*` sentences | `app/validation.py`; `app/blueprints/` |
| CSS framework (TailwindCSS, Bootstrap) | One hand-written stylesheet whose every visual value is a `:root` custom property and whose class names are a contract with the templates | `app/static/css/app.css:1-25` |
| Client-side framework and bundler (React, Vue, TypeScript, webpack, Vite) | Server-rendered templates, form posts and server-built links; no script element exists in the tree | `app/templates/base.html:15-17`, `:53-57` |
| Production WSGI server (gunicorn, waitress, uWSGI, hypercorn) | Werkzeug's development server started by `flask --app app run` — development use only | `requirements.txt:9`; Flask deployment guide [web] |
| Migration tool (Alembic, Flask-Migrate) | `app/schema.sql` carrying its own child-first `DROP TABLE IF EXISTS` statements and executed at start-up, by `init-db` and by `seed-db` | `app/schema.sql:1-14`; `app/db.py:179-218` |
| Environment-file loader (python-dotenv) | Two environment variables read directly with `os.environ`, both with working defaults; `.env` is gitignored but nothing loads it automatically | `app/config.py:54-55`; `.gitignore:37-38` |
| Flask test plugin (pytest-flask) | Flask's own `test_client()` and `test_cli_runner()` behind four chained fixtures | `tests/conftest.py`; `requirements-dev.txt:6` |
| HTTP client (requests, httpx) | Nothing — the application makes no outbound request | text search of `app/` and `seed.py` |
| Authentication or authorization framework (Flask-Login, Auth0 SDK) | Nothing — there are no accounts, no sign-in and no CSRF tokens; safety rests on binding to the loopback interface | `app/config.py:54-58`; delivery guide Sections 1.4 and 6 |
| AI or agent framework (LangChain) | Nothing — the product has no model integration, no prompt and no vector store | `requirements.txt`; `requirements-dev.txt` |

## 3.3 Open Source Dependencies

Fourteen open-source packages are declared across two files, every one pinned to an exact version with `==`. Seven form the runtime closure of the application (`requirements.txt`); seven more are test-time only (`requirements-dev.txt`, which pulls the runtime file in with `-r requirements.txt`). Nothing else is installed, vendored or loaded at run time.

### 3.3.1 Registry and Installation Contract

| Property | Value | Evidence |
|---|---|---|
| Registry | The Python Package Index (PyPI) default index; no alternate index, `--find-links` or credential is configured | `pip config list` on the checkout returns nothing; `requirements*.txt` carry no index directive |
| Pin style | Exact `==` on all fourteen packages; no ranges, extras, environment markers or per-package hashes | `requirements.txt:8-14`, `requirements-dev.txt:4-25` |
| Declared installation | `pip install -r requirements-dev.txt` — the runtime file is never installed alone | `requirements.txt:1-5` |
| Packaging metadata | `pyproject.toml` declares no `[project.dependencies]`, no `[build-system]` and no entry points, so the requirement files are the only dependency source | `pyproject.toml:1-5` |
| Lock file | None — no `requirements.lock`, `Pipfile.lock`, `poetry.lock` or `uv.lock` exists in the checkout | file census of the repository |
| Verification step | `python -m pip check` after any pin change | delivery guide Appendix F |

The contract matters because the pins are load-bearing at run time, not just for reproducibility. In the environment used to inspect this checkout, `pytest-cov` was not installed, and the documented invocation therefore failed before collecting a single test with `unrecognized arguments: --cov=app --cov-branch --cov-report=term-missing`; running the same suite with the configured `addopts` suppressed collected and passed all 503 cases. Installing through `requirements-dev.txt` is what supplies the plugin the `pyproject.toml` options require.

### 3.3.2 Runtime Dependency Set (7 pins)

| Package | Version | Direct need in this product |
|---|---|---|
| Flask | 3.1.3 | The web framework: factory, blueprints, Jinja integration, flash, CLI, test client |
| Werkzeug | 3.1.9 | WSGI toolkit and development server; `HTTPException` for the error handlers, `url_map.bind_to_environ` for the 405 redirect |
| Jinja2 | 3.1.6 | Template engine for the 14 templates, with autoescaping on |
| itsdangerous | 2.2.0 | Signs the session cookie that carries flash messages |
| MarkupSafe | 3.0.4 | Escaping machinery behind Jinja autoescaping |
| click | 8.5.0 | Command framework for `init-db` and `seed-db`; `ClickException` for database misconfiguration |
| blinker | 1.9.0 | Signal support Flask imports at start-up; not imported by application code |

These are, in effect, "Flask and its runtime closure": Flask's own metadata declares `werkzeug>=3.1.0`, `jinja2>=3.1.2`, `itsdangerous>=2.2.0`, `click>=8.1.3`, `blinker>=1.9.0` and `markupsafe>=2.1.1` [web]. Pinning the closure directly means a transitive release cannot change the installed set without an edit to `requirements.txt`.

### 3.3.3 Test-Time Dependency Set (7 additional pins)

| Package | Version | Role |
|---|---|---|
| pytest | 9.1.1 | The runner: fixtures, parametrization, plain asserts; uses Flask's own test client, so no plugin |
| pytest-cov | 7.1.0 | Runs the suite under coverage and applies the floor configured in `pyproject.toml` |
| coverage | 7.17.0 | Measurement engine, run with branch coverage over the `app` package |
| iniconfig | 2.3.1 | Parses the pytest configuration file |
| packaging | 26.3 | Version parsing and comparison inside pytest |
| pluggy | 1.7.0 | Plugin hook machinery used by pytest and pytest-cov |
| Pygments | 2.21.0 | Syntax highlighting for assertion output |

The last four pins are transitive dependencies of pytest that the project never imports; they are pinned explicitly so the test environment is as reproducible as the runtime one. Each pin's purpose is recorded inline in `requirements-dev.txt:6-25`.

### 3.3.4 Version Currency and Observed Drift

| Package | Pinned | Newest release in its line | Status |
|---|---|---|---|
| Flask / Werkzeug / Jinja2 | 3.1.3 / 3.1.9 / 3.1.6 | same | Current |
| itsdangerous / MarkupSafe / blinker | 2.2.0 / 3.0.4 / 1.9.0 | same | Current |
| pytest-cov | 7.1.0 | same | Current |
| click | 8.5.0 | 8.5.1 | One patch behind |
| pytest | 9.1.1 | 9.2.0 | One minor behind |
| coverage | 7.17.0 | 7.18.0 | One minor behind |

Latest-release comparison from the projects' PyPI release feeds [web]. No CI job, scheduled task or bot updates these pins, so currency depends on a maintainer editing the manifests.

### 3.3.5 Supply-Chain Posture and Security Implications

- **Exact pins give reproducibility, not verification.** No hash is recorded and no `--require-hashes` mode is used, so the integrity of an installation rests on the index serving the expected artifact; a compromised or substituted package of the same version would be installed silently.
- **No automated vulnerability scanning.** The repository contains no CI pipeline, no dependency-update configuration and no scanner configuration (`pyproject.toml` holds only the project, pytest and coverage tables), so a published advisory reaches the product only through a human reading it and editing a pin.
- **Small surface is the main control.** No package in the closure performs network I/O, parses untrusted binary formats or executes third-party templates; the runtime set is Flask plus four Pallets libraries, and the tests-only set is pytest and its dependencies.
- **The dev set never ships.** There is no deployment artifact, so `pytest-cov`, `coverage` and the other test-time pins are present only in a developer's virtual environment.
- **Licensing is undeclared.** `pyproject.toml` carries no `license` field and no classifiers, so the aggregate licence position of the dependency set is not recorded anywhere in the repository.
- **No vendored or third-party front-end assets.** The single stylesheet is hand-written and the favicon is an empty `data:` URI (`app/templates/base.html:56-57`), so no CDN, web font or bundled JavaScript library participates in the product's supply chain.

## 3.4 Third-Party Services

Taskboard integrates with no third-party service. There is no external API call, no identity provider, no monitoring or error-reporting SaaS, no message broker, no mail transport and no cloud service of any kind. The delivery guide records the same conclusion for the running system — "The application has no external integrations — no third-party API, message broker or network service" (`blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md:125`).

### 3.4.1 Evidence of Absence

| Check | Result |
|---|---|
| Package manifests | `requirements.txt` and `requirements-dev.txt` name only Flask, four Pallets libraries and pytest's own closure — no vendor SDK, no HTTP client, no driver for a remote database |
| Source imports | The complete third-party import surface of `app/`, `seed.py` and `tests/` is `flask`, `werkzeug`, `click` and `pytest`; nothing else is imported |
| Text search for service clients | Searches across all Python, SQL, template, stylesheet and manifest files for `auth0`, `boto3`, `aws`, `pymongo`, `mongo`, `langchain`, `openai`, `sentry`, `redis`, `celery`, `rabbitmq`, `kafka`, `stripe`, `sendgrid`, `twilio`, `datadog`, `newrelic`, `prometheus`, `jwt`, `oauth`, `bcrypt`, `argon2`, `requests.`, `httpx`, `urllib.request` and `smtp` return no match in code |
| Outbound requests from the browser | The page loads one same-origin stylesheet and an empty `data:` favicon; no CDN, font, image or script is fetched (`app/templates/base.html:56-57`) |
| Network sockets | No `socket`, `http.client` or `urllib.request` usage exists under `app/` or in `seed.py` |

### 3.4.2 The Complete External Surface

What a running instance exposes and consumes is confined to four contact points, none of which is a service dependency:

| Contact point | Direction | Detail |
|---|---|---|
| HTTP port | Inbound | The Flask application served by `flask --app app run`; documented runs bind `127.0.0.1` only (`delivery guide:290-296`) |
| SQLite file | Local disk | `instance/taskboard.sqlite3` by default, overridable with `DATABASE` (`app/config.py:35`, `:54`) |
| Environment variables | Process | `DATABASE` and `SECRET_KEY`, both with working defaults, so the application starts unconfigured (`app/config.py:38-62`) |
| Flask CLI | Operator console | `flask --app app run`, `init-db`, `seed-db` (`app/db.py:249-292`) |

### 3.4.3 Authentication and Authorization

There is none, and the absence is structural rather than deferred:

- No account, credential, role or permission model exists in the schema — the four tables are `project`, `member`, `task` and `comment`, with no user or session table (`app/schema.sql:22-82`).
- The Flask session carries flash text only. `SECRET_KEY` signs that cookie, and the shipped fallback is deliberately fake — `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` (`app/config.py:29-32`) — so an operator who does not set a real key signs cookies with a value published in the repository.
- The two cookie flags that are set are `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True`; `SESSION_COOKIE_SECURE` is not set, so the cookie would also travel over plain HTTP (`app/config.py:56-57`).
- No CSRF token exists on any of the seven write endpoints, and comment authorship is a form field rather than a session identity.

The consequence is stated plainly in the delivery guide's risk register (`:204`): every write endpoint is open to anything that can reach the port, and the mitigation is to keep the server on `127.0.0.1` until accounts and tokens are added.

### 3.4.4 Monitoring and Observability

Observability is the Python standard library's `logging` module reached through `app.logger`, with no agent, no collector and no metrics endpoint:

| Signal | What exists | Evidence |
|---|---|---|
| Start-up record | One INFO line naming the event without the database path, plus a DEBUG line carrying the resolved path | `app/__init__.py:41-53`, `:129-130`, `:216-217` |
| Schema and seed records | INFO record when the schema is applied or the dataset loaded; DEBUG record names the file | `app/db.py:96-102`, `:193`, `:279-280` |
| Log level | Raised from NOTSET to INFO only when the caller has not chosen a level, so a DEBUG caller still receives the path records | `app/__init__.py:123-130` |
| Handler and destination | Flask's default handler and propagation to the root logger — stderr on the console; nothing is shipped anywhere | `app/__init__.py:123-128` (the code deliberately adds no logging configuration) |
| Health or metrics endpoint | None — the URL map holds 12 rules, all of them product screens or write actions | `app/blueprints/*.py` route decorators |
| Failure reporting | The 500 handler renders `errors/500.html`; no traceback, exception text or filesystem path reaches the page, and nothing is sent off-host | `app/__init__.py:192-195` |

The security implication runs in both directions. Information leakage is minimised because paths appear only at DEBUG and error pages carry no traceback; but there is no alerting, no latency or error-rate history and no audit trail, so an incident is discovered by whoever notices the board misbehaving.

### 3.4.5 Cloud Services

No cloud provider participates. The application writes to a local file, reads two process environment variables, and binds a loopback port. No AWS service, object store, managed database, queue, secret manager or hosted CI runner is referenced in any file — consistent with the total absence of Terraform, container and pipeline definitions recorded in 3.6.

### 3.4.6 Integration Requirements If a Service Is Added

Any future integration would have to introduce capability the stack does not currently contain: an HTTP client or vendor SDK in `requirements.txt` (none exists), outbound network egress from a process that today opens no socket, credentials handling beyond the two environment variables, and — because the application has no authentication — an authorization boundary in front of the port. None of these prerequisites is present, so a service integration is a stack change, not a configuration change.

## 3.5 Databases &amp; Storage

Storage is a single SQLite database file accessed through the Python standard library. There is no database server, no second datastore, no cache tier, no object store and no session store: the one file holds the project, its members, the tasks and their comments, and the only other persisted state in the system is the signed cookie that carries flash text.

### 3.5.1 Primary Datastore

| Property | Value | Evidence |
|---|---|---|
| Engine | SQLite, in-process, no server and no credentials | `app/db.py:123` is the only `sqlite3.connect` call under `app/` |
| Version in use | SQLite 3.45.1 with `sqlite3` module 2.6.0 | measured on this checkout through `sqlite3.sqlite_version` |
| Default location | `instance/taskboard.sqlite3`, relative to the repository root | `app/config.py:35` (`DEFAULT_DATABASE`) |
| Override | The `DATABASE` environment variable; an empty value is treated as unset | `app/config.py:54` |
| Path resolution | A relative value is joined onto `os.path.dirname(app.root_path)` — the repository root, deliberately not Flask's `instance_path` — and written back as an absolute path | `app/config.py:65-95`, `app/__init__.py:135-139` |
| Directory creation | `os.makedirs(os.path.dirname(database_path), exist_ok=True)` at start-up; an `OSError` becomes a one-line CLI error | `app/__init__.py:140-143` |
| Version control | Excluded — `.gitignore` covers `instance/`, `*.sqlite3` and the `-wal`, `-shm`, `-journal` sidecars | `.gitignore:6-15` |
| Second connection source | `seed.py` opens its own connection to the path it is handed, because the loader runs outside any application context | `seed.py:349` |

The default is a disposable file: it is created with its schema on first run, rebuilt by `seed-db` at any time, and never committed.

### 3.5.2 Data Model and Physical Schema

`app/schema.sql` is the single home of the DDL: four tables and four indexes, executed rather than restated.

| Table | Purpose | Constraints that carry rules |
|---|---|---|
| `project` | The one project record | `id INTEGER PRIMARY KEY CHECK (id = 1)` makes "one project" structural; both dates are `TEXT NOT NULL` with a `GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'` shape check and `date(…)` calendar validation; `created_at`/`updated_at` default to `datetime('now')` |
| `member` | Team members a task is assigned to and a comment is attributed to | `name` and `role` bounded to 1–80 characters in the schema because no form posts a member; `email` is `UNIQUE` and is how the seed data names an assignee |
| `task` | The work itself | `status` closed by `CHECK (status IN ('pending','in_progress','completed'))`; nullable `project_id` and `assignee_id` foreign keys (so "unassigned" is `NULL`, not a placeholder); nullable `deadline` with the same date `GLOB` |
| `comment` | Comments on a task | `task_id` is `NOT NULL REFERENCES task(id) ON DELETE CASCADE`; `author_id` references `member(id)`; body text stored verbatim |

Indexes match the read paths: `idx_task_status` (status filter and dashboard aggregate), `idx_task_assignee`, `idx_task_deadline` (deadline buckets) and `idx_comment_task` (`app/schema.sql:84-89`).

Values are stored in text-normalised forms rather than native date types: dates are ISO-8601 `YYYY-MM-DD`, timestamps are the UTC text SQLite writes with `datetime('now')`, and statuses are one of three lowercase tokens (`app/models.py:33-45`). Comparison-based rules — the deadline buckets, the "overdue" indicator, ordering — rely on that ordering being lexicographic.

### 3.5.3 Persistence Strategy and Lifecycle

- **Bootstrap, not migration.** The factory calls `db.ensure_schema()` inside an application context before serving, so a fresh checkout renders the dashboard, task list and project screen with empty states without any manual step; the check is a single `sqlite_master` lookup for the `task` table (`app/__init__.py:162-172`, `app/db.py:196-218`).
- **One DDL, three entry points.** `init-db` drops and recreates the schema, `seed-db` rebuilds it and inserts the sample dataset, and start-up applies it only when missing; all three execute `app/schema.sql`, which carries its own child-first `DROP TABLE IF EXISTS` statements so running it twice in a row is safe (`app/schema.sql:1-14`, `app/db.py:179-193`, `:257-280`).
- **No schema versioning.** There is no migration tool, no `alembic_version`-style table and no version column; a schema change reaches an existing database by re-running the DDL, which discards the data — acceptable only because the file is declared disposable.
- **Writes commit per service call.** Each write service executes its statement and commits, then re-reads the row so the caller renders what the database actually holds (`app/services/tasks.py:302`, `:344`, `:366`, `:388`; `app/services/projects.py:126`; `app/services/comments.py:108`). Reads of the dashboard open a deferred transaction and roll it back when they only read, so the four counts describe one snapshot (`app/services/metrics.py:86-117`).
- **Derived figures are never stored.** No counter or total is written; the dashboard recomputes from `task` on every render, so a status change cannot leave a stale number behind (`app/services/metrics.py`).

### 3.5.4 Connection, Transaction and Concurrency Model

| Setting | Value | Why it matters |
|---|---|---|
| Connection scope | One handle per application context, cached on `flask.g` under `_DB_KEY`; closed by the `teardown_appcontext` hook | A page that reads a task, its comments and its assignee uses one handle; a request that never touches the database opens none (`app/db.py:105-134`, `:162-176`) |
| Row factory | `sqlite3.Row` | Services read columns by name, so a query's column order cannot matter (`app/db.py:126`) |
| Foreign keys | `PRAGMA foreign_keys = ON` per connection | SQLite defaults the pragma off; without it the schema's `REFERENCES` and `ON DELETE CASCADE` would be documentation only (`app/db.py:127-128`) |
| Journal mode | `PRAGMA journal_mode = WAL`, stored in the file | A reader works from the last committed snapshot while a writer holds the lock, which is exactly the dashboard aggregate's pattern (`app/db.py:129-132`) |
| Busy timeout | `BUSY_TIMEOUT_SECONDS = 30.0`, passed as `connect(timeout=…)` — there is no separate `PRAGMA busy_timeout` | SQLite's five-second default can be outlasted by a seed run or another tool holding the file; a lock still held after thirty seconds surfaces as a database error and ends on the 500 page (`app/db.py:57-62`, `:121-125`) |
| Id binding | `is_sqlite_integer` rejects values outside SQLite's signed 64-bit range before binding | An out-of-range bind raises `OverflowError` instead of matching no row, which would turn an unknown id into an exception (`app/db.py:137-159`) |

Concurrency is that of one file and one process: writes serialise on the single writer lock, concurrent edits of the same row are last-writer-wins because no version column or optimistic check exists, and there is no connection pool, no read replica and no mechanism for a second application process to coordinate beyond SQLite's own locking.

### 3.5.5 Secondary Storage, Caching and Sessions

| Concern | Implementation |
|---|---|
| Caching layer | None. No Redis, Memcached, in-process cache or HTTP cache header is configured; every figure is derived per request |
| Session storage | None server-side. The Flask session holds flash text only and travels in the `itsdangerous`-signed cookie (`app/config.py:54-57`) |
| Object or file storage | None. There is no upload endpoint, no attachment table and no media directory; `app/static/` contains one stylesheet |
| Search index | None. Filtering is a parameterised `WHERE` clause over the four indexes |
| Queue or job store | None. The only batch work is the synchronous `seed-db` command |

### 3.5.6 Security, Retention and Backup Implications

- **Injection surface is closed by parameter binding.** Every statement binds its values and the clause text is static module-level strings, so filters and ids cannot alter SQL; ids are additionally range-checked (`app/db.py:137-159`, `app/services/tasks.py`).
- **No encryption at rest.** The database file is plain SQLite on the host filesystem, protected only by filesystem permissions inherited from the process umask; there is no SQLCipher option and no field-level encryption.
- **No data-deletion path exists.** The code contains no `DELETE FROM` statement, so rows accumulate; the only way to remove data is `seed-db` or `init-db`, both of which discard the whole file's contents. No retention or purge policy is stated anywhere in the repository.
- **The dataset is sample data.** `seed.py` inserts one project ("Website Redesign"), five members, twelve tasks and eight comments with deadlines expressed as day offsets from the run date, so no real personal data is required by the stack.
- **Backup is a file copy, with caveats.** Nothing in the repository provides backup or restore tooling; in WAL mode the `-wal` and `-shm` sidecars accompany the main file, and the documented recovery path is to delete an unusable file and re-run `flask --app app seed-db` (`app/db.py:89-94`).

## 3.6 Development &amp; Deployment

The development and deployment story is deliberately minimal: one interpreter, a virtual environment, two pinned requirement files, the Flask CLI and pytest. There is no build step, no container, no provisioning code and no pipeline — all four absences are verifiable from the file census, not inferred from a README (the root `README.md` is a 17-byte placeholder reading `NEW PRODUCT TEST`).

### 3.6.1 Development Toolchain

| Tool | Version | Purpose | Configured in |
|---|---|---|---|
| CPython | 3.12.3 measured; floor `>=3.12` | The only interpreter the product runs on | `pyproject.toml:5` |
| venv + pip | any recent pip | Isolated environment; installs the fourteen pins from `requirements-dev.txt` | delivery guide `:262-265` |
| Flask CLI | Flask 3.1.3 | `flask --app app run`, `init-db`, `seed-db` | `app/db.py:249-292` |
| pytest | 9.1.1 | Test runner; discovers `tests/`, imports from the repository root | `pyproject.toml:7-12` |
| pytest-cov / coverage | 7.1.0 / 7.17.0 | Branch coverage over `app` with an enforced floor | `pyproject.toml:12-30` |
| `compileall` | standard library | Fastest syntax check across the tree — `python -m compileall -q app tests seed.py` | delivery guide Appendix F |
| `pip check` | pip | Confirms the fourteen pins resolve with no broken requirement | delivery guide Appendix F |

There is no linter, formatter, type checker, static security scanner, pre-commit hook or task runner. `pyproject.toml` contains only `[project]`, `[tool.pytest.ini_options]`, `[tool.coverage.run]` and `[tool.coverage.report]`; the dependency files name no such tool; and no `tox.ini`, `Makefile`, `.pre-commit-config.yaml`, `ruff.toml`, `.flake8` or `mypy.ini` exists in the checkout. Style is consequently a review convention — PEP 8 and an 88-column house width that nothing enforces (delivery guide Appendix F).

The quality gate is the coverage floor, configured in exactly one place:

```toml
[tool.coverage.report]
fail_under = 85
precision = 2
```

with `[tool.coverage.run] branch = true` and `source = ["app"]`, and `addopts = "--cov=app --cov-branch --cov-report=term-missing"`. Two decimals are specified so the printed total and the pass/fail decision cannot disagree, and `--cov-fail-under` is deliberately absent from `addopts` (`pyproject.toml:12-15`).

### 3.6.2 Build System and Packaging

| Aspect | State | Evidence |
|---|---|---|
| Build backend | None declared. `pyproject.toml` has no `[build-system]` table, so no backend is pinned | `pyproject.toml:1-5` |
| Legacy packaging files | None — no `setup.py`, `setup.cfg`, `MANIFEST.in` or `src/` layout | file census |
| Package metadata | Name `taskboard`, version `0.1.0`, description, `requires-python = ">=3.12"`; no dependencies, no entry points, no console scripts, no license, no classifiers | `pyproject.toml:1-5` |
| Artifact production | None. No wheel or sdist is built or shipped with the repository | file census |
| Import path | The package is imported in place from the repository root; pytest is given `pythonpath = ["."]` so `app` and `seed` import under both `python -m pytest` and a bare `pytest` | `pyproject.toml:9-11` |
| Front-end build | None — no bundler, transpiler, CSS preprocessor or minifier; the stylesheet is served as written | `app/static/css/app.css:1-25` |
| Documented build step | None: "There is no build step: the package is imported directly by the Flask CLI" | delivery guide `:284` |

If someone does run `pip install .`, the `[project]` table makes pip use the setuptools backend implicitly, which is why `.gitignore` excludes `*.egg-info/`, `build/` and `dist/` (`.gitignore:23-27`). That path is not used by the application's own run procedure.

### 3.6.3 Runtime and Containerization

| Aspect | State |
|---|---|
| Runtime process | CPython running the Flask application, started by `python -m flask --app app run --host 127.0.0.1 --port 5000` (delivery guide `:290`) |
| HTTP server | Werkzeug's development server, shipped as part of the Werkzeug 3.1.9 pin; upstream documentation states it is not designed to be secure, stable or efficient and must not be used in production [web] |
| Production WSGI server | None pinned or configured — no gunicorn, waitress, uWSGI, hypercorn or mod_wsgi |
| Containerization | None. No `Dockerfile`, `Dockerfile.*`, `.dockerignore`, `docker-compose.yml`, `compose.yaml` or Kubernetes manifest exists |
| Process supervision | None. No `Procfile`, systemd unit, supervisor config or init script |
| Reverse proxy | None configured; the interface is served directly on a loopback port |
| Operating requirement | A host with CPython 3.12 or newer and a writable directory for the SQLite file; nothing else |

Consequently the application has exactly one supported run mode — a developer-started process on the machine that holds the database — which matches the security posture recorded in 3.4.3: with no authentication and no CSRF token, binding beyond `127.0.0.1` is the single change that would expose every write endpoint.

### 3.6.4 CI/CD

No continuous integration or continuous delivery configuration exists in the repository. There is no `.github/` directory (and therefore no workflow file), no `.gitlab-ci.yml`, `Jenkinsfile`, `.travis.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml` or `circleci` config, and no deployment script. Git history shows pull requests being merged (`f2895b9`, `f640c54`, `09a6eef`), so review happens on the hosting platform, but nothing in the tree runs automatically on a push.

| Pipeline stage | Present | What would be needed |
|---|---|---|
| Dependency install | No | `pip install -r requirements-dev.txt` on a CPython 3.12 runner |
| Test and coverage gate | No (configuration only) | `python -m pytest`, which applies `fail_under = 85` with `precision = 2` over branch coverage of `app` |
| Static analysis, lint, type check | No | A tool would first have to be chosen and added — none is declared |
| Dependency vulnerability scanning | No | An auditor or index-level scanner; no configuration exists |
| Artifact build | No | Nothing is built; there is no packaging step to publish |
| Deployment | No | No target environment, no container, no provisioning and no release procedure |

The gate that a pipeline would enforce is already specified, so a pipeline is additive rather than a redesign: install the pinned requirements with pytest-cov present, then run `python -m pytest`, which fails below 85% coverage and reports missing lines with `show_missing = true`. In the inspected environment the 503 cases pass (`python3 -m pytest -o addopts='' -q` → 503 passed), and the coverage floor itself could not execute because `pytest-cov` was not installed there.

### 3.6.5 Configuration and Secret Management

| Item | Mechanism | Evidence |
|---|---|---|
| Settings source | Code, not files: `config_mapping()` returns a five-key dict layered over defaults, optionally overridden by a caller-supplied mapping | `app/config.py:38-62`, `app/__init__.py:121` |
| Environment variables | `DATABASE` and `SECRET_KEY` only, both optional with working defaults | `app/config.py:54-55` |
| Fixed defaults | `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING = False` | `app/config.py:56-58` |
| `.env` handling | `.env` and `.env.*` are gitignored, but no dotenv loader is a dependency, so variables must be exported into the process environment | `.gitignore:37-38`; `requirements.txt` |
| Secret storage | None. No vault, secret manager, encrypted config or credential file; `SECRET_KEY` falls back to the visibly fake `dev-only-insecure-secret-key` | `app/config.py:29-32` |
| Secret rotation | Not applicable — there is one setting, and two instances sharing the fallback would accept each other's cookies | delivery guide Appendix E |
| Test isolation | Tests inject `TESTING`, a temporary `DATABASE` and a test-only `SECRET_KEY` instead of touching the real database | `tests/conftest.py` |

Security implications are direct: the shipped secret is insecure by inspection rather than by accident, the session cookie is not marked `Secure`, and the only secrets discipline available is the operator exporting variables before starting the process. The one mitigating design choice is that the resolved database path is logged at DEBUG only, so INFO logs carry no filesystem path (`app/__init__.py:41-53`).

### 3.6.6 Deployment Topology

```mermaid
flowchart LR
    subgraph Host["Operator host - single machine"]
        Browser["Browser: links and form posts only"]
        subgraph Venv["Virtual environment .venv"]
            Python["CPython 3.12.x"]
            FlaskCLI["Flask CLI: python -m flask --app app"]
            DevServer["Werkzeug development server 127.0.0.1:5000"]
            AppCode["taskboard package imported in place"]
        end
        EnvVars["Process environment: DATABASE, SECRET_KEY"]
        DBFile[("instance/taskboard.sqlite3 with -wal and -shm sidecars")]
        Venv2["requirements-dev.txt: 14 exact pins installed by pip"]
    end
    Browser -->|"HTTP on loopback"| DevServer
    DevServer --> AppCode
    AppCode --> Python
    FlaskCLI --> AppCode
    EnvVars --> AppCode
    Venv2 --> Venv
    AppCode -->|"sqlite3 module, WAL, 30 s busy timeout"| DBFile
```

Nothing outside the host participates: no load balancer, no container registry, no managed database, no secret store, no monitoring collector and no third-party endpoint.

### 3.6.7 Reference Stack Reconciliation

The stack supplied as a starting reference is a multi-platform cloud template. Only the two backend entries correspond to this repository; the other fourteen have no counterpart, and the product's own stack supplies capabilities the reference does not name (Werkzeug, Jinja2, MarkupSafe, itsdangerous, click, blinker, SQLite, pytest).

| Reference item | Present | What this repository actually uses | Evidence |
|---|---|---|---|
| Backend language — Python | Yes | CPython 3.12+ (3.12.3 measured); 16 modules under `app/`, plus `seed.py` | `pyproject.toml:5` |
| Backend framework — Flask | Yes | Flask 3.1.3 as the only framework, with three blueprints and no extensions | `requirements.txt:8`; `app/__init__.py` |
| Database — MongoDB | No | SQLite 3.45.1 in one file through the standard-library `sqlite3` module | `app/db.py:123`; `app/schema.sql` |
| Authentication — Auth0 | No | No authentication, authorization or identity provider at all; the session carries flash text only, and exposure is bounded by binding to loopback | `app/config.py:54-58`; 3.4.3 |
| AI framework — LangChain | No | No model integration, prompt, embedding or vector store anywhere in the tree | `requirements.txt`; `requirements-dev.txt` |
| Web frontend — React with TypeScript | No | Server-rendered Jinja2 templates with form posts; no JavaScript, no TypeScript, no bundler | `app/templates/` |
| CSS framework — TailwindCSS | No | One hand-written 898-line stylesheet with `:root` custom properties | `app/static/css/app.css` |
| Mobile/cross-platform — React Native with TypeScript | No | No mobile client; the only responsive behaviour is one `@media (max-width: 640px)` breakpoint | `app/static/css/app.css:862` |
| iOS — Swift | No | No Swift source file exists | file census |
| Android — Kotlin | No | No Kotlin source file exists | file census |
| macOS — Objective-C | No | No Objective-C source file exists | file census |
| Desktop — ElectronJS | No | No Node.js project, `package.json` or Electron main process exists | file census |
| Cloud platform — AWS | No | No AWS SDK, service reference or cloud resource definition; the database is a local file | text search; 3.4.5 |
| Containerization — Docker | No | Virtual environment plus the Flask CLI; no image definition of any kind | 3.6.3 |
| Infrastructure as Code — Terraform | No | No `*.tf` or `*.tfvars` file and no provisioning tool | file census |
| CI/CD — GitHub Actions | No | No workflow file; the coverage gate exists only as `pyproject.toml` configuration | 3.6.4 |

Two of sixteen reference items are adopted, and both are backend. Everything the product actually runs on is either the Python standard library, Flask and its four Pallets dependencies, or pytest — a stack whose entire runtime surface is seven pinned packages and one SQLite file.

## 3.7 References

### Files and folders inspected

- `pyproject.toml` — package metadata (`taskboard` 0.1.0, `requires-python = ">=3.12"`), absence of `[build-system]` and dependencies, the pytest options (`testpaths`, `pythonpath`, `addopts`) and the coverage gate (`branch`, `source`, `fail_under = 85`, `precision = 2`).
- `requirements.txt` — the seven exact runtime pins and the instruction to install through `requirements-dev.txt`.
- `requirements-dev.txt` — the seven additional test-time pins, each with its stated purpose, and the suite invocation.
- `.gitignore` — exclusion of `instance/`, `*.sqlite3*` and the WAL/journal sidecars, bytecode, build output and `.env` files.
- `README.md` — 17-byte placeholder (`NEW PRODUCT TEST`): the repository carries no product-level setup or stack documentation at the root.
- `Welcome.py` — 27-byte non-product script; evidence that no second entry point imports the application.
- `seed.py` — stdlib-only sample-data loader, its own `sqlite3` connection, `SCHEMA_PATH`, day-offset dataset.
- `app/__init__.py` — the factory: Flask construction, configuration layering, logger level, database path resolution, `db`/`templating` wiring, Jinja globals, schema bootstrap, blueprint registration and the 400/404/500/405 handlers.
- `app/config.py` — the five-key configuration mapping, `DEV_SECRET_KEY`, `DEFAULT_DATABASE`, cookie flags and `resolve_database_path`.
- `app/db.py` — the only `sqlite3.connect` call under `app/`, `sqlite3.Row`, `PRAGMA foreign_keys`, WAL, `BUSY_TIMEOUT_SECONDS = 30.0`, `is_sqlite_integer`, `unusable_database_error` and the `init-db` / `seed-db` commands.
- `app/schema.sql` — the four tables, four indexes, `CHECK (id = 1)`, date `GLOB` checks, status enumeration, `ON DELETE CASCADE` and the child-first drops.
- `app/models.py` — frozen dataclasses and the status/deadline vocabularies (storage formats for dates, timestamps and statuses).
- `app/templating.py` — the four Jinja filters, `app_path` and `format_deadline` globals, `reference_day`, the `MONTHS` tuple and `SOON_WINDOW_DAYS`.
- `app/validation.py` — the parsers, `FIELD_LIMITS`, the sixteen `MSG_*` messages, the ASCII date-shape check and the 19-digit member-id cap.
- `app/blueprints/dashboard.py`, `app/blueprints/tasks.py`, `app/blueprints/project.py` — the three blueprint objects and every route decorator, establishing the write surface.
- `app/services/tasks.py`, `app/services/projects.py`, `app/services/comments.py`, `app/services/metrics.py` — static SQL text, per-write commits, the read snapshot in `metrics.py` and the absence of any `DELETE` statement.
- `app/static/css/app.css` — the single stylesheet: `:root` custom properties, no framework, no preprocessor, one `@media (max-width: 640px)` breakpoint at line 862.
- `app/templates/base.html` — the page shell: `charset`/viewport meta, the `data:` favicon, the single stylesheet link, and the statement that the application ships no JavaScript.
- `tests/conftest.py` — the four chained fixtures, the test-only secret key and the temporary database per test.
- `tests/test_validation.py` — the parser cases, including the 4300-digit `int` conversion limit and the ASCII date-shape rules.
- `app/`, `app/blueprints/`, `app/services/`, `app/static/`, `app/templates/` (with `tasks/`, `errors/`, `partials/`), `tests/`, `blitzy/documentation/` — folder contents used to establish the 14-template tree, the single-asset static folder, the 16 application modules and the nine-file test package.
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the recorded run steps (`flask --app app run --host 127.0.0.1 --port 5000`), the absence of external integrations (line 125), the loopback-only risk acceptance (line 204), and Appendices D (technology versions) and F (developer tools, coverage gate, style policy).

### Web sources consulted for external facts

- [web] Python Software Foundation, *Status of Python versions* and *Download Python* (`devguide.python.org/versions/`, `python.org/downloads/`) — Python 3.12 is in security-fix-only status with end-of-life in 2028-10.
- [web] PyPI metadata for Flask 3.1.3 (`pypi.org/pypi/flask/json`) — `Requires-Python >=3.9` and the dependency floors `werkzeug>=3.1.0`, `jinja2>=3.1.2`, `itsdangerous>=2.2.0`, `click>=8.1.3`, `blinker>=1.9.0`, `markupsafe>=2.1.1`.
- [web] Flask 3.1.x documentation, *Deploying to Production*, and Werkzeug 3.1.x documentation, *Serving WSGI Applications* — the built-in development server must not be used in production.
- [web] PyPI release feeds for `click`, `pytest`, `coverage`, `flask`, `werkzeug`, `jinja2`, `itsdangerous`, `markupsafe`, `blinker`, `pytest-cov` — current release in each line, establishing that click 8.5.0, pytest 9.1.1 and coverage 7.17.0 are one release behind while the remaining pins are current.


# 4. Process Flowchart

## 4.1 Actors, System Boundaries and Workflow Inventory

### 4.1.1 Actors and Touchpoints

Taskboard has two actors and no third-party participant. Both act on one Flask process and one SQLite file.

| Actor | How it enters the system | Touchpoints |
|---|---|---|
| **Reviewer** (the person using the product) | An ordinary browser request; no account, login or session identity exists | Navigation in `app/templates/base.html`; the four dashboard metric cards; the project form; the task list filter bar and per-row status form; the create/edit task form; the detail page's status, assign and comment forms; the flash region; the three error pages |
| **Operator** (whoever runs the process) | The Flask CLI and two environment variables | `flask --app app run`, `flask --app app init-db`, `flask --app app seed-db` (`app/db.py:249-280`); `DATABASE` and `SECRET_KEY` (`app/config.py:53-59`) |

The reviewer identity is deliberately absent from the workflow: a text search of `app/` for account, login, password or token handling returns no authentication code, and no template carries a user name. The only per-visitor state is the Flask session cookie, which is signed with `SECRET_KEY` (`app/config.py:55`) and holds flash text alone — `partials/_flash.html:26` pops it on the next render.

The touchpoints correspond to the features catalogued in §2.1: project administration (F-001), task lifecycle (F-002, F-003, F-004, F-005), assignment and deadlines (F-006, F-007), collaboration (F-008), reporting (F-009), the read-only member directory (F-010) and the shell every screen renders inside (F-014).

### 4.1.2 System Boundaries

| Boundary | Inside | Outside |
|---|---|---|
| Process | One Flask application built by `create_app()` (`app/__init__.py:90-218`); blueprint, validation, service and template layers all live in `app/` | No worker process, scheduler, message broker or second application instance |
| Persistence | One SQLite file at the resolved `DATABASE` path, opened only by `app/db.py:123` and by `seed.py:349` | No database server, cache tier, object store or search index (§3.5.5) |
| Client | Server-rendered HTML and one stylesheet, `app/static/css/app.css` | No JavaScript, no build step, no vendored asset — every write is a form submit (`app/templates/` contains no `<script>` element) |
| Interfaces | Eleven HTML route rules plus the `/static/<path:filename>` rule, verified against the running application's URL map | No JSON API, no webhook, no outbound HTTP call: `requirements.txt` pins only the Flask stack, and no module under `app/` imports an HTTP client |
| Identity and authorization | Closed-set and existence checks inside each view | No authentication, no role model, no CSRF token field on any form |

Everything a workflow needs therefore completes inside one request: a view parses the request, calls services, the services run parameterised statements on the context's connection, and Jinja renders the result. Nothing is queued for later and nothing leaves the host.

### 4.1.3 Workflow Inventory

| # | Workflow | Entry point | Handler | Writes | Feature |
|---|---|---|---|---|---|
| 1 | Dashboard read | `GET /` | `dashboard.index` (`app/blueprints/dashboard.py:37-55`) | No | F-009 |
| 2 | Project record read and save | `GET`, `POST /project` | `project.view` (`app/blueprints/project.py:71-103`) | POST only | F-001 |
| 3 | Task board read and filter | `GET /tasks` | `tasks.task_list` (`app/blueprints/tasks.py:307-345`) | No | F-004 |
| 4 | Task creation | `GET /tasks/new`, `POST /tasks` | `tasks.task_create` (`app/blueprints/tasks.py:353-385`) | POST only | F-002 |
| 5 | Task detail read | `GET /tasks/<int:task_id>` | `tasks.task_detail` (`app/blueprints/tasks.py:388-404`) | No | F-004, F-008 |
| 6 | Task editing | `GET /tasks/<int:task_id>/edit`, `POST /tasks/<int:task_id>` | `tasks.task_edit` (`app/blueprints/tasks.py:411-443`) | POST only | F-003 |
| 7 | Status change | `POST /tasks/<int:task_id>/status` | `tasks.task_set_status` (`app/blueprints/tasks.py:446-475`) | Yes | F-005 |
| 8 | Assignment change | `POST /tasks/<int:task_id>/assign` | `tasks.task_set_assignee` (`app/blueprints/tasks.py:478-513`) | Yes | F-006 |
| 9 | Comment append | `POST /tasks/<int:task_id>/comments` | `tasks.task_add_comment` (`app/blueprints/tasks.py:516-541`) | Yes | F-008 |
| 10 | Schema bootstrap, reset and seed | Start-up, `init-db`, `seed-db` | `db.ensure_schema`, `db.init_db`, `db.seed_db_command`, `seed.seed_database` (`app/db.py:179-280`, `seed.py:322-450`) | Yes | F-011 |
| 11 | Failure rendering | Any request that aborts | `bad_request`, `not_found`, `server_error`, `method_not_allowed` (`app/__init__.py:182-214`) | No | F-013 |

Nine product rules serve workflows 1–9; workflows 4 and 6 each pair a read rule with a write rule under one endpoint name, which is why eleven rules cover nine workflows.


## 4.2 High-Level System Workflow

### 4.2.1 Process Start-up Sequence

`create_app()` is the only assembly point and runs its steps in a fixed order, because later steps read what earlier ones established (`app/__init__.py:120-218`).

| # | Step | Evidence |
|---|---|---|
| 1 | Build `Flask(__name__, instance_relative_config=True)` and layer `config.config_mapping(test_config)` over the five documented defaults — `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING = False` | `app/__init__.py:120-121`; `app/config.py:53-62` |
| 2 | Raise the application logger from NOTSET to INFO, but only when the caller has not chosen a level | `app/__init__.py:129-130` |
| 3 | Resolve `DATABASE` against `os.path.dirname(app.root_path)` and write the absolute path back; create its parent folder. An `OSError` becomes a one-line `click.ClickException` naming the setting, the path, the reason and the fix | `app/__init__.py:135-143`; `app/db.py:221-246` |
| 4 | `db.init_app` registers the `teardown_appcontext` close hook and the two CLI commands; `templating.init_app` registers four filters and two globals | `app/db.py:283-292`; `app/templating.py:333-347` |
| 5 | Publish five Jinja globals so no template restates a vocabulary: `TASK_STATUSES`, `DEADLINE_FILTER_LABELS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `FIELD_LIMITS` | `app/__init__.py:154-160` |
| 6 | Inside an application context, `db.ensure_schema()` runs one `sqlite_master` lookup for the `task` table and executes `app/schema.sql` only when it is missing; a `sqlite3.Error` is translated the same way the folder failure is | `app/__init__.py:168-172`; `app/db.py:196-218` |
| 7 | Register the `dashboard`, `tasks` and `project` blueprints without a `url_prefix`, so each rule is the whole path | `app/__init__.py:176-178` |
| 8 | Install the 400, 404, 500 and 405 handlers on the application object, not on a blueprint | `app/__init__.py:182-214` |
| 9 | Write the INFO start-up record, and the resolved path at DEBUG only | `app/__init__.py:216-217` |

Step 6 makes a fresh checkout serve every screen without any manual step: a start-up on an initialised file costs one query, and a start-up on an empty file executes the DDL and leaves the four tables and four indexes behind.

### 4.2.2 Request Lifecycle

Every workflow in §4.1.3 traverses the same seven stages.

1. **Route match.** Werkzeug resolves the path and method against the eleven rules. Flask also answers `HEAD` on every `GET` rule, which is why the two form views test for the write method rather than for `GET` (`app/blueprints/tasks.py:373-377`, `:432-435`).
2. **Branch selection.** A view chooses its read or write branch. `tasks.create` and `tasks.edit` each pair the rule that renders the form with the rule that stores it, so a `POST` to a read path is a method mismatch rather than a second write door.
3. **Parsing.** `request.args` or `request.form` reaches one parser in `app/validation.py`, which returns `(values, errors)`: typed values for the service, and one message per offending field with `errors` empty exactly on success. The only SQL here is the member existence lookup behind `_resolve_member` (`app/validation.py:334-353`).
4. **Service call.** A write handler makes exactly one mutating call; a read handler composes the read services it needs — for example `tasks.task_list` calls `list_tasks`, `list_members` and `total_task_count` (`app/blueprints/tasks.py:339-345`).
5. **Persistence.** The service runs static SQL text with bound parameters on the connection `get_db()` caches on `flask.g`, commits a write, and re-reads the row it wrote (`app/services/tasks.py:290-307`).
6. **Rendering.** Rows become frozen dataclasses from `app/models.py`, templates read them through the four filters and two globals of `app/templating.py`, and the result extends `base.html`.
7. **Response and teardown.** The outcome is a 200 render, a 302 with one flash, or an error page; `close_db` then pops and closes the connection.

### 4.2.3 High-Level Workflow Diagram

```mermaid
flowchart TD
    subgraph Actors["Actors"]
        A1["Reviewer in a browser"]
        A2["Operator at the command line"]
    end
    subgraph App["Flask application process"]
        B1{"Route and method match a rule?"}
        B2["View parses request.args or request.form"]
        B3{"Parser returned errors?"}
        B4["Service function in app.services"]
        B5["Template render inside base.html"]
        B6["Error handler renders 400, 404, 405 or 500"]
        B7["Flash one message and redirect 302"]
        B8["CLI command: init-db, seed-db, or start-up ensure_schema"]
    end
    subgraph Store["SQLite file named by DATABASE"]
        C1["Read of project, member, task and comment"]
        C2["Single-row write, commit, then re-read"]
        C3["DDL script: drop and recreate four tables"]
    end
    A1 --> B1
    B1 -- "no" --> B6
    B1 -- "yes" --> B2
    B2 --> B3
    B3 -- "yes, data-entry post" --> B5
    B3 -- "yes, malformed filter or closed value" --> B6
    B3 -- "no" --> B4
    B4 --> C1
    B4 --> C2
    C1 --> B5
    C2 --> B7
    B7 --> A1
    B5 --> A1
    B6 --> A1
    A2 --> B8
    B8 --> C3
```

The diagram states the two structural facts the rest of this section elaborates: a rejected data-entry post re-renders the form inside the shell at 200 rather than becoming an error page, while a malformed closed value never reaches a service and ends on a rendered 400 page. The only path that writes without a service function is the operator's, which executes the DDL directly.

### 4.2.4 Decision Points and Where They Live

| Decision | Location | Branches | Feature |
|---|---|---|---|
| Is the path and method servable? | Werkzeug routing, then the 405 handler | Rendered 404, redirect to a task page, or the default 405 response | F-013 |
| Does the task named in the path exist? | `tasks.task_detail`, `tasks.task_edit`, `tasks.task_set_status`, `tasks.task_set_assignee`, `tasks.task_add_comment` | Continue, or 404 before the posted body is read | F-005, F-006, F-008 |
| Did the parser accept the submission? | `app/validation.py` | Re-render at 200 with messages, or call the service | F-001 to F-008 |
| Is a closed value inside its published set? | `is_valid_status`, `parse_task_filters` | 400 page naming the parameter, or continue | F-004, F-005 |
| Which redirect target applies to a quick action? | `_redirect_after_quick_action` | The filtered list when `origin=list`, otherwise the task's page | F-005, F-006 |
| Does the board hold any task at all? | `tasks/list.html:53-65` with `total_count` | "No tasks yet." with the create control, or "No tasks match these filters." with Clear filters | F-004 |


## 4.3 Core Business Processes

### 4.3.1 F-001 Project Record Entry and Update

One form both creates and edits the single project row, because `save_project` decides between insert and update inside one statement (`app/services/projects.py:68-74`).

```mermaid
flowchart TD
    A["GET or POST /project"] --> B{"Is the method POST?"}
    B -- "no" --> C["get_project reads row id 1"]
    C --> D{"Record present?"}
    D -- "yes" --> E["Render the stored name, description and dates with a form prefilled from them"]
    D -- "no" --> F["Render No project details yet with an empty form"]
    B -- "yes" --> G["parse_project_form reads name, description, start_date, end_date"]
    G --> H{"errors empty?"}
    H -- "no" --> I["Re-read get_project and re-render at 200 with submitted values and one message per field"]
    H -- "yes" --> J["save_project runs INSERT ON CONFLICT id DO UPDATE on row 1, then commits"]
    J --> K["Re-read row 1 so the response carries stored timestamps"]
    K --> L["Flash Project details saved. then 302 to /project"]
```

| Step | Rule applied | Failure path |
|---|---|---|
| Read | `get_project()` returns `None` before the first save; the template renders the empty state instead of failing (`app/services/projects.py:77-88`) | None; a missing row is a state, not an error |
| Parse | Name required and at most 120 characters; description optional to 2000; both dates must be `YYYY-MM-DD` calendar days; `end_date` may not precede `start_date` | 200 re-render with the parser's messages, nothing written (`app/validation.py:476-539`) |
| Persist | One upsert; `created_at` is absent from the update list, so it keeps the first save's moment while `updated_at` moves | A read-back miss raises `RuntimeError` as a broken invariant |

User touchpoints are the four form controls and the "Save project details" button in `app/templates/project.html:84-138`; a rejected date that the browser's date control cannot display is echoed back beside the field (`:111-113`). The project start date produced here is the lower bound the task deadline rule compares against, which is the cross-feature dependency from F-001 to F-007.

### 4.3.2 F-002 and F-003 Task Creation and Editing

Creation and editing share one parser, one template and one render helper; they differ only in heading, form action, Cancel target and whether a stored task stands behind the heading (`app/blueprints/tasks.py:236-267`, `app/templates/tasks/form.html:63-72`).

```mermaid
flowchart TD
    A["GET /tasks/new or GET /tasks/id/edit"] --> B{"Is the request a POST?"}
    B -- "no" --> C{"Editing?"}
    C -- "no" --> D["Render the empty form with status Pending and the member options"]
    C -- "yes" --> E["get_task reads the task"]
    E --> F{"Task found?"}
    F -- "no" --> G["404 page"]
    F -- "yes" --> H["Render the form prefilled from the stored task"]
    D --> I["Reviewer submits POST /tasks or POST /tasks/id"]
    H --> I
    I --> J{"Creating or editing?"}
    J -- "editing" --> K["get_task again, so an unknown id is 404 before the body is parsed"]
    J -- "creating" --> L["parse_task_form with the stored project"]
    K --> M{"Task found?"}
    M -- "no" --> G
    M -- "yes" --> L
    L --> N{"errors empty?"}
    N -- "no" --> O["Re-render the form at 200 with submitted values and one message per field, nothing written"]
    N -- "yes" --> P["create_task or update_task issues one INSERT or UPDATE and commits"]
    P --> Q["Read the row back through the shared task projection"]
    Q --> R["Flash Task created. or Task updated."]
    R --> S["302 to /tasks/id"]
```

Field rules on both paths (`app/validation.py:542-604`):

| Field | Rule | Message |
|---|---|---|
| `title` | Trimmed; required; at most 200 characters | `Enter a task title.` / `Task titles are limited to 200 characters.` |
| `description` | Optional; at most 2000 characters | `Descriptions are limited to 2000 characters.` |
| `assignee_id` | Empty means unassigned; otherwise must resolve to a stored member | `Select a team member from the list.` |
| `status` | Absent key defaults to `pending`; a present value outside the closed set is refused | `Select a valid status.` |
| `deadline` | Empty means no deadline; otherwise an ISO date not earlier than the project start, when a project record exists | `Enter a valid date (YYYY-MM-DD).` / `Deadline cannot be earlier than the project start date.` |

Two details drive the write sequence. `create_task` reads the project only to decide the nullable `project_id`, so a task can be created before any project details are recorded (`app/services/tasks.py:285-301`). `update_task` writes all five editable columns, so an omitted status is stored as `pending` rather than leaving the previous status in place, because SQLite applies a column default on `INSERT` only (`app/services/tasks.py:310-345`). A `HEAD` of either form path takes the read branch and returns the same `Content-Length` with no body, which `tests/test_tasks.py:954-973` pins.

### 4.3.3 F-004 Task Board Read and Filtering

```mermaid
flowchart TD
    A["GET /tasks with status, assignee and deadline in the query string"] --> B["parse_task_filters reads the three parameters independently"]
    B --> C{"Any value outside its control set?"}
    C -- "yes" --> D["400 page naming every rejected parameter, joined with semicolons"]
    C -- "no" --> E["reference_day reads today once for the whole render"]
    E --> F["list_tasks builds a WHERE clause from fixed fragments and bound parameters"]
    F --> G["list_members supplies the Assignee options"]
    G --> H["total_task_count supplies the unfiltered board total"]
    H --> I{"Any row returned?"}
    I -- "yes" --> J["Table: title, assignee, status badge, deadline indicator, comment count, status form, Edit link"]
    I -- "no" --> K{"Board total above zero?"}
    K -- "yes" --> L["No tasks match these filters with Clear filters"]
    K -- "no" --> M["No tasks yet with the single Create task control"]
    D --> N["Error page ends the workflow"]
```

Filter semantics, each a predicate over static column text (`app/services/tasks.py:179-234`):

| Filter | Accepted values | Predicate |
|---|---|---|
| `status` | `pending`, `in_progress`, `completed`, or empty for All | `t.status = ?` |
| `assignee` | A member id, the literal `unassigned`, or empty for All | `t.assignee_id = ?` or `t.assignee_id IS NULL` |
| `deadline` | `overdue`, `today`, `week`, `none`, or empty for All | `overdue` is `deadline < today AND status <> 'completed'`; `today` is `deadline = ?`; `week` is `today <= deadline <= today + 6`; `none` is `deadline IS NULL` |

An unrecognised `deadline` bucket raises `ValueError` rather than dropping the clause, so the query fails closed instead of widening to the full table (`app/services/tasks.py:217-224`). The empty string is the "All" option each select submits, which is why an absent parameter and an empty one both mean "not applied" (`app/validation.py:663-691`). The result line distinguishes the two empty situations by the board total, never by the presence of a filter (`app/templates/partials/_task_table.html:50-65`).

### 4.3.4 F-005 Status Change and F-006 Assignment Quick Actions

Both quick actions post a single closed value and share one guard sequence. The order is load-bearing: the task is read first, the posted value is checked second, and the carried filters are validated third — all before any write (`app/blueprints/tasks.py:446-513`).

```mermaid
flowchart TD
    A["POST /tasks/id/status or POST /tasks/id/assign"] --> B{"get_task returns a task?"}
    B -- "no" --> C["404 page, decided before the posted value is read"]
    B -- "yes" --> D{"Which action?"}
    D -- "status" --> E{"is_valid_status of the posted value?"}
    E -- "no" --> F["400 page with description status: Select a valid status."]
    E -- "yes" --> G{"origin equals list?"}
    D -- "assign" --> H{"Is assignee_id empty?"}
    H -- "yes" --> G
    H -- "no" --> I{"resolve_member_id names a stored member?"}
    I -- "no" --> J["400 page with description assignee_id: Select a team member from the list."]
    I -- "yes" --> G
    G -- "yes" --> K{"Carried filter_status, filter_assignee, filter_deadline valid?"}
    K -- "no" --> L["400 page naming the parameter, still nothing written"]
    K -- "yes" --> M["set_status or set_assignee issues one UPDATE and commits"]
    G -- "no" --> M
    M --> N["Read the row back"]
    N --> O["Flash Status updated to Label. or Assignee updated. or Task unassigned."]
    O --> P{"origin equals list?"}
    P -- "yes" --> Q["302 to the filtered list, rebuilt from the validated filters"]
    P -- "no" --> R["302 to /tasks/id"]
```

The filter values travel only in the prefixed hidden inputs `filter_status`, `filter_assignee` and `filter_deadline` (`app/templates/partials/_task_table.html:91-95`), and `_carried_filters` reads only those names (`app/blueprints/tasks.py:150-180`). That separation is what lets a `status` posted as the action's own new value never become a status filter. A filter that is not applied is `None` and is omitted from the redirect entirely, so an unfiltered list is `/tasks` rather than `/tasks?status=`. No redirect target is read from the request: the only choice is between two targets the module builds itself, which is why there is no `next` parameter and no open-redirect surface.

Starting a status change from the detail page posts `origin=detail`, so the reviewer returns to the task; starting it from a row posts `origin=list`, so the reviewer returns to the same filtered page. Every status change also refreshes `updated_at` (`app/services/tasks.py:365-367`), which is the only stored evidence of when the move happened.

### 4.3.5 F-008 Task Comment Append

```mermaid
flowchart TD
    A["POST /tasks/id/comments with author_id and body"] --> B{"get_task finds the task?"}
    B -- "no" --> C["404 page"]
    B -- "yes" --> D["parse_comment_form: the author must resolve, the body is required and at most 1000 characters"]
    D --> E{"errors empty?"}
    E -- "no" --> F["Re-render the detail page at 200 with the typed body, the conversation and both messages"]
    E -- "yes" --> G["add_comment probes task existence, then INSERTs and commits"]
    G --> H["Re-read the row through the member join for author_name and stored created_at"]
    H --> I["Flash Comment added. then 302 to /tasks/id"]
```

The service repeats the existence probe before inserting so an unknown task returns `None` instead of raising a foreign-key error, even though the view has already answered 404 for that case (`app/services/comments.py:99-115`). The conversation reads oldest first by `created_at` with the id as a tie-break, expressed in SQL rather than sorted in Python (`app/services/comments.py:41-43`). A comment body is stored verbatim after trimming and NUL removal; there is no edit or delete path for comments in the repository.

### 4.3.6 F-009 Dashboard Reporting

```mermaid
flowchart TD
    A["GET /"] --> B{"Connection already inside a transaction?"}
    B -- "no" --> C["BEGIN DEFERRED"]
    B -- "yes" --> D["Join the caller's transaction and leave it open"]
    C --> E["One GROUP BY status aggregate fills the three buckets"]
    D --> E
    E --> F["COUNT the total inside the same snapshot"]
    F --> G["Roll back only the transaction this call opened"]
    G --> H["get_project supplies the project panel"]
    H --> I["Render four metric cards, the Tasks area and the Project panel"]
```

The two statements must describe one snapshot: without the explicit deferred transaction a write committed between them would be counted by the total and missed by the buckets, and the identity Total = Pending + In progress + Completed would break (`app/services/metrics.py:81-117`). The rollback releases the read lock without writing and runs on the error path too. Every card links into the task list with its own status filter (`app/templates/dashboard.html:60-63`), so the dashboard is a starting point for workflow 3 rather than a dead end, and the Tasks area swaps the create button for an empty state that names the seed command when the board holds no task (`:67-77`).

### 4.3.7 F-007 Deadline Evaluation Across Write, Filter and Render

The deadline is the one rule that participates in three separate workflows, and the same seven-day window is used at each.

| Stage | Where | Behaviour |
|---|---|---|
| Write | `_deadline_value` (`app/validation.py:421-451`) | Empty stores `NULL`; an unparseable value is refused; a date earlier than the project's start date is refused while a project record exists; a date after the project's end date is accepted, because the end date describes the project rather than limiting it |
| Filter | `list_tasks` (`app/services/tasks.py:196-216`) | `overdue` excludes completed work; `week` spans today through today + 6; all buckets measure from the single `reference_day()` the view passes in |
| Render | `deadline_state` and `format_deadline` (`app/templating.py:222-301`) | A completed task yields no state and no relative word, so finished work never reads as late; a value no date can be read from is stated as stored rather than blanked |

Because the view reads the day once and hands it to both the filter and the template, a row selected as "Due today" cannot be labelled "Overdue" by its own indicator (`app/blueprints/tasks.py:334-345`, `app/templating.py:152-178`).


## 4.4 Integration Workflows

### 4.4.1 Read Path: Browser to Dataclass to Markup

The detail page is the richest read flow: it composes three services and renders them into one page (`app/blueprints/tasks.py:270-297`, `:388-404`).

```mermaid
sequenceDiagram
    autonumber
    participant B as Reviewer browser
    participant V as tasks.task_detail
    participant S as app.services
    participant D as app.db.get_db
    participant Q as SQLite file
    participant J as Jinja templates
    B->>V: GET /tasks/7
    V->>S: get_task(7)
    S->>D: get_db()
    D->>Q: open once per application context with Row factory, foreign keys and WAL
    S->>Q: SELECT the shared projection WHERE t.id = ?
    Q-->>S: one row
    S-->>V: Task dataclass, or None
    alt task is None
        V->>J: render errors/404.html
        J-->>B: 404 page inside the shell
    else task exists
        V->>S: list_comments(7) and list_members()
        S->>Q: two indexed SELECTs
        Q-->>S: comment rows joined to member, member rows ordered by name
        S-->>V: Comment and Member dataclasses
        V->>J: render tasks/detail.html
        J-->>B: 200 with the task, its three forms and its conversation
    end
```

Two properties of this path are deliberate. The connection is obtained once and reused for every statement of the render (`app/db.py:105-134`), and an unknown id is expressed as `None` by the service and turned into a 404 by the view, so no service holds an HTTP concept (§3.5.4).

### 4.4.2 Write Path: POST, Commit, Redirect, Re-read

Every write completes the same loop; task creation is shown because it exercises the project read that supplies `project_id` (`app/blueprints/tasks.py:353-385`, `app/services/tasks.py:264-307`).

```mermaid
sequenceDiagram
    autonumber
    participant B as Reviewer browser
    participant V as tasks.task_create
    participant P as app.validation
    participant S as app.services.tasks
    participant Q as SQLite file
    participant K as Signed session cookie
    B->>V: POST /tasks with title, description, assignee_id, status, deadline
    V->>P: parse_task_form(form, get_project())
    alt errors present
        P-->>V: submitted values and one message per field
        V-->>B: 200 re-rendered form, nothing written
    else accepted
        P-->>V: typed values with an empty error map
        V->>S: create_task(values)
        S->>Q: INSERT INTO task with bound parameters
        S->>Q: COMMIT
        S->>Q: SELECT the new row by lastrowid through the shared projection
        Q-->>S: stored row
        S-->>V: Task carrying id, created_at, updated_at and assignee_name
        V->>K: flash Task created.
        V-->>B: 302 to /tasks/new-id
        B->>V: GET /tasks/new-id
        V-->>B: 200 detail page with the flash rendered once and popped
    end
```

The two-phase shape is the reason a refresh cannot resubmit a write: the response to the `POST` carries no page, only a location, and the message it leaves behind travels in the signed cookie until the next render consumes it (`app/templates/partials/_flash.html:26-38`). Every write handler follows this shape — `project.view`, `tasks.task_create`, `tasks.task_edit`, `tasks.task_set_status`, `tasks.task_set_assignee` and `tasks.task_add_comment` — and the six flash messages in the repository are the confirmation for exactly those six paths.

### 4.4.3 Bootstrap, Reset and Seed Batch Sequences

Three entry points execute the same DDL, which is what lets one file serve start-up, reset and seed (`app/schema.sql:1-14`).

| Command or trigger | Sequence | Outcome |
|---|---|---|
| Start-up | `create_app()` → application context → `ensure_schema()` → one `sqlite_master` lookup | Schema applied only when the `task` table is missing; nothing is destroyed otherwise |
| `flask --app app init-db` | `db.init_db()` → `open_resource("schema.sql")` → `executescript` → `commit` | Four tables dropped child-first and recreated; all rows discarded |
| `flask --app app seed-db` | `seed_db_command()` → `seed.seed_database(config["DATABASE"])` | Schema rebuilt and the sample dataset written, then a one-line summary printed |

```mermaid
sequenceDiagram
    autonumber
    participant O as Operator
    participant F as Flask CLI
    participant C as db.seed_db_command
    participant L as seed.seed_database
    participant Q as SQLite file
    O->>F: flask --app app seed-db
    F->>F: create_app applies ensure_schema inside an application context
    F->>C: invoke the command inside the app context
    C->>L: seed_database with the configured DATABASE path
    L->>Q: connect, PRAGMA foreign_keys ON, Row factory
    L->>Q: DROP comment, task, member, project then executescript schema.sql
    L->>Q: INSERT project row 1 and executemany the five members
    L->>Q: read member ids back keyed by email
    L->>Q: executemany the twelve tasks and read their ids back in insertion order
    L->>Q: executemany the eight comments, commit when the connection context exits
    L-->>C: print Seeded 1 project, 5 members, 12 tasks, 8 comments.
    C->>C: write the INFO event record and, at DEBUG, the resolved path
```

The loader holds no application context and imports nothing from `app/` except the DDL file, so the same function serves the command and the test fixture (`seed.py:322-450`, `tests/conftest.py:88-92`). One guard is worth naming: `_member_id` raises `ValueError` for an email the member list does not hold, and the task-id read-back raises `RuntimeError` when the row count differs from the dataset, so a partially written dataset cannot pass silently (`seed.py:300-319`, `:420-427`). The whole load sits inside one connection context, which commits on success and rolls back on error, so a failure leaves no half-written dataset (`seed.py:346-349`).

### 4.4.4 Integration Points That Do Not Exist

The repository declares no external integration, and the absence is part of the design rather than an omission:

| Integration class | Status | Evidence |
|---|---|---|
| Outbound HTTP or third-party API | Absent | `requirements.txt` pins only the Flask stack; no module under `app/` imports an HTTP client |
| JSON or machine-facing API | Absent | All eleven rules render HTML; no rule answers JSON and no template serialises one |
| Event bus, webhook or queue | Absent | No publisher, subscriber or worker module exists; the flash is the only deferred notification and it travels in the session cookie |
| Scheduled or background job | Absent | The only batch work is the synchronous `seed-db` command |
| Identity provider or directory service | Absent | Members are local rows seeded from `seed.py`; there is no login route |
| Static asset delivery network | Absent | One stylesheet is served from the `/static/<path:filename>` rule; the favicon is an empty `data:` URI so no external request is made (`app/templates/base.html:56-57`) |

Workflow integration therefore happens entirely through the shared database file: a write made by one request becomes visible to the next request's read because nothing is cached between them (§4.5.4).


## 4.5 State Management

### 4.5.1 Task Status Transitions

The status set is closed at three values, both in Python (`app/models.py:32`) and in the schema's `CHECK` constraint (`app/schema.sql:67-68`), and every transition between them is permitted.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: created with no status named
    pending --> in_progress: status action, edit form or edit action
    pending --> completed: status action, edit form or edit action
    in_progress --> pending: status action, edit form or edit action
    in_progress --> completed: status action, edit form or edit action
    completed --> pending: reopened by status action or edit form
    completed --> in_progress: reopened by status action or edit form
```

| Property | Value | Evidence |
|---|---|---|
| Initial state | `pending` — set by the form default, the parser default and the column default | `app/blueprints/tasks.py:209-217`; `app/validation.py:399-418`; `app/schema.sql:67-68` |
| Transition triggers | `POST /tasks/<id>/status`; the edit form's `status` field through `POST /tasks/<id>` | `app/blueprints/tasks.py:446-475`, `:411-443` |
| Guards | The posted value must be one of the three; no rule restricts which move is legal, so reopening completed work needs no special path | `app/validation.py:228-242` |
| Side effects | `updated_at = datetime('now')` on every change; no other column is touched | `app/services/tasks.py:118-120` |
| Terminal state | None. There is no delete route and no `DELETE` statement in the repository, so a completed task stays on the board | §3.5.6 |
| Downstream effects | The status decides the dashboard buckets, the `status` filter, the overdue bucket's exclusion and whether a deadline indicator states a relative word | `app/services/tasks.py:196-201`; `app/templating.py:242-243` |

### 4.5.2 Assignment and Deadline Field Lifecycles

```mermaid
stateDiagram-v2
    state "assignee_id NULL, shown as Unassigned" as U
    state "assignee_id set to a member id" as A
    [*] --> U: created with an empty assignee
    [*] --> A: created with a member selected
    U --> A: assign action or edit form names a member
    A --> U: assign action posts an empty assignee_id
    A --> A: reassigned to a different member
```

```mermaid
stateDiagram-v2
    state "deadline NULL, shown as No deadline" as N
    state "deadline holds an ISO-8601 date" as D
    [*] --> N: created with the field left blank
    [*] --> D: created with a date not before the project start
    N --> D: edit form supplies a date
    D --> N: edit form clears the field
    D --> D: edit form moves the date
```

`NULL` is the unassigned representation — there is no placeholder member — and the read side's `LEFT JOIN` keeps an unassigned task in the list with an empty assignee name instead of dropping it (`app/services/tasks.py:93-100`). Clearing an assignment and making one share a single statement, because the value is bound rather than the `WHERE` clause rewritten (`app/services/tasks.py:370-389`). The deadline may only be introduced or moved within the lower bound the project start date sets, and that bound is skipped entirely while no project record exists (`app/validation.py:421-451`).

Two further lifecycles complete the data model. The project row moves from absent to present exactly once and is updated in place afterwards, with `created_at` preserved and `updated_at` refreshed (`app/services/projects.py:91-131`). Comments are append-only: a comment is inserted, read back and never updated, and the `ON DELETE CASCADE` on `comment.task_id` never fires because no code path deletes a task (`app/schema.sql:76-82`).

### 4.5.3 Persistence Points and Transaction Boundaries

| Persistence point | Statement | Commit site | Boundary |
|---|---|---|---|
| Task creation | `INSERT INTO task (...)` | `app/services/tasks.py:302` | One statement, then a read-back |
| Task edit | `UPDATE task SET title, description, assignee_id, status, deadline, updated_at` | `app/services/tasks.py:344` | One statement, then a read-back |
| Status change | `UPDATE task SET status, updated_at` | `app/services/tasks.py:366` | One statement, then a read-back |
| Assignment change | `UPDATE task SET assignee_id, updated_at` | `app/services/tasks.py:388` | One statement, then a read-back |
| Project save | `INSERT ... ON CONFLICT(id) DO UPDATE` | `app/services/projects.py:126` | One statement, then a read-back |
| Comment append | `INSERT INTO comment (...)` | `app/services/comments.py:108` | One statement, then a read-back |
| Schema reset | `executescript(schema.sql)` | `app/db.py:192` | The whole DDL file in one script execution |
| Sample dataset | Drops, DDL and four `executemany` or `execute` calls | `seed.py:349` | One connection context commits at exit and rolls back on error |
| Dashboard read | Grouped aggregate plus `COUNT(*)` | `app/services/metrics.py:117` | `BEGIN DEFERRED` only when the caller owns no transaction, then `rollback()` in a `finally` |

No write in the application spans more than one statement, so a commit is always the unit of atomicity and there are no savepoints, no explicit `BEGIN IMMEDIATE` and no two-statement business transaction. The read-back after each write happens in the same connection after the commit, which is what makes the value the reviewer sees the value the database holds. The two exceptions above are the operator's: the DDL script and the seed loader each own a wider boundary because they rebuild the file's contents rather than change one row.

### 4.5.4 Caching and Request-Scoped State

| State | Scope | Lifetime | Evidence |
|---|---|---|---|
| SQLite connection | Cached on `flask.g` under the key `db` | One application context; closed by `close_db` at teardown | `app/db.py:69-71`, `:105-134`, `:162-176` |
| Reference day for deadlines | Cached on `flask.g` under the key `deadline_reference_day` | One request; a fresh reading outside a request | `app/templating.py:87-89`, `:152-178` |
| Flash messages | The signed session cookie | Until the next render pops them | `app/config.py:55`; `app/templates/partials/_flash.html:26` |
| Dashboard counts | Not cached at all | Recomputed from `task` on every render | `app/services/metrics.py:1-32` |
| HTTP response caching | Not configured | No `after_request` hook, no `Cache-Control`, no `ETag` or `Last-Modified` is set anywhere in `app/` | Repository search over `app/` |
| Template output | Not cached | Every request renders through Jinja; no fragment or page cache exists | `app/templates/`, `app/templating.py` |

The consequence is a simple consistency rule: no value survives a request boundary except what is in the database and what a flash message carries. A create, an assignment or a status change is therefore visible on the very next page load, and no code path exists that could leave a stale figure on screen.

### 4.5.5 Concurrency and Conflict Behaviour

Writes serialise on SQLite's single writer lock. The connection is opened with `timeout=BUSY_TIMEOUT_SECONDS` and `PRAGMA journal_mode = WAL`, so a reader works from the last committed snapshot while another connection holds the write lock, and a statement that must wait for the lock waits up to thirty seconds (`app/db.py:57-62`, `:121-132`). `tests/test_dashboard.py:712-749` holds a `BEGIN EXCLUSIVE` lock from a second connection and asserts the dashboard still renders its four cards, which is the WAL guarantee made observable.

Three conflict behaviours follow from the code:

- **Last writer wins.** No row carries a version column and no statement compares the old value, so two edits of the same task both succeed and the later commit is the state that remains.
- **No read-then-write race on the project row.** `save_project` decides insert versus update inside one `ON CONFLICT` statement, so two concurrent saves cannot both observe an empty table and then collide on the primary key (`app/services/projects.py:61-74`).
- **No retry on contention.** A lock still held after the busy timeout surfaces as a database error, which the application does not catch in the write path; it reaches the 500 handler (§4.7).


## 4.6 Validation Rules and Checkpoints

### 4.6.1 Closed Vocabularies That Gate Every Check

Validation is a set of published vocabularies rather than ad-hoc conditionals: each control, each parser and each rendered label reads the same constant, so a value the interface cannot offer cannot pass a parser, and an option a parser accepts is always rendered.

| Vocabulary | Declared in | Consumed by |
|---|---|---|
| `TASK_STATUSES = ("pending", "in_progress", "completed")` | `app/models.py:32` | Status select, status filter, `is_valid_status`, dashboard buckets, schema `CHECK` |
| `STATUS_LABELS` | `app/models.py:35-39` | `status_label` filter and the status flash text |
| `DEADLINE_FILTER_LABELS` keys → `DEADLINE_FILTERS` | `app/models.py:49-54`, `app/validation.py:163` | Deadline filter options and the parser's accepted buckets |
| `ASSIGNEE_UNASSIGNED = "unassigned"` | `app/validation.py:167` | Assignee filter option and parser |
| `FIELD_LIMITS` (`project_name` 120, `title` 200, `description` 2000, `comment_body` 1000) | `app/validation.py:142-147` | Every control's `maxlength` and every length check |
| `DEFAULT_STATUS = "pending"` | `app/validation.py:151` | Form default, parser default, service default |

### 4.6.2 Field-Level Rules and Their Messages

All wording is owned once by `app/validation.py:98-124`; a form renders the parser's sentence beside the field and repeats none of them (`app/templates/partials/_field_errors.html:33-50`).

| Form | Field | Rule | Message |
|---|---|---|---|
| Project | `name` | Trimmed, required, at most 120 characters | `Enter a project name.` / `Project names are limited to 120 characters.` |
| Project | `description` | Optional, at most 2000 characters | `Descriptions are limited to 2000 characters.` |
| Project | `start_date`, `end_date` | Each must be `YYYY-MM-DD` for a day that exists | `Enter a valid date (YYYY-MM-DD).` |
| Project | `end_date` | Must not precede `start_date`, checked only when both dates parsed | `End date cannot be earlier than the start date.` |
| Task | `title` | Trimmed, required, at most 200 characters | `Enter a task title.` / `Task titles are limited to 200 characters.` |
| Task | `description` | Optional, at most 2000 characters | `Descriptions are limited to 2000 characters.` |
| Task | `assignee_id` | Empty clears; otherwise a run of ASCII digits naming a stored member | `Select a team member from the list.` |
| Task | `status` | Absent key defaults to `pending`; a present value must be in the closed set | `Select a valid status.` |
| Task | `deadline` | Empty allowed; otherwise an ISO date not earlier than the project start date | `Enter a valid date (YYYY-MM-DD).` / `Deadline cannot be earlier than the project start date.` |
| Comment | `author_id` | Required; must name a stored member | `Select a comment author.` |
| Comment | `body` | Trimmed, required, at most 1000 characters | `Enter a comment.` / `Comments are limited to 1000 characters.` |
| Filter bar | `status` | Empty means All; otherwise in `TASK_STATUSES` | `Invalid value for filter 'status'.` |
| Filter bar | `assignee` | Empty means All; `unassigned` or a member id | `Invalid value for filter 'assignee'.` |
| Filter bar | `deadline` | Empty means All; otherwise in `DEADLINE_FILTERS` | `Invalid value for filter 'deadline'.` |

Three normalisations happen before any rule is measured. Surrounding whitespace is stripped, so a title of spaces is empty rather than two characters long (`app/validation.py:260-276`). The NUL character is removed, because SQLite's text functions end a string at a NUL and the accepted value must equal the stored one. Leading zeros in a member id are not significant, and a run longer than nineteen digits is rejected before `int()` is attempted (`app/validation.py:334-353`).

### 4.6.3 Checkpoint Ordering Inside a Request

The order of the checks is part of the contract, because an earlier rejection suppresses a later one.

| Handler | Order of checkpoints | Consequence |
|---|---|---|
| `tasks.task_list` | Route match → every filter value inside its set → three reads | A malformed query string is answered 400 even when the board is empty |
| `tasks.task_create` | Route match → five field rules → project read for `project_id` → insert | Nothing is written for a rejected field |
| `tasks.task_edit` | Task existence (404) → five field rules → update | An unknown id is 404 whatever the body says (`app/blueprints/tasks.py:428-430`) |
| `tasks.task_set_status` | Task existence (404) → status in set (400) → carried filters (400) → update | A malformed request about where to return cannot leave a row changed (`app/blueprints/tasks.py:463-473`) |
| `tasks.task_set_assignee` | Task existence (404) → assignee resolution (400) → carried filters (400) → update | Same guarantee for the assignment path (`app/blueprints/tasks.py:498-511`) |
| `tasks.task_add_comment` | Task existence (404) → author and body rules → insert | An unknown task never reaches the foreign key |
| `project.view` | Four field rules (including the date ordering) → upsert | The date ordering is checked only when both dates parsed, because one message per field is all the form can show (`app/validation.py:518-531`) |

Beneath the handlers sits a further guard that is not a validation rule: every primary-key bind passes through `db.is_sqlite_integer`, and an id outside SQLite's signed 64-bit range is answered exactly like a missing row rather than raising `OverflowError` at the bind (`app/db.py:137-159`, `app/services/tasks.py:254-257`).

### 4.6.4 Authorization and Compliance Checkpoints

| Concern | State in the repository | Evidence |
|---|---|---|
| Authentication | None. No login, password, token or account model exists, and no route is gated | No matching code under `app/`; every rule in the URL map is reachable without a credential |
| Authorization | None beyond existence and closed-set checks. There is no role, owner or permission concept, so any visitor who can reach the process may write anything | `app/blueprints/*.py` |
| CSRF protection | None. No form carries a token field and no CSRF extension is installed | `app/templates/**/*.html`; `requirements.txt` |
| Session hardening | `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True`; the session holds flash text only | `app/config.py:56-57` |
| Secret management | `SECRET_KEY` falls back to a deliberately fake development value, documented as never mistakable for a real secret | `app/config.py:29-32`, `:55` |
| Regulatory compliance checks | None are implemented. No audit log, retention rule, consent record or data-subject path exists, and the only personal data the stack requires is the seeded sample member name, role and email | `seed.py` sample dataset; §3.5.6 |
| Output escaping | Every dynamic value is autoescaped by Jinja; no `|safe` filter and no raw markup insertion exists in the template tree | `app/templates/` |

The honest reading is that the application's checkpoints are integrity checkpoints, not security checkpoints. A deployment that needed authentication, per-user authorization, CSRF protection or regulatory retention would require new layers: nothing in the current flow can be configured into them.


## 4.7 Error Handling and Recovery

### 4.7.1 Response Protocol

Five outcomes cover every request, and each has one implementation site.

| Condition | Status | What the reviewer sees | Implemented by |
|---|---|---|---|
| Accepted write | 302 plus one flash | The next page, with the confirmation above the content | The six write handlers (§4.4.2) |
| Data-entry post with field errors | 200 | The same form, submitted values in place, one message per offending field | `_render_task_form`, `_render_task_detail`, `project.view` |
| Closed value outside its set — quick action | 400 | The 400 page, whose description names the parameter and repeats the field rule | `abort(400, description=...)` in `tasks.py:468`, `:506` |
| Closed value outside its set — filter | 400 | The 400 page, describing every rejected parameter, joined with semicolons | `_bad_request` (`app/blueprints/tasks.py:122-137`) |
| Unknown task id, or a path that matches no rule | 404 | The 404 page inside the shell, with a link back to the dashboard | `abort(404)` in the five task handlers; the 404 handler |
| `GET` or `HEAD` of a write-only task action | 302 | The task page the action belongs to | `method_not_allowed` (`app/__init__.py:197-214`); pinned by `tests/test_tasks.py:1000-1017` |
| Any other method mismatch | 405 | Werkzeug's default response; the application ships no page for it | `method_not_allowed` returning the exception |
| Unhandled exception, including a lock held past the busy timeout | 500 | The 500 page inside the shell, naming the exception class and code and stating nothing of the exception's message | `server_error` (`app/__init__.py:192-195`) |
| Unusable `DATABASE` at start-up or in a command | no HTTP status | One `Error:` line naming the setting, the path, the reason and the fix, then exit status 1 | `db.unusable_database_error` (`app/db.py:221-246`) |

The three rendered error pages share one shape: the heading is the exception's own name and code, the paragraph is the description the failing view supplied or Werkzeug's standard sentence, and the one action is a secondary link back to the dashboard built with `app_path` rather than `url_for` (`app/templates/errors/400.html:34-46`). That choice matters for the case the pages exist to serve: a request whose `Host` header cannot be encoded has no URL adapter, and `url_for` would fail exactly where the error page must render (`app/templating.py:304-330`).

### 4.7.2 Error Handling Flowchart

```mermaid
flowchart TD
    A["Incoming request"] --> B{"Path and method match a rule?"}
    B -- "no, no rule for the path" --> C["404 handler renders errors/404.html"]
    B -- "no, wrong method" --> D{"GET or HEAD of the three write-only task actions?"}
    D -- "yes" --> E["302 to that task's detail page"]
    D -- "no" --> F["Werkzeug default 405 response"]
    B -- "yes" --> G["View runs: existence check, then parser, then service"]
    G --> H{"Outcome"}
    H -- "field errors on a data-entry post" --> I["200 re-render with messages and values, nothing written"]
    H -- "closed value outside its set" --> J["400 handler renders errors/400.html with the parameter named"]
    H -- "unknown task id" --> K["404 handler renders errors/404.html"]
    H -- "unexpected exception" --> L["500 handler renders errors/500.html"]
    H -- "accepted write" --> M["302 with one flash message"]
    H -- "read" --> N["200 rendered page"]
```

The 500 page is only reachable in a served configuration: a testing or debug application propagates an unhandled exception to its caller instead of rendering the page, which is why the suite has to set `PROPAGATE_EXCEPTIONS` to `False` before asserting the failure page (`tests/test_dashboard.py:780-795`).

### 4.7.3 Retry, Fallback and Degradation

**Retry.** The application contains no retry: no loop re-executes a statement, no backoff exists, and no view re-calls a service after a failure. The only waiting is SQLite's own busy handler, configured once as the connect timeout, which waits up to thirty seconds for a lock before reporting the database as locked (`app/db.py:57-62`, `:121-125`). A write refused by the database is not re-attempted; it reaches the 500 handler.

**Fallbacks, in the order a failure escalates.**

| Failure | Fallback | Evidence |
|---|---|---|
| A field the parser cannot type | The raw submitted text is returned in `values`, so the re-rendered form is never blanker than the submission | `app/validation.py:319-331` |
| A stored date the formatter cannot parse | `format_date` and `format_datetime` return an empty string rather than raising, so one bad row cannot replace a page with the error view | `app/templating.py:181-206` |
| A status the label map does not know | The stored value is rendered as its own text | `app/templating.py:209-219` |
| A deadline no date can be read from | The stored text is shown as it stands, so the column never falls blank | `app/templating.py:281-286` |
| No project record | The dashboard and project screen render "No project details yet." with the form that creates it | `app/templates/dashboard.html:95-101`, `app/templates/project.html:74-82` |
| No task on the board, or no task matching the filters | Two distinct empty states chosen by the board total, each offering the one useful control | `app/templates/partials/_task_table.html:52-65` |
| No comments on a task | "No comments yet." inside the empty-state block | `app/templates/tasks/detail.html:129-133` |
| A `Host` header that cannot be encoded | The shell and the error pages build their links and stylesheet with `app_path`, so the page still renders | `app/templating.py:304-330`, `app/templates/base.html:36-41` |
| A bookmarked or reloaded write-only URL | A 302 to the task page instead of a bare 405 | `app/__init__.py:63-87`, `:197-214` |
| An id outside SQLite's integer range | Answered as a missing row rather than raising at the bind | `app/db.py:137-159` |
| An unreadable date in the browser's date control | The submitted text is echoed back beside the field, because the control cannot display it | `app/templates/tasks/form.html:116-122` |

### 4.7.4 Notification Flows

| Audience | Channel | Content | Evidence |
|---|---|---|---|
| Reviewer, after a successful write | The flash region, `role="status"` | One sentence: `Task created.`, `Task updated.`, `Status updated to <Label>.`, `Assignee updated.`, `Task unassigned.`, `Comment added.`, `Project details saved.` | `app/templates/partials/_flash.html:26-38`; the six `flash()` calls |
| Reviewer, after a rejected form | The error summary with `role="alert"` plus a per-field paragraph bound by `aria-describedby` and marked `aria-invalid` | Every message the parser produced, and the same sentence beside its control | `app/templates/partials/_field_errors.html:33-50` |
| Reviewer, after a failed request | The error page heading, description and the back link | The exception's name and code, and the description the view supplied | `app/templates/errors/*.html` |
| Operator, at the command line | Click's error output | The one-line `DATABASE` diagnostic, or `seed.py was not found at the repository root; run this command from there.` | `app/db.py:80-94`, `:268-280` |
| Operator, in the log | The application logger | INFO records for start-up, the schema apply and the seed event; a DEBUG record naming the resolved database path; the seed summary printed by the loader | `app/__init__.py:216-217`; `app/db.py:193`, `:279-280`; `seed.py:446-449` |
| Monitoring, alerting or audit | Nothing exists | No health endpoint, no metrics route, no log shipping configuration and no audit table; the flash category `error` is supported by the partial but no view flashes one | `app/templates/partials/_flash.html:30-34`; repository search for `flash(` |

### 4.7.5 Recovery Procedures

| Failure | Recovery path | Consequence |
|---|---|---|
| A rejected field | Correct the flagged field and submit again; every other value is still in place | No data lost, no navigation required |
| A write interrupted by a database error | Tear-down still closes the connection, so the next request opens a fresh one; the interrupted write left no partial row because each write is a single statement | The reviewer re-submits the form |
| A lock held past thirty seconds | The failing request ends on the 500 page; once the holder releases the lock the next request succeeds unchanged | No automatic retry |
| A database file that cannot be opened or is not SQLite | The documented path is to delete the file and re-run `flask --app app seed-db`, which rebuilds the schema and the sample data | All prior rows are lost; the message states this explicitly (`app/db.py:86-94`) |
| A schema that has drifted or data that should be reset | `flask --app app init-db` drops and recreates the four tables, or `seed-db` rebuilds them and reloads the sample set | Both discard the file's contents |
| A failed seed | The loader's single connection context rolls back, so no half-written dataset remains; `_member_id` and the task-id read-back fail loudly rather than leaving inconsistent rows | Re-run the command |
| A broken invariant on read-back after a write | `RuntimeError` surfaces the fault instead of returning `None` from a function that promises a row | Reaches the 500 page |
| A failed dashboard render | The deferred transaction's `finally` rolls back, so no read lock survives the request | The next request is unaffected |


## 4.8 Timing and SLA Considerations

### 4.8.1 Declared Time Bounds and the Absence of an SLA

The repository states no latency, throughput, availability or data-volume target, and this specification does not invent one. The only quantitative time bound the code carries is the SQLite busy timeout:

| Bound | Value | Where | Effect on a workflow |
|---|---|---|---|
| Busy timeout | `BUSY_TIMEOUT_SECONDS = 30.0`, passed as `connect(timeout=...)` with no additional `PRAGMA busy_timeout` | `app/db.py:57-62`, `:121-125` | A statement that must wait for another connection's lock waits up to thirty seconds; past that, the request ends on the 500 page rather than retrying |
| Request timeout, rate limit, body-size limit | None configured | `app/config.py:53-59` sets five keys, none of them a limit | A slow request is bounded only by the database lock wait |
| Retry or backoff window | None | §4.7.3 | A failed write is never re-attempted by the application |
| Availability or recovery-time objective | None stated | Repository search for service-level terms | Nothing in the code measures, reports or enforces availability |

Two framework defaults bound a response further, and neither is a product decision: the development server concurrency is that of one process, and WAL allows a reader to proceed from its snapshot instead of waiting for a writer (§3.5.4).

### 4.8.2 Per-Request Statement Budget

Every screen's cost is a small fixed number of statements on one connection, which is what the fixed projections and the single-source connection are for. Counts below exclude the first-use `PRAGMA` calls and the member existence lookup that runs only when an assignee or author is submitted.

| Workflow | Statements per request | Composition |
|---|---|---|
| Dashboard `GET /` | 3 | Grouped status aggregate, `COUNT(*)`, project row |
| Task list `GET /tasks` | 3 | Filtered task select, member select, total count |
| Task detail `GET /tasks/<id>` | 3 | Task select, comment select, member select |
| Create form `GET /tasks/new` | 1 | Member select |
| Edit form `GET /tasks/<id>/edit` | 2 | Task select, member select |
| Project screen `GET /project` | 1 | Project row |
| Accepted task create | 3 | Project row, `INSERT`, read-back |
| Accepted task edit | 3 | Task existence, `UPDATE`, read-back |
| Accepted status or assignment change | 3 | Task existence, `UPDATE`, read-back |
| Accepted comment | 4 | Task existence, existence probe, `INSERT`, read-back |
| Accepted project save | 2 | Upsert, read-back |
| Rejected data-entry post | 1 to 3 | Re-read of the stored record plus the select lists the re-render needs; nothing is written |

Three rules keep that budget from growing quietly: the task projection carries the assignee join and the correlated comment count in one statement, so no list row costs a second query (`app/services/tasks.py:83-100`); the comment projection joins the member table for the author name for the same reason (`app/services/comments.py:30-47`); and the dashboard folds three buckets into one grouped pass rather than a `COUNT` per card (`app/services/metrics.py:41-44`). The indexes in `app/schema.sql:84-89` match those read paths one for one.

### 4.8.3 Start-up and Operator Timing

| Operation | Work performed | Timing consideration |
|---|---|---|
| Start-up on an initialised database | One `sqlite_master` lookup inside an application context | Constant cost; no schema work, no data access |
| Start-up on an empty or missing database | Full `app/schema.sql` execution — four drops, four creates, four indexes | Runs before the server accepts a request, so the first request never pays for it |
| `init-db` | The same DDL execution, then a log record | Discards every row; the model treats the file as disposable (§3.5.3) |
| `seed-db` | Drops, DDL, then four insert phases and two read-backs | One synchronous run inside one connection context; a writer holding the lock during it is what the thirty-second busy timeout exists to absorb |
| Every request | One connection opened per application context at first database use | A request that never touches the database opens none |

Because the seed run is a single synchronous transaction, it is also the workload most likely to make a concurrent read wait — which is precisely the case `tests/test_dashboard.py:712-749` exercises from the reader's side.

### 4.8.4 Deadline Windows as Business Timing

The product's only recurring time semantics are the deadline windows, and they are defined in three places that must agree:

| Window | Definition | Evidence |
|---|---|---|
| Overdue | A deadline earlier than today on a task whose status is not `completed` | `app/services/tasks.py:196-201` |
| Due today | A deadline equal to today | `app/services/tasks.py:202-204` |
| Due this week / soon | Today through today + 6 inclusive, `SOON_WINDOW_DAYS = 6` | `app/services/tasks.py:77-81`, `app/templating.py:71-75`, `:250-256` |
| One day per render | A single `reference_day()` reading serves both the filter predicate and the rendered indicator, so a page rendered across midnight cannot label one row against a different day than another | `app/templating.py:152-178`; `app/blueprints/tasks.py:334-345` |

One timing inconsistency is worth stating plainly, because it is visible to a reviewer. Stored timestamps are UTC text written by SQLite's `datetime('now')` default and rendered without time-zone conversion (`app/schema.sql:34-35`, `:70-71`; `app/templating.py:194-206`), while the deadline windows are measured from the host's local date (`app/templating.py:172-177`). On a host whose clock is not UTC, a timestamp shown as "Created" and a deadline bucket can therefore describe different calendar days. The code documents the UTC choice deliberately rather than by omission, and no configuration option moves the reference day.


## 4.9 End-to-End User Journeys

### 4.9.1 First-Run Journey: Empty File to a Working Board

A new installation reaches a usable board without a configuration step, because the schema is applied at start-up and the empty states tell the operator how to load the sample data.

```mermaid
flowchart TD
    subgraph L1["Operator"]
        O1["Set DATABASE and SECRET_KEY, or accept the defaults"]
        O2["Run flask --app app run"]
        O3["Run flask --app app seed-db for a populated board"]
    end
    subgraph L2["Application process"]
        P1["create_app resolves the path and creates its folder"]
        P2["ensure_schema finds no task table and executes schema.sql"]
        P3["Blueprints and error handlers are registered"]
        P4["seed_db_command calls seed_database with the configured path"]
    end
    subgraph L3["SQLite file"]
        Q1["Four tables and four indexes created empty"]
        Q2["Tables dropped and recreated, then one project, five members, twelve tasks, eight comments written"]
    end
    subgraph L4["Reviewer"]
        R1["Dashboard renders zeros, the empty task state and the empty project panel"]
        R2["Project screen renders No project details yet with the form"]
        R3["After seeding the dashboard reports twelve tasks across three buckets"]
    end
    O1 --> O2
    O2 --> P1
    P1 --> P2
    P2 --> Q1
    Q1 --> P3
    P3 --> R1
    R1 --> R2
    O1 --> O3
    O3 --> P4
    P4 --> Q2
    Q2 --> R3
```

Two properties of this journey are worth naming. The start-up path is idempotent: on an initialised file `ensure_schema` returns after one lookup and touches nothing. The seed path is destructive by design: it drops the four tables before recreating them, so the documented command produces the same dataset however many times it runs (`app/db.py:196-218`, `seed.py:322-366`).

### 4.9.2 Operating Journey: Record, Create, Triage, Progress, Discuss

The five workflows a reviewer moves through form one continuous journey, and each hand-off crosses a lane boundary — reviewer to HTTP layer to service layer to the file, and back.

```mermaid
flowchart TD
    subgraph R["Reviewer"]
        R1["Open Project and submit name, description and dates"]
        R2["Open Tasks, press Create task"]
        R3["Filter the board by status, assignee or deadline"]
        R4["Pick a status from a row, or assign from the detail page"]
        R5["Add a comment on the task detail page"]
    end
    subgraph V["Blueprint and validation layers"]
        V1["parse_project_form returns values with an empty error map"]
        V2["parse_task_form validates five fields against the project start date"]
        V3["parse_task_filters validates three query parameters"]
        V4["Existence check, then closed-set check, then carried filter check"]
        V5["parse_comment_form validates author and body"]
    end
    subgraph S["Service layer"]
        S1["save_project upserts row 1"]
        S2["create_task inserts and reads the row back"]
        S3["list_tasks applies the WHERE clauses and the sort"]
        S4["set_status or set_assignee updates and reads back"]
        S5["add_comment probes, inserts and reads back"]
    end
    subgraph D["SQLite file"]
        D1["project row id 1 written"]
        D2["task row written with project_id and status pending"]
        D3["rows returned already filtered and ordered"]
        D4["status or assignee and updated_at changed"]
        D5["comment row appended"]
    end
    R1 --> V1 --> S1 --> D1
    R2 --> V2 --> S2 --> D2
    R3 --> V3 --> S3 --> D3
    D3 --> R4
    R4 --> V4 --> S4 --> D4
    R5 --> V5 --> S5 --> D5
```

The journey explains why the project record is not optional in practice: once it exists, its start date is the lower bound every task deadline is checked against, so a deadline recorded before the project has no bound while one recorded after must respect it (`app/validation.py:421-451`). It also shows the shape every write shares: a service call, a committed statement, a re-read and a confirmation — the sequence detailed in §4.4.2.


## 4.10 References

- `app/__init__.py` — the `create_app` assembly order, the five Jinja globals, the blueprint registration and the 400, 404, 405 and 500 handlers, including the write-only-endpoint redirect rule.
- `app/config.py` — the five-key configuration mapping, `DEV_SECRET_KEY`, `DEFAULT_DATABASE` and the repository-root path resolution used by the start-up flow.
- `app/db.py` — the only `sqlite3.connect` call under `app/`, the `flask.g` connection cache, `BUSY_TIMEOUT_SECONDS = 30.0`, WAL, `is_sqlite_integer`, `close_db`, `ensure_schema`, `init_db`, the two CLI commands and `unusable_database_error`.
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` and the frozen `Project`, `Member`, `Task` and `Comment` dataclasses the flows pass between layers.
- `app/schema.sql` — the four tables and four indexes, the single-project `CHECK (id = 1)`, the closed status `CHECK`, the date `GLOB` checks, the comment cascade and the child-first drops.
- `app/templating.py` — `reference_day`, `SOON_WINDOW_DAYS`, `deadline_state`, `format_deadline`, `format_date`, `format_datetime`, `status_label`, `app_path` and the filter and global registration.
- `app/validation.py` — every parser, the field order inside each parser, the member-resolution rule and all sixteen `MSG_*` sentences.
- `app/blueprints/dashboard.py` — the `GET /` flow that composes the metrics and the project read.
- `app/blueprints/project.py` — the `GET`/`POST /project` flow, the rejected-post re-render and the save confirmation.
- `app/blueprints/tasks.py` — the nine task rules, the two rejection paths, `_bad_request`, `_carried_filters`, `_redirect_after_quick_action` and the ordered checks in the status and assign actions.
- `app/services/tasks.py` — the shared task projection, the three filter predicates, the deadline buckets and the four mutations with their commit and read-back.
- `app/services/projects.py` — the single-row upsert, the `None`-before-first-save contract and the read-back after the commit.
- `app/services/comments.py` — the member join, the `created_at ASC, id ASC` ordering, the existence probe before the insert and the read-back.
- `app/services/members.py` — the read-only member surface and the `None` answers for absent or unrepresentable ids.
- `app/services/metrics.py` — the grouped aggregate, the shared `COUNT(*)` and the deferred read transaction with its rollback.
- `app/templates/base.html` — the shell, the three navigation links, the `aria-current` rule and the flash include point.
- `app/templates/dashboard.html` — the four metric cards with their filtered list targets and the two dashboard empty states.
- `app/templates/project.html` — the four project controls, the empty state and the echo of a date the control cannot display.
- `app/templates/tasks/list.html` — the heading, the toolbar, the result line and the include order of the filter bar and table.
- `app/templates/tasks/form.html` — the five task fields, the write-rule form action of each screen and the Cancel target.
- `app/templates/tasks/detail.html` — the three action forms, their `origin` hints, the conversation listing and the add-comment form.
- `app/templates/partials/_task_table.html` — the per-row status form with its `origin=list` hint and the three `filter_*` hidden inputs, plus both empty states.
- `app/templates/partials/_filter_bar.html` — the GET filter form, its vocabulary-driven options and the Apply and Clear controls.
- `app/templates/partials/_flash.html` — the flash region, its category mapping and the single `get_flashed_messages` call.
- `app/templates/partials/_field_errors.html` — the `role="alert"` error summary and the per-field message macro.
- `app/templates/partials/_metric_card.html` — the dashboard card macro each metric link renders through.
- `app/templates/errors/400.html`, `app/templates/errors/404.html`, `app/templates/errors/500.html` — the three rendered failure pages, their heading from `error.name` and code, their description and the `app_path` back link.
- `app/static/css/app.css` — the only stylesheet, which supplies every class the templates use.
- `seed.py` — `SAMPLE_DATA`, the drop-then-DDL sequence, member ids read back by email, task ids read back in insertion order, the single connection context and the printed summary.
- `tests/conftest.py` — the per-test database, the `app` fixture built by `create_app` and the `seeded_client` fixture that calls `seed.seed_database`.
- `tests/test_tasks.py` — the `HEAD` read-branch assertions, the 405 kept outside the three task actions, the redirect from a read of a write-only action, and the rule that a form's read path accepts no write.
- `tests/test_dashboard.py` — the read taken through another connection's write lock, the 500 page inside the shell and the `PROPAGATE_EXCEPTIONS` condition it requires.
- `requirements.txt` — the seven runtime pins that establish the absence of any HTTP client, CSRF extension or CSRF-capable dependency.
- `pyproject.toml` — the package identity, the Python floor and the pytest and coverage configuration.
- `.gitignore` — the `instance/`, `*.sqlite3` and WAL sidecar rules that mark the database file as disposable.
- `app/`, `app/blueprints/`, `app/services/`, `app/templates/` — the four package folders whose contents establish the layer boundaries this section's flows traverse.
- §2.1 Feature Catalog (this specification) — the feature identifiers F-001 to F-014 used throughout this section.
- §3.5 Databases & Storage (this specification) — the storage, transaction, concurrency and caching facts §4.4, §4.5 and §4.8 rely on, including the statement that the thirty-second busy timeout ends on the 500 page.


# 5. System Architecture

## 5.1 High-Level Architecture

### 5.1.1 System Overview

Taskboard is a **server-rendered, single-process monolith**. One WSGI application object, produced by `create_app()` in `app/__init__.py`, serves every screen; every request is answered by rendering an HTML document, and every write is a form-encoded POST. The application contains no JavaScript, no JSON endpoint, no background worker, no message broker and no separate front-end service — a tree-wide search of `app/templates/` finds no `<script>` element and no inline event-handler attribute, and no module under `app/blueprints/` calls `jsonify`.

Inside the process the architecture is **layered with a single direction of dependency**: HTTP layer → input boundary → domain services → data access → SQLite. Presentation vocabulary and templates sit beside the HTTP layer and read only the domain's value objects. Each layer is a package or module with a stated contract, and each boundary rule is written down in the module docstring that owns it.

| Architectural style | What it means in this system | Where it is realized |
|---|---|---|
| Layered monolith | Five layers in one deployable, no network hop between them; each layer talks only to the one below | `app/blueprints/`, `app/validation.py`, `app/services/`, `app/db.py`, `app/schema.sql` |
| Application factory (composition root) | Nothing runs at import time beyond definitions; the whole object graph is built by one function per application instance | `create_app()` in `app/__init__.py:90-218` |
| Blueprint-per-screen-area routing | Three blueprints registered without `url_prefix`, each declaring its full paths; blueprint and view names are the `url_for` contract every template resolves against | `dashboard.bp` (`GET /`), `project.bp` (`GET|POST /project`), `tasks.bp` (9 URL rules) |
| Transaction-script services over raw SQL | One function per use case, each a static parameterized statement plus a commit; results are frozen dataclasses, never `sqlite3.Row` | `app/services/tasks.py`, `comments.py`, `projects.py`, `members.py`, `metrics.py` |
| Post/Redirect/Get with in-place re-render on rejection | A successful write flashes one message and redirects (302); a rejected form re-renders at 200 with the submitted values and per-field messages; a closed value outside its set answers 400 naming the parameter | `app/blueprints/tasks.py:353-541`, `app/blueprints/project.py:71-103` |
| Embedded single-file relational store | One SQLite file, WAL journal, foreign keys enforced per connection, 30-second busy timeout; no database server, no ORM, no migration tool | `app/db.py:57-134`, `app/schema.sql` |

**Architectural principles.** Each is a rule the code enforces rather than a stated preference:

- **One home per rule and per vocabulary.** `TASK_STATUSES` and `DEADLINE_FILTER_LABELS` (`app/models.py:32-54`), `FIELD_LIMITS`, `DEADLINE_FILTERS` and the sixteen `MSG_*` sentences (`app/validation.py:98-167`), `MONTHS` and `SOON_WINDOW_DAYS` (`app/templating.py:56-75`) are declared once; the factory publishes five of them into Jinja (`app/__init__.py:154-160`) so a template never restates a bound or a label.
- **No web object below the HTTP layer.** `app/validation.py` receives plain `Mapping[str, str]` values, `app/services/` imports nothing from `flask` except `current_app`/`g` through `app/db.py`, and neither imports `request`, `flash`, `redirect` or a template. That is what makes the parsers and services unit-testable with no client.
- **The service layer owns SQL; the parser owns meaning.** A submitted string is typed once in `app/validation.py`, bound once in a service, and never re-typed afterwards — `app/services/tasks.py:29-41` states explicitly that it stores the values it is handed and never re-parses a date.
- **Nothing submitted reaches a statement, a URL or the markup unescaped.** Every statement binds parameters (`app/services/*.py`), every template is `.html` so Jinja autoescaping applies, no `|safe` appears in the tree, and every redirect target is built with `url_for`/`app_path` — `app/blueprints/tasks.py:54-55` records that the module has no `next` parameter and therefore no open-redirect surface.
- **Derived figures are never stored.** The dashboard computes its four counts per request (`app/services/metrics.py`); no counter column exists in the schema.
- **One reference day per request.** `templating.reference_day()` caches today on `flask.g` and the task list hands the same value to the deadline filter, so the bucket a row is selected by and the word beside its deadline cannot disagree (`app/templating.py:152-178`, `app/blueprints/tasks.py:337-345`).
- **Degrade to text, never to a failed page.** A stored date that cannot be parsed renders as an empty string, an unknown status renders as its own stored text, and an unreadable deadline renders as the stored text (`app/templating.py:181-301`).
- **Failure is a page inside the shell.** The 400, 404 and 500 handlers are installed on the application object, not a blueprint, so a failure raised while building a URL or before a blueprint is chosen still reaches the application's own pages (`app/__init__.py:180-195`).

**System boundaries and major interfaces.**

| Boundary | Direction | Contract | Evidence |
|---|---|---|---|
| HTTP | Inbound | 11 application routes over 12 URL rules across 3 blueprints; form-encoded request bodies; HTML responses; one signed cookie carrying flash text | Live URL map from `create_app`; `app/config.py:53-59` |
| In-process Python | Internal | `(values, errors)` pairs from `app/validation.py`; frozen dataclasses from `app/models.py`; `list`/`None` returns from services (an unknown id is `None`, never an exception) | `app/validation.py:1-42`, `app/services/tasks.py:237-261` |
| Persistence | Outbound | One SQLite file named by the `DATABASE` setting, resolved against the repository root; four tables and four indexes; DDL executed from `app/schema.sql` | `app/config.py:65-95`, `app/db.py:64-67`, `app/schema.sql` |
| Configuration | Inbound | Two environment variables with working defaults: `DATABASE` and `SECRET_KEY`; the remaining three keys are fixed defaults | `app/config.py:38-62` |
| Operator CLI | Inbound | `flask --app app run`, `init-db`, `seed-db`; the two database commands are registered once, by `db.init_app` | `app/db.py:249-292`, `app/__init__.py:146` |

```mermaid
flowchart TD
    subgraph Outside["Outside the process"]
        Browser["Web browser: links and form posts"]
        Operator["Operator: flask CLI commands"]
    end
    subgraph HTTPLayer["HTTP layer - app/blueprints"]
        DashBP["dashboard.bp: GET /"]
        TaskBP["tasks.bp: 9 URL rules"]
        ProjBP["project.bp: GET and POST /project"]
    end
    subgraph InputBoundary["Input boundary - app/validation.py"]
        Parsers["Five parsers: typed values plus one message per field"]
    end
    subgraph DomainLayer["Domain services - app/services"]
        SvcTasks["tasks"]
        SvcComments["comments"]
        SvcProjects["projects"]
        SvcMembers["members"]
        SvcMetrics["metrics"]
    end
    subgraph DataLayer["Data access - app/db.py and app/schema.sql"]
        Conn["get_db: one connection per app context"]
        DDL["schema.sql: 4 tables, 4 indexes"]
    end
    subgraph PresentLayer["Presentation - app/templating.py plus templates"]
        Filters["Four filters, two globals"]
        Templates["Shell, 5 views, 5 partials, 3 error pages"]
    end
    File[("SQLite file: instance/taskboard.sqlite3")]
    Browser --> DashBP
    Browser --> TaskBP
    Browser --> ProjBP
    Operator --> Conn
    Operator --> DDL
    TaskBP --> Parsers
    ProjBP --> Parsers
    Parsers --> SvcMembers
    TaskBP --> SvcTasks
    TaskBP --> SvcComments
    TaskBP --> SvcMembers
    TaskBP --> SvcMetrics
    ProjBP --> SvcProjects
    DashBP --> SvcMetrics
    DashBP --> SvcProjects
    SvcTasks --> SvcProjects
    SvcTasks --> Conn
    SvcComments --> Conn
    SvcProjects --> Conn
    SvcMembers --> Conn
    SvcMetrics --> Conn
    Conn --> File
    DDL --> File
    TaskBP --> Templates
    ProjBP --> Templates
    DashBP --> Templates
    Templates --> Filters
```

### 5.1.2 Core Components Table

| Component | Primary Responsibility | Key Dependencies and Integration Points | Critical Considerations |
|---|---|---|---|
| Application factory (`app/__init__.py`) | The only composition root: applies configuration, resolves the database path and creates its folder, wires the data layer and template vocabulary, bootstraps the schema, mounts three blueprints, installs the 400/404/405/500 handlers | `app.config`, `app.db`, `app.templating`, the three blueprints; consumed by `flask --app app` and by every test through `create_app(test_config)` | Order is load-bearing: config → path → `db.init_app` → filters/globals → `ensure_schema` → blueprints → handlers. `init-db`/`seed-db` must not be registered a second time ("Command already registered"). `OSError` from folder creation and `sqlite3.Error` from the schema apply are translated into one `click.ClickException` |
| Configuration (`app/config.py`) | Five-key default mapping plus `resolve_database_path` | Imports only `os` — the lowest layer, so no import cycle is possible; read once by the factory | A relative `DATABASE` resolves against `os.path.dirname(app.root_path)`, not `app.instance_path`, because `instance_path` moves for an installed distribution. `DEV_SECRET_KEY` is visibly fake and development-only |
| Data access (`app/db.py`) | The only `sqlite3.connect` call under `app/`; one connection per application context cached on `flask.g`; connection pragmas; the two CLI commands; the SQLite-integer guard | Called by all five services and by the factory's bootstrap; closes on `teardown_appcontext` | `PRAGMA foreign_keys = ON` is the only thing that makes the schema's `REFERENCES` and `ON DELETE CASCADE` real; WAL plus the 30-second busy timeout is the entire contention strategy; `is_sqlite_integer` must run before any id bind, because an out-of-range value raises `OverflowError` instead of matching no row |
| Schema (`app/schema.sql`) | The DDL for `project`, `member`, `task` and `comment`, four indexes, and the rules no form posts | Read through `current_app.open_resource` by `init_db`/`ensure_schema`, and through `SCHEMA_PATH` by `seed.py` | Carries its own child-first `DROP TABLE IF EXISTS` statements, so executing the file twice is safe and it doubles as the reset path; `CHECK (id = 1)` makes "one project" a schema rule; the status `CHECK` is what makes the dashboard buckets exhaustive and mutually exclusive |
| Domain services (`app/services/`) | Five HTTP-free modules owning persistence and business rules: `tasks` (list with three filters, detail, four mutations), `comments`, `projects` (upsert), `members` (read-only), `metrics` (two statements in one snapshot) | Called by blueprints; reach SQLite only through `db.get_db`; return the dataclasses in `app/models.py`; `tasks` reads `projects` for the project id | No module imports `request`, `flash`, `redirect` or a template; every statement binds parameters; an unknown id is answered with `None`, and the route decides the 404; each mutation commits and re-reads the row so the caller shows stored values |
| Value objects and vocabulary (`app/models.py`) | Frozen dataclasses `Project`, `Member`, `Task`, `Comment` with `from_row` constructors, plus `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` | Imported by services (build) and templates (read); `app/validation.py` derives its filter vocabularies from it | `Task.assignee_name` and `comment_count`, `Comment.author_name` are joined display values with defaults, so a plain row still constructs; `_column` tolerates a query that did not select the joined column |
| Input boundary (`app/validation.py`) | Five parsers returning `(values, errors)`, the sixteen message constants, the field bounds, the ISO-date normalizer, and the single member-existence rule shared by four controls | Imports no Flask object; its only service call is the read-only `services.members.get_member`; called by the three blueprints and by the list filter path | `errors` empty is the only success signal; a rejected value still returns the trimmed submitted text so the form repopulates; the filter parser's messages name parameters, because its errors become the 400 page rather than field messages |
| HTTP layer (`app/blueprints/`) | Nine views: parse one request, call exactly one service function, then flash-and-redirect or re-render | `app.validation`, `app.services`, `app.templating.reference_day`; templates by name | Unknown id is a 404 decided before the payload is inspected; quick actions re-validate the carried list filters before writing; no view writes SQL, opens a connection, formats a date or decides a business rule |
| Presentation (`app/templating.py`, `app/templates/`, `app/static/css/app.css`) | Four filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), two globals (`format_deadline`, `app_path`), `reference_day`, and the shell plus five views, five partials and three error pages | `app/models` for vocabulary; `current_app`/`g` for the reference day and the URL map; one stylesheet with no build step | `app_path` builds links from the application's URL map bound to a fixed server name, so the shell and the error pages still render for a request whose `Host` header cannot be encoded; filters return a string for any input rather than raising |
| Operational tooling (`app/db.py` commands, `seed.py`) | `init-db` (drop and recreate), `seed-db` (recreate and load the sample dataset), and the start-up schema bootstrap that makes a fresh checkout work | `click` via Flask's CLI; `seed.py` imports nothing from `app` and opens its own connection to the path it is handed, reading only `app/schema.sql` | The loader resolves every date as an offset from one `date.today()` and references members by `email`, so the seeded board exercises the overdue, due-today and due-this-week buckets on whatever day it runs |

### 5.1.3 Data Flow Description

Every request follows one of four shapes: a **read**, a **data-entry write**, a **quick action** or a **filtered read**. Each begins at the WSGI server, passes through Flask's URL map, and ends either in a rendered template or in a redirect.

**Read flow.** The route matches one rule and one method. The view calls its read services — `tasks.list` calls `parse_task_filters`, `templating.reference_day`, `services.tasks.list_tasks`, `services.members.list_members` and `services.metrics.total_task_count`; `tasks.detail` calls `services.tasks.get_task` first and aborts 404 when it returns `None` (`app/blueprints/tasks.py:388-404`). Services execute static SQL on the request's single connection and convert each `sqlite3.Row` into a frozen dataclass. The template renders those dataclasses through the registered filters and globals. No response is cached and no value survives the request.

**Data-entry write flow.** `POST /tasks`, `POST /tasks/<id>`, `POST /tasks/<id>/comments` and `POST /project` hand `request.form` to a parser, which returns typed values and a per-field error map. Errors present → the same template is rendered at 200 with the submitted values and the messages, and no statement runs. Errors absent → exactly one service call writes one row, commits, and re-reads it; the view flashes one sentence and redirects 302 to a URL it built itself. The redirect makes a refresh a GET, so a resubmission cannot duplicate the write.

**Quick-action flow.** `POST /tasks/<id>/status` and `POST /tasks/<id>/assign` carry a single value the interface only ever offers from a closed set. The view checks the task exists (404), validates the value against the closed set (400 naming the parameter), and only then re-validates the hidden `filter_status`/`filter_assignee`/`filter_deadline` inputs that let a list-origin action return the reviewer to the same filtered list. The order matters: a malformed request about where to return cannot leave a row changed (`app/blueprints/tasks.py:446-513`).

**Snapshot flow.** The dashboard runs a grouped aggregate and a `COUNT(*)` inside one explicit deferred transaction that it opens only when no transaction is already open, then rolls back in a `finally`, so the four numbers describe one snapshot and no read lock survives the request (`app/services/metrics.py`).

| Flow | Path through the system | Transformation | Store or cache touched |
|---|---|---|---|
| Read a page | URL map → view → service → `sqlite3.Row` → dataclass → template → HTML | Row columns to typed attributes; ISO dates to `26 Oct 2026` and relative deadline words | Request connection (`flask.g` key `db`); reference day (`flask.g` key `deadline_reference_day`) |
| Submit a form | `request.form` → parser → `(values, errors)` → service → bound parameters | Trim, NUL removal, length and date validation, member-id resolution to `int` | One `INSERT`/`UPDATE` statement plus `commit()` |
| Quick action | `request.form` → closed-set check → carried-filter re-validation → service → `url_for` | Status label lookup for the flash sentence; filters to a query string | One `UPDATE` statement plus `commit()` |
| Filter the list | Query string → `parse_task_filters` → fixed `WHERE` fragments plus bound values | A bucket name (`overdue`, `today`, `week`, `none`) to a SQL predicate measured from the request's reference day | Index `idx_task_status`, `idx_task_assignee`, `idx_task_deadline` |
| Dashboard | `dashboard_metrics()` → template | Three status buckets plus a total, defaulted to `0` for an empty bucket | `BEGIN DEFERRED` … `rollback()`; no stored counter |
| Seed or reset | `seed-db`/`init-db` → `executescript(app/schema.sql)` → inserts | Day offsets to ISO dates; member `email` to member id | The whole file: four tables dropped and recreated, then rows inserted in one commit |

**Integration patterns and protocols.** All client traffic is HTTP/1.1 with `application/x-www-form-urlencoded` bodies and `text/html` responses; there is no JSON, no XML, no RPC and no client-side fetch. The only cookie is the signed session cookie Flask uses for flash messages, flagged `SameSite=Lax` and `HttpOnly` (`app/config.py:56-57`). Persistence is the Python DB-API (`sqlite3`) over a local file; the schema is loaded from a package resource rather than from the working directory.

**Key data stores and caches.** There is exactly one data store: the SQLite file named by `DATABASE`. It holds four tables — `project` (one row, enforced by `CHECK (id = 1)`), `member`, `task`, `comment` — and four indexes, one per read path (`idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task`). There is no cache tier and no materialized view. The only caching is request-scoped: the connection on `flask.g` and the reference day on `flask.g`. Everything else — dashboard counts, list results, template output — is recomputed on every request, which is why no code path can leave a stale figure on screen.

### 5.1.4 External Integration Points

The system integrates with no third-party service: `requirements.txt` pins seven packages (Flask, Werkzeug, Jinja2, itsdangerous, MarkupSafe, click, blinker), all of which are the framework and its own runtime closure, and no HTTP client, mail transport, broker or identity provider appears anywhere under `app/` or in `seed.py`. The integration surface is therefore entirely local.

| System Name | Integration Type | Data Exchange Pattern | Protocol / Format |
|---|---|---|---|
| Web browser | Client of the application; the only user-facing interface | Request/response per page view or form post; server-rendered HTML with one stylesheet, no client script | HTTP/1.1 over the loopback interface; form-encoded requests; HTML responses; signed session cookie for flash text |
| SQLite engine (in-process `sqlite3`) | Embedded database library, not a service | Synchronous statement execution on one connection per application context; explicit `commit()` per write; deferred read transaction per dashboard render | Python DB-API 2.0 over a local file; `sqlite3.Row` rows; WAL journal mode; foreign keys enforced per connection |
| Repository filesystem | Local state and package resources | The database file is created if absent, plus its WAL/SHM sidecars; the DDL is read as a package resource | Path resolved by `config.resolve_database_path`; `current_app.open_resource("schema.sql")` |
| Operating-system environment | Configuration input | Two variables read once at application construction, each with a working default | `DATABASE`, `SECRET_KEY` environment variables; process environment strings |
| Operator command line | Administrative interface | Three commands: run the development server, drop and recreate the schema, rebuild the sample dataset | Flask/Click CLI invocation with `--app app`; a one-line `Error:` message and exit status 1 on an unusable database |

**SLA requirements.** None are stated, and none should be inferred: no latency, throughput, availability, concurrency or data-volume target appears anywhere in the repository, and there is no service to agree an SLA with. The only time bound the code declares is SQLite's 30-second busy timeout (`BUSY_TIMEOUT_SECONDS = 30.0` in `app/db.py:62`), which bounds how long a statement waits for a lock another process holds before the request ends on the 500 page. Availability is a property of one local process on the loopback interface, so the absence of authentication, CSRF tokens and TLS is an accepted consequence of the deployment assumption rather than an oversight; §5.4.4 records that assumption and what would have to change if the application were exposed beyond `127.0.0.1`. Measured on a seeded database, page renders range from a 1.9 KB dashboard to an 18.9 KB twelve-row task list, and error pages are 1.1–1.3 KB — figures that describe the response sizes of the current, unpaginated design rather than any stated budget.


## 5.2 Component Details

### 5.2.1 Application Factory and Configuration

**Purpose and responsibilities.** `create_app(test_config=None)` is the single composition root and the only place the application is assembled (`app/__init__.py:90-218`). It builds `Flask(__name__, instance_relative_config=True)`, layers `config.config_mapping(test_config)` over the defaults, raises `app.logger` from `NOTSET` to `INFO` only when the caller chose no level, resolves the `DATABASE` setting to an absolute path, creates the folder holding it, calls `db.init_app` and `templating.init_app`, publishes five Jinja globals, applies the schema inside an application context, mounts the three blueprints, installs the four error handlers and writes two log records. `app/config.py` holds the five-key default mapping and `resolve_database_path`; it imports only `os`, so it cannot participate in an import cycle.

**Technologies.** Flask 3.1.3 with `instance_relative_config=True`; the standard `logging` module driven through `app.logger`; `click.ClickException` as the CLI-facing error type returned by `db.unusable_database_error`.

**Key interfaces.** `create_app(test_config: dict | None) -> Flask` is the only export. `config.config_mapping(test_config=None) -> dict` and `config.resolve_database_path(value, repository_root) -> str` are the configuration surface; the `test_config` argument is how every test injects a temporary `DATABASE` and `TESTING` (`tests/conftest.py:66-78`).

**Data persistence requirements.** The factory requires a database path whose parent folder it can create, and a file it can open as SQLite; either failure raises a `click.ClickException` naming the setting, the resolved path, the library's reason and the fix. The resolution base is `os.path.dirname(app.root_path)` — the repository root — not `app.instance_path`, because `instance_path` moves for an installed distribution while `DEFAULT_DATABASE`, the `.gitignore` entry and the documented commands are all fixed relative to the repository root (`app/config.py:65-95`).

**Scaling considerations.** The factory is per-application-instance and holds no global state, so any number of isolated applications can coexist in one process — exactly what the test suite does. Two values are process-wide by nature: the `SECRET_KEY` fallback and the environment variables, both read once per construction. Nothing in the factory would obstruct running several processes against one database file, but SQLite's single-writer lock becomes the limit before process count does.

### 5.2.2 Data Access Layer

**Purpose and responsibilities.** `app/db.py` is the only module under `app/` that calls `sqlite3.connect`. It provides one connection per application context, applies the three pragmas that give the schema meaning, closes the connection at teardown, and registers the two CLI commands. It also owns the one rule every primary-key read and write depends on: `is_sqlite_integer`, which answers whether an id can be bound at all.

**Technologies.** The standard-library `sqlite3` module over SQLite 3.45.1 (the version present in this environment), `sqlite3.Row` as the row factory, and `flask.g` for the per-context handle.

**Key interfaces.**

| Interface | Contract | Notes |
|---|---|---|
| `get_db() -> sqlite3.Connection` | The connection for the current application context, created on first use and cached on `g` | `row_factory = sqlite3.Row`; `PRAGMA foreign_keys = ON`; `PRAGMA journal_mode = WAL`; `timeout=30.0` |
| `close_db(exception=None)` | Closes and forgets the cached connection | Registered on `teardown_appcontext`; tolerates a context that never opened one |
| `init_db()` / `ensure_schema() -> bool` | Drop-and-recreate the schema; apply it only when the `task` table is absent | Both read the DDL as a package resource; `ensure_schema` returns whether it had to apply it |
| `is_sqlite_integer(value) -> bool` | Whether a value fits SQLite's signed 64-bit `INTEGER` | Checked before every id bind, because an out-of-range bind raises `OverflowError` instead of matching no row |
| `init_app(app)` | Registers teardown plus `init-db` and `seed-db` | The single registration site; a second one makes `flask --app app` fail |

**Data persistence requirements.** The file must be writable and must be SQLite. Foreign-key enforcement is per connection, not stored in the file, so it must be set on every handle; WAL is stored in the file, so setting it is a cheap no-op after the first connection. No module outside `app/db.py` opens or closes a connection, and `seed.py` is the deliberate exception because it runs outside any application context.

**Scaling considerations.** WAL lets a reader work from the last committed snapshot while another connection holds the write lock, so reads do not block on a writer; writes still serialise on one writer lock, and the 30-second timeout is how long a statement waits before the request fails. The handle is per application context, so concurrent request threads each get their own connection. Beyond one process the design's ceiling is the single file, not the application.

### 5.2.3 Schema and Persistence Model

**Purpose and responsibilities.** `app/schema.sql` is the single statement of the physical model and of the rules no form can post. It carries its own child-first `DROP TABLE IF EXISTS` statements, so it is both the create path and the reset path.

| Table | Cardinality and key columns | Rules enforced here rather than in Python |
|---|---|---|
| `project` | Exactly one row: `CHECK (id = 1)`; `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at` | `start_date` and `end_date` must match `YYYY-MM-DD`, be no earlier than `0001-01-01` and be a real calendar day (`GLOB` plus `IS date(...)`) |
| `member` | Any number of rows; `email` is `UNIQUE` | `name` and `role` bounded to 1–80 characters — the only bounded fields no form posts, since members arrive only with sample data |
| `task` | Any number; `project_id` and `assignee_id` nullable with `REFERENCES`; `status` defaults to `pending` and is `CHECK`-constrained to the three statuses; `deadline` nullable and date-shaped | The closed status set, which is what makes the dashboard's three buckets exhaustive and mutually exclusive |
| `comment` | Any number; `task_id NOT NULL REFERENCES task(id) ON DELETE CASCADE`; `author_id NOT NULL REFERENCES member(id)` | That no comment outlives its task, once foreign keys are enforced on the connection |

Four indexes exist, one per read path: `idx_task_status` (status filter and dashboard aggregate), `idx_task_assignee` (assignee filter), `idx_task_deadline` (deadline buckets) and `idx_comment_task` (a task's comment list).

**Technologies.** SQLite DDL executed through `executescript`; the file is also read by plain SQLite tooling.

**Key interfaces.** The DDL is not imported: `app/db.py` reads it via `current_app.open_resource("schema.sql")` and `seed.py` resolves it through `SCHEMA_PATH = Path(__file__).resolve().parent / "app" / "schema.sql"`, so both read the installed package rather than the working directory.

**Data persistence requirements.** The schema is the floor for every other component: a missing `task` table triggers the start-up bootstrap, and a drifted schema is corrected only by `init-db` or `seed-db`, because no migration tool exists.

**Scaling considerations.** Dates are stored as ISO-8601 text, so text comparison orders them correctly and no date type conversion is needed on either side. The absence of a version column or soft-delete flag is deliberate: no row is ever deleted by application code, so the only growth is append-only.

### 5.2.4 Domain Services

**Purpose and responsibilities.** `app/services/` is the HTTP-free domain layer. Each module is a transaction script per use case: one static parameterized statement (or two, for a read that must be one snapshot), one `commit()` on a write, and a frozen dataclass returned to the caller. No module here imports `request`, `flash`, `redirect` or a template, and `app/services/__init__.py` imports nothing so sibling imports cannot create a cycle.

| Module | Public interface | Returns | SQL and behaviour it owns |
|---|---|---|---|
| `tasks` | `list_tasks(filters, today=None)`, `get_task`, `create_task`, `update_task`, `set_status`, `set_assignee` | `list[Task]`, `Task`, `Task | None` | One shared projection (`LEFT JOIN member` plus a correlated comment count), the three filter predicates, `ORDER BY t.id`, and an `updated_at` refresh on every mutation; an unknown deadline bucket raises `ValueError` so the filter fails closed |
| `comments` | `list_comments(task_id)`, `add_comment(task_id, values)` | `list[Comment]`, `Comment | None` | `JOIN member` for the author name, `ORDER BY c.created_at ASC, c.id ASC`, and an existence check before the insert so a missing task becomes `None` rather than a foreign-key error |
| `projects` | `get_project()`, `save_project(values)` | `Project | None`, `Project` | The single-row read and one `INSERT ... ON CONFLICT(id) DO UPDATE` upsert, so no read decides between insert and update; `created_at` is preserved, `updated_at` refreshed |
| `members` | `list_members()`, `get_member(member_id)` | `list[Member]`, `Member | None` | `ORDER BY name, id` for stable selects; `None` and out-of-range ids answered without a query |
| `metrics` | `dashboard_metrics()`, `total_task_count()` | `dict[str, int]`, `int` | One grouped aggregate plus the shared `COUNT(*)` inside an explicitly opened deferred transaction, rolled back in `finally` |

**Technologies.** Python 3.12 with parameterized `sqlite3` statements; the dataclasses in `app/models.py` as the return type of every function.

**Key interfaces.** The contract every caller relies on: an unknown or unrepresentable id yields `None` (or an empty list) rather than an exception, and the route — not the service — decides that this is a 404. A mutation returns the row re-read from the database, so the value the reviewer sees is the stored value.

**Data persistence requirements.** Every statement binds its values; every write is a single statement followed by `commit()`, so a commit is the unit of atomicity and there are no savepoints or multi-statement business transactions. A failed read-back after a successful write raises `RuntimeError` rather than returning `None` from a function that promises a row.

**Scaling considerations.** `list_tasks` reads the whole matching set with no pagination and no `LIMIT`, and the list view issues a second `COUNT(*)` for its result line, so cost grows linearly with the table. The join and correlated count in the shared projection avoid per-row queries, which is the shape that would otherwise dominate. Every service function is stateless, so they scale with the process; the database file is the shared resource.

### 5.2.5 Value Objects and Shared Vocabulary

**Purpose and responsibilities.** `app/models.py` declares the four frozen dataclasses services build and templates read, plus the vocabularies that must not be restated anywhere: `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`. Because the dataclasses are frozen and the joined display fields default, a template can never index a raw `sqlite3.Row`, and a query that omits a joined column still constructs.

**Technologies.** `dataclasses.dataclass(frozen=True)` with `from_row` class methods and a `_column` helper that tolerates an unselected column.

**Key interfaces.** `Project`, `Member`, `Task` and `Comment`, each with a `from_row(sqlite3.Row)` constructor; `Task.assignee_name`/`comment_count` and `Comment.author_name` are the joined display values.

**Data persistence requirements.** None — these objects are transient. Their field types are the stored shapes: ISO-8601 text for dates, the UTC text SQLite writes for timestamps, and a lowercase member of `TASK_STATUSES` for a status.

**Scaling considerations.** Construction is one object per row, so memory is proportional to the result set; that is one more reason the list is unpaginated by design rather than by accident.

### 5.2.6 Input Boundary

**Purpose and responsibilities.** `app/validation.py` reads every submission the application accepts and returns `(values, errors)`: typed values for a service call and at most one message per offending field. It also owns the wording of all sixteen messages and the four field bounds (120 / 200 / 2000 / 1000), so a rule and the sentence describing it change together.

**Technologies.** Pure Python over `Mapping[str, str]` (`Form` and `Query` type aliases), `datetime.date.fromisoformat` behind a strict ten-character shape check, and no Flask import at all — the parsers can be unit-tested with a plain dict.

**Key interfaces.** `parse_project_form`, `parse_task_form`, `parse_comment_form` and `parse_task_filters` return `(values, errors)`; `parse_iso_date` normalizes a submitted date or returns `None`; `is_valid_status` serves the two quick actions; `resolve_member_id` is the public form of the single existence check that the assignee field, the assignee filter, the comment author and the assign quick action all share.

**Data persistence requirements.** Read-only. Its only service call is `members.get_member`, which is what guarantees four separate controls cannot disagree about who is on the team.

**Scaling considerations.** Stateless and pure apart from that one lookup, which is answered without a query for a value that cannot name a member (not ASCII digits, more than nineteen significant digits, or `None`). Trimming removes the NUL character before measuring, because SQLite's text functions end a string at a NUL and the stored value would otherwise differ from the value the parser accepted.

### 5.2.7 HTTP Layer

**Purpose and responsibilities.** The three blueprint modules are the whole HTTP surface: nine views serving eleven application routes over twelve URL rules (the twelfth is Flask's `static` endpoint). Every view does the same small thing in the same order — read `request.args` or `request.form`, parse, call exactly one service function, then flash and redirect or re-render at 200. No view writes SQL, opens a connection, formats a date, or decides a business rule.

| Route | Method | Endpoint | Outcome |
|---|---|---|---|
| `/` | GET | `dashboard.index` | 200 with `dashboard_metrics()` and `get_project()` handed to `dashboard.html` unchanged |
| `/project` | GET, POST | `project.view` | 200 with the stored record (or `None`) on GET; 302 with `Project details saved.` on an accepted POST; 200 with field messages and nothing written on a rejected one |
| `/tasks` | GET | `tasks.list` | 200 with the filtered list, the member options and the unfiltered total; 400 naming every rejected filter parameter |
| `/tasks/new`, `/tasks` | GET, POST | `tasks.create` | 200 with the empty form (Status defaulting to Pending) on GET; 302 to the new task on an accepted POST; 200 re-render on a rejected one |
| `/tasks/<int:task_id>` | GET | `tasks.detail` | 200 with the task, its comments and the member options; 404 when no task has that id |
| `/tasks/<int:task_id>/edit`, `/tasks/<int:task_id>` | GET, POST | `tasks.edit` | 200 with the stored values on GET; 302 to the detail page on an accepted POST; 200 re-render on a rejected one; 404 on either method for an unknown id |
| `/tasks/<int:task_id>/status` | POST | `tasks.set_status` | 302 to the filtered list when `origin=list`, else to the detail page; 404 before the body is read; 400 naming `status` for a value outside the set |
| `/tasks/<int:task_id>/assign` | POST | `tasks.set_assignee` | 302 to the filtered list or the detail page; 404 for an unknown id; 400 naming `assignee_id` for a value that resolves to no member; an empty value clears the assignment |
| `/tasks/<int:task_id>/comments` | POST | `tasks.add_comment` | 302 to the detail page on an accepted post; 200 re-render with the typed body and messages on a rejected one; 404 for an unknown id |

**Technologies.** Flask blueprints registered without `url_prefix`, so each rule states its full path; `url_for` for every redirect target; `flash` for the one confirmation sentence per accepted write; `abort(400, description=...)` and `abort(404)` for the malformed-request and missing-row paths.

**Key interfaces.** The blueprint name and view name are the `url_for` contract every template resolves against (`tasks.list`, `tasks.detail`, `tasks.create`, `tasks.edit`, `project.view`, `dashboard.index`). Within the layer, five helpers carry the shapes the views would otherwise repeat: `_bad_request`, `_origin`, `_carried_filters`, `_list_url` and `_redirect_after_quick_action`.

**Data persistence requirements.** None directly; each write path delegates to exactly one service call, and the carried list filters are re-validated before that call so a malformed request cannot change a row.

**Scaling considerations.** The layer is stateless: no view stores anything between requests, and the only client-side state is the signed session cookie Flask uses for flash text. Sessions are not used for identity, so the layer would need no session store to scale — it would need `SECRET_KEY` set consistently across instances, because the cookie is signed with it.

### 5.2.8 Presentation Layer

**Purpose and responsibilities.** `app/templating.py` is the single home for the vocabulary the interface shows: four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), two globals (`format_deadline`, `app_path`) and `reference_day`, which reads today once per request. The template tree is the shell (`base.html`), five views, five partials and three error pages, styled by one hand-written stylesheet with every value declared as a CSS custom property.

**Technologies.** Jinja2 3.1.6 with autoescaping on for every `.html` template; no JavaScript, no asset pipeline, no preprocessor and no vendored third-party asset.

**Key interfaces.** A template calls a filter by function name and a global by name; `base.html` defines exactly two blocks, `title` and `content`, and derives the marked navigation link from `request.endpoint` server-side. `app_path` builds a path from the application's own URL map bound to the literal server name `localhost`, so the shell and the error pages still render for a request whose `Host` header cannot be encoded.

**Data persistence requirements.** None. Templates read dataclasses and the five published globals (`ASSIGNEE_UNASSIGNED`, `DEADLINE_FILTERS`, `DEADLINE_FILTER_LABELS`, `FIELD_LIMITS`, `TASK_STATUSES`) and never query.

**Scaling considerations.** Every request renders through Jinja with no fragment or page cache, so rendering cost is paid per request; the compensation is that no invalidation logic exists. `format_date` uses a fixed English month tuple rather than `strftime("%b")`, so a host whose locale differs cannot change rendered output — the same property that makes output stable across instances.

### 5.2.9 Operational Tooling

**Purpose and responsibilities.** Three operational paths: `flask --app app run` (development server), `init-db` (drop and recreate the four tables) and `seed-db` (recreate the schema and load the sample dataset). The factory additionally bootstraps a missing schema at start-up, so a fresh checkout serves the dashboard, the task list and the project screen — with empty states and zero counts — without anyone running `init-db` first.

**Technologies.** Click 8.5.0 as pinned in `requirements.txt` (8.5.1 present in this inspection environment), `click.ClickException` for one-line CLI errors, and `seed.py` as a standalone loader that imports nothing from `app` and needs no application context.

**Key interfaces.** `seed_database(db_path)` writes one project, five members, twelve tasks and eight comments, resolving every date as an offset from a single `date.today()` and referencing members by `email`; the `seed-db` command imports it lazily and translates a missing top-level module into "seed.py was not found at the repository root; run this command from there."

**Data persistence requirements.** Both commands are destructive: they rebuild the file's contents through the same DDL, and `seed_database` runs inside one connection context that commits at exit and rolls back on error, so a failed seed leaves no half-written dataset.

**Scaling considerations.** These are single-operator, offline paths; nothing schedules them and no migration path exists. The seeded dataset is deterministic except for the dates it resolves against the run day, which is deliberate: the overdue, due-today and due-this-week buckets always have matching rows.

### 5.2.10 Component Interaction, State and Sequence Diagrams

The component interaction diagram names the contract on each edge between layers.

```mermaid
flowchart LR
    BP["HTTP layer: 9 views"]
    VAL["Input boundary: 5 parsers"]
    SVC["Domain services: 5 modules"]
    DB["Data access: get_db"]
    DBF[("SQLite file")]
    TPL["Jinja templates"]
    FIL["Filters and globals"]
    MOD["Value objects and vocabulary"]
    BP -->|"request.form or request.args"| VAL
    VAL -->|"values and per-field errors"| BP
    VAL -->|"member existence lookup, read-only"| SVC
    BP -->|"one service call per view"| SVC
    SVC -->|"frozen dataclasses"| BP
    SVC -->|"one connection per app context"| DB
    DB -->|"sqlite3.Row"| SVC
    DB --> DBF
    BP -->|"render_template with context"| TPL
    TPL -->|"filter and global calls"| FIL
    TPL -->|"attribute reads"| MOD
    MOD -.->|"statuses, labels, filter buckets"| SVC
```

Two state machines matter architecturally: the persisted task status, which no rule restricts, and the deadline indicator, which is derived at render time and therefore stores no state at all.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: created with no status named
    pending --> in_progress: quick action or edit form
    pending --> completed: quick action or edit form
    in_progress --> pending: reopened
    in_progress --> completed: finished
    completed --> pending: reopened
    completed --> in_progress: reopened
    note right of completed
        No delete route and no DELETE statement exist,
        so no row ever leaves the table
    end note
```

```mermaid
stateDiagram-v2
    direction LR
    state "no indicator" as Blank
    state "Overdue" as Over
    state "Due today" as Today
    state "Due in N days" as Soon
    state "absolute date only" as Plain
    [*] --> Blank: deadline absent or task completed
    [*] --> Over: deadline before the reference day
    [*] --> Today: deadline equals the reference day
    [*] --> Soon: deadline one to six days ahead
    [*] --> Plain: deadline seven or more days ahead
    note right of Soon
        Recomputed on every render from one
        reference day cached per request
    end note
```

The first sequence is an accepted task creation, the write flow with the most collaborators.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.bp
    participant P as validation
    participant S as services.tasks
    participant D as db.get_db
    participant Q as SQLite
    B->>V: POST /tasks with five form fields
    V->>S: projects.get_project for the start date
    S->>D: get_db
    D->>Q: SELECT the single project row
    Q-->>V: Project or None
    V->>P: parse_task_form form and project
    P-->>V: values and errors
    alt errors present
        V-->>B: 200 tasks/form.html with messages, nothing written
    else accepted
        V->>S: create_task values
        S->>D: get_db
        S->>Q: INSERT INTO task then commit
        S->>Q: re-read the row through the shared projection
        Q-->>S: row
        S-->>V: Task
        V-->>B: 302 to the task page with flash Task created.
    end
```

The second sequence is a quick action posted from a filtered list, where the carried filters decide the redirect target.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.bp
    participant P as validation
    participant S as services.tasks
    participant Q as SQLite
    B->>V: POST /tasks/7/status with status, origin=list, filter_status
    V->>S: get_task 7
    S->>Q: SELECT the task through the shared projection
    Q-->>V: Task or None
    alt task missing
        V-->>B: 404 errors/404.html
    else status outside the three
        V-->>B: 400 errors/400.html naming status
    else accept
        V->>P: parse_task_filters on the carried filter inputs
        P-->>V: validated filters or 400 before any write
        V->>S: set_status 7 and status
        S->>Q: UPDATE task, set updated_at, commit
        V-->>B: 302 to /tasks with the validated filter query string
    end
```

The third sequence is the dashboard, whose four numbers must come from one snapshot.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as dashboard.bp
    participant M as services.metrics
    participant P as services.projects
    participant Q as SQLite
    B->>V: GET /
    V->>M: dashboard_metrics
    M->>Q: BEGIN DEFERRED when no transaction is open
    M->>Q: SELECT status and COUNT grouped by status
    M->>Q: SELECT COUNT of all tasks
    Q-->>M: three buckets and the total
    M->>Q: rollback to release the read lock
    M-->>V: total, pending, in_progress, completed
    V->>P: get_project
    P->>Q: SELECT the single project row
    Q-->>V: Project or None
    V-->>B: 200 dashboard.html with four cards and the project panel
```


## 5.3 Technical Decisions

### 5.3.1 Architecture Style Decisions and Tradeoffs

| Decision | Alternative rejected | Rationale (as the code states it) | Consequence accepted |
|---|---|---|---|
| Layered monolith in one process | An API service with a separate client application | Every capability is a form post that ends in a rendered page; there is no state a client must hold and no second deployment unit to keep in step | No client-side interactivity beyond links and form submits, and no API for any other consumer |
| Application factory, no import-time application object | A module-level `app` (the Flask tutorial default) | A test that hands `create_app` a temporary database path gets an isolated application (`app/__init__.py:1-23`); a module-level object would make that impossible | Every entry point must call the factory: the CLI does, and so does each of the 500-plus test cases |
| Strict layering with plain function calls between layers | Dependency injection container, domain events, or a service locator | Five services and nine views do not need a container; the layer rule is visible in the imports of each module | Adding a second caller of a service means importing it, and cross-service reuse must be deliberate — `services/tasks` reads `services/projects` and nothing else does |
| Blueprint per screen area, registered without `url_prefix` | One module of routes, or prefixed blueprints | Each rule states its full path, and the blueprint and view names become the `url_for` contract every template resolves against | A path change is a route change; the template tree never has to be searched for a hardcoded URL |
| Transaction-script services over raw parameterized SQL | An ORM, or a repository abstraction over the tables | The product's SQL is twelve static statements; an ORM would add a dependency, a mapping layer and a session lifecycle for no query the code does not already write plainly | Schema and query are reviewed together; a rename in `schema.sql` must be followed by hand in the service that selects it |
| Server-rendered HTML with post/redirect/get | JSON endpoints with a client-side renderer; or answering 200 on a successful post | PRG makes a refresh a GET, so a write cannot be resubmitted; a 302 plus one flash is the whole success protocol | Two round trips per accepted write, and flash text depends on a signed session cookie |
| In-place re-render at 200 for a rejected form | Redirecting back with the errors held in the session | The submitted values stay in the fields, one message appears per offending field, and nothing has to be stored between requests | The address bar keeps the posted path, which is why the 405 handler exists for a later GET of a write-only action |
| 400 for a closed value, field message for a data-entry field | Treating every rejection as a field message | A quick action and a filter offer values from a closed set, so a value outside it means the request is malformed, not that a reviewer mistyped (`app/blueprints/tasks.py:27-40`) | Two rejection paths to document and to test, and two places where a 400 description is written |

### 5.3.2 Communication Pattern Choices

Every interaction is a browser navigation or a form submit; no push, poll, long-poll, socket or callback exists.

| Pattern | Where it appears | Why | Cost |
|---|---|---|---|
| Stateless request/response over HTTP | Every route | The application holds no per-user state, so any request can be served by any process that shares the database file | Nothing to scale out of, and nothing to lose on restart |
| Form-encoded POST for every write | `POST /tasks`, `POST /tasks/<id>`, `POST /tasks/<id>/comments`, `POST /project`, and the two quick actions | The interface ships no script, so a button is a submit and its value travels as a form field | No partial or asynchronous write, and a closed value must be re-checked server-side because nothing constrains the body |
| 302 plus flash for a successful write | All seven write paths | The reviewer lands on a page that re-reads the database, so what is shown is stored state | Two requests per write, and the confirmation survives only one render |
| 200 re-render for a rejected form | Create, edit, comment, project save | Feedback appears with the submitted values still in place | The response to a POST is a page rather than a redirect, which is why a GET of a write-only action is redirected instead of allowed |
| Server-side redirect targets only | `_redirect_after_quick_action`, `url_for`, `app_path` | A `next`-style parameter would be an open-redirect surface; the module records that it has none (`app/blueprints/tasks.py:54-55`) | A list-origin quick action must carry its filters as hidden inputs, re-validated before the write |
| In-process function calls below HTTP | Blueprint to parser and service; service to `get_db` | No serialisation, no network boundary, no failure mode to model between layers | The layers cannot be deployed or scaled separately |

### 5.3.3 Data Storage Solution Rationale

| Choice | Reason | Tradeoff |
|---|---|---|
| A single SQLite file | The product is one local operator on one project; the file is the entire state, readable by any SQLite tool and disposable `.gitignore`d output | One writer at a time; contention is bounded by a 30-second busy timeout, after which the request ends on the 500 page |
| WAL journal mode | A reader works from the last committed snapshot while a writer holds the lock, which is exactly the dashboard's case: it reads while another connection may write | Extra `-wal` and `-shm` files beside the database, and WAL does not exist on every network filesystem |
| `PRAGMA foreign_keys = ON` per connection | SQLite leaves it off by default, so without it the schema's `REFERENCES` and `ON DELETE CASCADE` would be documentation only | Must be applied on every new connection; a tool that opens the file itself does not inherit it |
| Schema with its own drops, no migration tool | The database is disposable: start-up bootstraps a missing schema, `init-db` resets it and `seed-db` rebuilds it with sample data | No way to alter a populated database in place; a schema change means discarding the rows |
| Constraints in the DDL for rules with no form | A single project row, member name/role bounds, date shape and the closed status set cannot drift because the database refuses the value | A violation reaches the caller as `sqlite3.IntegrityError`; only the status set is protected by a check in Python as well |
| Rules with reviewer-facing wording in `app/validation.py` | A message and its rule must change together, so both live in one module | The same rule is described twice in principle — the shape check in Python and the `CHECK` in SQL — with the wording deliberately kept in one place only |
| `INSERT ... ON CONFLICT(id) DO UPDATE` for the project row | One statement decides insert versus update, so two concurrent saves cannot both observe an empty table and collide on the primary key | Requires SQLite 3.24 or later (3.45.1 present here) |
| Derived counts, never stored counters | A counter would have to be maintained on every write and backfilled after any data change; the status set is closed, so three buckets and a total are exhaustive | Every dashboard render pays two statements instead of reading one row |
| ISO-8601 `YYYY-MM-DD` text for dates | Text comparison orders dates correctly, so deadline buckets are plain comparisons and no date type crosses the Python/SQLite boundary | The parser must enforce the exact ten-character shape, because `date.fromisoformat` also accepts forms this product does not store |

### 5.3.4 Caching Strategy Justification

The system caches nothing across requests. That is a decision, not an omission:

- **Dashboard figures.** Recomputed per request inside one snapshot, so creating a task, assigning it or changing its status is visible on the next load and no code path can leave a stale number on screen (`app/services/metrics.py:1-32`).
- **Task lists and detail pages.** Always read from the database; there is no template or fragment cache, so a write is never followed by a stale render.
- **HTTP responses.** No `after_request` hook sets `Cache-Control`, `ETag` or `Last-Modified`, so a browser will not reuse a page it should re-fetch.
- **Two request-scoped values only.** The connection on `flask.g` (one handle per application context, so a page reading a task, its comments and its assignee uses one connection) and the reference day on `flask.g` (so every deadline on a page is measured against one day).
- **One session-carried value.** The signed cookie holds flash text and nothing else; `get_flashed_messages` pops it, so it survives exactly one render.

The tradeoff is arithmetic on every page load rather than a lookup, which at this scale is two statements per dashboard and two per task list. The compensation is that there is no cache to invalidate, no TTL to tune and no stale-read failure mode.

### 5.3.5 Security Mechanism Selection

| Concern | Mechanism selected | Evidence | Consequence |
|---|---|---|---|
| Injection | Parameter binding on every statement; no submitted string reaches SQL as text | All five service modules bind `?` parameters; the only assembled SQL is fixed clause fragments joined with `AND` (`app/services/tasks.py:226-231`) | A value that cannot be typed is rejected at the parser before SQL is reached |
| Cross-site scripting | Jinja autoescaping on every `.html` template; no `\|safe` filter anywhere; no `innerHTML`-equivalent because there is no script | `app/templates/`; the 500 page's own header forbids rendering the exception | Submitted text always renders as text |
| Cross-site request forgery | No token, because there is no authenticated identity to forge a request for | No session identity in `app/`; the cookie carries flash text only (`app/config.py:53-59`) | Acceptable only while the application is reachable from the loopback interface alone |
| Session cookie handling | Signed with `SECRET_KEY`; `SESSION_COOKIE_HTTPONLY = True`; `SESSION_COOKIE_SAMESITE = "Lax"`; `DEV_SECRET_KEY` is a visibly fake development fallback | `app/config.py:32-62` | `SESSION_COOKIE_SECURE` is not set, so the cookie would travel over plain HTTP; the fallback key makes a deployment that forgets `SECRET_KEY` forgeable |
| Redirect safety | Every target built from the application's own URL map; the origin hint only chooses between two server-named targets; no `next` parameter | `app/blueprints/tasks.py:140-206` | No open redirect |
| Error disclosure | 400/404/500 render the application's own pages; the 500 page shows the exception's code, name and standard description only, never its message, repr or traceback | `app/__init__.py:180-195`; `app/templates/errors/500.html` | An unexpected failure is never a traceback to the visitor |
| Identifier abuse | Ids checked against SQLite's 64-bit range before binding, so an unrepresentable id answers `None` (a 404) instead of raising | `app/db.py:137-159`; `app/services/*.py` | No exception-driven path from a crafted id |
| Authentication and authorization | None exists | No accounts, no login route, no role, no permission check anywhere under `app/` | Every write endpoint is open to anything that can reach the port; §5.4.4 states the assumption this rests on |

### 5.3.6 Architecture Decision Records

All records are accepted and implemented as described; none is proposed.

| ADR | Decision and rationale | Alternatives rejected | Consequences |
|---|---|---|---|
| ADR-1 | One composition root, `create_app()`, with no import-time application object | Module-level `app`; a global registry | Isolated applications per test; the CLI must go through the factory |
| ADR-2 | Five layers with one direction of dependency: HTTP → input boundary → services → data access → SQLite | Fat routes that query directly; an ORM repository layer | No web object below the boundary; parsers and services testable with no client |
| ADR-3 | One home per vocabulary: `models.py` for statuses and buckets, `validation.py` for bounds and messages, `templating.py` for rendering | Restating labels and bounds in templates | A change propagates; templates must read the published globals rather than literals |
| ADR-4 | Post/redirect/get on success; 200 re-render on a rejected data-entry post; 400 for a closed value outside its set | 200 on success; session-stored errors; one rejection path for everything | Refresh cannot resubmit; two rejection paths exist; a GET of a write-only action needs its own handler |
| ADR-5 | One SQLite file with WAL, foreign keys on, a 30-second busy timeout, and no migration tool | A client-server database; an ORM; a migration framework | Single writer; the database is disposable; a schema change discards data |
| ADR-6 | Schema-as-reset: the DDL carries its own drops and is executed by start-up, `init-db` and `seed-db` alike | Versioned migrations; a bootstrap script separate from the DDL | One DDL home, safe to execute twice; no in-place upgrade path |
| ADR-7 | No application cache; only the request-scoped connection and reference day, plus the flash cookie | Response caching; a metrics counter table; a fragment cache | Correct-by-construction freshness at the cost of recomputing figures per request |
| ADR-8 | No JavaScript, no asset pipeline, one hand-written stylesheet with CSS custom properties | A front-end framework; a Sass or bundler step; vendored UI assets | Every interaction is a form post or a link; styling changes ship as one file |
| ADR-9 | No authentication or authorization, justified by a loopback, single-operator deployment | Sessions with users; HTTP basic auth; a reverse-proxy gate | Open writes on the port; the assumption is stated, not enforced, and would have to be revisited before any network exposure |
| ADR-10 | Degrade to text on unusable stored data rather than raising from a filter | Letting a bad row raise and land on the 500 page | One malformed value cannot replace a page with the error view; the stored text is shown instead |

### 5.3.7 Decision Tree: How a Submitted Value Is Answered

The tree below is the decision path every input takes, and it is why the two rejection paths exist side by side.

```mermaid
flowchart TD
    Start{"What arrived?"}
    Start -->|"data-entry form post"| Form["Parser returns values and per-field messages"]
    Form --> FormErr{"Any errors?"}
    FormErr -->|"yes"| Rerender["200: re-render the same form with the submitted values and messages, nothing written"]
    FormErr -->|"no"| Write1["One service call, commit, re-read, one flash"]
    Write1 --> Redir1["302 to a server-built URL"]
    Start -->|"single value from a quick action"| Known{"Task id exists?"}
    Known -->|"no"| NotFound["404 page"]
    Known -->|"yes"| InSet{"Value inside its closed set?"}
    InSet -->|"no"| BadReq["400 page naming the parameter"]
    InSet -->|"yes"| Carried{"Carried list filters acceptable?"}
    Carried -->|"no"| BadReq2["400 page, before any write"]
    Carried -->|"yes"| Write2["One service call, commit, one flash, 302"]
    Start -->|"filter query string"| Filters["parse_task_filters reads status, assignee and deadline"]
    Filters --> FilterErr{"Any parameter rejected?"}
    FilterErr -->|"yes"| BadReq3["400 page naming every rejected parameter"]
    FilterErr -->|"no"| List["200: filtered list from one reference day"]
    Start -->|"none of these"| Unhandled["Unhandled failure reaches the 500 page inside the shell"]
```


## 5.4 Cross-Cutting Concerns

### 5.4.1 Monitoring and Observability

The application has no monitoring surface. There is no health endpoint, no metrics route, no readiness or liveness probe, no audit table and no log shipping configuration; a search of `app/` finds no counter, timer or instrumentation of any kind. The only self-reporting the system does is through `app.logger` and through the pages it renders.

| Signal | Present | Mechanism | Gap it leaves |
|---|---|---|---|
| Application log | Yes, five records | `app.logger` at `INFO` and `DEBUG`, written by the factory, the schema bootstrap and the seed command | Nothing about requests, errors or write outcomes reaches the log |
| Request log | Only what the development server prints | Werkzeug's own access log for `flask --app app run` | Not produced under any other server, and not correlated with application records |
| Metrics | No | — | No request count, latency, error rate or database size is exposed |
| Health check | No | — | An operator learns of a failure by loading a page |
| Audit trail | No | — | Row timestamps (`created_at`, `updated_at`) are the only history; who changed a row is unrecorded |
| Client-side visibility | Operator only | The 400/404/500 pages render inside the shell | No alerting path; a failure page is seen only by whoever triggered it |

What the system does instead is make state observable by rendering it: the dashboard's four counts are recomputed per request, and every accepted write confirms itself with one flash sentence, so an operator can verify behaviour by using the interface.

### 5.4.2 Logging and Tracing Strategy

Logging is deliberately minimal and uses Flask's own handler and propagation; the factory adds no configuration beyond raising the logger's effective level (`app/__init__.py:123-130`).

| Record | Level | Text | Site |
|---|---|---|---|
| Application ready | INFO | `Taskboard ready; database initialised from the configured DATABASE setting` | `app/__init__.py:216` |
| Resolved database path | DEBUG | `Serving database at %s` | `app/__init__.py:217` |
| Schema applied | INFO | `Applied database schema from %s` — the package resource path, not the database path | `app/db.py:193` |
| Sample dataset seeded | INFO | `Seeded the sample dataset into the database named by the DATABASE setting` | `app/db.py:279` |
| Seed target path | DEBUG | `Seeded the sample dataset into %s` | `app/db.py:280` |

The split between the INFO and DEBUG variants is deliberate: a default run never writes a filesystem path, and an operator who sets the logger to DEBUG gets the resolved path. `seed_database` also prints its one summary line (`Seeded 1 project, 5 members, 12 tasks, 8 comments.`) itself, because it must work outside an application context (`seed.py:446-449`).

**Tracing.** None: no correlation id, no request id, no span, no timing and no hook that annotates a record with the request being served. A failure is diagnosable only from the 500 page's exception class plus whatever the development server printed. Because every record is either a start-up or a maintenance event, the absence of request correlation costs little today and would be the first thing to add if the application were ever operated by someone who did not run it themselves.

### 5.4.3 Error Handling Patterns

One pattern governs each class of failure, and each has exactly one implementation site — the four handlers are installed on the application object so a failure raised before a blueprint is chosen still reaches them (`app/__init__.py:180-214`).

| Condition | Response | Implementation and visitor-visible result |
|---|---|---|
| Accepted write | 302 plus one flash | The view flashes one sentence (`Task created.`, `Task updated.`, `Status updated to <Label>.`, `Assignee updated.`, `Task unassigned.`, `Comment added.`, `Project details saved.`) and redirects to a `url_for`-built target |
| Data-entry post with field errors | 200 | The same form re-renders with the submitted values, one paragraph per offending field bound with `aria-describedby`, and `role="alert"` on the summary; nothing is written |
| Closed value outside its set, from a quick action | 400 | `abort(400, description=...)` names the parameter and repeats the field rule, e.g. `status: Select a valid status.`; the task is checked for existence first, so an unknown id is a 404 whatever the body says |
| Closed value outside its set, in the query string | 400 | `_bad_request` joins every rejected parameter with semicolons, so a request wrong in two ways is described by both |
| Unknown task id | 404 | `abort(404)` from any of the five task handlers; the handler renders `errors/404.html` inside the shell |
| GET or HEAD of a write-only task action | 302 | `method_not_allowed` matches the path against the application's own URL map as a POST, takes the `task_id` Flask itself bound, and redirects to that task's page — a bookmark or reload lands somewhere useful |
| Any other method mismatch | 405 | The handler returns the exception, so Werkzeug's default response is used; the application ships no page for it |
| Unhandled exception, including a lock held past the timeout | 500 | The page shows the exception's code, name and standard description only — never its message, repr, args or a traceback |
| Unusable `DATABASE` at start-up or in a command | No HTTP status | One `Error:` line naming the setting, the resolved path, the library's reason and the fix, then exit status 1 |

Beyond the handlers, three fallback rules keep a single bad value from becoming a bad page: a filter returns a string for any input rather than raising, an unknown status renders as its own stored text, and an unreadable deadline renders as the stored text so the column never falls blank (`app/templating.py:19-25`). There is no retry anywhere: a statement that cannot take the lock within thirty seconds surfaces as a database error, and the reviewer resubmits.

### 5.4.4 Authentication and Authorization Framework

**Neither exists, by design.** There is no account, no login route, no password, no role, no ownership column and no permission check anywhere under `app/`; `member` rows are people work is attributed to, not identities that can act, and `services/members.py` exposes only reads. The only cookie is Flask's signed session cookie, used solely to carry flash text between a redirect and the page it lands on, with `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SAMESITE = "Lax"` set and `SESSION_COOKIE_SECURE` unset (`app/config.py:53-59`).

Two consequences follow, and they must be read together with the deployment assumption:

- **CSRF tokens are absent for the same reason authentication is.** With no identity there is no session to forge a request for; every write endpoint is equally open to anything that can reach the port.
- **The signing key is the only secret.** `SECRET_KEY` falls back to a visibly fake `DEV_SECRET_KEY` when unset, so a deployment that forgets to set it can have flash cookies forged — which matters for message spoofing, not for access.

The supported deployment is one operator on the loopback interface — the documented run command opens `http://127.0.0.1:5000/`. Should the application ever be exposed beyond it, this is the first area that must change: identity, authorization on every write route, CSRF tokens, `SESSION_COOKIE_SECURE`, and TLS termination in front of the development server.

### 5.4.5 Performance Requirements and SLAs

No latency, throughput, concurrency, availability or data-volume target is stated anywhere in the repository, and no service exists to agree one with. What the architecture does fix is the cost structure of each page, which is small and predictable because every query is a single indexed statement.

| Page or action | Statements per request | Structural notes |
|---|---|---|
| Dashboard `GET /` | 3 | Grouped status aggregate plus one `COUNT(*)` inside a deferred transaction, then the project row; served by `idx_task_status` |
| Task list `GET /tasks` | 3, plus 1 if an assignee filter is applied | Rows through the shared projection, the unfiltered total, and the member options for the filter bar; filters use `idx_task_status`, `idx_task_assignee` and `idx_task_deadline` |
| Task detail `GET /tasks/<id>` | 3 | The task through the shared projection (one index seek for the correlated comment count), its comments via `idx_comment_task`, and the member options |
| Create or edit form `GET` | 1 to 2 | Member options, plus the task itself on an edit |
| Accepted write | 1 `INSERT`/`UPDATE` plus 1 read-back | One commit per write; the read-back is the same connection, after the commit |
| Project screen `GET /project` | 1 | The single project row |

Rendering is the other half of the cost, and it is bounded by page size: measured on a seeded database, the dashboard renders 1.9 KB, the twelve-row task list 18.9 KB, the task detail page 4.0 KB and the three error pages 1.1–1.3 KB. The list is unpaginated and re-reads the whole matching set on every request, so its cost grows linearly with the table; that is the design's one unguarded dimension. The only time bound the code declares is the 30-second SQLite busy timeout, which is a bound on waiting for a lock, not a service-level target. The verification suite (`tests/`, nine files, one temporary database per test) is the mechanism that keeps these paths correct rather than any runtime guardrail.

### 5.4.6 Disaster Recovery Procedures

Recovery rests on one property: the database is disposable. `app/schema.sql` carries its own drops, `init-db` recreates the four tables and `seed-db` rebuilds them with the sample dataset in one command, while `.gitignore` keeps `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars out of version control.

| Failure | How it surfaces | Recovery procedure | Residual loss |
|---|---|---|---|
| Database file unusable — a directory, or bytes that are not SQLite | Start-up or a command raises the one-line `DATABASE ... cannot be used: ...` error and exits 1 | Delete the file and re-run `flask --app app seed-db`, as the message states | Every row that was in the file |
| Corrupt or drifted schema | A `sqlite3.Error` during the start-up bootstrap, or a failing query | `flask --app app init-db` for an empty schema, or `seed-db` to restore the sample data | Every row |
| Write blocked past the 30-second busy timeout | The request ends on the 500 page; the write did not happen | Wait for the holder to release the lock and resubmit; the next request opens a fresh connection | Nothing — each write is a single statement, so no partial row remains |
| Process restart or crash | Connections close with the process; teardown may not run | Restart; the next request opens a new connection | Only the flash message in flight, which lives in the cookie |
| Failed seed | The loader's single connection context rolls back | Re-run the command | Nothing; no half-written dataset remains |
| Broken invariant on a read-back after a write | `RuntimeError` from the service, reaching the 500 page | Investigate the file directly with any SQLite tool | Depends on what removed the row |
| Lost or rotated `SECRET_KEY` | Flash messages stop being trusted and are dropped | Nothing to restore: the session holds no identity, only flash text | No data loss |
| No backup and no point-in-time recovery | Not applicable — nothing implements them | A filesystem copy of the database file plus its WAL sidecars taken while the application is stopped is the only consistent snapshot | Anything written after the copy |

No recovery point or recovery time objective is stated. The code implies both: the recovery point is the last committed statement — a session holds no data, and a page is always re-derived — and the recovery time is the time to run one command, because the only content worth restoring is the ground truth the schema plus the loader can regenerate.

```mermaid
flowchart TD
    Req["Incoming request"] --> Match{"Path and method match a rule?"}
    Match -->|"no rule for the path"| H404["404 handler renders errors/404.html inside the shell"]
    Match -->|"wrong method"| WriteOnly{"GET or HEAD of a write-only task action?"}
    WriteOnly -->|"yes"| RedirectDoc["302 to that task's detail page"]
    WriteOnly -->|"no"| Default405["Werkzeug default 405 response"]
    Match -->|"yes"| View["View runs: existence check, then parser, then one service call"]
    View --> Outcome{"Outcome"}
    Outcome -->|"field errors on a data-entry post"| ReRender["200: same form, submitted values, one message per field, nothing written"]
    Outcome -->|"closed value outside its set"| H400["400 handler renders errors/400.html naming the parameter"]
    Outcome -->|"unknown task id"| H404b["404 handler renders errors/404.html"]
    Outcome -->|"unexpected exception or lock timeout"| H500["500 handler renders errors/500.html without the exception text"]
    Outcome -->|"accepted write"| Flash["302 with one flash sentence"]
    Outcome -->|"read"| Page["200 rendered page"]
```


## 5.5 References

- `app/__init__.py` — the composition root: `create_app(test_config)`, the ordered wiring, the five published Jinja globals, the four error handlers on the application object, the `_WRITE_ONLY_TASK_ENDPOINTS` set and the 405 redirect logic, and the two start-up log records.
- `app/config.py` — the five-key default mapping, `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`, `DEV_SECRET_KEY`, the two environment variables read, the cookie flags, and `resolve_database_path` resolving a relative path against the repository root rather than `instance_path`.
- `app/db.py` — the only `sqlite3.connect` call under `app/`, the per-context connection on `flask.g`, `row_factory`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `BUSY_TIMEOUT_SECONDS = 30.0`, `is_sqlite_integer`, `init_db`/`ensure_schema`, `unusable_database_error`, and the `init-db`/`seed-db` command registration.
- `app/schema.sql` — the four tables, their `CHECK` constraints (single project row, ISO date shape, closed status set, member name/role bounds, `email` UNIQUE), the comment `ON DELETE CASCADE`, and the four indexes.
- `app/models.py` — the frozen dataclasses `Project`, `Member`, `Task`, `Comment` with `from_row`, the `_column` helper, `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS` (including the seven-day "Due this week" window).
- `app/validation.py` — the five parsers returning `(values, errors)`, the sixteen `MSG_*` sentences, `FIELD_LIMITS` 120/200/2000/1000, `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `parse_iso_date`'s ten-character shape rule, `is_valid_status`, and the single member-existence rule behind `_resolve_member` and `resolve_member_id`.
- `app/templating.py` — `MONTHS`, `SOON_WINDOW_DAYS = 6`, `DEADLINE_SEPARATOR`, the four filters, the `format_deadline` and `app_path` globals, `reference_day` caching on `flask.g` under `deadline_reference_day`, and `init_app`'s registrations.
- `app/services/__init__.py` — the domain layer's contract: HTTP-free, `get_db`-only access to SQLite, dataclasses as return values, no eager sibling imports.
- `app/services/tasks.py` — the shared `_TASK_SELECT` projection with `LEFT JOIN member` and the correlated comment count, the three filter predicates and the closed-set `ValueError`, and the four mutations that refresh `updated_at`, commit and re-read.
- `app/services/comments.py` — the joined comment projection, the `created_at`/`id` ordering, the existence check before insert, and the read-back contract.
- `app/services/projects.py` — the single-row read and the `INSERT ... ON CONFLICT(id) DO UPDATE` upsert with `created_at` preserved.
- `app/services/members.py` — `list_members` ordering and the query-free answers for `None` and out-of-range ids.
- `app/services/metrics.py` — the grouped status aggregate plus `COUNT(*)` inside one explicitly opened deferred transaction, the `finally` rollback, and `total_task_count`.
- `app/blueprints/__init__.py` — the layer rule stated for the HTTP layer.
- `app/blueprints/tasks.py` — the nine URL rules and seven views, the two rejection paths, `_bad_request`, `_origin`, `_carried_filters`, `_list_url`, `_redirect_after_quick_action`, the `filter_*` carrying convention, and the absence of a `next` parameter.
- `app/blueprints/dashboard.py` — the single dashboard route and the statement that both service results are handed to the template unchanged.
- `app/blueprints/project.py` — the `GET|POST /project` view, the empty-state handling of `None`, and the flash-and-redirect on an accepted save.
- `app/templates/base.html` — the shell: `title` and `content` blocks, navigation marked from `request.endpoint`, `app_path` for links and the stylesheet, no script element.
- `app/templates/partials/_flash.html` — flash categories to `role="status"` and `role="alert"`, and `get_flashed_messages` popped once per render.
- `app/templates/errors/500.html` — the rule that only the exception's code, name and description are rendered, never its message or traceback.
- `app/templates/` — the five views, five partials and three error pages that make up the presentation surface.
- `app/static/css/app.css` — the single stylesheet (898 lines, 56 CSS custom properties, one 640 px breakpoint) that every template's classes come from.
- `seed.py` — `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments), day-offset dates resolved from one `date.today()`, member references by `email`, `SCHEMA_PATH`, and `seed_database`'s single connection context and printed summary.
- `tests/conftest.py` — the per-test isolated application, the `db_path`/`app`/`client`/`seeded_client` fixtures, the fixed test secret key and the absence of any pytest plugin.
- `tests/` — the nine-file verification suite that exercises the routes, filters, validation, seed loader and configuration described here.
- `requirements.txt` — the seven pinned runtime packages (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) that define the technology surface.
- `requirements-dev.txt` — the seven pinned test-time packages, including pytest, pytest-cov and coverage.
- `pyproject.toml` — the `taskboard` package declaration, the Python floor, the pytest configuration and the 85% branch-coverage gate that the verification suite enforces.
- `.gitignore` — the rules that make `instance/`, `*.sqlite3` and the WAL/SHM/journal sidecars disposable and therefore make recovery-by-rebuild possible.
- `blitzy/documentation/Technical Specifications.md` — the existing §1.2 System Overview, §4.5 State Management and §4.7 Error Handling and Recovery, cross-referenced here so component names, route counts and stated limitations stay consistent across the document.

No web sources were consulted for this section; every statement rests on the repository files above and on the runtime facts observed by constructing the application and iterating its URL map.


# 6. SYSTEM COMPONENTS DESIGN

## 6.1 Core Services Architecture

### 6.1.1 Applicability and Architectural Model

**Determination.** A Core Services Architecture in the distributed sense — independently deployable services, network calls between them, discovery, load balancing across instances, circuit breakers and retries — **is not applicable to Taskboard**. The system is one deployable process: `create_app()` in `app/__init__.py:90-218` builds exactly one Flask application object, and every capability the product offers is a Python function call inside that object. Four properties of the tree settle the determination:

1. **One process, one port, one deployable.** No container definition, orchestration manifest, reverse-proxy configuration, process manager or multi-worker server configuration exists anywhere in the checkout; a search for `gunicorn`, `waitress`, `uwsgi`, `nginx`, `apache`, `docker`, `kubernetes`, `Procfile` and `app.run` returns nothing. The only documented way to serve the application is `flask --app app run`, which runs Werkzeug's development server in a single process (`app/__init__.py:7-10`, `app/db.py:226-231`).
2. **No network hop between components.** `requirements.txt` pins seven packages, all of which are Flask and its own runtime closure, and no module under `app/` or in `seed.py` imports an HTTP client, message queue, RPC stub or socket library. The only `urllib` import in the repository is `urllib.parse` at `tests/test_tasks.py:39`, used to parse URLs in assertions.
3. **No discovery or balancing infrastructure.** There is no service registry, no sidecar, no upstream list and no health-check endpoint. Every component reference is a Python `import` resolved once when the module loads.
4. **One embedded data store.** `app/db.py:123` is the only `sqlite3.connect` call under `app/`, and it opens one local file named by the `DATABASE` setting. There is no database server to reach, no replica to fail over to and no second store to synchronize.

**What this section documents instead.** Taskboard does contain the in-process analogue of a core-services tier: `app/services/`, five HTTP-free modules totalling 831 lines (including the 13-line package marker `app/services/__init__.py`, which imports nothing to keep sibling imports cycle-free). That package holds every business operation the product performs, hides SQLite from the HTTP layer, and returns frozen value objects rather than database rows — `app/services/__init__.py:1-13` states the contract, and `§5.1.1` places it in the layered architecture. The remainder of §6.1 documents this layer's boundaries, its communication pattern, and the mechanisms that stand in for the scaling and resilience machinery the prompt enumerates.

| Area from the section prompt | Realization in Taskboard | Discussed in |
|---|---|---|
| Service components; boundaries and responsibilities | Five modules in `app/services/`, each owning one entity set or one aggregate read; three blueprints own the HTTP surface | §6.1.2.1, §5.1.2 |
| Inter-service communication; discovery; load balancing | Direct Python calls over frozen dataclasses; static imports instead of discovery; one threaded process instead of a balancer | §6.1.2.2 – §6.1.2.4 |
| Circuit breaker; retry; fallback | No breaker and no retry anywhere; bounded lock waits plus fail-closed parsing and degrade-to-text rendering | §6.1.2.5, §6.1.2.6 |
| Horizontal and vertical scaling; auto-scaling | Vertical scaling of one process only; no auto-scaler, trigger or metric source | §6.1.3.1, §6.1.3.2 |
| Resource allocation; performance; capacity planning | One SQLite connection per application context; one shared projection and four indexes; capacity bounded by the single-writer store and the unpaginated list | §6.1.3.3 – §6.1.3.5 |
| Fault tolerance; disaster recovery; redundancy; failover; degradation | Request-scoped connection teardown, single-statement writes, schema constraints, handler-based failure pages; disposable-file recovery; no redundancy and no failover | §6.1.4.1 – §6.1.4.5 |

**Service inventory.** Fourteen public functions across the five modules are the entire in-process service surface; every HTTP route reaches the database only through one of them.

| Module (lines) | Responsibility | Public operations | Data touched |
|---|---|---|---|
| `app/services/tasks.py` (389) | The task entity: the filtered list, the single-task read, and the four mutations that create, edit, re-status and re-assign a task | `list_tasks`, `get_task`, `create_task`, `update_task`, `set_status`, `set_assignee` | Writes `task`; reads `member` and `comment` through the shared projection; reads the project row via `projects` |
| `app/services/projects.py` (131) | The single project record, pinned to row 1 | `get_project`, `save_project` | `project` (one row) |
| `app/services/comments.py` (115) | The conversation on a task, oldest first | `list_comments`, `add_comment` | Writes `comment`; probes `task`; joins `member` |
| `app/services/members.py` (66) | Read-only directory of the people work is assigned to and comments are attributed to | `list_members`, `get_member` | `member` (read only) |
| `app/services/metrics.py` (117) | The dashboard's four counts, derived per render | `dashboard_metrics`, `total_task_count` | `task` (aggregate reads) |

**Dependency direction inside the layer.** `app/services/tasks.py:52` is the only sibling import in the package (`from app.services import projects`), so `tasks` → `projects` is the layer's sole internal edge and no cycle is possible. The other four modules import only `app.db` (for `get_db` and `is_sqlite_integer`) and `app.models` (for the value objects and the status vocabulary). Below the HTTP layer, `app/db.py:39-40` is the only place Flask is imported (`current_app`, `g`, and `with_appcontext` for the two CLI commands), which is what keeps the service modules callable outside a request by the CLI and the test suite.


### 6.1.2 Service Components

The core-services tier of Taskboard is a set of five in-process modules plus the input boundary they are called through. Each component's "boundary" is an ownership rule enforced by where the code lives rather than a deployment unit; §6.1.2.1 states those rules, and §6.1.2.2 – §6.1.2.6 answer each mechanism the section prompt names.

#### 6.1.2.1 Service Boundaries and Responsibilities

| Boundary invariant | Rule the code holds | Enforced at |
|---|---|---|
| HTTP-free domain layer | No service module imports `request`, `flash`, `redirect`, `session` or a template; the only Flask objects reachable are `current_app` and `g`, and only through `app/db.py` | `app/services/__init__.py:1-13`, `app/db.py:39-40` |
| One owner per table | `task` is written only by `services/tasks.py`, `comment` only by `services/comments.py`, `project` only by `services/projects.py`; `member` has no writer at all | `app/services/*.py`, `app/schema.sql` |
| SQL confined to services | Every statement is a module-level constant executed through `get_db()`; no blueprint, template or parser contains SQL | `app/services/tasks.py:93-126`, `app/services/comments.py:33-54` |
| Values are typed once | Parsers in `app/validation.py` trim, bound, normalize dates and resolve member ids; services store exactly what they are handed and never re-parse | `app/services/tasks.py:29-37`, `app/validation.py:1-42` |
| Frozen value objects out | Services return `Project`, `Member`, `Task` and `Comment` dataclasses from `app/models.py`, never `sqlite3.Row` | `app/services/*.py`, `app/models.py:68-180` |
| A miss is `None`, not an exception | An unknown id returns `None`; the route decides whether that is a 404, a field error or a 400 | `app/services/tasks.py:237-261`, `app/services/comments.py:76-103` |
| Write, commit, read back | Every mutation is one statement, one `commit()`, then a re-read through the same projection so the caller shows stored timestamps | `app/services/tasks.py:264-389`, `app/services/projects.py:91-131` |

**Per-component ownership.** Each module's identity is what it exclusively owns and what it deliberately refuses to decide.

| Component | Exclusively owns | Leaves to the caller |
|---|---|---|
| `app/services/tasks.py` | The task projection (`_TASK_SELECT`: assignee name via `LEFT JOIN member` plus a correlated comment count), the three filter predicates, the four mutations, and the `updated_at` refresh on every write | Whether a value is legal (parser), whether a missing row is a 404 (route), whether an empty status means `pending` (parser supplies it; the module applies `_DEFAULT_STATUS` only as a fallback) |
| `app/services/projects.py` | Row 1 of `project`, through one `INSERT … ON CONFLICT(id) DO UPDATE` statement, and the `None` that means "no project details yet" | Length limits, date ordering and all wording (`app/validation.py`) |
| `app/services/comments.py` | The comment projection with `author_name`, the oldest-first ordering `created_at ASC, id ASC`, and the pre-insert task-existence probe that keeps a foreign-key `IntegrityError` unreachable | The 1–1000 character body rule (parser); the 404 for an unknown task (route) |
| `app/services/members.py` | The read-only member directory in `ORDER BY name, id` | Nothing — it writes nothing, and its `get_member` `None` is interpreted by the caller |
| `app/services/metrics.py` | The status aggregate, the shared `COUNT(*)`, and the deferred read transaction that makes a render one snapshot | Presentation of the four numbers (`dashboard.html`) |

**Where the stated rule and the code differ.** `app/services/__init__.py:3-7` says a view "parses a request and then calls one function here". That holds literally for write paths — `task_create`, `task_edit`, `task_set_status`, `task_set_assignee`, `task_add_comment` and `project.view` each make exactly one mutating service call — but composite read pages compose several reads: `dashboard.index` makes two (`dashboard_metrics`, `get_project`), `task_list` makes three (`list_tasks`, `list_members`, `total_task_count`), and `task_detail` makes three (`get_task`, `list_comments`, `list_members`). Reads are therefore compositional and writes are single-call; §5.4.5 records the resulting statement counts per page.

#### 6.1.2.2 Inter-Service Communication Patterns

Every interaction is a **synchronous, in-process Python function call**. There is no serialization step, no message envelope, no RPC, no event bus, no queue and no asynchronous task: a search for `queue`, `celery`, `redis`, `threading` and `multiprocessing` in `app/` and `seed.py` returns nothing. Arguments are plain mappings and scalars; results are frozen dataclasses, `dict`s or `int`s.

| Call edge | Payload handed over | Success and failure signals |
|---|---|---|
| Blueprint → `validation` parser | `request.form` / `request.args` (`Mapping[str, str]`) | `(values, errors)`; `errors == {}` is the only success signal, and a rejected submission still returns the trimmed text |
| Blueprint → `tasks` (read) | Filter mapping plus one `today` date | `list[Task]`; `ValueError` only for a deadline bucket outside the four, which no HTTP path can reach |
| Blueprint → `tasks` (write) | Parser values mapping | `Task` re-read after commit; `RuntimeError` if the row vanished mid-write |
| Blueprint → `projects` | Parser values mapping (`name`, `description`, `start_date`, `end_date`) | `Project` re-read after commit |
| Blueprint → `comments` | Task id plus `author_id` and `body` | `Comment`, or `None` when the task does not exist |
| Blueprint → `members` / `metrics` | No arguments, or a member id | `list[Member]`, `Member | None`, `int`, or the four-key count mapping |
| `services/tasks.py` → `services/projects.py` | No arguments (`projects.get_project()`) | `Project` or `None`; `create_task` turns `None` into a `NULL` `project_id` |
| `validation` → `members.get_member` | Parsed member text resolved to an `int` | `Member` or `None`; the single existence rule shared by four controls |
| Any service → `db.get_db` | No arguments | The context's connection; `sqlite3.Error` propagates to the handler chain |

**Ordering rules at the call sites.** The sequence carries as much meaning as the calls. On a quick action the route reads the task first (404 wins over everything), then validates the closed-set value (400), then re-validates the carried list filters, and only then calls the mutating service — so a malformed request about where to return cannot leave a row changed (`app/blueprints/tasks.py:446-513`). On a data-entry post the parser runs before any service call, so a rejected submission performs no write at all. Because payloads never leave the process, a change to a dataclass field surfaces immediately at the call site instead of as a wire-format mismatch — and conversely, there is no version negotiation to perform, so `app/models.py` is both the producer and consumer contract.

#### 6.1.2.3 Service Discovery Mechanisms

There is **no service discovery**. Component references are Python imports resolved once when the interpreter loads the module, and the wiring happens exactly once per application, in the factory.

| Discovery concern | Conventional mechanism | Taskboard mechanism |
|---|---|---|
| Locating a callee | Registry, DNS name or service mesh | `from app.services import tasks` (`app/blueprints/tasks.py:75-76`); imports resolve at module load |
| Registering an endpoint | Self-registration or a registry entry | `app.register_blueprint(...)` for `dashboard.bp`, `tasks.bp`, `project.bp`, with no `url_prefix` (`app/__init__.py:176-178`) |
| Locating the data store | Connection string resolution per call | `DATABASE` resolved once during construction by `config.resolve_database_path`, written back into `app.config` as an absolute path (`app/__init__.py:135-139`) |
| Locating shared vocabulary | Injected service | Five Jinja globals published once by the factory (`app/__init__.py:154-160`) |

The single dynamic lookup in the whole application is not discovery: the 405 handler rebinds the request path against the application's **own** URL map, as a POST, to recover the `task_id` behind a write-only action and redirect a `GET` to that task's page (`app/__init__.py:63-87`, `197-214`). That resolves a route already inside the process; it discovers no external participant.

#### 6.1.2.4 Load Balancing Strategy

There is **no load balancer and no instance pool**. Work distribution is whatever Werkzeug's server does with the threads of one process: Flask 3.1.3's `Flask.run` applies `options.setdefault("threaded", True)`, so the documented `flask --app app run` command accepts requests in one process and dispatches each to its own thread.

| Aspect | Behaviour in Taskboard | Consequence |
|---|---|---|
| Distribution across instances | None; one process serves every route | Capacity is the one process's; no upstream health, no stickiness, no balancing algorithm exists to configure |
| Per-request isolation | Each request enters its own application context, so `flask.g` — and therefore the connection under `flask.g.db` — is per request | The `sqlite3` handle is created on first use and closed during that request's teardown, so it never crosses threads, which is what SQLite's default `check_same_thread` guard requires (`app/db.py:105-134`, `162-176`) |
| Concurrent reads | WAL lets a reader work from the last committed snapshot while a writer holds the write lock | Read pages do not queue behind a write; `tests/test_dashboard.py:712-749` asserts the dashboard still renders while another connection holds `BEGIN EXCLUSIVE` |
| Concurrent writes | SQLite serializes writers; a statement waits up to `BUSY_TIMEOUT_SECONDS = 30.0` for the lock | Writes are ordered by the store, not by the application; a wait past the timeout surfaces as a database error and the 500 page (`app/db.py:57-62`) |
| Session affinity | Nothing to pin: the only cookie carries flash text, signed with `SECRET_KEY` | Any process holding the same `SECRET_KEY` could serve the next request; no server-side session store exists |
| Pointing several processes at one file | Possible by construction — each process opens its own connection to the same path, and WAL admits one writer alongside readers | Supported by the store's own semantics, but the 30-second busy timeout is then the shared contention ceiling; the repository states no procedure for it |

#### 6.1.2.5 Circuit Breaker Patterns

**No circuit breaker, bulkhead or timeout wrapper exists in the service layer**, and none is reachable from it: there is no remote dependency whose failure a breaker could isolate, and no alternate code path it could fail over to. Opening a circuit here would only convert one database error into a different error while hiding the cause.

What limits and contains a failing dependency instead:

| Breaker-like capability | Present in Taskboard | Mechanism |
|---|---|---|
| Bounded wait on the dependency | Yes | `sqlite3.connect(..., timeout=BUSY_TIMEOUT_SECONDS)` with `BUSY_TIMEOUT_SECONDS = 30.0`; the connect timeout *is* SQLite's busy handler, and the module notes deliberately that no second `PRAGMA busy_timeout` exists (`app/db.py:62`, `120-125`) |
| Failure containment at the edge | Yes | The 500 handler renders `errors/500.html` inside the shell, showing only the exception's code, name and standard description — never its message, repr or traceback (`app/__init__.py:192-195`, `app/templates/errors/500.html:1-20`) |
| Request-admission limiting | No | No concurrency cap, semaphore or queue length exists; threads may each block on the write lock for up to the busy timeout |
| Trip/reset and half-open probing | No | No state machine, no failure counter, no cooldown |
| Read-only or cached fallback mode | No | No cache tier to serve from and no degraded data path; §6.1.4.5 lists what does degrade |
| Retry suppression on the failure page | Yes | The 500 page deliberately offers no retry control, "because a retry would resend the request that just failed" (`app/templates/errors/500.html:18`) |

#### 6.1.2.6 Retry and Fallback Mechanisms

**There is no retry anywhere in the application.** No statement, service call, request or CLI command is retried; a failure that matters is either a configuration error the operator must fix or a lock the reviewer must wait out and resubmit. The design reasons are stated in the code: every write is a single statement committed once, so a blind retry would risk a duplicate; and the 500 page intentionally offers no retry affordance.

Fallbacks — defined destinations that a failure resolves to — are pervasive, and each has one implementation site:

| Failure | Fallback | Site |
|---|---|---|
| Task id unknown or outside SQLite's 64-bit range | `None` from the service; the route aborts 404 before inspecting the payload | `app/services/tasks.py:237-261`, `app/blueprints/tasks.py:401-404` |
| Deadline bucket outside the four allowed | `ValueError` — the chain fails closed rather than silently widening into an unfiltered full-table read | `app/services/tasks.py:196-224` |
| Comment posted against a task that no longer exists | Existence probe returns `None` instead of letting the foreign key raise `IntegrityError` | `app/services/comments.py:99-108` |
| Stored date that cannot be parsed | Filter returns the empty string, so one bad row cannot replace a page with the error view | `app/templating.py:19-25`, `98-120` |
| Stored status outside the closed set; unreadable deadline | Rendered as its own stored text, so the badge and the deadline column never fall blank | `app/templating.py:19-25`, `259-301` |
| Status with no rows | Reported as `0`; all four metric keys are always present | `app/services/metrics.py:99-111` |
| Project details never recorded | `None` becomes the dashboards' empty state and a `NULL` `task.project_id` | `app/services/projects.py:77-88`, `app/services/tasks.py:285-288` |
| Schema absent on a fresh checkout | `ensure_schema()` applies `app/schema.sql` during start-up instead of failing the first request | `app/db.py:196-218`, `app/__init__.py:168-172` |
| `DATABASE` unusable (not creatable, or not SQLite) | One `Error:` line naming the setting, the resolved path, the library's reason and the fix; exit status 1 | `app/db.py:221-246`, `app/__init__.py:140-143` |
| `GET`/`HEAD` of a write-only task action | 302 to that task's detail page, resolved from the application's own URL map | `app/__init__.py:63-87`, `197-214` |

**Figure 6.1-1 — Service interaction (in-process call graph).** Solid arrows are calls made while serving a request; the single sibling edge inside the domain layer is labelled.

```mermaid
flowchart LR
    subgraph Clients["Outside the process"]
        Browser["Browser: links and form posts"]
        Operator["Operator: flask CLI"]
    end
    subgraph HTTP["HTTP layer - app/blueprints"]
        DashBP["dashboard.index: GET /"]
        TaskBP["tasks.bp: 9 rules"]
        ProjBP["project.view: GET and POST /project"]
    end
    subgraph Boundary["Input boundary - app/validation.py"]
        Parsers["parse_task_form, parse_project_form, parse_comment_form, parse_task_filters"]
        Resolver["resolve_member_id"]
    end
    subgraph Domain["Domain services - app/services"]
        SvcTasks["tasks"]
        SvcProjects["projects"]
        SvcComments["comments"]
        SvcMembers["members"]
        SvcMetrics["metrics"]
    end
    subgraph Access["Data access - app/db.py"]
        GetDb["get_db: one connection per application context"]
        SchemaBoot["ensure_schema at start-up"]
    end
    Store[("SQLite file: DATABASE, WAL journal")]
    Browser --> DashBP
    Browser --> TaskBP
    Browser --> ProjBP
    Operator --> SchemaBoot
    TaskBP --> Parsers
    ProjBP --> Parsers
    Parsers --> Resolver
    Resolver --> SvcMembers
    DashBP --> SvcMetrics
    DashBP --> SvcProjects
    TaskBP --> SvcTasks
    TaskBP --> SvcComments
    TaskBP --> SvcMembers
    TaskBP --> SvcMetrics
    ProjBP --> SvcProjects
    SvcTasks -->|"projects.get_project()"| SvcProjects
    SvcTasks --> GetDb
    SvcProjects --> GetDb
    SvcComments --> GetDb
    SvcMembers --> GetDb
    SvcMetrics --> GetDb
    SchemaBoot --> GetDb
    GetDb --> Store
```


### 6.1.3 Scalability Design

Taskboard scales by giving one process more resources; it has no horizontal dimension, no auto-scaler and no capacity target stated anywhere in the repository. What it does have is a deliberately cheap cost structure — one indexed statement per data need — and a single, explicit bottleneck: the SQLite write lock.

#### 6.1.3.1 Horizontal and Vertical Scaling Approach

| Dimension | Support in Taskboard | Evidence and limit |
|---|---|---|
| Vertical (more CPU, memory and disk on one host) | The only supported direction. Nothing in the application caches state that a larger host would invalidate, and every read is a bounded query | `app/db.py:105-134` (per-request connection), `app/__init__.py:90-218` (one composition root) |
| Horizontal reads (several processes over one file) | Possible by construction rather than by configuration: each process opens its own connection to the same `DATABASE` path, and WAL lets readers work from the last committed snapshot while a writer holds the lock | `app/db.py:128-133`, `tests/test_dashboard.py:712-749` (read through another connection's `BEGIN EXCLUSIVE`) |
| Horizontal writes | Not available. SQLite admits one writer at a time for the file, so additional processes add contenders, not write capacity | `app/db.py:57-62` (busy timeout), `app/services/*.py` (one statement per write) |
| Stateless fan-out prerequisite | Satisfied: no server-side session, no in-process cache, no sticky state. The only cookie carries flash text signed with `SECRET_KEY` | `app/config.py:53-59`, `app/__init__.py:154-160` |
| Deployment topology in the repository | None. No Dockerfile, compose file, orchestrator manifest, Procfile or WSGI-server configuration exists; the documented command is `flask --app app run` | Tree-wide search for `gunicorn`, `waitress`, `uwsgi`, `nginx`, `docker`, `kubernetes`, `Procfile`, `app.run` returns nothing |

The practical consequence: adding a second process is a **contention** decision, not a throughput decision. It buys concurrent readers and costs additional waiters on the single write lock, each of which may wait up to `BUSY_TIMEOUT_SECONDS = 30.0` before the request ends on the 500 page.

#### 6.1.3.2 Auto-Scaling Triggers and Rules

**No auto-scaling mechanism exists, and none can be driven by this application.** A scaler needs a signal and a manifest; the system supplies neither.

| Trigger source a scaler would use | Available in Taskboard | Detail |
|---|---|---|
| Request rate, latency or error-rate metrics | No | No metrics endpoint, counter or timer exists; the only self-reporting is five log records (start-up, schema applied, seed) — §5.4.1, §5.4.2 |
| Health, readiness or liveness probe | No | No health route; an operator learns of failure by loading a page (§5.4.1) |
| CPU or memory signal from the platform | Not applicable | No platform integration, manifest or container definition is present |
| Scale-in/scale-out rules | No | No rule, threshold, cooldown or replica count is declared anywhere |

Scaling is therefore a manual operator action: restart the process on a larger host, or run additional processes against the same file and accept the write-lock ceiling. The application neither observes load nor reacts to it.

#### 6.1.3.3 Resource Allocation Strategy

| Resource | Allocation and lifetime | Bound or absence of one |
|---|---|---|
| Database connections | One handle per application context, created lazily on first `get_db()` and closed on `teardown_appcontext` | No pool: the connection count equals the number of concurrent requests, and a handle never outlives its request (`app/db.py:105-134`, `162-176`, `283-292`) |
| File write lock | Shared by every connection; a statement waits for it rather than failing immediately | 30-second busy timeout, applied as the connect argument rather than a second `PRAGMA busy_timeout` (`app/db.py:57-62`, `120-125`) |
| Request threads | Created by the server; the application sets no ceiling | Flask 3.1.3's `Flask.run` defaults to `threaded=True`; no concurrency cap, semaphore or queue length appears in the code |
| Memory per request | Bound to the size of the page being rendered: services materialize lists of dataclasses, templates render them | The task list reads **every** matching row — no `LIMIT`, `OFFSET` or streaming — so the largest allocation is the full result set plus its rendered HTML (`app/services/tasks.py:226-234`) |
| Disk | The database file plus the `-wal` and `-shm` sidecars WAL keeps beside it | All three are excluded from version control; index size is four small indexes on `task` and `comment` (`.gitignore`, `app/schema.sql:84-89`) |
| Sessions and caches | A signed client-side cookie for flash text; two request-scoped values on `flask.g` (the connection and the reference day) | No server-side session store, no shared cache, no application cache tier (§5.1.3) |
| Configuration | Five keys, two of them readable from the environment (`DATABASE`, `SECRET_KEY`) | No tuning knob for pool size, timeouts, thread count or page size exists to allocate (`app/config.py:38-62`) |
| Quotas | None | No rate limit, request deadline or per-client budget is enforced anywhere |

#### 6.1.3.4 Performance Optimization Techniques

| Technique | What it avoids | Site |
|---|---|---|
| One shared projection `_TASK_SELECT` with `LEFT JOIN member` and a correlated comment count | A per-row query for the assignee name and another for the comment count (N+1); the correlated count costs one index seek on `idx_comment_task` | `app/services/tasks.py:83-103` |
| Four indexes, one per read path | Table scans for the status filter, the assignee filter, the deadline buckets and a task's comment list | `app/schema.sql:84-89` |
| One grouped aggregate for the three status buckets, plus the same `COUNT(*)` the list uses | A `COUNT` per dashboard card, and a list total that could disagree with the dashboard total | `app/services/metrics.py:41-44`, `47-62` |
| Connection reuse across one request's statements | Re-opening the file per service call; the WAL pragma becomes a no-op after the first connection | `app/db.py:119-133` |
| One `date.today()` per render, cached on `flask.g` | Repeated clock reads and, more importantly, a filter and an indicator measuring different days across midnight | `app/templating.py:152-178`, `app/blueprints/tasks.py:334-341` |
| Commit, then re-read on the same connection | A second connection or an extra round trip while still returning stored values rather than values invented at the call site | `app/services/tasks.py:290-307` |
| Static statement text with bound parameters | Per-call query construction and injection surface; the only concatenation is fixed `WHERE`/`AND`/`ORDER BY` glue | `app/services/tasks.py:226-233` |
| Derived counts instead of stored counters | Write-side counter maintenance, backfill scripts and stale figures on screen | `app/services/metrics.py:1-32`; no counter column in `app/schema.sql` |
| Rendering from frozen dataclasses | Lazy database access during template rendering | `app/models.py:68-180` |
| Range check before binding a key | `OverflowError` thrown from `sqlite3` on an unrepresentable id, which would turn a 404 into a 500 | `app/db.py:137-159` |

**The one unguarded dimension.** The task list has no pagination: `list_tasks` builds one statement ordered by `id` and returns every match, so its cost grows linearly with the matching rows — both in statement work and in rendered HTML size (§5.4.5 records the measured page sizes). Every other read is bounded by a small constant: one project row, one task, that task's comments, or five member rows.

#### 6.1.3.5 Capacity Planning Guidelines

| Binding constraint | Where it appears | Planning consequence |
|---|---|---|
| Single writer per database file | SQLite file lock; writers serialize and wait up to 30 seconds | Write throughput is capped by how long each write holds the lock. Writes are one statement each, so the hold is short; a long-running outside writer (a `seed-db` run, another tool) blocks application writes for its duration |
| Unpaginated task list | `list_tasks` returns every matching row; the template renders a table of them | Page size and render time grow linearly with the number of matching tasks. There is no `LIMIT`, so no configuration can bound it |
| Member directory read on most pages | `list_members()` is called by the list, the detail page and both forms | Every page's cost grows with the member count, which no form can change: members arrive only with the sample dataset (§5.1.2, `app/services/members.py:1-13`) |
| Statement cost per request | Three statements per read page, one `INSERT`/`UPDATE` plus one read-back per accepted write | Concurrency headroom is the host's ability to run those statements in parallel on WAL snapshots, less the serialized writes (§5.4.5 tabulates the per-page counts) |
| No stated target | No latency, throughput, availability or data-volume objective exists in the repository | Capacity cannot be planned against an SLO. It is planned against data volume and the two constraints above |

Guidelines that follow from the design, stated as guidance rather than as repository requirements:

1. **Size the host, not the fleet.** With no balancer, no metrics and no scaler, the only lever available without code change is a larger host, which raises reader parallelism and shortens lock waits.
2. **Keep the database on local disk** and keep the WAL sidecars with it; the store is a file whose lock semantics assume a single filesystem.
3. **Serialize maintenance against traffic.** `init-db` and `seed-db` hold the write lock while they rebuild four tables, so they belong in a quiet window.
4. **Add pagination before the list becomes the constraint.** Doing so requires a new service function — `list_tasks` has no offset or limit parameter today — so it is a code change, not a setting.
5. **Do not expect a second process to raise write throughput.** It raises concurrency for reads and adds contenders for the single writer.

**Figure 6.1-2 — Scalability architecture (one process, per-request scopes, one serialized writer).**

```mermaid
flowchart TD
    subgraph Process["Single application process: flask --app app run"]
        Server["Werkzeug server with threaded=True"]
        subgraph ReqA["Request A scope"]
            CtxA["Application context A"]
            ConnA["Connection A on flask.g.db"]
        end
        subgraph ReqB["Request B scope"]
            CtxB["Application context B"]
            ConnB["Connection B on flask.g.db"]
        end
        SvcLayer["Stateless service modules: tasks, projects, comments, members, metrics"]
        DayCache["Reference day cached on flask.g"]
    end
    subgraph File["One SQLite file on local disk"]
        DbFile[("taskboard.sqlite3")]
        WalFile[("taskboard.sqlite3-wal")]
        ShmFile[("taskboard.sqlite3-shm")]
        WriteLock["Single write lock"]
    end
    Server --> CtxA
    Server --> CtxB
    CtxA --> SvcLayer
    CtxB --> SvcLayer
    CtxA --> DayCache
    CtxA --> ConnA
    CtxB --> ConnB
    SvcLayer --> ConnA
    SvcLayer --> ConnB
    ConnA -->|"reads: last committed snapshot"| DbFile
    ConnB -->|"writes: serialize behind the lock, wait up to 30 s"| WriteLock
    WriteLock --> DbFile
    DbFile --- WalFile
    DbFile --- ShmFile
    ScaleNote["No balancer, no auto-scaler, no replica: growth means a bigger host"] -.-> Process
```


### 6.1.4 Resilience Patterns

The application's resilience posture follows from one assumption: the database is disposable and the service layer is stateless. Faults are absorbed at the edges — in connection lifecycle, in schema constraints, in the ordering of checks, and in the handler chain — rather than by redundancy, replication or retry.

#### 6.1.4.1 Fault Tolerance Mechanisms

| Mechanism | Failure it absorbs | Site |
|---|---|---|
| Request-scoped connection teardown | A handle left open by a failed request. `close_db` accepts the exception Flask passes and closes in every case, tolerating a context that never opened a connection | `app/db.py:162-176`, `283-292` |
| One statement per write, committed once | A partially applied multi-row change: no request path opens a transaction across several statements, so a failure cannot leave half a write | `app/services/tasks.py:264-389`, `app/services/projects.py:118-131`, `app/services/comments.py:99-115` |
| Read-back invariant guard | A silent `None` returned from a function that promises a row; the service raises `RuntimeError` instead, which surfaces as a 500 page | `app/services/tasks.py:304-307`, `app/services/comments.py:112-115`, `app/services/projects.py:128-131` |
| Schema constraints independent of the writer | A row that breaks an invariant through any code path: `CHECK (id = 1)`, the status enumeration, member name/role lengths, date shape, `UNIQUE` email, and `ON DELETE CASCADE` | `app/schema.sql:22-89` |
| Range check before binding a key | `OverflowError` raised by `sqlite3` for an id outside the signed 64-bit range, which would turn an unknown id into a 500 | `app/db.py:137-159`, `app/services/tasks.py:254-257` |
| Ordering: existence → closed-set value → carried filters → write | A malformed request changing a row before its own validation fails | `app/blueprints/tasks.py:446-513` |
| Handlers on the application object | A failure raised before a blueprint is chosen or while building a URL, which a blueprint-scoped handler would miss | `app/__init__.py:180-214` |
| WAL journal plus busy timeout | A reader failing because another connection holds the write lock; a statement waiting forever for a lock | `app/db.py:57-62`, `119-133`; asserted by `tests/test_dashboard.py:712-749` |
| Deferred read transaction with `rollback()` in `finally` | A dashboard whose total disagrees with its own three buckets, and a read lock surviving a failed render | `app/services/metrics.py:81-117`; asserted by `tests/test_dashboard.py:678-703` |
| Existence probe before insert | A `sqlite3.IntegrityError` used as a control-flow signal for a comment on a missing task | `app/services/comments.py:49-52`, `99-108` |
| Write-only action redirect | A bookmark, hand-typed URL or cancelled-resubmission reload landing on Werkzeug's bare 405 page instead of inside the application shell | `app/__init__.py:63-87`, `197-214` |
| Degrade-to-text rendering | One unparseable stored value replacing a whole page with the error view | `app/templating.py:19-25`, `259-301` |
| Loader transaction context | A half-written sample dataset: `closing()` guarantees the connection closes, and the connection's own context commits on success and rolls back on error | `seed.py:352-360` |
| Start-up translation | A traceback instead of a diagnosis when `DATABASE` cannot be created, opened or read as SQLite | `app/db.py:221-246`, `app/__init__.py:140-172` |

#### 6.1.4.2 Disaster Recovery Procedures

§5.4.6 tabulates every failure mode with its recovery command and residual loss; from the service layer's perspective the recovery model is three facts.

- **No durable in-process state exists to recover.** The only state a request holds is its connection and its reference day, both scoped to that request and both discarded at teardown (`app/db.py:105-176`, `app/templating.py:152-178`). A restarted process is fully functional on its first request.
- **The store is regenerable.** `app/schema.sql` carries its own child-first drops, so `flask --app app init-db` recreates four tables and four indexes, and `flask --app app seed-db` rebuilds them with the documented sample dataset in one command (`app/db.py:179-218`, `249-280`, `seed.py:317-450`). A missing schema is even applied automatically at start-up (`app/__init__.py:168-172`).
- **Recovery point and recovery time are implied, not stated.** The recovery point is the last committed statement; the recovery time is the time to restart plus, if the file is lost, one command. No recovery point objective, recovery time objective, backup job, snapshot or point-in-time mechanism exists anywhere in the repository.

| Scenario | Recovery action | What the service layer contributes |
|---|---|---|
| Process crash or restart | Restart the process | Nothing to replay: every write was committed by its own statement, and the next request opens a fresh connection |
| File corrupted or replaced by a non-SQLite file | Delete the file, run `seed-db` (or `init-db` for an empty schema) | The one-line `DATABASE … cannot be used` message names the command and the path to use |
| Schema drifted or tables dropped | Run `init-db`, then `seed-db` if the sample data is wanted | `ensure_schema` recreates a wholly absent schema at start-up; a drifted one is repaired by the explicit command |
| Write blocked past the 30-second timeout | Wait for the holder to release the lock, resubmit | The write did not happen — a single statement means no partial row exists |
| Row removed between a write and its read-back | Investigate the file directly | The `RuntimeError` names the invariant that broke instead of returning a silent `None` |

#### 6.1.4.3 Data Redundancy Approach

**There is no data redundancy.** One database file is the only copy of the data, and nothing in the repository replicates, mirrors, archives or snapshots it.

| Redundancy mechanism | Present | Consequence |
|---|---|---|
| Read replica, mirror or standby database | No | Every read and write targets the one file named by `DATABASE` (`app/db.py:105-134`) |
| WAL archive or log shipping | No | `-wal`/`-shm` exist only as the live journal beside the file and are excluded from version control; losing the file loses them |
| Backup job, snapshot or point-in-time recovery | No | A filesystem copy of the file plus its sidecars taken while the application is stopped is the only consistent snapshot (§5.4.6) |
| Row versioning, soft delete or audit trail | No | `created_at`/`updated_at` are the only history; `ON DELETE CASCADE` on `comment.task_id` destroys a task's comments irreversibly (`app/schema.sql:74-82`) |
| Derived-state recovery | Yes, for derived values only | Dashboard counts and every rendered page are recomputed per request, so no counter needs restoring — but the rows they derive from have no second copy (`app/services/metrics.py:1-32`) |

The design turns redundancy into recomputability for everything *except* the task, project and comment content a user entered. That content is the single unrecoverable asset, and no mechanism in the repository protects it.

#### 6.1.4.4 Failover Configurations

**None is configured.** There is no secondary instance, no standby host, no orchestrator restart policy, no supervisor or systemd unit, and no health signal a supervisor could act on.

| Failover level | Configured | Behaviour on failure |
|---|---|---|
| Database | No | The store is a single file; a lost or locked file cannot be failed over to another node |
| Application instance | No | A stopped process serves nothing until an operator restarts it; no replica exists to take over |
| Process internals | Implicit | Because the connection cache lives on `flask.g` rather than in a module global, the next request after any interruption opens a new connection with no repair step (`app/db.py:119-134`) |
| Reviewer's session | Implicit | Flash text lives in the browser's signed cookie and navigation is present on every page including the error pages, so a reviewer can continue on another screen after a failed request (`app/templates/base.html`, `app/templates/errors/500.html:20-27`) |
| Failed request | Yes | The 500 page renders inside the shell with a link back to the dashboard, so a failure is contained to the one request (`app/__init__.py:192-195`) |

#### 6.1.4.5 Service Degradation Policies

Three rules govern degradation, and each is implemented rather than declared.

1. **Degrade the presentation, not the page.** A value that cannot be interpreted is still rendered as text: an unparseable date renders as the empty string, an unknown status renders as its own stored text, and an unreadable deadline renders as the stored text so the column never falls blank (`app/templating.py:19-25`, `181-301`).
2. **Fail closed on inputs, never widen.** An unrecognised deadline bucket raises `ValueError` instead of appending no clause — the alternative would silently widen the statement into an unfiltered full-table read — and a malformed filter value answers 400 rather than an unfiltered list (`app/services/tasks.py:196-224`, `app/blueprints/tasks.py:122-137`).
3. **Fail visibly but politely on infrastructure, and say nothing about internals.** The 500 page shows only the exception's code, name and standard description; it carries no message, no traceback, no error id, no log excerpt and no retry control (`app/templates/errors/500.html:1-20`).

| Degradation path | Trigger | Resulting behaviour |
|---|---|---|
| Empty state instead of an error | No project record, no tasks, no comments, no matching filter results | `None` from the service reaches the template as "No project details yet.", zero counts or an empty table (`app/services/projects.py:77-88`) |
| Zero-filled metrics | A status with no rows | All four keys always present with `0`, so the dashboard never has to guard a missing key (`app/services/metrics.py:99-111`) |
| Read-page failure page | Unhandled exception, including a lock held past the timeout | 500 inside the shell with a link back to the dashboard |
| Write refusal without data loss | Rejected submission or malformed quick action | 200 re-render with per-field messages, or 400 naming the parameter; nothing was written |
| Stale-free reads | Any change made through another connection | No cache exists to go stale: every page re-reads the store, so a concurrent write appears on the next render (`app/blueprints/dashboard.py:12-16`) |
| Read-only fallback mode, cached page, partial results, background retry | — | **Not implemented.** There is no degraded data path to switch to and no queue to defer work to |
| Operator visibility of degradation | — | **Not implemented.** With no monitoring, health check or error metric, a degradation is visible only to the reviewer who hit it (§5.4.1) |

**Figure 6.1-3 — Resilience pattern implementations along one request.**

```mermaid
flowchart TD
    Request["Request arrives: one thread, one application context"] --> Match{"Path and method match a rule?"}
    Match -->|"no"| NotFound["404 handler: errors/404.html inside the shell"]
    Match -->|"wrong method on a write-only task action"| RedirectDetail["302 to that task's detail page"]
    Match -->|"other wrong method"| Default405["Werkzeug default 405"]
    Match -->|"yes"| Exists{"Task id known? is_sqlite_integer guard first"}
    Exists -->|"no"| NotFound
    Exists -->|"yes"| Parse{"Parser accepted the values?"}
    Parse -->|"no, data-entry post"| ReRender["200: same form, submitted values, per-field messages, nothing written"]
    Parse -->|"no, closed-set value or filter"| BadRequest["400 handler names the parameter; query never widened"]
    Parse -->|"yes"| Write["One service call: one statement, one commit, read-back"]
    Write --> ReadBack{"Read-back found the row?"}
    ReadBack -->|"no"| RuntimeError["RuntimeError surfaces on the 500 page"]
    ReadBack -->|"yes"| Flash["302 with one flash sentence"]
    subgraph StoreGuards["Store-level guards"]
        WalGuard["WAL: readers use the last committed snapshot"]
        BusyGuard["Busy timeout 30 s: bounded wait for the write lock"]
        SchemaGuard["CHECK, UNIQUE, foreign keys, CASCADE"]
    end
    Write --> StoreGuards
    BusyGuard -->|"timeout spent"| ServerError["500 handler: code, name and description only, no retry control"]
    RuntimeError --> ServerError
    subgraph RenderGuards["Render-level guards"]
        TextFallback["Unparseable date or unknown status renders as text"]
        ZeroCounts["Empty status buckets report 0"]
    end
    ReadBack --> RenderGuards
```


### 6.1.5 Service Architecture Diagram Index

Each diagram the section prompt requires is embedded in the sub-section that describes the mechanism it shows; this index is the reader's map. No diagram is duplicated here.

| Figure | Title | What it establishes | Location |
|---|---|---|---|
| Figure 6.1-1 | Service interaction (in-process call graph) | Which blueprint calls which service, which service calls the input boundary's resolver, the single sibling edge `tasks → projects`, and the one route every read and write takes through `get_db` to the SQLite file | §6.1.2.6 |
| Figure 6.1-2 | Scalability architecture | One threaded process, one application context and one connection per request, the shared write lock with its 30-second wait, the WAL sidecars, and the absence of a balancer, scaler or replica | §6.1.3.5 |
| Figure 6.1-3 | Resilience pattern implementations | Every decision point a request passes (route match, id range check, parser verdict, write, read-back) and the guarded outcome at each, plus the store-level and render-level guards | §6.1.4.5 |

Two further diagrams in the specification show the same components from other angles and are referenced rather than repeated: the layered architecture overview and its data flows in §5.1.1 and §5.1.3, and the error-handling flow in §5.4.3.


### 6.1.6 References

**Service modules and layers**

- `app/services/__init__.py` — the layer contract: HTTP-free domain services, `get_db` as the only path to SQLite, frozen dataclasses out, package marker importing nothing to avoid cycles.
- `app/services/tasks.py` — the task projection (`_TASK_SELECT`), the three filter predicates, the four mutations with commit-and-read-back, the `ValueError` that fails closed on an unknown deadline bucket, and the only sibling import (`projects`).
- `app/services/projects.py` — the single project row, the one-statement `INSERT … ON CONFLICT(id) DO UPDATE`, and the `None` empty-state signal.
- `app/services/comments.py` — the comment projection with `author_name`, oldest-first ordering, the pre-insert task-existence probe, and the read-back after commit.
- `app/services/members.py` — the read-only member directory and `get_member`'s no-query handling of `None` and out-of-range ids.
- `app/services/metrics.py` — the status aggregate, the shared `COUNT(*)`, and the deferred read transaction with `rollback()` in `finally`.
- `app/blueprints/dashboard.py`, `app/blueprints/project.py`, `app/blueprints/tasks.py` — the HTTP layer: read-path composition versus one mutating call per write, 404-before-400 ordering, carried-filter re-validation, and `url_for`-only redirect targets.
- `app/validation.py` — the input boundary: `(values, errors)` parsers, the sixteen message constants, the field bounds, ISO-date normalization, and `resolve_member_id` backed by the read-only `members.get_member`.
- `app/models.py` — the frozen `Project`, `Member`, `Task` and `Comment` value objects that cross every service boundary, plus `TASK_STATUSES` and the deadline vocabulary.
- `app/db.py` — the persistence kernel: `get_db` per application context, `PRAGMA foreign_keys`/`journal_mode = WAL`, `BUSY_TIMEOUT_SECONDS = 30.0`, `close_db` teardown, `is_sqlite_integer`, `ensure_schema`/`init_db`, `unusable_database_error`, and the two CLI commands.
- `app/schema.sql` — four tables, four indexes, the `CHECK (id = 1)` single-project rule, the closed status set, and `ON DELETE CASCADE` on comments.
- `app/__init__.py` — the factory order, resolved `DATABASE` path, blueprint registration, the 400/404/405/500 handlers, the write-only-action redirect, and the two start-up log records.
- `app/config.py` — the five-key configuration mapping, the two environment variables, and `resolve_database_path` against the repository root.
- `app/templating.py` — `reference_day` cached on `flask.g`, the degrade-to-text filters, and `init_app`'s filter and global registration.
- `app/templates/errors/500.html` — the failure page's deliberate limits: code, name and description only, no retry control, no traceback.
- `app/templates/base.html` — the shell that keeps navigation available on every page, including the error pages.
- `seed.py` — the sample dataset loader, its own connection, `foreign_keys` enabled, and the transaction context that commits or rolls back.

**Verification and configuration artifacts**

- `tests/test_dashboard.py` — the concurrency and snapshot assertions: a dashboard read through another connection's `BEGIN EXCLUSIVE`, and a metrics render joining a transaction the caller already opened.
- `tests/test_tasks.py` — the HTTP-semantics assertions for write-only actions, HEAD handling and method mismatches.
- `tests/conftest.py` — one isolated application and temporary database per test, via `create_app(test_config)`.
- `requirements.txt`, `requirements-dev.txt` — the seven-package runtime closure and the test pins that establish the absence of any client, broker, cache or instrumentation dependency.
- `pyproject.toml` — the single `taskboard` 0.1.0 distribution, `requires-python >=3.12`, and the coverage gate.
- `.gitignore` — the exclusion of `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars, which documents that the database file is disposable and unversioned.
- Flask 3.1.3, `flask/app.py` (`Flask.run`), inspected in the installed package — established that `options.setdefault("threaded", True)` makes the documented run command serve one process with a thread per request.
- Python standard library `sqlite3`, SQLite 3.45.1 as reported at runtime — the store behind every service statement, and the version `app/services/projects.py` names when it requires SQLite 3.24 or later for the upsert.

**Folders**

- `app/services/` — the five core service modules, 831 lines including the package marker.
- `app/blueprints/` — the three HTTP components that call them.


## 6.2 Database Design

### 6.2.1 Persistence Overview and Storage Topology

**Determination.** Database Design *is* applicable to Taskboard. Every screen the product serves is a projection of four relational tables held in one SQLite file, and every write the product accepts is a single `INSERT` or `UPDATE` against those tables. There is no in-memory domain store, no fixture file, no serialized object graph and no second datastore: if the file named by the `DATABASE` setting is absent, the application creates it and applies `app/schema.sql` before serving its first request.

| Persistence question | Answer in Taskboard | Evidence |
|---|---|---|
| Is there a database? | Yes — one embedded SQLite 3.45.1 file, opened through the Python standard library `sqlite3` module | `app/db.py:123` is the only `sqlite3.connect` call under `app/`; version measured at runtime as `sqlite3.sqlite_version` |
| Where does it live? | `instance/taskboard.sqlite3` by default, resolved against the repository root and overridable with the `DATABASE` environment variable | `app/config.py:35`, `app/config.py:54`, `app/config.py:65-95`, `app/__init__.py:135-139` |
| Which code may touch it? | `app/db.py` and the five service modules; `seed.py` opens its own connection because it runs outside any application context | `app/db.py:1-31`, `seed.py:1-23`, `seed.py:349` |
| Is it durable product state? | Declared disposable: excluded from version control and rebuildable by one command | `.gitignore:6-15`, `app/db.py:89-94`, `app/db.py:257-280` |
| Is there any other persisted state? | Only the client-side signed cookie that carries flash text; no server-side session, cache, queue, object or file store | `app/config.py:53-59`, §3.5.5 |

**Physical storage configuration.** `get_db()` applies exactly two `PRAGMA` statements to each connection it opens; every other SQLite setting stays at the library default. The values below were read back from a database built by `seed.seed_database()` and then opened the way the application opens it.

| Setting | Value in Taskboard | Where it comes from |
|---|---|---|
| Database engine | SQLite 3.45.1 in-process, no server, no credentials, no network listener | `sqlite3.sqlite_version` at runtime |
| Journal mode | `wal` after the first application connection; the setting is stored in the file, so it holds for every later connection | `app/db.py:129-132`; measured `PRAGMA journal_mode` returning `wal` after a `get_db`-shaped connection |
| Foreign-key enforcement | `ON`, per connection, never persisted | `app/db.py:127-128`; a plain `sqlite3` connection to the same file reports `0` |
| Page size | 4096 bytes (library default, never set) | measured `PRAGMA page_size` |
| `synchronous` | 2 / `FULL` (library default, never set) | measured `PRAGMA synchronous` |
| `auto_vacuum` | 0 / none — deleted pages are not returned to the filesystem | measured `PRAGMA auto_vacuum` |
| Page cache | `-2000` (2 MiB per connection, library default) | measured `PRAGMA cache_size` |
| Busy timeout | 30 000 ms, passed as `connect(timeout=…)` — deliberately not a `PRAGMA busy_timeout` | `app/db.py:57-62`, `app/db.py:120-125` |
| Row factory | `sqlite3.Row`, so every statement is read by column name | `app/db.py:126` |
| Prepared-statement reuse | The standard library's own statement cache, since `get_db` passes only the path and the timeout | `app/db.py:123-125` |

One consequence deserves emphasis because it surprises operators: a file freshly rebuilt by `flask --app app seed-db` reports `journal_mode = delete`, because `seed.py` applies only `PRAGMA foreign_keys = ON` (`seed.py:353`). The first request afterwards — any call to `get_db()` — switches the file to WAL and leaves it that way. Until then the file behaves as an ordinary rollback-journal database.

**Figure 6.2-1 — Data flow between the application and the database file.** Reads and writes take the same connection; the difference is the transaction each ends with.

```mermaid
flowchart TD
    subgraph HTTP["HTTP layer - app/blueprints"]
        ReadView["Read views: dashboard.index, tasks.list, tasks.detail, project.view GET"]
        WriteView["Write views: create, edit, status, assignee, comment, project.view POST"]
    end
    subgraph Input["Input boundary - app/validation.py"]
        Parser["parse_* returns values and errors; member ids resolved by a read of member"]
    end
    subgraph Domain["Domain services - app/services"]
        ReadSvc["Reads: list_tasks, get_task, list_comments, list_members, get_project, dashboard_metrics, total_task_count"]
        WriteSvc["Writes: create_task, update_task, set_status, set_assignee, add_comment, save_project"]
        ReadBack["Read back the written row through the same projection"]
    end
    subgraph Access["Data access - app/db.py"]
        GetDb["get_db: one connection per application context, cached on flask.g.db"]
        Teardown["close_db on teardown_appcontext"]
    end
    subgraph Store["SQLite file named by DATABASE"]
        Main[("taskboard.sqlite3")]
        Wal[("taskboard.sqlite3-wal")]
        Shm[("taskboard.sqlite3-shm")]
    end
    ReadView --> ReadSvc
    WriteView --> Parser
    Parser --> WriteSvc
    ReadSvc --> GetDb
    WriteSvc --> GetDb
    GetDb -->|"SELECT on the last committed snapshot"| Main
    GetDb -->|"one INSERT or UPDATE, then commit"| Main
    WriteSvc --> ReadBack
    ReadBack --> GetDb
    Main --- Wal
    Main --- Shm
    GetDb --> Teardown
```

**What the topology implies.** Three properties follow from a single-file topology and shape every later sub-section: (a) reads and writes contend on one file lock, so concurrency is a store property rather than an application tier (§6.2.5.3); (b) there is no second copy of the data anywhere, so redundancy, replication and point-in-time recovery do not exist (§6.2.2.5, §6.2.2.6, §6.2.4.2); and (c) because the schema is reapplied rather than migrated, a schema change is a data-discarding operation (§6.2.3.1, §6.2.3.2).


### 6.2.2 Schema Design

`app/schema.sql` is the single home of the physical schema: four tables, four indexes, and no other schema object. It carries its own child-first `DROP TABLE IF EXISTS` statements, so executing the whole file is a complete rebuild and executing it twice in a row leaves the same four tables and four indexes behind (`app/schema.sql:1-14`). Nothing else in the repository contains DDL: `init-db`, the start-up bootstrap and `seed.py` all execute this one file (`app/db.py:179-193`, `app/db.py:196-218`, `seed.py:36`, `seed.py:366`).

There are no views, triggers, virtual tables, full-text indexes or generated columns, and no table uses `AUTOINCREMENT`: every `INTEGER PRIMARY KEY` is a rowid alias, so ids are assigned by SQLite from the current maximum and are reused only if the highest row is deleted.

#### 6.2.2.1 Entity Relationships

Four entities and four relationships describe the entire model. The project is a singleton by constraint, membership is a reference table with no writer in the application, tasks are the only entity with two optional relationships, and comments are the only child whose existence depends on another row's.

| Relationship | Cardinality | Nullability and delete rule | Enforced by |
|---|---|---|---|
| `project` → `task` | One project to zero or many tasks | `task.project_id` is nullable (a task may exist before the project details are recorded); plain `REFERENCES`, so no delete action is declared | `app/schema.sql:63`; `app/services/tasks.py:285-288` writes `NULL` when no project row exists |
| `member` → `task` (assignee) | One member to zero or many tasks | `task.assignee_id` is nullable; `NULL` is the honest representation of "unassigned", never a placeholder member | `app/schema.sql:66`; `app/services/tasks.py:187-194`, `app/services/tasks.py:370-389` |
| `task` → `comment` | One task to zero or many comments | `comment.task_id` is `NOT NULL` with `ON DELETE CASCADE`, so a deleted task takes its comments with it | `app/schema.sql:78`; cascade measured to fire only while `PRAGMA foreign_keys = ON` |
| `member` → `comment` (author) | One member to zero or many comments | `comment.author_id` is `NOT NULL`; no delete action, so a member cannot be removed while comments cite it | `app/schema.sql:79` |

`project` is not merely a table with one row in practice; the constraint `CHECK (id = 1)` makes a second row impossible. Measured: inserting `id = 2` fails with `CHECK constraint failed: id = 1`. `app/services/projects.py:52` binds the literal `_PROJECT_ID = 1`, which is why the rule reads at every call site as well as being enforced in the DDL.

**Figure 6.2-2 — Entity-relationship diagram of the Taskboard schema.**

```mermaid
erDiagram
    PROJECT ||--o{ TASK : "project_id nullable"
    MEMBER |o--o{ TASK : "assignee_id nullable"
    TASK ||--o{ COMMENT : "task_id not null cascade"
    MEMBER ||--o{ COMMENT : "author_id not null"
    PROJECT {
        INTEGER id PK "single row via CHECK id = 1"
        TEXT name "not null"
        TEXT description "default empty string"
        TEXT start_date "ISO-8601 day shape and calendar check"
        TEXT end_date "ISO-8601 day shape and calendar check"
        TEXT created_at "default datetime now UTC"
        TEXT updated_at "default datetime now UTC"
    }
    MEMBER {
        INTEGER id PK "rowid alias"
        TEXT name "length 1 to 80"
        TEXT role "length 1 to 80"
        TEXT email UK "unique natural key"
        TEXT created_at "default datetime now UTC"
    }
    TASK {
        INTEGER id PK "rowid alias"
        INTEGER project_id FK "nullable references project"
        TEXT title "not null"
        TEXT description "default empty string"
        INTEGER assignee_id FK "nullable references member"
        TEXT status "closed set pending in_progress completed"
        TEXT deadline "nullable ISO-8601 day shape check"
        TEXT created_at "default datetime now UTC"
        TEXT updated_at "default datetime now UTC"
    }
    COMMENT {
        INTEGER id PK "rowid alias"
        INTEGER task_id FK "not null references task cascade"
        INTEGER author_id FK "not null references member"
        TEXT body "not null"
        TEXT created_at "default datetime now UTC"
    }
```

#### 6.2.2.2 Table Definitions and Data Models

Every column is one of three storage classes: `INTEGER` for identifiers, `TEXT` for everything a user types plus every date and timestamp, and nothing else. There is no `REAL`, `BLOB`, boolean, JSON or enum type in the schema, and there are exactly three nullable columns in the whole model — `task.project_id`, `task.assignee_id` and `task.deadline`.

**`project` — the single project record (`app/schema.sql:22-36`).**

| Column | Declared type and constraints | Default | Role in the application |
|---|---|---|---|
| `id` | `INTEGER PRIMARY KEY CHECK (id = 1)` | none — bound as the literal `1` | Makes "one project" a structural rule; row 1 is the only row `get_project`/`save_project` address |
| `name` | `TEXT NOT NULL` | none | Project name; the 120-character bound and its message live in `app/validation.py` |
| `description` | `TEXT NOT NULL` | `''` | Optional prose; 2000-character bound in the parser |
| `start_date` | `TEXT NOT NULL` with `GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`, `>= '0001-01-01'` and `IS date(start_date)` | none | ISO-8601 day; the lower bound a task deadline is compared against |
| `end_date` | `TEXT NOT NULL` with the same three checks | none | ISO-8601 day; `end_date >= start_date` is a parser rule, not a column rule |
| `created_at` | `TEXT NOT NULL` | `datetime('now')` | UTC timestamp of the first save; the upsert's `DO UPDATE` list omits it, so it survives every later save |
| `updated_at` | `TEXT NOT NULL` | `datetime('now')` | UTC timestamp of the last save; the upsert sets it to `datetime('now')` explicitly |

**`member` — the team directory (`app/schema.sql:46-52`).** This is the only table the application never writes.

| Column | Declared type and constraints | Default | Role in the application |
|---|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | assigned by SQLite | Referenced by `task.assignee_id` and `comment.author_id`; read by `get_member` |
| `name` | `TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80)` | none | Shown in the assignee select, the assignee filter and as `assignee_name`/`author_name` |
| `role` | `TEXT NOT NULL CHECK (length(role) BETWEEN 1 AND 80)` | none | Job title shown beside a member; bounded here because no form posts it |
| `email` | `TEXT NOT NULL UNIQUE` | none | The natural key the seed dataset uses to name an assignee or an author unambiguously |
| `created_at` | `TEXT NOT NULL` | `datetime('now')` | Row creation time; not displayed |

**`task` — the work itself (`app/schema.sql:61-72`).**

| Column | Declared type and constraints | Default | Role in the application |
|---|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | assigned by SQLite | Task identity in every route; the list is ordered by it |
| `project_id` | `INTEGER REFERENCES project(id)`, nullable | `NULL` | Set from the current project row at create time; never re-pointed afterwards |
| `title` | `TEXT NOT NULL` | none | Heading of the task; 200-character bound in the parser |
| `description` | `TEXT NOT NULL` | `''` | Optional prose; 2000-character bound in the parser; an edit that omits it writes `''` |
| `assignee_id` | `INTEGER REFERENCES member(id)`, nullable | `NULL` | Assignee; `NULL` renders as "Unassigned" and is what the `unassigned` filter selects |
| `status` | `TEXT NOT NULL CHECK (status IN ('pending','in_progress','completed'))` | `'pending'` | Closed set that makes the three dashboard buckets exhaustive and mutually exclusive |
| `deadline` | `TEXT CHECK (deadline IS NULL OR deadline GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')` | `NULL` | Optional due day; the four deadline buckets and the deadline indicator both compare it as text |
| `created_at` | `TEXT NOT NULL` | `datetime('now')` | Row creation time; never overwritten |
| `updated_at` | `TEXT NOT NULL` | `datetime('now')` | Refreshed by every mutation through an explicit `datetime('now')` in the statement |

One asymmetry in this table is deliberate and worth recording: `task.deadline` carries only the ten-character *shape* check, while `project.start_date` and `project.end_date` additionally carry `IS date(...)` calendar validation. The schema's own comment places the deadline's character bound and the "deadline cannot precede the project start" rule in `app/validation.py`, so a deadline written out of band can hold a shape-valid but non-existent day such as `2024-02-30`.

**`comment` — the conversation on a task (`app/schema.sql:76-82`).**

| Column | Declared type and constraints | Default | Role in the application |
|---|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | assigned by SQLite | Tie-break in the oldest-first ordering |
| `task_id` | `INTEGER NOT NULL REFERENCES task(id) ON DELETE CASCADE` | none | The task the comment belongs to; the only column the comment list filters on |
| `author_id` | `INTEGER NOT NULL REFERENCES member(id)` | none | Author; joined to `member.name` as `author_name` on every read |
| `body` | `TEXT NOT NULL` | none | Comment text stored verbatim after trimming; 1000-character bound in the parser |
| `created_at` | `TEXT NOT NULL` | `datetime('now')` | Written by SQLite for application comments, and explicitly for seeded comments so ordering is deterministic |

**Constraint catalogue.** The DDL is not decoration: it holds the rules that no form posts, and the application's Python layers hold the rules whose wording a reviewer must see. Where both exist, the schema is the last word and the parser is the first.

| Constraint | Declared on | What it prevents | Also guarded in Python |
|---|---|---|---|
| `CHECK (id = 1)` | `project.id` | A second project row, and therefore any ambiguity about which row is *the* project | `_PROJECT_ID = 1` in every project statement (`app/services/projects.py:52`) |
| Date shape and calendar checks | `project.start_date`, `project.end_date` | A stored date the deadline rule cannot compare, written by a path other than the parser | `parse_iso_date` (`app/validation.py:196-…`) and the start ≤ end rule |
| `CHECK (status IN …)` | `task.status` | A status outside the closed set, which would break the dashboard's exhaustiveness | `is_valid_status` and `parse_task_filters` |
| `length(… ) BETWEEN 1 AND 80` | `member.name`, `member.role` | Blank or arbitrarily long member text from any writer | Nothing — deliberately, because no form posts a member |
| `UNIQUE` | `member.email` | Two members with one address, which would make the seed's natural key ambiguous | Nothing; duplicates surface as `sqlite3.IntegrityError` (measured) |
| `REFERENCES` (three clauses) | `task.project_id`, `task.assignee_id`, `comment.task_id`, `comment.author_id` | A row citing a parent that does not exist — but only while `PRAGMA foreign_keys = ON` | `comments.add_comment` probes the task first (`app/services/comments.py:49-52`, `:102-103`); member ids are resolved through `get_member` before binding |
| `ON DELETE CASCADE` | `comment.task_id` | Comments outliving their task | Nothing — no application code deletes a task |
| `NOT NULL` | Seven columns | Missing identity, missing parent, missing text | Parsers reject empty submissions before any statement runs |

The foreign-key clauses are only as strong as the pragma that enables them. Measured on a plain `sqlite3` connection to the same file, `PRAGMA foreign_keys` reads `0` and an `INSERT` naming a non-existent task is accepted; on a connection opened by `get_db()` the pragma is `ON`, and deleting a task removes its comments. `seed.py` enables the same pragma before inserting (`seed.py:353`).

**From rows to objects.** Services never hand a `sqlite3.Row` upward: each table maps to one frozen dataclass in `app/models.py`, built by a `from_row` classmethod, and the joined display columns (`assignee_name`, `comment_count`, `author_name`) are read through a tolerant helper so a projection without them still constructs (`app/models.py:57-65`).

| Table | Dataclass | Sole writer | Read by |
|---|---|---|---|
| `project` | `Project` | `app/services/projects.py` | `get_project`, the dashboard panel, the project screen |
| `member` | `Member` | none — seeded only | `list_members`, `get_member`, the task projection's join, the comment projection's join |
| `task` | `Task` | `app/services/tasks.py` | `list_tasks`, `get_task`, `dashboard_metrics`, `total_task_count` |
| `comment` | `Comment` | `app/services/comments.py` | `list_comments`, and the correlated count inside every task projection |

**Temporal and textual conventions.** Timestamps are always UTC text in `YYYY-MM-DD HH:MM:SS` form written by SQLite's `datetime('now')` — either as a column default or explicitly inside an `UPDATE` — and never by Python, so an application-written and a seeded timestamp sort and render identically (`seed.py:40`, `app/services/tasks.py:105-126`). Dates are `YYYY-MM-DD` text, which makes lexicographic comparison equal to chronological comparison and lets the deadline buckets be plain string comparisons. The display layer parses those strings back into `date`/`datetime` objects and degrades to the stored text when a value cannot be parsed, so one malformed row cannot replace a page with an error view (`app/templating.py:98-130`).

#### 6.2.2.3 Indexing Strategy

Four explicit indexes exist, one per read path, all created once by the DDL and maintained automatically on every write. Two further sets of indexes are implicit: each `INTEGER PRIMARY KEY` is an alias for the rowid and needs no separate structure, and `member.email`'s `UNIQUE` constraint creates `sqlite_autoindex_member_1` — the only `sqlite_*` object in a seeded file.

| Index | Definition | Read path it serves | Plan observed on a seeded database |
|---|---|---|---|
| `idx_task_status` | `ON task (status)` | The status filter on `/tasks`, and the dashboard's `GROUP BY status` aggregate | Filter: `SEARCH t USING INDEX idx_task_status (status=?)`. Aggregate: `SCAN task USING COVERING INDEX idx_task_status` |
| `idx_task_assignee` | `ON task (assignee_id)` | The assignee filter, including the `IS NULL` case; also chosen by the planner for the unfiltered `COUNT(*)` | Filter: `SEARCH t USING COVERING INDEX idx_task_assignee (assignee_id=?)`. Count: `SCAN task USING COVERING INDEX idx_task_assignee` |
| `idx_task_deadline` | `ON task (deadline)` | The three date-bearing deadline buckets (`overdue`, `today`, `week`) | `today`: `SEARCH t USING COVERING INDEX idx_task_deadline (deadline=?)`. `overdue`/`week`: `SEARCH t USING INDEX idx_task_deadline (deadline>? AND deadline<?)` + `USE TEMP B-TREE FOR ORDER BY` |
| `idx_comment_task` | `ON comment (task_id)` | A task's comment list, and the correlated `comment_count` inside every task projection | List: `SEARCH c USING INDEX idx_comment_task (task_id=?)`. Count inside the task projection: `SEARCH c USING COVERING INDEX idx_comment_task (task_id=?)` |
| rowid (implicit) | `INTEGER PRIMARY KEY` on all four tables | Every single-row read by id | `SEARCH project USING INTEGER PRIMARY KEY (rowid=?)`, and the same for `task`, `member` and the comment↔member join |
| `sqlite_autoindex_member_1` (implicit) | Created by `member.email UNIQUE` | Not used by any application query — no statement filters or sorts by email | Present in `sqlite_master`; unreferenced by the five services |

**Why the index set is exactly what the queries need.** Each of the three task filters maps to one index, the dashboard aggregate is a covering-index scan with no table access, and every project of a task costs one covering index seek rather than a second query — which is the mechanism that removes the N+1 that a per-row assignee or comment lookup would otherwise create. The `LEFT JOIN member` in the shared projection is a rowid seek per row (`SEARCH m USING INTEGER PRIMARY KEY (rowid=?) LEFT-JOIN`), because the join column is `member`'s primary key.

**Where the strategy has gaps.** These are measured behaviours, not defects to fix for the current data volume, but they are the constraints any growth will meet:

| Query | Plan observed | Consequence |
|---|---|---|
| Member directory (`ORDER BY name, id`) | `SCAN member` + `USE TEMP B-TREE FOR ORDER BY` | No index on `member.name`, so the sort is built in memory; harmless at five rows, linear in the member count |
| Comment list (`ORDER BY created_at, id`) | `SEARCH c USING INDEX idx_comment_task` + `USE TEMP B-TREE FOR ORDER BY` | The index narrows to one task, then the sort re-orders that task's comments; the index is not `(task_id, created_at)` |
| Unfiltered task list | `SCAN task` + rowid seek per row + one covering-index seek per row for `comment_count` | Cost is linear in the number of tasks, on a statement that carries no `LIMIT` (`app/services/tasks.py:226-234`) |
| Two filters at once, e.g. status + deadline | SQLite uses **one** index per table access and tests the remaining predicate per row | No composite index exists (`(status, deadline)`, `(assignee_id, status)`), so the second predicate is a row test |
| Any filter by `project_id` | No index exists on `task (project_id)` | Correct today: no statement filters by project, because there is only one project |
| All plans | No `sqlite_stat1` table exists after seeding | `ANALYZE` has never run, so every plan above comes from the planner's default heuristics rather than measured statistics |

#### 6.2.2.4 Partitioning Approach

**No partitioning is implemented, and none is available through the current design.** The store is one SQLite file with four ordinary tables; there is no `ATTACH`ed database, no shard key, no time-based table rotation, no inheritance or union-all view, and no per-tenant separation, because the product tracks exactly one project for one team.

| Partitioning dimension | Present | Reasoning from the code |
|---|---|---|
| Horizontal sharding by tenant | No | One project row exists by constraint; there is no tenant, account or workspace column anywhere in the schema |
| Range partitioning by date (e.g. tasks per year) | No | No date column is a primary or partition key, and cross-partition reads (the deadline buckets, the dashboard aggregate) would have to touch every partition |
| Vertical partitioning (splitting hot columns) | No | The widest table is `task` at nine columns, all needed by the list projection |
| Separation of historical rows | No | No archive table, no retention column, no `WHERE` clause that excludes old rows |

The practical consequence is that the two growing tables — `task` and `comment` — grow as single files and single B-trees. Archival (§6.2.3.3) is the prerequisite for any partitioning scheme, and no such mechanism exists.

#### 6.2.2.5 Replication Configuration

**There is no replication of any kind.** One file is the only copy of the data; nothing in the repository ships it anywhere, tails its log or maintains a standby.

| Replication concern | Present in Taskboard | Mechanism or absence |
|---|---|---|
| Primary/secondary topology | No | `get_db()` opens the path named by `DATABASE`; there is no second path, host or connection string to fail over to (`app/db.py:105-134`) |
| WAL log shipping or archive | No | The `-wal` file exists only as the live journal beside the database while connections are open; it is excluded from version control alongside the main file (`.gitignore:6-15`) |
| Snapshot or logical replication | No | No export, dump, `VACUUM INTO`, `backup()` call or serialization path exists in the tree |
| Read replicas for load distribution | No | Every read and write targets the one connection; §6.2.5.4 records the absence of read/write splitting |
| Multiple processes over one file | Yes, by SQLite's own semantics | Each process opening the same path gets its own connection, and WAL lets readers work from the last committed snapshot while one writer holds the lock — the pattern `tests/test_dashboard.py:712-749` asserts for a single extra writer |
| Failover target on file loss | No | A lost file is rebuilt empty (`init-db`) or with sample data (`seed-db`); the previous contents are unrecoverable |

**Figure 6.2-3 — Replication architecture as built: one writer, many readers, no second copy.**

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        B1["Browser session A"]
        B2["Browser session B"]
        CLI["Operator CLI: init-db, seed-db"]
    end
    subgraph App["Application processes"]
        P1["Process 1: connection per request"]
        P2["Process 2: optional, opens the same path"]
        Seeder["seed.py: own connection, foreign_keys ON"]
    end
    subgraph Node["Single node, single filesystem"]
        Writer["One write lock at a time"]
        Main[("taskboard.sqlite3")]
        Wal[("taskboard.sqlite3-wal")]
        Shm[("taskboard.sqlite3-shm")]
    end
    Absent["Absent: standby, replica, WAL archive, log shipper, failover target"]
    B1 --> P1
    B2 --> P1
    B2 --> P2
    CLI --> Seeder
    P1 -->|"reads: last committed snapshot"| Main
    P1 -->|"writes: serialize"| Writer
    P2 -->|"reads: last committed snapshot"| Main
    P2 -->|"writes: serialize"| Writer
    Seeder -->|"DROP, CREATE, INSERT in one transaction"| Writer
    Writer --> Main
    Main --- Wal
    Main --- Shm
    Absent -.-> Node
```

#### 6.2.2.6 Backup Architecture

**No backup mechanism exists in the repository.** There is no scheduled job, snapshot call, dump command, retention of previous copies, verification step or restore procedure; a search of every Python file finds no `sqlite3.Connection.backup`, no `VACUUM INTO`, no `mysqldump`-style export and no file-copy routine.

| Backup aspect | State in Taskboard | Consequence for an operator |
|---|---|---|
| Automated backups | None | Nothing protects user-entered task, project or comment content between rebuilds |
| Consistent-copy procedure | Not provided, but derivable from the storage mode | Because the file runs in WAL mode, a copy must include `taskboard.sqlite3`, `taskboard.sqlite3-wal` and `taskboard.sqlite3-shm`, or be taken with every writer stopped; copying the main file alone while a `-wal` holds committed pages loses those commits |
| Restore procedure | Implicit only | Restore the file (and sidecars) to the `DATABASE` path before start-up; `ensure_schema` will not repair a file that already contains a `task` table (`app/db.py:211-218`) |
| Rebuild-as-recovery | Yes — the documented path | `flask --app app init-db` recreates four empty tables; `flask --app app seed-db` rebuilds them with the twelve-task sample dataset. Both discard whatever the file held (`app/db.py:249-280`, `seed.py:322-449`) |
| Point-in-time recovery | None | Recovery point is the last committed transaction that survives in the copied files |
| Backup verification | None | No checksum, integrity check (`PRAGMA integrity_check`) or restore test appears in the tree |
| Recovery objective stated | None | No RPO or RTO is declared anywhere; §6.2.4.2 sets out what the design implies |


### 6.2.3 Data Management

Data management in Taskboard is deliberately thin: the schema is applied rather than migrated, nothing is versioned, nothing is archived and nothing is cached. Each of those absences is a design position stated by the code, not an oversight, and each carries a consequence an operator must know.

#### 6.2.3.1 Schema Bootstrap and Migration Procedures

Three entry points execute `app/schema.sql`, and all three are destructive by construction because the file begins with child-first `DROP TABLE IF EXISTS` statements.

| Entry point | Trigger | What it does | Effect on existing data |
|---|---|---|---|
| Start-up bootstrap | Every `create_app()` call, inside an application context (`app/__init__.py:168-172`) | `db.ensure_schema()` looks for a table named `task` in `sqlite_master`; if absent, it calls `init_db()` | None — it runs only when the schema is missing, so it applies to a fresh or emptied file |
| `flask --app app init-db` | Operator command (`app/db.py:249-254`) | `init_db()` executes the whole DDL script through `executescript`, then commits; prints `Initialized the database.` | **Total loss** — four tables recreated empty |
| `flask --app app seed-db` | Operator command (`app/db.py:257-280`), delegating to `seed.seed_database()` | Drops the four tables, re-executes the DDL on its own connection, then inserts one project, five members, twelve tasks and eight comments in a single transaction (`seed.py:322-449`) | **Total loss** — replaced by the sample dataset |

**Why the bootstrap is not a health check.** `ensure_schema` returns `True` only when it had to apply the schema and `False` when the `task` table was already present (`app/db.py:196-218`). That is a presence test, not a compatibility test: an older schema that still has a `task` table, a schema with a column deleted, or a file restored from a different release all pass the check untouched. Nothing compares the stored DDL against `app/schema.sql`.

**Idempotency and atomicity, as designed.** The DDL's header states that executing the file twice in a row must succeed and leave the same four tables and four indexes (`app/schema.sql:1-14`), and the seed loader's transaction context commits on success and rolls back on error, so a half-written dataset is never left behind (`seed.py:346-349`). Both properties are asserted in `tests/test_seed.py`: `init-db` is driven through Flask's CLI runner and then every table is checked present and empty, and two consecutive seed runs are compared by row count and maximum id.

**Migration procedure — what actually exists.** There is no incremental migration path, no `ALTER TABLE` statement anywhere in the repository, and no data-preserving upgrade command. A schema change today is: edit `app/schema.sql`, then rebuild the file with `seed-db` (sample data) or `init-db` (empty). Anything a reviewer entered is discarded, which the repository treats as acceptable only because the file is declared disposable and the dataset is sample data (`.gitignore:6-15`, `app/db.py:89-94`). A data-preserving change would require a new mechanism — an ordered script set, a version marker and a copy-then-transform step — none of which exists.

**Failure handling.** Nothing is swallowed: `ensure_schema`'s docstring records that a half-built database is worse than a visible failure, and the factory translates `sqlite3.Error` and `OSError` into one `click.ClickException` line naming the `DATABASE` setting, the resolved path, the library's reason and the fix (`app/db.py:205-218`, `app/db.py:221-246`, `app/__init__.py:140-143`, `:169-172`).

#### 6.2.3.2 Versioning Strategy

**There is no schema versioning mechanism.** No `PRAGMA user_version` is ever read or written, no version table exists in the schema, and no migration framework is installed: `requirements.txt` pins seven packages, all of them Flask and its runtime closure, and `requirements-dev.txt` adds only test tooling (`requirements.txt`, `requirements-dev.txt:1-25`).

| Versioning artefact | Present | What identifies the schema instead |
|---|---|---|
| `user_version` / `schema_version` pragma | No | Nothing — the pragma is never touched |
| Version table row | No | Nothing |
| Migration history (Alembic, Flask-Migrate or equivalent) | No | `git` history of the single file `app/schema.sql` |
| Column or table comment carrying a version | No | The header comment of `app/schema.sql` |
| Application package version | Yes — `taskboard` 0.1.0 | `pyproject.toml`; it does not vary independently of the schema, since only one schema exists |

The practical consequences follow directly:

- **The schema and the code are versioned together, by commit.** Because every entry point executes the same file, a checkout always produces the schema its code expects — but only for a file it built itself.
- **A stale file cannot be detected.** Two databases built by different revisions are indistinguishable to the application; the only observable symptom of a mismatch would be a `sqlite3.OperationalError` on a missing column, surfacing as the 500 page.
- **Rollback means rebuild.** Rolling a code change back to a revision with a different schema requires rebuilding the file, because no downgrade script exists.
- **Nothing records when a file was built.** `created_at`/`updated_at` describe rows, not the schema; the only record of an application of the schema is a log line (`Applied database schema from %s`, `app/db.py:193`).

#### 6.2.3.3 Archival Policies

**No archival policy exists.** There is no archive table, no `is_archived`/`deleted_at`/`archived_at` column, no soft-delete flag, no retention window, no purge statement and no `DELETE FROM` anywhere in the application code.

| Archival capability | Present | Evidence of its absence or presence |
|---|---|---|
| Soft delete / tombstone column | No | The `task` and `comment` tables have no state column beyond `status`, and no delete timestamp |
| Hard delete through the application | No | No `DELETE FROM` statement exists outside the DDL's own `DROP TABLE IF EXISTS` |
| Archive or history table | No | The schema contains exactly four tables, none of them historical (`app/schema.sql`) |
| Row history / prior versions | No | An `UPDATE` overwrites the previous values; only `updated_at` moves |
| Retention or expiry rule | No | No date-based `WHERE` clause, job or command prunes rows |
| Bulk removal | Yes, and only destructively | `init-db` empties all four tables; `seed-db` replaces the whole dataset |

Two behaviours are worth stating explicitly because they read as archival-like but are not:

1. **Comments are effectively append-only.** No code path modifies or removes a comment, so the comment table accumulates the full conversation a task ever had — but its rows are destroyed with the task if `ON DELETE CASCADE` ever fires, and destroyed with everything else by a rebuild.
2. **Completed tasks are never retired.** A task keeps its row in `task` when its status becomes `completed`, so it continues to be counted by `total_task_count()` and by the dashboard's `total`, and continues to appear in the unfiltered task list. There is no filter that excludes completed work, only a status filter a user applies explicitly.

Archival would be the prerequisite for three things the design currently cannot do: bounding the unpaginated task list, partitioning the growing tables, and meeting any retention obligation (§6.2.4.1).

#### 6.2.3.4 Data Storage and Retrieval Mechanisms

All SQL in the application is static module-level text with every submitted value bound as a parameter; the only strings concatenated into a statement are fixed clause fragments and `AND`/`WHERE`/`ORDER BY` glue (`app/services/tasks.py:226-233`). No ORM, query builder, stored procedure or server-side function is involved, and no statement is generated from user text.

**Statement inventory.** Fourteen public service functions issue the following statements. Each is bounded by a single fixture-sized dataset: at most one row for the project, one row for a task read, one task's comments, or five members.

| Operation | Statement shape | Cost bound |
|---|---|---|
| Project read | `SELECT … FROM project WHERE id = ?` | One rowid seek (`SEARCH project USING INTEGER PRIMARY KEY`) |
| Project save | `INSERT INTO project … ON CONFLICT(id) DO UPDATE SET …`, then the read above | One write plus one rowid seek; no read-then-branch, because the upsert is a single statement (`app/services/projects.py:68-74`) |
| Member list | `SELECT … FROM member ORDER BY name, id` | Full scan and in-memory sort |
| Member read | `SELECT … FROM member WHERE id = ?` | One rowid seek; skipped entirely for `None` or an out-of-range id |
| Task list | Shared projection + optional `WHERE` + `ORDER BY t.id` | Linear in matching rows; no `LIMIT` |
| Task read | Shared projection + `WHERE t.id = ?` | One rowid seek, one assignee seek, one covering-index seek for the comment count |
| Task create | `INSERT INTO task (6 columns) VALUES (…, ?, …)` | One write; all timestamps left to column defaults |
| Task edit | `UPDATE task SET 5 columns, updated_at = datetime('now') WHERE id = ?` | One write; an omitted status or description is written over the stored one |
| Status action | `UPDATE task SET status = ?, updated_at = datetime('now') WHERE id = ?` | One write |
| Assignee action | `UPDATE task SET assignee_id = ?, updated_at = datetime('now') WHERE id = ?` | One write; clearing the assignment binds `NULL` rather than using a second statement |
| Comment list | Comment projection + `WHERE c.task_id = ? ORDER BY c.created_at ASC, c.id ASC` | Index seek plus in-memory sort of one task's comments |
| Comment write | Task-existence probe, `INSERT INTO comment (task_id, author_id, body)`, then a read-back through the projection | Three statements; the probe is what keeps a foreign-key `IntegrityError` unreachable |
| Status aggregate | `SELECT status, COUNT(*) FROM task GROUP BY status` | Covering-index scan, no table access |
| Total count | `SELECT COUNT(*) FROM task` | Covering-index scan |

**Retrieval mechanics.** Every statement runs on the connection cached on `flask.g` for the current application context, so a page's statements share one handle and one WAL snapshot; the row factory is `sqlite3.Row`, so each service reads columns by name and a projection's column order cannot matter. Every mutation commits, then re-reads the row it just wrote through the same projection, so the caller renders stored `id`, `created_at` and `updated_at` rather than values invented at the call site (`app/services/tasks.py:290-307`, `:333-345`, `:364-367`, `:386-389`, `app/services/projects.py:125-131`, `app/services/comments.py:105-115`). Reads and writes compose differently: a read page issues between one and three statements (§6.1.2.1 tabulates them per page, for example three for the task list — `list_tasks`, `list_members`, `total_task_count` — and three for the task detail page), while an accepted write issues its statement, its commit and its read-back. A rejected submission issues none, because parsing precedes every service call.

**Identity handling before binding.** Every id that reaches a statement passes `is_sqlite_integer` first (`app/db.py:137-159`, used at `app/services/tasks.py:256`, `:330`, `:362`, `:384`, `app/services/members.py:58`, `app/services/comments.py:70`, `:99`). The reason is specific: `sqlite3` raises `OverflowError` for a value outside the signed 64-bit range instead of matching no row, which would turn an unknown id from a 404 into an unhandled exception.

**Seeding retrieval.** `seed.py` reads identifiers back instead of capturing them per insert: one `SELECT id, email FROM member` keyed on the `UNIQUE` column, and one `SELECT id FROM task ORDER BY id` whose length is asserted against the dataset before comments are attached — because `task.title` is not unique and would collapse two tasks that share a title (`seed.py:387-427`).

#### 6.2.3.5 Caching Policies

**There is no application-level cache, and therefore no cache invalidation policy.** Every figure the product displays is derived from the database on the request that displays it: the dashboard's four counts are recomputed per render, the task list's total is a fresh `COUNT(*)`, and each page re-reads the rows it shows (`app/services/metrics.py:1-32`, `app/blueprints/dashboard.py:12-16`). The design consequence is that staleness is impossible — a create, an assignment or a status change appears on the next page load — at the cost of never serving a repeated read from memory.

| Cache that exists | Scope | Lifetime | Purpose |
|---|---|---|---|
| Connection cached on `flask.g` | One application context (one request or one CLI command) | Until teardown, when `close_db` closes it | Reuse across a page's statements; the WAL pragma becomes a no-op after the first connection |
| Reference day on `flask.g` | One request | Until teardown | Makes the deadline filter, the deadline indicator and the seven-day window measure one day (`app/templating.py:152-178`) |
| SQLite page cache | One connection | Until the connection closes | 2 MiB default (`PRAGMA cache_size` = `-2000`), never tuned |
| Prepared-statement cache | One connection | Until the connection closes | The standard library's own statement cache, since `get_db` passes only path and timeout |
| OS page cache | Host | Managed by the operating system | Not addressed by the application |

**Policies that do not exist**, each verified absent rather than assumed: no TTL or expiry, no warm-up on start-up, no negative caching of misses, no memoization keyed by filter combination, no cache-busting version marker, and no HTTP response caching directives set by application code. The single static asset — `app/static/css/app.css` — is served by Flask's own static route with Flask's defaults. The settings a cache would normally live in are also absent: `app/config.py` holds exactly five keys, two of them readable from the environment, and none of them concerns caching (`app/config.py:53-59`).


### 6.2.4 Compliance Considerations

Compliance controls in the database layer are limited to integrity controls: the schema constrains what a row may contain, and the application constrains who may write it only by constraining who can reach the process. There is no retention engine, no backup regime, no privacy tooling, no audit trail and no in-application access control. Each gap is stated below with the evidence for its absence, because an unstated gap is what an assessor treats as a defect.

#### 6.2.4.1 Data Retention Rules

**No retention rule exists in the repository.** No configuration key, constant, command or query expresses a retention period, and no code path deletes a row. Rows therefore persist until the whole file is rebuilt.

| Data class | Retention behaviour as implemented | Where it is decided |
|---|---|---|
| Tasks | Kept indefinitely; a completed task keeps its row and stays in every total | No expiry logic exists; `status` is the only state (`app/schema.sql:61-72`) |
| Comments | Kept indefinitely; append-only, since no statement updates or deletes a comment | `app/services/comments.py` contains only a `SELECT` and an `INSERT` |
| Project | One row, overwritten in place; prior values are not retained | `app/services/projects.py:68-74` |
| Members | Seeded once and never modified; no writer exists | `app/services/members.py:1-13` |
| Timestamps as a proxy for age | `created_at` and `updated_at` exist on every table and are never used as a retention predicate | `app/schema.sql` |

The only mechanisms that remove data are destructive and total: `flask --app app init-db` recreates four empty tables, `flask --app app seed-db` replaces the dataset, and deleting a task by any out-of-band means would cascade to its comments (`app/db.py:179-193`, `:257-280`, `app/schema.sql:78`). Because nothing prunes, growth in `task` and `comment` is unbounded, and it lands on an unpaginated list — which is the operational reason a retention or archival rule would be needed first (§6.2.3.3).

#### 6.2.4.2 Backup and Fault Tolerance Policies

**No backup policy is stated or implemented; fault tolerance is per-statement rather than per-copy.** The mechanics of what a backup would have to capture are in §6.2.2.6; this sub-section records the policy position and the exposure it creates.

| Policy element | State in Taskboard | Implied value |
|---|---|---|
| Recovery point objective | Not stated. Implied by the storage engine: the last committed transaction that survives in the files on disk | One statement's worth of commits, if the files are intact; all entered content, if the file is lost or rebuilt |
| Recovery time objective | Not stated. Implied by the documented recovery path: restart the process and, if the file is unusable, run one command | Restart time plus one `seed-db` or `init-db` run |
| Backup frequency and retention | None | No previous copy of any state exists |
| Restore verification | None | No integrity check or restore test exists in the tree |
| Data considered recoverable | Only what can be re-entered by hand. Every derived figure is recomputed per request, so no counter has to be restored | Dashboard counts and every page rebuild from the rows |

What the design does provide, and where each guarantee stops:

| Fault-tolerance mechanism | Guarantee it gives | Its limit |
|---|---|---|
| One statement per write, committed once | A failed request cannot leave a partially applied change; there is no multi-statement request transaction to leave half-done | A statement that succeeds is final — no undo, no compensating action |
| Connection-level transaction in the seed loader | The sample dataset is written atomically or not at all (`seed.py:346-368`) | Applies only to `seed-db` |
| WAL journal mode | A reader is not blocked by a writer and sees the last committed snapshot; asserted for the dashboard against another connection's `BEGIN EXCLUSIVE` (`tests/test_dashboard.py:712-749`) | Protects concurrency, not durability of a lost file |
| 30-second busy timeout | A statement waits for the write lock instead of failing at once | Past the timeout the request ends on the 500 page; the write did not happen |
| Schema constraints independent of the writer | No writer, including a future one, can store a second project, an unknown status, a malformed project date, a duplicate email or an orphan comment while foreign keys are enforced | Enforced only per connection; a plain `sqlite3` connection has enforcement off |
| Read-back invariant guard | A write that silently failed to produce its row raises `RuntimeError` instead of returning `None` from a function that promises a row | Surfaces as a 500 page; does not repair anything |
| Translated configuration failure | An unusable `DATABASE` becomes one diagnostic line and exit status 1 (`app/db.py:221-246`) | Diagnosis, not recovery |

#### 6.2.4.3 Privacy Controls

**No privacy control is implemented beyond SQL parameter binding and template autoescaping.** The stored data includes personal information, so the absences matter concretely.

| Personal data | Table and column | Treatment in the code |
|---|---|---|
| Member name | `member.name` | Stored in clear text; displayed unmodified; bounded to 1–80 characters |
| Member role | `member.role` | Stored in clear text; shown beside the member |
| Member email address | `member.email` | Stored in clear text, `UNIQUE`, and used as the seed dataset's natural key |
| Free-text content that may contain personal data | `task.title`, `task.description`, `comment.body`, `project.description` | Stored verbatim after trimming and NUL removal; no classification, redaction or masking |

| Privacy capability | Present | Note |
|---|---|---|
| Encryption at rest | No | The file is plain SQLite on the host filesystem; no SQLCipher option and no field-level encryption |
| Encryption in transit | Not an application concern | The repository configures no TLS; serving over plain HTTP is the documented path (`flask --app app run`) |
| Data minimisation | Partial | The schema stores only what the screens need — no birth dates, addresses, phone numbers or identifiers |
| Subject access or erasure | No | No export route and, because no delete statement exists, no erasure path inside the application |
| Consent or purpose limitation records | No | No such table or column exists |
| Log hygiene | Yes, deliberately | Log records name events, not row content; the resolved database path is written at DEBUG alone (`app/__init__.py:41-53`, `app/db.py:96-102`, `:266-280`) |
| Error-page disclosure | Yes, deliberately | The 500 page shows the exception's code, name and standard description only — no message, traceback or data value (§6.1.4.5) |
| Injection into rendered pages | Closed | Jinja2 autoescaping (`Jinja2` pinned in `requirements.txt`) escapes stored text on output; SQL injection is closed by parameter binding |
| Sample data | Synthetic | Seeded members use `@example.com` addresses and invented names (`seed.py:57-83`), so no real personal data is required by the stack |

The practical position: the repository is a vehicle for demonstrating the application, and its privacy posture depends entirely on the environment it is deployed into — host filesystem permissions, transport security and the decision about whose data is entered.

#### 6.2.4.4 Audit Mechanisms

**There is no audit mechanism.** Nothing records who changed which row, what the previous value was, or when a change was observed independently of the row itself.

| Audit question | Answer in Taskboard |
|---|---|
| Is there an audit or change-log table? | No — the schema has exactly four tables and none of them is historical |
| Is the actor recorded on a write? | No. There is no authenticated identity to record: no user table, no login route and no session user |
| Is the previous value preserved on update? | No. `UPDATE` overwrites the columns and sets `updated_at = datetime('now')`; the prior content is gone |
| Is a change timestamped? | Partly — `updated_at` moves on every mutation of a task or the project, and `created_at` marks insertion. Neither is an audit trail: one row, latest state only |
| Are database triggers used to capture changes? | No trigger exists in the schema |
| Is an application log used as an audit trail? | No. The application writes five informational records — start-up, schema applied, seed event, plus DEBUG path records — describing events, never data (`app/__init__.py:216-217`, `app/db.py:193`, `:279-280`) |
| Is there external auditing of the file? | Nothing in the repository; an operator could inspect the file with any SQLite tool, but the application records no expectation of it |

Because writes are single statements on one connection and no actor is known, an audit trail would require three things the design does not have: an identity, a history table or trigger set, and a request-scoped write path that records both together.

#### 6.2.4.5 Access Controls

**Access control is entirely external to the application.** Any client that can reach the port can read and write every row, and the only barrier to the data file itself is the filesystem permission of the process that owns it.

| Layer | Control present | Detail |
|---|---|---|
| Authentication | None | No login route, password column, token or credential of any kind exists in the schema or the routes |
| Authorization and roles | None | No role, owner or tenant column exists on any table; every request has full access to all four tables |
| Row-level scoping | None | Every query is unscoped; there is no `WHERE` clause that could restrict a row to a user |
| Database-level grants | Not applicable | SQLite has no users or grants; the file is protected by host permissions and process ownership only |
| Network exposure | Out of the application's hands | The documented server is Werkzeug's development server; no TLS, proxy or authentication layer is configured in the repository |
| CSRF protection | Not implemented, by design | No anti-forgery token appears in any template or route; `app/templates/project.html:46` records the reasoning — the application holds no credential to forge — and `SESSION_COOKIE_SAMESITE = "Lax"` is the only related setting (`app/config.py:56`) |
| Session integrity | Present | The flash cookie is signed with `SECRET_KEY` (itsdangerous), `SESSION_COOKIE_HTTPONLY = True` and `SameSite = Lax`; the development fallback key `dev-only-insecure-secret-key` is visibly fake and documented as development-only (`app/config.py:29-32`, `:53-59`) |
| SQL injection | Closed | Every value is a bound parameter; clause text is static; ids are range-checked before binding (`app/db.py:137-159`, `app/services/*.py`) |
| Input bounds | Present | Title 200, description 2000, comment body 1000, project name 120 characters, dates validated as real ISO days before storage (`app/validation.py:132-147`, `:196-…`) |
| Path traversal through identifiers | Closed | No filesystem path is ever built from request data; the only path comes from configuration (`app/config.py:65-95`) |

The consequence is a clear deployment boundary: the application must sit behind an authenticating proxy or on a host reachable only by its intended operators. The code supplies no substitute for that, and the database file must be readable and writable by the application user alone, since nothing encrypts it or restricts what a direct connection can read.


### 6.2.5 Performance Optimization

Performance in the persistence layer comes from three decisions: a small fixed statement set that each read path uses once, four indexes that match those statements exactly, and one connection reused for the whole request. There is no query cache, no pool, no replica and no batching in the request path; the only things that scale the design are the planner's use of the indexes and the fact that every read is bounded by a fixture-sized dataset.

#### 6.2.5.1 Query Optimization Patterns

| Pattern | How it is implemented | Effect observed |
|---|---|---|
| One shared projection for every task read | `_TASK_SELECT` joins the assignee's name and counts comments in a correlated subquery, so the list, the detail view and every post-write read return the same shape | `SEARCH m USING INTEGER PRIMARY KEY (rowid=?) LEFT-JOIN` plus `SEARCH c USING COVERING INDEX idx_comment_task (task_id=?)` per row — no second query per task |
| N+1 elimination by join | The assignee's name and the author's name come from the projection, not from a per-row lookup | A page of tasks costs one statement, not one plus one per row (`app/services/tasks.py:93-100`, `app/services/comments.py:33-37`) |
| One grouped aggregate for three counters | `SELECT status, COUNT(*) … GROUP BY status` fills pending, in-progress and completed in a single pass; the missing keys are seeded with `0` in Python | `SCAN task USING COVERING INDEX idx_task_status` — the index answers the query without touching the table (`app/services/metrics.py:43`, `:96-106`) |
| One `COUNT(*)` shared by two screens | The task list's total and the dashboard's total are the same statement, so they cannot disagree | `SCAN task USING COVERING INDEX idx_task_assignee` (the planner picks a covering index rather than the rowid order) |
| Filter predicates left to the database | All three filters are `WHERE` clauses with bound values, never a Python pass over a fetched table | Status, assignee and `today`-only deadline filters each produce an index search with no temporary sort (`app/services/tasks.py:179-233`) |
| Fail-closed clause construction | An unknown deadline bucket raises instead of appending no clause, so a malformed filter cannot silently widen into a full-table read | `app/services/tasks.py:217-224` |
| Statement text built once | SQL lives in module constants; per-call work is binding only | `app/services/*.py`, module-level `_…_SELECT`/`_…_SQL` constants |
| Read-back on the same connection | The post-write read reuses the request's connection and its snapshot instead of opening a second handle | `app/services/tasks.py:302-307`, `app/services/comments.py:108-115` |
| Existence probing instead of exception control flow | `comments.add_comment` probes the task first, so the `INSERT` never raises `IntegrityError` as a signal | `app/services/comments.py:102-108` |

**Costs the current statements carry.** These are measured plan details, not speculation:

| Observation | Cause | Consequence |
|---|---|---|
| `USE TEMP B-TREE FOR ORDER BY` on the member list | No index on `member.name`, while the query is `ORDER BY name, id` | An in-memory sort on every page that renders a member select |
| `USE TEMP B-TREE FOR ORDER BY` on the comment list and on the `overdue`/`week` deadline filters | The indexes cover `(task_id)` and `(deadline)`, not `(task_id, created_at)` or the full sort key | A small in-memory sort after the index narrows the row set |
| `SCAN task` for the unfiltered list | No index covers "all rows ordered by id"; a scan is the cheapest correct plan | Cost linear in the task count, on a statement with no `LIMIT` |
| One index per table access | Two simultaneous filters still use one index and test the rest per row | A composite index would be needed to make the second predicate free |
| No planner statistics | `ANALYZE` has never run, so `sqlite_stat1` does not exist | Plans come from default heuristics; they are correct for this data volume but not cost-based |

#### 6.2.5.2 Caching Strategy

The strategy is "cache nothing that could be observed as stale, and reuse everything scoped to a request". What §6.2.3.5 lists as the caching policy appears here in terms of what it buys:

| Cache layer | Sizing or lifetime | Performance contribution |
|---|---|---|
| Connection reuse on `flask.g` | One per application context | Avoids reopening the file and re-executing pragmas for each of a page's one to three statements; `PRAGMA journal_mode = WAL` is a no-op after the first connection |
| SQLite page cache | 2 MiB per connection (`PRAGMA cache_size` = `-2000`, library default) | Reuses recently read pages within a request; the whole seeded database fits comfortably inside it |
| Prepared-statement cache | The standard library's own `cached_statements` default, since `get_db` passes only a path and a timeout | Re-preparation of the same statement text is avoided across the statements of one request |
| `flask.g` reference day | One request | One clock read instead of several, and consistent buckets across the filter and the rendered indicator |
| Application-level result cache | Absent | No invalidation logic to get wrong, and no stale figures; each request pays its own statement cost |

The deliberate trade-off is that read cost is never amortised across requests. With the seeded dataset that cost is negligible — a handful of index seeks per page — and it is the reason a cached dashboard would add risk without measurable benefit. Should the task list grow, the first lever is pagination in `list_tasks` (a code change, since no `LIMIT`/`OFFSET` parameter exists today), not a cache.

#### 6.2.5.3 Connection Pooling

**There is no connection pool, and no configuration exists to create one.** `get_db()` creates a connection on first use in an application context, stores it on `flask.g` under the constant key `_DB_KEY`, and `close_db` closes it during `teardown_appcontext` (`app/db.py:69-71`, `:105-134`, `:162-176`, `:283-292`).

| Pooling concern | Implementation in Taskboard | Consequence |
|---|---|---|
| Pool size and limits | Absent. The number of open handles equals the number of concurrent requests, since each request creates at most one | Concurrency is bounded by the server's threads and by SQLite's one-writer rule, not by a pool setting |
| Handle reuse across requests | None. A handle never outlives its request | No stale-snapshot or leaked-transaction risk across requests; every request starts from the file's current state |
| Handle reuse within a request | Total. Every service call in the request shares the handle | A page's statements share one snapshot and one page cache |
| Thread affinity | Guaranteed by construction: the handle lives on the request's `flask.g`, so it never crosses threads and SQLite's default `check_same_thread` guard is never violated | `sqlite3.connect` is called without `check_same_thread`, which is safe only because of that scoping (`app/db.py:123-125`) |
| Contention handling | The connect timeout (`BUSY_TIMEOUT_SECONDS = 30.0`) is SQLite's busy handler; the module notes deliberately that no `PRAGMA busy_timeout` exists in addition | A waiter blocks up to 30 seconds, then reports the database as locked |
| Configuration knobs | None — `app/config.py` exposes five keys, none of them a pool, timeout or thread setting | Nothing to tune from the environment; the values are module constants |
| Leak protection | `close_db` runs on every teardown, including a failed request, and tolerates a context that never opened a connection | A failing request cannot leave a handle open |

#### 6.2.5.4 Read/Write Splitting

**No read/write splitting exists.** One connection serves both directions, and there is no second endpoint to send reads to: no replica, no standby, no read-only file handle and no routing layer (§6.2.2.5).

| Splitting mechanism | Present | What is used instead |
|---|---|---|
| Separate read and write connections | No — one handle per application context serves every statement | The same handle for a page's reads and for its write |
| Read replica routing | No | Nothing to route to |
| Read-only connection mode (`mode=ro`) | No | One read-write handle |
| Snapshot isolation for multi-statement reads | Yes, where it matters | `dashboard_metrics` opens `BEGIN DEFERRED` only when the connection is not already in a transaction, and rolls back in a `finally`, so the aggregate and the total describe one snapshot (`app/services/metrics.py:81-117`) |
| Writer/reader concurrency | Yes, at the storage layer | WAL lets readers work from the last committed snapshot while a writer holds the lock — asserted by rendering the dashboard against another connection's `BEGIN EXCLUSIVE` (`tests/test_dashboard.py:712-749`) |

The result is that the benefit splitting is usually bought for — reads not blocking on writes — is obtained from the journal mode instead, and the cost splitting usually carries — two connections per request — is avoided. The limit is unchanged: writes still serialise behind one lock, so a second process adds readers, not write throughput.

#### 6.2.5.5 Batch Processing Approach

**Within a request there is no batch processing at all:** every accepted write is a single-row `INSERT` or `UPDATE`, and no route writes two rows. The only batching in the repository is the sample-data loader, which is a synchronous, single-transaction rebuild.

| Batch characteristic | Implementation in `seed.py` | Effect |
|---|---|---|
| Batch unit | The whole dataset: one project, five members, twelve tasks, eight comments, rebuilt on every call | Running it twice yields the same dataset rather than duplicates |
| Statement batching | Three `executemany` calls (members, tasks, comments) plus one single-row `INSERT` for the project | One round trip per table instead of one per row |
| Ordering | Project, then members, then tasks, then comments — parents before children | Foreign keys hold when they are enforced |
| Identifier resolution | Two read-back `SELECT`s instead of capturing ids per insert | No per-row query; the task-id list's length is asserted before comments are attached |
| Transaction boundary | The connection's own context manager: commit on success, rollback on error, `closing()` guaranteeing the handle is shut | A half-written dataset cannot remain |
| Lock hold | The rebuild runs `DROP`, `CREATE` and the inserts in one transaction on its own connection | Application requests wait behind it for up to the 30-second busy timeout, so it belongs in a quiet window |
| Chunking, progress or resume | None | No partial-progress reporting and no resumable batch; failure means re-run |
| Scheduled or background batches | None | No job, queue or scheduler exists anywhere in the tree; the only trigger is an operator command |

There is no bulk path for user-entered data: even when several rows are logically related (a task and its first comment), the interface posts them as separate requests, each with its own statement and commit.


### 6.2.6 References

**Schema and data-layer sources**

- `app/schema.sql` — the complete physical schema: four tables, four indexes, the child-first `DROP TABLE IF EXISTS` header, `CHECK (id = 1)` on `project`, the named length checks on `member`, the closed status set, the project date `GLOB`/`date()` checks, the deadline shape check, and `ON DELETE CASCADE` on `comment.task_id`.
- `app/db.py` — the only `sqlite3.connect` under `app/`: `BUSY_TIMEOUT_SECONDS = 30.0`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, the `sqlite3.Row` factory, `_DB_KEY`-based caching on `flask.g`, `close_db`, `is_sqlite_integer`, `init_db`, `ensure_schema`, `unusable_database_error`, and the `init-db` / `seed-db` commands with their log records.
- `app/config.py` — `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`, the `DATABASE` and `SECRET_KEY` environment overrides, `resolve_database_path` anchored on the repository root, and the three non-default session/cookie settings.
- `app/models.py` — the frozen `Project`, `Member`, `Task` and `Comment` dataclasses with their `from_row` methods, the tolerant joined-column helper, `TASK_STATUSES`, `STATUS_LABELS` and the deadline vocabulary.
- `app/__init__.py` — the factory order, `DATABASE` absolutization, `os.makedirs` of the parent folder, `db.init_app`/`templating.init_app`, the `ensure_schema()` call inside an application context, the `sqlite3.Error`/`OSError` translation, the start-up log records, and the 400/404/405/500 handlers.
- `app/validation.py` — `FIELD_LIMITS` (120/200/2000/1000), `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `parse_iso_date`, the NUL-character strip, and the 19-digit member-id guard.
- `app/templating.py` — `_parse_date`/`_parse_datetime`/`_stored_text` degradation to stored text, `reference_day` cached on `flask.g`, and `deadline_state` with `SOON_WINDOW_DAYS = 6`.
- `app/services/__init__.py` — the layering contract: HTTP-free services, `get_db` as the only path to SQLite, frozen dataclasses out.
- `app/services/tasks.py` — `_TASK_SELECT` (LEFT JOIN assignee plus correlated comment count), the four filter predicates, `ORDER BY t.id` with no pagination, the four mutations, and the fail-closed `ValueError`.
- `app/services/projects.py` — the single project row, `INSERT … ON CONFLICT(id) DO UPDATE`, and the `None` empty-state signal.
- `app/services/comments.py` — the comment projection with `author_name`, `ORDER BY created_at ASC, id ASC`, the pre-insert task-existence probe, and the read-back after commit.
- `app/services/members.py` — the read-only member directory in `ORDER BY name, id` and the no-query handling of `None`/out-of-range ids.
- `app/services/metrics.py` — the `GROUP BY status` aggregate, the shared `COUNT(*)`, and the deferred read transaction rolled back in `finally`.
- `seed.py` — `SAMPLE_DATA` (1 project, 5 members, 12 tasks, 8 comments), day-offset date resolution, `seed_database`'s drop-and-rebuild transaction, `PRAGMA foreign_keys = ON`, the three `executemany` batches, identifier read-back, and the summary line.
- `app/blueprints/dashboard.py`, `app/blueprints/tasks.py`, `app/blueprints/project.py` — which service each page calls, so the per-page statement counts in this section could be stated.
- `app/templates/project.html` — the recorded reason the forms carry no anti-forgery token.

**Configuration, packaging and version-control sources**

- `pyproject.toml` — `taskboard` 0.1.0, `requires-python >=3.12`, and the pytest/coverage configuration that establishes the single distribution.
- `requirements.txt` — the seven-package runtime closure (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0), which establishes the absence of any ORM, pool, cache or migration library.
- `requirements-dev.txt` — the test-time pins layered over the runtime closure.
- `.gitignore` — the exclusion of `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars, which documents that the database file is disposable and unversioned.

**Verification sources**

- `tests/conftest.py` — one temporary SQLite file per test via `create_app({"DATABASE": db_path, "TESTING": True})`, so no test touches the default file.
- `tests/test_dashboard.py` — the dashboard rendering through another connection's `BEGIN EXCLUSIVE`, which demonstrates the WAL read behaviour; and the metrics render joining a transaction the caller already opened.
- `tests/test_seed.py` — the member `CHECK` boundary cases, the project date shape/calendar cases raising `sqlite3.IntegrityError`, `init-db` leaving the four tables present and empty, and two consecutive seed runs compared by row count and maximum id.
- SQLite 3.45.1, measured in the workspace through `sqlite3.sqlite_version` and `PRAGMA` reads on a database built by `seed.seed_database()` — established the physical defaults (`page_size` 4096, `synchronous` FULL, `auto_vacuum` none, `cache_size` -2000), the `journal_mode` transition to `wal`, the schema-object inventory including `sqlite_autoindex_member_1`, the absence of `sqlite_stat1`, and every `EXPLAIN QUERY PLAN` result quoted in §6.2.2.3 and §6.2.5.1.
- SQLite 3.45.1, measured integrity probes — `CHECK constraint failed: id = 1` on a second project row, `foreign_keys` reading `0` on a plain connection with a dangling `comment.task_id` accepted, and `ON DELETE CASCADE` removing a task's comments only with the pragma enabled.

**Folders**

- `app/` — the whole application package: configuration, data layer, DDL, models, validation, services, blueprints, templates and the single stylesheet.
- `app/services/` — the five HTTP-free data-access modules that hold every SQL statement in the product.
- `app/blueprints/` — the three HTTP blueprints whose read/write composition determines each page's statement count.
- `tests/` — the suite whose fixtures isolate each test on a temporary database and whose assertions pin the schema's constraints.

**External sources**

- No web sources were used. Every database behaviour attributed to SQLite in this section — journal-mode persistence, foreign-key enforcement defaulting off, cascade behaviour, `CHECK` enforcement, query-plan output and physical defaults — was measured against SQLite 3.45.1 in this workspace rather than taken from documentation.


## 6.3 Integration Architecture

### 6.3.1 Determination, Applicability and Integration Surface

**Determination.** In the sense this section's prompt means it — third-party APIs, identity providers, message brokers, remote data stores, cloud services, API gateways and legacy system interfaces — **Integration Architecture is not applicable for this system.** Taskboard neither calls another system nor is called by one over a network. The determination is structural rather than deferred: no code path in the checkout can open a socket, and no dependency that could make one is installed.

| Check that would prove an integration exists | Result | Evidence |
|---|---|---|
| Runtime dependency closure names a vendor SDK, HTTP client, broker client or remote-database driver | Absent — seven exact pins, all Flask and its own runtime closure | `requirements.txt:8-14` |
| Source imports reach a network library | Absent — the entire third-party import surface of `app/` and `seed.py` is `flask` (7 import lines), `werkzeug` (1) and `click` (1) | `app/*.py`, `app/*/*.py`, `seed.py` |
| Message broker, async runtime, worker or scheduler keywords appear in code | Absent — zero matches for 52 keywords across all 46 code files, including `celery`, `kafka`, `redis`, `sqs`, `asyncio`, `async def`, `thread`, `socket`, `httpx`, `requests`, `urllib.request`, `webhook`, `pubsub` | whole-tree sweep |
| A gateway, reverse proxy, container, pipeline or WSGI entry module exists | Absent — no `Dockerfile`, compose file, `nginx.conf`, `Procfile`, `wsgi.py`, `Makefile`, `.env` or CI configuration; `pyproject.toml` declares no build system and no entry points | checkout root listing, `pyproject.toml:1-31` |
| A module-level application object or `__main__` entry serves the app | Absent — `create_app()` is the only construction site; the Flask CLI is the only runner | `app/__init__.py:90-218` |
| The project's own delivery record says otherwise | Confirmed absent — "The application has no external integrations — no third-party API, message broker or network service" | `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md:125` |

**The integration surface that does exist.** Taskboard is nevertheless integrated with three outside parties, and each has a contract a client author must satisfy. The prompt's areas are therefore answered twice over: an explicit determination of absence where an external system would be expected, and a full specification of the inbound contract that browsers, scripts and operators actually use.

| Contact point | Direction | Contract | Evidence |
|---|---|---|---|
| HTTP port | Inbound | 12 URL rules / 9 endpoints, every response HTML, every request form-encoded | `app/blueprints/tasks.py:307-541`, `app/blueprints/project.py:71-103`, `app/blueprints/dashboard.py:37-55`, `app/__init__.py:176-178` |
| SQLite file | Local disk, both directions | One file named by `DATABASE`, four tables, four indexes, WAL plus two sidecars | `app/db.py:105-134`, `app/schema.sql:22-89` |
| Process environment | Inbound at start-up | `DATABASE` and `SECRET_KEY`, both with working defaults | `app/config.py:38-62` |
| Flask CLI | Operator to process | `run`, `init-db`, `seed-db` | `app/db.py:249-292` |

**Applicability by prompt area.** Each area the prompt enumerates is answered below, and the answer for the external-system dimension is a documented absence rather than an omission.

| Prompt area | Determination | Documented in |
|---|---|---|
| API design | Present as an inbound HTML form API: methods, status codes, headers, cookies and field contracts are all fixed and testable, but there is no machine-facing REST or JSON contract | §6.3.2 |
| Message processing | Not applicable as infrastructure: no queue, broker, stream or worker exists; the only deferred notification is a signed-cookie flash whose semantics are fully specified | §6.3.3 |
| External systems | Not applicable: no third party, gateway, legacy interface or service contract beyond the four contact points above, each of which is stated as a contract | §6.3.4 |

**What a client author must know.** A program that drives Taskboard successfully satisfies five rules, and nothing else in this section matters until it does: it must use the nine endpoints of the URL map rather than discover them; it must post `application/x-www-form-urlencoded` bodies whose field names match the parser it is addressing (`title`, `description`, `assignee_id`, `status`, `deadline`, `name`, `start_date`, `end_date`, `author_id`, `body`); it must accept `text/html` back, because no response is ever JSON; it must carry the `session` cookie forward if it wants the flash sentence that a successful write returns; and it must treat `400`, `404`, `405` and `500` as HTML pages rather than error envelopes.

**Figure 6.3-1 — Integration flow.** Every route from an outside client into the product, and the one route back out. The dashed path is the whole of the "external system" dimension: configuration read from the process environment at construction, and a local file.

```mermaid
flowchart LR
    subgraph Clients["Integration clients"]
        Browser["Reviewer browser<br/>links and form posts"]
        CurlClient["Script or curl<br/>raw HTTP"]
        Operator["Operator<br/>flask CLI"]
        Suite["Test suite<br/>Flask test client"]
    end
    subgraph Edge["Process edge: one threaded Werkzeug server"]
        Wsgi["WSGI server on the loopback port"]
        Router["URL map<br/>12 rules, 9 endpoints"]
        Handlers["Handlers<br/>400, 404, 405, 500"]
    end
    subgraph Core["Application internals"]
        BP["Blueprints<br/>dashboard, tasks, project"]
        Parser["Parsers<br/>form, filter, member"]
        Svc["Services<br/>five HTTP-free modules"]
        Templates["Jinja templates<br/>server-rendered HTML"]
        Config["Config<br/>DATABASE and SECRET_KEY"]
    end
    Store[("SQLite file<br/>WAL journal")]
    CliCmd["CLI commands<br/>init-db, seed-db"]
    Browser --> Wsgi
    CurlClient --> Wsgi
    Suite --> Wsgi
    Operator --> CliCmd
    Config -->|"read once at start-up"| Wsgi
    Wsgi --> Router
    Router --> BP
    Router --> Handlers
    BP --> Parser
    BP --> Svc
    BP --> Templates
    Svc --> Store
    CliCmd --> Store
    Templates -->|"HTML response"| Browser
    Handlers -->|"error page"| Browser
```

The three inbound client classes share one code path: the Flask test client, `curl` and the browser all enter through the same WSGI callable, so the contract asserted by the suite is the contract a script meets. No edge component sits in front of the server — no proxy, no gateway, no TLS terminator — which is why §6.3.4.3 records the loopback binding as the only access boundary the deployment has.


### 6.3.2 API Design

The API Taskboard exposes is a **server-rendered HTML form interface**: three blueprints register twelve URL rules that serve nine endpoints, every one of them answering `text/html`, and every write arriving as a form post (`app/__init__.py:176-178`). There is no JSON contract, no API-key scheme and no machine-facing schema — the closest thing to an endpoint specification is the parser that reads each request body, and the closest thing to a schema is `app/validation.py` plus the templates that render the field names back.

| Method and path | Endpoint | Success response | Rejections |
|---|---|---|---|
| `GET /` | `dashboard.index` | 200 dashboard HTML | none possible (no input, no writes) |
| `GET /tasks` | `tasks.list` | 200 filtered list HTML | 400 when a filter value is outside its allowed set |
| `GET /tasks/new` | `tasks.create` | 200 empty create form | none |
| `GET /tasks/<int:task_id>` | `tasks.detail` | 200 detail page | 404 for an unknown id |
| `GET /tasks/<int:task_id>/edit` | `tasks.edit` | 200 edit form | 404 for an unknown id |
| `GET /project` | `project.view` | 200 project form (empty before the first save) | none |
| `GET /static/<path:filename>` | `static` | 200 the one stylesheet, `text/css` | 304 on a matching ETag; 404 for any other name |
| `POST /tasks` | `tasks.create` | 302 `Location: /tasks/<new id>` | 200 re-rendered form on field errors |
| `POST /tasks/<int:task_id>` | `tasks.edit` | 302 `Location: /tasks/<id>` | 200 re-rendered form; 404 |
| `POST /tasks/<int:task_id>/status` | `tasks.set_status` | 302 to the filtered list or the detail page | 400 for an out-of-set status; 404 |
| `POST /tasks/<int:task_id>/assign` | `tasks.set_assignee` | 302 to the filtered list or the detail page | 400 for an unresolvable member; 404 |
| `POST /tasks/<int:task_id>/comments` | `tasks.add_comment` | 302 `Location: /tasks/<id>` | 200 re-rendered detail page on field errors; 404 |
| `POST /project` | `project.view` | 302 `Location: /project` | 200 re-rendered form on field errors |

The two saves deliberately split the read rule from the write rule — `GET /tasks/new` renders the form while `POST /tasks` stores it, and `GET /tasks/<id>/edit` renders while `POST /tasks/<id>` saves — which is what makes the collection path and the item path both usable by a hand-written client (`app/blueprints/tasks.py:348-354`, `407-412`).

#### 6.3.2.1 Protocol Specifications

| Aspect | Specification | Evidence |
|---|---|---|
| Transport | HTTP/1.1 over WSGI, served by Werkzeug's server as `flask --app app run`; one process, `threaded=True`, loopback port only | `app/__init__.py:7-10`; documented command in `Project Guide - edb81910….md:290-296` |
| Methods accepted | `GET` and `POST` only; `HEAD` implicit on every `GET` rule; `OPTIONS` answered automatically with an `Allow` header | runtime probe: `OPTIONS /tasks` → 200, `Allow: OPTIONS, HEAD, GET, POST` |
| Methods refused | `PUT`, `PATCH`, `DELETE` → 405 with `Allow`, never reaching a view | runtime probe: `PUT /tasks/1` → 405 |
| Request encoding | `application/x-www-form-urlencoded` exclusively; no form declares `enctype`, no file upload exists | `app/templates/project.html:84`, `tasks/form.html:72`, `tasks/detail.html:84,87,137`, `partials/_task_table.html:91` |
| Non-form bodies | A `Content-Type: application/json` body is read as an empty form, producing a field error rather than a parse error | runtime probe: `POST /tasks` with a JSON body → 200 re-render, "Enter a task title." |
| Response encoding | `text/html; charset=utf-8` for every application response, including 302 and all four error pages; `text/css; charset=utf-8` for the one static asset | runtime probe of eight endpoints |
| Content negotiation | None — `Accept: application/json` returns 200 HTML; no `Content-Language`, no `Content-Encoding`, no `Vary: Accept` | runtime probe |
| Body size ceiling | None — `MAX_CONTENT_LENGTH` is unset, so a body of any size is read before any field bound applies | `app/config.py:53-59`; runtime probe of a 300-character title → 200 field error |
| Cache behaviour | Application pages carry no `Cache-Control`; the stylesheet carries `no-cache` plus `ETag` and `Last-Modified`, and honours `If-None-Match` with 304 | runtime probe of `/static/css/app.css` |
| Redirect shape | 302 with `Location` and a small HTML body; every target is built by `url_for` from validated values, and no `next` parameter exists anywhere | `app/blueprints/tasks.py:183-206`, `project.py:97-99` |

**Status codes.** The vocabulary is exactly five codes on the application surface, plus one on the static route. Nothing else is ever produced, and no code carries a machine-readable body.

| Code | When | Rendered by |
|---|---|---|
| 200 | Every read page, and every rejected data-entry post (re-rendered at 200 so the address bar keeps the posted path) | the view's own template |
| 302 | Every accepted write, and a `GET`/`HEAD` of the three write-only task actions | `redirect(url_for(...))`; `app/__init__.py:197-214` |
| 304 | Conditional request for the stylesheet with a matching `ETag` | Werkzeug's static file helper |
| 400 | Filter, status or assignee value outside its allowed set | `errors/400.html` with the parameter named in `error.description` |
| 404 | Unknown task id, unknown path, missing static file | `errors/404.html` |
| 405 | Any method mismatch other than a read of a write-only task action | Werkzeug's default page, deliberately outside the application shell |
| 500 | Any unhandled exception, including a database lock held past the busy timeout | `errors/500.html` — code, name and description only |

**Headers.** What the server does send is short and stable; what it does not send is the whole of the hardening gap §6.3.4.3 records.

| Header | Presence and value | Consequence for a client |
|---|---|---|
| `Content-Type` | Always present, `text/html; charset=utf-8` or `text/css; charset=utf-8` | A client must parse HTML; nothing is negotiable |
| `Vary: Cookie` | Present on every HTML response | Pages are not shareable through a cache: they depend on the session cookie |
| `Set-Cookie: session=…` | On an accepted write (`HttpOnly; Path=/; SameSite=Lax`), and as a deletion cookie when the session empties | The flash sentence reaches the next `GET` only if the cookie is carried forward |
| `Allow` | On 405 and on `OPTIONS` | The only self-describing part of the interface |
| `ETag`, `Last-Modified`, `Cache-Control: no-cache` | Stylesheet only | Conditional refetch is supported for assets, never for pages |
| `Access-Control-*`, `Content-Encoding`, `Content-Language`, `X-RateLimit-*`, `Retry-After`, `WWW-Authenticate` | Absent everywhere | No CORS preflight is granted, no compression is offered, no quota is advertised, no authentication challenge is ever issued |
| `X-Frame-Options`, `Content-Security-Policy`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Referrer-Policy` | Absent everywhere | No browser-side hardening header is set by the application |

**Session cookie.** The one cookie the application ever sets is Flask's signed session, and its contents are flash text alone. `SECRET_KEY` signs it with `itsdangerous`, `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SAMESITE = "Lax"` are set, `SESSION_COOKIE_SECURE` is not, and the shipped fallback key is the deliberately fake `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` (`app/config.py:29-32`, `53-59`). Because the cookie is the client's to keep, flash delivery is best-effort: a client that discards cookies still completes every write, it simply never sees the confirmation sentence.

**Figure 6.3-2 — API architecture.** How one inbound request is classified, and the only three shapes a response can take.

```mermaid
flowchart TD
    Req["Inbound request<br/>path, method, query string or form body"] --> Map{"Matches one of the 12 rules?"}
    Map -->|"no such path"| E404["404 handler<br/>errors/404.html"]
    Map -->|"path matches, method does not"| E405["405 outcome<br/>GET or HEAD of a write-only action redirects to that task; every other mismatch keeps Werkzeug's default page"]
    Map -->|"read rule"| ReadBP["Read views<br/>dashboard.index, tasks.list, tasks.detail, tasks.create GET, tasks.edit GET, project.view GET"]
    Map -->|"write rule"| WriteBP["Write views<br/>tasks.create POST, tasks.edit POST, set_status, set_assignee, add_comment, project.view POST"]
    Map -->|"static rule"| Static["static endpoint<br/>app/static/css/app.css"]
    ReadBP --> Filters["parse_task_filters<br/>task list only"]
    WriteBP --> Forms["parse_task_form, parse_project_form, parse_comment_form"]
    Filters -->|"value outside its set"| E400["400 handler<br/>errors/400.html names the parameter"]
    Forms -->|"field errors"| ReRender["200<br/>same template, submitted values, per-field messages"]
    Forms -->|"accepted"| Services["app.services<br/>one mutating call"]
    Filters -->|"accepted"| Services
    Services --> DB[("SQLite file")]
    Services --> Render["render_template"]
    Render --> OK["200 HTML"]
    Services -->|"commit, then read back"| Flash["302 plus Set-Cookie carrying the flash"]
    Static --> Asset["200 text/css or 304"]
```

**Figure 6.3-3 — Sequence of one integration cycle, including the rejection branch.** The read path is shown because it carries the only request-supplied parameters a client can get wrong; every write path differs only in that its rejection re-renders at 200 instead of raising 400.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client: browser, curl or test suite
    participant S as Werkzeug WSGI server
    participant R as URL map and error handlers
    participant V as tasks.task_list
    participant P as app.validation
    participant D as SQLite file
    C->>S: GET /tasks?status=bogus
    S->>R: match path and method
    R->>V: dispatch to the view
    V->>P: parse_task_filters(request.args)
    alt a supplied value is outside its allowed set
        P-->>V: errors mapping naming the parameter
        V->>R: abort(400, description="status: ...")
        R-->>C: 400 errors/400.html inside the shell
    else filters absent, empty, or acceptable
        P-->>V: values with None for each unset filter
        V->>D: list_tasks, list_members, total_task_count
        D-->>V: rows
        V-->>C: 200 tasks/list.html with Vary: Cookie
    end
```

#### 6.3.2.2 Authentication Methods

**There is no authentication.** No request carries an identity, no endpoint establishes one, and the application never issues `401` — `abort()` is called with `400` and `404` only (`app/blueprints/tasks.py:132`, `403`, `430`, `464`, `468`, `499`, `506`, `533`). The 12-rule URL map contains no login, logout, token, callback or session-establishment route.

| Mechanism | Present | Evidence |
|---|---|---|
| Login form, password, or credential store | Absent — no user table exists in `app/schema.sql:22-82`; the four tables are `project`, `member`, `task`, `comment` | `app/schema.sql`, whole-tree keyword sweep |
| API key, bearer token, HMAC signature or mutual TLS | Absent — no header is read except form and query parameters; no `Authorization` reference exists in any file | whole-tree sweep |
| OAuth, OIDC, SAML or an identity provider | Absent — no redirect to any external URL is built anywhere; every target is `url_for` | `app/blueprints/tasks.py:183-206` |
| Signed session as an identity | Absent — the `session` cookie holds `_flashes` only, and nothing reads it back as a subject | `app/templates/partials/_flash.html:26-38`; runtime probe of the decoded cookie |
| Client certificate or IP allow-list inside the application | Absent — no request attribute is inspected before dispatch; both request hooks are empty | runtime probe: `before_request_funcs` and `after_request_funcs` are `{}` |
| `401` response | Absent — never raised, never rendered; `app/templates/errors/` holds 400, 404 and 500 only | `app/__init__.py:182-195`, `app/templates/errors/` |

The practical contract for a client is therefore: present nothing, and be prepared for nothing to be verified. Access control is entirely the network placement recorded in §6.3.4.3 — every documented command binds `127.0.0.1` and the server is never exposed on another interface (`Project Guide - edb81910….md:290-296`). The one signed artifact in the system, the flash cookie, authenticates nothing: it carries a message, not a subject, and an operator who leaves `SECRET_KEY` at its shipped default signs it with a key published in the repository.

#### 6.3.2.3 Authorization Framework

**There is no authorization framework.** No role, permission, scope, ownership or tenancy check exists on any of the six write paths, and the application never raises `403`. The `member.role` column is descriptive text bounded to 1–80 characters by the schema and used only for display; it never gates an action (`app/schema.sql:46-52`, `app/services/members.py`).

| Write endpoint | Authorization enforced | Authorization the data model could express |
|---|---|---|
| `POST /tasks` (`tasks.create`) | None — any caller may create a task in the single project | Membership of the project, which does not exist as a concept |
| `POST /tasks/<id>` (`tasks.edit`) | None — any caller may rewrite any task's title, description, assignee, status and deadline | Task ownership or an assignee restriction; `assignee_id` is a value, not a subject |
| `POST /tasks/<id>/status` (`tasks.set_status`) | None — the only check is that the new value is one of the three closed statuses | A transition rule per role; none is defined |
| `POST /tasks/<id>/assign` (`tasks.set_assignee`) | None — any member id, or an empty value to unassign | That the target member exists; enforced as a data rule only |
| `POST /tasks/<id>/comments` (`tasks.add_comment`) | None — **the author is a posted field**, `author_id`, resolved against the member table | Nothing: the request chooses whose name appears on the comment |
| `POST /project` (`project.view`) | None — any caller may rewrite the single project record | The distinction between an owner and a contributor, which the schema has no room for |

Two consequences matter to an integrator. First, **comment attribution is client-asserted**: `parse_comment_form` resolves the submitted `author_id` to an existing member and stores it, so a script can post a comment in any team member's name, and the only way that resolution fails is a `400` for a member who does not exist (`app/validation.py:454-474`, `607-636`). Second, **authorization is not a gap that a header would close**: there is no subject to attach a policy to, so any change requires an identity model in the schema first — consistent with §3.4.6's finding that this is a stack change rather than a configuration change.

#### 6.3.2.4 Rate Limiting Strategy

**There is no rate limiting, quota or traffic-shaping mechanism of any kind.** No limiter package appears in either requirements file, no counter or token bucket exists in code, both request-hook chains are empty, and `429` is never produced — the response vocabulary is 200, 302, 304, 400, 404, 405 and 500 only.

| Control | Present | Detail |
|---|---|---|
| Requests per client or per window | Absent | No client identity exists to key a limit on (§6.3.2.2) |
| Burst or concurrency ceiling | Absent | Werkzeug accepts a thread per connection with no cap; the application sets none |
| Request body size cap | Absent | `MAX_CONTENT_LENGTH` is unset, so the whole body is read before validation |
| Field-length bounds | Present, but post-read | 120 project name, 200 title, 2000 description, 1000 comment body (`app/validation.py:131-147`) |
| Response headers advertising a quota | Absent | No `X-RateLimit-*`, no `Retry-After` |
| Backpressure on the data store | Present, implicit | One writer per file with `BUSY_TIMEOUT_SECONDS = 30.0`; excess write pressure surfaces as a 500 page, not as a throttle (`app/db.py:57-62`) |

The only thing that bounds load is the data store's own serialization: concurrent writers queue on the SQLite write lock for up to thirty seconds, and a request that waits past that timeout ends on the 500 page (`app/db.py:119-133`). That is a failure mode rather than a limiter, so a deployment exposed beyond the loopback interface has no defence against a client that posts in a loop.

#### 6.3.2.5 Versioning Approach

**No API versioning mechanism exists.** No rule carries a version segment, no request header selects a version, no response header or media type declares one, and no deprecation policy is written anywhere.

| Versioning mechanism | Present | Observation |
|---|---|---|
| URL path prefix (`/v1`, `/v2`) | Absent | The 12 rules begin `/`, `/tasks`, `/tasks/<int:task_id>`, `/project`, `/static/<path:filename>` |
| Media-type or `Accept` negotiation | Absent | No content negotiation exists; `Accept` is ignored (§6.3.2.1) |
| Custom version header | Absent | No header is read on any route |
| Distribution version exposed to clients | Absent | `pyproject.toml:2-3` declares `taskboard` 0.1.0, but it appears in no response, log record or endpoint |
| Deprecation signalling (`Sunset`, `Deprecation`, warnings) | Absent | No such header or message exists in any template or view |

Versioning is therefore **de facto and structural**: the contract a client depends on is the URL map plus the form field names, and both are load-bearing internally as well as externally — templates resolve navigation through `url_for("tasks.list")` and friends, and parsers read specific keys out of `request.form`. Three compatibility properties follow from the code as written:

- **Unknown fields are ignored.** Parsers read named keys only (`form.get("title")` and so on), so a client may append fields without breaking a request — the one genuinely tolerant dimension of this interface (`app/validation.py:476-636`).
- **Renaming a field is a breaking change with no transition path.** There is no version to run alongside, so a field rename breaks every client simultaneously.
- **Adding a route is safe; changing a method is not.** A new rule can be registered without touching existing ones, but moving a save from `POST /tasks` to another path would break both hand-written clients and the templates, which build form actions with `_method='POST'` against the endpoint name (`app/templates/tasks/form.html:72`).

#### 6.3.2.6 Documentation Standards

There is no OpenAPI document, no Swagger UI, no JSON Schema and no generated reference — the repository contains no machine-readable description of the API at all. Documentation is instead **in the code, at the layer that enforces the rule**, and it is unusually complete for an application of this size.

| Artifact | What it pins | Where |
|---|---|---|
| Module docstrings | The contract of every module: 17 of 17 source modules carry one, including the two docstring-only package markers | `app/*.py`, `app/*/*.py`, `seed.py` |
| Function docstrings | 76 of 76 functions documented, in Google style — 86 `Args:`/`Returns:`/`Raises:` blocks across `app/` | `app/` |
| Parser docstrings | The request contract for every endpoint: which keys are read, what each becomes, and which condition produces which message | `app/validation.py:476-691` |
| Message constants | 16 `MSG_*` constants, the exact user-visible sentence for each rule, declared once | `app/validation.py:98-124` |
| Template contract comments | The rendering view, its context variables and their sources, and the ownership split with partials — at the top of every template | `app/templates/**/*.html` |
| Type annotations | `from __future__ import annotations` in 14 of 17 modules; `Form` and `Query` aliases name the two mapping shapes a parser accepts | `app/validation.py:44-46` |
| Executable contract | 225 test functions with 102 parametrizations, 503 collected cases per the delivery record, asserting both halves of every parser answer, every status code and the header behaviour | `tests/`, `Project Guide - edb81910….md:100` |
| External prose | `README.md` is a 17-byte placeholder carrying no installation, configuration or API guidance; the product documentation lives outside the application package | `README.md`, `blitzy/documentation/` |

The consequence for an integrator is direct: **the only authoritative description of a field is the parser that reads it**, and the only authoritative description of a response is the view that produces it. A client author reads `app/validation.py` for the request contract and `app/blueprints/*.py` for the response contract, and the suite confirms that both still hold.


### 6.3.3 Message Processing

Taskboard has **no messaging infrastructure**. There is no broker, no queue, no stream processor, no worker process and no scheduler; all 46 code files were searched for 52 related keywords and every match was unrelated prose (the full sweep is recorded in §6.3.4.1). What the system does have is one deferred-notification idiom, one synchronous batch path and one error-handling chain, and each is fully specified below rather than dismissed.

| Prompt area | Determination | Reason |
|---|---|---|
| Event processing | Not applicable as infrastructure; one notification idiom exists | All work is synchronous inside one request; nothing publishes an event another component subscribes to (§6.3.3.1) |
| Message queue architecture | Not applicable; the closest analogue is a signed cookie carrying flash text | No broker client is installed and no in-process queue is used (§6.3.3.2) |
| Stream processing | Not applicable | Every response is a fully materialised string; no generator, chunked response, SSE or WebSocket exists (§6.3.3.3) |
| Batch processing | Present, operator-triggered and synchronous | `init-db` and `seed-db` rebuild the schema and load the sample dataset in one transaction (§6.3.3.4) |
| Error handling | Present and central to the integration contract | Four handlers, a 200-re-render path, and a CLI translation for an unusable database (§6.3.3.5) |

#### 6.3.3.1 Event Processing Patterns

No domain event is defined, published or consumed anywhere in the checkout. The only event-like abstraction available is `blinker`, which enters the runtime closure solely because Flask imports it at start-up — no signal is connected, emitted or received by any module in `app/` or `seed.py`.

| Pattern | Present | Nearest analogue in Taskboard |
|---|---|---|
| Domain event publication | No | The 302 plus flash, which notifies the acting client and no one else |
| Transactional outbox or messaging table | No | A write is one statement, one commit and one read-back; the schema's four tables carry no message, job or event row (`app/schema.sql:22-89`) |
| Publish/subscribe, fan-out or listener registration | No | `blinker` is installed but unused; no `signal`, `connect` or `send` call exists in application code |
| Webhook or callback delivery | No | No outbound request of any kind is possible (§6.3.4.1) |
| Audit log or event sourcing | No | `created_at` and `updated_at` are the only history any row carries |
| Idempotency keys or de-duplication | No | A `POST` is non-idempotent by construction; the two-phase redirect is what prevents an accidental resubmission |
| Saga, compensation or rollback orchestration | No | Every write is a single statement, so there is no multi-step transaction to compensate |
| Observer of external change | No | No poller, no file watcher, no change-data-capture hook exists |

The event idiom the product does use is **POST-redirect-GET**, and it behaves like a two-request transaction: the write request commits and returns only a `Location`, and the follow-up `GET` re-reads the store and renders the confirmation once. Six producers flash a sentence — `project.view` and the five task writes — and one consumer renders it, so the notification path is exhaustively enumerable (`app/blueprints/project.py:98`, `app/blueprints/tasks.py:384`, `442`, `474`, `512`, `540`).

#### 6.3.3.2 Message Queue Architecture

The only queued message in the system is the flash, and its queue is the **client's cookie jar**. Flask's `flash()` appends a `(category, text)` pair to `session["_flashes"]`; `itsdangerous` signs that session with `SECRET_KEY`; the browser or script stores it; the next request's `get_flashed_messages(with_categories=true)` pops what it returns.

| Queue property | Value in Taskboard | Evidence |
|---|---|---|
| Producer | Six call sites, one per accepted write | `app/blueprints/project.py:98`, `app/blueprints/tasks.py:384`, `442`, `474`, `512`, `540` |
| Broker and storage | The `session` cookie, signed with `SECRET_KEY`, held by the client | `app/config.py:53-59` |
| Consumer | One site: `partials/_flash.html`, included once by `base.html` | `app/templates/partials/_flash.html:26`, `app/templates/base.html` |
| Delivery semantics | At-most-once: reading pops, and a discarded or expired cookie loses the message silently | `app/templates/partials/_flash.html:23-26` |
| Ordering | FIFO, insertion order within the cookie | `app/templates/partials/_flash.html:29` |
| Size ceiling | Werkzeug's `max_cookie_size` default of 4093 bytes; a larger session is truncated at the client or dropped | Werkzeug `sansio/response.py` |
| Durability and acknowledgement | None beyond the cookie's lifetime; the pop *is* the acknowledgement, and the cookie is deleted when the session empties | runtime probe: a rejected post answered with `session=; Expires=Thu, 01 Jan 1970` |
| Retry, dead-letter, delay or priority | None | No such mechanism exists in any file |
| Category routing | `error` renders with `role="alert"`; every other category, including Flask's `message` default, renders with `role="status"` | `app/templates/partials/_flash.html:30-34` |

Because the queue lives on the client, it is not a reliable delivery mechanism and is not treated as one: a script that posts without a cookie jar, or with cookies disabled, still performs every write correctly and simply never receives the confirmation sentence. No in-process queue (`queue`, `threading`, `asyncio`) is used for anything, and no background worker drains one.

**Figure 6.3-4 — Message flow: the flash lifecycle.** The only deferred message path in the system, from write to render.

```mermaid
flowchart LR
    Write["Accepted write<br/>one of six service calls"] --> FlashCall["flash(message, success)"]
    FlashCall --> SessionStore["session['_flashes']<br/>list of category and text pairs"]
    SessionStore -->|"signed with SECRET_KEY"| Cookie["Set-Cookie: session=...<br/>HttpOnly; Path=/; SameSite=Lax"]
    Cookie --> Jar["Client cookie jar"]
    Jar -->|"Cookie header on the next request"| Render["base.html includes partials/_flash.html"]
    Render --> Pop["get_flashed_messages(with_categories=true)<br/>pops what it returns"]
    Pop --> Markup["role=status for success<br/>role=alert for error"]
    Markup --> Empty["Queue empty<br/>deletion cookie once the session is empty"]
    Jar -.->|"cookie discarded or expired"| Lost["Message lost: at-most-once delivery"]
```

**Figure 6.3-5 — Sequence: one flash round trip.** The two-phase shape is what makes a refresh unable to resubmit the write.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant V as View
    participant D as SQLite file
    participant S as Signed session cookie
    C->>V: POST /tasks with form-encoded fields
    V->>D: one statement, one commit, read the row back
    D-->>V: stored task with id
    V->>S: append (success, "Task created.")
    V-->>C: 302 Location /tasks/13 plus Set-Cookie
    C->>V: GET /tasks/13 with the cookie
    V->>D: read task, comments and members
    V->>S: get_flashed_messages pops the pair
    V-->>C: 200 detail page carrying the sentence once
    Note over V,S: The next render finds an empty queue and sends no flash markup
```

#### 6.3.3.3 Stream Processing Design

**No stream processing exists.** Every response body is assembled in full by `render_template` and returned as one string; no view is a generator, and no response uses chunked transfer, server-sent events, long polling or a WebSocket upgrade. The application's only continuous-read property is a storage-level one: the SQLite file stays in WAL mode so a read works from the last committed snapshot while a writer holds the lock (`app/db.py:128-133`, asserted by `tests/test_dashboard.py:712-749`).

| Streaming construct | Present | Alternative used instead |
|---|---|---|
| Generator or iterator response body | No | `render_template` returns a complete string |
| Chunked or progressively rendered HTML | No | The template tree renders once per request |
| Server-sent events, long polling or WebSocket | No | A page reflects a change only when it is next loaded |
| Stream or window aggregation over events | No | Dashboard counts are recomputed per render from the whole table (`app/services/metrics.py`) |
| Incremental or cursor-based read from the store | No | Services materialise a list of frozen dataclasses, or one row |
| Conditional or partial asset delivery | Yes, for the stylesheet only | `ETag` plus `Last-Modified`, answered `304` on match |

The integration consequence is that a client cannot subscribe: to learn that data changed it must re-request a page. There is no push channel, no change feed and no subscription endpoint anywhere in the URL map.

#### 6.3.3.4 Batch Processing Flows

Two operator-triggered commands are the whole of the batch work, and both are synchronous — the command returns only after the transaction has committed or rolled back. Nothing schedules them: there is no cron, no timer, no task queue and no start-up hook that runs them automatically.

| Trigger | Sequence and effect | Idempotency | Failure behaviour |
|---|---|---|---|
| Application start-up | `create_app` → application context → `ensure_schema()` → one `sqlite_master` lookup | Runs only when the `task` table is absent; never destroys existing rows | `sqlite3.Error` is translated to a `ClickException` naming the setting, the path and the fix (`app/__init__.py:168-172`) |
| `flask --app app init-db` | `db.init_db()` → `open_resource("schema.sql")` → `executescript` → `commit` | Safe to repeat: the DDL drops child-first and recreates | Any error propagates; nothing is repaired automatically (`app/db.py:179-193`, `249-254`) |
| `flask --app app seed-db` | `seed_db_command()` → `seed.seed_database(config["DATABASE"])` → rebuild plus sample dataset → one printed summary line | Safe to repeat: the loader drops the four tables first, so a second run leaves the same rows rather than duplicates | Rolled back as a unit; a missing `seed` module becomes a one-line `ClickException` (`app/db.py:257-280`, `seed.py:322-450`) |

The loader is the only genuinely batch-shaped code: 1 project row, 5 members via `executemany`, 12 tasks via `executemany` after a single `SELECT id, email` to key members by their unique email, then 8 comments via `executemany` — all inside one connection context that commits on success and rolls back on error (`seed.py:349-444`). Two guards make a partial load impossible to mistake for a successful one: `_member_id` raises `ValueError` for an email the dataset does not hold, and the task-id read-back raises `RuntimeError` when the row count differs from the dataset (`seed.py:300-319`, `420-427`). Dates are written as offsets from a single `date.today()`, so the four deadline buckets always have matching rows whenever the command runs.

**Figure 6.3-6 — Sequence: the seed-db batch flow.** The one batch path, end to end, including the read-backs that validate it.

```mermaid
sequenceDiagram
    autonumber
    participant O as Operator
    participant F as Flask CLI
    participant C as db.seed_db_command
    participant L as seed.seed_database
    participant Q as SQLite file
    O->>F: flask --app app seed-db
    F->>F: create_app applies ensure_schema inside an application context
    F->>C: invoke the command in that context
    C->>L: seed_database(config DATABASE)
    L->>L: create the parent folder if it is missing
    L->>Q: connect, PRAGMA foreign_keys ON, Row factory, open the transaction
    L->>Q: DROP comment, task, member, project
    L->>Q: executescript app/schema.sql
    L->>Q: INSERT the project row, executemany the five members
    L->>Q: SELECT id, email FROM member
    L->>Q: executemany the twelve tasks
    L->>Q: SELECT id FROM task ORDER BY id and verify the count
    L->>Q: executemany the eight comments
    L->>Q: commit on clean exit
    L-->>C: print "Seeded 1 project, 5 members, 12 tasks, 8 comments."
    C->>C: log the event at INFO, the resolved path at DEBUG
    C-->>O: exit status 0
```

#### 6.3.3.5 Error Handling Strategy

Error handling is split by **where the offending value came from**, and that split is the single most important thing an integrator must understand: a bad field in a data-entry post is a `200` and a form to correct, while a bad value on a control the interface only ever offers from a closed set is a `400`, because it means the request itself is malformed.

| Failure class | Response | Decided at |
|---|---|---|
| A submitted field fails its rule (missing title, 300-character title, unparseable date, deadline before project start) | `200` re-render of the same template with every submitted value and one message per field; nothing written | `app/blueprints/tasks.py:379-381`, `437-439`, `535-537`; `project.py:91-96` |
| A task id does not exist, or lies outside SQLite's signed 64-bit range | `404` before the body is inspected | `app/blueprints/tasks.py:401-404`, `428-430`, `463-464`, `498-499`, `531-533` |
| A filter, status or assignee value is outside its allowed set | `400` whose description names the parameter, e.g. `status: Select a valid status.` | `app/blueprints/tasks.py:122-137`, `466-468`, `501-506` |
| A carried list filter is malformed on a quick action | `400` **before** the write, so a request that gets its return target wrong cannot change a row | `app/blueprints/tasks.py:150-180`, `471`, `509` |
| `GET` or `HEAD` of a write-only task action | `302` to that task's detail page, resolved by rebinding the path against the application's own URL map | `app/__init__.py:63-87`, `197-214` |
| Any other method mismatch | Werkzeug's default `405` with `Allow` — deliberately outside the application shell | runtime probe: `PUT /tasks/1` → 405 |
| Unhandled exception, including a lock held past the 30-second busy timeout | `500` page showing only the exception's code, name and standard description | `app/__init__.py:192-195`, `app/templates/errors/500.html:1-20` |
| Configured `DATABASE` cannot be created, opened or read as SQLite | One `Error:` line naming the setting, the resolved path, the library's reason and the fix; exit status 1 | `app/db.py:221-246`, `app/__init__.py:140-143`, `168-172` |
| Seed dataset inconsistent | `ValueError` for an unknown member email, `RuntimeError` for a row-count mismatch; the transaction rolls back | `seed.py:300-319`, `420-427` |

Three integration properties follow, and each is a decision rather than an accident.

- **Retries do not exist.** No request, statement or command is retried, and there is no backoff. The 500 page deliberately offers no retry control, "because a retry would resend the request that just failed" (`app/templates/errors/500.html:18`). A client may safely resubmit after a `500` caused by a lock timeout, because every write is one statement — the failure left no partial row — but it must do so on its own initiative.
- **No failure discloses internals.** The 500 page renders `error.name`, `error.code` and the standard `error.description` only; the original exception, its `repr` and its `args` are never rendered, and no filesystem path appears at any log level above DEBUG (`app/templates/errors/500.html:4-11`, `app/__init__.py:41-53`).
- **The check order is part of the contract.** On a quick action the sequence is existence → closed-set value → carried filters → write, so `404` wins over `400`, which wins over any state change. A client that receives a `400` from one of the three action endpoints knows nothing was written.

**Figure 6.3-7 — Error handling decision path.** Every terminal outcome available to an inbound request.

```mermaid
flowchart TD
    Start["Request enters the WSGI server"] --> Route{"Path and method match a rule?"}
    Route -->|"unknown path"| N404["404 page inside the shell"]
    Route -->|"wrong method"| WriteOnly{"GET or HEAD of a write-only task action?"}
    WriteOnly -->|"yes"| R302["302 to that task's detail page"]
    WriteOnly -->|"no"| N405["Werkzeug default 405 with Allow"]
    Route -->|"matched a rule"| Kind{"Read rule or write rule?"}
    Kind -->|"write"| IdCheck{"Task id resolves?"}
    IdCheck -->|"no"| N404
    IdCheck -->|"yes"| Parse{"Parser accepted the values?"}
    Parse -->|"no, data-entry post"| Re200["200 re-render with per-field messages, nothing written"]
    Parse -->|"no, closed-set value"| N400["400 page naming the parameter"]
    Parse -->|"yes"| Commit["One statement, one commit, read the row back"]
    Kind -->|"read"| Filters{"Every filter value inside its set?"}
    Filters -->|"no"| N400
    Filters -->|"yes"| Page200["200 page"]
    Commit --> Flash302["302 plus flash sentence"]
    Commit -->|"sqlite3.Error, e.g. the 30 s busy timeout spent"| N500["500 page: code, name and description only"]
    Page200 -->|"unhandled exception"| N500
```


### 6.3.4 External Systems

No external system participates in Taskboard. The four contact points enumerated in §6.3.1 are the whole external surface, and each is a local resource — a port, a file, two environment variables and a command line — rather than a partner service with an SLA. This sub-section states what stands where a third-party integration, a legacy interface, a gateway and a service contract would normally be found.

#### 6.3.4.1 Third-Party Integration Patterns

**No third-party integration pattern is implemented**: no REST or SOAP client, no vendor SDK, no webhook sender or receiver, no OAuth or OIDC relying party, no payment, mail, SMS, push or analytics provider, and no object-store or managed-database client. The absence is established by sweeping all 46 code files rather than by reading the manifests alone.

| Keyword group | Terms searched | Files with a functional match |
|---|---|---|
| Brokers, queues, streams | `celery`, `kafka`, `rabbit`, `amqp`, `redis`, `sqs`, `pubsub`, `websocket`, `broker`, `producer`, `consumer` | 0 (the one `consumer` hit is prose at `app/validation.py:211`) |
| Async, workers, schedulers | `asyncio`, `async def`, `await`, `thread`, `multiprocess`, `worker`, `apscheduler`, `schedule`, `cron` | 0 |
| Network clients and mail | `socket`, `urllib`, `http.client`, `httpx`, `requests`, `smtplib` | 0 (the one `urllib` hit is `urllib.parse` in `tests/test_tasks.py:39`; every `requests` hit is a test constant name) |
| Vendor SDKs | `boto3`, `stripe`, `openai`, `anthropic`, `langchain`, `sendgrid`, `twilio`, `datadog`, `sentry` | 0 |
| Inbound web hardening and edge | `csrf`, `limiter`, `throttle`, `Authorization`, `WWW-Authenticate`, `X-Forwarded`, `proxy`, `gateway`, `nginx`, `gunicorn`, `uvicorn`, `waitress` | 0 |
| Client-side integration | `fetch(`, `XMLHttpRequest`, `EventSource`, `setTimeout`, `setInterval` | 0 (the one `fetch(` hit is a nested helper in `tests/test_project.py:200`) |

**The complete third-party closure.** Seven packages are installed at runtime and all seven are Flask or its own dependency chain; nothing imports them on the application's behalf except Flask itself.

| Package | Version | Role in the integration surface | Reached from application code |
|---|---|---|---|
| Flask | 3.1.3 | The framework: routing, blueprints, sessions, flashing, templating wiring, error handlers | `import flask` in 7 modules |
| Werkzeug | 3.1.9 | WSGI toolkit: the development server, the HTTP exception classes the handlers receive, static file delivery and conditional responses | `werkzeug.exceptions` in `app/__init__.py:32` |
| Jinja2 | 3.1.6 | Template engine with autoescaping applied to every dynamic value | Indirectly, through `render_template` |
| itsdangerous | 2.2.0 | Signs the session cookie that carries flash text | Indirectly, through Flask's session |
| MarkupSafe | 3.0.4 | Escaping machinery behind Jinja autoescaping | Indirectly |
| click | 8.5.0 | The CLI framework behind `init-db`, `seed-db` and the one-line `ClickException` for a bad `DATABASE` | `import click` in `app/db.py:38` |
| blinker | 1.9.0 | Signal support Flask imports at start-up; no signal is connected by this application | Not used |

The browser side is equally closed: the page loads **one same-origin stylesheet** and an **empty `data:` favicon**, so no CDN, font service, image host or script origin is contacted when a page renders (`app/templates/base.html:56-57`). An integrator should read this as a firm boundary: adding any external service would first require an HTTP client in `requirements.txt`, outbound egress from a process that today opens no socket, and an identity model the schema does not have (§3.4.6).

#### 6.3.4.2 Legacy System Interfaces

There is no legacy system to interface with — no mainframe extract, no fixed-width file drop, no SOAP service, no FTP exchange. What the application does have is one **durable, human-inspectable interface on disk**, and it is the only thing an outside tool can meaningfully integrate with: the SQLite database file named by `DATABASE`. The schema is its contract.

| Interface | Contract an outside tool must honour | Consequence of violation |
|---|---|---|
| Reading `project`, `member`, `task`, `comment` | Dates are ISO-8601 `TEXT` (`YYYY-MM-DD`); `deadline` may be `NULL`; `status` is one of `pending`, `in_progress`, `completed`; timestamps are `YYYY-MM-DD HH:MM:SS` in UTC, matching SQLite's `datetime('now')` | Reads degrade rather than fail: an unparseable date renders as an empty string and an unknown status renders as its own stored text (`app/templating.py:19-25`, `181-301`) |
| Writing rows | `CHECK (id = 1)` on `project`, the status enumeration, member `name`/`role` between 1 and 80 characters, the date `GLOB` patterns, `UNIQUE` email, and `PRAGMA foreign_keys = ON` before any write | A `CHECK` or `UNIQUE` violation is rejected by SQLite; without the pragma, `REFERENCES` clauses are not enforced at all, because SQLite defaults the pragma off (`app/db.py:126-128`, `app/schema.sql:22-89`) |
| Maintaining `updated_at` | The application refreshes `updated_at = datetime('now')` on every mutation and leaves `created_at` at the insert (`app/services/tasks.py:112-125`, `app/services/projects.py:73`) | A row written by another tool keeps a stale "last updated" value, which the UI displays verbatim |
| Copying or moving the file | Copy the `.sqlite3` together with any `-wal` and `-shm` sidecars, with the writer stopped | Copying only the main file while WAL holds uncommitted-then-committed pages loses commits |
| Rebuilding | `app/schema.sql` is the single home of the DDL and carries its own child-first drops; `init-db` and `seed-db` both execute it | A schema maintained anywhere else would drift from what `db.ensure_schema` checks for at start-up |

The operator's own interface is the **Flask CLI**, and it carries two obligations worth documenting: the commands must be run from the repository root, because `seed-db` imports the top-level `seed` module and reports `seed.py was not found at the repository root; run this command from there.` when it cannot (`app/db.py:82-84`, `268-276`); and `init-db` and `seed-db` are registered exactly once, by `db.init_app`, because a second registration makes `flask --app app` fail at start-up (`app/__init__.py:20-22`, `app/db.py:283-292`).

#### 6.3.4.3 API Gateway Configuration

**No API gateway, reverse proxy or traffic-management layer is configured**, and no deployment artifact exists that could carry one: the checkout has no `Dockerfile`, compose file, `nginx.conf`, `Procfile`, `wsgi.py`, `Makefile`, `.env` or CI configuration, and `pyproject.toml` declares no build system and no entry points. The only front door is Werkzeug's development server, started by the documented command with an explicit loopback host and port.

| Gateway function | Provided in Taskboard | What actually happens |
|---|---|---|
| TLS termination | No | Plain HTTP; `SESSION_COOKIE_SECURE` is unset and no HSTS header exists, so the session cookie that carries flashes would travel in the clear |
| Host routing or virtual hosting | No | `SERVER_NAME` is `None`, so page URLs are built from the request's `Host`; the shell and the error pages build theirs from the application's own URL map bound to a fixed internal name, which is what lets a request whose `Host` cannot be encoded still receive a rendered page (`app/templating.py:304-330`, `_PATH_ONLY_SERVER_NAME = "localhost"` at `:95`) |
| Path prefix or rewrite | No | `APPLICATION_ROOT` is `/`; each blueprint declares its full path with no `url_prefix` |
| CORS | No | No `Access-Control-*` header is emitted on any response; a cross-origin `fetch` would be refused by the browser |
| Authentication or authorization offload | No | No identity header is read, because no identity model exists (§6.3.2.2, §6.3.2.3) |
| Rate limiting, WAF or bot mitigation | No | §6.3.2.4 records the complete absence |
| Response compression | No | No `Content-Encoding` on any response |
| Request body size ceiling | No | `MAX_CONTENT_LENGTH` is unset, so headers and body size are bounded only by the server's own behaviour |
| Access logging, tracing or metrics | No | Five log records exist in the whole application, none of them per request: two at start-up, one per schema application, two per seed (`app/__init__.py:216-217`, `app/db.py:193`, `279-280`) |
| Health, readiness or liveness probe | No | `/` is the only route a probe can use, and it queries the database on every call |
| Trusted proxy header handling | No | No `ProxyFix` and no `X-Forwarded-*` reading anywhere, so a proxy placed in front would change the scheme and client address invisibly to the application |
| Process supervision, restarts, multiple workers | No | Werkzeug serves one process with `threaded=True`; nothing restarts it, and there is no worker pool (`flask.Flask.run`) |

The compensating control is placement, not configuration: every documented command binds `127.0.0.1`, the server is never exposed on another interface, and that loopback binding is the only access boundary the deployment has (`Project Guide - edb81910….md:290-296`). This is consistent with the risk register's recorded position that every write endpoint is open to anything that can reach the port.

#### 6.3.4.4 External Service Contracts

Stated as contracts, the four contact points have obligations on both sides and a defined failure mode for each.

| Contract | The system promises | The counterpart must | Failure mode |
|---|---|---|---|
| Inbound HTTP | Twelve rules, nine endpoints, `text/html` responses, the five application status codes, a `302` with `Location` after every accepted write | Send `application/x-www-form-urlencoded` bodies using the parser's field names, follow redirects, and carry the `session` cookie to receive the flash sentence | `400` naming the parameter, `404` for an unknown id, `405` with `Allow`, `500` rendering code, name and description only |
| Outbound network | **Nothing** — the process opens no socket to any peer | Nothing; there is no endpoint, credential or allow-list to provision | Not applicable: blocking all egress changes no behaviour |
| SQLite file | One writer at a time, a WAL snapshot for readers, and a bounded wait of 30 seconds for a lock | Not to hold a write transaction across the application's request cycle; to copy the file with its sidecars while stopped | A wait past the timeout surfaces as a `500` page; a lock-free reader still renders (§6.1.2.4) |
| Process environment | Two variables, both defaulted, so an unconfigured start succeeds | To set a real `SECRET_KEY` and an intentional `DATABASE` for any non-local run | An unset `SECRET_KEY` signs flash cookies with a key published in the repository; an unusable `DATABASE` becomes one `Error:` line naming the setting, the path and the fix |
| Operator CLI | `run`, `init-db`, `seed-db`, the last printing a one-line summary | To run from the repository root and to keep the database on a local filesystem | `seed-db` reports the missing module; a bad path is diagnosed rather than traced |

The browser deserves one explicit contract line of its own, because it is the only client the product was designed for: **no JavaScript is required and none exists**. Every control that writes is a form submit, every link is a server-built path, and the single stylesheet is same-origin — so a client that disables scripting, or that is not a browser at all, is a first-class user of this interface, while a client that discards cookies loses only the confirmation text.

**Figure 6.3-8 — External context.** The system's boundary drawn at its four contact points, with no partner service inside it.

```mermaid
flowchart TB
    subgraph Boundary["Taskboard boundary: one process, one file, two environment values"]
        App["Flask application<br/>12 rules, 9 endpoints"]
        DbFile[("SQLite file<br/>database plus -wal and -shm sidecars")]
        EnvVars["Process environment<br/>DATABASE and SECRET_KEY"]
        CliEntry["Flask CLI<br/>run, init-db, seed-db"]
    end
    BrowserClient["Reviewer browser<br/>forms and links only, no JavaScript"]
    ScriptClient["Script or curl<br/>form-encoded HTTP"]
    OperatorShell["Operator shell"]
    Filesystem["Host filesystem<br/>the only durable medium"]
    BrowserClient -->|"HTTP on the loopback port"| App
    ScriptClient -->|"HTTP on the loopback port"| App
    OperatorShell -->|"flask --app app"| CliEntry
    EnvVars -->|"read once at start-up"| App
    CliEntry --> DbFile
    App --> DbFile
    DbFile --> Filesystem
    App -->|"one same-origin stylesheet<br/>and an empty data favicon"| BrowserClient
```


### 6.3.5 Integration Diagram Index

Each diagram the section prompt requires is embedded in the sub-section that describes the mechanism it shows, and this index is the reader's map. Titles are given so a reader can match a figure to its subject without scanning the prose, and no diagram is repeated here.

| Figure | Title | What it establishes | Location |
|---|---|---|---|
| 6.3-1 | Integration flow | Every route an outside client takes into the product and the single route back out, with the configuration read at start-up and the local file as the only store | §6.3.1 |
| 6.3-2 | API architecture | How one inbound request is classified against the twelve rules, and the only three response shapes that follow: 200 render, 400 naming a parameter, and 302 carrying a flash | §6.3.2.1 |
| 6.3-3 | Integration cycle sequence | One full request/response cycle including the rejection branch, from the URL map through the parser to the SQLite file | §6.3.2.1 |
| 6.3-4 | Message flow — flash lifecycle | The only deferred message path in the system: produce, sign, store on the client, pop once, render by category, and the at-most-once loss path | §6.3.3.2 |
| 6.3-5 | Flash round-trip sequence | The POST-redirect-GET transaction that makes a refresh unable to resubmit a write, and the single consumption of the message | §6.3.3.2 |
| 6.3-6 | Seed batch sequence | The whole synchronous batch path, including the drop-and-recreate, both `executemany` loads, the read-back validations and the printed summary | §6.3.3.4 |
| 6.3-7 | Error handling decision path | Every terminal outcome available to an inbound request, from the 404 and 405 edge cases through the parser verdict to the 500 page after a spent lock timeout | §6.3.3.5 |
| 6.3-8 | External context | The four contact points as a boundary, with no partner service inside it and no outbound edge anywhere | §6.3.4.4 |

Two diagrams elsewhere in the specification show the same components from different angles and are referenced rather than repeated: the in-process call graph and scalability view in §6.1.2.6 and §6.1.3.5, and the read, write and bootstrap workflow sequences in §4.4.1 – §4.4.3.


### 6.3.6 External Dependencies

Every external dependency of the integration surface, runtime first. There is no service dependency in this table: each entry is a library, a local resource or a client that the product's own code and documentation require, and the runtime set is closed at seven packages, all of them Flask or Flask's own dependencies.

| Dependency | Version or constraint | Role in the integration contract | Evidence |
|---|---|---|---|
| Python interpreter | `>=3.12` | Hosts the single process; the standard library supplies `sqlite3`, `datetime`, `logging` and `pathlib`, so no separate database driver is installed | `pyproject.toml:5` |
| Flask | `==3.1.3` | Routing, blueprints, request parsing, sessions, flashing, template rendering and error-handler registration — the whole inbound API | `requirements.txt:8`; `import flask` in 7 modules |
| Werkzeug | `==3.1.9` | The WSGI server the documented run command starts, the `HTTPException` classes the four handlers receive, static-file delivery with `ETag`/`304`, and cookie signing internals | `requirements.txt:9`; `app/__init__.py:32` |
| Jinja2 | `==3.1.6` | Renders every HTML response, with autoescaping applied to all dynamic output | `requirements.txt:10` |
| itsdangerous | `==2.2.0` | Signs the `session` cookie that carries the flash message — the only signed artifact in the system | `requirements.txt:11` |
| MarkupSafe | `==3.0.4` | Escaping machinery behind Jinja autoescaping | `requirements.txt:12` |
| click | `==8.5.0` | The CLI framework behind `init-db`, `seed-db` and the one-line `ClickException` that reports an unusable `DATABASE` | `requirements.txt:13`; `app/db.py:38`, `221-246` |
| blinker | `==1.9.0` | Imported by Flask at start-up; no signal is connected, emitted or received by the application | `requirements.txt:14` |
| SQLite engine | `>= 3.24` required by the code; `3.45.1` present at runtime | The store behind every read and write; `INSERT … ON CONFLICT … DO UPDATE` in the project upsert requires 3.24 or later | `app/services/projects.py:67`; runtime `sqlite3.sqlite_version` |
| SQLite database file | `instance/taskboard.sqlite3` by default; any path via `DATABASE` | The only durable medium; four tables, four indexes, WAL journal plus `-wal`/`-shm` sidecars, one writer at a time | `app/config.py:35`, `app/schema.sql:22-89`, `app/db.py:119-133`, `.gitignore` |
| `DATABASE` environment variable | Optional; empty is treated as unset | Selects the store; resolved to an absolute path against the repository root before use | `app/config.py:53-62`, `app/__init__.py:135-139` |
| `SECRET_KEY` environment variable | Optional; falls back to the deliberately fake `dev-only-insecure-secret-key` | Signs the session cookie; a published fallback means flash cookies are forgeable in any unconfigured run | `app/config.py:29-32`, `53-59` |
| Host filesystem | Local, writable, with the database's parent directory creatable | Holds the database and its sidecars; the factory creates the parent folder and fails with one CLI line if it cannot | `app/__init__.py:140-143` |
| HTTP client — browser | Any current browser; no JavaScript required | The designed client: form submits, followed redirects, a cookie jar for flashes, and one same-origin stylesheet | `app/templates/base.html:56-57` |
| HTTP client — script or `curl` | Any client that can post form-encoded bodies | A first-class client: the contract is status codes and HTML, and the delivery record exercises it with `curl` | `Project Guide - edb81910….md:311-328` |
| Operator shell | Repository root as the working directory | Runs `flask --app app run`, `init-db` and `seed-db`; `seed-db` needs the root on `sys.path` to import `seed` | `app/db.py:82-84`, `268-276`; `pyproject.toml:9-11` |

**Test-time dependencies, not part of the integration surface.** `requirements-dev.txt` adds seven packages on top of the runtime set, and none of them is imported by `app/` or `seed.py`: pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0 and Pygments 2.21.0. They exercise the contract through Flask's own test client rather than a separate HTTP library, which is why the suite can assert wire-level behaviour — status codes, `Allow`, `Content-Type`, cookies — without adding a client dependency.

**Dependencies that deliberately do not exist.** No HTTP client (`requests`, `httpx`, `urllib.request`), no broker client, no cache client, no scheduler, no cloud SDK, no database driver, no authentication library, no CORS extension, no rate-limiting extension, no CSRF extension and no observability agent. Any of them would appear in one of the two manifests and in an import line; neither holds one.


### 6.3.7 References

**Application and routing**

- `app/__init__.py` — the single construction site `create_app()`; blueprint registration without `url_prefix` (`:176-178`); the 400/404/500/405 handlers and the redirect of a read of a write-only action (`:182-214`); `_WRITE_ONLY_TASK_ENDPOINTS` (`:58-60`); `_task_id_for_write_action` rebinding the path against the app's own URL map (`:63-87`); the five Jinja globals (`:154-160`); the two start-up log records (`:216-217`); the `ClickException` translation for an unusable `DATABASE` (`:140-143`, `168-172`).
- `app/blueprints/tasks.py` — the nine task endpoints on nine rules with exact methods (`:307`, `353-354`, `388`, `411-412`, `446`, `478`, `516`); the 200-re-render rejection path versus the 400 path (`:122-137`, `150-180`); `url_for`-only redirect targets and the absence of any `next` parameter (`:183-206`); the check order existence → value → carried filters → write.
- `app/blueprints/project.py` — `GET|POST /project` on one rule (`:71`), the first-save-versus-edit path and the flash-and-redirect on acceptance (`:90-103`).
- `app/blueprints/dashboard.py` — `GET /` as the only read-only route with two service calls per render (`:37-55`).
- `app/blueprints/__init__.py` — the one-blueprint-per-module, one-service-call-per-handler convention.

**Request and response contract**

- `app/validation.py` — the parsers that define the request contract (`parse_project_form:476`, `parse_task_form:542`, `parse_comment_form:607`, `parse_task_filters:639`); `FIELD_LIMITS` 120/200/2000/1000 (`:131-147`); `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED` (`:151-167`); the 16 `MSG_*` message constants (`:98-124`); `resolve_member_id` as the shared member-existence rule.
- `app/models.py` — `TASK_STATUSES` and the deadline vocabulary that fixes the closed sets the API accepts (`:32-54`).
- `app/templating.py` — `app_path` and `_PATH_ONLY_SERVER_NAME` (`:95`, `304-330`), which is what lets the shell and error pages render for a request whose `Host` cannot be encoded; `reference_day` (`:152-178`); the four filters and two globals registered in `init_app` (`:333-347`).
- `app/templates/base.html` — the one same-origin stylesheet and empty `data:` favicon (`:56-57`), and navigation built with `app_path`.
- `app/templates/partials/_flash.html` — the single consumer of the flash queue (`:26-38`), its category-to-role mapping and the pop-on-read semantics.
- `app/templates/tasks/form.html`, `app/templates/tasks/detail.html`, `app/templates/partials/_task_table.html`, `app/templates/project.html` — the six forms, all `method="post"` with no `enctype`, which fixes the request encoding at `application/x-www-form-urlencoded` (`form.html:72`, `detail.html:84,87,137`, `_task_table.html:91`, `project.html:84`).
- `app/templates/errors/500.html` — the failure page's deliberate limits: code, name and description only, no traceback, no retry control (`:1-20`).
- `app/static/css/app.css` — the only static asset served, and the class vocabulary every template uses.

**Storage, configuration and batch paths**

- `app/db.py` — `get_db` with `Row`, `PRAGMA foreign_keys`, WAL and `timeout` (`:105-134`); `BUSY_TIMEOUT_SECONDS = 30.0` (`:62`); `close_db` teardown (`:162-176`); `ensure_schema` and `init_db` (`:179-218`); `unusable_database_error` (`:221-246`); the `init-db` and `seed-db` commands (`:249-280`); `init_app`'s single registration (`:283-292`).
- `app/schema.sql` — the four tables, four indexes, `CHECK (id = 1)`, the closed status set, the date `GLOB` patterns, `UNIQUE` email and `ON DELETE CASCADE` (`:22-89`) that constitute the on-disk contract.
- `app/config.py` — `DEV_SECRET_KEY` and `DEFAULT_DATABASE` (`:29-35`); the five-key mapping with the two environment variables and the session cookie flags (`:53-59`); `resolve_database_path` (`:65-95`).
- `app/services/projects.py` — the upsert's SQLite 3.24 requirement (`:67`) and the `updated_at` refresh (`:73`).
- `app/services/tasks.py` — `updated_at` refreshed on every mutation and `created_at` left at the insert (`:112-125`).
- `app/services/metrics.py`, `app/services/comments.py`, `app/services/members.py` — the per-render aggregate, the pre-insert existence probe and the read-only member directory behind the endpoints.
- `seed.py` — `seed_database` (`:322-450`): the drop-and-recreate, both `executemany` loads, the email-keyed member read-back, the task-id count check, the single transaction and the printed summary; `_member_id`'s `ValueError` (`:300-319`).

**Manifests, tests and project documentation**

- `requirements.txt` — the seven exact runtime pins that establish the absence of any client, broker, driver or agent.
- `requirements-dev.txt` — the seven test-time pins and the documented suite command.
- `pyproject.toml` — `taskboard` 0.1.0, `requires-python >=3.12`, the pytest and coverage configuration, and the absence of a build system or entry point.
- `.gitignore` — the exclusion of `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars, documenting that the database file is disposable.
- `README.md` — a 17-byte placeholder carrying no installation, configuration or API guidance.
- `tests/test_tasks.py` — the HTTP-semantics assertions for HEAD, method mismatch and the 400/404 paths; also the `urllib.parse` import that accounts for the only `urllib` hit in a keyword sweep.
- `tests/test_dashboard.py` — the read-through-a-write-lock assertion (`:712-749`) that establishes WAL's contribution to concurrent reads.
- `tests/test_project.py` — the only `fetch(` occurrence in the tree, a nested helper in an assertion (`:200`).
- `tests/conftest.py` — the isolated application and temporary database fixture every HTTP assertion runs against.
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the recorded absence of external integrations (`:125`), the loopback-only run commands (`:290-296`), the `curl`-driven verification of the same wire contract (`:311-328`) and the 503-case suite result (`:100`).
- `blitzy/documentation/` — the delivery documentation set, which supplies the runtime surface and run commands this section cites.
- `tests/` — the nine-file suite whose 225 test functions pin the contract described here.

**Inspected library sources**

- Werkzeug `sansio/response.py` — `max_cookie_size = 4093`, the ceiling on the flash queue's storage.
- Flask `app.py` — `Flask.run` applying `options.setdefault("threaded", True)`, which establishes that the documented run command serves one process with a thread per request.
- Python standard library `sqlite3`, SQLite `3.45.1` at runtime — the engine behind the file contract.

No external web source was consulted; every statement in this section rests on the repository files above or on the installed library sources named.


## 6.4 Security Architecture

### 6.4.1 Security Posture and Applicability Determination

**Determination.** Detailed Security Architecture is not applicable for this system. Taskboard holds no accounts, issues no credentials, enforces no permissions, encrypts nothing and writes no audit record. There is no user table in `app/schema.sql`, no login route among the twelve URL rules, no privilege check on any of the six write paths, and no cryptographic library in the seven-package runtime closure. A specification that described identity providers, role hierarchies, key-management services, token lifecycles or compliance attestations here would describe software that does not exist in this checkout.

The determination is structural rather than an omission, and the repository states it in its own voice. The delivery record classifies the position as an accepted risk: "There is no authentication and no CSRF token by design, so every write endpoint is open to anyone who can reach the port" (`blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md:204`). The product identifies itself as "a local, single-project task manager used to exercise the interface" (`app/templates/base.html:75`) and as "reachable only from loopback" (`app/templates/project.html:47`).

**What stands in its place.** The application does implement security controls, and they are specific, code-level and pinned by tests rather than assumed. Six are load-bearing, and each is documented in the sub-sections that follow:

| Control | Implementation | Where |
|---|---|---|
| Output escaping | Jinja autoescaping on every `.html` template; no `\|safe`, no `Markup(`, no `autoescape=` override anywhere | `requirements.txt:10`, `app/templates/*` |
| SQL injection prevention | Every statement is static module-level text with submitted values bound as parameters; no user string reaches SQL as text | `app/services/*.py` |
| Input validation | Closed-set membership checks, exact-shape date parsing, length bounds 120/200/2000/1000, NUL removal | `app/validation.py` |
| Session integrity | `itsdangerous` HMAC signature over the flash cookie; `HttpOnly` and `SameSite=Lax` set | `app/config.py:56-57` |
| Disclosure control | Error pages render code, name and standard description only; no filesystem path at any log level above DEBUG | `app/templates/errors/500.html`, `app/__init__.py:41-53` |
| Deployment placement | Loopback binding is the only access boundary the system has | `Project Guide - edb81910….md:290-296` |

**The consequence for a reader.** Access control in Taskboard is not a property of the code; it is a property of where the process runs. The compensating control is expressed as network placement and nothing else, so any deployment beyond a single loopback-bound reviewer is new scope rather than unfinished work.

#### 6.4.1.1 Applicability Determination by Security Area

Every area this section's prompt enumerates is answered below, and each answer is a documented absence with the evidence that establishes it rather than a deferred placeholder.

| Security area | Determination | Establishing evidence |
|---|---|---|
| Identity management, MFA, password policy | Not applicable — no identity model, no credential store, no password field in any table | `app/schema.sql` (four tables: `project`, `member`, `task`, `comment`); whole-tree keyword sweep |
| RBAC and permission management | Not applicable — no role, scope, ownership or tenancy check on any route; `member.role` is a job title for display | `app/schema.sql:46-52`, `app/services/members.py` |
| Session and token handling | Applicable and minimal — one signed cookie carrying flash text only | `app/config.py:53-59`, `app/templates/partials/_flash.html` |
| Audit logging | Not applicable — five log records exist in the whole application, none of them per request | `app/__init__.py:216-217`, `app/db.py:193`, `app/db.py:279-280` |
| Encryption and key management | Partially applicable — one signing key, no encryption at rest or in transit | `app/config.py:29-32`, `requirements.txt` |
| Input validation and output encoding | Applicable and detailed — the substantive security engineering in this codebase | `app/validation.py`, `app/templates/*` |
| Compliance controls | Not applicable beyond safeguarding the one personal-data column the schema holds | `app/schema.sql:50`, `seed.py:60-81` |

#### 6.4.1.2 Trust Boundary and Threat Model

The system has exactly one trust boundary, and it is the network interface. Everything inside it is trusted absolutely; everything outside it cannot reach the system at all.

| Element | Taskboard's position | Evidence |
|---|---|---|
| Trust boundary | The loopback interface. A request that arrives on `127.0.0.1` is treated as fully authorized | `Project Guide - edb81910….md:296` |
| Authenticated subject | None. No request carries or establishes an identity | `app/blueprints/*.py`; no `before_request` hook is registered |
| Protected assets | The four tables — project text, task text, comment text, and the `member` rows carrying a name, a job title and an email address | `app/schema.sql:22-82` |
| Adversary in scope | None inside the boundary; the deployment assumption excludes every other actor | `Project Guide - edb81910….md:204` |

Because the boundary is placement rather than code, the threat model reduces to a single statement: **anything that can reach the port can read and modify every record**, and the only defenses that remain meaningful are the ones that protect the process from malformed input and the reviewer from injected content. Those two — input validation and output escaping — are the security architecture this system actually has, and `app/validation.py` and the template tree are where they live.

Two secondary exposures are worth naming because they are reachable from inside the boundary and are recorded as accepted:

- **The signing key has a published fallback.** `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` is committed to the repository (`app/config.py:32`), so two instances started without `SECRET_KEY` accept each other's flash cookies. The consequence is message spoofing, not access — the cookie carries no subject (`app/config.py:12-13`).
- **The database file is unencrypted.** Anyone with read access to the host filesystem reads every row directly, which is a property of a file-backed store rather than a defect in the application.

#### 6.4.1.3 Security Principles in Force

Four principles shape the code that does exist, and each is enforced by structure rather than by convention.

- **Escape by default.** Jinja applies autoescaping to every `.html` template, and the application never overrides it: a grep across `app/` for `|safe`, `Markup(` and `autoescape=` returns no match. `app/templates/base.html:32-36` records the reasoning — every value rendered is either a literal or a `url_for`-built path, so there is "nothing here to escape and no filter or conversion that could bypass the autoescaping Jinja applies".
- **Parameterize everything.** The five service modules hold SQL as static module text (`_TASK_SELECT`, `_COMMENT_SELECT`, `_UPSERT_PROJECT_SQL`) with each submitted value bound; the only strings concatenated into a statement are fixed clause fragments and `AND`/`WHERE`/`ORDER BY` glue (`app/services/*.py`).
- **Fail closed on a closed set.** The three statuses, the three deadline buckets, the assignee spelling and the ten-character date shape are all membership tests. A value outside the set is a `400` on a quick action and a field message on a form; the write is never attempted (`app/validation.py:196-242`, `app/blueprints/tasks.py:122-137`).
- **Disclose nothing on failure.** The 500 page shows the exception's code, name and standard description only — never its message, `repr`, `args` or a traceback — and every log record that carries a filesystem path is written at DEBUG alone (`app/templates/errors/500.html:4-11`, `app/__init__.py:41-53`).

### 6.4.2 Authentication Framework

**There is no authentication framework.** No request establishes a subject, no endpoint issues a credential, and the application never emits `401`. `abort()` is called with `400` and `404` only, and the errors directory holds pages for `400`, `404` and `500` — none for an authentication challenge (`app/blueprints/tasks.py:132`, `app/templates/errors/`). What the system does have is one signed cookie that carries a user-facing message, and this sub-section specifies it precisely, because a reader who mistakes that cookie for a session in the identity sense would draw the wrong conclusion about the whole architecture.

| Authentication mechanism | Present | Establishing evidence |
|---|---|---|
| Login form, logout route, credential store | Absent — no route establishes identity; the four tables hold no account, password or hash column | `app/blueprints/*.py`, `app/schema.sql` |
| `Authorization` header read, API key, bearer token, HMAC signature | Absent — no header other than `Host` and `Cookie` is consulted; no identity field exists anywhere | whole-tree keyword sweep |
| OAuth, OIDC, SAML, identity provider redirect | Absent — every redirect target is built by `url_for`; no external URL is ever constructed | `app/blueprints/tasks.py:183-206` |
| Session as an identity | Absent — the cookie's payload is `_flashes` alone and nothing reads it back as a subject | `app/templates/partials/_flash.html:26-38` |
| `401` response, `WWW-Authenticate` header | Absent — never raised, never sent | `app/__init__.py:182-195` |

#### 6.4.2.1 Identity Management

The application has no identity provider, no directory integration and no local account store. The `member` table is the closest construct, and it is not an identity: it is a directory of people that work is attributed to, with no way to act.

| `member` column | Type and constraint | Role in the system |
|---|---|---|
| `id` | `INTEGER PRIMARY KEY` | Referenced by `task.assignee_id` and `comment.author_id` |
| `name`, `role` | `TEXT NOT NULL CHECK (length(...) BETWEEN 1 AND 80)` | Display only; `role` is a job title such as "Frontend Engineer" |
| `email` | `TEXT NOT NULL UNIQUE` | The unique key the sample dataset names a member by; never rendered |

Two facts make the distinction concrete. First, **comment attribution is client-asserted**: `parse_comment_form` resolves the posted `author_id` against the member table and stores it, so any caller can post a comment in any team member's name — the only failure mode is a `400` for a member who does not exist (`app/validation.py:454-474`, `app/services/comments.py`). Second, **members cannot be created through the interface at all**: `app/services/members.py` exposes `list_members` and `get_member` and nothing else, so the five rows arrive only from `seed.py` (`app/services/members.py`; `seed.py:343-383`).

There is therefore no identity lifecycle to specify — no provisioning, no deprovisioning, no credential rotation, no directory sync.

#### 6.4.2.2 Multi-Factor Authentication

**Not applicable.** Multi-factor authentication requires a first factor to strengthen, and no first factor exists: there is no password, no certificate, no hardware token and no one-time code anywhere in the checkout. No TOTP, WebAuthn, SMS or push mechanism is installed — the seven runtime packages are Flask, Werkzeug, Jinja2, itsdangerous, MarkupSafe, click and blinker, and none of them provides one (`requirements.txt:8-14`).

#### 6.4.2.3 Session Management

Session management exists, but only as a transport for one-shot messages between a redirect and the page it lands on. Flask's session is a client-side cookie signed with `SECRET_KEY`; the application sets two flags on it and leaves everything else at framework defaults.

| Session attribute | Value | Evidence |
|---|---|---|
| Cookie name and lifetime | Flask's `session`; a browser-session cookie, since no `PERMANENT_SESSION_LIFETIME` and no `session.permanent` is ever set | `app/config.py:53-59` (five keys only) |
| `HttpOnly` | `True` — script cannot read it | `app/config.py:57` |
| `SameSite` | `"Lax"` — not sent on a cross-site POST | `app/config.py:56` |
| `Secure` | **Unset** — the cookie would travel over plain HTTP, which is all the server speaks | `app/config.py:53-59`; no such key exists |
| Payload | `_flashes`: a list of `(category, text)` pairs, nothing else | `app/templates/partials/_flash.html:26-38` |

The session is written by six producers, one per accepted write, and read by one consumer: `flash()` appends the pair, the next request's `get_flashed_messages(with_categories=true)` pops it, and the cookie is deleted once the session is empty (`app/blueprints/tasks.py:384, 442, 474, 512, 540`; `app/blueprints/project.py:98`; `app/templates/partials/_flash.html`). Delivery is at-most-once and best-effort by construction: a client that discards cookies performs every write correctly and simply never sees the confirmation sentence.

Because no identity lives in the session, **there is no session fixation, hijacking or privilege-escalation surface to defend**: taking the cookie grants a reader the ability to see a pending confirmation message and nothing else. No session store, no server-side registry, no idle timeout and no concurrent-session limit exists — nor is there anything for them to protect.

#### 6.4.2.4 Token Handling

**No authentication token exists.** There is no bearer token, no JWT, no API key, no refresh flow, no callback exchange and no token endpoint. The word "token" appears in the checkout only in two unrelated senses: the CSS custom properties that form the stylesheet's design vocabulary (`app/static/css/app.css:8-26`) and a comment recording that the project form deliberately omits an anti-forgery token (`app/templates/project.html:46`).

The single signed artifact in the system is the session cookie, and its handling is short enough to state completely:

- **Signing algorithm and key.** `itsdangerous` signs the cookie with `app.config["SECRET_KEY"]`, which is read from the environment at construction and falls back to `DEV_SECRET_KEY` when unset (`requirements.txt:11`; `app/config.py:53-62`).
- **Verification.** Flask verifies the signature on every request before the payload is read. A failed verification discards the session silently — no error page, no `400`, no log record.
- **Rotation and expiry.** None. The key is read once per application construction, and nothing rotates it. Rotating `SECRET_KEY` invalidates outstanding flash messages, which the recovery table records as a no-loss event because the cookie carries no data (`§5.4.6`).
- **Transmission.** Plain HTTP over loopback, with no `Secure` flag, so the cookie is exposed to anything able to observe the loopback interface.

#### 6.4.2.5 Password Policies

**Not applicable.** No password is stored, submitted, validated, hashed or reset anywhere in the application.

| Password control | Present | Reason it cannot exist |
|---|---|---|
| Complexity, length, history, expiry rules | Absent | No password field exists in any table or form |
| Hashing algorithm and work factor | Absent | No `hashlib`, `bcrypt`, `argon2` or `crypt` import, and no such package in the runtime closure |
| Reset, recovery, lockout, throttling | Absent | No account to reset and no identity to lock |
| Breach-list or reuse checking | Absent | Not applicable without a credential |

The closest analogue to a secret in the whole system is `SECRET_KEY`, and its handling is specified in §6.4.4.2.

**Figure 6.4-1 — Authentication flow: no subject is established.** The solid path is every request the product serves. The dashed path is the only signature verification the process performs, and it authenticates a message rather than a principal.

```mermaid
flowchart TD
    Req["Inbound HTTP request<br/>12 rules, 9 endpoints"] --> Hdr{"Does the request carry<br/>an identity credential?"}
    Hdr -->|"no Authorization header is read<br/>no token, key or certificate"| NoSubject["No principal established<br/>request proceeds unauthenticated"]
    Hdr -->|"a session cookie may be present"| Verify["itsdangerous verifies the signature<br/>against app.config SECRET_KEY"]
    Verify -->|"signature invalid"| Discard["Session discarded silently<br/>no error page, no log record"]
    Verify -->|"signature valid"| Payload["Payload read: _flashes only<br/>category and text pairs"]
    Discard --> NoSubject
    Payload --> Consumer["partials/_flash.html renders it once<br/>role=status or role=alert"]
    NoSubject --> Dispatch["Dispatched to the view<br/>with no identity attached"]
    Consumer --> Dispatch
    Dispatch --> Write["Any write path may run<br/>no permission is consulted"]
    Dispatch --> Read["Any read path may run<br/>every record is visible"]
    Write --> Ok["200 re-render or 302 plus flash"]
    Read --> Ok
    NoSubject -->|"no 401 path exists"| Note["Authorization is placement:<br/>the loopback interface is the boundary"]
```

### 6.4.3 Authorization System

**There is no authorization system.** No role, permission, scope, ownership or tenancy check exists on any route, and the application never raises `403`. Every one of the six write endpoints accepts any request that reaches it, and the `member.role` column that a reader might mistake for a role never gates an action — it is descriptive text bounded to eighty characters by the schema and consumed for display only (`app/schema.sql:46-52`; `app/services/members.py`).

| Write endpoint | Authorization enforced | What the data model could express |
|---|---|---|
| `POST /tasks` (`tasks.create`) | None — any caller may create a task | Membership of the project, which is not a modelled concept |
| `POST /tasks/<id>` (`tasks.edit`) | None — any caller may rewrite title, description, assignee, status and deadline | Task ownership; `assignee_id` is a value, not a subject |
| `POST /tasks/<id>/status` | None — the only check is that the value is one of three statuses | A per-role transition rule; none is defined |
| `POST /tasks/<id>/assign` | None — any existing member, or empty to unassign | That the target member exists; enforced as a data rule |
| `POST /tasks/<id>/comments` | None — the author is a posted field | Nothing: the request chooses whose name appears |
| `POST /project` (`project.view`) | None — any caller may rewrite the single project record | An owner contributor distinction the schema has no room for |

#### 6.4.3.1 Role-Based Access Control

**No RBAC exists.** The schema declares four tables and no join table between people and privileges; `app/schema.sql` contains no `role_permission`, `grant`, `scope` or `membership` construct. The single column named `role` is a `TEXT` field bounded 1–80 that holds a job title — the seed dataset populates it with "Product Owner", "Frontend Engineer", "Backend Engineer", "Designer" and "QA Engineer" (`seed.py:60-81`).

| RBAC construct | Present | Evidence |
|---|---|---|
| Role definition and role-to-permission mapping | Absent | `app/schema.sql` — four tables, no privilege model |
| Role assignment to a subject | Absent | `member.role` is free text asserted by the dataset, not assigned |
| Role evaluation at a route | Absent | No decorator, no `before_request` hook, no guard call in `app/blueprints/*.py` |
| Anonymous-versus-authenticated distinction | Absent | No authentication exists to distinguish it (§6.4.2) |

RBAC is not a gap a configuration change would close: there is no subject to attach a role to, so introducing one requires an identity model in the schema first, and that is a stack change rather than a setting.

#### 6.4.3.2 Permission Management

No permission is defined, granted, revoked, delegated or inspected anywhere in the checkout. There is no administration screen — the interface exposes no member form and no user management route — and the only operator-facing surface is the Flask CLI, with `init-db` and `seed-db` (`app/db.py:249-292`). Permission management is therefore absent at every layer: storage, evaluation and administration.

What the interface does offer, and what a reader should not confuse with permission management, is **capability exposure**: the task detail page renders a status select, an assign select and an add-comment form, so the interface offers certain actions on that screen. That is presentation, not enforcement — posting directly to any of the nine endpoints from a script bypasses the screens entirely, and the suite proves this by driving every route through the test client.

#### 6.4.3.3 Resource Authorization

Resource-level authorization is absent, and the one resource check that does occur answers a different question.

| Resource concern | Behaviour | Evidence |
|---|---|---|
| Can a caller read a task they were not assigned? | Yes — every task in the single project is visible to every caller | `app/services/tasks.py` `_TASK_SELECT` applies no subject filter |
| Can a caller modify a task they were not assigned? | Yes — `update_task`, `set_status` and `set_assignee` bind the task id and no actor | `app/services/tasks.py:112-125`, `348-389` |
| Can a caller read another project's data? | Not applicable — `CHECK (id = 1)` makes exactly one project row exist | `app/schema.sql:23` |
| Does a missing or out-of-range id distinguish "absent" from "forbidden"? | No — both are `404`, decided before the posted value is read | `app/blueprints/tasks.py:39-40`, `401-404` |

The `404` is an **existence** check, not an authorization decision, and the distinction matters: it tells a caller whether a task id names a row, and it discloses nothing about who may act on it because the answer is the same for everyone. Task ids are validated against SQLite's signed 64-bit range before binding, because an out-of-range value would raise `OverflowError` instead of matching no row (`app/db.py:137-159`, `app/validation.py:183-188`).

#### 6.4.3.4 Policy Enforcement Points

The rules that do get enforced are **data rules**, and they are enforced at four layers in a fixed order. This ladder is the closest thing the system has to a policy enforcement architecture, and it is worth reading precisely because it is what actually constrains a request.

| Layer | What it enforces | Where |
|---|---|---|
| 1 — HTTP method and route | Which operations are reachable at all; `GET`/`HEAD` of a write-only action is redirected rather than executed | `app/__init__.py:58-60`, `197-214` |
| 2 — Parser (closed sets and bounds) | Status and deadline membership, exact `YYYY-MM-DD` date shape, ASCII-only member ids capped at 19 digits, length limits 120/200/2000/1000, NUL removal | `app/validation.py:132-135`, `174`, `196-276` |
| 3 — Service (existence and type) | Task and member existence, and integer range before any bind | `app/db.py:137-159`; `app/services/*.py` |
| 4 — Schema (last word) | `CHECK (id = 1)`, the status enumeration, date `GLOB` patterns, member name and role bounds, `UNIQUE` email, foreign keys under `PRAGMA foreign_keys = ON` | `app/schema.sql:22-89`; `app/db.py:126-128` |

Two properties of this ladder are deliberate and testable. **The order is part of the contract**: on a quick action the sequence is existence → closed-set value → carried filters → write, so `404` wins over `400`, which wins over any state change, and a request carrying a malformed return filter cannot alter a row (`app/blueprints/tasks.py:150-180`, `471`, `509`). **Validation fails closed on a closed set**: `list_tasks` raises `ValueError` on an unknown deadline bucket rather than silently returning every row (`app/services/tasks.py`).

Two enforcement points that a hardened system would have are absent, and both are reachable from inside the boundary:

- **No CSRF token on any of the six forms.** With no identity there is no session to forge a request for, and the repository states the reasoning explicitly (`app/templates/project.html:45-48`). The `SameSite=Lax` flag is the only cross-site mitigation, and it prevents a third-party page from submitting a form with the cookie attached.
- **No request body size ceiling.** `MAX_CONTENT_LENGTH` is unset, so the whole body is read before any field bound applies; a 300-character title is rejected at 200 only after it has been parsed (`app/config.py:53-59`).

#### 6.4.3.5 Audit Logging

**No audit logging exists.** The application writes five log records in its entire lifetime, and not one of them describes a request or a write outcome.

| Record | Level | Content | Site |
|---|---|---|---|
| Application ready | INFO | Event name only; carries no filesystem path | `app/__init__.py:216` |
| Resolved database path | DEBUG | `Serving database at %s` | `app/__init__.py:217` |
| Schema applied | INFO | The package resource path of `schema.sql` | `app/db.py:193` |
| Sample dataset seeded | INFO | Event name only | `app/db.py:279` |
| Seed target path | DEBUG | `Seeded the sample dataset into %s` | `app/db.py:280` |

There is no audit table, no `created_by` or `updated_by` column, no request log, no correlation id and no log shipping. The only history any row carries is `created_at` and `updated_at`, both written by SQLite's `datetime('now')` in UTC (`app/schema.sql:34-35`, `70-71`, `81`). Those timestamps establish **when** a row changed and never **who** changed it — and in a system with no subjects, "who" is not a question the data model can answer.

The one request-scoped trace that exists is Werkzeug's own access log, printed by the development server started with `flask --app app run`. It is produced by the server rather than the application, so it is absent under any other WSGI server, is not correlated with application records, and is not retained anywhere (`§5.4.2`). An auditor examining this system would find no evidence trail of a modification, which is consistent with a single-operator local tool and is recorded as an accepted position (`Project Guide - edb81910….md:204`).

**Figure 6.4-2 — Authorization enforcement flow.** Every gate a write must pass. None of them asks who the caller is; each asks whether the value is well formed and whether the row exists.

```mermaid
flowchart TD
    Start["POST arrives on the loopback interface"] --> Route{"Does the path and method<br/>match a write rule?"}
    Route -->|"no"| M405["405: Werkzeug default page<br/>or a 302 for a GET of a write-only action"]
    Route -->|"yes, a write rule"| Exists{"Does the task id name a row?<br/>integer range check, then SELECT"}
    Exists -->|"no, or out of 64-bit range"| N404["404 decided before the body is read"]
    Exists -->|"yes"| Shape{"Is the posted value inside<br/>its closed set and bounds?"}
    Shape -->|"no on a form post"| Re200["200 re-render with a field message<br/>nothing written"]
    Shape -->|"no on a quick action"| N400["400 naming the parameter<br/>nothing written"]
    Shape -->|"yes"| Carried{"Are carried list filters<br/>well formed?"}
    Carried -->|"no"| N400b["400 before any write"]
    Carried -->|"yes"| Schema{"Do schema constraints hold?<br/>CHECK, UNIQUE, foreign keys"}
    Schema -->|"no"| Err500["Failure surfaces as a 500 page<br/>the single statement rolled back"]
    Schema -->|"yes"| Write["One statement, one commit, read the row back"]
    Write --> Flash302["302 plus a flash sentence"]
    Style["No gate inspects a principal:<br/>there is no principal to inspect"] -.-> Carried
```

#### 6.4.3.6 Authorization Control Matrix

The matrix below states, per capability, which control actually constrains it. "Validation" means the closed-set and bounds checks in `app/validation.py`; "schema" means the DDL constraints in `app/schema.sql`.

| Capability | Access control | Constraining rule | Audit record |
|---|---|---|---|
| Read any page or record | None | Row existence only (`404` otherwise) | None |
| Create or edit a task | None | Validation plus schema `CHECK` on status and dates | `updated_at` timestamp only |
| Change status or assignee | None | Closed-set membership, member existence | `updated_at` timestamp only |
| Post a comment | None | Author existence, body bound of 1000 | `created_at` timestamp only |
| Rewrite the project record | None | `CHECK (id = 1)`, date shape and ordering rules | `updated_at` timestamp only |
| Rebuild the database | None | Operator access to the CLI and the filesystem | None |

### 6.4.4 Data Protection

Data protection in Taskboard is limited to what a loopback-bound, single-operator tool needs: the data is escaped on the way to the browser, the one personal-data column is never rendered, and failure output is sanitised. Nothing is encrypted. This sub-section states each protection that exists, each that does not, and the evidence for both.

#### 6.4.4.1 Encryption Standards

**No encryption is applied to data at rest or in transit.** A grep of `app/` and `seed.py` for `hashlib`, `hmac`, `encrypt`, `decrypt`, `cipher`, `base64`, `ssl`, `secrets.`, `cryptography`, `bcrypt`, `argon`, `scrypt`, `pbkdf2` and `sign(` returns no cryptographic call in any application module, and neither requirements file names a cryptography package.

| Data state | Protection | Evidence |
|---|---|---|
| At rest — the SQLite file | None. Pages are written as plaintext; anyone with filesystem read access reads every row with any SQLite client | `app/db.py:105-134`; no `PRAGMA` sets encryption |
| In transit — HTTP | None. The Werkzeug development server speaks plain HTTP; no TLS terminator, no certificate, no `ssl_context` | `Project Guide - edb81910….md:290-296` |
| In transit — the session cookie | Integrity only: an HMAC signature over the payload, which detects tampering without concealing content | `requirements.txt:11`, `app/config.py:12-13` |
| Credentials and passwords | Not applicable — nothing of the kind is stored, so no hashing exists | `app/schema.sql` |
| Backups and copies | None. A filesystem copy taken while the process is stopped is the only snapshot, and it is unencrypted | `.gitignore`; `§5.4.6` |

The **only** cryptographic property in the system is signing, and the application never performs it directly: Flask's session interface calls `itsdangerous` to sign and verify the cookie with `SECRET_KEY`. Confidentiality of the cookie's contents is not attempted — the payload is a flash sentence, and Flask's default session is signed rather than encrypted, so the text is readable by the client that already receives it.

#### 6.4.4.2 Key Management

Key management is a single value with a single source and a committed fallback. It is worth documenting in full because it is the only secret the system has.

| Key property | Taskboard's handling | Evidence |
|---|---|---|
| Keys in the system | One: `SECRET_KEY`, used only to sign the flash cookie | `app/config.py:12-13` |
| Source and precedence | `os.environ.get("SECRET_KEY")`, else `DEV_SECRET_KEY`; a caller's `test_config` overrides both | `app/config.py:53-62` |
| Fallback value | `"dev-only-insecure-secret-key"` — committed, visibly fake, documented as never to be mistaken for a real secret | `app/config.py:29-32` |
| Storage of a real key | Environment variable only; `.env` and `.env.*` are excluded from version control, and no real key is committed | `.gitignore`; `app/config.py:29-31` |
| Rotation, escrow, KMS, HSM | None. The key is read once per application construction and never rotated; no key service is contacted | `app/__init__.py:120-121` |
| Blast radius of compromise | Spoofing or suppression of a confirmation message. The cookie grants no access, so there is no privilege to escalate | `app/config.py:12-13` |

The fallback is a deliberate, documented trade-off: it lets a fresh checkout start with no configuration at all, at the cost that two instances started without `SECRET_KEY` accept each other's cookies. The delivery record classifies this as Medium severity, Medium likelihood: "Set `SECRET_KEY` explicitly for anything beyond a local run; the cookie carries flash text only" (`Project Guide - edb81910….md:203`).

#### 6.4.4.3 Data Masking and Disclosure Rules

The schema stores one class of personal data — a team member's name, job title and email address — and the application's masking rule is that the email never reaches the browser. Only `member.name` is rendered, in the three assignee selects and the filter bar.

| Data class | Stored in | Exposed to the client | Rule in force |
|---|---|---|---|
| Member name and job title | `member.name`, `member.role` | Name yes, job title no | Rendered only as a select option label |
| Member email address | `member.email` (`NOT NULL UNIQUE`) | **Never.** `Member.email` is loaded by the service layer and no template reads it | `app/models.py:95-113`; `app/templates/**` render `member.name` only |
| Project and task text | `project.*`, `task.title`, `task.description` | Yes, escaped | Autoescaped on output, stored verbatim |
| Comment text | `comment.body` | Yes, escaped | Autoescaped on output, stored verbatim |
| Schema and failure internals | — | No | 500 page shows code, name and description only; paths appear at DEBUG alone |

Three further disclosure rules are enforced in code and pinned by tests:

- **Content is escaped on output, not rewritten on input.** A posted `<script>alert(1)</script>` is stored exactly as typed and rendered as `&lt;script&gt;alert(1)&lt;/script&gt;`; the suite asserts both halves of that pair, which is the evidence that escaping happens on the way out (`tests/test_tasks.py:1285-1297`, `tests/test_comments.py:772-800`, `tests/test_project.py:638`).
- **The seed data is synthetic.** All five member addresses use the reserved `example.com` domain (`amina.haddad@example.com`, `daniel.rivera@example.com`, `priya.nair@example.com`, `marcus.bell@example.com`, `sofia.lindqvist@example.com`), so no real personal data exists in the repository or in a seeded database (`seed.py:60-81`).
- **No failure discloses internals.** The 500 page renders `error.name`, `error.code` and the standard `error.description` only — never the exception message, `repr`, `args` or a traceback — and the startup records split event from path so a default run logs no filesystem path (`app/templates/errors/500.html:4-11`, `app/__init__.py:41-53`).

#### 6.4.4.4 Secure Communication

The communication channel is plain HTTP on the loopback interface, and that placement is the whole of the transport security posture.

| Transport control | Present | Consequence |
|---|---|---|
| TLS termination or HTTPS redirect | Absent | The channel is unencrypted; safe only because it does not leave the host |
| `Strict-Transport-Security` | Absent | No transport-security policy is advertised — meaningful only over TLS |
| `SESSION_COOKIE_SECURE` | Unset | The cookie would travel over any scheme, and no scheme but HTTP is served |
| Cookie `HttpOnly` and `SameSite=Lax` | Present | Script cannot read the cookie, and a cross-site POST does not carry it |
| Security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) | Absent everywhere | No browser-side hardening is applied, so framing and MIME-sniffing protections rest on browser defaults |
| Outbound connections | None | No third-party origin is contacted: the page loads one same-origin stylesheet and an empty `data:` favicon |

Three code-level properties reinforce the channel's narrowness. **Redirects cannot be steered off-host**: every target is built by `url_for` from already-validated values, no `next` parameter exists anywhere, and the quick actions' `origin` hint "is used only to choose between two redirect targets the application itself names; it is never a URL" (`app/blueprints/tasks.py:140-147`, `54-55`). **A hostile `Host` header cannot break the shell**: `app_path` binds the URL map to the fixed literal `"localhost"` rather than to the request's adapter, so the shell and the error pages still render when the request's `Host` cannot be encoded — the suite confirms a 63-character label is answered with the rendered shell while a longer one is a `400` (`app/templating.py:91-95`; `tests/test_dashboard.py:818-835`). **No script is served**: the template tree contains no `<script>`, no inline style attribute and no event-handler attribute, so there is no injection sink beyond the escaped HTML body (`app/templates/base.html:15-17`).

#### 6.4.4.5 Compliance Controls

No compliance framework is claimed, tested or attested anywhere in the repository, and no regulatory data class — financial, health, biometric, government identifier — is stored. The following table states the position per control family so that a reviewer can see what is satisfied by construction and what is simply out of scope.

| Control family | Position | Basis |
|---|---|---|
| Data minimisation | Satisfied — four tables, one email column, no credential or payment data | `app/schema.sql:22-82` |
| Personal-data provenance | Satisfied — synthetic `example.com` addresses only; no real subject data | `seed.py:60-81` |
| Right of erasure, retention, purge | Not implemented — no delete path exists in the interface, and only `seed-db` removes rows by rebuilding | `app/services/*.py`; no `DELETE` statement |
| Audit trail and accountability | Not implemented — no audit table, no actor column, five lifecycle log records only | `§6.4.3.5` |
| Encryption and key custody | Not implemented — one signing key from the environment, with a published fallback | `§6.4.4.1`, `§6.4.4.2` |
| Secret hygiene in version control | Satisfied — the database file, its WAL sidecars and `.env` files are excluded; the committed key is deliberately fake | `.gitignore`; `app/config.py:29-32` |

**Figure 6.4-3 — Security zone diagram.** Four zones and the one edge that carries traffic. Zone D has no route to the listener: the process binds the loopback interface and never another one.

```mermaid
flowchart TB
    subgraph ZoneD["Zone D — Off-host network: no path in"]
        Remote["Remote peer<br/>no route to the loopback port"]
    end
    subgraph ZoneC["Zone C — Client: the reviewer's browser"]
        Browser["Browser<br/>form posts, links, cookie jar"]
    end
    subgraph ZoneB["Zone B — Loopback interface 127.0.0.1"]
        Server["Werkzeug development server<br/>one process, plain HTTP, no TLS"]
    end
    subgraph ZoneA["Zone A — Application process"]
        UrlMap["URL map and error handlers<br/>12 rules, 9 endpoints"]
        Parser["Parser: closed sets, bounds, NUL strip<br/>app/validation.py"]
        Services["Services: parameterized SQL<br/>app/services"]
        Templates["Jinja autoescaping<br/>14 templates"]
    end
    subgraph ZoneE["Zone E — Host filesystem"]
        DbFile[("taskboard.sqlite3 plus -wal and -shm<br/>unencrypted, git-ignored")]
        EnvKey["SECRET_KEY in the process environment<br/>falls back to a published literal"]
    end
    Remote -.->|"blocked: listener bound to loopback"| Server
    Browser -->|"HTTP in the clear<br/>HttpOnly SameSite=Lax cookie"| Server
    Server --> UrlMap
    UrlMap --> Parser
    Parser --> Services
    Services --> DbFile
    UrlMap --> Templates
    Templates -->|"escaped HTML, one same-origin stylesheet"| Browser
    EnvKey -->|"read once at construction"| UrlapMap[" "]
    EnvKey -.->|"signs the flash cookie"| UrlMap
```

### 6.4.5 Security Control Matrix and Compliance Requirements

This sub-section consolidates every control the system does and does not have into a single matrix, maps the threats that remain meaningful to the control that answers each, and states the compliance position. It is the reader's index to the whole section: the earlier sub-sections explain mechanism, this one is used for assessment.

#### 6.4.5.1 Security Control Matrix

| Control | Status | Mechanism and evidence |
|---|---|---|
| Output escaping (XSS) | Implemented | Jinja autoescaping on all 14 templates; no `\|safe`, `Markup(` or `autoescape=` override; pinned by three tests (`app/templates/*`, `tests/test_tasks.py:1285`, `tests/test_comments.py:772`, `tests/test_project.py:638`) |
| SQL injection prevention | Implemented | Static SQL text with bound parameters in all five service modules; only fixed clause fragments concatenated (`app/services/*.py`) |
| Input validation — closed sets and bounds | Implemented | Status, deadline bucket, assignee spelling and date shape are membership tests; bounds 120/200/2000/1000 (`app/validation.py:132-135`, `196-242`) |
| Control-character handling | Implemented | NUL removed before every check so the accepted value and the stored value are the same string (`app/validation.py:169-174`, `260-276`) |
| Integer range guard before bind | Implemented | `is_sqlite_integer` answers an unrepresentable id as a missing one instead of raising `OverflowError` (`app/db.py:137-159`) |
| Secret hygiene in version control | Implemented | `instance/`, `*.sqlite3`, WAL sidecars and `.env*` excluded; committed key is deliberately fake (`.gitignore`, `app/config.py:29-32`) |
| Session cookie integrity | Implemented | `itsdangerous` HMAC signature; a failed check discards the session silently (`requirements.txt:11`) |
| Session cookie flags | Partial | `HttpOnly` and `SameSite=Lax` set; `Secure` unset (`app/config.py:56-57`) |
| Error-response disclosure control | Implemented | 500 page shows code, name and description only; paths at DEBUG alone (`app/templates/errors/500.html`, `app/__init__.py:41-53`) |
| Open-redirect prevention | Implemented | Every target built by `url_for`; no `next` parameter in the tree (`app/blueprints/tasks.py:183-206`) |
| Host-header robustness | Implemented | `app_path` binds to the literal `"localhost"`, so the shell renders for an unencodable `Host` (`app/templating.py:91-95`) |
| Third-party request elimination | Implemented | One same-origin stylesheet and an empty `data:` favicon; no CDN, font or script origin contacted (`app/templates/base.html:56-57`) |
| Dependency pinning | Implemented | Seven runtime and seven test-time packages pinned exactly, no ranges (`requirements.txt`, `requirements-dev.txt`) |
| Authentication | Not implemented | No identity model, no credential store, no `401` (§6.4.2) |
| Authorization and RBAC | Not implemented | No role, permission or ownership check on any route; never raises `403` (§6.4.3) |
| CSRF protection | Not implemented | No token on any of the six forms; `SameSite=Lax` is the only mitigation (`app/templates/project.html:45-48`) |
| Audit logging | Not implemented | Five lifecycle records, none per request; `created_at`/`updated_at` are the only history (§6.4.3.5) |
| Encryption at rest or in transit | Not implemented | Plaintext SQLite file, plain HTTP, no TLS (`§6.4.4.1`) |
| Browser security headers | Not implemented | No `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `HSTS` or `Referrer-Policy` on any response |
| Rate limiting / brute-force throttling | Not implemented | No limiter package, no counter, both request-hook chains empty |
| Request body size ceiling | Not implemented | `MAX_CONTENT_LENGTH` unset; the body is read before any bound applies (`app/config.py:53-59`) |
| Automated security scanning in a pipeline | Not implemented | No CI configuration, no linter, no scanner — "by design and by its plan" (`Project Guide - edb81910….md:438`) |

Three of these absences are **not applicable rather than missing**, and a reader should not count them as debt: there is no CSRF exposure to close without an identity to forge a request for, no brute-force surface without a credential to guess, and no browser-header gap that changes an outcome on a loopback-only listener. The remaining absences are genuinely conditional on deployment — any exposure beyond `127.0.0.1` requires identity, per-route authorization, CSRF tokens, `SESSION_COOKIE_SECURE`, TLS termination and a body-size ceiling, and the delivery record names that set explicitly as new scope (`Project Guide - edb81910….md:241`).

#### 6.4.5.2 Threat-to-Control Mapping

Each threat below is one that remains meaningful for a loopback-bound, unauthenticated tool. The mapping states the control that answers it and what a defensive reader should still assume.

| Threat | Answering control | Residual position |
|---|---|---|
| Stored XSS through task, project or comment text | Autoescaping on output, asserted by tests that check the escaped form is present and the raw tag absent | Neutralised: no template bypasses escaping and no script is ever served |
| SQL injection through a posted value or filter | Bound parameters in every service statement; no user string becomes SQL text | Neutralised: `_TASK_SELECT`, `_COMMENT_SELECT` and `_UPSERT_PROJECT_SQL` are static module text |
| Malformed or hostile field values | Closed-set membership, exact date shape, 19-digit id cap, NUL removal, length bounds | Neutralised at the parser; the schema `CHECK` constraints are the last word |
| Session forgery or tampering | HMAC signature verified on every request | Message spoofing only, and only when `SECRET_KEY` is left at the published fallback |
| Cross-site request forgery | `SameSite=Lax`; the absence of identity limits the impact to data mutation by a third-party page | Reduced but not eliminated: a same-site post from a page on the same origin would succeed |
| Open redirect / phishing pivot | All redirect targets built by `url_for`; `origin` selects between two application-named targets and is never a URL | Neutralised |
| Host-header injection into links | `app_path` binds the URL map to the fixed literal `"localhost"` | Neutralised in the shell and the error pages |
| Information disclosure through error output | 500 page renders code, name and description only; no traceback; no path above DEBUG | Neutralised in the response body; the development server's own console output is out of the application's control |
| Disclosure of member email addresses | No template renders `member.email`; the dataset is synthetic | Neutralised in the interface; the row is readable by anyone with filesystem access to the file |
| Direct data tampering or exfiltration | None — no control exists at this layer | Realised by anyone who can reach the port or read the file; mitigated only by loopback placement and host access control |
| Denial of service through request size or volume | None — no body ceiling, no rate limit, connection-per-thread server | Realised by anything that can reach the port; the 30-second SQLite busy timeout bounds lock waiting, not load |

#### 6.4.5.3 Residual Risk Register

Both entries below are recorded in the project's own delivery record as accepted positions, and each carries the compensating control that makes acceptance defensible.

| Risk | Severity and likelihood | Position taken |
|---|---|---|
| Every write endpoint is open to anything that can reach the port | High severity, Low likelihood — accepted by design | The control is placement: every documented command binds `127.0.0.1`, and the server is never bound to an external interface (`Project Guide - edb81910….md:204`, `296`) |
| `SECRET_KEY` falls back to a published literal, so two unconfigured instances accept each other's cookies | Medium severity, Medium likelihood — accepted and documented | The cookie carries flash text only; the fix is to set `SECRET_KEY` explicitly for anything beyond a local run (`Project Guide - edb81910….md:203`; `app/config.py:29-32`) |

A third exposure is not registered but follows from the same architecture: the database file is unencrypted and is the only durable medium, so host filesystem permissions are the sole protection for every stored record. The recovery model treats the file as disposable and regenerable, which is consistent with that position but does not substitute for it (`§5.4.6`).

#### 6.4.5.4 Compliance Requirements

**No compliance requirement is claimed or attested.** The repository contains no certification statement, no control mapping to a framework, no data-processing record and no security policy document; the `README.md` is a 17-byte placeholder and the only prose is the delivery documentation set. The applicable position is therefore a statement of scope rather than of conformity.

| Requirement family | Applies to Taskboard | Position |
|---|---|---|
| Access control frameworks (least privilege, segregation of duties) | Only in principle | No identity or permission model exists to which the principles could apply (§6.4.3) |
| Personal-data protection (GDPR-style minimisation, erasure, subject access) | Minimally — one email column | Minimisation is satisfied by the schema; erasure and subject access are not implemented, and the data is synthetic (`seed.py:60-81`) |
| Payment-card, health or financial data regimes | No | No such data class is stored, and no external system is contacted |
| Auditability and record retention requirements | Only in principle | No audit trail and no retention policy exist; `created_at`/`updated_at` are the entire history (§6.4.3.5) |
| Transport and at-rest encryption mandates | No | No encryption is applied, and the supported deployment does not leave the host (§6.4.4.1) |
| Secure development lifecycle evidence | Partially | 503 collected test cases at a 99.62% recorded branch coverage with an 85% gate, exact version pins, and no pipeline or security scanner (`pyproject.toml:20-25`, `Project Guide - edb81910….md:100`, `438`) |

Any deployment that would make a framework applicable — a shared host, a networked interface, real personal data — first requires the identity, authorization, CSRF, transport-encryption and audit work listed in §6.4.5.1. Those items are prerequisites rather than follow-on improvements.

#### 6.4.5.5 Security Diagram Index

Each diagram this section's prompt requires is embedded in the sub-section that describes the mechanism it shows, so no figure is repeated here.

| Figure | Title | What it establishes | Location |
|---|---|---|---|
| 6.4-1 | Authentication flow — no subject is established | Every request proceeds without a principal, and the only signature verification in the process authenticates a message, not an identity | §6.4.2 |
| 6.4-2 | Authorization enforcement flow | The four-gate ladder a write must pass — route, existence, closed-set shape, schema — none of which inspects a caller | §6.4.3 |
| 6.4-3 | Security zone diagram | Zone placement: the loopback listener as the single boundary, with no route from an off-host peer | §6.4.4 |
| 6.4-4 | Zone data flow — what crosses each boundary | Which element reads or writes across a zone edge, and the one secret that enters the process | below |

**Figure 6.4-4 — Zone data flow.** The companion to Figure 6.4-3: the same four zones, showing what actually crosses each edge. The only value that enters the process and is never sent back out is `SECRET_KEY`.

```mermaid
flowchart LR
    subgraph ClientSide["Client zone"]
        FormPost["Form post or link click<br/>no identity, cookie optional"]
        Rendered["Rendered HTML<br/>escaped project, task and comment text"]
        FlashText["Flash sentence<br/>one-shot, at-most-once"]
    end
    subgraph EdgeZone["Loopback edge"]
        Listener["Werkzeug listener<br/>plain HTTP, 127.0.0.1 only"]
    end
    subgraph ProcessZone["Process zone"]
        Route["URL map<br/>12 rules, 9 endpoints"]
        Parser["Parsers<br/>closed sets, bounds, NUL removal"]
        Service["Services<br/>parameterized SQL"]
        View["Jinja templates<br/>autoescaping"]
        Signer["Session signing<br/>itsdangerous plus SECRET_KEY"]
    end
    subgraph FileZone["Filesystem zone"]
        Rows[("Four tables<br/>plaintext rows")]
        KeyEnv["SECRET_KEY from environment<br/>dev fallback when unset"]
    end
    FormPost -->|"untrusted input text"| Listener
    Listener --> Route
    Route --> Parser
    Parser -->|"validated typed values"| Service
    Service -->|"bound parameters"| Rows
    Rows -->|"row data"| Service
    Service --> View
    View -->|"escaped HTML"| Rendered
    View --> Signer
    Signer -->|"signed cookie"| FlashText
    KeyEnv -->|"read once, never echoed"| Signer
    Rendered --> ClientSide
```

### 6.4.6 References

Every statement in this section rests on a file in the repository or on a section of this specification. No external web source was consulted.

**Configuration, factory and signing**

- `app/config.py` — the five-key configuration mapping (`:38-62`); `DEV_SECRET_KEY` and its documented purpose (`:29-32`); `DEFAULT_DATABASE` (`:35`); `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True` with no `SESSION_COOKIE_SECURE`, no lifetime and no cookie name (`:53-59`); the statement that `SECRET_KEY` signs the cookie carrying flash messages (`:12-13`).
- `app/__init__.py` — the single construction site `create_app()` (`:90-121`); logger level raised from NOTSET to INFO, the only logging configuration in the application (`:129-130`); the 400, 404, 500 and 405 handlers installed on the app object (`:182-214`); `_WRITE_ONLY_TASK_ENDPOINTS` and the redirect of a read of a write-only action (`:58-60`, `63-87`); the two startup records, INFO without a path and DEBUG with one (`:216-217`).

**Data layer and schema**

- `app/db.py` — `get_db()` with `Row`, `PRAGMA foreign_keys = ON`, WAL and a 30-second busy timeout (`:105-134`); `is_sqlite_integer` guarding every primary-key bind against `OverflowError` (`:137-159`); `init_db` and `ensure_schema` (`:179-218`); the schema-applied record (`:193`); the seed records (`:279-280`); the CLI commands (`:249-292`).
- `app/schema.sql` — the four tables and four indexes; `CHECK (id = 1)` on the single project row (`:23`); `member.role` as descriptive text bounded 1–80 and `email` as `NOT NULL UNIQUE` (`:46-52`); the closed status set and date `GLOB` patterns (`:67-71`); the comment cascade (`:76-82`); the `created_at`/`updated_at` defaults that are the only history any row carries.

**Input validation and output encoding**

- `app/validation.py` — `_NUL_CHARACTER` and `_trim` removing NUL before every check (`:169-174`, `260-276`); the length bounds 120/200/2000/1000 (`:132-135`); the 19-digit member-id cap (`:183-188`); `parse_iso_date` enforcing exact `YYYY-MM-DD` shape before parsing (`:196-257`); `is_valid_status` as a closed-set membership test (`:228-242`); the member-resolution rule shared by the assignee field, the assignee filter, the comment author and the assign quick action.
- `app/templating.py` — `_PATH_ONLY_SERVER_NAME = "localhost"` and the reasoning that the adapter must carry nothing the request supplied (`:91-95`); `app_path` resolving paths from the application's own URL map.
- `app/models.py` — the frozen `Member` dataclass carrying `email`, which no template renders (`:95-113`).
- `app/templates/base.html` — no script, no inline style and no event handler in the tree (`:15-17`); every value a literal or an `app_path` URL, with nothing bypassing autoescaping (`:32-36`); the one same-origin stylesheet and empty `data:` favicon (`:56-57`); the footer describing the product as local and single-project (`:75`).
- `app/templates/project.html` — the form carries no anti-forgery token because "the application holds no credential to forge and is reachable only from loopback" (`:45-48`); every value autoescaped, nothing marked safe (`:50-53`).
- `app/templates/errors/500.html` — code, name and standard description only, never the exception or a traceback (`:4-11`); `errors/400.html` and `errors/404.html` autoescaping their descriptions.
- `app/templates/partials/_flash.html` — the only consumer of the flash queue and its category-to-role mapping (`:26-38`).
- `app/static/css/app.css` — the design-token vocabulary that accounts for the non-security sense of "token" (`:8-26`).

**HTTP layer**

- `app/blueprints/tasks.py` — the module docstring stating that no statement or redirect target is assembled from a submitted string and that there is no `next` parameter and "no open-redirect surface at all" (`:22-25`, `54-55`); the unknown-id `404` decided before the posted value is read (`:39-40`); `_bad_request` naming every rejected parameter (`:122-137`); `_origin` used only to choose between two application-named targets (`:140-147`); carried filters re-validated before any write (`:150-180`); `url_for`-only redirect targets (`:183-206`); the `abort(400)` call sites.
- `app/blueprints/project.py` — `GET|POST /project`, the re-render-at-200 rejection path and the flash-and-redirect on acceptance (`:71-103`).
- `app/blueprints/` — the folder establishing the one-blueprint-per-module, one-service-call-per-handler convention and the absence of any guard or decorator.

**Domain services**

- `app/services/` — the folder establishing the HTTP-free contract and that SQLite is reached only through `app.db.get_db`.
- `app/services/tasks.py` — the shared `_TASK_SELECT` projection with no subject filter, the mutations that bind a task id and no actor, and the fail-closed `ValueError` on an unknown deadline bucket.
- `app/services/members.py` — the read-only member surface: `list_members` and `get_member` only, with no administration path.
- `app/services/comments.py` — the pre-insert existence probe and the client-asserted `author_id`.
- `app/services/metrics.py`, `app/services/projects.py` — the per-render aggregate and the single-statement project upsert.

**Manifests and repository hygiene**

- `requirements.txt` — the seven exact runtime pins, establishing that no authentication, CSRF, cryptography or rate-limiting library is installed (`:8-14`); the annotations naming Jinja2 autoescaping and `itsdangerous` cookie signing (`:10-11`).
- `requirements-dev.txt` — the seven test-time pins, none of which is a security tool.
- `pyproject.toml` — `taskboard` 0.1.0, `requires-python >=3.12`, and the coverage configuration with the 85% branch gate (`:20-25`).
- `.gitignore` — the exclusion of `instance/`, `*.sqlite3`, the `-wal`/`-shm`/`-journal` sidecars and `.env`/`.env.*`.
- `README.md` — the 17-byte placeholder, establishing that no security policy or compliance statement ships with the product.
- `seed.py` — `SAMPLE_DATA` with five members at the reserved `example.com` domain and job-title `role` values (`:60-81`); the loader's single-transaction rebuild.

**Verification suite**

- `tests/test_tasks.py` — the stored-XSS guard asserting the escaped form present and the raw tag absent (`:1285-1297`); the NUL-in-title case posted as raw bytes (`:1299`).
- `tests/test_comments.py` — the same escaping assertion pair for comment bodies, plus the check that the stored row keeps the original characters (`:772-800`).
- `tests/test_project.py` — markup in a description stored verbatim and rendered escaped (`:638`).
- `tests/test_validation.py` — NUL removal and post-removal length measurement across the parsers (`:336`, `520`, `553`, `566`, `854`).
- `tests/test_config.py` — the assertion that the mapping holds exactly the five documented keys with `SameSite=Lax` and `HttpOnly` set (`:121-130`).
- `tests/test_dashboard.py` — the `Host`-label behaviour that keeps the shell rendering for an unencodable header (`:818-835`).
- `tests/` — the nine-file suite whose cases pin the controls described here.

**Delivery record**

- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the accepted risk that every write endpoint is open to anything that can reach the port, with loopback placement as the control (`:204`); the published-fallback `SECRET_KEY` risk (`:203`); the documented run command and the statement that only `127.0.0.1` is used (`:290-296`); the exclusion of production posture from the plan (`:241`); the absence of any linter, formatter or security scanner (`:438`); the 503-case suite result at 99.62% branch coverage (`:100`).
- `blitzy/documentation/` — the delivery documentation set, whose risk register and run commands supply the accepted positions this section cites.

**Cross-references within this specification**

- §5.4.4 Authentication and Authorization Framework — the architecture-level statement that neither exists, and the consequence for CSRF.
- §5.4.2 Logging and Tracing Strategy — the five-record inventory reproduced in §6.4.3.5.
- §5.4.6 Disaster Recovery Procedures — the disposable-database recovery model and the no-loss position on a rotated `SECRET_KEY`.
- §6.3.2.1 Protocol Specifications — the observed `Set-Cookie` shape and the list of absent hardening headers.
- §6.3.2.2 Authentication Methods and §6.3.2.3 Authorization Framework — the per-endpoint statements of what is not enforced, which §6.4.2 and §6.4.3 build on rather than repeat.

## 6.5 Monitoring and Observability

### 6.5.1 Applicability Statement and Monitoring Scope

**Detailed Monitoring Architecture is not applicable for this system.**

Taskboard is a single-process Flask application serving a single operator over the loopback interface, backed by one local SQLite file (§3.6.3, §3.6.6). It ships no metrics endpoint, no health route, no tracing instrumentation, no log shipper, no alert transport and no collector configuration. A text search of every file that holds code — `app/`, `tests/`, `seed.py`, `Welcome.py`, the three requirement and configuration files — finds no occurrence of `health`, `readiness`, `liveness`, `metrics` (as a route or an exporter), `prometheus`, `opentelemetry`, `sentry`, `statsd`, `jaeger`, `zipkin`, `instrument`, `telemetry`, `tracing` or `apm`; a terminal census of the repository finds no `Dockerfile`, compose file, Kubernetes manifest, `Procfile`, systemd unit, reverse-proxy configuration, `.github/` workflow or `.yaml`/`.yml` file of any kind, so no external agent is configured to scrape, ship or watch this process. The runtime closure in `requirements.txt` is seven pins — Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0 — of which none is an observability library. The application's own 500 page states the position directly: it carries "no error id and no log excerpt: a retry would resend the request that just failed, and the rest is monitoring this tool does not have" (`app/templates/errors/500.html:17-19`).

The four basic practices below are what the system does instead, and every later sub-section in §6.5 describes one of them in the vocabulary of the area it covers. Where an area has no implementation, the sub-section says so and names the practice that stands in for it.

| Practice | What it consists of | Evidence |
|---|---|---|
| Application log on stderr | Five fixed records written through `app.logger` at INFO and DEBUG, emitted by Flask's own handler in `[timestamp] LEVEL in module: message` form; no handler, formatter, file sink or rotation is configured by the application | `app/__init__.py:129-130`, `:216-217`; `app/db.py:193`, `:279-280`; Flask 3.1.3 `logging.py:52-55` |
| Development-server access log | Werkzeug's per-request line with client address, timestamp, request line and status code, printed to the same stream | `flask/cli.py` `--with-threads` / `run_simple`; observed under `flask --app app run` |
| Fail-fast start-up | The factory applies the schema inside an application context before serving; an unusable `DATABASE` raises one `ClickException` line naming the setting, the resolved path, the library's reason and the fix, and the process exits 1 rather than starting unhealthy | `app/__init__.py:168-172`; `app/db.py:221-246` |
| The interface as a status surface | The dashboard recomputes four task counts on every render, every accepted write confirms itself with one flash sentence, and a failure renders one of three error pages inside the shell | `app/services/metrics.py:65-118`; `app/templates/dashboard.html:59-64`; `app/templates/errors/*.html` |

Two consequences follow for the reader of this section, and both are load-bearing:

- **Nothing in the system measures the system.** There is no counter, timer, histogram, span or request duration anywhere under `app/`; the only numbers the application computes are business counts, and they are rendered into HTML rather than exported (`app/services/metrics.py:8-18`).
- **Detection is human.** No component reads the log; the ERROR record an unhandled failure produces is written to the terminal the operator started the process from, and the status code reaches no other consumer. An operator learns of a failure either by watching that terminal or by loading a page and being shown the 500 view.

The deliberately minimal position is consistent with the deployment the repository supports — one operator, one host, one database file, no authentication and no network exposure beyond `127.0.0.1` (§5.4.4) — and it is the reason §6.5.2 through §6.5.4 document a small, complete surface rather than a monitoring stack. The threshold matrices in §6.5.2.4 and the requirement table in §6.5.3.4 are labelled for what they are: operator conventions derived from the bounds the code already declares, not implemented configuration.


### 6.5.2 Monitoring Infrastructure

The monitoring infrastructure of Taskboard is the application logger plus the development server's access log. There is no pipeline: nothing collects, nothing ships, nothing aggregates and nothing evaluates a value. The table below is the complete inventory of what the process emits, and every later sub-section expands one row.

| Emitted artefact | Produced by | Destination | Format |
|---|---|---|---|
| Five application log records | `app.logger` in the factory, the schema bootstrap and the `seed-db` command | stderr, through Flask's default handler | `[%(asctime)s] %(levelname)s in %(module)s: %(message)s` |
| One access line per request | Werkzeug's request handler under `flask --app app run` | stderr, the same stream | Apache-style common log with status code, no duration |
| One summary line per seed run | `print()` in `seed.py` | stdout | `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| Four task counts per dashboard render | `app.services.metrics.dashboard_metrics` | the rendered HTML page | integer inside a `.metric` card |
| One flash sentence per accepted write | the six write handlers | the rendered HTML page, carried in the session cookie across the redirect | text in a `role="status"` region |
| Three error pages | the 400/404/500 handlers | the rendered HTML page | exception name, code and standard description |

The seven vertexes above share one property: none is machine-consumable. The log is human-formatted text on a terminal, the counts are HTML, and no artefact carries a request identifier, a duration or a hostname. That is the whole monitoring surface, and §6.5.2.1 through §6.5.2.5 record what each conventional pillar (metrics, logs, traces, alerts, dashboards) consists of here.

#### 6.5.2.1 Metrics Collection

**No metrics are collected.** The application registers no counter, gauge, histogram or timer; it imports no metrics client; and its URL map contains no exposition route. The `url_map` of a built application holds exactly twelve rules — eight paths under `/tasks`, `/project`, `/`, and the static route — and the only one whose path contains the word "status" is `POST /tasks/<int:task_id>/status`, which changes a task's status rather than reporting the process's (`app/blueprints/tasks.py:446`). Nothing scrapes, pushes or receives a measurement.

The numeric values the application does compute are business aggregates derived at render time, not measurements of the system:

- `dashboard_metrics()` issues one grouped `SELECT status, COUNT(*) … GROUP BY status` and one `COUNT(*)` inside a single deferred read transaction, and returns exactly four keys — `total`, `completed`, `pending`, `in_progress` — with an empty bucket reported as `0` rather than omitted (`app/services/metrics.py:43-44`, `:65-118`).
- `total_task_count()` runs the same `COUNT(*)` on its own for the task list's result line, so the list and the dashboard cannot report different totals (`app/services/metrics.py:47-62`).

Both are consumed by a Jinja template and discarded; neither is written anywhere (`app/templates/dashboard.html:59-64`). There is no persisted counter that could be scraped later, and no request-scoped timing at all: `app/__init__.py` registers no `before_request` or `after_request` hook, so nothing observes how long a view took. The Werkzeug access line that does exist carries the status code but no elapsed time.

Three extension points exist in the current code and are worth naming, because each is the natural seam for collection if the operator's requirements ever grow beyond §6.5.1's position:

| Seam | What it already provides | Where |
|---|---|---|
| `got_request_exception` signal | Flask always sends it before rendering the 500 response, and blinker 1.9.0 is already a runtime pin, so a receiver needs no new dependency | Flask 3.1.3 `app.py:846`; `requirements.txt:14` |
| `app.logger` | A single named logger (`app`) already configured to INFO, receiving every record the application writes, so a handler or filter can be attached without touching a call site | `app/__init__.py:129-130` |
| Service-level aggregates | `dashboard_metrics()` and `total_task_count()` already compute the counts a gauge would report, from one indexed statement each | `app/services/metrics.py:41-62` |

#### 6.5.2.2 Log Aggregation

Logging is deliberately minimal and delegates everything to Flask: the factory raises `app.logger` from `NOTSET` to `INFO` and adds no configuration beyond that level (`app/__init__.py:123-130`). No handler, formatter, filter or file sink is created, so Flask's own default applies — a `StreamHandler` on `wsgi_errors_stream` with the format `[%(asctime)s] %(levelname)s in %(module)s: %(message)s` (Flask 3.1.3 `logging.py:52-55`).

**The complete record inventory is five records, and nothing else in the application logs.**

| Record | Level | Emitted at | Carries |
|---|---|---|---|
| `Applied database schema from %s` | INFO | `app/db.py:193`, whenever the schema has to be applied | the package resource path of `schema.sql`, not the database path |
| `Taskboard ready; database initialised from the configured DATABASE setting` | INFO | `app/__init__.py:216`, once per application build | the event and the setting's name; no filesystem path |
| `Serving database at %s` | DEBUG | `app/__init__.py:217`, once per application build | the resolved absolute database path |
| `Seeded the sample dataset into the database named by the DATABASE setting` | INFO | `app/db.py:279`, after a successful `seed-db` | the event only |
| `Seeded the sample dataset into %s` | DEBUG | `app/db.py:280`, after a successful `seed-db` | the resolved database path |

The INFO/DEBUG split is a privacy rule rather than a verbosity preference, and the test suite pins it in both directions: no INFO record may contain the resolved database path, and a caller that sets the `app` logger to DEBUG before calling `create_app` gets the path in a second record (`tests/test_config.py:225-250`, `:253-274`; `tests/test_seed.py:598-618`). Because there is no `LOG_LEVEL` configuration key — the five keys in `app/config.py:53-59` are `DATABASE`, `SECRET_KEY` and the three session/test flags — DEBUG output is obtainable only by a caller that sets the level itself, which in the supported run mode means setting it before the factory runs.

Verbatim output from a real `flask --app app run` start against an empty database, captured from the process's own stderr:

```text
[2026-12-07 21:21:01,992] INFO in db: Applied database schema from /tmp/.../app/schema.sql
[2026-12-07 21:21:01,997] INFO in __init__: Taskboard ready; database initialised from the configured DATABASE setting
127.0.0.1 - - [07/Dec/2026 21:21:06] "GET / HTTP/1.1" 200 -
```

**Aggregation is not implemented.** There is no log file, no rotation, no retention policy, no JSON encoding, no field extraction, no shipper and no collector: no Fluent Bit, Vector, Filebeat, journald or syslog configuration exists in the repository, and no `.yaml` file exists at all (§6.5.1). The practice the supported deployment leaves is shell redirection of the process's two streams into one file — `python -m flask --app app run > taskboard.log 2>&1` — which interleaves application records and access lines in write order on one host. That file grows without bound, is the only copy, and is lost if the operator starts the process without redirecting.

Two log-level facts complete the picture. A handled client error writes **no** application record: the 400, 404 and 405 handlers render their pages and return, so a request probing for pages produces only an access line. An unhandled failure is the one case the framework logs, and it logs fully — `handle_exception` calls `log_exception`, which writes `Exception on <path> [<method>]` at ERROR with `exc_info`, so the record is followed by a traceback (`app/__init__.py:192-195`; Flask 3.1.3 `app.py:864-877`). Observed by corrupting the database of a running instance and reloading the dashboard:

```text
[2026-12-07 21:21:16,346] ERROR in app: Exception on / [GET]
Traceback (most recent call last):
  ...
sqlite3.DatabaseError: file is not a database
127.0.0.1 - - [07/Dec/2026 21:21:16] "GET / HTTP/1.1" 500 -
```

That traceback carries absolute filesystem paths and the exception text. It never reaches the page — the 500 template renders only the exception's code, name and standard description — so the log is the sole place the detail survives (`app/templates/errors/500.html:4-19`).

#### 6.5.2.3 Distributed Tracing

**No distributed tracing exists, and the architecture gives it nothing to trace.** Taskboard is one process: a request is served by one view, which calls one service function, which issues one to four statements on one SQLite connection and returns. There is no outbound HTTP call, no message broker, no cache, no worker and no second service, so there is no distributed context to propagate. The repository contains no trace identifier, no span, no sampling decision, no propagation header and no exporter, and no OpenTelemetry, Jaeger, Zipkin or vendor agent is pinned in `requirements.txt` or `requirements-dev.txt`.

| Tracing element | Present | What stands in its place |
|---|---|---|
| Trace and span identifiers | No | The Werkzeug access line's timestamp and request line identify one request in the log stream |
| Context propagation | No | Not needed: no process boundary is crossed |
| Span timing | No | No duration is recorded anywhere; a slow request is inferred from the gap between access-line timestamps |
| Sampling | No | Not applicable to a five-record log |
| Span export | No | The traceback is the only structured failure artefact, and it is written to stderr by Flask |

The traceback is an effective substitute for the failure path, because the call graph is shallow enough that the frames name the defect directly. The captured example reads from the WSGI entry point through the view, the service and the connection helper to the failing statement — four application frames, each naming file and line:

```text
File ".../app/blueprints/dashboard.py", line 53, in index
    metrics=dashboard_metrics(),
File ".../app/services/metrics.py", line 81, in dashboard_metrics
    connection = get_db()
File ".../app/db.py", line 132, in get_db
    connection.execute("PRAGMA journal_mode = WAL")
sqlite3.DatabaseError: file is not a database
```

Correlation is manual and works for exactly one case: an ERROR record names the path and method (`Exception on / [GET]`), and the access line that follows it names the same path with status `500`. Both are on the same stream in write order, so the pair is unambiguous on a single-operator host. The residual gap is that nothing correlates a *successful* request with the statements it ran, the flash it set or the rows it changed — and because there is no request identifier, two concurrent requests to the same path are indistinguishable in the access log.

#### 6.5.2.4 Alert Management

**No alert management exists.** Nothing evaluates a threshold, nothing notifies, and no integration target is configured: there is no webhook, no SMTP configuration, no chat or paging connector, no dead-man's-switch and no external uptime probe. The only artefacts a threshold could be evaluated against are the log file an operator redirects and the HTTP status the server returns.

Consequently every failure class is detected by a human, at one of three latencies:

| Failure class | Detected by | Typical latency |
|---|---|---|
| Process not running, or bound to another port | The operator's browser failing to connect | On next page load |
| Request failing on the server | The 500 page the reviewer is shown, and the ERROR record on the terminal | Immediate for the reviewer, on next terminal inspection for the operator |
| Write refused past the 30-second busy timeout | The same 500 page; the request is never retried | Immediate for the reviewer |
| Start-up with an unusable `DATABASE` | One `Error: ...` line and exit status 1 at the CLI, before any request is served | Immediate, at start-up |
| Disk full, or the database file unreadable | A `sqlite3.OperationalError` reaching the 500 handler | On first request after the condition |
| Silent degradation (slow but correct) | Nothing | Never |

**Alert threshold matrix.** The matrix below is an *operator convention*, not configuration: none of it is implemented in code, and each row is evaluable by hand from the log file plus two commands. It is stated here so that the values a future implementation would use are the ones the code already implies, rather than invented numbers.

| Signal | Warning | Critical | Evaluated by |
|---|---|---|---|
| Dashboard reachable | two consecutive `curl -f` failures within 60 s | process absent from `ps`, or port not listening | `curl -fsS -o /dev/null -w '%{http_code}' http://127.0.0.1:5000/` |
| ERROR records in the log | any `ERROR in app:` line since the last review | more than one within 5 minutes, or any `sqlite3.` exception | `grep -c 'ERROR in app:' taskboard.log` |
| `500` access lines | any `" 500 -` line | a rate above 1 per minute sustained for 5 minutes | `grep -c '" 500 -' taskboard.log` |
| Database lock waits | a request that took visibly longer than usual | a 500 whose traceback names `database is locked`, i.e. the 30-second bound expired | the traceback text `app/db.py:62` |
| Database footprint | database file above 1 GB, or `-wal` larger than the main file | free space on the database's filesystem below 10% | `du -h instance/taskboard.sqlite3*`; `df -h` |
| Log footprint | log file above 100 MB | filesystem holding the log below 10% free | `du -h taskboard.log` |
| Quality gate | — | `python -m pytest` exits non-zero, i.e. coverage below the 85% floor | `pyproject.toml:21` |

No row above has an automated action. When one trips, §6.5.4 provides the routing, escalation and runbook the operator follows.

#### 6.5.2.5 Dashboard Design

The application has **one** dashboard, and it is a business-state view rather than an operational one: `GET /` renders four task counts, a task-area control and the project panel, each recomputed by `app/services/metrics.py` and `app/services/projects.py` on every request (`app/blueprints/dashboard.py:37-55`). It displays no latency, throughput, error rate, resource usage or log content, and it has no drill-down beyond the four links the metric cards carry into the task list.

| Region | Content | Data source | Empty state |
|---|---|---|---|
| Metric grid | four cards: `Total tasks`, `Completed`, `Pending`, `In progress`; each card is a link into the filtered task list | `dashboard_metrics()` — one grouped aggregate plus one `COUNT(*)` in a single snapshot | every card reads `0`; no card is omitted |
| Task area | one `Create task` control | `metrics.total` decides which of the two controls renders | `No tasks yet.` with the seed command and a create button |
| Project panel | name, description, start and end dates as a definition list | `get_project()` — one row, `CHECK (id = 1)` | `No project details yet.` with the project form button |

Two design properties make the dashboard usable as a status surface even though it was not built as one. The four counts are derived on each render rather than cached, so a committed write is visible on the next page load with no refresh interval to wait for. And the four numbers are read inside one deferred transaction, so `total` always equals the sum of the three status buckets even while another connection is committing — the identity the closed status set is meant to guarantee (`app/services/metrics.py:20-28`, `:88-117`; pinned by `tests/test_dashboard.py:712-749`).

Nothing in the repository renders an operational dashboard, and no charting, graphing or time-series library is a dependency. A dashboard of the process itself — request rate, error rate, latency, database size — would have to be built from the log file with external tooling; §6.5.7 shows the layout of the dashboard that exists and the panels an operational one would need.


### 6.5.3 Observability Patterns

Five observability patterns are conventionally distinguished: health checks, performance metrics, business metrics, SLA monitoring and capacity tracking. Taskboard implements the third properly, has no implementation of the first and second, and has nothing to monitor for the fourth and fifth. Each sub-section below states which case applies and what an operator does instead.

#### 6.5.3.1 Health Checks

**There is no health endpoint.** The `url_map` of a built application holds twelve entries and none of them is a probe: no `/health`, `/healthz`, `/readyz`, `/livez`, `/status` or `/ping` exists, and no route returns a body intended for a machine. The complete census, taken from a built application, is below — the only path containing the word "status" is the task-status write at `POST /tasks/<int:task_id>/status`.

| Rule | Methods | Endpoint |
|---|---|---|
| `/` | GET, HEAD | `dashboard.index` |
| `/project` | GET, HEAD, POST | `project.view` |
| `/tasks` | GET, HEAD / POST | `tasks.list` / `tasks.create` |
| `/tasks/new` | GET, HEAD | `tasks.create` |
| `/tasks/<int:task_id>` | GET, HEAD / POST | `tasks.detail` / `tasks.edit` |
| `/tasks/<int:task_id>/edit` | GET, HEAD | `tasks.edit` |
| `/tasks/<int:task_id>/status` | POST | `tasks.set_status` |
| `/tasks/<int:task_id>/assign` | POST | `tasks.set_assignee` |
| `/tasks/<int:task_id>/comments` | POST | `tasks.add_comment` |
| `/static/<path:filename>` | GET, HEAD | `static` |

**`GET /` is the de-facto health check, and it is a good one.** A 200 on the dashboard proves more than a typical liveness probe: the route reads `dashboard_metrics()` and `get_project()`, so it opens the SQLite connection (setting the row factory, `PRAGMA foreign_keys` and `PRAGMA journal_mode = WAL`), confirms the `task` and `project` tables answer, runs three statements, and renders the full template tree inside the shell (`app/blueprints/dashboard.py:51-55`; `app/services/metrics.py:65-118`; `app/db.py:123-133`). A process that answers `200` on `/` therefore has a working interpreter, a live socket, a usable database file and an intact schema.

**Readiness and liveness are the same signal here, because start-up is fail-fast.** `create_app` resolves the database path, creates its folder, and applies the schema inside an application context before the server binds (`app/__init__.py:135-172`). A path the process cannot create, open or read as SQLite raises one `ClickException` line and exit status 1 (`app/db.py:221-246`), so the process never reaches a state in which it is listening but its database is unusable. There is no warm-up window, no background migration and no dependency on any other service, so a probe would have nothing extra to learn by waiting.

| Check | Probe | Pass criterion | What failure looks like |
|---|---|---|---|
| Process liveness | `curl -fsS -o /dev/null http://127.0.0.1:5000/` | exit 0, HTTP 200 | exit 7: connection refused, the process is not listening |
| End-to-end read path | the same request | the body contains the four `.metric` cards | exit 22 with a 500: the process is up and the database or schema is not usable |
| Start-up configuration | the process is running at all | it exited 0 on start and is still listening | the process is absent and its stderr holds one `Error: DATABASE ... cannot be used` line |
| Write path | no probe exists | — | a write is only exercised by using the interface; a rejected write surfaces as a 500 on the submitting request |
| Disk headroom | `df -h` on the database filesystem | free space remains above 10% | writes begin failing with `sqlite3.OperationalError` and reach the 500 handler |

The distinction the probe preserves matters in operation: exit code 7 says "start the process", exit code 22 with a 500 says "the process is running and the database needs attention", and those are different runbooks (§6.5.4.3). What the probe cannot tell an operator is whether the write path works, whether the disk is nearly full, or whether the file is intact but its content is wrong — nothing in the application records a successful write, so the interface itself is the only write-path check.

#### 6.5.3.2 Performance Metrics

**No performance metric is collected.** No duration is measured, no request is counted, no queue depth exists to sample, and no timer wraps a view, a service call or a statement. The Werkzeug access line records the status and the request line but not the elapsed time, so response time is recoverable only as the difference between consecutive access-line timestamps — and only for one request at a time, since there is no concurrency in the log and no request identifier.

What the architecture fixes instead is the cost structure, and it is small and predictable enough that an operator can reason about performance without measuring it:

| Indicator | Definition in this system | Where it is determined |
|---|---|---|
| Statements per request | 1 to 4 indexed statements on one connection, depending on the screen: dashboard 3, task list 3, task detail 3, project screen 1, accepted write 1 plus a read-back | `app/services/metrics.py:43-44`; `app/services/projects.py:56-59`; budgets tabulated in §4.8.2 |
| Snapshot isolation cost | one `BEGIN DEFERRED` … `ROLLBACK` pair per dashboard render, so the two aggregate statements observe one snapshot and the read lock is released without a write | `app/services/metrics.py:88-117` |
| Index coverage | one index per read predicate: `task(status)`, `task(assignee_id)`, `task(deadline)`, `comment(task_id)` | `app/schema.sql`; §4.8.2 |
| Concurrency | one process, threaded request handling by default under `flask run` (`--with-threads`, default `True`), each request taking its own connection from `flask.g` | `flask/cli.py:919-921`; `app/db.py:105-134` |
| Worst-case wait | 30 seconds on any statement that must wait for another connection's write lock, after which the request ends on the 500 page | `app/db.py:57-62` |
| Page weight | bounded by row count; the task list is unpaginated and re-reads every matching row on each request, so its cost grows linearly with the table | `app/services/tasks.py:231` (`ORDER BY t.id`, no `LIMIT`); sizes in §5.4.5 |

The only performance *failure* signature the system produces is therefore diagnostic rather than numeric: a 500 whose traceback names `database is locked`, meaning a statement waited out the 30-second bound (`app/db.py:57-62`). The design deliberately absorbs the common contention case instead of failing it — WAL lets a reader work from the last committed snapshot while a writer holds the lock, which is the behaviour `tests/test_dashboard.py:712-749` pins by opening an exclusive write transaction on a second connection and asserting the dashboard still renders its four cards.

#### 6.5.3.3 Business Metrics

These are the only metrics the system truly has, and they are the reason the interface is usable as a status surface. All four are recomputed from the `task` rows on every dashboard render; none is stored, exported or retained, so there is no history — a figure describes the moment the page was generated and nothing else.

| Metric key | Definition | Computation | Surfaced as |
|---|---|---|---|
| `total` | every task row, whatever its status or assignee | `SELECT COUNT(*) FROM task` inside the render's snapshot | `Total tasks` card, linking to the unfiltered list |
| `completed` | tasks whose status is `completed` | one grouped `COUNT(*) … GROUP BY status`, read through `TASK_STATUSES` | `Completed` card, linking to `?status=completed` |
| `pending` | tasks whose status is `pending` | the same grouped pass | `Pending` card, linking to `?status=pending` |
| `in_progress` | tasks whose status is `in_progress` | the same grouped pass | `In progress` card, linking to `?status=in_progress` |

Three derived business measures exist alongside those four and are worth naming because they carry the product's time semantics rather than a count:

| Measure | Definition | Computation | Surfaced as |
|---|---|---|---|
| Unfiltered list total | the row count behind the task list's result line | `total_task_count()`, the same `COUNT(*)` the dashboard's `total` uses | the result line on `GET /tasks` |
| Deadline state | `overdue`, `today`, `soon` or none, for a task that is not `completed` | comparison against one `reference_day()` per render; `soon` spans today through today + 6 (`SOON_WINDOW_DAYS = 6`) | the word beside every deadline in the list and on the detail page |
| Dataset composition | one project, five members, twelve tasks, eight comments in the sample set | counted by the loader at seed time | the `seed-db` summary line on stdout |

Three properties make these counts trustworthy as evidence of system state, and all three are enforced rather than assumed. First, the status set is closed by a schema `CHECK` constraint, so the three buckets are exhaustive and mutually exclusive and `total` must equal their sum (`app/schema.sql`). Second, the four figures come from one snapshot: the two statements run inside one deferred transaction, so a write committed between them cannot produce a total one larger than the buckets (`app/services/metrics.py:20-28`, `:88-117`). Third, an empty bucket renders `0` rather than being omitted, so a card never reads blank (`app/templates/partials/_metric_card.html:22-25`).

What these metrics cannot do is show a trend, because a count exists only for the instant the page was rendered. Nothing samples them on a schedule, nothing stores yesterday's value, and nothing would notice a table that had silently emptied — the dashboard would simply read `0` and render its empty state.

#### 6.5.3.4 SLA Monitoring

**The repository declares no service-level objective, and therefore nothing monitors one.** This is stated in §4.8.1 and confirmed by inspection: no latency, throughput, availability, error-rate or data-volume target appears in any file, and no component measures, reports or enforces one. There is no synthetic transaction, no uptime recorder and no error-budget calculation.

| Service-level aspect | Declared in the repository | Enforced by | Monitored |
|---|---|---|---|
| Availability | none | nothing; a single process is either listening or not | no |
| Response latency | none | nothing | no |
| Throughput or concurrency limit | none | one process with threaded request handling; SQLite serialises writers | no |
| Error rate | none | nothing | no |
| Recovery-time objective | none | the time to restart one process or run one command (§5.4.6) | no |
| Recovery-point objective | none | the last committed statement; the database is treated as disposable | no |
| Data volume or retention | none | nothing; rows are deleted only by `init-db` or `seed-db` | no |
| Support or response time | none | nothing | no |

Three quantitative bounds the code *does* declare are often mistaken for service levels, so they are separated out here. None is a target and none is measured:

- `BUSY_TIMEOUT_SECONDS = 30.0` bounds how long one statement waits for another connection's lock before failing; it is a bound on waiting, not a latency objective, and a request may legitimately consume all 30 seconds (`app/db.py:57-62`).
- The four-way HTTP response protocol (302, 200-with-field-errors, 400, 404, 405, 500) fixes *what* a caller receives for each outcome, not how fast or how often (`app/__init__.py:182-214`; §4.7.1).
- `fail_under = 85` with `precision = 2` is a build-time quality gate over branch coverage of `app`, enforced by `python -m pytest`; it measures the test suite, not the running service (`pyproject.toml:12-30`).

Because no objective exists, SLA monitoring is not a gap to be closed by configuration — it would first require someone to state the objective. The practical substitute is the health probe in §6.5.3.1 evaluated on whatever cadence the operator chooses, plus the alert matrix in §6.5.2.4, which is an operator convention rather than a commitment.

#### 6.5.3.5 Capacity Tracking

**No capacity is tracked.** Nothing records the database size, the row count over time, the number of open connections, memory use, file-descriptor use or log growth. The single resource whose exhaustion actually breaks the application is the filesystem holding the SQLite file, and the only signal for it is `df` when the operator chooses to look.

| Resource | Bound the code sets | How it grows | How to inspect |
|---|---|---|---|
| Database file | one file at `DATABASE`, default `instance/taskboard.sqlite3`; no size limit, no archival, no vacuum | one row per task, comment, member or project save, plus index pages; never shrinks except when `init-db` or `seed-db` recreates the file | `du -h instance/taskboard.sqlite3*` |
| WAL and SHM sidecars | written beside the database by `PRAGMA journal_mode = WAL`; checkpointed by SQLite, never by the application | a checkpoint holds them near the last-committed snapshot; a long-lived read can keep the WAL large | `ls -l instance/` |
| Write concurrency | one writer at a time, by SQLite's own locking; a contending statement waits up to 30 seconds | contention scales with concurrent writers, and the default deployment has one operator | the `database is locked` traceback in the log |
| Reader concurrency | one connection per request, cached on `flask.g` and closed at teardown | bounded by the server's thread count, one process | `app/db.py:105-134`, `:290` |
| Task-list response size | none — the list is unpaginated and re-reads every matching row | linear in the number of tasks; a 12-row list already renders 18.9 KB (§5.4.5) | the access log's absence of size, or a browser's network panel |
| Log file | none — no rotation, no retention | unbounded when stderr is redirected to a file | `du -h taskboard.log` |
| Temporary space during a rebuild | none — `init-db` and `seed-db` drop and recreate in place | constant, but a rebuild discards every row (§5.4.3) | the command's own output |

The capacity posture follows from the product's model rather than from a capacity plan: the database is treated as disposable and regenerable in one command (`app/schema.sql` carries its own drops; `.gitignore` excludes `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars), so the usual capacity question — "how do we keep this dataset as it grows?" — has no answer in the code because the code assumes nobody needs to. The one dimension the design leaves unguarded is the unpaginated task list, whose cost grows linearly with the table and which nothing measures (`app/services/tasks.py:231`).


### 6.5.4 Incident Response

**No incident-response process exists in the repository.** There is no on-call rotation, no paging integration, no incident log, no severity taxonomy, no runbook directory, no post-mortem template and no improvement tracker: no `.github/` directory exists (so no issue or pull-request template), no `CONTRIBUTING`, `CHANGELOG` or `SECURITY` file exists at any depth, and a search of every Python, template, stylesheet and SQL file for `TODO`, `FIXME`, `XXX` or `HACK` returns nothing. The five sub-sections below therefore describe the single-operator response that the deployment implies, marked as convention wherever it is not implemented, and ground every step in a command or a recovery procedure the code already provides.

#### 6.5.4.1 Alert Routing

**Nothing routes.** There is no routing table, no notification transport and no second role to route to: the deployment is one operator on one host (§3.6.3), so detection, triage and remediation are the same person, and the only channel is the terminal the process was started from plus the browser the operator uses.

| Severity | Signal | Routed to | Channel |
|---|---|---|---|
| Critical | process not listening; 500 on every request; start-up refusing to complete | the operator who started the process | the terminal holding stderr, and the browser showing a connection failure or the 500 page |
| High | repeated `ERROR in app:` records; a `database is locked` traceback | the same operator | the same terminal, on next inspection |
| Medium | disk or log growth past the §6.5.2.4 thresholds; an unusable `DATABASE` at start-up | the same operator | `df -h`, `du -h`, and the one-line `Error:` output at start-up |
| Low | a single 400 or 404 on a mistyped or stale URL | nobody — the page itself explains the rejected value and offers the way back | the 400/404 page rendered in the reviewer's browser |

The distinction that matters in this table is the last row: a client error is answered by a page that names what was wrong and links back to the dashboard, so it needs no operator attention at all. Conversely, a 500 reaches a human only if the reviewer reports it — the page deliberately carries "no error id and no log excerpt" (`app/templates/errors/500.html:17-19`), so the reviewer has nothing to quote beyond "it said Internal Server Error". Routing in practice is therefore the reviewer telling the operator, and the operator finding the corresponding `Exception on <path> [<method>]` record by timestamp.

#### 6.5.4.2 Escalation Procedures

**No escalation policy exists.** There is no on-call schedule, no paging tier, no management path and no time-based escalation: nothing in the repository names a role, an owner or a contact. What exists is a ladder of technical remedies ordered by cost, and it is the sequence a single operator follows when the health probe starts failing.

| Level | Trigger | Action | Expected effect |
|---|---|---|---|
| 1 — Observe | health probe fails once, or a 500 is reported | reproduce with `curl -fsS -o /dev/null -w '%{http_code}' http://127.0.0.1:5000/`; read the last `ERROR in app:` block in the log | distinguishes "process down" (exit 7) from "database broken" (HTTP 500) |
| 2 — Restart | probe fails repeatedly, or the process is absent | stop and restart `python -m flask --app app run --host 127.0.0.1 --port 5000`; the schema bootstrap runs again at start-up | clears a stuck process; the next request opens a fresh connection |
| 3 — Rebuild data | restart does not help, or start-up reports `DATABASE ... cannot be used` | delete the database file and run `flask --app app seed-db` (or `init-db` for an empty schema) | restores a working schema; every prior row is discarded |
| 4 — Restore from copy | the data must be preserved | stop the process, copy the database file together with its `-wal` and `-shm` sidecars back into place, restart | restores the last copied state; anything written after the copy is lost |
| 5 — Escalate outward | the filesystem is full or failing, or the host is lost | hand off to whoever owns the host, with the log file and the `df -h` output | outside the application's scope; the application holds no credentials and no external dependency to coordinate |

Two properties of this ladder follow from the design rather than from policy. First, restart is safe and cheap: nothing is written at import time, the schema bootstrap is idempotent (`ensure_schema` returns without work once the `task` table exists), and an interrupted request leaves no partial row because every write is a single statement (`app/db.py:196-218`; §4.7.3). Second, the escalation never involves a rollback of a deployment, because there is no deployment artifact to roll back — the process runs the package imported in place, so the remedy for a code fault is a change in the working tree and a restart.

#### 6.5.4.3 Runbooks

The runbooks below are the operator procedures the code and this repository already support. Every command in them is one the application provides or one the platform provides; none requires a tool the project does not have.

| Symptom | Diagnostics | Remedy | Residual impact |
|---|---|---|---|
| Browser cannot connect on the port | `curl -fsS -o /dev/null http://127.0.0.1:5000/` exits 7; `ps` shows no flask process | start `python -m flask --app app run --host 127.0.0.1 --port 5000`; read the first two INFO records to confirm the schema state | in-flight flash messages are lost with the process; no data loss |
| Every page answers the 500 view | the log holds `Exception on <path> [<method>]` with a traceback | follow the traceback's last application frame; if it names `get_db` and `sqlite3.DatabaseError`, go to the corrupt-file row | requests fail for the duration; nothing is retried automatically |
| Traceback says `database is locked` | another connection — a `seed-db` run, a `sqlite3` shell, a backup copy — held the write lock past the 30-second busy timeout (`app/db.py:57-62`) | wait for the holder to finish, then resubmit; the next request takes a fresh connection | the failed request's write did not happen; the reviewer resubmits |
| Traceback says `file is not a database`, or start-up exits 1 naming `DATABASE` | the file at the configured path is a directory, is empty, or holds non-SQLite bytes | delete the file and run `flask --app app seed-db`, exactly as the error message instructs (`app/db.py:86-94`) | every row that was in the file is lost |
| Dashboard reads zero tasks but the data was there | the file was recreated by `init-db` or replaced by a seed run | `flask --app app seed-db` to restore the sample dataset, or restore a copy | rows written between the reset and the restore are lost |
| Operator does not know which database file is in use | set the `app` logger to DEBUG before the factory runs | the DEBUG record `Serving database at %s` names the resolved absolute path (`app/__init__.py:217`; `tests/test_config.py:253-274`) | none; INFO records stay free of the path |
| Writes fail while reads succeed | `df -h` on the database filesystem | free space, then restart; SQLite reports a full disk as an operational error that reaches the 500 handler | the failed write did not happen |
| A filter URL answers 400 | the 400 page describes every rejected parameter, joined with semicolons | correct the query string; no operator action | none — a client error, not an incident |
| A stale bookmark answers 404, or a write action answers 302 | expected behaviour: the 404 page offers the way back, and a `GET` of a write-only action is redirected to its task page (`app/__init__.py:197-214`) | none | none |

Three of these runbooks have a property worth stating explicitly, because it changes what the operator may safely do. `init-db` and `seed-db` both **discard every row** — the schema file carries its own child-first `DROP TABLE IF EXISTS` statements, and the sample loader rebuilds the four tables (`app/db.py:179-193`; `seed.py`). Neither command is a repair for a damaged but valuable dataset; the only procedure that preserves rows is the restore-from-copy row, and it requires stopping the process so the database and its WAL sidecars are copied consistently (§5.4.6).

#### 6.5.4.4 Post-Mortem Processes

**No post-mortem process is defined.** There is no template, no incident register, no review cadence, no blameless-review convention and no action-item tracking — none of the files that would carry one exists.

What a post-mortem would have to work with is thin, and it is worth being precise about why:

| Evidence | Survives | Limitation |
|---|---|---|
| `ERROR in app: Exception on <path> [<method>]` plus traceback | in the redirected stderr file, with file and line for every application frame | present only if the operator redirected stderr; a terminal's scrollback is the alternative |
| The access lines around it | the same file, in write order | no duration, no request identifier, so two concurrent requests to one path cannot be told apart |
| The reviewer's account | the browser only | the 500 page shows the exception class and code and nothing else — no error id to quote |
| Row timestamps | `created_at` / `updated_at` on every row | no record of who changed a row or what a failed write attempted (§5.4.1) |
| Git history | 63 commits, including merged pull requests | correlates a change with an incident only by date |
| The test suite | 503 cases with an 85% branch-coverage floor | proves what was pinned, not what happened in production |

The minimum post-mortem the evidence supports is therefore four questions: what the reviewer saw and when, which `Exception on` record matches that time, which application frame in its traceback was the last one the product owned, and which test would have caught it. The last question is the only one that produces a durable artefact, and it is answered by adding a case to `tests/` — the one mechanism this repository has for turning a finding into a permanent guarantee (§6.5.4.5).

#### 6.5.4.5 Improvement Tracking

**No improvement tracker exists.** There is no issue tracker configuration, no backlog file, no defect log, no service-level review and no marker in the code: the search for `TODO`, `FIXME`, `XXX` and `HACK` across `app/`, `tests/`, `seed.py` and the templates returns nothing, which means the known gaps in this section are recorded only here.

Two feedback loops do exist, and both are local to the repository:

- **The test suite as the regression record.** `python -m pytest` runs 503 cases with branch coverage over `app/` and fails the run below 85% (`pyproject.toml:7-30`). A defect that becomes a test case is permanent; a defect that does not is not tracked anywhere.
- **The delivery documentation set.** `blitzy/documentation/` holds per-change project guides with risk assessments, open issues and prioritised next steps, which is where the project's non-code findings have historically been recorded.

If monitoring is ever raised above the §6.5.1 position, the gaps this section documents give the order of work, because each step makes the next one possible:

| Order | Gap | What closing it requires | Why first |
|---|---|---|---|
| 1 | No request identifier or duration | a `before_request`/`after_request` pair writing one structured record per request, and a log format that carries the fields | every later metric and every correlation depends on it, and the app currently registers no hooks at all |
| 2 | No health endpoint | one route returning 200 after a trivial read, plus a check for the write path | makes the §6.5.3.1 probe machine-consumable instead of a page scrape |
| 3 | No log sink or rotation | a handler or a shipper, and a retention policy | today the log lives only in a shell redirect, which is lost on restart and unbounded in size |
| 4 | No alert transport | a notifier fed by the §6.5.2.4 matrix | without a transport the matrix is a manual checklist |
| 5 | No metric or trace export | an exporter over the counters `dashboard_metrics()` already computes, and instrumentation of the statement path | the business metrics exist; only their exposure is missing |

Steps 1 and 2 are additive and cost the existing tests nothing beyond new cases; steps 3 to 5 introduce the first operational dependency the project would have, which is why §6.5.1 states the current position as a deliberate scope decision rather than an oversight.


### 6.5.5 Monitoring Architecture Diagram

The diagram below is the complete monitoring architecture, and it is small on purpose: one process, two output streams, one file. It shows what exists (solid edges) and what is absent (the dashed cluster at the right), so a reader can see that the shape is a straight line from the process to a human, with no collector, exporter, shipper or transport anywhere in it.

```mermaid
flowchart LR
    subgraph OperatorHost["Operator host - one machine"]
        Browser["Browser: links and form posts only"]
        subgraph FlaskProcess["Python process: python -m flask --app app run"]
            DevServer["Werkzeug development server, threaded, 127.0.0.1:5000"]
            AppLogger["app.logger at INFO, Flask default handler"]
            Handlers["400 / 404 / 500 handlers and the 405 redirect"]
            Aggregates["dashboard_metrics and total_task_count"]
        end
        Terminal["Operator terminal holding stderr"]
        LogFile["Optional shell redirect: taskboard.log"]
        DBFile[("instance/taskboard.sqlite3 with -wal and -shm")]
    end
    Absent["Not present: collector, metrics exporter, log shipper, trace agent, alert transport, retention policy"]
    Browser -->|"HTTP on loopback"| DevServer
    DevServer --> Handlers
    DevServer --> Aggregates
    Aggregates -->|"sqlite3 connection, WAL, 30 s busy timeout"| DBFile
    DBFile -->|"rows and counts"| Aggregates
    AppLogger -->|"three INFO and two DEBUG records"| Terminal
    DevServer -->|"one access line per request"| Terminal
    Terminal -.->|"operator redirects the same stream"| LogFile
    LogFile -.->|"read by grep, by eye and by nothing else"| Absent
    Aggregates -->|"four counts as HTML"| Browser
    Handlers -->|"error page as HTML"| Browser
```

Three properties of this architecture are what make the small surface workable:

- **The two streams interleave in write order.** The application log and the access log share one stderr, so a failure's `Exception on / [GET]` record and the `"GET / HTTP/1.1" 500 -` line that follows it are adjacent, which is the only correlation mechanism the system has (§6.5.2.3).
- **Every output is a by-product of serving a request or starting the process.** No component exists for the purpose of observation. The five log records are written when the schema is applied, the app is built or a seed completes; the counts exist because a page needs them; the error page exists because a failure must be readable.
- **Nothing in the diagram crosses the host boundary.** The database is a local file, the browser is on loopback, and the streams end at a terminal. No third-party endpoint, agent or managed service participates (§3.6.6).

The dashed edge is the whole gap: an operator can redirect the stream to a file, and nothing in the repository does anything with that file afterwards. Adding a retention policy, a shipper or a notifier is a change outside the application, which is why §6.5.4.5 orders that work behind request identification.


### 6.5.6 Alert Flow Diagram

Every outcome a request can have reaches a human by exactly one of three routes, and only one of them is automatic — the page the reviewer is shown. The diagram traces each outcome from the code that produces it to the person who acts on it, and it shows the point at which routing stops: there is no branch in which a component evaluates a condition and notifies someone.

```mermaid
flowchart TD
    Outcome{"How did the request end?"}
    Outcome -->|"read served"| Ok["Rendered page, 200, four counts or the task rows"]
    Outcome -->|"write accepted"| Flash["302 with one flash sentence, re-rendered by the next page"]
    Outcome -->|"client error handled"| Client["400 or 404 rendered inside the shell"]
    Outcome -->|"write-only action read by GET"| Redirect["302 to the task page the action belongs to"]
    Outcome -->|"unexpected exception"| Unhandled["Flask log_exception writes ERROR in app: Exception on path and method, with traceback"]
    Outcome -->|"unusable DATABASE at start-up"| Boot["ClickException: one Error line naming setting, path and fix"]
    Ok --> AccessOk["Access line with 200"]
    Flash --> AccessOk
    Redirect --> AccessOk
    Client --> AccessClient["Access line with 400 or 404, no application record"]
    Unhandled --> AccessChange["Access line with 500"]
    Unhandled --> Page500["500 page: exception code and name only, no error id"]
    Boot --> ExitOne["Process exits with status 1, nothing is served"]
    Page500 --> Reviewer["Reviewer sees Internal Server Error"]
    Reviewer -->|"tells the operator, quoting no identifier"| OperatorTty["Operator at the terminal"]
    AccessOk --> OperatorTty
    AccessClient --> OperatorTty
    AccessChange --> OperatorTty
    ExitOne --> OperatorTty
    OperatorTty --> Probe{"curl -fsS / -o /dev/null returns 0?"}
    Probe -->|"exit 7: connection refused"| StartFix["Runbook: start the process, confirm the two INFO records"]
    Probe -->|"exit 22 with HTTP 500"| ReadTrace["Runbook: read the last traceback in the log"]
    Probe -->|"exit 0"| NoAction["No incident recorded anywhere"]
    ReadTrace --> Repair["Restart, repair or replace the database file, or restore a copy"]
    Repair --> Verify["Re-probe the dashboard"]
    StartFix --> Verify
    Verify --> Test{"Can the failure recur?"}
    Test -->|"yes"| AddTest["Add a case to tests/ so the gate covers it"]
    Test -->|"no"| Close["Close with the log excerpt as the only record"]
```

The table below states, for each outcome, which artefacts survive it. The critical row is the second: a handled client error writes an application record **nowhere**, so a request that probes for missing pages or malformed filters leaves only the access line behind.

| Outcome | Application record | Access line | Route to a human |
|---|---|---|---|
| Read served, or write accepted | none | `200` or `302` | only if the reviewer reports something wrong |
| Client error handled (400, 404, 405 redirect) | none | `400`, `404`, `302` | the error page itself, rendered to the reviewer |
| Unexpected exception | `ERROR in app: Exception on <path> [<method>]` plus traceback | `500` | the 500 page, plus the operator's terminal |
| Unusable `DATABASE` at start-up | no log record; one `Error:` line on the CLI | none — no request is served | the operator, at start-up, before any traffic |
| Lock held past 30 seconds | the same `ERROR` record, traceback naming `database is locked` | `500` | the 500 page, plus the operator's terminal |

Two consequences are designed rather than accidental. The 500 page carries no error identifier and no log excerpt, so the reviewer cannot hand the operator anything to search by; the operator matches the report to the `Exception on` record by time and path, which works because the deployment is one operator and one host (§6.5.4.1). And because nothing evaluates a condition and notifies, the "no incident recorded" branch is the common one: a transient failure that the reviewer does not report leaves no trace beyond one ERROR record and one 500 access line in a file that nothing reads.


### 6.5.7 Dashboard Layouts

Two different artefacts are called a dashboard in this system, and only one of them exists. The **product dashboard** is the screen at `GET /`: four task counts, a task-area control and the project panel, rendered inside the shell. The **operational dashboard** — request rate, error rate, latency, resource usage — does not exist in any form, and no charting library is a dependency.

### Product Dashboard Layout

The page's structure is fixed by `app/templates/dashboard.html:55-104` inside the `base.html` shell: a header with the product name and three server-rendered navigation links, the flash region directly beneath it, the 1080-pixel content column, and a footer. Every region below is filled on each request; there is no client-side update, no polling and no script element anywhere in the template tree.

```mermaid
flowchart TD
    Request["GET / - dashboard.index"] --> Load["dashboard_metrics and get_project read on this request"]
    Load --> Header["Shell header: Taskboard, and nav links Dashboard / Tasks / Project with Dashboard marked current"]
    Header --> Flash["Flash region, immediately below the header"]
    Flash --> H1["Level-one heading: Dashboard"]
    subgraph MetricRow["Metric grid - four linked cards, one row at width above 640px"]
        CardTotal["Total tasks"]
        CardDone["Completed"]
        CardPending["Pending"]
        CardProgress["In progress"]
    end
    H1 --> CardTotal
    CardTotal --> CardDone
    CardDone --> CardPending
    CardPending --> CardProgress
    CardProgress --> TasksDecision{"metrics.total greater than zero?"}
    subgraph TasksArea["Tasks section"]
        CreateOnly["Create task - the one primary button"]
        TasksEmpty["Empty state: No tasks yet, the seed-db command, Create the first task"]
    end
    TasksDecision -->|"yes"| CreateOnly
    TasksDecision -->|"no"| TasksEmpty
    CreateOnly --> ProjectDecision
    TasksEmpty --> ProjectDecision
    subgraph ProjectArea["Project section"]
        ProjectList["Definition list: Name, Description, Start date, End date"]
        ProjectEmpty["Empty state: No project details yet"]
        EditSecondary["Edit project details - secondary button in both states"]
    end
    ProjectDecision{"project row present?"} -->|"yes"| ProjectList
    ProjectDecision -->|"no"| ProjectEmpty
    ProjectList --> EditSecondary
    ProjectEmpty --> EditSecondary
    EditSecondary --> Footer["Shell footer"]
```

| Region | Renders | Data source | Behaviour |
|---|---|---|---|
| Header and navigation | product name plus `Dashboard`, `Tasks`, `Project` links; the current one marked with `aria-current="page"` from `request.endpoint` | `base.html:60-69`, URLs built by `app_path` | server-rendered only; marks follow the endpoint, never the status |
| Flash region | at most one confirmation sentence after a write | `partials/_flash.html`, session cookie | one-shot: consumed by the page it lands on |
| Metric grid | four cards, count above label, each card one link into the filtered task list | `dashboard_metrics()` — one grouped aggregate plus one `COUNT(*)` in one snapshot | the only interactive elements; a card never renders blank |
| Tasks section | either one `Create task` button or the empty state with the seed command | `metrics.total` | exactly one create control renders, never both |
| Project section | definition list of name, description, start and end date, or the empty state | `get_project()` — one row constrained by `CHECK (id = 1)` | `Edit project details` is secondary in both states, because the page's primary action is creating a task |
| Footer | one sentence describing the product | literal text in `base.html:74-76` | static |

The layout is defined entirely by the stylesheet: `.stack` for the vertical rhythm, `.grid` for the four-card row with its column count held in the `--grid-columns` custom property, and `.metric` for the card itself, which swaps border and shadow on hover so the link is discoverable without relying on colour (`app/static/css/app.css:421-491`). Below 640 pixels the single media query switches the grid to `--grid-columns-narrow`, widens the content padding down, and lets filter controls take a full line; nothing else about the layout changes (`app/static/css/app.css:862-887`). The dashboard deliberately does not repeat the task table, its filter bar or the per-row controls — those live only on `/tasks` (`app/templates/dashboard.html:17-23`).

### Operational Dashboard

No operational dashboard exists, and the repository has no panel, chart, gauge or time series to draw. The panels an operational dashboard would need are listed below with the honest note of what source exists today; only the last row has any data behind it, and that data is not a series.

| Panel | Would show | Source that exists today |
|---|---|---|
| Request rate and status mix | requests per interval split by 2xx, 3xx, 4xx, 5xx | the access lines in the log file, per request, with no aggregation tool |
| Error rate | `ERROR in app:` records per interval | the log file, one record per unhandled failure |
| Latency | response time distribution per route | nothing — no duration is recorded anywhere |
| Saturation | database size, WAL size, free disk, thread count | `du -h` and `df -h`, sampled by hand |
| Business state | the four task counts, and the overdue/due-today counts behind the deadline words | `dashboard_metrics()` and `deadline_state()`, rendered as HTML only, recomputed per request with no history |
| Process health | listening or not; start-up succeeded or exited 1 | the health probe in §6.5.3.1 and the exit status at start-up |

Until steps 1 and 3 of §6.5.4.5 close, an operational view can only be assembled outside the application from the log file — which means it lags, it holds no durations, and it disappears if the operator starts the process without redirecting stderr.


### 6.5.8 References

- `app/__init__.py` — the factory: logger raised from NOTSET to INFO with no handler added (`:123-130`), the five log-message constants (`:41-53`), the four error handlers installed on the application object (`:182-214`), the `_WRITE_ONLY_TASK_ENDPOINTS` set and its 405 redirect (`:58-87`, `:197-214`), the fail-fast schema bootstrap (`:168-172`), and the INFO and DEBUG start-up records (`:216-217`)
- `app/config.py` — the five configuration keys and their defaults (`:53-59`), showing no log-level, timeout or metrics key exists; `DEV_SECRET_KEY` and `DEFAULT_DATABASE`; `resolve_database_path` anchoring the path to the repository root
- `app/db.py` — `BUSY_TIMEOUT_SECONDS = 30.0` (`:57-62`), the `get_db()` connection settings including WAL and foreign keys (`:105-134`), the schema-applied INFO record (`:193`), `unusable_database_error` and its one-line `ClickException` (`:221-246`), the `init-db` and `seed-db` commands with the seed INFO and DEBUG records (`:249-292`), and the teardown registration (`:290`)
- `app/services/metrics.py` — `dashboard_metrics()` and `total_task_count()`: the four metric keys, the one-snapshot deferred transaction, and the rollback in `finally` (`:41-118`)
- `app/services/projects.py` — `get_project()` as the dashboard's third statement and the `CHECK (id = 1)` single-row rule (`:49-59`)
- `app/services/tasks.py` — the unpaginated task list (`ORDER BY t.id` with no `LIMIT`, `:231`) behind the capacity discussion
- `app/services/__init__.py` — the layering contract that keeps services free of Flask request context, which is why no request-level observation exists below the blueprint
- `app/blueprints/dashboard.py` — the single route `GET /` and the per-render service calls behind the de-facto health check (`:37-55`)
- `app/blueprints/tasks.py` — the `/tasks` route rules, including `POST /tasks/<int:task_id>/status` (the only path containing "status")
- `app/templating.py` — `SOON_WINDOW_DAYS = 6` and the deadline-state vocabulary (`:71-75`, `:222-256`), `reference_day()` cached on `flask.g` (`:152-178`), `app_path` building URLs without the request Host (`:304-330`)
- `app/schema.sql` — the closed status set and indexes that make the four counts exhaustive and mutually exclusive; the child-first drops that make `init-db` a complete rebuild
- `app/templates/base.html` — the shell: header, server-rendered navigation with `aria-current`, flash region, content column and footer (`:60-76`)
- `app/templates/dashboard.html` — the dashboard layout: metric grid, task area with mutually exclusive create/empty states, project panel (`:55-104`)
- `app/templates/partials/_metric_card.html` — the card macro, and the rule that an empty bucket renders `0` rather than blank (`:22-25`)
- `app/templates/partials/_flash.html` — the `role="status"` / `role="alert"` confirmation region
- `app/templates/errors/500.html` — the unhandled-error page: generic code, name and description only, and the statement that monitoring "this tool does not have" (`:4-19`)
- `app/templates/errors/` — the three error pages rendered by the 400, 404 and 500 handlers
- `app/static/css/app.css` — `.stack`, `.grid` with `--grid-columns`, `.metric` (`:421-491`), and the single `@media (max-width: 640px)` breakpoint that switches the grid to `--grid-columns-narrow` (`:862-887`)
- `seed.py` — the loader that prints the one summary line on stdout (`:446-449`) and imports nothing from the application
- `Welcome.py` — searched for observability vocabulary; prints a single line and is imported by nothing
- `pyproject.toml` — the test and coverage configuration: `addopts` with branch coverage (`:12`), `fail_under = 85` with `precision = 2` (`:21-24`)
- `requirements.txt` — the seven runtime pins, including blinker 1.9.0 for the `got_request_exception` signal (`:14`), and the absence of any observability library
- `requirements-dev.txt` — the test-time pins, confirming no metrics, tracing or alerting client among the 18 non-blank lines
- `.gitignore` — `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars, which establish the database's disposability behind the capacity and recovery positions
- `tests/test_config.py` — the pinned logging contract: the INFO start-up record naming no path (`:225-250`), the DEBUG resolved-path record (`:253-274`), and the unusable-`DATABASE` one-line error
- `tests/test_dashboard.py` — the WAL read-through-write-lock case (`:712-749`) and the 500 page rendered inside the shell with nothing of the exception (`:758-800`)
- `tests/test_seed.py` — the `seed-db` log record that names no database path (`:598-618`)
- `tests/` — the 503-case suite with the 85% branch-coverage floor, the only automated feedback loop the project has
- `blitzy/documentation/` — the non-executable delivery documentation set, where the project's non-code findings and open issues are recorded
- `flask/app.py` (Flask 3.1.3, installed dependency source) — `log_exception` writing `Exception on <path> [<method>]` at ERROR with `exc_info` (`:864-877`) and `handle_exception` calling it before the 500 handler (`:811-861`)
- `flask/logging.py` (Flask 3.1.3, installed dependency source) — the default `StreamHandler` on `wsgi_errors_stream` and its `[%(asctime)s] %(levelname)s in %(module)s: %(message)s` format (`:52-55`)
- `flask/cli.py` (Flask 3.1.3, installed dependency source) — `--with-threads` defaulting to `True`, which fixes the dev server's one-process, threaded concurrency behind the capacity discussion (`:918-1001`)


## 6.6 Testing Strategy

### 6.6.1 Testing Strategy Overview and Applicability

Detailed testing strategy **is** applicable to Taskboard, and it is delivered as a single executable pytest suite that gates every run. Taskboard is not a trivial library: it is a server-rendered Flask 3.1.3 application whose request path spans a blueprint, a form parser, a service function, a SQLite statement and a Jinja template, and it exposes nine application URL rules in twelve method-and-path shapes plus the static route (`app/blueprints/dashboard.py:37`, `app/blueprints/project.py:71`, `app/blueprints/tasks.py:307-516`). The repository therefore carries a real suite — `tests/` holds eight test modules plus one fixture module, 8,260 lines in total, expanding to **503 collected cases, all passing** — and every invocation of the documented command measures branch coverage over `app/` against an 85% floor.

The strategy is a bottom-up pyramid with an unusually heavy middle: pure rules, configuration and the dataset loader are proven by direct function calls; the HTTP surface, persistence and rendering are proven in process through `flask.testing.FlaskClient`; and no layer above that exists, because the product ships no client-side JavaScript, no live-server requirement and no browser-facing build step (`app/static/` contains only `css/app.css`).

#### Verification Snapshot

Every figure in this table was reproduced on this checkout with the repository's own configuration.

| Metric | Measured value | Source of truth |
|---|---|---|
| Collected cases | 503 passed, 0 failed, 0 skipped, 0 xfailed | suite run of `tests/` |
| Test functions and size | 225 `test_*` functions, 94 `@pytest.mark.parametrize` decorators, 8,260 lines | `tests/conftest.py` + eight `tests/test_*.py` |
| Branch coverage of `app/` | 99.62% (832 statements, 228 branches, 2 missed, 2 partial) | `[tool.coverage.*]` in `pyproject.toml` |
| Enforced floor | `fail_under = 85`, compared at `precision = 2` | `pyproject.toml:20-25` |
| Wall clock, plain run | 20.9 s in-suite, 22.1 s process wall, ~94 MB peak RSS | suite run, Python 3.12.3 |
| Wall clock, gated run | 27.4 s in-suite, 29.7 s process wall, ~102 MB peak RSS | suite run under `--cov=app --cov-branch` |
| Slowest observed unit of work | 0.10 s setup (`test_comments.py::test_detail_lists_the_seeded_conversation_oldest_first`) | pytest `--durations=8` |
| Gate outcome on a clean tree | exit 0, `Required test coverage of 85.0% reached. Total coverage: 99.62%` | documented command |
| Gate outcome when the floor is raised | exit 2, `Coverage failure: total of 99.62 is less than fail-under=100.00` | `coverage report --fail-under=100` |

#### Testing Strategy Invariants

Four properties hold across every one of the 503 cases and are what make the suite reproducible on an arbitrary machine and day.

| Invariant | How it is enforced | Evidence |
|---|---|---|
| One runner, one client, in process | `testpaths = ["tests"]` and `pythonpath = ["."]` let `app`, `seed` and `conftest` import as top-level modules under both `python -m pytest` and bare `pytest`; HTTP cases use Flask's own test client, never `pytest-flask` | `pyproject.toml:7-12`; `tests/conftest.py:1-12` |
| One isolated environment per test | `db_path` returns a path inside pytest's `tmp_path`; `app` builds `create_app({"TESTING": True, "SECRET_KEY": ..., "DATABASE": db_path})`; `seeded_client` seeds that same file through `seed.seed_database` | `tests/conftest.py:63-92` |
| Nothing leaks from the ambient host | The database path is passed as an absolute value that outranks the `DATABASE` environment variable; the session key is fixed so flash-cookie assertions are deterministic; a hard-coded English month table replaces `strftime("%b")` so a non-English `LC_TIME` cannot fail a correct render | `tests/conftest.py:29-60`; `app/config.py` |
| One gate, always applied | `addopts = "--cov=app --cov-branch --cov-report=term-missing"` runs coverage on every invocation, and `fail_under` turns a shortfall into a non-zero exit rather than a warning | `pyproject.toml:12-24` |

#### Delivered Test Types, and What Is Deliberately Absent

| Test type | Position | Basis |
|---|---|---|
| Unit | Delivered — 195 cases in `test_validation.py`, `test_config.py`, `test_seed.py`, plus direct cases inside four HTTP modules | §6.6.2 |
| Integration (HTTP, database, CLI) | Delivered — 308 cases through the test client and CLI runner against a real SQLite file | §6.6.3 |
| End-to-end (browser automation) | Not applicable as delivered — the suite substitutes in-process HTML assertions; no browser, driver or live server is used or declared | §6.6.4.2 |
| Performance / load | Not applicable — no timing threshold is asserted anywhere; the only timing behaviour under test is lock tolerance, not latency | §6.6.4.4 |
| Cross-browser | Not applicable — the deployment surface is server-rendered HTML with one stylesheet and no script | §6.6.4.5 |
| Pipeline-gated execution | Not applicable — the checkout contains no CI definition of any kind | §6.6.5.1 |

Three boundaries of the measured coverage are worth stating plainly, because they are properties of the configuration rather than of the tests. `source = ["app"]` means `seed.py`, `Welcome.py` and the root scripts are never measured, so `seed.py`'s thorough testing in `tests/test_seed.py` does not appear in the report. `testpaths = ["tests"]` means nothing outside `tests/` is collected, and `Welcome.py` accordingly has no test at all. And the two missed statements — `app/db.py:216` (`ensure_schema` returning `False` when the table set already exists, a path the factory never takes because it bootstraps once per process) and `app/services/members.py:57` (`get_member` returning `None` for an id outside SQLite's integer range, which `app/validation.py` always resolves first) — are the whole of the gap.


### 6.6.2 Unit Testing

Three of the eight modules test `app` without any HTTP object at all, and four HTTP modules add direct unit cases beside their request-driven cases for branches a request cannot reach. The unit layer exists because `app/validation.py` is the only module that decides what a submission means, `app/config.py` is the lowest layer the factory reads, and `seed.py` opens its own connection — each is provable faster and more precisely by calling it than by driving a request.

| Unit module | Subject | Collected cases | Execution surface |
|---|---|---|---|
| `tests/test_validation.py` | All four form/filter parsers, `parse_iso_date`, `is_valid_status`, `resolve_member_id` | 141 | Plain `MultiDict` in, both halves of the answer asserted |
| `tests/test_config.py` | `app/config.py` plus factory start-up, logging and unusable-database translation | 16 | Direct calls and `create_app`, environment set with `monkeypatch` |
| `tests/test_seed.py` | `seed.SAMPLE_DATA` and `seed_database`, plus `init-db` / `seed-db` | 38 | Direct calls on a `tmp_path` file; `app.test_cli_runner()` for the commands |
| Direct cases inside HTTP modules | Four Jinja filters, the comment service's missing-parent path, `dashboard_metrics` inside an application context | counted in their modules | Function or context-level calls |

#### Testing Frameworks and Tools

The toolchain is deliberately minimal and exhaustively pinned. `requirements-dev.txt` installs the runtime closure with `-r requirements.txt` and adds exactly seven test-time packages, each with a one-line justification beside its pin.

| Package | Pinned version | Role in the suite |
|---|---|---|
| `pytest` | 9.1.1 | Runner: fixtures, `parametrize`, plain `assert`; no Flask plugin (`requirements-dev.txt:6`) |
| `pytest-cov` | 7.1.0 | Runs the suite under coverage and applies the gate configured in `pyproject.toml` |
| `coverage` | 7.17.0 | Measurement engine, run with branch measurement over `app` |
| `iniconfig`, `packaging`, `pluggy`, `Pygments` | 2.3.1, 26.3, 1.7.0, 2.21.0 | Configuration parsing, version comparison, plugin hooks, assertion highlighting |

Everything else the tests use belongs either to the product's own runtime pins or to the standard library: `flask.testing.FlaskClient` and `app.test_cli_runner()` for the two execution surfaces, `werkzeug.datastructures.MultiDict` and `werkzeug.exceptions.BadRequest` (3.1.9) to hand parsers production-shaped input, and `sqlite3` for independent read-back. No assertion library, mocking framework, factory library, freezegun, Hypothesis, Selenium, Playwright or lint/type gate is declared anywhere in the repository.

#### Test Organization Structure

```text
tests/                 # single flat package, no __init__.py, no sub-packages
  conftest.py          # four chained fixtures + three shared constants, no tests
  test_config.py  test_seed.py  test_validation.py          # unit layer
  test_dashboard.py  test_tasks.py  test_filters.py
  test_comments.py  test_project.py                          # HTTP layer
```

Modules divide by subject, not by size: `test_tasks.py` is 2,388 lines because the task screens are seven views over nine endpoints, while `test_comments.py` is 803 lines because the comment workflow is one endpoint and five outcomes. Each module opens with a docstring that states its scope and, just as importantly, what it deliberately does not assert — `tests/test_filters.py:32-39` refuses to assert that selects submit themselves (the application ships no script) and refuses to hold any literal count or date; `tests/test_dashboard.py:20-24` refuses to assert heading depth or the absence of a table, because that is the template's judgement.

`tests/conftest.py` is the whole shared contract: `db_path` → `app` → `client`/`seeded_client`, with `DATABASE_FILENAME`, `TEST_SECRET_KEY` and `MONTH_ABBREVIATIONS` held once. There is no `pytest.ini`, `setup.cfg`, `tox.ini` or root `conftest.py`; `pyproject.toml` alone owns `sys.path` and the coverage gate, which `tests/conftest.py:7-11` states explicitly so no file overrides another.

#### Mocking and Test Double Strategy

The suite mocks the clock, the failure, and the import system — never the database, the framework or a service that a case is meant to exercise. `monkeypatch.setattr` appears exactly five times in 8,260 lines.

| Double | Where | What it isolates |
|---|---|---|
| `Clock` / `SteppingDate` classes patched over `templating.datetime` and `task_service.date` | `tests/test_filters.py:732-736`, `tests/test_tasks.py:1597` | Proves the deadline reference day is read exactly once per request, so the filter and the row indicator cannot disagree |
| `failing_metrics` patched over `app.blueprints.dashboard.dashboard_metrics` | `tests/test_dashboard.py:779` | Forces the 500 page and proves the exception text never reaches the response |
| `builtins.__import__` refusal plus `sys.modules` deletion | `tests/test_seed.py:547-548` | Proves `seed.py` imports nothing from Flask or `app`, so it cannot hide application wiring |
| `monkeypatch.setenv` / `delenv` / `chdir` | `tests/test_config.py:118-209` | Environment-variable precedence, empty-treated-as-unset, and working-directory independence of path resolution |

Two test-double patterns replace what other suites would mock. First, the **real** SQLite file inside `tmp_path` is the double for persistence: no repository, connection or query is ever stubbed, and the row a request wrote is read back through `app.db.get_db` — the connection the application itself uses (`tests/test_project.py:25-27`). Second, contention is **simulated rather than mocked**: `test_dashboard_reads_through_a_write_lock_held_by_another_connection` opens a second connection, takes the write lock, and asserts the dashboard still returns its four cards (`tests/test_dashboard.py:712`), which exercises the real WAL setting and busy timeout in `app/db.py`.

An autouse `clean_environment` fixture in `tests/test_config.py:114-119` deletes `DATABASE` and `SECRET_KEY` with `raising=False` for every case in that module, so no developer shell setting can influence a configuration assertion.

#### Code Coverage Requirements

Coverage is measured on every run, over the `app` package only, with branch measurement on:

```toml
addopts = "--cov=app --cov-branch --cov-report=term-missing"
fail_under = 85   # applied from [tool.coverage.report]; never duplicated in addopts
```

Four decisions make the number mean what it says. `branch = true` counts a one-armed `if` that never falls through as partial rather than as covered. `source = ["app"]` keeps the figure honest about the product package and makes clear that `seed.py` is measured not at all. `precision = 2` is what makes the floor's exit decision match the printed total — at the default precision of 0, a total between 84.5% and 85% would round up to 85 and pass while still reporting the floor as unreached (`pyproject.toml:22-24`). And `exclude_lines` admits only `pragma: no cover` and the `if __name__ == .__main__.:` guard, so the two uncovered statements in the report are genuine gaps rather than hidden ones.

Per-module reality exceeds the floor everywhere: fourteen of the sixteen measured modules sit at 100.00%, and the two below it are `app/db.py` at 97.40% (one missed statement, one partial branch, line 216) and `app/services/members.py` at 90.91% (line 57). The target itself, its enforcement and the release-level gate are specified in §6.6.6.1 and §6.6.6.4.

#### Test Naming Conventions

A test name is a sentence stating the behaviour proven, in `test_<subject>_<behaviour>` snake_case, and it reads correctly as a failure line in the terminal:

```python
def test_create_rejects_a_deadline_before_the_project_start(seeded_client, app) -> None:
def test_the_deadline_filter_and_the_indicator_measure_one_reference_day(seeded_client, app) -> None:
def test_an_unusable_database_file_is_left_untouched(tmp_path: Path) -> None:
```

Parameter sets carry hyphenated ids so a failing case names the exact dimension rather than an index — `id="month-thirteen"`, `id="past-the-signed-64-bit-range"`, `id="no-such-row"`, `id="not-a-number"` (`tests/test_validation.py:79-110`, `tests/test_tasks.py:104-107`). Vocabulary the suite treats as a contract is spelled out as module constants with a comment saying why it is not imported: the sixteen `MSG_*` sentences in `tests/test_validation.py:43-60` and `tests/test_comments.py:56-59` exist precisely so that a reworded message fails the suite and is reviewed, instead of following `app/validation.py` silently. The same reasoning pins the bounds (`TITLE_LIMIT = 200`, `DESCRIPTION_LIMIT = 2000`, `COMMENT_BODY_LIMIT = 1000`, `PROJECT_NAME_LIMIT = 120`) and the status-label text in `tests/test_tasks.py:90-94`.

#### Test Data Management

No expected value in the suite is a snapshot of the current dataset. Titles, statuses, assignee emails and deadline positions come from `seed.SAMPLE_DATA`; ids are looked up by title through the same service function the views call; dates are computed from `date.today()` plus the dataset's own day offsets (`tests/test_tasks.py:11-24`). A dataset change therefore moves the expectations with it, and a failure means the application and the dataset disagree rather than that a fixture went stale.

```mermaid
flowchart TD
    A[seed.py SAMPLE_DATA<br/>1 project, 5 members,<br/>12 tasks, 8 comments] --> B[seed_database path<br/>resolves offsets against one date.today]
    B --> C[tmp_path/taskboard.sqlite3<br/>per-test file, schema from app/schema.sql]
    C --> D{Fixture in tests/conftest.py}
    D -->|app, client| E[empty schema]
    D -->|seeded_client| F[seeded rows]
    E --> G[HTTP request or direct call]
    F --> G
    G --> H[app service writes / reads]
    H --> C
    G --> I[assertions on status, markup,<br/>flash text]
    C --> J[independent read-back via<br/>app.db.get_db: query_one / query_scalar]
    J --> I
    K[seed_day helper reads the project's<br/>stored start_date minus start_offset] --> I
    C --> K
```

Four data-management rules make that derivation safe:

| Rule | Implementation | Why it matters |
|---|---|---|
| The reference day is recovered, never re-read | `seed_day()` computes the loader's day as the stored `start_date` minus the project's `start_offset` (`tests/test_seed.py:175-197`) | A run whose seeding and assertions straddle midnight still compares one day's rows with one day's expectations |
| Unstorable input is spelled out literally | Unparseable dates (`31-10-2026`, `2026-13-01`, `2026-02-30`, `20261026`, `2026-W43-1`), NUL-bearing strings, ids of `"9" * 21` and `"9" * 4301`, and the payload `<script>alert(1)</script>` | A shape the product must never store is a fact about the format, not about the data, so it belongs in the test |
| A hand-edited database is written through the application's own connection | `MALFORMED_DEADLINE = "2026-13-45"` is inserted with `get_db()` (`tests/test_tasks.py:116-119`) | Reachable only for a restored or hand-edited file, so the parser can never be used to create it |
| Raw bytes are posted where the client cannot carry them | The NUL-in-title case posts `b"title=QA nul\x00byte title&description="` with an explicit content type (`tests/test_tasks.py:1311-1315`) | A NUL cannot survive the form encoding Flask builds from a mapping, so the test bypasses it deliberately and asserts the stored length afterwards |

Teardown is pytest's own: `tmp_path` is removed when the case ends, and nothing else is created. The suite never touches `instance/taskboard.sqlite3` (`tests/conftest.py:3-5`), opens no socket and writes no artefact outside `tmp_path` except the `.coverage` data file that the coverage plugin produces in the repository root.


### 6.6.3 Integration Testing

The integration layer is where this suite invests most: 308 of the 503 cases drive the application through `flask.testing.FlaskClient` in process, and every one of them asserts two independent facts — the page the reviewer receives and the rows the database now holds. `tests/test_tasks.py:1-9` states the reason exactly: the two failure modes worth catching are a page that reports a change nothing stored, and a row that changed while the page says nothing did.

| HTTP module | Screens exercised | Collected cases |
|---|---|---|
| `tests/test_tasks.py` | `GET /tasks`, `GET /tasks/new`, `POST /tasks`, `GET /tasks/<id>`, `GET /tasks/<id>/edit`, `POST /tasks/<id>`, `POST /tasks/<id>/status`, `POST /tasks/<id>/assign` | 130 |
| `tests/test_filters.py` | `GET /tasks` with the status, assignee and deadline filters, singly and combined | 107 |
| `tests/test_project.py` | `GET` and `POST /project`, including the first-save upsert | 28 |
| `tests/test_dashboard.py` | `GET /` and the failure paths behind it | 25 |
| `tests/test_comments.py` | `POST /tasks/<id>/comments` and the detail conversation it lands on | 18 |

#### 6.6.3.1 Service Integration Test Approach

A case enters at the outermost boundary the product actually exposes and then checks each layer it crossed. The chain is uniform because the application's layering is: a blueprint parses the request, calls exactly one service function, and either flashes and redirects or re-renders at 200 (`app/services/__init__.py`). The test follows the same chain — post a form, assert the response, then open the application's own connection and read the row.

| Layer crossed | How the integration case proves it | Example |
|---|---|---|
| Blueprint dispatch and method routing | The request must reach the intended view; a HEAD probe must render what the GET renders | `test_a_head_request_answers_the_form_a_get_renders` |
| Parser and service ordering | A rejected form must re-render at 200 with the message beside the field **and** change no row | `test_rejected_create_rerenders_with_its_message` |
| Service write and read-back | The 302 target is followed and the stored row read through `app.db.get_db` | `test_a_valid_comment_is_stored_and_listed_last` |
| Template rendering | The flash sentence, the escaped entity, the accessible attribute or the card figure is read out of the returned HTML | `test_deadline_indicator_states_its_state_in_words` |

Two cases deliberately cross four boundaries to prove that a rule follows the data rather than the screen. `test_task_deadline_before_the_saved_project_start_is_rejected` saves a project start date through `/project`, then posts a task deadline before it and asserts the rejection — proving the deadline rule tracks the stored project rather than a default. `test_the_deadline_filter_and_the_indicator_measure_one_reference_day` proves the list filter and the row indicator share a single `date.today()` reading inside one request by installing a `SteppingDate` double that advances on each read (`tests/test_filters.py:698-760`).

The CLI is integrated the same way but through its own entry point: `init-db` and `seed-db` are driven with `app.test_cli_runner()` (not called as functions), because they are the commands the documented procedure tells an operator to run and a broken registration would otherwise leave the suite green (`tests/test_seed.py:8-11`).

#### 6.6.3.2 API Testing Strategy

The product exposes no JSON API; its HTTP surface is HTML forms and redirects. The strategy is therefore stated in terms of the shapes that surface can answer, and every shape is asserted with more than its status code.

| Response shape | Assertion standard | Cases asserting it |
|---|---|---|
| `302` after a successful write | Target parsed out of the `Location` header and compared to the expected path; the followed page must show the flash sentence; the row must be stored | 17 `Location` reads across the HTTP modules |
| `200` re-render after a rejection | Message present beside the field, submitted values preserved, `aria-invalid` set, and the stored row byte-identical to before | `test_rejected_project_post_changes_nothing`, `test_rejected_edit_leaves_the_stored_task_unchanged` |
| `400` for a malformed request value | The message names the offending parameter, the messages of the parameters that were fine are absent, and no list is rendered anyway | 8 explicit 400 assertions; `test_an_invalid_filter_value_is_rejected_naming_its_parameter` |
| `404` for an unknown or unbindable id | Both "no such row" and "id outside SQLite's 64-bit range" answer 404, and the out-of-range attempt writes nothing | 5 explicit 404 assertions; `test_an_id_beyond_the_integer_range_is_a_404` |
| `405` for a method mismatch | A GET or HEAD of a write-only task action is sent to the task's detail page; every other mismatch keeps the default 405 | `test_a_read_of_a_write_only_action_lands_on_its_task`, `test_a_method_mismatch_outside_the_task_actions_keeps_the_405` |
| `500` for an unhandled failure | The error page renders inside the shared shell and contains nothing of the exception | `test_an_unhandled_failure_renders_the_500_page_inside_the_shell` |

Two further API-level conventions are asserted rather than assumed. Redirect targets are verified by parsing the `Location` header, so a link built from request text would fail; the suite also never finds a `next` parameter, consistent with the blueprints building every target from `url_for`. And filter state survives a write: a quick action posted from a filtered list must return the reviewer to the same filtered page, which is checked by harvesting the hidden inputs out of the rendered form and posting exactly those (`tests/test_tasks.py:19-24`).

#### 6.6.3.3 Database Integration Testing

There is no stubbed data layer anywhere in the suite. Every integration case runs against a real SQLite file whose schema came from `app/schema.sql` through `db.ensure_schema`, opened by the application's single connection source.

| Database concern | How it is proven | Evidence |
|---|---|---|
| Schema bootstrap | The `app` fixture builds an empty database; the first request succeeds, which proves `ensure_schema` ran | `tests/conftest.py:69-79` |
| `CHECK` constraints | Boundary writes are attempted directly against the schema: member name/role lengths 1–80, project date shape and calendar validity, the single project row | `test_the_schema_carries_the_member_length_bounds`, `test_the_schema_carries_the_project_date_form` |
| Single-row project upsert | Two posts must leave one row, and a first post must create exactly one | `test_second_project_post_updates_the_same_row` |
| Referential integrity | Comments never become orphans — a service call for a missing task returns `None` and writes nothing | `test_add_comment_reports_an_unknown_task_as_none` |
| Id binding beyond the integer range | An id past `2**63 - 1` answers 404 / 400 rather than raising `OverflowError`, and a mutation on one writes nothing | `test_the_largest_representable_id_still_reaches_the_lookup`, `test_a_mutation_on_an_id_beyond_the_integer_range_writes_nothing` |
| WAL and busy timeout under contention | A second connection holds the write lock while the dashboard is requested; the four cards must still render | `test_dashboard_reads_through_a_write_lock_held_by_another_connection` |
| Derived figures read from the database | `total_task_count()` and `dashboard_metrics()` are read inside an application context and compared to the rendered cards and to the seeded row count | `test_total_task_count_is_the_seeded_row_count_and_the_dashboard_total` |

No elapsed time is asserted in the contention case, and the module says so: the property under test is that a read waits rather than failing, not how long it waits (`tests/test_dashboard.py:727`).

#### 6.6.3.4 External Service Mocking

There is nothing external to mock. `requirements.txt` is a closed runtime closure of seven Flask-family pins with no HTTP client, no cache, no queue and no cloud SDK; `app/` opens no socket and reads no remote resource; and the templates reference only the application's own stylesheet. The upstream refusals confirmed that the only outbound-looking dependency of any kind is the Flask development server itself.

| External interface | Doubled how | Consequence for the suite |
|---|---|---|
| Filesystem | pytest's `tmp_path`, plus `monkeypatch.chdir` for the working-directory case | No test writes to `instance/`; no fixed path is assumed |
| Environment variables | `monkeypatch.setenv` / `delenv` with an autouse cleanup fixture | Configuration cases are hermetically sealed from the developer's shell |
| System clock | `Clock` / `SteppingDate` doubles, plus `date.today()`-derived expectations everywhere else | Year- and month-independent; the one place a real date is used is the request under test |
| Locale | A literal twelve-month table in `tests/conftest.py:47-60` | A host whose `LC_TIME` differs still renders English months |
| Import system | `builtins.__import__` refusal for `seed` | Proves `seed.py` carries no application wiring |

Because no test performs I/O beyond `tmp_path`, the suite is valid with networking disabled and needs no sandbox, stub server or contract fixture.

#### 6.6.3.5 Test Environment Management

```mermaid
flowchart LR
    subgraph Runner[Runner process]
        Pytest[pytest 9.1.1<br/>pyproject addopts]
        Fixtures[tests/conftest.py<br/>db_path to app to client]
        Client[FlaskClient<br/>in process, no socket]
        CliRunner[app.test_cli_runner]
        Gate[pytest-cov 7.1.0 + coverage 7.17.0<br/>fail_under 85, precision 2]
    end
    subgraph Product[Product package under test]
        Factory[create_app]
        Views[app/blueprints]
        Parsers[app/validation.py]
        Services[app/services]
        Templates[app/templates, 14 files]
        Conn[app/db.py get_db]
    end
    subgraph State[Per-test state in tmp_path]
        File[(taskboard.sqlite3<br/>schema from app/schema.sql)]
        Sample[seed.SAMPLE_DATA<br/>1 project, 5 members,<br/>12 tasks, 8 comments]
    end
    Pytest --> Fixtures
    Fixtures --> Client
    Fixtures --> CliRunner
    Client --> Factory
    Factory --> Views --> Parsers --> Services --> Conn --> File
    Services --> Templates
    Sample --> File
    Client --> Gate
    CliRunner --> File
```

The environment is a single Python process. `create_app` runs per test rather than per session, so each case gets a fresh Flask app, a fresh schema and a fresh file; there is no session-scoped fixture, no database template to copy and no teardown hook — `app` simply yields and `tmp_path` is removed when the case ends (`tests/conftest.py:69-79`).

| Requirement | Value | Why it is fixed there |
|---|---|---|
| Interpreter | CPython ≥ 3.12 (`requires-python = ">=3.12"`); suite measured on 3.12.3 | `pyproject.toml:5` |
| Test packages | Seven exact pins from `requirements-dev.txt` | No range can shift a test's behaviour |
| Install command | `pip install -r requirements-dev.txt` | `requirements.txt:1-5` forbids installing the runtime file alone |
| Invocation | `./.venv/bin/python -m pytest` from the repository root | `requirements-dev.txt:3` |
| Environment variables | None required; the suite supplies `TESTING`, `SECRET_KEY` and an absolute `DATABASE` through `test_config` | `app/config.py` precedence: caller mapping outranks the environment |
| Network, browser, services | None needed or used | No driver, server process or container in the repository |
| Footprint | ~94 MB peak RSS plain, ~102 MB under coverage; 22 s and 30 s wall respectively | Measured on this checkout |
| Parallelism | Single process, single worker; no `pytest-xdist` dependency | §6.6.5.3 |

`TESTING: True` is the one configuration flag the fixtures set, and it is what turns an unhandled exception into a raised error inside the test rather than a rendered 500 for cases that are not about the 500 path.

#### 6.6.3.6 Security Testing Requirements

Security assertions are executable facts in this suite rather than a review checklist. Each row below names the property and the case that fails if the property is broken.

| Security property | Assertion | Evidence |
|---|---|---|
| Stored-XSS defence on output | A posted `<script>alert(1)</script>` is absent as literal text from the response, present in escaped form, and stored verbatim in the row | `test_a_comment_body_is_escaped_when_rendered` (`tests/test_comments.py:772-803`), `test_a_task_title_is_escaped_when_rendered`, `test_description_with_markup_is_stored_verbatim_and_rendered_escaped` |
| NUL truncation cannot desynchronise display and storage | A posted NUL is stripped by the parser, so the accepted value and the stored value are the same string and the stored length matches | `test_a_posted_nul_in_the_title_is_not_stored`, `test_task_text_drops_the_nul_character` |
| Numeric binding cannot raise into a 500 | Ids outside SQLite's signed 64-bit range, and runs past CPython's integer-digit limit, answer 400/404 and write nothing | `test_assigning_an_out_of_range_member_is_a_400`, `test_a_comment_on_an_id_beyond_the_integer_range_is_a_404` |
| No SQL text is assembled from input | Every service binds parameters; the parser cases feed member ids in six spellings, including signed, underscored and non-ASCII forms, to prove the shared resolution rule rejects what `int()` would have coerced | `test_resolve_member_id_is_the_rule_every_member_control_shares` |
| Untrusted `Host` header is contained | A request whose `Host` the routing layer refuses answers with the 400 page inside the shared shell | `test_a_host_label_is_answered_by_the_application_page_inside_the_shell` |
| Error pages leak nothing | A forced service failure renders the 500 page with no exception text, and the start-up log record carries no resolved database path at INFO | `test_an_unhandled_failure_renders_the_500_page_inside_the_shell`, `test_create_app_logs_the_start_up_event_without_the_resolved_path` |
| Session cookie posture | `SESSION_COOKIE_SAMESITE == "Lax"` and `SESSION_COOKIE_HTTPONLY is True` are asserted on the mapping the factory loads | `tests/test_config.py:128-129` |
| No redirect target from request text | Every redirect is built with `url_for`; the suite parses `Location` and finds no `next` parameter | `tests/test_tasks.py:758-763` |

Two security topics are absent by construction and are documented as such rather than tested: CSRF tokens (the application has no CSRF machinery, no `flask-wtf` dependency and no token field in any of the fourteen templates — a consequence of a single-user local deployment with no authentication) and authentication or authorisation (there are no users, sessions beyond flash messages, or access roles in the product).


### 6.6.4 End-to-End Testing

There is no browser in this project's test story, and no live server either. The end-to-end layer is therefore expressed as **journeys proven at the request boundary**: a reviewer's multi-screen path is replayed as a sequence of test-client requests against one seeded database, with the resulting pages and rows asserted at each step. That covers the workflow risk — that a change on one screen does not reach the next — without introducing a driver or a second process.

#### 6.6.4.1 End-to-End Test Scenarios

| Journey | Steps replayed through the client | Proving cases |
|---|---|---|
| First run with an empty database | Open `/` and `/tasks` before any data exists, then create the first task from the list's own create control | `test_empty_dashboard_reports_zero_for_every_card`, `test_unseeded_task_list_offers_to_create_the_first_task`, `test_task_can_be_created_before_the_project_details_exist` |
| Project details then a task deadline | `POST /project` to save a start date, then `POST /tasks` with a deadline before it (rejected) and after it (accepted) | `test_task_deadline_before_the_saved_project_start_is_rejected`, `test_task_deadline_after_the_saved_project_start_is_accepted` |
| Create a task and watch the dashboard | Create through the form, then reload `/` and assert the Total and Pending cards moved by exactly one | `test_creating_a_task_moves_the_total_and_pending_cards` |
| Complete a task from the detail page | Post the status quick action, then assert one row changed, the Total card did not, and the completed count did | `test_completing_a_task_moves_one_row_and_leaves_the_total`, `test_a_completed_task_can_be_reopened` |
| Filter, act, and stay filtered | Filter `/tasks`, harvest the row form's hidden inputs, post a status or assignee action, and assert the redirect returns to the same filter state | `test_status_update_from_a_filtered_list_keeps_the_filters`, `test_assigning_from_a_filtered_list_keeps_the_filters` |
| Comment on a task and see the count rise | Post a comment, assert it is listed last on the detail page, then assert the list's comment count for that task increased by one | `test_a_valid_comment_is_stored_and_listed_last`, `test_the_list_comment_count_rises_by_one` |
| Correct a mistake without losing input | Submit an invalid form, assert the 200 re-render keeps the typed values, correct one field, then save | `test_a_rejected_project_form_keeps_the_submitted_text`, `test_rejected_create_rerenders_with_its_message` |
| Operator bootstrap | `init-db` on an existing file, then `seed-db`, then browse the seeded board | `test_init_db_command_clears_the_database_to_an_empty_schema`, `test_seed_db_command_loads_the_sample_dataset` |

No journey that crosses a browser-only concern is claimed. Appearance, layout, responsive behaviour and touch target size have **no automated proof and no documented manual procedure in this checkout**: `README.md` is a 17-byte placeholder (`NEW PRODUCT TEST`), so the manual UI checklist that earlier delivery documentation cites at `README.md:379-415` no longer exists in the repository. That is a documentation gap, recorded here rather than papered over.

#### 6.6.4.2 UI Automation Approach

The UI is automated at the markup level, in process, with Flask's test client. There is nothing else to automate: `app/static/` holds one stylesheet and no JavaScript, so no control is behaviour-bearing on the client and no script can be exercised.

```python
_ATTRIBUTE = re.compile(r'([\w-]+)="([^"]*)"')          # tests/test_tasks.py:127
_FORM      = re.compile(r"<form\b[^>]*>.*?</form>", re.DOTALL | re.IGNORECASE)
```

| Markup contract asserted | Assertion technique | Example case |
|---|---|---|
| Field errors reach assistive technology | `aria-invalid="true"` and `aria-describedby` present on the offending input only | `test_a_rejected_project_field_is_flagged_for_assistive_technology` |
| Every control is labelled | `<label for=...>` resolved against the `<input>`/`<select>`/`<textarea>` ids harvested from the rendered form | `test_task_form_labels_every_control`, `test_project_form_labels_every_control` |
| Required fields and bounds are declared in the HTML too | `required`, `maxlength` and the write-method form attribute read off the tag's attribute map | `test_the_task_form_posts_its_write_rule_and_marks_its_required_fields` |
| Table semantics | `<th scope>` present on every column header | `test_task_list_columns_are_scoped_headers` |
| Navigation state | `aria-current="page"` on exactly the current section's link | `test_the_project_screen_marks_the_project_nav_link_current` |
| Empty states | The absence of the table and the presence of the create control on an empty board | `test_empty_dashboard_shows_both_empty_states` |
| Rendered text is exact | Expected strings compared after `html.unescape` (33 uses across the suite), never as loose substrings | `test_deadline_indicator_states_its_state_in_words` |

Attribute order is never assumed: every tag's attributes are parsed into a mapping first (`tests/test_tasks.py:125-138`). The suite also states what it refuses to assert — heading depth, the absence of a table on the dashboard, the exact page shape — so template refactoring does not produce false failures (`tests/test_dashboard.py:20-24`, `tests/test_filters.py:32-39`).

One automation decision is worth recording because it protects a rendered failure mode. The page shell and the three error pages build their links through the `app_path` global rather than `url_for`, so a request whose `Host` header the routing layer refuses still gets a rendered 400 page with a working stylesheet and home link (`app/templating.py:304-329`). `test_a_host_label_is_answered_by_the_application_page_inside_the_shell` is the end-to-end proof of that path.

#### 6.6.4.3 Test Data Setup and Teardown

| Phase | Mechanism | Scope |
|---|---|---|
| Setup | `tmp_path` directory plus `create_app` with an absolute `DATABASE` pointing into it; the schema is applied by the factory | Per test |
| Seeding | `seeded_client` calls `seed.seed_database(db_path)`, the same loader the `seed-db` command uses | Per test that needs rows |
| Mutation | Cases write through the application's HTTP surface, and only for malformed-storage scenarios through `get_db()` directly | Per case |
| Teardown | None written: `tmp_path` is removed by pytest, the connection is closed by the app's teardown hook, and no fixture outlives its test | Per test |
| Reset between cases | Not needed — there is no shared database, no session-scoped fixture and no module-scoped fixture | Whole suite |

The one shared-state fixture is deliberately excluded: `tests/test_seed.py` uses its own `seed.sqlite3` filename inside the test's `tmp_path` rather than the suite-wide `DATABASE_FILENAME`, because it exercises the loader without an application at all (`tests/test_seed.py:38-39`).

#### 6.6.4.4 Performance Testing Requirements

No performance requirement is asserted anywhere in the suite, and no load, soak, latency or throughput test exists. Stating a threshold would be inventing a number the product does not hold itself to.

| Performance concern | What the suite does today | Status |
|---|---|---|
| Request latency | Nothing asserted; no timing assertion in any module | Not tested by design |
| Lock contention | Holds an `EXCLUSIVE` write lock on a second connection and asserts the dashboard still answers; explicitly asserts no elapsed time (`tests/test_dashboard.py:712-749`) | Behavioural, not timed |
| Reference-day drift inside one request | Proves `date.today()` is read once per request, so a filter and a row indicator cannot straddle midnight | Correctness, not speed |
| Query count per screen | Service docstrings record one statement per list read (`_LIST_COMMENTS` joins the member table rather than querying per row); no test counts statements | Documented, not enforced |
| Suite duration as a feedback-loop budget | Measured 20.9 s plain / 27.4 s under coverage; slowest observed unit of work 0.10 s | Observable, not gated |
| Load and concurrency beyond one lock holder | Nothing | Out of scope for a single-user local tool |

If thresholds are ever required, the harness supports them without new dependencies: `pytest` 9.1.1 provides `--durations` for regression watching, and any wall-clock budget can be expressed as a plain assertion inside the existing per-test application environment.

#### 6.6.4.5 Cross-Browser Testing Strategy

Cross-browser testing is not applicable to this system, for structural reasons rather than scheduling ones. Every response is server-rendered HTML with a single hand-written stylesheet (`app/static/css/app.css`, the only file under `app/static/`); the application ships no JavaScript, no bundler, no polyfill and no third-party asset, so there is no code path whose behaviour can differ between engines. The only selector-dependent behaviour in the product is CSS layout, which no test in the repository asserts.

| Cross-browser risk | Substitute in place of browser automation | Evidence |
|---|---|---|
| Semantic markup differences | Assertions on `th scope`, `label for`, `aria-*`, `required`, `maxlength` and form method attributes | `tests/test_tasks.py`, `tests/test_project.py` |
| Encoding and escaping differences | Exact escaped entities asserted in the returned HTML, and the raw bytes stored in the row | `test_a_comment_body_is_escaped_when_rendered` |
| Locale-dependent date rendering | A fixed English month table, so the expectation never depends on the host's `LC_TIME` | `tests/conftest.py:36-60` |
| Absolute-URL and host handling | Links built by `app_path` from the URL map, plus the hostile-`Host` 400 case | `app/templating.py:304-329`, `test_a_host_label_is_answered_by_the_application_page_inside_the_shell` |
| Visual layout and responsive behaviour | No automated or documented manual substitute exists in this checkout | `README.md` placeholder |

The honest position is therefore: browser behaviour is out of scope and unverified; markup contracts that a browser consumes are verified. A future browser layer would add `selenium` or `playwright` as pinned test-time dependencies in `requirements-dev.txt` and a new module under `tests/`; nothing in the current suite would have to change to accommodate it, because the fixtures already produce a fully isolated seeded application per test.


### 6.6.5 Test Automation

Automation in this repository means one command and one gate. There is no pipeline definition, no scheduled job and no test runner other than `pytest`; what is automated is the whole suite's execution, its measurement and its pass/fail decision, on every invocation, for any caller.

```mermaid
flowchart TD
    Start[Developer or operator runs<br/>python -m pytest from repo root] --> Config[pyproject.toml read<br/>testpaths, pythonpath, addopts]
    Config --> Collect[Collection: 503 cases<br/>from 225 functions and 94 parametrize blocks]
    Collect --> UnitMods[Unit modules<br/>test_config, test_seed, test_validation]
    Collect --> HttpMods[HTTP modules<br/>dashboard, tasks, filters, comments, project]
    UnitMods --> Fixtures[Per-test fixtures<br/>db_path to app to client or seeded_client]
    HttpMods --> Fixtures
    Fixtures --> Run[Case executes against a real<br/>tmp_path SQLite file]
    Run --> Verdict{All assertions pass?}
    Verdict -->|no| TestFail[Failure reported with traceback<br/>suite continues to the last case]
    Verdict -->|yes| Measure[coverage measures app in branch mode<br/>term-missing report printed]
    Measure --> Gate{Total at precision 2<br/>at or above 85?}
    Gate -->|yes| Pass[Exit 0<br/>Required test coverage of 85.0% reached]
    Gate -->|no| GateFail[Exit 2<br/>Coverage failure: total is less than fail-under]
    TestFail --> ExitOne[Exit 1]
```

#### 6.6.5.1 CI/CD Integration

No CI/CD integration exists in this checkout. There is no `.github/` directory, no `.gitlab-ci.yml`, `tox.ini`, `noxfile.py`, `Makefile`, `Dockerfile`, `docker-compose.yml` or `.pre-commit-config.yaml` at the repository root, and the git history contains no workflow file that was ever added and removed. The suite runs when a person runs it.

| Pipeline concern | Delivered position | What a pipeline would need |
|---|---|---|
| Configuration to reuse | `pyproject.toml` already carries testpaths, pythonpath, coverage scope and the 85% floor, so a pipeline step is one command | Nothing added to the suite |
| Dependency installation | `pip install -r requirements-dev.txt` installs the runtime closure and the seven exact test pins | A pinned interpreter (≥3.12) and a cache step |
| Reporting artefact | Terminal coverage table only; no JUnit XML, no HTML report | `--junitxml` and `--cov-report=html`, or an equivalent upload step |
| Gate signal | Process exit status: 0 pass, 1 test failure, 2 coverage shortfall | Map the status to the pipeline job result |
| Artifact hygiene | `.coverage`, `.coverage.*`, `coverage.xml`, `htmlcov/` and `.pytest_cache/` are already git-ignored | Nothing |

The configuration is therefore pipeline-ready even though no pipeline consumes it: the same command that a developer runs is the command a pipeline step would run, and it already fails a job on a coverage shortfall.

#### 6.6.5.2 Automated Test Triggers

| Trigger | Reality in this repository | Evidence |
|---|---|---|
| Manual invocation | The documented and only trigger: `./.venv/bin/python -m pytest` from the repository root | `requirements-dev.txt:3` |
| Pre-commit hook | None — no `.pre-commit-config.yaml`, no `.git/hooks` content in the tracked tree | repository root |
| Commit or push hook | None | no CI definition |
| Scheduled run | None | no CI definition |
| Release or deploy gate | None — the only run mode is the Flask development server; no deploy step exists | §3.6 |
| Test-first commit discipline | The de facto practice: feature commits carry their tests in the same commit, e.g. `d691551` "Test the task form's submit wiring and required-field signalling" and `b5886e3` "Add the stylesheet and the tests for the task, filter, project and comment screens" | git history |

#### 6.6.5.3 Parallel Test Execution

The suite runs in a single process on a single worker. `pytest-xdist` is not a dependency, no `-n` or `--dist` option appears in `addopts` or in any command, and no test declares an ordering constraint that a parallel run would break.

| Property | Status | Detail |
|---|---|---|
| Configured parallelism | None | `addopts` carries only coverage options (`pyproject.toml:12`) |
| Isolation that makes parallelism safe | Already in place | Every case builds its own app, its own schema and its own `tmp_path` database; no module- or session-scoped fixture exists |
| Shared artefacts that would contend | The coverage data file | A parallel run would need `--cov-append` or a per-worker data file plus `coverage combine` |
| Order dependence | None observed | Cases do not rely on execution order, and the run reports no skips or ordering markers |
| Practical headroom | Suite completes in 20.9 s plain / 27.4 s under coverage, single process | Parallelism is a latency optimisation here, not a requirement |

#### 6.6.5.4 Test Reporting Requirements

| Output | Where it comes from | Retention |
|---|---|---|
| Per-module coverage table with `Missing` column | `--cov-report=term-missing` in `addopts` | Terminal scrollback only |
| Gate verdict line | `Required test coverage of 85.0% reached. Total coverage: 99.62%` | Terminal scrollback only |
| Failure detail | pytest's default traceback with assertion introspection, highlighted by `Pygments` 2.21.0 | Terminal scrollback only |
| Machine-readable results | None produced | Not retained |
| Persistent coverage data | `.coverage` written to the repository root by the coverage plugin | Git-ignored; overwritten every run |

The `term-missing` choice is the reporting requirement that matters: a developer sees the uncovered statement numbers (`app/db.py:216`, `app/services/members.py:57` in the current tree) without opening a report, and the `Missing` column is why the two gaps are documented rather than discovered later.

#### 6.6.5.5 Failed Test Handling

| Situation | Suite behaviour | Exit status |
|---|---|---|
| One case fails | pytest reports the case, the traceback and the assertion diff, then continues; no `-x`, `--maxfail` or `-k` filter is configured | 1 |
| Many cases fail | All are reported in one run, because the per-test environment means one failure cannot poison another's database | 1 |
| Coverage below floor with all tests passing | `Coverage failure: total of 99.62 is less than fail-under=...` | 2 |
| Coverage below floor with a failing test | The test failure is reported first; the coverage gate still evaluates the data collected up to that point | 1 (with the coverage message following) |
| Collection error | Reported before any case runs, with the import traceback | 2 |
| Any of the above in an unattended run | Nothing detects it, because no pipeline consumes the exit status | n/a |

There is no retry, no rerun plugin, no `--maxfail` threshold, no quarantine mechanism and no notification path. A failed run's whole record is the terminal output of the person who ran it.

#### 6.6.5.6 Flaky Test Management

No flakiness policy is declared — there is no `pytest-rerunfailures`, no `pytest-randomly`, no `@pytest.mark.flaky`, and the current run reports 0 skipped, 0 xfailed and 0 errored cases. The suite instead removes the usual sources of flakiness structurally, which is why the observed result has been a stable 503/503 across repeated runs.

| Flakiness source | Structural defence | Evidence |
|---|---|---|
| Shared mutable state between cases | One application, one schema and one `tmp_path` database per case; no session or module fixtures | `tests/conftest.py:63-92` |
| Wall-clock dependence | Expectations derived from `date.today()`; the loader's reference day recovered from the stored project row rather than re-read (`seed_day`), so seeding and assertion cannot straddle midnight | `tests/test_seed.py:175-197` |
| Multiple clock reads inside one request | `Clock` / `SteppingDate` doubles prove one reference day per request | `tests/test_filters.py:698-760`, `tests/test_tasks.py:1570` |
| Locale dependence | Literal English month table instead of `strftime("%b")` | `tests/conftest.py:36-60` |
| Environment leakage | `DATABASE` and `SECRET_KEY` deleted for configuration cases; the fixtures pass an absolute path that outranks the environment | `tests/test_config.py:114-119` |
| Database lock errors under timing | WAL mode and a busy timeout in `app/db.py`, exercised by the contention case rather than hoped for | `test_dashboard_reads_through_a_write_lock_held_by_another_connection` |
| Sleeps and network waits | None: no `time.sleep`, no socket, no server process anywhere in `tests/` | 8,260 lines of `tests/` |
| Test-order dependence | None: no ordering plugin, no shared ids, no writes outside `tmp_path` | run configuration |

One residual risk is worth naming: cases that derive an expectation from `date.today()` and then make a request which reads the clock again can disagree if the wall clock crosses midnight between the two reads. The suite mitigates this for the seeded dataset, where the reference day is recovered from stored data, but the per-case expectation is still computed from the live clock. A `Clock` double of the kind already used in `tests/test_filters.py` would remove it entirely, and the existing fixtures need no change to accept one.


### 6.6.6 Quality Metrics

#### 6.6.6.1 Code Coverage Targets

The enforced target is **85% branch coverage of the `app` package**, declared once, in `pyproject.toml:20-25`, and applied by `pytest-cov` on every invocation. The target is a floor for regression, not an aspiration: the tree currently sits 14.6 points above it, so the gate's job is to catch a drop rather than to be approached.

| Configuration | Value | Effect |
|---|---|---|
| `fail_under` | `85` | A total below the floor exits non-zero instead of warning |
| `precision` | `2` | The exit decision compares the printed total, so 84.5–85.0% cannot round up and pass |
| `branch` / `--cov-branch` | `true` | A one-armed branch never taken counts as partial coverage |
| `source` / `--cov` | `["app"]` | `seed.py`, `Welcome.py` and root scripts are outside measurement |
| `exclude_lines` | `pragma: no cover`, `if __name__ == .__main__.:` | Only the two conventional exemptions; no blanket exclusion of error paths |
| `show_missing` / `term-missing` | `true` | Uncovered statement numbers print with every run |

Current per-module measurement, reproduced on this checkout:

| Module | Statements | Branches | Coverage |
|---|---|---|---|
| `app/__init__.py` | 65 | 8 | 100.00% |
| `app/blueprints/__init__.py` | 0 | 0 | 100.00% |
| `app/blueprints/dashboard.py` | 9 | 0 | 100.00% |
| `app/blueprints/project.py` | 22 | 6 | 100.00% |
| `app/blueprints/tasks.py` | 119 | 32 | 100.00% |
| `app/config.py` | 14 | 4 | 100.00% |
| `app/db.py` | 69 | 8 | 97.40% |
| `app/models.py` | 59 | 0 | 100.00% |
| `app/services/__init__.py` | 0 | 0 | 100.00% |
| `app/services/comments.py` | 26 | 6 | 100.00% |
| `app/services/members.py` | 16 | 6 | 90.91% |
| `app/services/metrics.py` | 24 | 4 | 100.00% |
| `app/services/projects.py` | 21 | 2 | 100.00% |
| `app/services/tasks.py` | 90 | 30 | 100.00% |
| `app/templating.py` | 108 | 46 | 100.00% |
| `app/validation.py` | 190 | 76 | 100.00% |
| **Total** | **832** | **228** | **99.62%** |

The two gaps are named in the report and understood: `app/db.py:216` is `ensure_schema` returning `False` on an already-initialised database, which the factory never asks for because it bootstraps once; `app/services/members.py:57` is `get_member` returning `None` for an id outside SQLite's integer range, which `app/validation.py` resolves before the service is called. Neither is covered by a synthetic test, which is consistent with the suite's rule that a branch is proven by the path that actually reaches it.

No per-file threshold is configured. A future module added at 40% coverage would not fail on its own; only the package total would move.

#### 6.6.6.2 Test Success Rate Requirements

| Metric | Requirement in force | Current result |
|---|---|---|
| Passing rate | Every collected case must pass; there is no tolerance band | 503 of 503 (100%) |
| Skips and xfails | None present in the suite and none configured by marker policy | 0 skipped, 0 xfailed |
| Errors during setup or teardown | None tolerable | 0 errors |
| Repetition | No retry is configured, so a case that fails once fails the run | n/a |
| Run-to-run stability | Observed stable across repeated runs on this checkout | 503 passed in 20.9–27.5 s |

Zero-skip is a property of the suite as written rather than an enforced rule: no marker in `pyproject.toml` forbids `@pytest.mark.skip`, and a skipped case would not disturb the coverage gate as long as the lines it would have covered were reached elsewhere. Anyone adding a skip is therefore changing the project's success-rate posture without a gate objecting.

#### 6.6.6.3 Performance Test Thresholds

No performance threshold exists to violate. There is no latency assertion, no throughput target, no memory ceiling, no timeout on the suite and no load profile anywhere in the repository. The numbers below are measured baselines for regression watching, not gates.

| Measurement | Observed value | How it was obtained |
|---|---|---|
| Suite wall clock, plain | 20.9 s in-suite, 22.1 s process wall | `python -m pytest -q -o addopts=` on this checkout |
| Suite wall clock, gated | 27.4 s in-suite, 29.7 s process wall | same command under `--cov=app --cov-branch` |
| Peak resident memory | ~94 MB plain, ~102 MB under coverage | `resource.getrusage` on the child process |
| Slowest observed unit of work | 0.10 s setup; 0.09 s call | `--durations=8` |
| Database contention behaviour | Waits rather than failing, via WAL plus busy timeout | `tests/test_dashboard.py:712-749` |

The only performance-shaped requirement the system actually enforces is structural: each list read issues one statement rather than one per row, recorded in the service docstrings and visible in `_COMMENT_SELECT`'s join in `app/services/comments.py`. It is documented and unmeasured.

#### 6.6.6.4 Quality Gates

One gate is enforced, and it is enforced on every run rather than at a chosen stage.

| Gate | Threshold | Enforcement mechanism | Verified |
|---|---|---|---|
| Package branch coverage | ≥ 85.00% of `app` | `fail_under` in `[tool.coverage.report]`, applied by `pytest-cov` through `addopts` | Passing run exits 0 with `Required test coverage of 85.0% reached. Total coverage: 99.62%`; raising the floor to 100 exits 2 |
| Test outcome | Every collected case passes | pytest's own exit status | 503 passed, exit 0 |
| Coverage of new code | Not separately gated | Package total only | No per-file threshold configured |
| Exemption discipline | `pragma: no cover` and the `__main__` guard only | `exclude_lines` list | `pyproject.toml:27-30` |

Equally significant are the gates that do **not** exist, because a reader should not assume them: no linter (no `ruff`, `flake8` or `pylint` pin), no formatter check, no static type checker, no security scanner, no dependency vulnerability audit and no pipeline enforcement of any of the above. `requirements-dev.txt` contains exactly the seven test-execution pins, so the gate list is complete as written.

#### 6.6.6.5 Documentation Requirements

The suite carries its own documentation, and that documentation is a reviewable artefact rather than a courtesy.

| Documentation artefact | Requirement observed | Scale |
|---|---|---|
| Module docstring stating scope, and what is deliberately not asserted | Present in all eight test modules and in `tests/conftest.py` | 9 files |
| Per-case docstring explaining the failure the case catches | Present for every test function | 225 of 225 |
| Shared constants documented at their definition | Bounds, message sentences, month table and thresholds each carry the reason they are spelled out and not imported | `tests/conftest.py:26-60`, `tests/test_validation.py:36-110` |
| Rationale comments where a choice looks odd | Why `precision = 2`, why no `--cov-fail-under` copy in `addopts`, why `pytest-flask` is absent, why a raw-byte POST is used | `pyproject.toml:13-14`, `tests/conftest.py:7-11`, `tests/test_tasks.py:1299-1306` |
| Fixture contract in one place | Four fixtures documented in `tests/conftest.py`; modules import `MONTH_ABBREVIATIONS` from it rather than restating the rule | `tests/conftest.py:1-92` |

What does not exist is an external test plan. `README.md` is a 17-byte placeholder, so installation, invocation and the manual UI checklist are undocumented inside the repository; the reproducible record of how the suite behaves lives in the delivery documents under `blitzy/documentation/`, which quote the same 503-case, 99.62% figures this section reproduces independently.


### 6.6.7 References

- `pyproject.toml` — testpaths, pythonpath, coverage `addopts`, branch measurement, `fail_under = 85`, `precision = 2`, `exclude_lines`, and the `requires-python` floor
- `requirements.txt` — the seven-pin runtime closure (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and the install-through-dev-file rule
- `requirements-dev.txt` — the seven exact test-time pins (pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0) and the documented invocation
- `tests/` — the single test package: eight test modules plus `conftest.py`, 8,260 lines, 503 collected cases
- `tests/conftest.py` — `db_path`/`app`/`client`/`seeded_client` fixtures, `DATABASE_FILENAME`, `TEST_SECRET_KEY`, `MONTH_ABBREVIATIONS`, and the statement that `pytest-flask` is deliberately unused
- `tests/test_config.py` — configuration mapping, path resolution, start-up logging, unusable-database translation, autouse `clean_environment`, cookie-flag assertions
- `tests/test_seed.py` — dataset and loader coverage, `seed_day` reference-day recovery, schema `CHECK` boundaries, `init-db`/`seed-db` through the CLI runner, the import-refusal double
- `tests/test_validation.py` — 141 direct parser cases, the sixteen message literals, bounds constants, malformed-date and member-id spelling tables
- `tests/test_tasks.py` — 130 cases over the task screens, regex HTML helpers, NUL raw-byte POST, id-range boundary cases, escaping cases
- `tests/test_filters.py` — 107 cases over the three filters and the four Jinja filters, `Clock`/`SteppingDate` doubles, 400-rejection assertions
- `tests/test_dashboard.py` — 25 cases over the four cards and the failure paths, including the 500 page, the hostile-`Host` 400 page and the write-lock contention case
- `tests/test_project.py` — 28 cases over the project screen, upsert behaviour, rejection preservation and the deadline-versus-project-start rule
- `tests/test_comments.py` — 18 cases over the comment workflow, oldest-first ordering, the missing-parent service path and the stored-XSS escape pair
- `app/__init__.py` — `create_app` factory order, schema bootstrap, blueprint registration, error handlers
- `app/config.py` — `config_mapping`, `resolve_database_path`, `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, session-cookie defaults
- `app/db.py` — `get_db` connection caching, WAL and busy timeout, schema application (line 216 is the uncovered short-circuit), CLI commands
- `app/schema.sql` — the constraints the database-level tests exercise
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS` and the frozen value objects the assertions compare against
- `app/validation.py` — the parsers, bounds and sixteen user-facing messages pinned as literals in the suite
- `app/templating.py` — the four Jinja filters under direct test and the `app_path` global that builds host-independent links
- `app/blueprints/` — `__init__.py`, `dashboard.py`, `project.py`, `tasks.py`: the nine URL rules and twelve method-and-path shapes the HTTP tests drive
- `app/services/` — `__init__.py`, `comments.py`, `members.py`, `metrics.py`, `projects.py`, `tasks.py`: the data-access layer exercised against a real SQLite file, with `members.py:57` the second uncovered statement
- `app/templates/` — fourteen templates whose markup, accessibility attributes and escaping the HTTP tests assert
- `app/static/css/app.css` — the only static asset, establishing that no client-side script exists to automate
- `seed.py` — `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments) and `seed_database`, the dataset every expectation is derived from
- `README.md` — a 17-byte placeholder (`NEW PRODUCT TEST`), establishing that no installation, invocation or manual UI procedure is documented in this checkout
- `Welcome.py` — a 27-byte script outside `testpaths` and outside coverage `source`, hence untested
- `.gitignore` — the coverage and pytest artefact patterns (`.coverage`, `coverage.xml`, `htmlcov/`, `.pytest_cache/`) that confirm no report artefact is retained
- `blitzy/documentation/Technical Specifications.md` — the previously delivered specification whose §6.6 records the same 503-case, 99.62% (832/228/2/2) figures reproduced independently here
- `blitzy/documentation/Project Guide - 4680e11e-af9b-4730-b7f0-76c62a24e974.md` — the delivery report recording 503 tests at 99.62% branch coverage against the 85% floor, the per-module figures and the live-gate demonstration
- Repository git history (63 commits, no `.github/` entry at any revision) — evidence that no CI definition was ever added or removed, and that feature commits carry their tests


# 7. User Interface Design

## 7.1 Core UI Technologies

Taskboard's user interface is a set of server-rendered HTML5 documents. Every screen is produced by Flask's Jinja2 environment from a template under `app/templates/`, styled by one hand-written stylesheet (`app/static/css/app.css`), and driven entirely by native browser controls that submit ordinary forms. The repository contains no client-side script, no single-page application framework, no bundler, no CSS preprocessor and no vendored third-party asset: a text search across `app/` finds the word "script" only inside prose comments (`app/templates/base.html`, `app/templates/dashboard.html`, `app/templates/errors/400.html`, `app/templates/errors/500.html`), and `app/static/` holds exactly one file, `app/static/css/app.css`.

| Layer | Technology (pinned version) | Role in the interface |
|---|---|---|
| Template engine | Jinja2 3.1.6 (`requirements.txt`) | Compiles all 14 `.html` templates; autoescaping is on for every value, and no template uses `|safe` or any escaping bypass |
| Web framework | Flask 3.1.3 | `render_template`, `url_for`, `flash`, blueprint routing and the four error handlers that choose an error screen |
| HTTP exceptions | Werkzeug 3.1.9 | Supplies the `HTTPException` objects (`code`, `name`, `description`) the 400/404/405/500 screens render |
| Escaping | MarkupSafe 3.0.4 | The escaping machinery behind Jinja autoescaping |
| Client-side state | itsdangerous 2.2.0 | Signs the session cookie that carries flash messages; it is the interface's only state that survives a redirect |
| Presentation language | HTML5 + one plain-CSS file, 898 lines | Native form controls, native date picker, 56 CSS custom properties |
| Runtime language | Python ≥ 3.12 (`pyproject.toml`) | Renders every page; no page logic runs in the browser |

**Template composition.** The tree uses two composition mechanisms and nothing else. `app/templates/base.html` is the single shell — head, header, main navigation, flash region, 1080 px content column, footer — and exposes exactly two blocks, `title` and `content`. Pages fill those blocks; reusable fragments are either imported as macros or included whole.

| Template | Mechanism | Consumed by |
|---|---|---|
| `base.html` | Shell with `title` / `content` blocks | Every one of the eight page templates |
| `partials/_flash.html` | `{% include %}` | `base.html` only |
| `partials/_filter_bar.html` | `{% include %}` | `tasks/list.html` only |
| `partials/_task_table.html` | `{% include %}` | `tasks/list.html` only |
| `partials/_field_errors.html` | Macros `error_summary`, `field_error` | `project.html`, `tasks/form.html`, `tasks/detail.html` |
| `partials/_metric_card.html` | Macro `metric_card(label, value, href)` | `dashboard.html` |

**Where presentation logic lives.** Templates contain selection and formatting only. Vocabulary and formatting are published to Jinja instead of being restated in markup:

- `app/templating.py` registers four filters — `format_date`, `format_datetime`, `status_label`, `deadline_state` — and two globals — `format_deadline` (a deadline's whole sentence, e.g. `13 Nov 2026 · Due today`) and `app_path` (builds a path from the application's own URL map, so the shell and error pages render even for a request whose `Host` header cannot be encoded). It is the only home of date and status wording.
- `app/__init__.py` publishes five Jinja globals: `TASK_STATUSES`, `DEADLINE_FILTERS`, `DEADLINE_FILTER_LABELS`, `ASSIGNEE_UNASSIGNED` and `FIELD_LIMITS`. Selects iterate these, so a form cannot offer a value the parser rejects and a `maxlength` cannot drift from the enforced bound.
- `app/models.py` owns `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`; `app/validation.py` owns `FIELD_LIMITS`, `ASSIGNEE_UNASSIGNED`, `DEFAULT_STATUS` and the sixteen `MSG_*` sentences that appear beside rejected fields.

**Rendering pipeline.** A page is assembled fresh per request, with no fragment cache and no template-level caching:

```mermaid
flowchart LR
    B["Browser: GET or form POST"] --> BP["Blueprint view<br/>app/blueprints/*.py"]
    BP --> SV["One domain service call<br/>app/services/*.py"]
    BP --> TPL["render_template<br/>Jinja2 3.1.6"]
    TPL --> FIL["Filters and globals<br/>app/templating.py"]
    TPL --> GLB["Published vocabularies<br/>TASK_STATUSES, FIELD_LIMITS, ..."]
    TPL --> HTML["HTML5 document<br/>base.html + page + partials"]
    HTML --> CSS["app/static/css/app.css"]
    HTML --> B
```

**What the interface deliberately does not use.** There is no JavaScript bundle or module, no framework (React, Vue, Alpine, htmx, jQuery), no CSS framework (Bootstrap, Tailwind), no preprocessor (`.scss`/`.less`), no icon set, image, webfont or favicon file (the head declares an empty `data:` URI icon so browsers stop requesting a `/favicon.ico` the app does not ship), no client-side router, no JSON API, no WebSocket or `fetch`/XHR call, and no build, bundler or task runner configuration of any kind (`app/static/` contains only `css/`). The only asset the product ships is `app/static/css/app.css`, loaded through `app_path('static', filename='css/app.css')` in `base.html`.

**Native browser features the interface relies on.** Every control is a platform control: `<input type="text">`, `<input type="date">`, `<select>`, `<textarea>` and `<button type="submit">`, plus `<a>` for navigation. `select` keeps its native arrow and `input[type=date]` keeps its native calendar button — the stylesheet documents that removing either would hide the affordance. `required`, `maxlength` and `rows` are declared for semantics and browser convenience only; every writing form also carries `novalidate`, so a submission that bypasses those attributes still reaches `app/validation.py` and comes back with the application's own sentence beside the field rather than a browser bubble.


## 7.2 UI Use Cases

The interface serves one actor: a local operator working against a single project on a single machine. There is no sign-in screen, no identity, no role check and no per-user view — "who is acting" is never a UI concept, and the five team members are data that tasks and comments point at (`app/services/members.py` is read-only). Consequently every use case begins from an already-open session and every screen is fully visible to anyone who can reach the port.

| ID | Use case | Screen(s) and controls | Outcome the UI shows |
|---|---|---|---|
| UI-01 | Survey the board | Dashboard (`/`): four metric cards | Total, Completed, Pending and In progress counts, each card a link into the task list pre-filtered by that status |
| UI-02 | Record the project | Project (`/project`): four-field form | Definition list of name/description/start/end dates replaces the empty state; flash "Project details saved." |
| UI-03 | Read a project | Dashboard project panel, Project screen | `<dl>` of the single project record, dates formatted `26 Oct 2026` |
| UI-04 | Create a task | New task (`/tasks/new`): five-field form, "Save task" | 302 to the new task's detail page with flash "Task created." |
| UI-05 | Browse tasks | Task list (`/tasks`): table of Title, Assignee, Status, Deadline, Comments, Actions | Result line ("12 tasks" / "2 of 12 tasks match these filters") above the table, ordered by task id |
| UI-06 | Filter tasks | Task list filter bar: Status, Assignee, Deadline selects; "Apply filters"; "Clear filters" | Filtered table plus a result line comparing matches against the board total |
| UI-07 | Change status from a row | Task list Actions column: per-row Status select + "Update" | 302 back to the same filtered list with flash "Status updated to In progress." |
| UI-08 | Open one task | Task list title link | Task detail (`/tasks/<id>`): definition list, status and assignee quick actions, comment thread, add-comment form |
| UI-09 | Change status from the detail page | Task detail quick action: Status select + "Update status" | 302 back to the same task page with flash "Status updated to …" |
| UI-10 | Assign or unassign | Task list row select (list origin) or detail Assignee select + "Assign"; empty option = Unassigned | Flash "Assignee updated." or "Task unassigned."; list origin returns to the filtered list |
| UI-11 | Edit a task | Task detail "Edit task" link → Edit task (`/tasks/<id>/edit`) five-field form | 302 to the task detail page with flash "Task updated." |
| UI-12 | Discuss a task | Task detail add-comment form: Author select + Comment textarea | Thread re-renders oldest-first with the new comment; flash "Comment added." |
| UI-13 | Start from an empty board | Dashboard task area and task list empty states | Guidance copy plus the single "Create task" / "Create the first task" control; also quotes `flask --app app seed-db` |
| UI-14 | Recover from a rejected submission | Any data-entry form | Same page at 200 with the typed values preserved, an error summary above the form and one sentence beside each offending field |
| UI-15 | Recover from a bad address or a failed request | 404, 400, 500 screens | Failure name, HTTP code, plain-language sentence, and links back to the dashboard (404 additionally offers "Back to tasks") |

**Capabilities the UI does not expose.** No screen offers deleting a task, comment, member or project (no `DELETE` statement exists anywhere in `app/`); none offers free-text search, sorting, pagination or page-size control — `app/services/tasks.py:231` fixes the order at `ORDER BY t.id` and returns the whole matching set; members cannot be created or edited from the interface; there is no export, import, file upload, print view, notification or settings screen beyond the project record. Bookmarks work for the two read-oriented task screens and for filtered lists, because filters live in the query string, but the three write-only actions have no readable address of their own (a GET of one is redirected to the task page by the 405 handler in `app/__init__.py:197-214`).


## 7.3 UI / Backend Interaction Boundaries

The boundary between the interface and the backend is a full page boundary. The browser holds no view model: it asks for a URL, receives a complete HTML document, and returns a `application/x-www-form-urlencoded` form body when a submit button is pressed. There is no JSON endpoint, no partial-page update and no background request anywhere in the application, so the three rules below are the entire contract.

1. **Reads are GETs that render a whole page.** A view parses at most `request.args`, calls one service, and hands its dataclasses to `render_template`. Filters travel in the query string and are validated before rendering; a value outside a control's closed set is a malformed request, not a field to correct, so it becomes the 400 screen.
2. **Writes are POSTs answered by a redirect.** Every accepted write flashes exactly one success sentence and returns 302 to a target the view itself names with `url_for`. A refresh therefore re-reads the database instead of resubmitting, and the flash is consumed once by `partials/_flash.html`.
3. **Rejections are re-renders at 200, not error pages.** A data-entry post whose parser returns errors re-renders its own template with the submitted `values` and the `{field: message}` map, writes nothing, and leaves the address bar on the path that was posted to. Only a malformed non-form value (a status or assignee outside its closed set, a bad filter parameter) and a missing row reach the 400 and 404 screens.

| Screen and control | Request | Fields the interface posts | Server-side path and response |
|---|---|---|---|
| Project form — "Save project details" | `POST /project` (`project.view`) | `name`, `description`, `start_date`, `end_date` | `parse_project_form` → `save_project` → 302 to `/project` with "Project details saved."; errors re-render at 200 |
| Task form — "Save task" (create) | `POST /tasks` (`tasks.create`) | `title`, `description`, `assignee_id`, `status`, `deadline` | `parse_task_form` + `projects.get_project()` → `create_task` → 302 to the new detail page with "Task created." |
| Task form — "Save task" (edit) | `POST /tasks/<id>` (`tasks.edit`) | same five fields | `get_task` (404 first) → `parse_task_form` → `update_task` → 302 with "Task updated." |
| Task form / project form — "Cancel", "Back to tasks" | `GET /tasks`, `GET /tasks/<id>/edit` | none | Navigation only; no state changes |
| Task list filter bar — "Apply filters" | `GET /tasks?status=&assignee=&deadline=` | three query parameters | `parse_task_filters` → 400 naming every rejected parameter, or `list_tasks` → 200 |
| Task list filter bar — "Clear filters" | `GET /tasks` | none | Unfiltered list |
| Task list row — "Update" | `POST /tasks/<id>/status` (`tasks.set_status`) | `status`, `origin=list`, `filter_status`, `filter_assignee`, `filter_deadline` | 404 before the body is read → `is_valid_status` (400) → carried filters re-validated (400) → `set_status` → 302 to the filtered list |
| Task detail — "Update status" | `POST /tasks/<id>/status` | `status`, `origin=detail` | Same checks; 302 back to the task page |
| Task detail — "Assign" | `POST /tasks/<id>/assign` (`tasks.set_assignee`) | `assignee_id`, `origin=detail` (or `list` from a row) | `resolve_member_id`; empty string clears the assignment (400 when the id names no member) → `set_assignee` → 302 |
| Task detail — "Add comment" | `POST /tasks/<id>/comments` (`tasks.add_comment`) | `author_id`, `body` | `parse_comment_form` → `add_comment` → 302 with "Comment added."; errors re-render the detail page at 200 |
| Metric card | `GET /tasks?status=<status>` | one query parameter | Same list path, pre-filtered |
| Navigation links and buttons that are anchors | `GET` of the target screen | none | No write |

**Read rule and write rule are separate paths for the same form.** Both data-entry forms pair a GET that renders the fields with a POST that stores them, and the template builds its `action` by asking `url_for` for the write method rather than by writing a path:

```jinja
url_for('tasks.create', _method='POST')   → POST /tasks   (rendered by GET /tasks/new)
url_for('tasks.edit', task_id=task.id, _method='POST')  → POST /tasks/<id>  (rendered by GET /tasks/<id>/edit)
```

**Status codes the interface can receive.**

| Status | Produced when | Screen the operator sees |
|---|---|---|
| 200 | A GET, or a rejected data-entry post | The page itself, with the error summary and per-field messages when a form was rejected |
| 302 | Every accepted write; a read of a write-only action (405 handler) | The target page, plus the flash sentence rendered by `partials/_flash.html` |
| 400 | Filter query value or quick-action value outside its closed set | `errors/400.html`, whose description names the parameter (`status: Select a valid status.`, `assignee_id: Select a team member from the list.`, `Invalid value for filter 'deadline'.`) |
| 404 | A task id that matches no row, and any unmatched path | `errors/404.html` with "Back to the dashboard" and "Back to tasks" |
| 405 | Any other method mismatch (e.g. `PUT /tasks/<id>`) | Werkzeug's default 405 page, outside the application shell — the deliberate exception |
| 500 | An unhandled database or application error | `errors/500.html`, which renders only code, name and standard description — never the exception or a traceback — and offers no retry control |

**What each side of the boundary is forbidden to do.** Templates never query, never sort, never count and never build a URL from request text; every link is `url_for` (or `app_path` in the shell and error pages), so routes can move without touching markup. Views never format a date, never decide a validation rule and never read a redirect target from the request: the hidden `origin` field is only a navigation hint that selects between two targets the view names itself, and no form carries a `next`/`redirect` input, so there is no open-redirect surface. The list-origin quick actions carry the three list filters back as `filter_status`, `filter_assignee` and `filter_deadline`; those prefixed names are the only shape read, which is why the action's own `status` value can never be mistaken for a status filter.

**The one piece of UI state that crosses requests** is the flash message, carried in a signed session cookie. It is popped exactly once, by the single `get_flashed_messages(with_categories=true)` call in `partials/_flash.html`; category `error` renders `role="alert"`, anything else (including Flask's default `message`) renders `role="status"`. All six flashes in the product use the `success` category.

```mermaid
sequenceDiagram
    autonumber
    participant U as Operator
    participant B as Browser
    participant V as tasks blueprint
    participant P as validation parser
    participant S as tasks service
    U->>B: Fill the task form and press Save task
    B->>V: POST /tasks with five urlencoded fields
    V->>S: projects.get_project() for the start date
    V->>P: parse_task_form(form, project)
    alt parser returned messages
        P-->>V: values + errors
        V-->>B: 200 tasks/form.html with values, summary and field errors
        B-->>U: Same screen, values preserved, one sentence per bad field
    else parser returned no messages
        P-->>V: values, errors empty
        V->>S: create_task(values)
        S-->>V: Task
        V-->>B: 302 Location /tasks/<new id> plus flash cookie
        B->>V: GET /tasks/<new id>
        V-->>B: 200 tasks/detail.html with the flash sentence
    end
```


## 7.4 UI Schemas

"UI schema" here means the four contracts a template depends on: the context each view supplies, the value objects whose attributes are rendered, the global vocabulary and filters available in markup, and the field names and shapes each form posts. None of these is configured elsewhere — each is declared in the template's own contract comment and produced by the view that renders it.

### 7.4.1 Screen Context Schemas

| Template | Context variable | Shape | Source |
|---|---|---|---|
| `base.html` | `product_name`, `endpoint` | Literal `'Taskboard'`; `request.endpoint or ''` | Local `{% set %}`; drives `aria-current="page"` |
| `dashboard.html` | `metrics` | Mapping with `total`, `completed`, `pending`, `in_progress`; every key present, empty bucket is `0` | `services.metrics.dashboard_metrics()` |
| `dashboard.html` | `project` | `Project` or `None` (empty state) | `services.projects.get_project()` |
| `tasks/list.html` | `tasks` | `list[Task]`, already filtered and in display order | `services.tasks.list_tasks(filters, today)` |
| `tasks/list.html` | `members` | `list[Member]` ordered by name | `services.members.list_members()` |
| `tasks/list.html` | `filters` | Mapping with `status`, `assignee`, `deadline`, each `None` when not applied | `validation.parse_task_filters` |
| `tasks/list.html` | `total_count` | Integer, unfiltered board count | `services.metrics.total_task_count()` |
| `tasks/list.html` | `filters_applied`, `total` | Template-local derived flags | `{% set %}` in `tasks/list.html` |
| `tasks/form.html` | `task`, `members`, `values`, `errors` | `Task` or `None`; `list[Member]`; five-key mapping; `{field: message}` | `get_task` (edit only), `list_members`, the view's `_empty_task_values`/`_stored_task_values`, `parse_task_form` |
| `tasks/detail.html` | `task`, `comments`, `members`, `values`, `errors` | `Task`; `list[Comment]` oldest first; `list[Member]`; `author_id`+`body`; `{field: message}` | `get_task`, `list_comments`, `list_members`, `parse_comment_form` |
| `project.html` | `project`, `values`, `errors` | `Project` or `None`; `name`, `description`, `start_date`, `end_date`; `{field: message}` | `get_project`, `_values_from(project)`, `parse_project_form` |
| `errors/400.html`, `errors/404.html`, `errors/500.html` | `error` | `werkzeug.exceptions.HTTPException` with `.name`, `.code`, `.description` | The registered error handler |

### 7.4.2 Value-Object Attributes Rendered

| Object (`app/models.py`) | Attributes the templates read | Notes |
|---|---|---|
| `Task` | `id` (URLs only), `title`, `description`, `assignee_name`, `status`, `deadline`, `created_at`, `updated_at`, `comment_count` | `assignee_name`/`comment_count` are joined display values, so no template resolves an assignee or counts comments |
| `Project` | `name`, `description`, `start_date`, `end_date` | `created_at`/`updated_at` exist on the record but are never displayed |
| `Comment` | `author_name`, `created_at`, `body` | Rendered inside an `<ol>`, oldest first, with `<time datetime="…T…">` |
| `Member` | `id` (option value), `name` (option text) | `role` and `email` are never shown |

### 7.4.3 Global Vocabulary and Filters

| Name | Kind | Output or accepted values |
|---|---|---|
| `format_date` | Filter | `2026-10-26` → `26 Oct 2026`; empty string for an absent or unusable value |
| `format_datetime` | Filter | `2026-10-26 14:03:00` → `26 Oct 2026, 14:03`; no time-zone conversion |
| `status_label` | Filter | `in_progress` → `In progress`; an unknown status renders as its stored text |
| `deadline_state` | Filter | `overdue` \| `today` \| `soon` \| empty; used as the class suffix `deadline--<state>`; always empty for a completed task |
| `format_deadline(deadline, status)` | Global | `13 Nov 2026 · Due today`, `11 Nov 2026 · Overdue`, `16 Nov 2026 · Due in 3 days`; the date alone further out or when completed; `No deadline` is supplied by the caller |
| `app_path(endpoint, **values)` | Global | A path built from the application URL map (`/`, `/tasks`, `/static/...`), used by `base.html` and the three error pages |
| `TASK_STATUSES` | Global | `('pending', 'in_progress', 'completed')` — select options and badge classes |
| `DEADLINE_FILTER_LABELS` | Global | `overdue`→Overdue, `today`→Due today, `week`→Due this week, `none`→No deadline |
| `ASSIGNEE_UNASSIGNED` | Global | `'unassigned'` — the filter option that means "nobody", distinct from a member id |
| `FIELD_LIMITS` | Global | `project_name` 120, `title` 200, `description` 2000, `comment_body` 1000 — the `maxlength` values |

### 7.4.4 Form Field Schemas

| Field (`name` / `id`) | Control, classes and attributes | Accepted values | Error and hint ids |
|---|---|---|---|
| `title` / `title` | `input type=text.input`, `maxlength=FIELD_LIMITS.title`, `required` | 1–200 characters after trimming; a NUL is removed before measuring | `title-error` |
| `description` / `description` | `textarea.textarea`, `rows=4`, `maxlength=2000` | 0–2000 characters | `description-error` |
| `assignee_id` / `assignee_id` | `select.select`; first option `value=""` labelled "Unassigned" | Empty, or the id of an existing member | `assignee_id-error` |
| `status` / `status` | `select.select` over `TASK_STATUSES`, default `pending` | `pending`, `in_progress`, `completed` | `status-error` |
| `deadline` / `deadline` | `input type=date.input`; no `required` | Empty, or ISO `YYYY-MM-DD` not earlier than the project start date | `deadline-error`, `deadline-hint`, `deadline-submitted` |
| `name` / `name` | `input type=text.input`, `autocomplete="off"`, `maxlength=120`, `required` | 1–120 characters | `name-error` |
| `start_date`, `end_date` | `input type=date.input`, `required` | ISO `YYYY-MM-DD`; end not before start | `<field>-error`, `<field>-hint`, `<field>-submitted` |
| `author_id` / `author_id` | `select.select`, `required`; placeholder "Select an author" | The id of an existing member | `author_id-error` |
| `body` / `body` | `textarea.textarea`, `rows=4`, `maxlength=1000`, `required` | 1–1000 characters | `body-error` |
| `origin` | `input type=hidden` | `list` or `detail` — a navigation hint, never a URL | — |
| `filter_status`, `filter_assignee`, `filter_deadline` | `input type=hidden` on a row's status form | The validated list filters, `''` when unapplied | — |

Every form declares `novalidate` and an `aria-label` identifying its action ("Project details", "New task"/"Edit task", "Add comment", "Update status", "Assign task"). A rejected control receives `aria-invalid="true"` and an `aria-describedby` that lists its error id first, then any hint id, which is the same id the `field_error` macro emits.

### 7.4.5 Query-String Schema for the Task List

| Parameter | Accepted values | Rejection |
|---|---|---|
| `status` | `pending`, `in_progress`, `completed`, or absent/empty (All) | `400` naming `status` |
| `assignee` | `unassigned`, a member id, or absent/empty (All) | `400` naming `assignee` |
| `deadline` | `overdue`, `today`, `week`, `none`, or absent/empty (All) | `400` naming `deadline` |

The select options are generated from `TASK_STATUSES`, `ASSIGNEE_UNASSIGNED` plus `list_members()`, and `DEADLINE_FILTER_LABELS`, so the bar cannot emit a value the parser refuses. A filter that is not applied is `None` and is omitted from the URL entirely, so an unfiltered list is `/tasks`, not `/tasks?status=`.

### 7.4.6 Flash Message Catalogue

| Message | Trigger | Destination after 302 |
|---|---|---|
| `Task created.` | Accepted create form | `/tasks/<new id>` |
| `Task updated.` | Accepted edit form | `/tasks/<id>` |
| `Status updated to Pending.` / `… In progress.` / `… Completed.` | Accepted status quick action | The filtered list when `origin=list`, else `/tasks/<id>` |
| `Assignee updated.` | Accepted assignment to a member | Filtered list when `origin=list`, else `/tasks/<id>` |
| `Task unassigned.` | Accepted assignment cleared (empty `assignee_id`) | Same as above |
| `Comment added.` | Accepted comment form | `/tasks/<id>` |
| `Project details saved.` | Accepted project form | `/project` |


## 7.5 Screens Required

### 7.5.1 Screen Inventory

Nine screens are reachable: six product screens rendered from five page templates (`tasks/form.html` serves two) plus three error screens. Every screen extends `base.html`, supplies exactly one `<h1>`, and fills the `title` block as `<screen> · Taskboard`.

| Screen | Route (endpoint) | Template | Variants the same template renders |
|---|---|---|---|
| Dashboard | `GET /` (`dashboard.index`) | `dashboard.html` | Empty board (no tasks), no project recorded yet — the two empty states are independent |
| Task list | `GET /tasks` (`tasks.list`) | `tasks/list.html` | Unfiltered, filtered with matches, filtered with no matches, empty board |
| New task | `GET /tasks/new` (`tasks.create`) | `tasks/form.html` | First render; re-render after a rejected create |
| Edit task | `GET /tasks/<id>/edit` (`tasks.edit`) | `tasks/form.html` | First render; re-render after a rejected edit |
| Task detail | `GET /tasks/<id>` (`tasks.detail`) | `tasks/detail.html` | No comments; re-render after a rejected comment |
| Project | `GET /project` (`project.view`) | `project.html` | No project recorded yet; re-render after a rejected save |
| Bad request | any 400 | `errors/400.html` | Description names the offending parameter |
| Not found | any 404 (unknown task id, unmatched path) | `errors/404.html` | — |
| Server error | any 500 | `errors/500.html` | — |

```mermaid
flowchart TD
    DASH["Dashboard /"]
    LIST["Task list /tasks"]
    NEW["New task /tasks/new"]
    DETAIL["Task detail /tasks/id"]
    EDIT["Edit task /tasks/id/edit"]
    PROJ["Project /project"]
    E400["400 Bad request"]
    E404["404 Not found"]
    E500["500 Server error"]
    DASH -->|"metric card, status preselect"| LIST
    DASH -->|"Create task"| NEW
    DASH -->|"Edit project details"| PROJ
    LIST -->|"title link"| DETAIL
    LIST -->|"Create task"| NEW
    LIST -->|"Edit"| EDIT
    DETAIL -->|"Edit task"| EDIT
    DETAIL -->|"Back to tasks"| LIST
    NEW -->|"Cancel"| LIST
    EDIT -->|"Cancel"| LIST
    PROJ -->|"navigation"| DASH
    E400 -->|"Back to the dashboard"| DASH
    E404 -->|"Back to the dashboard / Back to tasks"| LIST
    E500 -->|"Back to the dashboard"| DASH
```

The header's three-link navigation (`Dashboard`, `Tasks`, `Project`) is present on every screen, including the error pages, and marks the current one with `aria-current="page"` computed server-side from `request.endpoint`: `dashboard.index` marks Dashboard, any `tasks.*` endpoint marks Tasks (including the forms, the detail page and the re-render a rejected post produces), and `project.view` marks Project. An unmatched path leaves `request.endpoint` `None`, so nothing is marked on the 404 page.

### 7.5.2 Dashboard (`/`)

Heading `Dashboard`. Three stacked areas:

- **Metric grid** — four `.metric` cards, each whole card a link: Total tasks → `/tasks`, Completed/Pending/In progress → `/tasks?status=<value>`. The number is the first child, the label the last, so a card with nothing behind it reads `0`.
- **Tasks section** — with at least one task the section shows a single primary `Create task` button; with none it shows an `<h3>No tasks yet.</h3>` empty state whose copy offers to create the first task or to load sample data with `flask --app app seed-db` (the command rendered in `<code>`), plus the same primary target labelled `Create the first task`. Exactly one create control exists in either state.
- **Project section** — the single project record as a `<dl>` (Name, Description, Start date, End date) with a secondary `Edit project details` button, or `<h3>No project details yet.</h3>` with a one-sentence explanation and the same secondary button.

The dashboard owns the page's only `<h1>`; each area names itself with `<h2>` and an empty state uses `<h3>`, so the outline never skips a level. No table, filter bar or per-row control is repeated here.

### 7.5.3 Task List (`/tasks`)

Heading `Tasks`. Layout, top to bottom:

- A `.row` containing the filter bar (Status, Assignee, Deadline selects plus primary `Apply filters` and secondary `Clear filters`), and — only while the board holds at least one task — a secondary `Create task` link.
- A single result line with singular/plural agreement: `12 tasks`, `1 task`, `0 tasks`, `2 of 12 tasks match these filters`, `1 of 12 tasks matches these filters`.
- The task table inside a `.table-wrap` scroll container: `<caption>Task list</caption>`, columns Title, Assignee, Status, Deadline, Comments, Actions. The title is a link to the detail page; Assignee falls back to `Unassigned`; Status is a pill carrying the label text; Deadline is `.deadline` plus a state modifier and `No deadline` when absent; Comments is the count; Actions holds the row's status form (Status select, `Update` button) and an `Edit` link.

Two empty states replace the table entirely — a table with no rows is never rendered. When the board has no task at all the state is `<h2>No tasks yet.</h2>` with the copy "Create the first task to start tracking work on this project." and a `Create task` button. When tasks exist but none match, it is `<h2>No tasks match these filters.</h2>` with "The filters applied to this list exclude every task on the board." and a `Clear filters` link. The board total, not the presence of a filter, decides which one appears.

### 7.5.4 New Task and Edit Task (`/tasks/new`, `/tasks/<id>/edit`)

One template, two screens: `task` being `None` or stored decides the heading (`New task` / `Edit task`), the tab title, the form's accessible name and the form's action — nothing else. The five fields are Title, Description, Assignee, Status and Deadline, all filled from `values`, so a rejected submission returns with everything the operator typed and only the offending field flagged. Status defaults to `Pending` on create. The footer row holds the primary `Save task` button and a secondary `Cancel` link back to the task list. On an accepted save the operator lands on the task detail page; on a rejected one the form re-renders at 200 with the error summary above it.

### 7.5.5 Task Detail (`/tasks/<id>`)

Heading is the task title (`editThis is the page's `<h1>`). Content:

- A `<dl>` of Description (`No description.` when empty), Assignee (`Unassigned`), Status (badge), Deadline (`.deadline` with state, `No deadline` when absent), Created and Updated timestamps.
- `.quick-actions`: a Status select with `Update status` and an Assignee select with `Assign`, both secondary. The two forms render no visible box; the selects and buttons name them with the `form` attribute, so document order stays the reading and tab order.
- A `.row` with secondary `Edit task` and `Back to tasks` links.
- `<h2>Comments</h2>`: an `<ol>` of the conversation, oldest first, each item showing the author name in bold, a `<time>` element and the body; `<p>No comments yet.</p>` in an empty state when there are none.
- `<h2>Add a comment</h2>`: the page's only primary action — Author select (`Select an author` placeholder) and Comment textarea, then `Add comment`.

### 7.5.6 Project (`/project`)

Heading `Project`. With a stored record the screen opens with a `<dl>` of Name, Description, Start date and End date; before the first save it opens with `<h2>No project details yet.</h2>` and a one-sentence instruction. Beneath, the same four-field form always renders — saving it is what creates the row — with the primary `Save project details` button. Date fields carry a visible hint ("Pick a date with the calendar button, or type it in the order the field's segments show."). When a submitted date is text the calendar field cannot display, the field's `value` is withheld and the entry is stated back beside the field ("You entered "31 February". This field shows a calendar date only, so the date must be entered again.") so nothing the operator typed is silently lost.

### 7.5.7 Error Screens (400, 404, 500)

All three share one shape: an `.empty-state` containing `<h1>{{ error.name }} ({{ error.code }})</h1>`, the `error.description` sentence, and a `.row` of secondary button links. Failure pages have no primary action to retake, so every button is secondary.

| Screen | Heading rendered | Extra copy | Actions |
|---|---|---|---|
| `errors/400.html` | `Bad Request (400)` | The view's description, naming the parameter the request got wrong | Back to the dashboard |
| `errors/404.html` | `Not Found (404)` | The standard description plus "The task or page you asked for does not exist. The task list shows every task that does." | Back to the dashboard, Back to tasks |
| `errors/500.html` | `Internal Server Error (500)` | The standard description only — the exception, its arguments and any traceback are never rendered | Back to the dashboard |

The 500 page is the interface's information-disclosure boundary and deliberately offers no retry control, since a retry would resend the request that just failed; its only job is to stay readable and keep every other screen reachable through the shell.


## 7.6 User Interactions

Every interaction is a discrete, explicit submission followed by a full page load. Because no script ships, there is no inline validation, live filtering, auto-submitting select, modal, toast, confirmation dialog, drag-and-drop, hover-only menu or optimistic update — nothing on a screen changes until a button or link is activated. That constraint is stated as a design rule in `partials/_filter_bar.html` ("nothing on the page moves until that button is pressed") and in `base.html` ("nothing in the template tree carries a script element or an inline event handler attribute").

| Interaction | Where | How it is triggered | Feedback the operator gets |
|---|---|---|---|
| Navigate between sections | Header navigation, present on every screen including error pages | Link | New page; the current section is bold, underlined and `aria-current="page"` |
| Drill into a metric | Dashboard metric cards | Click anywhere on the card | Task list with that status pre-selected |
| Reveal or start a task | Dashboard "Create task"/"Create the first task", task list "Create task", task list title links | Link | Form or detail page |
| Filter the board | Filter bar selects | Choose values, then `Apply filters` | Reloaded list, result line, filters pre-selected in the controls |
| Reset filters | `Clear filters` | Link to the unfiltered list | All three selects return to `All` |
| Change a status in place | A list row | Pick a status, press `Update` | Return to the same filtered list, flash "Status updated to …", row now carries the new badge |
| Change status or assignee in context | Task detail quick actions | Pick a value, press `Update status` or `Assign` | Same task page reloaded with the new value and a flash |
| Clear an assignment | Task detail Assignee select, list row assign control | Choose `Unassigned` | Flash "Task unassigned."; Assignee column reads `Unassigned` |
| Save or correct a form | Project, task form, comment form | `Save …`/`Add comment`; on rejection correct the flagged field and resubmit | 302 + flash, or the same form at 200 with values preserved and messages shown |
| Abandon a form | Task form `Cancel`, detail `Back to tasks` | Link | No state change |
| Recover from a failure | Error screens | `Back to the dashboard`, `Back to tasks` | A working screen; nothing is resubmitted |

**One primary action per screen.** Button weight encodes the screen's main job, and only one control carries `button--primary` at a time: Dashboard → the create control; Task list → `Apply filters` (the row `Update` and the toolbar `Create task` are secondary); New/Edit task → `Save task`; Task detail → `Add comment` (so `Update status`, `Assign`, `Edit task` and `Back to tasks` are secondary); Project → `Save project details`; error screens → none, because there is no action to retake. The task list further guarantees that exactly one create control exists in either of its states: the toolbar link renders only when the board holds a task, and the empty state supplies its own otherwise.

**Empty-state inventory.**

| Condition | Screen and heading | Copy | Control offered |
|---|---|---|---|
| No tasks at all | Dashboard, `<h3>No tasks yet.</h3>` | "Create a task to start tracking work, or load the sample data by running `flask --app app seed-db`." | Primary "Create the first task" |
| No project recorded | Dashboard, `<h3>No project details yet.</h3>` | "The project name, description, start date and end date can be recorded with the button below." | Secondary "Edit project details" |
| No tasks at all | Task list, `<h2>No tasks yet.</h2>` | "Create the first task to start tracking work on this project." | "Create task" |
| Filter matches nothing | Task list, `<h2>No tasks match these filters.</h2>` | "The filters applied to this list exclude every task on the board." | "Clear filters" |
| No project recorded | Project, `<h2>No project details yet.</h2>` | "Record the project's name, description, start date and end date with the form below." | The form itself |
| No comments | Task detail, `<p>No comments yet.</p>` | — | The add-comment form below |

**Validation feedback.** A rejected submission produces three coordinated signals and changes nothing in the database: a summary block above the form (`role="alert"`, "There is a problem with this form. Please correct the fields below.", then one `<li>` per message so every problem is visible at once); one sentence beside each offending control (`<p class="field-error" id="<field>-error">`); and `aria-invalid="true"` with an `aria-describedby` that names that error id, followed by the field's hint id where one exists (`deadline-error deadline-hint`). Every typed value is re-rendered from `values`, including a date the calendar field cannot display, which is withheld from the control and echoed in text instead. Because there is no script, focus is not moved programmatically: the summary is announced by its `role="alert"` and the operator scrolls or tabs to the flagged field, which is outlined in the danger colour by `[aria-invalid="true"]`. Rejections never produce an error page — the address bar keeps the POST path and a resubmission is possible immediately.

**Confirmation.** Success is communicated twice: by the destination screen's new content and by one flash sentence directly beneath the header. There is no confirmation step before a write (nothing is destructive), and no dismiss control on a flash — it clears on the next request, which the POST-redirect-GET flow already guarantees.

**Keyboard and focus behaviour.** Controls are native, so the platform supplies tab order, select popups, the date picker and Enter/Space activation. The detail page's two quick-action forms render no visible box; their selects and buttons are associated with the `form` attribute and laid out with `display: contents` in the `.quick-actions` grid, so the status select, assignee select, and their two buttons appear in one document, reading and tab order. A single `:focus-visible` ring (2 px, 2 px offset) is drawn for anchors, buttons, inputs, selects and textareas, nothing sets `outline: none`, and the date input gets a companion rule for focus on the native calendar button inside its shadow root. Single-line controls share a 2.75 rem (44 px) block size, meeting the touch-target floor.

**Reading state from the interface.** Status is always a word plus colour: the badge prints `Pending`, `In progress` or `Completed` and the class only fills the pill. Deadlines carry their whole sentence from `format_deadline` — `13 Nov 2026 · Due today`, `11 Nov 2026 · Overdue`, `16 Nov 2026 · Due in 3 days` — or the date alone when the task is completed or the deadline is further than seven days out; a completed task never reads as late. The list's result line compares matches against the board total, so an operator can always tell a filtered list from an empty board.

**Concurrency and session behaviour.** There is no sign-in, no inactivity timeout and no per-user state; two tabs work independently, each page re-reads the database on load, and the last write wins because quick actions post a single field and the task form posts all five. A stale page's quick action therefore overwrites only the field it names, while a stale form submission overwrites the whole task. No confirmation, lock or version indicator is offered, and none is claimed by the interface.


## 7.7 Visual Design Considerations

All presentation is declared in `app/static/css/app.css` (898 lines): a token block, base element styles, layout primitives, components, then a single media query. There is no second stylesheet, no framework, no preprocessor, no icon, image or webfont, no `@import`, no `url()`, no CSS custom property defined outside the one `:root` rule, and no class used by a template that the file does not define.

### 7.7.1 Design Tokens

Fifty-six custom properties are declared once in `:root` (lines 25–135) and consumed through `var()`, so every colour, space, size, radius and shadow has one home.

| Group | Tokens and values | Used for |
|---|---|---|
| Surfaces and separators | `--color-bg` `#f6f7f9`, `--color-surface` `#ffffff`, `--color-surface-active` `#e5e9ef`, `--color-border` `#cbd2da`, `--color-border-strong` `#6b7280` | Page background, cards, hairline row separators, control boundaries |
| Text | `--color-text` `#1b1f24`, `--color-text-muted` `#5a6472` | Body copy; hints, labels, secondary metadata |
| Brand ramp | `--color-primary` `#1d4ed8`, `--color-primary-hover` `#1743b3`, `--color-primary-active` `#133a8f` | Primary buttons, links, focus ring, current navigation item |
| Status pairs | pending `#374151` on `#eef1f5`; in progress `#17409e` on `#e7effd`; completed `#146c43` on `#e6f4ec` | The three badge variants, one pair per value of the closed status set |
| Attention | `--color-danger-text` `#b42318`, `--color-danger-bg` `#fdecea`, `--color-danger` `#b42318` | Overdue deadlines, rejected fields, the error flash, the error summary |
| Focus | `--color-focus` `#1d4ed8`, `--focus-ring-width` `2px`, `--focus-ring-offset` `2px` | The single `:focus-visible` ring |
| Spacing | `--space-1`…`--space-7` = `0.25rem`, `0.5`, `0.75`, `1`, `1.5`, `2`, `3rem` | Every padding, margin and gap |
| Typography | `--font-sans` (system UI stack), `--font-mono`, `--text-xs`…`--text-2xl` = `0.75`, `0.875`, `1`, `1.25`, `1.5`, `2rem`, weights 400/500/700, leading 1.25/1.5 | Headings, body, labels, badges, inline code |
| Shape and elevation | `--radius-1` `4px`, `--radius-2` `8px`, `--radius-pill` `999px`, two shadows | Controls, cards, panels, badge pills; resting card and raised hover |
| Layout and structure | `--container-max` `1080px`, `--border-width` `1px`, `--control-min` `12rem`, `--control-min-block` `2.75rem`, `--size-full`, `--flex-full-line`, `--flex-inline-fill`, `--grid-columns` `repeat(4, minmax(0, 1fr))`, `--grid-columns-narrow`, `--quick-action-columns` `repeat(2, max-content)`, `--quick-action-columns-narrow`, `--textarea-min-steps` `2` | Column width, filter control floor, 44 px control height, grid and flex behaviour |

The block documents one deliberate exception: the 640 px breakpoint cannot be a token, because a media-query condition cannot read `var()`.

### 7.7.2 Layout and Composition

- **Page column.** `.container` is a 1080 px centred column used by the header, the flash region, `<main>` and the footer, so every screen shares one left and right edge. `main > * + *` gives successive page sections a one-step vertical rhythm.
- **Shell.** `.header` is a surface with a hairline bottom edge holding the product name and `.nav`; the navigation wraps, is pushed to the far edge, and turns bold with a primary underline at `aria-current="page"`. `.footer` closes every page with one sentence of product context.
- **Primitives.** `.stack` is the gapped column used for form fields and page sections; `.row` is a wrapping centred flex line for a toolbar or an action group; `.grid` is the dashboard's four metric tracks; `.quick-actions` is a two-track grid whose member forms use `display: contents` so their controls stay in one reading and tab order.
- **Long text.** A 200-character task title, a long project name and long comment bodies are contained: `h1` and definition-list values carry `overflow-wrap: anywhere`, the table's first cell does too, and the table itself sits in a `.table-wrap` horizontal scroll container rather than widening the page.

### 7.7.3 Component Inventory

| Component | Class(es) | Visual behaviour |
|---|---|---|
| Metric card | `.metric` | Card surface, count in strong type above the label, whole card a link; hover swaps to the strong border and the raised shadow, `:active` drops the shadow |
| Filter panel | `.filters` | Panel with label-over-control columns floored at 12 rem, button row last |
| Task table | `.table-wrap`, `.table` | Scroll container, hairline row separators, non-wrapping header cells, uniform cell padding, content-width select inside the Actions cell |
| Buttons | `.button`, `--primary`, `--secondary`, `:disabled` | Primary uses the brand ramp across rest/hover/pressed; secondary keeps the strong border and fills one step on press; disabled is declared last so it wins on a hovered disabled control |
| Text controls | `.input`, `.select`, `.textarea` | One strong border, one radius, one 44 px single-line height, native select arrow and native date picker retained, `font: inherit` |
| Rejected field | `[aria-invalid="true"]`, `.field-error`, `.field-error__summary` | Danger border on the control, danger text beside it, and a banner above the form with the lead-in sentence and the list of messages |
| Status badge | `.badge`, `.badge--pending`, `.badge--in-progress`, `.badge--completed` | Pill with the status colour pair; the label text is always printed, no pseudo-element adds or replaces it |
| Deadline | `.deadline`, `--overdue`, `--today`, `--soon` | One type scale and one shape for all three states plus the neutral one, so no cell falls back to body text |
| Flash | `.flash`, `--success`, `--error` | Banner directly beneath the header; the only state feedback that survives a redirect |
| Empty state | `.empty-state` | Contained block with a heading, one sentence and at most one control, used for both empty data and every error screen |

The file contains five `:hover` rules and no `transition`, `animation`, `@keyframes`, `@supports`, `prefers-color-scheme` or print stylesheet: state changes are instantaneous and there is no motion, no dark theme and no alternate theme.

### 7.7.4 Colour Semantics and Contrast

Status and attention colour is always redundant with text — a badge prints its label, a deadline prints its sentence, a rejected field prints its message — so nothing depends on hue alone, which also keeps the interface usable in monochrome. The token comments state the contrast intent that the chosen values satisfy: body text and muted text clear 4.5:1 on both the page background and the card surface, each status text colour clears 4.5:1 on its own background (the completed pair being the lowest of the three), the secondary button and disabled control edges use `--color-border-strong` rather than the hairline because a control boundary must clear 3:1, and the hairline is used only for decorative separators.

### 7.7.5 Typography and Date Presentation

Type is the system sans stack at `--text-base` with a six-step ramp; headings share one rule with per-level sizes, `h1` at `2rem` and shrinking to `1.5rem` below the breakpoint. Only the dashboard's seed command uses the mono stack, through an inline `<code>`. Numbers are printed as they arrive — no thousands separator, unit or percentage on a metric card. Dates and times are formatted by `app/templating.py`, never by `strftime` or the host locale: the month names come from a fixed English tuple (`26 Oct 2026`, `5 Jan 2026` — an unpadded day), timestamps read `26 Oct 2026, 14:03` with seconds dropped and no time-zone conversion, and the deadline separator is a literal middle dot shared by the list and detail pages. The interface ships in English only, and a host with a different locale cannot change a rendered string.

### 7.7.6 Responsive Behaviour

One breakpoint, `@media (max-width: 640px)`, changes six things and nothing else: the container's inline padding narrows one step; `h1` drops to `--text-xl`; the metric `.grid` and the `.quick-actions` grid collapse to a single track; a wrapped `.row` gives its children a full line **except** buttons, which keep their own width, and the navigation, which keeps its place against the far edge; `.filters` takes a full line and each of its controls shares that line. The layout is otherwise fluid: the column, the wrapping rows and the scrolling table container carry narrower viewports without a second breakpoint.

### 7.7.7 Accessibility Conventions

| Concern | Convention in the markup and stylesheet |
|---|---|
| Document structure | One `<h1>` per page (the shell deliberately carries none), `<h2>` for page sections, `<h3>` only for the dashboard's empty states — no level is skipped |
| Landmarks and navigation | `<header>`, `<nav aria-label="Main">`, `<main class="container">`, `<footer>`; the current section is marked `aria-current="page"` and also bold and underlined, so it reads without colour |
| Forms | Each form has an `aria-label` naming its action; every control has a `<label for>`; `required` and `maxlength` state the mandatory fields and bounds; `novalidate` keeps browser bubbles from replacing the application's own messages |
| Error association | `aria-invalid="true"` plus `aria-describedby` naming the `<field>-error` id (and any hint id), with the error summary carrying `role="alert"` |
| Live feedback | Flash messages are `role="status"` (polite) for success and `role="alert"` (assertive) for the error category |
| Tables | A `<caption>` ("Task list") and `<th scope="col">` on every column |
| Focus | One visible `:focus-visible` ring on every interactive element; no rule removes an outline |
| Target size | All single-line controls share a 2.75 rem (44 px) block size |
| Long content | `overflow-wrap: anywhere` on headings, definition-list values and the table's first cell, so long words wrap instead of overflowing |
| Native affordances | Select arrows and the date picker are kept rather than replaced, since a replacement would need scripting |

### 7.7.8 Visual Hierarchy Rules

Button weight, heading level and empty-state placement all express one rule: the screen's principal job is the only primary control. Secondary styling is used for navigation that looks like an action (`Create task`, `Edit task`, `Back to tasks`, `Cancel`, `Edit project details`, `Clear filters`), for the quick actions that share a page with a form, and for every button on a failure page. Empty states never displace one another — the dashboard's task and project areas each answer an empty database in their own words, and the task list distinguishes an empty board from an empty result by the board total rather than by the presence of a filter.


## 7.8 References

- `app/templates/base.html` — the single page shell: `title`/`content` blocks, header navigation with `aria-current` derived from `request.endpoint`, flash include, 1080 px `<main>` column, footer, empty `data:` favicon and the one stylesheet link built with `app_path`; source of the "ships no JavaScript" statements.
- `app/templates/dashboard.html` — metric grid, task area and project panel; both empty states, the single create control and the heading hierarchy from `<h1>` to `<h3>`.
- `app/templates/tasks/list.html` — page heading, toolbar, the singular/plural result line, the `filters_applied` derivation, and the rule that the toolbar create link renders only on a non-empty board.
- `app/templates/tasks/form.html` — the shared create/edit form: five fields, `novalidate`, `aria-label` from the heading, `url_for(..., _method='POST')` actions, the unshowable-date echo and `Save task`/`Cancel`.
- `app/templates/tasks/detail.html` — the definition list, the two boxless quick-action forms with hidden `origin=detail`, the comment list, the add-comment form and the page's single primary action.
- `app/templates/project.html` — the project definition list, the empty state heading level, the four-field form, date hints and echoes, and the `values`/`errors` contract.
- `app/templates/partials/_flash.html` — the single `get_flashed_messages` call, `role="alert"` versus `role="status"` and the category-to-class mapping.
- `app/templates/partials/_filter_bar.html` — the GET filter form, its three selects, `Apply filters` as sole submit trigger and `Clear filters`.
- `app/templates/partials/_task_table.html` — the six-column table with caption, the per-row status form with `origin=list` and `filter_*` hidden inputs, the `Edit` link and both empty states.
- `app/templates/partials/_field_errors.html` — the `error_summary` and `field_error` macros and the `<field>-error` id contract shared with every form.
- `app/templates/partials/_metric_card.html` — the `metric_card(label, value, href)` macro that makes a whole card one link.
- `app/templates/errors/400.html`, `app/templates/errors/404.html`, `app/templates/errors/500.html` — the three error screens: heading shape, copy, secondary button links and the 500 page's deliberate omission of the exception and of any retry control.
- `app/templates/` — the complete UI template tree: five view templates, five partials and three error pages, with no script, image or asset file.
- `app/static/css/app.css` — the whole visual system: 56 custom properties, base elements, layout primitives, component classes, the single 640 px breakpoint, the `:focus-visible` ring and the documented contrast intent.
- `app/static/` and `app/static/css/` — evidence that the only shipped static asset is `css/app.css` (no JavaScript, images, fonts or build output).
- `app/templating.py` — `format_date`, `format_datetime`, `status_label`, `deadline_state`, `format_deadline`, `app_path`, `reference_day`, the fixed English month tuple and the filter/global registration in `init_app`.
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` and the `Task`/`Project`/`Comment`/`Member` dataclass fields the templates render.
- `app/validation.py` — `FIELD_LIMITS`, `ASSIGNEE_UNASSIGNED`, `DEFAULT_STATUS`, the `MSG_*` sentences shown beside fields, the parser output contract and the member-resolution rule behind the assignee and author controls.
- `app/__init__.py` — `create_app` wiring of the five Jinja globals, the three blueprints, the 400/404/405/500 handlers and the 405 redirect of a read of a write-only task action to the task page.
- `app/blueprints/dashboard.py` — the `GET /` view and its two-variable render context.
- `app/blueprints/tasks.py` — the nine task endpoints, the parse-call-service-flash-redirect order, the 400 descriptions, the `origin`/`filter_*` navigation contract and every flash sentence.
- `app/blueprints/project.py` — the `GET|POST /project` view, the `_values_from` mapping, the re-render on rejection and the "Project details saved." redirect.
- `app/services/tasks.py` — `ORDER BY t.id` display order with no pagination, the shared projection supplying `assignee_name` and `comment_count`, and the deadline bucket predicates.
- `app/services/members.py` — the read-only member directory that populates the assignee and author selects.
- `app/services/metrics.py` — the four dashboard counts and the unfiltered board total used by the list's result line.
- `requirements.txt` — the pinned versions of Flask 3.1.3, Jinja2 3.1.6, Werkzeug 3.1.9, itsdangerous 2.2.0 and MarkupSafe 3.0.4 cited in 7.1.
- `pyproject.toml` — `requires-python >= 3.12` for the runtime statement.


# 8. Infrastructure

## 8.1 Deployment Environment

### 8.1.1 Applicability and Target Environment Assessment

Taskboard is not a library or a distributable artifact with no runtime: it is a self-contained, server-rendered web application that runs as **one Python process on one host** and keeps its entire state in **one SQLite file** beside the checkout. Detailed multi-tier infrastructure architecture — separately scaled application, database, cache, queue and CDN tiers — is therefore **not applicable to this system**, and this section documents instead the single-host runtime, its build and distribution requirements, and the operating practices the code implies.

That conclusion is a census result, not an assumption. The checkout's 53 tracked files contain no `Dockerfile`, no `docker-compose.*`, no `.github/` directory or any other workflow file, no `*.yml`/`*.yaml` manifest, no `Makefile`, `tox.ini`, `noxfile.py` or `Procfile`, no `wsgi.py`, no `*.tf`, `*.service` or reverse-proxy configuration, and no `.env` file. `requirements.txt` is a closed seven-pin Flask-family closure with no cloud SDK, HTTP client, metrics client or database driver, `app/` opens no socket other than the server's own listener, and no template or stylesheet references an external URL.

| Environment attribute | Observed value | Evidence |
|---|---|---|
| Environment type | On-premises / single developer or operator workstation — no cloud, hybrid or multi-cloud component | Closed seven-pin closure; no cloud SDK or hosted-service configuration anywhere |
| Process model | One interpreter process serving HTTP; Werkzeug's development server; no worker pool, supervisor or reload supervisor configured | `app/__init__.py:90-218`; measured `Server: Werkzeug/3.1.9 Python/3.12.3` |
| Interpreter | CPython ≥ 3.12, measured on 3.12.3 | `pyproject.toml:5` |
| Persistent state | One SQLite file, default `instance/taskboard.sqlite3`, WAL journalling | `app/config.py:35`; `app/db.py:119-134` |
| Geographic distribution | None — process and state must share one host; the database path resolves against the repository root, not a network location | `app/config.py:65-95`; `app/__init__.py:135-143` |
| External services at runtime | None; no outbound dependency is required even for the first request | `requirements.txt`; `app/db.py` (stdlib `sqlite3` only) |

**Resource requirements.** Every figure below was measured on this checkout rather than estimated.

| Resource | Requirement | Measurement basis |
|---|---|---|
| Process memory | ~34 MB resident, ~180 MB virtual, for one serving process | `VmRSS 34,444 kB` / `VmPeak 179,724 kB` on the running server; `35,044 kB` peak RSS for in-process `create_app` plus three requests |
| CPU | Below one core; no parallelism configured, so a single vCPU is the ceiling that matters | The full 503-case suite, which exercises every screen, completes in 27.54 s on one core |
| Disk — source | 601,957 bytes of tracked non-documentation source (242,664 bytes for `app/`, 338,144 bytes for `tests/`) | Tracked file census |
| Disk — data | 40,960 bytes for a fresh schema **and** for the seeded dataset (10 × 4,096-byte pages), plus `-wal`/`-shm` sidecars while a connection is open | `PRAGMA page_size` 4096, `PRAGMA page_count` 10, seeded 1 project / 5 members / 12 tasks / 8 comments |
| Disk — budget | 1 GB on the host is ample: the database grows in 4 KB pages and the checkout is under 1 MB | Page arithmetic above; `.gitignore` already excludes the database and its sidecars |
| Network | Loopback only, no egress; 1,978 bytes for the dashboard, 2,417 bytes for the task list, 2,544 bytes for the project screen, and one 28,776-byte stylesheet | Measured response lengths; `app/static/css/app.css` |
| Log volume | Negligible: three INFO-producing call sites (start-up, schema application, seed) and no per-request application logging | `app/__init__.py:216-217`, `app/db.py:193`, `:279-280` |

**Compliance and regulatory requirements.** The repository implements no control that a regulated deployment would need, and it says so in its own configuration: the session key falls back to a deliberately fake development value, and session cookies are marked `HttpOnly` and `SameSite=Lax` but never `Secure`.

| Control area | Status in this repository | Consequence for deployment |
|---|---|---|
| Transport security | No TLS listener, no certificate option, no reverse proxy, no `SESSION_COOKIE_SECURE` | Traffic is plaintext HTTP; any non-loopback bind exposes content and the session cookie |
| Authentication / authorisation | Absent — no user model, no login route, no role check; the 12 URL rules are all unauthenticated | The host's network position is the only access control |
| Encryption at rest | Absent — the SQLite file is plaintext | File-system permissions and disk encryption are the host's responsibility |
| Audit trail | Absent — only start-up, schema and seed events are logged, with no actor identity and no request log of the application's own | No who-changed-what record exists; `app/` keeps no history table |
| Personal data handling | Sample identities are fictional (`@example.com`) and the schema stores no credentials | Nothing in the product establishes consent, retention or erasure procedures |
| Data retention / deletion | Only by replacing the file: `init-db` drops all four tables and `seed-db` rebuilds them | Retention is an operator file-management decision, not a product feature |

The practical position: Taskboard is suitable for **non-regulated, single-machine use** where the host is trusted and the network path is loopback. Handling personal or regulated data would first require TLS termination, an authentication layer, an audit log, encryption at rest and a documented retention procedure — none of which exists in the checkout.

### 8.1.2 Infrastructure Architecture

The whole deployment is four artifacts on one machine: a Git checkout, a virtual environment, one interpreter process, and one SQLite file together with its sidecars and its log stream. Nothing is provisioned outside the host.

```mermaid
flowchart LR
    subgraph Workstation["Operator workstation"]
        Browser["Web browser<br/>HTML forms, one stylesheet, no JavaScript"]
    end
    subgraph Host["Single host (on-premises machine)"]
        subgraph Source["Source and environment"]
            Checkout["Git checkout<br/>53 tracked files, 601,957 bytes of source"]
            Venv["Virtual environment<br/>pip install -r requirements-dev.txt<br/>7 runtime + 7 test pins"]
        end
        subgraph Process["One Python 3.12 process"]
            Server["Werkzeug 3.1.9 development server<br/>127.0.0.1:5000, single process"]
            Factory["create_app()<br/>Flask 3.1.3 + dashboard, tasks, project blueprints"]
            Templates["Jinja2 3.1.6<br/>14 templates, autoescaping on"]
        end
        subgraph State["Local state"]
            Database[("taskboard.sqlite3<br/>WAL, 4,096-byte pages, 40,960 bytes")]
            Sidecars["taskboard.sqlite3-wal<br/>taskboard.sqlite3-shm"]
            LogStream["stderr log stream<br/>start-up, schema, seed records"]
        end
    end
    Checkout --> Venv
    Venv --> Server
    Browser -->|"HTTP/1.1 on loopback, no TLS"| Server
    Server --> Factory
    Factory --> Templates
    Factory -->|"get_db(): one connection per application context"| Database
    Database -.- Sidecars
    Factory --> LogStream
    Templates -->|"GET /static/css/app.css, 28,776 bytes"| Browser
```

| Layer | Component and version | Binding or location | Evidence |
|---|---|---|---|
| Host | Any CPython-capable machine; no hypervisor, cloud account or container runtime needed | — | Absence census in §8.1.1 |
| Interpreter | CPython ≥ 3.12 (measured 3.12.3) | `requires-python = ">=3.12"` | `pyproject.toml:5` |
| Environment | One virtualenv holding the exact pins | `pip install -r requirements-dev.txt` | `requirements-dev.txt:1-4` |
| Web server | Werkzeug 3.1.9 development server | Loopback; the repository configures no host or port | Measured response headers |
| Application | Flask 3.1.3, `create_app()` factory, three blueprints, four error handlers | `flask --app app` | `app/__init__.py:90-218` |
| Presentation | Jinja2 3.1.6 with autoescaping; 14 templates; one 28,776-byte stylesheet | `app/templates/`, `app/static/css/app.css` | `app/templating.py:333-347` |
| Command line | click 8.5.0 behind `init-db` and `seed-db` | `flask --app app <command>` | `app/db.py:249-293` |
| Data store | stdlib `sqlite3`, WAL, `foreign_keys ON`, 30 s busy timeout | `instance/taskboard.sqlite3` by default | `app/db.py:57-134` |
| Logging | `app.logger`, raised from NOTSET to INFO, Flask's own stderr handler | No file sink, no rotation, no aggregation | `app/__init__.py:123-130` |

### 8.1.3 Network Architecture

There is no network topology to draw beyond one loopback socket. The application serves plain HTTP on the local interface, requires no outbound route, and terminates no TLS — so any hop a reverse proxy or load balancer would normally occupy simply does not exist in the repository.

```mermaid
flowchart LR
    subgraph HostNet["Host network namespace"]
        Loopback["Loopback interface<br/>127.0.0.1 — the address every documented run command uses"]
        Socket["TCP port 5000<br/>Werkzeug default; --port overrides it"]
        AppProc["Single Werkzeug process<br/>thread-per-request, no worker pool"]
        StaticRoute["GET /static/&lt;path&gt;<br/>serves app/static/css/app.css"]
        ErrorPages["400 / 404 / 405 / 500 pages<br/>rendered inside the shared shell"]
    end
    Client["Browser on the same host"] --> Loopback --> Socket --> AppProc
    AppProc --> StaticRoute
    AppProc --> ErrorPages
    AppProc -.->|"no outbound socket"| Egress["No egress requirement:<br/>no HTTP client, no cloud SDK,<br/>no external asset reference"]
```

| Network property | Observed configuration | Evidence |
|---|---|---|
| Listener | No bind address or port is set anywhere in code; `flask --app app run` therefore uses Werkzeug's `127.0.0.1:5000` default | Zero matches for `5000`, `127.0.0.1` or a host setting in `app/`, `seed.py` and `tests/` |
| Transport | Plain HTTP/1.1; no certificate, no `--cert`/`--key` usage, no proxy, no HSTS, no `SESSION_COOKIE_SECURE` | Response headers carry `Server: Werkzeug/3.1.9 Python/3.12.3`, `Vary: Cookie`, `Connection: close` and no security header |
| Response headers | Flask defaults only: no `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Access-Control-*` or gateway header | Repository-wide grep for those names returns nothing |
| Egress | None required; the only resource fetched by a browser is the application's own stylesheet | `app/templating.py:304-330` builds every link from the URL map; no template references a host |
| Host header handling | A request whose `Host` the routing layer refuses still receives the rendered 400 page, because the shell and error pages build links through `app_path` rather than `url_for` | `app/templating.py:91-95`, `:304-330` |
| Exposure surface | If the process is bound beyond loopback, it is directly reachable: no firewall rule, TLS terminator, authentication filter or rate limit sits in front of it | Absence of any proxy or auth configuration |

Because the state lives in a file on the same machine, the deployment needs **no DNS name, no load balancer, no NAT rule and no inter-service connectivity**. That is also why no network diagram has a second tier to show.

### 8.1.4 Environment Management

**Infrastructure as Code.** There is no IaC of any kind: no `*.tf`, no CloudFormation or ARM template, no Ansible, Chef or Puppet content, no provisioning shell script and no `Makefile`. Reproducibility is achieved by three substitutes that the repository does own, and each is idempotent so a re-run converges rather than duplicates.

| Substitute for IaC | Mechanism | Why it is sufficient here |
|---|---|---|
| Exact dependency specification | Two requirement files with `==` pins only — no ranges, extras, markers, hashes or index URLs | A fresh virtualenv resolves to one dependency set |
| Declarative bootstrap in code | `create_app()` creates the database folder with `os.makedirs(exist_ok=True)` and applies the schema only when the `task` table is absent | Provisioning a host is reduced to running the app once |
| Self-describing data model | `app/schema.sql` carries its own child-first `DROP TABLE IF EXISTS` statements plus all DDL | A database is rebuilt from one file, and executing it twice is safe |

The provisioning procedure, which is the whole of what an IaC template would otherwise describe:

| Step | Command | Effect and idempotence |
|---|---|---|
| 1. Install interpreter | Distribution package manager for CPython ≥ 3.12 | No-op if a conforming interpreter exists |
| 2. Create environment | `python3 -m venv .venv` | Safe to re-run; `.venv/` is git-ignored |
| 3. Install dependencies | `pip install -r requirements-dev.txt` | Installs the runtime closure plus the seven test pins; re-running converges |
| 4. Configure (optional) | `export DATABASE=…`, `export SECRET_KEY=…` | Both have working defaults, so the app starts with neither set |
| 5. Bootstrap schema | `flask --app app init-db` (or let the first start do it) | Drops and recreates all four tables; `-wal`, `-shm` sidecars are recreated as needed |
| 6. Load sample data (optional) | `flask --app app seed-db` | Rebuilds the schema and inserts 1 project, 5 members, 12 tasks, 8 comments |

**Configuration management.** Configuration is five keys, resolved in one place, with a precedence chain of caller mapping → environment variable → documented default. Only two environment variables are read anywhere in the codebase.

| Setting | Default | Production override | Evidence |
|---|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3`, resolved against the repository root into an absolute path | Absolute path on a backed-up volume | `app/config.py:35`, `:53-59`; `app/__init__.py:135-143` |
| `SECRET_KEY` | `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`, documented as visibly fake | A real secret supplied only through the environment | `app/config.py:29-32`, `:55` |
| `SESSION_COOKIE_SAMESITE` | `"Lax"` | Left at `Lax`; no override path exists beyond the caller mapping | `app/config.py:56` |
| `SESSION_COOKIE_HTTPONLY` | `True` | Left `True`; ditto | `app/config.py:57` |
| `TESTING` | `False` | Set only by the test fixtures, never by an operator | `app/config.py:58`; `tests/conftest.py:70-79` |

Two behaviours matter operationally. An empty environment value is treated as unset (`os.environ.get(...) or DEFAULT`), so `DATABASE=""` cannot produce an empty path. And a caller-supplied mapping outranks the environment, which is exactly how each test pins its own temporary database and secret key — no test can be influenced by a developer shell.

**Environment promotion strategy.** The repository defines no staging or production environment files, no `dev`/`test`/`prod` configuration split and no deployment pipeline, so promotion is expressed entirely by configuration precedence and by the test suite standing in as the verification tier.

```mermaid
flowchart LR
    subgraph Development["Development tier (workstation)"]
        DevData["DATABASE unset<br/>instance/taskboard.sqlite3"]
        DevKey["SECRET_KEY unset<br/>DEV_SECRET_KEY fallback"]
        DevRun["flask --app app run<br/>first start applies the schema"]
    end
    subgraph Verification["Verification tier (same host, in process)"]
        VerConfig["create_app with TESTING, fixed SECRET_KEY,<br/>absolute DATABASE inside tmp_path"]
        VerGate["503 cases + 85% branch coverage floor<br/>exit 0 required"]
    end
    subgraph Operation["Operation tier (local instance)"]
        OpData["DATABASE set to a backed-up path"]
        OpKey["SECRET_KEY set to a real key"]
        OpRun["flask --app app run on loopback<br/>re-running the suite is the release gate"]
    end
    DevRun --> VerConfig --> VerGate
    VerGate -->|"exit 0"| OpData
    DevData --> VerConfig
    DevKey --> VerConfig
    OpData --> OpRun
    OpKey --> OpRun
```

| Tier | Data | Distinguishing configuration | Evidence |
|---|---|---|---|
| Development | Disposable `instance/taskboard.sqlite3`, git-ignored, rebuildable by `seed-db` | Nothing set; development fallbacks apply | `.gitignore:6-15`; `app/config.py:53-59` |
| Verification | A fresh `tmp_path` SQLite file per test, seeded on demand | `TESTING=True`, fixed test secret key, absolute `DATABASE` | `tests/conftest.py:63-92` |
| Operation | The database named by `DATABASE`, copied before change | `DATABASE` and `SECRET_KEY` both set in the environment | `app/config.py:53-59` |

Because there is no separate staging host, the verification tier runs in the same interpreter and the same process model as operation — which is what makes the suite a meaningful gate for a deployment of this shape. Promotion of a schema change is manual: `app/schema.sql` drops and recreates tables, so a change to it cannot be applied to a populated database without exporting the rows first (see §8.8).

**Backup and disaster recovery.** The only state worth backing up is the SQLite file and its sidecars; everything else is reproducible from the checkout. Nothing in the repository automates backup, schedules a snapshot or ships data anywhere.

| Asset | Failure mode | Recovery action | Evidence |
|---|---|---|---|
| `taskboard.sqlite3` (+ `-wal`, `-shm`) | Deleted, corrupted or restored from an inconsistent copy | Copy the file while the process is stopped — or take a consistent copy with `sqlite3 … ".backup"` — then restart; `create_app()` reapplies the schema only if the `task` table is missing | `app/db.py:196-218`; `.gitignore:6-15` |
| Database contents | Data loss with an intact schema | `flask --app app seed-db` rebuilds the schema and restores the 28-row sample dataset, printing one summary line | `app/db.py:257-280`; `seed.py:48-…` |
| Database unusable (directory, or bytes that are not SQLite) | Start-up refuses with a one-line `ClickException` naming the setting, path, library reason and the `seed-db` fix; the file is left untouched | Delete the file named in the message and re-run `seed-db` | `app/db.py:86-94`, `:221-246`; `app/__init__.py:140-172` |
| Application source | Host loss or a bad edit | Re-clone the Git checkout (63 commits, `main` branch) and reinstall the pins | Repository history |
| Virtual environment | Interpreter upgrade or corruption | Recreate with `python3 -m venv .venv` and `pip install -r requirements-dev.txt` | `requirements-dev.txt` |

Recovery objectives follow from that model rather than from a published SLA. The **recovery point objective is set by how recently the file was copied** — the application itself keeps no journal beyond SQLite's WAL, so a copy taken mid-run without SQLite's backup API can be internally inconsistent. The **recovery time objective is a few minutes**, because recovery is a file restore plus one process start, or in the worst case a re-clone plus a `seed-db` that costs seconds on a 40 KB database. Both are operator practices implied by the code; the repository documents neither, and no backup schedule, retention rule or restore test exists in it.



## 8.2 Cloud Services

**Cloud services are not used, and the repository gives the reason structurally rather than by preference.** Taskboard's entire persistence layer is one SQLite file opened in-process through the standard library, its full runtime dependency set is seven Flask-family pins, and no module in `app/`, `seed.py` or the templates opens an outbound connection. There is consequently no cloud provider to select, no core service to version, no availability zone to design for, no bill to optimise and no provider-specific compliance surface to inherit.

| Cloud capability | Required by this system? | Why not — evidence |
|---|---|---|
| Managed database | No | The data layer is stdlib `sqlite3` opening a local file (`app/db.py:105-134`); no driver for any hosted database appears in the seven-pin closure |
| Object storage | No | Nothing in `app/` writes or reads an object store; the only persisted artifact is the database file and the only served asset is `app/static/css/app.css` |
| Queue, broker, cache | No | All work is synchronous inside one request; the five service modules call `get_db()` and return frozen dataclasses |
| Secret manager, KMS, IAM | No | Configuration is two environment variables plus three defaults (`app/config.py:53-59`); there is no identity, role or key-management code |
| CDN, DNS, load balancer | No | The browser fetches one stylesheet from the same origin over loopback; `app_path` builds relative paths from the URL map (`app/templating.py:304-330`) |
| Cloud SDK / API client | No | Repository-wide import census finds only Flask-family packages, `click` and the standard library |
| Compute instance | Not as a cloud service — a plain host of any kind suffices | The process needs a Python 3.12 interpreter and a writable directory, nothing more (`app/config.py:65-95`) |

**High availability design.** None exists and none is possible within the current architecture: availability equals the uptime of one process on one host, and the state is a single file that cannot be shared safely by two writers. There is no replica, no failover target, no health endpoint for a load balancer to poll and no session store outside the flash cookie, so a second instance would add contention on the SQLite write lock rather than capacity. The only high-availability mechanisms present are local ones: WAL journalling lets a reader proceed from its snapshot while a writer holds the lock, and a 30-second busy timeout absorbs a competing writer instead of failing the page (`app/db.py:57-62`, `:119-134`).

**Cost optimisation.** There is no cloud spend to optimise, so the relevant discipline is host-level: the measured footprint (~34 MB resident, under one vCPU, a 40 KB database) fits any machine that can run CPython 3.12, and the deployment adds no idle managed service. Section 8.7.2 prices the optional case of hosting the same single process on a small cloud virtual machine, which is a hosting decision rather than an application requirement.

**Security and compliance considerations.** Because no provider boundary exists, none of the controls a cloud deployment typically inherits — network isolation, managed key custody, provider audit logs, DDoS absorption, certificate management — is available. The security posture is entirely the host's: loopback-only binding, plaintext HTTP, no authentication, `HttpOnly` and `SameSite=Lax` session cookies and Jinja autoescaping are the whole of it (§8.1.3, §8.6.3). A deployment that needed any inherited control would have to add it at the host or network layer, and nothing in the repository describes how.



## 8.3 Containerization

**Containerization is not applicable to this system, and the repository contains no container artifact of any kind.** The 53 tracked files include no `Dockerfile`, no `.dockerignore`, no `docker-compose.*`, no image reference, no registry configuration and no build step that produces or consumes an image; `.gitignore` carries no image-related pattern either. The only run mode in the checkout is a source tree executed by a virtualenv interpreter — `pip install -r requirements-dev.txt`, then `flask --app app run` — so there is no image to select a base for, version, optimise or scan.

| Container concern | Position in this repository | Evidence |
|---|---|---|
| Container platform | None selected; no runtime, daemon or CLI is referenced | No `docker`/`podman`/`containerd` reference outside the documentation folder |
| Base image strategy | Not applicable — no image exists | Absence census of the 53 tracked files |
| Image versioning | Not applicable; the only version marker is `version = "0.1.0"` in `[project]`, which nothing reads at runtime | `pyproject.toml:3`; zero matches for `0.1.0` or `__version__` in `app/`, `seed.py`, `tests/` |
| Build optimisation | Not applicable; there is no build — the source is executed in place | No `[build-system]` table, no bundler, no asset pipeline (one hand-written stylesheet) |
| Security scanning | Not applicable and also absent at the host level: no scanner, no SBOM, no vulnerability audit is configured | `requirements-dev.txt` holds seven test-execution pins and nothing else |

Packaging the application into an image would not be free, because three properties of the code assume the checkout's own directory layout at run time. They are recorded here so that any future containerisation is a reviewed design change rather than a surprise:

- **The database lives outside the package.** `create_app()` creates the folder holding `DATABASE` and resolves a relative path against `os.path.dirname(app.root_path)`, not against `app.instance_path`, precisely because an installed distribution would otherwise place data under `<prefix>/var/app-instance` (`app/__init__.py:12-19`, `:135-143`; `app/config.py:65-95`). A container would therefore need a mounted volume for `instance/`, or an absolute `DATABASE` pointing at one.
- **`seed-db` imports a top-level module.** The command does `from seed import seed_database` and, when that import fails on the name `seed`, reports "seed.py was not found at the repository root; run this command from there." (`app/db.py:82-84`, `:268-276`). The working directory must be the repository root for the documented seeding path to work.
- **The DDL is read from the package.** `seed.py` resolves the schema as `Path(__file__).resolve().parent / "app" / "schema.sql"`, and `app/db.py` reads it through `current_app.open_resource`, so the `app/` package layout has to survive whatever mechanism delivers the code (`seed.py:36`; `app/db.py:64-67`, `:188-193`).



## 8.4 Orchestration

**Orchestration is not applicable to this system.** Nothing in the checkout is scheduled, clustered, replicated, load-balanced or supervised: there is no Kubernetes manifest, Helm chart, Compose file, Swarm or Nomad job, ECS task definition, systemd unit, supervisord configuration or process manager. The complete runtime is one process in the foreground of the shell that started it, listening on loopback, with the application's entire state in a file on the same host.

| Orchestration concern | Position in this repository | Evidence |
|---|---|---|
| Platform selection | None — no orchestrator is referenced by any tracked file | Repository census (§8.1.1); no YAML manifest of any kind exists |
| Cluster architecture | Not applicable — there is no cluster, node pool, namespace or scheduler | Single foreground process; measured `Server: Werkzeug/3.1.9 Python/3.12.3` |
| Service deployment strategy | Not applicable — a "deployment" is a process restart (§8.5.2) | No replica set, rollout strategy or readiness gate exists to configure |
| Auto-scaling | Not applicable and not implementable as designed: scaling needs a health signal and a shared-state story, and neither exists | No `/health`, `/readiness`, `/metrics` or version endpoint among the 12 `url_map` entries |
| Resource allocation policies | None inside the application; limits can only be set on the host or VM | No memory, CPU or connection-pool setting anywhere in `app/config.py` (five keys, none a limit) |

Two structural facts make replication unsafe rather than merely unnecessary, and they are the reason orchestration would be the wrong answer even if a platform were available:

- **A single-writer data file.** Every connection is opened on the same SQLite file (`app/db.py:105-134`); WAL lets readers work from their snapshot, and the 30-second busy timeout absorbs a competing writer, but two processes writing would serialise on the file rather than scale.
- **A deliberately single project row.** `app/schema.sql:22-23` pins the project table with `CHECK (id = 1)`, so the data model has no notion of a tenant or a shard to distribute across instances.

What a supervising mechanism would replace is the operator's own restart discipline: today the process is started by hand, its stderr is the only log destination, and there is no restart-on-failure or start-on-boot behaviour. That gap is documented as a maintenance procedure in §8.8 rather than described as an orchestration capability.



## 8.5 CI/CD Pipeline

No CI/CD service is configured in this repository — there is no `.github/` directory, no `.gitlab-ci.yml`, no `Jenkinsfile`, `tox.ini`, `noxfile.py`, `Makefile` or `.pre-commit-config.yaml`. What does exist is a **complete, self-deciding build gate** that any runner can execute as a single command: `pytest` collects 503 cases, measures branch coverage over `app/` and fails the run on a shortfall. This section documents that gate as the build pipeline, and the operator procedure implied by the code as the deployment pipeline.

### 8.5.1 Build Pipeline

**Source control triggers.** Nothing in the repository initiates a build. Every trigger below is either manual or absent, and the git history (63 commits on `main`, no tags) shows no workflow file ever having been added and removed.

| Trigger | Status | Evidence |
|---|---|---|
| Commit or push hook | Absent — no CI definition of any kind | No `.github/`, no `*.yml`/`*.yaml`, no `Jenkinsfile` |
| Pull-request gate | Absent — merges are recorded in history with no automated check attached | `git log` merge commits; no workflow configuration |
| Manual invocation | The only real trigger: `./.venv/bin/python -m pytest` from the repository root | `requirements-dev.txt:3` |
| Schedule, tag or release trigger | Absent — the repository has no git tags and no release job | `git tag` returns nothing |

**Build environment requirements.** The environment is deliberately minimal, which is what allows the same command to run on a workstation and on any runner.

| Requirement | Value | Why it is fixed there |
|---|---|---|
| Interpreter | CPython ≥ 3.12 (measured 3.12.3) | `pyproject.toml:5`; the suite and the app are exercised on 3.12.3 |
| Isolated environment | One virtualenv; `pip install -r requirements-dev.txt` | `requirements-dev.txt:1-4`; `.gitignore:1-4` excludes `.venv/` |
| System toolchain | None — no compiler, database server, broker, Node.js runtime or browser driver | Pure-Python Flask-family pins; stdlib `sqlite3`; tests run in process |
| Disk and network | ~1.8 MB working tree; network only for the dependency install | Tracked-byte census; no runtime egress |
| Duration | Dependency install in seconds; gated suite 27.54 s measured | Suite run on this checkout |
| Outputs | Terminal coverage table, `.coverage` data file in the repository root | `pyproject.toml:12`; `.gitignore:29-34` |

```bash
python3 -m venv .venv
./.venv/bin/pip install -r requirements-dev.txt
./.venv/bin/python -m pytest
```

**Dependency management.** Dependencies are managed by two requirement files with exact `==` pins and nothing else — no version ranges, extras, environment markers, hashes, index URLs or lock file. The second file pulls the first in, and the install-through-the-dev-file rule exists so the runtime file is never typed alone.

| Set | Pins | Contents | Evidence |
|---|---|---|---|
| Runtime closure | 7 | Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0 | `requirements.txt:8-14` |
| Test-time additions | 7 | pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0 | `requirements-dev.txt:7-25` |
| Install rule | — | `pip install -r requirements-dev.txt` installs both sets | `requirements.txt:1-5` |
| Integrity | — | No hashes and no lock file; pins are version-exact but not content-verified | Inspection of both files |

The practical consequence is that a build is reproducible in **versions** but not verified in **bytes**: `pip install --require-hashes` with a generated lock file would close that gap, and no such file exists today.

**Artifact generation and storage.** No artifact is built or stored. The distribution unit is the Git checkout itself; there is no wheel, sdist, image, binary bundle or artifact repository in the flow.

| Artifact | Produced today? | Where it would come from | Evidence |
|---|---|---|---|
| Wheel or sdist | No | `pip install .` would use the setuptools backend implied by the `[project]` table, since no `[build-system]` is declared | `pyproject.toml:1-5`; `.gitignore:23-27` |
| Container image | No | Nothing builds an image (§8.3) | Absence census |
| Static asset bundle | No | `app/static/css/app.css` is served as committed; there is no bundler or preprocessor | `app/static/css/app.css` |
| Test or coverage report file | Partially | `.coverage` in the repository root; no JUnit XML or HTML report | `pyproject.toml:12`; `.gitignore:29-34` |

**Quality gates.** Exactly two gates are enforced, and both are enforced on every invocation rather than at a chosen stage, because they are configured in `pyproject.toml` and applied by the runner.

| Gate | Threshold | Enforced by | Current result |
|---|---|---|---|
| Test outcome | Every collected case passes | pytest exit status | 503 passed in 27.54 s, exit 0 |
| Branch coverage of `app` | ≥ 85.00%, compared at two decimals | `fail_under = 85`, `precision = 2` in `[tool.coverage.report]`, applied by pytest-cov through `addopts` | 99.62% (832 statements, 228 branches) — gate message "Required test coverage of 85.0% reached" |
| Coverage scope | `app` package only | `source = ["app"]`, `--cov-branch` | `seed.py`, `Welcome.py` and root scripts are never measured |
| Absent gates | — | No linter, formatter, type checker, security scanner, dependency audit or secret scan is pinned or configured | `requirements-dev.txt` holds only the seven test-execution pins |

Two modules account for the entire margin below 100% and are named in every run's `term-missing` output: `app/db.py` at 97.40% (`ensure_schema`'s already-initialised short-circuit, line 216) and `app/services/members.py` at 90.91% (`get_member` for an id outside SQLite's integer range, line 57). A build pipeline should treat the coverage figure as a floor check, not a target, since the tree sits 14.62 points above it.

### 8.5.2 Deployment Pipeline

**Deployment strategy.** The only viable strategy is an **in-place, stop-the-world replacement**: stop the process, place the new checkout or configuration, start the process again. Blue-green and canary deployment have no meaning here because there is one process and one data file, and two instances would share the same SQLite file and serialise on its write lock.

| Strategy | Applicability | Reason |
|---|---|---|
| Blue-green | Not applicable | Requires two live environments; the state is one file, and both colours would write to it |
| Canary | Not applicable | Requires traffic splitting; the only client path is loopback to a single listener |
| Rolling | Not applicable | Requires multiple instances behind a balancer; nothing in the repository provides either |
| In-place restart (adopted) | Applicable | One process, one file, seconds to restart; the schema bootstrap makes a restart safe on a fresh or existing database |

```mermaid
flowchart TD
    Commit["Commit on main<br/>63 commits, no release tags"] --> Checkout["Clone or pull the checkout<br/>53 tracked files, 601,957 bytes of source"]
    Checkout --> Env["python3 -m venv .venv<br/>pip install -r requirements-dev.txt"]
    Env --> Suite["python -m pytest<br/>503 cases, coverage measured"]
    Suite -->|"exit 1: a case failed"| Stop["Stop: do not deploy"]
    Suite -->|"exit 2: coverage below 85%"| Stop
    Suite -->|"exit 0: 99.62% measured"| Preserve["Copy taskboard.sqlite3 aside<br/>process stopped, WAL sidecars included"]
    Preserve --> Reset["Optional: init-db for an empty schema<br/>or seed-db for the 28-row sample set"]
    Reset --> Start["flask --app app run --host 127.0.0.1 --port 5000"]
    Start --> Probe["Post-deployment probes<br/>GET /, /tasks, /project, one unknown id"]
    Probe -->|"200 / 404 as expected"| Live["Instance in service<br/>start-up INFO records in stderr"]
    Probe -->|"5xx or connection refused"| Rollback["Stop process, restore previous checkout<br/>and the copied database file, restart"]
```

**Environment promotion workflow.** Promotion repeats the same five steps at every tier; only the environment variables differ, because the repository defines no per-tier configuration files and no deployment automation.

| Step | Action | Verification | Evidence |
|---|---|---|---|
| 1. Gate | Run the suite in a virtualenv built from the pins | Exit 0 with the 85% floor reached | `pyproject.toml:7-30` |
| 2. Preserve state | Copy the database and its `-wal`/`-shm` sidecars with the process stopped | Copy opens and reports the expected row counts | `.gitignore:6-15`; WAL from `app/db.py:132` |
| 3. Place code | Update the checkout to the intended commit | `git log -1` names the commit | Repository history |
| 4. Configure | Set `DATABASE` and `SECRET_KEY` in the environment | The start-up record appears; the DEBUG record names the resolved path | `app/config.py:53-59`; `app/__init__.py:216-217` |
| 5. Start and probe | Start the server and run the post-deployment probes below | Every probe matches its expectation | §8.5.2 validation table |

**Rollback procedures.** Because there is no migration framework and no versioned artifacts, rollback is expressed in files and processes.

| Change rolled back | Action | Data implication |
|---|---|---|
| Application code | Stop the process, `git checkout <previous commit>`, start again | Database untouched; the schema is applied only when the `task` table is missing (`app/db.py:196-218`) |
| Configuration | Unset or correct `DATABASE` / `SECRET_KEY` and restart | A wrong `DATABASE` is reported as a one-line CLI error naming the path and the fix, with the file left byte-identical (`app/db.py:221-246`) |
| A `schema.sql` change | Restore the previous `schema.sql`; the changed file cannot be un-applied to a populated database | Rows survive only if they were exported first — the DDL drops and recreates all four tables (`app/schema.sql:10-14`) |
| Data damage (corruption, accidental `init-db` or `seed-db`) | Restore the copied file, or rebuild with `flask --app app seed-db` | A reseed returns the 28-row sample dataset and discards everything else (`app/db.py:257-280`) |

**Post-deployment validation.** The probes below are observable behaviours of the current code, so a pipeline step can assert them without new instrumentation.

| Probe | Expected result | Basis |
|---|---|---|
| `GET /` | `200`, 1,978 bytes, four metric cards rendered (zeros on an empty database) | Measured response; dashboard blueprint |
| `GET /tasks` and `GET /project` | `200`, 2,417 and 2,544 bytes | Measured responses |
| `GET /tasks/<unknown id>` | `404` rendered by `errors/404.html` inside the shared shell, not a Werkzeug page | `app/__init__.py:187-190`; measured 404 |
| `GET /static/css/app.css` | `200`, 28,776 bytes | `app/static/css/app.css` |
| `flask --app app seed-db` | Prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` | `seed.py:446-449`; `PROJECT_ID = 1` |
| Start-up log | INFO record "Taskboard ready; database initialised from the configured DATABASE setting"; the resolved path only at DEBUG | `app/__init__.py:46-53`, `:216-217` |
| Response header | `Server: Werkzeug/3.1.9 Python/3.12.3`, confirming the runtime the process actually runs | Measured headers |

**Release management.** There is no release process to inherit: no annotated tags, no `CHANGELOG`, no `LICENSE`, no release notes and no version bump anywhere — `version = "0.1.0"` in `pyproject.toml:3` is the only version marker and nothing reads it at run time. A release is therefore whatever commit `main` points at when the gate passes; a consumer cannot tell two releases apart from the application's own output. The minimum improvement that fits the existing shape is an annotated git tag on each gated commit, since the gate already produces the evidence a release note would cite.



## 8.6 Infrastructure Monitoring

The repository ships **no infrastructure monitoring**: no metrics endpoint, no agent or exporter, no tracing, no error tracker, no alerting rule, no log aggregation, no operational dashboard and no health check. The 12 `url_map` entries are all reviewer-facing pages or the static route, and a search of `app/`, `seed.py`, `tests/` and the configuration files finds no reference to a monitoring, telemetry or paging system. What exists is a stderr log stream and the development server's own access log; everything below distinguishes that observed reality from the controls a deployment would need to add.

### 8.6.1 Resource and Performance Monitoring

| Signal | Instrumented today? | What is actually available | Evidence |
|---|---|---|---|
| Process liveness | No | The port either accepts a connection or refuses one; nothing asserts liveness on a schedule | No health route among the 12 `url_map` entries |
| Memory and CPU | No | Host tooling only; measured ~34 MB RSS and ~180 MB virtual for one serving process | `/proc/<pid>/status` on the running server |
| Disk consumption | No | Host tooling plus the file's own size: 40,960 bytes for a fresh or seeded schema, in 4 KB pages | `PRAGMA page_size` 4096, `page_count` 10 |
| Request rate and latency | Partially — Werkzeug's development server writes one access line per request to stderr | `127.0.0.1 - - […] "GET / HTTP/1.1" 200 -`; no application-level timing, no percentile, no exporter | Measured server log |
| Application errors | Partially — Flask's own logging emits an `ERROR` record with a traceback to stderr when a view raises | Observed `ERROR in app: Exception on / [GET]` with the full traceback; the 500 page deliberately carries none of it | Verified probe; `app/__init__.py:192-195` |
| Database contention | No | A blocked statement waits up to 30 s, then the request ends on the 500 page; nothing counts or reports the wait | `app/db.py:57-62`, `:119-125` |
| Latency or throughput target | None exists to monitor against | No SLA, threshold or budget is declared anywhere in the repository | §4.8 |
| Notification path | None | No alert rule, webhook, mailer or pager integration | Absence census |

The five application log statements are the whole of the product's own telemetry: start-up at INFO, the resolved database path at DEBUG, a schema-application record, and the seed command's INFO and DEBUG pair (`app/__init__.py:216-217`; `app/db.py:193`, `:279-280`). Two of them deliberately omit the filesystem path so INFO output leaks no location — a privacy choice, not a monitoring one.

A deployment that needs real monitoring must add it at the host or wrapper layer. The minimum set that fits this architecture, none of which is implemented:

| Control to add | Why this system needs it | Cheapest fitting implementation |
|---|---|---|
| External uptime probe | A dead single process is invisible without one | Poll `GET /` every minute and alert on two consecutive non-200 responses |
| stderr capture with rotation | The only failure signal is a stderr traceback; a foreground shell loses it on a terminal close | Redirect the process's stderr to a file and rotate it (see §8.8) |
| Host resource sampling | Memory, disk and CPU have no in-app view | Host-level sampling of the process's RSS and the database file size |
| Restart-on-failure | Nothing restarts the process today (§8.4) | Any supervisor at the host level, kept single-instance |

### 8.6.2 Cost Monitoring and Optimization

| Cost concern | Position | Consequence |
|---|---|---|
| Billing or usage metering | None — no cloud account, no SDK, no billing API reference anywhere in the checkout | There is no spend to attribute, tag, budget or alert on |
| Cost of idle capacity | One process, ~34 MB resident, under one vCPU, a 40 KB database | The deployment's cost is the host's cost, whether or not the app serves a request |
| Cost of verbosity | Three INFO call sites and one DEBUG pair; no per-request logging | Log volume, and therefore log storage cost, is effectively constant |
| Cost of data growth | Rows are text in 4 KB SQLite pages; the seeded dataset and an empty schema both occupy 40,960 bytes | Storage cost grows only with real usage, and slowly |
| Optimisation lever inside the app | None meaningful — there is no cache to right-size, no pool to tune, no replica to downscale | Optimisation is entirely a host-sizing decision (§8.7) |

### 8.6.3 Security Monitoring and Compliance Auditing

**Security monitoring is absent.** There is no intrusion detection, no web application firewall, no rate limiting, no failed-access auditing, no file-integrity monitoring and no log shipping. The process logs no authentication event because there is no authentication; it logs no authorisation decision because there are no roles; and it logs no data change because no service writes an audit row.

| Security control | Present? | Detail | Evidence |
|---|---|---|---|
| Authentication / authorisation events | No | No user, login or role concept exists; all 12 URL rules are open to anyone who can reach the port | Blueprint route inventory; `app/` has no auth module |
| Data-change audit trail | No | The schema records `created_at` (and `updated_at` on project and task) but no actor column anywhere, so who changed a row cannot be reconstructed | `app/schema.sql:22-90` |
| Access log | Partially — Werkzeug's development-server access line on stderr, unparsed and unshipped | One line per request with method, path and status; no client identity beyond the peer address | Measured server log |
| Error log | Partially — Flask's `ERROR` record with traceback on stderr | No correlation id, no alerting, no retention | Verified probe |
| Transport and header hardening | No | No TLS, no HSTS, no CSP, no `X-Frame-Options`, no `X-Content-Type-Options` | Repository-wide header grep returns nothing |
| Session protection present | Yes | `HttpOnly` and `SameSite=Lax` cookies, signed with a key that falls back to a visibly fake development value | `app/config.py:29-32`, `:56-57` |
| Injection and XSS defence present | Yes | Parameterised SQL throughout the services; Jinja autoescaping on every template; a NUL-stripping parser | `app/db.py`; `app/templating.py`; `app/validation.py` |
| Error-message hygiene | Yes | The 500 page carries no exception text, and INFO records carry no filesystem path | `app/__init__.py:192-195`, `:46-53` |

**Compliance auditing cannot be performed against this repository as it stands.** The only durable record of activity is the database's own row timestamps; there is no append-only log, no tamper-evident store, no retention period and no way to attribute a change to a person or a process. That is coherent with the product's stated scope — a local, single-project board for one reviewer who is also the host owner, described in the interface itself as "a local, single-project task manager" (`app/templates/base.html:75`) — but it means a deployment in any audited context must add, at minimum, an actor-attributed change log, log retention with access control, and TLS with an authentication layer in front of the app.



## 8.7 Cost Estimates and Resource Sizing

### 8.7.1 Resource Sizing Guidelines

Sizing follows directly from the measured footprint in §8.1.1: the process is small, the state is tiny, and the binding constraint is not memory but the single-writer data file.

| Tier | Concurrent reviewers | vCPU | RAM |
|---|---|---|---|
| Documented use — one operator on the host | 1 | Any single core, shared is fine | 512 MiB (measured ~34 MB resident) |
| Small team on one host, still loopback or LAN | up to ~5 | 1 | 1 GiB |
| Beyond a handful of writers | — | — | Not a sizing problem: see §8.7.3 |

| Storage element | Sizing rule | Measured anchor |
|---|---|---|
| Operating system and interpreter | Distribution minimum plus the CPython 3.12 install | Not part of the repository |
| Checkout and virtualenv | Under 10 MB including the ~1.8 MB working tree and installed wheels | 601,957 bytes of tracked source |
| Database | Start at the 40,960-byte ten-page file; rows add hundreds of bytes each, so 1 GB of headroom covers any plausible single-project board | Fresh schema and the 28-row seeded dataset both occupy exactly 40,960 bytes |
| Log destination | A few kilobytes per start, unbounded only if DEBUG is enabled | Three INFO call sites, one DEBUG pair, no per-request application logging |
| Backup copies | Two or three retained copies of the database file per host | Each copy is well under 1 MB today |

### 8.7.2 Infrastructure Cost Estimates

The repository's own deployment model has **no infrastructure cost**: it runs on a machine the operator already owns, with no managed service, no egress, no licence and no hosted dependency. The table below prices the realistic alternatives for a deployment that wants the host to be someone else's, using 2026 list prices excluding tax.

| Option | Configuration | Indicative monthly cost | Note |
|---|---|---|---|
| Self-hosted, as designed | Existing workstation or on-premises machine | $0 incremental | The only option the repository describes |
| Smallest cloud VM | DigitalOcean Basic: 1 vCPU, 512 MiB, 10 GiB SSD, 500 GiB transfer | $4.00 [web] | Fits the measured 34 MB / under-one-core footprint |
| Smallest cloud VM (alternative) | AWS Lightsail Nano: 2 vCPU, 0.5 GB, 20 GB SSD, 1 TB transfer | $5.00, or $3.50 IPv6-only [web] | Bundle includes the disk, so no volume is needed |
| 1 GB cloud VM | Lightsail Micro-1GB, or DigitalOcean 1 GiB | $7.00, or $6.00 [web] | Comfortable headroom for a small team |
| 1 GB cloud VM (EU) | Hetzner CPX02: 1 vCPU, 1 GB, 20 GB NVMe | €6.49 ≈ $7.03 [web] | Excludes IPv4 address; list price excludes VAT |
| Block storage for the database volume | 10 GB attached volume | $1.00 (Lightsail, DigitalOcean at $0.10/GB-month); ≈€0.57 (Hetzner) [web] | Optional when the VM's own disk is used |
| Off-host backup target | DigitalOcean Spaces: $5.00/month including 250 GiB | $5.00 [web] | Object storage is not used by the app; this is an operator backup target |

| Deployment scenario | Components | Indicative monthly total | Annualised |
|---|---|---|---|
| Local host (documented model) | Existing machine, no added service | $0 | $0 |
| Minimal hosted instance | Smallest VM plus a 10 GB volume | ≈$5.00 | ≈$60 |
| Comfortable hosted instance | 1 GB VM plus a 10 GB volume | ≈$7.00–$8.00 | ≈$84–$96 |
| Hosted with off-host backups | Comfortable VM, volume, object-storage bucket | ≈$12.00–$13.00 | ≈$144–$156 |

Three cost properties are worth stating because they follow from the architecture rather than from a vendor choice. There is **no managed-database line item**, since SQLite is in-process. There is **no CDN, load-balancer, NAT-gateway or egress line item**, since the only client is the host's own browser and the app makes no outbound request. And there is **no scale-driven cost curve**: a second instance would not help throughput (§8.7.3), so cost grows only if the operator chooses a larger host.

### 8.7.3 Scalability Position

Scaling is **vertical only and bounded by the data layer**. The application holds no in-memory state between requests beyond the per-request connection cached on `flask.g`, so adding RAM or CPU buys headroom for concurrent requests but not capacity for concurrent writers: every write goes to one SQLite file, and the 30-second busy timeout is the only contention control (`app/db.py:57-62`, `:105-134`).

| Dimension | Current ceiling | What a change would require |
|---|---|---|
| Concurrent readers | Bounded by the process's request handling; plenty of headroom for a single-project board | Nothing — WAL already lets readers proceed from their snapshot |
| Concurrent writers | One at a time, serialised on the file lock | A database that supports concurrent writers; SQLite has no multi-writer mode |
| Horizontal instances | Not possible safely | A shared server-side database, a migration off `CHECK (id = 1)`, and removal of the repository-root path resolution |
| Vertical size | Trivial — 34 MB resident, under one core | A larger host, nothing in code |
| Users or tenants | One project row by schema rule | A schema and model change, not a deployment change |

The honest summary is that this system was designed for one reviewer on one machine, and it scales comfortably to that. Any requirement beyond it — several simultaneous editors, more than one project, a hosted multi-user service — is a product change before it is an infrastructure change, and no configuration, orchestration or hosting choice in this repository can substitute for that.



## 8.8 Maintenance Procedures

Maintenance on this system is file-and-process work with no automation behind it: no scheduled job, no migration tool, no supervisor and no operator CLI beyond the two Flask commands the application registers. The procedures below are what the code supports today.

| Task | Cadence | Command or action | Risk if done wrong |
|---|---|---|---|
| Gate a change | Before every deployment | `./.venv/bin/python -m pytest` from the repository root | None — read-only apart from the `.coverage` data file |
| Restart the process | After a code or configuration change | Stop the process, then `flask --app app run` | Requests are refused while it is down; there is no queue or drain |
| Back up the database | Before any reseed, schema edit or host change | Stop the process, copy `taskboard.sqlite3` and any `-wal`/`-shm` files | A copy taken while a writer is active can be internally inconsistent |
| Reset to an empty schema | When the schema changes or data must go | `flask --app app init-db` | Destroys every row: `app/schema.sql` opens with four `DROP TABLE IF EXISTS` statements |
| Restore the sample dataset | To return to a known board | `flask --app app seed-db` (prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.`) | Destroys every row and recomputes all dates from the day it runs |
| Rebuild the environment | When the interpreter or pins change | `python3 -m venv .venv` then `pip install -r requirements-dev.txt` | Installing `requirements.txt` alone leaves the suite unrunnable; a shared interpreter lets versions drift |
| Capture logs | Continuously, if any history is wanted | Redirect the process's stderr to a file and rotate it | A foreground terminal that closes takes the only failure record with it |
| Watch disk | Periodically | Check the database file size and the `-wal` sidecar | An unattended long-lived writer can grow the WAL until a checkpoint |
| Verify after restart | Every restart | The probe set in §8.5.2, plus the start-up INFO record | A silent misconfiguration looks identical to a healthy start without a probe |

**The one procedure that needs care is a schema change**, because the data layer has no migration mechanism: there is no version table, no migration directory and no upgrade path in Python. `app/schema.sql` is a drop-and-create script, and `ensure_schema()` applies it only when the `task` table is **absent** (`app/db.py:196-218`) — so a changed schema is never applied to an existing database by starting the application. Applying it means invoking `init-db`, which discards the rows.

| Step | Action | Why it is required |
|---|---|---|
| 1 | Stop the process | No write can occur while rows are exported |
| 2 | Copy the database and its sidecars | The copy is the rollback point for the whole change |
| 3 | Export the rows (`sqlite3 taskboard.sqlite3 .dump`, or per-table CSV) | `init-db` and `seed-db` both drop all four tables |
| 4 | Edit `app/schema.sql` | It is the single home of the DDL; no Python code restates it |
| 5 | Run `flask --app app init-db` | Applies the new schema to an empty database |
| 6 | Reload the exported rows with a reviewed script | Nothing in the repository performs this step; it is written per change and is the point where a data error can enter |

Two maintenance realities follow from that gap and should be planned for rather than discovered. First, any list of schema changes should be batched, because each one costs a full export and reload of the board. Second, because the database is treated as disposable by design (`.gitignore` excludes it; `seed-db` rebuilds it), a hosting decision to keep real data in it converts the database into a backed-up asset, and with it makes step 3 a standing operational requirement rather than an option.



## 8.9 References

- `pyproject.toml` — package metadata, `requires-python = ">=3.12"`, the absent `[build-system]` table, pytest `testpaths`/`pythonpath`/`addopts`, and the `fail_under = 85` gate at `precision = 2`
- `requirements.txt` — the seven-pin runtime closure (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and the install-through-the-dev-file rule
- `requirements-dev.txt` — the seven additional exact test pins and the documented `./.venv/bin/python -m pytest` invocation
- `.gitignore` — the excluded virtual-environment, database and sidecar (`*.sqlite3-wal`, `-shm`, `-journal`), distribution (`build/`, `dist/`, `*.egg-info/`) and coverage patterns
- `README.md` — a 17-byte placeholder (`NEW PRODUCT TEST`), establishing that no installation, run, backup or monitoring procedure is documented in the checkout
- `Welcome.py` — a 27-byte script outside `testpaths` and coverage `source`, establishing that no root script participates in the gate
- `seed.py` — `SAMPLE_DATA` (1 project, 5 members, 12 tasks, 8 comments), `seed_database`, `SCHEMA_PATH` resolution beside the package, and the exact summary line `Seeded 1 project, 5 members, 12 tasks, 8 comments.`
- `app/__init__.py` — `create_app()` ordering, repository-root database resolution, `os.makedirs(exist_ok=True)`, logger raised to INFO, blueprint registration, the four error handlers, and the start-up INFO/DEBUG records
- `app/config.py` — `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, the five-key `config_mapping`, `resolve_database_path`, and the environment-first precedence with empty-treated-as-unset semantics
- `app/db.py` — `BUSY_TIMEOUT_SECONDS = 30.0`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, per-context connection caching, `ensure_schema`/`init_db`, `init-db` and `seed-db` registration, and the unusable-database message naming the fix
- `app/schema.sql` — the four tables, four indexes, child-first `DROP TABLE IF EXISTS` block, `CHECK (id = 1)` single-project rule, and the absence of any actor or audit column
- `app/templating.py` — the four filters, `app_path` and `_PATH_ONLY_SERVER_NAME = "localhost"` that make the shell and error pages host-independent
- `app/validation.py` — the parsers and bounds that keep invalid input from reaching the database
- `app/blueprints/` — `dashboard.py`, `tasks.py`, `project.py`: the 12 `url_map` entries that constitute the entire HTTP surface and confirm no health or metrics route exists
- `app/services/` — `tasks.py`, `projects.py`, `members.py`, `comments.py`, `metrics.py`: the parameterised SQL layer that talks to SQLite through `get_db()`
- `app/templates/` — 14 Jinja templates, including `base.html` (which describes the product as "a local, single-project task manager") and the `errors/404.html` page used in the post-deployment probes
- `app/static/css/app.css` — the only static asset, 28,776 bytes, establishing that no bundler, CDN or external asset exists
- `tests/` — eight test modules plus `conftest.py`, 338,144 bytes, the source of the 503-case gate
- `tests/conftest.py` — the `db_path`/`app`/`client`/`seeded_client` fixtures that pin an absolute `DATABASE` in `tmp_path` and a fixed test secret key, making the suite the verification tier
- `instance/taskboard.sqlite3` — the local runtime database: 40,960 bytes, WAL, four empty tables at the time of measurement, git-ignored and rebuildable
- `blitzy/documentation/` — five Markdown delivery documents, non-executable, recording the earlier README-based procedures that the current placeholder no longer carries
- Repository git history (63 commits, `main`, no tags) — the evidence on release management and on the absence of any workflow definition at any revision
- [web] https://www.digitalocean.com/pricing/droplets — DigitalOcean Basic Droplet at $4.00/month for 1 vCPU, 512 MiB, 10 GiB SSD, 500 GiB transfer
- [web] https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html — AWS Lightsail Nano-0.5GB at $5.00/month ($3.50 IPv6-only) and Micro-1GB at $7.00/month
- [web] https://www.hetzner.com/cloud/regular-performance — Hetzner Cloud CPX02 at €6.49/month excluding VAT and IPv4, and the note that 1-vCPU plans start there
- [web] https://docs.digitalocean.com/products/volumes/details/pricing — block storage at $0.10/GiB-month, so 10 GiB ≈ $1.00/month
- [web] https://docs.digitalocean.com/products/spaces/details/pricing — Spaces at $5.00/month including 250 GiB, as an off-host backup target
- [web] https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html — the EUR/USD reference rate used to convert the Hetzner price to dollars


# 9. Appendices

## 9.1 Additional Technical Information

This subsection holds the reference material that supports chapters 1-8 without belonging in their narrative: the exact commands and their observable output, the five configuration keys, the eleven application routes, every sentence the interface can print, the bounds those sentences describe, the four tables and four indexes behind them, the seeded board task by task, a census of the checkout, the failure modes with their remedies, and what the verification suite leaves unmeasured. Facts stated earlier are repeated here only in reference form, so an operator can work from this appendix alone. Every value was read from the checkout or measured on branch `main` at commit `f2895b9`.

### 9.1.1 Operating Quick Reference

The product is operated entirely through the Flask CLI and one pytest invocation. `app/db.py` registers exactly two commands through `init_app`; `run` is Flask's own.

| Purpose | Command | Observable result |
|---|---|---|
| Install every pin | `pip install -r requirements-dev.txt` | Fourteen exact pins: the seven runtime pins pulled in by `-r requirements.txt` plus seven test-time pins. `requirements.txt` is documented as never installed alone. |
| Build an empty board | `flask --app app init-db` | Prints `Initialized the database.` Four tables and four indexes exist, with no rows. |
| Load the sample board | `flask --app app seed-db` | Prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` Rebuilds the schema first, so a second run leaves the same rows. |
| Serve the application | `flask --app app run` | Werkzeug's development server; the delivery report's run step binds `127.0.0.1:5000`. Start-up applies the schema if the `task` table is missing, so an unseeded board serves zero counts rather than failing. |
| Run the suite and its gate | `./.venv/bin/python -m pytest` | `503 passed`; coverage over `app/` printed with missing lines, compared against `fail_under = 85` at `precision = 2`. |
| Inspect the surface only | `python -m pytest --collect-only -q` | `503 tests collected`, and the run still exits non-zero: no test executed, so the coverage total falls under the floor (28.96% measured). |

```mermaid
flowchart LR
    subgraph Setup["Setup"]
        Pins["pip install -r requirements-dev.txt"]
    end
    subgraph Database["Database lifecycle"]
        Init["flask --app app init-db"]
        Seed["flask --app app seed-db"]
    end
    subgraph Runtime["Runtime"]
        Run["flask --app app run: 127.0.0.1:5000"]
    end
    subgraph Verify["Verification"]
        Tests[".venv/bin/python -m pytest"]
    end
    Pins --> Init
    Pins --> Run
    Pins --> Tests
    Init --> Seed
    Seed --> Run
    Run --> Tests
```

Two operational conventions are worth stating because their absence is easy to misread. There is no `.env` loader among the pins, so `DATABASE` and `SECRET_KEY` must be exported into the process environment; `.gitignore` excludes `.env` and `.env.*` but nothing reads them. And the database file, its `-wal`, `-shm` and `-journal` sidecars are all gitignored, which is what makes `seed-db` a complete recovery procedure rather than only a convenience.

### 9.1.2 Configuration Reference

Configuration is code, not files: `app/config.py` returns a fresh five-key mapping per call, and `create_app` layers a caller-supplied mapping over it. Precedence is therefore caller mapping, then environment, then default; both environment reads use `os.environ.get(...) or DEFAULT`, so an empty variable is treated as unset.

| Key | Default | Settable by | Effect |
|---|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3` | environment variable `DATABASE` | Resolved to an absolute path against the repository root (`os.path.dirname(app.root_path)`), and its parent folder is created at start-up. The only file the product writes. |
| `SECRET_KEY` | `dev-only-insecure-secret-key` | environment variable `SECRET_KEY` | Signs the session cookie that carries flash text. The fallback is deliberately fake and no real key is committed. |
| `SESSION_COOKIE_SAMESITE` | `Lax` | caller mapping only | Restricts the flash cookie to same-site navigations. |
| `SESSION_COOKIE_HTTPONLY` | `True` | caller mapping only | Keeps the flash cookie out of reach of script. |
| `TESTING` | `False` | caller mapping only | Flask testing behaviour; the suite sets it together with a temporary `DATABASE` and a fixed test key. |

The resolution rule deserves its own line, because it is the one place where a Flask default is deliberately refused: `resolve_database_path` joins a relative value onto the repository root rather than onto `app.instance_path`, which for an installed distribution would move to `<prefix>/var/app-instance`, away from every documented location. An absolute value — the `tmp_path` database the fixtures pass — is returned unchanged, and `~` is never expanded. The resolved path is logged at DEBUG only, so every INFO record stays free of filesystem paths.

### 9.1.3 HTTP Surface Reference

The instantiated URL map holds twelve rules: eleven application rules across nine view functions, plus Flask's `static` rule. The `tasks` blueprint declares nine of the eleven rules over seven endpoints, because create and edit each pair a read rule with a write rule.

| Path | Methods | Endpoint | Response |
|---|---|---|---|
| `/` | GET | `dashboard.index` | `dashboard.html`: four metric cards, the task table and the project panel; 200 |
| `/tasks` | GET | `tasks.list` | `tasks/list.html` with the filter bar and result line; 400 naming any rejected filter parameter |
| `/tasks/new` | GET | `tasks.create` | `tasks/form.html` with empty values and Status defaulted to Pending; 200 |
| `/tasks` | POST | `tasks.create` | 302 to the new task's detail page after `Task created.`; a rejected body re-renders the form at 200 |
| `/tasks/<int:task_id>` | GET | `tasks.detail` | `tasks/detail.html` with the status and assign actions and the comment list; 404 for an unknown id |
| `/tasks/<int:task_id>/edit` | GET | `tasks.edit` | `tasks/form.html` filled from the stored row; 404 for an unknown id |
| `/tasks/<int:task_id>` | POST | `tasks.edit` | 302 to the detail page after `Task updated.`; a rejected body re-renders at 200 |
| `/tasks/<int:task_id>/status` | POST | `tasks.set_status` | 302 to the detail page, or to the filtered list when the post carried `origin=list`; 400 naming `status`; 404 for an unknown id, decided first |
| `/tasks/<int:task_id>/assign` | POST | `tasks.set_assignee` | 302 as above; an empty `assignee_id` clears the assignment and flashes `Task unassigned.`; 400 naming `assignee_id` |
| `/tasks/<int:task_id>/comments` | POST | `tasks.add_comment` | 302 to the detail page after `Comment added.`; a rejected body re-renders the detail page at 200 |
| `/project` | GET, POST | `project.view` | `project.html`; an accepted POST answers 302 to itself after `Project details saved.` |
| `/static/<path:filename>` | GET | `static` | The single stylesheet `css/app.css`, and no other asset |

Status codes measured against a freshly seeded database on this checkout:

| Request | Measured response |
|---|---|
| `GET /` | 200 |
| `GET /tasks` | 200 |
| `GET /tasks/new` | 200 |
| `GET /tasks/1` | 200 |
| `GET /tasks/999` | 404 (the application's own page) |
| `GET /tasks?status=bogus` | 400, description naming `status` |
| `GET /tasks/1/status` | 302 to `/tasks/1` — the 405 handler redirects a read of a write-only action |
| `GET /project` | 200 |
| `GET /nope` | 404 |

Three rejection paths exist and are chosen by where the offending value came from: a data-entry post re-renders its own form at 200 with per-field messages; a value outside a closed set (a quick action's status or assignee, or any filter) answers 400 naming the parameter; an unknown task id answers 404 before any posted value is examined.

### 9.1.4 Message and Wording Catalogue

`app/validation.py` holds one constant per sentence the interface can show, so a rule and the words describing it change together. All sixteen appear below verbatim.

| Constant | Sentence |
|---|---|
| `MSG_ENTER_PROJECT_NAME` | Enter a project name. |
| `MSG_PROJECT_NAME_TOO_LONG` | Project names are limited to 120 characters. |
| `MSG_ENTER_TASK_TITLE` | Enter a task title. |
| `MSG_TASK_TITLE_TOO_LONG` | Task titles are limited to 200 characters. |
| `MSG_DESCRIPTION_TOO_LONG` | Descriptions are limited to 2000 characters. |
| `MSG_ENTER_COMMENT` | Enter a comment. |
| `MSG_COMMENT_BODY_TOO_LONG` | Comments are limited to 1000 characters. |
| `MSG_INVALID_DATE` | Enter a valid date (YYYY-MM-DD). |
| `MSG_END_DATE_BEFORE_START_DATE` | End date cannot be earlier than the start date. |
| `MSG_DEADLINE_BEFORE_PROJECT_START` | Deadline cannot be earlier than the project start date. |
| `MSG_SELECT_TEAM_MEMBER` | Select a team member from the list. |
| `MSG_SELECT_COMMENT_AUTHOR` | Select a comment author. |
| `MSG_SELECT_VALID_STATUS` | Select a valid status. |
| `MSG_INVALID_FILTER_STATUS` | Invalid value for filter 'status'. |
| `MSG_INVALID_FILTER_ASSIGNEE` | Invalid value for filter 'assignee'. |
| `MSG_INVALID_FILTER_DEADLINE` | Invalid value for filter 'deadline'. |

Every other fixed string falls into the surface below.

| Surface | Copy |
|---|---|
| Flash after a create | `Task created.` |
| Flash after an edit | `Task updated.` |
| Flash after a status change | `Status updated to Pending.`, `Status updated to In progress.`, `Status updated to Completed.` — composed from `STATUS_LABELS` |
| Flash after an assignment | `Assignee updated.`, or `Task unassigned.` when the assignment was cleared |
| Flash after a comment | `Comment added.` |
| Flash after a project save | `Project details saved.` |
| 400 description, status action | `status: Select a valid status.` |
| 400 description, assign action | `assignee_id: Select a team member from the list.` |
| Empty state, dashboard | `No tasks yet.`, `No project details yet.` |
| Empty state, filtered list | `No tasks match these filters.` |
| Empty state, project screen | `No project details yet.` |
| Empty state, comments | `No comments yet.` |
| List result line | `12 tasks`, `1 task`, `0 tasks`, `2 of 12 tasks match these filters`, `1 of 12 tasks matches these filters` |
| Cell fallbacks | `Unassigned`, `No deadline`, `No description.` |
| CLI success | `Initialized the database.` and `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| CLI error, unusable database | `DATABASE '<path>' cannot be used: <reason>. Point DATABASE at a path this process can create and write; if that file exists and is not a SQLite database, delete it and re-run `flask --app app seed-db` to rebuild the schema and the sample data.` |
| CLI error, missing seed module | `seed.py was not found at the repository root; run this command from there.` |
| Log, INFO at start-up | `Taskboard ready; database initialised from the configured DATABASE setting` |
| Log, INFO on schema apply | `Applied database schema from <path>` |
| Log, DEBUG at start-up | `Serving database at <path>` |
| Log, INFO and DEBUG on seed | `Seeded the sample dataset into the database named by the DATABASE setting`, then the path at DEBUG |

Two asymmetries in that catalogue are deliberate and worth recording. The flash partial renders a `success` category politely with `role="status"` and an `error` category assertively with `role="alert"`, and the stylesheet carries `flash--error`, but no code path flashes an error today — rejections re-render a form instead of announcing a flash. And the two quick-action 400 descriptions are the only user-facing sentences outside `app/validation.py`: they are the malformed-request form of the same field message, prefixed with the parameter name.

### 9.1.5 Bounds, Formats and Vocabularies

| Rule | Bound or allowed form | Home |
|---|---|---|
| Project name | Required, at most 120 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Task title | Required, at most 200 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Description, project and task | Optional, at most 2000 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Comment body | Required, at most 1000 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Member name and role | 1 to 80 characters | `app/schema.sql` — the only bounds no form posts, because members arrive with the sample data |
| Calendar fields | Exactly ten characters of `YYYY-MM-DD`, ASCII digits only, hyphens at positions 4 and 7, a day that exists, at least `0001-01-01` | `app/validation.py` and, for rows no form wrote, `app/schema.sql` |
| Date ordering | Project start not after project end; a task deadline not before the project start | `app/validation.py` |
| Member reference | A digit run of at most 19 characters naming an existing member; an empty value clears an assignment | `app/validation.py` (`resolve_member_id`) |
| Unassigned sentinel | The word `unassigned`, never confusable with an id | `app/validation.py` (`ASSIGNEE_UNASSIGNED`) |
| Status set | `pending`, `in_progress`, `completed` | `app/models.py` and the schema `CHECK` |
| Deadline buckets | `overdue`, `today`, `week`, `none` | `app/models.py` (`DEADLINE_FILTER_LABELS`) |
| Submitted text | Surrounding whitespace trimmed and any NUL character removed | `app/validation.py` |

Presentation rules read from `app/templating.py`:

| Rendered value | Rule | Example |
|---|---|---|
| Date | Day not zero-padded, three-letter English month from a fixed table, no locale dependence | `5 Jan 2026` |
| Timestamp | The stored wall clock as written, seconds dropped, 24-hour zero-padded | `26 Oct 2026, 14:03` |
| Status label | `Pending`, `In progress`, `Completed`; an unknown stored value is echoed rather than hidden | `In progress` |
| Deadline indicator | Date, a middle dot, then `Overdue`, `Due today` or `Due in N days`; completed work carries the date alone | `11 Nov 2026 · Due in 3 days` |
| Deadline window | `SOON_WINDOW_DAYS = 6`, so the indicator's "soon" state and the `week` bucket both span today through today + 6 | — |

The `week` bucket is a range that includes its lower bound, so a task due today matches both `today` and `week`; the four buckets are not disjoint by design, and the seeded board exercises every one of them.

### 9.1.6 Persistence Reference

`app/schema.sql` is the single statement of the store, and it carries its own child-first drops so executing the file repeatedly succeeds.

| Table | Columns | Rules only the schema enforces |
|---|---|---|
| `project` | `id`, `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at` | `CHECK (id = 1)` makes a second project row impossible; both dates must match the shape `GLOB` and satisfy `IS date(value)`; `description` defaults to an empty string |
| `member` | `id`, `name`, `role`, `email`, `created_at` | `length(name)` and `length(role)` between 1 and 80; `email` is `UNIQUE` and is how the sample data names a member |
| `task` | `id`, `project_id`, `title`, `description`, `assignee_id`, `status`, `deadline`, `created_at`, `updated_at` | `status` is limited to the three values and defaults to `pending`; `deadline` is `NULL` or date-shaped; `project_id` and `assignee_id` are nullable foreign keys |
| `comment` | `id`, `task_id`, `author_id`, `body`, `created_at` | `task_id` is `NOT NULL` with `ON DELETE CASCADE`, `author_id` is `NOT NULL`, so no comment outlives its task or names no member |

| Index | Columns | Read path it serves |
|---|---|---|
| `idx_task_status` | `task(status)` | The status filter and the dashboard's grouped aggregate |
| `idx_task_assignee` | `task(assignee_id)` | The assignee filter |
| `idx_task_deadline` | `task(deadline)` | The four deadline buckets |
| `idx_comment_task` | `comment(task_id)` | One task's comment list |

| Connection setting | Value | Consequence |
|---|---|---|
| `timeout` | `BUSY_TIMEOUT_SECONDS = 30.0` | A statement that cannot take the lock waits 30 seconds rather than sqlite3's default five. There is no separate `PRAGMA busy_timeout`; the value has one home. |
| `row_factory` | `sqlite3.Row` | Every service reads columns by name, so a query's column order cannot matter. |
| `PRAGMA foreign_keys` | `ON`, applied per connection | Without it SQLite would treat the `REFERENCES` clauses and the cascade as documentation. |
| `PRAGMA journal_mode` | `WAL`, stored in the file | A reader works from the last committed snapshot while a writer holds the write lock — which is what the dashboard's aggregate read is. |

The connection lifecycle is fixed: `get_db()` caches one handle on `flask.g` so a page that reads a task, its comments and its assignee uses one connection, and `close_db` closes it on `teardown_appcontext`. `ensure_schema` probes `sqlite_master` for the `task` table and applies the DDL only when it is absent, which is why a fresh checkout serves every screen before anyone runs `init-db`. `seed.seed_database` deliberately bypasses all of this: it opens its own connection to the path it is handed, because the CLI command and the test fixtures both call it outside a request.

### 9.1.7 Sample Dataset Reference

`seed.SAMPLE_DATA` is one project, five members, twelve tasks and eight comments, with dates written as day offsets from the single `date.today()` the loader reads. Measured on a fresh database:

| Task | Status | Assignee | Deadline offset (days) |
|---|---|---|---|
| Draft homepage wireframes | completed | Marcus Bell | −9 (1 comment) |
| Set up CI for the site build | completed | Priya Nair | −5 (1 comment) |
| Audit the current content inventory | completed | Amina Haddad | none |
| Implement the new hero component | in_progress | Daniel Rivera | 0 (2 comments) |
| Migrate blog posts to the new CMS | in_progress | Priya Nair | 3 (1 comment) |
| Review accessibility of the navigation | in_progress | Sofia Lindqvist | 6 |
| Write the deployment runbook | in_progress | Priya Nair | none |
| Collect stakeholder feedback on the copy | pending | Amina Haddad | −2 (2 comments) |
| Build the pricing page | pending | Daniel Rivera | −1 |
| Define the redirect map | pending | Priya Nair | 4 (1 comment) |
| Prepare the launch checklist | pending | Sofia Lindqvist | none |
| Optimise the hero images | pending | unassigned | 10 |

| Member | Role | Email |
|---|---|---|
| Amina Haddad | Product Owner | amina.haddad@example.com |
| Daniel Rivera | Frontend Engineer | daniel.rivera@example.com |
| Priya Nair | Backend Engineer | priya.nair@example.com |
| Marcus Bell | Designer | marcus.bell@example.com |
| Sofia Lindqvist | QA Engineer | sofia.lindqvist@example.com |

The project row is `Website Redesign`, described as a marketing site refresh with a new design system and CMS migration, starting 14 days before the load and ending 45 days after it. Two reconciliations follow from the dataset and were measured through the services: the dashboard reads Total 12, Completed 3, Pending 5, In progress 4 — the same 12 = 5 + 4 + 3 the specification elsewhere quotes — and each deadline bucket selects rows, with 2 overdue, 1 due today, 4 in the seven-day window and 3 without a deadline. The single unassigned task is what makes the `unassigned` filter and the `Unassigned` cell fallback reachable on a seeded board.

### 9.1.8 Code Inventory

| Path | Lines | Role |
|---|---|---|
| `pyproject.toml` | 30 | Project metadata, pytest options and the one home of the coverage gate |
| `requirements.txt` | 14 | Seven exact runtime pins with a one-line role for each |
| `requirements-dev.txt` | 25 | The seven test-time pins layered over the runtime set by `-r` |
| `README.md` | 1 | Placeholder reading `NEW PRODUCT TEST`; no product documentation |
| `Welcome.py` | 1 | A single `print` call, imported by nothing |
| `seed.py` | 450 | `SAMPLE_DATA` and `seed_database(db_path)` |
| `app/` (16 modules) | 3,360 | The whole product: factory, configuration, data layer, DDL, models, validation, templating, blueprints, services |
| `app/__init__.py` | 218 | `create_app`: wiring order, five Jinja globals, three blueprints, four error handlers, two log records |
| `app/config.py` | 95 | `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, `config_mapping`, `resolve_database_path` |
| `app/db.py` | 292 | The only `sqlite3.connect` caller, the pragmas, `init_db`, `ensure_schema`, and the two CLI commands |
| `app/schema.sql` | 89 | Four tables, four indexes, the child-first drops |
| `app/models.py` | 180 | Four frozen dataclasses and three vocabularies |
| `app/validation.py` | 691 | Five parsers, sixteen messages, `FIELD_LIMITS` |
| `app/templating.py` | 347 | Four filters, two globals, `reference_day` |
| `app/blueprints/` (4 modules) | 706 | Eleven route decorators yielding twelve URL rules |
| `app/services/` (6 modules) | 831 | Fifteen service functions over five entities, returning frozen dataclasses |
| `app/templates/` (14 files) | 1,133 | The shell, five views, five partials, three failure pages |
| `app/static/css/app.css` | 898 | 59 custom properties on `:root` and one `@media (max-width: 640px)` block |
| `tests/` (9 files) | 8,260 | `conftest.py` plus eight modules; 503 collected cases |
| `blitzy/documentation/` (5 files) | 9,897 | The delivery documentation set; no executable content |

| Template | Lines | Purpose |
|---|---|---|
| `base.html` | 78 | The shell: head, header, navigation, flash region, content block, footer |
| `dashboard.html` | 104 | Four metric cards that link into the filtered list, the task table, the project panel |
| `project.html` | 140 | The single project's form and summary |
| `tasks/list.html` | 72 | Filter bar, result line, table include |
| `tasks/form.html` | 131 | The create and edit form for one task |
| `tasks/detail.html` | 157 | Stored values, the two quick actions, the comment list and form |
| `partials/_task_table.html` | 112 | The row table, its per-row actions and the two empty states |
| `partials/_filter_bar.html` | 77 | Status, assignee and deadline selects plus the Apply control |
| `partials/_field_errors.html` | 50 | Per-field inline messages and their `aria` wiring |
| `partials/_metric_card.html` | 40 | One dashboard card, rendered as a link |
| `partials/_flash.html` | 38 | The flash region: `role="status"` for success, `role="alert"` for error |
| `errors/400.html` | 46 | Malformed request, naming the parameter |
| `errors/404.html` | 50 | Unknown task or unmatched route |
| `errors/500.html` | 38 | Unexpected failure, with no traceback, message or log excerpt |

Product Python totals 12,070 lines across `app/`, `seed.py` and `tests/`; `Welcome.py` adds one more line outside that set. The checkout tracks 53 files in total.

### 9.1.9 Troubleshooting and Recovery

| Symptom | Cause | Remedy |
|---|---|---|
| `Error: DATABASE '<path>' cannot be used: <reason>` on any command | The folder could not be created, or the file exists and is not a SQLite database | Point `DATABASE` at a writable path; if the file is corrupt, delete it and re-run `flask --app app seed-db`, which rebuilds the schema and the sample rows |
| `Error: seed.py was not found at the repository root; run this command from there.` | The command ran outside the repository root, so `seed` is not importable | Run the command from the repository root; `pythonpath = ["."]` covers pytest only, not the CLI's working directory |
| `Command already registered` and `flask --app app` refuses to start | `init-db` or `seed-db` was added a second time | Leave registration to `db.init_app`; the factory must not add the two commands itself |
| A page ends on the 500 page after a long pause | Another connection held the write lock past `BUSY_TIMEOUT_SECONDS = 30.0` | Close the other writer, or wait it out; readers are unaffected in WAL mode |
| A `GET` of a quick-action path answers 302 instead of the action | The path is write-only and the 405 handler sends a read to the task it belongs to | Post the form; this redirect is the designed answer, not a fault |
| The board renders with zeros everywhere | Start-up applied the schema to a missing database, so the tables are empty | Run `flask --app app seed-db` for the sample board, or `init-db` for a deliberately empty one |
| A flash message never appears after a redirect | `SECRET_KEY` changed between the POST and the following GET, so the session cookie no longer verifies | Keep the key stable for the life of the process, or set it once in the environment |
| A task's deadline reads `No deadline` although a date was posted | The stored value holds no parseable date, so the cell falls back rather than showing a wrong one | Check the row for a value outside `YYYY-MM-DD`; the schema rejects a malformed shape on insert, so the cause is a row written by another tool |

### 9.1.10 Coverage Gaps and Unverified Behaviours

The suite was run on this checkout with the pinned tooling available: 503 passed in 27.91 s, with 832 statements and 228 branches measured over `app/`, two statements missed and two branches partial, for a total of 99.62% against the `fail_under = 85` floor. Both uncovered statements are reachable in production and neither is a defect in the suite's intent:

| Uncovered location | What it is | Why the suite does not reach it |
|---|---|---|
| `app/db.py:216` | `ensure_schema` returning `False` when the `task` table already exists | Every fixture builds an application on a fresh `tmp_path` database, so the bootstrap always has to apply the schema |
| `app/services/members.py:57` | `get_member` returning `None` for a `None` id | No caller passes `None`; the form parsers resolve a submitted value before the service is asked |

Behaviours no automated case in the repository establishes:

- **Anything outside one process.** The only run mode is Werkzeug's development server. Multi-client contention, restart behaviour and the 30-second lock timeout are reasoned from configuration rather than exercised.
- **Anything a browser decides.** The suite asserts responses, not rendering: CSS cascade, the single 640 px breakpoint, focus order and contrast are set in `app/static/css/app.css` and asserted nowhere.
- **A mounted URL prefix.** `app_path` builds every shell and error-page link from the application's own URL map bound to a fixed server name, which is verified at the URL root only; serving under a `SCRIPT_NAME` prefix is untested.
- **Time zones and daylight saving.** Timestamps are stored as SQLite writes them and rendered as written, so no case covers a host whose local offset differs from the stored text.
- **Recovery and change management.** There is no backup, snapshot, export, migration or restore path: the database is disposable by design, and `seed-db` is the whole recovery procedure. There is also no CI pipeline, so the coverage gate runs only when a person runs pytest.
- **Operator documentation in the checkout.** `README.md` is a one-line placeholder, so the delivery documentation set under `blitzy/documentation/` is the only operating narrative, and it lives outside the product.


## 9.2 Glossary

Terms are defined as the code and this specification use them, and the third column names the file where the definition is materialised, so every entry can be checked against the source. Acronyms are expanded separately in §9.3.

| Term | Meaning in this specification | Established by |
|---|---|---|
| Application factory | `create_app(test_config=None)`, the single function that builds the application in a fixed order: configuration, database path and folder, data layer, template filters and globals, schema bootstrap, blueprints, error handlers | `app/__init__.py` |
| Board | The single project's dataset — the project row, its members, its tasks and their comments — as the screens render it | `app/schema.sql`; `seed.py` |
| Blueprint | A Flask route collection registered with no `url_prefix`, so each route declares its full path; three exist: `dashboard`, `tasks`, `project` | `app/blueprints/` |
| Carried filter | The three filter values a list-origin quick action posts back as hidden `filter_status`, `filter_assignee` and `filter_deadline` inputs, so its redirect returns to the same filtered list | `app/blueprints/tasks.py` |
| Closed status set | The three values `pending`, `in_progress`, `completed`, enforced by a schema `CHECK` and accepted by every parser; the dashboard's four figures reconcile only because a fourth value cannot exist | `app/models.py`; `app/schema.sql` |
| Coverage gate | The one quality threshold — `fail_under = 85` at `precision = 2` over branch coverage of `app` — configured once | `pyproject.toml` |
| Deadline bucket | One of the four filter predicates `overdue`, `today`, `week`, `none`; a rule over the `deadline` and `status` columns rather than a stored value | `app/models.py`; `app/services/tasks.py` |
| Deadline indicator | What `format_deadline` renders: the absolute date and, for unfinished work inside the seven-day window, a word joined by a middle dot | `app/templating.py` |
| Deadline state | The classification `overdue`, `today`, `soon` or none that selects an indicator's modifier class; completed work has no state, so finished work never reads as late | `app/templating.py` (`deadline_state`) |
| Design token | A CSS custom property declared once on `:root` and consumed through `var()`; 59 exist in the only stylesheet | `app/static/css/app.css` |
| Empty state | The in-page block a screen shows instead of data, such as `No tasks yet.` | `app/templates/` |
| Endpoint | The Flask route name a template builds a URL from, such as `tasks.detail` | `app/blueprints/` |
| Field limits | The mapping from control name to character bound — `project_name` 120, `title` 200, `description` 2000, `comment_body` 1000 — published to Jinja so a control's `maxlength` cannot disagree with the sentence a parser returns | `app/validation.py` |
| Filter bar | The Status, Assignee and Deadline selects plus the Apply control above the task table; the empty option reads as "not applied" | `app/templates/partials/_filter_bar.html` |
| Flash message | A one-sentence success announcement stored in the signed session cookie and rendered once after a redirect | `app/blueprints/`; `partials/_flash.html` |
| Idempotent seed | The property that `seed-db` run twice leaves the same four tables and the same rows, because the DDL drops them first | `app/schema.sql`; `seed.py` |
| Malformed-request description | The text a 400 page shows, naming the parameter the request got wrong; for the two quick actions it is the field message prefixed with the parameter name | `app/blueprints/tasks.py` |
| Member | A team member tasks are assigned to and comments are attributed to; read-only, arriving with the sample data | `app/schema.sql`; `app/services/members.py` |
| Metric card | One dashboard count rendered as a link into the task list filtered to the rows behind it | `app/templates/partials/_metric_card.html` |
| Origin hint | The hidden `origin` value a quick action posts; `list` returns the reviewer to the filtered list, anything else to the task's detail page | `app/blueprints/tasks.py` |
| Partial | A template included by others: `_metric_card`, `_filter_bar`, `_task_table`, `_flash`, `_field_errors` | `app/templates/partials/` |
| Post/redirect/get | The write pattern used on every accepted submission: a 302 and then a GET that re-reads the database, so a refresh cannot resubmit the write | `app/blueprints/` |
| Quick action | The status-change and assign forms on a list row and on the task detail page | `app/blueprints/tasks.py`; `partials/_task_table.html` |
| Reference day | The single `date.today()` reading a request uses for every deadline rule, cached on `flask.g`, so the bucket a row is selected by and the word beside its deadline describe one day | `app/templating.py` (`reference_day`) |
| Result line | The sentence above the task table that counts matches against the board: `12 tasks`, `1 task`, or `2 of 12 tasks match these filters` | `app/templates/tasks/list.html` |
| Schema bootstrap | The start-up probe that applies `app/schema.sql` only when the `task` table is absent | `app/db.py` (`ensure_schema`) |
| Sentinel value | The word `unassigned`, submitted by the assignee filter to select tasks nobody is assigned to; a word, so it can never be mistaken for an id | `app/validation.py` |
| Service | An HTTP-free module under `app/services/` that owns the SQL and rules for one entity and returns frozen dataclasses rather than rows | `app/services/` |
| Shell | `base.html`: the head, header, navigation, flash region, content block and footer that every page and every error page extends | `app/templates/base.html` |
| Single home | The one module a rule or vocabulary is defined in, which every consumer reads instead of restating; the reason a schema or wording change propagates without a template edit | `app/models.py`, `app/validation.py`, `app/templating.py` |
| Task | The unit of work: a required title, an optional description, an optional assignee, one status and an optional date-only deadline | `app/schema.sql`; `app/models.py` |
| Unusable-database error | The `click.ClickException` that turns a bad `DATABASE` setting into one `Error:` line naming the setting, the resolved path, the library's reason and the fix | `app/db.py` |
| Upsert | The single `INSERT … ON CONFLICT(id) DO UPDATE` that writes the project row for both the first save and later edits | `app/services/projects.py` |
| Value object | A frozen dataclass — `Project`, `Member`, `Task`, `Comment` — built from a row, so no template indexes raw database data | `app/models.py` |
| Write-only action | An endpoint that answers a form post and no read request; a GET of one is redirected to the task page it belongs to | `app/__init__.py` |


## 9.3 Acronyms

Each row expands the acronym as this document and the repository use it, and states what it names here. Rows marked *absent* record a technology the system deliberately does not use; they are listed because earlier chapters cite the absence, and a reader meeting the term in a requirement table needs to know it names nothing in this product.

| Acronym | Expansion | Use in this specification |
|---|---|---|
| API | Application Programming Interface | *Absent by design*: every response is an HTML page, and no endpoint emits JSON |
| ARIA | Accessible Rich Internet Applications | The `aria-current`, `aria-label`, `aria-invalid` and `aria-describedby` attributes the templates apply — four attributes, no JavaScript |
| ASGI | Asynchronous Server Gateway Interface | *Absent*: named only as the asynchronous alternative to the WSGI stack this system runs on |
| CD | Continuous Delivery | The second half of CI/CD; *absent*, since no pipeline and no deployment automation exist |
| CI | Continuous Integration | *Absent*: no workflow file exists in the checkout; the phrase also appears inside the sample task `Set up CI for the site build` |
| CLI | Command-Line Interface | The Flask CLI behind `run`, `init-db` and `seed-db`, plus click's single-line error output |
| CSP | Content Security Policy | *Absent*: no security response header is set, so Jinja autoescaping is the only injection defence |
| CSS | Cascading Style Sheets | One hand-written stylesheet, 59 custom properties and a single 640 px breakpoint |
| CSRF | Cross-Site Request Forgery | *Absent by design*: every write endpoint is token-free, acceptable only while the server binds the loopback address |
| DB | Database | Shorthand for the SQLite file holding the four tables |
| DDL | Data Definition Language | `app/schema.sql`, the single statement of the four tables and four indexes |
| HTML | HyperText Markup Language | The only response format the application produces |
| HSTS | HTTP Strict Transport Security | *Absent*: there is no TLS termination and no security header of any kind |
| HTTP | Hypertext Transfer Protocol | Every interaction: links, form posts, 302 redirects, and the 400/404/405/500 answers |
| ID | Identifier | A primary key value, most often a task id in a path |
| ISO | International Organization for Standardization | ISO-8601, the stored form of every date (`YYYY-MM-DD`) and timestamp |
| JSON | JavaScript Object Notation | *Absent*: no endpoint emits it and no request body carries it |
| JS | JavaScript | *Absent*: the template tree contains no script element and no event-handler attribute |
| KPI | Key Performance Indicator | The reported success figures: 503 cases, 99.62% coverage against the 85% floor, and the 12 = 5 + 4 + 3 reconciliation |
| NUL | Null character, U+0000 | The one control character a submitted text value loses before it is stored, because SQLite would end the value there |
| ORM | Object-Relational Mapper | *Absent*: hand-written SQL in `app/services/` maps rows to frozen dataclasses |
| PEP | Python Enhancement Proposal | PEP 621 project metadata in `pyproject.toml`, and PEP 604 union syntax throughout the type hints |
| QA | Quality Assurance | The `QA Engineer` role in the sample dataset |
| RBAC | Role-Based Access Control | *Absent*: there is no actor, so no role to hold and no audit trail to record |
| RPO | Recovery Point Objective | *Not stated*: the database is disposable and rebuilt by `seed-db`, so no recovery point is promised |
| RTO | Recovery Time Objective | *Not stated*, for the same reason |
| SLA | Service Level Agreement | No target exists anywhere in the repository; the only time bound the code states is the 30-second SQLite busy timeout |
| SQL | Structured Query Language | Every read and write, held as static statement text with every value bound |
| TLS | Transport Layer Security | *Absent*: one plain-HTTP hop on loopback, with no termination and no `Secure` cookie flag |
| TOML | Tom's Obvious Minimal Language | The format of `pyproject.toml`, which holds the pytest options and the coverage gate |
| UI | User Interface | Five views, five partials, three failure pages and one stylesheet |
| URI | Uniform Resource Identifier | The empty `data:` URI the shell declares as its icon, so no icon file is served |
| URL | Uniform Resource Locator | The eleven application rules of the route table, and every `url_for` or `app_path` call that builds a link |
| UTC | Coordinated Universal Time | The clock behind every `datetime('now')` timestamp, stored and displayed as written with no conversion |
| UTF-8 | Unicode Transformation Format, 8-bit | The encoding `app/schema.sql` is decoded as; the only non-ASCII character in the product is written as the escape `\u00b7` |
| WAL | Write-Ahead Logging | The journal mode that lets a reader work from the last committed snapshot while a writer holds the lock |
| WSGI | Web Server Gateway Interface | The synchronous interface Flask, Werkzeug and the development server implement |
| XSS | Cross-Site Scripting | The injection class Jinja autoescaping prevents; no template in the tree applies the `safe` filter |
| YAML | YAML Ain't Markup Language | *Absent as a configuration format*: no deployment manifest, compose file or configuration file of that kind exists |

Two notations recur in the document and are not acronyms, so they are recorded here rather than in the table. Date and timestamp patterns use the conventional tokens — `YYYY-MM-DD` for a stored calendar date, `HH:MM:SS` for the time part SQLite writes, and `N` in `Due in N days` — and requirement identifiers in chapter 2 take the form `F-nnn`, from `F-001` to `F-017`.


## 9.4 References

Every statement in this section rests on the files below or on measurement of the checked-out code. No web source was consulted.

**Repository root**

- `pyproject.toml` — `taskboard` 0.1.0, `requires-python = ">=3.12"`, the pytest options (`testpaths`, `pythonpath`, `addopts`), and the coverage gate `fail_under = 85` with `precision = 2` over `branch = true`, `source = ["app"]`.
- `requirements.txt` — the seven exact runtime pins and the one-line role recorded for each: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0.
- `requirements-dev.txt` — the seven test-time pins layered over `requirements.txt` by `-r` (pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0) and the documented suite invocation.
- `README.md` — the one-line placeholder `NEW PRODUCT TEST`, which establishes that the checkout carries no operating narrative of its own.
- `Welcome.py` — the unrelated one-line `print` script.
- `seed.py` — `SAMPLE_DATA` (one project on offsets −14/+45, five members, twelve tasks with their statuses, assignees and deadline offsets, eight comments) and `seed_database(db_path)`: the child-first drops, the re-execution of the schema, the email-keyed member lookup, the read-back of task ids and the `Seeded 1 project, 5 members, 12 tasks, 8 comments.` summary.
- `.gitignore` — the `instance/`, `*.sqlite3`, `-wal`, `-shm` and `-journal` rules that make the database disposable, and the coverage, cache and `.env` exclusions.

**Application package**

- `app/__init__.py` — `create_app` in wiring order, the five Jinja globals, the three blueprint registrations, the 400/404/405/500 handlers, `_WRITE_ONLY_TASK_ENDPOINTS` with `_task_id_for_write_action`, and the INFO/DEBUG start-up records.
- `app/config.py` — `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, the five-key `config_mapping` (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and `resolve_database_path` with the repository-root rationale.
- `app/db.py` — `BUSY_TIMEOUT_SECONDS = 30.0`, `SCHEMA_FILENAME`, `get_db`/`close_db` (`sqlite3.Row`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`), `init_db`, `ensure_schema`, `is_sqlite_integer`, `unusable_database_error`, and the `init-db`/`seed-db` commands with their messages.
- `app/schema.sql` — the DDL for `project`, `member`, `task` and `comment`, the child-first drops, `CHECK (id = 1)`, the date `GLOB` and `IS date(...)` checks, the closed status `CHECK`, `member.email UNIQUE`, the comment cascade and the four indexes.
- `app/models.py` — the frozen dataclasses `Project`, `Member`, `Task`, `Comment`, and the vocabularies `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS`.
- `app/validation.py` — the five parsers, the sixteen `MSG_*` sentences, `FIELD_LIMITS` 120/200/2000/1000, `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, the date-shape rules and `resolve_member_id`.
- `app/templating.py` — `MONTHS`, `SOON_WINDOW_DAYS = 6`, `DEADLINE_SEPARATOR`, `reference_day`, `format_date`, `format_datetime`, `status_label`, `deadline_state`, `format_deadline`, `app_path` and `init_app`.
- `app/blueprints/tasks.py` — nine URL rules over seven endpoints, `_FILTER_KEYS`, `_ORIGIN_LIST`, `_MSG_INVALID_STATUS`, `_MSG_INVALID_ASSIGNEE`, `_bad_request`, the redirect rules of the three quick actions, and the six flash literals.
- `app/blueprints/dashboard.py`, `app/blueprints/project.py` — `GET /` and `GET`/`POST /project`, including the `Project details saved.` flash.
- `app/services/tasks.py` — `list_tasks(filters=None, today=None)` with the four bucket predicates (including the `week` range that includes today) and the fail-closed `ValueError` for an unknown bucket; plus `get_task`, `create_task`, `update_task`, `set_status`, `set_assignee`.
- `app/services/metrics.py` — `dashboard_metrics` with its `BEGIN DEFERRED` snapshot and rollback, and `total_task_count`.
- `app/services/projects.py`, `app/services/comments.py`, `app/services/members.py` — the project upsert, the comment read and write paths, and the read-only member surface ordered by `name, id`.
- `app/templates/` — the shell, five views, five partials and three failure pages, and their fixed wording: the empty states, the result-line grammar, the `Unassigned`, `No deadline` and `No description.` fallbacks, and the `role="status"`/`role="alert"` flash categories.
- `app/static/css/app.css` — the 59 `:root` custom properties, the contrast rationale for `--color-border` and `--color-border-strong`, and the single `@media (max-width: 640px)` block.

**Verification suite and delivery documentation**

- `tests/conftest.py` — `db_path`, `app`, `client` and `seeded_client`, `TEST_SECRET_KEY`, `MONTH_ABBREVIATIONS`, and the statement that no pytest plugin is used.
- `tests/test_config.py`, `test_seed.py`, `test_validation.py`, `test_filters.py`, `test_tasks.py`, `test_comments.py`, `test_project.py`, `test_dashboard.py` — 225 test functions across eight modules, the coverage the gap table in §9.1.10 is measured against.
- `blitzy/documentation/` — the delivery documentation set: four project guides and the specification. `Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` supplies the documented run step that binds `127.0.0.1:5000` and the recorded 99.62% coverage figure.

**Measured during this section's preparation**

- `create_app` instantiated against a temporary database: `app.url_map.iter_rules()` produced twelve rules — eleven application rules plus `static` — over ten view functions, and `app.jinja_env` confirmed four project filters and the seven project globals.
- `seed.seed_database` on a temporary path printed `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, and `metrics.dashboard_metrics()` returned `{'total': 12, 'completed': 3, 'pending': 5, 'in_progress': 4}`.
- `tasks.list_tasks` with each deadline bucket returned 2 overdue, 1 due today, 4 in the seven-day window and 3 without a deadline; the `unassigned` filter returned 1.
- A test client against the seeded board produced the status codes in §9.1.3, including the 302 from `GET /tasks/1/status` to `/tasks/1`.
- `python3 -m pytest` reported `503 passed in 27.91s` with 99.62% total coverage, 832 statements and 228 branches measured, and named the two uncovered statements `app/db.py:216` and `app/services/members.py:57`.
- `python3 -m pytest --collect-only -q` reported `503 tests collected` and failed the coverage gate at 28.96%, confirming that the gate applies to a collection-only run.
- `wc -l` over `app/`, `app/templates/`, `app/static/css/app.css`, `seed.py`, `tests/`, `pyproject.toml`, `requirements*.txt` and `blitzy/documentation/` produced every size in §9.1.8, and `git ls-files` confirmed 53 tracked files on branch `main` at commit `f2895b9`.


