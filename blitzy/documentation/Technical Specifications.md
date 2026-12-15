# Technical Specification

# 1. Introduction

## 1.1 Executive Summary

**Taskboard** is a self-contained, server-rendered task-management web application for exactly one project. `pyproject.toml` declares the distribution as package `taskboard`, version `0.1.0`, described as "A simple local task-management web application for a single project", with `requires-python = ">=3.12"` and no `[build-system]`, dependencies, license or classifiers. The application runs as one Flask 3.1.3 process over one SQLite file read and written through the standard-library `sqlite3` module, and its complete runtime closure is the seven exactly pinned packages in `requirements.txt` (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0). There is no ORM, no form or CSS framework, no bundler, no client-side JavaScript, no migration tool and no external service.

The delivered surface is small enough to enumerate completely. `create_app()` in `app/__init__.py` yields twelve URL rules: eleven application routes across three blueprints (`app/blueprints/dashboard.py`, `app/blueprints/project.py`, `app/blueprints/tasks.py`) plus Flask's own static route. Those routes serve five screens (`dashboard.html`, `tasks/list.html`, `tasks/form.html`, `tasks/detail.html`, `project.html`), three in-shell failure pages (`errors/400.html`, `errors/404.html`, `errors/500.html`), six success flash messages, four dashboard counts and two CLI commands (`init-db`, `seed-db`, registered by `app/db.py`). Every writing control is an HTML form post; every link is built by `url_for` or the `app_path` global; every figure shown is recomputed from the four tables on each request.

> Documentation status: the repository root's `README.md` holds a single line, `NEW PRODUCT TEST`, and `Welcome.py` is a one-line `print` that nothing imports. Neither documents the product, so every statement in this specification is traced to the application code, the test suite, the manifests, or the delivery set under `blitzy/documentation/`.

### Core Business Problem

The work of a single project is normally split across a task spreadsheet, a chat thread of discussion and a separate list of due dates, so no single view answers "what is in progress, who owns it, and what is late". Taskboard consolidates exactly four record sets — the project, its team members, the tasks and the comments on them (`app/schema.sql`) — behind one filterable task list and five screens, and derives every number it displays rather than storing it (`app/services/metrics.py`).

The problem it solves is bounded on purpose: one project (`CHECK (id = 1)` makes a second project row impossible, `app/schema.sql`), one team, one SQLite file on one machine, and no accounts. Within that boundary the application is complete: the seeded board exercises every status, the unassigned case and every deadline bucket, and the suite in `tests/` pins the behaviour of every route.

### Key Stakeholders and Users

| Audience | Relationship to the system | What they depend on |
|---|---|---|
| The single project's delivery team — the roles the sample data models: Product Owner, Frontend Engineer, Backend Engineer, Designer, QA Engineer (`seed.py`) | Day-to-day users: they plan work, assign it, move status, set deadlines, comment, and read the board | The eleven application routes, the four dashboard counts that link into filtered rows, and the three AND-combined filters (`app/blueprints/tasks.py`, `app/templates/dashboard.html`) |
| The operator or developer | Installs the pinned dependencies, seeds the sample dataset, serves the application, and may set `DATABASE` and `SECRET_KEY` | Start-up schema bootstrap (`db.ensure_schema` inside `create_app`), the `init-db` and `seed-db` commands, and defaults that let the application start with neither environment variable set (`app/config.py`) |
| The reviewer or acceptance tester | Confirms each control by hand against a deterministic board: dashboard Total 12, Completed 3, Pending 5, In progress 4 | The exact flash and empty-state wording, the in-shell 400/404/500 pages, and the automated suite as the authoritative behaviour record |
| The maintainer | Changes modules and templates under a branch-coverage gate configured in one manifest | `[tool.coverage.report] fail_under = 85` with `precision = 2` (`pyproject.toml`), the single home for messages (`app/validation.py`) and for date and status rendering (`app/templating.py`) |

### Expected Business Impact and Value Proposition

| Value | How the delivered code provides it |
|---|---|
| Minimal operational footprint — nothing to provision, compile or call out to | Seven exact runtime pins (`requirements.txt`), one hand-written 898-line stylesheet (`app/static/css/app.css`), no JavaScript, no database server, and no outbound client anywhere under `app/` or in `seed.py` |
| A demonstrable board in two commands after install | `flask --app app seed-db` prints exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`; deadlines are written as day offsets from the run date, so the overdue, due-today and due-this-week buckets are always populated (`seed.py`) |
| Figures that cannot go stale | Dashboard counts come from one grouped aggregate plus one `COUNT(*)` per render inside a single read snapshot, and the schema's `CHECK (status IN (...))` makes the three status buckets exhaustive, so Total always equals the sum of its parts — measured on the seeded board as 12 = 5 + 4 + 3 |
| One home per rule, so screens cannot disagree | Every submission is parsed and every message worded in `app/validation.py`; dates, timestamps, status labels and deadline states render only through `app/templating.py`; the status and deadline vocabularies are declared once in `app/models.py` and published to Jinja as globals by `app/__init__.py` |
| Verifiable behaviour rather than asserted behaviour | On this checkout `python3 -m pytest` reports **503 passed in 22.17 s** (CPython 3.12.3, Flask 3.1.3), and the run itself enforces the 85% branch-coverage floor configured in `pyproject.toml` |
| A failure surface that stays inside the application | Measured on the seeded board: `/nope` → 404, `/tasks?status=bogus` → 400, `GET /tasks/1/status` → 302 to `/tasks/1`, and an unexpected failure renders the application's own 500 page (`app/__init__.py`) |
| Accessibility and layout as structure, not decoration | Each control carries a visible label, inline errors are bound with `aria-describedby` and `aria-invalid`, the current navigation link carries `aria-current="page"`, status meaning is carried in words beside colour, and one 640 px breakpoint reflows the board (`app/templates/`, `app/static/css/app.css`) |

The value is deliberately scoped to a **local, single-operator application**. Accounts, CSRF tokens, a production WSGI server, migrations, monitoring and a delivery pipeline are absent by design rather than by omission; they are enumerated with the rest of the exclusions in 1.3.2.


## 1.2 System Overview

Taskboard is a greenfield, single-process application whose architecture is declared by three files: the application factory (`app/__init__.py`), the four-table schema (`app/schema.sql`) and the seven-pin manifest (`requirements.txt`). This sub-section places the system in context, describes what it is made of, and states how its success is measured.

### 1.2.1 Project Context

#### Business Context and Market Positioning

`pyproject.toml` carries no license, no classifiers, no dependencies and no build backend; it declares only the name, version, one-line description and Python floor. Positioning is therefore expressed in behaviour rather than in marketing copy, and it is deliberately narrow:

| Positioned as | Explicitly not | Evidence |
|---|---|---|
| A local board for exactly one project and its team | A multi-project or portfolio tracker — a second project row is rejected by the schema | `app/schema.sql` (`CHECK (id = 1)` on `project`) |
| A server-rendered HTML application | An API product — no response is JSON and every request body is form-encoded | `app/blueprints/` (no `jsonify` anywhere under `app/`) |
| Seven pinned packages over Flask and the standard-library `sqlite3` | A platform with an ORM, a form or CSS framework, or an asset pipeline | `requirements.txt`; `app/static/css/app.css` |
| A single-operator tool served on the loopback interface | A shared or networked service | Delivery guide run step binding `127.0.0.1` (`blitzy/documentation/Project Guide - 4680e11e-af9b-4730-b7f0-76c62a24e974.md`) |

The proposition is transparency rather than feature breadth: a small dependency surface, one home per rule, and behaviour that the suite demonstrates rather than asserts.

#### Current System Limitations

No predecessor system exists in the repository: there is no migration script, no import or export path, no legacy adapter and no data-mapping module anywhere under `app/`, in `seed.py` or in `tests/`. The only data-loading path is `seed.seed_database(db_path)`, which drops the four tables, re-applies `app/schema.sql` and inserts the sample rows. "Current limitations" therefore refers to the boundaries of this implementation, each recorded in the code:

| Limitation | Consequence | Evidence |
|---|---|---|
| One SQLite file, with a 30-second busy timeout on any statement that cannot take the lock | A write blocked past the timeout ends on the 500 page rather than in a retry message; concurrency is that of one file, not of a database server | `app/db.py` (`BUSY_TIMEOUT_SECONDS = 30.0`, WAL journal mode) |
| The task list's rows and its result count are read by two separate statements, outside any shared transaction | A write committing between the two reads can render a count that disagrees with the table for one request | `app/blueprints/tasks.py` (`task_service.list_tasks` and `metrics.total_task_count` called separately) |
| No accounts, no sign-in, no authorization, and therefore no CSRF tokens | Every write endpoint is open to anything that can reach the port; the session exists only to carry flash text | No session identity anywhere under `app/`; `app/config.py` sets only `SESSION_COOKIE_SAMESITE` and `SESSION_COOKIE_HTTPONLY` |
| One project row per database, and members that are read-only | No member administration exists; the five members arrive with the sample data | `app/services/members.py` exports only `get_member` and `list_members`; `app/schema.sql` |
| The only run mode is Flask's development server | No production WSGI server, container, pipeline, migration path or monitoring exists | `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` (production posture recorded as excluded) |
| The coverage floor compares the package total only | A single module can erode while every run stays green | `pyproject.toml` (`[tool.coverage.report] fail_under = 85`) |

#### Integration with the Existing Enterprise Landscape

There is nothing to integrate with, and the repository makes that a property of the code rather than an omission. The complete set of contact points is:

- **Two environment variables.** `DATABASE` (default `instance/taskboard.sqlite3`, a relative value resolved against the repository root by `config.resolve_database_path`) and `SECRET_KEY` (with the visibly fake fallback `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`) are the only settings read. The remaining three configuration keys — `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True` and `TESTING = False` — are fixed defaults (`app/config.py`).
- **The Flask CLI.** `flask --app app run`, `flask --app app init-db` and `flask --app app seed-db` are the only operational entry points; the two database commands are registered by `db.init_app` (`app/db.py`, called from `app/__init__.py`).
- **One SQLite file on disk.** Any SQLite tool can read it, `seed.py` opens its own connection to the path it is handed outside any application context, and `.gitignore` keeps `instance/`, `*.sqlite3` and the WAL sidecars out of version control, so the file is disposable.
- **No outbound integration of any kind.** No HTTP client, message broker, mail transport or identity provider appears in `requirements.txt` or anywhere under `app/`; the dependency closure is Flask plus its own runtime closure.

### 1.2.2 High-Level Description

#### Primary System Capabilities

Eight capabilities define the product. Each has exactly one control surface and one rule that is enforced below the HTTP layer:

| Capability | Control | Rule enforced |
|---|---|---|
| Create a task with title, optional description, assignee, status and deadline | `GET /tasks/new` renders the form; `POST /tasks` writes it | Title required and capped at 200 characters, description at 2000; a deadline earlier than the project start date is rejected (`app/validation.py`) |
| Assign a task to a team member, or clear the assignment | `POST /tasks/<id>/assign`, or the assignee field on either form | The posted id must resolve to a `member` row; an empty value clears it and every screen then reads "Unassigned" |
| Move a task through `pending`, `in_progress`, `completed` | `POST /tasks/<id>/status`, from a list row or the detail page | The status set is closed by a schema `CHECK`; every transition works in both directions, so completed work can be reopened (`app/schema.sql`) |
| Set an optional date-only deadline | The create and edit forms | Stored as ISO-8601 `YYYY-MM-DD`; a deadline before the project start date is rejected with `MSG_DEADLINE_BEFORE_PROJECT_START` |
| Comment on a task | `POST /tasks/<id>/comments` | Author must be a member; the body is required and capped at 1000 characters; the conversation reads oldest first with author and timestamp (`app/services/comments.py`) |
| Keep the single project record | `GET` and `POST /project` | Name required and capped at 120 characters; an end date before the start date is rejected with nothing written; one upsert serves both the first save and later edits (`app/services/projects.py`) |
| Read four dashboard counts | `GET /` | Total, Completed, Pending and In progress are derived per request, and each card links into the list filtered to the rows behind it (`app/templates/dashboard.html`) |
| Filter the task list by status, assignee and deadline bucket | `GET /tasks?status=&assignee=&deadline=` | The three combine with `AND` in one parameterized `WHERE`; a value outside a control's allowed set answers 400 naming the parameter (`app/services/tasks.py`, `app/blueprints/tasks.py`) |

#### Major System Components

| Component | Location | Responsibility |
|---|---|---|
| Application factory | `app/__init__.py` (218 lines) | The single composition root: configuration, resolved database path and folder, data layer, template filters and globals, schema bootstrap, three blueprints and the 400/404/500/405 handlers, wired in that order |
| Configuration | `app/config.py` (95 lines) | The five-key default mapping and `resolve_database_path`, which resolves a relative `DATABASE` against the repository root rather than Flask's `instance_path` |
| Data access and DDL | `app/db.py` (292 lines), `app/schema.sql` (89 lines) | The only `sqlite3.connect` call under `app/`: one connection per request cached on `flask.g`, `sqlite3.Row` rows, `PRAGMA foreign_keys = ON`, WAL journal mode, a 30-second busy timeout; the DDL for `project`, `member`, `task` and `comment` plus four indexes |
| Domain services | `app/services/` (5 modules, 831 lines) | HTTP-free persistence and business rules: `tasks`, `comments`, `projects`, `members` (read-only) and `metrics`; SQL is static module text with every value bound, and results are frozen dataclasses |
| Value objects and vocabulary | `app/models.py` (180 lines) | Frozen dataclasses `Project`, `Member`, `Task`, `Comment`, plus `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS` — the single statement of each vocabulary |
| Input boundary | `app/validation.py` (691 lines) | Five parsers returning `(values, errors)`; every `MSG_*` sentence; `FIELD_LIMITS` at 120/200/2000/1000; `ASSIGNEE_UNASSIGNED`; the member-existence check shared by the assignee field, the assignee filter and the comment author |
| HTTP layer | `app/blueprints/` (3 blueprints, 700 lines) | Parse one request, call exactly one service, then either flash and redirect (302) or re-render the template at 200 with per-field errors |
| Presentation vocabulary | `app/templating.py` (347 lines) | Four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), the `format_deadline` and `app_path` globals, and `reference_day`, which reads today once per request |
| Screens and styling | `app/templates/` (14 templates), `app/static/css/app.css` (898 lines) | The shell, five views, five partials and three failure pages; one stylesheet with every design value declared as a `:root` custom property and a single 640 px breakpoint |
| Sample dataset | `seed.py` | `SAMPLE_DATA` and `seed_database(db_path)`: one project, five members, twelve tasks and eight comments, with deadlines as day offsets from the run date |
| Verification suite | `tests/` (9 files, 8,260 lines, 503 cases) | `conftest.py` plus eight modules; one temporary SQLite database per test, with every write checked in the page and again in the database |

#### Core Technical Approach

```mermaid
flowchart TD
    Browser["Browser: links and form posts only"]
    subgraph HTTPLayer["HTTP layer: app/blueprints"]
        DashBP["dashboard: GET /"]
        TaskBP["tasks: list, create, detail, edit, status, assign, comment"]
        ProjBP["project: GET and POST /project"]
    end
    subgraph InputBoundary["Input boundary: app/validation.py"]
        Parsers["Five parsers returning values and errors, and every message"]
    end
    subgraph DomainServices["Domain services: HTTP-free"]
        TaskSvc["services/tasks.py"]
        CommentSvc["services/comments.py"]
        ProjectSvc["services/projects.py"]
        MemberSvc["services/members.py"]
        MetricsSvc["services/metrics.py"]
    end
    subgraph DataAccess["Data access"]
        DBLayer["app/db.py: one connection per request, WAL, 30 s lock wait"]
        SchemaFile["app/schema.sql: four tables, four indexes"]
        SqliteFile[("instance/taskboard.sqlite3")]
    end
    subgraph Presentation["Presentation"]
        Templates["Jinja templates: five views, five partials, three error pages"]
        Templating["app/templating.py: filters, app_path, reference_day"]
        Stylesheet["static/css/app.css"]
    end
    Browser --> DashBP
    Browser --> TaskBP
    Browser --> ProjBP
    TaskBP --> Parsers
    ProjBP --> Parsers
    Parsers --> MemberSvc
    TaskBP --> TaskSvc
    TaskBP --> CommentSvc
    TaskBP --> MemberSvc
    ProjBP --> ProjectSvc
    DashBP --> MetricsSvc
    DashBP --> ProjectSvc
    TaskSvc --> DBLayer
    CommentSvc --> DBLayer
    ProjectSvc --> DBLayer
    MemberSvc --> DBLayer
    MetricsSvc --> DBLayer
    DBLayer --> SqliteFile
    SchemaFile --> SqliteFile
    TaskBP --> Templates
    ProjBP --> Templates
    DashBP --> Templates
    Templates --> Templating
    Templates --> Stylesheet
```

- **Application factory, not import-time global state.** `create_app(test_config=None)` is the only place the application is assembled, so the Flask CLI and each test build an application on demand and a test can hand it a temporary database path (`app/__init__.py`). Nothing runs at import time beyond definitions.
- **Strict layering with no web objects below the HTTP layer.** Blueprints parse and delegate; `app/services/` imports no request-scoped helper and owns its parameterized SQL through `app.db.get_db()`; `app/validation.py` takes plain mappings, never `request`. That is why the parsers and services are unit-testable with no client and no request.
- **One connection per request.** `get_db()` caches the handle on `flask.g` and teardown closes it, so a page that reads a task, its comments and its assignee uses one handle; `PRAGMA foreign_keys = ON` makes the schema's `REFERENCES` and `ON DELETE CASCADE` real, and WAL plus the 30-second timeout is the whole read/write contention strategy (`app/db.py`).
- **Schema bootstrap instead of a migration tool.** `app/schema.sql` carries its own child-first drops and can therefore be executed repeatedly, so start-up creates a missing schema, `init-db` resets the board and `seed-db` restores the sample data through the same DDL.
- **Derived figures, never stored counters.** The dashboard runs one grouped aggregate plus one `COUNT(*)` inside a single deferred read transaction per request, so no write can leave a stale number on screen and the four figures describe one snapshot (`app/services/metrics.py`).
- **One reference day per request.** `templating.reference_day` reads today once and caches it on `flask.g`, and `services.tasks.list_tasks` accepts it as a keyword, so the deadline indicator and the deadline filter cannot disagree about which work is late or imminent.
- **Post/redirect/get on success, in-place re-render on rejection.** A successful write answers 302 with one flash message ("Task created.", "Task updated.", "Status updated to Completed.", "Assignee updated.", "Task unassigned.", "Comment added.", "Project details saved."); a rejected data-entry post re-renders the same form at 200 with the submitted values and one message per offending field; an out-of-set closed value answers 400 naming the parameter; an unknown task id answers 404; an unexpected failure answers 500 inside the shell.
- **No JavaScript and no asset pipeline.** Every interaction is a link or a form post, and one hand-written stylesheet holds every design value.
- **Escape by default and parameterize everything.** Every template is `.html`, so Jinja autoescaping is on and no template applies `|safe` to submitted text; every SQL statement binds its values.

### 1.2.3 Success Criteria

#### Measurable Objectives

| Objective | Target | How it is verified |
|---|---|---|
| The whole product is reachable through one documented HTML contract | 11 application routes over 12 URL rules, form-encoded in and HTML out, with no request-supplied redirect target | The instantiated URL map against the 11 `@bp.route` decorators in `app/blueprints/` |
| The suite is green and the run itself enforces quality | Zero failures; branch coverage over `app/` at or above `fail_under = 85` with `precision = 2`, so an 84.5–85% total cannot round into a pass | `pyproject.toml`; measured on this checkout `python3 -m pytest` reported 503 passed in 22.17 s |
| The seeded board is deterministic and exercises every rule | Exactly `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, and a dashboard reading Total 12, Completed 3, Pending 5, In progress 4 | `seed.seed_database` output and `metrics.dashboard_metrics()`, both measured on a fresh temporary database; `tests/test_seed.py`, `tests/test_dashboard.py` |
| A fresh checkout works without a manual setup step | Start-up applies the schema whenever it is missing, so an unseeded board renders zero counts and its own empty states | `app/__init__.py` (`db.ensure_schema`); measured: empty database returns `{'total': 0, 'completed': 0, 'pending': 0, 'in_progress': 0}` and no project |
| One stated message per outcome, asserted verbatim | Six success flashes and the documented empty states ("No tasks yet.", "No tasks match these filters.", "No project details yet.", "No comments yet.") | Flash literals in `app/blueprints/*.py`; empty states in `app/templates/`; assertions in `tests/` |
| Every test is isolated from the real database | No test reads or writes `instance/taskboard.sqlite3`; each uses its own file under pytest's `tmp_path` | `tests/conftest.py` (`db_path`, `app`, `client`, `seeded_client` fixtures) |
| The failure surface stays inside the application shell | 400, 404 and 500 render the application's own pages; a GET of a write-only task action redirects to that task's page | `app/__init__.py`; measured: `/nope` → 404, `/tasks?status=bogus` → 400, `GET /tasks/1/status` → 302 to `/tasks/1` |

No latency, throughput, availability or data-volume target appears anywhere in the repository. The only time bound the code states is the 30-second SQLite busy timeout (`app/db.py`).

#### Critical Success Factors

| Factor | Why the system's promises depend on it | Where it is enforced |
|---|---|---|
| One home per rule and per vocabulary | The list cell and the detail value, the status badge and the status filter, the deadline indicator and the deadline bucket can only stay in agreement if each reads one definition | `app/models.py`, `app/validation.py`, `app/templating.py`, and the Jinja globals set in `app/__init__.py` |
| A closed, exhaustive status set | The dashboard's four figures reconcile (Total = Pending + In progress + Completed) only because status cannot hold a fourth value | `app/schema.sql` (`CHECK (status IN (...))`) |
| A single reference day per request | "Due in N days" and the Due this week filter describe the same seven-day window only if both read the same `today` | `app/templating.py` (`reference_day`, `SOON_WINDOW_DAYS`), `app/services/tasks.py` |
| Post/redirect/get on every successful write | A refresh must re-read a page instead of resubmitting the write | `app/blueprints/*.py` |
| Submitted text is never trusted or unescaped | Titles, descriptions and comment bodies render as text, not as markup | Jinja autoescaping; no `|safe` in `app/templates/` |
| A disposable database | The board can be rebuilt at any time by one idempotent command, so no state in the repository is precious | `seed.py`, `app/db.py`, `.gitignore`'s `instance/` and `*.sqlite3*` rules |
| No network exposure beyond the loopback interface | The absence of authentication and CSRF tokens is only acceptable while nothing is reachable from the network | Delivery guide run step binding `127.0.0.1` (`blitzy/documentation/Project Guide - 4680e11e-af9b-4730-b7f0-76c62a24e974.md`); guard recorded in the delivery guide's production-posture section |

#### Key Performance Indicators

| Indicator | Target or baseline | Observed value |
|---|---|---|
| Automated cases passing | Zero failures | **503 passed, 0 failed** in 22.17 s on this checkout (CPython 3.12.3, Flask 3.1.3, pytest 9.2.0) |
| Branch coverage over `app/` | ≥ 85%, enforced by the run | **99.62%** over 832 statements and 228 branches, recorded in `blitzy/documentation/Project Guide - 3928cd2b-9d5b-40bf-b658-43434b51cc53.md`; this inspection environment has no `pytest-cov`, so the gate itself did not execute here |
| Test modules and their scope | One module per risk area | 9 files, 8,260 lines: `conftest.py` plus `test_dashboard`, `test_tasks`, `test_comments`, `test_filters`, `test_validation`, `test_project`, `test_seed`, `test_config` |
| External contract size | Small and fully documented | 12 URL rules, of which 11 are application routes across 3 blueprints |
| Dependency surface | Pinned exactly, nothing unpinned | 7 runtime pins and 7 test-time pins (`requirements.txt`, `requirements-dev.txt`) |
| Seeded board reconciliation | Total = Pending + In progress + Completed | 12 = 5 + 4 + 3, measured from `metrics.dashboard_metrics()` |
| Implementation size | — | 3,360 Python lines under `app/`, 14 templates, one 898-line stylesheet, plus `seed.py` at the repository root |


## 1.3 Scope

The boundary of this release is defined by what a request can reach. Anything a user can do through the application's eleven routes is in scope and verified; everything else is either a deliberate exclusion in the code or recorded in the delivery set under `blitzy/documentation/` as remaining work. The two lists below keep those cases apart.

### 1.3.1 In-Scope

#### Core Features and Functionalities

**Must-have capabilities.** Each capability has one control surface, one rule enforced below the HTTP layer, and at least one test module pinning it:

| Capability | What must hold | Delivered in |
|---|---|---|
| Create a task | Title required (≤ 200 characters), description optional (≤ 2000), assignee, status and deadline accepted; a valid post answers 302 to the new task with the flash "Task created."; an invalid one re-renders the form at 200 and writes nothing | `app/blueprints/tasks.py`, `app/validation.py` |
| Assign or clear an assignment | The posted id must resolve to a `member` row, and an empty value clears it; an unknown id answers 400 naming `assignee_id`; every screen reads "Unassigned" for a task with no assignee | `app/services/tasks.py`, `app/services/members.py` |
| Change status | Only `pending`, `in_progress` and `completed` are accepted; every transition works in both directions, so a completed task can be reopened; the flash names the new status | `app/models.py`, `app/schema.sql`, `app/blueprints/tasks.py` |
| Set a deadline | Optional and date-only, stored as ISO-8601 `YYYY-MM-DD`; a date earlier than the project start date is rejected with `MSG_DEADLINE_BEFORE_PROJECT_START` | `app/validation.py`, `app/schema.sql` |
| Comment on a task | Author must be a member and the body is required (≤ 1000 characters); the conversation renders oldest first with author and timestamp; a missing author or blank body is refused in place | `app/services/comments.py`, `app/validation.py` |
| Keep the project record | One row with name (≤ 120 characters), description, start date and end date; an end date before the start date is rejected with nothing written; one upsert covers the first save and every later edit | `app/services/projects.py`, `app/schema.sql` |
| Read the dashboard | Total, Completed, Pending and In progress derived per request; each card links into the list filtered to its rows; a board with no tasks reads zeros and its empty state | `app/services/metrics.py`, `app/templates/dashboard.html` |
| Filter the task list | Status, assignee (including Unassigned) and deadline bucket applied together with `AND` in one parameterized `WHERE`; a value outside a control's allowed set answers 400 naming the parameter | `app/services/tasks.py`, `app/validation.py` |

**Primary user workflows.** Each workflow is a path through the delivered interface, and each is exercised by the suite:

| Workflow | Path through the application | Outcome |
|---|---|---|
| Plan work | `/tasks/new` → `POST /tasks` → redirect to `/tasks/<id>` | The task exists, appears in the list and moves the dashboard counts; a rejection keeps every typed value beside its message |
| Hand work over | Task detail or a list row → assignee select → `POST /tasks/<id>/assign` | The assignee line and the list cell update; the flash reads "Assignee updated." or "Task unassigned." |
| Move work forward | A list row's status select or the detail page → `POST /tasks/<id>/status` | The badge, the deadline word and the dashboard figures follow |
| Triage by date | `/tasks?deadline=overdue` (or `today`, `week`, `none`) | Exactly the rows in that bucket; completed work is never listed as overdue |
| Discuss a task | Task detail → comment form → `POST /tasks/<id>/comments` | The comment appears last with its author and timestamp, and the row's comment count rises |
| Keep the project record current | `/project` → `POST /project` | The stored details and the dashboard's project panel both show the new values |
| Read the board at a glance | `/` | Four counts, each card linking to the rows behind its number |

**Essential integrations.** There are no external integrations; these four internal contract points are the complete list:

| Integration point | Contract | Source |
|---|---|---|
| `DATABASE` environment variable | An absolute path is used as given; a relative one is resolved against the repository root; default `instance/taskboard.sqlite3` | `app/config.py` (`DEFAULT_DATABASE`, `resolve_database_path`) |
| `SECRET_KEY` environment variable | Signs the session cookie that carries flash messages; a visibly fake development fallback ships so the application starts unconfigured | `app/config.py` (`DEV_SECRET_KEY`, `config_mapping`) |
| Flask CLI | `flask --app app run`, `flask --app app init-db`, `flask --app app seed-db` | `app/db.py`, `app/__init__.py` |
| The SQLite file on disk | Readable and writable by any SQLite tool, rebuilt by `seed-db`, and excluded from version control by `.gitignore` | `seed.py`, `.gitignore` |

**Key technical requirements.** These are the constraints a change must not break:

| Requirement | Value or constraint | Source |
|---|---|---|
| Runtime | CPython ≥ 3.12 (`requires-python`), measured on 3.12.3; SQLite through the standard-library `sqlite3` module, needing ≥ 3.24 for the project upsert | `pyproject.toml`, `app/services/projects.py` |
| Dependency set | Seven exact runtime pins (Flask 3.1.3 and its closure) and seven exact test-time pins; no ORM, form framework, CSS framework, bundler or external service | `requirements.txt`, `requirements-dev.txt` |
| HTTP contract | Eleven application routes over twelve URL rules, `application/x-www-form-urlencoded` in and HTML out, no JSON endpoint and no request-supplied redirect target | `app/blueprints/`, `app/__init__.py` |
| Driver rules | Every successful write answers 302; every rejected data-entry post re-renders its own form at 200; an out-of-set closed value answers 400 naming the parameter; an unknown task id answers 404 before the body is inspected; an unexpected failure answers 500 in the shell | `app/blueprints/*.py`, `app/__init__.py` |
| Data integrity | `CHECK (status IN (...))`, `CHECK (id = 1)` on the project, unique member email, `ON DELETE CASCADE` on comments, ISO-8601 date checks in the schema, and `PRAGMA foreign_keys = ON` on every connection | `app/schema.sql`, `app/db.py` |
| Interface | No JavaScript and no build step; every `.html` template autoescapes; one stylesheet with all design values as `:root` custom properties and a single 640 px breakpoint | `app/templates/`, `app/static/css/app.css` |
| Quality gate | Branch coverage over `app/` with `fail_under = 85` at `precision = 2`, applied by the default `addopts`; every test on its own temporary database | `pyproject.toml`, `tests/conftest.py` |

#### Implementation Boundaries

**System boundaries.** The application owns one process, one SQLite file, the folder that holds it, its templates and its stylesheet — nothing else. It starts no background job, holds no queue, makes no outbound network call, accepts no file upload (no template contains a file input or an `enctype`) and writes no file other than the database (no `send_file` and no file-writing call under `app/`). Its only outputs besides HTML are the CLI's confirmation lines (`Initialized the database.` from `init-db`, `Seeded 1 project, 5 members, 12 tasks, 8 comments.` from the loader) and the two start-up logging records the factory emits.

**User groups covered.** One person at a browser, acting on behalf of any member of the single project's team. The five roles the sample data models — Product Owner, Frontend Engineer, Backend Engineer, Designer and QA Engineer (`seed.py`) — are all served by the same undifferentiated interface: there is no sign-in, so there is no session identity, no role check and no distinction between an assignee, a comment author and the browser operator.

**Geographic and market coverage.** One host, one language, one clock:

| Dimension | Coverage | Source |
|---|---|---|
| Reachability | The documented run steps serve on `127.0.0.1`; nothing in the repository binds the application to a network interface | Delivery guides under `blitzy/documentation/` (run steps) |
| Language | English only; month names come from a fixed `MONTHS` tuple rather than the process locale, so rendered dates cannot change with the host's `LC_TIME` | `app/templating.py` |
| Time | Timestamps are stored as UTC text by SQLite and displayed as written, with no time-zone conversion; deadlines are date-only with no clock component | `app/schema.sql`, `app/templating.py` |
| Scale | One SQLite file and one writer at a time, with WAL reads and a 30-second lock wait as the entire contention strategy | `app/db.py` |

**Data domains included.** Four entities, and only four:

| Entity | Cardinality | Fields of note | Rules |
|---|---|---|---|
| `project` | Exactly one row | `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at` | `CHECK (id = 1)`; both dates ISO-8601 text for a day that exists |
| `member` | The five seeded rows | `name`, `role`, `email` (unique), `created_at` | Read-only in the application; `name` and `role` bounded to 1–80 characters in the schema |
| `task` | Unbounded | `title`, `description`, `assignee_id`, `status`, `deadline`, timestamps | Status closed to three values; nullable `assignee_id` means unassigned; nullable `deadline` |
| `comment` | Unbounded | `task_id`, `author_id`, `body`, `created_at` | Author required; `ON DELETE CASCADE` keeps no comment alive after its task |

Four indexes cover the read paths — one each for the status filter and dashboard aggregate, the assignee filter, the deadline buckets, and a task's comment list (`app/schema.sql`).

### 1.3.2 Out-of-Scope

#### Explicit Exclusions

| Excluded capability | Why it is out of scope | Where recorded |
|---|---|---|
| Accounts, sign-in and any authorization layer | No session identity exists anywhere under `app/`; the cookie carries flash text only | No session writes under `app/`; `app/config.py` sets cookie flags only |
| CSRF tokens | Follows from having no authenticated session to forge, and from serving one operator on the loopback interface | No token field in any form under `app/templates/` |
| More than one project | `CHECK (id = 1)` makes a second project row impossible, so cross-project reporting cannot exist | `app/schema.sql` |
| Member administration (create, edit, deactivate) | `app/services/members.py` exposes reads only, and no route addresses a member; the five members arrive with the sample data | `app/services/members.py`, route map in `app/blueprints/` |
| Task, comment and project deletion | No `DELETE FROM` statement and no delete route exists under `app/`; the schema's cascade only tidies comments if a task were removed out of band | `app/services/`, `app/blueprints/` |
| A JSON or other machine API | No response is JSON; every request is form-encoded and every response an HTML page | `app/blueprints/` (no `jsonify` anywhere under `app/`) |
| Client-side JavaScript, a build step, a CSS framework | No `<script>` element, inline handler or event listener exists in any template; one hand-written stylesheet is the entire asset payload | `app/templates/`, `app/static/css/app.css` |
| Search, sorting, pagination and bulk actions | The list has three filters, a fixed `ORDER BY t.id` and no page-size control; no search parameter exists in the contract | `app/services/tasks.py` |
| Attachments, notifications, email, comments on anything but a task | No upload handling, no mail transport and no message entity exists | `requirements.txt`, `app/schema.sql` |
| An ORM, a migration framework, import or export tooling | `app/schema.sql` is the whole DDL, re-applied rather than migrated; the only load path is the sample dataset | `app/schema.sql`, `seed.py` |
| A production WSGI server, container, pipeline, monitoring, structured logging | The only run mode is Flask's development server; the factory emits two start-up records and nothing else | `app/__init__.py`; delivery guide's production-posture section |
| A multi-language UI or time-zone conversion | The interface ships in English only and prints stored wall-clock timestamps as written | `app/templating.py` |

#### Future Phase Considerations

Every requirement the delivery plan scoped is delivered; the remaining work recorded in `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` is robustness, measurement and reconciliation rather than unbuilt features:

| Remaining item | Priority | Hours |
|---|---|---|
| Read the task list's rows and its result count consistently (currently two statements) | High | 2 |
| Answer an exhausted SQLite write-lock timeout without the 500 page | High | 4 |
| Cover the two uncovered lines (`app/db.py`, `app/services/members.py`) | Medium | 1.5 |
| Enforce the coverage floor per module rather than only in total | Medium | 3 |
| Decide and apply touch-target sizing against the 44 px house figure | Medium | 3 |
| Name the filter bar's form and the per-row status forms for assistive technology | Low | 1 |
| Reconcile the plan text and the README with the delivered interface, inventory and dataset | Low | 1 |
| Verify the shell's link builder under a `SCRIPT_NAME` URL prefix | Low | 2 |
| Bring the changed templates' single-line markup inside the 88-column house width | Low | 1.5 |

Beyond those items, the same guide treats production posture as new scope rather than unfinished work: accounts and CSRF tokens, a production WSGI server, a pipeline, migrations and monitoring would each have to be added before any shared deployment.

#### Integration Points Not Covered

- **Reverse-proxy mounting under a URL prefix.** The shell and the error pages build their links with the `app_path` global, which binds the URL map to a fixed server name and returns paths at the application root, so a `SCRIPT_NAME` prefix is untested and unhandled (`app/templating.py`).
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
| Rebuilding the board without losing data | `init-db` and `seed-db` both drop and recreate all four tables, so only the sample rows survive |
| Checking rendered appearance, focus order or touch-target sizes automatically | No browser automation exists in `tests/`, which drives the application through Flask's own test client |
| Independently enforcing the coverage floor per module | The floor compares the package total, so one module can erode while the run stays green |


## 1.4 References

- `pyproject.toml` - distribution metadata (`taskboard` 0.1.0, the one-line description, `requires-python = ">=3.12"`, no license, classifiers, dependencies or build system) and the test and coverage configuration (`testpaths`, `pythonpath`, `addopts` with `--cov=app --cov-branch`, branch measurement, `fail_under = 85`, `precision = 2`, `show_missing`).
- `requirements.txt` - the seven exact runtime pins and the role recorded for each (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0).
- `requirements-dev.txt` - the seven test-time pins layered over `requirements.txt` by reference, and the documented suite invocation.
- `README.md` - the placeholder at the repository root: a single line, `NEW PRODUCT TEST`, which carries no product documentation.
- `Welcome.py` - a one-line `print` script, imported by nothing.
- `.gitignore` - the `instance/`, `*.sqlite3*` (including the WAL, shared-memory and journal sidecars), virtual-environment, bytecode, build, coverage and `.env` rules that make the local database disposable.
- `seed.py` - `SAMPLE_DATA` and `seed_database(db_path)`: one project "Website Redesign", five named members with roles, twelve tasks (5 pending, 4 in progress, 3 completed), eight comments, offset-based deadlines resolved against one `date.today()` that populate the overdue, due-today and due-this-week buckets, and the summary line the loader prints.
- `app/` - the single application package; 3,360 Python lines, 14 templates and one stylesheet are the whole product.
- `app/__init__.py` - the application factory: configuration layering, repository-root database resolution and folder creation, `db.init_app` and `templating.init_app`, the five Jinja globals, schema bootstrap, the three blueprint registrations, the 400/404/500/405 handlers, the `_WRITE_ONLY_TASK_ENDPOINTS` redirect for a read of a write-only action, and the two start-up logging records.
- `app/config.py` - `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, the five-key `config_mapping` (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and `resolve_database_path`.
- `app/db.py` - the only SQLite entry point under `app/`: `BUSY_TIMEOUT_SECONDS = 30.0`, `PRAGMA foreign_keys = ON`, WAL journal mode, the `flask.g` connection cache, `init_db`, `ensure_schema`, `unusable_database_error`, and the `init-db` and `seed-db` commands registered by `init_app`.
- `app/schema.sql` - the four tables with their `CHECK` constraints (`id = 1`, the three-value status set, the ISO-8601 date checks), the unique member email, the comment cascade, the self-contained child-first drops and the four read-path indexes.
- `app/models.py` - the frozen dataclasses `Project`, `Member`, `Task` and `Comment`, plus `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`.
- `app/validation.py` - the five parsers returning `(values, errors)`, the `MSG_*` messages, `FIELD_LIMITS` (120/200/2000/1000), `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED` and the shared member resolution.
- `app/templating.py` - the four filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), the `format_deadline` and `app_path` globals, `reference_day`, `MONTHS` and `SOON_WINDOW_DAYS`.
- `app/blueprints/` - the three blueprints and every route of the HTTP contract, 700 lines across the three modules and 706 including the package `__init__.py`, plus the six success flash messages.
- `app/blueprints/tasks.py` - the task surface: list with its three filters, create, detail, edit and the three quick actions; the `_FILTER_KEYS` tuple and the two 400 descriptions.
- `app/blueprints/dashboard.py` - the single `GET /` route that hands the metrics and project service results to `dashboard.html` unchanged.
- `app/blueprints/project.py` - `GET` and `POST /project`, the one upsert path and the re-render on a rejected submission.
- `app/services/` - the five HTTP-free domain modules, 818 lines across the five and 831 including the package `__init__.py`, and their signatures.
- `app/services/tasks.py` - `list_tasks` with its single parameterized `WHERE`, the fixed `ORDER BY t.id`, the deadline-bucket predicates, and the shared `_TASK_SELECT` projection that joins the assignee name and counts comments.
- `app/services/projects.py` - `get_project` and `save_project` over one `INSERT … ON CONFLICT(id) DO UPDATE` upsert.
- `app/services/members.py` - the read-only member surface (`get_member`, `list_members`), ordered by name.
- `app/services/comments.py` - the comment read and write paths, oldest-first ordering and the task-existence probe.
- `app/services/metrics.py` - `dashboard_metrics` and `total_task_count`: one grouped aggregate plus one `COUNT(*)` inside a single deferred read transaction per render.
- `app/templates/` - the shell, five views, five partials and three in-shell failure pages (14 `.html` files).
- `app/templates/dashboard.html` - the four metric cards, the links they build into the filtered task list, and the empty states.
- `app/templates/base.html` - the page shell: the header and its three navigation links, the flash region, the content column and the footer, with the current link marked from `request.endpoint`.
- `app/static/css/app.css` - 898 lines of hand-written CSS, every design value declared as a `:root` custom property, with a single `@media (max-width: 640px)` breakpoint.
- `tests/` - `conftest.py` plus eight test modules, 8,260 lines and 503 collected cases.
- `tests/conftest.py` - the isolation contract (a SQLite file under `tmp_path` per test) and the `app`, `client` and `seeded_client` fixtures, built on Flask's own test client.
- `blitzy/documentation/` - the delivery documentation set for the product: a Technical Specification, an application-wide Project Guide and one guide per delivered change.
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` - the delivery report: the scoped requirements and their delivery, the nine open items (19 remaining hours), the production-posture and accepted-risk tables, and the run and verification steps that serve `127.0.0.1`.
- `blitzy/documentation/Project Guide - 3928cd2b-9d5b-40bf-b658-43434b51cc53.md` - the recorded gate run: 503 tests in 24.66 s at 99.62% coverage over 832 statements and 228 branches against the 85% floor.
- `blitzy/documentation/Project Guide - 4680e11e-af9b-4730-b7f0-76c62a24e974.md` - the development and run steps, the port reference and the environment-variable reference, including the `--host 127.0.0.1` run command.

No external web sources were consulted; every statement in this section rests on the repository sources listed above or on direct measurement of the checked-out code, including the 503-case suite run and the route, dashboard, seed and error-status measurements reported in 1.2.3.


# 2. Product Requirements

## 2.1 Feature Catalog

The catalog enumerates every discrete capability the application delivers. Fourteen features cover the eleven application routes registered in `app/__init__.py` (twelve URL rules including Flask's `static` rule), the four per-request dashboard counts, the two CLI commands and the presentation layer that carries them. Each feature is traceable to the module that enforces it and to the test module that verifies it.

### 2.1.1 Identification and Rating Conventions

| Convention | Definition |
|---|---|
| Feature ID | `F-XXX`, assigned in workflow order and never reused. A requirement ID derives from it as `F-XXX-RQ-YYY`, counting from `001` within each feature. |
| Category | One of Task Management, Project Administration, Team Data, Reporting, Data Management, Platform, User Interface. |
| Priority | **Critical** — a defining workflow cannot be performed without it. **High** — a documented workflow is incomplete or unsafe without it. **Medium** — an operational or supporting capability. **Low** — a refinement with no workflow behind it. |
| Status | The fixed vocabulary Proposed / Approved / In Development / Completed. |

Every feature below is **Completed**: the code that delivers it is present under `app/`, at least one module under `tests/` pins its behaviour, and the suite runs 503 passing cases (`python3 -m pytest`, 21.09 s on this checkout). The catalog rests on `app/blueprints/`, `app/services/`, `app/templates/`, `app/schema.sql`, `app/db.py`, `app/config.py` and `tests/`; `README.md` is a 17-byte placeholder and `Welcome.py` prints one line, so neither contributes a requirement.

Capabilities that do not exist in the code are deliberately absent from this catalog rather than listed as low-priority features. Text search over every `.py`, `.html` and `.sql` file under `app/` plus `seed.py` finds no authentication or session identity, no JSON endpoint, no record deletion, no pagination, no free-text search, no CSRF token, no time-zone conversion, no mail sending and no `<script>` element. Those exclusions are recorded as scope boundaries in 1.3 Scope and are not requirements here.

### 2.1.2 Feature Summary

| Feature ID | Feature name | Category | Priority · Status |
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

**Overview.** The application records exactly one project — name, optional description, start date and end date — through one form served at `GET /project` and written by `POST /project` (`app/blueprints/project.py`, `app/templates/project.html`). `projects.save_project` issues a single `INSERT ... ON CONFLICT (id) DO UPDATE` against row 1 (`app/services/projects.py`), so the same handler creates the record the first time and edits it afterwards.

**Business value.** The project's start date is the lower bound the task deadline rule compares against (`MSG_DEADLINE_BEFORE_PROJECT_START`, `app/validation.py`), so this record is what makes a task deadline checkable. The dashboard presents the same record as the board's context.

**User benefits.** One form, prefilled from the stored row on every later visit, that reports each rejected field beside its control and confirms a save with the flash "Project details saved."

**Technical context.** Exactly one row is enforced by the schema (`CHECK (id = 1)` in `app/schema.sql`); `get_project()` returns `None` before the first save, which is what the dashboard's and the project screen's "No project details yet." states render. Both dates are validated as ISO-8601 calendar days in `app/validation.py` (`parse_iso_date`) and re-checked by the schema's `GLOB` and `IS date(...)` constraints.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (a resolved, usable database path) and F-011 (the `project` table must exist). |
| System dependencies | Flask 3.1.3 request/render pipeline; `app.models.Project`; `app/services/projects.py`; `app/templating.format_date`. |
| External dependencies | None. The feature reads and writes only the local SQLite file. |
| Integration requirements | F-009 renders the record through `projects.get_project()`; F-002 and F-003 pass its start date to `validation.parse_task_form` as the deadline lower bound. |

### 2.1.4 F-002 — Task Creation

| Attribute | Value |
|---|---|
| Feature ID / Name | F-002 — Task Creation |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks/new` renders the create form and `POST /tasks` is its only write path; both carry the endpoint name `tasks.create` (`app/blueprints/tasks.py`). An accepted post inserts the row, flashes "Task created." and answers 302 to the new task's detail page. A rejected post re-renders the same form at 200 with the submitted values and one message per offending field, writing nothing.

**Business value.** Creating a task is the entry point of every other workflow: a task is what the board counts, filters, assigns, dates, comments on and moves through status.

**User benefits.** Five fields with the status already defaulted to Pending, an Assignee select populated from the member table, and inline errors that preserve everything already typed.

**Technical context.** `validation.parse_task_form` returns `(values, errors)` and owns every bound and message; `tasks.create_task` binds the five values plus the current project id and re-reads the inserted row, so the caller receives SQLite's `id`, `created_at` and `updated_at`. The project id is read from `projects.get_project()`, and `NULL` is stored when no project record exists yet.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-011 (schema), F-012 (database), F-010 (assignee options), F-001 (deadline lower bound, when recorded). |
| System dependencies | `app/validation.parse_task_form`; `app/services/tasks.create_task`; `app/services/projects.get_project`; `app/services/members.list_members`; `app/templates/tasks/form.html`. |
| External dependencies | None. |
| Integration requirements | Shares `tasks/form.html` and the blueprint's `_render_task_form` helper with F-003; the created row immediately affects F-004, F-007 and F-009. |

### 2.1.5 F-003 — Task Editing

| Attribute | Value |
|---|---|
| Feature ID / Name | F-003 — Task Editing |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks/<id>/edit` renders the form prefilled from the stored task and `POST /tasks/<id>` saves it; both are the endpoint `tasks.edit`. An unknown id is a 404 on both methods, because the task is read before the method is examined. An accepted post flashes "Task updated." and redirects to the detail page; a rejected one re-renders the form at 200 with the submitted values and the stored task still behind the heading.

**Business value.** Work changes after it is recorded — a title is refined, a description gains detail, a deadline moves — and the board must stay accurate without deleting and re-creating the task, which would lose its comments.

**User benefits.** The same five fields as creation, prefilled, with the same messages and the same preserved input on rejection.

**Technical context.** `tasks.update_task` sets all five editable columns plus `updated_at = datetime('now')` in one statement, so no partial update is possible. Creation and editing share `app/templates/tasks/form.html`, differing only in heading, form action, Cancel target and whether the stored task is shown.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-010 (assignee options), F-001 (deadline lower bound). |
| System dependencies | `app/validation.parse_task_form`; `app/services/tasks.get_task` and `update_task`; `app/templates/tasks/form.html`. |
| External dependencies | None. |
| Integration requirements | Reached from every task list row and from the detail page; shares the form template and validation path with F-002, and the edited values feed F-004, F-007 and F-009 on the next render. |

### 2.1.6 F-004 — Task List and Filtering

| Attribute | Value |
|---|---|
| Feature ID / Name | F-004 — Task List and Filtering |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `GET /tasks` renders every task as one table row — title, assignee, status, deadline, comment count, actions — with three query-string filters for status, assignee and deadline bucket (`app/templates/tasks/list.html`, `app/templates/partials/_filter_bar.html`, `app/templates/partials/_task_table.html`). Each row carries a status quick action and an Edit link.

**Business value.** This screen is where the project's work is compared and triaged: the three filters answer "what is in progress", "what is mine" and "what is late" without leaving the page.

**User benefits.** Filters combine with `AND`, an applied filter stays selected in its own control, the result line states the match count against the board total ("2 of 12 tasks match these filters"), and Clear filters restores the full list.

**Technical context.** `validation.parse_task_filters` accepts only a value in each control's published set and rejects anything else with 400 naming the parameter; `tasks.list_tasks` turns each filter into a bound parameter over static clause text and appends `ORDER BY t.id` so the rendered rows match the count line. An empty value is the "All" option and applies no clause.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (rows to list), F-005 (the per-row status action), and F-007, F-008 for two of the columns each row displays. |
| System dependencies | `app/validation.parse_task_filters`; `app/services/tasks.list_tasks`; `app/services/metrics.total_task_count`; `app/services/members.list_members`; `app/templating.reference_day`. |
| External dependencies | None. |
| Integration requirements | Every F-009 metric card links here with its status filter; the row quick actions post the applied filters back as hidden `filter_*` inputs so a write returns the reviewer to the same filtered page. |

### 2.1.7 F-005 — Task Status Workflow

| Attribute | Value |
|---|---|
| Feature ID / Name | F-005 — Task Status Workflow |
| Category | Task Management |
| Priority / Status | Critical / Completed |

**Overview.** `POST /tasks/<id>/status` moves a task between the three statuses `pending`, `in_progress` and `completed`. The action is available from every list row (`partials/_task_table.html`) and from a select on the detail page, and confirms with "Status updated to &lt;Label&gt;."

**Business value.** The status is what makes the dashboard reconcile: because the set is closed at three values, Total always equals Pending + In progress + Completed. Every transition works in both directions, so finished work can be reopened.

**User benefits.** One control changes a status from wherever the reviewer already is, and a change made from the list returns them to the same filtered page rather than dropping their filters.

**Technical context.** `tasks.set_status` updates `status` and `updated_at` for one id. The view checks in a fixed order — task exists (404), status is in the closed set (400 naming `status`), carried filters are valid (400) — and only then writes, so a malformed request about where to return can never leave a row changed. `origin=list` selects the filtered-list redirect; any other value returns to the detail page.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-004 (the list-origin redirect target and its filters). |
| System dependencies | `app.models.TASK_STATUSES` and `STATUS_LABELS`; `app/services/tasks.set_status`; `app/validation.is_valid_status`. |
| External dependencies | None. The stored value is also constrained by the schema's `CHECK (status IN ('pending','in_progress','completed'))`. |
| Integration requirements | Feeds F-009 (the three status buckets), F-007 (a completed task never reads as late) and F-004 (the status filter and the per-row select). |

### 2.1.8 F-006 — Task Assignment

| Attribute | Value |
|---|---|
| Feature ID / Name | F-006 — Task Assignment |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** `POST /tasks/<id>/assign` sets or clears a task's assignee. The assignee is also settable on the create and edit forms. An empty submitted value clears the assignment, and the detail page and the list then both read "Unassigned".

**Business value.** Assignment is what makes the board's "who owns this" question answerable, and the assignee filter — the most-used triage dimension after status — has nothing to filter without it.

**User benefits.** One select and one button on the detail page, one select on each form, and a confirmation that distinguishes the two outcomes: "Assignee updated." or "Task unassigned."

**Technical context.** `validation.resolve_member_id` is the single rule every member control shares, so the quick action accepts exactly the spellings the assignee field, the assignee filter and the comment author accept. `tasks.set_assignee` binds the member id directly, `NULL` clearing the column, and re-reads the row so the returned `assignee_name` reflects the new state.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-010 (the member rows an assignment may name), F-004 (the list-origin redirect). |
| System dependencies | `app/validation.resolve_member_id`; `app/services/tasks.set_assignee`; `app/services/members.get_member`; `app/schema.sql`'s `REFERENCES member(id)`. |
| External dependencies | None. |
| Integration requirements | The assignee value feeds the F-004 assignee filter, the per-row and detail-page displays, and the joined `assignee_name` in F-004's shared projection. |

### 2.1.9 F-007 — Deadline Tracking and Indicators

| Attribute | Value |
|---|---|
| Feature ID / Name | F-007 — Deadline Tracking and Indicators |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** A task carries an optional ISO-8601 deadline, settable on the create and edit forms. The list offers four deadline buckets — Overdue, Due today, Due this week, No deadline — and every row and the detail page render the deadline as an absolute date with a relative word (`app/models.py`, `app/validation.py`, `app/templating.py`, `app/services/tasks.py`).

**Business value.** The deadline is the only schedule signal the product holds; the four buckets turn it into "what is late", "what is due now" and "what is imminent" without a second screen.

**User benefits.** The indicator states its meaning in words ("13 Nov 2026 · Due today", "11 Nov 2026 · Overdue", "16 Nov 2026 · Due in 3 days") and stays silent on finished work, so a task completed after its deadline never reads as late.

**Technical context.** One hundred per cent of the vocabulary is declared once: `DEADLINE_FILTER_LABELS` in `app/models.py` is the bucket set, `validation.DEADLINE_FILTERS` derives from it, `tasks.list_tasks` interprets each bucket as a predicate, and `templating.deadline_state` applies the same seven-day window (`SOON_WINDOW_DAYS = 6`) to the rendered word. `templating.reference_day` caches today per request, so the bucket a row is selected by and the word beside it are measured against one day.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 and F-003 (the field that carries the value), F-001 (the lower bound the value must respect), F-005 (the status that suppresses the relative word). |
| System dependencies | `app/models.DEADLINE_FILTER_LABELS`; `app/validation._deadline_value`; `app/services/tasks.list_tasks`; `app/templating.deadline_state` and `format_deadline`. |
| External dependencies | None. No time-zone database or date library beyond `datetime` is used. |
| Integration requirements | Rendered by F-004's list rows and by F-008's host page; the "overdue" and "week" predicates are applied together with F-004's other filters. |

### 2.1.10 F-008 — Task Commenting

| Attribute | Value |
|---|---|
| Feature ID / Name | F-008 — Task Commenting |
| Category | Task Management |
| Priority / Status | High / Completed |

**Overview.** `POST /tasks/<id>/comments` appends a comment to a task, attributed to a member chosen from the team list, and redirects back to the task with the conversation and the flash "Comment added." The conversation renders oldest first on the detail page, and each task's comment count appears as a list column.

**Business value.** The product has no accounts and no notification path, so the comment thread is the only record of why a task stands where it does.

**User benefits.** The thread reads in the order it happened, each entry names its author and timestamp, and a rejected comment keeps the typed body and flags the offending field.

**Technical context.** `validation.parse_comment_form` requires an author and a body of 1–1000 characters; `comments.list_comments` orders by `created_at ASC, id ASC` in SQL so same-second entries stay stable; `comments.add_comment` probes the task's existence before inserting, so an unknown task is `None` rather than a foreign-key error. The comment count in F-004's projection is a correlated subquery, so the list pays no per-row query.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (a task must exist), F-010 (the author options). |
| System dependencies | `app/validation.parse_comment_form`; `app/services/comments.py`; `app/templates/tasks/detail.html`; `app/schema.sql`'s `ON DELETE CASCADE` on `comment.task_id`. |
| External dependencies | None. |
| Integration requirements | The detail page hosts the thread and the form; F-004 renders `comment_count`; the flash region of F-014 carries the confirmation. |

### 2.1.11 F-009 — Dashboard Metrics

| Attribute | Value |
|---|---|
| Feature ID / Name | F-009 — Dashboard Metrics |
| Category | Reporting |
| Priority / Status | High / Completed |

**Overview.** `GET /` renders four counts — Total tasks, Completed, Pending, In progress — each as a card linking into the task list with the matching status filter applied (`app/templates/dashboard.html`, `app/services/metrics.py`). The same page carries the project panel and the board's create-task control.

**Business value.** The dashboard is the product's only aggregate view and the entry point of the triage loop: every number is a link into the rows that compose it.

**User benefits.** Counts are recomputed on every load from the task rows themselves, so a create, an assignment or a status change is reflected on the next render and no stale figure can be shown.

**Technical context.** `metrics.dashboard_metrics` runs one grouped aggregate plus one `COUNT(*)` inside a single `BEGIN DEFERRED` transaction, seeding every key at `0` so all four are always present; `total` is read through the same `total_task_count()` the list uses, which is what keeps the dashboard total and the list's result line in agreement at every serve.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-002 (rows to count), F-005 (the status vocabulary the buckets are keyed by), F-001 (the project panel). |
| System dependencies | `app/services/metrics.py`; `app/services/projects.get_project`; `app/templates/dashboard.html`; `app/templates/partials/_metric_card.html`. |
| External dependencies | None. No cache, job or materialised counter exists. |
| Integration requirements | Each card targets F-004 with a `status` argument; the task list reads `total_task_count()` from the same module, so the two screens cannot disagree. |

### 2.1.12 F-010 — Team Member Directory

| Attribute | Value |
|---|---|
| Feature ID / Name | F-010 — Team Member Directory |
| Category | Team Data |
| Priority / Status | High / Completed |

**Overview.** The application reads the `member` table and never writes it: `members.list_members` returns every member ordered by `name, id`, and `members.get_member` answers the existence check every member control depends on (`app/services/members.py`). The five members arrive with the sample dataset; there is no member administration screen or route.

**Business value.** Members are the only identity the product has, so this read surface is what makes assignment (F-006) and comment attribution (F-008) meaningful, and it gives the assignee filter its options.

**User benefits.** Every select that names a person lists the same members in the same order on every render, and a name typed or posted outside that list is refused with a message rather than stored.

**Technical context.** Ordering is `name, id` in SQL, so two members sharing a name still produce a stable list. Both functions return `app.models.Member` rather than a raw `sqlite3.Row`, and `get_member` answers `None` for a missing id, a `None` id or an id outside SQLite's signed 64-bit range without spending a statement. `name` and `role` bounds (1–80) live only in `app/schema.sql`, because no form posts them.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-011 (the table and its seeded rows), F-012 (the connection). |
| System dependencies | `app/services/members.py`; `app/models.Member`; `app/db.is_sqlite_integer`. |
| External dependencies | None. |
| Integration requirements | Supplies the assignee select on F-002/F-003, the assignee filter on F-004, the assign control on F-006 and the author select on F-008; `validation._resolve_member` is the single gateway all four go through. |

### 2.1.13 F-011 — Sample Data Seeding and Schema Bootstrap

| Attribute | Value |
|---|---|
| Feature ID / Name | F-011 — Sample Data Seeding and Schema Bootstrap |
| Category | Data Management |
| Priority / Status | Medium / Completed |

**Overview.** Two CLI commands and one start-up check manage the database. `flask --app app init-db` executes `app/schema.sql`; `flask --app app seed-db` rebuilds the schema and loads the sample dataset through `seed.seed_database` (`seed.py`); and `create_app` calls `db.ensure_schema`, which applies the schema only when the `task` table is absent, so a fresh checkout serves every screen without any command being run.

**Business value.** The product is a single-operator local application; a deterministic dataset and a self-bootstrapping schema are what make it demonstrable and testable without a migration tool or a data-loading procedure.

**User benefits.** A first run shows a populated board, and a corrupt or unwanted database is rebuilt by one documented command rather than by hand.

**Technical context.** `app/schema.sql` carries its own child-first `DROP TABLE IF EXISTS` statements, so executing it twice in a row leaves the same four tables and four indexes and `init-db` is the same drop-and-recreate. `seed.py` writes dates as day offsets from the day it runs (`_iso_offset`), so the overdue, today and week buckets are populated on any run date, and it prints the summary "Seeded 1 project, 5 members, 12 tasks, 8 comments."

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (the resolved database path the commands and the bootstrap both use). |
| System dependencies | `app/schema.sql`; `app/db.init_db`, `ensure_schema`, `init_db_command`, `seed_db_command`; `seed.seed_database`. |
| External dependencies | None. `seed.py` opens its own `sqlite3` connection and imports nothing from Flask or `app`. |
| Integration requirements | Every other feature depends on the schema this feature applies; the test fixtures build an isolated database through the same schema and the same loader. |

### 2.1.14 F-012 — Runtime Configuration and Database Path Resolution

| Attribute | Value |
|---|---|
| Feature ID / Name | F-012 — Runtime Configuration and Database Path Resolution |
| Category | Platform |
| Priority / Status | High / Completed |

**Overview.** `create_app(test_config=None)` is the only assembly point: it layers `config.config_mapping(test_config)` over documented defaults, resolves `DATABASE` to an absolute path, creates the folder holding it and records the result in `app.config` (`app/__init__.py`, `app/config.py`). Two environment variables, `DATABASE` and `SECRET_KEY`, are read; both have working defaults, so the application starts with neither set.

**Business value.** Configuration is the only operational surface: an operator points `DATABASE` at a file and the application runs, and a test points it at a temporary path and gets a fully isolated instance with no change to the code.

**User benefits.** No configuration file to author and no install step: the defaults target `instance/taskboard.sqlite3` relative to the repository root, which is where the documented commands and `.gitignore` already point.

**Technical context.** The path is resolved against `os.path.dirname(app.root_path)` — the repository root — rather than `app.instance_path`, which shifts to `<prefix>/var/app-instance` for an installed distribution. `SECRET_KEY` falls back to `DEV_SECRET_KEY`, a deliberately fake development-only value. An unusable path is translated into a single-line `click.ClickException` through `db.unusable_database_error`, so the CLI reports a misconfiguration instead of a traceback.

| Dependency | Detail |
|---|---|
| Prerequisite features | None. This is the first layer `create_app` reads. |
| System dependencies | `os.environ`; `flask.Flask.config`; `click.ClickException`; `app/db.unusable_database_error`. |
| External dependencies | None beyond the process environment and the filesystem. |
| Integration requirements | Consumed by every feature through `current_app.config["DATABASE"]` and `get_db()`; the `TESTING` key is what the suite's fixtures use to isolate each case. |

### 2.1.15 F-013 — Error Handling and HTTP Semantics

| Attribute | Value |
|---|---|
| Feature ID / Name | F-013 — Error Handling and HTTP Semantics |
| Category | Platform |
| Priority / Status | High / Completed |

**Overview.** Four handlers registered on the application object render in-shell pages for 400, 404 and 500, and redirect a read of a write-only task action to the task page it belongs to (`app/__init__.py`, `app/templates/errors/`). The layer distinguishes two rejection paths: a malformed data-entry post re-renders its own form at 200 with field messages, while a malformed filter, status or assignee value answers 400 naming the parameter; an unknown task id answers 404.

**Business value.** The product's whole failure surface is these semantics: a reviewer never meets a Werkzeug default page or a traceback, and a bad value is always attributed to the control that produced it.

**User benefits.** Every error page keeps the navigation, names the failure and offers a way back; every rejected form keeps the typed values in place.

**Technical context.** Handlers sit on the app rather than a blueprint, so an error raised while building a URL still reaches them. The 405 handler matches the request path against the application's own URL map as the post it would answer, and for `GET`/`HEAD` of `tasks.add_comment`, `tasks.set_assignee` or `tasks.set_status` redirects to `tasks.detail`; every other method mismatch keeps the default 405. Services answer `None` for an unknown record, so the blueprint — not the data layer — decides that a miss is a 404.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-014 (the shell the error pages extend) and, for the 400 path, F-004, F-005 and F-006 (the controls whose values are rejected). |
| System dependencies | `werkzeug.exceptions.HTTPException`; `abort(400, description=...)`; `app.url_map.bind_to_environ(...).match(method="POST")`. |
| External dependencies | None. |
| Integration requirements | Every write route depends on the 200-re-render path; every read route depends on the 404 path; the 405 redirect is what keeps a bookmark of a write-only action inside the application. |

### 2.1.16 F-014 — Presentation Shell and Display Formatting

| Attribute | Value |
|---|---|
| Feature ID / Name | F-014 — Presentation Shell and Display Formatting |
| Category | User Interface |
| Priority / Status | Medium / Completed |

**Overview.** `app/templates/base.html` is the single shell — header with `Dashboard | Tasks | Project` navigation, flash region, 1080 px content column, footer — and `app/templating.py` is the single home for the vocabulary the interface shows: four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`) and two globals (`format_deadline`, `app_path`). One hand-written stylesheet, `app/static/css/app.css`, carries every visual value as one of 56 custom properties in a single `:root` block.

**Business value.** With no JavaScript, no preprocessor and no CSS framework, the presentation layer is the application's entire client tier; declaring vocabulary and visual values once is what keeps the five screens and three error pages consistent as the schema changes.

**User benefits.** Dates and statuses read identically on every screen, the current screen is marked in the navigation, every form control has a visible label, focus is always visible, and a single 640 px breakpoint adapts the layout.

**Technical context.** Templates restate no vocabulary: status options iterate the `TASK_STATUSES` global, deadline options iterate `DEADLINE_FILTER_LABELS`, and `maxlength` attributes read `FIELD_LIMITS`. `app_path` builds the shell's and the error pages' links from the application's URL map bound to a fixed server name, so those pages still render for a request whose `Host` header Flask can build no adapter for. All output is autoescaped; no filter is marked safe and no template carries a `<script>` element, inline style or event-handler attribute.

| Dependency | Detail |
|---|---|
| Prerequisite features | F-012 (the application object the filters and globals are registered on). |
| System dependencies | Jinja2 3.1.6 autoescaping; `app.add_template_filter` / `add_template_global`; `app/models.STATUS_LABELS`; `app/validation.FIELD_LIMITS`. |
| External dependencies | None. No font, image, icon set or third-party asset is loaded; the favicon is an empty `data:` URI. |
| Integration requirements | Every screen and error page extends the shell; F-007's indicator and F-005's badges render only through these filters, which is what keeps their wording single-sourced. |



## 2.2 Functional Requirements Table

Each feature from 2.1 is decomposed here into individually verifiable requirements. Every requirement is observable through the application's own HTTP surface — a status code, a redirect target, a rendered string or a stored row — so each acceptance criterion can be checked without reading private state.

### 2.2.1 Requirement Table Conventions

| Convention | Definition |
|---|---|
| Requirement ID | `F-XXX-RQ-YYY`, where `XXX` is the owning feature and `YYY` counts from `001` inside that feature. IDs are stable once published; a superseded requirement is retired, never renumbered. |
| Priority | **Must-Have** — the feature is not delivered without it. **Should-Have** — a documented workflow degrades noticeably without it. **Could-Have** — an improvement whose absence no workflow notices. |
| Complexity | **High** — spans request parsing, the service layer and the schema together. **Medium** — one handler plus one service function. **Low** — a single expression, message or template conditional. |
| Acceptance criteria | Stated as an observable outcome: the HTTP status and redirect target, the exact rendered sentence, or the row state after the request. Exact sentences are quoted because `tests/` asserts them verbatim. |

Three conventions govern the technical columns. **Input parameters** name the form or query fields the parser reads, with their bounds. **Output / response** names the status code, flash category and redirect target. **Performance and data requirements** state the statement count and the index or constraint that serves it, measured from `app/services/` and `app/schema.sql`. Where a requirement is enforced in two layers, both are named: `app/validation.py` owns the reviewer-facing wording, and `app/schema.sql` owns the constraints no form can reach.

### 2.2.2 F-001 — Single Project Record Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-001-RQ-001 | The project screen renders the stored record, or its empty state before one has been saved. | `GET /project` returns 200. With a stored row the page shows Name, Description, Start date and End date through `format_date`; with no row it shows the `<h2>` "No project details yet." above the same form. | Must-Have · Low |
| F-001-RQ-002 | A valid submission creates row 1 when the record does not exist yet. | `POST /project` with a non-empty name and two valid dates returns 302 to `/project` and flashes "Project details saved."; `SELECT COUNT(*) FROM project` is 1. | Must-Have · Medium |
| F-001-RQ-003 | A second valid submission updates that same row instead of adding another. | A second `POST /project` changes the stored name; the row count stays 1, `created_at` is unchanged and `updated_at` moves. | Must-Have · Medium |
| F-001-RQ-004 | A rejected submission writes nothing and re-renders at 200 with one message per offending field. | An empty name and an unparseable date return 200, carry `name-error` and `start_date-error`, keep the typed text in the fields, and leave the stored row untouched. | Must-Have · Medium |
| F-001-RQ-005 | Every field is bounded, and equal dates are accepted. | A 121-character name returns "Project names are limited to 120 characters."; a 2001-character description returns "Descriptions are limited to 2000 characters."; equal start and end dates are accepted; an end date before the start date returns "End date cannot be earlier than the start date." | Must-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-001-RQ-001 | None (GET), or an optional `test_config` database override. | 200 with `project.html`; `project` is `None` before the first save. | One `SELECT` against `project` keyed by `id = 1`; served by the primary key. |
| F-001-RQ-002 | `name` (1–120), `description` (0–2000), `start_date`, `end_date` (ISO-8601). | 302 to `/project`, flash category `success`. | One `INSERT ... ON CONFLICT (id) DO UPDATE` plus one read-back; commits before the read. |
| F-001-RQ-003 | As F-001-RQ-002. | 302 to `/project`, flash category `success`. | Same single statement: the conflict clause excludes `created_at` and sets `updated_at = datetime('now')`. |
| F-001-RQ-004 | As F-001-RQ-002, with at least one field unacceptable. | 200 with `project.html`, the submitted `values` and the parser's `errors`. | No statement executed: the parser returns before `save_project` is called. |
| F-001-RQ-005 | As F-001-RQ-002. | 200 with the field message, or 302 when accepted. | Length and ordering checks run in Python; `CHECK (id = 1)`, the `GLOB` date shape and `IS date(...)` re-check the stored row. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-001-RQ-001 | Exactly one project exists; a second row is rejected by the schema rather than by a convention. | Absent record is `None`, never an error. | Project name and description are user-entered text and render escaped; no value is marked safe. |
| F-001-RQ-002 | The first save is the creation; there is no separate create form. | Name required after trimming; both dates must be real calendar days in `YYYY-MM-DD` form. | Values reach SQLite only as bound parameters. |
| F-001-RQ-003 | Editing is idempotent: the same submission twice leaves the same row. | `created_at` is never rewritten. | No deletion path exists for the record. |
| F-001-RQ-004 | One message per field; an unparseable date suppresses the ordering message. | Trimming removes surrounding whitespace and any NUL character. | Submitted text is echoed back through autoescaping only. |
| F-001-RQ-005 | A deadline later than the project end date is not an error: the end date describes the project. | ASCII-digit and length checks precede any parse of a date or id. | No `next` or redirect field is read, so no open redirect exists. |

### 2.2.3 F-002 — Task Creation Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-002-RQ-001 | The create form renders empty, with the status already Pending. | `GET /tasks/new` returns 200 with heading "New task", five labelled controls, and Pending selected in the Status select. | Must-Have · Low |
| F-002-RQ-002 | A valid submission stores the task and redirects to it. | `POST /tasks` returns 302 to `/tasks/<new id>` and flashes "Task created."; the stored row carries the submitted title, description, assignee, status and deadline, and `created_at`/`updated_at`. | Must-Have · Medium |
| F-002-RQ-003 | A rejected submission re-renders at 200 with the messages and writes nothing. | An empty title returns 200 with "Enter a task title."; a 201-character title returns "Task titles are limited to 200 characters."; the task count is unchanged. | Must-Have · Medium |
| F-002-RQ-004 | The status defaults to `pending` exactly when the field is absent, and an out-of-set value is rejected. | A submission without a `status` key stores `pending`; a submission naming an unknown status returns 200 with "Select a valid status." | Must-Have · Low |
| F-002-RQ-005 | A task can be created before the project record exists, and the project end date bounds nothing. | With no project row, `POST /tasks` returns 302 and stores `project_id` as `NULL`; a deadline after the project end date is accepted. | Should-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-002-RQ-001 | None (GET). | 200 with `tasks/form.html`, empty `values`, empty `errors`. | Two reads: `members.list_members` for the Assignee select; no task table access. |
| F-002-RQ-002 | `title`, `description`, `assignee_id`, `status`, `deadline`. | 302 to `tasks.detail` for the new id, flash `success`. | One `SELECT` for the project id, one `INSERT`, one read-back through the shared projection. |
| F-002-RQ-003 | As F-002-RQ-002. | 200 with `tasks/form.html`, submitted `values`, parser `errors`. | No write and no project read beyond the deadline bound the parser already holds. |
| F-002-RQ-004 | `status`. | 200 with the field message, or the stored `pending`. | Column `DEFAULT 'pending'` and `CHECK (status IN (...))` constrain the value independently of the parser. |
| F-002-RQ-005 | As F-002-RQ-002, with no project row present. | 302 as F-002-RQ-002. | `task.project_id` is nullable by design; no project row is created as a side effect. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-002-RQ-001 | The browser convenience attributes (`required`, `maxlength`) never replace the parser: the form is `novalidate`. | `maxlength` reads `FIELD_LIMITS.title` and `FIELD_LIMITS.description` rather than a literal. | Every rendered value is autoescaped; a title containing markup is stored verbatim and displayed as text. |
| F-002-RQ-002 | Which project a task belongs to is the service's decision, never a form field. | `assignee_id` must name a stored member; empty clears it. | A posted NUL character is stripped before storage, so the stored string is the one the parser measured. |
| F-002-RQ-003 | The reviewer corrects one field instead of retyping the form. | The deadline must parse as `YYYY-MM-DD` and cannot precede the project start date. | No user string reaches SQL as text; all values are bound. |
| F-002-RQ-004 | An absent key means the form did not offer a status; a present key is a deliberate choice. | Only the three members of `TASK_STATUSES` are accepted. | A rejection is a rendered page, not an exception or a traceback. |
| F-002-RQ-005 | A task may exist before the project details are recorded. | `project_id` stays `NULL`; no placeholder project is invented. | The `REFERENCES project(id)` clause permits `NULL`, matching the business rule. |

### 2.2.4 F-003 — Task Editing Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-003-RQ-001 | The edit form opens prefilled with the stored values. | `GET /tasks/<id>/edit` returns 200 with heading "Edit task" and all five controls holding the stored task's values. | Must-Have · Low |
| F-003-RQ-002 | A valid submission replaces every editable column in one statement. | `POST /tasks/<id>` returns 302 to the detail page and flashes "Task updated."; the row shows the new title, description, assignee, status and deadline, and a later `updated_at`. | Must-Have · Medium |
| F-003-RQ-003 | A rejected submission re-renders at 200 and leaves the stored task unchanged. | `POST /tasks/<id>` with an empty title returns 200 with the submitted values, the field message, and the stored task still behind the heading; re-reading the row shows the previous values. | Must-Have · Medium |
| F-003-RQ-004 | An unknown id is a 404 on both the read and the write rule. | `GET /tasks/999/edit` and `POST /tasks/999` both return 404, and an id beyond SQLite's integer range also returns 404 rather than raising. | Must-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-003-RQ-001 | `task_id` path segment. | 200 with `tasks/form.html` and the stored values as `values`. | One `SELECT` through the shared task projection, which also supplies `assignee_name` and `comment_count`. |
| F-003-RQ-002 | As F-002-RQ-002, plus the path segment. | 302 to `tasks.detail`, flash `success`. | One `UPDATE` naming all five columns and `updated_at`, one commit, one read-back. |
| F-003-RQ-003 | As F-002-RQ-002, plus the path segment. | 200 with `values`, `errors` and the stored `task`. | Two reads (existence check, form render); no write. |
| F-003-RQ-004 | `task_id` path segment, any method. | 404 rendered by the handler in F-013. | `db.is_sqlite_integer` answers an unrepresentable id without a statement being prepared. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-003-RQ-001 | Creation and editing share one template; only heading, action, Cancel target and stored task differ. | Stored values are shown exactly as stored, not reformatted. | Values are rendered through the form's escaped attribute context only. |
| F-003-RQ-002 | An edit always writes the complete task, so no partial state exists. | An omitted `status` on an update writes `pending` explicitly, because SQLite applies a column default only on insert. | Every column is bound as a parameter in statement order. |
| F-003-RQ-003 | A rejected edit cannot downgrade the stored row. | The same parser and messages as creation apply. | Typed input survives the rejection, so the reviewer loses no work. |
| F-003-RQ-004 | The task is read before the method is examined, so the 404 precedes any parsing. | Out-of-range ids are treated exactly like missing ids. | No difference in response reveals whether a row exists beyond the 404 itself. |

### 2.2.5 F-004 — Task List and Filtering Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-004-RQ-001 | The list renders one row per matching task with six columns. | `GET /tasks` returns 200 with scoped column headers Title, Assignee, Status, Deadline, Comments, Actions; each title links to the detail page and each row offers an Edit link. | Must-Have · Medium |
| F-004-RQ-002 | The three filters combine with `AND`, and an empty value applies no clause. | `GET /tasks?status=pending&assignee=3` returns only rows matching both; `GET /tasks` and `GET /tasks?status=` return the same full list. | Must-Have · Medium |
| F-004-RQ-003 | Each deadline bucket selects exactly the documented predicate. | Overdue selects rows with a deadline before today whose status is not completed; Due today selects today's date; Due this week selects today through today + 6; No deadline selects rows with a null deadline. | Must-Have · High |
| F-004-RQ-004 | A value outside a control's set is a malformed request, not a silently ignored filter. | `GET /tasks?assignee=999&deadline=bogus` returns 400 whose description names both `assignee` and `deadline`. | Must-Have · Medium |
| F-004-RQ-005 | The result line and the two empty states are distinguishable. | With 12 tasks and one match the page reads "1 of 12 tasks matches these filters"; with no match but a populated board it shows "No tasks match these filters." and Clear filters; with an empty board it shows "No tasks yet." and Create task. | Should-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-004-RQ-001 | None, or `today` read once per request. | 200 with `tasks/list.html`. | One `SELECT` with a `LEFT JOIN member` and a correlated comment count; `ORDER BY t.id` keeps rows and the count line in agreement. |
| F-004-RQ-002 | `status`, `assignee`, `deadline` query parameters. | 200 with the filtered rows and each applied filter still selected. | One statement; only fixed clause fragments are concatenated, every value is bound. |
| F-004-RQ-003 | `deadline` query parameter. | 200 with the bucket's rows. | Each predicate is served by `idx_task_deadline`; the overdue predicate also tests `status` against `idx_task_status`. |
| F-004-RQ-004 | As F-004-RQ-002, with an out-of-set value. | 400 rendered by the 400 handler, description listing every rejected parameter. | No statement executed. |
| F-004-RQ-005 | None. | 200 with the result line and one of the two empty states. | One additional `COUNT(*)` through `metrics.total_task_count`; no dashboard buckets are computed. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-004-RQ-001 | Unassigned rows stay in the list with "Unassigned" rather than dropping out. | A row with no deadline reads "No deadline"; an unreadable stored deadline is stated as stored. | Every cell renders through autoescaping, including titles and assignee names. |
| F-004-RQ-002 | An unrecognised deadline value raises rather than widening the query to the full table. | Each filter value must belong to its control's published set. | No query string is ever echoed into the page unescaped. |
| F-004-RQ-003 | Finished work is never late, which is why the status test belongs to the bucket. | Buckets are computed against one reference day read per request. | The reference day comes from the server clock, never from the request. |
| F-004-RQ-004 | A malformed request is answered rather than repaired. | Member ids and buckets are checked before a statement is prepared. | The 400 description names parameters, never values, so it discloses nothing about stored data. |
| F-004-RQ-005 | The board total, not the presence of a filter, decides which empty state renders. | The noun counts the board and the verb counts the matches. | Empty states link only to application endpoints. |

### 2.2.6 F-005 — Task Status Workflow Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-005-RQ-001 | A status change stores the new value and confirms it by name. | `POST /tasks/<id>/status` returns 302 and flashes "Status updated to In progress." for `in_progress`; the stored row carries the new status and a later `updated_at`. | Must-Have · Medium |
| F-005-RQ-002 | All three statuses are reachable in both directions. | A completed task can be set back to pending or in progress, and a pending task to completed, from either the list or the detail page. | Must-Have · Low |
| F-005-RQ-003 | The redirect depends on the navigation hint the form posted. | With `origin=list` the response is 302 to the task list carrying the three carried filters; with a missing or unrecognised `origin` it is 302 to the task's detail page. | Must-Have · Medium |
| F-005-RQ-004 | The three checks run in a fixed order and no rejection writes. | An unknown id returns 404 whatever the body says; an out-of-set status returns 400 naming `status`; an invalid carried filter returns 400; the stored status is unchanged in every case. | Must-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-005-RQ-001 | `status` body field, `task_id` path segment. | 302, flash category `success`, message built from `STATUS_LABELS`. | One existence `SELECT`, one `UPDATE` of `status` and `updated_at`, one read-back. |
| F-005-RQ-002 | As F-005-RQ-001. | 302 as above. | No transition table exists: the closed set makes every pair legal, so no extra statement is needed. |
| F-005-RQ-003 | `origin` body or query field; `filter_status`, `filter_assignee`, `filter_deadline`. | 302 to the filtered list or to `tasks.detail`. | Carried filters are re-validated by the same parser as the list before the write. |
| F-005-RQ-004 | As F-005-RQ-001 and F-005-RQ-003. | 404 or 400 drawn from the handler pages. | `is_valid_status` decides without a query; the existence check uses the primary key. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-005-RQ-001 | Every transition is legal, so the workflow has no forbidden edges. | The value must be one of `TASK_STATUSES`; the schema re-checks it with a `CHECK` constraint. | The flash message quotes only the fixed label, never the submitted text. |
| F-005-RQ-002 | Reopening finished work is a supported action, not an anomaly. | The status select on both screens offers exactly the three values. | No actor identity is recorded, matching the product's absence of accounts. |
| F-005-RQ-003 | A list-origin action returns the reviewer to the page they acted on. | A `status` posted for the action can never become a `status` filter, because only the `filter_*` names are read. | Both redirect targets are built with `url_for`; no request value becomes a URL. |
| F-005-RQ-004 | Validation precedes the write, so a malformed request cannot change a row. | The carried filters must pass the list's own parser. | An out-of-set value is answered before it can reach a statement. |

### 2.2.7 F-006 — Task Assignment Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-006-RQ-001 | Assigning a member stores the id and renders the member's name on both views. | `POST /tasks/<id>/assign` with a stored member id returns 302 and flashes "Assignee updated."; the list row and the detail page both show that member's name. | Must-Have · Medium |
| F-006-RQ-002 | An empty value clears the assignment. | `POST /tasks/<id>/assign` with an empty `assignee_id` returns 302, flashes "Task unassigned.", stores `NULL`, and both views read "Unassigned". | Must-Have · Low |
| F-006-RQ-003 | A value that names no member is a malformed request. | A non-digit value, an unknown id and an id beyond SQLite's range each return 400 whose description begins `assignee_id:`; nothing is written. | Must-Have · Medium |
| F-006-RQ-004 | The assignee is also settable while creating or editing a task. | `POST /tasks` and `POST /tasks/<id>` with a valid `assignee_id` store it; with an empty value they clear it; with a value naming no member they re-render at 200 with "Select a team member from the list." | Must-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-006-RQ-001 | `assignee_id` body field, `task_id` path segment. | 302 to the list or the detail page, flash `success`. | One existence `SELECT`, one `UPDATE` of `assignee_id` and `updated_at`, one read-back joined to `member`. |
| F-006-RQ-002 | `assignee_id` submitted empty. | As F-006-RQ-001, with the unassignment message. | The same statement binds `NULL`, so clearing needs no second statement. |
| F-006-RQ-003 | As F-006-RQ-001. | 400 from the handler. | `resolve_member_id` rejects a non-digit run before a statement is prepared. |
| F-006-RQ-004 | `assignee_id` on the task form. | 302 on acceptance, or 200 with the field message. | `members.get_member` answers the existence check with one primary-key lookup. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-006-RQ-001 | One task has at most one assignee; there is no multi-assignment. | The id must name a stored member. | `REFERENCES member(id)` makes an orphan assignment unrepresentable. |
| F-006-RQ-002 | Clearing is an explicit, confirmed outcome with its own message. | The empty string is the only value that is not a member id. | The cleared state is `NULL`, never a placeholder member row. |
| F-006-RQ-003 | Every member control accepts exactly the same spellings. | ASCII digits only, at most 19 significant digits, leading zeros insignifiant. | The 400 description quotes the parameter name, not the submitted value. |
| F-006-RQ-004 | The form path and the quick action share one resolution rule. | The same `MSG_SELECT_TEAM_MEMBER` sentence describes the same mistake on all three controls. | No submitted id reaches SQL text. |

### 2.2.8 F-007 — Deadline Tracking Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-007-RQ-001 | The deadline is optional and stored only in ISO-8601 form. | A blank deadline stores `NULL` and both views read "No deadline"; a stored value matches `YYYY-MM-DD` and passes the schema's `GLOB` check. | Must-Have · Low |
| F-007-RQ-002 | A deadline may not precede the project start date. | A deadline before the project start returns 200 with "Deadline cannot be earlier than the project start date."; a deadline equal to the start date and a deadline after the project end date are both accepted. | Must-Have · Medium |
| F-007-RQ-003 | The indicator states the same deadline the same way on every screen. | The list row and the detail page render the identical string: "&lt;date&gt; · Overdue", "&lt;date&gt; · Due today" or "&lt;date&gt; · Due in N days"; a completed task renders the date alone; an unreadable stored value is rendered as stored. | Must-Have · Medium |
| F-007-RQ-004 | One reference day governs both the bucket and the indicator. | A row selected by the Due today filter never renders "Overdue" in the same response, and the reference day is read once per request. | Should-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-007-RQ-001 | `deadline` on the task form. | Stored `NULL` or ISO text; rendered "No deadline" when absent. | Column `CHECK` permits `NULL` or the date shape; `idx_task_deadline` serves the bucket predicates. |
| F-007-RQ-002 | `deadline` plus the stored project start date. | 200 with the field message, or 302 when accepted. | The project row is read once per accepted submission; the comparison is between ISO strings, so text ordering is date ordering. |
| F-007-RQ-003 | Stored `deadline` and `status`. | Rendered text; the element carries a `deadline--overdue`, `deadline--today` or `deadline--soon` class when a state applies. | Formatting runs in Python over the parsed date; no per-row query is issued. |
| F-007-RQ-004 | `today` passed from the view to `list_tasks`. | 200 with mutually consistent filter and indicator. | One reading of the day, cached on `flask.g` for the request. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-007-RQ-001 | No deadline is a normal state, not a missing value to be filled. | The strict `YYYY-MM-DD` shape check rejects the basic `YYYYMMDD` form and ISO week dates that `date.fromisoformat` would accept. | The stored value is never interpolated into SQL or markup as text. |
| F-007-RQ-002 | The end date describes the project and does not limit a task. | With no project row there is no lower bound to apply. | A malformed project start date disables the rule rather than misapplying it. |
| F-007-RQ-003 | Finished work is never late: `completed` suppresses every relative word. | An unknown status falls back to stating the stored value rather than blanking the cell. | The middle-dot separator is a module constant, so no template writes its own. |
| F-007-RQ-004 | The bucket and the word must never describe different days. | Both read the same cached reference day. | The day comes from the server, never from a request parameter. |

### 2.2.9 F-008 — Task Commenting Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-008-RQ-001 | A valid comment is stored and attributed to the named member. | `POST /tasks/<id>/comments` returns 302 to the detail page and flashes "Comment added."; exactly one `comment` row is added with the stored body and the resolved `author_id`. | Must-Have · Medium |
| F-008-RQ-002 | The conversation reads oldest first with author and timestamp. | The detail page lists the task's comments in `created_at` order with the id as tie-break, each naming its author; a task with none shows "No comments yet." | Must-Have · Medium |
| F-008-RQ-003 | A rejected comment re-renders at 200 and writes nothing. | An empty author and an empty body return 200 with `author_id-error` and `body-error`, keep the typed body, and add no row; a 1001-character body returns "Comments are limited to 1000 characters." | Must-Have · Medium |
| F-008-RQ-004 | A comment on an unknown task is a 404, and the list count tracks the thread. | `POST /tasks/999/comments` returns 404; after one accepted comment the task list's Comments cell for that task reads one higher. | Should-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-008-RQ-001 | `author_id`, `body` (1–1000), `task_id` path segment. | 302 to `tasks.detail`, flash `success`. | One existence `SELECT`, one `INSERT`, one read-back joined to `member`. |
| F-008-RQ-002 | `task_id` path segment. | 200 with `tasks/detail.html`. | One `SELECT` ordered in SQL by `created_at, id`; served by `idx_comment_task`. |
| F-008-RQ-003 | As F-008-RQ-001. | 200 with the conversation, the submitted values and the parser's messages. | No statement executed beyond the task existence check. |
| F-008-RQ-004 | `task_id` path segment. | 404, or a list cell one higher. | The list's comment count is a correlated subquery on `comment(task_id)`, so no per-row query is issued. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-008-RQ-001 | An author is required, because the product has no accounts and an unattributed comment has no author at all. | The author must name a stored member; the body is trimmed and bounded. | `REFERENCES member(id)` and `REFERENCES task(id)` make an orphan comment unrepresentable. |
| F-008-RQ-002 | The conversation order is expressed in SQL so two comments in the same second stay ordered. | No sorting or counting happens in the template. | Every body is autoescaped, so a comment containing markup renders as text. |
| F-008-RQ-003 | The typed body survives the rejection. | Both fields are validated on both paths, so `values` is always complete. | The rejection is a rendered page; no exception text reaches the reviewer. |
| F-008-RQ-004 | An unknown task is answered before the body is parsed. | The existence probe runs before the insert, so no foreign-key error is raised. | The probe reveals only the 404 the route already returns. |

### 2.2.10 F-009 — Dashboard Metrics Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-009-RQ-001 | The dashboard reports four counts and nothing else. | `GET /` returns 200 with cards labelled Total tasks, Completed, Pending and In progress; on the seeded dataset they read 12, 3, 5 and 4. | Must-Have · Medium |
| F-009-RQ-002 | The total always equals the sum of the three status buckets. | On any dataset, `total == completed + pending + in_progress`; a status with no rows reports `0` rather than being omitted. | Must-Have · Medium |
| F-009-RQ-003 | Each card links into the rows that compose it, and counts are never stale. | Total tasks links to `/tasks`; the other three link to `/tasks?status=<value>`; creating a task moves Total and Pending on the next load, and a status change moves exactly two cards. | Should-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-009-RQ-001 | None (GET). | 200 with `dashboard.html` and a four-key mapping. | One grouped aggregate plus one `COUNT(*)` inside a single deferred transaction. |
| F-009-RQ-002 | None. | 200 with all four keys present as integers. | Keys are seeded at `0` and filled by iterating `TASK_STATUSES`, so an out-of-set status cannot enter the mapping. |
| F-009-RQ-003 | None. | 200 with four links and the create-task control when the board is populated. | No stored counter and no cache: the counts are recomputed on every render. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-009-RQ-001 | The dashboard is derived data, so no code path can leave a stale figure on screen. | A failed render rolls the read transaction back rather than leaving it open. | An empty board renders zeros, not an error. |
| F-009-RQ-002 | The closed status set is what makes the identity hold. | The grouped aggregate counts only rows whose status is in the schema's `CHECK` set. | No row content is displayed, so no user text reaches the page. |
| F-009-RQ-003 | Every number is an entry point into the triage loop. | The status filter values used by the links are the same ones the filter parser accepts. | Both statements run in one snapshot, so a concurrent commit cannot produce a total one larger than its own buckets. |

### 2.2.11 F-010 — Team Member Directory Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-010-RQ-001 | Members are read in one stable order, and never written by the application. | `list_members()` returns every row ordered by `name, id`; no route, service or command inserts, updates or deletes a member; the five rows come from the sample dataset. | Must-Have · Low |
| F-010-RQ-002 | An id that names no member resolves to `None` without raising. | `get_member(None)`, an unknown id and an id outside SQLite's range each return `None`, and the first two spend no statement. | Must-Have · Low |
| F-010-RQ-003 | Every member control accepts exactly the same id spellings. | The assignee field, the assignee filter, the comment author and the assign quick action all accept an ASCII digit run of at most 19 significant digits and all reject everything else. | Must-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-010-RQ-001 | None. | A list of `Member` objects, empty when the table is empty. | One `SELECT`; `name, id` ordering makes every generated select identical on every render. |
| F-010-RQ-002 | `member_id` (int or `None`). | A `Member` or `None`. | The `None` and out-of-range cases are answered in Python, before a statement is prepared. |
| F-010-RQ-003 | Submitted member text from four controls. | A resolved id, or the control's refusal message. | One primary-key lookup at most, shared by all four paths through `validation._resolve_member`. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-010-RQ-001 | There is no member administration: members arrive with the sample data. | `name` and `role` are bounded to 1–80 characters by the schema, since no form posts them; `email` is `UNIQUE`. | No member field is user-editable, so there is no injection surface through member data. |
| F-010-RQ-002 | A missing member is a value, not an error, at this layer. | Out-of-range ids are answered exactly like missing ones. | The caller decides whether the miss becomes a field message or a 400. |
| F-010-RQ-003 | One rule, four controls: they cannot disagree about who exists. | Leading zeros are insignificant; a run of zeros alone is id zero. | Ids are never interpolated into SQL. |

### 2.2.12 F-011 — Sample Data Seeding and Schema Bootstrap Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-011-RQ-001 | Start-up applies the schema only when it is missing. | A fresh database path serves `/`, `/tasks` and `/project` with 200 and empty states without any command; a second start-up applies nothing and logs nothing about the schema. | Must-Have · Medium |
| F-011-RQ-002 | `init-db` drops and recreates the schema, and is safe to run twice. | Running `flask --app app init-db` twice leaves the same four tables and four indexes, and prints "Initialized the database." each time. | Must-Have · Low |
| F-011-RQ-003 | `seed-db` loads the documented dataset and is idempotent. | The command prints "Seeded 1 project, 5 members, 12 tasks, 8 comments."; two consecutive runs leave the same `COUNT(*)` and `MAX(id)` per table. | Should-Have · Medium |
| F-011-RQ-004 | The sample data exercises every vocabulary the interface offers. | The dataset covers all three statuses, at least one unassigned task, at least one task without a deadline, and at least one task in each of the four deadline buckets on any run date. | Should-Have · Medium |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-011-RQ-001 | The resolved `DATABASE` path. | `create_app` returns a ready application; an applied schema logs one INFO record. | One `sqlite_master` lookup per start-up; the DDL is executed only when the `task` table is absent. |
| F-011-RQ-002 | None. | CLI output "Initialized the database." | `executescript` of `app/schema.sql`, which carries its own child-first drops. |
| F-011-RQ-003 | None. | CLI summary line from `seed.seed_database`. | One connection and one transaction; dates are day offsets from the run date, so buckets stay populated. |
| F-011-RQ-004 | None. | Rows inspectable through the application. | Seed values are bound as parameters; the loader imports nothing from Flask or `app`. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-011-RQ-001 | A corrupt database is rebuilt by `seed-db`; nothing is repaired silently at start-up. | A file that is not SQLite raises the single-line configuration error instead of a traceback. | Nothing is deleted on the operator's behalf beyond the database's own folder. |
| F-011-RQ-002 | The DDL has one home; no second drop path exists in Python. | The schema is executable twice with foreign keys on. | The schema file is read from the installed package, not from the working directory. |
| F-011-RQ-003 | Seeding replaces the dataset rather than appending to it. | The summary line counts what was written, not what was requested. | The loader refuses a missing `seed.py` with a message naming the fix. |
| F-011-RQ-004 | The dataset must make every documented filter and status screen meaningful. | Every member referenced by a task or comment exists; no comment is orphaned. | Sample emails use the reserved `example.com` domain. |

### 2.2.13 F-012 — Runtime Configuration Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-012-RQ-001 | The defaults are documented, complete and overridable. | `config_mapping()` returns exactly five keys; both environment variables are read; an empty variable counts as unset; a key in `test_config` outranks both; each call returns a fresh dict. | Must-Have · Low |
| F-012-RQ-002 | The database path is absolute and independent of the working directory. | A relative `DATABASE` resolves against the repository root; an absolute one is used as given; the same value resolves identically after `chdir`. | Must-Have · Medium |
| F-012-RQ-003 | An unusable database is reported as one line naming the setting, the path and the fix. | A path whose parent is a regular file, a path that is a directory, and a file that is not SQLite each raise a `ClickException` with a one-line message that mentions `DATABASE`, the resolved path and `flask --app app seed-db`; the corrupt file is left byte-identical. | Must-Have · Medium |
| F-012-RQ-004 | Start-up logging separates the event from the path. | The INFO record names the event and no filesystem path; the resolved path appears only in a DEBUG record; a caller-chosen DEBUG level is left unchanged. | Should-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-012-RQ-001 | `DATABASE`, `SECRET_KEY` environment variables; optional `test_config` mapping. | A five-key mapping: `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE` (`Lax`), `SESSION_COOKIE_HTTPONLY` (`True`), `TESTING` (`False`). | No filesystem access; imports only `os`, so no import cycle can form. |
| F-012-RQ-002 | The configured path and `repository_root`. | An absolute path string stored in `app.config["DATABASE"]`. | No directory is created and no file is touched by the resolver itself. |
| F-012-RQ-003 | The resolved path plus the `OSError` or `sqlite3.Error` that failed. | `click.ClickException`; the CLI exits with status 1. | The folder is created with `exist_ok=True`; nothing is retried or repaired. |
| F-012-RQ-004 | None. | Two log records at start-up. | The logger is raised from `NOTSET` to `INFO` only when the caller chose no level. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-012-RQ-001 | Configuration is two environment variables plus defaults; there is no configuration file to author. | An empty string is treated as unset rather than as a path. | `SECRET_KEY` falls back to a visibly fake development key, never to a committed real secret. |
| F-012-RQ-002 | Paths resolve against the repository root, which is what the documented commands and `.gitignore` point at. | `~` is not expanded, because nothing in the product implies home-directory expansion. | An absolute `DATABASE` is honoured exactly, so a test never touches the production file. |
| F-012-RQ-003 | A misconfiguration is an operator error with one readable cause. | The library's own reason is quoted inside the message. | The original exception is chained for a debugger but not printed. |
| F-012-RQ-004 | Logs carry no filesystem path at INFO. | The DEBUG record is emitted only when the effective level allows it. | Session cookie is `HttpOnly` with `SameSite=Lax` by default. |

### 2.2.14 F-013 — Error Handling Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-013-RQ-001 | A malformed request value renders the in-shell 400 page naming the parameter. | `GET /tasks?status=bogus` and `POST /tasks/1/status` with an out-of-set status each return 400, and the page body contains the parameter name. | Must-Have · Low |
| F-013-RQ-002 | An unknown task id renders the in-shell 404 page. | `GET /tasks/999` and `GET /tasks/999/edit` return 404 with a link back to the dashboard and a link to the task list. | Must-Have · Low |
| F-013-RQ-003 | A read of a write-only task action lands on the task page it belongs to. | `GET /tasks/<id>/status`, `/assign` and `/comments` each return 302 to `/tasks/<id>`; any other method mismatch keeps the default 405. | Should-Have · Medium |
| F-013-RQ-004 | A malformed data-entry submission is a re-render, not an error page. | A rejected project, task or comment post returns 200 with its own form, the submitted values and the field messages. | Must-Have · Medium |
| F-013-RQ-005 | An unexpected failure renders the in-shell 500 page. | A handler that raises returns 500 with the application's page rather than a traceback when `TESTING` is off. | Should-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-013-RQ-001 | `abort(400, description=...)` from a view. | 400 with `errors/400.html`; description lists every rejected parameter joined by `; `. | No statement executed for a rejected filter or quick action. |
| F-013-RQ-002 | `abort(404)` after a service returns `None`. | 404 with `errors/404.html`. | One failed primary-key lookup at most. |
| F-013-RQ-003 | The request path and method. | 302 to `tasks.detail`, or the default 405 response. | The path is matched against the application's own URL map as a `POST`; no request text becomes a URL. |
| F-013-RQ-004 | The submitted form mapping. | 200 with the form template, `values` and `errors`. | The parser returns before any service call. |
| F-013-RQ-005 | Any unhandled exception. | 500 with `errors/500.html`. | Handlers are registered on the application object, so they also catch failures raised before a blueprint is chosen. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-013-RQ-001 | A malformed filter is answered, never silently dropped. | The description names parameters only, never the submitted values. | No value is echoed into the page. |
| F-013-RQ-002 | A miss is decided by the view, not the data layer. | An id outside SQLite's range is treated exactly like a missing id. | The response distinguishes nothing beyond existence. |
| F-013-RQ-003 | A bookmark or cancelled resubmission must stay inside the application shell. | Only `GET` and `HEAD` are redirected; every other mismatch keeps the 405. | The redirect target is built with `url_for`, so there is no open-redirect surface. |
| F-013-RQ-004 | The address bar keeps the path that was posted to. | Field messages are the parser's own sentences, quoted by the tests. | Typed input survives, so a rejection never discards work. |
| F-013-RQ-005 | An unexpected failure is never a traceback in the browser. | With `TESTING` on, Flask's own propagation is left intact for the suite. | The page exposes no stack trace, path or query. |

### 2.2.15 F-014 — Presentation Requirements

| Requirement ID | Description | Acceptance criteria | Priority · Complexity |
|---|---|---|---|
| F-014-RQ-001 | Every page renders inside one shell with one navigation. | Each screen returns 200 with the `Dashboard | Tasks | Project` navigation, a flash region, a 1080 px content column and the footer sentence; exactly one link carries `aria-current="page"` and it matches the current screen. | Must-Have · Medium |
| F-014-RQ-002 | Dates, statuses and deadlines are formatted by one module. | A stored `2026-10-26` renders "26 Oct 2026"; a timestamp renders "26 Oct 2026, 14:03"; a status renders Pending, In progress or Completed; an unusable value renders an empty string instead of raising. | Must-Have · Medium |
| F-014-RQ-003 | No template restates a vocabulary or a bound. | Status options iterate the `TASK_STATUSES` global, deadline options iterate `DEADLINE_FILTER_LABELS`, and every `maxlength` reads `FIELD_LIMITS`. | Should-Have · Medium |
| F-014-RQ-004 | The client tier carries no script, no inline style and no escaping bypass. | No template contains `<script>`, an inline `style` attribute or a `|safe` filter; a stored title or comment body containing markup renders as text. | Must-Have · Low |

| Requirement ID | Input parameters | Output / response | Performance and data requirements |
|---|---|---|---|
| F-014-RQ-001 | The rendered endpoint name. | 200 with `base.html` extended; one stylesheet requested. | One static asset (`app/static/css/app.css`, 898 lines, 56 custom properties, one 640 px breakpoint). |
| F-014-RQ-002 | A stored date, timestamp, status or deadline. | A formatted string, or `""` for a value that cannot be formatted. | Four filters and two globals registered by `templating.init_app`; no per-value query. |
| F-014-RQ-003 | The Jinja globals published by `create_app`. | Markup whose option sets and bounds match the Python vocabularies. | Globals are bound once at factory time, so no render reads configuration again. |
| F-014-RQ-004 | The rendered context. | HTML with escaped text. | Jinja2 autoescaping applies to every `.html` template; no asset is loaded from a third party. |

| Requirement ID | Business rules | Data validation | Security and compliance |
|---|---|---|---|
| F-014-RQ-001 | One `<h1>` per page; heading levels never skip. | Empty states use `<h3>` on the dashboard and `<h2>` elsewhere, keeping the outline valid. | The shell's links are built from the URL map bound to a fixed server name, so a page renders even for a request whose `Host` header Flask cannot encode. |
| F-014-RQ-002 | Presentation has one home, so the badge, the deadline column and the filter cannot drift. | `status_label` states an unknown status as its stored text rather than blanking the cell. | No filter is marked safe; escaping is never bypassed. |
| F-014-RQ-003 | A vocabulary change propagates to the interface without a template edit. | The published sets are the same objects the parsers and services use. | Templates receive no raw `sqlite3.Row`, only the frozen dataclasses of `app.models`. |
| F-014-RQ-004 | The application ships no JavaScript, so every write is a form submit. | Forms carry `novalidate` so the parser's sentences, not browser bubbles, reach the reviewer. | Session cookie is `HttpOnly` and `SameSite=Lax`; the only stored user text (project name, description, titles, comments) is always escaped on output. |



## 2.3 Feature Relationships

The dependency relationships below are read from the import graph and the call sites, not inferred from feature names: `app/services/tasks.py` imports `app.services.projects`, `app/validation.py` imports `app.services.members`, and the three blueprints import the five service modules. The layering is strict — no service imports a blueprint, `app/validation.py` imports no Flask object, and `app/config.py` imports nothing from the package — so every edge below runs from a lower layer to a higher one, with the single deliberate exception in 2.3.1.

### 2.3.1 Feature Dependency Map

```mermaid
flowchart TD
  subgraph Platform
    F012["F-012 Runtime Configuration"]
    F013["F-013 Error Handling and HTTP Semantics"]
  end
  subgraph DataManagement
    F011["F-011 Seeding and Schema Bootstrap"]
  end
  subgraph ProjectAndTeam
    F001["F-001 Single Project Record"]
    F010["F-010 Team Member Directory"]
  end
  subgraph TaskWorkflows
    F002["F-002 Task Creation"]
    F003["F-003 Task Editing"]
    F004["F-004 Task List and Filtering"]
    F005["F-005 Task Status Workflow"]
    F006["F-006 Task Assignment"]
    F007["F-007 Deadline Tracking"]
    F008["F-008 Task Commenting"]
  end
  subgraph ReportingAndUI
    F009["F-009 Dashboard Metrics"]
    F014["F-014 Presentation Shell"]
  end
  F012 --> F011
  F012 --> F014
  F011 --> F001
  F011 --> F010
  F011 --> F002
  F001 --> F002
  F001 --> F009
  F010 --> F002
  F010 --> F004
  F010 --> F006
  F010 --> F008
  F002 --> F003
  F002 --> F004
  F002 --> F005
  F002 --> F006
  F002 --> F008
  F003 --> F007
  F004 --> F005
  F005 --> F004
  F005 --> F007
  F005 --> F009
  F007 --> F004
  F008 --> F004
  F014 --> F004
  F014 --> F009
  F014 --> F013
```

The graph is acyclic except for one intentional cycle: **F-004 ⇄ F-005**. Each task list row carries a status form that posts to F-005 (`app/templates/partials/_task_table.html`), and a list-origin status change returns the reviewer to the same filtered list (`app/blueprints/tasks.py::_redirect_after_quick_action`). Neither feature can be delivered without the other's surface, so the cycle is a design fact rather than a defect. Every cross-feature call travels through the service and parser layers, so the cycle exists in the user-visible navigation only.

| Feature | Prerequisite features (direct edges only) |
|---|---|
| F-001 | F-012 (resolved database), F-011 (`project` table) |
| F-002 | F-011, F-012, F-010 (assignee options), F-001 (deadline lower bound) |
| F-003 | F-002 (a task must exist), F-010, F-001 |
| F-004 | F-002 (rows), F-005 (per-row action), F-007 and F-008 (two displayed columns), F-010 (assignee filter options) |
| F-005 | F-002 (a task must exist), F-004 (list-origin redirect and carried filters) |
| F-006 | F-002, F-010 (the members an assignment may name), F-004 (list-origin redirect) |
| F-007 | F-002 and F-003 (the carrier field), F-001 (project start bound), F-005 (completed suppression) |
| F-008 | F-002, F-010 (author options) |
| F-009 | F-002 (rows to count), F-005 (status vocabulary), F-001 (project panel) |
| F-010 | F-011 (the table and its seeded rows), F-012 |
| F-011 | F-012 (the database path it writes) |
| F-012 | None — it is the first layer the factory reads |
| F-013 | F-014 (the shell its pages extend), F-004 / F-005 / F-006 (the values it rejects) |
| F-014 | F-012 (the application object the filters and globals are registered on) |

### 2.3.2 Integration Points

| Producer → Consumer | Mechanism | Enforcing source |
|---|---|---|
| Browser → all write features | Plain HTML form `POST` with `novalidate`; no script, fetch or JSON anywhere | `app/templates/tasks/form.html`, `app/templates/project.html`, `app/templates/tasks/detail.html` |
| F-004 / F-005 / F-006 → F-005 / F-006 (return path) | Hidden `origin=list` plus `filter_status`, `filter_assignee`, `filter_deadline`, re-validated before the write and rebuilt with `url_for` | `app/blueprints/tasks.py::_carried_filters`, `_list_url`, `_redirect_after_quick_action` |
| F-002 / F-003 → F-001 | The stored project start date is passed as the deadline lower bound argument | `app/blueprints/tasks.py` calling `validation.parse_task_form(request.form, projects.get_project())` |
| F-009 → F-004 | Each metric card links to the task list with a `status` query argument | `app/templates/dashboard.html` |
| F-004 → F-009 | Both read the one `total_task_count()` statement, so the list result line and the dashboard total cannot drift | `app/services/metrics.py` |
| F-011 → every feature | Schema bootstrap at start-up and the two CLI commands write through the one connection factory | `app/db.py::ensure_schema`, `init_db`, `init_db_command`, `seed_db_command` |
| F-012 → every feature | `current_app.config["DATABASE"]` read only inside `db.get_db()` | `app/db.py`, `app/config.py` |
| F-013 → F-014 | Error handlers render templates that extend the shell and use the `app_path` global | `app/__init__.py`, `app/templates/errors/400.html`, `404.html`, `500.html` |
| Server clock → F-004 / F-007 | One `reference_day()` reading per request, cached on `flask.g` | `app/templating.py::reference_day`, `app/blueprints/tasks.py::task_list` |
| CLI → F-011 | `seed-db` imports `seed.seed_database` and calls it with the configured path | `app/db.py::seed_db_command`, `seed.py` |

### 2.3.3 Shared Components

| Component | Used by | Why it is shared |
|---|---|---|
| `app/templates/tasks/form.html` + `tasks._render_task_form` | F-002, F-003 | Both forms are the same five fields; only heading, action, Cancel target and stored-task display differ |
| `app/templates/partials/_field_errors.html` | F-001, F-002, F-003, F-008 | `error_summary` and `field_error` are the only renderers of a parser message, so a message's markup and id (`<field>-error`) are declared once |
| `app/templates/partials/_task_table.html` | F-004, F-005 | The row is where the list and the status action meet: the row owns the status form and the three carried filters |
| `app/templates/partials/_filter_bar.html` | F-004 | The three selects and the two buttons are the only source of filter parameters the parser accepts |
| `app/services/tasks.py` `_TASK_SELECT` | F-003, F-004, F-005, F-006, F-007 | One projection joins the assignee name and counts comments, so the list, the detail read and every post-write read-back return the same row shape |
| `app/validation.resolve_member_id` / `_resolve_member` | F-002, F-003, F-004, F-006, F-008 | One existence rule for the four member controls, so they cannot disagree about who is on the team |
| `app/models.py` vocabularies | F-004, F-005, F-007, F-009, F-014 | `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS` are the single declaration behind every badge, filter and count |
| `app/templating.py` filters and globals | F-001, F-004, F-007, F-008, F-013, F-014 | Dates, statuses, deadline wording and shell links have one implementation each |
| `app/static/css/app.css` | every screen and error page | The only stylesheet; 56 custom properties are the only visual values |
| `app/schema.sql` | F-001, F-005, F-006, F-007, F-008, F-010, F-011 | The DDL is the only place the single-project rule, the closed status set and the foreign keys are declared |

### 2.3.4 Common Services

| Service function | Callers | Contract |
|---|---|---|
| `db.get_db()` | all five service modules and `seed`'s CLI command | One connection per application context, cached on `flask.g`, row factory `sqlite3.Row`, `PRAGMA foreign_keys=ON`, WAL, 30 s busy timeout |
| `projects.get_project()` | F-001, F-002, F-003, F-009 | `Project` or `None` before the first save; its `None` is what drives every "No project details yet." state and a `NULL` `task.project_id` |
| `members.list_members()` | F-002, F-003, F-004, F-008 | Every member ordered by `name, id`, so generated selects are stable across renders |
| `members.get_member()` | F-002, F-003, F-004, F-006, F-008 through the validation layer | `Member` or `None`; `None` and out-of-range ids are answered without a statement |
| `tasks.get_task()` | F-003, F-005, F-006, F-008 | `Task` or `None`; the `None` is the entire mechanism by which a route reaches its 404 |
| `tasks.list_tasks()` | F-004, F-007 | Filtered `Task` list ordered by `id`; raises `ValueError` for an unknown deadline bucket rather than widening the query |
| `tasks.create_task()` / `update_task()` / `set_status()` / `set_assignee()` | F-002, F-003, F-005, F-006 | One statement each, committed, then the row re-read so the caller receives stored timestamps and joined columns |
| `comments.list_comments()` / `add_comment()` | F-008, F-004 (count) | Oldest-first list with author names; `None` for an unknown task instead of a foreign-key error |
| `metrics.dashboard_metrics()` / `total_task_count()` | F-009, F-004 | Four counts from one snapshot; `total_task_count()` is the same statement the dashboard's `total` uses |
| `validation.parse_*` (five parsers) | F-001, F-002, F-003, F-004, F-005, F-006, F-008 | `(values, errors)` with both halves always populated; no Flask import, so each is unit-testable with a plain mapping |
| `templating.reference_day()` | F-004, F-007 | Today, read once per request and cached on `flask.g` |



## 2.4 Implementation Considerations

### 2.4.1 Cross-Cutting Constraints and Assumptions

| Constraint | Where it is fixed |
|---|---|
| One Flask 3.1.3 process over one SQLite file through the standard-library `sqlite3`; no second datastore, no cache, no job runner. | `requirements.txt`, `app/db.py` |
| No authentication, authorization or user identity: the session cookie carries flash messages only. | `app/config.py` (cookie flags), absence of any login module |
| No client-side JavaScript, no preprocessor, no bundler and no build step: every write is a form submit. | `app/templates/`, `app/static/css/app.css` |
| The schema is created, not migrated. `init-db` and `seed-db` drop and recreate; an existing file from an older schema has no upgrade path. | `app/schema.sql` (child-first `DROP TABLE IF EXISTS`) |
| CPython 3.12 or newer, Jinja2 3.1.6 autoescaping, SQLite 3.45.1 in WAL mode on every connection. | `pyproject.toml`, `requirements.txt`, `app/db.py` |
| The test suite gates on 85% branch coverage of `app`, measured with two-decimal precision. | `pyproject.toml` `[tool.coverage.report]` |
| No CI configuration, no container image, no WSGI server and no lockfile beyond the pip pins. | repository root; `requirements.txt` |

| Assumption | Consequence if it fails |
|---|---|
| A-1. One trusted operator on a local machine, so concurrency is limited to a seed run or a second tool holding the file. | The 30 s busy timeout and WAL absorb the documented case; sustained multi-writer load is outside the design. |
| A-2. One project per database file; a second project is a second instance. | `CHECK (id = 1)` rejects a second row outright rather than storing it. |
| A-3. The process clock is authoritative for all deadline buckets, and the reviewer's machine shares its date. | A reviewer in another time zone sees "Due today" measured against the server's date; no conversion exists. |
| A-4. Team members arrive only through the sample dataset. | On a database seeded with members absent, every assignee and author select offers no options, so assignment and commenting cannot be completed. |
| A-5. The interface is English-only. | Month names come from a fixed `MONTHS` tuple, so a host locale change does not alter rendered dates — and no translation layer exists. |
| A-6. The browser supports `<input type="date">` and renders a date field's value only for a full ISO date. | The form withholds the value and echoes the submitted text beside the field, so no entry is lost, but correction needs retyping. |
| A-7. The development server is the run command (`flask --app app run`). | Any production WSGI server must be supplied by the operator; nothing in the repository configures one. |

### 2.4.2 Per-Feature Implementation Considerations

| Feature | Technical constraints | Performance and scalability | Security and maintenance |
|---|---|---|---|
| F-001 Single Project Record | One row enforced by `CHECK (id = 1)`; the upsert is the only write path; `created_at` excluded from the conflict clause. | One statement plus one read-back per save; the record is read once per dashboard and once per task submission. | Name and description are user text and always escaped; changing the row's shape requires a schema edit because no migration exists. |
| F-002 Task Creation | `project_id` is the service's decision; the deadline rule is skipped while no project exists. | Service's one existence read, one `INSERT`, one read-back; every field bound as a parameter. | A posted NUL is stripped so the stored string matches the measured one; `title` capped at 200 in both layers. |
| F-003 Task Editing | A full-column `UPDATE`; an omitted status writes `pending` because SQLite applies defaults only on insert. | Same statement count as creation; the task is read twice on a rejected post. | Rejections re-render with the stored row intact, so a failed edit cannot corrupt data; the shared projection prevents two different reads of one task. |
| F-004 Task List and Filtering | Clause text is static and assembled from fixed fragments; an unknown deadline bucket raises rather than widening the query. | One `SELECT` with a per-row correlated comment count plus one `COUNT(*)`; the four indexes serve the three predicates. | No pagination: the whole table is rendered, so a very large board is a rendering cost rather than a query cost. Filter values are validated before a statement is prepared. |
| F-005 Task Status Workflow | Three-value closed set with no transition table; checks run 404 → status → carried filters → write. | One existence read, one `UPDATE`, one read-back; `is_valid_status` decides without a query. | The flash quotes the fixed label, never submitted text; the schema re-checks the value with a `CHECK`. |
| F-006 Task Assignment | `NULL` clears the assignment, so there is no second statement and no placeholder member. | One existence read, one `UPDATE`, one joined read-back. | Every member control shares one resolution rule; `REFERENCES member(id)` makes an orphan unrepresentable. |
| F-007 Deadline Tracking | Deadlines are ISO text compared as text; the week window is seven inclusive days (`SOON_WINDOW_DAYS = 6`). | Bucket predicates use `idx_task_deadline`; the indicator costs no query because the value is already in the row. | An unreadable stored deadline is displayed as stored rather than blanked; the reference day is server-side only. |
| F-008 Task Commenting | Existence probe before insert; conversation order expressed in SQL with an id tie-break. | One probe, one `INSERT`, one read-back; the thread read is served by `idx_comment_task`; the list count is a correlated subquery, not a second query. | Bodies are escaped on output; `ON DELETE CASCADE` keeps no comment alive after its task, though no deletion path exists in the application. |
| F-009 Dashboard Metrics | Two statements inside one `BEGIN DEFERRED` transaction; rollback rather than commit on the read path. | One grouped aggregate plus one `COUNT(*)` per render, recomputed every load; no counter to maintain, no backfill to write. | No row content is rendered, so no user text reaches the page; the closed status set keeps the identity `total = sum(buckets)` true. |
| F-010 Team Member Directory | Read-only surface; `name`/`role` bounds live only in the schema because no form posts them. | One `SELECT` per render, ordered in SQL; the existence check is a primary-key lookup. | Adding a member requires a database write outside the application — there is no UI, CLI or service for it. |
| F-011 Seeding and Bootstrap | Schema executes its own drops, so it is idempotent and destructive by design. | `executescript` of a 90-line DDL; the seed writes 1 project, 5 members, 12 tasks and 8 comments in one transaction. | `init-db` and `seed-db` destroy existing data with no confirmation prompt; both are documented commands, not guarded ones. |
| F-012 Configuration | Two environment variables, five config keys, path resolved against the repository root rather than `instance_path`. | Resolution is pure string work; one `makedirs` and one `sqlite_master` lookup per start-up. | `SECRET_KEY` falls back to a visibly fake development key, so a deployment must set its own; configuration errors print one line with no traceback. |
| F-013 Error Handling | Handlers registered on the app so they also catch URL-building failures; the 405 handler matches against the app's own URL map. | Error paths execute no statement beyond the failed lookup. | Error pages disclose no path, query or trace; only `GET`/`HEAD` of the three write-only actions is redirected, so the 405 contract is preserved elsewhere. |
| F-014 Presentation | Single stylesheet, 56 custom properties, one 640 px breakpoint; the shell's links bypass `url_for`'s request-bound adapter. | 898 lines of CSS served as one static asset; no font, image or icon request; no framework to load. | Every value autoescaped, no `|safe`, no inline handler; a heading outline that never skips a level; visible focus ring on every control. |

### 2.4.3 Performance and Scalability Envelope

| Path | Statement budget per request | Served by |
|---|---|---|
| `GET /` (F-009) | Two reads: one grouped aggregate, one `COUNT(*)`, in a single deferred transaction; plus one project read | `idx_task_status`, primary key of `project` |
| `GET /tasks` (F-004) | Two reads: the filtered list with a correlated comment count, and the board total | `idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task` |
| `GET /tasks/<id>` (F-005, F-008, F-006 display) | Three reads: the task, its comments, the member list | Primary key plus `idx_comment_task` |
| Any write (F-001 … F-008) | One existence read, one statement, one read-back, one commit | Primary keys and the four declared indexes |
| Start-up (F-011, F-012) | One `sqlite_master` lookup; the DDL runs only on a database that has no `task` table | `sqlite_master` |

Three structural properties bound the envelope. First, every list and detail read shares one projection that carries a correlated `COUNT(*)` per row, so the comment count costs one index seek per row rather than a second query per row. Second, no page is paginated: the list reads and renders every task, which is deliberate at a single-project scale and becomes the first thing to change if the board grows. Third, no result is cached — the dashboard recomputes its four counts on every render — so freshness is guaranteed at the cost of two statements per page load. The measured test suite (503 cases, 21.09 s) exercises the whole surface through Flask's test client at that cost.

### 2.4.4 Security and Maintenance Obligations

| Area | Current posture | Obligation carried forward |
|---|---|---|
| Injection | All SQL is static module-level text with every value bound; the only concatenation is fixed clause fragments and `AND`/`WHERE`/`ORDER BY` glue. | A new query must keep values out of statement text; `app/services/` is the only place SQL may live. |
| Output escaping | Jinja2 autoescaping applies to every `.html` template; no filter is marked safe; no template carries a `<script>` element or an inline style. | Any new fragment must render user text through the same escaping, never through `|safe`. |
| Identity and CSRF | There are no accounts and no CSRF token; the session cookie is `HttpOnly` with `SameSite=Lax` and exists only to carry flash messages. | Protecting a write relies entirely on the operator's trust boundary; adding multi-user access requires authentication and CSRF protection that do not exist today. |
| Configuration secrets | `SECRET_KEY` defaults to `dev-only-insecure-secret-key` and is read from the environment when set; no real key is committed. | A shared or exposed deployment must set `SECRET_KEY`, or its session cookies are forgeable by anyone reading the repository. |
| Data lifecycle | `init-db` and `seed-db` drop and recreate the schema with no confirmation; `DELETE` exists nowhere in the application. | Backups are the operator's responsibility; there is no export, archive or soft-delete path. |
| Change propagation | Statuses, deadline buckets, field bounds and messages are declared once in `app/models.py` and `app/validation.py`, and read by the schema, the services, the templates and the tests. | A vocabulary change belongs in those two modules; editing a template or a message literal locally breaks the single-source property the suite asserts. |
| Verification | 225 test functions yield 503 cases across eight modules, gated at 85% branch coverage of `app`. | Every new requirement needs a test in the module that owns its feature, or the coverage gate and the traceability matrix in 2.5 both fall behind. |



## 2.5 Traceability Matrix

### 2.5.1 Requirement-to-Code-and-Test Matrix

Every requirement from 2.2 is mapped to the module that enforces it and the named test that verifies it. Test names are as they appear in `tests/`; a row citing two tests means both halves of the criterion are asserted separately. **Verified** means a named test asserts the criterion through the application's own HTTP surface or the pure parser; **Partial** means part of the criterion is asserted and the remainder is established by inspection of the source.

| Requirement ID | Enforcing source | Verifying test | Verdict |
|---|---|---|---|
| F-001-RQ-001 | `app/blueprints/project.py::view`, `app/services/projects.py::get_project` | `test_project.py::test_project_screen_shows_the_seeded_details` | Verified |
| F-001-RQ-002 | `app/services/projects.py::save_project` | `test_project.py::test_valid_project_post_updates_the_row_and_redirects` | Verified |
| F-001-RQ-003 | `app/schema.sql` `CHECK (id = 1)`, `save_project` conflict clause | `test_project.py::test_second_project_post_updates_the_same_row` | Verified |
| F-001-RQ-004 | `app/validation.py::parse_project_form` | `test_project.py::test_rejected_project_post_changes_nothing`, `test_a_rejected_project_date_is_echoed_beside_the_field` | Verified |
| F-001-RQ-005 | `app/validation.py` bounds, `app/schema.sql` date `CHECK`s | `test_validation.py::test_project_name_length_boundary`, `test_project.py::test_end_date_before_start_date_is_rejected` | Verified |
| F-002-RQ-001 | `app/blueprints/tasks.py::task_create`, `_empty_task_values` | `test_tasks.py::test_create_form_defaults_the_status_to_pending` | Verified |
| F-002-RQ-002 | `app/services/tasks.py::create_task` | `test_tasks.py::test_create_task_writes_the_row_and_confirms_it` | Verified |
| F-002-RQ-003 | `app/validation.py::parse_task_form` | `test_tasks.py::test_rejected_create_rerenders_with_its_message` | Verified |
| F-002-RQ-004 | `app/validation.py::_status_value`, schema status `CHECK` | `test_validation.py::test_task_status_defaults_to_pending_when_the_form_names_none`, `test_task_status_outside_the_closed_set_is_rejected` | Verified |
| F-002-RQ-005 | `app/services/tasks.py::create_task` project lookup | `test_tasks.py::test_task_can_be_created_before_the_project_details_exist`, `test_create_accepts_a_deadline_after_the_project_end` | Verified |
| F-003-RQ-001 | `app/blueprints/tasks.py::task_edit`, `_stored_task_values` | `test_tasks.py::test_edit_form_is_prefilled_with_the_stored_values` | Verified |
| F-003-RQ-002 | `app/services/tasks.py::update_task` | `test_tasks.py::test_edit_writes_the_changed_values` | Verified |
| F-003-RQ-003 | `app/services/tasks.py::update_task` (unreached on rejection) | `test_tasks.py::test_rejected_edit_leaves_the_stored_task_unchanged` | Verified |
| F-003-RQ-004 | `app/services/tasks.py::get_task`, `app/db.py::is_sqlite_integer` | `test_tasks.py::test_an_unknown_task_id_is_a_404`, `test_an_id_beyond_the_integer_range_is_a_404` | Verified |
| F-004-RQ-001 | `app/services/tasks.py::list_tasks`, `_task_table.html` | `test_tasks.py::test_task_list_renders_every_seeded_task`, `test_task_list_columns_are_scoped_headers` | Verified |
| F-004-RQ-002 | `app/services/tasks.py::list_tasks` clause assembly | `test_filters.py::test_status_and_assignee_together_return_their_intersection`, `test_a_filter_that_is_not_applied_returns_every_task` | Verified |
| F-004-RQ-003 | `app/services/tasks.py::list_tasks` bucket predicates | `test_filters.py::test_deadline_filter_returns_exactly_that_bucket`, `test_overdue_excludes_finished_work` | Verified |
| F-004-RQ-004 | `app/validation.py::parse_task_filters`, `tasks.py::_bad_request` | `test_filters.py::test_an_invalid_filter_value_is_rejected_naming_its_parameter`, `test_validation.py::test_every_invalid_filter_value_is_reported` | Verified |
| F-004-RQ-005 | `app/templates/tasks/list.html`, `partials/_task_table.html` | `test_tasks.py::test_filtered_task_list_counts_its_matches`, `test_filters.py::test_a_combination_that_cannot_match_shows_the_no_matches_state` | Verified |
| F-005-RQ-001 | `app/services/tasks.py::set_status` | `test_tasks.py::test_status_update_from_the_detail_view` | Verified |
| F-005-RQ-002 | `app/models.py::TASK_STATUSES` (closed set, no transition table) | `test_tasks.py::test_a_completed_task_can_be_reopened` | Verified |
| F-005-RQ-003 | `app/blueprints/tasks.py::_redirect_after_quick_action` | `test_tasks.py::test_status_update_from_a_filtered_list_keeps_the_filters`, `test_status_update_without_an_origin_returns_to_the_detail_view` | Verified |
| F-005-RQ-004 | `app/blueprints/tasks.py::task_set_status` check order | `test_tasks.py::test_an_invalid_status_on_a_quick_action_is_a_400`, `test_list_origin_status_update_rejects_a_carried_filter_out_of_set`, `test_status_action_does_not_read_its_own_query_string_as_a_filter` | Verified |
| F-006-RQ-001 | `app/services/tasks.py::set_assignee` | `test_tasks.py::test_assigning_a_member_from_the_detail_view` | Verified |
| F-006-RQ-002 | `app/services/tasks.py::set_assignee` with `None` | `test_tasks.py::test_clearing_the_assignee_reads_as_unassigned_on_both_views` | Verified |
| F-006-RQ-003 | `app/validation.py::resolve_member_id` | `test_tasks.py::test_assigning_an_unknown_member_is_a_400`, `test_assign_refuses_an_assignee_id_no_row_could_hold` | Verified |
| F-006-RQ-004 | `app/validation.py::_assignee_value` | `test_tasks.py::test_create_form_refuses_an_assignee_id_no_row_could_hold`, `test_validation.py::test_task_assignee_must_name_an_existing_member` | Verified |
| F-007-RQ-001 | `app/validation.py::_deadline_value`, schema deadline `CHECK` | `test_validation.py::test_task_deadline_may_be_absent`, `test_tasks.py::test_task_without_a_deadline_says_so_on_both_views` | Verified |
| F-007-RQ-002 | `app/validation.py::_deadline_value` project comparison | `test_tasks.py::test_create_rejects_a_deadline_before_the_project_start`, `test_validation.py::test_task_deadline_may_equal_the_project_start_date` | Verified |
| F-007-RQ-003 | `app/templating.py::format_deadline`, `deadline_state` | `test_tasks.py::test_deadline_indicator_states_its_state_in_words`, `test_one_deadline_reads_the_same_on_the_list_and_the_detail_page`, `test_a_completed_task_never_reads_as_overdue` | Verified |
| F-007-RQ-004 | `app/templating.py::reference_day` | `test_tasks.py::test_the_deadline_reference_day_is_read_once_per_request`, `test_filters.py::test_the_deadline_filter_and_the_indicator_measure_one_reference_day` | Verified |
| F-008-RQ-001 | `app/services/comments.py::add_comment` | `test_comments.py::test_a_valid_comment_is_stored_and_listed_last` | Verified |
| F-008-RQ-002 | `app/services/comments.py::list_comments` | `test_comments.py::test_detail_lists_the_seeded_conversation_oldest_first`, `test_task_without_comments_shows_the_empty_state` | Verified |
| F-008-RQ-003 | `app/validation.py::parse_comment_form` | `test_comments.py::test_a_rejected_comment_writes_nothing`, `test_validation.py::test_comment_body_length_boundary` | Verified |
| F-008-RQ-004 | `app/services/comments.py::add_comment` existence probe, list count subquery | `test_comments.py::test_a_comment_on_an_unknown_task_is_a_404`, `test_the_list_comment_count_rises_by_one` | Verified |
| F-009-RQ-001 | `app/blueprints/dashboard.py::index`, `services/metrics.py::dashboard_metrics` | `test_dashboard.py::test_seeded_card_reports_its_derived_count_and_link` | Verified |
| F-009-RQ-002 | `app/services/metrics.py::dashboard_metrics` key seeding | `test_dashboard.py::test_seeded_total_is_the_sum_of_its_status_buckets`, `test_empty_dashboard_reports_zero_for_every_card` | Verified |
| F-009-RQ-003 | `app/templates/dashboard.html` card links, per-request recompute | `test_dashboard.py::test_creating_a_task_moves_the_total_and_pending_cards`, `test_completing_a_task_moves_one_row_and_leaves_the_total` | Verified |
| F-010-RQ-001 | `app/services/members.py::list_members` | Read through `tests/test_tasks.py` and `tests/test_filters.py` fixtures; no dedicated member module | Partial |
| F-010-RQ-002 | `app/services/members.py::get_member` | `test_validation.py::test_task_assignee_outside_the_id_range_names_no_member` | Verified (indirect) |
| F-010-RQ-003 | `app/validation.py::resolve_member_id`, `_resolve_member` | `test_validation.py::test_resolve_member_id_is_the_rule_every_member_control_shares`, `test_tasks.py::test_assign_resolves_an_ascii_digit_run_to_its_member` | Verified |
| F-011-RQ-001 | `app/db.py::ensure_schema` | `test_config.py::test_create_app_logs_the_start_up_event_without_the_resolved_path` (schema-bootstrap record) | Verified (indirect) |
| F-011-RQ-002 | `app/db.py::init_db_command`, `app/schema.sql` drops | `test_seed.py::test_init_db_command_clears_the_database_to_an_empty_schema` | Verified |
| F-011-RQ-003 | `app/db.py::seed_db_command`, `seed.seed_database` | `test_seed.py::test_seed_database_is_idempotent`, `test_seed_db_command_is_idempotent`, `test_seed_database_prints_the_documented_summary` | Verified |
| F-011-RQ-004 | `seed.py::SAMPLE_DATA` offsets and status spread | `test_seed.py::test_seeded_tasks_cover_every_status`, `test_seeded_dataset_holds_an_unassigned_task`, `test_seeded_dataset_holds_a_task_without_a_deadline`, `test_deadline_bucket_matches_the_sample_data` | Verified |
| F-012-RQ-001 | `app/config.py::config_mapping` | `test_config.py::test_mapping_holds_the_documented_defaults`, `test_mapping_reads_both_variables_from_the_environment`, `test_test_config_outranks_the_environment` | Verified |
| F-012-RQ-002 | `app/config.py::resolve_database_path` | `test_config.py::test_resolve_database_path_joins_a_relative_value`, `test_resolve_database_path_ignores_the_working_directory` | Verified |
| F-012-RQ-003 | `app/db.py::unusable_database_error` | `test_config.py::test_create_app_reports_an_unusable_database_on_one_line`, `test_an_unusable_database_file_is_left_untouched` | Verified |
| F-012-RQ-004 | `app/__init__.py` logging block | `test_config.py::test_create_app_logs_the_start_up_event_without_the_resolved_path`, `test_create_app_logs_the_resolved_path_only_when_debug_is_requested` | Verified |
| F-013-RQ-001 | `app/__init__.py::bad_request`, `errors/400.html` | `test_filters.py::test_an_invalid_filter_value_is_rejected_naming_its_parameter` | Verified |
| F-013-RQ-002 | `app/__init__.py::not_found`, `errors/404.html` | `test_tasks.py::test_an_unknown_task_id_is_a_404`, `test_comments.py::test_a_comment_on_an_unknown_task_is_a_404` | Verified |
| F-013-RQ-003 | `app/__init__.py::method_not_allowed`, `_task_id_for_write_action` | `test_tasks.py::test_a_read_of_a_write_only_action_lands_on_its_task`, `test_a_method_mismatch_outside_the_task_actions_keeps_the_405` | Verified |
| F-013-RQ-004 | Blueprint re-render paths in `app/blueprints/` | `test_tasks.py::test_rejected_create_rerenders_with_its_message`, `test_project.py::test_rejected_project_post_changes_nothing`, `test_comments.py::test_a_rejected_comment_writes_nothing` | Verified |
| F-013-RQ-005 | `app/__init__.py::server_error`, `errors/500.html` | `test_dashboard.py::test_an_unhandled_failure_renders_the_500_page_inside_the_shell` | Verified |
| F-014-RQ-001 | `app/templates/base.html`, `app/templating.py::app_path` | `test_tasks.py::test_the_task_screens_mark_the_tasks_nav_link_current`, `test_project.py::test_the_project_screen_marks_the_project_nav_link_current`, `test_dashboard.py::test_a_host_label_is_answered_by_the_application_page_inside_the_shell` | Verified |
| F-014-RQ-002 | `app/templating.py` (four filters) | `test_filters.py::test_format_date_renders_a_stored_date`, `test_format_datetime_renders_a_stored_timestamp`, `test_status_label_renders_the_label_of_every_status`, `test_deadline_state_reads_the_deadline_and_the_status` | Verified |
| F-014-RQ-003 | `app/__init__.py` Jinja globals, `partials/_filter_bar.html` | `test_filters.py::test_the_filter_vocabularies_are_the_documented_ones`, `test_tasks.py::test_task_form_labels_every_control` | Partial |
| F-014-RQ-004 | `app/templates/` (autoescaping), absence of script and `|safe` | `test_comments.py::test_a_comment_body_is_escaped_when_rendered`, `test_tasks.py::test_a_task_title_is_escaped_when_rendered`, `test_project.py::test_description_with_markup_is_stored_verbatim_and_rendered_escaped` | Partial |

### 2.5.2 Requirement Versions

| Baseline | Contents | Change rule |
|---|---|---|
| v1 — this section | 14 features `F-001`…`F-014` and 58 requirements `F-001-RQ-001` … `F-014-RQ-004`, derived from package `taskboard` 0.1.0 as present in this checkout | An accepted requirement ID is immutable. A changed requirement retires its old ID and takes the next free `YYY` in its feature. |
| Trace to product version | `pyproject.toml`: `name = "taskboard"`, `version = "0.1.0"`, `requires-python = ">=3.12"` | A product version change that alters behaviour re-opens the affected feature's requirements. |
| Verification baseline | 225 test functions, 503 cases, 21.09 s, `fail_under = 85` with `precision = 2` (`pyproject.toml`) | A new or changed requirement must land with a test in the module that owns its feature, or its matrix row cannot stay **Verified**. |

### 2.5.3 Verification Gaps and Observations

| Gap | What is not asserted | How to close it |
|---|---|---|
| G-1 | `app/services/members.py` has no dedicated test module. `list_members`' ordering and `get_member`'s no-query path for `None` and out-of-range ids are exercised only through consumers (`tests/test_validation.py`, `tests/test_tasks.py`, `tests/test_filters.py`). | Add `tests/test_members.py` asserting the `name, id` order and that a `None` or out-of-range id answers without a statement. |
| G-2 | `F-014-RQ-004`: the escaping half is tested (three named cases), but the absence of a `<script>` element, an inline style and a `|safe` filter in the templates is established by inspection only. | Add a template-tree assertion over `app/templates/` that fails on `<script`, `style=` or a safe filter. |
| G-3 | `F-014-RQ-003`: no test asserts that every `maxlength` and every option set reads its published global; only the filter vocabularies and the form labels are asserted. | Extend `test_filters.py` or add a template assertion comparing rendered `maxlength` values against `FIELD_LIMITS`. |
| G-4 | Visual behaviour — layout, the 640 px breakpoint, focus-ring visibility, colour contrast — has no automated check. | Out of scope for the current suite; a visual regression tool would be required. |
| G-5 | The 85% branch-coverage gate needs `pytest-cov`; in this checkout the suite was run with `-o addopts=""` and reported 503 passing cases without a coverage figure. | Install `requirements-dev.txt` in the project virtualenv and run `.venv/bin/python -m pytest` so the gate executes as configured. |
| G-6 | Concurrency is covered only by the two dashboard cases (an already-open transaction and a write lock held by another connection); no test drives two writers through the HTTP surface. | Add a case that commits from a second connection between two renders and asserts the four counts still reconcile. |

### 2.5.4 Related Sections and Process Flowcharts

| Topic | Where it is documented |
|---|---|
| Start-up sequence and the seven-stage request lifecycle that these features run inside | §4.2 High-Level System Workflow |
| Per-route workflow diagrams for each of the eleven application routes catalogued here | §4.3 Core Business Processes |
| Status transitions and the deadline/assignment state vocabulary used by F-005, F-006 and F-007 | §4.5 State Management |
| The closed vocabularies, field bounds and exact messages the requirements above quote | §4.6 Validation Rules and Checkpoints |
| The five-outcome error protocol behind F-013 | §4.7 Error Handling and Recovery |
| End-to-end reviewer journeys that compose F-001 through F-009 | §4.9 End-to-End User Journeys |
| Component responsibilities and the layering these relationships rest on | §5.2 Component Details |
| The physical schema, indexes and transaction model behind F-011 and every service | §6.2 Database Design |
| The trust boundary that F-012 and F-013 sit inside, including the absent authentication and CSRF controls | §6.4 Security Architecture |
| The 503-case suite, its fixtures and the coverage gate cited in 2.5.1 | §6.6 Testing Strategy |
| The five screens and three error pages delivered by F-014 | §7.5 Screens Required |



## 2.6 References

### Files Inspected

- `pyproject.toml` — product identity (`taskboard` 0.1.0, `requires-python = ">=3.12"`), pytest configuration (`testpaths`, `pythonpath`, `addopts`) and the coverage gate (`fail_under = 85`, `precision = 2`, `branch = true`, `source = ["app"]`) cited in 2.5.2 and 2.5.3.
- `requirements.txt` — the seven runtime pins (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) behind the F-012 and F-014 constraints.
- `requirements-dev.txt` — the test-time pins (pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0 and support packages) and the documented `.venv/bin/python -m pytest` invocation.
- `seed.py` — the sample dataset (1 project "Website Redesign", 5 members, 12 tasks, 8 comments), the day-offset date construction and the summary line behind F-011.
- `README.md` — a 17-byte placeholder; recorded because it establishes that no requirement is derived from it.
- `Welcome.py` — a one-line `print("Welcome to Blitzy")`; recorded for the same reason.
- `app/__init__.py` — `create_app`, blueprint registration, the five Jinja globals and the 400/404/405/500 handlers behind F-012, F-013 and F-014.
- `app/config.py` — `config_mapping`, `resolve_database_path`, `DEFAULT_DATABASE` and `DEV_SECRET_KEY` behind F-012.
- `app/db.py` — the single `sqlite3.connect` site, `get_db`, `close_db`, `is_sqlite_integer`, `ensure_schema`, `init_db`, `unusable_database_error` and the `init-db`/`seed-db` commands behind F-011, F-012 and F-013.
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` and the frozen dataclasses behind F-004, F-005, F-007 and F-009.
- `app/schema.sql` — the four tables, the `CHECK (id = 1)` single-project rule, the closed status set, the date shape checks, the foreign keys with `ON DELETE CASCADE` and the four indexes.
- `app/validation.py` — the five parsers, `FIELD_LIMITS`, `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `resolve_member_id` and the sixteen message constants quoted through 2.2.
- `app/templating.py` — `format_date`, `format_datetime`, `status_label`, `deadline_state`, `format_deadline`, `app_path`, `reference_day`, `MONTHS` and `SOON_WINDOW_DAYS` behind F-007 and F-014.
- `app/blueprints/` — the HTTP layer: `dashboard.py` (one route), `project.py` (one endpoint) and `tasks.py` (seven views over nine endpoints), with the flashes, redirect targets and rejection paths cited in 2.2 and 2.3.2.
- `app/services/` — the domain layer: `tasks.py`, `projects.py`, `comments.py`, `metrics.py` and `members.py`, each statement budget named in 2.4.3.
- `app/templates/` — `base.html`, `dashboard.html`, `project.html`, `tasks/list.html`, `tasks/form.html`, `tasks/detail.html`, `errors/{400,404,500}.html` and `partials/{_field_errors,_filter_bar,_flash,_metric_card,_task_table}.html`, which supply every rendered string quoted in 2.2.
- `app/static/css/app.css` — the single 898-line stylesheet, 56 custom properties in one `:root` block and the one 640 px breakpoint behind F-014.
- `tests/` — `conftest.py` plus `test_project.py`, `test_tasks.py`, `test_filters.py`, `test_comments.py`, `test_dashboard.py`, `test_config.py`, `test_seed.py` and `test_validation.py`: 225 test functions yielding 503 passing cases, the source of every test name in 2.5.1.
- `blitzy/documentation/Technical Specifications.md` — the repository's normative specification; its chapter and section titles are the targets of the forward references in 2.5.4.
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the whole-application delivery guide, used only to confirm the delivered route and test counts reported in 2.1.1.

### Measurements Taken on This Checkout

| Measurement | Value | Method |
|---|---|---|
| URL rules registered | 12, of which 11 are application routes plus Flask's `static` rule | `app.url_map.iter_rules()` on an application built by `create_app` |
| Seeded dataset | 1 project, 5 members, 12 tasks, 8 comments | `seed.seed_database` into a temporary database, then `COUNT(*)` per table |
| Seeded status spread | 3 completed, 4 in progress, 5 pending; 3 tasks with no deadline; 1 unassigned | `SELECT` over the seeded file |
| Dashboard metrics on the seeded file | `{'total': 12, 'completed': 3, 'pending': 5, 'in_progress': 4}` | `metrics.dashboard_metrics()` inside an application context |
| Test suite | 503 passed in 21.09 s | `python3 -m pytest -q -o addopts=""` |
| Product code size | 3,360 lines of Python under `app/`, 14 templates, 898 lines of CSS | `wc -l` |
| Interpreter and database engine | CPython 3.12.3, SQLite 3.45.1 | `sys.version`, `sqlite3.sqlite_version` |

### Web Sources

None. Every external fact used in this section — the dependency versions, the interpreter floor and the SQLite engine version — comes from the repository's own pins (`requirements.txt`, `requirements-dev.txt`, `pyproject.toml`) or from the local interpreter, so no web source was consulted.



# 3. Technology Stack

## 3.1 Programming Languages

Taskboard executes exactly one general-purpose language — CPython — and declares the rest of its surface in three declarative languages: SQL for the schema and every statement, the Jinja2 template syntax for the views, and plain CSS for presentation. Nothing in the checkout is written in any other language: there is no JavaScript, TypeScript, Swift, Kotlin, Objective-C, Java, Go or shell script, so there is no client runtime, no second toolchain and no compilation step.

### 3.1.1 Languages by Platform and Component

| Platform / component | Language | Version constraint | Where it lives | Evidence |
|---|---|---|---|---|
| Application process (configuration, data layer, domain services, HTTP layer, presentation helpers, CLI commands) | Python (CPython) | `>=3.12` (floor), 3.12.3 measured on this checkout | `app/` — 16 modules: `__init__.py`, `config.py`, `db.py`, `models.py`, `templating.py`, `validation.py`, 3 blueprint modules + package marker, 5 service modules + package marker | `pyproject.toml` line 5 (`requires-python`); `python3 -VV` on the checkout reports 3.12.3 |
| Sample dataset and its loader | Python (CPython) | same floor; standard library only | `seed.py` (450 lines) | `seed.py` imports `contextlib`, `datetime`, `sqlite3`, `pathlib` only |
| Persistence: DDL and every query | SQL (SQLite dialect) | SQLite `>= 3.24` for the project upsert; 3.45.1 measured | `app/schema.sql` (89 lines); static statement text in `app/services/*.py` | `app/services/projects.py` line 67 records the 3.24 floor for `ON CONFLICT … DO UPDATE` |
| Server-side views | Jinja2 template syntax | Jinja2 3.1.6 (pinned) | `app/templates/` — 14 templates (`base.html`, 5 page templates, 5 partials, 3 error pages) | Tags in use: `extends`, `block`, `include`, `macro`/`endmacro`, `from … import`, `set`, `with`, `for`, `if`; filters `default`, `length`, `string`, `replace` plus the four project filters |
| Document markup | HTML5 | — | the same 14 templates | `app/templates/base.html` declares the UTF-8 charset, the responsive viewport and one stylesheet link |
| Presentation | CSS (plain CSS3, hand-written) | no preprocessor, no framework, no `@import` | `app/static/css/app.css` (898 lines) | 59 custom properties declared in the `:root` block (lines 29–135), one `@media (max-width: 640px)` at line 862, `:focus-visible` ring at lines 329–334, `display: contents` at line 448 |
| Test code | Python (CPython) | same floor; pytest 9.1.1 (pinned) | `tests/` — `conftest.py` plus 8 `test_*.py` modules | `tests/conftest.py` builds the app through `create_app` and Flask's own `test_client()` |
| Browser-side scripting | **none authored** | — | — | No `<script>` element, inline handler or event attribute in any template; `app/static/` contains only `css/` |
| Mobile, desktop and native clients | **none** | — | — | No Swift, Kotlin, Objective-C, React Native or Electron source, manifest or project file exists anywhere in the tree |

The token count above is measured on `app/static/css/app.css` itself: the `:root` block holds 59 distinct custom properties and the stylesheet references 59 distinct `var(--…)` names, so every token is consumed.

### 3.1.2 Selection Criteria

Four criteria explain the language set, and each is visible in the code rather than asserted:

1. **The framework dictates the imperative language.** Flask is a Python framework, and Python's standard library supplies the database driver (`sqlite3`), so persistence needs no third-party package at all. The complete runtime dependency set is therefore Flask and its own closure (`requirements.txt`).
2. **Server-side rendering removes the need for a client language.** Every interaction is a link or a form post (`app/templates/`, `app/static/`), so state changes exist in one place — the request handler — and there is no second validation, escaping or rendering path to keep in step. This is why no JavaScript appears in the checkout and why section 1.3 records client-side scripting as a deliberate exclusion.
3. **Declarative languages where the work is declarative.** SQL expresses the set operations and the integrity rules that must hold even for a row written outside the application (`CHECK (id = 1)`, `CHECK (status IN (…))`, `ON DELETE CASCADE` in `app/schema.sql`); Jinja2 provides autoescaping and template composition; CSS custom properties make every design value a single declaration.
4. **Uniformity over capability.** One interpreter, three declarative languages and no transpiler mean the development loop is edit, run, reload — no build step, no bundler, no asset pipeline and no frontend package manager (proved in 3.6).

### 3.1.3 Python Version Floor and Language Level

`pyproject.toml` line 5 sets `requires-python = ">=3.12"` and the file carries no classifiers, so the floor is the only stated interpreter contract. Runs are recorded on two interpreters inside that range: 3.12.3 on this checkout and 3.13.18 in the delivery guide's environment section (`blitzy/documentation/Project Guide - 3928cd2b-9d5b-40bf-b658-43434b51cc53.md`, §9.1). There is no upper bound and no per-version branch anywhere in the code.

The code uses modern typing syntax without relying on runtime evaluation of it:

| Construct | Example | Purpose |
|---|---|---|
| `from __future__ import annotations` | first statement of all 16 `app/` modules and `seed.py` | annotations are strings, so `int \| None` and forward references parse on the declared floor |
| PEP 604 unions and PEP 585 generics | `create_app(test_config: dict[str, object] \| None) -> Flask` (`app/__init__.py` line 90); `tuple[str, ...]` (`app/models.py` line 32) | no `Optional`/`Dict` imports from `typing` |
| `typing.TypeAlias` | `Form: TypeAlias = Mapping[str, str]`, `Query: TypeAlias = Mapping[str, str]` (`app/validation.py` lines 89–90) | the parsers' input contract is one named alias |
| `@dataclass(frozen=True)` | `Project`, `Member`, `Task`, `Comment` (`app/models.py` lines 68, 94, 116, 155) | immutable value objects built from `sqlite3.Row`; the only classes in the product |
| `collections.abc` abstractions | `Mapping`, `Callable`, `Iterator` | annotations reference the abstraction, not the concrete type |
| `if TYPE_CHECKING:` | `app/db.py` line 42, `app/services/*.py` | `Flask` appears in annotations without a runtime import cycle |

Deliberate absences, each of which keeps the runtime simple to reason about: no `async def` or event loop, no threads or multiprocessing, no metaclasses or class hierarchies, no dependency-injection container, no `eval`/`exec` of application data, and no plugin registry. Every module declares an explicit `__all__`, and the only mutable module-level structures are the constant tuples and dicts that hold the application's vocabularies (`app/models.py`, `app/validation.py`, `app/templating.py`).

### 3.1.4 Standard-Library Surface

Product code imports nine standard-library modules and nothing else beyond the package itself. Test code adds six more (`re`, `html`, `urllib.parse`, `sys`, `builtins`, `uuid`), none of which the product needs.

| Module | Used for | Where |
|---|---|---|
| `sqlite3` | connection, `Row` factory, `Error` translation, `executescript` | `app/db.py`, `app/models.py`, `seed.py` |
| `datetime` | `date`/`datetime` parsing and formatting, the reference day, seed date offsets | `app/templating.py`, `app/validation.py`, `app/services/tasks.py`, `seed.py` |
| `dataclasses` | the four frozen value objects | `app/models.py` |
| `collections.abc` | `Mapping`, `Callable` annotations | `app/validation.py`, `app/services/*.py`, `app/blueprints/tasks.py` |
| `typing` | `Any`, `TypeAlias`, `NoReturn`, `TYPE_CHECKING` | `app/db.py`, `app/models.py`, `app/templating.py`, `app/validation.py`, `app/services/*.py` |
| `os` | environment reads, path resolution, `makedirs` | `app/config.py`, `app/__init__.py` |
| `logging` | raising `app.logger` from `NOTSET` to `INFO`; the `INFO`/`DEBUG` start-up records | `app/__init__.py` lines 129–130, 216–217 |
| `pathlib` | locating `app/schema.sql` from the seed module | `seed.py` line 36 |
| `contextlib` | `closing()` around the seed's own connection | `seed.py` line 349 |

Notably absent is `re`: the date-shape, member-id and bound checks in `app/validation.py` import only `datetime`, `collections.abc` and `typing`, so no regular expression parses request input.

### 3.1.5 Constraints and Dependencies the Language Choice Carries

- **The SQLite version follows the interpreter build.** The driver is the standard-library `sqlite3`, so the engine version is whatever the interpreter bundles; the project upsert needs 3.24 or newer (`app/services/projects.py` line 67) and every statement relies on SQLite-specific behaviour — WAL journal mode, `GLOB` date checks, `datetime('now')` defaults, `INSERT … ON CONFLICT`. Nothing here is portable to another engine, which is why section 1.3 lists a second database engine as uncovered.
- **Out-of-range integers raise instead of missing.** A Python `int` beyond SQLite's signed 64-bit range makes the bind raise `OverflowError` rather than match no row, so `app/db.py` (`is_sqlite_integer`, lines 137–159) gates every primary key before it is bound.
- **Autoescaping depends on the template extension.** Flask enables Jinja2 autoescaping for `.html`, and every one of the 14 templates uses that extension, so submitted text is escaped by default; no template applies `|safe`.
- **Date parsing is validated, not trusted.** `date.fromisoformat` accepts forms the product rejects (basic `YYYYMMDD`, ISO week dates), so `app/validation.py` normalises and checks shape itself; `datetime.fromisoformat` is used only to read stored timestamps (`app/templating.py` lines 130–149).
- **Annotations are documentation, not enforcement.** No type checker runs in this project (3.6), so `from __future__ import annotations` keeps annotations free at runtime while nothing verifies them.
- **Text is UTF-8 throughout.** The DDL is read as UTF-8 (`app/db.py` line 189) and the seed reads the same file with `encoding="utf-8"` (`seed.py` line 366); templates declare UTF-8 in `app/templates/base.html`.
- **The route map uses one converter type.** All identifiers in paths are `<int:task_id>` (verified with `flask --app app routes`), so ids arrive as Python `int` and never as text needing a second parse.

## 3.2 Frameworks &amp; Libraries

One application framework plus its own runtime closure is the whole framework layer; three verification libraries are the whole test layer. `pyproject.toml` declares no `dependencies` and no `[build-system]`, so `requirements.txt` and `requirements-dev.txt` are the only places a dependency is declared, and `pip install .` on this project installs none of them.

### 3.2.1 Core Framework: Flask 3.1.3

Flask is the only application framework. `app/__init__.py` builds the application with `Flask(__name__, instance_relative_config=True)` and then uses a specific, limited set of its facilities:

| Flask facility | Where it is used | What it achieves |
|---|---|---|
| Application factory (`create_app(test_config=None)`) | `app/__init__.py` line 90 | one composition root; the CLI and every test build an isolated application, and nothing runs at import time |
| `app.config.from_mapping` over `config.config_mapping()` | `app/__init__.py` line 121 | five-key configuration with caller overrides layered over environment-derived defaults (`app/config.py`) |
| Blueprints without `url_prefix` | `app/blueprints/dashboard.py`, `tasks.py`, `project.py` | three modules own their full route paths; templates resolve `url_for("tasks.detail", …)` against them |
| `render_template` | every view | Jinja2 rendering with autoescaping and the registered filters and globals |
| `flash`, `redirect`, `url_for` | `app/blueprints/*.py` | post/redirect/get with the seven success messages; no redirect target is ever built from request text |
| `request`, `g`, `current_app`, `has_request_context` | blueprints, `app/db.py`, `app/templating.py` | per-request connection cache, the single reference day, and request-free operation under the CLI |
| `app.teardown_appcontext` | `app/db.py` line 290 | closes the per-request SQLite handle |
| `app.errorhandler` for 400/404/500/405 | `app/__init__.py` lines 182–214 | the application's own error pages, registered on the app so URL-building failures reach them too |
| `app.cli.add_command` + `flask.cli.with_appcontext` | `app/db.py` lines 249–292 | the `init-db` and `seed-db` commands |
| `app.open_resource` | `app/db.py` line 188 | reads `app/schema.sql` from the installed package rather than the working directory |
| `app.url_map.bind` / `bind_to_environ` | `app/templating.py` line 329; `app/__init__.py` line 79 | `app_path` builds links without the request's `Host`; the 405 handler matches a path against the app's own map |
| `app.test_client()`, `app.test_cli_runner()` | `tests/conftest.py`, `tests/test_seed.py`, `tests/test_config.py` | request-level and CLI-level verification with no live server |
| `app.jinja_env.globals`, `add_template_filter`, `add_template_global` | `app/__init__.py` lines 154–160; `app/templating.py` lines 342–347 | the shared vocabularies and the four filters plus two globals the templates call |

The framework choice is load-bearing rather than incidental: the product is HTML-in/HTML-out over twelve URL rules (verified with `flask --app app routes`), every write is a form post answered by a redirect, and the factory pattern is what lets each test run against its own temporary SQLite file (`tests/conftest.py`).

### 3.2.2 Supporting Libraries

Six of the seven runtime pins are Flask's own closure. Two of them are imported directly by project code; the rest are exercised only through Flask, which is why they are pinned rather than left to resolution.

| Library | Pin | Role in this system | Imported directly by project code? |
|---|---|---|---|
| Werkzeug | 3.1.9 | WSGI toolkit and the development server behind `flask --app app run`; supplies `HTTPException` and `BadRequest` for the handlers, the URL adapter `app_path` binds, and `MultiDict` for the parsers' test inputs | Yes — `app/__init__.py` (`HTTPException`), `app/templating.py` (URL adapter) |
| Jinja2 | 3.1.6 | Template engine, environment and autoescaping for all 14 templates; host of the four filters and two globals | Indirectly (via `render_template`); the filters are written against its call contract |
| itsdangerous | 2.2.0 | Signs the session cookie that carries flash messages; `SECRET_KEY` is its input and `DEV_SECRET_KEY` is the development fallback | No — used by Flask's session machinery |
| MarkupSafe | 3.0.4 | Escaping machinery behind Jinja2 autoescaping | No |
| click | 8.5.0 | CLI framework: `@click.command("init-db")`, `@click.command("seed-db")`, `click.echo` confirmations, and `click.ClickException` for a one-line misconfiguration report | Yes — `app/db.py` |
| blinker | 1.9.0 | Signal support Flask imports at start-up | No |
| pytest | 9.1.1 | The test runner: `fixture`, `mark.parametrize`, `raises`, `monkeypatch`, `tmp_path`, capture fixtures, plain `assert` | Yes — `tests/` only |

Flask's own test client is used instead of a plugin: no `pytest-flask`, no `FlaskClient` subclass beyond the framework's, and no live server in the suite (`tests/conftest.py`). That is why the test layer adds no framework-specific package.

### 3.2.3 Compatibility Requirements

The pins are exactly the closure the framework asks for, so no version is left for the resolver to choose. Measured metadata on this checkout:

| Package | `Requires-Python` | Declared requirements | How the pin satisfies it |
|---|---|---|---|
| Flask 3.1.3 | `>=3.9` | `Werkzeug>=3.1.0`, `Jinja2>=3.1.2`, `itsdangerous>=2.2.0`, `click>=8.1.3`, `blinker>=1.9.0`, `MarkupSafe>=2.1.1` | all six are pinned at versions above the floors — 3.1.9, 3.1.6, 2.2.0, 8.5.0, 1.9.0, 3.0.4 |
| Werkzeug 3.1.9 | `>=3.9` | `MarkupSafe>=2.1.1` | pinned 3.0.4 |
| Jinja2 3.1.6 | `>=3.7` | `MarkupSafe>=2.0` | pinned 3.0.4 |
| itsdangerous 2.2.0 | `>=3.8` | none | standalone |
| MarkupSafe 3.0.4 | `>=3.9` | none | standalone |
| click 8.5.0 | `>=3.10` | none | standalone |
| blinker 1.9.0 | `>=3.9` | none | standalone |
| pytest 9.1.1 | `>=3.10` | `pluggy>=1.6,<2`, `iniconfig>=2`, `packaging>=24`, `Pygments>=2.15` (plus `colorama`/`tomli`/`exceptiongroup` markers that never apply on CPython 3.12) | the four unconditional requirements are the four remaining test pins |

The project's own floor (`>=3.12`, `pyproject.toml`) is stricter than every dependency's, so the interpreter constraint that governs is the project's. Three compatibility facts are worth stating because code depends on them:

- **Werkzeug 3.1 behaviour is why `app_path` exists.** A request whose `Host` header cannot be encoded is answered by Werkzeug with `BadHost` before an adapter is bound, leaving Flask without one; the shell and the error pages therefore build links from the URL map bound to a fixed name (`app/templating.py` lines 304–330) instead of `url_for`.
- **Flask 3.1 supplies `app.cli` and `with_appcontext` as used.** Both CLI commands are registered once, by `db.init_app`; a second registration makes `flask --app app` fail, which `app/__init__.py`'s docstring records.
- **Jinja2 3.1 autoescaping is the only escaping layer.** It applies because every template is `.html`; no template or filter bypasses it, and no other escaping library is pinned.

### 3.2.4 Justification for Each Major Choice

| Choice | Alternatives the repository deliberately does not carry | Why this one |
|---|---|---|
| Flask | Django (batteries-included, needs its own ORM/admin/auth), FastAPI (JSON-first, ASGI), Bottle/Pyramid | The product needs routing, template rendering, form parsing, flash messaging and a CLI. Flask supplies exactly those and leaves storage, validation and presentation to first-party modules, which is what keeps the runtime closure at seven packages. |
| Standard-library `sqlite3`, no ORM | SQLAlchemy, Flask-SQLAlchemy, Peewee | Four tables, five service modules and static parameterized SQL cover every read and write; an ORM would add a dependency and a second place where a query is defined. `app/services/*.py` is the only home of SQL. |
| `app/validation.py` instead of a form library | WTForms, Flask-WTF | The parsers return `(values, errors)` with per-field messages that the suite asserts verbatim, and the same 16 `MSG_*` constants serve forms, filters and services. A form library would introduce a second wording source and a dependency. |
| Hand-written CSS, no CSS framework | TailwindCSS, Bootstrap, Bulma; no Sass/Less | The stylesheet is 898 lines with 59 tokens, one breakpoint and no build step; a framework would add both a toolchain and a class vocabulary the templates do not use. |
| pytest, no test framework plugin | `unittest` alone, `pytest-flask`, `pytest-django` | Plain asserts, `parametrize`, `monkeypatch` and `tmp_path` cover everything; Flask's own test client needs no plugin, so the test layer stays four packages deep (`pytest`, `pytest-cov`, `coverage`, and pytest's own requirements). |
| No production WSGI server pinned | gunicorn, uvicorn, waitress | The only documented run mode is the Flask development server bound to `127.0.0.1`; section 1.3 records a production server as excluded scope, so no server package is declared. |

### 3.2.5 Runtime Dependency Closure

```mermaid
flowchart BT
    subgraph ProjectModules["Project modules and their direct imports"]
        FactoryModule["app/__init__.py"]
        WebModules["app/blueprints/* : dashboard, tasks, project"]
        DataModule["app/db.py"]
        ServiceModules["app/services/* : tasks, comments, projects, members, metrics"]
        ViewModule["app/templating.py"]
        SeedModule["seed.py"]
    end
    subgraph RuntimePins["requirements.txt: seven exact pins"]
        FlaskPin["Flask 3.1.3"]
        WerkzeugPin["Werkzeug 3.1.9"]
        JinjaPin["Jinja2 3.1.6"]
        ItsDangerousPin["itsdangerous 2.2.0"]
        MarkupSafePin["MarkupSafe 3.0.4"]
        ClickPin["click 8.5.0"]
        BlinkerPin["blinker 1.9.0"]
    end
    StdlibSurface[("CPython 3.12 standard library: sqlite3, datetime, dataclasses, collections.abc, typing, os, logging")]

    FactoryModule --> FlaskPin
    FactoryModule --> WerkzeugPin
    WebModules --> FlaskPin
    DataModule --> FlaskPin
    DataModule --> ClickPin
    ViewModule --> FlaskPin
    ServiceModules --> StdlibSurface
    SeedModule --> StdlibSurface
    FlaskPin -->|"Requires-Dist"| WerkzeugPin
    FlaskPin -->|"Requires-Dist"| JinjaPin
    FlaskPin -->|"Requires-Dist"| ItsDangerousPin
    FlaskPin -->|"Requires-Dist"| ClickPin
    FlaskPin -->|"Requires-Dist"| BlinkerPin
    FlaskPin -->|"Requires-Dist"| MarkupSafePin
    JinjaPin -->|"Requires-Dist"| MarkupSafePin
    WerkzeugPin -->|"Requires-Dist"| MarkupSafePin
```

The only edges out of the project's own modules are towards Flask, Werkzeug, click and the standard library. itsdangerous, MarkupSafe and blinker are in the closure because Flask requires them, not because project code calls them — which is why they are pinned explicitly instead of being resolved.

## 3.3 Open Source Dependencies

Fourteen third-party packages are declared, all from PyPI, all pinned with `==`, and none vendored. Seven are runtime dependencies and seven are test-time dependencies; there is no lockfile, no hash list, no range, no extra and no environment marker in either manifest, so the two files are the entire dependency record.

### 3.3.1 Runtime Dependencies (`requirements.txt`)

| Package | Pin | Role as stated in the manifest | Imported by project code |
|---|---|---|---|
| Flask | 3.1.3 | the web framework, pinned with the rest of its runtime closure | yes |
| Werkzeug | 3.1.9 | WSGI toolkit and development server; supplies `BadRequest` and the HTTP exceptions the error handlers use | yes |
| Jinja2 | 3.1.6 | the template engine whose autoescaping every template relies on | via `render_template` |
| itsdangerous | 2.2.0 | signs the session cookie that carries flash messages | no |
| MarkupSafe | 3.0.4 | escaping machinery behind Jinja autoescaping | no |
| click | 8.5.0 | command-line framework behind `flask --app app init-db` and `flask --app app seed-db` | yes |
| blinker | 1.9.0 | signal support Flask imports at start-up | no |

### 3.3.2 Test-Time Dependencies (`requirements-dev.txt`)

| Package | Pin | Role as stated in the manifest |
|---|---|---|
| pytest | 9.1.1 | the runner — fixtures, parametrization, plain asserts; uses Flask's own test client, so no plugin |
| pytest-cov | 7.1.0 | runs the suite under coverage and applies the gate configured in `pyproject.toml` |
| coverage | 7.17.0 | the measurement engine, run with branch measurement over the `app` package |
| iniconfig | 2.3.1 | parses the pytest configuration file |
| packaging | 26.3 | version parsing and comparison performed by pytest |
| pluggy | 1.7.0 | plugin hook machinery used by pytest and pytest-cov |
| Pygments | 2.21.0 | syntax highlighting for assertion output in the terminal |

`requirements-dev.txt` line 4 is `-r requirements.txt`, so installing the dev manifest installs all fourteen packages; the runtime filename is never installed alone, and its header says so.

### 3.3.3 Registry, Installation and Resolution

- **Registry:** PyPI, consumed by `pip`. The documented installation is a project-local virtual environment followed by `./.venv/bin/python -m pip install -q -r requirements-dev.txt` and `./.venv/bin/python -m pip check`, which prints `No broken requirements found.` and resolves fourteen pins (`blitzy/documentation/Project Guide - 3928cd2b-9d5b-40bf-b658-43434b51cc53.md`, §9.2).
- **No lockfile beyond the pins.** There is no `requirements.lock`, no `poetry.lock`, no `Pipfile.lock`, no `uv.lock` and no `[build-system]` in `pyproject.toml`. Exact `==` pins play the lockfile's role: a fresh install resolves to the same fourteen versions.
- **No integrity metadata.** Neither manifest carries `--hash`, a `--require-hashes` directive or a signed-artifact reference, so pin integrity rests on the version number and on the registry's transport security rather than on hash verification.
- **Nothing is vendored.** `app/static/` holds one hand-written stylesheet and no third-party asset; there is no `package.json`, no `node_modules`, no `.gitmodules` and no copied library source anywhere in the tree.
- **The project itself declares no dependencies.** `pyproject.toml` has no `dependencies` key and no `[build-system]` table, so the package metadata does not restate the runtime set — a `pip install .` of this project would install Flask nowhere. The manifests are the only installation path the documentation uses.

### 3.3.4 Version Verification and Observed Deviation

The pins are authoritative. Verified against package metadata on the inspection host:

| Package | Pinned | Observed on host | Note |
|---|---|---|---|
| Flask | 3.1.3 | 3.1.3 | matches |
| Jinja2 | 3.1.6 | 3.1.6 | matches |
| itsdangerous | 2.2.0 | 2.2.0 | matches |
| MarkupSafe | 3.0.4 | 3.0.4 | matches |
| pluggy | 1.7.0 | 1.7.0 | matches |
| Pygments | 2.21.0 | 2.21.0 | matches |
| iniconfig | 2.3.1 | 2.3.1 | matches |
| click | 8.5.0 | 8.5.1 | newer than the pin; still satisfies Flask's `click>=8.1.3` |
| pytest | 9.1.1 | 9.2.0 | newer than the pin |
| packaging | 26.3 | 26.4 | newer than the pin |
| pytest-cov, coverage | 7.1.0, 7.17.0 | not installed | the coverage gate cannot run there |

This is an environment deviation, not a repository fact: a host whose packages predate or postdate the pins still runs the application, because every floor is satisfied, but only the pinned set reproduces the documented results. With `pytest-cov` absent, the configured `addopts` (`--cov=app …`) cannot be applied, so a run on such a host needs `-o addopts=""` or `--no-cov`; `tests/test_config.py` was executed that way here and passed.

### 3.3.5 Deliberately Absent from the Dependency Set

| Category | What is not present | How that was established |
|---|---|---|
| ORM or migration framework | SQLAlchemy, Flask-SQLAlchemy, Alembic | absent from both manifests; SQL lives only in `app/services/*.py` and `app/schema.sql` |
| Form and CSRF libraries | WTForms, Flask-WTF | absent from both manifests; parsing is `app/validation.py`, and no form carries a token field |
| Flask extensions of any kind | e.g. Flask-Login, Flask-Migrate, Flask-Caching | no `flask_*` import anywhere under `app/` |
| Production WSGI server | gunicorn, uvicorn, waitress | absent; the only run command is the Flask development server |
| HTTP client, mail, queue, cloud SDK | requests, httpx, smtplib, boto3, any broker client | no import of `urllib.request`, `http.client`, `socket`, `requests`, `smtplib` or a cloud SDK under `app/`, `seed.py` or `tests/` |
| Monitoring or telemetry SDK | Sentry, OpenTelemetry, Prometheus clients | absent from both manifests; logging is the standard-library module (`app/__init__.py`) |
| Frontend packages | any npm dependency, bundler or CSS framework | no `package.json`, no lockfile, no `@import`, no external `url()` in the stylesheet |
| Test plugins | pytest-flask and similar | `tests/conftest.py` states the omission and uses Flask's own test client |

### 3.3.6 Maintenance Posture

- **Upgrading is an edit, not a resolution.** A version change is a change to one of the fourteen `==` lines; nothing floats, so no install can silently move a transitive dependency.
- **Every pin carries its reason.** `requirements.txt` and `requirements-dev.txt` annotate each package with a one-line justification (`# …` after the pin, or a block above it), so removing a pin is a documented decision rather than a guess.
- **Licensing is undeclared in this repository.** There is no `LICENSE` file and `pyproject.toml` carries no `license` field or classifiers, so the terms of the fourteen third-party packages govern their use and the project's own distribution terms are unstated.
- **The closure is deliberately flat.** Every runtime pin is a package Flask requires directly; there is no transitive package that the project does not name, which keeps upgrade impact predictable.

## 3.4 Third-Party Services

The application calls no third-party service at runtime. There is no external API, no identity provider, no monitoring or telemetry endpoint and no cloud service: the process reads one SQLite file, writes one SQLite file, and answers HTTP on the interface the operator binds. The only third parties in the product's lifecycle are PyPI, which distributes the fourteen pins, and GitHub, which hosts the repository; neither is contacted by the running application.

### 3.4.1 Service Inventory

| Service category | Service used | Status in this system | Evidence |
|---|---|---|---|
| External APIs and integrations | none | No outbound call of any kind | No import of `urllib.request`, `http.client`, `socket`, `requests`, `smtplib`, a cloud SDK or a broker client under `app/`, `seed.py` or `tests/` |
| Authentication services | none — no identity provider, no OAuth/OIDC client, no SSO | No accounts exist; the session cookie carries flash messages only | `app/config.py` holds five keys, none of them a provider setting; no sign-in route in the twelve URL rules printed by `flask --app app routes` |
| Monitoring, APM and error tracking | none | Application logging through the standard library only | `app/__init__.py` lines 129–130 raise `app.logger` from `NOTSET` to `INFO`; lines 216–217 write one `INFO` and one `DEBUG` record; no handler, transport or SDK is configured |
| Cloud services and managed infrastructure | none — no AWS/GCP/Azure service, no object storage, no managed database, no queue | The runtime host is the operator's own machine, and the documented binding is `127.0.0.1` | No infrastructure-as-code, no cloud SDK, no credential read beyond `DATABASE` and `SECRET_KEY` |
| Email, SMS, chat and webhooks | none | The product produces no outbound event | No transport import; no notification code under `app/` |
| Payment, analytics, feature-flag or CDN services | none | No client script and no external asset request to carry one | No `<script>` or external URL in any of the 14 templates; the stylesheet has no `url()` or `@import` |
| Package registry (development-time) | PyPI | Source of the fourteen pins | `requirements.txt`, `requirements-dev.txt` |
| Source host (development-time) | GitHub | Repository hosting and pull-request merging | `git remote origin` is `https://github.com/irinakwulf/IWNewGH.git`; history contains merges of PRs #5, #6, #9 and #10 |

### 3.4.2 Authentication and Session Handling Without a Provider

Identity is deliberately out of scope (section 1.3), which removes the usual third-party dependency of a web application. What remains is a locally signed cookie:

| Element | Setting or mechanism | Source |
|---|---|---|
| Cookie signature | `itsdangerous` 2.2.0 signing under `SECRET_KEY` | `requirements.txt`; `app/config.py` |
| Key material | `SECRET_KEY` from the environment, falling back to `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` | `app/config.py` lines 32, 55 |
| Cookie flags | `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`; no `SESSION_COOKIE_SECURE` is set | `app/config.py` lines 55–58 |
| Cookie contents | Flash messages from the six success paths (`app/blueprints/tasks.py`, `app/blueprints/project.py`); no user identity, role or permission | `flash(...)` call sites |

The consequence is stated plainly: there is no external trust anchor and no token exchange, so no secret other than `SECRET_KEY` has to be provisioned, rotated or leaked. Equally, nothing verifies who is writing, and no CSRF token exists, which is why every documented run binds the development server to `127.0.0.1`.

### 3.4.3 Monitoring, Logging and Operational Visibility

Operational output is limited to the process's own log stream and the CLI's two confirmation lines:

| Signal | Where produced | Content |
|---|---|---|
| Start-up record (`INFO`) | `app/__init__.py` line 216 | names the event and the `DATABASE` setting, never the resolved path |
| Resolved path record (`DEBUG`) | `app/__init__.py` line 217 | the absolute database path, only when a caller raises the level |
| Schema bootstrap record (`INFO`) | `app/db.py` line 193 | the schema file that was applied |
| Seed record (`INFO`, `DEBUG`) | `app/db.py` lines 279–280 | the seed event, and the file written at `DEBUG` |
| CLI confirmations | `app/db.py` lines 254, `seed.py` | `Initialized the database.`, `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| Error surfaces | `app/__init__.py` lines 182–214 | in-shell 400/404/500 pages that disclose no path, query or traceback |

There is no aggregated log sink, no metrics endpoint, no health or readiness endpoint and no alerting rule in the repository — the route map contains only the three application blueprints plus `static`. Failures are visible to whoever is watching the terminal that runs `flask --app app run`, and to nobody else.

### 3.4.4 Security Implications of the Absence

| Implication | Effect | Where it is visible |
|---|---|---|
| No egress path | The process cannot exfiltrate data or be steered by a remote endpoint; nothing in the dependency set could open an outbound connection | `requirements.txt`; absence of any HTTP client import |
| No third-party data processor | Task, comment, member and project text never leaves the host — it lives in one SQLite file | `app/schema.sql`, `app/db.py` |
| No credential store to secure | Only `SECRET_KEY` matters, and its default is visibly fake, so an unconfigured deployment has forgeable session cookies | `app/config.py` line 32 |
| No external identity means no authorization layer | Anyone who can reach the port can write; acceptable only under the loopback-only posture | Section 1.3 exclusions; documented run command binding `127.0.0.1` |
| No monitoring means no detection | A failure (for example an exhausted SQLite write lock) surfaces as the 500 page and a console record, with no alert behind it | `app/__init__.py`; `app/db.py` (`BUSY_TIMEOUT_SECONDS`) |
| No CDN and no third-party asset | The rendered page requests nothing it does not serve itself; the favicon is an empty `data:` URI precisely so no external request occurs | `app/templates/base.html` |

## 3.5 Databases &amp; Storage

One file is the entire data tier. Taskboard stores everything in a single SQLite database opened through the standard-library `sqlite3` module — there is no database server, no second engine, no cache tier, no object store and no search index. Session state is not stored either: it is a signed cookie. SQLite 3.45.1 is the engine version measured on this checkout, and the project's only stated engine floor is 3.24, for the upsert in `app/services/projects.py` line 67.

### 3.5.1 Primary Datastore

| Attribute | Value | Source |
|---|---|---|
| Engine | SQLite, embedded, single file | 3.45.1 reported by `sqlite3.sqlite_version` on this checkout |
| Driver | `sqlite3` from the CPython standard library — no third-party driver | `app/db.py`, `app/models.py`, `seed.py` |
| File | `instance/taskboard.sqlite3` by default | `app/config.py` line 35 (`DEFAULT_DATABASE`) |
| Override | `DATABASE` environment variable, absolute or relative to the repository root | `app/config.py` lines 54–62; `app/config.py` `resolve_database_path` |
| Journal mode | WAL, set on every connection | `app/db.py` line 132 |
| Foreign keys | Enforced per connection with `PRAGMA foreign_keys = ON` | `app/db.py` line 128 |
| Lock wait | 30-second busy timeout on the connection | `app/db.py` line 62 (`BUSY_TIMEOUT_SECONDS = 30.0`) |
| Schema | 4 tables, 4 indexes, constraints inline | `app/schema.sql` |
| Secondary database | none | no other connection string, engine or driver appears in the tree |
| Cache, queue, session store | none | no cache client in the manifests; sessions are signed cookies |
| Object or file storage | none | no upload, no `send_file`, no blob client under `app/` |

### 3.5.2 Location Resolution and Directory Creation

The configured value is resolved to an absolute path against the repository root — `os.path.dirname(app.root_path)` — not against Flask's `app.instance_path`, and the absolute result is written back into `app.config["DATABASE"]` before anything opens it (`app/__init__.py` lines 135–139). Two reasons are recorded in the code and both matter operationally:

- `DEFAULT_DATABASE`, the `instance/` rule in `.gitignore` and the documented commands are all fixed relative to the repository root, so resolving from there keeps them pointing at one file (a relative `DATABASE` means the same file whatever directory the process runs in).
- `instance_path` follows wherever the package is resolved from, so for an installed distribution it shifts to `<prefix>/var/app-instance` and leaves the documented location.

The folder is created with `os.makedirs(..., exist_ok=True)`; a failure there, and any `sqlite3.Error` from applying the schema, is translated into a `click.ClickException` naming the setting, the resolved path, the library's reason and the fix (`app/db.py` `unusable_database_error`), so the CLI prints one line instead of a traceback. Nothing is created, repaired or deleted beyond the database's own folder.

### 3.5.3 Connection Model and Pragmas

```mermaid
flowchart TD
    subgraph TouchPoints["Entry points that reach the file"]
        RequestEntry["HTTP request: blueprint calls exactly one service function"]
        FactoryEntry["Start-up: create_app runs ensure_schema"]
        CliEntry["flask --app app init-db or seed-db"]
        SeedEntry["seed.seed_database(path) from the CLI and the test fixtures"]
    end
    GetDBNode["get_db(): one connection per application context"]
    ConnectNode["sqlite3.connect(DATABASE, timeout=30.0)"]
    PragmasNode["row_factory = sqlite3.Row; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL"]
    ServicesNode["Five service modules run parameterized static SQL"]
    SchemaNode["app/schema.sql read through open_resource, applied with executescript"]
    FileNode[("instance/taskboard.sqlite3")]
    SidecarNode["-wal and -shm sidecars while WAL is active"]
    TeardownNode["teardown_appcontext: close_db()"]

    RequestEntry --> GetDBNode
    FactoryEntry --> GetDBNode
    CliEntry --> GetDBNode
    GetDBNode --> ConnectNode
    ConnectNode --> PragmasNode
    PragmasNode --> ServicesNode
    ServicesNode --> FileNode
    CliEntry --> SchemaNode
    SchemaNode --> FileNode
    SeedEntry -->|"its own connection outside any app context"| FileNode
    GetDBNode --> TeardownNode
    FileNode --> SidecarNode
```

| Element | Setting | Scope | Why it is set |
|---|---|---|---|
| Connection lifetime | one per application context, cached on `flask.g` under the constant `_DB_KEY = "db"` | per request or per CLI command | a page that reads a task, its comments and its assignee uses one handle (`app/db.py` lines 105–134) |
| Row access | `row_factory = sqlite3.Row` | per connection | services read columns by name, so a query's column order cannot break a caller (`app/models.py` `_column`) |
| Referential integrity | `PRAGMA foreign_keys = ON` | per connection (SQLite defaults it off) | makes the schema's `REFERENCES` and `ON DELETE CASCADE` real |
| Concurrency | `PRAGMA journal_mode = WAL` | stored in the file | a reader works from the last committed snapshot while a writer holds the lock, which is exactly the dashboard's aggregate read |
| Lock wait | `sqlite3.connect(..., timeout=BUSY_TIMEOUT_SECONDS)` | per connection | SQLite's own default is five seconds; a seed run or another tool holding the file can outlast it. The module records that the connect timeout *is* the busy handler, so no `PRAGMA busy_timeout` is added |
| Teardown | `app.teardown_appcontext(close_db)` | application | closes the handle when the context ends, tolerant of a context that never opened one |
| Id discipline | `is_sqlite_integer` before binding a key | every primary-key read and write | an out-of-range bind raises `OverflowError` instead of matching no row |

`seed.py` is the deliberate exception to the single-connection rule: it opens its own connection to the path it is handed, through `contextlib.closing`, because the `seed-db` command and the test fixtures both call it outside a request (`seed.py` line 349).

### 3.5.4 Schema, Integrity Rules and Indexes

`app/schema.sql` is the single home of the DDL, and three callers execute it — the `init-db` command, the start-up check that builds a missing schema, and `seed.py` — so no Python code restates a table.

| Table | Rows | Integrity enforced in the schema | Read paths served |
|---|---|---|---|
| `project` | exactly one — `CHECK (id = 1)` | both dates are `GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`, `>= '0001-01-01'` and `IS date(...)`; `created_at`/`updated_at` default to `datetime('now')` | primary key lookup by the dashboard and the project screen |
| `member` | five, from the sample data | `name` and `role` bounded to 1–80 characters; `email` UNIQUE (it is how the dataset names an assignee or author) | `ORDER BY name, id` list, primary-key existence check |
| `task` | unbounded | `status` closed to `pending`/`in_progress`/`completed`; `deadline` nullable ISO date; `assignee_id` nullable with `REFERENCES member(id)`; `project_id` nullable with `REFERENCES project(id)` | `idx_task_status`, `idx_task_assignee`, `idx_task_deadline` |
| `comment` | unbounded | `task_id` and `author_id` required; `ON DELETE CASCADE` keeps no comment alive after its task | `idx_comment_task` |

Character bounds and messages that a form posts live in `app/validation.py` instead, because that module also owns the reviewer-facing sentence; rules no form posts — the single project row, the 1–80 member bounds, date validity, the status enumeration, the comment cascade — live in the schema. The file begins with child-first `DROP TABLE IF EXISTS` statements, so executing it twice leaves the same four tables and four indexes and it doubles as a complete reset.

### 3.5.5 Persistence Strategy and Data Lifecycle

| Stage | Mechanism | Behaviour |
|---|---|---|
| First start on a fresh checkout | `db.ensure_schema()` inside an application context | looks for the `task` table in `sqlite_master`; if absent, applies the whole DDL, so the dashboard, task list and project screen render empty states with zero counts with no manual step |
| Explicit reset | `flask --app app init-db` | re-executes the DDL: tables recreated, no rows, prints `Initialized the database.` |
| Sample data | `flask --app app seed-db` → `seed.seed_database(path)` | drops and recreates through the same DDL, then writes 1 project, 5 members, 12 tasks and 8 comments in one transaction, printing `Seeded 1 project, 5 members, 12 tasks, 8 comments.`; deadlines are day offsets from the run date, so the buckets always have members |
| Request writes | service functions | each write is one statement (plus read-back) followed by `commit()`; a rejected submission writes nothing |
| Read consistency | `BEGIN DEFERRED` in `app/services/metrics.py` line 90 | the dashboard's grouped aggregate and its `COUNT(*)` read one snapshot; the function rolls back only when it started the transaction |
| Versioning | none | the schema is created, not migrated: an older file has no upgrade path, and the DDL is re-applied rather than altered |
| Durability | the file itself | `instance/`, `*.sqlite3`, `*.sqlite3-wal`, `*.sqlite3-shm` and `*.sqlite3-journal` are all gitignored, so the database and its sidecars are treated as disposable and rebuildable by one command |

### 3.5.6 Caching and Secondary Storage

There is no caching layer of any kind, and no second place where data lives:

- **No cache tier.** No Redis, Memcached or in-process cache package is declared, and nothing under `app/` memoizes query results. The dashboard recomputes its four figures on every render from the `task` table, so no stored counter can go stale (`app/services/metrics.py`).
- **Request-scoped memoization only.** Two values are cached for the duration of one request on `flask.g`: the SQLite connection (`app/db.py`) and the reference day that deadline buckets and deadline indicators both read (`app/templating.py` `reference_day`). Neither outlives the request, and neither is a cache of stored data.
- **No server-side session store.** The session is a client-side signed cookie produced by Flask with `itsdangerous`; the database holds no session table and the cookie carries only flash messages.
- **No CDN and no static tier.** `app/static/css/app.css` is served by Flask's own `static` endpoint from the installed package; the page requests no font, image, icon or third-party asset, and the favicon is an empty `data:` URI so the browser makes no additional request.
- **No backup, export or archive path.** Nothing copies the file, and `DELETE` appears nowhere in the application; rebuilding is the only recovery path, and it restores the sample dataset rather than prior state.

### 3.5.7 Operating Envelope of the Data Tier

The storage design is bounded in four ways that follow directly from the settings above: one writer at a time against one file; readers that do not block on that writer because of WAL; a 30-second ceiling on how long any statement may wait for a lock, after which the request ends on the 500 page rather than in a retry; and no pagination or retention rule, so every task row is read and rendered on the list page. Backups, replication and multi-file partitioning are the operator's responsibility, and section 1.3 records a second database engine as uncovered scope.

## 3.6 Development & Deployment

Development is a virtual environment, a pinned install, the Flask CLI and a pytest run. There is no build system, no container image, no infrastructure as code and no pipeline: the repository has no `Dockerfile`, no `.github/workflows`, no `*.yml`, no `*.tf` and no `Makefile`, and the only automated check is the one an operator starts by hand.

```mermaid
flowchart LR
    subgraph Provision["Provision the environment"]
        VenvNode["python3 -m venv .venv"]
        InstallNode["./.venv/bin/python -m pip install -q -r requirements-dev.txt"]
        CheckNode["pip check: No broken requirements found."]
    end
    subgraph Bootstrap["Bootstrap the database and run"]
        InitNode["flask --app app init-db"]
        SeedNode["flask --app app seed-db"]
        RunNode["flask --app app run --host 127.0.0.1 --port 5000"]
    end
    subgraph Verify["Manual verification"]
        CompileNode["python -m compileall -q app seed.py Welcome.py"]
        PytestNode["python -m pytest: 14 pins, 85% branch gate"]
        RoutesNode["flask --app app routes: the 12 rules"]
    end
    VenvNode --> InstallNode
    InstallNode --> CheckNode
    CheckNode --> InitNode
    CheckNode --> CompileNode
    InitNode --> SeedNode
    SeedNode --> RunNode
    CompileNode --> PytestNode
    PytestNode --> RoutesNode
    RunNode --> RoutesNode
```

### 3.6.1 Development Tools

| Tool | Version or invocation | Role | Source |
|---|---|---|---|
| CPython | 3.12 or newer; 3.12.3 measured on this checkout, 3.13.18 in the guide's runs | the only interpreter | `pyproject.toml` line 5; `Project Guide - 3928cd2b-…md` §9.1 |
| `venv` / pip | `python3 -m venv .venv`, then `./.venv/bin/python -m pip install -r requirements-dev.txt` | project-local environment; `pip check` reports `No broken requirements found.` | `Project Guide - 3928cd2b-…md` §9.2 |
| Flask CLI | `python -m flask --app app run | init-db | seed-db | routes` | the application's only operational interface; `routes` prints the twelve URL rules | `app/db.py`; verified on this checkout |
| pytest | `python -m pytest` (9.1.1 pinned) | verification, with the coverage gate applied from `pyproject.toml` | `requirements-dev.txt`; `pyproject.toml` |
| `compileall` | `python -m compileall -q app seed.py Welcome.py` | the only static check: exit 0 means the 27 Python modules compile | `Project Guide - 3928cd2b-…md` §9.3 |
| git and GitHub | `origin` is `https://github.com/irinakwulf/IWNewGH.git`; history shows merged pull requests | version control and review | `git remote -v`, `git log` |

The interpreter is always invoked as `./.venv/bin/python -m …`, and the guides state why: a bare `pip install` fails on a system Python protected by PEP 668, and a bare `pytest` is not on `PATH`.

Deliberately absent from the toolchain: no linter or formatter (no ruff, flake8, black or isort configuration), no type checker (mypy or pyright), no pre-commit hooks, no `Makefile`, `tox.ini` or `noxfile.py`, and no test-coverage badge or reporting service. The guides state that none should be added, so code style and type annotations are conventions the modules document rather than tools enforce.

### 3.6.2 Build System

| Aspect | Reality in this repository | Evidence |
|---|---|---|
| Build backend | none declared — `pyproject.toml` carries a `[project]` table and three `[tool.*]` tables, and no `[build-system]` | `pyproject.toml` |
| Declared dependencies in metadata | none — the `[project]` table has no `dependencies` key | `pyproject.toml`; `requirements.txt` is the only dependency path |
| Compilation, bundling or transpilation | none for the application; CSS, HTML and Jinja templates are served as authored | `app/static/` holds one stylesheet and no build configuration |
| Packaging artefact | only relevant if someone runs `pip install .`, which `.gitignore` anticipates (`*.egg-info/`, `build/`, `dist/` would then appear) | `.gitignore` comments on the distribution rules |
| Build step in the development loop | none — install the pins, run the CLI, reload the browser | `Project Guide - edb81910-…md` run steps |

### 3.6.3 Test Tooling and the Quality Gate

`pyproject.toml` owns the whole test configuration; no separate `pytest.ini`, `tox.ini` or `setup.cfg` exists.

| Setting | Value | Location |
|---|---|---|
| Test discovery | `testpaths = ["tests"]` | `[tool.pytest.ini_options]` |
| Import path | `pythonpath = ["."]`, so `app` and `seed` import from the repository root under both `python -m pytest` and a bare `pytest` | `[tool.pytest.ini_options]` |
| Default arguments | `addopts = "--cov=app --cov-branch --cov-report=term-missing"` | `[tool.pytest.ini_options]` |
| Coverage measurement | `branch = true`, `source = ["app"]` | `[tool.coverage.run]` |
| Coverage floor | `fail_under = 85` with `precision = 2`, so an 84.5–85% total cannot round into a pass | `[tool.coverage.report]` |
| Reporting | `show_missing = true`; `exclude_lines` for `pragma: no cover` and the `if __name__ == .__main__.:` guard | `[tool.coverage.report]` |
| Suite shape | `conftest.py` plus 8 `test_*.py` modules, 8,260 lines, 225 test functions yielding 503 parametrized cases | `tests/` (line counts measured with `wc -l`) |
| Isolation | one temporary SQLite database per test via `tmp_path`; no test touches `instance/taskboard.sqlite3`; no `pytest-flask` plugin and no `tests/__init__.py` | `tests/conftest.py` |
| Narrow runs | need `--no-cov` (or `-o addopts=""`), because the default `addopts` always applies `--cov=app` | `Project Guide - 3928cd2b-…md` §9.7 |

The gate is applied by the run itself: the documented whole-package command is `CI=true ./.venv/bin/python -m pytest -q`, and the guide records `503 passed` with `TOTAL 99.62%` against the 85% floor.

### 3.6.4 Containerization and Infrastructure as Code

| Artefact class | Present | How absence was established |
|---|---|---|
| Container definition (`Dockerfile`, `Containerfile`, `docker-compose.yml`) | no | a whole-tree search for `Dockerfile*`, `*.yml` and `*.yaml` returns nothing |
| Container runtime configuration or registry reference | no | no manifest, no entrypoint script, no `.dockerignore` |
| Infrastructure as code (Terraform, CloudFormation, Pulumi, CDK, Ansible) | no | no `*.tf`, `*.template`, playbook or CDK source |
| Orchestration manifests (Kubernetes, ECS, Helm) | no | no chart, `kustomization.yaml` or task definition |
| Process manager or service unit (`Procfile`, systemd unit, supervisor config) | no | no such file at any depth |
| Environment file | no `.env` in the tree; `.gitignore` excludes `.env` and `.env.*` | `.gitignore` |

Nothing needs containerizing in the delivered design: the runtime is one interpreter, one file and one process, with no service dependency to compose.

### 3.6.5 CI/CD

There is no CI/CD configuration. `.github/` does not exist, so no workflow runs on push or pull request, and no build, test, lint or deploy step is defined anywhere in the tree.

What the repository does show is a GitHub-based review workflow that merges into `main`: the history contains merge commits for pull requests #5, #6, #9 and #10 on the `Member_121526` branch, and the remote is `https://github.com/irinakwulf/IWNewGH.git`. The quality gate is therefore an operator action — the documented pre-handoff run — rather than an enforced pipeline gate, and `.pytest_cache/`, `.coverage`, `htmlcov/` and `coverage.xml` are gitignored so run artefacts never reach a commit.

### 3.6.6 Deployment and Run Configuration

| Concern | Current state | Source |
|---|---|---|
| Run command | `./.venv/bin/python -m flask --app app run --host 127.0.0.1 --port 5000` | `Project Guide - 3928cd2b-…md` §9.5 |
| Application server | Flask's development server (Werkzeug); no production WSGI server is pinned or configured | `requirements.txt`; `app/__init__.py` |
| Bind interface | `127.0.0.1` only, in every documented command | guides' run steps |
| Configuration | environment variables `DATABASE` and `SECRET_KEY`; both have working defaults, so the application starts unconfigured | `app/config.py` |
| Pre-deployment requirements | a real `SECRET_KEY`, a production WSGI server, and — before any shared exposure — authentication and CSRF protection, which do not exist | `app/config.py`; section 1.3 exclusions |
| Database preparation | none required: start-up applies the schema; `seed-db` adds the sample data | `app/__init__.py` (`ensure_schema`); `app/db.py` |
| Operational evidence | two start-up log records plus the schema and seed records; no health endpoint to poll | `app/__init__.py`; `app/db.py` |
| Failure reporting | a misconfigured `DATABASE` prints one `Error: …` line and exits 1 instead of a traceback | `app/db.py` `unusable_database_error` |

Deployment beyond a single loopback-bound process is out of scope by decision, not omission: section 1.3 records the production WSGI server, pipeline, migrations and monitoring as excluded, and the delivery guide treats each as new scope rather than unfinished work.

## 3.7 References

Every claim in this section was taken from the repository or from package metadata installed on this checkout. No web search was needed: the external facts in 3.2.3 (each dependency's `Requires-Python` and `Requires-Dist`) were read from the installed distributions themselves.

### 3.7.1 Repository Sources Cited

- `pyproject.toml` — package metadata (`taskboard` 0.1.0, `requires-python = ">=3.12"`, no `[build-system]`, no `dependencies`), the pytest options (`testpaths`, `pythonpath`, `addopts`) and the coverage gate (`branch`, `source`, `fail_under = 85`, `precision = 2`, `show_missing`, `exclude_lines`).
- `requirements.txt` — the seven exact runtime pins with their one-line purposes and the instruction to install through `requirements-dev.txt`.
- `requirements-dev.txt` — the seven additional test-time pins, the `-r requirements.txt` include on line 4, and the documented suite invocation.
- `pyproject.toml` / `requirements*.txt` (jointly) — that fourteen pins are the entire dependency record and that no ORM, form library, extension, WSGI server, HTTP client or monitoring SDK is declared.
- `.gitignore` — that `instance/`, `*.sqlite3` and the `-wal`, `-shm`, `-journal` sidecars are excluded, as are `.env` files and the build output a `pip install .` would produce.
- `README.md` — the 17-byte placeholder `NEW PRODUCT TEST`, establishing that the root carries no stack documentation.
- `Welcome.py` — the 27-byte `print("Welcome to Blitzy")`, a non-product entry point imported by nothing.
- `seed.py` — the stdlib-only loader (`contextlib`, `datetime`, `sqlite3`, `pathlib`), `SCHEMA_PATH` at line 36, its own connection at line 349, the `executescript` of `app/schema.sql` at line 366, and the day-offset sample dataset.
- `app/__init__.py` — the factory: `Flask(__name__, instance_relative_config=True)`, configuration layering, the logger level at lines 129–130, database path resolution at lines 135–139, `db`/`templating` wiring, the five Jinja globals, schema bootstrap, blueprint registration, the four error handlers, `_task_id_for_write_action` and the start-up records at lines 216–217.
- `app/config.py` — the five-key mapping, `DEFAULT_DATABASE` at line 35, `DEV_SECRET_KEY`, the `DATABASE`/`SECRET_KEY` environment reads, the `SESSION_COOKIE_SAMESITE`/`SESSION_COOKIE_HTTPONLY` flags and `resolve_database_path`.
- `app/db.py` — the only `sqlite3.connect` call under `app/`, `sqlite3.Row`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `BUSY_TIMEOUT_SECONDS = 30.0`, `is_sqlite_integer`, `ensure_schema`, `unusable_database_error`, and the `init-db` / `seed-db` commands registered once by `init_app`.
- `app/schema.sql` — the four tables, four indexes, `CHECK (id = 1)`, the date `GLOB` checks, the closed status enumeration, `ON DELETE CASCADE`, `datetime('now')` defaults and the child-first drops.
- `app/models.py` — the four frozen dataclasses and the `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS` vocabularies.
- `app/templating.py` — the four filters and two globals registered in `init_app` (lines 342–347), `reference_day`, `app_path` (lines 304–330) and the documentation of the `Host`-header failure that `app_path` exists to survive.
- `app/validation.py` — the parsers' `Mapping`-based contract, the `Form`/`Query` `TypeAlias` declarations at lines 89–90, and the standard-library imports that show no regular expression parses request input.
- `app/blueprints/dashboard.py`, `app/blueprints/tasks.py`, `app/blueprints/project.py`, `app/blueprints/__init__.py` — the three blueprint objects, the seven view functions over nine endpoints, and the six success flashes including the f-string status message at `tasks.py` line 474.
- `app/services/tasks.py`, `app/services/comments.py`, `app/services/projects.py`, `app/services/members.py`, `app/services/metrics.py`, `app/services/__init__.py` — static parameterized SQL, the per-write commit-and-read-back pattern, the `BEGIN DEFERRED` read snapshot at `metrics.py` line 90, and the 3.24 engine comment at `projects.py` line 67.
- `app/static/css/app.css` — the 898-line hand-written stylesheet: the `:root` block at lines 29–135 with 59 unique custom properties, the `:focus-visible` ring at lines 329–334, `display: contents` at line 448 and the single `@media (max-width: 640px)` at line 862.
- `app/templates/` and `app/templates/base.html` — the 14-template tree, the Jinja tag and filter inventory (extends, block, include, macro, from-import, set, with, for, if; `default`, `length`, `string`, `replace` plus the four project filters), the UTF-8 and viewport metadata, the single stylesheet link and the empty `data:` favicon.
- `app/static/` — containing only `css/`, proving no JavaScript, image, font or vendored asset folder exists.
- `tests/conftest.py` — the four chained fixtures, `TEST_SECRET_KEY`, the per-test `tmp_path` database, Flask's own `test_client()` and the explicit statement that `pytest-flask` is not used.
- `tests/` — the nine files and 8,260 lines that establish the suite's shape (225 test functions over 503 parametrized cases), plus `tests/test_config.py` executed on this checkout with the configured `addopts` suppressed.
- `blitzy/documentation/Project Guide - 3928cd2b-9d5b-40bf-b658-43434b51cc53.md` — the recorded prerequisites (§9.1, including runs on CPython 3.13.18), the fourteen-pin install and `pip check` (§9.2), the `compileall` check (§9.3), the `init-db`/`seed-db` commands (§9.4), the run command and route listing (§9.5) and the pytest gate invocation (§9.7).
- `blitzy/documentation/Project Guide - edb81910-6bfc-43b6-9d36-98820f6a276c.md` — the run steps bound to `127.0.0.1` (line 125 region and line 290), the loopback-only risk acceptance (line 204) and the statement that the application has no external integrations.
- `blitzy/documentation/Technical Specifications.md` — the existing chapters 1–2 used to keep this section's terminology consistent with the rest of the document.

### 3.7.2 Measured Environment Facts

| Measurement | Command or method | Result |
|---|---|---|
| Interpreter | `python3 -VV` | CPython 3.12.3 |
| SQLite engine | `sqlite3.sqlite_version` | 3.45.1 |
| Dependency metadata | `importlib.metadata` for all fourteen pins | the `Requires-Python` and `Requires-Dist` values quoted in 3.2.3 |
| Installed versions | `importlib.metadata.version` per package | pins matched except click 8.5.1, pytest 9.2.0 and packaging 26.4; `pytest-cov` and `coverage` absent (reported in 3.3.4) |
| Route map | `python3 -m flask --app app routes` | twelve rules: `dashboard.index`, `project.view`, `static`, and nine `tasks.*` rules over four endpoints |
| Third-party import surface | import lines across `app/`, `seed.py`, `tests/` | `flask`, `werkzeug`, `click`, `pytest` — nothing else |
| Absence of build, container, IaC and pipeline files | whole-tree file search for `Dockerfile*`, `*.yml`, `*.yaml`, `*.tf`, `package.json`, `*.js`, `*.ts`, lockfiles, `Makefile`, `setup.py` | only `pyproject.toml` matched |
| Version control | `git remote -v`, `git log`, `git branch --show-current` | `origin` `https://github.com/irinakwulf/IWNewGH.git`; merges of PRs #5, #6, #9, #10; branch `Member_121526` |

### 3.7.3 Reference Default Stack Reconciliation

The default technology stack supplied as a starting reference describes a multi-platform cloud product. Two of its sixteen entries match this repository; the rest have no counterpart, and the repository's own stack supplies ten capabilities the reference does not name (Werkzeug, Jinja2, MarkupSafe, itsdangerous, click, blinker, SQLite, pytest, pytest-cov, coverage).

| Reference item | Adopted | What the repository actually uses | Established by |
|---|---|---|---|
| Backend language — Python | Yes | CPython 3.12 or newer; 16 modules under `app/` plus `seed.py` | `pyproject.toml` line 5; `python3 -VV` |
| Backend framework — Flask | Yes | Flask 3.1.3, the only framework, with three blueprints and no extensions | `requirements.txt`; `app/__init__.py` |
| Database — MongoDB | No | SQLite 3.45.1 in one file through the standard-library `sqlite3` module; no Mongo driver, no `pymongo` import, no connection string | `app/db.py`; `app/schema.sql`; import search |
| Authentication — Auth0 | No | No authentication, identity provider, OAuth/OIDC client or token exchange anywhere; the session carries flash text only | `app/config.py`; route map; 3.4.2 |
| AI framework — LangChain | No | No model integration, prompt, embedding or vector store; the strings `langchain` and `openai` appear in no Python, SQL, template, stylesheet or manifest file | `requirements*.txt`; text search |
| Web frontend — React with TypeScript | No | Server-rendered Jinja2 templates with form posts; no JavaScript or TypeScript file, no bundler, no `package.json` | `app/templates/`; file census |
| CSS framework — TailwindCSS | No | One hand-written 898-line stylesheet with 59 `:root` custom properties and no framework class vocabulary | `app/static/css/app.css` |
| Mobile / cross-platform — React Native with TypeScript | No | No mobile client; the only responsive behaviour is the single 640 px media query | `app/static/css/app.css` line 862 |
| iOS — Swift | No | No Swift source file exists | file census |
| Android — Kotlin | No | No Kotlin source file exists | file census |
| macOS — Objective-C | No | No Objective-C source file exists | file census |
| Desktop — ElectronJS | No | No Node.js project, `package.json` or main-process file exists | file census |
| Cloud platform — AWS | No | No AWS SDK, service reference, bucket, managed database or credential; storage is a local file and there is no egress path | `requirements*.txt`; text search; 3.4.1 |
| Containerization — Docker | No | Virtual environment plus the Flask CLI; no `Dockerfile`, `.dockerignore` or compose file | 3.6.4 |
| Infrastructure as Code — Terraform | No | No `*.tf` or `*.tfvars` file and no provisioning tool of any kind | file census |
| CI/CD — GitHub Actions | No | No `.github/` directory and no workflow file; the coverage gate exists only as `pyproject.toml` configuration and is run by hand | 3.6.5; `pyproject.toml` |

The runtime surface that results is seven pinned packages, one SQLite file, one interpreter and one stylesheet — with the standard library covering configuration, dates, logging, value objects and database access.

# 4. Process Flowchart

## 4.1 System Workflows

Taskboard executes no client-side process. Every control in `app/templates/` is a link or a form submit — the tree contains no `<script>` element, no inline event handler and no autosubmitting select — so each workflow is one synchronous HTTP request handled by a single Python process and answered with rendered HTML. The request boundary, the only place state changes, is therefore where every flowchart in this section begins and ends.

A second structural fact governs the shape of every flow: a view parses the request, calls **exactly one** service function, and then chooses between three exits — flash-and-redirect on success, re-render the same form at HTTP 200 with per-field messages on a rejected data-entry post, or `abort` with 400/404 for a malformed parameter or an unknown task id. That contract is stated in `app/blueprints/tasks.py:14-25`, `app/blueprints/project.py:6-11` and `app/services/__init__.py`, and it is what makes the flows below uniform.

### 4.1.1 Core Business Processes

#### 4.1.1.1 End-to-End User Journeys

Five view templates render the seven screens the product exposes, and the routes binding them are fixed by the application's own URL map: `/` (`dashboard.index`), `/tasks` (`tasks.list`), `/tasks/new` and `POST /tasks` (`tasks.create`), `/tasks/<int:task_id>` (`tasks.detail`), `/tasks/<int:task_id>/edit` and `POST /tasks/<int:task_id>` (`tasks.edit`), `POST /tasks/<int:task_id>/status`, `POST /tasks/<int:task_id>/assign`, `POST /tasks/<int:task_id>/comments`, and `/project` (`project.view`).

```mermaid
flowchart LR
    subgraph Screens["Screens rendered by the five view templates"]
        DASH["GET / - dashboard"]
        LIST["GET /tasks - task list"]
        NEW["GET /tasks/new - New task form"]
        EDIT["GET /tasks/id/edit - Edit task form"]
        DETAIL["GET /tasks/id - task detail"]
        PROJ["GET /project - project details"]
        ERR["errors/400, 404, 500 pages"]
    end
    DASH -->|"Total, Completed, Pending, In progress cards"| LIST
    DASH -->|"Create task or Create the first task"| NEW
    DASH -->|"Edit project details"| PROJ
    LIST -->|"Task title link"| DETAIL
    LIST -->|"Edit link on a row"| EDIT
    LIST -->|"Apply filters or Clear filters"| LIST
    DETAIL -->|"Edit task"| EDIT
    DETAIL -->|"Back to tasks"| LIST
    NEW -->|"Save task accepted: 302"| DETAIL
    EDIT -->|"Save task accepted: 302"| DETAIL
    PROJ -->|"Project details saved: 302"| PROJ
    LIST -.->|"out-of-set filter value: abort 400"| ERR
    DETAIL -.->|"unknown task id: abort 404"| ERR
```

Each journey below is stated with its start, its ordered steps and its two terminal outcomes, taken from the handlers that implement it.

| Journey | Start | Ordered steps | Terminal outcome |
|---|---|---|---|
| J1 Record the project | `GET /project` (empty form when no row exists) | `POST /project` → `parse_project_form` → `save_project` upsert → flash | 302 to `/project` with "Project details saved.", or 200 re-render with field messages |
| J2 Create a task | `GET /tasks/new` (Status preset to Pending) | `POST /tasks` → `parse_task_form(form, get_project())` → `create_task` → flash | 302 to `tasks.detail` for the new id with "Task created.", or 200 re-render |
| J3 Edit a task | `GET /tasks/<id>/edit` (fields prefilled) | `get_task` (404 if absent) → `POST /tasks/<id>` → `parse_task_form` → `update_task` → flash | 302 to `tasks.detail` with "Task updated.", or 200 re-render |
| J4 Triage the list | `GET /tasks` (optionally with `status`, `assignee`, `deadline`) | `parse_task_filters` → `reference_day` → `list_tasks` → `list_members` → `total_task_count` → render | 200 with the rows and the result line, or 400 naming every rejected parameter |
| J5 Change a status from a row | Status select plus "Update" inside a row's form | `POST /tasks/<id>/status` → existence check → closed-set check → `origin` hint → carried-filter re-validation → `set_status` → flash | 302 to the carried filtered list, or 302 to `tasks.detail` when `origin` is not `list` |
| J6 Assign from the detail page | Assignee select plus "Assign" | `POST /tasks/<id>/assign` → existence check → `resolve_member_id` (empty clears) → `set_assignee` → flash | 302 to `tasks.detail` with "Assignee updated." or "Task unassigned." |
| J7 Comment on a task | Add-comment form on the detail page | `get_task` (404) → `POST /tasks/<id>/comments` → `parse_comment_form` → `add_comment` → flash | 302 to `tasks.detail` with "Comment added.", or 200 re-render carrying the typed body |
| J8 Read the dashboard | `GET /` | `dashboard_metrics` inside one deferred transaction → `get_project` → render | 200 with four counts; each card links into the rows behind it |

J5 and J6 are the only journeys that begin from two screens. The list row posts `origin=list` with the three `filter_*` hidden inputs, the detail page posts `origin=detail`, and `_redirect_after_quick_action` (`app/blueprints/tasks.py:195-206`) uses the hint **only** to choose between two targets it builds itself with `url_for` — never as a URL. A missing or unrecognised hint falls through to the task's own page.

#### 4.1.1.2 System Interactions

Every request crosses the same six layers in the same order, and the layer that decides an outcome is fixed by that order, which is why no flow chart in this document has a layer-crossing shortcut.

| Step | Layer | What it does | Evidence |
|---|---|---|---|
| 1 | Werkzeug router | Matches method and path against the 12 URL rules; a method mismatch becomes a 405 | `app/__init__.py:197-214` |
| 2 | Blueprint view | Reads `request.args` on a read path or `request.form` on a write path | `app/blueprints/tasks.py:330`, `:379`, `:466`, `:501`, `:535`; `app/blueprints/project.py:91` |
| 3 | `app/validation.py` | Returns `(values, errors)`; `errors` empty exactly on acceptance | `app/validation.py:476-691` |
| 4 | One service function | Runs static parameterized SQL through `app.db.get_db()` | `app/services/tasks.py`, `comments.py`, `projects.py`, `members.py`, `metrics.py` |
| 5 | `app/db.py` + SQLite | One connection per application context on `flask.g`; WAL and a 30-second busy timeout | `app/db.py:105-134` |
| 6 | Jinja | Renders a frozen dataclass result through `base.html` and the view's template; autoescaping applies | `app/templates/base.html:1-79`, `app/templating.py:333-348` |

The number of statements per request follows directly from that division and is worth stating because it bounds every flow's cost. A rejected data-entry post executes **no** write statement and, for the project and comment forms, not even an existence read once the task is known to exist; an accepted write executes exactly one write statement, one `commit()`, and one read-back of the row it wrote.

| Request | Read statements | Write statements |
|---|---|---|
| `GET /` | 3 (grouped status aggregate, `COUNT(*)`, project row) plus `BEGIN DEFERRED` | 0 |
| `GET /tasks` | 3 (task list, member list, `COUNT(*)`) | 0 |
| `GET /tasks/<id>` | 3 (task, comments, member list) | 0 |
| `POST /tasks` accepted | 3 (project for the parser, project inside `create_task`, read-back) | 1 `INSERT` |
| `POST /tasks/<id>` accepted | 3 (existence, project for the parser, read-back) | 1 `UPDATE` |
| `POST /tasks/<id>/status` | 2 (existence, read-back) | 1 `UPDATE` |
| `POST /tasks/<id>/assign` | 3 (existence, member lookup, read-back) | 1 `UPDATE` |
| `POST /tasks/<id>/comments` | 4 (existence, member lookup, task probe in the service, read-back) | 1 `INSERT` |
| `POST /project` accepted | 1 (read-back after the upsert) | 1 `INSERT ... ON CONFLICT DO UPDATE` |

#### 4.1.1.3 Decision Points

| ID | Decision | Location | True branch | False branch |
|---|---|---|---|---|
| D1 | Does method and path match a URL rule? | Werkzeug, then `method_not_allowed` | View runs | `GET`/`HEAD` of a write-only task action → 302 to `tasks.detail`; else default 405 |
| D2 | Is the request a write (`POST`)? | `app/blueprints/tasks.py:376`, `:434`; `app/blueprints/project.py:90` | Parse and write path | Render the form (a `HEAD` probe takes this branch too, because Flask adds `HEAD` to every `GET` rule) |
| D3 | Did the parser return any error? | Each view | Data-entry post → re-render at 200; filter or quick action → `abort(400)` | Continue to the service call |
| D4 | Does the task id name a stored row? | `get_task` returns `None` → `abort(404)` | Continue | 404 page |
| D5 | Is the submitted status in the closed set? | `is_valid_status` | Continue | 400 with `status: Select a valid status.` |
| D6 | Is the submitted assignee empty? | `app/blueprints/tasks.py:501-506` | Clear the assignment (`member_id=None`) | Resolve the id; unresolvable → 400 `assignee_id: Select a team member from the list.` |
| D7 | Does the quick action carry `origin=list`? | `_origin()`, `app/blueprints/tasks.py:140-147` | Re-validate the three `filter_*` values (D8), then redirect to the filtered list | Redirect to `tasks.detail` |
| D8 | Do the carried filters pass `parse_task_filters`? | `_carried_filters`, `app/blueprints/tasks.py:150-180` | Write the change | 400 before any write |
| D9 | Is the status key absent from the submitted form? | `_status_value`, `app/validation.py:399-418` | Store `pending` | An empty or out-of-set value is an error, not a default |
| D10 | Does the deadline parse, and is it on or after the project start date? | `_deadline_value`, `app/validation.py:421-451` | Store the ISO text | Field message; the project row being `None` disables the lower bound |
| D11 | Does the end date precede the start date? | `parse_project_form`, `app/validation.py:522-531` | Accept | `End date cannot be earlier than the start date.` (suppressed when the start date itself did not parse) |
| D12 | Is the deadline bucket one of the four? | `list_tasks`, `app/services/tasks.py:196-224` | Append the predicate | `ValueError`, which no HTTP request can reach because `parse_task_filters` answers 400 first |
| D13 | Does the connection already hold a transaction? | `dashboard_metrics`, `app/services/metrics.py:88-90` | Join it | `BEGIN DEFERRED` and roll it back in `finally` |
| D14 | Does the `task` table already exist? | `ensure_schema`, `app/db.py:211-218` | Return `False`, apply nothing | Execute the whole DDL, return `True` |

#### 4.1.1.4 Error Handling Paths

| Trigger | Response | Rendered by |
|---|---|---|
| Filter value outside its control's set (`status`, `assignee`, `deadline`) | 400; description joins every rejected parameter as `<parameter>: <message>` with `; ` | `_bad_request`, `app/blueprints/tasks.py:122-137` → `errors/400.html` |
| Quick action's status or assignee outside its set | 400 with `status: Select a valid status.` or `assignee_id: Select a team member from the list.` | `app/blueprints/tasks.py:111-112`, `:468`, `:506` |
| Task id names no row, including an id outside SQLite's 64-bit range | 404 | `abort(404)` at `app/blueprints/tasks.py:403`, `:430`, `:464`, `:499`, `:533` → `errors/404.html` |
| Rejected data-entry post (project, task, comment) | 200 re-render with the submitted values and one message per offending field | `parse_*_form` → the same template |
| `GET`/`HEAD` of `tasks.set_status`, `tasks.set_assignee` or `tasks.add_comment` | 302 to `tasks.detail` | `app/__init__.py:197-214` with `_task_id_for_write_action` |
| Any other method mismatch | Werkzeug's default 405 | `app/__init__.py:214` returns the exception |
| Unhandled exception | 500 inside the shell, no traceback, no stack excerpt | `server_error`, `app/__init__.py:192-195` → `errors/500.html` |
| Unusable `DATABASE` (folder not creatable, file not SQLite) | One-line `click.ClickException`; CLI exits 1; nothing repaired or deleted | `app/__init__.py:140-143`, `:168-172`; `app/db.py:221-246` |

### 4.1.2 Integration Workflows

#### 4.1.2.1 Data Flow Between Systems

The application has exactly one external boundary: the SQLite file named by the `DATABASE` setting (default `instance/taskboard.sqlite3`, resolved to an absolute path against the repository root by `config.resolve_database_path`). No HTTP client, message broker, mail transport, identity provider or cloud SDK appears in `requirements.txt` or anywhere under `app/`.

| Producer | Consumer | Data | Mechanism |
|---|---|---|---|
| Operator environment | Application | `DATABASE`, `SECRET_KEY` | Two environment variables read by `config.config_mapping` (`app/config.py:53-59`); both have working defaults |
| Browser | Application | Form-encoded bodies and query strings | `request.form` / `request.args`, parsed by `app/validation.py` |
| Application | SQLite file | All four tables | Static parameterized statements through `get_db()`; every write commits before the row is read back |
| SQLite file | Application | `sqlite3.Row` results | Converted to frozen dataclasses by `Task.from_row`, `Comment.from_row`, `Project.from_row`, `Member.from_row` (`app/models.py`) |
| Application | Browser | HTML, one 302 redirect and the signed session cookie carrying flash text | Jinja rendering through `base.html`; `itsdangerous` 2.2.0 signs the cookie |
| `seed.py` | SQLite file | The sample dataset | Its own `sqlite3` connection to the path it is handed, outside any application context (`seed.py:338-449`) |
| `app/schema.sql` | SQLite file | The DDL | Executed by `init_db`, by the start-up bootstrap and by `seed_database`, so the DDL has one home |

#### 4.1.2.2 API Interactions

There is no external API interaction. The product's own HTTP surface **is** the integration contract, and it is form-encoded in and HTML out: no handler imports `jsonify`, and no response carries `application/json`.

| Rule | Methods | Endpoint | Interaction kind |
|---|---|---|---|
| `/` | `GET` | `dashboard.index` | Read-only render |
| `/tasks` | `GET` | `tasks.list` | Read-only render with query-string filters |
| `/tasks/new` · `/tasks` | `GET` · `POST` | `tasks.create` | Form render · collection write |
| `/tasks/<int:task_id>` | `GET` | `tasks.detail` | Read-only render |
| `/tasks/<int:task_id>/edit` · `/tasks/<int:task_id>` | `GET` · `POST` | `tasks.edit` | Form render · item write |
| `/tasks/<int:task_id>/status` | `POST` | `tasks.set_status` | Item write with a navigation hint |
| `/tasks/<int:task_id>/assign` | `POST` | `tasks.set_assignee` | Item write with a navigation hint |
| `/tasks/<int:task_id>/comments` | `POST` | `tasks.add_comment` | Collection write |
| `/project` | `GET`, `POST` | `project.view` | Render · upsert |

Two properties of that contract matter to every flow: no redirect target is ever read from the request (there is no `next` parameter anywhere, so no open-redirect surface exists), and the write rules are separated from their read rules — a task is created by `POST /tasks` but its form is `GET /tasks/new`, so `url_for("tasks.create", _method="POST")` in `app/templates/tasks/form.html:72` resolves to the collection path while a plain `url_for` yields the form's own path.

#### 4.1.2.3 Event Processing Flows

No event bus, queue, signal handler or asynchronous job exists — `blinker` 1.9.0 is pinned only because Flask imports it at start-up, and nothing under `app/` connects to a signal. The product's event-like behaviour is confined to three mechanisms, all synchronous within one request:

1. **Flash messages.** A handler calls `flash("<sentence>", "success")` immediately before its redirect. Flask stores the text in the signed session cookie; `partials/_flash.html:26` calls `get_flashed_messages(with_categories=true)` **once** per render — the pop-on-read semantics forbid a second call anywhere in the tree — and maps `error` to `role="alert"` and every other category to `role="status"`. Because a flash is consumed by the next rendered page only, and every success exits through a redirect, a refresh re-reads a page instead of resubmitting a write.
2. **Log records.** Five records exist in the whole application, all emitted by `app/db.py` and `app/__init__.py`: the start-up INFO line ("Taskboard ready; database initialised from the configured DATABASE setting"), the resolved-path DEBUG line, the schema-application INFO line ("Applied database schema from %s"), and the two seed records. There is no structured logging layer, no metrics exporter and no trace span.
3. **Error dispatch.** 400, 404 and 500 are handled by nested functions registered on the application object (`app/__init__.py:182-195`) rather than on a blueprint, so a failure raised while building a URL, or before a blueprint has been chosen, still reaches the application's own page. The 405 handler is the only one that rewrites a response: it matches the request path against the application's own URL map *as the POST it would answer* (`app.url_map.bind_to_environ(request.environ).match(method="POST")`) and, when that endpoint is in `_WRITE_ONLY_TASK_ENDPOINTS`, redirects to `tasks.detail` with the task id Flask itself bound.

#### 4.1.2.4 Batch Processing Sequences

Three batch sequences exist, all operator-initiated and none scheduled.

| Sequence | Command or trigger | Steps | Output |
|---|---|---|---|
| Start-up schema bootstrap | Every `create_app` call | Resolve and create the database folder → open one application context → look for the `task` table in `sqlite_master` → execute the DDL only if absent | One INFO log line when the schema was applied; nothing when it was already present |
| Schema reset | `flask --app app init-db` | `get_db()` → `current_app.open_resource("schema.sql")` → `executescript` (the file opens with child-first `DROP TABLE IF EXISTS`) → `commit()` | `Initialized the database.` on standard output |
| Sample-data load | `flask --app app seed-db` | Import `seed.seed_database` (missing `seed.py` → one-line `ClickException`) → create parent folders → connect with its own handle → `PRAGMA foreign_keys = ON` → drop the four tables child-first → `executescript` the schema → insert the single project row → `executemany` five members → read the member ids back keyed by `email` → `executemany` twelve tasks with deadlines as day offsets from `date.today()` → read the task ids back `ORDER BY id` and assert the count → `executemany` eight comments → commit through the connection's context manager | `Seeded 1 project, 5 members, 12 tasks, 8 comments.` plus one INFO and one DEBUG log record |

The seed sequence's read-backs are the parts that make it a flow rather than a script: comment rows are attached by task *position* read back from the recreated table, because `task.title` is not unique and matching on it would attach an earlier task's comments to a later one; and a count mismatch raises rather than writing a partial dataset. Because the loader resolves dates as offsets from the run day, the overdue, due-today and due-this-week buckets always have members on the day it runs. Section 4.5.4.2 shows the sequence as a diagram.


## 4.2 Flowchart Requirements

Every flowchart in this section is drawn from the handlers, parsers and services that execute each step, so the notation below is normative for the diagrams in 4.5: a rectangle is a statement the code actually executes, a diamond is a branch the code actually tests, and a dashed edge is a path that ends in a rendered error page rather than a redirect.

### 4.2.1 Start and End Points

Each workflow has exactly one start — an HTTP request that matched a URL rule, or an operator command — and a closed set of ends. No workflow continues outside the request that began it, because the application holds no background work, no queue and no scheduled task.

| Workflow | Start node | End nodes |
|---|---|---|
| Start-up | `create_app(test_config)` invoked by the Flask CLI or a test | Ready `Flask` object; or `click.ClickException` naming `DATABASE`, the resolved path and the fix (CLI exits 1) |
| Request pipeline | A request the router matched | 200 render · 302 redirect · 400 page · 404 page · 500 page |
| Project save | `POST /project` | 302 to `/project` + "Project details saved."; or 200 with `project.html` and the parser's messages |
| Task create | `POST /tasks` | 302 to `tasks.detail` for the new id + "Task created."; or 200 with `tasks/form.html` and messages |
| Task edit | `POST /tasks/<id>` | 302 to `tasks.detail` + "Task updated."; or 200 re-render; or 404 when the id names no row |
| Task list | `GET /tasks` | 200 with the rows and the result line; or 400 naming every rejected parameter |
| Status change | `POST /tasks/<id>/status` | 302 to the carried filtered list, or to `tasks.detail`; or 400; or 404 |
| Assignment | `POST /tasks/<id>/assign` | 302 to the carried filtered list, or to `tasks.detail`; or 400; or 404 |
| Comment | `POST /tasks/<id>/comments` | 302 to `tasks.detail` + "Comment added."; or 200 re-render with the typed body; or 404 |
| Dashboard | `GET /` | 200 with four counts and the project panel (or its empty state) |
| Seeding | `flask --app app seed-db` | Exit 0 with the summary line; or `ClickException` when `seed.py` is absent |

### 4.2.2 Process Steps and Decision Points

The step vocabulary is small and each step is bound to one module, which is why the per-feature flows in 4.5.2 share their spine:

| Step label used in the diagrams | What executes | Module |
|---|---|---|
| Route and method match | Werkzeug routing against the 12 URL rules | `app/__init__.py:176-178` |
| Read request input | `request.args` on a read path, `request.form` on a write path | `app/blueprints/*.py` |
| Parse | One of `parse_project_form`, `parse_task_form`, `parse_comment_form`, `parse_task_filters` → `(values, errors)` | `app/validation.py:476-691` |
| Existence check | `get_task(task_id)`; `None` becomes `abort(404)` in the view | `app/services/tasks.py:237-261` |
| Write | One service function, one statement, one `commit()` | `app/services/tasks.py:264-389`, `projects.py:91-131`, `comments.py:76-115` |
| Read back | The row just written, re-read through the shared projection | `app/services/tasks.py:93-103` |
| Confirm | `flash("<sentence>", "success")` | `app/blueprints/tasks.py:384`, `:442`, `:474`, `:512`, `:540`; `project.py:98` |
| Redirect | `redirect(url_for(...))`, always a target the module names itself | `app/blueprints/tasks.py:195-206` |
| Re-render | The same template at 200 with `values` and `errors` | `app/blueprints/tasks.py:236-297` |

Six decision diamonds recur across the mandated diagrams: *parser errors?* (D3), *task exists?* (D4), *value in its closed set?* (D5, D12), *origin is `list`?* (D7), *project record present?* (the deadline bound, D10) and *request is a write?* (D2). 4.1.1.3 lists all fourteen decision points with their locations and both branches.

### 4.2.3 System Boundaries and User Touchpoints

Two swim lanes suffice for every diagram: the reviewer's browser, and the single Flask process with its one SQLite file. The process is not subdivided horizontally by module in the flows, because no request leaves the process; the only lane boundary that carries semantics is the one between the browser and the process, and it is crossed exactly twice per write — once by the form post and once by the 302 that answers it.

| Touchpoint | Screen | Control that starts a workflow | Answers with |
|---|---|---|---|
| T1 | `/` dashboard | Four metric cards (Total tasks, Completed, Pending, In progress), "Create task", "Create the first task", "Edit project details" | A filtered list, the create form, or the project screen |
| T2 | `/tasks` list | Filter bar ("Apply filters", "Clear filters"), per-row status select + "Update", per-row "Edit", "Create task" | Filtered rows, the edit form, or a 302 back to the filtered list |
| T3 | `/tasks/new` | "Save task", "Cancel" | Detail page, or the same form with messages |
| T4 | `/tasks/<id>/edit` | "Save task", "Cancel" | Detail page, or the same form with messages |
| T5 | `/tasks/<id>` detail | Status select + "Update status", assignee select + "Assign", add-comment form, "Edit task", "Back to tasks" | The task page, the edit form, or the list |
| T6 | `/project` | "Save project details" | `/project` re-read, or the same form with messages |
| T7 | Failure pages | "Back to the dashboard"; the 404 page adds "Back to tasks" | Navigation only — no failure page offers a retry control, since a retry would resend the request that just failed |

The shell in `app/templates/base.html` sits outside every workflow: the navigation (`Dashboard | Tasks | Project`), the flash region and the footer are rendered by every page, and the current link is marked server-side from `request.endpoint`, never from the response status — so a 404 raised inside a task route keeps Tasks marked.

### 4.2.4 Error States and Recovery Paths

| Error state | How the flow reaches it | Recovery path | Data effect |
|---|---|---|---|
| Field rejected | Parser returned a non-empty `errors` map on a data-entry post | Reviewer corrects the flagged field; the form returns filled, with the offending value echoed where the control cannot display it (the date inputs write `You entered "…"` beside the field) | Nothing written |
| Parameter rejected | Filter or quick action carried a value outside its closed set | Reviewer returns to the list or task page and uses the offered controls | Nothing written; the write follows the checks in every quick action |
| Unknown task | `get_task` returned `None` | 404 page links back to the dashboard and the task list | Nothing read beyond one failed primary-key lookup |
| Write-only action read | `GET`/`HEAD` of a status, assign or comment endpoint | Automatic 302 to that task's page | Nothing written |
| Unexpected exception | Any unhandled failure | 500 page inside the shell; the reviewer navigates back and retries deliberately | Transaction state: the connection is closed on `teardown_appcontext`; the dashboard's read transaction is rolled back in its own `finally` |
| Database locked | A statement waited the full 30-second busy timeout | The request ends on the 500 page; there is no retry | The blocked statement did not commit |
| Database unusable | Folder not creatable, or the file is not SQLite | `click.ClickException` names `DATABASE`, the resolved path, the library's reason and the fix (`flask --app app seed-db`) | File left byte-identical; nothing deleted |
| Board corrupt or unwanted | Operator decision | `flask --app app seed-db` rebuilds schema and sample rows; `flask --app app init-db` rebuilds an empty schema | Full replacement — the only recovery, since no `DELETE` statement exists in the application |

Because every successful write ends in a redirect and every rejection ends in a re-render at 200, the two recovery paths that matter need no special machinery: a refresh re-reads a page rather than resubmitting a write, and a rejected submission loses none of the reviewer's typing.

### 4.2.5 Timing and SLA Considerations

The repository states no latency, throughput, availability or data-volume target — section 1.2.3 records that, and nothing in `app/` contradicts it. The time bounds that do exist are in the code, and they are the only ones the diagrams can carry:

| Bound | Value | Where stated | Effect on a flow |
|---|---|---|---|
| Lock wait before a statement reports the database as locked | 30 seconds (`BUSY_TIMEOUT_SECONDS = 30.0`) | `app/db.py:57-62` | The upper bound on how long any request may wait, after which it ends on the 500 page |
| Read/write interleaving | WAL journal mode set on every connection | `app/db.py:129-132` | A reader works from the last committed snapshot while a writer holds the lock, so a page render is not blocked by a concurrent write |
| Dashboard snapshot | One `BEGIN DEFERRED` around both aggregate statements | `app/services/metrics.py:83-118` | The four counts describe a single instant, so `total` always equals the sum of the three buckets |
| Reference day | Read once per request and cached on `flask.g` | `app/templating.py:152-178`, `:89` | The deadline bucket a row is selected by and the word beside its deadline are measured from one day, so a render spanning midnight cannot contradict itself |
| "Due this week" window | Today through today + 6 (`SOON_WINDOW_DAYS = 6`, `_WEEK_WINDOW_DAYS = 6`) | `app/templating.py:71-75`, `app/services/tasks.py:77-81` | The filter and the indicator agree on which work is imminent |
| Deadline states | `overdue` below today, `today` on today, `soon` up to today + 6, none beyond | `app/templating.py:242-256` | A completed task suppresses every state, so finished work never reads as late |
| Timestamps | `datetime('now')` in UTC, written by the column defaults and by every `UPDATE` | `app/schema.sql:34-35`, `:70-71`; `app/services/tasks.py:113-126` | No Python timestamp is written and no time-zone conversion is applied, so a stored row renders the same string wherever it runs |
| Session cookie lifetime | Not configured; only `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True` are set | `app/config.py:56-57` | Flask's default non-permanent session applies, so a flash message survives exactly one navigation |

No batch window, cron expression, retention period or pagination limit exists: a seed run and a schema reset happen when the operator runs them, and the task list reads every row.


## 4.3 Validation Rules

Validation in Taskboard is split by one rule: a bound whose reviewer-facing wording must never diverge lives in `app/validation.py`, which also owns the sentence; a constraint no form can post lives in `app/schema.sql`. The two layers are deliberate complements — the parser is the first refusal and the schema is the last word — and the split is documented at `app/schema.sql:40-45` and `app/validation.py:126-131`.

### 4.3.1 Business Rules at Each Step

| Step | Business rule | Where enforced |
|---|---|---|
| Project save | Exactly one project record exists; a second row is rejected outright | `CHECK (id = 1)` on `project`, `app/schema.sql:23`; the id is named once as `_PROJECT_ID = 1` in `app/services/projects.py:52` |
| Project save | The first save creates the row and later saves edit it, through one `INSERT ... ON CONFLICT (id) DO UPDATE`; `created_at` is never rewritten | `app/services/projects.py:61-74` |
| Project save | The name is required and bounded to 120 characters; the description is optional and bounded to 2000 | `_required_text`/`_optional_text`, `app/validation.py:279-316` |
| Project save | The end date may not precede the start date, and the ordering message is suppressed when the start date itself did not parse | `app/validation.py:522-531` |
| Task create / edit | Only the title is required (≤ 200); the description is optional (≤ 2000) | `app/validation.py:568-583` |
| Task create / edit | Which project a task belongs to is the service's decision, never a form field; a task may exist before the project record does, and `project_id` is then `NULL` | `app/services/tasks.py:285-288`; nullable column at `app/schema.sql:63` |
| Task create / edit | A deadline may not precede the project start date; a deadline after the project end date is accepted, because the end date describes the project rather than limiting it | `app/validation.py:446-451` |
| Task create / edit | An absent `status` key means the form offered no status and stores `pending`; a present but out-of-set value is an error, because silently defaulting would hide a malformed request | `_status_value`, `app/validation.py:399-418` |
| Task create / edit | An edit always writes the complete task; an omitted status writes `pending` explicitly, because SQLite applies a column default on insert only | `app/services/tasks.py:310-345` |
| Status change | Every transition is legal in both directions — completed work can be reopened — so no transition table exists | `TASK_STATUSES`, `app/models.py:32`; `CHECK` at `app/schema.sql:67-68` |
| Status change | The three checks run in a fixed order: existence (404), then the closed set (400), then the carried filters (400), all before the write | `app/blueprints/tasks.py:446-475` |
| Assignment | One task holds at most one assignee; an empty value is the explicit unassignment, and it is the only value that is not a member id | `app/blueprints/tasks.py:478-513`; `resolve_member_id`, `app/validation.py:356-376` |
| Assignment | Every member control — the assignee field, the assignee filter, the comment author and the assign quick action — resolves ids by the same rule, so they cannot disagree about who exists | `_resolve_member`, `app/validation.py:334-353` |
| Comment | An author is required, because the product has no accounts and an unattributed comment would have no author at all; the body is required and bounded to 1000 characters | `_author_value`, `app/validation.py:454-467`; `parse_comment_form`, `:607-636` |
| Comment | The conversation reads oldest first with the id as tie-break, expressed in SQL rather than sorted in Python | `app/services/comments.py:39-43` |
| List filter | The three filters combine with `AND`; a filter whose value is `None` appends no clause; an unrecognised deadline bucket raises rather than widening the query to the full table | `app/services/tasks.py:179-231` |
| List filter | Finished work is never late, so the overdue bucket excludes `completed` — the status test belongs to the bucket, not to a later filter | `app/services/tasks.py:196-201` |
| Dashboard | No stored counter exists; all four counts are derived per render, so no code path can leave a stale figure on screen | `app/services/metrics.py:1-32`, `:65-118` |
| Seeding | The dataset replaces rather than appends: the four tables are dropped child-first and the schema re-applied on every run | `seed.py:359-366` |

### 4.3.2 Data Validation Requirements

| Input | Rule | Refusal message | Layer |
|---|---|---|---|
| `title` | Trimmed, non-empty, ≤ 200 | `Enter a task title.` / `Task titles are limited to 200 characters.` | `app/validation.py:100-101`, `:133` |
| `description` | Trimmed, ≤ 2000, optional; shared by the task and project forms | `Descriptions are limited to 2000 characters.` | `app/validation.py:104`, `:134` |
| `name` (project) | Trimmed, non-empty, ≤ 120 | `Enter a project name.` / `Project names are limited to 120 characters.` | `app/validation.py:98-99`, `:132` |
| `body` (comment) | Trimmed, non-empty, ≤ 1000 | `Enter a comment.` / `Comments are limited to 1000 characters.` | `app/validation.py:105-106`, `:135` |
| `start_date`, `end_date`, `deadline` | Exactly ten characters, hyphens at positions 4 and 7, ASCII digits elsewhere, then a real calendar day via `date.fromisoformat` | `Enter a valid date (YYYY-MM-DD).` | `parse_iso_date`, `app/validation.py:196-257` |
| `end_date` vs `start_date` | `end_date >= start_date`, compared as ISO text, and only when both parsed | `End date cannot be earlier than the start date.` | `app/validation.py:525-531` |
| `deadline` vs project start | Deadline on or after the stored project start date; no lower bound when no project row exists | `Deadline cannot be earlier than the project start date.` | `app/validation.py:446-451` |
| `assignee_id`, `author_id`, `assignee` filter | ASCII digit run only; at most 19 significant digits (leading zeros insignificant); must name a stored member | `Select a team member from the list.` / `Select a comment author.` / `Invalid value for filter 'assignee'.` | `_resolve_member`, `:334-353` |
| `status` | One of `pending`, `in_progress`, `completed` | `Select a valid status.` / `Invalid value for filter 'status'.` | `app/validation.py:228-242`, `:122` |
| `deadline` filter | One of `overdue`, `today`, `week`, `none` | `Invalid value for filter 'deadline'.` | `app/validation.py:163`, `:124` |
| Any submitted text | Trimmed of surrounding whitespace; a NUL character (`\x00`) is removed, because SQLite's text functions end a string at a NUL and the stored value must equal the measured one | none — normalised, not flagged | `_trim`, `app/validation.py:260-276` |
| Task id in the path | Must fit SQLite's signed 64-bit `INTEGER`; an id outside it is answered as a missing row without a statement being prepared | 404 | `is_sqlite_integer`, `app/db.py:137-159` |
| Stored rows | `status` closed set; `deadline` `NULL` or the ISO shape; project dates `GLOB`-shaped, `>= '0001-01-01'` and `IS date(...)`; member `name`/`role` 1–80 characters; `email` unique; comment `task_id`/`author_id` required with `ON DELETE CASCADE` on the task | library error, surfaced as 500 | `app/schema.sql:22-89` |

Sixteen `MSG_*` constants (`app/validation.py:98-124`) are the complete set of field-level sentences the interface can show, each stated once so a rule and its words change together. The two quick actions' 400 descriptions are the malformed-request forms of the same sentences, held at `app/blueprints/tasks.py:111-112`. Both halves of a parser's answer are always populated: a rejected submission still returns the trimmed text the reviewer typed, so the re-rendered form comes back filled with only the offending field flagged, and `errors` being empty is the sole signal of success.

The filters deserve one note because they are the only inputs whose rejection is an error page rather than a field message: a value the interface never offers means the request itself is malformed, so `parse_task_filters` reports each of the three independently and `_bad_request` joins them as `parameter: message` with `; ` — a request that gets two wrong is described by both.

### 4.3.3 Authorization Checkpoints

There are none, and the absence is a property of the code rather than an omission to be inferred. No authentication, session identity, role check or permission gate exists anywhere under `app/`: the session is used solely to carry flash text, `config_mapping` sets only `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True` (`app/config.py:53-59`), and no handler reads a current user, a token or a role. Every write endpoint — the three task actions, the two saves, the project upsert — accepts any request that can reach the port.

| Checkpoint that would appear in a secured system | Present here | Consequence for the flows |
|---|---|---|
| Sign-in / session identity | No | No flow has a login step; a diagram must not imply one |
| Per-object ownership check | No | Any task id is reachable by anyone who can reach the port; the only gate is existence (404) |
| CSRF token on write forms | No | No hidden token appears in any form; the write forms carry only their own fields, `origin` and the three `filter_*` hints |
| Role-based action gating | No | Every control on every screen is available to every visitor |

The compensating controls the code does provide are boundary controls rather than authorization, and they apply to every flow: all SQL is parameterized with values bound (no user string reaches a statement as text); every template is `.html`, so Jinja autoescaping is on and no filter bypasses it; redirect targets are always built with `url_for` from values the module validated, with no `next` parameter anywhere; ids are range-checked before binding; and the documented run command binds the development server to the loopback interface, which is the deployment assumption the absence of authentication rests on (section 1.3 records network exposure as out of scope).

### 4.3.4 Regulatory Compliance Checks

No regulatory, statutory or contractual control is implemented, and the repository states none. The relevant facts for a compliance review are these:

| Concern | Position in this codebase |
|---|---|
| Personal data | The only personal data is the `member` table's five sample rows — name, role and an `example.com` address — delivered by `seed.py`; no member form exists, so the application never collects a person's details through a workflow |
| Audit trail | None. Writes record `created_at` and `updated_at` only; no actor is recorded, which matches the absence of accounts |
| Data-subject deletion | Unsupported as a targeted operation: no `DELETE` statement exists anywhere under `app/`, so the only way to remove a row is `seed-db` or `init-db`, which rebuild the dataset wholesale |
| Data retention or purge | None configured; the database file persists until an operator replaces it |
| Information disclosure on failure | Enforced: `errors/500.html` renders only `error.name`, `error.code` and Werkzeug's standard description — never the exception, its repr, a stack trace or a path — and `errors/404.html` uses request-neutral wording that names no id or path |
| Log content | Five records exist, and the two written at INFO deliberately carry no filesystem path; paths appear only in DEBUG records |
| Transport security | Not addressed: Flask's development server serves plain HTTP, and no TLS, HSTS or proxy-header configuration exists |
| Third-party data sharing | None — no outbound call exists, so no data leaves the process |

A flowchart therefore contains no compliance gate. Where a diagram would otherwise suggest one, the accurate statement is that the only checks on a write are the parser's field rules, the closed-set membership tests, the existence probe and the schema's constraints.


## 4.4 Technical Implementation

### 4.4.1 State Management

#### State Transitions

The application holds no session state beyond one cookie value, and the only domain state that changes is a row's columns. The task's `status` is the one enumerated state, and it is closed by the schema rather than by a transition table: because every pair of the three values is legal, no edge in the state diagram below can be refused.

| From | To | Trigger | Endpoint | Confirmation |
|---|---|---|---|---|
| `pending` | `in_progress` | Status select in a list row or on the detail page | `POST /tasks/<id>/status` | `Status updated to In progress.` |
| `pending` | `completed` | Same control | Same | `Status updated to Completed.` |
| `in_progress` | `pending` | Same control | Same | `Status updated to Pending.` |
| `in_progress` | `completed` | Same control | Same | `Status updated to Completed.` |
| `completed` | `pending` | Reopening finished work — a supported action, not an anomaly | Same | `Status updated to Pending.` |
| `completed` | `in_progress` | Same control | Same | `Status updated to In progress.` |
| any | same value | A rename that submits the value the row already holds | Same | The status message still shows, and `updated_at` still moves |
| any | any | The task edit form sets `status` together with the other four fields | `POST /tasks/<id>` | `Task updated.` |

Three further state-like transitions complete the picture, and none of them is a workflow step the reviewer performs separately:

| Subject | Transition | Trigger |
|---|---|---|
| Assignment | Unassigned (`NULL`) → member; member → member; member → unassigned | `POST /tasks/<id>/assign` (empty value clears), or the assignee field on either task form |
| Project record | Absent (`None`) → row 1 → row 1 updated | `POST /project`, through a single upsert |
| Deadline indicator | No state → `soon` → `today` → `overdue` | Time passing, not a request; a `completed` task holds no state at all |

#### Data Persistence Points

Every persistence point is one statement followed by one `commit()` and one read-back of the row it wrote, so a function never returns a value it assembled from its input.

| Persistence point | Statement | Commit site |
|---|---|---|
| Project upsert | `INSERT ... ON CONFLICT (id) DO UPDATE` | `app/services/projects.py:126` |
| Task insert | `INSERT INTO task (...)` | `app/services/tasks.py:302` |
| Task full update | `UPDATE task SET title, description, assignee_id, status, deadline, updated_at` | `app/services/tasks.py:344` |
| Status change | `UPDATE task SET status = ?, updated_at = datetime('now')` | `app/services/tasks.py:366` |
| Assignment change | `UPDATE task SET assignee_id = ?, updated_at = datetime('now')` | `app/services/tasks.py:388` |
| Comment insert | `INSERT INTO comment (task_id, author_id, body)` | `app/services/comments.py:108` |
| Schema reset / bootstrap | `executescript` of `app/schema.sql` | `app/db.py:192` |
| Sample data | Drop, `executescript`, three `executemany` batches | `seed.py:349` — the connection's context manager commits on success and rolls back on error |

Reads never write and never commit. The dashboard is the only path that opens an explicit transaction, and it ends it with `rollback()` in a `finally` block rather than a commit, because its statements only read and rolling back releases the read lock without a write (`app/services/metrics.py:112-118`).

#### Caching Requirements

| Cached value | Scope | Key on `flask.g` | Why |
|---|---|---|---|
| SQLite connection | One application context — a request or a CLI command | `"db"` (`app/db.py:71`) | A page that reads a task, its comments and its assignees uses one handle, and `close_db` closes it at teardown |
| Deadline reference day | One request | `"deadline_reference_day"` (`app/templating.py:89`) | The bucket a row is selected by and the word beside its deadline are measured from one day |

There is no other cache. No response is memoized, no query result is stored, and no counter is materialised — the dashboard recomputes all four figures on every render, which is what makes a stale figure unrepresentable. Outside a request, `reference_day()` returns a fresh reading because there is nothing to scope the value to, which is the behaviour a unit test calling `deadline_state` directly relies on.

The session cookie is the one piece of state that crosses requests: `flash` writes into it, `get_flashed_messages` pops on render, and `itsdangerous` signs it with `SECRET_KEY` — falling back to the visibly fake `DEV_SECRET_KEY` when the variable is unset. Because every success path redirects and the flash is consumed by the next rendered page, a resubmission cannot be produced by a refresh.

#### Transaction Boundaries

| Boundary | Behaviour |
|---|---|
| One write per request | A view calls exactly one service function, and that function executes exactly one write statement, so a request's transaction contains one mutation |
| Implicit transaction | The `sqlite3` module opens an implicit transaction before the first DML statement on the connection; `commit()` ends it. No handler opens a transaction of its own |
| Explicit read transaction | `dashboard_metrics` issues `BEGIN DEFERRED` only when `connection.in_transaction` is false, and rolls back only what it started — a caller that already holds a transaction keeps it, because SQLite rejects a second `BEGIN` and reads inside the open one already see a single snapshot |
| Teardown | `close_db` pops the connection from `flask.g` and closes it when the application context ends, whether or not the request succeeded. Uncommitted work is therefore discarded rather than left open |
| Schema application | `init_db` runs the whole DDL as one `executescript` and commits once, so a reset is all-or-nothing; `ensure_schema` calls it only when the `task` table is absent |
| Seeding | One connection inside `contextlib.closing`, plus the connection's own context manager, so a failed insert rolls the whole dataset back rather than leaving it half-written |

### 4.4.2 Error Handling

#### Retry Mechanisms

None. There is no retry loop, no backoff, no idempotency key, no circuit breaker and no scheduled re-execution anywhere under `app/` or in `seed.py`. The only waiting the system does is SQLite's own busy handler, reached through `sqlite3.connect(..., timeout=BUSY_TIMEOUT_SECONDS)` with a 30-second ceiling; when a statement cannot take the lock within it, the request ends on the 500 page and the operator retries deliberately. That is a stated design position, not an oversight: `app/db.py:57-62` records that the default five seconds is too short for a seed run and that the timeout both absorbs such a writer and bounds how long a request may wait. A rejected submission is likewise never retried automatically — it is returned to the reviewer, who corrects one field.

#### Fallback Processes

| Failure that could reach the reviewer | Fallback | Where |
|---|---|---|
| A malformed value in a control the interface only ever offers from a closed set | The 400 page naming the parameter, rather than a list that silently ignores the value | `_bad_request`, `app/blueprints/tasks.py:122-137` |
| A stored value no filter can format | The filter returns `""` instead of raising, so one bad row cannot replace a page with the error view | `app/templating.py:19-24` |
| An unreadable stored deadline | The cell states the value as stored, so the column never falls blank | `format_deadline`, `app/templating.py:281-286` |
| An unknown stored status | `status_label` returns the stored text | `app/templating.py:209-219` |
| An unrecognised deadline filter value | `list_tasks` raises `ValueError` rather than appending no clause — the chain fails closed, so an unrecognised value cannot widen the query into a full-table read | `app/services/tasks.py:217-224` |
| A `GET` of a write-only action | 302 to the task page the action belongs to, keeping the reviewer inside the shell | `app/__init__.py:197-214` |
| An empty board | Two distinguishable empty states — "No tasks yet." with a create control, or "No tasks match these filters." with a clear control — chosen by the board total, never by the presence of a filter | `app/templates/partials/_task_table.html:52-65` |
| A render for a request whose `Host` header cannot be encoded | `app_path` builds the shell's and the error pages' links from the application's URL map bound to a fixed literal server name, so those pages still render | `app/templating.py:304-330` |
| A broken invariant (a row missing after a successful write) | `RuntimeError` surfaces it instead of returning `None` from a function that promises a row | `app/services/tasks.py:305-306`, `projects.py:129-130`, `comments.py:113-114` |

Nothing is swallowed: `ensure_schema` lets `sqlite3.Error` propagate so the factory can translate it, and a corrupt database is treated as the case `seed-db` exists to rebuild rather than as something to repair silently at start-up.

#### Error Notification Flows

| Audience | Channel | Detail |
|---|---|---|
| The reviewer, on a rejected field | `partials/_field_errors.html` macros: a `role="alert"` summary with the fixed lead-in "There is a problem with this form. Please correct the fields below." plus one `<p id="<field>-error">` per message, which each control references through `aria-describedby` and marks with `aria-invalid="true"` | `app/templates/partials/_field_errors.html`; used by `project.html`, `tasks/form.html`, `tasks/detail.html` |
| The reviewer, after a successful write | One flash message rendered by `partials/_flash.html` — `role="status"` for the default category, `role="alert"` for `error` — consumed once, on the page the redirect lands on | `app/templates/partials/_flash.html:26-38` |
| The reviewer, on a request-level failure | The application's own 400, 404 or 500 page inside the shell, whose `<p>{{ error.description }}</p>` carries the sentence the view supplied to `abort`, or Werkzeug's standard sentence when it supplied none | `app/templates/errors/400.html:38-45` |
| The operator | Five log records at INFO and DEBUG: start-up, resolved database path, schema application, seed event, seeded path | `app/__init__.py:46-53`, `:216-217`; `app/db.py:96-102`, `:193`, `:279-280` |
| The operator, on a misconfigured database | A single `click.ClickException` line naming the `DATABASE` setting, the resolved path, the library's reason and the fix, with the original exception chained for a debugger but not printed | `app/db.py:86-94`, `:221-246` |

#### Recovery Procedures

| Situation | Procedure | Guarantee |
|---|---|---|
| A page was refreshed after a write | Nothing to do | Every success answers 302, so the refresh re-reads the page instead of resubmitting |
| A submission was rejected | Correct the flagged field and resubmit | The form returns with the submitted values, so no typing is lost; nothing was written |
| The board holds unwanted or corrupt data | `flask --app app seed-db` | Drops and recreates all four tables through `app/schema.sql`, then writes the sample dataset in one transaction |
| An empty board is wanted | `flask --app app init-db` | Drops and recreates the schema, leaving zero rows; prints `Initialized the database.` |
| The database file is unusable | Delete it, then `flask --app app seed-db` | The error message names exactly this fix; nothing is deleted on the operator's behalf beyond the database's own folder |
| A request failed on the 500 page | Navigate back and retry deliberately | There is no retry control on the page by design, since a retry would resend the request that just failed |
| A statement waited past the busy timeout | Re-run the request once the competing writer has finished | The blocked statement did not commit, so no partial state exists |


## 4.5 Required Diagrams

The five diagram families the specification requires are collected here, each drawn from the handlers and services cited in 4.1 and 4.4. Every diagram uses the same two swim lanes — the reviewer's browser, and the single Flask process with its one SQLite file — because no request crosses any other boundary.

### 4.5.1 High-Level System Workflow

```mermaid
flowchart TD
    subgraph ReviewerLane["Reviewer - browser"]
        R1["Click a link or submit a form"]
        R2["Read the rendered page, flash or field messages"]
    end
    subgraph ProcessLane["Flask process - one request"]
        RT{"URL rule matches<br/>method and path?"}
        MNA["405 handler"]
        VIEW["Blueprint view reads the request"]
        PARSE["app.validation parser"]
        OK{"errors map empty?"}
        SVC["One service function"]
        EXIS{"Task route naming a row<br/>that does not exist?"}
        KIND{"Write or read?"}
        PAGE400["400 page naming the parameter"]
        PAGE404["404 page"]
        WRITE["One statement, one commit, one read-back"]
        FLASH["flash with category success"]
        REDIR["302 redirect to a url_for target"]
        RERENDER["Re-render the same form at 200"]
        TEMPL["Jinja renders the base.html shell"]
    end
    subgraph DataLane["SQLite data tier"]
        DB[("instance/taskboard.sqlite3")]
    end
    R1 --> RT
    RT -- "no" --> MNA
    MNA --> R2
    RT -- "yes" --> VIEW
    VIEW --> PARSE
    PARSE --> OK
    OK -- "no, data-entry post" --> RERENDER
    OK -- "no, filter or quick action" --> PAGE400
    OK -- "yes" --> SVC
    SVC --> EXIS
    EXIS -- "yes" --> PAGE404
    EXIS -- "no" --> KIND
    KIND -- "write" --> WRITE
    KIND -- "read" --> TEMPL
    WRITE --> DB
    DB --> WRITE
    WRITE --> FLASH
    FLASH --> REDIR
    REDIR --> R2
    TEMPL --> R2
    RERENDER --> R2
    PAGE400 --> R2
    PAGE404 --> R2
```

Two properties of that shape are worth stating because they are invariants rather than conveniences: a write never renders a page directly — it always exits through `flash` and a 302, so no response can be produced by a resent form; and a rejection never reaches the data tier at all except for the existence probe, so the 400 and re-render branches cannot leave a row changed.

### 4.5.2 Detailed Process Flows for Each Core Feature

#### 4.5.2.1 Project Record (F-001)

```mermaid
flowchart TD
    A1["GET /project"] --> A2{"Project row 1 exists?"}
    A2 -- "yes" --> A3["Render the four stored fields with format_date"]
    A2 -- "no" --> A4["Render empty fields and the h2 'No project details yet.'"]
    A3 --> A5["Reviewer edits and submits the form"]
    A4 --> A5
    A5 --> A6["POST /project"]
    A6 --> A7["parse_project_form"]
    A7 --> A8{"errors empty?"}
    A8 -- "no" --> A9["Re-read get_project and re-render at 200 with values and messages"]
    A9 --> A5
    A8 -- "yes" --> A10["save_project: INSERT ... ON CONFLICT (id) DO UPDATE"]
    A10 --> A11["commit, then read row 1 back"]
    A11 --> A12["flash 'Project details saved.'"]
    A12 --> A13["302 to project.view"]
    A13 --> A1
```

#### 4.5.2.2 Task Creation and Editing (F-002, F-003)

```mermaid
flowchart TD
    B1["GET /tasks/new or GET /tasks/id/edit"] --> B2{"Edit route?"}
    B2 -- "yes" --> B3["get_task, and an unknown id aborts 404"]
    B2 -- "no" --> B4["Empty values with status preset to pending"]
    B3 --> B5["Render tasks/form.html"]
    B4 --> B5
    B5 --> B6["POST /tasks or POST /tasks/id"]
    B6 --> B7["parse_task_form with get_project for the deadline bound"]
    B7 --> B8{"errors empty?"}
    B8 -- "no" --> B9["Re-render the form at 200 with values and one message per field"]
    B9 --> B5
    B8 -- "yes" --> B10{"Create or edit?"}
    B10 -- "create" --> B11["create_task: project_id from get_project or NULL, then INSERT"]
    B10 -- "edit" --> B12["update_task: UPDATE all five columns and updated_at"]
    B11 --> B13["commit, then read the row back through the shared projection"]
    B12 --> B13
    B13 --> B14["flash 'Task created.' or 'Task updated.'"]
    B14 --> B15["302 to tasks.detail"]
```

#### 4.5.2.3 Task List and Filtering (F-004, F-007)

```mermaid
flowchart TD
    C1["GET /tasks with optional status, assignee, deadline"] --> C2["parse_task_filters"]
    C2 --> C3{"Any parameter rejected?"}
    C3 -- "yes" --> C4["abort 400 listing every rejected parameter"]
    C4 --> C5["errors/400.html inside the shell"]
    C3 -- "no" --> C6["reference_day reads today once and caches it on flask.g"]
    C6 --> C7["list_tasks: one SELECT with LEFT JOIN member and a correlated comment count"]
    C7 --> C8["list_members for the filter bar and total_task_count for the result line"]
    C8 --> C9{"Board total above zero?"}
    C9 -- "no" --> C10["Empty state 'No tasks yet.' with a create control"]
    C9 -- "yes" --> C11{"Any row matched?"}
    C11 -- "no" --> C12["Empty state 'No tasks match these filters.' with a clear control"]
    C11 -- "yes" --> C13["Render rows with the status badge, the deadline indicator and the result line"]
```

#### 4.5.2.4 Task Status Workflow (F-005)

```mermaid
flowchart TD
    D1["POST /tasks/id/status with status and origin"] --> D2{"Task exists?"}
    D2 -- "no" --> D3["abort 404"]
    D2 -- "yes" --> D4{"status in the closed set?"}
    D4 -- "no" --> D5["abort 400 'status: Select a valid status.'"]
    D4 -- "yes" --> D6{"origin equals list?"}
    D6 -- "yes" --> D7["Re-validate filter_status, filter_assignee and filter_deadline"]
    D7 --> D8{"Carried filters valid?"}
    D8 -- "no" --> D9["abort 400 before any write"]
    D8 -- "yes" --> D10["set_status: UPDATE, commit, read back"]
    D6 -- "no" --> D10
    D10 --> D11["flash 'Status updated to X.' built from STATUS_LABELS"]
    D11 --> D12{"origin equals list?"}
    D12 -- "yes" --> D13["302 to tasks.list carrying the validated filters"]
    D12 -- "no" --> D14["302 to tasks.detail"]
```

#### 4.5.2.5 Task Assignment (F-006)

```mermaid
flowchart TD
    E1["POST /tasks/id/assign with assignee_id and origin"] --> E2{"Task exists?"}
    E2 -- "no" --> E3["abort 404"]
    E2 -- "yes" --> E4{"assignee_id empty after trimming?"}
    E4 -- "yes" --> E5["member_id stays None: the assignment is cleared"]
    E4 -- "no" --> E6["resolve_member_id: ASCII digits, at most 19 significant, member must exist"]
    E6 --> E7{"Resolved to a stored member?"}
    E7 -- "no" --> E8["abort 400 'assignee_id: Select a team member from the list.'"]
    E7 -- "yes" --> E9["member_id set to the resolved id"]
    E9 --> E10["Re-validate the carried filters when origin is list"]
    E5 --> E10
    E10 --> E11{"Carried filters valid?"}
    E11 -- "no" --> E12["abort 400 before any write"]
    E11 -- "yes" --> E13["set_assignee: UPDATE, commit, read back with the joined member name"]
    E13 --> E14["flash 'Task unassigned.' or 'Assignee updated.'"]
    E14 --> E15{"origin equals list?"}
    E15 -- "yes" --> E16["302 to tasks.list carrying the validated filters"]
    E15 -- "no" --> E17["302 to tasks.detail"]
```

#### 4.5.2.6 Task Commenting (F-008)

```mermaid
flowchart TD
    F1["GET /tasks/id"] --> F2["get_task, list_comments and list_members"]
    F2 --> F3["Render the detail page with the conversation oldest first"]
    F3 --> F4["POST /tasks/id/comments with author_id and body"]
    F4 --> F5{"Task exists?"}
    F5 -- "no" --> F6["abort 404"]
    F5 -- "yes" --> F7["parse_comment_form: author must name a member, body required and bounded"]
    F7 --> F8{"errors empty?"}
    F8 -- "no" --> F9["Re-render the detail page at 200 with the typed body and the messages"]
    F9 --> F3
    F8 -- "yes" --> F10{"Task probe inside add_comment finds the row?"}
    F10 -- "no" --> F11["Return None and write nothing"]
    F10 -- "yes" --> F12["INSERT the comment, commit, read it back with the author name"]
    F12 --> F13["flash 'Comment added.'"]
    F13 --> F14["302 to tasks.detail"]
    F14 --> F1
```

#### 4.5.2.7 Dashboard Metrics (F-009)

```mermaid
flowchart TD
    G1["GET /"] --> G2["get_db: the request's cached connection"]
    G2 --> G3{"connection.in_transaction?"}
    G3 -- "no" --> G4["BEGIN DEFERRED"]
    G3 -- "yes" --> G5["Join the caller's open transaction"]
    G4 --> G6["SELECT status, COUNT(*) GROUP BY status"]
    G5 --> G6
    G6 --> G7["Seed total, completed, pending and in_progress at 0"]
    G7 --> G8["Fill each bucket by iterating TASK_STATUSES with get(status, 0)"]
    G8 --> G9["total_task_count: the same COUNT(*) the task list reads"]
    G9 --> G10{"Did this call start the transaction?"}
    G10 -- "yes" --> G11["rollback in finally, releasing the read lock"]
    G10 -- "no" --> G12["Leave the caller's transaction open"]
    G11 --> G13["get_project for the project panel"]
    G12 --> G13
    G13 --> G14["Render dashboard.html with the four cards and the project panel or its empty state"]
```

#### 4.5.2.8 Start-Up and Schema Bootstrap (F-011, F-012)

```mermaid
flowchart TD
    H1["create_app(test_config)"] --> H2["config_mapping: five keys, environment overriding defaults"]
    H2 --> H3["Raise the logger from NOTSET to INFO when the caller chose no level"]
    H3 --> H4["resolve_database_path against os.path.dirname(app.root_path)"]
    H4 --> H5{"os.makedirs of the parent folder succeeds?"}
    H5 -- "no" --> H6["raise ClickException naming DATABASE, the path and the fix"]
    H5 -- "yes" --> H7["db.init_app and templating.init_app"]
    H7 --> H8["Publish the five Jinja globals"]
    H8 --> H9["Open an application context and run ensure_schema"]
    H9 --> H10{"task table present in sqlite_master?"}
    H10 -- "yes" --> H12["Apply nothing"]
    H10 -- "no" --> H11{"executescript of app/schema.sql succeeds?"}
    H11 -- "no" --> H6
    H11 -- "yes" --> H13["commit and log 'Applied database schema from %s'"]
    H12 --> H14["Register dashboard, tasks and project blueprints"]
    H13 --> H14
    H14 --> H15["Register the 400, 404, 500 and 405 handlers"]
    H15 --> H16["log INFO 'Taskboard ready' and DEBUG the resolved path"]
    H16 --> H17["Return the ready Flask application"]
```

### 4.5.3 Error Handling Flowchart

```mermaid
flowchart TD
    S1["A request enters the application"] --> S2{"Did a URL rule match<br/>method and path?"}
    S2 -- "no" --> S3{"GET or HEAD of a write-only<br/>task action path?"}
    S3 -- "yes" --> S4["302 to tasks.detail for the id the URL map bound"]
    S3 -- "no" --> S5["Werkzeug's default 405 response"]
    S2 -- "yes" --> S6{"Was an unknown task id<br/>named?"}
    S6 -- "yes" --> S7["abort 404"]
    S6 -- "no" --> S8{"Did a filter or quick action carry<br/>a value outside its closed set?"}
    S8 -- "yes" --> S9["abort 400 with the parameter names"]
    S8 -- "no" --> S10{"Did an unhandled exception<br/>escape the view?"}
    S10 -- "yes" --> S11["500 handler"]
    S10 -- "no" --> S12{"Did the parser reject a<br/>data-entry submission?"}
    S12 -- "yes" --> S13["200 re-render of the same form with values and field messages"]
    S12 -- "no" --> S14["200 render or 302 redirect as the flow dictates"]
    S7 --> P1["errors/404.html with links to the dashboard and the task list"]
    S9 --> P2["errors/400.html showing error.description"]
    S11 --> P3["errors/500.html stating only name, code and description"]
    S13 --> P4["The reviewer corrects one field; nothing was written"]
    S5 --> P5["The default method-not-allowed response"]
```

The dashed distinction the earlier subsections draw is visible here as the split after S8: a rejected field is a page the reviewer corrects, whereas a rejected parameter is a request the application refuses. The 500 branch carries no diagnostic detail — `errors/500.html` reads only `error.name`, `error.code` and the standard description, so neither the exception nor a stack excerpt can reach the browser.

### 4.5.4 Integration Sequence Diagrams

#### 4.5.4.1 Read Request Across Every Layer

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant W as Werkzeug router
    participant V as tasks blueprint view
    participant P as app.validation
    participant S as app.services
    participant D as SQLite connection
    participant J as Jinja templates
    B->>W: GET /tasks?status=pending
    W->>V: task_list()
    V->>P: parse_task_filters(request.args)
    P-->>V: values and errors
    alt errors not empty
        V-->>B: abort 400 renders errors/400.html
    else accepted
        V->>V: reference_day caches today on flask.g
        V->>S: list_tasks(filters, today)
        S->>D: SELECT with LEFT JOIN member and a correlated count
        D-->>S: sqlite3.Row rows
        S-->>V: frozen Task objects
        V->>S: list_members()
        S->>D: SELECT ordered by name, id
        D-->>S: rows
        V->>S: total_task_count()
        S->>D: SELECT COUNT(*)
        D-->>S: count
        V->>J: render tasks/list.html
        J-->>B: 200 HTML with the result line
    end
    Note over D: teardown_appcontext closes the connection
```

#### 4.5.4.2 Write Request with Post/Redirect/Get

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks blueprint view
    participant P as app.validation
    participant T as app.services.tasks
    participant D as SQLite connection
    B->>V: POST /tasks/7/status with status=completed and origin=list
    V->>T: get_task(7)
    T->>D: SELECT the shared projection WHERE t.id = ?
    D-->>T: row
    T-->>V: Task
    V->>V: is_valid_status("completed")
    V->>P: parse_task_filters(carried filter_* fields)
    P-->>V: validated filters
    V->>T: set_status(7, "completed")
    T->>D: UPDATE task SET status, updated_at WHERE id = ?
    T->>D: commit
    T->>D: SELECT the row back
    D-->>T: row
    T-->>V: Task
    V->>B: 302 to /tasks with the carried filters and a success flash
    B->>V: GET /tasks with those filters
    V->>B: 200 HTML showing the flash once
```

#### 4.5.4.3 Batch Sequence for the Sample-Data Load

```mermaid
sequenceDiagram
    autonumber
    participant O as Operator
    participant C as Flask CLI
    participant F as create_app
    participant Q as app.db seed_db_command
    participant L as seed.seed_database
    participant D as SQLite file
    O->>C: flask --app app seed-db
    C->>F: create_app()
    F->>F: config, database folder, ensure_schema
    F-->>C: ready application
    C->>Q: seed_db_command()
    alt seed module cannot be imported
        Q-->>O: ClickException naming the fix
    else seed module imported
        Q->>L: seed_database(DATABASE)
        L->>D: connect and PRAGMA foreign_keys = ON
        L->>D: drop four tables child-first, then executescript the schema
        L->>D: INSERT the single project row
        L->>D: executemany five member rows
        L->>D: SELECT id, email FROM member
        L->>D: executemany twelve task rows with offset deadlines
        L->>D: SELECT id FROM task ORDER BY id
        L->>D: executemany eight comment rows
        L->>D: commit through the connection context manager
        L-->>O: Seeded 1 project, 5 members, 12 tasks, 8 comments.
        Q->>Q: log the INFO event and the DEBUG path
    end
```

### 4.5.5 State Transition Diagrams

#### 4.5.5.1 Task Status

```mermaid
flowchart LR
    PEND(["pending - the INSERT default"])
    PROG(["in_progress"])
    DONE(["completed"])
    PEND -->|"status action or edit form"| PROG
    PEND -->|"status action or edit form"| DONE
    PROG -->|"status action or edit form"| PEND
    PROG -->|"status action or edit form"| DONE
    DONE -->|"status action or edit form"| PEND
    DONE -->|"status action or edit form"| PROG
    PEND -->|"same value resubmitted"| PEND
    PROG -->|"same value resubmitted"| PROG
    DONE -->|"same value resubmitted"| DONE
```

Every ordered pair is a legal transition, so the diagram is complete rather than merely permitted: there is no refused edge, no terminal state and no deletion path — `DELETE` appears nowhere under `app/`, so a task's status can change indefinitely and the row cannot leave the board through the application. The initial state is not entered by the reviewer at all in the ordinary case: the create form preselects Pending, the parser defaults an absent key to `pending`, and the column carries `DEFAULT 'pending'` with a `CHECK` that closes the set.

#### 4.5.5.2 Derived Deadline Indicator

The second state machine is not stored anywhere — it is recomputed from a stored date and a status on every render, which is why it cannot drift from the deadline filter that uses the same two inputs.

```mermaid
flowchart TD
    AD1["Stored deadline and status"] --> AD2{"No deadline, or status is completed?"}
    AD2 -- "yes" --> AD3["No state: the date renders alone, and an absent deadline reads 'No deadline'"]
    AD2 -- "no" --> AD4{"Stored value parses as a date?"}
    AD4 -- "no" --> AD5["No state: the stored text is rendered as it stands"]
    AD4 -- "yes" --> AD6{"Due date before today?"}
    AD6 -- "yes" --> AD7["overdue - Overdue"]
    AD6 -- "no" --> AD8{"Due date equals today?"}
    AD8 -- "yes" --> AD9["today - Due today"]
    AD8 -- "no" --> AD10{"Due date within today plus 6 days?"}
    AD10 -- "yes" --> AD11["soon - Due in N days"]
    AD10 -- "no" --> AD12["No state: the formatted date renders alone"]
```

The `completed` short-circuit is the whole reason status is an input to the indicator: finished work is never late, so the relative word is suppressed rather than the row hidden. The `soon` window is the same seven-day span — today through today + 6 — that the Due-this-week filter selects, so the word beside a deadline and the filter that selected the row cannot describe different work.


## 4.6 References

Every statement in this section rests on the files below. No web source was consulted; the versions quoted (Flask 3.1.3, Werkzeug 3.1.9, itsdangerous 2.2.0, click 8.5.0, blinker 1.9.0) come from the repository's own pins.

**Application factory and configuration**

- `app/__init__.py` — `create_app` start-up order, the five Jinja globals, the 400/404/500 handlers, the 405 handler with `_WRITE_ONLY_TASK_ENDPOINTS` and `_task_id_for_write_action`, the two start-up log records, and the `OSError`/`sqlite3.Error` translation.
- `app/config.py` — the five-key `config_mapping`, `DEV_SECRET_KEY`, `DEFAULT_DATABASE`, `resolve_database_path` and the session-cookie settings.
- `pyproject.toml` — package name, version, `requires-python` floor and the coverage gate.
- `requirements.txt` — the seven exact runtime pins behind the framework and signing mechanism.

**Data tier**

- `app/db.py` — the single `sqlite3.connect` site, `get_db` caching on `flask.g` under `_DB_KEY`, `row_factory`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `BUSY_TIMEOUT_SECONDS = 30.0`, `is_sqlite_integer`, `close_db`, `init_db`, `ensure_schema`, `unusable_database_error`, and the `init-db` / `seed-db` commands.
- `app/schema.sql` — the four tables, the four indexes, `CHECK (id = 1)`, the status `CHECK`, the date `GLOB` and `IS date(...)` checks, member bounds, `ON DELETE CASCADE`, and the child-first drops.
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS`, and the four frozen dataclasses with their `from_row` constructors.
- `seed.py` — `SAMPLE_DATA`, `seed_database` and its drop/`executescript`/insert/read-back/commit sequence, the offset deadlines and the summary line.

**HTTP layer**

- `app/blueprints/tasks.py` — the nine task endpoints, `_bad_request`, `_origin`, `_carried_filters`, `_list_url`, `_redirect_after_quick_action`, the render helpers, and the ordered checks in the status, assign and comment actions.
- `app/blueprints/project.py` — the single `GET`/`POST /project` view, `_values_from`, and the accepted/rejected branches of the upsert form.
- `app/blueprints/dashboard.py` — the one route, its two service calls and the absence of SQL, request input and redirects.
- `app/blueprints/__init__.py` — the package boundary and the one-service-call-per-handler convention.

**Domain services**

- `app/services/tasks.py` — `_TASK_SELECT`, `_SELECT_TASK`, the four mutation statements, the six deadline-bucket predicates, the fail-closed `ValueError`, and the read-back after every write.
- `app/services/comments.py` — `_COMMENT_SELECT`, the oldest-first ordering with the id tie-break, the task-existence probe and the insert.
- `app/services/projects.py` — `_PROJECT_ID`, the single `INSERT ... ON CONFLICT (id) DO UPDATE`, and the read-back that supplies the stored timestamps.
- `app/services/members.py` — the read-only member surface and the id guard that answers `None` without a statement.
- `app/services/metrics.py` — `_STATUS_AGGREGATE_SQL`, `_TOTAL_COUNT_SQL`, the `BEGIN DEFERRED`/`rollback` snapshot, and `total_task_count`.
- `app/services/__init__.py` — the layering contract every service honours.

**Input boundary**

- `app/validation.py` — the five parsers and their `(values, errors)` contract, all sixteen `MSG_*` sentences, `FIELD_LIMITS`, `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `parse_iso_date`, `_trim` and the NUL removal, `_resolve_member`, `resolve_member_id`, and `is_valid_status`.

**Presentation**

- `app/templating.py` — the four filters, the `format_deadline` and `app_path` globals, `reference_day` with `_REFERENCE_DAY_KEY`, `SOON_WINDOW_DAYS`, `DEADLINE_SEPARATOR`, and `deadline_state`.
- `app/templates/base.html` — the single shell, the navigation and its `aria-current` rule, the flash include and the footer.
- `app/templates/dashboard.html` — the four metric cards and their link targets, the Tasks and Project panels.
- `app/templates/project.html` — the project form, its `novalidate` pairing and the unshowable-date echo.
- `app/templates/tasks/list.html` — the filter bar include, the result line and the create-control guard.
- `app/templates/tasks/form.html` — the shared create/edit form, its `_method` action and the Status default.
- `app/templates/tasks/detail.html` — the two quick-action forms with `origin=detail`, the comment thread and the add-comment form.
- `app/templates/partials/_task_table.html` — the per-row status form with `origin=list` and the three `filter_*` inputs, the Edit link and the two empty states.
- `app/templates/partials/_filter_bar.html` — the three selects, the Apply control and the Clear link.
- `app/templates/partials/_flash.html` — the single `get_flashed_messages` call and the category-to-role mapping.
- `app/templates/partials/_field_errors.html` — the `error_summary` and `field_error` macros and the `<field>-error` id contract.
- `app/templates/errors/` — `400.html`, `404.html` and `500.html`, with `error.description` as the only failure text and no retry control.

**Verification**

- `tests/conftest.py` — the per-test temporary database through `create_app`, which is how a flow can be observed without touching `instance/taskboard.sqlite3`.
- `tests/` — the eight `test_*.py` modules whose assertions quote the messages and status codes the flows above produce.

**Folders**

- `app/` — the single package holding the whole running product.
- `app/blueprints/` — the three blueprint modules and the package marker.
- `app/services/` — the five service modules and the layering marker.
- `app/templates/` — `base.html`, `dashboard.html`, `project.html` and the three sub-folders.
- `app/templates/tasks/` — `list.html`, `form.html` and `detail.html`.
- `app/templates/partials/` — the five shared fragments.
- `app/templates/errors/` — the three failure pages.

**Related sections of this specification**

- 1.2 System Overview — the layer inventory, the post/redirect/get contract and the stated absence of latency targets.
- 2.2 Functional Requirements Table — requirements `F-001` to `F-014`, which the per-feature flows in 4.5.2 are keyed to.
- 3.5 Databases & Storage — the connection model, pragmas, schema and lifecycle behind 4.4.1.


# 5. System Architecture

## 5.1 High-Level Architecture

### 5.1.1 System Overview

#### Architecture Style and Rationale

Taskboard is a **server-rendered, single-process, layered modular monolith** over one SQLite file. Its entire architecture is declared by three files — the application factory `app/__init__.py` (218 lines), the schema `app/schema.sql` (89 lines) and the seven-pin manifest `requirements.txt` — and nothing in the tree contradicts them.

| Architectural trait | Implementation | Evidence |
|---|---|---|
| Modular monolith, one deployable unit | One Python package `app/` with four internal layers and no remote interface between them; the process is the boundary | `app/config.py` → `app/db.py`, `app/models.py` → `app/services/` → `app/validation.py` → `app/blueprints/` → `app/templating.py` |
| Composition root, no import-time work | `create_app(test_config=None) -> Flask` assembles everything in a fixed order; nothing executes at import beyond definitions | `app/__init__.py:90-218` |
| Server-rendered HTML, no client runtime | 14 Jinja templates, one 898-line stylesheet, zero `<script>` elements or event-handler attributes | `app/templates/`, `app/static/css/app.css` |
| One datastore, no ORM | Static parameterized SQL via the standard-library `sqlite3`; two `sqlite3.connect` call sites in the whole tree | `app/db.py:123`, `seed.py:349` |
| Stateless between requests | No server-side session store, no in-memory application state; the only cross-request state is a signed cookie carrying flash text | `SecureCookieSessionInterface`; `app/config.py:53-59` |

The style is chosen for the product's declared scope rather than for growth. `pyproject.toml` describes a "simple local task-management web application for a single project", the schema pins that to one row (`CHECK (id = 1)` on `project`), and the seven runtime pins are Flask and its own runtime closure. A layered monolith is the smallest structure in which the project's three non-negotiable properties survive: every rule has one home, the domain layer is testable without a request, and the whole product can be rebuilt from one file on disk.

#### Key Architectural Principles and Patterns

| Principle | What it means in the code | Enforced by |
|---|---|---|
| One composition root | Configuration, database path, data layer, template vocabulary, schema bootstrap, blueprints and error handlers are wired in dependency order in one function, so the CLI and each test build an isolated application on demand | `app/__init__.py:120-178` |
| Strict unidirectional dependencies | `app/config.py` imports only `os`; `app/models.py` only the standard library; `app/db.py` imports no application module; `app/validation.py` imports `models` and `services.members`; only `app/__init__.py` imports the blueprints | Import headers of the eleven modules under `app/` |
| One home per rule and per vocabulary | `TASK_STATUSES`/`STATUS_LABELS`/`DEADLINE_FILTER_LABELS` (`models.py`), `FIELD_LIMITS`/`ASSIGNEE_UNASSIGNED`/`STATUS_FILTERS`/`DEADLINE_FILTERS` and sixteen `MSG_*` sentences (`validation.py`), `MONTHS`/`SOON_WINDOW_DAYS` (`templating.py`), DDL (`schema.sql`) | Published to Jinja as five globals by `app/__init__.py:154-160` |
| Domain layer free of HTTP | Services return `None` for a missing row and never raise a framework exception, so the 404 decision belongs to the view; `app/services/__init__.py` documents the contract and forbids request-scoped imports | `app/services/tasks.py:237-261`, `app/services/projects.py:77-88` |
| Immutable values across layer seams | Four frozen dataclasses (`Project`, `Member`, `Task`, `Comment`) with `from_row` constructors; no template indexes a `sqlite3.Row` | `app/models.py:68-180` |
| Derived state over stored counters | The dashboard recomputes its four figures per request from one grouped aggregate plus one `COUNT(*)`; no counter column exists in the schema | `app/services/metrics.py:43-117`, `app/schema.sql` |
| Post/Redirect/Get on every successful write | Six success flashes; each accepted write answers 302 and the landing page re-reads the database, so a refresh cannot resubmit | `app/blueprints/tasks.py:383-385`, `:441-443`, `:473-475`, `:511-513`, `:539-541`; `project.py:97-99` |
| Server-authoritative navigation | Every URL is built by `url_for` or the `app_path` global; no `next` parameter and no request-supplied redirect target exists anywhere | `app/blueprints/tasks.py:189-206`; `app/templating.py:304-330` |
| Escape by default, parameterize everything | Jinja autoescaping for every `.html` template with no `|safe`; every SQL value bound as a parameter, with only fixed clause fragments concatenated | `app/templates/`; `app/services/tasks.py:226-231` |
| Fail closed | An unrecognised deadline bucket raises rather than widening the query into a full-table read; an unusable `DATABASE` becomes one CLI line rather than a traceback | `app/services/tasks.py:217-224`; `app/db.py:221-246` |
| Schema bootstrap instead of migrations | The DDL carries its own child-first `DROP TABLE IF EXISTS` statements, so it can be executed repeatedly by start-up, `init-db` and `seed-db` alike | `app/schema.sql:10-14`; `app/db.py:179-218` |

The resulting patterns are the classic ones for this style: Application Factory, Blueprint per resource, Transaction Script in each service function, Row Data Gateway returning Data Transfer Objects, Template Method for the three form flows (parse → delegate → re-render or redirect), Front Controller via Werkzeug's router, and explicit Handler registration for the failure surface.

#### System Boundaries and Major Interfaces

| Boundary | Direction | Interface | Evidence |
|---|---|---|---|
| Browser ↔ application | Inbound and outbound | HTTP/1.1 over WSGI: 12 URL rules (11 application endpoints), `application/x-www-form-urlencoded` bodies and query strings in; HTML, 302 `Location` headers and one signed `session` cookie out | Measured `app.url_map`; `app/__init__.py:176-178` |
| Operator ↔ application | Inbound | Flask CLI: `flask --app app run`, `init-db`, `seed-db`; plus the `DATABASE` and `SECRET_KEY` environment variables | `app/db.py:249-292`; `app/config.py:53-59` |
| Application ↔ datastore | Outbound | In-process `sqlite3` DB-API 2.0 connection to one file, one per application context, with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` | `app/db.py:105-134` |
| Application ↔ operator log stream | Outbound | Five records through Flask's default `StreamHandler` to stderr; no other telemetry | `app/__init__.py:216-217`; `app/db.py:193`, `:279-280` |
| Outside the boundary | — | No network service, no message broker, no identity provider, no mail transport, no HTTP client in `requirements.txt` or under `app/` | `requirements.txt`; no `jsonify`, `requests` or `urllib` usage |

The process itself is Flask's development server. Flask's CLI exposes `--with-threads` defaulting to true, so several requests may be in flight in one process; that is the concurrency the storage design must serve, and it is why WAL journal mode and the 30-second busy timeout exist (`app/db.py:57-62`).

#### Architectural Assumptions

- **One operator, one board.** No authentication, authorization or CSRF token exists; the guard is that the server binds the loopback interface when run as documented.
- **The database file is disposable.** `.gitignore` excludes `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecars, and `seed-db` rebuilds the sample board in one transaction.
- **Members are configuration, not data.** The five members arrive with `seed.py`; no member administration and no write path to `member` exists.
- **The interface ships in English.** `MONTHS` is a literal tuple precisely so a render cannot follow the host's locale (`app/templating.py:53-69`).
- **One project per database.** `CHECK (id = 1)` makes a second project row impossible rather than merely discouraged (`app/schema.sql:23`).
- **Values reach SQLite exactly as the parser accepted them.** Services never re-parse a date, so the ISO-8601 text the parser normalizes is the text the column holds.

### 5.1.2 Core Components

| Component | Primary responsibility | Key dependencies | Integration points and critical considerations |
|---|---|---|---|
| Application factory — `app/__init__.py` (218 lines) | The single composition root: layers configuration, resolves and creates the database folder, registers the data layer and template vocabulary, bootstraps the schema, mounts three blueprints and installs the 400/404/500/405 handlers | `flask`, `app.config`, `app.db`, `app.templating`, the three blueprints, `app.models`, `app.validation` | Called by the Flask CLI and every test; runs no work at import time; translates `OSError`/`sqlite3.Error` into one `click.ClickException`; must never re-register `init-db`/`seed-db` |
| Configuration — `app/config.py` (95 lines) | The five-key default mapping (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and `resolve_database_path`, which anchors a relative path at the repository root | `os` only | Reads two environment variables with working defaults; returns a fresh dict per call so no caller can mutate another's defaults; deliberately not Flask's `instance_path` |
| Data access and DDL — `app/db.py` (292 lines), `app/schema.sql` (89 lines) | The only `sqlite3.connect` call under `app/`: one connection per application context cached on `flask.g`, `sqlite3.Row` rows, foreign keys on, WAL journal, 30-second busy timeout; the four tables and four indexes; the `init-db` and `seed-db` commands | `sqlite3`, `click`, `flask.current_app`/`g`/`with_appcontext` | Every service reaches SQLite only through `get_db()`; `close_db` on `appcontext_teardown`; `ensure_schema` applies the DDL only when the `task` table is absent; `is_sqlite_integer` guards every id bind |
| Domain services — `app/services/` (5 modules, 831 lines) | `tasks` (list/get/create/update/set_status/set_assignee), `comments`, `projects` (upsert), `members` (read-only) and `metrics` (four counts); all SQL, all filtering, all commits | `app.db`, `app.models`, sibling services | Imports no Flask request helper and no template; returns frozen dataclasses or `None`; one static projection per entity so a read and its re-read cannot disagree; `dashboard_metrics` owns the only explicit transaction |
| Value objects and vocabulary — `app/models.py` (180 lines) | Frozen dataclasses `Project`, `Member`, `Task`, `Comment` with `from_row`; `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` | standard library only | The one statement of the status and deadline vocabularies; `_column` tolerates projections that omit a joined column, so one `Task` type serves every query shape |
| Input boundary — `app/validation.py` (691 lines) | Five parsers returning `(values, errors)`: project form, task form, comment form, task filters, plus `resolve_member_id`; every `MSG_*` sentence; `FIELD_LIMITS` at 120/200/2000/1000 | `app.models`, `app.services.members` | Imports no Flask object, so the pure rules are unit-testable; does the only non-read service call (member existence) and writes nothing; a rejected submission still returns the trimmed text the reviewer typed |
| HTTP layer — `app/blueprints/` (3 modules, 706 lines) | Parse one request, call exactly one service, then flash-and-redirect or re-render at 200; 11 application endpoints over 12 URL rules | `flask`, `app.models`, all five services, `app.templating.reference_day`, `app.validation` | No SQL, no connection, no date formatting, no business rule; the only module that decides between 400/404/500; no redirect target ever read from the request |
| Presentation vocabulary — `app/templating.py` (347 lines) | Four Jinja filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), two globals (`format_deadline`, `app_path`), and `reference_day`, which reads today once per request | `flask.current_app`/`g`/`has_request_context`, `app.models` | Every filter returns a string for any input, so one bad row cannot replace a page with the error view; `app_path` builds links from the URL map alone, so the shell renders for a request whose `Host` cannot be encoded |
| Screens and styling — `app/templates/` (14 files), `app/static/css/app.css` (898 lines) | The shell, five page templates, five partials and three error pages; one stylesheet whose 56 `:root` custom properties are the single source of every visual value | Jinja2 3.1.6, the five vocabulary globals, the six template callables | Shell plus `title`/`content` blocks only; all output autoescaped with no `|safe`; no script, inline style or external asset; one 640 px breakpoint |
| Sample dataset and CLI glue — `seed.py` (450 lines) | `SAMPLE_DATA` (1 project, 5 members, 12 tasks, 8 comments) and `seed_database(db_path)`: rebuild the schema, insert the rows, print the one-line summary | `contextlib`, `datetime`, `sqlite3`, `pathlib`, `app/schema.sql` | Deliberately imports nothing from `app` and needs no application context; deadlines are day offsets from the run date; reads ids back rather than capturing them per insert |
| Verification suite — `tests/` (9 files, 8,260 lines, 503 cases) | `conftest.py` plus eight modules covering configuration, seed loader, parsers, services, filters and every HTTP screen | `pytest`, Flask's own test client, `werkzeug.datastructures.MultiDict`, `sqlite3` | One temporary database per test, so no case touches `instance/taskboard.sqlite3`; the 85% branch-coverage gate lives in `pyproject.toml`, not in the fixtures |

The component boundary that matters most is the one between `app/services/` and `app/blueprints/`. Everything above that line knows about HTTP; everything below it does not. That is what lets 225 test functions assert the rules without a client, and it is why the score of requests in a render is legible from the view alone.

### 5.1.3 Data Flow Description

#### Primary Read Flows

A read never opens a write transaction. Each reads through `get_db()`, converts rows to dataclasses, and hands them to one template.

- **Dashboard (`GET /`).** `dashboard.index` calls `services.metrics.dashboard_metrics()` and `services.projects.get_project()`. `dashboard_metrics` issues `BEGIN DEFERRED` only when the connection holds no transaction, then one grouped aggregate (`SELECT status, COUNT(*) FROM task GROUP BY status`, served by `idx_task_status`) and one `COUNT(*)`, seeds the four keys at `0`, fills them by iterating `TASK_STATUSES`, and ends with `rollback()` in a `finally` because its statements only read (`app/services/metrics.py:65-117`). Three statements per render, zero writes.
- **Task list (`GET /tasks`).** `tasks.list` parses the query string, reads the request's single reference day, then calls `tasks.list_tasks(filters, today=…)`, `members.list_members()` and `metrics.total_task_count()` — three statements. `list_tasks` assembles one `WHERE` from fixed clause fragments joined with `AND` over bound parameters, orders by `t.id`, and reads with the shared projection that `LEFT JOIN`s the assignee and folds the comment count in as a correlated subquery, so no per-row query is issued (`app/services/tasks.py:93-100`, `:226-234`).
- **Task detail (`GET /tasks/<id>`).** `get_task`, `list_comments` and `list_members` — three statements. `get_task`'s `None` is the entire 404 mechanism; the comment list is ordered in SQL (`c.created_at ASC, c.id ASC`) and carries `author_name` through the join (`app/services/comments.py:33-43`).
- **Project and forms.** `GET /project`, `GET /tasks/new` and `GET /tasks/<id>/edit` read the project row, the member list and (for the edit form) the task. A create form therefore reads `member` only, and the edit form reads `task` and `member`.

#### Primary Write Flows

Every accepted write is one statement, one `commit()`, one read-back of the row it wrote, one flash, and one 302; the landing page then re-reads the database.

- **Create a task (`POST /tasks`).** The parser receives `request.form` and the current project row, and returns typed values and an error map. On acceptance `tasks.create_task` resolves the project id (nullable, so a task may precede the project record), `INSERT`s, commits, and returns `get_task(cursor.lastrowid)` (`app/services/tasks.py:264-307`).
- **Update, status change, assignment.** `update_task`, `set_status` and `set_assignee` each run one `UPDATE`, refresh `updated_at` with `datetime('now')`, commit and return the re-read row (`app/services/tasks.py:310-389`). Clearing an assignment binds `NULL` rather than running a second statement.
- **Comment (`POST /tasks/<id>/comments`).** `comments.add_comment` probes `_TASK_EXISTS` before inserting, so an unknown task returns `None` instead of raising a foreign-key error, then inserts, commits and reads the row back through the join that supplies `author_name` (`app/services/comments.py:99-115`).
- **Project (`POST /project`).** One `INSERT … ON CONFLICT (id) DO UPDATE` serves both the first save and every later edit without a read deciding which; `created_at` is absent from the `DO UPDATE` list and therefore survives (`app/services/projects.py:68-74`, `:118-131`).

A rejected data-entry post writes nothing and re-renders at 200 with the submitted values and the parser's per-field messages. A rejected quick action or filter value answers 400 before any write, naming the parameter (`app/blueprints/tasks.py:122-137`, `:466-468`, `:501-506`).

#### Integration Patterns and Protocols

- **Inbound:** one synchronous HTTP request per interaction, form-encoded, answered with rendered HTML. No JSON producer or consumer exists, and no `fetch`/XHR client since the tree ships no JavaScript.
- **Internal:** in-process function calls only. The API between layers is function signatures over mappings, frozen dataclasses and `None` — no serialization, no message passing.
- **Outbound:** DB-API 2.0 over the `sqlite3` module to a local file; there is no network protocol at any layer.
- **Cross-request:** Post/Redirect/Get plus a signed cookie. `flash` writes into the session, `partials/_flash.html` pops it once on the next render, and `itsdangerous` 2.2.0 signs the cookie with `SECRET_KEY`. No other state crosses requests.

#### Data Transformation Points

| Stage | Input | Output | Owner |
|---|---|---|---|
| Trim and normalize | Raw form or query text, possibly carrying `NUL` | Stripped text with `\x00` removed; ISO `YYYY-MM-DD` for the three calendar fields; `int` member id or `None` | `app/validation.py` (`_trim`, `parse_iso_date`, `_resolve_member`) |
| Bind | Python values | Positional parameters on a static statement | `app/services/*`, `app/db.get_db` |
| Read | `sqlite3.Row` (addressed by column name) | Frozen `Task`/`Project`/`Member`/`Comment` | `app/models.py` `from_row` classmethods |
| Render vocabulary | Stored ISO date, UTC timestamp, status string, deadline | `26 Oct 2026`, `26 Oct 2026, 14:03`, `In progress`, `13 Nov 2026 · Due today` | `app/templating.py` filters and `format_deadline` |
| Escape and compose | Dataclass plus template | HTML text, autoescaped; the only markup producers are the 14 templates | Jinja2 through `base.html` |

Two transformation points are deliberately *absent*: services never re-parse a stored date into a `date` object (SQLite holds `TEXT`, and the round trip would change its type), and templates never restate a vocabulary or format a value themselves.

#### Key Data Stores and Caches

| Store or cache | Scope | Contents | Lifetime |
|---|---|---|---|
| `instance/taskboard.sqlite3` (or `DATABASE`) | Durable, single file | `project` (≤ 1 row), `member`, `task`, `comment`; four indexes: `idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task` | Until deleted or rebuilt; git-ignored and disposable |
| WAL sidecars `-wal`/`-shm` | Durable, beside the file | Unflushed journal and shared-memory index while connections are open | Managed by SQLite |
| `flask.g["db"]` | One application context (request or CLI command) | The single `sqlite3.Connection`, with row factory, foreign keys and WAL applied | Closed by `close_db` at context teardown |
| `flask.g["deadline_reference_day"]` | One request | The `date` every deadline on the page is measured against | Discarded with the context |
| `session` cookie | Client, across requests | Flash message pairs only | Browser session; signed by `itsdangerous` |
| Jinja template cache | Process memory | Compiled templates (`LRUCache`); no bytecode cache is configured | Process lifetime |

There is no application-level result cache, no memoized query, and no materialized counter — the dashboard's four figures are recomputed on every render, which is what makes a stale figure unrepresentable.

### 5.1.4 External Integration Points

The system has **no network integration of any kind**. No HTTP client, message broker, mail transport, identity provider or cloud SDK appears in `requirements.txt` or anywhere under `app/`. What the table below records is therefore the complete set of contact points with anything outside the Python process: one file on disk, the operator's shell and environment, the browser, and the process's error stream. To keep every table within four columns, the data-exchange pattern and its protocol/format share one column.

| System name | Integration type | Data exchange pattern and format | SLA requirements |
|---|---|---|---|
| SQLite datastore (`DATABASE`, default `instance/taskboard.sqlite3`) | Embedded database, in-process, file-based | Synchronous DB-API 2.0 calls; static parameterized SQL in, `sqlite3.Row` result sets out; TEXT/INTEGER columns, ISO-8601 dates, UTC `datetime('now')` timestamps | Only stated bound is the 30-second busy timeout per statement (`BUSY_TIMEOUT_SECONDS`); no latency, throughput or availability target exists |
| Operator shell (Flask CLI) | Command-line, interactive | `flask --app app run` / `init-db` / `seed-db` in; plain-text command output plus one-line `Error: …` exit-1 messages out | Interactive; `init-db` and `seed-db` complete in one transaction each, with no timeout defined |
| Operator environment | Configuration | Two environment variables, `DATABASE` and `SECRET_KEY`, read once per `create_app` call; both have working defaults, and an empty value counts as unset | Read at process start; a change requires a restart |
| Browser (user agent) | HTTP/1.1 over WSGI | `application/x-www-form-urlencoded` and query strings in; HTML with CSS, 302 `Location` headers and one `HttpOnly; SameSite=Lax` signed `session` cookie out | No stated response-time target, no rate limit, no request-size cap (`MAX_CONTENT_LENGTH` is unset) |
| Process error stream (stderr) | Logging sink | Five plain-text records (INFO and DEBUG) through Flask's default `StreamHandler`; no structured format, no severity routing | None; records are emitted synchronously and are never retried or persisted by the application |
| `seed.py` (sample dataset) | In-process loader invoked by `seed-db` and by test fixtures | Its own `sqlite3` connection to a given path; drop, `executescript`, three `executemany` batches, one summary line on standard output | None; one transaction, and an idempotent result across repeated runs |

Two consequences follow, and both are architectural rather than incidental. First, because the only durable interface is a local SQLite file, any SQLite tool can read or repair the board without the application running, and a corrupt file is an operator problem with a documented fix (`seed-db`) instead of an application concern. Second, because there is no outbound call, the request path has no external failure mode to time out, retry or circuit-break — the whole failure surface is the local file plus the reviewer's input.


## 5.2 Component Details

### 5.2.1 Application Factory and Configuration

**Purpose and responsibilities.** `create_app(test_config=None)` is the composition root and the only place the application is assembled. It builds the Flask instance with `instance_relative_config=True`, layers `config.config_mapping(test_config)` over the defaults, raises `app.logger` from `NOTSET` to `INFO` only when the caller chose no level, resolves `DATABASE` against the repository root and writes the absolute result back into `app.config`, creates the database folder, registers the data layer and template vocabulary, bootstraps the schema inside an application context, mounts the three blueprints, installs four error handlers on the application object, and writes its start-up records. Nothing runs at import time beyond definitions, so `flask --app app` and each test build an application on demand.

**Technologies and frameworks.** Flask 3.1.3 (factory, config, blueprints, error handlers), Werkzeug 3.1.9 (`HTTPException`), `click` 8.5.0 (the `ClickException` a misconfigured database produces), `logging`, `os`, `sqlite3`.

**Key interfaces and APIs.** `create_app(test_config: dict[str, object] | None = None) -> Flask` and `__all__ = ["create_app"]`. Private helpers: `_task_id_for_write_action(app, request_obj) -> int | None` resolves the request path against `app.url_map` *as the POST it would answer* and returns the task id only for the three write-only endpoints; the nested handlers `bad_request`, `not_found`, `server_error`, `method_not_allowed` render `errors/400.html`, `errors/404.html`, `errors/500.html` and rewrite only the 405 case. Configuration exports `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, `config_mapping(test_config=None) -> dict[str, object]` and `resolve_database_path(value, repository_root) -> str`.

**Data persistence requirements.** The factory creates only the database's parent folder (`os.makedirs(exist_ok=True)`); it never creates, repairs, retries or deletes the database itself. `ensure_schema()` applies `app/schema.sql` only when the `task` table is absent, so a fresh checkout serves empty states without a manual step. An `OSError` from the folder creation or a `sqlite3.Error` from the schema application is translated into a single `click.ClickException` naming the setting, the resolved path, the library's reason and the fix.

**Scaling considerations.** Start-up work is constant and idempotent: one `sqlite_master` probe and, only on a fresh file, one DDL script. Resolving the path against `os.path.dirname(app.root_path)` rather than `instance_path` keeps the default location stable when the package is imported from elsewhere. Because the factory holds no module-level state, tests, the CLI and any future caller obtain fully isolated applications; the only per-process resource the factory creates is the Flask application object itself.

### 5.2.2 Data Access Layer and Schema

**Purpose and responsibilities.** `app/db.py` is the application's only SQLite data-access module: every connection the product opens and every statement it runs under `app/` goes through it. `app/schema.sql` is the single home of the DDL and of every rule no form posts — one project row, member name and role bounds, date validity, the status enumeration, and the comment cascade.

**Technologies and frameworks.** Standard-library `sqlite3` (measured 3.45.1), `flask.current_app`, `flask.g`, `flask.cli.with_appcontext`, `click`.

**Key interfaces and APIs.** `get_db() -> sqlite3.Connection`; `close_db(exception=None)`; `is_sqlite_integer(value) -> bool`; `init_db()`; `ensure_schema() -> bool`; `unusable_database_error(database_path, reason) -> click.ClickException`; `init_app(app)` which registers the teardown and the `init-db`/`seed-db` commands; constants `BUSY_TIMEOUT_SECONDS = 30.0`, `SCHEMA_FILENAME = "schema.sql"`.

**Data persistence requirements.** The connection is per application context, not per call: created on first use with `timeout=BUSY_TIMEOUT_SECONDS`, `row_factory = sqlite3.Row`, `PRAGMA foreign_keys = ON` (per connection, because SQLite defaults it off and the `REFERENCES`/`ON DELETE CASCADE` clauses would otherwise be documentation) and `PRAGMA journal_mode = WAL` (stored in the file, so it is a cheap no-op after the first connection). The DDL declares four tables and four indexes:

| Object | Columns and constraints worth naming | Index |
|---|---|---|
| `project` | `id INTEGER PRIMARY KEY CHECK (id = 1)`, `name`, `description DEFAULT ''`, `start_date`/`end_date` with `GLOB` shape plus `IS date(...)` calendar checks, `created_at`/`updated_at DEFAULT (datetime('now'))` | Primary key only |
| `member` | `name`/`role` `CHECK (length(…) BETWEEN 1 AND 80)`, `email UNIQUE` | Primary key, `email` unique |
| `task` | `project_id`/`assignee_id` nullable foreign keys, `status CHECK IN ('pending','in_progress','completed') DEFAULT 'pending'`, `deadline` nullable with `GLOB` shape check | `idx_task_status`, `idx_task_assignee`, `idx_task_deadline` |
| `comment` | `task_id NOT NULL REFERENCES task(id) ON DELETE CASCADE`, `author_id NOT NULL REFERENCES member(id)`, `body` | `idx_comment_task` |

The file opens with child-first `DROP TABLE IF EXISTS` statements, so executing the whole script twice in a row succeeds and leaves the same four tables and four indexes — the property that lets start-up bootstrap, `init-db` and `seed-db` share one DDL.

**Scaling considerations.** One connection per request is cheap for an in-process database and removes any need for a pool, but it means a request's connection lives exactly as long as its context. WAL is the contention strategy: a reader works from the last committed snapshot while a writer holds the write lock — the dashboard's aggregate read is exactly that case — and the 30-second timeout absorbs a competing writer such as a seed run before SQLite reports the database as locked. There is one writer at a time and no replication, partitioning or connection pooling; those are properties of the chosen store rather than of this layer.

### 5.2.3 Domain Service Layer

**Purpose and responsibilities.** `app/services/` owns all SQL, all filtering and all commits, and returns frozen dataclasses rather than rows. Five modules divide the entity surface: `tasks` (list, get, create, update, set status, set assignee), `comments`, `projects` (read and upsert), `members` (read-only) and `metrics` (the four dashboard counts). The package docstring fixes the contract every sibling honours: a view parses a request and then calls exactly one function from this package; SQLite is reached only through `app.db.get_db`; nothing here imports a request-scoped Flask helper or a template.

**Technologies and frameworks.** Standard library only — `collections.abc.Mapping`, `datetime`, `typing` — plus `app.db`, `app.models` and sibling services. No ORM, no query builder, no async, no classes and no module-level mutable state.

**Key interfaces and APIs.** `tasks.list_tasks(filters=None, today=None) -> list[Task]`, `get_task(task_id) -> Task | None`, `create_task(values) -> Task`, `update_task(task_id, values) -> Task | None`, `set_status(task_id, status) -> Task | None`, `set_assignee(task_id, member_id) -> Task | None`; `comments.list_comments(task_id) -> list[Comment]`, `add_comment(task_id, values) -> Comment | None`; `projects.get_project() -> Project | None`, `save_project(values) -> Project`; `members.list_members() -> list[Member]`, `get_member(member_id) -> Member | None`; `metrics.dashboard_metrics() -> dict[str, int]`, `total_task_count() -> int`.

**Data persistence requirements.** SQL is static module text (`_TASK_SELECT`, `_INSERT_TASK`, `_UPSERT_PROJECT_SQL`, `_LIST_COMMENTS`, …) with every submitted value bound; only fixed clause fragments and `AND`/`WHERE`/`ORDER BY` glue are concatenated. Every write commits and then re-reads the row it wrote, so a returned object carries SQLite's `id`, `created_at` and `updated_at`; a missing read-back raises `RuntimeError` to surface a broken invariant. Ids pass `is_sqlite_integer` before binding, because an out-of-range bind raises `OverflowError` instead of matching no row.

**Scaling considerations.** Two decisions bound the cost of a render. The shared `_TASK_SELECT` projection `LEFT JOIN`s the assignee and folds `comment_count` in as a correlated subquery, so a list of *n* tasks costs one statement plus *n* index seeks on `comment(task_id)` rather than *n* statements; the same projection is used for single-row reads, so a re-read can never disagree with the list, at the price of one index seek on the detail page. `dashboard_metrics` reads one grouped aggregate and one `COUNT(*)` inside a single deferred transaction, so the four figures describe one snapshot even under a concurrent commit; it starts the transaction only when the connection holds none, and ends it with `rollback()` because its statements only read.

### 5.2.4 Input Boundary

**Purpose and responsibilities.** `app/validation.py` is where every accepted submission is read. Each parser takes the plain string mapping it is handed — `request.form` for a write, `request.args` for the task list — and returns `(values, errors)`: typed values for the service call, and a `{field: message}` map that is empty exactly when the submission was accepted. Both are populated on both paths, so a rejected form comes back filled in with only the offending field flagged.

**Technologies and frameworks.** `datetime`, `collections.abc.Mapping`, `typing.TypeAlias`, plus `app.models` and `app.services.members`. No web-framework object is imported, which is what lets the pure rules be unit-tested with no request at all.

**Key interfaces and APIs.** `parse_project_form(form)`, `parse_task_form(form, project)`, `parse_comment_form(form)`, `parse_task_filters(args)`, `resolve_member_id(raw) -> int | None`, `parse_iso_date(value) -> str | None`, `is_valid_status(value) -> bool`; vocabularies `FIELD_LIMITS` (120/200/2000/1000), `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED = "unassigned"`, `DEFAULT_STATUS = "pending"`, and the sixteen `MSG_*` sentences that are the interface's only wording.

**Data persistence requirements.** None for writes: this module decides what a value is, never what to do with it. Its one service call is a read — `members.get_member` — used to resolve the assignee field, the assignee filter, the comment author and (through `resolve_member_id`) the assign quick action, so those four controls cannot disagree about which member ids exist.

**Scaling considerations.** Parsing is linear in the submitted text and bounded by the field limits before any work is attempted: the ISO date shape is checked character-wise before `date.fromisoformat` runs, and a member id is rejected on digit count before `int()` is called (a long enough digit run would otherwise raise the interpreter's conversion limit rather than return a number a lookup could reject). A NUL character is stripped along with the trim, because SQLite ends a text value at a NUL for its own text functions, so the accepted value and the stored value would otherwise differ.

### 5.2.5 HTTP Layer

**Purpose and responsibilities.** The three blueprints are the request-handling layer. Each handler parses the incoming request, calls exactly one service function, and then either flashes a confirmation and redirects or re-renders its own template at 200 carrying the submitted values and the parser's field errors. The modules contain no SQL, no connection, no date formatting, no message wording and no business rule, and no redirect target is ever built from request text.

**Technologies and frameworks.** Flask 3.1.3 (`Blueprint`, `render_template`, `flash`, `redirect`, `request`, `url_for`, `abort`, `Response`).

**Key interfaces and APIs.** Eleven application endpoints over twelve URL rules, each blueprint registered without a `url_prefix` so its rule is the whole path:

| Rule and method | Endpoint (view) | What it does | Exit |
|---|---|---|---|
| `GET /` | `dashboard.index` | `dashboard_metrics()` and `get_project()` | 200 `dashboard.html` |
| `GET /tasks` | `tasks.list` | `parse_task_filters`, `reference_day`, `list_tasks`, `list_members`, `total_task_count` | 200 `tasks/list.html`, or 400 naming each rejected parameter |
| `GET /tasks/new` · `POST /tasks` | `tasks.create` | Empty form with Status preset to Pending; or `parse_task_form` → `create_task` | 200 form, or 200 re-render with errors, or 302 to the new task |
| `GET /tasks/<int:task_id>` | `tasks.detail` | `get_task`, `list_comments`, `list_members` | 200 `tasks/detail.html`, or 404 |
| `GET /tasks/<int:task_id>/edit` · `POST /tasks/<int:task_id>` | `tasks.edit` | Stored form; or `parse_task_form` → `update_task` | 200 form, 200 re-render, 302 to detail, or 404 |
| `POST /tasks/<int:task_id>/status` | `tasks.set_status` | Existence check → closed-set check → carried-filter check → `set_status` | 302 to the filtered list or to the task |
| `POST /tasks/<int:task_id>/assign` | `tasks.set_assignee` | Existence check → `resolve_member_id` (empty clears) → `set_assignee` | 302 as above |
| `POST /tasks/<int:task_id>/comments` | `tasks.add_comment` | `parse_comment_form` → `add_comment` | 302 to detail, 200 re-render with the typed body, or 404 |
| `GET`, `POST /project` | `project.view` | Stored record and its form values; or `parse_project_form` → `save_project` | 200 `project.html`, 200 re-render, or 302 to `/project` |

**Data persistence requirements.** None directly: a view commits nothing and opens no connection. It depends on one service call being the whole mutation, which is what makes a request's transaction contain exactly one write statement.

**Scaling considerations.** All handlers are synchronous and stateless; the cost of a request is the statement count its view issues (2–4 reads, at most one write), enumerated in Section 4.1.1.2. Two behaviours matter at higher row counts: `GET /tasks` has no pagination, so a render carries every matching row, and the quick actions re-validate their carried filters before writing, which adds one parser pass but no statement. `request.method != "POST"` is tested rather than `== "GET"` because Flask adds `HEAD` to every `GET` rule, so a HEAD probe receives the form response rather than entering the write branch.

### 5.2.6 Presentation Layer

**Purpose and responsibilities.** The presentation layer turns dataclasses into HTML and is the single home of every word the interface shows about dates, deadlines and statuses. `app/templating.py` supplies four filters (`format_date`, `format_datetime`, `status_label`, `deadline_state`), two globals (`format_deadline`, `app_path`) and `reference_day`, which reads today once per request and caches it on `flask.g`. The fourteen templates supply the shell, five page templates, five partials and three error pages.

**Technologies and frameworks.** Jinja2 3.1.6 with autoescaping for every `.html` template; MarkupSafe 3.0.4 as the escaping machinery; one hand-written stylesheet with no preprocessor, framework or build step. Compiled templates are cached in an `LRUCache` in process memory and no bytecode cache is configured.

**Key interfaces and APIs.** Filters are the function names themselves, because `add_template_filter` uses `__name__`: `format_date("2026-10-26") → "26 Oct 2026"`, `format_datetime(...) → "26 Oct 2026, 14:03"`, `status_label("in_progress") → "In progress"`, `deadline_state(deadline, status) → "overdue" | "today" | "soon" | ""`. Globals: `format_deadline(deadline, status)` renders `13 Nov 2026 · Due today`; `app_path(endpoint, **values)` builds a path from the URL map bound to the fixed literal `localhost`, so the shell and the error pages still render for a request whose `Host` header cannot be encoded. The five vocabulary globals (`TASK_STATUSES`, `STATUS_LABELS` via the filter, `DEADLINE_FILTER_LABELS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `FIELD_LIMITS`) are published by the factory, so no template restates a rule or a bound.

**Data persistence requirements.** None. Presentation reads nothing but its context; the only state it touches is `flask.g`'s cached reference day, and the flash region pops messages from the signed session cookie exactly once per render.

**Scaling considerations.** Every filter returns a string for any input, so one unformattable row cannot replace a page with the error view; `format_deadline` is the deliberate exception and states an unreadable deadline's stored text so the column never falls blank. Because the tree carries no script, no inline style and no external asset, a render is one HTML document plus one stylesheet request; the stylesheet's 56 `:root` custom properties make visual change a one-file edit, and its single 640 px breakpoint is the whole responsive strategy.

### 5.2.7 Sample Data Loader and CLI

**Purpose and responsibilities.** `seed.py` holds `SAMPLE_DATA` — one project, five members, twelve tasks and eight comments — and `seed_database(db_path)`, which rebuilds the schema and writes exactly that dataset. `app/db.py` exposes it as `flask --app app seed-db` and exposes the schema reset as `init-db`. The two commands are registered once, by `db.init_app`, and a second registration would make `flask --app app` fail with "Command already registered".

**Technologies and frameworks.** `sqlite3`, `contextlib.closing`, `datetime`, `pathlib`, `click`.

**Key interfaces and APIs.** `seed_database(db_path: str | Path) -> None` and `SAMPLE_DATA`; CLI `init-db` (drops and recreates, prints `Initialized the database.`) and `seed-db` (imports `seed.seed_database`, prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, then logs one INFO and one DEBUG record). A missing top-level `seed` module becomes a one-line `ClickException` telling the operator to run from the repository root; an import that fails inside `seed.py` keeps its traceback.

**Data persistence requirements.** `seed_database` opens its own connection to the path it is handed — outside any application context, so the test fixtures can call it directly — sets `PRAGMA foreign_keys = ON`, drops the four tables child-first, executes `app/schema.sql`, then inserts the project, five members, twelve tasks and eight comments. `contextlib.closing` plus the connection's own context manager means a failed insert rolls the whole dataset back. Dates are day offsets from one `date.today()`, so the overdue, due-today and due-this-week buckets always have members on the day it runs; member and task ids are read back (members keyed by `email`, tasks `ORDER BY id` with a count assertion) rather than captured per insert.

**Scaling considerations.** The loader is O(rows) in three `executemany` batches plus two read-backs, and is idempotent by construction: a second run leaves the same dataset rather than duplicates. It imports nothing from `app`, so seeding cannot create an import cycle with the factory that invokes it.

### 5.2.8 Component Interaction Diagram

```mermaid
flowchart TD
    Browser["Browser: links and form posts only"]
    Factory["create_app: composition root, resolves DATABASE, boots schema"]
    subgraph HTTPLayer["HTTP layer: app/blueprints"]
        DashView["dashboard.index: GET /"]
        TaskView["tasks views: list, create, detail, edit, set_status, set_assignee, add_comment"]
        ProjView["project.view: GET and POST /project"]
    end
    subgraph InputBoundary["Input boundary: app/validation.py"]
        Parsers["Five parsers: values and errors"]
        Messages["FIELD_LIMITS and sixteen MSG_ constants"]
    end
    subgraph DomainLayer["Domain services: app/services"]
        TaskSvc["tasks.py"]
        CommentSvc["comments.py"]
        ProjSvc["projects.py"]
        MemberSvc["members.py"]
        MetricSvc["metrics.py"]
    end
    subgraph DataLayer["Data access"]
        DbModule["app/db.py: get_db, is_sqlite_integer, ensure_schema"]
        SchemaFile["app/schema.sql: four tables, four indexes"]
        SqliteFile[("SQLite file: DATABASE")]
    end
    subgraph Presentation["Presentation"]
        Templates["Fourteen Jinja templates"]
        TemplatingModule["app/templating.py: filters, app_path, reference_day"]
        Stylesheet["app/static/css/app.css"]
    end
    Wire["app/__init__.py: globals, blueprints, 400/404/500/405 handlers"]
    Browser --> DashView
    Browser --> TaskView
    Browser --> ProjView
    DashView --> MetricSvc
    DashView --> ProjSvc
    TaskView --> Parsers
    TaskView --> TaskSvc
    TaskView --> CommentSvc
    TaskView --> MemberSvc
    TaskView --> MetricSvc
    TaskView --> ProjSvc
    ProjView --> Parsers
    ProjView --> ProjSvc
    Parsers --> Messages
    Parsers --> MemberSvc
    TaskSvc --> ProjSvc
    TaskSvc --> DbModule
    CommentSvc --> DbModule
    ProjSvc --> DbModule
    MemberSvc --> DbModule
    MetricSvc --> DbModule
    DbModule --> SqliteFile
    SchemaFile --> SqliteFile
    DashView --> Templates
    TaskView --> Templates
    ProjView --> Templates
    Templates --> TemplatingModule
    Templates --> Stylesheet
    Factory --> Wire
    Wire --> DashView
    Wire --> TaskView
    Wire --> ProjView
    Wire --> DbModule
    Wire --> Templates
```

Two properties of the graph carry the architecture. Every arrow from the HTTP layer downward crosses exactly one service call, so no view has a second data path; and `app/validation.py` appears only on the request side, reaching the member table through a read — never a write — which is why it can be exercised with no request at all.

### 5.2.9 State Transition Diagrams

The only persisted enumerated state is a task's `status`, and the schema closes it rather than a transition table: every pair of the three values is legal, so no edge below can be refused.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: create_task, or an empty status default
    pending --> in_progress: POST /tasks/id/status
    pending --> completed: POST /tasks/id/status
    in_progress --> pending: POST /tasks/id/status
    in_progress --> completed: POST /tasks/id/status
    completed --> pending: reopen finished work
    completed --> in_progress: reopen finished work
    pending --> pending: same value submitted, updated_at still moves
    in_progress --> in_progress: same value submitted
    completed --> completed: same value submitted
```

The deadline indicator is a second, derived state: it is computed on every render from the stored deadline, the task's status and the request's reference day, and is never persisted. It exists in four values, and its transitions are driven by time passing rather than by a request.

```mermaid
stateDiagram-v2
    direction LR
    state "none (blank)" as NoneState
    state "soon: Due in N days" as SoonState
    state "today: Due today" as TodayState
    state "overdue: Overdue" as OverdueState
    [*] --> NoneState
    NoneState --> SoonState: deadline 1 to 6 days ahead
    NoneState --> TodayState: deadline is today
    NoneState --> OverdueState: deadline already past
    SoonState --> TodayState: a day passes
    SoonState --> OverdueState: two or more days pass
    TodayState --> OverdueState: a day passes
    SoonState --> NoneState: task marked completed
    TodayState --> NoneState: task marked completed
    OverdueState --> NoneState: task marked completed
```

The third state-like lifecycle is the project record, which has exactly two states and one transition in each direction, performed by a single upsert.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Absent: fresh schema, no project row
    Absent --> Stored: first accepted POST /project inserts row 1
    Stored --> Stored: later accepted POST /project updates row 1
    Stored --> Absent: init-db or seed-db rebuilds the schema
```

### 5.2.10 Sequence Diagrams for Key Flows

The create flow is the one with both terminal outcomes inside a single handler, so it shows the rejection branch and the accepted branch side by side.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.create view
    participant P as app.validation
    participant S as services.tasks
    participant R as services.projects
    participant D as app.db.get_db
    participant DB as SQLite file
    B->>V: POST /tasks with form-encoded fields
    V->>R: get_project()
    R->>D: get_db()
    D-->>R: cached connection on flask.g
    R->>DB: SELECT project WHERE id = 1
    DB-->>R: row or None
    V->>P: parse_task_form(form, project)
    P-->>V: values and errors
    alt errors is not empty
        V-->>B: 200 tasks/form.html with submitted values and messages
    else accepted
        V->>S: create_task(values)
        S->>R: get_project()
        S->>DB: INSERT INTO task, then COMMIT
        S->>DB: SELECT task by lastrowid
        DB-->>S: row
        S-->>V: Task dataclass
        V->>V: flash("Task created.", "success")
        V-->>B: 302 Location /tasks/id plus signed session cookie
    end
```

The quick action is the flow whose *exit* depends on request content, and it is the only one that reads a navigation hint. The hint chooses between two targets the application builds itself; it is never a URL.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.set_status view
    participant P as app.validation
    participant S as services.tasks
    participant DB as SQLite file
    B->>V: POST /tasks/id/status with status, origin=list, filter_* inputs
    V->>S: get_task(id)
    S->>DB: SELECT task by id
    DB-->>S: row or None
    S-->>V: Task or None
    alt task is None
        V-->>B: 404 errors/404.html
    else task exists
        V->>P: is_valid_status(status)
        alt status outside the closed set
            V-->>B: 400 with "status: Select a valid status."
        else status valid
            V->>P: parse_task_filters(filter_* only)
            alt carried filters rejected
                V-->>B: 400 naming every rejected filter, nothing written
            else filters valid
                V->>S: set_status(id, status)
                S->>DB: UPDATE task, then COMMIT, then read back
                V->>V: flash("Status updated to ...")
                V-->>B: 302 to the rebuilt filtered list, or to tasks.detail
            end
        end
    end
```

The filtered list shows the read path and the one place a query-string value becomes an error page rather than a field message.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.list view
    participant P as app.validation
    participant T as app.templating
    participant S as services.tasks
    participant M as services.metrics
    participant DB as SQLite file
    B->>V: GET /tasks?status=&assignee=&deadline=
    V->>P: parse_task_filters(request.args)
    P-->>V: filters and errors
    alt errors is not empty
        V-->>B: 400 naming each rejected parameter
    else accepted
        V->>T: reference_day()
        T-->>V: one date cached on flask.g for this request
        V->>S: list_tasks(filters, today=that date)
        S->>DB: one SELECT with LEFT JOIN member and comment count, ORDER BY id
        DB-->>S: rows
        S-->>V: list of Task
        V->>S: no further statement
        V->>M: total_task_count()
        M->>DB: SELECT COUNT(*)
        V-->>B: 200 tasks/list.html with rows, filters and total
    end
```


## 5.3 Technical Decisions

### 5.3.1 Architecture Style Decisions and Tradeoffs

Every architectural choice below is visible in the tree, and each was made in favour of the product's declared scope — one project, one operator, one local process — rather than in anticipation of scale. The "alternative rejected" column records what the code does *not* do, which is as much a part of the architecture as what it does.

| Decision area | Chosen | Alternative rejected, and why | Tradeoff accepted |
|---|---|---|---|
| Overall style | One layered modular monolith in a single process: `config` → `db`/`models` → `services` → `validation` → `blueprints` → `templating`/templates | Microservices or a split API/UI deployment: the domain is one project row, one team and one file, so a network seam would add failure modes and deployment units without dividing anything real | A single process is a single failure domain and cannot be scaled horizontally without moving the database first |
| Rendering | Server-rendered Jinja with no client runtime: every control is a link or a form submit | A single-page client over a JSON API: would require a second language, a build step and a bundler, against a seven-pin dependency floor and a stated "no build step" position | Interactions are full page loads; the tree has no incremental update, no optimistic UI and no client-side validation beyond `maxlength`/`required` hints |
| Persistence access | Hand-written parameterized SQL in five service modules | An ORM: would generate the joins and counts that `_TASK_SELECT` states explicitly and would hide the index decisions that make a render cheap | Every statement is written, reviewed and tuned by hand; schema changes must be reflected in SQL text and in `from_row` by hand |
| Composition | `create_app()` factory, no import-time work | A module-level `app` object: would make a per-test temporary database impossible and would run configuration at import | Every entry point — CLI, test, future caller — must call the factory; nothing may assume an application exists |
| Validation placement | One module that parses plain mappings and owns all sixteen messages | Framework form library (WTForms and similar): would bring a dependency and scatter wording across form classes | Parsers are hand-written and every field's rule is explicit; the module must be edited when a bound changes |
| Schema lifecycle | Idempotent DDL with child-first drops, applied at start-up, by `init-db` and by `seed-db` | A migration tool (Alembic and similar): there is no history to migrate and the file is disposable, so versioned migrations would manage a dataset that one command rebuilds | No path exists to alter a table in place; a schema change rebuilds the board |
| Layer seam | Frozen dataclasses with `from_row` constructors | Passing `sqlite3.Row` upward, or dicts: rows are mutable handles to a closed connection and would leak column names into templates | One class per entity, and every projection must satisfy `from_row` — which is why `Task`'s joined fields are defaulted |
| Dashboard figures | Derived per request from one grouped aggregate plus one `COUNT(*)` | Stored counters: would have to be maintained on every status change and backfilled whenever data changed | Every render pays two statements; a stale figure is unrepresentable |
| Write protocol | Post/Redirect/Get with the flash in a signed cookie | Server-side sessions: the only state that crosses requests is a one-shot message | No server-side session store, so no shared state — but the flash depends on `SECRET_KEY` and cannot be replayed |
| Failure surface | Four handlers registered on the application object, rendering in-shell pages | Werkzeug's default error pages: would show a reviewer a page outside the application's shell and a traceback excerpt on a 500 | The application owns the wording of every failure page and must keep them rendering for requests Flask cannot build a URL for |
| Trust boundary | No authentication, no authorization, no CSRF token; the guard is the loopback bind | A login and token scheme: the product is a local single-operator tool whose only data is disposable sample content | Any client that can reach the port can read and write every row; the deployment posture carries the guarantee |

The assumptions this style depends on are listed in Section 5.1.1; the ones with architectural force are that the board is disposable, that members are configuration rather than data, and that no second project will ever exist.

**Standards and patterns referenced.** WSGI (PEP 3333) for the process interface; DB-API 2.0 (PEP 249) for the `sqlite3` boundary; ISO 8601 (`YYYY-MM-DD`) for every stored date; RFC 6265 cookie semantics for the signed session; SQLite `INSERT … ON CONFLICT DO UPDATE` (3.24+, 3.45.1 here) for the project upsert; the Application Factory and Blueprints patterns from Flask's own guidance; and Post/Redirect/Get as the write protocol.

### 5.3.2 Communication Pattern Choices

| Interaction | Pattern chosen | Why this pattern | Evidence |
|---|---|---|---|
| Browser to application | One synchronous HTTP request per user action, form-encoded body or query string | No client runtime exists, so no channel other than a request is available; one request per action also makes each action's statement count legible | `app/blueprints/*`; measured status codes for every route |
| Application to browser | Rendered HTML plus a 302 `Location`, never partial content | The page the reviewer lands on re-reads the database, so what is shown is stored state rather than submitted state | `app/blueprints/tasks.py:383-385`, `:441-443` |
| Successful write | 302 always, with one flash message | A refresh after a redirect re-reads the page instead of resubmitting the write | Six flash sites in `app/blueprints/` |
| Rejected data-entry write | 200 re-render of the same form with submitted values and per-field messages | Keeps the address bar on the path the reviewer posted to and loses no typing; an error status would send the browser to the 400 page and lose the form | `app/blueprints/tasks.py:379-381`; `project.py:91-96`; `tasks.py:535-537` |
| Rejected closed-set value | 400 naming the parameter, raised before any write | The control only ever offers fixed values, so an out-of-set value is a malformed request rather than a field to correct | `_bad_request`, `app/blueprints/tasks.py:122-137` |
| Unknown entity | 404, decided before the payload is inspected | The resource does not exist whatever the body says; deciding it first keeps the two rejection kinds independent | `app/blueprints/tasks.py:463-464`, `:498-499`, `:531-533` |
| Read of a write-only action | 302 to the task page the action hangs off; other method mismatches keep Werkzeug's 405 | Keeps a bookmark or a cancelled resubmission inside the shell without inventing a page for a method the product does not serve | `app/__init__.py:197-214`; measured: `GET /tasks/1/status` → 302, `PUT` → 405 |
| Internal layer calls | Direct in-process function calls over mappings and dataclasses | No serialization, no schema negotiation and no partial failure between layers | `app/services/*`; `app/validation.py` |
| Cross-request state | Signed cookie carrying flash text only | One-shot messages need no store; `itsdangerous` binds the value to `SECRET_KEY` so a client cannot forge or alter it | `app/config.py:53-59`; measured `Set-Cookie: …; HttpOnly; Path=/; SameSite=Lax` |
| Navigation targets | Built by `url_for` or `app_path` from endpoint names; a carried `origin`/`filter_*` set chooses among targets the code itself names | Removes the open-redirect surface entirely; there is no `next` parameter anywhere | `app/blueprints/tasks.py:140-206`; `app/templating.py:304-330` |
| Eventing | None: no queue, no broker, no signal connection, no scheduled job | Everything the product does happens inside one request; `blinker` is pinned only because Flask imports it at start-up | `requirements.txt`; no signal connection under `app/` |

The one deliberate asymmetry is between the two rejection paths. A reviewer correcting a typed field gets the form back at 200; a request that names a value no control could produce gets a 400 page. Both are in `app/blueprints/tasks.py`, and the module docstring states the rule so the choice is not re-litigated per handler.

### 5.3.3 Data Storage Solution Rationale

| Storage decision | Chosen | Alternative rejected, and why | Rationale and consequence |
|---|---|---|---|
| Engine | SQLite 3.45.1 through the standard-library `sqlite3`, one file | A server database: the product is one local operator over one project; a server would add a process, credentials, a network protocol and a deployment step to a seven-pin manifest | The file is the database: one backup unit, one repair path, and any SQLite tool can inspect it |
| Concurrency | WAL journal mode plus a 30-second busy timeout on every connection | A connection pool or a serialized writer process: WAL already lets readers work from the last committed snapshot while a writer holds the lock | Readers never block on a writer; a writer that outlasts 30 seconds ends the request on the 500 page, by design |
| Connection lifecycle | One connection per application context, cached on `flask.g`, closed at teardown | Per-call connections: a page that reads a task, its comments and its members would open three handles | A request's statements share one snapshot cheaply; a long-lived connection would risk stale reads across requests |
| Date and timestamp storage | ISO-8601 `YYYY-MM-DD` text for dates; UTC text written by SQLite's `datetime('now')` for timestamps | `DATE`/`DATETIME` columns, or Unix epochs: SQLite has no date type, and text sorts and compares correctly for the fixed-width form | Deadlines compare as strings (`t.deadline < ?`), so the bucket predicates are index-friendly; rendering converts, storage never does |
| Identifiers | `INTEGER PRIMARY KEY`, checked against SQLite's signed 64-bit range before binding | Natural keys: the sample data names members by `email` only during seeding, and titles are not unique | An out-of-range id returns `None` like a missing row rather than raising `OverflowError` at the bind |
| Single-project rule | `CHECK (id = 1)` on `project`, with the id named in code (`_PROJECT_ID = 1`) | An application-level "only one row" check: a row written by any other path would escape it | A second project row is impossible at the storage layer, so the rule holds even for a hand-edited file |
| Project write | `INSERT … ON CONFLICT (id) DO UPDATE` | Read-then-insert-or-update: two statements and a race in which two saves both observe an empty table | One statement serves first save and every edit; `created_at` survives because the conflict clause does not name it |
| Referential integrity | `PRAGMA foreign_keys = ON` per connection, plus `REFERENCES` and `ON DELETE CASCADE` in the DDL | Relying on the schema alone: SQLite leaves the pragma off by default, so the clauses would be inert | Deleting a task removes its comments; a comment cannot name a missing task or author |
| Read cost | Four indexes, exactly one per read path; one shared projection per entity | Ad-hoc indexes or denormalized counters | Each filter, the dashboard aggregate, the deadline buckets and a task's comment list have an index; nothing else is indexed |
| Schema change | Drops and recreates through `app/schema.sql` | In-place `ALTER`: no history exists to preserve | A schema change rebuilds the board; `seed-db` restores the sample dataset in one transaction |

The choice that most constrains the future is the engine itself: a single file means no replication, no point-in-time recovery and no multi-writer scaling. Those limits are acceptable precisely because the dataset is disposable and rebuildable by one command, which is recorded in the project's own recovery posture (Section 5.4.6).

### 5.3.4 Caching Strategy Justification

| Candidate | Cached | Mechanism | Justification |
|---|---|---|---|
| SQLite connection | Yes | `flask.g["db"]`, closed by `close_db` at context teardown | A render issues two to four statements from one page; sharing a handle removes the connect cost and gives the page one snapshot |
| Deadline reference day | Yes | `flask.g["deadline_reference_day"]`, read by `templating.reference_day()` | The filter that selects a row and the word printed beside its deadline must be measured from one day, or a render straddling midnight contradicts itself |
| Compiled templates | Yes | Jinja's in-process `LRUCache`; no bytecode cache is configured | Compilation is per process and costs nothing per request; a bytecode cache would add a writable directory for no measurable gain at this size |
| Dashboard counts | No | Recomputed per render: one grouped aggregate plus one `COUNT(*)` inside one deferred transaction | A stored counter would need maintaining on five write paths and backfilling on every data change; two indexed statements are cheaper than that risk, and a stale figure becomes unrepresentable |
| Task list results, member list, project row | No | Re-read on every request | Every one of them changes through a write path in the same process; a cache would need invalidation on six writes to save a statement each |
| Static stylesheet | Partly | Flask sends it with `ETag`, `Last-Modified` and `Cache-Control: no-cache`, and answers `If-None-Match` with 304 | The browser may revalidate cheaply; `no-cache` guarantees a stylesheet edit is picked up without a hard refresh |
| HTML responses | No | No `Cache-Control` header is set on any rendered page | Every page reflects database state that a write in another tab can change; caching a board view would show work that has moved |
| Server-side session | No | Session data lives in the signed cookie | The only cross-request state is a flash message consumed by the next render, so a store would be a dependency bought for nothing |
| Query results across requests | No | — | There is no shared cache layer, no Redis, no memoization decorator anywhere under `app/` |

The strategy is therefore "cache the two things whose scope is already defined by the request, and derive everything else". It keeps the invariant that matters most for this product — a page never shows a figure the database no longer holds — at the cost of two statements per dashboard render and a handful per list render.

### 5.3.5 Security Mechanism Selection

| Concern | Mechanism selected | Where | Residual risk accepted |
|---|---|---|---|
| Authentication | None | No login, password, token or identity column exists anywhere under `app/` | Any client that can reach the port acts as the operator |
| Authorization | None | Views perform no ownership or role check; `member.role` is display text only | Every row is readable and writable by anyone who can reach the port |
| Transport exposure | Loopback binding when run as documented; no TLS configuration exists | Flask development server invoked by the operator | Anyone who rebinds to `0.0.0.0` exposes an unauthenticated writer |
| Session integrity | `itsdangerous` 2.2.0 signs the cookie with `SECRET_KEY`; `HttpOnly`, `SameSite=Lax`, and `Secure` left off | `app/config.py:53-59`; measured cookie header | The fallback key `DEV_SECRET_KEY` is visibly fake, and a deployment that forgets `SECRET_KEY` signs with a public string; no `Secure` flag means a plain-HTTP deployment would send the cookie in clear |
| CSRF | No token: no cross-site request forgery defense | No form embeds a hidden token; the only mitigation is `SameSite=Lax` on the session cookie | A cross-site form post to a write endpoint would be accepted; a state-changing `POST` needs no cookie to succeed, so `SameSite` does not close this |
| Cross-site scripting | Jinja autoescaping on every `.html` template, with no `|safe` filter and no unescaped interpolation anywhere in the 14 templates | `app/templates/*` | Correct as long as no future template disables escaping or marks a value safe |
| SQL injection | Static statements with every value bound; only fixed clause fragments concatenated | `app/services/*` | None observed: no submitted string reaches a statement as text |
| Malformed identifiers | Werkzeug's `<int:task_id>` converter plus `is_sqlite_integer` before every bind | `app/blueprints/tasks.py`; `app/services/*` | None: an unrepresentable id answers as a missing row, i.e. 404 |
| Open redirect | No `next` parameter; every `Location` built by `url_for`; the carried `origin` only chooses between two code-named targets | `app/blueprints/tasks.py:140-206` | None observed |
| Information disclosure | 500 renders `errors/500.html` inside the shell with no traceback; INFO log records never carry a filesystem path (the resolved path is DEBUG only) | `app/__init__.py:46-53`, `:192-195` | The `click` misconfiguration message does name the resolved database path, deliberately, so an operator can act on it |
| Request size | No cap: `MAX_CONTENT_LENGTH` is unset | Application defaults | A large form body is bounded only by the server's own limits and by the parser's per-field character bounds |
| Stored content | Nothing renders stored text as markup; the only untrusted stored text that reaches a page is the project name/description, task text and comment bodies, all escaped | `app/templates/` | Accepted: the risk surface is limited to escaping, which is on by default |

The pattern is deliberate: the product selects *data-integrity* mechanisms (signed cookie, parameterized SQL, escaped output, validated identifiers) and declines *access-control* mechanisms, because the deployment model is a single operator on a local machine. Section 5.4.4 states the same boundary from the runtime side.

### 5.3.6 Decision Tree Diagram

The tree below is the design-time rule the codebase follows when a new value or constraint is introduced: it answers "which module owns this?" before anything is written. It is the operational form of the "one home per rule" principle, and following it is what keeps `app/validation.py` free of Flask, `app/services/` free of wording and `app/schema.sql` free of messages.

```mermaid
flowchart TD
    Q1{"Is the value submitted by a form?"}
    Q1 -->|"Yes, and the reviewer must see a message"| A1["app/validation.py: rule plus its MSG_ constant"]
    Q1 -->|"Yes, but no wording is needed"| A2["app/schema.sql: CHECK, UNIQUE, DEFAULT, REFERENCES"]
    Q1 -->|"No, it is not form data"| Q2{"Can the database enforce it without wording?"}
    Q2 -->|"Yes"| A2
    Q2 -->|"No"| Q3{"Is it how a stored value reads on screen?"}
    Q3 -->|"Yes"| A3["app/templating.py: a filter or a global"]
    Q3 -->|"No"| Q4{"Is it a vocabulary shared by a control, the parser and the display?"}
    Q4 -->|"Yes"| A4["app/models.py: TASK_STATUSES, STATUS_LABELS, DEADLINE_FILTER_LABELS"]
    Q4 -->|"No"| Q5{"Does it decide an HTTP outcome?"}
    Q5 -->|"Yes"| A5["app/blueprints: the view; or the factory for an app-level handler"]
    Q5 -->|"No"| A6["app/services: SQL, filtering and the transaction"]
```

Two applications of the tree are recorded in the code itself. The member name and role bounds sit in `app/schema.sql` rather than in the parser, because members arrive only from the sample data and no form posts them — so there is no message to own. The bounds a form posts (project name 120, title 200, description 2000, comment body 1000) sit in `app/validation.py`, because each is paired with the sentence the reviewer sees.

### 5.3.7 Architecture Decision Records

| ID and decision | Rationale | Alternatives rejected | Consequences |
|---|---|---|---|
| **ADR-01** Layered modular monolith in one process | Scope is one project, one team, one file; layering gives one home per rule and a testable domain core without a deployment seam | Microservices; API/UI split; a single undifferentiated module | One failure domain; horizontal scaling requires replacing the store first |
| **ADR-02** Server-rendered HTML, no client runtime | A no-build, seven-pin dependency floor; forms and links are enough for every capability | SPA with JSON API; HTMX-style partial updates | Full page loads; no client-side validation beyond browser hints |
| **ADR-03** Raw parameterized SQL behind five service modules | The hot reads (a filtered list with assignee and comment count; a grouped status aggregate) are stated explicitly and served by named indexes | ORM; query builder | Statements are hand-written and must be revised when the schema changes |
| **ADR-04** Application factory with no import-time work | Tests need an isolated application per temporary database; the CLI needs `flask --app app` to build on demand | Module-level `app` object | Every caller must call `create_app`; nothing may assume a global application |
| **ADR-05** One SQLite file as the only durable store | Local single-operator tool; the file is the backup, the repair unit and the inspection surface | Server database; embedded alternative stores | No replication, no point-in-time recovery, one writer at a time |
| **ADR-06** Idempotent schema bootstrap instead of migrations | No data history to preserve; one DDL serves start-up, `init-db` and `seed-db` | Alembic-style migrations | Any schema change rebuilds the board |
| **ADR-07** Frozen dataclasses as the layer seam | Templates and callers cannot mutate a result or address a column by name; a read and its re-read cannot disagree about shape | `sqlite3.Row` upward; dicts | Every projection must satisfy `from_row`, which is why joined fields carry defaults |
| **ADR-08** One validation module owning all parsing and all messages | A rule and the words describing it must change together; parsers take plain mappings, so they are testable with no request | Framework form library; per-view validation | A new field touches this module and its `MSG_*` set |
| **ADR-09** Derived dashboard figures, never stored counters | A stale figure becomes unrepresentable; the closed status set makes the four figures reconcile | Counter columns; a materialized summary table | Two statements per dashboard render |
| **ADR-10** Post/Redirect/Get with the flash in a signed cookie | A refresh cannot resubmit; no server-side session store is needed | Server-side sessions; rendering the result without a redirect | The flash depends on `SECRET_KEY`; a deployment that leaves the default signs with a fake key |
| **ADR-11** No authentication, authorization or CSRF token | A local single-operator tool over disposable sample data; the guard is the loopback bind | Login plus token scheme; reverse-proxy auth | The port is the whole security boundary, and a rebound server is open to anyone who can reach it |
| **ADR-12** In-shell failure pages from app-level handlers | A reviewer never meets a Werkzeug page or a traceback; handlers sit on the application object so a URL-building failure still reaches them | Blueprint-level handlers; default error pages | The application owns four pages and must keep them rendering for requests with no usable `Host` |


## 5.4 Cross-Cutting Concerns

### 5.4.1 Monitoring and Observability

The application ships **no monitoring subsystem**. There is no health or readiness endpoint (the URL map's twelve rules contain no such route), no metrics counter or exporter, no tracing span, no alerting rule, no dashboard and no audit log. What it does provide is a narrow set of signals an operator can read directly: five log records, in-shell error pages, meaningful HTTP status codes, and the one-line summaries the two CLI commands print.

| Capability | Present | Mechanism | Gap |
|---|---|---|---|
| Process liveness | Indirect | The process exits when `create_app` raises on an unusable database; while running it answers HTTP | No `/health` route and no heartbeat |
| Startup diagnosis | Yes | Two factory records: an INFO event line and a DEBUG line carrying the resolved database path | Neither records the Python, Flask or SQLite version |
| Data-volume insight | Yes | `GET /` renders the four counts; `seed-db` prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` | No historical figures; each reading is of the current state only |
| Request-level failure visibility | Partly | The 400/404/500 pages and Werkzeug's own access log line per request from the development server | A 500 produces no log record of its own — the reviewer sees the page, and the process log shows only the server's access line |
| Latency and throughput metrics | No | — | Nothing is measured, emitted or retained |
| Saturation and lock contention | No | The 30-second busy timeout bounds a wait but records nothing when it expires | A lock timeout surfaces as a 500 with no distinguishing signal |
| Error-rate alerting | No | — | An operator learns of failures by using the product |
| Audit trail of writes | No | `created_at`/`updated_at` columns on `project` and `task`, `created_at` on `comment` | No actor, no before-state, no deletion history |

The architectural consequence is that this product is intended to be observed by *use* rather than by telemetry: the dashboard is the operational view, the SQLite file is the ground truth, and the shell's error pages are the failure report. Any deployment that needs alerting, per-request tracing or an audit trail would require a new cross-cutting component; nothing in the current tree is a stub for one.

### 5.4.2 Logging and Tracing Strategy

Logging is Flask's own, uncontracted by the application. `create_app` raises `app.logger` from `NOTSET` to `INFO` **only** when the caller has not chosen a level, deliberately leaving the handler and the propagation Flask installed in place: the logger is named `app`, carries one `StreamHandler` writing to `stderr`, and propagates to the root logger, which the application leaves untouched (measured: no root handlers, root level `WARNING`). No `dictConfig`, no formatter, no rotating file handler, no JSON encoder and no third-party logging library appears anywhere in the tree.

| Level | Record | Emitted by and when |
|---|---|---|
| INFO | `Taskboard ready; database initialised from the configured DATABASE setting` | `create_app` at the end of every successful build (`app/__init__.py:216`) |
| DEBUG | `Serving database at %s` (resolved absolute path) | `create_app` immediately after the INFO record (`app/__init__.py:217`) |
| INFO | `Applied database schema from %s` (schema resource path) | `init_db` whenever the DDL is executed, i.e. at start-up on a fresh file, on `init-db`, and inside `seed-db`'s rebuild (`app/db.py:193`) |
| INFO | `Seeded the sample dataset into the database named by the DATABASE setting` | The `seed-db` command after the loader returns (`app/db.py:279`) |
| DEBUG | `Seeded the sample dataset into %s` (resolved path) | The `seed-db` command, one line later (`app/db.py:280`) |

Two conventions in that set are load-bearing. First, **every INFO record is path-free by design**, so a log shipped off the machine carries no filesystem layout; the resolved path is available only at DEBUG, which a caller can enable per logger without changing the application. Second, the records describe *events*, not requests: no request id, no user, no route, no duration and no statement is logged, so a single request cannot be followed through the log at all.

**Tracing.** None. There is no correlation identifier, no span, no timing instrumentation and no OpenTelemetry (or any other) dependency. The only per-request trace is Werkzeug's access line from the development server, which names the method, path, status and response size but cannot be joined to an application record. Within the process, the equivalent of a trace is the layer contract itself: a request's path is one view → one parser → one service → one connection, so the statement count of a render is derivable from the code (Section 4.1.1.2) rather than observed.

### 5.4.3 Error Handling Patterns

Error handling follows one rule: **the layer that knows what a failure means decides it, and the layer that knows how to say it says it.** Services return `None` rather than raising for a missing row, so only the view can turn that into a 404; the parser returns a message map rather than raising, so only the view decides between re-rendering a form and aborting with 400; the factory owns the four handlers because a failure raised before a blueprint is chosen must still render inside the shell.

| Pattern | Obligation it creates | Where it is implemented |
|---|---|---|
| Four handlers on the application object | 400 and 404 render `error.name`, `error.code` and the `abort(description=…)` sentence; 500 renders a page with no traceback; 405 rewrites only a GET/HEAD of the three write-only task actions | `app/__init__.py:182-214`; `app/templates/errors/` |
| Dual rejection paths | A rejected data-entry post re-renders at 200 with values and messages; a closed-set violation aborts 400 before any write | `app/blueprints/tasks.py:379-381`, `:466-468`, `:501-506`; `project.py:91-96` |
| Existence before payload | An unknown task id is a 404 whatever the body says, so the two failure kinds stay independent | `app/blueprints/tasks.py:463-464`, `:498-499`, `:531-533` |
| Fail closed in the query builder | An unrecognised deadline bucket raises `ValueError` instead of appending no clause, so a bad value cannot widen the query into a full-table read | `app/services/tasks.py:217-224` |
| Total rendering functions | Every template filter returns a string for any input; an unknown status renders as stored text, an unreadable deadline renders as stored text | `app/templating.py:19-24`, `:209-219`, `:281-286` |
| Broken invariants are loud | A row missing after a successful write raises `RuntimeError` rather than returning `None` from a function that promises a row | `app/services/tasks.py:305-306`; `projects.py:129-130`; `comments.py:113-114` |
| Configuration failures are one line | An unusable `DATABASE` becomes a `click.ClickException` naming the setting, the path, the library's reason and the fix, with the original exception chained but not printed, and CLI exit status 1 | `app/db.py:89-94`, `:221-246`; `app/__init__.py:140-143`, `:168-172` |
| No retry, no circuit breaker, no dead letter | A lock wait is bounded by the 30-second busy timeout; when it expires the request ends on the 500 page and the operator retries deliberately | `app/db.py:57-62` |
| Shell renders without a usable host | `app_path` builds the shell's and the error pages' links from the URL map bound to a fixed literal, so a request whose `Host` header cannot be encoded still receives a page | `app/templating.py:304-330` |

Nothing is swallowed: `ensure_schema` lets `sqlite3.Error` propagate so the factory can translate it, and a corrupt database is treated as the case `seed-db` exists to rebuild rather than as something to repair silently at start-up.

```mermaid
flowchart TD
    subgraph StartupPath["Process start: create_app"]
        BootNode["create_app builds the application"]
        FolderNode{"Database folder creatable and schema applicable?"}
        CliNode["click.ClickException on one line, CLI exit status 1"]
        ReadyNode["Application ready, INFO and DEBUG records written"]
    end
    subgraph RequestPath["Request handling"]
        ReqNode["Incoming request"]
        RouteNode{"Matches a URL rule and method?"}
        RedirectNode["302 to tasks.detail"]
        DefaultNode["Werkzeug default 405 response"]
        ViewNode["Blueprint view runs"]
        ExistsNode{"Task id names a stored row?"}
        NotFoundNode["errors/404.html at 404"]
        ParseNode{"Parser returned errors?"}
        RerenderNode["200 re-render with submitted values and field messages, nothing written"]
        BadNode["400 naming the parameter, nothing written"]
        WriteNode["One service call: one statement, commit, read back"]
        WriteFailNode{"Write raised an exception?"}
        RedirectOkNode["Flash plus 302 to a code-named target"]
        ServerErrorNode["errors/500.html at 500, no traceback"]
    end
    BootNode --> FolderNode
    FolderNode -->|"No"| CliNode
    FolderNode -->|"Yes"| ReadyNode
    ReqNode --> RouteNode
    RouteNode -->|"No, GET or HEAD of a write-only task action"| RedirectNode
    RouteNode -->|"No, any other mismatch"| DefaultNode
    RouteNode -->|"Yes"| ViewNode
    ViewNode --> ExistsNode
    ExistsNode -->|"No"| NotFoundNode
    ExistsNode -->|"Yes"| ParseNode
    ParseNode -->|"Yes, data-entry post"| RerenderNode
    ParseNode -->|"Yes, filter or quick action"| BadNode
    ParseNode -->|"No"| WriteNode
    WriteNode --> WriteFailNode
    WriteFailNode -->|"No"| RedirectOkNode
    WriteFailNode -->|"Yes: sqlite3 error, integrity error or broken invariant"| ServerErrorNode
```

### 5.4.4 Authentication and Authorization Framework

**There is no authentication and no authorization.** No module under `app/` imports a login manager, a password hash, a token library or a permission check; `requirements.txt` contains no identity dependency; the schema has no account, credential or role-permission table; and no view performs an ownership test. A request carries no identity, so every read and every write is performed as the same anonymous operator.

| Aspect | Status | Evidence | Consequence |
|---|---|---|---|
| Identity | Absent | No `current_user`, no login route, no credential column anywhere | Nothing distinguishes two clients |
| Session | Present but not authentication | The signed `session` cookie carries flash text only; measured `HttpOnly; Path=/; SameSite=Lax`, no `Secure` attribute | A client that presents no cookie still reads and writes everything |
| Authorization | Absent | No role or ownership check in any view; `member.role` is rendered as text and never consulted | Any reachable client can edit any task, comment as any member and change the project |
| Comment attribution | Self-declared | The add-comment form posts `author_id`, which the parser validates only for existence | A comment can be attributed to any member |
| CSRF | Absent | No token is embedded in any form; no verification hook is registered | A cross-site form post to a write endpoint would be accepted |
| Transport protection | Absent | No TLS configuration, no `SESSION_COOKIE_SECURE` | A network-exposed deployment would carry the cookie in clear |
| Guard in place | Deployment posture | The documented run binds the loopback interface; `DEV_SECRET_KEY` is visibly fake so a real key must be supplied by environment | The security boundary is the port, not the application |

This is a stated architectural decision (ADR-11), not an unfinished area, and it is only coherent with the deployment posture: the board holds disposable sample content, the process serves one operator, and no route answers a request that arrived over a network interface the operator did not choose. Any exposure beyond loopback invalidates the decision, and the correct remedy is at the edge — a reverse proxy providing authentication and TLS — not a partial identity layer inside the application, which would have to be applied consistently to all eleven endpoints to be worth anything.

### 5.4.5 Performance Requirements and SLAs

No latency, throughput, availability, concurrency or data-volume target appears anywhere in the repository — not in `pyproject.toml`, not in `README.md` (a 17-byte placeholder), not in a configuration key. The only time bound the code states is `BUSY_TIMEOUT_SECONDS = 30.0`, which is a *ceiling on waiting for a lock*, not a service-level objective. What the architecture does provide is a set of structural properties that make cost predictable, and one measured baseline on this checkout.

| Property | Value | Evidence |
|---|---|---|
| Statements per read request | 3 for `/`, `/tasks` and `/tasks/<id>`; 2 for `/project` with a stored row | Section 4.1.1.2; `app/blueprints/` |
| Statements per write request | 1 write plus 1–4 reads (existence, parser's project read, read-back) | Section 4.1.1.2; `app/services/` |
| Index coverage | One index per read path: status filter and dashboard aggregate, assignee filter, deadline buckets, a task's comment list | `app/schema.sql:84-89` |
| Per-row queries in the list | None: the assignee name is joined and the comment count is a correlated subquery in the single projection | `app/services/tasks.py:93-100` |
| Concurrency model | Flask's development server with threads enabled by default; one writer at a time, readers served from the last committed snapshot under WAL | Flask CLI `--with-threads` default; `app/db.py:105-134` |
| Lock wait ceiling | 30 seconds per statement, then the request ends on the 500 page | `app/db.py:57-62` |
| Measured in-process baseline (12 tasks, test client, no network) | Median `/` 0.98 ms, `/tasks` 1.52 ms, `/tasks/<id>` 1.12 ms, `/project` 0.88 ms, stylesheet 0.27 ms; 98th percentile 10–20 ms | Measured on this checkout with a seeded database |
| Response size with the sample board | Dashboard 1,913 bytes; task list 18,914 bytes; task detail 3,992 bytes; project 2,736 bytes; stylesheet 28,776 bytes | Measured |
| Suite runtime as a regression proxy | 503 cases in 20.29 s | Measured |

The baseline is a development-loop figure, not a commitment: it was taken in-process against a local file with twelve tasks, so it says nothing about a slow disk, a competing writer or a remote client. Three scaling limits are visible in the design and worth stating plainly. `GET /tasks` has **no pagination**, so a render carries every matching row and its HTML grows linearly with the table. `POST /tasks` and the quick actions issue their reads and their write on one connection inside one process, so write throughput is bounded by one writer plus a 30-second lock wait. And nothing is compressed or cached at the HTTP layer for rendered pages — no `Cache-Control` is set, and no application-level result cache exists. For the declared scope these are non-issues; beyond it, pagination and a real WSGI server are the first two changes.

### 5.4.6 Disaster Recovery Procedures

Recovery is designed around one fact: **the database file is disposable.** It is excluded from version control (`instance/`, `*.sqlite3`, `*.sqlite3-wal`, `*.sqlite3-shm`, `*.sqlite3-journal`), its schema is reapplied automatically at start-up when missing, and its full sample content is rebuildable by one command that is idempotent by construction. There is therefore no backup procedure, no point-in-time recovery, no replication and no restore runbook in the repository — the recovery *is* the rebuild.

| Failure scenario | Recovery procedure | Outcome |
|---|---|---|
| Database file deleted | Start the application | `ensure_schema` finds no `task` table, applies the DDL, and the board renders with zero counts and every empty state |
| Board holds unwanted or corrupt data | `flask --app app seed-db` | The four tables are dropped and recreated child-first, then the sample dataset is written in one transaction; prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| An empty board is wanted | `flask --app app init-db` | Schema rebuilt with zero rows; prints `Initialized the database.` |
| File exists but is not a SQLite database | Delete the file, then `seed-db` | The start-up path raises a `ClickException` naming exactly this fix; nothing is deleted on the operator's behalf beyond the database's own folder |
| Folder holding the database cannot be created | Point `DATABASE` at a writable path | Same one-line error, CLI exit status 1 |
| A write fails part-way | Re-run the request | The connection commits per write; an uncommitted transaction is discarded at context teardown, so no partial row is visible |
| The seed run itself fails | Re-run `seed-db` | `contextlib.closing` plus the connection's own context manager rolls the whole dataset back; the command is idempotent |
| A statement waited past the busy timeout | Re-run the request once the competing writer finishes | The blocked statement did not commit, so no partial state exists |
| Application code is lost | Re-deploy from the repository | The code, the DDL and the sample dataset are all version-controlled; only `instance/` is not |

Two guarantees bound what is recoverable. The **recovery point objective is "since the last rebuild"**: any task, comment or project edit made after the last `seed-db` is lost, because nothing copies the file. The **recovery time objective is one command**, bounded only by how long the SQLite rebuild takes on the host. Both are acceptable precisely because the product's content is sample data, and both would have to change — a backup of the file plus a restore procedure — before the board held anything an operator could not retype.


## 5.5 References

### Repository files and folders cited as evidence

- `app/__init__.py` — the application factory, its build order, the four error handlers, the write-only-endpoint resolution and the two start-up log records.
- `app/config.py` — the five configuration keys, the `DATABASE`/`SECRET_KEY` environment reads, `DEV_SECRET_KEY` and `resolve_database_path`.
- `app/db.py` — the only `sqlite3.connect` call under `app/`, the per-context connection with row factory and pragmas, `is_sqlite_integer`, `ensure_schema`, `unusable_database_error` and the two CLI commands.
- `app/schema.sql` — the four tables, their `CHECK`, `UNIQUE`, `REFERENCES` and `DEFAULT` constraints, the child-first drops and the four indexes.
- `app/models.py` — the four frozen dataclasses, `from_row`, `_column`, `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`.
- `app/validation.py` — the five parsers, `resolve_member_id`, `parse_iso_date`, `is_valid_status`, `FIELD_LIMITS` and the sixteen `MSG_*` sentences.
- `app/templating.py` — the four filters, the `format_deadline` and `app_path` globals, `reference_day`, `MONTHS`, `SOON_WINDOW_DAYS` and the fixed path-only server name.
- `app/blueprints/` — the HTTP layer: `dashboard.py` (one read route), `project.py` (the single-project screen), `tasks.py` (nine rules, seven views, the dual rejection paths and the carried-filter redirects) and the package docstring stating the one-service-call contract.
- `app/services/` — the domain layer: `tasks.py`, `comments.py`, `projects.py`, `members.py`, `metrics.py` and the package docstring that fixes the layering rules.
- `app/templates/` — the shell, five page templates, five partials and three error pages, including `base.html` (navigation, flash region, `app_path` links) and `errors/400.html` (description rendering, autoescaping).
- `app/static/` and `app/static/css/app.css` — the only static asset: the 898-line stylesheet with 56 `:root` custom properties and a single 640 px breakpoint; no JavaScript, images, fonts or build configuration.
- `seed.py` — `SAMPLE_DATA`, `seed_database`, the day-offset dates, the id read-backs and the printed summary line.
- `tests/` — `conftest.py` (per-test temporary database, `TEST_SECRET_KEY`) plus the eight test modules; 225 test functions, 503 cases.
- `pyproject.toml` — PEP 621 metadata, `requires-python >=3.12`, the pytest paths and the 85% branch-coverage gate with `precision = 2`.
- `requirements.txt` — the seven exact runtime pins that fix the dependency floor (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0).
- `.gitignore` — the `instance/`, `*.sqlite3` and WAL/`-shm`/`-journal` exclusions that make the database disposable.
- `README.md` — the 17-byte placeholder, cited only to establish that no prose requirement is stated there.

### Cross-referenced specification sections

- Section 1.2 System Overview — component inventory, capability list and success criteria, used for terminology and to avoid restating the product overview.
- Section 4.1 System Workflows — the per-flow journeys, decision points D1–D14 and per-request statement counts referenced from Sections 5.2.5 and 5.4.5.
- Section 4.4 Technical Implementation — persistence points, transaction boundaries, caching requirements and the fallback and recovery tables, referenced from Sections 5.1.3, 5.3.3, 5.3.4 and 5.4.3.

### Runtime verification

Claims about the URL map, CLI commands, Jinja registrations, logger configuration, cookie flags, static-asset caching headers, SQLite journal mode, table and index set, measured status codes, measured response sizes and the measured request-latency baseline were confirmed by instantiating `create_app()` on a temporary database in this checkout (Python 3.12.3, Flask 3.1.3, SQLite 3.45.1) and by running the suite (`503 passed` in 20.29 s). No external web source was consulted for this section; every statement rests on the repository or on that run.


# 6. SYSTEM COMPONENTS DESIGN

## 6.1 Core Services Architecture

### 6.1.1 Architectural Verdict and Applicability

**Verdict.** Core services architecture in the distributed sense — independently deployable services, network calls between them, and the discovery, load-balancing, circuit-breaking and auto-scaling machinery that surrounds them — **is not applicable for this system**. The *service-component* view is applicable and is what the rest of this section documents, because Taskboard does contain distinct, deliberately separated service components: five domain-service modules in `app/services/` with a stated call contract, a single data-access component beneath them, and an input boundary and HTTP layer above them.

#### 6.1.1.1 Why the Distributed Patterns Do Not Apply

Taskboard is one deployable unit: a single Flask 3.1.3 application object built by `create_app()` in `app/__init__.py`, serving one SQLite database file through `app/db.py`. Five facts from the repository fix that shape and rule out a service topology:

| Fact | Evidence | Consequence |
|---|---|---|
| One process, one listener | The documented command is `flask --app app run --host 127.0.0.1 --port <port>`, Werkzeug's development server; no other WSGI server is pinned in `requirements.txt` | There is no second process to discover, balance against or fail over to |
| No inter-process communication | A text search across every `.py`, `.toml`, `.txt`, `.cfg` and `.yml` file finds no `socket`, `threading`, `multiprocessing`, `asyncio`, HTTP client, `redis`, `celery` or message-queue import outside one `urllib.parse` use in `tests/test_tasks.py` | Every component call is an in-process Python call; nothing can be retried, timed out or circuit-broken at a boundary |
| Seven runtime pins, all Flask's own closure | `requirements.txt`: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0 | No service mesh, registry, proxy, broker or orchestration client exists to be configured |
| One data store, one file | `app/schema.sql` declares four tables in one SQLite file; `.gitignore` reserves `instance/`, `*.sqlite3` and the `-wal`, `-shm`, `-journal` sidecars | There is no second database, no read replica and no sharded store to route between |
| Deployment posture is a single local user | Loopback-only bind in the documented run command; `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` in `app/config.py` is the fallback session key | Capacity is one operator on one host, which is why elasticity is absent rather than unfinished (Section 5.4.5) |

The patterns the section prompt enumerates therefore resolve to explicit absences, each covered in Section 6.1.2: no service discovery (endpoint names are resolved from the application's own URL map), no load balancer (one listener, direct connections), no circuit breaker (there is no remote call that could be skipped while a peer recovers) and no retry or backoff (a bounded 30-second lock wait is the only wait in the system).

#### 6.1.1.2 Service Component Inventory

Every component below runs in the same interpreter and is separated by contract rather than by process boundary. The boundaries are the ones the module docstrings state and the imports enforce.

| Component | Location | Responsibility | Boundary it must not cross |
|---|---|---|---|
| Composition root | `app/__init__.py` (`create_app`) | Layers configuration, resolves `DATABASE` to an absolute path, creates its folder, registers data layer, template vocabulary, three blueprints and four error handlers, bootstraps the schema | Holds no business rule, no SQL and no route; nothing runs at import time but definitions |
| HTTP layer | `app/blueprints/dashboard.py`, `project.py`, `tasks.py` | Parse a request, call exactly one service function, then flash-and-redirect or re-render at 200 | No SQL, no connection, no date formatting, no message wording, no redirect target built from request text |
| Input boundary | `app/validation.py` (691 lines) | Turn a submitted string mapping into typed values plus a `{field: message}` map that is empty exactly on acceptance; own all 16 `MSG_*` sentences and `FIELD_LIMITS` | Writes nothing, imports no web-framework object; its one service call is the `members.get_member` read |
| Domain services | `app/services/tasks.py`, `comments.py`, `projects.py`, `members.py`, `metrics.py` | Own all SQL, all filtering and all commits; return frozen dataclasses from `app/models.py` | Import no request-scoped Flask helper and no template; never return a raw `sqlite3.Row`; never raise for a missing row |
| Data access | `app/db.py` | The only caller of `sqlite3.connect` under `app/`; one connection per application context cached on `flask.g`; schema bootstrap; the `init-db` and `seed-db` commands | Holds no entity knowledge — no table name, column or projection appears in it |
| Schema | `app/schema.sql` | The single home of the DDL and of every rule no form posts: one project row, member name/role bounds, date validity, the status enumeration, the comment cascade | Carries no wording the reviewer sees for a field a form posts; those live in `app/validation.py` |
| Presentation | `app/templating.py`, `app/templates/` (14 templates), `app/static/css/app.css` | Four filters, two globals, `reference_day`, and the whole rendered surface | Computes no stored state; restates no vocabulary that the factory publishes |
| Out-of-band loader | `seed.py`, `flask --app app init-db`, `flask --app app seed-db` | Rebuild the schema and write the sample dataset (one project, five members, twelve tasks, eight comments) | Runs outside a request; `seed.py` imports nothing from `app` and opens its own connection |

#### 6.1.1.3 Dependency Direction and Layering Contract

The import graph is acyclic and points one way. Each module's imports were read directly, and the direction below is the full set of intra-package edges:

- `app/config.py` imports only `os` — it is the lowest layer, so no import cycle can form.
- `app/models.py` imports only the standard library (`dataclasses`, `sqlite3` typing) and nothing from the package, so the dataclasses can be imported by every layer without pulling one in.
- `app/db.py` imports `sqlite3`, `click` and `flask` — nothing from `app`. It is the data tier and depends on no business rule.
- `app/services/*` import `app.db`, `app.models` and, in one case, a sibling service: `tasks.py` imports `projects` so a created task can carry the single project's id, and `projects` imports nothing from `tasks`.
- `app/validation.py` imports `app.models` and `app.services.members` — the one downward read it is permitted, which is what makes the assignee field, the assignee filter, the comment author and the assign quick action agree on which member ids exist.
- `app/templating.py` imports `app.models` plus `flask`.
- `app/blueprints/*` import the services, `app.validation`, `app.templating` and `app.models`.
- `app/__init__.py` imports all of the above, and only to wire them.
- `seed.py` imports the standard library alone, so the loader cannot form a cycle with the factory that invokes it.

Two consequences follow, and both matter operationally. First, the data tier cannot acquire a business rule: a rule that must be consistent between the form and the database has to live in `app/validation.py` (bounded fields a form posts) or in `app/schema.sql` (rules no form posts), never in `app/db.py`. Second, the domain services cannot acquire an HTTP concept: no service module imports `request`, `flash`, `redirect` or a template, which is why a missing row is `None` from every read and only the view turns it into a 404.


### 6.1.2 Service Components

#### 6.1.2.1 Service Boundaries and Responsibilities

The five domain-service modules divide the entity surface along data ownership, not along screens: one module owns each table family, and the ownership is absolute — no other module issues a statement against those tables.

| Module | Public operations | Data it alone touches |
|---|---|---|
| `app/services/tasks.py` | `list_tasks(filters=None, today=None)`, `get_task(task_id)`, `create_task(values)`, `update_task(task_id, values)`, `set_status(task_id, status)`, `set_assignee(task_id, member_id)` | `task`; reads `member` through the shared `LEFT JOIN` and `comment` through the correlated `COUNT(*)` subquery |
| `app/services/comments.py` | `list_comments(task_id)`, `add_comment(task_id, values)` | `comment`, joined to `member` for the author's name |
| `app/services/projects.py` | `get_project()`, `save_project(values)` | `project` row 1 |
| `app/services/members.py` | `list_members()`, `get_member(member_id)` | `member`, read-only — there is no member administration |
| `app/services/metrics.py` | `dashboard_metrics()`, `total_task_count()` | `task`, aggregate reads only; stores no counter |

Three responsibilities are deliberately outside that table. Filtering is owned by `tasks.list_tasks`, which builds one `WHERE` clause from validated values so no row is fetched and discarded in Python; the state vocabulary is owned by `app/models.py` (`TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS`), which `metrics` and `validation` both import rather than restate; and the display-side deadline vocabulary is owned by `app/templating.deadline_state`, which measures its "soon" window from the same seven-day span (`today` through `today + 6`) that `tasks.list_tasks` uses for its "week" bucket.

A service function's contract is uniform, and the uniformity is what each component is worth:

- The return value is a frozen dataclass from `app/models.py` built by a `from_row` classmethod, or `None`, or a list — never a `sqlite3.Row`, so no caller can leak a column name or a positional index into the HTTP layer.
- A missing record is `None`, never an exception: the layer holds no HTTP concept, so the caller decides whether a miss is a field error or a 404.
- A primary key is tested with `app.db.is_sqlite_integer` before it is bound, because an id outside SQLite's signed 64-bit range raises `OverflowError` at the bind instead of matching no row — which would turn an unknown id into an exception the caller never sees coming.
- Every write commits once and then re-reads the row it wrote, by `cursor.lastrowid` or by primary key, so the returned object carries the store's `id`, `created_at` and `updated_at`. A failed read-back raises `RuntimeError` rather than returning `None` from a function that promises a row (marked `# pragma: no cover` in all three places it occurs).

#### 6.1.2.2 Inter-Service Communication Patterns

All component-to-component communication is a synchronous in-process function call. There is no serialization boundary inside the application: values are passed as plain mappings in, and frozen dataclasses out, in the same address space. The only wire protocols in the system are HTTP between the browser and the single process (12 URL rules over 11 endpoints), form-encoded request bodies, and the itsdangerous-signed session cookie that carries flash text.

**Figure 6.1.1 — Service interaction and the single data path**

```mermaid
flowchart TD
    Browser["Browser: links and form posts only, no client script"]
    subgraph CompositionRoot["Composition root"]
        Factory["create_app: config, DATABASE resolution, schema bootstrap, wiring"]
    end
    subgraph HttpLayer["HTTP layer: app/blueprints"]
        ViewNode["View: one per endpoint, 11 endpoints over 12 rules"]
    end
    subgraph InputBoundary["Input boundary"]
        Parser["parse_* returns values and errors"]
    end
    subgraph DomainServices["Domain services: app/services"]
        TaskSvc["tasks"]
        CommentSvc["comments"]
        ProjSvc["projects"]
        MemberSvc["members"]
        MetricSvc["metrics"]
    end
    subgraph DataTier["Data access"]
        GetDb["app/db.py get_db: one connection per application context"]
    end
    Store[("SQLite file named by DATABASE")]
    CliCommands["CLI: init-db and seed-db"]
    Loader["seed.py: opens its own connection"]
    Browser -->|"HTTP request"| ViewNode
    Factory --> ViewNode
    ViewNode --> Parser
    ViewNode -->|"exactly one service call"| TaskSvc
    ViewNode --> CommentSvc
    ViewNode --> MetricSvc
    ViewNode --> ProjSvc
    Parser -->|"member read, never a write"| MemberSvc
    TaskSvc -->|"project id for a new task"| ProjSvc
    TaskSvc --> GetDb
    CommentSvc --> GetDb
    ProjSvc --> GetDb
    MemberSvc --> GetDb
    MetricSvc --> GetDb
    GetDb --> Store
    CliCommands --> GetDb
    CliCommands -->|"seed-db invokes"| Loader
    Loader --> Store
```

Four properties of that graph are the communication contract:

1. **One service call per handler.** A view parses the request, makes exactly one domain-service call, and hands the result to a template; `dashboard.index` is the one exception that calls two services because it renders two independent panels (`dashboard_metrics()` and `get_project()`). No view has a second data path, so a request's statement count is derivable from the code rather than discovered at run time.
2. **One cross-service edge.** `tasks.create_task` calls `projects.get_project()` to stamp `task.project_id`, because a task may exist before the project details are recorded and `None` is the honest value for "no project yet". Every other inter-service relationship is downward: services call `get_db`, `validation` calls `members.get_member`, and `metrics.dashboard_metrics` calls its own module's `total_task_count`.
3. **The connection is the transaction boundary, not the service.** `app/db.get_db()` caches one `sqlite3.Connection` on `flask.g` per application context, so every service call in one request shares one handle. `metrics.dashboard_metrics` exploits exactly that: it opens `BEGIN DEFERRED` only when `connection.in_transaction` is false, so it either owns a snapshot or joins the caller's transaction, and it releases with `rollback()` in a `finally` because its statements only read.
4. **Import-time binding is a seam, not an accident.** `dashboard.py` and `project.py` import function names (`from app.services.metrics import dashboard_metrics`) while `tasks.py` imports modules (`from app.services import comments, members, metrics, projects`). A caller that must substitute a service therefore patches the blueprint module's binding, which is the seam the test suite uses to force an unhandled failure onto the 500 path.

#### 6.1.2.3 Service Discovery Mechanisms

There is no service discovery component: no registry, no DNS lookup, no environment-driven endpoint list and no health-check-based membership. What replaces it is resolution at assembly time plus a single configured locator value.

- **Components** are discovered by import: `create_app` mounts `dashboard.bp`, `tasks.bp` and `project.bp` by name, each blueprint is created once at module import (`bp = Blueprint(<name>, __name__)`), and each declares full paths because no `url_prefix` is used. The endpoint name `<blueprint>.<view>` is the interface: every template and every redirect resolves through `url_for`, and the 405 handler matches a request path against the application's own URL map (`app.url_map.bind_to_environ(...).match(method="POST")`) rather than parsing the path as text.
- **The one locator value** is `DATABASE`. `app.config.config_mapping()` reads it from `os.environ` or falls back to `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`; `create_app` resolves it to an absolute path against `os.path.dirname(app.root_path)` — the repository root, not `instance_path` — and writes the absolute result back into `app.config`. Every later read is `current_app.config["DATABASE"]`, already absolute, so the value is resolved once and never re-resolved per request.
- **Path building does not read the request.** `app/templating.app_path` binds the application's URL map to the fixed literal `_PATH_ONLY_SERVER_NAME` and builds a relative path from it, so the shell and the three error pages render even for a request whose `Host` header cannot be encoded — a failure mode `url_for` alone would leave unanswered.

#### 6.1.2.4 Load Balancing Strategy

There is no load balancer, reverse proxy, upstream pool or sticky-session configuration in the repository. A client connects directly to the one address the operator binds (`127.0.0.1` plus a chosen port in the documented command), and the process serves it. No deployment manifest exists to declare replicas: the repository carries no `Dockerfile`, no compose file, no orchestration descriptor and no CI configuration.

Two architectural facts govern what spreading load would mean, and both are recorded here because they constrain Section 6.1.3 rather than because they are implemented:

- **Session state is client-side.** The only cookie is the itsdangerous-signed session that carries flash messages (measured `HttpOnly; Path=/; SameSite=Lax`, no `Secure`), configured through `SESSION_COOKIE_SAMESITE` and `SESSION_COOKIE_HTTPONLY` in `app/config.py`. Any process holding the same `SECRET_KEY` can serve a request from the same client, so no session-affinity requirement arises from the application — the constraint on additional processes is the database file, not the cookie.
- **All durable state is one local file.** Since `DATABASE` must be a path every process on the host can open, additional processes on one host would contend for the same SQLite write lock; processes on different hosts cannot share it at all.

#### 6.1.2.5 Circuit Breaker Patterns

No circuit breaker is implemented, and there is no remote peer whose failure could be isolated by one. The repository contains no breaker library, no failure counter, no half-open state and no state machine of that kind. Four mechanisms occupy the space a breaker would hold in a distributed system, and each is deliberately simpler:

| Mechanism | What it does | Where |
|---|---|---|
| Fail-fast assembly | An unusable `DATABASE` (folder not creatable, file not readable as SQLite) raises a `click.ClickException` naming the setting, the resolved path, the library's reason and the fix; the process exits with status 1 instead of serving a broken instance | `app/__init__.py:140-143`, `:168-172`; `app/db.unusable_database_error` |
| Bounded wait instead of a trip | A statement needing a lock waits at most `BUSY_TIMEOUT_SECONDS = 30.0` (passed as `sqlite3.connect(timeout=...)`, with no duplicate `PRAGMA busy_timeout`), then the request ends on the 500 page | `app/db.py:57-62`, `:119-134` |
| Fail-closed query construction | An unrecognised deadline bucket raises `ValueError` rather than appending no clause, so an invalid state cannot silently widen the query into an unfiltered full-table read | `app/services/tasks.py:217-224` |
| No retry affordance on the failure page | The 500 template renders the code, the name and the standard description only — no exception text, no stack trace, no retry control and no form — so a failed write is never resubmitted automatically | `app/templates/errors/500.html` |

The distinction matters for an operator: a breaker protects a caller from a *recoverable* dependency by skipping calls. Here the only dependency is the database, and its failure is terminal for the request that hit it, so the honest responses are a bounded wait, one visible error page and a deliberate operator retry.

#### 6.1.2.6 Retry and Fallback Mechanisms

Nothing retries. There is no retry loop, no exponential backoff, no dead-letter path and no background re-attempt anywhere in `app/`, `seed.py` or the CLI commands; Section 5.4.3 records the same absence. What the system does provide is a set of deterministic fallbacks — a defined behaviour for every failure that is not retried:

| Situation | Behaviour | Where |
|---|---|---|
| Unknown task id | 404 page inside the shell; the service returned `None` and the view aborted | `app/blueprints/tasks.py:401-404`, `:428-430`, `:531-533` |
| Rejected data-entry post | 200 re-render with the submitted values and the parser's messages, nothing written | `tasks.py:379-381`, `:437-439`; `project.py:91-96` |
| Malformed filter, status or assignee | 400 page naming the parameter, raised before any write | `tasks.py:122-137`, `:466-468`, `:501-506` |
| Unexpected exception | 500 page inside the shell, with nothing of the exception on it | `app/__init__.py:192-195`; `errors/500.html` |
| GET or HEAD of a write-only action | 302 to the task page that owns the action, resolved from the URL map | `app/__init__.py:197-214` |
| `Host` header that cannot be encoded | Shell and error pages still render, because their links come from `app_path` | `app/templating.py:304-330` |
| Unformattable date, unknown status, unreadable deadline | The stored text is rendered rather than failing the page | `app/templating.py:181-219`, `:281-286` |
| No project row yet | Empty state on two screens; new tasks store `NULL` `project_id` | `app/services/projects.get_project`; `app/services/tasks.create_task` |
| Row missing after a successful write | `RuntimeError` — loud rather than a silent fallback | `app/services/tasks.py:305-306`; `projects.py:129-130`; `comments.py:113-114` |

The single deliberate omission is worth stating plainly: a lock wait that expires produces a 500 page rather than a queued retry, because the write never committed and re-issuing it is the operator's decision, not the application's.


### 6.1.3 Scalability Design

#### 6.1.3.1 Horizontal and Vertical Scaling Approach

The system scales vertically only. Nothing in the repository runs a second application process, and nothing coordinates two if they were started: the documented run command starts one Werkzeug development server bound to one loopback address, and there is no manifest, service unit, supervisor configuration or CI pipeline that would start more.

| Axis | Current posture | What bounds it | Evidence |
|---|---|---|---|
| Horizontal (more processes) | Not exercised | All processes would share one SQLite file and serialize on its write lock; different hosts cannot share it | `app/db.py:57-62`, `.gitignore` (`-wal`, `-shm` sidecars) |
| Vertical (bigger host) | The only axis in use | Statements per request, page payload growth, and one writer at a time | Section 5.4.5 baseline; `app/schema.sql` indexes |
| Per-request cost | Fixed by the code path, not by configuration | 3 statements for `/`, `/tasks` and `/tasks/<id>`; 2 for `/project` with a stored row | Section 4.1.1.2; `app/blueprints/` |

**Figure 6.1.2 — Scalability architecture of a single deployment unit**

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        BrowserNode["Browser: HTML and one stylesheet, no client runtime"]
    end
    subgraph NotDeployed["Absent from the repository"]
        LbNode["No load balancer or upstream pool"]
        ScaleNode["No autoscaler, health check or orchestration manifest"]
    end
    subgraph Runtime["Single OS process: flask --app app run"]
        ThreadPool["Request threads, one application context each"]
        subgraph RequestContext["Per-request context"]
            ConnectionNode["get_db connection created on first use"]
        end
        TemplateCache["Jinja template cache held in process memory"]
    end
    subgraph LocalStore["Local filesystem"]
        DbFile[("taskboard.sqlite3")]
        WalFiles[("sqlite3-wal and sqlite3-shm sidecars")]
    end
    VerticalNode["Vertical axis: more CPU and RAM on the same host"]
    BrowserNode -->|"direct TCP to the bound address"| ThreadPool
    LbNode -.->|"absent: connection is direct"| ThreadPool
    ScaleNode -.->|"absent: process count is chosen by hand"| ThreadPool
    ThreadPool --> ConnectionNode
    ConnectionNode -->|"reads from the last committed snapshot"| DbFile
    ConnectionNode -->|"one writer at a time, 30 s lock wait"| WalFiles
    Runtime --- VerticalNode
```

#### 6.1.3.2 Auto-Scaling Triggers and Rules

There are none, and none could be wired without new components. The repository provides no trigger source and no actuator:

- **No health or readiness endpoint.** The URL map's 12 rules contain no such route, so nothing can decide a new instance is ready (Section 5.4.1).
- **No metrics or saturation signal.** Nothing measures latency, throughput, queue depth or lock contention; the four dashboard counts are business volume, computed per render from the `task` table, not load.
- **No scaling policy surface.** `app/config.py` declares exactly five keys (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`); none concerns workers, concurrency, pool size or limits.
- **No orchestrator to act on a policy.** There is no container definition, no process manager unit, no `Dockerfile` and no workflow file in the tree.

The practical substitute is an operator decision from the two signals the process does emit: the INFO start-up record and the 400/404/500 responses the shell returns. When the 500 page begins appearing during seed runs or bulk writes, that is the 30-second lock ceiling being reached, and the correct response is to let the competing writer finish rather than to add instances — more processes would contend for the same lock.

#### 6.1.3.3 Resource Allocation Strategy

Resources are allocated per application context, lazily, and released by Flask's teardown rather than by a pool:

- **Database connections.** One `sqlite3.Connection` per application context, created on first use by `get_db()` and closed by `close_db()` on `teardown_appcontext`. `close_db` tolerates a context that never opened one, so a request that only renders a static asset pays nothing. `sqlite3.connect` is called with the path and `timeout` only — the default `check_same_thread=True` is left in place, which is safe precisely because the handle lives on `flask.g` for one context and is never handed to another thread. There is no connection pool to size and no pool exhaustion failure mode.
- **Lock budget.** `BUSY_TIMEOUT_SECONDS = 30.0` is the per-statement ceiling on waiting for a lock; the value has one home and no duplicate `PRAGMA busy_timeout`.
- **Concurrency posture.** The application keeps no shared mutable module state: services hold only static SQL constants, the vocabulary tuples in `models`/`validation`/`templating` are immutable, and the only per-request caches are `flask.g`'s connection and `reference_day`. This is what allows the documented development server, which serves requests in threads, to be used at all.
- **Memory.** Two allocations grow with use: the Jinja template cache held in process memory (no bytecode cache is configured) and the rendered page itself, which grows linearly with the number of matching task rows because `GET /tasks` has no pagination.

#### 6.1.3.4 Performance Optimization Techniques

Every optimisation in the codebase is in the query path or the render path, and each has a stated reason in its module docstring.

| Technique | Mechanism | Evidence |
|---|---|---|
| No per-row queries in the list | One shared projection `LEFT JOIN`s the assignee and folds `comment_count` in as a correlated subquery, so a list of *n* tasks costs one statement plus *n* index seeks on `comment(task_id)` rather than *n* statements | `app/services/tasks.py:93-100` |
| Index per read path | `idx_task_status` (status filter and dashboard aggregate), `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task` | `app/schema.sql` |
| Four counts in two statements | One grouped `SELECT status, COUNT(*) … GROUP BY status` plus one `COUNT(*)`, instead of a count per card, and both inside one deferred transaction so the figures describe one snapshot | `app/services/metrics.py:43-44`, `:81-117` |
| Filtering in SQL | All three filters become bound-parameter `WHERE` clauses; no row is fetched and discarded in Python | `app/services/tasks.py:179-234` |
| One clock read per request | `reference_day()` caches today on `flask.g` and is passed to the filter, so the deadline bucket and the rendered deadline word cannot disagree | `app/templating.py:152-178`; `app/blueprints/tasks.py:337-345` |
| Dates stored as ISO text | `TEXT` dates in `YYYY-MM-DD` form compare lexicographically, so deadline buckets and ordering need no parsing or conversion | `app/schema.sql`; `app/services/tasks.py:196-216` |
| One connection per request | The dashboard's two reads, the task read, the comment read and the member read share a handle, so a page costs one open and one close | `app/db.py:105-134` |
| No client-side work | One HTML document plus one stylesheet per page; no script, no external asset, no build step | `app/templates/`, `app/static/css/app.css` |

The gaps are equally factual: no pagination on `GET /tasks`, no HTTP cache header configured for rendered pages or for the stylesheet (`config_mapping` sets none), no compression, no application-level result cache, and no way to reuse a finished render.

#### 6.1.3.5 Capacity Planning Guidelines

Capacity is bounded by four numbers, and each can be reasoned about before deployment because it is a property of the design rather than a tuning knob.

| Axis | What bounds it today | Guidance for the operating range |
|---|---|---|
| Writers | One at a time, serialized by SQLite's write lock; a competing writer may hold it for up to the 30-second ceiling | Keep bulk work (`seed-db`, external tools opening the file) out of peak use; a write queue is unnecessary while one operator posts forms |
| Readers | Unbounded concurrency at the SQLite level: under WAL a reader works from the last committed snapshot while a writer holds the lock (verified by `tests/test_dashboard.py:712`) | Add read capacity by adding threads, not cautious locking; the dashboard aggregate is the read that benefits |
| Page payload | Linear in matching task rows; `GET /tasks` renders every match; the seeded board produces an 18,914-byte task list against a 1,913-byte dashboard (Section 5.4.5) | Pagination is the first change needed if a single board is expected to hold materially more than a few thousand tasks |
| Deployment footprint | One Python process (≥3.12) plus one SQLite file and its sidecars; `instance/` is the only writable location | Size the host for the process and the file together; keeping them on local disk preserves WAL semantics |

The quantitative anchor available is the in-process baseline recorded in Section 5.4.5 (median 0.88–1.52 ms per page on a seeded twelve-task database, 98th percentile 10–20 ms). It is a development-loop measurement taken with the test client, so it establishes the shape of the cost — statements, not bandwidth — and not a service-level commitment. No latency, throughput or availability target exists anywhere in the repository, and none should be inferred from that figure.


### 6.1.4 Resilience Patterns

#### 6.1.4.1 Fault Tolerance Mechanisms

Fault tolerance is built from isolation boundaries that are cheap in a single process: one connection per request, one committed statement per write, one render that either completes or becomes an error page.

| Mechanism | What it guarantees | Evidence |
|---|---|---|
| Per-context connection and teardown | A failing request still returns its handle; `close_db` runs on `teardown_appcontext` and tolerates a context that never opened one | `app/db.py:162-176`, `:283-292` |
| Commit per write | Each mutation is one statement followed by `commit()`, so no partial row is visible and a failed request leaves nothing behind | `app/services/tasks.py:302`, `:344`, `:366`, `:388`; `projects.py:125-126` |
| Snapshot reads under WAL | A reader works from the last committed snapshot while a writer holds the lock, so a concurrent write cannot turn a page into a 500 | `app/db.py:127-132`; `tests/test_dashboard.py:712-757` |
| Transaction ownership | `dashboard_metrics` opens `BEGIN DEFERRED` only when the connection has none, and releases with `rollback()` in a `finally`, so a failed render leaves no transaction open | `app/services/metrics.py:88-117` |
| Bounded lock wait | A statement waits at most 30 seconds for a lock, then reports the database as locked instead of hanging the request | `app/db.py:57-62`, `:119-125` |
| Handlers on the application object | A failure raised before a blueprint is chosen still renders inside the shell; 400, 404 and 500 render `error.name`, `error.code` and the supplied description only | `app/__init__.py:182-195` |
| Start-up validation | The schema is applied inside an application context at build time, and an unusable database is translated into a one-line CLI error rather than a traceback | `app/__init__.py:162-172` |
| Loud invariants | A row missing after a successful write raises `RuntimeError`; `ensure_schema` lets `sqlite3.Error` propagate | `app/services/*`; `app/db.py:196-218` |

**Figure 6.1.3 — Failure containment: assembly time and request time**

```mermaid
flowchart TD
    subgraph AssemblyTime["Assembly time"]
        BuildNode["create_app builds the application"]
        PathNode{"Folder creatable and schema applicable?"}
        RefuseNode["ClickException on one line, exit status 1, file untouched"]
        ReadyNode["Application serves requests"]
    end
    subgraph RequestTime["Request time"]
        ReqNode["Request arrives"]
        RouteNode{"Route and method match?"}
        RedirectNode["302 to the task page for a read of a write-only action"]
        DefaultNode["Werkzeug default 405 response"]
        ViewNode["View runs"]
        ExistsNode{"Row exists?"}
        NotFoundNode["404 page inside the shell"]
        ParseNode{"Parser errors?"}
        FormNode["200 re-render with values and messages, nothing written"]
        BadNode["400 page naming the parameter, nothing written"]
        WriteNode["One statement, then commit, then read back"]
        LockNode{"Write lock held by another connection?"}
        WaitNode["Wait up to 30 s for the lock"]
        OkNode["Flash and 302 to a code-named target"]
        FailNode["500 page inside the shell, no traceback"]
    end
    BuildNode --> PathNode
    PathNode -->|"no"| RefuseNode
    PathNode -->|"yes"| ReadyNode
    ReadyNode --> ReqNode
    ReqNode --> RouteNode
    RouteNode -->|"no: read of write-only action"| RedirectNode
    RouteNode -->|"no: other method mismatch"| DefaultNode
    RouteNode -->|"yes"| ViewNode
    ViewNode --> ExistsNode
    ExistsNode -->|"no"| NotFoundNode
    ExistsNode -->|"yes"| ParseNode
    ParseNode -->|"yes: data-entry post"| FormNode
    ParseNode -->|"yes: filter or quick action"| BadNode
    ParseNode -->|"no"| WriteNode
    WriteNode --> LockNode
    LockNode -->|"no"| OkNode
    LockNode -->|"yes"| WaitNode
    WaitNode -->|"released in time"| OkNode
    WaitNode -->|"timeout expired"| FailNode
    WriteNode -->|"exception or broken invariant"| FailNode
```

The shape of that flow is the fault-tolerance policy: every failure resolves to exactly one named page or one flash-and-redirect, no failure leaves a partial write, and no failure is retried on the user's behalf.

#### 6.1.4.2 Disaster Recovery Procedures

Recovery rests on one design decision: **the database file is disposable.** It is excluded from version control (`instance/`, `*.sqlite3`, `*.sqlite3-wal`, `*.sqlite3-shm`, `*.sqlite3-journal` in `.gitignore`), its schema is applied automatically at start-up when the `task` table is absent, and its entire sample content is rebuilt by one idempotent command. There is no backup procedure, no point-in-time recovery, no replication and no restore runbook in the repository — the recovery path *is* the rebuild.

| Failure | Recovery action | Result |
|---|---|---|
| File deleted or emptied | Start the application | `ensure_schema` finds no `task` table, applies `app/schema.sql`, and the board serves empty states with zero counts |
| Data unwanted or corrupt | `flask --app app seed-db` | Four tables dropped child-first, schema reapplied, sample dataset written in one transaction |
| Empty board wanted | `flask --app app init-db` | Schema rebuilt with zero rows |
| File present but not SQLite | Delete it, then `seed-db` | The start-up error names exactly this fix; nothing is deleted on the operator's behalf beyond the database's own folder |
| Folder not creatable | Point `DATABASE` at a writable path | Same one-line error, exit status 1 |
| Seed run failed part-way | Re-run `seed-db` | `contextlib.closing` and the connection's context manager roll the whole dataset back |

Both recovery objectives are therefore expressed in commands rather than in time: the recovery point is *since the last rebuild* — any task, comment or project edit made after the last `seed-db` is lost, because nothing copies the file — and the recovery time is *one command*, bounded only by how long the rebuild takes on the host. Section 5.4.6 states the same objectives from the operational side; this section records why the architecture can accept them: the board holds disposable sample content and the process is one operator's local tool.

#### 6.1.4.3 Data Redundancy Approach

There is no data redundancy in the storage sense. One SQLite file holds all durable state; there is no replica, no mirror, no snapshot job, no `VACUUM INTO` copy and no code path that copies the file. The `-wal` and `-shm` sidecars are WAL bookkeeping beside the same file, not a second copy, and `.gitignore` treats all three as disposable.

What the repository does hold in more than one place is the means of reconstructing the data, and those are the real redundancy:

- **Structure** — `app/schema.sql` is version-controlled and idempotent (it opens with child-first `DROP TABLE IF EXISTS` statements), so it can rebuild the full schema into any empty file, by start-up bootstrap, `init-db` or `seed-db`.
- **Content** — `seed.py` holds `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments) in code, so the documented dataset is reproducible from the repository alone.
- **Integrity rules duplicated by design** — `PRAGMA foreign_keys = ON` is set per connection because SQLite defaults it off, which is what makes the `REFERENCES` clauses and `ON DELETE CASCADE` enforce rather than document; `CHECK (id = 1)` makes the single project a schema rule; `CHECK (status IN (...))` closes the status set; `email UNIQUE` identifies a member. These are not copies of data but guarantees that hold in every copy the file ever has.

The consequence to state plainly: losing the file loses every edit made since the last rebuild, and no mechanism exists to recover it. Section 5.4.6 reaches the same conclusion and names what a deployment holding irreplaceable content would need first — a copy of the file plus a restore procedure.

#### 6.1.4.4 Failover Configurations

No failover configuration exists: no standby process, no health-check endpoint for a supervisor to probe, no process manager unit, no leader election and no shared-nothing replica set. Nothing in the repository restarts the process if it dies; the documented operator action after a crash is to run the serve command again.

Three properties make that acceptable and worth recording as the architectural stance:

- **Cold start is cheap and self-healing.** `create_app` performs one `sqlite_master` probe and, only on a fresh file, one DDL script — so a restart onto a missing file produces a working, empty board rather than a failed start.
- **There is no warm state to lose.** The process holds no in-memory business state: no session store (flash text is in the signed cookie), no cache of query results, no counter. A restart therefore cannot lose anything a client had been shown.
- **Two concurrent processes are not a failover pair.** Both would open the same file, both would serve reads from committed snapshots, and their writes would serialize on the lock — but nothing coordinates them, and no component elects a writer. The schema keeps that safe rather than correct-by-coordination: `project` allows only row 1, and `save_project` is a single `INSERT … ON CONFLICT(id) DO UPDATE` with no read-then-write step, so two concurrent saves cannot both observe an empty table and collide on the primary key.

#### 6.1.4.5 Service Degradation Policies

Degradation is per page, never per feature. A request either renders complete content, a named error page inside the shell, or a re-rendered form with messages; there is no partial page, no read-only mode and no stale-content fallback.

| Condition | Degraded behaviour | Capability preserved |
|---|---|---|
| No data at all | Dashboard renders zero counts; task list renders its empty state; project screen shows "No project details yet." | Every screen and route works before `init-db` or a seed run |
| No project row | Project panel and screen show their empty state; tasks are created with `NULL` `project_id` | Task creation, assignment, comments and status changes all continue |
| Malformed request content | 400 page inside the shell, naming the parameter, raised before any write | The rest of the board is unaffected; no row changed |
| Unknown task id | 404 page inside the shell | Every other route and record works |
| Read of a write-only action | 302 to the task page the action belongs to | The reviewer lands on a usable page rather than a bare 405 |
| `Host` header cannot be encoded | Shell, navigation and error pages still render via `app_path` | The failure itself is reported inside the product |
| Unexpected exception | 500 page with the code, the name and the standard description only | Nothing of the application's internals reaches the visitor |
| Lock held past 30 seconds | 500 page; the blocked statement did not commit | No partial state; a deliberate retry succeeds once the writer finishes |
| Stored value the interface does not recognise | The stored text is rendered instead of failing the render | One odd row cannot replace a page with an error |

The deliberate limits of that policy are equally clear: there is no cached render to fall back on when the database is unavailable, no queue that accepts a write for later, and no per-panel degradation — the dashboard's four cards and the task list's rows are all-or-nothing because each is produced by one service call.


### 6.1.5 Required Diagrams

#### 6.1.5.1 Diagram Inventory

Each required diagram is placed in the sub-section whose argument it carries, so a reader meets it in context. The inventory below is the complete set for this section.

| Label | Subject it establishes | Form | Location |
|---|---|---|---|
| Figure 6.1.1 | Service interaction: components, the single data path, and the one cross-service edge | Flowchart | Section 6.1.2.2 |
| Figure 6.1.2 | Scalability architecture: one process, per-request connection, WAL store, absent scaling components | Flowchart | Section 6.1.3.1 |
| Figure 6.1.3 | Resilience: failure containment at assembly time and request time | Flowchart | Section 6.1.4.1 |
| Figure 6.1.4 | Inter-component call order, including the rejection branch that issues no write | Sequence | Section 6.1.5.2 |

#### 6.1.5.2 Service Interaction Sequence

The diagram below shows the ordering the component contract imposes, and the two facts a flowchart cannot show as clearly: the parser always returns before a service is called, and a rejected request never reaches the data tier at all.

**Figure 6.1.4 — Call order across components for one request**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as Blueprint view
    participant P as app.validation
    participant S as Domain service
    participant D as app.db.get_db
    participant DB as SQLite file
    B->>V: form post or GET over the single listener
    V->>P: parse with request.form or request.args
    P-->>V: values and errors
    alt errors returned
        V-->>B: 200 re-render with messages, or 400 page, no write issued
    else accepted
        V->>S: exactly one service call with typed values
        S->>D: get_db
        D-->>S: the context's single cached connection
        S->>DB: statement with every value bound
        DB-->>S: rows, or the written row read back
        S->>S: commit on a write, then re-read the row
        S-->>V: frozen dataclass, list, or None
        V->>V: flash text and a url_for target
        V-->>B: 302 with the signed session cookie
    end
```


### 6.1.6 References

- `app/__init__.py` — the composition root `create_app()`; the four error handlers (`400`, `404`, `500`, and the `405` redirect for reads of write-only actions); blueprint registration without `url_prefix`; the schema bootstrap in an application context; the constant `_WRITE_ONLY_TASK_ENDPOINTS`; the start-up INFO and DEBUG records.
- `app/config.py` — `config_mapping()` and its five keys (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`), `resolve_database_path()`, `DEFAULT_DATABASE`, `DEV_SECRET_KEY`; establishes that `DATABASE` is the system's only locator value and that no worker, pool or limit setting exists.
- `app/db.py` — `get_db()` and the per-context connection cached on `flask.g`; `close_db()` on `teardown_appcontext`; `BUSY_TIMEOUT_SECONDS = 30.0` used as the connect timeout; `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`; `is_sqlite_integer()`; `init_db()`, `ensure_schema()`, `unusable_database_error()`, `init_app()` and the `init-db`/`seed-db` commands.
- `app/schema.sql` — four tables (`project`, `member`, `task`, `comment`) and four indexes (`idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task`); child-first drops; `CHECK (id = 1)`; the closed status set; the comment cascade.
- `app/models.py` — the frozen dataclasses and `from_row` constructors that every service returns, plus `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`.
- `app/templating.py` — `reference_day()` cached on `flask.g`; `app_path()` bound to a fixed literal server name; the total filters that keep a render from failing on one odd value.
- `app/validation.py` — the parsers returning `(values, errors)` and the absence of any web-framework import; `is_valid_status`, `resolve_member_id`, `FIELD_LIMITS` and the sixteen `MSG_*` sentences.
- `app/services/tasks.py` — the shared `_TASK_SELECT` projection, `LEFT JOIN` and correlated comment count; the three filters and the fail-closed `ValueError`; the write statements, commit and read-back, and the `RuntimeError` on a broken invariant.
- `app/services/metrics.py` — the grouped aggregate plus `COUNT(*)` inside one deferred transaction; ownership of `BEGIN DEFERRED` conditioned on `connection.in_transaction`; `rollback()` in `finally`.
- `app/services/projects.py` — the single-record read and the `INSERT … ON CONFLICT(id) DO UPDATE` upsert that makes concurrent saves safe without a read-then-write step.
- `app/services/comments.py` and `app/services/members.py` — the comment write with its existence probe and read-back, and the read-only member surface.
- `app/blueprints/tasks.py`, `dashboard.py`, `project.py` — the 11 endpoints over 12 URL rules, the one-service-call-per-handler convention, the ordering of the existence, payload and carried-filter checks, and the status codes each path returns.
- `app/templates/errors/500.html`, `400.html` and `app/templates/partials/_flash.html` — the failure pages that render only the exception's code, name and description, and the flash region that reports a write's outcome.
- `app/static/css/app.css` — the single stylesheet, and the absence of any script or external asset in the presentation tree.
- `seed.py` — `SAMPLE_DATA` and `seed_database()`, the loader that opens its own connection outside any application context and imports nothing from `app`.
- `tests/test_dashboard.py` — the write-lock test that proves a reader proceeds under a concurrent `BEGIN EXCLUSIVE` writer, and the test that drives an unhandled failure onto the 500 page inside the shell.
- `tests/test_config.py` — the unusable-database tests: one-line `click.ClickException` naming the setting, the path and the fix, and the check that a corrupt file's bytes are left untouched.
- `tests/conftest.py` — the per-test isolated application built on a `tmp_path` database, which is the isolated-application property the factory's no-import-time-work rule makes possible.
- `requirements.txt` — seven exact pins, all of Flask's own runtime closure, establishing that no distribution, orchestration or resilience library is present.
- `pyproject.toml` — PEP 621 metadata with `requires-python = ">=3.12"` and no declared dependencies; the pytest and coverage configuration.
- `.gitignore` — the `instance/`, `*.sqlite3` and `-wal`/`-shm`/`-journal` exclusions that define the database file as disposable.
- `blitzy/documentation/` — the project's own Technical Specifications chapters and Project Guide, including the documented run command `flask --app app run --host 127.0.0.1 --port <port>` and the loopback-only deployment posture.
- Section 5.2 (Component Details) — the component-by-component reference this section builds its architecture view on.
- Section 5.4 (Cross-Cutting Concerns) — observability gaps, the error-handling pattern table, the measured performance baseline and the operational disaster-recovery objectives referenced in Sections 6.1.3.5 and 6.1.4.2.


## 6.2 Database Design

### 6.2.1 Applicability and Storage Verdict

**Verdict.** Database design is applicable to this system. Every piece of durable state Taskboard holds — the single project record, the five team members, the tasks and their comments — lives in one SQLite database file that the application creates, reads and writes on every request. What the system does not have is a database *server*: `sqlite3` is the Python standard library's embedded engine, linked into the one application process, so there is no listener, no wire protocol, no database user and no separate service to size, monitor or fail over.

The design is therefore not "no persistence" and not "a database per entity". It is one file, four tables, five indexes, one schema file and one access module, and the rest of this section documents that design in the detail its small surface allows.

| Element | Value | Evidence |
|---|---|---|
| Engine | SQLite 3.45.1 via stdlib `sqlite3`; `requirements.txt` pins no database driver at all | `requirements.txt` (seven pins, all Flask's own closure); host `sqlite3.sqlite_version` = 3.45.1 |
| Database | one file, default `instance/taskboard.sqlite3`, overridable by `DATABASE` | `app/config.py` — `DEFAULT_DATABASE`, `config_mapping()` |
| DDL home | `app/schema.sql` (89 lines), executed by every writer that creates structure | `app/db.py:188-193`; `seed.py:366` |
| Access module | `app/db.py` — the only `sqlite3.connect` call site under `app/` | tree-wide search: `app/db.py:123` and `seed.py:349` are the only two call sites outside tests |
| Entities | four tables: `project`, `member`, `task`, `comment` | `app/schema.sql` |
| Indexes | four declared, plus one implicit index from `member.email UNIQUE` | `sqlite_master` after executing the DDL: 4 tables, 5 indexes |
| ORM or query builder | none; static SQL text with every submitted value bound as a parameter | `app/services/tasks.py`, `comments.py`, `members.py`, `metrics.py`, `projects.py` |
| Migration framework | none — no Alembic, no Flask-Migrate, no versions directory | repository search; `requirements.txt` |
| Database server | none — no host, port, connection string or credentials setting exists | `app/config.py` declares five keys, none of them a connection |

The physical profile below was measured by executing `app/schema.sql` into a fresh file exactly as `get_db()` does, then reading each pragma back. Every value is either set by one line of code or left at the engine default, and the distinction matters because the defaults are what an operator inherits on a file no migration has ever touched.

| Setting | Measured value | Set by |
|---|---|---|
| `journal_mode` | `wal` | `PRAGMA journal_mode = WAL` in `get_db()`, `app/db.py:132` |
| `busy_timeout` | `30000` ms | `sqlite3.connect(..., timeout=BUSY_TIMEOUT_SECONDS)`, `app/db.py:62`, `:123-125` |
| `foreign_keys` | `1` (on) | `PRAGMA foreign_keys = ON` per connection, `app/db.py:128` |
| `synchronous` | `2` (FULL) | SQLite default; no code sets it |
| `page_size` | `4096` bytes | SQLite default; no code sets it |
| `encoding` | `UTF-8` | SQLite default |
| `cache_size` | `-2000` (2 MiB per connection) | SQLite default |
| `auto_vacuum` | `0` (none) | SQLite default |
| `user_version` | `0` | never written — see Section 6.2.3.2 |
| `application_id` | `0` | never written |

#### 6.2.1.1 The Locator and the File's Lifecycle

One configured value names the database, and it is resolved once per process. `config.config_mapping()` reads `os.environ["DATABASE"]` and falls back to `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`; `create_app()` then resolves a relative value against `os.path.dirname(app.root_path)` — the repository root, deliberately not `instance_path` — and writes the absolute result back into `app.config["DATABASE"]` (`app/__init__.py:135-139`). Every later read is that absolute value, so a relative `DATABASE` means one file regardless of the directory the process was started from, and a test that passes a `tmp_path` path is used exactly as given.

Start-up then guarantees a usable database rather than describing one:

- The parent folder is created with `os.makedirs(..., exist_ok=True)`, and an `OSError` there becomes a one-line `click.ClickException` naming the setting, the path and the fix (`app/__init__.py:140-143`, `app/db.unusable_database_error`).
- Inside an application context, `db.ensure_schema()` probes `sqlite_master` for a table named `task`; when it is absent the whole DDL is applied (`app/db.py:196-218`). A fresh checkout therefore serves the dashboard, the task list and the project screen with empty states and zero counts without anyone running a command first.
- A file that exists but is not a SQLite database fails that probe, and the failure is translated into the same one-line error rather than retried, repaired or deleted (`app/__init__.py:168-172`).

The file is treated as disposable by the repository itself: `.gitignore` excludes `instance/`, `*.sqlite3` and the `-wal`, `-shm` and `-journal` sidecars, with a comment stating that the file is created at start-up and rebuilt by `flask --app app seed-db`. The sidecars are bookkeeping that exists only while a connection is open — measured: a committed WAL database holds `sqlite3`, `sqlite3-wal` and `sqlite3-shm` while a connection is open, and the last close checkpoints the log and leaves only `sqlite3`. Consequences for any file-level copy are recorded in Section 6.2.2.7.


### 6.2.2 Schema Design

`app/schema.sql` is the single home of the DDL: 89 lines holding four `CREATE TABLE` statements, their constraints and four `CREATE INDEX` statements, in that order after four child-first `DROP TABLE IF EXISTS` statements. Executing the file produces exactly four tables and five indexes — the four declared plus `sqlite_autoindex_member_1`, which SQLite creates for `member.email UNIQUE` — and no views, triggers or stored procedures. Executing it a second time is safe and leaves the same object set, a property the file's own header states as a requirement and that the seed loader and the test suite both rely on.

#### 6.2.2.1 Entity Relationships

Four entities and four relationships, all of them one-to-many, none of them many-to-many: no join table exists and none is needed, because a task has at most one assignee and a comment has exactly one task and one author.

**Figure 6.2.1 — Entity-relationship diagram of the four tables**

```mermaid
erDiagram
    PROJECT ||--o{ TASK : "project_id stamped at create"
    MEMBER ||--o{ TASK : "assignee_id, nullable"
    MEMBER ||--o{ COMMENT : "author_id, required"
    TASK ||--o{ COMMENT : "task_id, ON DELETE CASCADE"
    PROJECT {
        INTEGER id PK "CHECK id = 1"
        TEXT name
        TEXT description
        TEXT start_date
        TEXT end_date
        TEXT created_at
        TEXT updated_at
    }
    MEMBER {
        INTEGER id PK
        TEXT name "1-80 characters"
        TEXT role "1-80 characters"
        TEXT email UK
        TEXT created_at
    }
    TASK {
        INTEGER id PK
        INTEGER project_id FK "nullable"
        TEXT title
        TEXT description
        INTEGER assignee_id FK "nullable"
        TEXT status "pending, in_progress, completed"
        TEXT deadline "nullable ISO date"
        TEXT created_at
        TEXT updated_at
    }
    COMMENT {
        INTEGER id PK
        INTEGER task_id FK "not null"
        INTEGER author_id FK "not null"
        TEXT body
        TEXT created_at
    }
```

| Relationship | Cardinality | Enforcement | Design note |
|---|---|---|---|
| `project` → `task` | 1 : 0..* | `task.project_id REFERENCES project(id)`, nullable | The column is stamped from `projects.get_project()` when a task is created, so a task created before the project details are recorded stores `NULL` rather than inventing a parent |
| `member` → `task` | 1 : 0..* | `task.assignee_id REFERENCES member(id)`, nullable | `NULL` is the honest value for "unassigned"; the task list renders it as "Unassigned" and the assignee filter selects it with `assignee_id IS NULL` |
| `task` → `comment` | 1 : 0..* | `comment.task_id REFERENCES task(id) ON DELETE CASCADE`, `NOT NULL` | The only cascade in the schema: no comment can outlive the task it belongs to |
| `member` → `comment` | 1 : 0..* | `comment.author_id REFERENCES member(id)`, `NOT NULL` | Every comment names a real member; the comment read joins that member so the listing shows a name rather than an id |
| the project row itself | exactly 1 : 1 | `CHECK (id = 1)` on `project.id` | Makes "one project" a rule of the schema instead of a convention: a second row is rejected outright, verified by attempting `id = 2` |

Two properties of that graph follow from the domain, not from a missing feature. There is no `project`-to-`project` hierarchy and no member administered through the interface — members arrive only with sample data, which is why `member.name` and `member.role` carry their length bounds in the schema (Section 6.2.2.3) while the fields a form posts do not. And the foreign keys are declarative until a connection turns enforcement on: `PRAGMA foreign_keys = ON` is set per connection in `get_db()` and again in `seed.py`, because SQLite leaves the pragma off by default. With it on, inserting a comment for a nonexistent task raises `sqlite3.IntegrityError`; deleting a task removes its comments, verified as a comment count going from one to zero.

#### 6.2.2.2 Tables and Data Models

Every column is `INTEGER` or `TEXT`; no `REAL`, `BLOB` or JSON column exists. `INTEGER` primary keys are SQLite's auto-assigned rowids. All dates are ISO-8601 `YYYY-MM-DD` text and all timestamps are UTC `YYYY-MM-DD HH:MM:SS` text, written by SQLite's own `datetime('now')` default rather than by Python — a choice that lets the deadline filters compare and order dates lexicographically with no parsing (Sections 6.2.2.4 and 6.2.3.4).

**`project` — the single project record**

| Column | Type | Nullability and default | Constraint |
|---|---|---|---|
| `id` | INTEGER | primary key | `CHECK (id = 1)` |
| `name` | TEXT | `NOT NULL` | none beyond `NOT NULL` |
| `description` | TEXT | `NOT NULL`, default `''` | none |
| `start_date` | TEXT | `NOT NULL` | Shape and validity: glob `YYYY-MM-DD`, `>= '0001-01-01'`, `IS date(start_date)` |
| `end_date` | TEXT | `NOT NULL` | Same three-part check as `start_date` |
| `created_at` | TEXT | `NOT NULL`, default `datetime('now')` | none |
| `updated_at` | TEXT | `NOT NULL`, default `datetime('now')` | none |

**`member` — the people tasks are assigned to and comments are attributed to**

| Column | Type | Nullability and default | Constraint |
|---|---|---|---|
| `id` | INTEGER | primary key | none |
| `name` | TEXT | `NOT NULL` | `length(name) BETWEEN 1 AND 80` |
| `role` | TEXT | `NOT NULL` | `length(role) BETWEEN 1 AND 80` |
| `email` | TEXT | `NOT NULL` | `UNIQUE` (identifies a member; the sample data names assignees and authors by it) |
| `created_at` | TEXT | `NOT NULL`, default `datetime('now')` | none |

**`task` — the work itself, and the entity every capability acts on**

| Column | Type | Nullability and default | Constraint |
|---|---|---|---|
| `id` | INTEGER | primary key | none |
| `project_id` | INTEGER | nullable | `REFERENCES project(id)` |
| `title` | TEXT | `NOT NULL` | none in the schema; 200 characters in `app/validation.py` |
| `description` | TEXT | `NOT NULL`, default `''` | none; 2000 characters in `app/validation.py` |
| `assignee_id` | INTEGER | nullable | `REFERENCES member(id)` |
| `status` | TEXT | `NOT NULL`, default `'pending'` | `CHECK (status IN ('pending', 'in_progress', 'completed'))` |
| `deadline` | TEXT | nullable | `CHECK (deadline IS NULL OR deadline GLOB 'YYYY-MM-DD')` |
| `created_at` | TEXT | `NOT NULL`, default `datetime('now')` | none |
| `updated_at` | TEXT | `NOT NULL`, default `datetime('now')` | Rewritten by every mutation, `app/services/tasks.py` |

**`comment` — the conversation on a task**

| Column | Type | Nullability and default | Constraint |
|---|---|---|---|
| `id` | INTEGER | primary key | none |
| `task_id` | INTEGER | `NOT NULL` | `REFERENCES task(id) ON DELETE CASCADE` |
| `author_id` | INTEGER | `NOT NULL` | `REFERENCES member(id)` |
| `body` | TEXT | `NOT NULL` | none in the schema; 1000 characters in `app/validation.py` |
| `created_at` | TEXT | `NOT NULL`, default `datetime('now')` | The comment listing's sort key, with `id` as tie-break |

Services never hand a raw row to a caller. Each table has one frozen dataclass in `app/models.py`, built by a `from_row` classmethod, and the two classes that support a display-only join carry extra fields that default when the query did not select them:

| Dataclass | Table | Extra fields beyond the columns | Constructed from |
|---|---|---|---|
| `Project` | `project` | none | `Project.from_row` |
| `Member` | `member` | none | `Member.from_row` |
| `Task` | `task` | `assignee_name` (from the `LEFT JOIN`), `comment_count` (correlated subquery) | `Task.from_row` |
| `Comment` | `comment` | `author_name` (from the join on `member`) | `Comment.from_row` |

`Task.from_row` reads the two joined values through a private `_column(row, name, default)` helper, because some queries select them and some do not, and a missing column must yield the default rather than raise `IndexError`. The status vocabulary itself lives one step above the table: `TASK_STATUSES = ("pending", "in_progress", "completed")` in `app/models.py` is declared in the same order as the schema's `CHECK` list, and the dashboard's three buckets are produced by iterating that tuple rather than by reading distinct values out of the table.

#### 6.2.2.3 Constraints Inventory

The schema carries every rule that no form posts, on the stated principle that a rule needing reviewer-facing wording belongs in `app/validation.py` and everything else belongs in the DDL. The result is a clean split, and each half was verified by attempting the violation.

| Constraint | Declared in | Verified behaviour |
|---|---|---|
| One project record | `project.id CHECK (id = 1)` | `INSERT` with `id = 2` raises `CHECK constraint failed: id = 1` |
| Project dates are real ISO days | `project.start_date`, `end_date` three-part `CHECK` | `'2026-02-31'`, `'2026-13-01'` and `'26-01-01'` are all rejected; `'2026-12-01'` is accepted |
| Member name and role length | `member.name`, `role` `CHECK (length(...) BETWEEN 1 AND 80)` | 80 characters accepted, 81 rejected, empty rejected |
| Member identity | `member.email UNIQUE` | A duplicate email raises `UNIQUE constraint failed: member.email` |
| Closed status set | `task.status CHECK (status IN (...))`, default `'pending'` | `'archived'` raises `CHECK constraint failed`; the default applies on `INSERT` only |
| Deadline shape | `task.deadline CHECK (deadline IS NULL OR deadline GLOB 'YYYY-MM-DD')` | `'2026-1-1'` rejected; `NULL` accepted |
| Required columns | `NOT NULL` on every `name`, `title`, `body`, `task_id`, `author_id` | Inserts omitting them fail rather than storing `NULL` |
| Referential integrity | `REFERENCES` clauses plus `PRAGMA foreign_keys = ON` | A comment naming a nonexistent task raises `FOREIGN KEY constraint failed` |
| Comment lifetime | `comment.task_id ... ON DELETE CASCADE` | Deleting a task removes its comments |
| Timestamp defaults | `DEFAULT (datetime('now'))` on every `created_at` / `updated_at` | No Python timestamp is ever written; the value is UTC text |

The second half of the split is the set of bounds a form posts, which live only in `app/validation.py` because that module also owns the sentence the reviewer reads when one is broken. `FIELD_LIMITS` publishes the same numbers to the templates' `maxlength` attributes, so the browser hint, the parser and the message cannot diverge.

| Rule | Bound and home | Message constant |
|---|---|---|
| Project name | 120 characters, `FIELD_LIMITS["project_name"]` | `MSG_PROJECT_NAME_TOO_LONG` |
| Task title | 200 characters, `FIELD_LIMITS["title"]` | `MSG_TASK_TITLE_TOO_LONG` |
| Description (task and project) | 2000 characters, `FIELD_LIMITS["description"]` | `MSG_DESCRIPTION_TOO_LONG` |
| Comment body | 1000 characters, `FIELD_LIMITS["comment_body"]` | `MSG_COMMENT_BODY_TOO_LONG` |

Two consequences are worth stating plainly, because both were reproduced by writing directly to the columns.

- **The schema is the weaker layer for form-posted text.** A 500-character `task.title` and an empty one are both accepted by the column; only the parser refuses them. Any writer that bypasses `app/validation.py` — an ad-hoc `sqlite3` session, a future command — can store text no form would allow, and `GET /tasks` will render it.
- **`task.deadline` validates shape, not validity.** `'2026-02-31'` satisfies the glob and is stored, whereas the same text is refused for `project.start_date` by its `IS date(...)` term and refused for a deadline by `parse_iso_date`. The comment in `app/schema.sql` explains the asymmetry: the column check exists so a date the deadline filter cannot compare is never written by another path, while full calendar validity and the "deadline cannot precede the project start" rule are enforced where the messages live. The two layers therefore disagree on exactly one input class, and the schema is the permissive side of it.

#### 6.2.2.4 Indexing Strategy

Four indexes, each named for the single read path it serves, plus the implicit unique index on `member.email`. The file's own comment states the intent — "one index per read path" — and query plans measured on a seeded database confirm that each index is the one the planner chooses for its path.

| Index | Definition | Read path served | Measured plan |
|---|---|---|---|
| `idx_task_status` | `task (status)` | Status filter; dashboard's grouped aggregate | `SEARCH t USING INDEX idx_task_status (status=?)`; aggregate is `SCAN task USING COVERING INDEX idx_task_status` |
| `idx_task_assignee` | `task (assignee_id)` | Assignee filter, including `IS NULL` | `SEARCH t USING INDEX idx_task_assignee (assignee_id=?)` |
| `idx_task_deadline` | `task (deadline)` | The overdue, today and week deadline buckets | `SEARCH t USING INDEX idx_task_deadline (deadline>? AND deadline<?)` |
| `idx_comment_task` | `comment (task_id)` | A task's comment list; the correlated `comment_count` in the shared task projection | `SEARCH c USING COVERING INDEX idx_comment_task (task_id=?)` |
| `sqlite_autoindex_member_1` | implicit on `member (email)` | Uniqueness only; no query filters or sorts by email | not used by any application statement |

Plans for the application's own statements, in the order a reviewer meets them:

| Statement | Plan | Sort |
|---|---|---|
| Task list, unfiltered (`tasks.list_tasks` with no filters) | `SCAN t`, then `SEARCH m USING INTEGER PRIMARY KEY` for the `LEFT JOIN`, then the correlated subquery | none — `ORDER BY t.id` follows the rowid scan |
| Task list, status filter | `SEARCH t USING INDEX idx_task_status` plus the same join and subquery | none |
| Task list, assignee filter (member id or `IS NULL`) | `SEARCH t USING INDEX idx_task_assignee` | none |
| Task list, overdue or week bucket | `SEARCH t USING INDEX idx_task_deadline` | `USE TEMP B-TREE FOR ORDER BY` |
| Task detail and every post-write re-read (`tasks.get_task`) | `SEARCH t USING INTEGER PRIMARY KEY (rowid=?)` | none |
| Dashboard aggregate and total (`metrics`) | One `SCAN task USING COVERING INDEX idx_task_status` for the grouped counts, one `SCAN task` over the smaller covering index for `COUNT(*)` | none |
| Comment list (`comments.list_comments`) | `SEARCH c USING INDEX idx_comment_task` plus `SEARCH m USING INTEGER PRIMARY KEY` | `USE TEMP B-TREE FOR ORDER BY` — the index covers `task_id`, not `(created_at, id)` |
| Member list (`members.list_members`) | `SCAN member` | `USE TEMP B-TREE FOR ORDER BY` — no index exists on `member.name` |
| Project read (`projects.get_project`) | `SEARCH project USING INTEGER PRIMARY KEY (rowid=?)` | none |

The gaps are as much a part of the strategy as the indexes, and each is deliberate at this scale or simply unmade:

- **No index on `task.project_id`**, because no statement filters or joins on it; the single project row is reached through `projects.get_project()` and a task's project is only ever read back as a stored value.
- **Two sorts run in a temporary B-tree**: the member list ordered by `name, id` (five rows in the sample data) and the comment list ordered by `created_at, id` (a per-task list that is bounded by one task's conversation). Adding `member(name)` or `comment(task_id, created_at)` would remove them; neither exists.
- **No composite or partial index**, no expression index and no `UNIQUE` constraint beyond `member.email`. No index is designated `WITHOUT ROWID` and no table is `STRICT`.
- **No statistics maintenance.** The repository never runs `ANALYZE`, holds no `sqlite_stat1` maintenance path, and configures no query planner setting, so the planner works from the automatic indexes and its built-in defaults.
- **No pagination index pressure**, because no statement carries `LIMIT` or `OFFSET` (Section 6.2.5.1).

#### 6.2.2.5 Partitioning Approach

No partitioning exists at any level: no sharding, no `ATTACH DATABASE`, no table partitioning, no per-tenant or per-project file split, and no time-based rollover. All four tables live in one B-tree file on one page size (4096 bytes), and every address the code holds is a single-row primary key.

The absence is a design fit rather than an unfinished feature. The schema permits exactly one project row and the seeded board holds twelve tasks and eight comments, so the largest table is bounded by how much work one operator chooses to record. Partitioning would also work against what the file buys: a single connection per request, atomic commits per write, and snapshot reads that need no coordination — all of which assume one file. What a larger deployment needs first is not partitioning but pagination on `GET /tasks` and a copy of the file with a restore procedure (Sections 6.2.5.1 and 6.2.2.7).

#### 6.2.2.6 Replication Configuration

There is no replication configuration, and nothing in the repository could produce one: no replica is opened, no second host is named, no log-shipping, no `VACUUM INTO` snapshot, no SQLite backup API call, and no code path that copies the database file. The `-wal` and `-shm` sidecars are not a second copy — they are the write-ahead log and its shared-memory index for the same file, and they exist only while a connection is open.

**Figure 6.2.2 — Replication architecture: one durable copy and the two reconstructable sources**

```mermaid
flowchart TD
    subgraph Sources["Reconstructable sources held in the repository"]
        SchemaFile["app/schema.sql: 4 tables and 4 indexes"]
        SampleData["seed.py SAMPLE_DATA: 1 project, 5 members, 12 tasks, 8 comments"]
    end
    subgraph Writer["The only writer"]
        AppProc["One Flask process: one connection per application context"]
        Loader["seed.py: opens its own connection outside the app"]
    end
    subgraph Storage["Sole durable copy"]
        DbFile[("taskboard.sqlite3")]
        WalSidecar[("sqlite3-wal and sqlite3-shm while open")]
    end
    subgraph Absent["Deliberately absent"]
        ReplicaNode["No replica, mirror or standby"]
        SnapshotNode["No snapshot job or backup API call"]
        FailoverNode["No failover member or read replica"]
    end
    AppProc -->|"all reads and all writes"| DbFile
    AppProc -->|"write-ahead log of uncommitted work"| WalSidecar
    Loader -->|"child-first drops, DDL, batched inserts, one commit"| DbFile
    SchemaFile -->|"applied when the task table is absent"| AppProc
    SampleData -->|"written by seed-db"| Loader
    ReplicaNode -.->|"absent"| DbFile
    SnapshotNode -.->|"absent"| DbFile
    FailoverNode -.->|"absent"| DbFile
```

What the system holds in more than one place is the *means of reconstructing* the data, which is the only redundancy it has: `app/schema.sql` is version-controlled and idempotent, so it can rebuild the structure into any empty file, and `seed.py` holds the documented dataset in code, so the seeded content is reproducible from the repository alone. Edits made through the interface after the last rebuild exist in exactly one place.

WAL mode does give one replicated-read property without a replica: under `PRAGMA journal_mode = WAL` a reader works from the last committed snapshot while another connection holds the write lock, instead of waiting for the writer and then failing. A dashboard render taken while a second connection held `BEGIN EXCLUSIVE` returned its four correct card values in `tests/test_dashboard.py:712-749`. That is concurrency control on one file, not replication.

#### 6.2.2.7 Backup Architecture

No backup mechanism exists. There is no scheduled copy, no dump command, no snapshot, no retention of prior copies and no restore procedure in the repository; the recovery model is rebuild-from-repository, and both documented commands are destructive by intent.

| Need | Documented action | What survives |
|---|---|---|
| Structure lost or file deleted | Start the application: `ensure_schema()` finds no `task` table and applies `app/schema.sql` | Four empty tables and five indexes; empty states on every screen |
| Structure wanted without content | `flask --app app init-db` | Same four tables and indexes, zero rows |
| Content wanted | `flask --app app seed-db` | The whole sample dataset, written in one transaction and committed by the connection's own context manager |
| File present but not SQLite | Delete it, then `seed-db`; the start-up error names exactly this fix | Whatever a rebuild produces; the unusable bytes are left untouched until the operator deletes them |
| Folder not creatable | Point `DATABASE` at a writable path | A new file at that path |
| Every edit since the last rebuild | Nothing recovers it | Nothing — no copy of the file exists |

If an operator adds a file-level backup outside the application, two measured facts govern it. The database is in WAL mode, so a copy of `taskboard.sqlite3` taken while the application is running must either be paired with its `-wal` (and `-shm`) or taken after a clean close, which checkpoints the log and removes both sidecars; a copy taken mid-run without the log can miss the most recently committed writes. And because no `VACUUM INTO`, `.backup` or `sqlite3.Connection.backup` call exists in the code, there is no consistent-snapshot primitive the application itself can offer — a hot copy must be scripted by the operator (`sqlite3 <file> ".backup <target>"` or `VACUUM INTO`) or the process stopped first.


### 6.2.3 Data Management

Schema change in this system means rebuild, not migrate. Three code paths create structure, and all three apply the whole of `app/schema.sql` rather than a delta.

| Procedure | Entry point | Effect | Repeatable |
|---|---|---|---|
| Start-up bootstrap | `db.ensure_schema()` inside `create_app()`'s application context | Probes `sqlite_master` for a table named `task`; when it is absent, executes the whole DDL | Yes — the probe short-circuits a fully built database |
| `flask --app app init-db` | `db.init_db_command()` → `db.init_db()` | `executescript` of `app/schema.sql`, whose own child-first `DROP TABLE IF EXISTS` statements clear every table first, then `commit()` | Yes — verified to leave four tables, five indexes and zero rows in each table |
| `flask --app app seed-db` | `db.seed_db_command()` → `seed.seed_database(path)` | Opens its own connection, drops the four tables, applies the DDL, inserts one project, five members, twelve tasks and eight comments in one transaction | Yes — a second run leaves the same sixteen rows rather than duplicates |

No `ALTER TABLE` statement exists anywhere, and no migration numbering, changelog or versions directory exists. The practical consequences of that design are worth stating directly:

- **A changed `app/schema.sql` does not alter an existing database.** `ensure_schema()` returns `False` as soon as a `task` table is present (`app/db.py:211-218`), so a database created by an earlier schema keeps its earlier shape while the application's SQL assumes the new one. The failure appears as a query-time error on the first request that touches a changed column, not as a migration step.
- **The documented remedy is destructive.** Re-running `init-db` or `seed-db` is the supported way to get the new shape, and both discard every row first. There is no path that preserves rows across a schema change.
- **`init-db` is not a repair tool.** It rebuilds the schema of the configured file and empties it; a corrupt or non-SQLite file must be deleted by the operator first, which the start-up error message says explicitly.
- **The loader is the widest writer.** `seed_database()` is the only code that inserts `member` rows (five, through one `executemany`) and the only code that supplies a comment's `created_at` explicitly, with fixed `HH:MM:SS` times so seeded timestamps are distinct and sort deterministically.

The rebuild is atomic in the path that matters: `seed.py` wraps the connection in `contextlib.closing(...)` together with the connection's own context manager, so the dataset commits as one unit and a failure part-way rolls it back (`seed.py:349`). `init_db()` commits after `executescript`, which itself implicitly commits any pending transaction before running the script.

#### 6.2.3.2 Versioning Strategy

There is no schema version. A freshly created database reports `PRAGMA user_version = 0` and `PRAGMA application_id = 0`, and no code path ever writes either, so two databases built by different versions of `app/schema.sql` are indistinguishable by inspection. No `schema_migrations` table, no version column and no build identifier exists in any of the four tables.

| Substrate | How it is versioned | Consequence |
|---|---|---|
| Schema | By the checkout of `app/schema.sql` only | Version identity is the git revision of that file; the database does not record which revision built it |
| Sample content | By `SAMPLE_DATA` in `seed.py` (code, in git) | Content is reproducible and diffable, but a file is never tagged with the dataset version that wrote it |
| Integrity rules | By the DDL's `CHECK` constraints, asserted in `tests/test_seed.py:457-516` | A change that silently drops a constraint fails the suite, which is the closest thing to a schema regression gate |
| Application code | `pyproject.toml` version `0.1.0` | Not written to the database and not checked against it at start-up |

What that buys and what it costs are both concrete. The rebuilding story stays simple — there is one file to apply and it is idempotent, which is why a fresh checkout and a long-used database converge on the same schema whenever a rebuild is acceptable. The cost is that an in-place upgrade cannot be expressed at all: no downgrade path, no forward migration, and no way for the application to detect that the file it opened was built by an older DDL. Any deployment that must preserve rows would need a version stamp, a migration mechanism and a rollback plan, none of which exist today.

#### 6.2.3.3 Archival Policies

No archival policy is implemented, and nothing is ever deleted through the application. The interface's eleven endpoints include no delete route (`DELETE` is not an allowed method on any rule), and a text search of `app/` finds no `DELETE FROM` statement; the only `DROP TABLE` statements in the tree are in `app/schema.sql:11-14` and `seed.py:362-365`, both of which exist to make a rebuild safe.

| Aspect | Observation | Evidence |
|---|---|---|
| Deletion | No delete path for a project, task, member or comment; no soft-delete column, no `deleted_at`, no `is_archived` | `app/blueprints/tasks.py` (no delete route); `app/schema.sql` (no such column) |
| History | No history or shadow table, no trigger, no change log | `sqlite_master` holds four tables and five indexes only |
| Growth | Data volume only grows; a completed task stays in `task` forever and its comments accumulate | `status` is a state, not a retirement; no purge job exists |
| Compaction | `auto_vacuum = 0` and no `VACUUM` anywhere, so pages freed by a rebuild are reused inside the file but never returned to the filesystem | Measured pragma; repository search |
| Retention horizon | Until the next `init-db` or `seed-db` | Section 6.2.2.7 |

The cascade in the schema is the one deletion behaviour that exists, and it is defensive rather than used: if a task row were ever removed by hand, its comments would go with it rather than orphan. Because no code path issues that removal, the schema's `ON DELETE CASCADE` is currently a guarantee about a hypothetical write, which is exactly how `app/schema.sql` documents it ("keeps no comment alive after its task is gone").

#### 6.2.3.4 Data Storage and Retrieval Mechanisms

Storage is uniform: one SQLite file, four tables, and two storage classes — `INTEGER` for rowids and foreign keys, `TEXT` for everything else. The type choices are load-bearing rather than incidental, because they let comparison happen in SQL on exactly the text that was stored.

| Value | Python type at the boundary | Stored as |
|---|---|---|
| Primary and foreign keys | `int` (guarded by `db.is_sqlite_integer` before binding) | `INTEGER`, signed 64-bit rowid |
| Project dates and task deadline | `str` in `YYYY-MM-DD` or `None` | `TEXT`, ISO-8601 date, compared lexicographically |
| `created_at`, `updated_at` | `str` | `TEXT`, UTC `YYYY-MM-DD HH:MM:SS` from `datetime('now')` |
| Task status | `str`, one of `TASK_STATUSES` | `TEXT`, closed set enforced by `CHECK` |
| Titles, descriptions, names, roles, emails, comment bodies | `str`, already trimmed by `app.validation` | `TEXT` |

Retrieval follows one shape for every read in the application: a static SQL constant, every submitted value bound as a parameter, the result materialised as `sqlite3.Row` (the connection's `row_factory`), and immediately converted into a frozen dataclass by a `from_row` classmethod so no template ever indexes a row. The projection for tasks is written once — `_TASK_SELECT` in `app/services/tasks.py:93-100` — and shared by the list read, the detail read and the re-read after every mutation, with the assignee's name supplied by a `LEFT JOIN` (so an unassigned task stays in the list) and the comment count by a correlated subquery. The same text therefore cannot describe one task two ways.

**Figure 6.2.3 — Data flow from request to file and back, with the rebuild path**

```mermaid
flowchart TD
    Browser["Browser: links and form posts only"]
    subgraph HttpLayer["HTTP layer: app/blueprints"]
        ViewNode["View: parse, one service call, flash and redirect"]
    end
    subgraph InputBoundary["Input boundary"]
        ParserNode["app.validation: typed values and field errors"]
    end
    subgraph DomainTier["Domain services: app/services"]
        ServiceNode["tasks, comments, projects, members, metrics"]
    end
    subgraph DataTier["Data access: app/db.py"]
        GetDbNode["get_db: one connection per application context"]
        CloseNode["close_db on teardown_appcontext"]
        BootNode["ensure_schema and init_db: applies app/schema.sql"]
    end
    subgraph FileTier["SQLite file named by DATABASE"]
        PageNode[("B-tree pages, WAL log, -shm index")]
    end
    SeedNode["seed-db: seed.py opens its own connection"]
    Browser -->|"HTTP request"| ViewNode
    ViewNode -->|"request.form or request.args"| ParserNode
    ParserNode -->|"member existence read"| ServiceNode
    ViewNode -->|"validated values in"| ServiceNode
    ServiceNode -->|"statement and bound parameters"| GetDbNode
    GetDbNode -->|"execute"| PageNode
    PageNode -->|"sqlite3.Row"| GetDbNode
    GetDbNode -->|"rows"| ServiceNode
    ServiceNode -->|"frozen dataclass, list or None"| ViewNode
    ViewNode -->|"rendered HTML, or 302 with a flash cookie"| Browser
    BootNode -->|"DDL only when the task table is absent"| PageNode
    SeedNode -->|"child-first drops, DDL, 16 inserts, one commit"| PageNode
    CloseNode -->|"close: last close checkpoints and removes the log"| PageNode
```

Writes are narrower than reads and identical in structure to each other: one statement, one `commit()`, then a read-back of the row just written so the returned object carries the store's `id`, `created_at` and `updated_at` rather than values invented at the call site. A read-back that finds nothing raises `RuntimeError` instead of returning `None` from a function that promises a row, which makes a broken invariant loud.

| Operation | Statements issued | Transaction |
|---|---|---|
| `GET /` dashboard | 3: status aggregate, `COUNT(*)`, project select | `BEGIN DEFERRED` around the two aggregate reads when the connection has none, ended with `rollback()` in a `finally` |
| `GET /tasks` | 3: filtered task list, member list, `COUNT(*)` | none explicit; each statement autocommits a read |
| `GET /tasks/<id>` | 3: task, its comments, member list | none explicit |
| `GET /project`, `GET /tasks/new` | 1 and 2 | none explicit |
| `POST /project` | 3: one `INSERT … ON CONFLICT(id) DO UPDATE`, commit, re-read | one implicit transaction, committed once |
| `POST /tasks` (create) | 4: project read, `INSERT`, commit, re-read | one implicit transaction, committed once |
| `POST /tasks/<id>` (edit) | 4: existence probe, `UPDATE`, commit, re-read | one implicit transaction, committed once |
| `POST /tasks/<id>/status` or `/assign` | 4: existence probe, `UPDATE`, commit, re-read | one implicit transaction, committed once |
| `POST /tasks/<id>/comments` | 5: existence probe, task-exists probe, `INSERT`, commit, re-read | one implicit transaction, committed once |

Two guards make the retrieval layer safe at its edges. `db.is_sqlite_integer` is consulted before any primary key is bound, because a value outside SQLite's signed 64-bit range raises `OverflowError` at the bind rather than matching no row — an unknown id must behave like a missing id, not like a crash. And `comments.add_comment` probes for the task before inserting, so an unknown task returns `None` and lets the route answer 404, instead of letting the foreign key raise `IntegrityError` inside a write path.

#### 6.2.3.5 Caching Policies

The application implements no cache of its own: no memoisation decorator, no result cache, no TTL, no cache-clearing hook, and no HTTP caching header. `config.config_mapping()` declares five keys — `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING` — and none of them configures a cache, a cache-control policy or an `ETag`. Templates are rendered per request and responses are not revalidated, which is consistent with the
"figures are derived, never stored" rule: the dashboard's four counts are recomputed from `task` on every render, so a create, an assignment or a status change is visible on the next page load by construction.

Four scoped caches do exist, three of them framework or engine defaults:

| Cache | Scope | What invalidates it |
|---|---|---|
| The request's connection, `flask.g["db"]` | One application context (one request or one CLI command) | `close_db` on `teardown_appcontext`, which pops and closes it |
| `reference_day()`, cached on `flask.g` | One request | Context teardown; ensures every deadline on a page is measured against one day |
| SQLite page cache, `cache_size = -2000` | One connection, 2 MiB | Connection close |
| Jinja template environment cache | Process lifetime | No bytecode cache and no cache configuration exists; templates reload only as Flask configures them |

The deliberate gap is worth naming: because there is no HTTP caching and no application cache, there is also no stale-data class of bug, and no cache to warm, size or evict. The cost of a page is therefore always its statements against the file (Section 6.2.5.1), never a cache hit rate.


### 6.2.4 Compliance Considerations

No retention rule is encoded anywhere: no TTL, no age-based purge, no archive-then-delete job, no `deleted_at` column and no configuration key controlling how long anything is kept. Records persist until the next rebuild replaces the file's contents wholesale.

| Data class | Columns | Retention today | Where it is defined |
|---|---|---|---|
| Project record | `project.name`, `description`, `start_date`, `end_date`, timestamps | Until the next `init-db` or `seed-db` | `app/schema.sql` |
| Team member identity | `member.name`, `role`, `email`, `created_at` | Until the next rebuild; no member administration route can add or remove one | `app/schema.sql`; `app/services/members.py` is read-only |
| Work records | `task.title`, `description`, `status`, `deadline`, timestamps | Until the next rebuild; no delete route exists | `app/blueprints/tasks.py` |
| Conversation records | `comment.body`, `author_id`, `created_at` | Until the next rebuild, or until the parent task is deleted — which no code path does | `app/schema.sql` (cascade), `app/services/comments.py` |

Because the sample dataset is the documented starting point, the rows an install begins with are fictional: the five members use `@example.com` addresses (reserved by RFC 2606 precisely so they cannot belong to a real mailbox) and every task and comment is product-shaped prose. Nothing of that is enforced for rows a user enters, so the honest statement of the rule is that retention is total and any privacy obligation attached to the content is carried by whoever runs the instance, not by the application.

#### 6.2.4.2 Backup and Fault Tolerance Policies

The backup architecture is recorded in Section 6.2.2.7: there is none, and the recovery model is rebuild-from-repository. What the application does provide is fault tolerance at the transaction level, and it is complete for the failure modes one local process can meet.

| Mechanism | Guarantee it provides | Evidence |
|---|---|---|
| Commit per write, one statement each | No partial row is ever visible; a failed request leaves nothing behind | `app/services/tasks.py:302`, `:344`, `:366`, `:388`; `projects.py:126`; `comments.py:108` |
| Single-transaction seed | A seed run that fails part-way leaves no half-written dataset | `seed.py:349` — `contextlib.closing` plus the connection's context manager |
| WAL snapshot reads | A concurrent writer cannot turn a page into a 500; the reader sees the last committed state | `app/db.py:132`; `tests/test_dashboard.py:712-749` |
| Bounded lock wait | A statement waits at most 30 seconds for a lock, then reports the database as locked instead of hanging the request | `app/db.py:62`, `:123-125` |
| Transaction ownership | A dashboard render joins an open transaction rather than starting a second, and always releases with `rollback()` | `app/services/metrics.py:88-117`; `tests/test_dashboard.py:678-703` |
| Fail-fast assembly | An unusable `DATABASE` becomes a one-line CLI error and exit status 1 rather than a half-working instance | `app/__init__.py:140-143`, `:168-172`; `app/db.unusable_database_error` |
| Loud invariants | A missing row after a successful write raises `RuntimeError`; schema-apply errors propagate | `app/services/*` (`# pragma: no cover` read-backs); `app/db.py:196-218` |

The recovery objectives are therefore expressed in commands rather than in time: the recovery point is *since the last rebuild* — any edit made afterwards is lost, because nothing copies the file — and the recovery time is *one command*, bounded by how long the rebuild takes on the host. Both are acceptable only because the board holds disposable content; a deployment holding irreplaceable records would need a copy of the file and a restore procedure before anything else.

#### 6.2.4.3 Privacy Controls

The personal data in the store is narrow and structural: a member's `name`, `role` and `email`, plus whatever free text a user types into a project description, task title, task description or comment body. There is no password, token, address, telephone number or payment field in any table, and no column holds an authentication secret.

| Control | State | Evidence |
|---|---|---|
| Authentication | none — the application has no login, session identity or `current_user` | no auth module, route or dependency in the tree |
| Encryption at rest | none — the file is plain SQLite pages; no application-level encryption and no `PRAGMA key` | `app/db.py` (two pragmas only); `requirements.txt` |
| Encryption in transit | none configured — no TLS setting among the five config keys; the documented run command binds `127.0.0.1` | `app/config.py`; `blitzy/documentation/` run command |
| Session cookie | `HttpOnly`, `SameSite=Lax`, no `Secure` attribute; carries flash text only, signed with `itsdangerous` | `app/config.py:53-59`; observed `Set-Cookie` on a redirect |
| Session key | `SECRET_KEY` from the environment, or the deliberately fake `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` | `app/config.py:32`, `:55` |
| Path exposure in logs | INFO records name the event, never the resolved path; the path appears only in a DEBUG record | `app/__init__.py:46-53`, `:216-217`; `app/db.py:279-280` |
| Error disclosure | The 500 page renders the code, the name and the standard description only — no exception text, no traceback, no stack | `app/templates/errors/500.html`; `tests/test_dashboard.py:758` |
| Outbound transfer | none — no HTTP client, mail client or telemetry library exists, so no record can leave the host through the application | repository search for socket, requests, urllib, smtplib, sentry, opentelemetry |

The consequence to state plainly: anyone who can read the file reads every name, address and comment in it, and anyone who can reach the bound port can read and write everything without identifying themselves. Privacy therefore rests on the host — filesystem permissions, the loopback bind, and who has shell access — not on the application.

#### 6.2.4.4 Audit Mechanisms

Audit capability is limited to two timestamp columns and the append-only comment thread. There is no audit table, no trigger that records a change, no actor column, no request log written to the database, and no history of prior values.

| Question an auditor would ask | Answer the schema supports | Why |
|---|---|---|
| When was this row first written? | `created_at` on all four tables | Column default `datetime('now')`, never updated |
| When was it last changed? | `updated_at` on `project` and `task` | Every mutation sets it explicitly (`app/services/tasks.py`, `projects.py` upsert) |
| What was it before the change? | Nothing | The `UPDATE` overwrites the old value; no prior-value column or history table exists |
| Who changed it? | Nobody is recorded | The system has no user identity; the session cookie carries flash text, not an actor |
| Who wrote this comment? | `comment.author_id`, chosen from the member list at post time | The only attributable action in the product, and the comment's `created_at` is immutable because no route edits or deletes a comment |

Two properties make that thread useful despite the gaps: a comment cannot be edited or deleted through the interface, so the conversation on a task is append-only; and the detail page renders author, timestamp and body together, in the order they were written (`ORDER BY c.created_at ASC, c.id ASC`), so the stored trail is what a reader sees. The timestamp is written by SQLite in UTC and displayed as stored with no time-zone conversion, which keeps one row rendering the same text wherever the process runs.

#### 6.2.4.5 Access Controls

Data access control is entirely outside the schema. SQLite has no users, roles, `GRANT` or row-level security, and the application adds none: no authentication, no authorization check, no per-record ownership and no CSRF token. Whoever can open the file can read and write every row; whoever can reach the socket can post every form.

| Layer | Control that exists | Control that does not |
|---|---|---|
| File | Filesystem permissions of `instance/taskboard.sqlite3` and its folder, as created by `os.makedirs` under the invoking OS user | No database user, password, `PRAGMA key`, or per-table authorization |
| Network | The documented command binds the loopback address (`127.0.0.1`) with one port chosen by the operator | No TLS, no reverse proxy configuration, no IP allow-list, no rate limit |
| Application | Route- and method-level binding only: each rule names its method, and a read of a write-only action is redirected to the task page | No login, no role check, no ownership check, no CSRF token on any form |
| Data integrity | `CHECK` constraints, `UNIQUE` on `member.email`, and foreign keys with `PRAGMA foreign_keys = ON` per connection | No row-level security, no trigger-based access rule, no column encryption |

The schema's constraints are the only guard against a write that contradicts the domain, and they are a guard against malformed data rather than against an unauthorized writer: they stop a second project row or an unknown status, not a visitor. Two settings sit closest to a security control and should be read as development posture rather than as protection — the loopback bind in the documented run command, and the visibly fake `DEV_SECRET_KEY` used when `SECRET_KEY` is unset, which `app/config.py` labels as development-only and which no real key is ever committed to replace.


### 6.2.5 Performance Optimization

Every optimisation in the data tier is in the query text or the read path, and each has a stated reason in the module docstring that owns it. None is a tuning knob: there is no pragma tuning, no planner hint, no index hint and no query rewrite cache.

| Pattern | Mechanism | Where |
|---|---|---|
| Filtering in SQL, never in Python | All three task-list filters become bound-parameter `WHERE` clauses, so no row is fetched and discarded; an unknown deadline bucket raises `ValueError` rather than widening the query into a full-table read | `app/services/tasks.py:179-234` |
| One projection for every task read | `_TASK_SELECT` is shared by the list, the detail read and every post-write re-read, with `LEFT JOIN member` for the assignee name and a correlated `COUNT(*)` for the comment count | `app/services/tasks.py:93-103` |
| One index per read path | `idx_task_status`, `idx_task_assignee`, `idx_task_deadline`, `idx_comment_task`; measured plans confirm each is chosen for its path | `app/schema.sql:86-89`; Section 6.2.2.4 |
| Four dashboard counts in two statements | One grouped aggregate fills the three status buckets, one `COUNT(*)` supplies the total, instead of a count per card | `app/services/metrics.py:43-44`, `:96-110` |
| One snapshot per render | Both aggregate reads run inside a single explicit `BEGIN DEFERRED`, joined when the caller already holds a transaction, so the total always equals the sum of the three buckets | `app/services/metrics.py:88-117` |
| ISO text comparison | Dates stored as `YYYY-MM-DD` `TEXT` compare and order lexicographically, so the deadline buckets and `ORDER BY` need no parsing or conversion | `app/schema.sql`; `app/services/tasks.py:196-216` |
| Upsert instead of read-then-write | The project save is a single `INSERT … ON CONFLICT(id) DO UPDATE`, so no statement reads the table before writing and two concurrent saves cannot collide on the primary key | `app/services/projects.py:68-74` |
| Probe before insert | A comment checks that its task exists first, so an unknown task is `None` for the caller instead of an `IntegrityError` from the foreign key | `app/services/comments.py:99-103` |
| Cheaper id rejection | A primary key outside SQLite's signed 64-bit range is rejected before the statement is prepared, avoiding an `OverflowError` at the bind | `app/db.py:137-159` |
| One clock reading per request | `reference_day()` caches today on `flask.g` and is passed into the filter, so a page cannot label one row against a different day than it filtered by | `app/templating.py:151-178`; `app/blueprints/tasks.py:337-341` |

The measured cost of that design is statements per page, not bytes: three for the dashboard, the task list and the task detail; one for the project screen; four for a create; four for an edit or a quick action; five for a comment (Section 6.2.3.4). Two costs are knowingly paid rather than removed. The correlated comment count is one covering-index seek per row in a list, and `get_task` performs the same subquery for a single row purely so the detail view and the list return the same row shape — the module records that trade-off as "weighed and accepted at this scale". And the two `ORDER BY` clauses without a supporting index (member list, comment list) sort in a temporary B-tree.

The gaps are as factual as the patterns, and they bound what this design can carry:

- **No pagination.** No statement carries `LIMIT` or `OFFSET`, so `GET /tasks` fetches and renders every matching row and the page grows linearly with the board.
- **No keyset or cursor paging affordance**, and no `total` / `page` parameter in any route or template.
- **No statement reuse across requests**: the SQL is static, but the connection, the cursors and the plans are per request.
- **No query plan statistics maintenance**: no `ANALYZE`, no `sqlite_stat1` refresh, so plans rest on the schema's indexes and the engine's defaults.

#### 6.2.5.2 Caching Strategy

There is no caching strategy to tune, because there is no application cache, no result cache and no HTTP cache header (Section 6.2.3.5). The performance consequence is stated most usefully as a property: every page costs exactly the statements its view issues, so latency is a function of the statement count and the file's page cache behaviour, and there is no cache-hit-rate metric, no warm-up, no eviction policy and no stale-data failure mode to reason about. The two caches that do affect latency are the 2 MiB per-connection page cache SQLite maintains (`cache_size = -2000`, its default) and the per-context connection itself, which saves a file open per statement within one request but is not reused across requests.

#### 6.2.5.3 Connection Pooling

There is no pool. One connection is opened lazily per application context and closed when that context ends, and the code that does it is nine lines.

| Property | Value | Evidence |
|---|---|---|
| Pool type | none — a single handle cached on `flask.g` under the key `"db"` | `app/db.py:71`, `:105-134` |
| Scope | one application context: one request, or one CLI command | `close_db` on `teardown_appcontext`, `app/db.py:162-176`, `:290` |
| Handles per process | at most one per concurrently active context; a context that never touches the database opens none | `close_db` tolerates a missing handle |
| Pool sizing configuration | none — no minimum, maximum, idle timeout or overflow setting exists in `config_mapping()` or anywhere else | `app/config.py:53-59` |
| Thread affinity | the `sqlite3` default `check_same_thread=True` is left in place, which is safe because the handle never leaves the context that created it | `app/db.py` (`connect` passes path and `timeout` only) |
| Failure mode | none of the pool-exhaustion kind; a connection that cannot be opened at all surfaces as a 500 page, and an unusable file is refused at start-up | `app/__init__.py:168-172` |

A pool would add nothing here: SQLite has no server-side session to amortise, opening a local file costs one `open(2)`, and the concurrency limit is the file's single write lock rather than the number of handles. The one deliberate second connection source is outside the application: `seed_database()` opens its own handle to the path it is handed, because the CLI command and the test fixtures both call it outside an application context (`seed.py:349`).

#### 6.2.5.4 Read/Write Splitting

No read/write splitting exists. Every statement — read or write — is issued on the same connection to the same file, and there is no second connection, replica, read-only handle or routing decision anywhere in the code.

| Concern | State | Evidence |
|---|---|---|
| Separate read endpoint | none; there is no second database to route to | `app/db.py` — one `sqlite3.connect` site under `app/` |
| Read-only connection | none; every request may write and read on the same handle | `get_db()` returns one connection per context |
| Write serialization | SQLite admits one writer at a time; a competing writer waits up to `BUSY_TIMEOUT_SECONDS = 30.0`, then the request ends on the 500 page because the write did not commit | `app/db.py:62`, `:119-125` |
| Concurrent readers | unbounded at the engine level under WAL: a reader works from the last committed snapshot while a writer holds the lock | `app/db.py:127-132`; `tests/test_dashboard.py:712-749` |
| Write queue or retry | none; a lock that outlasts the timeout is the operator's to retry | Section 6.1.2.6 |

The one split the design does exploit is logical rather than physical: commits happen immediately per write, so a lock is held for the duration of one statement rather than for a request, which is what lets an independent reader proceed under WAL. Splitting reads onto a replica would require a copy of the file, a mechanism to keep it current and a routing layer — three components the repository does not have and does not need at one operator's scale.

#### 6.2.5.5 Batch Processing Approach

Batch processing exists in exactly one place: the sample-data loader. The web application performs no batch writes at all — each form post produces one row — so the interesting engineering in the batch path is about ordering, identifier resolution and atomicity rather than throughput.

| Step | Mechanism | Why it matters |
|---|---|---|
| Structure | Four child-first `DROP TABLE IF EXISTS` statements, then `executescript` of `app/schema.sql` | The rebuild holds with foreign keys enforced, and idempotency does not depend on another file's contents |
| Members | One `executemany` of five rows | Single round trip; ids are then read back in one `SELECT id, email FROM member` rather than captured per insert |
| Identifier resolution | Tasks name their assignee and comments their author by `email`, the only `UNIQUE` column, mapped through a dictionary built from that one read | Insert position is never relied on for attribution; a typo raises `ValueError` naming the unknown email |
| Tasks | One `executemany` of twelve rows, then one `SELECT id FROM task ORDER BY id` with a length assertion | The function has just recreated the table, so SQLite assigns ids from one in insertion order; `task.title` is not `UNIQUE` and would collapse duplicate titles onto the later row |
| Comments | One `executemany` of eight rows with explicit `created_at` values computed from fixed `HH:MM:SS` times | Seeded timestamps are distinct by construction, so the conversation's sort order is deterministic |
| Atomicity | A single transaction committed by the connection's own context manager inside `contextlib.closing` | A failure part-way rolls the whole dataset back rather than leaving a partial board |

Two other batch-shaped operations are worth distinguishing from that loader, because neither is a batch writer: the dashboard's grouped aggregate batches four counts into two statements (a read-side batch), and the rebuild commands themselves are the bulk maintenance operation — `init-db` empties the file and `seed-db` repopulates it. Nothing in the repository performs a bulk `UPDATE`, a bulk `DELETE`, a `VACUUM` or an `ANALYZE`, and no scheduled or background job exists to run one.


### 6.2.6 Required Diagrams

Each diagram sits in the sub-section whose argument it carries, so a reader meets it in context. The inventory below is the complete set for this section, and it covers the three diagram families the section requires: database schema (logical and physical), data flow, and replication architecture.

| Figure | Subject it establishes | Form | Location |
|---|---|---|---|
| Figure 6.2.1 | Logical schema: the four entities, their keys and all four one-to-many relationships | Entity-relationship diagram | Section 6.2.2.1 |
| Figure 6.2.2 | Replication architecture: one durable copy, the two reconstructable sources, and the three absent components | Flowchart | Section 6.2.2.6 |
| Figure 6.2.3 | Data flow from request through parser, service and data tier to the file and back, with the rebuild and teardown paths | Flowchart | Section 6.2.3.4 |
| Figure 6.2.4 | Physical schema: each table's columns, the three secondary indexes and the one implicit unique index, with the foreign-key edges between them | Flowchart | Section 6.2.6.2 |
| Figure 6.2.5 | Write path and transaction boundary: the existence probe, the single write, the commit and the read-back | Sequence diagram | Section 6.2.6.3 |

#### 6.2.6.2 Physical Schema and Index Map

The ERD in Section 6.2.2.1 shows the logical model. This diagram shows the same four tables as the engine holds them — every column in declaration order, the indexes attached to each table, and the foreign-key edges with their nullability — which is the view an operator needs when inspecting the file with `sqlite3`.

**Figure 6.2.4 — Physical tables, indexes and foreign-key edges**

```mermaid
flowchart LR
    subgraph ProjectGroup["project: at most one row"]
        ProjectCols["id INTEGER PK CHECK id=1; name; description DEFAULT ''; start_date; end_date; created_at; updated_at"]
    end
    subgraph MemberGroup["member: 5 seeded rows"]
        MemberCols["id INTEGER PK; name CHECK 1-80; role CHECK 1-80; email UNIQUE; created_at"]
        MemberIdx["sqlite_autoindex_member_1 on email"]
    end
    subgraph TaskGroup["task: 12 seeded rows"]
        TaskCols["id INTEGER PK; project_id nullable FK; title; description; assignee_id nullable FK; status CHECK; deadline CHECK; created_at; updated_at"]
        TaskIdx["idx_task_status on status, idx_task_assignee on assignee_id, idx_task_deadline on deadline"]
    end
    subgraph CommentGroup["comment: 8 seeded rows"]
        CommentCols["id INTEGER PK; task_id NOT NULL FK CASCADE; author_id NOT NULL FK; body; created_at"]
        CommentIdx["idx_comment_task on task_id"]
    end
    TaskCols -->|"project_id references project id"| ProjectCols
    TaskCols -->|"assignee_id references member id"| MemberCols
    CommentCols -->|"task_id references task id, cascade"| TaskCols
    CommentCols -->|"author_id references member id"| MemberCols
    MemberCols --- MemberIdx
    TaskCols --- TaskIdx
    CommentCols --- CommentIdx
```

#### 6.2.6.3 Write Path and Transaction Boundary

Every mutation in the application follows the same five steps, and the ordering is the whole correctness argument: the probe decides whether a write happens at all, the write is one statement, the commit is explicit, and the returned object is read back from the store rather than assembled from the input.

**Figure 6.2.5 — The common write path, from a validated call to the committed row**

```mermaid
sequenceDiagram
    autonumber
    participant V as Blueprint view
    participant S as Service function
    participant D as app.db get_db
    participant DB as SQLite file
    V->>S: call with validated values
    S->>D: get_db
    D-->>S: the context's cached connection
    S->>DB: existence probe SELECT where the operation needs one
    DB-->>S: row, or no row
    alt target row missing
        S-->>V: None, and nothing is written
    else target row present or not required
        S->>DB: one INSERT or UPDATE with every value bound
        S->>DB: commit
        S->>DB: read back by lastrowid or primary key
        DB-->>S: stored row carrying id, created_at and updated_at
        S-->>V: frozen dataclass
    end
```


### 6.2.7 References

- `app/schema.sql` — the single home of the DDL: four child-first `DROP TABLE IF EXISTS` statements, the four table definitions with every `CHECK`, `NOT NULL`, `UNIQUE` and `REFERENCES` clause, the `ON DELETE CASCADE` on `comment.task_id`, and the four `CREATE INDEX` statements; establishes that the file is idempotent by design and that form-posted length bounds are deliberately absent from it.
- `app/db.py` — the only `sqlite3.connect` call site under `app/`: `get_db()` with `timeout=BUSY_TIMEOUT_SECONDS` (30.0), `row_factory = sqlite3.Row`, `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`; `close_db()` on `teardown_appcontext`; `is_sqlite_integer()`; `init_db()`, `ensure_schema()` and its `sqlite_master` probe for the `task` table; `unusable_database_error()`; the `init-db` and `seed-db` commands and `init_app()`.
- `app/config.py` — `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`, `DEV_SECRET_KEY`, `config_mapping()` and its five keys (no cache, pool, TLS or size setting among them), and `resolve_database_path()` resolving a relative `DATABASE` against the repository root.
- `app/__init__.py` — `create_app()`'s order of assembly; the `DATABASE` resolution and folder creation with `OSError` translation; the schema bootstrap inside an application context with `sqlite3.Error` translation; the INFO and DEBUG start-up records; and the four error handlers, including the 500 page that carries no exception text.
- `app/models.py` — the four frozen dataclasses and their `from_row` constructors, the `_column` helper for joined display values, `TASK_STATUSES` in the same order as the schema's `CHECK` list, and the display vocabularies.
- `app/validation.py` — `FIELD_LIMITS` (project name 120, title 200, description 2000, comment body 1000), the sixteen `MSG_*` sentences, `parse_iso_date` and `resolve_member_id`; establishes which bounds live outside the schema and why.
- `app/templating.py` — `reference_day()` cached on `flask.g`, `SOON_WINDOW_DAYS`, and the total date, datetime and deadline filters that keep a stored value from failing a render.
- `app/services/tasks.py` — the shared `_TASK_SELECT` projection with its `LEFT JOIN` and correlated comment count, the three filters and the fail-closed `ValueError`, the insert and three update statements, and the commit-then-read-back pattern with its `RuntimeError`.
- `app/services/projects.py` — `get_project()` and the single `INSERT … ON CONFLICT(id) DO UPDATE` upsert, including the comment noting the SQLite 3.24 floor.
- `app/services/comments.py` — `_COMMENT_SELECT` joined to `member`, the `ORDER BY c.created_at ASC, c.id ASC` listing, the task-existence probe before insert, and the read-back by `lastrowid`.
- `app/services/members.py` — the read-only member surface: `list_members()` ordered by `name, id` and `get_member()` with its 64-bit range guard.
- `app/services/metrics.py` — the grouped status aggregate and `COUNT(*)`, the explicit `BEGIN DEFERRED` conditioned on `connection.in_transaction`, and the `rollback()` in `finally`.
- `app/services/` — the folder that fixes the layering contract: static SQL, bound parameters, frozen dataclasses out, no request-scoped Flask helper, and no connection lifecycle of its own.
- `app/blueprints/tasks.py` — the nine task endpoints, the one-service-call-per-handler convention, the existence-then-payload-then-carried-filter ordering, and the `reference_day()` read that makes the filter and the indicator agree.
- `app/blueprints/` — the folder holding `dashboard.py`, `project.py` and `tasks.py`, which establishes the per-request statement counts recorded in Section 6.2.3.4.
- `app/templates/errors/500.html` — the failure page that renders only the code, the name and the standard description.
- `seed.py` — `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments), `SCHEMA_PATH`, `_iso_offset`, `_timestamp`, `_member_id` and `seed_database()`: its own connection, child-first drops, re-applied DDL, email-keyed member ids, id-ordered task ids with a length assertion, and one transaction committed by the connection's context manager.
- `tests/conftest.py` — the per-test `tmp_path` database and the `app`/`client`/`seeded_client` fixtures, which establish that each test runs against an isolated file.
- `tests/test_seed.py` — the idempotency tests for the loader and for `seed-db`, the `init-db` test proving all four tables are emptied, and the tests that drive `member` length and `project` date violations into `sqlite3.IntegrityError`.
- `tests/test_dashboard.py` — the test that a dashboard render joins an already open transaction, and the test that a reader completes under another connection's `BEGIN EXCLUSIVE` in WAL mode.
- `.gitignore` — the `instance/`, `*.sqlite3` and `-wal`/`-shm`/`-journal` exclusions that define the database file and its sidecars as disposable.
- `requirements.txt` — seven exact pins, none of them a database driver, ORM, migration tool or cache library.
- `pyproject.toml` — package name `taskboard`, version `0.1.0`, `requires-python = ">=3.12"`, and no declared dependencies; establishes that no schema version is published from packaging metadata either.
- `blitzy/documentation/` — the project's own Technical Specifications and Project Guide, including the documented run command that binds `127.0.0.1` and the rebuild commands referenced throughout this section.
- Section 6.1 (Core Services Architecture) — the component inventory, the per-request statement budget and the resilience patterns this section's compliance and performance sub-sections cross-reference.
- Section 5.4 (Cross-Cutting Concerns) — the observed logging records, the measured performance baseline and the operational recovery objectives referenced in Sections 6.2.2.7 and 6.2.4.2.


## 6.3 Integration Architecture

### 6.3.1 Applicability Verdict and Section Scope

#### 6.3.1.1 The Verdict

**Integration Architecture is not applicable for this system**, in the sense integration architecture is normally meant: message exchange with external systems or third-party services. Taskboard opens no outbound connection of any kind. It calls no external API, subscribes to no event bus, publishes no webhook, exchanges no message with another process, and delegates no identity, payment, notification, analytics or monitoring function to a provider. Every request it serves is answered from its own code and one local SQLite file.

The verdict is a property of the design rather than of the current configuration. `app/config.py` declares exactly five settings — `DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING` — and none of them names a remote host, credential, endpoint, queue or provider. There is no place in the configuration surface where an external dependency could be introduced without a code change, and the declared dependency closure (`requirements.txt`, seven exact pins) contains only Flask and its own runtime closure. Section 3.4 records the same absence from the stack's point of view.

#### 6.3.1.2 Evidence for the Verdict

| Claim | Evidence | What it rules out |
|---|---|---|
| No outbound network call exists | A search of all 48 tracked non-doc files for HTTP clients, sockets, brokers, cloud SDKs, mail transports, OAuth/JWT libraries, webhook code and API-key handling matched only two prose comments (`tests/test_filters.py:115`, `tests/test_tasks.py:1682`); the sole network-adjacent import in the repository is `from urllib.parse import parse_qs, urlparse` at `tests/test_tasks.py:39` | HTTP/RPC clients, callbacks, webhooks, streaming consumers, telemetry exporters |
| No third-party distribution is present | The seven runtime pins in `requirements.txt` are Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0 and blinker 1.9.0; `requirements-dev.txt` adds seven test-time packages and `-r requirements.txt` | Any broker client, cloud SDK, auth provider SDK, API-client library, rate-limiter, or API-specification tool |
| No identity provider is contacted | There is no sign-in, sign-out, token, callback or consent route among the twelve URL rules printed by `flask --app app routes`; the session cookie's only payload is flash text (measured keys: `['_flashes']`) | OAuth/OIDC/SAML/LDAP integration, SSO, delegated authentication |
| No gateway, proxy or middleware sits in front of the process | No `ProxyFix`, no WSGI middleware, no `before_request`/`after_request` hook, no `SERVER_NAME` or `PREFERRED_URL_SCHEME`; the only registered hook is `app.teardown_appcontext(close_db)` (`app/db.py:290`) | Gateway, reverse proxy, ingress, API-management or sidecar configuration |
| No external asset is fetched by the page | `app/templates/base.html` links one stylesheet the process serves itself (`app_path('static', filename='css/app.css')`) and declares its icon as an empty `data:` URI; the template tree contains no `<script>` element and `app/static/css/app.css` holds no `url()` or `@import` | CDN, third-party font, analytics beacon, script tag manager |

#### 6.3.1.3 The Integration Boundaries That Do Exist

The verdict removes the outbound half of integration architecture. It does not remove the inbound half, and leaving that undocumented would strand the one reader this section exists for: the engineer who has to drive or observe this product from outside its Python process. Taskboard has five such boundaries, each a contract with an identifiable party.

| Boundary | Parties | Contract | Detailed in |
|---|---|---|---|
| Inbound HTTP | Browser, HTTP client, or link-following agent ↔ the Flask process | Form-encoded POST bodies, query-string GETs, HTML responses, `302` redirects, one signed session cookie | Section 6.3.3 |
| Storage | Process ↔ one SQLite file on the local filesystem | The file format, WAL mode, `PRAGMA foreign_keys = ON`, and a 30-second lock wait | Section 6.3.6.3 |
| Command line | Operator ↔ the Flask CLI | Two Click commands (`init-db`, `seed-db`), one summary line each on stdout, exit code `0` or `1` | Section 6.3.6.2 |
| Environment | Operator or supervisor → the process | Two optional variables, `DATABASE` and `SECRET_KEY`, both defaulted | Section 6.3.6.1 |
| Log stream | Process → the terminal or collector running it | Standard-library logging on `app.logger`: one `INFO` start-up record, `INFO`/`DEBUG` schema and seed records | Section 6.3.6.5 |

None of these is a network-service integration. Each is a contract across the boundary of the single process, and each is documented below at the level of precision an integrator needs: what is accepted, what is returned, what is refused and in what form.

#### 6.3.1.4 Area-by-Area Applicability

Every area the section prompt enumerates resolves to either a documented contract or an explicit absence. The two are stated with equal weight, because an absence that is recorded cannot be mistaken for an oversight.

| Area | Verdict | Basis |
|---|---|---|
| API design — protocol, request and response contract | Applicable, as an inbound form-and-HTML interface rather than a REST API | Twelve URL rules over ten endpoints; `application/x-www-form-urlencoded` bodies; HTML and `302` responses (Section 6.3.3) |
| Authentication methods | Not applicable | No account, credential, token or identity provider exists; the session cookie carries flash text only (Section 6.3.3.4) |
| Authorization framework | Not applicable | There is no principal to authorize; every caller who reaches the port holds full read and write capability (Section 6.3.3.5) |
| Rate limiting strategy | Not applicable | No limiter, quota, throttle or counter exists; load is bounded by one process, one writer at a time and a 30-second lock wait (Section 6.3.3.6) |
| Versioning approach | Not applicable | No path version prefix, no `Accept`-header negotiation and no API version setting; four documented paths are the stable interface (Section 6.3.3.7) |
| Documentation standards | Applicable | Module and view docstrings state each route's contract; templates record their context contract; no OpenAPI document exists (Section 6.3.3.8) |
| Event processing patterns | Not applicable | No event, listener, subscriber or signal consumer; `blinker` is imported by Flask at start-up and no receiver is registered (Section 6.3.4.1) |
| Message queue architecture | Not applicable | No broker, queue, worker, retry queue or dead-letter store in the codebase or the dependency set (Section 6.3.4.2) |
| Stream processing design | Not applicable | No stream, window, offset or consumer group; every read is a bounded SQL query (Section 6.3.4.3) |
| Batch processing flows | Applicable, and confined to the CLI | `init-db` and `seed-db` are the only batch paths: schema rebuild plus multi-row `executemany` inserts in one transaction (Section 6.3.4.4) |
| Error handling strategy | Applicable | `200` re-render, `400`, `404`, `405`/`302`, `500`, one-line CLI `Error:` and exit `1` (Section 6.3.4.5) |
| Third-party integration patterns | Not applicable | No provider, SDK or outbound call exists (Section 6.3.5.1) |
| Legacy system interfaces | Not applicable | No file-drop, fixed-width, SOAP, XML-RPC or mainframe bridge; the only legacy-format tolerance is the rendered stored text of an unrecognised value (Section 6.3.5.2) |
| API gateway configuration | Not applicable | Werkzeug's development server is the only listener; no gateway, proxy or upstream exists to configure (Section 6.3.5.3) |
| External service contracts | Applicable, in two non-network forms | The browser-side HTML form contract and the SQLite on-disk file format (Section 6.3.5.4) |
| Integration, API and message-flow diagrams | Applicable | Figures 6.3.1 to 6.3.5, inventoried in Section 6.3.7.1 |


### 6.3.2 Integration Surface Inventory

#### 6.3.2.1 Every Surface Through Which Data Crosses the Process Boundary

Eleven surfaces carry data across the boundary of the single process. Six are inbound, five are outbound, and every one of them is enumerated in the table below — there is no twelfth, because `create_app()` registers no other hook that reads or writes outside the interpreter.

| Surface | Direction | Payload | Trigger |
|---|---|---|---|
| `POST` with `application/x-www-form-urlencoded` body | Inbound | 2 to 5 key/value text pairs, field names fixed by the parsers in `app/validation.py` | A form submit on one of four screens |
| `GET` with query string | Inbound | Up to three parameters — `status`, `assignee`, `deadline` — on `GET /tasks` | The filter bar submit, a filter link, or a typed URL |
| `GET` with no input | Inbound | None; the path alone selects the screen or names a task id | Navigation, bookmark, or link from any page |
| Static asset request | Inbound | `filename` path segment; `If-None-Match` honoured | Page load, and revalidation thereafter |
| Response document | Outbound | One HTML document per request, `text/html; charset=utf-8` | Every request |
| Redirect and session cookie | Outbound | `Location` header plus `Set-Cookie: session=…`; the cookie payload is flash text only | Every accepted write |
| SQL statements | Outbound to the database file | Bound-parameter SQL through one connection per application context | Every screen render and every accepted write |
| CLI invocation | Inbound | `argv` — one of two command names — plus the two environment variables | Operator action |
| CLI output and exit status | Outbound | One summary line on stdout, `0` on success, `Error: …` and `1` on a refused database | Operator action |
| Log records | Outbound | `INFO`/`DEBUG` records on `app.logger` to Flask's own handler | Start-up, schema bootstrap, seed, refused database |
| Environment read | Inbound, at assembly only | `DATABASE` and `SECRET_KEY`, each with a working default | Process start |

Two properties of that set matter more than the individual rows. First, **every inbound surface is optional**: the application starts, serves all five screens and reports correct empty states with no environment variable set and no data loaded, so no integration partner is required to bring the product up. Second, **no outbound surface is addressed to a remote endpoint** — every one of them terminates on the same host, in a file, a socket peer that made the request, or the operator's terminal.

#### 6.3.2.2 Integration Flow

**Figure 6.3.1 — Integration flow: every boundary crossing, and the outbound path that does not exist**

```mermaid
flowchart LR
    subgraph Actors["Actors outside the process"]
        BrowserNode["Browser: forms and links only, no client script"]
        OperatorNode["Operator: flask CLI, environment, terminal"]
    end
    subgraph Process["Single Flask process: flask --app app run"]
        WsgiNode["Werkzeug WSGI server, one loopback listener"]
        RouterNode["URL map: twelve rules"]
        ViewNode["View: parse, one service call, render or redirect"]
        CliNode["Click commands: init-db and seed-db"]
        LogNode["app.logger: standard-library logging"]
    end
    subgraph Store["Local filesystem"]
        DbFile[("SQLite file named by the DATABASE setting")]
        WalNode[("WAL and SHM sidecars")]
    end
    subgraph Absent["Absent from the repository"]
        NoEgressNode["No HTTP client, broker, SDK, webhook or identity provider"]
    end
    BrowserNode -->|"urlencoded POST, query-string GET"| WsgiNode
    WsgiNode --> RouterNode
    RouterNode --> ViewNode
    ViewNode -->|"HTML 200, 302, signed session cookie"| BrowserNode
    OperatorNode -->|"argv, DATABASE, SECRET_KEY"| CliNode
    CliNode -->|"stdout summary, exit 0 or 1"| OperatorNode
    CliNode -->|"schema rebuild and batch inserts"| DbFile
    ViewNode -->|"bound-parameter SQL"| DbFile
    DbFile --- WalNode
    ViewNode --> LogNode
    CliNode --> LogNode
    LogNode -->|"INFO and DEBUG records"| OperatorNode
    ViewNode -.->|"no outbound call exists"| NoEgressNode
```

The diagram's shape is the architectural statement: both actors enter through one listener or one command line, both data paths converge on one file, and the only node the process does not reach is the one labelled absent.


### 6.3.3 API Design

#### 6.3.3.1 Protocol Specification

The interface is HTTP/1.1 over WSGI. The application object `create_app()` returns is a PEP 3333 callable (verified `callable(app) is True`), and the only server pinned in `requirements.txt` is Werkzeug 3.1.9, which `flask --app app run` starts as a development server. There is no REST, GraphQL, gRPC, SOAP or JSON-RPC surface: the twelve URL rules in `app.url_map` answer with HTML documents, redirects and one stylesheet, and nothing in `app/` imports a serialization library (`json` appears nowhere in `app/` or `seed.py`).

| Protocol element | Specification | Evidence |
|---|---|---|
| Transport | HTTP/1.1 over a WSGI callable, one loopback listener started by `flask --app app run` | `app/__init__.py` (`create_app`); `requirements.txt` pin of Werkzeug 3.1.9 |
| Request entity | Forms submitted with `method="post"` and no `enctype`, so bodies are `application/x-www-form-urlencoded` | `app/templates/tasks/form.html:72`, `project.html:84`, `tasks/detail.html:84,87,137`, `partials/_task_table.html:91` |
| Query string | Three validated parameters on `GET /tasks`; unknown parameters ignored; an empty value means "not applied" | `app/validation.py:640-691` (`parse_task_filters`) |
| Content negotiation | None. `Accept` is not read; a request with `Accept: application/json` receives `text/html; charset=utf-8` | Measured on `GET /tasks` |
| Unparsed body | A body in a type the framework does not parse (`text/plain`) is not refused — no `415` exists — its fields are simply absent, so the form re-renders with "required" messages | Measured: `POST /tasks` with `content_type="text/plain"` returns `200` |
| Response entity | One HTML document per request, `text/html; charset=utf-8`; the stylesheet is `text/css; charset=utf-8` | Measured on every route |
| Redirects | `302` with a short HTML body carrying the target link; `Location` is always built by `url_for` from validated values, never from request text | `app/blueprints/tasks.py:183-206`; measured `Location: /tasks/1`, `/tasks/13`, `/tasks?status=pending` |
| Idempotent reads | `HEAD` is implicit on every `GET` rule and returns the same headers with no body; a conditional `GET` of the stylesheet returns `304` | Measured: `HEAD /tasks/new` → `200`, `HEAD /` → `200` with `Content-Length: 1913` and zero bytes |
| Caching | No cache header is set on rendered pages. The stylesheet carries Werkzeug's default `Cache-Control: no-cache` with `ETag` and `Last-Modified`, so it revalidates on every page load | Measured: `GET /static/css/app.css` → `no-cache`, `ETag: "1797359709.2284267-28776-2753500480"`; conditional request → `304` |
| Header security posture | No CORS header, no CSP, no `X-Content-Type-Options`, no HSTS, no `Strict-Transport-Security`; the session cookie is `HttpOnly` and `SameSite=Lax` but not `Secure` | Measured response headers; `app/config.py:53-59` |
| Multipart bodies | Accepted into the same form mapping by the framework, though no template sends one and no file field exists | Measured: a `multipart/form-data` `POST /tasks` creates a task normally |

#### 6.3.3.2 Endpoint Inventory

Twelve URL rules serve ten endpoints. Two endpoints — `tasks.create` and `tasks.edit` — are deliberately split across a read rule that renders a form and a write rule that stores it, which is why the endpoint count is lower than the rule count. The table states the exact method and path, so it is the authoritative list for any client that is not a browser.

| Method and path | Endpoint | Accepted input | Success response |
|---|---|---|---|
| `GET /` | `dashboard.index` | None | `200` dashboard, four counts and the project panel |
| `GET /tasks` | `tasks.list` | `status`, `assignee`, `deadline` (query) | `200` filtered list and the "n of m tasks match" line |
| `GET /tasks/new` | `tasks.create` | None | `200` empty create form, status defaulted to `pending` |
| `POST /tasks` | `tasks.create` | `title`, `description`, `assignee_id`, `status`, `deadline` (form) | `302` → `/tasks/<new id>` |
| `GET /tasks/<int:task_id>` | `tasks.detail` | Path id | `200` detail page with controls and comments |
| `GET /tasks/<int:task_id>/edit` | `tasks.edit` | Path id | `200` edit form filled from the stored row |
| `POST /tasks/<int:task_id>` | `tasks.edit` | Path id plus the five task fields | `302` → `/tasks/<task_id>` |
| `POST /tasks/<int:task_id>/status` | `tasks.set_status` | `status` (form); optional `origin`, `filter_status`, `filter_assignee`, `filter_deadline` | `302` → `/tasks/<task_id>` or the carried filtered list |
| `POST /tasks/<int:task_id>/assign` | `tasks.set_assignee` | `assignee_id` (form, empty clears); optional `origin` and `filter_*` | `302` → `/tasks/<task_id>` or the carried filtered list |
| `POST /tasks/<int:task_id>/comments` | `tasks.add_comment` | `author_id`, `body` (form) | `302` → `/tasks/<task_id>` |
| `GET /project`, `POST /project` | `project.view` | `name`, `description`, `start_date`, `end_date` (form, on `POST` only) | `200` on read; `302` → `/project` on write |
| `GET /static/<path:filename>` | `static` | Path segment | `200` asset, or `304` when the `ETag` matches |

Three properties of that inventory are contract, not implementation detail:

- **The write paths are the collection and item paths, not verbs.** Creating a task posts to `/tasks`; editing posts to `/tasks/<id>`. The read rules live one segment away (`/tasks/new`, `/tasks/<id>/edit`), and the task form's `action` is built with `url_for(..., _method='POST')` so the write rule is chosen rather than the read rule (`app/templates/tasks/form.html:15,72`).
- **The three quick actions take no path variable for their value.** `status` and `assignee_id` arrive in the body, so the same endpoint serves a list row and the detail page, which the hidden `origin` input distinguishes (`value="list"` at `partials/_task_table.html:92`, `value="detail"` at `tasks/detail.html:85,88`).
- **Only the list reads a query string.** No other route parses `request.args`, so there is one query-parameter contract in the whole product.

#### 6.3.3.3 Field Contract and Validation Rules

The field names are the interface, and every one of them is owned by a single parser in `app/validation.py`. Bounds are published to the templates through `FIELD_LIMITS`, so a form's `maxlength` cannot disagree with the sentence the parser returns.

| Field | Accepted form | Bound or vocabulary | Rejection surface |
|---|---|---|---|
| `title` | Non-empty trimmed text | 1 to 200 characters (`FIELD_LIMITS["title"]`) | `200` re-render, "Enter a task title." / "Task titles are limited to 200 characters." |
| `description` | Free text, may be empty | 0 to 2000 characters | `200` re-render |
| `assignee_id` | ASCII digit run naming a stored member, or empty for none | At most 19 significant digits; leading zeros ignored | `200` re-render on the task form; `400` on the assign action ("Select a team member from the list.") |
| `status` | One of `pending`, `in_progress`, `completed` | Closed set from `TASK_STATUSES`; an absent key defaults to `pending`, an empty value is an error | `200` re-render on the task form; `400` on the status action ("Select a valid status.") |
| `deadline` | `YYYY-MM-DD` calendar date, or empty | Exactly ten characters; not before the project start date | `200` re-render ("Enter a valid date (YYYY-MM-DD).") |
| `author_id` | ASCII digit run naming a stored member; required | Same member rule as `assignee_id` | `200` re-render ("Select a comment author.") |
| `body` | Non-empty trimmed text | 1 to 1000 characters (`FIELD_LIMITS["comment_body"]`) | `200` re-render |
| `name`, `start_date`, `end_date` | Non-empty name; two ISO dates in order | Name to 120 characters; end not before start | `200` re-render on the project screen |
| `status`, `assignee`, `deadline` (query) | Closed sets; `assignee` also accepts `unassigned` | `TASK_STATUSES`, member ids, `DEADLINE_FILTERS` | `400` naming every offending parameter |
| `origin` | `list` or `detail` | Any other value, or none, sends the caller to the task page | Never an error; selects between two code-named redirect targets |
| `filter_status`, `filter_assignee`, `filter_deadline` | Same vocabularies as the list filters | Only the prefixed names are read | `400` naming the parameter, raised before the write |

Two conventions in that table are worth stating explicitly because a client author will otherwise discover them by experiment. An **unknown member id is impossible to guess into existence**: `_resolve_member` (`app/validation.py:334-353`) refuses any value that is not a run of ASCII digits, refuses a run longer than nineteen significant digits, and then asks `members.get_member` — so `" 4 "` resolves, `"4.0"` does not, and `"00004"` resolves to member 4. An **out-of-range task id is a `404`, not an exception**: `db.is_sqlite_integer` is asked before the id is bound, so a twenty-three-digit id answers `404` exactly as `0` does (both measured), rather than raising `OverflowError` at the bind.

#### 6.3.3.4 Response Conventions and Error Surface

Every outcome is one of six responses, and which one a request receives is determined by where the offending value came from rather than by severity.

| Status | When it is returned | Body |
|---|---|---|
| `200` | A completed read, and a *rejected data-entry post* (create, edit, comment, project save), which re-renders its own form with the submitted values and the parser's messages, having written nothing | The form's own template with per-field messages |
| `302` | Every accepted write. `Location` names a target the code chose: a task page, `/project`, or the list URL rebuilt from re-validated filters | Short HTML body carrying the link |
| `304` | A conditional `GET` of the stylesheet whose `ETag` still matches | None |
| `400` | A request whose single value came from a closed set the interface only ever offers: a list filter, a quick-action status, a quick-action assignee, or a carried `filter_*`. The description names the parameter | The in-shell 400 page with `error.name`, `error.code` and the description |
| `404` | A task id that names no row, decided before the request body is read — so an id that does not exist is a `404` whatever the payload | The in-shell 404 page |
| `500` | An unexpected failure, including a lock wait that outlasted `BUSY_TIMEOUT_SECONDS`. The page shows the code, the name and Werkzeug's standard sentence only — never the exception, a path or a traceback | The in-shell 500 page |

`405` completes the set but sits at the edge of it. A method mismatch that is *not* a read of a write-only task action keeps Werkzeug's own `405` page, which renders outside the application shell (measured: `DELETE /tasks/1` → `405`, 153 bytes). A `GET` or `HEAD` of `tasks.set_status`, `tasks.set_assignee` or `tasks.add_comment` is instead redirected `302` to the task page that action belongs to, because the endpoint is matched against the application's own URL map and the task id taken from the bound arguments (`app/__init__.py:63-87, 197-214`; measured `GET /tasks/1/status` → `302`, `Location: /tasks/1`). The product therefore has no `405` page of its own, and no read of a write-only address can leave the shell.

#### 6.3.3.5 API Layer Architecture

**Figure 6.3.2 — API architecture: four layers, one contract each way**

```mermaid
flowchart TD
    subgraph Client["Client: any HTTP agent"]
        FormNode["Form submit or link"]
        JsonNode["Non-form client: body not parsed, no 415"]
    end
    subgraph HttpContract["HTTP contract layer"]
        RouteNode["URL map: method plus path to endpoint"]
        MethodNode{"Method allowed?"}
        ReadOnlyNode["Read of a write-only action: 302 to the task page"]
        Default405Node["Other mismatch: Werkzeug 405 outside the shell"]
    end
    subgraph InputContract["Input contract layer: app/validation.py"]
        ParseNode["parse_task_form, parse_project_form, parse_comment_form, parse_task_filters"]
        ValuesNode["Typed values: ISO dates, int member ids, None"]
        ErrorsNode["errors map: field or parameter to one message"]
    end
    subgraph OutcomeContract["Outcome contract layer"]
        RenderNode["200 re-render with submitted values and messages"]
        BadNode["400 page naming the parameter"]
        NotFoundNode["404 page for an unknown task id"]
        OkNode["302 with Location and signed session cookie"]
    end
    ServiceNode["One service call, all SQL, one commit"]
    FormNode --> RouteNode
    JsonNode --> RouteNode
    RouteNode --> MethodNode
    MethodNode -->|"no, GET or HEAD of a quick action"| ReadOnlyNode
    MethodNode -->|"no, anything else"| Default405Node
    MethodNode -->|"yes"| ParseNode
    ParseNode --> ValuesNode
    ParseNode --> ErrorsNode
    ErrorsNode -->|"data-entry post"| RenderNode
    ErrorsNode -->|"filter or quick action"| BadNode
    ValuesNode --> ServiceNode
    ServiceNode -->|"row absent"| NotFoundNode
    ServiceNode --> OkNode
    RenderNode --> FormNode
    BadNode --> FormNode
    NotFoundNode --> FormNode
    OkNode --> FormNode
```

The layering is what makes the interface predictable: a route decides only *which* parser runs, a parser decides only *what a value means*, and the view chooses between exactly four outcomes on the parser's verdict. No layer reads a submitted string to build a URL, a statement or a redirect target.

#### 6.3.3.6 Authentication Methods

**Not applicable.** Taskboard has no authentication mechanism of any kind. There is no credential, password, API key, bearer token, mTLS certificate, signature scheme, OAuth flow or session identity. No route accepts a login, and `flask --app app routes` prints no auth endpoint. Section 1.3 excludes identity from scope, and Section 3.4.2 records the consequence from the stack's side.

The session cookie must not be mistaken for authentication. It is signed by itsdangerous 2.2.0 under `SECRET_KEY` and carries exactly one key, `_flashes` — the text of confirmation messages, popped as they are rendered. Measured on an accepted write: `Set-Cookie: session=…; HttpOnly; Path=/; SameSite=Lax`, with no `Secure` attribute; the next render delivers an empty, already-expired cookie. The cookie establishes no principal, grants no capability, and is absent from every request that is not following a redirect. No `SECRET_KEY` other than the visibly fake `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` has to exist for the product to run, which is why the documented posture is a loopback-only bind.

#### 6.3.3.7 Authorization Framework

**Not applicable.** Authorization requires a principal, and the system has none. Consequently there is no role, policy, permission, scope, ownership check, row-level filter or access-control decision anywhere in `app/`. The complete capability model is flat: **any client that can reach the listening port can read every task, comment, member and project record, and can write all of them.**

Three facts make that model deliberate rather than accidental:

- There is no data partition to protect. `app/schema.sql` declares one project row (`CHECK (id = 1)`), one member table with no administration surface, and one task table with no owner column — so there is no tenancy, no per-user visibility and no record whose disclosure could be scoped.
- Every write is reachable without a token. The five write rules (`POST /tasks`, `POST /tasks/<id>`, and the three quick actions, plus `POST /project`) accept the same unauthenticated body a browser sends.
- The design compensates by exposure, not by control. The documented run binds the development server to `127.0.0.1`, which makes reachability the only access control in the system. Binding it to a routable address would publish read and write to every reachable client, and no code change inside `app/` would intervene.

#### 6.3.3.8 Rate Limiting Strategy

**Not applicable, and absent by design.** No limiter, quota, token bucket, leaky bucket, concurrency cap, request counter or per-client throttle exists in the codebase or in the dependency set; `app/config.py` declares no limit setting. The connection itself is not capped either: Werkzeug's development server accepts requests as they arrive.

What bounds load instead is stated in the data-layer contract, and an operator should read it as the de-facto ceiling:

| Mechanism | Value | Effect on load |
|---|---|---|
| One process, one listener (development server) | No concurrency setting is configured; request threads are the server's default | Throughput is whatever one Python process and one host supply |
| One writer at a time | SQLite's write lock, serializing every accepted write | Write rate is bounded by lock acquisition, not by a quota |
| Bounded lock wait | `BUSY_TIMEOUT_SECONDS = 30.0`, passed as the `sqlite3.connect` timeout | A statement waits at most 30 s, then the request ends on the 500 page |
| Snapshot reads under WAL | `PRAGMA journal_mode = WAL` | Readers do not block on the writer, so read bursts do not queue |
| No pagination on `GET /tasks` | Every matching row is rendered | The most expensive possible request is a full unfiltered list; cost grows with row count, unbounded |

The practical consequence: the correct mitigation for load here is not a limiter but a smaller result set (a filter) or a bigger host, and the correct mitigation for a lock timeout is to let the competing writer — a seed run, another tool — finish.

#### 6.3.3.9 Versioning Approach

**Not applicable.** There is no version prefix in any path, no `Accept`-header versioning, no version field in any payload, no `pyproject.toml` API-version setting and no deprecation mechanism. The four stable addresses are `/`, `/tasks`, `/tasks/<int:task_id>` and `/project`; they are the identifiers a bookmark or a script can rely on.

What substitutes for versioning is a stricter discipline, and it is observable in the code:

- **The path set is fixed and small.** Twelve rules, enumerated in Section 6.3.3.2, each with a literal path except the task id and the static filename. A new capability adds a rule; it does not reshape an existing one.
- **The endpoint name is the internal interface.** Every template builds its URLs with `url_for("tasks.detail", task_id=…)`, so a path may be changed in one decorator without a single template edit. That is the stability the external contract does not get: a client that hard-codes `/tasks/new` is depending on a path the application is free to move.
- **The vocabulary is a closed set that can only grow.** Adding a value to `TASK_STATUSES` or `DEADLINE_FILTER_LABELS` widens what the parsers accept without invalidating any existing value, and the schema's `CHECK` constraint and the parser both read the same tuple.
- **The package version is the only declared version.** `pyproject.toml` declares `version = "0.1.0"` for the distribution. It is not exposed in any response header or payload, so a client cannot discover which build it is talking to.

#### 6.3.3.10 Documentation Standards

The interface is documented in the repository, but not as a machine-readable specification. **No OpenAPI, Swagger, JSON Schema, RAML or AsyncAPI document exists**, and no generator is installed — `swagger` and `openapi` appear nowhere in the tree. The standards that do hold are enforced by review rather than by a linter:

| Standard | What it requires | Where it is practised |
|---|---|---|
| Every route states its contract in a docstring | For each method: the input read, the single service call, and the exact status codes and redirect target on every path | `tasks.py` on all seven views, `project.py:72-89`, `dashboard.py:38-50` |
| Every template states its context contract | The context variable names a render supplies and what each holds, written at the top of the template | `dashboard.html`, `project.html`, `tasks/list.html`, `tasks/form.html`, `tasks/detail.html`, `partials/_task_table.html`, `errors/400.html` |
| Error wording has one home | The sixteen `MSG_*` sentences in `app/validation.py`; the two quick-action `400` descriptions are the only local wording and sit beside their explanation | `app/validation.py:98-124`; `app/blueprints/tasks.py:111-112` |
| Bounds are published, not restated | A form reads `FIELD_LIMITS` for `maxlength` instead of hard-coding a number | `app/__init__.py:154-160`; `project.html:36` |
| Naming is the contract | `<blueprint>.<view>` endpoint names, modules named for the layer, and a module constant for every shared key (`_FILTER_KEYS`, `_STATUS_FIELD`, `_ASSIGNEE_FIELD`) | `app/blueprints/tasks.py:96-112` |

For an integrating engineer the practical import is that the authoritative description of the wire contract is the three sources cited in Section 6.3.9: the endpoint table above, the parser module that fixes the accepted field names and messages, and the templates that fix what is actually submitted.


### 6.3.4 Message Processing

#### 6.3.4.1 Event Processing Patterns

**Not applicable.** The system has no event-driven path: no producer, no consumer, no subscriber, no listener registration and no asynchronous continuation. `blinker` 1.9.0 is in `requirements.txt` only because Flask imports it at start-up; no signal is defined and no receiver is connected anywhere in `app/`. Nothing in the codebase creates a thread, a task, a future or a callback, so there is no execution that outlives the request that started it.

Three mechanisms occupy the conceptual space an event pattern would fill, and each is deliberately simpler than an event:

| Mechanism | What it actually is | Lifetime | Where |
|---|---|---|---|
| Flash message | A one-shot text entry written into the signed session cookie and popped on the next render — the closest thing to a notification, and not an event bus | Exactly one subsequent request, then the cookie is emptied | `flash(...)` in the write paths; `partials/_flash.html` |
| Log record | A line written synchronously to `app.logger` at the moment the event happens | The process's log stream | `app/__init__.py:216-217`; `app/db.py:193, 279-280` |
| WAL snapshot | A reader's view of the last committed state, giving read consistency against a concurrent writer without any notification between them | The duration of one statement | `app/db.py:127-132` |

There is also no inbound event channel: no webhook endpoint, no callback route, no `POST` rule that accepts a payload the application did not itself render a form for. Every one of the five write rules expects the exact field set its own template submits.

#### 6.3.4.2 Message Queue Architecture

**Not applicable.** There is no broker, queue, topic, subscription, worker pool, job table, outbox, retry queue or dead-letter store — not in the code, not in the dependency closure, and not in the configuration surface. There is nothing to enqueue into: every message the system handles is an HTTP request that is answered before the connection closes.

The message model is a strict synchronous round trip. A request is parsed, exactly one service call runs, and the response is rendered — all inside the request's own application context, on the request's own thread. The consequence an integrator must plan for is that **write durability is committed before the response is sent**: a `302` means the transaction already committed, and a `500` means it did not. There is no eventual consistency to poll for and no acknowledgement to wait on beyond the HTTP response itself.

**Figure 6.3.3 — Message flow: every message is a synchronous round trip, with no queue anywhere in the path**

```mermaid
flowchart TD
    ClientNode["Browser or HTTP client"]
    ServerNode["Werkzeug: accept request on the one listener"]
    ContextNode["Flask: new application context per request"]
    ParseNode["Parser: form or query mapping to typed values"]
    ServiceNode["One service call: any SQL, one commit on a write"]
    RenderNode["Render HTML, or build a 302 target"]
    CommitNode{"Write committed?"}
    ResponseNode["Response with status, headers and body"]
    TeardownNode["teardown_appcontext closes the connection"]
    NoQueueNode["Absent: no queue, broker, worker, retry or dead-letter path"]
    ClientNode -->|"one request"| ServerNode
    ServerNode --> ContextNode
    ContextNode --> ParseNode
    ParseNode --> ServiceNode
    ServiceNode --> CommitNode
    CommitNode -->|"yes, before the response"| RenderNode
    CommitNode -->|"no write on a read, or nothing written"| RenderNode
    RenderNode --> ResponseNode
    ResponseNode -->|"one response, then the connection is done"| ClientNode
    ResponseNode --> TeardownNode
    ServiceNode -.->|"no asynchronous continuation"| NoQueueNode
```

Two behaviours that would otherwise look like queuing are worth naming so they are not mistaken for it. A write that cannot get SQLite's lock **blocks for up to 30 seconds rather than queueing**: the statement is a synchronous wait inside the request, and when the wait expires the request ends on the 500 page with nothing committed. And a flash message **is handed to the client, not queued in the server**: the text travels in the signed cookie and comes back on the next request, so a process restart between the two requests loses nothing and stores nothing.

#### 6.3.4.3 Stream Processing Design

**Not applicable.** There is no stream abstraction of any kind: no cursor over a continuous feed, no offset, no watermark, no window, no consumer group, no server-sent events and no WebSocket route. `GET /tasks` returns the whole filtered result set in one document — there is no pagination parameter, no `Link` header and no incremental delivery, so a large result is a large synchronous response rather than a stream.

Every read is a bounded, terminating SQL statement. The widest is the unfiltered task list with its `LEFT JOIN` on `member` and its correlated `COUNT(*)` subquery over `comment` (`app/services/tasks.py`); the cheapest is the single-row project read. No statement holds a transaction open across requests, and no read is long enough to need a streaming response.

#### 6.3.4.4 Batch Processing Flows

The only batch processing in the system is the two CLI commands, and both are **operator-initiated, offline and idempotent**: they run outside any request, they rebuild the schema before writing, and running either twice leaves the same state as running it once.

| Command | What it does | Output and exit status |
|---|---|---|
| `flask --app app init-db` | Executes `app/schema.sql`, whose child-first `DROP TABLE IF EXISTS` statements make the script a complete drop-and-recreate; commits | `Initialized the database.`, exit `0` |
| `flask --app app seed-db` | Calls `seed.seed_database(DATABASE)`, which re-applies the same schema, then inserts one project, five members, twelve tasks and eight comments in batched `executemany` statements and commits once | `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, exit `0` |

Both were measured: each command returns exit `0` on a first and a second run, and the second run leaves exactly one copy of the dataset rather than duplicates. Idempotency is a property of the schema file, not of a check in the command — `app/schema.sql` opens with the drops, so executing it is a complete rebuild.

`seed.py` writes its batch in one transaction and depends on that for safety. It opens its own `sqlite3` connection (importing nothing from `app`), enables `PRAGMA foreign_keys = ON`, drops the four tables child-first, executes the schema, inserts the project with one statement, members, tasks and comments with `executemany`, and closes through `contextlib.closing` inside the connection's own context manager — which commits on success and rolls back on error. A failure part-way therefore leaves no half-written dataset, and the task ids are read back with `SELECT id FROM task ORDER BY id` with a `RuntimeError` if the count does not match, so a comment can never be attached to the wrong task.

**Figure 6.3.4 — Batch flow: the two CLI commands and the transaction boundary**

```mermaid
flowchart TD
    OperatorNode["Operator runs flask --app app seed-db"]
    FactoryNode["create_app: config, DATABASE resolved, folder created, schema ensured"]
    CommandNode["seed_db_command: lazy import of seed"]
    MissingNode{"seed module present?"}
    MissingExit["Error: seed.py was not found at the repository root; run this command from there. Exit 1"]
    LoaderNode["seed_database: own connection, PRAGMA foreign_keys = ON"]
    DropNode["DROP TABLE IF EXISTS comment, task, member, project"]
    SchemaNode["executescript app/schema.sql"]
    InsertNode["INSERT project, then executemany members, tasks, comments"]
    TxNode{"Every insert succeeded?"}
    CommitNode["Connection context manager commits"]
    RollbackNode["Context manager rolls back the whole dataset"]
    SummaryNode["Print one summary line, exit 0"]
    RebuildNode["Operator reruns seed-db: same state, no duplicates"]
    OperatorNode --> FactoryNode
    FactoryNode --> CommandNode
    CommandNode --> MissingNode
    MissingNode -->|"no"| MissingExit
    MissingNode -->|"yes"| LoaderNode
    LoaderNode --> DropNode
    DropNode --> SchemaNode
    SchemaNode --> InsertNode
    InsertNode --> TxNode
    TxNode -->|"yes"| CommitNode
    TxNode -->|"no"| RollbackNode
    CommitNode --> SummaryNode
    SummaryNode --> RebuildNode
```

Three limits of that flow are part of the contract rather than incidental. It is **not incremental** — there is no append or upsert mode, so loading the sample dataset replaces every existing row. It is **not scheduled** — nothing runs it periodically, and no scheduler, cron entry or workflow file exists in the repository. And it is **not concurrent-safe by coordination** — a seed run holds the write lock for its duration, which is precisely what `BUSY_TIMEOUT_SECONDS = 30.0` exists to absorb for any request arriving meanwhile.

#### 6.3.4.5 Error Handling Strategy

Error handling across the boundary is deterministic: every failure maps to exactly one response, and which one depends on the *origin* of the offending value rather than its severity. A value the reviewer typed into a data-entry form gets a corrected form; a value the interface only ever offers from a closed set gets an error page; a missing row gets a not-found page; an unexpected failure gets a failure page with nothing of the exception on it.

| Failure | Boundary behaviour | Nothing |
|---|---|---|
| Field value rejected on a data-entry post (create, edit, comment, project save) | `200` re-render of the same template at the same URL, every field repopulated, one message beside the offending field | Is written; no row changes |
| Closed-set value rejected on a filter or quick action | `400` naming the parameter, raised before any write; two bad filters name both | Is written |
| Task id names no row | `404`, decided before the body is parsed | Is written |
| Accepted write | `302` with `Location` from `url_for`, plus the flash cookie | Is left uncommitted |
| `GET`/`HEAD` of a write-only action | `302` to that task's page | Is rendered outside the shell |
| Other method mismatch | Werkzeug's `405`, outside the shell | — |
| Lock wait exceeds 30 s | `500` page; the blocked statement did not commit | Is retried automatically |
| Unexpected exception | `500` page with code, name and standard sentence only | Of the exception, a path or a traceback reaches the client |
| Misconfigured `DATABASE` at start-up | One `Error: …` line naming the setting, the resolved path, the library's reason and the fix; exit `1` | Is created, repaired or deleted on the operator's behalf beyond the database's own folder |
| `seed` module missing | One `Error: …` line telling the operator to run the command from the repository root; exit `1`, no traceback | Is imported |

The four response handlers are registered on the application object rather than on a blueprint, so a failure raised while building a URL, or before a blueprint has been selected, still renders inside the shell (`app/__init__.py:182-195`). The one deliberate omission is retry: no path re-issues a failed statement, so a lock timeout surfaces as the `500` page and the decision to try again belongs to the operator. Section 6.1.4.1 records the same policy from the resilience side; here the point is that it holds at the system's edge as well as inside it.


### 6.3.5 External Systems

#### 6.3.5.1 Third-Party Integration Patterns

**Not applicable.** No third-party integration pattern is implemented, in either direction. For completeness, each pattern an integration architecture normally enumerates, and the evidence that it is absent:

| Pattern | Status | Evidence |
|---|---|---|
| Outbound API call, client SDK or RPC stub | Absent | No HTTP, gRPC or socket client import anywhere; the only network-adjacent import is `urllib.parse` in a test |
| Webhook delivery or webhook receipt | Absent | No outbound poster; no inbound route accepts a payload the application did not render a form for |
| Event subscription or pub/sub consumer | Absent | No broker client, no topic, no subscriber; `blinker` is imported by Flask and used by nothing |
| Scheduled polling of a remote source | Absent | No scheduler, cron entry, timer or workflow file |
| File drop or directory watch | Absent | No monitoring of any directory; the only file read is `app/schema.sql` through `current_app.open_resource` |
| Shared database with another application | Absent | One SQLite file on one host, reached only through `app/db.py`; no second consumer is configured or expected |
| Identity federation, payment, notification, analytics provider | Absent | No provider SDK, no credential in the configuration surface, no telemetry export |

The absence has one practical consequence for an integrator, and it is a favourable one: **there is no partner-specific failure mode to design around**. Nothing in the system can be degraded by a third party's outage, no credential expires, no rate limit is imposed by someone else, and no external schema change can break the product.

#### 6.3.5.2 Legacy System Interfaces

**Not applicable.** There is no file-drop interface, no fixed-width or delimited import, no SOAP or XML-RPC endpoint, no mainframe bridge, no FTP transfer and no batch feed in a legacy format. The repository contains no data file other than `app/schema.sql`, and no parser for a format other than HTML form fields, a query string and ISO-8601 dates.

Two tolerance behaviours exist that a reader might otherwise expect to be legacy handling, and both are render-time rather than interface features:

- **An unrecognised stored value is displayed, not corrected.** `format_deadline` returns the stored text when a row's `deadline` holds something no date can be read from, and `status_label` returns the stored text for a status outside the closed set. The stated reason is that such a row can only have been hand-edited or restored, so one odd row cannot replace a page with an error (`app/templating.py:181-219, 281-286`).
- **Dates are compared as ISO text, not parsed into a type.** `deadline` and the project dates are `TEXT` in `YYYY-MM-DD` form, which is what lets the deadline buckets and the ordering be plain SQL comparisons — and what makes a value in any other form simply not match a bucket rather than fail the query.

#### 6.3.5.3 API Gateway Configuration

**Not applicable.** No gateway, ingress controller, reverse proxy, service mesh, upstream pool or load balancer exists or is configured. Nothing in the repository binds the process to anything but its own listener: there is no `ProxyFix`, no `X-Forwarded-*` handling, no trusted-host list, no `SERVER_NAME`, no `PREFERRED_URL_SCHEME`, and no TLS configuration — `SESSION_COOKIE_SECURE` is not set either, which is consistent with a plain-HTTP loopback deployment.

The listener itself is Werkzeug's development server, started by `flask --app app run`. Two facts about it belong in an integration discussion because they are the boundary's real constraints:

- **There is one process behind one address, and the documented runs bind `127.0.0.1`.** Anything that must reach the interface from another host has to provide its own network path, and with it the authentication and authorization this application does not implement (Section 6.3.3.7).
- **The application renders its shell without trusting the `Host` header.** `app_path` builds the stylesheet link and every navigation link from the application's own URL map bound to a fixed literal server name, precisely so that a request whose `Host` cannot be encoded still receives a rendered error page (`app/templating.py:304-330`). A proxy that rewrote `Host` would change no path the application builds, but `url_for`-built redirects and form actions do follow the request's own host, so a deployment behind a rewriting proxy should be verified rather than assumed.

A gateway is therefore not a configuration gap in this product; it is a component whose entire function — routing, TLS termination, authentication, quotas — the product has deliberately left outside its boundary by binding to loopback and serving one operator.

#### 6.3.5.4 External Service Contracts

Two contracts with parties outside the Python process are real, load-bearing and documented below. Neither is a network service.

**The user-agent contract.** Any HTTP client can drive the interface, but the interface assumes four capabilities of it: it submits form bodies (`application/x-www-form-urlencoded` or `multipart/form-data`) parsed into the field names of Section 6.3.3.3; it follows `302` redirects and converts the follow-up to `GET`; it stores one cookie and returns it; and it sends ISO-8601 `YYYY-MM-DD` text for the three date fields — which is what `<input type="date">` submits, the only client-side convenience the pages rely on. Because the forms carry `novalidate`, the client is not trusted to enforce any constraint: every bound, vocabulary and ordering rule is re-checked in `app/validation.py`, so a client that submits anything at all gets the same deterministic answer a browser would.

**The database file contract.** The SQLite file is a genuine integration point — an operator, a backup tool or another process can open it — and its contract is stricter than its file format, because the application depends on schema declarations that SQLite does not enforce by default:

| Contract term | What an outside writer must respect | Reason |
|---|---|---|
| Foreign keys | `PRAGMA foreign_keys = ON` on its own connection | SQLite defaults the pragma off, so without it the `REFERENCES` clauses and `ON DELETE CASCADE` are documentation only |
| Concurrent access | Open with a busy timeout and expect WAL sidecars (`-wal`, `-shm`) beside the file | The application connects with `timeout = BUSY_TIMEOUT_SECONDS` (30 s) and `journal_mode = WAL`; both are per-connection settings it applies itself |
| Project cardinality | At most one `project` row, and its `id` must be `1` | `CHECK (id = 1)` makes a second row a constraint violation, not a convention |
| Status vocabulary | `status` in `('pending', 'in_progress', 'completed')` | Enforced by `CHECK`; the same three values are `TASK_STATUSES`, which the dashboard counts and the filter bar iterate |
| Dates | `TEXT` in `YYYY-MM-DD`, a real calendar day | Enforced by `GLOB` and `IS date(...)` checks; the application compares these strings lexicographically |
| Timestamps | `TEXT` in `YYYY-MM-DD HH:MM:SS`, UTC | The column defaults are `datetime('now')`, and the display filters parse that exact shape |
| Ids | Signed 64-bit integers only | `db.is_sqlite_integer` guards every bind, because an out-of-range bind raises `OverflowError` rather than matching no row |

An outside writer that ignores those terms does not corrupt the format — SQLite will still open the file — but it can produce rows the interface will display oddly, or writes the application then rejects at the constraint. That is the reason the documented recovery path for an unusable or unwanted database is `flask --app app seed-db` rather than repair.


### 6.3.6 Runtime Integration Contracts

#### 6.3.6.1 Environment Variable Contract

Exactly two environment variables are read, both with working defaults, both read once during assembly by `config.config_mapping()`. Nothing is read from the environment again at request time, so a change to either takes effect only on a restarted process.

| Variable | Default when unset | Effect | Read at |
|---|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3` (`config.DEFAULT_DATABASE`) | The SQLite file the whole product reads and writes | `app/config.py:54` |
| `SECRET_KEY` | `dev-only-insecure-secret-key` (`config.DEV_SECRET_KEY`, visibly fake) | The key that signs the flash-message session cookie | `app/config.py:55` |

The `DATABASE` value is resolved once, and the resolution rule is part of the contract: an absolute value is used exactly as given, and a **relative value is joined onto the repository root** — `os.path.dirname(app.root_path)`, not Flask's `instance_path` — then written back into `app.config["DATABASE"]` as an absolute path. Three consequences follow, and each is intentional:

- A relative `DATABASE` means the same file whatever directory the process was started from, which is what makes `flask --app app run`, `init-db` and `seed-db` agree on one file.
- The folder holding the database is created with `os.makedirs(…, exist_ok=True)` before anything opens it, so a fresh checkout needs no preparatory step.
- If the folder cannot be created, or the file cannot be opened or read as SQLite, assembly raises a `click.ClickException` instead of serving — the process reports a one-line `Error: …` naming the setting, the resolved path, the library's reason and the fix, and exits `1`. The bytes of a non-SQLite file are left exactly as they were (verified: a file containing `not a database` is unchanged after the refusal).

`SECRET_KEY` has no format requirement — any string works — because the only thing signed with it is the flash cookie. Changing it between requests invalidates cookies already issued, whose only consequence is that a pending confirmation message is not shown. Nothing else in the system depends on the value.

#### 6.3.6.2 Command-Line Contract

The application has no `app` object at module scope, only the `create_app` factory that `__all__` exports, so `flask --app app` discovers the factory and builds an application per invocation. That discovery is the entry point for every operational action.

| Invocation | Purpose | Output | Exit |
|---|---|---|---|
| `flask --app app run` | Serve the interface on the chosen host and port | Server request log on stderr | Runs until stopped |
| `flask --app app init-db` | Drop and recreate the four tables, no rows | `Initialized the database.` | `0` |
| `flask --app app seed-db` | Rebuild the schema and write the sample dataset | `Seeded 1 project, 5 members, 12 tasks, 8 comments.` | `0` |
| `flask --app app routes` | Print the URL map — twelve rules | One table row per rule and method | `0` |

Three guarantees hold across that set, and each was verified by invocation rather than inferred:

- **Both database commands are idempotent.** A second `init-db` or `seed-db` exits `0` and leaves the same state as the first, because `app/schema.sql` opens with child-first `DROP TABLE IF EXISTS` statements, so executing it is a complete rebuild. `seed-db` therefore replaces the dataset rather than appending to it.
- **Failures are one line and a non-zero status.** A misconfigured `DATABASE` and a missing `seed.py` both produce `Error: …` plus exit `1`, with no traceback. Only a missing top-level `seed` module is translated that way; a failure *inside* `seed.py` keeps its traceback, because answering it with "run this from the repository root" would send the operator to the wrong place (`app/db.py:268-276`; `tests/test_seed.py:651-690`).
- **The commands are registered exactly once.** `db.init_app(app)` adds `init-db` and `seed-db`; adding either a second time in `create_app` would make `flask --app app` itself fail with "Command already registered", which is why the factory deliberately does not (`app/db.py:283-292`; `app/__init__.py:20-22`).

#### 6.3.6.3 Database File Contract at Runtime

The storage boundary is one SQLite file per application, opened through the standard-library `sqlite3` module by `app/db.py` and by nothing else under `app/`. What crosses that boundary is bound-parameter SQL only: no statement text is ever assembled from submitted input, so the file never receives a request-derived fragment it must interpret.

| Runtime behaviour | Specification | Where |
|---|---|---|
| Connection lifetime | One connection per application context, cached on `flask.g`, closed on `teardown_appcontext`; a request that touches no row opens none | `app/db.py:105-134, 162-176, 290` |
| Row addressing | `row_factory = sqlite3.Row`, so services read columns by name and a query's column order cannot matter | `app/db.py:126` |
| Referential integrity | `PRAGMA foreign_keys = ON` on every connection — SQLite's default is off, and this is the only thing that makes `REFERENCES` and `ON DELETE CASCADE` enforce | `app/db.py:128` |
| Concurrency | `PRAGMA journal_mode = WAL`, so a reader works from the last committed snapshot while a writer holds the lock | `app/db.py:132` |
| Lock patience | `sqlite3.connect(…, timeout=BUSY_TIMEOUT_SECONDS)` with `BUSY_TIMEOUT_SECONDS = 30.0`; the value has one home and no duplicate `PRAGMA busy_timeout` | `app/db.py:57-62, 119-125` |
| Start-up bootstrap | `ensure_schema()` probes `sqlite_master` for a table named `task` and applies `app/schema.sql` only when it is absent, so a fresh checkout serves empty screens without `init-db` | `app/db.py:196-218`; `app/__init__.py:168-172` |
| Schema location | Read through `current_app.open_resource("schema.sql")`, so it resolves from the installed package rather than the working directory | `app/db.py:66-67, 188-191` |
| Key binding | Every id is checked with `db.is_sqlite_integer` before it is bound, because an out-of-range bind raises `OverflowError` instead of matching no row | `app/db.py:137-159` |

The file is treated as disposable by design, and the repository states that in `.gitignore`: `instance/`, `*.sqlite3` and the `-wal`, `-shm` and `-journal` sidecars are excluded. An integration that treats the file as system of record is therefore going beyond what the product guarantees — Section 6.1.4.2 records the recovery path, which is a rebuild rather than a restore.

#### 6.3.6.4 Session Cookie Contract

The one cookie the application sets is Flask's session cookie, and its entire purpose is to carry flash text across a redirect.

| Property | Value | Source or measurement |
|---|---|---|
| Name | `session` | Flask default; no `SESSION_COOKIE_NAME` is configured |
| Contents | Exactly one key, `_flashes` — a list of category-and-text pairs | Measured: `session_transaction()` keys are `['_flashes']` |
| Signing | itsdangerous 2.2.0 under `SECRET_KEY`; the payload is signed, not encrypted, so the text is readable and tamper-evident | `requirements.txt`; `app/config.py` |
| Flags | `HttpOnly`, `Path=/`, `SameSite=Lax`; no `Secure`, no `Domain`, no `Max-Age` | Measured `Set-Cookie` on an accepted write |
| Lifetime | Session cookie; cleared as soon as it is consumed, because `get_flashed_messages` pops what it returns | Measured: the render after a flash sends the same cookie already expired |
| Scope of trust | None. It establishes no identity and grants no capability | Section 6.3.3.6 |

The ordering dependency is worth stating because it is the only stateful element in the protocol: the cookie is written on the `302` and read on the request that follows it. A client that does not store cookies still gets every requested page and every write result — it simply never sees the confirmation message, because the message is delivered on the next request.

#### 6.3.6.5 Log Stream Contract

Logging is the standard library's, on `app.logger`, with Flask's own handler and propagation untouched. The factory raises the logger from `NOTSET` to `INFO` only when the caller has set no level, so the `INFO` records below are not discarded at the documented run command.

| Level | Record | Emitted when |
|---|---|---|
| `INFO` | `Taskboard ready; database initialised from the configured DATABASE setting` | Every successful `create_app`, and so every CLI invocation | 
| `DEBUG` | `Serving database at <resolved path>` | Same moment; carries the path only when the level is raised |
| `INFO` | `Applied database schema from <schema path>` | `init-db`, `seed-db`, and a first start against an empty file |
| `INFO` | `Seeded the sample dataset into the database named by the DATABASE setting` | `seed-db` |
| `DEBUG` | `Seeded the sample dataset into <resolved path>` | `seed-db`, at `DEBUG` only |

Two conventions in that set are deliberate and matter to anyone collecting the stream: the `INFO` records carry **no filesystem path**, so they can be shipped to a shared sink without disclosing the host's layout, and the resolved path is available in a paired `DEBUG` record instead. Beyond these records there is no transport, handler, formatter or log-level configuration in the repository, and no metrics or health endpoint exists to scrape — Section 3.4.3 records the resulting observability position.


### 6.3.7 Required Diagrams

#### 6.3.7.1 Diagram Inventory

Each diagram sits in the sub-section whose argument it carries. The inventory is the complete set for this section.

| Figure | Type | What it establishes | Location |
|---|---|---|---|
| Figure 6.3.1 | Flowchart | Integration flow: every boundary crossing, and the absent outbound path | Section 6.3.2.2 |
| Figure 6.3.2 | Flowchart | API architecture: four layers and the four possible outcomes | Section 6.3.3.5 |
| Figure 6.3.3 | Flowchart | Message flow: a synchronous round trip with no queue in the path | Section 6.3.4.2 |
| Figure 6.3.4 | Flowchart | Batch flow: the two CLI commands and their transaction boundary | Section 6.3.4.4 |
| Figure 6.3.5 | Sequence | A read request, including the filter rejection branch | Section 6.3.7.2 |
| Figure 6.3.6 | Sequence | A write with the POST-redirect-GET round trip and the flash cookie | Section 6.3.7.3 |
| Figure 6.3.7 | Sequence | Every refusal path, in the order the checks are made | Section 6.3.7.4 |

#### 6.3.7.2 Sequence: A Read Request

**Figure 6.3.5 — `GET /tasks` with two filters, and the branch a malformed filter takes**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant F as Flask routing
    participant V as tasks.task_list
    participant P as parse_task_filters
    participant S as Domain services
    participant D as SQLite file
    B->>F: GET /tasks with status and deadline query parameters
    F->>V: route matched, method GET allowed
    V->>P: request.args mapping
    P-->>V: typed filter values and an errors map
    alt errors map is not empty
        V-->>B: 400 page inside the shell, naming every offending parameter
    else filters accepted
        V->>V: read today once through reference_day
        V->>S: list_tasks with filters and today
        S->>D: one SELECT with every value bound
        D-->>S: matching rows
        S-->>V: frozen dataclasses, never raw rows
        V->>S: list_members for the filter bar
        V->>S: total_task_count for the result line
        V-->>B: 200 HTML, no cache header, no cookie set
    end
```

The ordering the diagram fixes is that the parser returns before any service is called, and that a rejected filter never reaches the data tier at all.

#### 6.3.7.3 Sequence: A Write and the Redirect Round Trip

**Figure 6.3.6 — A list-origin status change, including the cookie handed across the redirect**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as tasks.task_set_status
    participant P as parse_task_filters
    participant S as tasks service
    participant D as SQLite file
    B->>V: POST /tasks/1/status with status, origin=list and three filter fields
    V->>S: get_task 1 as the existence guard
    S->>D: SELECT by primary key
    D-->>S: the row, or nothing
    S-->>V: task or None
    Note over V: None is a 404 and stops here, before the body is read
    V->>V: is_valid_status on the posted value
    Note over V: a value outside the closed set is a 400 naming status
    V->>P: the carried filter fields, re-validated before any write
    P-->>V: validated filters
    V->>S: set_status with the validated value
    S->>D: one UPDATE, then commit
    D-->>S: committed
    S-->>V: the written row, read back
    V->>V: flash the confirmation text
    V-->>B: 302 with Location rebuilt from the filters, and the signed cookie
    B->>V: GET the Location, carrying the cookie
    V-->>B: 200 with the flash region rendered, and the cookie already cleared
```

The single stateful element in the whole protocol is visible here: the confirmation text travels to the client and back. Everything else — the write, the commit, the redirect target — is decided before the response leaves the process.

#### 6.3.7.4 Sequence: The Refusal Paths

**Figure 6.3.7 — Four refusals and the redirect that keeps a bad read inside the shell**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant F as Flask routing
    participant V as Blueprint view
    participant P as app.validation
    participant S as Domain service
    participant H as Error handlers
    B->>V: POST /tasks with an empty title
    V->>P: parse_task_form
    P-->>V: errors map naming title
    V-->>B: 200 form re-render with every field kept, nothing written
    B->>V: POST /tasks/1/status with a value outside the closed set
    V->>S: get_task 1
    S-->>V: the row exists
    V->>V: is_valid_status returns false
    V->>H: abort 400 with a description naming the parameter
    H-->>B: 400 page inside the shell
    B->>V: GET /tasks/9999
    V->>S: get_task 9999
    S-->>V: None
    V->>H: abort 404
    H-->>B: 404 page inside the shell
    B->>F: GET /tasks/1/status, a read of a write-only action
    F->>H: no GET rule exists for that endpoint
    H-->>B: 302 to the task page the action belongs to
    B->>V: any request that raises an unexpected exception
    V->>H: the exception escapes the view
    H-->>B: 500 page with code, name and standard sentence only
```

Read together, the three sequences are the interface's complete decision tree: a value's origin selects between a corrected form and an error page, an absent row is decided before the payload, a read of a write-only address is redirected rather than refused, and an unexpected failure is reported without disclosing anything of itself.


### 6.3.8 External Dependency Register

#### 6.3.8.1 Runtime Dependencies the Boundary Rests On

The project declares seven runtime distributions, all of them Flask's own closure, and each contributes a specific piece of the integration contract. No distribution is present for a boundary purpose other than those listed — the full open-source inventory, including the seven test-time pins, is Section 3.3.

| Distribution | Version | What it supplies to the integration boundary |
|---|---|---|
| Flask | 3.1.3 | The application object and factory; URL routing and method dispatch; request body parsing into `request.form` and `request.args`; `flash`/`get_flashed_messages` over the session cookie; `errorhandler` registration; `url_for`; the CLI group that discovers `create_app` |
| Werkzeug | 3.1.9 | The WSGI server `flask --app app run` starts; HTTP request parsing; `HTTPException` and `BadRequest` behind every `abort`; static file serving with `ETag`/`Last-Modified` and `304` revalidation; the default `405` page for method mismatches outside the shell |
| Jinja2 | 3.1.6 | Rendering of all fourteen templates, with autoescaping applied to every echoed value — which is what makes the reflected-value paths (rejected forms, error descriptions) safe by construction |
| itsdangerous | 2.2.0 | Signing and verification of the `session` cookie, and therefore the integrity of the flash payload |
| MarkupSafe | 3.0.4 | The escaping machinery beneath Jinja's autoescaping |
| click | 8.5.0 | The `init-db` and `seed-db` commands, and `ClickException` — the type that turns a misconfigured `DATABASE` or a missing `seed.py` into a single `Error: …` line with exit status `1` |
| blinker | 1.9.0 | Imported by Flask at start-up; no signal is defined or received in application code |

#### 6.3.8.2 Platform Prerequisites

| Prerequisite | Requirement | Where it is enforced or observed |
|---|---|---|
| Python interpreter | `>=3.12`, declared in `pyproject.toml` | `requires-python = ">=3.12"`; the code uses `from __future__ import annotations` throughout, and the `X | None` and `dict[str, object]` forms earlier interpreters would reject at runtime in evaluated positions |
| SQLite library | A build with WAL support, supplied by the standard library's `sqlite3` module | `PRAGMA journal_mode = WAL` (`app/db.py:132`), which a build without WAL support would refuse; measured on the development host: Python 3.12.3 with SQLite 3.45.1 |
| Filesystem | A writable location for the database file and its sidecars, on a filesystem that supports SQLite's locking | `os.makedirs(…, exist_ok=True)` at assembly (`app/__init__.py:141`); the `-wal` and `-shm` sidecars the WAL mode creates; `.gitignore` excludes all three |
| Process clock | A correct local date, and a UTC timestamp default in the database | `reference_day()` measures every deadline bucket from one clock reading per request; `datetime('now')` supplies `created_at`/`updated_at`; `seed.py` resolves its day offsets against `date.today()` |
| Terminal | Standard output and the log stream are where an operator learns a command succeeded or a database was refused | The two CLI summary lines and the five log records in Sections 6.3.6.2 and 6.3.6.5 |
| HTTP user agent | A client that submits form bodies, follows `302` and stores one cookie | Section 6.3.5.4; the templates and `app/validation.py` |

#### 6.3.8.3 Deliberate Non-Dependencies

| Absent | Consequence for integration |
|---|---|
| Production WSGI server (gunicorn, waitress, uWSGI, hypercorn) | The only server is Werkzeug's development build. Serving beyond a local operator requires installing and configuring one, and nothing in the repository does or documents that |
| Build system or packaging backend | `pyproject.toml` declares PEP 621 metadata only, with no `[build-system]` table, so the package is imported in place from the checkout rather than installed as an artifact |
| Lockfile beyond the pins | `requirements.txt` and `requirements-dev.txt` carry exact `==` pins with no hashes; reproducibility rests on those pins alone |
| Container, orchestration or CI definition | No `Dockerfile`, compose file, manifest or workflow exists, so no pipeline and no scheduler can invoke the batch commands automatically |
| Reverse proxy, gateway, TLS terminator | Nothing terminates TLS or fronts the listener; the session cookie is therefore not `Secure`, which is consistent with the plain-HTTP loopback posture |
| Secrets manager or credential store | `SECRET_KEY` is the only secret, read from the environment with a deliberately fake default |

#### 6.3.8.4 Compatibility Surface

One forward-compatibility property follows from the above and is easy to miss: **the interface a client depends on is small enough to be stated exhaustively.** Twelve rules, ten endpoints, ten form field names, three query parameters, six status codes and one cookie. Adding a capability means adding a rule and a field, which changes nothing a correct client already sends; changing the meaning of an existing field or path is the only breaking change possible, and it would be visible in `app/validation.py` or in a `@bp.route` decorator — the two places where this document's contract tables would have to be revised.


### 6.3.9 References

- `app/__init__.py` — the `create_app()` factory; the twelve URL rules it mounts through three blueprints; the four error handlers (`400`, `404`, `500`, and the `405` handler that redirects a `GET`/`HEAD` of `tasks.set_status`, `tasks.set_assignee` or `tasks.add_comment` to `tasks.detail`) with `_WRITE_ONLY_TASK_ENDPOINTS` and `_task_id_for_write_action`; `DATABASE` resolution against the repository root and the `makedirs` call; the schema bootstrap inside an application context; the five Jinja globals; the start-up `INFO` and `DEBUG` records; the rule that the two CLI commands are never registered a second time.
- `app/config.py` — `config_mapping()` and its five keys (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING`); `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`; `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`; `resolve_database_path()` and the reason `instance_path` is not the base; establishes that the environment surface is exactly two variables.
- `app/db.py` — `get_db()` and the per-context connection on `flask.g`; `row_factory = sqlite3.Row`; `PRAGMA foreign_keys = ON`; `PRAGMA journal_mode = WAL`; `BUSY_TIMEOUT_SECONDS = 30.0` as the connect timeout; `is_sqlite_integer()`; `ensure_schema()` and its `sqlite_master` probe; `init_db()`; `close_db()` on `teardown_appcontext`; `unusable_database_error()` and the one-line `ClickException`; the `init-db` and `seed-db` commands and `init_app()`.
- `app/validation.py` — the parsers that fix the request contract (`parse_task_form`, `parse_project_form`, `parse_comment_form`, `parse_task_filters`); the sixteen `MSG_*` sentences and `FIELD_LIMITS`; `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`; `parse_iso_date`; `_resolve_member` and `resolve_member_id` with the ASCII-digit and nineteen-significant-digit rule; `is_valid_status`.
- `app/models.py` — `TASK_STATUSES` (`pending`, `in_progress`, `completed`), `STATUS_LABELS`, `DEADLINE_FILTER_LABELS` (`overdue`, `today`, `week`, `none`) that the parsers, filters and dashboard all read rather than restate.
- `app/templating.py` — `app_path()` bound to the fixed literal `_PATH_ONLY_SERVER_NAME`, which lets the shell and error pages render a request whose `Host` cannot be encoded; `reference_day()`; the four filters and two globals registered by `init_app`; `format_deadline` and `status_label` rendering an unrecognised stored value instead of failing.
- `app/schema.sql` — the four tables and four indexes; child-first `DROP TABLE IF EXISTS` statements that make the file idempotent; `CHECK (id = 1)`; the closed status set; the `GLOB` and `IS date(...)` date checks; `email UNIQUE`; the comment `ON DELETE CASCADE`; `datetime('now')` timestamp defaults.
- `app/blueprints/tasks.py` — the nine task endpoints over ten rules; `_FILTER_KEYS`, `_ORIGIN_LIST`, `_STATUS_FIELD`, `_ASSIGNEE_FIELD`, `_MSG_INVALID_STATUS`, `_MSG_INVALID_ASSIGNEE`; `_bad_request`, `_origin`, `_carried_filters`, `_list_url`; the check order in the two quick actions (404, then payload, then carried filters, then the write); the `200` re-render paths; the one service call per view.
- `app/blueprints/project.py` — `GET`/`POST /project` as the single project record's read and write; the rejected-post re-render; the `302` to `url_for("project.view")`.
- `app/blueprints/dashboard.py` — `GET /` and the two service calls it makes; confirms the route reads nothing from the request and returns no error page.
- `app/templates/base.html` — the page shell, the self-served stylesheet link built by `app_path`, the empty `data:` favicon, the absence of any script element, and the server-side navigation mark computed from `request.endpoint`.
- `app/templates/tasks/form.html`, `app/templates/project.html`, `app/templates/tasks/detail.html`, `app/templates/partials/_task_table.html` — the form `method`/`action` pairs with no `enctype` and `novalidate`; the five task fields, four project fields and two comment fields; `maxlength` read from `FIELD_LIMITS`; `<input type="date">` for the three date fields; the hidden `origin` and `filter_*` inputs the quick actions carry.
- `app/templates/partials/_flash.html` — the one-shot confirmation region fed by `get_flashed_messages`, which is what the session cookie exists to carry.
- `app/templates/errors/400.html` — the in-shell error page reading only `error.name`, `error.code` and `error.description`, and the description contract it documents for each `400`.
- `app/templates/dashboard.html`, `app/templates/tasks/list.html` — the context contracts the two read views hand their templates.
- `app/static/css/app.css` — the single stylesheet the page requests, and the absence of any `url()` or `@import` that would reach an external host.
- `seed.py` — `SAMPLE_DATA` (one project, five members, twelve tasks, eight comments), `SCHEMA_PATH`, and `seed_database()`: its own connection, `PRAGMA foreign_keys = ON`, child-first drops, `executescript` of the schema, `executemany` inserts, the read-backs keyed on `email` and task id order, the `RuntimeError` on a count mismatch, the commit-or-rollback of the connection context manager, and the one printed summary line.
- `tests/conftest.py` — the per-test application built on a `tmp_path` database through `create_app(test_config)`, which is the isolated-application seam the factory's no-import-time-work rule makes possible.
- `tests/test_seed.py` — the `init-db` and `seed-db` exit-code and row-count assertions (lines 552-594); the missing-`seed` case at exit `1` with no traceback, and the broken-import case that keeps its exception (lines 651-690).
- `tests/test_config.py` — the unusable-`DATABASE` tests asserting a single `click.ClickException` line and exit `1`, and that a corrupt file's bytes are left untouched (lines 283-305).
- `tests/test_dashboard.py` — the test that a reader proceeds under a writer holding `BEGIN EXCLUSIVE`, which is what WAL buys at the storage boundary (lines 705-757).
- `tests/test_tasks.py`, `tests/test_filters.py` — the request-level assertions on status codes, redirect targets and 404 handling; the only `urllib` import in the repository (`from urllib.parse import parse_qs, urlparse`, `test_tasks.py:39`) is URL parsing, not a client.
- `requirements.txt` — the seven exact runtime pins (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and the per-pin rationale that establishes the boundary's dependencies and the absence of any integration library.
- `requirements-dev.txt` — the seven test-time pins pulled in over `-r requirements.txt`, and the documented `./.venv/bin/python -m pytest` invocation with Flask's own test client.
- `pyproject.toml` — PEP 621 metadata with `requires-python = ">=3.12"` and no `[build-system]`; `version = "0.1.0"` as the only declared version; the pytest and coverage configuration.
- `.gitignore` — `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` sidecar exclusions that define the database file as disposable, plus the `.env` and coverage exclusions.
- `app/` — the single package holding the whole running product, whose children establish that every boundary crossing originates in `db.py`, a blueprint or the CLI.
- `app/blueprints/` — the three HTTP modules; the layer where every inbound request is parsed.
- `app/templates/` — the fourteen templates that fix what a browser actually submits and what it receives.
- `app/services/` — the five domain-service modules beneath the HTTP layer, whose contract keeps SQL and request objects apart.
- `tests/` — the suite that verifies each boundary behaviour cited above.
- `blitzy/documentation/Technical Specifications.md` — the documented operational entry points (`flask --app app run`, `flask --app app init-db`, `flask --app app seed-db`) and the loopback-only deployment posture referenced in Sections 6.3.1.2 and 6.3.5.3.
- Section 1.3 (Scope) — the exclusion of authentication and identity that Section 6.3.3.6 relies on.
- Section 3.3 (Open Source Dependencies) — the full dependency inventory this section's register summarises, including the test-time pins.
- Section 3.4 (Third-Party Services) — the stack-level record of the absent external services, the session cookie's flags and the observability position cited in Sections 6.3.1.1 and 6.3.6.5.
- Section 6.1 (Core Services Architecture) — the in-process component contract and the resilience policy this section extends to the system's edge; Section 6.1.4.2 records the rebuild-based recovery path referenced in Section 6.3.6.3.
- Section 6.2 (Database Design) — the schema and query design beneath the storage boundary documented in Section 6.3.6.3.


## 6.4 Security Architecture

### 6.4.1 Security Posture and Applicability Determination

**Detailed Security Architecture is not applicable for this system.** Taskboard holds no accounts, issues no credentials, enforces no permissions, encrypts nothing and keeps no audit trail. `app/schema.sql` declares four tables and none of them is a user or account table; the twelve URL rules in `app.url_map` contain no sign-in, sign-out, token or consent endpoint; `abort()` is called with `400` and `404` only, and `app/templates/errors/` holds pages for `400`, `404` and `500` and no authentication challenge; and the seven exact pins in `requirements.txt` are Flask and its own runtime closure, containing no password-hashing, token, identity-provider or cryptography library.

The determination is structural rather than unfinished. The repository states the position in its own voice: the product describes itself as "a local, single-project task manager used to exercise the interface" (`app/templates/base.html`), its project form records that the application "holds no credential to forge and is reachable only from loopback" (`app/templates/project.html`), and the delivery record classifies the position as an accepted risk — "Every Taskboard route is public: there is no login, session or authorization layer, so anything that reaches the port can read and modify the board", rated Medium and Low "for the documented loopback-only deployment", with the remediation stated as keeping the bind on `127.0.0.1` and adding authentication before exposing the app (`blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md`).

What stands in its place is a specific, code-level set of controls, each pinned by tests rather than assumed. This section documents both halves with equal weight, because an absence that is recorded cannot be mistaken for an oversight.

#### 6.4.1.1 Standard Security Practices Actually Followed

| Practice | Implementation | Established by |
|---|---|---|
| Output encoding by default | Jinja autoescaping on every `.html` template; no `\|safe` filter, no `Markup(`, no `autoescape=` override anywhere under `app/` | `app/templates/`; `tests/test_comments.py:772-796`, `tests/test_tasks.py:1285`, `tests/test_project.py:638` |
| SQL injection prevention | Every statement is static module-level text with submitted values bound as parameters; only fixed clause fragments are concatenated | `app/services/tasks.py:226-233`; `app/services/members.py:60-63`; `app/services/comments.py:105-107` |
| Structured input validation | Closed-set membership checks, exact-shape date parsing, length bounds 120/200/2000/1000, NUL removal, bounded integer parsing | `app/validation.py:132-188, 260-376` |
| Session integrity | `itsdangerous` HMAC signature over the flash cookie; `HttpOnly` and `SameSite=Lax` set | `app/config.py:53-59`; `requirements.txt` |
| Disclosure control | Error pages render code, name and standard description only; no filesystem path appears in any `INFO` log record | `app/templates/errors/500.html`; `app/__init__.py:41-53` |
| Redirect-target integrity | Every `Location` is built by `url_for` from validated values; no `next` parameter or request-supplied URL exists | `app/blueprints/tasks.py:140-206` |
| Deployment placement | The documented run binds the loopback interface, which is the system's only access boundary | `blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md` (run steps) |
| Secret hygiene | No secret is committed; the one session key ships visibly fake and is overridable from the environment | `app/config.py:29-32, 55`; `.gitignore` |

Denial-of-service hardening beyond those controls does not exist: there is no rate limiter, no request-size cap, no pagination on `GET /tasks` and no concurrency cap, all recorded in Section 6.3.3.8.

#### 6.4.1.2 Trust Boundary, Protected Assets and Threat Model

The system has exactly one trust boundary, and it is the network interface. Everything inside it is trusted absolutely; everything outside it cannot reach the system at all.

| Element | Taskboard's position | Source |
|---|---|---|
| Trust boundary | The loopback interface; a request that arrives there is treated as fully authorized | Documented run steps (`--host 127.0.0.1`) |
| Authenticated subject | None; no request carries or establishes an identity | `app/blueprints/*.py` (no `before_request` hook is registered) |
| Protected assets | The four tables: project text and dates, task text, comment text, and `member` rows holding a name, a job title and an email address | `app/schema.sql:22-82` |
| Adversary in scope | None inside the boundary; the deployment assumption excludes every other actor | Delivery record's accepted risk entry |

Because the boundary is network placement rather than code, the threat model reduces to one sentence: **anything that can reach the port can read and modify every record.** What remains meaningful is therefore narrow and specific — protecting the process from malformed input, protecting the reviewer from injected content, and protecting stored values from being reinterpreted as SQL. That is the security architecture this system actually has, and `app/validation.py`, the template tree and the five service modules are where it lives.

#### 6.4.1.3 Applicability Determination by Enumerated Area

| Security area | Determination | Establishing evidence |
|---|---|---|
| Identity, MFA, password policy | Not applicable — no identity model, no credential column, no password field in any table | `app/schema.sql`; tree-wide keyword sweep over `app/`, `tests/`, `seed.py` |
| RBAC, permissions, resource authorization | Not applicable — no role, scope, ownership or tenancy check on any route; `member.role` is a job title rendered as text | `app/schema.sql:46-52`; `app/services/members.py` (reads only) |
| Session and token handling | Applicable and minimal — one signed cookie carrying flash text only | `app/config.py:53-59`; `app/templates/partials/_flash.html` |
| Audit logging | Not applicable — five log records exist in the whole application, none of them per request or per actor | `app/__init__.py:216-217`; `app/db.py:193, 279-280` |
| Encryption and key management | Partially applicable — one signing key, no encryption at rest or in transit | `app/config.py:29-32`; `requirements.txt` |
| Input validation and output encoding | Applicable and detailed — the substantive security engineering in this codebase | `app/validation.py`; `app/templates/`; `app/services/` |
| Compliance controls | Not applicable beyond safeguarding the one personal-data column the schema holds | `app/schema.sql:50`; `seed.py` (synthetic `example.com` addresses) |

#### 6.4.1.4 Residual Exposure This Section Records

Three exposures survive the controls above. Each is reachable only from inside the loopback boundary, and each is stated here so that no reader infers a defence that does not exist.

- **The signing key has a published fallback.** `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` is committed (`app/config.py:32`), so two instances started without `SECRET_KEY` accept each other's flash cookies. The consequence is message spoofing, not access: the cookie carries no subject and grants no capability.
- **The database file is unencrypted at rest.** Anyone with read access to the host filesystem reads every row directly, which is a property of a file-backed store on a single-operator host rather than a defect in the application. The file, its WAL sidecars and `.env` are excluded from version control by `.gitignore`.
- **No write is attributable.** `created_at` and `updated_at` record when a row changed, and `comment.author_id` records which member a comment was attributed to, but that member is a form field validated for existence only — never tied to a session, because there is no session identity. Section 6.4.3.5 details the resulting audit gap.


### 6.4.2 Authentication Framework

**There is no authentication framework.** No request establishes a subject, no endpoint issues a credential, and the application never returns `401` or `403`: `abort()` is called with `400` and `404` only (`app/blueprints/tasks.py:132, 468, 506`), and `app/templates/errors/` contains pages for `400`, `404` and `500`. The five aspects this section's prompt enumerates are therefore answered as documented absences, each with the evidence that establishes it and with the one mechanism that occupies the same conceptual space.

#### 6.4.2.1 Identity Management

**Not applicable.** No request carries an identity, so there is nothing to manage. There is no account, principal, subject or tenant in the schema, and no module under `app/` imports an authentication library or reads a user from a cookie, header, body or query string.

What exists instead is *attribution without identity*, and the distinction matters to a reader. The `member` table holds five rows seeded from `seed.py`, each with a name, a job title and an email address; those rows are referenced as `task.assignee_id` and `comment.author_id`. They are data that a request names, not subjects that a request proves it is.

| Identity concept | Present | Mechanism, or why not |
|---|---|---|
| Subject per request | No | No `before_request` hook, no `current_user`, no session key other than `_flashes` |
| Account or credential store | No | `app/schema.sql` declares `project`, `member`, `task`, `comment` — nothing else |
| Member records | Yes, as data | Read-only through `app/services/members.py`; no route addresses a member |
| Comment attribution | Self-declared | The form posts `author_id`, validated for existence by `_resolve_member` and by nothing else |
| Operator identity | Outside the process | The OS user who started `flask --app app run`; the application never learns it |

The practical consequence for every downstream control is identical: **authorization has nothing to key on** (Section 6.4.3), and **no write can be attributed** (Section 6.4.3.5). Section 6.4.2.1 of the record also explains why the shipped attribution is honest about itself: `app/validation.py` states plainly that "the application has no accounts, so a comment with nobody attributed to it has no author at all", which is why an author is a required field while an assignee is optional.

#### 6.4.2.2 Multi-Factor Authentication

**Not applicable, and structurally impossible in this release.** Multi-factor authentication composes a primary credential with a second factor; Taskboard has neither. There is no sign-in step to strengthen, no credential to pair a factor with, no enrolment surface, no recovery-code store, no one-time-code generator and no authenticator, hardware-key or SMS integration in the dependency closure. `requirements.txt` pins seven distributions, all of Flask's own runtime closure, and none performs a second-factor function.

The controls that substitute for a factor are all deployment-side and are recorded in Section 6.4.1.1: the loopback bind, the single-operator host assumption, and the OS account that owns the process and the database file. A deployment that needed real authentication would add it at the edge — a reverse proxy providing sign-in and TLS — because a partial identity layer inside the application would have to reach all ten endpoints to be worth anything (Section 6.3.3.7 makes the same argument from the interface side).

#### 6.4.2.3 Session Management

The application has no session in the identity sense, but Flask's client-side session exists and is enabled by the framework. Its entire application-level purpose is to carry a flash message across the POST-redirect-GET cycle, and its measured behaviour is specified below because a reader who mistakes it for an authenticated session would draw the wrong conclusion about the whole architecture.

| Property | Measured value | Source |
|---|---|---|
| Cookie name and payload | `session`; exactly one key, `_flashes` — a list of category-and-text pairs | `app/config.py:53-59`; measured `Set-Cookie` on an accepted write |
| Flags | `HttpOnly`, `Path=/`, `SameSite=Lax`; no `Secure`, no `Domain`, no `Expires`, no `Max-Age` | Measured; `SESSION_COOKIE_HTTPONLY=True`, `SESSION_COOKIE_SAMESITE="Lax"` |
| Lifetime | Browser-session cookie, cleared as soon as it is read, because `get_flashed_messages` pops what it returns | `app/templates/partials/_flash.html`; measured expired re-issue on the following render |
| Server-side store | None — the payload travels in the cookie, signed by `itsdangerous` | `requirements.txt`; `app/config.py` |
| Rotation or regeneration | None; no session is created at a sign-in, because there is no sign-in | No session write exists under `app/` |

Three consequences follow, and each is deliberate. The cookie **establishes no principal**, so a client that presents no cookie still reads and writes everything. Its **lifetime setting is inert**: `PERMANENT_SESSION_LIFETIME` is Flask's default 31 days, but the application never marks a session permanent, so the cookie stays a browser-session artifact with no expiry attribute. And its **confidentiality is not asserted**: the payload is signed rather than encrypted, so the text of a confirmation message is readable by the client — acceptable because the text is the application's own words, never a secret.

The full authentication flow, including the branch at which the framework would have demanded a credential and the branch where the flash cookie is issued instead, is Figure 6.4.1 (Section 6.4.6.2).

#### 6.4.2.4 Token Handling

**No token of any kind is issued, accepted or validated.** There is no bearer token, API key, signed request, JWT, refresh token, OAuth access or consent grant, SAML assertion, mutual-TLS certificate or webhook signature. No route reads an `Authorization` header, and nothing in `app/` imports a JWT, OAuth or crypto library.

The only signed artifact in the system is the flash cookie of Section 6.4.2.3, and its handling is worth stating precisely because it is the one place a key touches data:

| Aspect | Specification | Source |
|---|---|---|
| Signature | `itsdangerous` HMAC over the serialized payload, keyed by `SECRET_KEY` | `requirements.txt` (itsdangerous 2.2.0); `app/config.py:55` |
| Key source | `SECRET_KEY` environment variable, falling back to the visibly fake `DEV_SECRET_KEY` | `app/config.py:29-32, 55` |
| Rotation effect | Cookies already issued fail verification; the only consequence is that a pending confirmation message is not shown | `app/config.py:12-13` |
| Confidentiality | None — the payload is base64 of JSON and readable by the client | Measured payload decode |

Nothing else in the system depends on the key, which is why any non-empty string is a valid value and why the application starts unconfigured.

#### 6.4.2.5 Password Policies

**Not applicable.** No password is collected, stored, verified, reset or hashed anywhere in the system. The schema has no password, hash, salt or credential column; the template tree has no password input; the parsers in `app/validation.py` have no password rule; and no hashing library is present in `requirements.txt`. The tree's only password-shaped string is the word `password` inside prose comments.

A password policy here would have nothing to apply to. The nearest real control over who may use the board is therefore the same one Section 6.4.1.2 records — host access and the OS account owning the database file — and the delivery record states the forward path plainly: accounts and credentials are new scope, not an unfinished part of this release (Section 1.3.2).


### 6.4.3 Authorization System

**There is no authorization system.** Authorization requires a principal, and the system has none, so no access-control decision is made anywhere under `app/`. There is no role, policy, scope, ownership check, row-level filter, decorator or guard. The complete capability model is flat: **any client that can reach the listening port can read every project, task, member and comment record, and can write all of them** through the six write rules `POST /tasks`, `POST /tasks/<id>`, `POST /tasks/<id>/status`, `POST /tasks/<id>/assign`, `POST /tasks/<id>/comments` and `POST /project`.

What the code does enforce, and enforce consistently, is a set of *well-formedness* rules that keep a malformed or hostile request from reaching stored data or changing it wrongly. Those five mechanisms are documented below in the order the prompt enumerates, because they are what a reader will look for when the phrase "authorization system" appears in an index.

#### 6.4.3.1 Role-Based Access Control

**Not applicable.** No role gates any capability. The word `role` appears in this codebase exactly once as a schema column — `member.role`, bounded to 1–80 characters and rendered as text — and it is a job title from the sample data (`Product Owner`, `Frontend Engineer`, `Backend Engineer`, `Designer`, `QA Engineer`), not a permission holder. No query filters by it, no view branches on it, and no template uses it to conditionally render a control.

| Role concept | Present | Consequence |
|---|---|---|
| Role column | Yes, as descriptive data | `app/schema.sql:46-52`; displayed by the member selects and the comment author list |
| Role-to-permission mapping | No | No such table, mapping or constant exists |
| Route or view guarded by role | No | All ten endpoints answer identically for every caller |
| Administrative role | No | No route addresses members; `app/services/members.py` exposes reads only |

A single flat capability set is not an oversight in a system with one operator and one project: the schema admits exactly one project row (`CHECK (id = 1)`), so there is no tenant, owner or visibility boundary for a role to describe (Section 6.3.3.7).

#### 6.4.3.2 Permission Management

**Not applicable.** There is no permission entity, grant, delegation, scope or ACL — and no administration surface through which one could be created. The application's write capabilities are fixed by the route decorators in `app/blueprints/`, and every caller receives all of them:

| Capability | Endpoint | Gate applied |
|---|---|---|
| Create a task | `tasks.create` (`POST /tasks`) | Input validation only |
| Edit a task | `tasks.edit` (`POST /tasks/<id>`) | Existence of the task id, then input validation |
| Change status | `tasks.set_status` | Existence of the task id, then closed-set check on the value |
| Assign or clear assignee | `tasks.set_assignee` | Existence of the task id, then member resolution |
| Comment on a task | `tasks.add_comment` | Existence of the task id, then author and body validation |
| Save the project record | `project.view` (`POST /project`) | Input validation only |

The gates in that column are the whole of the enforcement, and each is a data-integrity check rather than a permission check: it establishes that the row exists and that the submitted value is one the interface could have offered.

#### 6.4.3.3 Resource Authorization

**Not applicable, because no resource has an owner.** Every stored record is global to the single project: `task` has `project_id` and `assignee_id` but no creator or owner column; `comment` has `author_id` (a form-supplied member) but no author-to-session link; `project` is the one row at `id = 1`; `member` is read-only. There is therefore no "may this caller touch this row" question the code could ask, and none is asked.

Two properties of the schema are what make that coherent rather than merely absent:

- **Nothing is partitioned.** `CHECK (id = 1)` on `project` and the absence of any user, tenant or visibility column mean there is no subset of rows a different caller could be entitled to.
- **Nothing is deletable through the application.** No `DELETE FROM` statement and no delete route exists under `app/`, so the sharpest authorization question — who may destroy a record — cannot arise. The schema's `ON DELETE CASCADE` on `comment(task_id)` only tidies comments if a task were removed out of band.

#### 6.4.3.4 Policy Enforcement Points

The system has no policy, but it does have enforcement points, and they are the security-relevant code that exists. Each one fails closed: a value it cannot accept produces a refusal rather than a default or a widened operation.

| Enforcement point | Rule it enforces | Fail-closed behaviour |
|---|---|---|
| `app/validation.py` parsers | Field bounds, date shape, closed status set, member resolution | A rejected submission returns a message map, and the view writes nothing |
| `app/blueprints/tasks.py` quick actions | Closed-set membership for a status or assignee arriving outside a form | `abort(400)` naming the parameter, before any write (§6.4.3.4) |
| `app/services/tasks.py` filter builder | Deadline bucket must be one of the four known predicates | `ValueError` rather than an unfiltered full-table read |
| `app/services/*.py` + `app/db.py` | Every id must fit SQLite's signed 64-bit integer | Unknown row answered as `None` instead of an `OverflowError` at the bind |
| `app/schema.sql` constraints | Project cardinality, status vocabulary, date form, member name/role lengths, comment cascade | A write that violates a constraint raises, and nothing commits |

Two of those deserve the precision a reviewer will want. The filter builder's `ValueError` is deliberate and its comment states why: with no final branch, an unrecognised bucket "would append no clause at all, quietly widening this statement into the unfiltered full-table read" (`app/services/tasks.py:217-224`) — and nothing reachable over HTTP gets that far, because `parse_task_filters` answers `400` first. And `db.is_sqlite_integer` is asked before every key bind because SQLite raises `OverflowError` for an out-of-range integer instead of matching no row, which would turn a missing record into an unhandled exception rather than the `404` the route intends (`app/db.py:137-159`).

The *request-level* enforcement order is the other half of the same story, and it is fixed in the views: for both quick actions the task is read first so an unknown id is a `404` whatever the body says, the posted value is checked against its closed set next, and the carried `filter_*` values are re-validated before the service is called, so a malformed request about where to return cannot leave a row changed (`app/blueprints/tasks.py:446-513`). Authorization flow, drawn from that order, is Figure 6.4.2 (Section 6.4.6.3).

Two request-integrity properties complete the enforcement surface. **No redirect target is ever taken from the request**: `_origin()` reads a navigation hint used only to choose between two targets the code names, both built with `url_for`, which is why the module has no `next` parameter and no open-redirect surface (`app/blueprints/tasks.py:140-206`). And **CSRF verification is absent**: no form carries a token and no `before_request` hook verifies one, on the recorded grounds that "the application holds no credential to forge and is reachable only from loopback" (`app/templates/project.html`). A cross-site form post to a write endpoint would therefore be accepted — with the mitigating fact that there is no privilege for it to escalate, since every caller already holds every capability.

#### 6.4.3.5 Audit Logging

**Not applicable as an audit trail.** The application writes five log records in total, and none of them describes a request, an actor, a route, a duration or a changed row.

| Level | Record | Relation to audit |
|---|---|---|
| `INFO` | Taskboard ready; database initialised from the configured `DATABASE` setting | Start-up event; no path, no actor |
| `DEBUG` | Serving database at `<resolved path>` | Same moment; path available only at `DEBUG` |
| `INFO` | Applied database schema from `<schema resource path>` | DDL application; no actor |
| `INFO` | Seeded the sample dataset into the database named by the `DATABASE` setting | `seed-db` completion |
| `DEBUG` | Seeded the sample dataset into `<resolved path>` | `seed-db`, path at `DEBUG` only |

Four properties of that set define the gap, and a reader planning to rely on this data should read them as limits rather than as caveats. There is **no write log**: an accepted task, comment, status or assignment write produces no record at all. There is **no actor**: nothing distinguishes two clients, so a record could not name one even if it existed. There is **no before/after state**: the schema keeps `created_at` and `updated_at` on `project` and `task` and `created_at` on `comment`, which establish that a row changed and when, never what it held. And there is **no retention, transport or tamper protection**: logging is the standard library's through Flask's own handler on `app.logger`, with no formatter, sink, rotation or append-only store.

The single deliberate logging control is disclosure, not accountability: every `INFO` record is **path-free by design** so the stream can be shipped off the host without carrying the filesystem layout, and the resolved path is emitted only in the paired `DEBUG` record (`app/__init__.py:41-53`; `app/db.py:66-67`). An operator who needs an audit trail would have to add a component that records the actor, the action and the before-state; nothing in the tree is a stub for one.


### 6.4.4 Data Protection

Data protection in Taskboard is minimal and its limits are measurable. One cryptographic primitive is used — an HMAC signature over the flash cookie — and it provides integrity, not confidentiality. Nothing is encrypted at rest, nothing is encrypted in transit, nothing is masked, and no key-management facility exists. The controls that do protect data are the ones Section 6.4.1.1 lists: escaping, parameter binding, validation, disclosure control and deployment placement. Each aspect below states exactly what holds and what does not.

#### 6.4.4.1 Encryption Standards

| Data state | Protection | Evidence |
|---|---|---|
| At rest — the SQLite file | None. Stored as a plain SQLite database; schema, text and dates readable by any process that can read the file | `app/db.py`; `app/schema.sql`; no encryption pragma or extension |
| At rest — backups and sidecars | None. `-wal` and `-shm` sidecars hold the same plaintext; nothing copies or encrypts them | `app/db.py:127-132`; `.gitignore` |
| In transit — HTTP | None. Plain HTTP on the loopback interface; no TLS context, no `SESSION_COOKIE_SECURE`, no HSTS | Measured headers; no `ssl_context` anywhere under `app/` |
| In transit — cookie | Signature only. `itsdangerous` HMAC under `SECRET_KEY` makes the payload tamper-evident, but base64 rather than ciphertext, so its text is readable | `requirements.txt`; measured payload |
| Field level | None. No column is hashed, tokenized or encrypted; `member.email` is stored verbatim | `app/schema.sql:50`; `app/services/members.py` |

No cryptographic algorithm is selected, configured or called by the application's own code. The one primitive in play is supplied by `itsdangerous` 2.2.0 as a Flask dependency, and the application contributes only the key. There is consequently no cipher-suite choice, no key derivation, no nonce or IV handling and no protocol version for this specification to fix.

#### 6.4.4.2 Key Management

One secret exists, and its whole lifecycle fits in a row.

| Aspect | Specification | Source |
|---|---|---|
| Secret | `SECRET_KEY` — signs the flash cookie and nothing else | `app/config.py:53-59` |
| Source and default | Read from the environment; when unset or empty, the visibly fake `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` is used | `app/config.py:29-32, 55` |
| Generation, storage, rotation | None provided. Any non-empty string is valid; no generator, store, `kid`, version or rotation procedure exists | `app/config.py:12-13` |
| Test-key handling | The suite sets its own fixed key so flash assertions are deterministic and no development fallback is exercised | `tests/conftest.py:31-34` |
| Blast radius of compromise | Forgery of a flash message; no data access, because the cookie carries no subject or capability | `app/templates/partials/_flash.html` |

Two consequences an operator needs. Because the fallback is public, **two instances started without `SECRET_KEY` accept each other's flash cookies**, and a fabricated confirmation message is the entire impact. And because nothing else depends on the key, rotating it invalidates outstanding cookies with no other effect — a pending confirmation simply is not shown.

The *database* has no key at all: it is protected by filesystem permissions alone. Measured on this checkout, the file is created with `0644` under the process's `umask`, so any local account able to traverse the containing directory can read every row. A deployment that needs confidentiality at rest requires whole-disk or volume encryption at the host layer; nothing inside `app/` provides it.

#### 6.4.4.3 Data Masking Rules

**There is no masking, redaction or truncation of stored data.** Every value a page displays is the stored value in full: task titles and descriptions, comment bodies, the project name and description, member names, job titles and emails. Any client that can reach the port sees all of it.

The masking that does exist is *disclosure control over the application's own internals*, and it is enforced in four places.

| Surface | What is withheld | Source |
|---|---|---|
| 500 page | The exception message, `repr`, `args` and traceback; only `error.name`, `error.code` and Werkzeug's standard description are rendered | `app/templates/errors/500.html` |
| Log records at `INFO` | Every filesystem path; the resolved database path appears only at `DEBUG` | `app/__init__.py:41-53`; `app/db.py:66-67` |
| URL building for the shell and error pages | The request's `Host` header, which `app_path` never reads — the URL map is bound to the fixed literal `localhost` | `app/templating.py:91-95` |
| Rendered messages | Any HTML a message contains; flash text, field errors and echoed submitted values are autoescaped | `app/templates/partials/_flash.html`, `_field_errors.html` |

Personal data is limited to one column. `member.email` is the only field of that character in the schema, and its values are synthetic addresses on the reserved `example.com` domain supplied by `seed.py`, so no real personal data is present in the repository or in a seeded database.

#### 6.4.4.4 Secure Communication

The system communicates in cleartext, by design, over one interface.

| Property | State | Evidence |
|---|---|---|
| Transport | Plain HTTP/1.1 from Werkzeug's development server; no TLS listener, certificate, redirect or `ssl_context` | `requirements.txt`; documented run command |
| Reachability | Loopback only in the documented deployment; nothing in the repository binds another interface | `blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md` |
| Cookie transmission | `HttpOnly` and `SameSite=Lax`, no `Secure` — consistent with plain HTTP, and a network-exposed deployment would carry it in clear | `app/config.py:56-57`; measured `Set-Cookie` |
| Response headers | No CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` or HSTS; no CORS header; no cache header on rendered pages | Measured on every route (Section 6.3.3.1 records the same posture) |
| Outbound traffic | None of any kind; the process opens no outbound connection | Section 6.3.1 |

Two of those absences compound, and stating the pair is more useful than either alone. With **no CSP and no `X-Content-Type-Options`**, the browser is given no defence-in-depth instruction; the actual defence against injected content is Jinja autoescaping, which is why the escaping tests matter as much as they do. With **no HSTS and no `Secure` flag**, any future TLS deployment must add both at the same time as the proxy that terminates TLS, since the application will not supply them.

#### 6.4.4.5 Compliance Controls

**No compliance framework is implemented, and none is claimed.** There is no consent capture, data-subject export or erasure path, no retention or deletion schedule, no access review, no encryption control, no audit trail, no backup or restore procedure and no logging retention to satisfy an evidence request. Section 1.3.2 records the same position from the scope side.

Against the frameworks a reviewer is most likely to ask about, the position is specific:

| Requirement class | Status | Basis |
|---|---|---|
| Access accountability (who did what) | Not met | No actor is recorded anywhere; Section 6.4.3.5 |
| Confidentiality at rest and in transit | Not met | Plaintext file, cleartext HTTP; Section 6.4.4.1 |
| Least privilege | Not met | Flat capability set; every caller holds every write |
| Data minimisation and erasure | Partly met | Four tables, one personal-data column, synthetic values; no erasure path, only `seed-db`'s full rebuild |
| Change traceability | Not met | No version endpoint, no build id in any response; `pyproject.toml`'s `0.1.0` is not exposed |

What the design does supply is a bounded processing scope that makes several obligations easy to satisfy operationally: the board holds one project, four tables and synthetic sample data; the database file and `.env` are excluded from version control by `.gitignore`; and the process runs as one OS user on one host. That is genuine, but it is a property of the product's purpose — a local tool for one reviewer — rather than a control set. Any deployment subject to a real compliance obligation would need to add the missing controls, and the delivery record's forward path says so explicitly: accounts, CSRF tokens, a production WSGI server and monitoring are new scope rather than unfinished work (Section 1.3.2).


### 6.4.5 Security Control Matrix and Compliance Requirements

This sub-section is the consolidated view a reviewer or auditor needs: which controls exist, which threat each one addresses, how each is verified, and where a requirement has no control behind it. It repeats no argument from Sections 6.4.1 to 6.4.4, and it is the authoritative matrix for the section.

#### 6.4.5.1 Control Matrix

Six controls carry all the protection the system has. Each is code-level, each is verified by an executable test or a measured response, and each is scoped to what it actually defends.

| Control | Threat addressed | Implementation | Verified by |
|---|---|---|---|
| Output encoding | Stored and reflected cross-site scripting | Jinja autoescaping on every `.html` template; no `\|safe`, `Markup(` or `autoescape=` override | `tests/test_comments.py:772`, `tests/test_tasks.py:1285`, `tests/test_project.py:638` |
| Parameter binding | SQL injection | Every statement static, every submitted value bound | Statement inventory in `app/services/`; no assembled SQL exists |
| Input validation | Malformed or hostile field values reaching storage | Bounds, closed sets, exact date shape, bounded integer parsing, NUL removal | Parser tests across `tests/test_tasks.py`, `test_project.py`, `test_comments.py`, `test_filters.py` |
| Identifier range guard | Unhandled exception from an unrepresentable key | `db.is_sqlite_integer` before every key bind; unknown id answers as absent | `tests/test_tasks.py:1712`, `tests/test_comments.py:681` |
| Redirect integrity | Open redirect, header injection | `Location` always built by `url_for` from validated values; `origin` selects between two code-named targets | `app/blueprints/tasks.py:140-206`; redirect-target assertions in `tests/test_tasks.py` |
| Disclosure control | Internal-path and traceback leakage | 500 page renders code, name and standard description only; `INFO` records path-free | `app/templates/errors/500.html`; `tests/test_config.py:225-250` |

#### 6.4.5.2 Security Policy Summary

| Policy | Rule in force | Enforced where |
|---|---|---|
| Access | Every route is public to any client that reaches the port | Absence of any guard in `app/blueprints/` |
| Deployment | Loopback bind only; anything wider invalidates the security position | Documented run steps |
| Secrets | No secret committed; `SECRET_KEY` supplied by environment in any real use | `app/config.py`; `.gitignore` |
| Data at rest | Unencrypted file protected by filesystem permissions | `app/db.py`; measured `0644` |
| Transport | Cleartext HTTP; TLS is an edge concern the application does not provide | Measured headers |
| Retention | None; the dataset is rebuilt by `seed-db`, which replaces every row | `app/schema.sql` (child-first drops) |
| Failure disclosure | Code, name and standard sentence only; never an exception, path or traceback | `app/templates/errors/` |

#### 6.4.5.3 Coverage by Attack Class

| Attack class | Covered | Residual position |
|---|---|---|
| Cross-site scripting | Yes | Escaping is the only layer; no CSP exists as a second line |
| SQL injection | Yes | No dynamic SQL exists to inject into |
| Open redirect and header injection | Yes | No request-supplied URL or header value is ever used |
| Forced browsing and privilege escalation | Not applicable | There is no privilege to escalate and no hidden capability |
| Cross-site request forgery | No | No token and no `Origin`/`Referer` check; accepted because no credential exists to ride on |
| Session hijacking | Not applicable | The cookie establishes no identity, so its theft grants nothing |
| Brute force and credential stuffing | Not applicable | No credential exists to guess |
| Denial of service and resource exhaustion | No | No limiter, no request-size cap, no pagination on `GET /tasks` |
| Local file disclosure through the application | Yes | The only file read is `app/schema.sql` through a fixed constant; assets come from Flask's static handler |
| Information disclosure in errors and logs | Yes | Section 6.4.4.3 records the four surfaces |
| Insider or host-level access | No | Anyone with the file or the host reads everything; a filesystem control, not an application one |

#### 6.4.5.4 Compliance Requirements and Evidence Gaps

| Requirement | Status | Evidence available today | Gap if a framework applied |
|---|---|---|---|
| Documented access-control policy | Met, as a documented absence | Section 6.4.1 and the delivery record's accepted-risk entry | Nothing to attest beyond "placed on loopback" |
| Authentication before write access | Not met | None | Every write is open to any reachable client |
| Encryption in transit and at rest | Not met | None | Plaintext file, cleartext HTTP |
| Audit trail of changes | Not met | `created_at`/`updated_at` and `comment.author_id` only | No actor, no before-state, no deletion history |
| Change and build traceability | Not met | `pyproject.toml` `version = "0.1.0"`, not exposed at runtime | No response carries a build identifier |
| Recovery of lost data | Not met as restore | `seed-db` rebuild and per-write commits | No backup; recovery point is the last rebuild |
| Dependency provenance | Partly met | Seven exact runtime pins and seven exact test-time pins | No hashes, no lockfile, no vulnerability scan |

The matrix is the section's summary judgement: the controls that exist are real, tested and sufficient **for a loopback-bound single-operator tool holding synthetic data**, and every row marked "not met" is a control the product deliberately leaves to the deployment edge rather than an implementation oversight.


### 6.4.6 Required Diagrams

Three diagrams carry this section's argument visually: the authentication flow (which shows where no identity step exists), the authorization flow (which shows the decision path the code does take), and the security zones (which show that access control is placement rather than code). Each is drawn from the code and measurements cited in the sub-sections above.

#### 6.4.6.1 Diagram Inventory

| Figure | Type | What it establishes | Detailed in |
|---|---|---|---|
| Figure 6.4.1 | Flowchart | Authentication flow: no credential is sought; the session cookie carries flash text only | Section 6.4.6.2 |
| Figure 6.4.2 | Flowchart | Authorization flow: the five enforcement points and the absent permission check | Section 6.4.6.3 |
| Figure 6.4.3 | Flowchart | Security zones: the loopback interface is the only boundary, and the routable zone is empty | Section 6.4.6.4 |

#### 6.4.6.2 Authentication Flow

**Figure 6.4.1 — Request arrival, the framework's session handling, and the two outcomes it can produce**

```mermaid
flowchart TD
    subgraph Arrival["Request arrival: no identity step exists"]
        ReqNode["HTTP request reaches the sole listener"]
        IdentityNode{"Does the application seek a credential?"}
        NoIdentityNode["No: no cookie, header, query value or body field is read for a subject"]
    end
    subgraph SessionPath["Framework session handling"]
        SessionNode["Flask loads the signed session cookie, if one was presented"]
        VerifyNode{"Signature verifies under SECRET_KEY?"}
        PayloadNode["Payload read: the flash list only, with no subject and no capability"]
        EmptyNode["No trusted payload: the session is treated as empty"]
    end
    subgraph Outcomes["Effect on the request that follows"]
        ProceedNode["Every route proceeds identically for every caller"]
        FlashNode["A pending flash message is rendered once, then the cookie is cleared"]
    end
    ReqNode --> IdentityNode
    IdentityNode -->|"no such step exists"| NoIdentityNode
    NoIdentityNode --> SessionNode
    SessionNode --> VerifyNode
    VerifyNode -->|"yes"| PayloadNode
    VerifyNode -->|"no"| EmptyNode
    PayloadNode --> FlashNode
    EmptyNode --> ProceedNode
    FlashNode --> ProceedNode
```

The diagram's point is the shape of the second decision: the only verified artifact in the system produces a confirmation message, never an identity. A client that presents no cookie enters the same `ProceedNode` the cookie-bearing client reaches.

#### 6.4.6.3 Authorization Flow

**Figure 6.4.2 — The enforcement path a request actually takes, and the permission check that has no node**

```mermaid
flowchart TD
    RouteNode["Request matched to a URL rule and its method"]
    KindNode{"Read rule or write rule?"}
    ReadNode["Read view: parse the query string and call services"]
    ExistsNode{"The task id names a stored row?"}
    NotFoundNode["404 inside the shell, before the body is read"]
    SetNode{"Posted value inside its closed set?"}
    BadNode["400 naming the parameter, raised before any write"]
    CarriedNode{"Carried filter values valid?"}
    ParseNode{"Parser returned field errors?"}
    RerenderNode["200 re-render with submitted values, nothing written"]
    ServiceNode["One service call: bound-parameter statement, commit, read back"]
    RedirectNode["302 to a url_for target built from validated values"]
    AbsentNode["Absent from every step: no role, permission, ownership or tenant check"]
    RouteNode --> KindNode
    KindNode -->|"read"| ReadNode
    KindNode -->|"write"| ExistsNode
    ExistsNode -->|"no"| NotFoundNode
    ExistsNode -->|"yes"| SetNode
    SetNode -->|"no"| BadNode
    SetNode -->|"yes"| CarriedNode
    CarriedNode -->|"no"| BadNode
    CarriedNode -->|"yes"| ParseNode
    ParseNode -->|"yes"| RerenderNode
    ParseNode -->|"no"| ServiceNode
    ServiceNode --> RedirectNode
    ReadNode -.-> AbsentNode
    ServiceNode -.-> AbsentNode
```

Read top to bottom, the flow is a well-formedness pipeline: existence, then vocabulary, then carried validity, then field rules, then the write. What is missing is the step every authorization architecture would place before `ServiceNode`, which is why the decision node is labelled as an absence rather than drawn as a passing gate.

#### 6.4.6.4 Security Zones

**Figure 6.4.3 — Four zones, one boundary, and the zone the documented deployment leaves empty**

```mermaid
flowchart LR
    subgraph ClientZone["Zone 0: the client — unauthenticated"]
        BrowserNode["Browser or HTTP client: holds at most a flash cookie"]
    end
    subgraph BoundaryZone["Zone 1: the loopback interface — the only trust boundary"]
        BoundaryNode["No credential crosses here; network placement is the access control"]
    end
    subgraph ProcessZone["Zone 2: the Flask process — trusted absolutely"]
        ListenerNode["Werkzeug listener on 127.0.0.1"]
        ValidationNode["Validation, escaping and parameter binding: the in-boundary controls"]
        LogNode["app.logger: five records, none naming an actor"]
    end
    subgraph HostZone["Zone 3: the host — filesystem access is full access"]
        EnvNode["Environment: DATABASE and SECRET_KEY"]
        FileNode[("SQLite file: plaintext schema and rows")]
    end
    subgraph AbsentZone["Zone 4: any routable client — empty by design"]
        RemoteNode["Binding beyond loopback would expose every read and write, with no defence in code"]
    end
    BrowserNode -->|"plain HTTP request"| BoundaryNode
    BoundaryNode --> ListenerNode
    ListenerNode --> ValidationNode
    ValidationNode -->|"bound-parameter SQL"| FileNode
    ListenerNode --> LogNode
    EnvNode -->|"read once at assembly"| ListenerNode
    RemoteNode -.->|"no path exists today"| BoundaryNode
```

The zones are what make the section's verdict operational. Inside Zone 2 the controls of Sections 6.4.1 to 6.4.4 apply in full; across Zone 1 nothing is checked because nothing can be; and Zone 3 shows why the database file's protection is a host-permissions question rather than an application one. Zone 4 is deliberately empty: no configuration in the repository admits a client there.


### 6.4.7 References

- `app/config.py` — the five-key default mapping (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_HTTPONLY = True`, `TESTING`); `DEV_SECRET_KEY = "dev-only-insecure-secret-key"` as the deliberately fake fallback; `resolve_database_path()`; establishes that the secret surface is exactly one environment variable.
- `app/__init__.py` — `create_app()` and the four error handlers (`400`, `404`, `500` with no traceback, `405` redirecting a read of a write-only action); the start-up `INFO` record that carries no path and the paired `DEBUG` record that does; confirms that no `before_request` guard, `ProxyFix` or TLS context is registered.
- `app/db.py` — the only `sqlite3.connect` call site; `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `BUSY_TIMEOUT_SECONDS = 30.0`; `is_sqlite_integer()` as the pre-bind range guard; `unusable_database_error()`; the schema application through `current_app.open_resource(SCHEMA_FILENAME)` with a fixed constant.
- `app/schema.sql` — the four tables and the absence of any account, credential or permission table; `CHECK (id = 1)` on `project`; `member.name`/`member.role` bounds and `email UNIQUE`; the closed status set; the `GLOB`/`IS date(...)` date checks; `ON DELETE CASCADE` on `comment(task_id)`.
- `app/validation.py` — the parsers and messages; `FIELD_LIMITS` (120/200/2000/1000); `parse_iso_date`'s exact ten-character shape; `_trim`'s NUL removal; `_resolve_member` and `resolve_member_id` accepting only ASCII digit runs of at most nineteen significant digits; `is_valid_status`; the statement that the application has no accounts.
- `app/templating.py` — `app_path()` bound to the fixed literal `_PATH_ONLY_SERVER_NAME = "localhost"`, which keeps the request's `Host` header out of URL building; `reference_day()`; the four filters and two globals registered by `init_app`.
- `app/blueprints/tasks.py` — the nine task endpoints; `_bad_request`, `_origin`, `_carried_filters`, `_list_url`, `_redirect_after_quick_action`; the guard order in the two quick actions (existence, then closed set, then carried filters, then write); `abort(400)`/`abort(404)` as the only abort codes; the absence of any `next` parameter or request-supplied redirect target.
- `app/blueprints/project.py`, `app/blueprints/dashboard.py` — the two remaining views, which confirm that no route performs an ownership or role test and that `GET /` reads nothing from the request.
- `app/services/tasks.py` — parameter binding throughout; the fail-closed `ValueError` for an unrecognised deadline bucket; the `is_sqlite_integer` guard in `get_task`; the static `_TASK_SELECT` projection with fixed clause fragments only.
- `app/services/members.py` — read-only access, `get_member()` returning `None` for an absent or out-of-range id; establishes that `member.role` is data, never consulted.
- `app/services/comments.py` — the insert path with bound parameters and the existence check before the write.
- `app/templates/base.html` — the page shell; the product's self-description as a local, single-project tool; the self-served stylesheet link and empty `data:` icon; no `<script>` element, inline style or event-handler attribute.
- `app/templates/project.html` — the statement that the form "carries no anti-forgery token: the application holds no credential to forge and is reachable only from loopback", and that every rendered value is autoescaped.
- `app/templates/errors/500.html` — the disclosure contract: only `error.name`, `error.code` and `error.description` are rendered, never the exception, its `args`, a path or a traceback.
- `app/templates/partials/_flash.html` — the one-shot confirmation region that the session cookie exists to carry, rendered with autoescaping and popped on read.
- `app/templates/partials/_field_errors.html` — the autoescaping field-error and summary macros.
- `app/templates/` — the fourteen-template tree with no `\|safe`, no `Markup(` and no `autoescape=` override, which is the output-encoding control.
- `app/blueprints/` — the three HTTP modules; establishes that no guard decorator or hook exists.
- `app/services/` — the five service modules; establishes that every statement is static text with bound values.
- `requirements.txt` — the seven exact runtime pins (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and their per-pin rationale; establishes the absence of any identity, token, crypto or CSRF library and that `itsdangerous` signs the session cookie.
- `requirements-dev.txt` — the seven test-time pins pulled in over `-r requirements.txt`.
- `tests/test_config.py` — the assertion that the mapping holds exactly the five keys with `SESSION_COOKIE_SAMESITE = "Lax"` and `SESSION_COOKIE_HTTPONLY = True`; the start-up-record tests asserting no `INFO` record names the resolved database path.
- `tests/conftest.py` — the fixed `TEST_SECRET_KEY` and the per-test `tmp_path` database that keeps the suite off `instance/taskboard.sqlite3`.
- `tests/test_comments.py` — the escaping test at line 772 storing `<script>alert(1)</script>` and asserting the escaped form is rendered.
- `tests/test_tasks.py` — `test_a_task_title_is_escaped_when_rendered` (line 1285); the unknown-id and out-of-range-id `404` tests (lines 1672, 1712); the invalid-status and invalid-assignee `400` tests (lines 1991, 2121, 2161).
- `tests/test_project.py` — `test_description_with_markup_is_stored_verbatim_and_rendered_escaped` (line 638).
- `seed.py` — the sample dataset with synthetic `example.com` addresses, and the batched inserts in one transaction.
- `pyproject.toml` — `version = "0.1.0"` as the only declared version and the exact-pin dependency policy.
- `.gitignore` — the exclusions that keep `instance/`, `*.sqlite3` with its `-wal`/`-shm`/`-journal` sidecars, `.env` and `.env.*` out of version control.
- `blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md` — the loopback run steps (`--host 127.0.0.1`) and the accepted-risk entry stating that every route is public, rated Low for the documented loopback-only deployment, with authentication required before exposure.
- `blitzy/documentation/Technical Specifications.md` — the document holding the sections cross-referenced below.
- Section 1.3 (Scope) and 1.3.2 (Out-of-Scope) — the recorded exclusions of accounts, sign-in, authorization and CSRF tokens, and the statement that each is new scope rather than unfinished work.
- Section 5.4.4 (Authentication and Authorization Framework) — the cross-cutting statement of the same absence, including the measured cookie flags and the loopback-only posture this section details.
- Section 6.3.3.1 (Protocol Specification) — the measured header security posture (no CSP, no `X-Content-Type-Options`/`X-Frame-Options`/HSTS, no `Secure` cookie attribute) that Section 6.4.4.4 restates.
- Section 6.3.3.7 (Authorization Framework) and 6.3.3.8 (Rate Limiting Strategy) — the flat capability model, the absence of a data partition, and the absence of any limiter or throttle.
- Section 6.3.6.4 (Session Cookie Contract) — the cookie's name, payload, signing, flags, lifetime and scope of trust, which Section 6.4.2.3 specifies in security terms.


## 6.5 Monitoring and Observability

### 6.5.1 Applicability Verdict and Monitoring Posture

> **Detailed Monitoring Architecture is not applicable for this system.**

Taskboard is one Flask 3.1.3 process serving one SQLite file to the single operator who started it. There is no second process, no remote peer, no message broker and no shared datastore, so there is no fleet to observe, no call graph to trace and no consumer whose latency an alert would protect. The absence is structural, not unfinished: `requirements.txt` pins exactly Flask's own runtime closure (Flask, Werkzeug, Jinja2, itsdangerous, MarkupSafe, click, blinker) and contains no metrics client, no tracing SDK and no logging library; `app/config.py` declares five keys (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and no logging, sampling or exporter setting; and the application's twelve URL rules — `/`, `/tasks` (GET, POST), `/tasks/new`, `/tasks/<int:task_id>` (GET, POST), `/tasks/<int:task_id>/edit`, `/tasks/<int:task_id>/status`, `/tasks/<int:task_id>/assign`, `/tasks/<int:task_id>/comments`, `/project` and `/static/<path:filename>` — contain no health, readiness or metrics endpoint.

The design position is stated in the product itself. The 500 template's own comment records what the page deliberately omits — "no retry control, no form, no error id and no log excerpt: a retry would resend the request that just failed, and the rest is monitoring this tool does not have" (`app/templates/errors/500.html:18-19`). This section therefore documents the substitutes that exist, defines the metrics and thresholds an operator can actually use, and marks every prescription that has no counterpart in the code as such.

#### 6.5.1.1 Monitoring Posture: Observed by Use

Because nothing is instrumented, the application is observed the way a shell tool is observed: by reading what it writes to the terminal, by the HTTP status it returns, and by the numbers on its own dashboard. The table below is the complete set of practices this section treats as the monitoring regime for the documented deployment — none requires a new component, and each is produced by the code as it stands.

| Practice | Signal it reads | Where the signal comes from | What it establishes |
|---|---|---|---|
| Read the process's stderr stream | Five INFO/DEBUG records, Werkzeug's access lines, the ERROR record of an unhandled failure | Flask's default `StreamHandler` on `app.logger`; Werkzeug's development server | Start-up success, per-request method/path/status, and any failure that reached the 500 handler |
| Read the HTTP status returned | 200, 302, 400, 404, 500 (and Werkzeug's default 405 for an unrelated method mismatch) | `app/__init__.py:182-214`; `app/blueprints/tasks.py` abort sites | Whether the request was satisfied, redirected, rejected, or failed unexpectedly |
| Read the dashboard's four counts | Total, completed, pending, in progress | `app/services/metrics.py:65-117` rendered by `app/templates/dashboard.html:60-63` | The size and state distribution of the work queue at the moment of the read |
| Read the CLI's output and exit status | `Initialized the database.`, `Seeded 1 project, 5 members, 12 tasks, 8 comments.`, or a one-line `Error: …` | `app/db.py:254`, `:278-280`, `:244-246` | Whether a rebuild or a seed run succeeded, and whether `DATABASE` is usable at all |
| Inspect the SQLite file | Row counts, `created_at`/`updated_at` values, page count and file size | `app/schema.sql`; the file named by `DATABASE` | Ground truth for anything the interface does not report, including when the last write happened |

The regime has one property worth stating plainly: it is **pull-based and human-timed**. Every reading above is taken when the operator looks; nothing pushes a notification, and nothing retains a reading after it has scrolled out of the terminal or been replaced on screen. A monitoring architecture — metrics collection, aggregation, tracing, alerting, dashboards with history — would have to be added as a new cross-cutting component, and Section 6.5.6.2 marks exactly where in the request path such a component would attach.

#### 6.5.1.2 Boundary With the Cross-Cutting View

Section 5.4.1 records the capability/gap matrix of this system at the cross-cutting level and Section 5.4.2 the logging and tracing strategy; Section 6.1.3 covered scalability and capacity bounds. This section does not restate those tables. It converts them into the operating artifacts a specification needs: metric definitions with their computation (Section 6.5.4.1), an alert threshold matrix with the origin of each threshold (Section 6.5.4.2), service-level requirements and their status (Section 6.5.4.3), and the incident-response procedures those signals feed (Section 6.5.5). Where a prescription below has no implementation in the repository, the text says so in place rather than implying a component exists.

### 6.5.2 Monitoring Infrastructure

#### 6.5.2.1 Metrics Collection

No collector exists. Nothing in the tree increments a counter, samples a histogram, or opens a socket to an exporter: a text search over every `.py`, `.html`, `.css`, `.sql`, `.toml` and `.txt` file finds no `prometheus_client`, `statsd`, `opentelemetry`, `datadog`, `newrelic` or `sentry_sdk` import, and the twelve URL rules expose no scrape path. Every quantitative fact the system can report is computed on demand and rendered as HTML or printed as text, so no time series exists to aggregate and no rate can be derived from the system itself.

| Reading | Computed by | Freshness | Machine-readable |
|---|---|---|---|
| Total, completed, pending, in-progress task counts | `app.services.metrics.dashboard_metrics()` — one `SELECT status, COUNT(*) … GROUP BY status` plus one `COUNT(*)`, both inside one `BEGIN DEFERRED` transaction | Recomputed on every `GET /`; describes the state at render time | No — HTML text inside four `.metric` cards |
| Unfiltered task total and filtered match count | `app.services.metrics.total_task_count()` passed to `app/templates/tasks/list.html` as `total_count`, rendered as `12 tasks` or `2 of 12 tasks match these filters` | Recomputed on every `GET /tasks` | No — HTML text |
| Seeded row counts | `seed.seed_database()` prints the summary line; `db.seed_db_command` writes the event record | Once per `seed-db` run | No — stdout line plus a log record |
| Database occupancy | The SQLite file itself: 40,960 bytes on this checkout after a seeded run, with `-wal` and `-shm` sidecars present while a connection is open and removed at the last clean close | Continuous, but only observable by inspecting the file | Yes — file size and any SQLite client |

The metric definitions in Section 6.5.4.1 name each of these readings as a monitorable metric with its computation, because an operator wiring this application into an external monitor has to recompute them from SQL rather than scrape them.

#### 6.5.2.2 Log Aggregation

Log emission is Flask's own, and the measured configuration on this checkout is the whole of it: no `dictConfig`, no `basicConfig`, no formatter the application supplies, no file sink, no rotation, no JSON encoder and no forwarder.

| Property | Measured value | Consequence |
|---|---|---|
| Logger | Named `app`; level raised from `NOTSET` to `INFO` by `create_app` only when the caller has not chosen a level (`app/__init__.py:129-130`) | Five records are visible at the documented run command; a caller that sets `DEBUG` receives the path record instead |
| Handler | Exactly one `logging.StreamHandler` writing to `sys.stderr`, supplied by Flask (`flask.logging.default_handler`) | The log's lifetime is the terminal's lifetime; nothing is written to disk |
| Format | `[%(asctime)s] %(levelname)s in %(module)s: %(message)s` | Plain text; no request id, route, duration or structured field to parse |
| Propagation | `propagate = True`; the root logger holds no handlers and sits at `WARNING` | A host-level `dictConfig` would capture the application's records without a code change; none is configured |
| Aggregation | Absent — no syslog handler, no journald hook, no shipper, no collector | Every record stays local to the process's stderr unless the operator redirects it |

| Level | Record | Emitted at |
|---|---|---|
| INFO | `Taskboard ready; database initialised from the configured DATABASE setting` | End of every successful `create_app` (`app/__init__.py:216`) |
| DEBUG | `Serving database at %s` — the resolved absolute path | One line later, only when the level is `DEBUG` (`app/__init__.py:217`) |
| INFO | `Applied database schema from %s` — the package resource path of `schema.sql` | Every execution of the DDL: start-up on a fresh file, `init-db`, and inside `seed-db` (`app/db.py:193`) |
| INFO | `Seeded the sample dataset into the database named by the DATABASE setting` | `seed-db` after the loader returns (`app/db.py:279`) |
| DEBUG | `Seeded the sample dataset into %s` — the resolved path | The same command, one line later (`app/db.py:280`) |

Two conventions in that set are load-bearing for anyone shipping the stream off the machine. **Every INFO record is free of the operator's database path** — asserted by `tests/test_config.py:225-250` and `tests/test_seed.py:598-618`, so an INFO log carries no filesystem layout — and **no record describes a request**, because none of the five is emitted from a view. The two records taken together are the start-up handshake: the boot event, plus the schema event on a fresh file. The measured sequence on an empty database is:

```text
[2026-12-15 19:16:26,642] INFO in db: Applied database schema from /…/app/schema.sql
[2026-12-15 19:16:26,647] INFO in __init__: Taskboard ready; database initialised from the configured DATABASE setting
```

One further record is emitted at request time, and it is not the application's: Flask's own `handle_exception` logs the unhandled failure at `ERROR` before the 500 handler renders the page. Measured, it is the only record that names a route and carries a stack:

```text
[2026-12-15 19:16:23,994] ERROR in app: Exception on / [GET]
Traceback (most recent call last):
  …
RuntimeError: probe failure
```

A 400 and a 404 produce no record at all — measured against `GET /tasks?status=bogus` (400) and `GET /nope` (404) — so the log stream conflates nothing but is silent on the client-error half of the status taxonomy. The ERROR record also carries the exception message and stack that the 500 page deliberately withholds from the visitor, which makes the stderr transcript the only place a failure's cause is evidence, and the reason a run that must be diagnosable later needs its stderr captured (Section 6.5.5.3, Runbook R1).

Werkzeug's development server contributes the rest of the stream: a start-up banner (`Serving Flask app 'app'`, `Debug mode: off`, the development-server warning, the bound URL) and one access line per request, measured as `127.0.0.1 - - [15/Dec/2026 19:16:32] "GET / HTTP/1.1" 200 -`. The line names the peer, the method, the path and the status, and its two trailing fields read `-`: the development server records neither the response size nor a duration, and 4xx paths are wrapped in ANSI colour escapes. It also cannot be joined to an application record, because no record the application writes carries a correlation value.

#### 6.5.2.3 Distributed Tracing

There is no distributed trace, and nothing to distribute one across. Component calls are in-process Python calls — one view calls one parser and one service function, the service calls `app.db.get_db()`, and the connection is a local SQLite handle — so there is no network boundary at which a span could begin or end. No correlation identifier is generated or propagated, no timing instrumentation wraps a request or a statement, no `sqlite3` trace callback is registered, and no OpenTelemetry or vendor tracing dependency appears in either requirements file.

What replaces a trace is the layer contract, which makes a request's cost derivable from the code rather than observed: exactly one service call per handler (`dashboard.index` is the documented two-service exception), one statement for a write plus one to four reads for existence, validation and read-back, three statements for a read page, and one connection per request cached on `flask.g` and closed at teardown (`app/db.py:105-134`, `:162-176`). Section 6.1.3.4 counts those statements per route. The only clock read a request performs is `reference_day()`, cached on `flask.g` so the deadline bucket and the rendered deadline word cannot disagree (`app/templating.py:152-178`).

Consequently a slow request can only be attributed, not decomposed: an operator sees the access line without a duration, and must either time the request externally or reproduce it in-process. Adding real tracing would require a request id (generated in a `before_request` hook and injected into the formatter), a timing wrapper around the view, and a span around each `sqlite3` execute — three components the tree does not contain.

#### 6.5.2.4 Alert Management

There is no alert rule, threshold evaluation, deduplication, silencing, grouping or notification channel anywhere in the repository. No module sends mail, HTTP requests, webhooks or exit codes intended to signal a monitoring system; the application's only outputs are HTTP responses, log records, CLI text and the database file.

Detection is therefore event-driven and manual, and the mapping below is exact — each row is a condition the code actually produces, with the channel through which an operator can learn of it.

| Condition | Detection channel | Recorded by the application | Distinctive? |
|---|---|---|---|
| Unhandled exception in a view or service | ERROR record with traceback on stderr, plus the 500 page | Yes — Flask's `handle_exception`, not application code | Only by reading the traceback text |
| Write lock not obtained within 30 seconds | Same ERROR record; the traceback's final line reports the database as locked | No counter, no separate message | Only by reading the traceback text |
| `DATABASE` unusable at start-up (folder not creatable, file not readable as SQLite) | One `Error: DATABASE … cannot be used: …` line and CLI exit status 1; the process never listens | Yes — `click.ClickException` from `app/db.py:221-246` | Yes — one line naming the fix |
| Malformed filter, status or assignee | 400 page inside the shell naming the parameter | No log record | Yes — status code |
| Unknown task id, unknown route | 404 page inside the shell | No log record | Yes — status code |
| Read of a write-only task action | 302 to the task's own page | No log record | Yes — status code |
| Empty or unwanted board | Dashboard zero counts; empty states on three screens | No | Yes — visible on the page |

The operational consequence is that **there is no push path**: an operator cannot be told that the application failed, only find out by reading the terminal or by using the product. Section 6.5.4.2 states the thresholds worth watching and the action at each; Section 6.5.5 defines the routing that replaces a notification system, which for this deployment is the stderr stream of the one terminal the process was started from.

#### 6.5.2.5 Dashboard Design

The only dashboard in the system is the product's own home page, `GET /`, rendered by `app/blueprints/dashboard.py:37-55` from two service calls with no computation in the view. It is a genuine operational view of the work queue and it is the one surface that satisfies the dashboard requirement of this section — with three deliberate limits: it has no time dimension, no threshold colouring, and no refresh of its own.

| Region | Content | Data path | Behaviour on an empty board |
|---|---|---|---|
| Metric grid | Four cards in a `.grid`: Total tasks, Completed, Pending, In progress | `dashboard_metrics()`, one grouped aggregate and one `COUNT(*)` inside one deferred transaction | All four render `0`; no card is omitted or blank |
| Task area | A create control, or the first-task empty state | `metrics.total` decides which of the two renders | "No tasks yet." with the `seed-db` hint and a create button |
| Project panel | Name, description, start and end dates through `format_date`, or the empty state | `projects.get_project()` | "No project details yet." with the edit button |

Each card is one link into the task list, so every number is one click from the rows behind it: Total opens `/tasks` unfiltered and the three status cards pass the database enum values `completed`, `pending` and `in_progress` (`app/templates/dashboard.html:60-63`). The macro that draws a card prints the count as it arrives — no thousands separator, no unit, no percentage, no trend arrow (`app/templates/partials/_metric_card.html:38-40`) — and the card styles itself from the single stylesheet, with no script element anywhere on the page. Because the figures are recomputed per render and never cached, a card cannot be stale; because the status set is closed by a schema `CHECK`, the total always equals the sum of the three buckets, which is the identity an operator can use as a free consistency check.

**Figure 6.5.3 (Section 6.5.6.4)** renders the region layout. A monitoring dashboard proper — history, an error-rate panel, a latency panel, per-route breakdown — has no data source in this system, since none of those series is recorded anywhere.

### 6.5.3 Observability Patterns

#### 6.5.3.1 Health Checks

The application exposes no health endpoint. Its twelve URL rules are enumerated in Section 6.5.1, and none of them is a liveness, readiness, start-up or dependency probe; a probe request to `/health`, `/healthz` or `/readyz` is answered by the 404 page like any other unrouted address, with status 404. Nothing in the deployment probes the process either: the repository contains no container definition, no process-manager unit and no workflow file, so no supervisor is configured to restart a failed process.

What the architecture provides instead is a set of properties that make each of the four canonical checks answerable without an endpoint.

| Check | Substitute | What it proves | Failure signature |
|---|---|---|---|
| Liveness | The process exists and accepts a TCP connection on the bound address; `GET /` returns 200 | The listener is up and a request can traverse the whole stack to a rendered page | Connection refused, or a non-200 from `/` |
| Start-up success | The two INFO records on stderr — the schema event on a fresh file and the boot event — appear before the first request | `create_app` completed: configuration applied, `DATABASE` resolved, folder present, schema applied, blueprints and handlers registered | Process exits during start-up with a one-line `Error: …` and status 1, and never listens |
| Dependency health | `GET /` renders four numeric cards | The SQLite file named by `DATABASE` opened, the schema exists, and the aggregate query ran | An unhandled `sqlite3` error becomes the 500 page plus an ERROR record |
| Data consistency | The dashboard's total equals the sum of its three status buckets | The closed status set in `app/schema.sql` holds, so no row is outside the three buckets | Any inequality implies a row the schema's `CHECK` forbids, i.e. a replaced or corrupted file |

Two measured details make these substitutes usable as probes. First, `GET /` on a seeded board returns 200 with the payload `1,913` bytes and the four cards `12 / 3 / 5 / 4`, so a probe can assert both reachability and content in one request; on an empty board the same request returns 200 with four zero cards, so an empty database is a healthy state rather than a failed probe. Second, an unusable `DATABASE` never produces a half-serving process: `create_app` raises `click.ClickException` naming the setting, the resolved path, the library's reason and the fix, and the process exits with status 1 (`app/__init__.py:140-143`, `:168-172`; `app/db.py:221-246`). A probe therefore has a clean dichotomy — the port answers, or the process is gone.

One edge case is documented deliberately in the shell: `app.templating.app_path` builds the shell's and the error pages' links from the URL map bound to the fixed literal `localhost`, so a request whose `Host` header cannot be encoded still receives a rendered page rather than nothing (`app/templating.py:304-330`, `_PATH_ONLY_SERVER_NAME` at `:95`). A probe should therefore send an ordinary `Host` header; an anomalous one is answered by a page rather than by an error the operator can distinguish.

#### 6.5.3.2 Performance Metrics

No latency, throughput, error-rate or saturation metric is measured by the system. Nothing times a request, the Werkzeug access line records no duration (its trailing fields are `-`, measured), and `sqlite3` statements are executed with no trace callback, so the database tier reports no timing either. The following figures were measured on this checkout with Flask's test client against a seeded twelve-task database, 200 iterations per route, and they are the reference points any later measurement is compared against.

| Route | Median | 98th percentile | Payload |
|---|---|---|---|
| `GET /` | 1.04 ms | 1.65 ms | 1,913 bytes |
| `GET /tasks` | 1.65 ms | 1.77 ms | 18,914 bytes |
| `GET /tasks?status=completed` | 1.29 ms | 1.41 ms | 6,950 bytes |
| `GET /tasks?assignee=1` | 1.27 ms | 1.64 ms | 5,674 bytes |
| `GET /project` | 0.95 ms | 1.10 ms | 2,736 bytes |

These corroborate the baseline recorded in Section 5.4.5 (`/` 0.98 ms, `/tasks` 1.52 ms, `/project` 0.88 ms) taken under the same in-process method; the small differences are host noise, not a design change. They are development-loop figures: the test client bypasses the network, so they establish the shape of the cost — a few statements and a template render — and nothing about a remote client.

Three structural properties make performance predictable without instrumentation, and each is verifiable from the code: a read page issues three statements and a write one statement plus one to four reads (Section 6.1.3.4); the connection is created once per request and closed at teardown; and the task list is the only page whose payload grows with data — 18,914 bytes for twelve rows, roughly 1.5 KB per row, with no pagination. An operator who needs a live number has two options and no third: time the request externally (for example `curl -s -o /dev/null -w '%{time_total}\n' http://127.0.0.1:<port>/`), or reproduce the request in-process as the table above did. Neither produces a retained series.

#### 6.5.3.3 Business Metrics

The four dashboard counts are the system's complete business-metric surface. `app.services.metrics.dashboard_metrics()` groups the `task` table by status in one pass — served by `idx_task_status` — then reads the same `COUNT(*)` the task list uses for its result line, both inside one explicit deferred read transaction when the connection has none, releasing with `rollback()` in a `finally` because the statements only read (`app/services/metrics.py:81-117`). No counter is materialised, so no code path exists that could leave a figure stale, and the four numbers always describe one snapshot even while another connection commits a write.

| Metric | Definition | Observed value | Freshness guarantee |
|---|---|---|---|
| Total tasks | `COUNT(*)` over `task` | 12 on the seeded board; 0 on an empty one | Recomputed per render from the rows themselves |
| Completed | Rows whose `status = 'completed'` | 3 seeded; 0 empty | Same snapshot as the total |
| Pending | Rows whose `status = 'pending'` | 5 seeded; 0 empty | Same snapshot as the total |
| In progress | Rows whose `status = 'in_progress'` | 4 seeded; 0 empty | Same snapshot as the total |

Three properties of that set matter to an operator reading them as metrics. The buckets are exhaustive and mutually exclusive — `status` carries a `CHECK` constraint closing it to those three values — so `total = completed + pending + in_progress` is an invariant, and the measured seeded board satisfies it (12 = 3 + 5 + 4). A bucket with no rows is reported as `0`, never omitted and never `None`, so a card never renders blank. And the mapping keys are exactly `total`, `completed`, `pending`, `in_progress`, always present, which is what lets the template read all four unconditionally (`app/templates/dashboard.html:8-13`).

What the system cannot report is equally definite. There is **no history**: each reading describes the current state, so no throughput, burndown, cycle time or trend can be derived without sampling by hand. There is **no per-assignee or per-deadline breakdown as a metric** — the task list filters on those dims, but nothing aggregates them. And there is no rate of change: the write timestamps that would support one exist (`created_at` and `updated_at` on `project` and `task`, `created_at` on `member` and `comment`), but no code reads them for reporting, so an ad-hoc query is the only route to a created-per-day figure.

#### 6.5.3.4 SLA Monitoring

No service-level agreement, objective, indicator or error budget appears anywhere in the repository — not in `pyproject.toml`, not in `app/config.py`, not in `README.md` (a 17-byte placeholder), and not in any template. Consequently there is nothing to monitor against, and no mechanism that would monitor it: nothing measures availability, latency or error rate, and nothing retains a measurement to compare with a target.

| Requirement class | Value present in the repository | Status | Evidence |
|---|---|---|---|
| Availability objective | None | Undefined | No SLO key, constant, document or probe anywhere in the tree |
| Latency objective | None; only the measured development-loop baseline | Undefined | Section 6.5.3.2 table; no timing instrumentation in code |
| Error-rate objective | None | Undefined | No counter, no rate, no threshold |
| Lock-wait ceiling | 30 seconds per statement (`BUSY_TIMEOUT_SECONDS = 30.0`) | Defined, but it is a wait bound, not an objective | `app/db.py:62`, passed as the `sqlite3.connect` timeout |
| Recovery point / recovery time | "Since the last rebuild" / "one command" | Defined operationally | Sections 5.4.6 and 6.1.4.2 |

The one time bound the code states deserves precise reading: `BUSY_TIMEOUT_SECONDS = 30.0` is how long a statement waits for a lock it cannot avoid before SQLite reports the database as locked and the request ends on the 500 page. It bounds a single request's patience; it commits the application to no response time, because a request that needs no lock never waits and a request that waits 29 seconds is still answered.

If an operator adopts an objective, three derived reference points are the honest starting material: the p98 figures in Section 6.5.3.2 (1.10–1.77 ms in-process on a twelve-task board) as the low-water mark a healthy instance already meets; the 30-second lock ceiling as the only bound the system enforces; and the payload growth of `GET /tasks` (about 1.5 KB per matching row, no pagination) as the axis along which a latency objective would first be breached. None of the three can be monitored automatically today — the measurement must be repeated by hand, because no component records a series.

#### 6.5.3.5 Capacity Tracking

Capacity is bounded by four numbers, each a property of the design rather than a tuning knob, and none of them is tracked by the application. The table states each bound, the evidence for it, and the reading an operator takes to see where the instance sits against it.

| Axis | Bound and evidence | Operator reading | When it becomes the constraint |
|---|---|---|---|
| Writers | One at a time, serialized by SQLite's write lock; a blocked statement waits up to 30 s (`app/db.py:57-62`, `:119-134`) | 500 pages appearing during a seed run or a bulk write; an ERROR record whose traceback reports the database as locked | Any concurrent writer — a second process, a seed run, or an external tool with the file open |
| Readers | Unbounded at the SQLite level: under WAL a reader works from the last committed snapshot while a writer holds the lock (proved by `tests/test_dashboard.py:712-749`) | `GET /` responding 200 with four cards while a writer holds the lock | Not a constraint in the documented single-operator posture |
| Payload | Linear in matching rows: 18,914 bytes for 12 tasks, no pagination on `GET /tasks` | The rendered page size, or simply the row count from the dashboard | A board materially larger than a few thousand tasks (Section 6.1.3.5) |
| Disk | One SQLite file — 40,960 bytes after a seeded run — plus `-wal` and `-shm` sidecars while a connection is open, all excluded by `.gitignore` | The file size on disk, and `instance/` contents if the default `DATABASE` is used | Sustained row growth, or WAL files left behind by an unclean stop |

Two readings are available without adding code, and both are file-level. The row count comes from the dashboard total or from `SELECT COUNT(*) FROM task`; the file footprint comes from the filesystem, where `instance/taskboard.sqlite3` is the default path (`app/config.py:35`). No threshold is configured for either — the repository declares no size or row limit — and no automatic growth alert exists, so tracking capacity today means looking at those two numbers deliberately.

The tracking regime this section prescribes is correspondingly small: record the dashboard total and the database file size at the start and end of any bulk activity, treat a 500 page during a seed run as the lock ceiling rather than as a capacity failure, and treat `GET /tasks` payload as the first thing to measure when the board grows. Section 6.5.4.2 states those as thresholds with their actions.

### 6.5.4 Metric Definitions, Thresholds and Service Level Requirements

#### 6.5.4.1 Metric Definition Register

The register below is the complete set of quantitative signals this system can yield. The **Availability** column is the load-bearing one: it distinguishes the four counts the application computes, the events it writes, the values an operator can derive from the filesystem, and the metrics that have no source at all. A metric marked *derived* or *absent* is not produced by anything today — the definition states what it would mean and where the raw material sits.

| Metric | Definition | Produced by | Availability |
|---|---|---|---|
| `tasks.total` | `COUNT(*)` over `task` | `metrics.total_task_count()`; `dashboard_metrics()["total"]` | Computed per render; rendered as a card and as the `/tasks` result line |
| `tasks.by_status{status}` | `status, COUNT(*) FROM task GROUP BY status`, restricted to the three values the schema allows | `metrics.dashboard_metrics()` (`app/services/metrics.py:96-107`) | Computed per render; three cards, zero-filled |
| `db.bytes` | Size of the file named by `DATABASE`, plus any `-wal` / `-shm` sidecars | The filesystem | Derived by inspection; no code reads it |
| `db.rows{table}` | Row count per table: `project`, `member`, `task`, `comment` | `seed.seed_database()` prints `1 project, 5 members, 12 tasks, 8 comments` | Reported only by the `seed-db` summary line |
| `http.status{class}` | Count of responses per status class | Werkzeug's per-request access line on stderr, e.g. `"GET / HTTP/1.1" 200 -` | Derived by reading the stream; no counter exists |
| `errors.unhandled` | Number of requests that reached the 500 handler | Flask's `handle_exception`, one `ERROR` record with traceback per occurrence | Emitted, never counted |
| `startup.ready` | Whether `create_app` completed: the boot INFO record plus the schema record on a fresh file | `app/__init__.py:216-217`; `app/db.py:193` | Emitted once per start; absence is the failure signal |
| `lock.wait_ceiling` | Longest a statement may wait for a lock before the request fails: 30.0 s | `BUSY_TIMEOUT_SECONDS` (`app/db.py:62`) | A configured constant, not an observation |
| `http.duration` | Server-side time to answer a request | Nothing — the access line's duration field is `-`, and no timer wraps a view | **Absent**; obtainable only by external timing |
| `http.bytes` | Response size per request | Nothing — the access line's size field is `-` | **Absent**; obtainable from the client |

Two omissions are worth stating because a reader will look for them: there is no `errors.client` metric (a 400 or 404 writes no record, measured), and there is no `db.query_duration` metric (no `sqlite3` trace callback is registered). Both would require code that does not exist.

#### 6.5.4.2 Alert Threshold Matrix

No threshold is evaluated by the system. The matrix below states the thresholds an operator can act on, and — in the **Origin** column — where each number comes from. An origin of *code constant* or *schema invariant* means the repository defines the boundary; *measured baseline* means the number is a property of this checkout recorded in Section 6.5.3.2; *derived guidance* means the repository states no value and the figure is proposed here for an operator to adopt, and should be treated as unenforced until they do.

| Signal | Threshold that warrants action | Origin | First action |
|---|---|---|---|
| Unhandled exception | Any occurrence of the `ERROR … Exception on …` record or any 500 page | Flask's `handle_exception`; `app/__init__.py:192-195` | Runbook R1: read the traceback, then R3 if it reports a locked database |
| Lock wait | A statement waited the full 30 s and the request failed | Code constant, `BUSY_TIMEOUT_SECONDS = 30.0` (`app/db.py:62`) | Runbook R3: identify the competing writer, let it finish, retry once |
| Start-up failure | Process exits with status 1 and one `Error: DATABASE …` line | Code constant, `app/db.unusable_database_error` (`:221-246`) | Runbook R4: point `DATABASE` at a writable path, or rebuild the file |
| Liveness | TCP connect refused, or `GET /` returns anything other than 200 | The twelve URL rules expose no health route (Section 6.5.3.1) | Runbook R7: restart with the documented command |
| Data invariant | Dashboard total ≠ completed + pending + in progress | Schema invariant: the closed status set in `app/schema.sql:67-68` | Runbook R5: treat the file as corrupt and rebuild it |
| Logging silenced | Either start-up INFO record missing on a successful boot | Code constant, `app/__init__.py:129-130`; asserted by `tests/test_config.py:225-250` | Runbook R6: the caller lowered the level; re-run without a logging override |
| Response latency | p98 above roughly 10× the measured baseline (≈17 ms in-process) | Measured baseline, Section 6.5.3.2 | Time the route externally; check host load and disk; check for a competing writer |
| Task list payload | Above roughly 100 KB, or more than a few thousand rows | Derived guidance from ≈1.5 KB per row (Section 6.1.3.5) | Plan pagination; the page renders every matching row |
| Database size | Above roughly 100 MB | Derived guidance; the repository sets no size limit | Record the reading, review row growth, consider a rebuild |

The one threshold that is enforced by construction is the data invariant: because `status` carries a `CHECK` constraint and the dashboard reads the aggregate inside a single snapshot transaction, a total that disagrees with its buckets cannot be produced by the application, only by a file something else wrote. That makes the check cheap and decisive — it is the only consistency assertion an operator can run from the screen alone.

#### 6.5.4.3 Service-Level Requirements

| Requirement | What the system commits to | Monitoring capability | Evidence |
|---|---|---|---|
| Availability | No committed objective; the instance is available while the process that was started is listening | Manual: TCP connect or `GET /` returning 200 | No SLO defined anywhere; Section 6.5.3.1 |
| Latency | No committed objective; the measured development-loop baseline is p98 1.10–1.77 ms per route | Manual: external timing or in-process benchmark | Section 6.5.3.2; no timer in code |
| Error rate | No committed objective; an unhandled failure yields one 500 page and one ERROR record | Manual: read the stderr stream | No counter; `app/__init__.py:192-195` |
| Request rejection | Malformed input is rejected with 400 before any write, an unknown id with 404 | Automatic by status code | `app/blueprints/tasks.py:122-137`, `:403`, `:430`, `:464`, `:499`, `:533` |
| Lock contention | A statement waits at most 30 s, then the request fails without committing | Manual: traceback text | `app/db.py:57-62` |
| Recovery point | Every edit made since the last `seed-db` or `init-db` is lost if the file is lost | None; the file is not copied by anything | Section 5.4.6; `.gitignore` |
| Recovery time | One command (`seed-db` or `init-db`), bounded by the rebuild's duration on the host | Manual: the command's exit status and summary line | `app/db.py:249-280` |
| Data freshness | Every figure is computed from committed rows at render time, so a page cannot be stale | Automatic by construction | `app/services/metrics.py:65-117` |

The honest summary is that this system has **no service-level agreement and no means of monitoring one**: two of the eight rows above are guaranteed by construction (rejection semantics and data freshness), one is a configured ceiling (30 s lock wait), two are operational objectives expressed as commands (recovery point and time), and three are undefined. Turning any of the last three into a monitored objective requires the components Section 6.5.6.2 marks absent — a request timer, a counter per status class, and a retained series to compare against a target. Until one exists, a service-level claim about this system can only be supported by a measurement taken after the fact.

### 6.5.5 Incident Response

#### 6.5.5.1 Alert Routing

There is no alert router. No component classifies events for delivery, no notification channel is configured — there is no SMTP client, HTTP client, webhook URL, chat integration or paging service anywhere in the tree — and no severity is attached to any signal the system produces. What exists is a fixed set of routes, one per event class, and every one of them terminates at the same place: the operator who started the process.

| Event class | Route to the operator | Delivery | Persistence |
|---|---|---|---|
| Unhandled failure during a request | `ERROR` record with traceback on the process's stderr, plus the 500 page to the client | Immediate, at the moment of failure | Terminal scrollback only; lost when the terminal closes unless stderr was redirected |
| Failed start-up | One `Error: DATABASE …` line on the CLI's stderr, exit status 1 | Immediate, before any request is served | Shell history; nothing on disk |
| Lock contention | The same `ERROR` route as any unhandled failure; the traceback's last line identifies the locked database | Immediate | As above |
| Rejected request (400) | The 400 page naming the parameter — to the client only | Immediate, to the requester | None; no record is written |
| Missing record or unrouted address (404) | The 404 page inside the shell — to the client only | Immediate, to the requester | None; no record is written |
| Successful write | A flash message rendered with `role="status"` on the next page | On the redirect target | None |
| Rebuild or seed outcome | The command's stdout line, and an INFO record on the CLI's stderr | Immediate | Terminal scrollback only |

The routing rule an operator can rely on is therefore: **the client learns of client errors, the operator learns of server errors, and the operator learns of them only if the terminal is in front of them.** Two consequences follow, and both are prescriptions rather than descriptions. First, a run that needs a post-incident record must capture stderr, because the ERROR record is the only artifact that contains the exception's identity and its stack — the 500 page deliberately withholds both. Second, because the application propagates to the root logger and configures no handler of its own beyond Flask's stderr one, a host-level logging configuration would capture every record without touching the application; that is the seam at which real routing (journald, a log shipper, a monitoring agent) attaches.

```bash
# Prescribed capture for a run that must be diagnosable later (no component does this today):
flask --app app run --host 127.0.0.1 --port <port> 2>&1 | tee taskboard-$(date +%F-%H%M).log
```

#### 6.5.5.2 Escalation Procedures

There are no escalation tiers, no on-call rotation, no paging thresholds and no severity taxonomy in the repository — there is one operator, one host and no second party to escalate to. What can be defined honestly is a **decision ladder**: an ordering of responses from cheapest to most destructive, with an explicit stop condition at each level, derived from the failure behaviours the code actually produces. Its purpose is to prevent the destructive step (rebuilding the database) from being taken before the cheap ones.

| Level | Trigger | Action | Stop condition |
|---|---|---|---|
| L1 — Retry | A single 500 page; the failing action can be repeated | Re-issue the request once, deliberately, after reading the traceback | The request succeeds and the dashboard's figures still satisfy the total invariant |
| L2 — Wait out contention | The traceback reports a locked database | Let the competing writer (a seed run, a second process, an external tool) finish, then retry the request once | The request succeeds without a second writer present |
| L3 — Fix the environment | Start-up exits with `Error: DATABASE …`, or every request fails after a host or disk change | Point `DATABASE` at a writable path, free disk space, or restore the folder's permissions | The two start-up INFO records appear and `GET /` returns 200 |
| L4 — Rebuild data | The file is not valid SQLite, the total invariant is violated, or the content is unwanted | `flask --app app seed-db` (or `init-db` for an empty board) | The command prints its summary line and the dashboard renders the expected counts |
| L5 — Fix code | A traceback that neither contention nor the file explains; a failure that reproduces after a rebuild | Reproduce in the test suite, fix, re-run the suite | The suite passes (503 cases, measured 22.87 s) within the 85 % branch-coverage gate |

Two deliberate limits belong with the ladder. There is **no automatic restart**: nothing supervises the process, so L3 and L5 both begin with the operator starting the documented command again. And there is **no failover to escalate to**: a second process would open the same file and contend for the same write lock, which is why L2 is "wait" rather than "add capacity" (Section 6.1.3.1 records the same conclusion for scaling).

#### 6.5.5.3 Runbooks

The repository contains no runbook file. The procedures below are derived from the failure paths the code implements, and every command and expected output in them is taken from the code or measured on this checkout. Each runbook names the signal that starts it, the action, and the observation that closes it.

| ID | Starts when | Action | Closed when |
|---|---|---|---|
| R1 | A 500 page appears, or an `ERROR … Exception on …` record is written | Read the traceback and classify it | The cause maps to R3, R4, R5 or L5 of the escalation ladder, and the request succeeds after the fix |
| R2 | A rebuilt instance shows zero counts | Confirm the boot records, then confirm the expected state | The dashboard shows the expected four numbers |
| R3 | The traceback reports a locked database | Identify and outlast the competing writer, then retry once | The request succeeds |
| R4 | Start-up exits with `Error: DATABASE …` | Fix the configured path, or rebuild a file that is not SQLite | The process starts and serves |
| R5 | The file is corrupt, the total invariant is violated, or the content is unwanted | Rebuild with `seed-db`, or `init-db` for an empty board | The command's summary line appears and the dashboard is consistent |
| R6 | The start-up records are missing although the process is serving | Check the logger's level; re-run without a caller-supplied logging configuration | Both INFO records are visible at start-up |
| R7 | The port does not answer | Restart with the documented command and probe the dashboard | `GET /` returns 200 |

**R1 — An unexpected failure.** Read the last block of stderr. The final traceback line classifies the failure: a `sqlite3.OperationalError` mentioning a locked database means R3; any other `sqlite3` error means the file is the problem (R4 or R5); a `RuntimeError` naming a row that vanished after a successful write is a broken invariant and points at L5; anything else is a code defect. Re-issue the request once to establish whether the failure is deterministic before touching the database.

**R2 — A rebuilt, empty board.** Serve `GET /` and confirm four zero cards, then confirm the two start-up records are present. Zero counts with the records present is a healthy empty instance, not an incident; the sample content is loaded by R5's `seed-db` when it is wanted.

**R3 — Lock contention.** `BUSY_TIMEOUT_SECONDS = 30.0` means a blocked statement waited thirty seconds before failing. Find the competing writer — most often a `seed-db` run in another terminal, or an external SQLite client with the file open — let it finish, then retry the request once. Do not start a second application process: it would open the same file and contend for the same lock.

**R4 — Unusable database at start-up.** The message names the setting, the resolved path, the library's reason and the fix. If the folder cannot be created or written, point `DATABASE` at a path this process can write. If the file exists and is not a SQLite database, delete it and rebuild (R5). The process sets nothing up on the operator's behalf beyond the database's own folder, so no cleanup is needed afterwards.

```bash
# R5 — rebuild the sample dataset (idempotent; drops and recreates the four tables)
flask --app app seed-db
# expected: Seeded 1 project, 5 members, 12 tasks, 8 comments.

# R5 — rebuild the schema with no rows
flask --app app init-db
# expected: Initialized the database.
```

**R5 — Corrupt or unwanted data.** Both commands execute `app/schema.sql`, which carries its own child-first `DROP TABLE IF EXISTS` statements, so each run is a complete rebuild and running either twice is safe. `seed-db` writes the sample dataset in one transaction and prints the summary line quoted above; `init-db` leaves the schema empty. Close the runbook by checking the dashboard: the four figures must satisfy total = completed + pending + in progress, and the seeded board must read `12 / 3 / 5 / 4`.

**R6 — Missing log records.** `create_app` raises the `app` logger to `INFO` only when its level is still `NOTSET`, deliberately leaving a level the caller has already chosen untouched (`app/__init__.py:129-130`, asserted by `tests/test_config.py:253-274`). If the boot records are absent while the process is serving, a caller-supplied logging configuration lowered the level or replaced the handler; re-run the documented command without it. The DEBUG path record is available on demand by setting the `app` logger to `DEBUG`.

**R7 — Process down.** Start the documented command and confirm three things in order: the two start-up INFO records, the server banner naming the bound address, and a `200` from the dashboard.

```bash
flask --app app run --host 127.0.0.1 --port <port>
# expected banner: * Running on http://127.0.0.1:<port>   (Debug mode: off)
```

#### 6.5.5.4 Post-Mortem Process

No post-mortem process, incident record, template or timeline store exists in the repository, and none could be backed by the system: nothing records request durations, statuses per interval or who did what, so the chronology of an incident cannot be reconstructed from the application. What the system does preserve is a small, definite evidence set.

| Evidence | Where it comes from | What it can establish |
|---|---|---|
| The stderr transcript | The ERROR record and its traceback, plus the access lines around it | The failing route, the exception type and message, the stack, and the requests that preceded it |
| The database timestamps | `created_at` / `updated_at` on `project` and `task`, `created_at` on `comment` (`app/schema.sql`) | When the most recent writes landed — an upper bound on when the fault was introduced, not who caused it |
| The file itself | The SQLite file named by `DATABASE` | The exact state at the time of inspection; because the file is disposable it can be copied aside and rebuilt for a reproduction |
| The CLI transcript | The rebuild commands' summary lines and exit statuses | Whether the instance was rebuilt, and when |

The prescribed record — offered because the repository has none — has five fields: the signal that started it (the runbook ID), the verbatim traceback, the dashboard counts at detection and after resolution, the commands run with their outputs, and the invariant that failed. Reproduction is cheap and is the reason the process can be short: `seed-db` rebuilds a deterministic dataset (one project, five members, twelve tasks, eight comments), so a fault observed on a seeded instance can be replayed from an empty directory with one command. The absence of an actor column anywhere in the schema means a post-mortem can establish what happened and when, never who.

#### 6.5.5.5 Improvement Tracking

No issue tracker, backlog, changelog or CI pipeline exists in the repository — there is no workflow file, no container definition and no release automation in the tree — so nothing tracks an improvement from identification to closure. The mechanism that does exist, and that this section treats as the tracking system of record, is the test suite plus the coverage gate configured in `pyproject.toml`.

| Improvement kind | Where it lands today | Mechanism that keeps it in place |
|---|---|---|
| A defect with a reproducing input | A new case in `tests/` | Every case must pass for the suite to be green: 503 cases, measured 22.87 s |
| An uncovered failure path | New code plus a case that exercises it | `fail_under = 85` with `branch = true` and `precision = 2`, so an untested branch can fail the run |
| An unavailable-database condition | A case in `tests/test_config.py` asserting the one-line error and the untouched file | The `UNUSABLE_DATABASE_CASES` parametrisation, which covers each unusable-file shape |
| A concurrency or snapshot regression | A case holding a real write lock while the dashboard reads (`tests/test_dashboard.py:712-749`) | The test fails if a reader ever stops working under a concurrent exclusive writer |
| A logging convention | A `caplog` assertion that no INFO record carries the database path (`tests/test_config.py:225-250`, `tests/test_seed.py:598-618`) | The convention fails loudly if a future record violates it |
| A documented procedure | The specification and the delivery guides under `blitzy/documentation/` | Reviewed by hand; no automated check exists |

The gap worth naming is the one that matters for incident follow-through: an improvement that is not expressible as a test case has nowhere to live. There is no field in which to record a decision, no way to link a post-mortem to a change, and no deployment record to compare an instance against — which is consistent with a product whose whole durable state is one disposable file, and is the first thing to add if this instance were ever to carry content an operator could not rebuild.

### 6.5.6 Required Diagrams

#### 6.5.6.1 Diagram Inventory

| Figure | Subject it establishes | Form | Placed in |
|---|---|---|---|
| Figure 6.5.1 | Monitoring architecture: the signals that exist, the sinks they reach, and the components explicitly absent | Flowchart | Section 6.5.6.2 |
| Figure 6.5.2 | Alert flow: from an incoming request to a resolved incident, with the two silent client-error exits | Flowchart | Section 6.5.6.3 |
| Figure 6.5.3 | Dashboard layout: the regions of `GET /`, their data paths and their empty states | Flowchart | Section 6.5.6.4 |

#### 6.5.6.2 Monitoring Architecture

**Figure 6.5.1 — Signal sources, sinks and the absent components**

Every solid edge below is a path the code actually implements. Every dashed edge marks a component a monitoring architecture would need and that the repository does not contain — none of them has a stub, a placeholder route or a configuration key waiting for it.

```mermaid
flowchart LR
    subgraph ClientSide["Client"]
        BrowserNode["Browser: HTML and one stylesheet, no script"]
    end
    subgraph ProcessSide["Single OS process: flask --app app run"]
        RequestNode["Request handling: blueprint, parser, one service call"]
        DashNode["Dashboard counts: computed per render"]
        HandlerNode["Error handlers: 400, 404, 500 and the 405 redirect"]
        LoggerNode["app.logger: level INFO, one stderr StreamHandler"]
        StoreNode[("SQLite file named by DATABASE")]
    end
    subgraph SinkSide["Operator-visible sinks"]
        StderrNode["stderr: five records, access lines, ERROR traceback"]
        TerminalNode["Terminal scrollback: no file sink, no rotation"]
        CliNode["CLI stdout and exit status: summary lines, one-line errors"]
    end
    subgraph AbsentSide["Absent: no code, no config key, no stub"]
        NoMetricsNode["No metrics exporter or scrape endpoint"]
        NoTraceNode["No tracing SDK and no correlation id"]
        NoAlertNode["No alert rule, threshold engine or notifier"]
        NoHealthNode["No health, readiness or metrics route"]
        NoAggregationNode["No log aggregation, shipping or rotation"]
    end
    OperatorNode["Operator: the person who started the process"]
    BrowserNode -->|"HTTP request"| RequestNode
    RequestNode -->|"reads and writes"| StoreNode
    RequestNode --> DashNode
    RequestNode -->|"unhandled failure"| LoggerNode
    RequestNode --> HandlerNode
    DashNode -->|"four counts in HTML"| BrowserNode
    HandlerNode -->|"400, 404, 500 pages"| BrowserNode
    LoggerNode --> StderrNode
    StderrNode --> TerminalNode
    TerminalNode -->|"reading, not delivery"| OperatorNode
    CliNode -->|"reading, not delivery"| OperatorNode
    OperatorNode -->|"inspects the file directly"| StoreNode
    NoMetricsNode -.->|"absent"| DashNode
    NoTraceNode -.->|"absent"| RequestNode
    NoAlertNode -.->|"absent"| StderrNode
    NoHealthNode -.->|"absent"| RequestNode
    NoAggregationNode -.->|"absent"| TerminalNode
```

The shape to read from it: the application produces signals, but the only sink is a terminal, and the operator is a reader rather than a subscriber. A monitoring architecture would attach at three seams the code already exposes — the root logger (which receives every record by propagation), the WSGI layer (where a timer and a status counter would wrap the request), and the SQLite connection (where a trace callback would report statement timing) — without changing the domain layers.

#### 6.5.6.3 Alert Flow

**Figure 6.5.2 — From a request to a resolved incident**

The diagram follows the failure paths the handlers implement. Note the two exits that write no record — the 400 and the 404 — and the single point at which an operator becomes aware of a server-side failure: the stderr transcript, not the page the visitor saw.

```mermaid
flowchart TD
    StartNode["Request arrives on the bound address"]
    RouteNode{"Route and method match?"}
    NotFoundRouteNode["404 page inside the shell, no record written"]
    RedirectNode["302 to the task page for a read of a write-only action"]
    ViewNode["View runs: parser then one service call"]
    RowNode{"Service returned a row, a list or a value?"}
    NotFoundRowNode["404 page inside the shell, no record written"]
    ParseNode{"Parser reported errors?"}
    BadRequestNode["400 page naming the parameter, no record written"]
    WriteNode["Write commits, row read back, flash and 302"]
    FailNode{"Unhandled exception raised?"}
    LogNode["Flask handle_exception writes ERROR with the traceback"]
    ErrorPageNode["errors/500.html at 500, no traceback on the page"]
    ReadNode["Operator reads the stderr transcript"]
    LockNode{"Traceback reports a locked database?"}
    ContentionNode["R3: outlast the competing writer, retry once"]
    DataNode{"sqlite3 error or broken write invariant?"}
    RebuildNode["R5: rebuild with seed-db or init-db"]
    CodeNode["R1 then L5: reproduce in the suite, fix, re-run"]
    VerifyNode["Verify: total equals completed plus pending plus in progress"]
    StartNode --> RouteNode
    RouteNode -->|"no route"| NotFoundRouteNode
    RouteNode -->|"read of a write-only action"| RedirectNode
    RouteNode -->|"yes"| ViewNode
    ViewNode --> RowNode
    RowNode -->|"no"| NotFoundRowNode
    RowNode -->|"yes"| ParseNode
    ParseNode -->|"yes"| BadRequestNode
    ParseNode -->|"no"| WriteNode
    WriteNode --> FailNode
    FailNode -->|"no"| VerifyNode
    FailNode -->|"yes"| LogNode
    LogNode --> ErrorPageNode
    ErrorPageNode --> ReadNode
    ReadNode --> LockNode
    LockNode -->|"yes"| ContentionNode
    LockNode -->|"no"| DataNode
    DataNode -->|"yes"| RebuildNode
    DataNode -->|"no"| CodeNode
    ContentionNode --> VerifyNode
    RebuildNode --> VerifyNode
    CodeNode --> VerifyNode
```

#### 6.5.6.4 Dashboard Layout

**Figure 6.5.3 — The regions of `GET /` and the data behind each**

The layout is the whole of the system's operational reporting surface: four counts that are each a link, a task area whose only state distinction is empty versus populated, and a project panel. No region accepts a threshold, a time range or a refresh interval, because there is no series to query and no script on the page to poll with.

```mermaid
flowchart TB
    HeaderNode["base.html header: navigation to Dashboard, Tasks and Project"]
    FlashNode["partials/_flash.html: role=status on success, role=alert on error"]
    TitleNode["h1 Dashboard"]
    subgraph Grid["div.grid: four metric cards from dashboard_metrics"]
        CardTotal["Total tasks: links to /tasks"]
        CardDone["Completed: links to /tasks?status=completed"]
        CardPending["Pending: links to /tasks?status=pending"]
        CardProgress["In progress: links to /tasks?status=in_progress"]
    end
    subgraph TaskArea["section Tasks"]
        CreateNode["Create task button, rendered when the total is above zero"]
        TaskEmptyNode["No tasks yet, with the seed-db hint and the first-task button"]
    end
    subgraph ProjectPanel["section Project, read through get_project"]
        ProjectDetailsNode["Name, description, start and end dates through format_date"]
        ProjectEmptyNode["No project details yet, with the edit button"]
    end
    FooterNode["base.html footer"]
    HeaderNode --> FlashNode
    FlashNode --> TitleNode
    TitleNode --> Grid
    Grid --> TaskArea
    TaskArea --> ProjectPanel
    ProjectPanel --> FooterNode
    CardTotal -->|"renders the total as it arrives, zero included"| CreateNode
    CardDone -->|"renders a count, never a rate"| CardPending
    CreateNode -->|"shown instead of the empty state"| TaskEmptyNode
    ProjectDetailsNode -->|"shown instead of the empty state"| ProjectEmptyNode
```

Read together, the three diagrams state the section's finding: the product observes itself well enough to be operated by the one person at its terminal (Figure 6.5.3), it fails visibly rather than silently (Figure 6.5.2), and every capability that would turn those observations into monitoring — a series, a trace, an alert, a probe, an aggregated log — is absent by design rather than by oversight (Figure 6.5.1).

### 6.5.7 References

- `app/__init__.py` — the composition root: `create_app`, the `NOTSET`→`INFO` logger level (`:129-130`), the two start-up records (`:216-217`), the 400/404/500/405 handlers (`:182-214`), and the blueprint registration that fixes the twelve URL rules.
- `app/config.py` — the five configuration keys (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`), `DEFAULT_DATABASE = "instance/taskboard.sqlite3"`, and `resolve_database_path`; establishes that no logging, sampling or exporter setting exists.
- `app/db.py` — `get_db`/`close_db` and the per-context connection; `BUSY_TIMEOUT_SECONDS = 30.0` as the only time bound; `PRAGMA journal_mode = WAL`; the `Applied database schema from …` and `Seeded the sample dataset …` records; `unusable_database_error` and the one-line `ClickException`; the `init-db` and `seed-db` commands with their echoed summaries.
- `app/schema.sql` — the closed `status` set that makes the dashboard identity an invariant, the `created_at`/`updated_at` columns that are the only audit evidence, and the four indexes behind the aggregate reads.
- `app/services/metrics.py` — `dashboard_metrics()` and `total_task_count()`: the grouped aggregate plus `COUNT(*)` inside one deferred transaction with `rollback()` in `finally`, and the zero-filled four-key result.
- `app/blueprints/dashboard.py` — the single dashboard view, its two service calls and the absence of caching, which is why every count is fresh per render.
- `app/blueprints/tasks.py` — the abort sites and `_bad_request`, which define the 400 and 404 statuses that write no log record.
- `app/templating.py` — `reference_day()` cached once per request, and `app_path()` bound to `_PATH_ONLY_SERVER_NAME`, which keeps the shell and error pages renderable when `Host` cannot be encoded.
- `app/templates/dashboard.html` — the metric grid, the four card calls with their status links, and the empty-state branches.
- `app/templates/partials/_metric_card.html` — the card macro that prints a count with no separator, unit or percentage.
- `app/templates/partials/_flash.html` — the flash region: `success` rendered as `role="status"`, `error` as `role="alert"`.
- `app/templates/tasks/list.html` — the `total_count` result line, the second surface on which the unfiltered total is visible.
- `app/templates/errors/500.html`, `errors/400.html`, `errors/404.html` — the failure pages that render only the exception's code, name and description, and the 500 comment that states the monitoring gap in the product's own words.
- `app/static/css/app.css` — the single stylesheet that styles the metric cards, the flash region and the empty states; no script or external asset exists beside it.
- `seed.py` — `SAMPLE_DATA` and `seed_database()`, the source of the measured seeded figures (one project, five members, twelve tasks, eight comments) and of the printed summary line.
- `pyproject.toml` — the pytest and coverage configuration, including `fail_under = 85`, `branch = true` and `precision = 2`, which is the mechanism this section treats as improvement tracking.
- `requirements.txt` and `requirements-dev.txt` — the seven runtime pins and the test-time additions, establishing that no metrics, tracing, alerting or log-aggregation library is available.
- `.gitignore` — the `instance/`, `*.sqlite3` and `-wal`/`-shm`/`-journal` exclusions that define the database file and its sidecars as disposable.
- `tests/test_config.py` — the assertions that the start-up INFO record is visible, carries no database path, and that a caller-set `DEBUG` level is preserved (`:225-274`); the unusable-database cases.
- `tests/test_seed.py` — the assertion that the seed event record omits the database path (`:598-618`) and the idempotence check that repeats the summary line.
- `tests/test_dashboard.py` — the write-lock test proving a reader proceeds under a concurrent `BEGIN EXCLUSIVE` writer (`:712-749`), and the test driving an unhandled failure onto the 500 page.
- `app/` — the single package and the whole running product: configuration, data layer, five domain services, three blueprints, fourteen templates and the one stylesheet.
- `tests/` — the 503-case suite whose measured runtime (22.87 s) and coverage gate are cited as the improvement-tracking mechanism.
- `blitzy/documentation/` — the project's Technical Specifications and delivery guides, including the documented run command `flask --app app run --host 127.0.0.1 --port <port>` used in Runbooks R4, R5 and R7.
- Section 5.4 (Cross-Cutting Concerns) — the capability/gap matrix, the logging and tracing strategy and the measured performance baseline this section builds its operating procedures on.
- Section 6.1 (Core Services Architecture) — statement counts per route, the scalability and capacity bounds, and the recovery objectives referenced in Sections 6.5.3.5 and 6.5.4.3.
- No web sources were used; every figure in this section was read from the repository or measured on this checkout with Flask's test client, the CLI, or the development server.

## 6.6 Testing Strategy

### 6.6.1 Testing Scope and Applicability

Taskboard carries a substantial automated test suite, so the "not applicable" determination permitted for a simple library or tool is explicitly **not** invoked here. The product is a layered Flask 3.1.3 application — an HTTP surface of 11 application routes over 12 URL rules (see Section 6.3), a validation layer that parses every submission (`app/validation.py`), a service layer that owns all SQL (`app/services/`), a Jinja2 presentation layer of 14 templates, and a SQLite persistence layer (`app/schema.sql`, `app/db.py`) — and every one of those layers is pinned by executable assertions in `tests/`.

The suite comprises **503 collected test cases** written as **225 test functions** (95 of them decorated with `@pytest.mark.parametrize`, 168 `pytest.param` entries supplying readable case ids) in **eight test modules plus one fixture module**, totalling **8,260 lines**. Every case runs in one process, against a real SQLite file, with no network, no browser and no test double for the database.

#### 6.6.1.1 Suite Inventory

| Module | Lines | Cases | Subject pinned by the module |
| --- | --- | --- | --- |
| `tests/test_validation.py` | 1,123 | 141 | `app/validation.py` — every parser, bound and rejection message |
| `tests/test_tasks.py` | 2,388 | 130 | `app/blueprints/tasks.py` + `app/services/tasks.py` — list, create, edit, detail, status and assign actions |
| `tests/test_filters.py` | 1,213 | 107 | The three list filters, their 400 rejections, and `app/templating.py` deadline/date filters |
| `tests/test_seed.py` | 686 | 38 | `seed.py`, `SAMPLE_DATA`, schema `CHECK` bounds, and the `init-db`/`seed-db` CLI commands |
| `tests/test_project.py` | 795 | 28 | `project.view` + `app/services/projects.py` — the single-record upsert |
| `tests/test_dashboard.py` | 852 | 25 | `dashboard.index` + `app/services/metrics.py` — four cards, empty states, WAL read-through, the 500 page |
| `tests/test_comments.py` | 803 | 18 | `POST /tasks/<id>/comments` + `app/services/comments.py` — thread order, rejections, escaping |
| `tests/test_config.py` | 308 | 16 | `app/config.py` and factory start-up: mapping, environment, path resolution, log records, unusable database |
| `tests/conftest.py` | 92 | 0 | Shared fixtures only — `db_path`, `app`, `client`, `seeded_client` |
| **Total** | **8,260** | **503** | 723 `assert` statements across the eight modules |

#### 6.6.1.2 Test Level Matrix

| Level | What is exercised | Driver | Where |
| --- | --- | --- | --- |
| Pure unit | Parsers, filters, config mapping, seed loader — no client, no request, no template | Direct function calls with `werkzeug.datastructures.MultiDict` inputs | `test_validation.py`, `test_filters.py` (templating half), `test_config.py`, `test_seed.py` |
| In-process integration | Route → blueprint → service → SQLite → Jinja render, both halves verified (page and stored row) | `flask.Flask.test_client()`, `app.app_context()`, `app.db.get_db()` read-back | `test_tasks.py`, `test_project.py`, `test_dashboard.py`, `test_comments.py`, `test_filters.py` (HTTP half) |
| CLI integration | `init-db` and `seed-db` registration, output, log records, exit codes | `app.test_cli_runner()`, `capsys`, `caplog` | `test_seed.py`, `test_config.py` |
| Persistence and concurrency | Schema `CHECK`/`UNIQUE`/FK behaviour, idempotent rebuild, transaction joining, read under a write lock | Real `sqlite3` connections, a second connection holding `BEGIN EXCLUSIVE` | `test_seed.py`, `test_dashboard.py` |
| Failure paths | 400/404/405/500 handling inside the shell, no internals leaked | Monkeystrapped service raise, `PROPAGATE_EXCEPTIONS = False` | `test_dashboard.py`, `test_tasks.py` |

#### 6.6.1.3 Deliberate Non-Coverage

The suite is broad but bounded, and these gaps are facts about the repository rather than omissions in this document:

- **No browser automation, no live server, no E2E framework.** `requirements-dev.txt` pins no Playwright, Selenium, Cypress or Locust, and `tests/` contains no `subprocess`, no `werkzeug.serving`, and no threaded client. The application ships no JavaScript (`app/templates/base.html` states so), so there is no client behaviour a browser driver could add.
- **`Welcome.py` is never collected and never measured.** It sits at the repository root with a single `print("Welcome to Blitzy")` statement, is imported by nothing, and falls outside `testpaths = ["tests"]` and `coverage source = ["app"]`. A change to that string would pass every gate in the repository.
- **`seed.py` is tested but not measured.** 38 cases exercise it, yet `[tool.coverage.run] source = ["app"]` excludes it, so its coverage contribution appears in no report.
- **Static assets and templates are asserted only through rendered responses.** One test references the stylesheet path (`STYLESHEET_PATH = "/static/css/app.css"` in `tests/test_dashboard.py:141`); `app/static/css/app.css` itself (898 lines) has no unit test, and no test validates CSS or markup conformance.
- **No load, soak, mutation, fuzz or dependency-vulnerability tooling** is pinned or invoked; Section 6.6.4 and 6.6.5 record the resulting metric and security gaps.


### 6.6.2 Testing Approach

The suite is organised in three concentric bands. **Unit band** — modules with no web-framework object are called directly with plain mappings: `app/validation.py`, the `app/templating.py` filters, `app/config.py` and `seed.py`. **Integration band** — a real WSGI request travels route → blueprint → service → SQLite → Jinja render through `flask.Flask.test_client()`, and the effect is read back out of the database as well as out of the page. **End-to-end band** — multi-step journeys (create, then read the task on the detail page and in the list; change status from a filtered list and keep the filters) are asserted on rendered markup after real persistence.

#### 6.6.2.1 Unit Testing

**Frameworks and tools.** All seven test-time packages are exactly pinned in `requirements-dev.txt`, layered over the runtime pins through `-r requirements.txt`, each with a one-line rationale comment.

| Tool | Version | Role in the suite |
| --- | --- | --- |
| `pytest` | 9.1.1 | Runner: fixtures, parametrization, plain `assert`, `raises`, `monkeypatch`, `caplog`, `capsys` |
| `pytest-cov` | 7.1.0 | Runs the suite under coverage and applies the gate configured in `pyproject.toml` |
| `coverage` | 7.17.0 | Measurement engine, driven with branch measurement over `app` |
| `iniconfig`, `packaging`, `pluggy`, `Pygments` | 2.3.1, 26.3, 1.7.0, 2.21.0 | Configuration parsing, version comparison, hook machinery, assertion diff highlighting |

`pytest` is the only test framework: no `unittest`, no `unittest.mock`, no `pytest-flask`. `tests/conftest.py:7-11` records why — the fixtures build on Flask's own `app.test_client()`, so nothing needs a plugin or a live server — and a measured run shows exactly one plugin loaded (`plugins: cov-7.1.0`).

**Test organisation structure.** `tests/` is a flat package: nine files, no `__init__.py`, no sub-directories, no markers, no tiers. Each module owns one application concern and states it in its module docstring; every module imports only what it tests plus the shared fixtures. `conftest.py` holds no tests and four fixtures chained by dependency (Figure 6.6.2):

| Fixture | Yields | Isolation guarantee |
| --- | --- | --- |
| `db_path(tmp_path)` | `str(tmp_path / "taskboard.sqlite3")` | A database file unique to the test; no test touches `instance/taskboard.sqlite3` |
| `app(db_path)` | `create_app({"TESTING": True, "SECRET_KEY": "test-secret-key", "DATABASE": db_path})` | Private application on that empty file; no teardown hook is needed |
| `client(app)` | `app.test_client()` | Unseeded request driver |
| `seeded_client(app, db_path)` | `seed.seed_database(db_path)` then `app.test_client()` | The same application over a freshly seeded dataset |

The fixtures deliberately override neither `sys.path` nor the coverage gate: `pyproject.toml` owns both (`pythonpath = ["."]`, `addopts`), and `conftest.py:9-11` says so. Selection is by file path — `pytest tests/test_config.py` runs one module — never by marker.

**Unit-test boundaries.** Four modules are tested without a client, request, route or template:

- `app/validation.py` — every parser is handed the plain `MultiDict` a view would hand it, and **both halves of the answer are asserted**: the typed `values` mapping a service call receives and the `errors` mapping the form renders. Values are compared as whole mappings and messages as equal strings, never as substrings, so a rule that grew a second contradictory sentence fails (`tests/test_validation.py:11-14`).
- `app/templating.py` — the four filters are exercised inside `app.test_request_context("/tasks")`, with expected spellings derived from the same values the product reads.
- `app/config.py` — the mapping, its two environment variables, override precedence and path resolution are asserted against the module's own constants, plus the two start-up log records and the unusable-database message.
- `seed.py` — driven directly with no Flask application and no application context, because the loader opens its own connection; the tests do the same to read rows back (`tests/test_seed.py:1-9`).

**Mocking strategy.** There is no mocking framework anywhere in the tree; substitution is limited to pytest's `monkeypatch` applied to genuine process-level boundaries, and everything else is the real object.

| Boundary substituted | Mechanism | Example |
| --- | --- | --- |
| Environment variables | `monkeypatch.setenv` / `delenv`, with an autouse `clean_environment` fixture | `tests/test_config.py` — `DATABASE`, `SECRET_KEY` deleted with `raising=False` |
| Working directory | `monkeypatch.chdir(tmp_path)` | Proves a relative `DATABASE` resolves independently of the cwd |
| Clock | `monkeypatch.setattr(templating, "datetime", Clock)` and `monkeypatch.setattr(task_service, "date", SteppingDate)` | `SteppingDate.today()` returns one day later on every read, so a second read per request is detectable (`tests/test_filters.py:725-736`, `tests/test_tasks.py:1582-1597`) |
| Import graph | `monkeypatch.setattr(builtins, "__import__", import_refusing_seed)` plus `monkeypatch.delitem(sys.modules, "seed", raising=False)` | Proves `seed.py` imports nothing from Flask or `app`, and that a broken seed import stays a real error |
| Service binding, for an injected failure | `monkeypatch.setattr("app.blueprints.dashboard.dashboard_metrics", failing_metrics)` | The name the blueprint imported is patched, because patching `app.services.metrics` would leave the view on the working function (`tests/test_dashboard.py:772-783`) |
| Database | None — a real SQLite file per test; a second real `sqlite3` connection holds `BEGIN EXCLUSIVE` for the lock case | `tests/conftest.py:64-92`, `tests/test_dashboard.py:733` |
| Log records and CLI output | `caplog` and `capsys` over the real logger and the real `click` echo | `tests/test_config.py:238`, `tests/test_seed.py:269-274` |

No `unittest.mock`, `MagicMock`, `patch`, `responses`, `freezegun`, `factory_boy` or `hypothesis` import exists in any tracked `.py` file.

**Code coverage requirements.** Instrumentation is declared once, in `pyproject.toml`, and applies to every invocation of `pytest` from the repository:

```toml
addopts = "--cov=app --cov-branch --cov-report=term-missing"
[tool.coverage.run]  branch = true   source = ["app"]
[tool.coverage.report] fail_under = 85  precision = 2
```

- **Branch measurement is mandatory** (`branch = true`), so an `if` whose untaken arm is never exercised lowers the reported figure.
- **The floor is 85% and lives in one place.** `addopts` deliberately carries no `--cov-fail-under` copy (`pyproject.toml:13-14`).
- **`precision = 2` makes the gate honest**: at the default precision of 0 a total between 84.5% and 85% would round up to 85 and pass while reporting the floor as unmet (`pyproject.toml:22-24`).
- **Two exclusions only**: `pragma: no cover` and the `if __name__ == "__main__":` guard.
- **Measured result**: 99.62% of `app/` — 832 statements with 2 missed, 228 branches with 2 partial — from 503 passing cases.

**Test naming conventions.** Every case is a module-level function whose name is an English sentence about behaviour, never about implementation:

| Convention | Example |
| --- | --- |
| `test_<subject>_<expected behaviour>` | `test_a_completed_task_is_never_overdue`, `test_second_project_post_updates_the_same_row` |
| Indicative names, 27–70 characters, no classes | `test_create_task_writes_the_row_and_confirms_it` |
| Parameter ids in kebab case, read as the case being run | `pytest.param("31-10-2026", id="day-first")`, `id="past-the-64-bit-bound"` |
| A docstring stating the rule and what a failure means | `test_dashboard_reads_through_a_write_lock_held_by_another_connection` explains the WAL rationale |
| Helpers never start with `test_` | `valid_task_form`, `task_row`, `expected_counts`, `read_dashboard`, `stored_project` |

**Test data management.** The suite holds no fixture files and no fixed dataset of its own:

- **One database per test**, created inside pytest's `tmp_path`; no module- or session-scoped state exists, so cases are order-independent.
- **Dataset from the product's own loader.** Expectations derive from `seed.SAMPLE_DATA` and from the rows the seed wrote: task ids are looked up by title, member ids come from the same service the application uses, and deadline buckets are recomputed from stored deadlines (`tests/test_tasks.py:13-18`, `tests/test_filters.py:1-14`).
- **Dates derive from `date.today()`**, because `SAMPLE_DATA` stores day offsets; `seed_day` in `tests/test_seed.py` recovers the loader's reference day instead of reading the clock twice.
- **Deliberate literals are contract vocabulary, not data.** Message sentences, `FIELD_LIMITS` bounds (120/200/2000/1000), the three status labels, `SOON_WINDOW_DAYS = 6` and the `\u00b7` deadline separator are spelled out so a silent change fails a test (`tests/test_validation.py:36-67`, `tests/test_tasks.py:66-94`).
- **Sentinels are provably absent from the dataset.** `NEW_TASK_TITLE` is asserted not to be a seeded title; `UNKNOWN_ID = 9999` names nothing; `SQLITE_INTEGER_MAX = 2**63 - 1` and `SQLITE_INTEGER_OVERFLOW = 2**63` bracket the bindable range.
- **Locale-independence.** Month spellings come from one tuple in `tests/conftest.py:47-60`, never from `strftime("%b")`, so a host whose `LC_TIME` differs cannot fail a correct render.

#### 6.6.2.2 Integration Testing

**Service integration test approach.** Integration is proved in process, over a real database, with no double in the path. The request driver is the same client a browser would talk to — `flask.testing.FlaskClient` — and 316 fixture references in the suite route requests through `client` or `seeded_client`. After a write, the module re-reads the row with `app.db.get_db()` (helpers `task_row`, `task_count`, `project_row_count`, `stored_tasks`), so "a page that reports a change nothing stored" and "a row that changed while the page says nothing did" are both caught (`tests/test_tasks.py:6-9`). Services are also called directly inside `app.app_context()` when the subject is the service rather than a screen: `metrics.total_task_count()` and `metrics.dashboard_metrics()` are asserted to agree with the rendered cards and with a raw row count (`tests/test_dashboard.py:660-703`).

**API testing strategy.** The application exposes no JSON API (Section 6.3); its contract is HTML forms, redirects and status codes. Tests assert that contract directly:

| Contract element | Assertion style | Evidence |
| --- | --- | --- |
| Success is post/redirect/get | Status plus exact `Location`, then a `GET` of it | `assert_redirects_to(response, f"/tasks/{created_id}")` |
| Rejection re-renders at 200 | Message beside the field, submitted text preserved, row count unchanged | `test_rejected_create_rerenders_with_its_message` |
| Quick actions reject out of set | 400 page naming the parameter, nothing written | `test_an_invalid_filter_value_is_rejected_naming_its_parameter` |
| Unknown task | 404 taken **before** the body is parsed | `test_add_comment_reports_an_unknown_task_as_none` |
| Write-only reads | `GET`/`HEAD` of a `POST`-only action redirects to the task, other methods keep the 405 | `test_a_read_of_a_write_only_action_lands_on_its_task`, `test_a_method_mismatch_outside_the_task_actions_keeps_the_405` |
| Flash messages | Success flash text on the destination page, one `get_flashed_messages` call per render | Six flashes across `test_tasks.py`, `test_project.py`, `test_comments.py` |

**Database integration testing.** Every schema-level and transaction-level rule the product depends on has an executable case: member name/role length `CHECK` bounds and project date shape/calendar `CHECK`s (`tests/test_seed.py:457-516`), the `CHECK (id = 1)` single-project upsert proved by reading the row count after two posts (`test_second_project_post_updates_the_same_row`), comment orphan-freedom via `LEFT JOIN`, `ON DELETE CASCADE` behaviour, idempotency of `seed_database` across two runs by `(COUNT(*), MAX(id))`, `init-db` emptying all four tables, the refusal of member ids past SQLite's signed 64-bit range (`2**63`), and two transaction cases: `dashboard_metrics()` **joins** a `BEGIN DEFERRED` the caller already opened rather than starting a second (`tests/test_dashboard.py:678-703`), and a dashboard read succeeds while another connection holds `BEGIN EXCLUSIVE`, because the connection runs in WAL mode (`tests/test_dashboard.py:712-749`).

**External service mocking.** None is needed, and none exists. The product makes no outbound call — no HTTP client, no SMTP client, no broker, no cloud SDK appears in `app/` or `seed.py` — and the only network-adjacent import in the whole tree is `urllib.parse` inside `tests/test_tasks.py:39`, used to parse redirect locations. The single deliberate substitution of a collaborating function is the injected `dashboard_metrics` failure that proves the 500 page leaks nothing.

**Test environment management.** There is no environment to provision: no container, no database server, no service to start, no environment variable required. Each test builds its own application from an explicit configuration mapping, so the process environment cannot leak in — and `tests/test_config.py` goes further, deleting `DATABASE` and `SECRET_KEY` in an autouse fixture so that a developer shell that happens to export them cannot change a result. `TESTING = True` is set by the fixture; the one case that needs the served behaviour flips `PROPAGATE_EXCEPTIONS = False` for itself (`tests/test_dashboard.py:780-783`).

#### 6.6.2.3 End-to-End Testing

**E2E test scenarios.** "End-to-end" in this repository means the complete request lifecycle in one process — HTTP request through routing, blueprint, service, SQLite and template to the HTML body a reviewer would receive — not a browser session. The journeys below are each asserted across more than one screen or store.

| Scenario | Modules | What proves completion |
| --- | --- | --- |
| Create a task, then read it on the detail page and in the list | `test_tasks.py` | 302 to `/tasks/<id>`, row values equal the posted form, flash text and title visible on the target page |
| Change status from a filtered list and keep the filters | `test_tasks.py` | Hidden `filter_*` inputs harvested from the rendered row form, posted back, redirect carries the same query string |
| Save project details twice | `test_project.py` | One row only; second post updates row 1; every stored field read back field by field |
| Add a comment to a conversation | `test_comments.py` | One row, position oldest-last, list comment count rises by one, flash on the detail page |
| Empty states before any data exists | `test_dashboard.py`, `test_project.py`, `test_tasks.py` | Both dashboard empty states, dashboard cards all zero, list offers to create the first task |
| Error pages inside the shell | `test_dashboard.py`, `test_tasks.py` | 400/404/500 render within `base.html` with their own `h1` and a way back; no exception text |

**UI automation approach.** No browser driver is used or pinned. The rendered HTML **is** the assertion interface: modules parse it with small text helpers (`opening_tag`, `tag_attributes`, `label_text`, `input_value`, `selected_option_text`, `hidden_inputs`, `table_row`, `location_path`) and assert semantics rather than markup accident — scoped column headers, label/control association, `aria-current="page"` on the active nav link, `novalidate` and `required` on forms, error paragraphs addressing their field by id, and hidden inputs harvested from the page and posted back verbatim "so they exercise the control a reviewer clicks rather than a naming scheme invented here" (`tests/test_tasks.py:19-24`). Because the application ships no JavaScript, there is no behaviour left for a driver to automate; if a JavaScript layer were added, the suite would need a new tier it does not currently have.

**Test data setup and teardown.** Setup is the fixture chain: an empty database for empty-state cases, `seeded_client` for the twelve-task dataset (`seed.seed_database(db_path)` inside the fixture). There is no teardown code anywhere — `tmp_path` is removed by pytest, the application's connection is closed by the `teardown_appcontext` handler the product already registers, and the `-wal`/`-shm` sidecars disappear when the last connection closes. A seeded database measures 40,960 bytes, so the whole suite's disk footprint is a few megabytes of transient files.

**Performance testing requirements.** No timing assertion exists in the suite, and that is deliberate: `test_dashboard.py:727-730` records that the clock describes the host rather than the product, so the WAL case asserts status, cards and the absence of the failure page rather than elapsed time. The reference baseline below was measured on the inspection host against the seeded board with 200 iterations per path, and is recorded for regression comparison, not as a gate:

| Path | Status / body | Median | p98 |
| --- | --- | --- | --- |
| `GET /` | 200 / 1,912 B | 1.04 ms | 1.21 ms |
| `GET /tasks` | 200 / 18,907 B | 1.62 ms | 2.03 ms |
| `GET /tasks?status=completed` | 200 / 6,949 B | 1.33 ms | 2.28 ms |
| `GET /project` | 200 / 2,735 B | 1.00 ms | 1.18 ms |

Full-suite wall time is the only performance figure the repository actually enforces in practice: 503 cases complete in **20.3 s** without instrumentation and **25.2 s** under the coverage gate.

**Cross-browser testing strategy.** Not applicable, and the reason is structural rather than a gap in effort: every response is server-rendered HTML 5 with one stylesheet (`app/static/css/app.css`, 898 lines, a single `@media (max-width: 640px)` breakpoint at line 862), no script element, no inline handler, no `url()` and no `@import`. There is therefore no client-side execution path where browsers could diverge; the browser-dependent surface is limited to CSS layout, which no test asserts and which no browser matrix is pinned for. The nearest equivalent assurance the suite offers is that every page is exercised through the same HTTP contract, so a browser-independent structural defect (a scoped header list that breaks, a missing form action, an empty state that disappears) is caught before a browser is involved.


### 6.6.3 Test Automation

Automation in this repository stops at the test runner. The suite is fully automated and self-contained, but nothing schedules it: there is no pipeline configuration and no hook that invokes it.

**CI/CD integration.** The tree holds 54 tracked files, and the only one that carries tool configuration is `pyproject.toml`. There is no `.github/` directory, no `.gitlab-ci.yml`, no `azure-pipelines.yml`, no `Jenkinsfile`, no `tox.ini`, no `Makefile`, no `noxfile.py`, no pre-commit configuration and no Dockerfile, so no server ever runs the suite on a push. The verification sequence is documented for a human operator in the Project Guide (`blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md`), reproduced in the table below, and its last stage is the gate.

| Stage | Documented command | Blocks on |
| --- | --- | --- |
| Environment | `python3 -m venv .venv` then `./.venv/bin/python -m pip install -r requirements-dev.txt` | 14 exact pins installing cleanly |
| Dependency sanity | `pip check` | `No broken requirements found.` |
| Byte-compile check | `python3 -m compileall -q app seed.py Welcome.py` | Any syntax error in shipped modules |
| Workflow smoke | `flask --app app init-db`, `flask --app app seed-db` | CLI registration and schema apply |
| **Gate** | `./.venv/bin/python -m pytest` from the repository root | Any failing case or coverage below 85% |

**Automated test triggers.** The only trigger is the operator invocation above, which the Project Guide names as the last step of every change. Two behaviours make that invocation reliable wherever it is issued: `rootdir` is discovered from `pyproject.toml` (`configfile: pyproject.toml`), so the suite also runs when started from `tests/` — measured at 503 passing cases in 20.85 s from inside that directory — and `pythonpath = ["."]` keeps `app` and `seed` importable under both `python -m pytest` and a bare `pytest`. Inside the suite, each test triggers a fresh `create_app()` through the `app` fixture, which is also what re-arms the schema bootstrap, the logger level and the SQLite pragmas for every case.

**Parallel test execution.** The suite runs serially. No executor is pinned — `requirements-dev.txt` contains no `pytest-xdist` or `pytest-forked` — and a measured run reports exactly one plugin, `cov-7.1.0`. What makes parallelism *possible* without redesign is the fixture design: no module- or session-scoped fixture exists, every case receives its own `tmp_path` database, and no test writes outside it, so the 503 cases share no state. Serial wall time measured on the inspection host: **20.3 s** with `--no-cov`, **25.2 s** under the coverage gate.

**Test reporting requirements.** Reporting is terminal-only by configuration: `addopts = "--cov=app --cov-branch --cov-report=term-missing"` plus `show_missing = true` in `[tool.coverage.report]`. Every run therefore prints a per-module table of statements, misses, branches, partial branches, percentage and the uncovered line numbers, followed by the total and one verdict line:

```text
TOTAL   832   2   228   2   99.62%
Required test coverage of 85.0% reached. Total coverage: 99.62%
```

No machine-readable report is produced — there is no `--cov-report=xml`, `--cov-report=html` or `--junitxml` in the configuration — and the artefacts a run does create are gitignored: `.coverage`, `.coverage.*`, `coverage.xml`, `htmlcov/` and `.pytest_cache/` are all listed in `.gitignore`. The verdict line is the reporting contract: it states the floor, the total and the outcome, and it is the same line that decides the exit code.

**Failed test handling.** No failure-shortening option is configured — `addopts` carries no `-x`, no `--maxfail`, no `-W error` and no `filterwarnings` setting — so a run always executes every case and reports the full count. Exit codes are the whole failure protocol, and the two failure modes are distinct:

| Situation | Exit code | Output signature |
| --- | --- | --- |
| A case fails | 1 | pytest's failure report; `Pygments` highlights the assertion difference |
| All cases pass but coverage is under the floor | 1 | `FAIL Required test coverage of 85.0% not reached. Total coverage: <n>%` |
| Everything passes | 0 | `Required test coverage of 85.0% reached. Total coverage: <n>%` |

The middle row is measured, not theoretical: `pytest tests/test_config.py -q` prints `16 passed in 0.31s` and still exits 1, because 36.98% of `app/` was measured. The documented escape hatch for a single-module run is `--no-cov` (`pytest tests/test_config.py -q --no-cov`, measured exit 0), which the Project Guide lists alongside the gate command. No retry, rerun or auto-quarantine behaviour exists: `pytest-rerunfailures` is not pinned and there is no plugin to provide it.

**Flaky test management.** There is no quarantine list, no `skip`, no `xfail` and no conditional-skip marker anywhere — `pytest.mark.parametrize` is the only mark used in the entire suite. Flakiness is instead designed out, case by case:

| Common flake source | Countermeasure in this suite | Evidence |
| --- | --- | --- |
| Shared database state between cases | One SQLite file per test under `tmp_path`; no session- or module-scoped fixture | `tests/conftest.py:64-92` |
| Wall clock crossing a day boundary | Expectations derive from `date.today()`; `SAMPLE_DATA` stores offsets, not dates; `seed_day` recovers the loader's reference day | `tests/test_seed.py`, `tests/test_validation.py:154-160` |
| A second clock read inside one request | `SteppingDate` returns a later day on each read, so a second read fails the test rather than passing by luck | `tests/test_tasks.py:1582-1597`, `test_the_deadline_reference_day_is_read_once_per_request` |
| Host locale | Month spellings come from one fixed tuple, never `strftime("%b")` | `tests/conftest.py:36-60` |
| Ambient environment variables | Autouse fixture deletes `DATABASE` and `SECRET_KEY` | `tests/test_config.py` |
| Network or external service | None is contacted by the product or by any test | absence of any HTTP client in `app/`, `seed.py`, `tests/` |
| Timing-sensitive assertions | No timing assertion exists; the WAL case asserts status and content only | `tests/test_dashboard.py:727-730` |

Five consecutive full runs in the same environment each reported `503 passed`, with total wall time varying between 20.27 s and 25.24 s depending on whether coverage was active.


### 6.6.4 Quality Metrics

#### 6.6.4.1 Code Coverage Targets

| Metric | Target | Configured in | Measured on this checkout |
| --- | --- | --- | --- |
| Statement + branch coverage of `app/` | ≥ 85.00% | `pyproject.toml` `[tool.coverage.report] fail_under = 85`, `precision = 2` | **99.62%** (832 statements, 2 missed; 228 branches, 2 partial) |
| Branch measurement | On | `[tool.coverage.run] branch = true` | Two partial branches reported |
| Missing-line reporting | On | `[tool.coverage.report] show_missing = true` | Line numbers printed per module |
| Measurement scope | `app` package only | `[tool.coverage.run] source = ["app"]` | `seed.py`, `Welcome.py`, templates and CSS unmeasured |

Per-module figures from the gated run:

| Module | Statements | Branches | Coverage |
| --- | --- | --- | --- |
| `app/__init__.py` | 65 | 8 | 100.00% |
| `app/blueprints/dashboard.py`, `project.py` | 9 / 22 | 0 / 6 | 100.00% / 100.00% |
| `app/blueprints/tasks.py` | 119 | 32 | 100.00% |
| `app/config.py`, `app/models.py` | 14 / 59 | 4 / 0 | 100.00% / 100.00% |
| `app/db.py` | 69 | 8 | 97.40% |
| `app/services/tasks.py`, `projects.py`, `metrics.py`, `comments.py` | 90 / 21 / 24 / 26 | 30 / 2 / 4 / 6 | 100.00% each |
| `app/services/members.py` | 16 | 6 | 90.91% |
| `app/templating.py`, `app/validation.py` | 108 / 190 | 46 / 76 | 100.00% / 100.00% |

Two residuals account for the gap between 99.62% and 100%, and both are unreachable-by-construction rather than untested behaviour: `app/db.py:216` — the `return False` arm of `ensure_schema()` taken when the `task` table already exists, which no test reaches because every fixture starts on a fresh file — and `app/services/members.py:57` — the `return None` arm of `get_member()` for a `None` member id, which callers rule out in `app/validation.py` before the call.

#### 6.6.4.2 Test Success Rate Requirements

The required success rate is **100% of collected cases**, with no tolerance band and no allow-list: the suite contains no `skip`, no `xfail` and no `skipif` marker, so a case that cannot pass is a defect rather than an expected exception. The measured state is **503 collected, 503 passed** on every one of five consecutive full runs, with per-module totals of 141 (`test_validation`), 130 (`test_tasks`), 107 (`test_filters`), 38 (`test_seed`), 28 (`test_project`), 25 (`test_dashboard`), 18 (`test_comments`) and 16 (`test_config`). Collection itself is part of the metric: `--collect-only -q` reports `503 tests collected in 0.06s`, so a deleted or renamed test surfaces as a count change rather than as a quietly smaller run.

#### 6.6.4.3 Performance Test Thresholds

No performance threshold is gated. The suite asserts no latency, and `tests/test_dashboard.py:727-730` states the reason explicitly: elapsed time describes the host rather than the product. The figures below are the recorded baseline for regression comparison, measured here against the seeded twelve-task board over 200 iterations per path; the only time bound the product itself enforces is `BUSY_TIMEOUT_SECONDS = 30.0` for SQLite lock contention (`app/db.py:62`), which no test waits out because the WAL read path does not block.

| Metric | Baseline | Tolerance |
| --- | --- | --- |
| `GET /` median / p98 | 1.04 ms / 1.21 ms | None gated; compare against this baseline |
| `GET /tasks` median / p98 | 1.62 ms / 2.03 ms | None gated |
| `GET /project`, `GET /tasks/<id>` median | 1.00 ms / 1.22 ms | None gated |
| Full suite wall time | 20.3 s (`--no-cov`), 25.2 s (gated) | None gated; a sustained rise signals fixture or I/O regression |

#### 6.6.4.4 Quality Gates

| Gate | Condition | Enforcement | On failure |
| --- | --- | --- | --- |
| Test pass gate | All 503 collected cases pass | Implicit in `pytest` exit code | Exit 1; failure report printed |
| Coverage gate | Total ≥ 85.00% over `app/` with branch measurement | `fail_under = 85`, `precision = 2`, applied by `pytest-cov` on every invocation | Exit 1 with `FAIL Required test coverage of 85.0% not reached` |
| Measurement-integrity gate | The printed total is the number compared against the floor | `precision = 2` prevents 84.5–85% rounding up to a pass | Exit 1 as above |
| Collection gate | All eight modules import and collect | A collection error aborts the run before the gate | Exit 1; no coverage verdict |
| Documentation gate | Every test module carries a docstring stating the rule under test | Convention, not enforced by tooling | Review-time only |

There is no lint, type-check, format or dependency-audit gate: no `ruff`, `flake8`, `black`, `isort`, `mypy`, `pyright`, `pip-audit` or `bandit` is pinned or configured anywhere in the tree, so the state of the code outside the coverage-measured `app/` package is governed only by review.

#### 6.6.4.5 Documentation Requirements

The suite documents itself, and the convention is dense enough to treat as a requirement:

- **Module docstrings state the rule and the failure they catch**, not the mechanics — `tests/test_tasks.py:1-30` lists the three conventions the module holds itself to, `tests/test_filters.py:1-14` names the two mistakes a filter bar makes easy to ship, `tests/test_dashboard.py:1-14` explains why numbers are read out of the rendered cards rather than the database.
- **Non-obvious constants carry the reason they exist**, such as the NUL explanation in `tests/test_validation.py:69-73` and the middle-dot separator in `tests/test_tasks.py:80-83`.
- **Expected message text is transcribed, not imported.** All sixteen sentences live in `tests/test_validation.py:36-60` with a comment stating that a reworded sentence must fail the suite and be reviewed (`:36-41`).
- **Shared rules live in exactly one place**: the month spelling tuple in `tests/conftest.py:36-60` names itself as the suite's single statement of the rule, and notes the one authorised copy in `tests/test_dashboard.py`, which imports no Flask module.
- **Operating instructions are external to the code**: `README.md` is a 17-byte placeholder that documents nothing, so the runnable commands (gate, single module with `--no-cov`, collection listing) are recorded only in the Project Guide.


### 6.6.5 Security Testing Requirements

The application has no authentication, no session identity and no authorization layer (Section 6.4), so the security surface the suite can meaningfully test is the one that remains: output encoding, input-boundary rejection, integer bind safety, and failure responses that leak no internals. Each of those has executable coverage.

#### 6.6.5.1 Controls With Test Coverage Today

| Control | What the suite asserts | Where |
| --- | --- | --- |
| Output encoding (XSS) | A body, a title and a description of `<script>alert(1)</script>` are **stored verbatim and rendered escaped** — the raw tag is absent, the `&lt;script&gt;` form present | `tests/test_comments.py:772-796`, `test_a_task_title_is_escaped_when_rendered`, `test_description_with_markup_is_stored_verbatim_and_rendered_escaped` |
| Server-rendered text fidelity | Project name, description and member names compared against `html.escape(...)` of the stored value | `tests/test_dashboard.py:464-465`, `:621` |
| Failure responses leak nothing | The 500 page is asserted to contain no traceback text, no exception class, no injected failure message and no `.py` filename | `tests/test_dashboard.py:805-806`, `:840-842` |
| Input rejection is fail-closed | A filter value outside its closed set is a 400 naming the parameter rather than being silently ignored; an unknown deadline bucket makes the query refuse rather than fall back to "all" | `test_an_invalid_filter_value_is_rejected_naming_its_parameter`, `test_the_query_refuses_a_deadline_bucket_outside_the_four` |
| Integer bind safety | Ids past SQLite's signed 64-bit range (`2**63`) and ASCII-digit runs past the conversion limit are answered as unknown/no-op, never bound | `tests/test_tasks.py:113-114`, `:2268`, `tests/test_validation.py:127`, `tests/test_comments.py:84` |
| Control-character stripping | A NUL inside a submitted value is removed while trimming, the length check is measured after removal, and a value of only NUL is treated as missing | `test_project_description_drops_the_nul_character`, `test_task_text_drops_the_nul_character`, `test_task_title_of_only_a_nul_character_is_required` |
| 404 before parse | A post aimed at a task that does not exist is answered 404 before the body is parsed, so no validation message confirms or denies field-level detail | `test_add_comment_reports_an_unknown_task_as_none`, `test_a_mutation_on_an_id_beyond_the_integer_range_writes_nothing` |
| Write-method discipline | Reads of the three write-only actions redirect to the task; other method mismatches keep the 405 | `test_a_read_of_a_write_only_action_lands_on_its_task`, `test_a_method_mismatch_outside_the_task_actions_keeps_the_405` |
| Session-cookie configuration | The five configured keys are asserted as an exact set, which pins `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SAMESITE = "Lax"` and makes any addition visible | `tests/test_config.py:41-48` (`MAPPING_KEYS`) |
| Architectural integrity | `seed.py` is proved to import nothing from Flask or `app`, by substituting `builtins.__import__` and clearing `sys.modules` | `tests/test_seed.py` (`refuse_the_import_of_seed`) |

#### 6.6.5.2 Controls Without Test Coverage

| Control | Status in the suite | Consequence |
| --- | --- | --- |
| SQL injection | No injection test exists | Protection is structural: every statement binds parameters (`app/services/tasks.py:39-41` states no user string reaches SQL as text). Verification is by inspection, not by assertion |
| CSRF | No test, and no anti-forgery token in any form | Documented as deliberate in `app/templates/project.html:45-48`: the application holds no credential to forge and is reachable only from loopback |
| Authentication and authorization | None to test — no login route, no identity, no role check in the codebase | Section 6.4 records the consequence; no test asserts behaviour that does not exist |
| Security headers | None asserted; responses carry no CSP, `X-Frame-Options`, `X-Content-Type-Options`, HSTS or `Referrer-Policy` | Header regressions and omissions are both invisible to the suite |
| Transport security | None asserted; `SESSION_COOKIE_SECURE` is not set, so the flash cookie is sent over plain HTTP | Acceptable only inside the documented loopback boundary |
| Dependency and secret scanning | No `pip-audit`, `safety`, `bandit` or secret scanner is pinned | 14 pinned dependencies are reviewed by version pinning alone |
| Fuzzing / property-based testing | No `hypothesis`; no randomized inputs | Boundary coverage comes from 168 hand-written `pytest.param` cases instead |

#### 6.6.5.3 Requirements If the Trust Boundary Changes

The suite as written validates the loopback-only, single-operator deployment the Project Guide documents. Exposing the application beyond that host would require, at minimum, tests the repository does not contain: an authentication and session-lifecycle suite; an authorization matrix proving every route is gated; a CSRF test per state-changing form; a header assertion set covering CSP, frame and content-type policies; `SESSION_COOKIE_SECURE` coverage under HTTPS; and an added dependency-audit stage in the run sequence. None of these can be written against the current code without first adding the controls themselves, because the products they would assert are absent.


### 6.6.6 Test Environment and Resource Requirements

The test environment is a single Python process on a developer host. Nothing is provisioned, nothing is started, and nothing is contacted over a network.

#### 6.6.6.1 Environment Requirements

| Requirement | Value | Source |
| --- | --- | --- |
| Interpreter | CPython ≥ 3.12 (measured 3.12.3) | `requires-python = ">=3.12"` in `pyproject.toml` |
| Test packages | `pytest` 9.1.1, `pytest-cov` 7.1.0, `coverage` 7.17.0, `iniconfig` 2.3.1, `packaging` 26.3, `pluggy` 1.7.0, `Pygments` 2.21.0 | `requirements-dev.txt` (exact `==` pins) |
| Runtime packages | Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0 | `requirements.txt`, pulled in by `-r requirements.txt` |
| SQLite | ≥ 3.24 for the project upsert; measured 3.45.1 | `app/services/projects.py` comment; host |
| External services | None — no database server, no broker, no SMTP, no HTTP dependency | No client library in `app/`, `seed.py`, `tests/` |
| Filesystem | A writable temporary directory; no other path is touched | `tmp_path` in `tests/conftest.py:64-66` |
| Working directory | Any — `rootdir` is found from `pyproject.toml`; the documented invocation is the repository root | Measured: suite also green when launched from `tests/` |

Two environment variables are read by the product, `DATABASE` and `SECRET_KEY` (`app/config.py`), and the suite makes itself independent of both: the `app` fixture passes `DATABASE` and `SECRET_KEY` in the explicit configuration mapping, and an autouse `clean_environment` fixture deletes both from the process environment with `raising=False` so a developer's shell cannot influence a result. No other variable is read by product code or by any test.

#### 6.6.6.2 Per-Test Wiring

Each case receives its own environment, assembled by the four chained fixtures (Figure 6.6.2):

| Stage | Object created | Cost |
| --- | --- | --- |
| `db_path` | A path inside a fresh `tmp_path` directory | Negligible |
| `app` | `create_app(...)` — config mapping, `makedirs`, connection factory, templating, schema bootstrap, three blueprints, four error handlers | One DDL script execution per test |
| `client` | `app.test_client()` over an empty schema | Negligible |
| `seeded_client` | `seed.seed_database(db_path)` then `app.test_client()` — 1 project, 5 members, 12 tasks, 8 comments | One full dataset insert, 40,960-byte database |

The schema bootstrap makes the per-test cost explicit: `ensure_schema()` applies `app/schema.sql` whenever the `task` table is absent, so every fresh `tmp_path` database begins as an empty, fully constrained schema of four tables and four secondary indexes. That same behaviour is why `app/db.py:216` (the "already initialised" return) is never exercised by the suite.

#### 6.6.6.3 Resource Requirements

Measured on the inspection host (80 logical cores available, single-process run):

| Resource | Measured | Note |
| --- | --- | --- |
| Wall time, gated run | 24.83–28.25 s | Includes coverage instrumentation and report |
| Wall time, `--no-cov` | 20.27–23.00 s | Same 503 cases |
| Peak resident memory | 55 MiB | One process, no parallelism, no worker pool |
| CPU | One core | Suite is serial; no executor is pinned |
| Disk, transient | 40,960 bytes per seeded database | One file per test under `tmp_path`, removed by pytest |
| Disk, persistent | `.coverage` and `.pytest_cache/` at the repository root | Both gitignored |

A single-core runner with ~256 MiB available and a writable temporary directory is sufficient for the documented gate. The suite needs no cache warm-up, no service readiness wait and no retry window, because it depends on nothing outside the interpreter.

#### 6.6.6.4 Isolation and Side Effects

- **No test touches the operator's data.** `instance/taskboard.sqlite3` is never opened by the suite; the fixture comment states the guarantee and `.gitignore` excludes the path and its `-wal`/`-shm`/`-journal` sidecars.
- **No teardown code exists** because none is needed: pytest removes `tmp_path`, the product's own `teardown_appcontext` handler closes the cached connection, and the WAL sidecars are checkpointed away when the last connection closes.
- **Run artefacts are confined to `.coverage` and `.pytest_cache/`**, both ignored, so `git status --porcelain` stays empty after a gated run.
- **Locale and timezone independence** is asserted rather than assumed: month names come from a fixed tuple, and dates derive from `date.today()` instead of a hardcoded calendar day.


### 6.6.7 Example Test Patterns

Six patterns carry almost every assertion in the suite. Each is short enough to copy, and each is used in the module named beside it.

| Pattern | Used for | Location |
| --- | --- | --- |
| Direct parser call, both halves asserted | Unit rules in `app/validation.py` | `tests/test_validation.py` |
| Parametrized boundary table with named ids | Bounds, malformed shapes, closed sets | `tests/test_validation.py`, `tests/test_tasks.py` |
| Post, assert redirect, read the row back | Every write in the product | `tests/test_tasks.py`, `tests/test_project.py` |
| Patched clock | Single-reference-day and deadline-window rules | `tests/test_tasks.py`, `tests/test_filters.py` |
| Injected service failure | The 500 page's information discipline | `tests/test_dashboard.py` |
| Real second connection holding a lock | WAL read-through and transaction joining | `tests/test_dashboard.py` |

**Unit rule, both halves asserted.** The parser is handed the mapping a view would build, and the typed values and the error mapping are compared whole — never as substrings.

```python
values, errors = validation.parse_task_form(form)
assert values == {"title": "Ship the release", "status": "pending", ...}
assert errors == {"title": "Enter a task title."}
```

**Parametrized boundary table.** Each row is a case with a name that reads as the rule it proves, so a failure names the boundary rather than a line number.

```python
pytest.param("2026-02-30", MSG_INVALID_DATE, id="february-thirtieth")
pytest.param("2026-W43-1", MSG_INVALID_DATE, id="iso-week-date")
```

**Write, redirect, read back.** The page and the row are both asserted, because a page that reports a change nothing stored and a row that changed while the page says nothing did are different defects.

```python
response = seeded_client.post("/tasks", data=form)
assert_redirects_to(response, f"/tasks/{task_id_for(app, form['title'])}")
assert task_row(app, created_id)["title"] == form["title"]
```

**Patched clock.** A `date` subclass hands out the next day on every read, so a second clock read inside one request fails the test instead of passing by luck.

```python
monkeypatch.setattr(templating, "datetime", Clock)
monkeypatch.setattr(task_service, "date", SteppingDate)
assert len(reads) == 1
```

**Injected failure.** The name the blueprint imported is patched, then the page is asserted to contain the shell, the `h1` and a way back — and none of the exception.

```python
monkeypatch.setattr("app.blueprints.dashboard.dashboard_metrics", failing_metrics)
assert response.status_code == 500 and "Traceback" not in body
```

**Real second connection.** The lock is taken the way an outside process takes it, released in `finally`, and the read inside it is asserted on status and content rather than elapsed time.

```python
writer = sqlite3.connect(db_path); writer.execute("BEGIN EXCLUSIVE")
body, cards = read_dashboard(seeded_client)   # 200, seeded counts, no failure page
```

Two supporting conventions make these patterns safe to reuse. Helpers never start with `test_`, so pytest cannot collect them by accident, and every helper that formats an expected value (`formatted_date`, `offset_rendered`, `expected_summary_line`) derives it from `seed.SAMPLE_DATA` or `date.today()` instead of restating a literal.


### 6.6.8 Required Diagrams

Three diagrams describe the testing strategy: how a run executes, what the environment contains, and how test data reaches an assertion.

| Figure | Subject | Elements shown |
| --- | --- | --- |
| Figure 6.6.1 | Test execution flow | Invocation, rootdir discovery, collection, fixture selection, per-case execution, coverage report, gate decision |
| Figure 6.6.2 | Test environment architecture | Virtualenv pins, pytest process, per-test sandbox, SQLite file, second connection, run artefacts, absent external systems |
| Figure 6.6.3 | Test data flow | `SAMPLE_DATA`, reference day, loader, database, request path, rendered response, read-back, derived expectations |

### Figure 6.6.1 Test Execution Flow

```mermaid
flowchart TD
    Invoke["Operator: ./.venv/bin/python -m pytest"] --> RootDir["pytest discovers rootdir from pyproject.toml"]
    RootDir --> Ini["Reads testpaths, pythonpath, addopts"]
    Ini --> CovStart["pytest-cov starts coverage with branch measurement over app"]
    CovStart --> Collect["Collects 503 cases from 8 modules"]
    Collect --> Fixture{"Which fixtures does the case request?"}
    Fixture -->|client| EmptyDB["db_path then app: empty schema of 4 tables"]
    Fixture -->|seeded_client| SeededDB["db_path then app then seed_database: 12-task board"]
    Fixture -->|none| DirectCall["Direct call: parser, filter, config, seed loader"]
    EmptyDB --> Execute["Case runs its assertions"]
    SeededDB --> Execute
    DirectCall --> Execute
    Execute --> More{"Cases remaining?"}
    More -->|yes| Fixture
    More -->|no| Report["Coverage report: per-module table with missing lines"]
    Report --> Gate{"No failure and total at or above 85.00%?"}
    Gate -->|yes| Pass["Exit 0: Required test coverage of 85.0% reached"]
    Gate -->|no| Fail["Exit 1: failure report or FAIL coverage line"]
```

### Figure 6.6.2 Test Environment Architecture

```mermaid
flowchart TB
    subgraph Host["Developer host: CPython 3.12.3, SQLite 3.45.1"]
        subgraph Venv["Project virtualenv .venv with 14 exact pins"]
            Runtime["Runtime pins: Flask 3.1.3 to blinker 1.9.0"]
            Tooling["Test pins: pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0"]
        end
        subgraph PytestProcess["pytest process: serial, one core, 55 MiB peak"]
            Runner["pytest runner with plain asserts"]
            Plugin["pytest-cov 7.1.0, the only loaded plugin"]
            Capture["caplog and capsys over the real logger and click echo"]
        end
        subgraph Sandbox["Per-test sandbox inside tmp_path"]
            AppInstance["create_app: TESTING true, fixed SECRET_KEY, DATABASE equals db_path"]
            Client["Flask test client, in-process WSGI"]
            SQLiteFile[("taskboard.sqlite3, 40,960 bytes when seeded")]
            WriterConn["Second sqlite3 connection for BEGIN EXCLUSIVE cases"]
        end
        Artifacts["Run artefacts: .coverage and .pytest_cache, both gitignored"]
    end
    Absent["Absent by design: network, database server, browser, container, CI runner"]
    Runtime --> Runner
    Tooling --> Plugin
    Plugin --> Runner
    Runner --> AppInstance
    AppInstance --> Client
    AppInstance --> SQLiteFile
    Client --> SQLiteFile
    WriterConn --> SQLiteFile
    Capture --> Runner
    Plugin --> Artifacts
    Runner -.-> Absent
```

### Figure 6.6.3 Test Data Flow

```mermaid
flowchart LR
    SampleData["seed.SAMPLE_DATA: 1 project, 5 members, 12 tasks, 8 comments, day offsets"]
    ReferenceDay["date.today reference day"]
    SampleData --> Loader["seed.seed_database db_path"]
    ReferenceDay --> Loader
    Loader --> DBFile[("SQLite file under tmp_path")]
    DBFile --> RequestPath["Test client request: route, blueprint, service, SQL"]
    RequestPath --> Rendered["Rendered HTML response"]
    Rendered --> Assertions["Assertions: status, Location header, text, escaping"]
    DBFile --> ReadBack["Read-back through app.db.get_db"]
    ReadBack --> Assertions
    SampleData --> Expectations["Derived expectations: row sets, buckets, summary line"]
    ReferenceDay --> Expectations
    Expectations --> Assertions
    Assertions --> Verdict["Case verdict, then the coverage gate"]
```

Every element in these diagrams corresponds to a file fact recorded earlier in this section: the fixture chain and `tmp_path` database in `tests/conftest.py`, the pinned toolchain in `requirements-dev.txt`, the coverage and gate settings in `pyproject.toml`, the per-test `create_app` configuration, and the seeded dataset in `seed.py`.


### 6.6.9 References

**Configuration and toolchain**

- `pyproject.toml` — `testpaths`, `pythonpath`, `addopts` with `--cov=app --cov-branch --cov-report=term-missing`, `[tool.coverage.run]` branch/source, `[tool.coverage.report]` `fail_under = 85`, `precision = 2`, `show_missing`, `exclude_lines`
- `requirements-dev.txt` — the seven exact test pins, per-package rationale comments, and the documented `./.venv/bin/python -m pytest` invocation
- `requirements.txt` — the seven exact runtime pins the suite executes against
- `.gitignore` — excludes `.coverage`, `.coverage.*`, `coverage.xml`, `htmlcov/`, `.pytest_cache/`, `instance/` and the SQLite sidecars

**Test suite**

- `tests/conftest.py` — `DATABASE_FILENAME`, `TEST_SECRET_KEY`, `MONTH_ABBREVIATIONS`, and the `db_path` → `app` → `client` / `seeded_client` fixture chain; the no-plugin rationale
- `tests/test_validation.py` — 141 cases over `app/validation.py`; transcribed message sentences, `FIELD_LIMITS` bounds, NUL handling, malformed date shapes, member-id resolution
- `tests/test_tasks.py` — 130 cases over the task screens; the three module conventions, form harvesting, escaping, NUL, integer-range, status and assign actions
- `tests/test_filters.py` — 107 cases over the three filters plus the `app/templating.py` filters; the single-reference-day and `SteppingDate` cases
- `tests/test_seed.py` — 38 cases over `seed.py` and the `init-db` / `seed-db` commands; schema `CHECK` bounds, idempotency, import-freedom hook
- `tests/test_project.py` — 28 cases over the single-record project upsert and its empty state
- `tests/test_dashboard.py` — 25 cases over the four cards, empty states, transaction joining, the WAL read under `BEGIN EXCLUSIVE`, and the 500 page
- `tests/test_comments.py` — 18 cases over the comment thread, its rejections and output escaping
- `tests/test_config.py` — 16 cases over `app/config.py` and factory start-up, including the `clean_environment` fixture and the unusable-database message
- `tests/` — the test package as a whole: nine files, 8,260 lines, 503 cases, no `__init__.py`

**Product code exercised as evidence**

- `app/__init__.py` — `create_app` build order, error handlers, start-up log records
- `app/config.py` — `config_mapping` five-key contract, `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, `resolve_database_path`
- `app/db.py` — `get_db`, pragmas, `BUSY_TIMEOUT_SECONDS`, `init_db`, `ensure_schema` (line 216 is the uncovered return), CLI commands
- `app/models.py` — `TASK_STATUSES`, `STATUS_LABELS`, frozen dataclasses asserted by the suite
- `app/validation.py` — every parser, `FIELD_LIMITS`, the sixteen `MSG_*` sentences
- `app/templating.py` — the four filters, `MONTHS`, `SOON_WINDOW_DAYS`, the cached reference day
- `app/services/tasks.py` — parameterised SQL and the binding guarantee (lines 39-41) cited in the security section
- `app/services/members.py` — `get_member` (line 57 is the uncovered return arm)
- `app/services/metrics.py` — `dashboard_metrics` deferred transaction, joined by the suite
- `app/services/projects.py` — the SQLite 3.24+ upsert behind the single-record cases
- `app/services/comments.py` — comment ordering and the existence probe
- `app/blueprints/dashboard.py`, `app/blueprints/project.py`, `app/blueprints/tasks.py` — the route surface the HTTP-layer cases drive
- `app/schema.sql` — four tables, four indexes, `CHECK`/`UNIQUE`/FK constraints asserted by the seed and project cases
- `app/templates/base.html` — the no-JavaScript statement behind the cross-browser determination
- `app/templates/project.html` — the recorded rationale for carrying no anti-forgery token
- `app/static/css/app.css` — the single 640 px breakpoint framing the cross-browser discussion

**Dataset and documented procedure**

- `seed.py` — `SAMPLE_DATA` (1 project, 5 members, 12 tasks, 8 comments) and `seed_database`, the source of all derived expectations
- `README.md` — a 17-byte placeholder that documents nothing, which is why runnable commands live only in the Project Guide
- `Welcome.py` — the uncollected, unmeasured root script noted in the non-coverage list
- `blitzy/documentation/Project Guide - cbf0ec48-a6be-4093-a10f-cd83ff9baa96.md` — the documented verification sequence (venv install, `pip check`, `compileall`, CLI smoke, `./.venv/bin/python -m pytest`), the `--no-cov` single-module invocation, and the recorded 503-case / 99.62% figures


# 7. User Interface Design

## 7.1 Core UI Technologies

Taskboard's interface is a server-rendered HTML application. Each request is answered by a Python view that renders a Jinja2 template, and the browser receives complete markup plus one stylesheet. No script is delivered, so every control that writes is a form submission to the server and every navigation is an anchor whose `href` the server built.

### 7.1.1 Rendering Stack

| Layer | Technology and version | Location | Role in the interface |
|---|---|---|---|
| Document | HTML5, `lang="en"`, UTF-8 charset, responsive viewport | `app/templates/base.html:50-58` | The one document skeleton every screen inherits |
| Templates | Jinja2 3.1.6 (via Flask 3.1.3) | `app/templates/` — 14 files, 1,133 lines | Blocks, `extends`, `include`, macro import, filters and globals |
| Rendering and routing | Flask 3.1.3 (`render_template`, `url_for`, `flash`, `redirect`) | `app/blueprints/{dashboard,tasks,project}.py` | Binds each URL to a template and a context mapping |
| Failure objects | Werkzeug 3.1.9 `HTTPException` (`code`, `name`, `description`) | `app/__init__.py:182-214` | Supplies the values the three error pages render |
| Styling | Plain CSS, hand-written, no preprocessor or framework | `app/static/css/app.css` — 898 lines, 59 custom properties, 101 rule blocks | The entire visual system; the only static asset the application ships |
| Escaping | MarkupSafe 3.0.4 through Jinja autoescaping | every `.html` template | Makes stored user text render as text, never as markup |
| Feedback transport | itsdangerous 2.2.0 signed session cookie | `app/config.py` (`SESSION_COOKIE_SAMESITE="Lax"`, `SESSION_COOKIE_HTTPONLY=True`); `app/templates/partials/_flash.html` | Carries the one-shot flash message across a redirect |
| Browser-side logic | none | — | No `<script>` element, no inline event handler, no `javascript:` URL exists in any template or in the stylesheet |

The Jinja environment is extended in exactly one place, `app/templating.py::init_app` (lines 333-348), which registers four filters — `format_date`, `format_datetime`, `status_label`, `deadline_state` — and two globals, `format_deadline` and `app_path`. `app/__init__.py:154-160` publishes five further globals — `TASK_STATUSES`, `DEADLINE_FILTER_LABELS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `FIELD_LIMITS` — so no template restates a vocabulary or a length bound.

### 7.1.2 Template Composition

Composition uses three mechanisms, and each has a single owner:

```mermaid
flowchart TD
    Shell["base.html: header, nav, flash include, 1080px container, footer"]
    subgraph Views["View templates (extend the shell, fill title and content)"]
        DashT["dashboard.html"]
        ProjT["project.html"]
        ListT["tasks/list.html"]
        FormT["tasks/form.html"]
        DetailT["tasks/detail.html"]
    end
    subgraph Failures["Error templates (extend the shell)"]
        E400T["errors/400.html"]
        E404T["errors/404.html"]
        E500T["errors/500.html"]
    end
    subgraph Included["Included whole"]
        FlashP["partials/_flash.html"]
        FilterP["partials/_filter_bar.html"]
        TableP["partials/_task_table.html"]
    end
    subgraph Imported["Imported as macros"]
        MetricP["partials/_metric_card.html"]
        ErrP["partials/_field_errors.html"]
    end
    DashT --> Shell
    ProjT --> Shell
    ListT --> Shell
    FormT --> Shell
    DetailT --> Shell
    E400T --> Shell
    E404T --> Shell
    E500T --> Shell
    Shell --> FlashP
    ListT --> FilterP
    ListT --> TableP
    DashT --> MetricP
    ProjT --> ErrP
    FormT --> ErrP
    DetailT --> ErrP
```

- **Inheritance.** `base.html` owns the document, the header with the product name and the three-link navigation, the flash region, `main.container` and the footer. A view fills exactly two blocks, `title` (composed as `<page> · Taskboard`) and `content`, and the shell deliberately carries no level-one heading, so each page owns exactly one `<h1>`.
- **Inclusion.** `partials/_flash.html` is included once by the shell; `partials/_filter_bar.html` and `partials/_task_table.html` are included only by `tasks/list.html` and own the filter form, the table, the per-row controls and both list empty states.
- **Macro import.** `partials/_field_errors.html` exports `error_summary` and `field_error`, used by the project screen and both task forms; `partials/_metric_card.html` exports `metric_card`, used four times by the dashboard.

### 7.1.3 Deliberately Absent Technology

| Absent | UI consequence | Evidence |
|---|---|---|
| JavaScript of any kind | No control reacts to input; the filter bar's "Apply filters" button is the only submit trigger, and a status select cannot auto-submit | `app/templates/partials/_filter_bar.html:20-23`; no `<script>` in `app/templates/` |
| CSS framework or preprocessor | 59 custom properties in one `:root` block are the only design vocabulary; no utility classes, no build step | `app/static/css/app.css:29-135` |
| Bundler, package manager, lockfile for assets | The stylesheet is served straight from `app/static/css/app.css` through the Flask static endpoint | `app/templates/base.html:57`; `app/static/` holds only `css/app.css` |
| Web fonts, icon fonts, images | System font stack and an empty `data:` favicon; no `url()` reference and no binary asset in the tree | `app/static/css/app.css:80-81`; `app/templates/base.html:56` |
| Client-side state, cache or store | Every screen is a fresh server render; the URL query string and the database are the only state the interface carries | `app/blueprints/tasks.py::task_list` reads `request.args` on every request |
| Toasts, modals, progressive enhancement | Feedback is an inline flash paragraph or a field message; no overlay or transient UI exists | `app/templates/partials/_flash.html` |


## 7.2 UI Use Cases

The interface serves a single class of actor: a local operator working on one project's board. There are no accounts, roles or per-user views — the application holds no identity, so every screen is the same screen for every visitor (`app/validation.py:457-458`). The use cases below are the reviewer goals the five view templates exist to serve.

### 7.2.1 Use Case Inventory

| ID | Reviewer goal | Screen and trigger | Outcome shown |
|---|---|---|---|
| UC-01 | See how much work sits in each state | Dashboard `GET /` | Four linked counts: `Total tasks`, `Completed`, `Pending`, `In progress` (`app/templates/dashboard.html:59-64`) |
| UC-02 | Reach the rows behind a count | Dashboard metric card | Task list pre-filtered by the card's status (`url_for('tasks.list', status=...)`) |
| UC-03 | Record or revise the single project | Project `GET /project` → submit | Confirmation flash `Project details saved.`, same screen re-read (`app/blueprints/project.py:97-99`) |
| UC-04 | Create a task | Task list or dashboard → `GET /tasks/new` → submit | Confirmation flash `Task created.`, the new task's detail page (`app/blueprints/tasks.py:383-385`) |
| UC-05 | Edit a task's fields | Task detail or list row → `GET /tasks/<id>/edit` → submit | Confirmation flash `Task updated.`, the task's detail page (`app/blueprints/tasks.py:441-443`) |
| UC-06 | Narrow the board | Task list filter bar → "Apply filters" | Filtered rows plus a result line such as `2 of 12 tasks match these filters` |
| UC-07 | Move a task's status without leaving the list | Task list row → "Update" | Confirmation flash `Status updated to <label>.` and the same filtered list (`app/blueprints/tasks.py:473-475`) |
| UC-08 | Change status or assignee from the record | Task detail quick actions → "Update status" / "Assign" | Flash `Status updated to <label>.` / `Assignee updated.` / `Task unassigned.` (`app/blueprints/tasks.py:511-513`) |
| UC-09 | Discuss a task | Task detail → "Add comment" | Flash `Comment added.`; the comment appears at the end of the conversation (`app/blueprints/tasks.py:539-541`) |
| UC-10 | Read one task in full | Task list title link → `GET /tasks/<id>` | Description, assignee, status badge, deadline indicator, timestamps, conversation |
| UC-11 | Correct a rejected entry | Any form → submit an invalid value | Page returns with every field repopulated, a summary above the form and one sentence beside the offending field |
| UC-12 | Recover from a bad address or malformed link | Any unknown path, unknown task id, out-of-set filter or status | Branded 400, 404 or 500 page inside the shell with a way back |
| UC-13 | Start from an empty board | Dashboard and task list on an empty database | Empty states offering "Create the first task" and the `flask --app app seed-db` command |

### 7.2.2 Use Case Grouping

The thirteen use cases fall into three groups with distinct interaction shapes. **Read-only surveys** (UC-01, UC-02, UC-06, UC-10, UC-13) are pure `GET` requests whose output is determined by the URL and the database, so they are bookmarkable and refresh-safe. **Record maintenance** (UC-03, UC-04, UC-05, UC-09) is a form submission that either writes-and-redirects or returns the same page with field-level corrections. **In-place state changes** (UC-07, UC-08) are single-value actions posted from the screen the reviewer is already reading; they carry a navigation hint so the reviewer returns to the filtered list rather than to the record. UC-11 and UC-12 are the two recovery paths, and they differ in where the message appears: a rejected field is reported inside the form that owns it, while a malformed closed-set value (a filter, a status or an assignee the interface never offers) is a request defect and becomes a 400 page that names the parameter.

The dashboard is the only screen that links outward to a pre-filtered view of another one, which is why the counts are pronounced "one click away from the rows behind them" in `app/templates/dashboard.html:17-20`.


## 7.3 UI/Backend Interaction Boundaries

The boundary between screen and server is a plain HTTP form boundary: HTML out, form-encoded data in, no JSON, no partial fragments, no script callback. What crosses it is defined in four places — the view builds the context, the parser decides what a submission means, the service writes or reads, and the template renders only what it was handed.

### 7.3.1 Ownership Across the Boundary

| Concern | Owner | Boundary evidence |
|---|---|---|
| Which values a screen shows | The blueprint view, via `render_template` | `app/blueprints/dashboard.py:51-55`; `app/blueprints/project.py:90-103`; `app/blueprints/tasks.py:339-345, 261-297` |
| What a submitted string means | `app/validation.py` (`parse_project_form`, `parse_task_form`, `parse_comment_form`, `parse_task_filters`) | each returns `(values, errors)`; `errors` is empty exactly on acceptance |
| Every sentence the reviewer reads about a rule | `app/validation.py` `MSG_*` constants (16 sentences) | `app/validation.py:98-124` |
| How a date, status or deadline reads | `app/templating.py` filters and the `format_deadline` global | `app/templating.py:181-301` |
| Where a link points | `url_for` in page templates and partials; `app_path` in the shell and the error pages | `app/templates/base.html:64-66`; `app/templates/errors/404.html:46-47` |
| What is stored | `app/services/` (SQL) | no template or view contains SQL |
| Presentation | `app/static/css/app.css` only | no inline style attribute exists in the template tree |

The rule the code follows is that a template holds selection and formatting, never a rule: `app/templates/tasks/list.html` states "No date, status label or deadline word appears in this file" (lines 39-42), and every form's docstring states that `required`, `maxlength` and `rows` are convenience while `novalidate` guarantees the parser's sentence is what the reviewer meets (`app/templates/project.html:30-38`, `app/templates/tasks/form.html:44-49`).

### 7.3.2 The Read Path

Every screen is one `GET`. The view reads the request (query string or path), calls one or more service functions, and renders one template at 200:

| Screen | View | Calls made during the render |
|---|---|---|
| Dashboard | `dashboard.index` | `dashboard_metrics()`, `get_project()` |
| Task list | `tasks.task_list` | `parse_task_filters`, `reference_day`, `list_tasks(filters, today)`, `list_members()`, `total_task_count()` |
| Task form (read) | `tasks.task_create` / `tasks.task_edit` | `get_project()` on a POST parse, `get_task`, `list_members()` |
| Task detail | `tasks.task_detail` | `get_task`, `list_comments`, `list_members` |
| Project | `project.view` | `get_project()` |

The dashboard recomputes both service calls inside the view body on every request (`app/blueprints/dashboard.py:12-16`), and the task list reads one reference day for the whole render so a row's deadline word and the deadline filter cannot disagree (`app/blueprints/tasks.py:334-337`).

### 7.3.3 The Write Path and Its Five Outcomes

No write is answered by a fragment or a status without a page. The five outcomes are exhaustive for the application's routes:

| Outcome | Status | What the reviewer sees | Where it is decided |
|---|---|---|---|
| Submission accepted | 302 | Redirect to the saved record or the filtered list, one success flash on arrival | `app/blueprints/tasks.py:383-385, 441-443, 473-475, 511-513, 539-541`; `app/blueprints/project.py:97-99` |
| Data-entry submission rejected | 200 | Same form, every field repopulated from the submitted values, summary above it and one message beside each offending field | `app/blueprints/tasks.py:380-381, 438-439, 536-537`; `app/blueprints/project.py:92-96` |
| Closed-set value outside the offered set | 400 | `Bad Request (400)` page naming the parameter | `app/blueprints/tasks.py:122-137, 467-468, 504-506`; `app/blueprints/tasks.py:330-332` |
| Unknown task id | 404 | `Not Found (404)` page inside the shell | `app/blueprints/tasks.py:401-403, 428-430, 463-464, 498-499, 531-533` |
| Read of a write-only action | 302 | Redirect to the task page the action belongs to | `app/__init__.py:197-214` |

```mermaid
flowchart TD
    Submit["Form submit or quick-action POST"] --> View["Blueprint view"]
    View --> Known{"Task id exists?"}
    Known -- "no" --> Page404["404 page inside the shell"]
    Known -- "yes" --> Parse["Parser in app/validation.py"]
    Parse --> Closed{"Value outside a closed set?"}
    Closed -- "yes, filter or quick action" --> Page400["400 page naming the parameter"]
    Closed -- "no" --> Errors{"Parser returned errors?"}
    Errors -- "yes, data-entry post" --> Rerender["200 re-render with values kept and field messages"]
    Errors -- "no" --> Write["Service write"]
    Write --> Feedback["Flash confirmation and 302 redirect"]
```

The 404 is decided before the body is inspected, which is why an unknown id is a 404 whatever the payload (`app/blueprints/tasks.py:40, 450-455`). The order of the three checks in a quick action is likewise deliberate: existence, then the posted value, then the filters the action carried back — so a malformed request about where to return cannot leave a row changed.

### 7.3.4 Navigation and Link Construction

Two builders exist and the split is a robustness rule, not a style preference. Page templates and partials use `url_for` with an endpoint name, several passing `_method='GET'` or `_method='POST'` so the form's `action` is the write rule while the link opens the read rule (`app/templates/tasks/form.html:14-20`). `base.html` and the three error pages use the `app_path` global instead, which builds from the application's URL map bound to a fixed literal server name (`app/templating.py:304-330`), because `url_for` needs the request's URL adapter and a request whose `Host` header cannot be encoded is refused before one is bound — and that is exactly the request an error page must still answer (`app/templates/base.html:36-41`).

No redirect target is ever supplied by the request. The quick actions read a hidden `origin` value that only selects between two targets the view names itself, and neither form offers a `next`/`redirect` field (`app/blueprints/tasks.py:140-206`; `app/templates/tasks/detail.html:25-29`).

### 7.3.5 Session and Feedback Channel

The only state carried between requests is the flash message, stored in a signed cookie (`itsdangerous` 2.2.0) configured `SameSite=Lax` and `HttpOnly` in `app/config.py`. `get_flashed_messages(with_categories=true)` is called once per render in `partials/_flash.html:26` because it pops what it returns, so a message can appear on exactly one page: the page the post/redirect/get cycle lands on. A form carries no anti-forgery token, for the reason recorded on the project form: "the application holds no credential to forge and is reachable only from loopback" (`app/templates/project.html:45-48`).


## 7.4 UI Schemas

Four schemas govern the interface: the context each template receives, the fields each form posts, the query string the task list accepts, and the shared vocabulary the templates read instead of restating. All four are single-sourced, so a change in `app/models.py`, `app/validation.py` or `app/templating.py` propagates to the control that renders it.

### 7.4.1 Screen Context Schema

| Template | Rendered by | Context keys and their source |
|---|---|---|
| `app/templates/base.html` | every page, as the shell | literals `product_name`, `endpoint` from `request.endpoint or ''`; `app_path` global |
| `app/templates/dashboard.html` | `dashboard.index` | `metrics` — `dashboard_metrics()` keys `total`, `completed`, `pending`, `in_progress`; `project` — `get_project()`, `None` before the first save |
| `app/templates/tasks/list.html` | `tasks.task_list` | `tasks` — already filtered and ordered by `list_tasks`; `members` — `list_members()`, name-ordered; `filters` — `parse_task_filters` values, each `None` when unapplied; `total_count` — unfiltered row count |
| `app/templates/tasks/form.html` | `tasks.task_create`, `tasks.task_edit` | `task` — the stored task or `None`; `members`; `values` — five field values (stored on first render, submitted after a rejection); `errors` — `{field: message}`, empty on acceptance |
| `app/templates/tasks/detail.html` | `tasks.task_detail`, `tasks.task_add_comment` (rejection) | `task`; `comments` — oldest first, each with `author_name`; `members`; `values` — `author_id`, `body`; `errors` |
| `app/templates/project.html` | `project.view` | `project` — the record or `None`; `values` — `name`, `description`, `start_date`, `end_date`; `errors` |
| `app/templates/errors/{400,404,500}.html` | the handlers in `app/__init__.py:182-195` | `error` — a Werkzeug `HTTPException`; only `.code`, `.name` and `.description` are read |

`values` and `errors` are the same shape on every form, which is what lets a rejected submission return with the reviewer's own text in place: `values` carries the stored data on a first render and the submitted text after a rejection, and `errors` is empty exactly on acceptance (`app/validation.py:1-22`).

### 7.4.2 Form Schemas

**Task form** — `app/templates/tasks/form.html`, one template for both `GET /tasks/new` and `GET /tasks/<id>/edit`, posting to `POST /tasks` or `POST /tasks/<id>`:

| Field (`name`) | Control and id | Attributes rendered | Parser rule and message |
|---|---|---|---|
| `title` | `input type="text" id="title"` | `maxlength="{{ FIELD_LIMITS.title }}"` (200), `required` | required, ≤200 → `Enter a task title.` / `Task titles are limited to 200 characters.` |
| `description` | `textarea id="description"` | `rows="4"`, `maxlength="2000"` | optional, ≤2000 → `Descriptions are limited to 2000 characters.` |
| `assignee_id` | `select id="assignee_id"` | first option `value=""` labelled `Unassigned`, then one option per member | member id or empty; unknown id → `Select a team member from the list.` |
| `status` | `select id="status"` | one option per `TASK_STATUSES`, `pending` preselected | closed set; absent key defaults to `pending`, out-of-set → `Select a valid status.` |
| `deadline` | `input type="date" id="deadline"` | hint `id="deadline-hint"` in `aria-describedby` | optional ISO date, not before the project start → `Enter a valid date (YYYY-MM-DD).` / `Deadline cannot be earlier than the project start date.` |

**Project form** — `app/templates/project.html`, posting to `POST /project`:

| Field (`name`) | Control and id | Attributes rendered | Parser rule and message |
|---|---|---|---|
| `name` | `input type="text" id="name"` | `autocomplete="off"`, `maxlength="120"`, `required` | required, ≤120 → `Enter a project name.` / `Project names are limited to 120 characters.` |
| `description` | `textarea id="description"` | `rows="4"`, `maxlength="2000"` | optional, ≤2000 → `Descriptions are limited to 2000 characters.` |
| `start_date` | `input type="date" id="start_date"` | `required`, hint `id="start_date-hint"` | ISO date → `Enter a valid date (YYYY-MM-DD).` |
| `end_date` | `input type="date" id="end_date"` | `required`, hint `id="end_date-hint"` | ISO date, not before `start_date` → `Enter a valid date (YYYY-MM-DD).` / `End date cannot be earlier than the start date.` |

**Comment form** — `app/templates/tasks/detail.html`, posting to `POST /tasks/<id>/comments`:

| Field (`name`) | Control and id | Attributes rendered | Parser rule and message |
|---|---|---|---|
| `author_id` | `select id="author_id"` | first option `value=""` labelled `Select an author`, `required` | must name a member → `Select a comment author.` |
| `body` | `textarea id="body"` | `rows="4"`, `maxlength="1000"`, `required` | required, ≤1000 → `Enter a comment.` / `Comments are limited to 1000 characters.` |

**Quick actions** carry one field each and no form of their own box on the detail page (`display: contents`, `app/static/css/app.css:447-449`), with their controls binding to the form by `form="..."`:

| Action | Route | Posted fields | Rejection |
|---|---|---|---|
| Update status (detail) | `POST /tasks/<id>/status` | `status` (value of `#status` select), hidden `origin=detail` | 400 `status: Select a valid status.` |
| Assign (detail) | `POST /tasks/<id>/assign` | `assignee_id` (empty clears), hidden `origin=detail` | 400 `assignee_id: Select a team member from the list.` |
| Update (list row) | `POST /tasks/<id>/status` | `status`, hidden `origin=list`, `filter_status`, `filter_assignee`, `filter_deadline` | 400 naming the offending value or carried filter |
| Add comment | `POST /tasks/<id>/comments` | `author_id`, `body` | 200 re-render with field messages |

### 7.4.3 Query-String and Hidden-Field Schemas

The task list is the only screen whose state lives in the URL:

```text
GET /tasks
  status    one of  pending | in_progress | completed      "" = All (not applied)
  assignee  one of  <member id> | unassigned               "" = All (not applied)
  deadline  one of  overdue | today | week | none          "" = All (not applied)
```

A non-empty value outside those sets is not ignored: it answers `400` with the parameter named (`Invalid value for filter 'status'.`, `… 'assignee'.`, `… 'deadline'.` — `app/validation.py:120-124`), and an absent or empty value yields `None`, meaning the filter is not applied (`app/validation.py:639-691`).

Hidden fields carry navigation context and never a URL:

```text
origin            detail | list        which screen the quick action was taken from
filter_status     <status> | ""        the row form's three carried filters,
filter_assignee   <id> | unassigned | "" re-validated by parse_task_filters before any write
filter_deadline   <bucket> | ""
```

### 7.4.4 Vocabulary and Limit Schema

| Jinja name | Value | Consumed by |
|---|---|---|
| `TASK_STATUSES` | `("pending", "in_progress", "completed")` | Task form Status select, detail quick action, every row's status select, filter bar Status select |
| `status_label` (filter) | `STATUS_LABELS` → `Pending`, `In progress`, `Completed` | Badge text, option text, `Status updated to <label>.` flash |
| `DEADLINE_FILTER_LABELS` | `overdue`→`Overdue`, `today`→`Due today`, `week`→`Due this week`, `none`→`No deadline` | Filter bar Deadline select |
| `ASSIGNEE_UNASSIGNED` | `"unassigned"` | Filter bar Assignee option value |
| `FIELD_LIMITS` | `project_name` 120, `title` 200, `description` 2000, `comment_body` 1000 | Every `maxlength` attribute |
| `format_date` / `format_datetime` | `26 Oct 2026` / `26 Oct 2026, 14:03` | Project dates, task timestamps, comment `<time>` |
| `format_deadline` + `deadline_state` | `13 Nov 2026 · Due today` and the modifier class `overdue`/`today`/`soon` | Deadline cell and detail value; `.deadline--*` in the stylesheet |

```mermaid
flowchart LR
    subgraph Sources["Single sources of truth"]
        Models["app/models.py: TASK_STATUSES, STATUS_LABELS, DEADLINE_FILTER_LABELS"]
        Bounds["app/validation.py: FIELD_LIMITS, ASSIGNEE_UNASSIGNED, MSG_*"]
        Format["app/templating.py: filters, format_deadline, app_path"]
    end
    subgraph Published["Published to Jinja"]
        Globals["5 globals from app/__init__.py:154-160"]
        Filters["4 filters and 2 globals from app/templating.py:342-348"]
    end
    subgraph Rendered["Rendered controls and states"]
        Selects["Status, assignee and deadline options"]
        Limits["maxlength attributes"]
        Text["Badge, deadline and timestamp text"]
        Errors["Field messages and the error summary"]
    end
    Models --> Globals
    Bounds --> Globals
    Bounds --> Errors
    Format --> Filters
    Globals --> Selects
    Globals --> Limits
    Filters --> Text
```

Because the option sets are read from these globals, the filter bar and the forms cannot emit a value the parser rejects, and a status or deadline bucket added to a vocabulary becomes selectable with no template change (`app/templates/partials/_filter_bar.html:25-32`).


## 7.5 Screens Required

Five view templates render six screens; three error templates render the failure pages. Every screen is reachable from the shell's navigation, and no screen is reachable only by a control on another screen except the create and edit forms, which are one template and are linked from the list, the dashboard and the task record.

### 7.5.1 Screen Inventory

| Screen | Route(s) | Template | Rendered size (seeded board) |
|---|---|---|---|
| Shared shell | wraps every page | `app/templates/base.html` (78 lines) | — |
| Dashboard | `GET /` (`dashboard.index`) | `app/templates/dashboard.html` (104 lines) | 1,912 B |
| Task list | `GET /tasks` (`tasks.list`) | `app/templates/tasks/list.html` (72) + `partials/_filter_bar.html` (77) + `partials/_task_table.html` (112) | 18,907 B |
| Task form — create | `GET /tasks/new` (`tasks.create`) | `app/templates/tasks/form.html` (131 lines) | 2,757 B |
| Task form — edit | `GET /tasks/<id>/edit` (`tasks.edit`) | `app/templates/tasks/form.html` | 2,863 B |
| Task detail | `GET /tasks/<id>` (`tasks.detail`) | `app/templates/tasks/detail.html` (157 lines) | 3,991 B |
| Project | `GET|POST /project` (`project.view`) | `app/templates/project.html` (140 lines) | 2,735 B |
| Failure pages | 400, 404, 500 | `app/templates/errors/400.html` (46), `404.html` (50), `500.html` (38) | 1,071 B for the 400 |

### 7.5.2 Screen and Navigation Map

```mermaid
flowchart TD
    Nav["Header navigation: Dashboard, Tasks, Project"]
    Dash["Dashboard / — dashboard.html"]
    List["Task list /tasks — tasks/list.html"]
    New["New task /tasks/new — tasks/form.html"]
    Edit["Edit task /tasks/:id/edit — tasks/form.html"]
    Detail["Task detail /tasks/:id — tasks/detail.html"]
    Project["Project /project — project.html"]
    Fail["Failure pages 400, 404, 500"]
    Nav --> Dash
    Nav --> List
    Nav --> Project
    Dash -->|"metric card"| List
    Dash -->|"Create task"| New
    Dash -->|"Edit project details"| Project
    List -->|"title link"| Detail
    List -->|"Edit link"| Edit
    List -->|"empty-state Create task"| New
    Detail -->|"Edit task"| Edit
    Detail -->|"Back to tasks"| List
    Edit -->|"Cancel, or a saved edit"| List
    Fail -->|"Back to the dashboard"| Dash
    Fail -->|"Back to tasks"| List
```

### 7.5.3 Shared Page Shell

`app/templates/base.html` supplies everything outside a page's content block:

- **Document head** — UTF-8 charset, `width=device-width, initial-scale=1`, `<title>` from the `title` block (falling back to `Taskboard`), an empty `data:` favicon so the browser stops requesting a `/favicon.ico` the application does not ship, and one stylesheet link built with `app_path` (`app/templates/base.html:52-58`).
- **Header** — a `.header` band holding a `.container.row` with the product name as plain text and `<nav class="nav" aria-label="Main">` listing Dashboard, Tasks and Project, each getting `aria-current="page"` from a server-side comparison against `request.endpoint` (`app/templates/base.html:60-69`). Dashboard is marked on `dashboard.index`, Tasks on any `tasks.*` endpoint, Project on `project.view`; a request that matched no route marks nothing.
- **Flash region** — `{% include "partials/_flash.html" %}`, immediately below the header, rendering nothing at all when no message is queued.
- **Content column** — `<main class="container">` capped at 1080 px, holding the page's `content` block.
- **Footer** — `Taskboard is a local, single-project task manager used to exercise the interface.` (`app/templates/base.html:74-76`).

The shell carries no `<h1>`; each page supplies its own, which is what keeps exactly one level-one heading per rendered page.

### 7.5.4 Dashboard

Served by `dashboard.index`, rendered from `dashboard.html` with `metrics` and `project`. Three areas sit in a vertical `.stack`:

| Area | Content | Empty-database state |
|---|---|---|
| Metric grid | Four `metric_card` links — `Total tasks`, `Completed`, `Pending`, `In progress` — each showing a count above its label and linking to `/tasks` or `/tasks?status=<status>` | Always renders four numbers; an empty bucket reads `0` |
| Tasks (`<h2>Tasks</h2>`) | A primary "Create task" button when the board holds any task | `<h3>No tasks yet.</h3>`, a sentence, the command `flask --app app seed-db` in `<code>`, and a primary "Create the first task" button |
| Project (`<h2>Project</h2>`) | A `<dl>` of Name, Description, Start date, End date, then a secondary "Edit project details" button | `<h3>No project details yet.</h3>` plus the same secondary button |

The two empty states are independent, and exactly one create control renders at a time: the Tasks area's own button when tasks exist, the empty state's button when none do (`app/templates/dashboard.html:26-29`). The dashboard's single primary action is that create control, which is why "Edit project details" is always secondary.

### 7.5.5 Task List

Served by `tasks.list`, rendered from `tasks/list.html` plus the filter bar and table partials. Top to bottom:

1. `<h1>Tasks</h1>`.
2. A `.row` holding the filter bar (`partials/_filter_bar.html`): a GET form with three label-over-control selects — Status (All plus the three statuses), Assignee (All, Unassigned, then one option per member, name-ordered) and Deadline (All plus the four buckets) — and two controls, a primary "Apply filters" submit and a secondary "Clear filters" link to the unfiltered list. Beside it, a secondary "Create task" link renders only while the board holds a task, so the screen never shows two create controls and never none.
3. A result line with singular/plural agreement on both nouns and verbs: `12 tasks`, `1 task`, `0 tasks`, or `<n> of <total> task(s) match(es) these filters` — measured as `2 of 12 tasks match these filters` and `0 of 12 tasks match these filters`.
4. The table (`partials/_task_table.html`): `<caption>Task list</caption>`, six `th scope="col"` columns — Title, Assignee, Status, Deadline, Comments, Actions — and one row per task. A row's Title cell links to the record; Status renders a `.badge` with the status word; Deadline renders the `format_deadline` sentence inside a `.deadline` span carrying the state modifier; Comments renders the joined comment count; Actions holds a per-row status form (label, select, secondary "Update") and an "Edit" link.

The two empty situations are distinguished by the board total, never by the presence of a filter: a board with no task shows `<h2>No tasks yet.</h2>` and a secondary "Create task" link; a board with tasks but no matches shows `<h2>No tasks match these filters.</h2>` and a secondary "Clear filters" link. A table with no rows is never rendered.

### 7.5.6 Task Form (Create and Edit)

Served from one template by `tasks.task_create` and `tasks.task_edit`. `task` decides only the screen's name — `New task` versus `Edit task` — which is simultaneously the tab title, the `<h1>` and the form's `aria-label` (`app/templates/tasks/form.html:61-65`). The form is a `.stack` of five field groups in fixed order (Title, Description, Assignee, Status, Deadline), followed by a `.row` with a primary "Save task" submit and a secondary "Cancel" link to `/tasks`.

The form posts to the endpoint's write rule — `POST /tasks` when creating, `POST /tasks/<id>` when editing — built with `url_for(..., _method='POST')`, while the URL the reviewer is on is the read rule. Every form sets `novalidate`, so the parser's sentences, not browser bubbles, are what a rejected submission returns. The Assignee select's first option is the empty value labelled `Unassigned`, which is how an assignment is cleared; the Status select defaults to `Pending`; the Deadline field is a plain date input with an optionality hint, and a submitted value the field cannot display is withheld from `value` and stated back in a `<p id="deadline-submitted">` echo.

### 7.5.7 Task Detail

Served by `tasks.detail`, rendered from `tasks/detail.html`. The screen is one task, in this order:

- `<h1>` — the task title itself, which is also the tab title.
- A `<dl>` of six terms: Description (or `No description.`), Assignee (or `Unassigned`), Status (a `.badge`), Deadline (the `format_deadline` sentence, or `No deadline`), Created and Updated (`format_datetime`).
- A `.quick-actions` grid with two single-field actions: a status select with a secondary "Update status" button, and an assignee select with a secondary "Assign" button. The two forms render no box (`display: contents`), so the document order — status select, assignee select, Update status, Assign — is both the reading order and the tab order, and each control names its form with `form="task-status-form"` or `form="task-assign-form"`.
- A `.row` of secondary links: "Edit task" and "Back to tasks".
- `<h2>Comments</h2>` and an `<ol>` of `<li>` entries, each showing the author in `<strong>`, a `<time datetime="…">` with the formatted timestamp, and the body; or `.empty-state` with `No comments yet.`
- `<h2>Add a comment</h2>`, the error summary, then a form with an Author select (first option `Select an author`, `required`), a Comment textarea (`rows="4"`, `maxlength="1000"`, `required`) and the page's only primary button, "Add comment".

The comment form is the page's primary action, which is why both quick actions and both navigation links are secondary.

### 7.5.8 Project Screen

Served by `project.view`, rendered from `project.html`. `<h1>Project</h1>`, then either a `<dl>` of Name, Description, Start date and End date, or `<h2>No project details yet.</h2>` — a section heading at `h2` rather than a page heading, so the outline never skips a level. The form below is rendered in both states, because saving it is what creates the row: Name (`maxlength="120"`, `autocomplete="off"`, `required`), Description (`rows="4"`, `maxlength="2000"`), Start date and End date (both `type="date"`, `required`, each with a hint paragraph), then a primary "Save project details" button. Dates in the `<dl>` are formatted (`26 Oct 2026`) while the controls hold raw `YYYY-MM-DD` text, which is the only form a date input reads.

### 7.5.9 Failure Pages

| Page | Heading | Body | Actions |
|---|---|---|---|
| 400 | `Bad Request (400)` | `error.description` — the sentence the failing view supplied, naming the parameter | "Back to the dashboard" |
| 404 | `Not Found (404)` | Werkzeug's sentence plus `The task or page you asked for does not exist. The task list shows every task that does.` | "Back to the dashboard", "Back to tasks" |
| 500 | `Internal Server Error (500)` | `error.description` only; no exception text, stack trace, error id or log excerpt | "Back to the dashboard" |

All three extend the shell and render inside an `.empty-state` panel, so the navigation, footer and stylesheet remain available. Every action is a secondary button, since a failed request has no primary action to retake, and the 500 page deliberately offers no retry control or form (`app/templates/errors/500.html:13-19`).


## 7.6 User Interactions

Every interaction in the application is a navigation or a form submission. There is no client-side handler, no key binding, no drag target and no auto-submitting control, so the complete interaction surface is enumerable: 11 application routes, 8 forms (4 data-entry, 3 in-place actions on a record, plus the row form repeated per row), and 12 anchor targets.

### 7.6.1 Interaction Inventory

| Control | Screen | Request | What the reviewer observes |
|---|---|---|---|
| Header link Dashboard / Tasks / Project | every page | `GET /`, `GET /tasks`, `GET /project` | The target screen, with the current link marked `aria-current="page"` |
| Metric card | Dashboard | `GET /tasks` or `/tasks?status=<status>` | Task list already filtered, and the filter bar showing the applied value |
| "Create task" / "Create the first task" | Dashboard, task list | `GET /tasks/new` | Empty create form |
| "Edit project details" | Dashboard | `GET /project` | Project screen with the stored record and its form |
| "Apply filters" | Task list | `GET /tasks?status=&assignee=&deadline=` | Filtered table, result line, selected options retained |
| "Clear filters" | Filter bar, no-match empty state | `GET /tasks` | Unfiltered table and `12 tasks` style count |
| Task title link | Task list row | `GET /tasks/<id>` | The task's record |
| "Edit" link | Task list row | `GET /tasks/<id>/edit` | The edit form, filled from the stored task |
| Row status select + "Update" | Task list row | `POST /tasks/<id>/status` | Flash `Status updated to <label>.` and the same filtered list |
| "Update status" | Task detail | `POST /tasks/<id>/status` | Flash and the record re-read with the new badge |
| "Assign" | Task detail | `POST /tasks/<id>/assign` | Flash `Assignee updated.` or `Task unassigned.` |
| "Save task" | Create and edit forms | `POST /tasks` or `POST /tasks/<id>` | Flash `Task created.` / `Task updated.` and the record's page |
| "Cancel" | Create and edit forms | `GET /tasks` | The unfiltered list; nothing was written |
| "Add comment" | Task detail | `POST /tasks/<id>/comments` | Flash `Comment added.`; the comment appended to the conversation |
| "Save project details" | Project | `POST /project` | Flash `Project details saved.`; the definition list reflects the saved values |
| "Back to tasks" / "Back to the dashboard" | Task detail, failure pages | `GET /tasks`, `GET /` | The named screen |

### 7.6.2 Feedback Vocabulary

Success is reported by a flash paragraph rendered below the header, and the flash region is included on every page so a message is never lost between the redirect and the screen it lands on. The seven strings are fixed in the views:

| Message | Written by | After |
|---|---|---|
| `Task created.` | `app/blueprints/tasks.py:384` | An accepted create |
| `Task updated.` | `app/blueprints/tasks.py:442` | An accepted edit |
| `Status updated to <label>.` | `app/blueprints/tasks.py:474` | A status change, from a row or the record |
| `Assignee updated.` | `app/blueprints/tasks.py:512` | An assignment naming a member |
| `Task unassigned.` | `app/blueprints/tasks.py:512` | An assignment cleared with the empty option |
| `Comment added.` | `app/blueprints/tasks.py:540` | An accepted comment |
| `Project details saved.` | `app/blueprints/project.py:98` | An accepted project save |

Every flash is emitted with category `success`, which `partials/_flash.html` maps to `<p class="flash flash--success" role="status">`. Category `error` — which no current view raises — would render `flash--error` with `role="alert"`; any other category falls back to the success presentation, so a message is never dropped for having a category the stylesheet does not name (`app/templates/partials/_flash.html:11-19`).

Other state the reviewer reads back: the task list's result line (the row count, or matches out of the board total), the two list empty states, the detail page's `No comments yet.`, the project screen's `No project details yet.`, and the deadline indicator's wording — `Overdue`, `Due today`, `Due in N days` — which is suppressed on a completed task because finished work is not late (`app/templating.py:259-301`).

### 7.6.3 Rejected-Submission Interaction

A rejected data-entry post returns the same screen at 200 having written nothing, in a fixed arrangement:

1. **Summary above the form** — `<div class="field-error__summary" role="alert">` with the lead-in "There is a problem with this form. Please correct the fields below." and one `<li>` per message, so every problem is visible at once instead of one per submission.
2. **One message beside each offending field** — `<p class="field-error" id="<field>-error">`, with the control carrying `aria-invalid="true"` and an `aria-describedby` that names the error id (and, where the control has one, its hint id).
3. **Every field repopulated** — controls read `values`, which holds the submitted text after a rejection, so only the offending field needs attention. A date input cannot display text that is not a calendar date, so that text is withheld from `value` and stated back instead: `You entered "31/12/2026". This field shows a calendar date only, so the date must be entered again.` (measured on the task form, `id="deadline-submitted"`).

Measured on a create submission with an empty title and `2026-13-01` as the deadline: the page returns 200 with both `<li>` sentences, `id="title-error"` and `id="deadline-error"`, and `aria-describedby="deadline-error deadline-submitted deadline-hint"` on the deadline control.

### 7.6.4 Keyboard and Assistive-Technology Contract

| Contract | Implementation |
|---|---|
| Every control is reachable and operable from the keyboard | Only native elements are used — `a`, `button`, `input`, `select`, `textarea` — and no control depends on a pointer event; the filter bar's button is the sole submit trigger |
| A visible focus indicator survives on every focusable thing | One `:focus-visible` rule draws a 2 px ring with a 2 px offset for anchors, buttons, `.button`, inputs, selects and textareas; nothing sets `outline: none` (`app/static/css/app.css:327-337`) |
| The native date field's calendar button also shows the ring | `input[type="date"]:focus-within:not(:focus)` draws the same ring for the focus stop inside the field's shadow root (`app/static/css/app.css:339-347`) |
| The current screen is identifiable without colour | `aria-current="page"` plus bold weight and an underline with a brand-coloured decoration (`app/static/css/app.css:386-395`) |
| Colour never carries meaning alone | Badges print the status word, deadlines print the date and the relative word, flashes print a sentence, errors print a sentence (`app/static/css/app.css:15-23`) |
| Forms declare their own name and their fields' names | Every form carries `aria-label` ("Project details", "New task"/"Edit task", "Update status", "Assign task", "Add comment"); every control has a `<label for>`; per-row selects add `aria-label="Status for <title>"` because a page of rows would otherwise repeat one accessible name |
| Tables expose their structure | `<caption>Task list</caption>` plus `th scope="col"` on all six headers |
| Mandatory fields are stated, but the browser does not police them | `required` is declared and `novalidate` suppresses browser bubbles so the server's sentence is what is read |
| Announcements are polite unless they report a failure | Success flashes use `role="status"`; the error summary uses `role="alert"`; the flash error variant would use `role="alert"` |

### 7.6.5 Interaction Sequence

```mermaid
sequenceDiagram
    autonumber
    participant R as Reviewer
    participant B as Browser
    participant V as tasks.task_set_status
    participant P as app/validation.py
    participant S as app/services/tasks.py
    participant T as tasks/list.html
    R->>B: Pick a new status, press Update
    B->>V: POST /tasks/1/status with status, origin=list, filter_status
    V->>S: get_task(1)
    S-->>V: Task or None
    V->>P: is_valid_status(status)
    P-->>V: True
    V->>P: parse_task_filters(filter_*)
    P-->>V: validated filters
    V->>S: set_status(1, status)
    S-->>V: updated row
    V-->>B: 302 to /tasks?status=pending with flash Status updated to Completed.
    B->>T: GET /tasks?status=pending
    T-->>R: page with role=status flash and the row's new badge
```

The sequence shows the two properties the interaction layer guarantees: the write happens only after every posted value has been validated, and the page the reviewer lands on is a fresh read of the database, so a refresh cannot resubmit the change.


## 7.7 Visual Design Considerations

The visual system is one hand-written stylesheet, `app/static/css/app.css` (898 lines, 101 rule blocks). It declares 59 custom properties in a single `:root` block (lines 29-135), consumes all 59 through `var()`, contains no `!important`, no `url()`, no `@import` and no external asset, and sets exactly one breakpoint.

### 7.7.1 Token System

| Group | Tokens and values | What they drive |
|---|---|---|
| Surfaces and separators | `--color-bg` `#f6f7f9`, `--color-surface` `#ffffff`, `--color-surface-active` `#e5e9ef`, `--color-border` `#cbd2da`, `--color-border-strong` `#6b7280` | Page background, cards and panels, pressed fills, hairlines versus control boundaries |
| Text | `--color-text` `#1b1f24`, `--color-text-muted` `#5a6472` | Body text and every subordinate line (labels, hints, metadata) |
| Brand ramp | `--color-primary` `#1d4ed8`, `--color-primary-hover` `#1743b3`, `--color-primary-active` `#133a8f` | Primary buttons, links, focus ring |
| Status pairs | pending `#374151` on `#eef1f5`; in progress `#17409e` on `#e7effd`; completed `#146c43` on `#e6f4ec` | The three badges, one pair per closed status value |
| Attention | `--color-danger-text` `#b42318`, `--color-danger-bg` `#fdecea`, `--color-danger` `#b42318` | Overdue deadlines, rejected fields, the error flash |
| Focus | `--color-focus` `#1d4ed8`, `--focus-ring-width` 2 px, `--focus-ring-offset` 2 px | The single focus ring |
| Spacing | `--space-1` … `--space-7` = 0.25, 0.5, 0.75, 1, 1.5, 2, 3 rem | Every padding, margin and gap in the file |
| Typography | `--font-sans`, `--font-mono`; `--text-xs` … `--text-2xl` = 0.75, 0.875, 1, 1.25, 1.5, 2 rem; weights 400/500/700; leadings 1.25/1.5 | Type ramp for headings, labels, hints and the seed command |
| Radius and elevation | `--radius-1` 4 px, `--radius-2` 8 px, `--radius-pill` 999 px; `--shadow-1`, `--shadow-2` | Controls, cards and panels, badges, resting and raised elevation |
| Layout and structure | `--container-max` 1080 px, `--border-width` 1 px, `--control-min` 12 rem, `--control-min-block` 2.75 rem, four grid/quick-action track lists, `--textarea-min-steps` 2 | Page column, table scroll container, control heights, dashboard and quick-action grids |

The breakpoint is written literally (`@media (max-width: 640px)`) because a media-query condition cannot read a custom property — a limitation the token block itself records at its close.

### 7.7.2 Colour Semantics and Contrast

The palette separates a decorative hairline from a control boundary, and that distinction is load-bearing rather than cosmetic: `--color-border` (`#cbd2da`, 1.53:1) is used only for row separators, card edges and header/footer rules, while any form-control edge uses `--color-border-strong` (`#6b7280`, 4.83:1 on a surface and 4.51:1 on the page background), which clears the 3:1 non-text-contrast floor (`app/static/css/app.css:15-22, 631-650`). Text colours are documented as clearing 4.5:1 on both surfaces, and each status text colour clears 4.5:1 on its own background, the completed pair being the lowest of the three.

Colour never states a fact by itself: the status badge prints its word, the deadline prints its date and its relative word, the flash prints a sentence and each field error prints a sentence. The stylesheet's rules only fill behind that text — "No pseudo-element adds or replaces text" (`app/static/css/app.css:749-759`). The four deadline states map onto the palette as muted for a plain date, brand-blue for `Due today`, muted-but-medium for `Due this week`, and danger for `Overdue`.

### 7.7.3 Typography and Spacing

Type runs on a six-step ramp with `--font-sans` (system stack: `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, Roboto, `Helvetica Neue`, Arial) for all text and `--font-mono` only for the inline `code` that quotes the seed command on the dashboard's empty state. Headings are bold at 1.25 leading: `h1` at 2 rem (1.5 rem below 640 px), `h2` at 1.25 rem, `h3` at 1 rem — a deliberate ramp that keeps a panel heading below the section heading above it. `h1` carries `overflow-wrap: anywhere` so a task title at its 200-character bound still wraps; `dd`, `li p` and the first table cell take the same break opportunity for the other unbounded user text (`app/static/css/app.css:168-176, 217-250, 557-568`). Labels are 0.875 rem medium, hints are muted 0.875 rem, and `main > * + *` gives page sections a single one-step vertical rhythm so no section butts against the one above it.

### 7.7.4 Layout and Responsive Behaviour

The page is a centred 1080 px column with 1.5 rem block padding. Layout is expressed through four primitives: `.row` (wrapping flex line for headers, toolbars and action rows), `.stack` (gapped column for page sections and form fields), `.grid` (four equal tracks for the metric cards) and `.quick-actions` (two content-sized tracks whose `display: contents` forms keep controls in reading order). The task table lives in a `.table-wrap` that scrolls horizontally, so a wide table never makes the document scroll sideways.

| Below 640 px | Change |
|---|---|
| Container | Inline padding drops from 1 rem to 0.75 rem |
| Headings | `h1` steps down from 2 rem to 1.5 rem |
| Metric grid | Four tracks collapse to one |
| Quick actions | Two tracks collapse to one, and controls stretch to the track |
| Wrapped rows | A `.row` child takes a full line, except a `.button` (which keeps its own width) and the `.nav` (which keeps its far-edge alignment) |
| Filter panel | Takes a full line, and each labelled filter takes a line of its own |

The task table is not restacked: it keeps its six columns and scrolls inside `.table-wrap`, which is what keeps each row's label-control-button group readable at narrow widths.

### 7.7.5 Component Visual Grammar

| Component | Class(es) | Treatment |
|---|---|---|
| Metric card | `.metric` with `<strong>` count and `<span>` label | Surface card, 8 px radius, resting shadow; hover swaps to the strong border and the raised shadow; active drops the shadow |
| Filter panel | `.filters` | Surface panel whose children are label-over-control columns floored at 12 rem, with the button row as the last child |
| Table | `.table-wrap` + `.table` | Scroll container around a full-width table with hairline row separators, non-wrapping header cells, top-aligned cells and a first column floored at 12 rem |
| Buttons | `.button--primary`, `.button--secondary`, `.button:disabled` | Primary fills with the brand ramp across hover/active; secondary keeps a strong boundary and fills one step on press; disabled keeps the muted fill and the strong boundary and is declared last so it wins |
| Form controls | `.input`, `.select`, `.textarea` | Shared strong border, 4 px radius, full width, one 2.75 rem height for single-line controls; the native select arrow is deliberately retained; a textarea is a block with a two-step minimum height |
| Status badge | `.badge` + `.badge--pending`, `.badge--in-progress`, `.badge--completed` | Pill, 0.75 rem medium text, never wrapped |
| Deadline | `.deadline` + `.deadline--overdue`, `.deadline--today`, `.deadline--soon` | Muted small text, `white-space: nowrap` so "Due today" never splits, the state modifier adding colour and weight |
| Feedback | `.flash--success`, `.flash--error` | Full-width bordered paragraph with the raised shadow, above the content it reports on |
| Empty state | `.empty-state` | Centred surface panel with a dashed strong border; sizes no heading of its own, so the page's own heading levels survive |
| Field errors | `.field-error`, `.field-error__summary` | Danger text beside a control; a tinted bordered block with a medium-weight lead-in and a list above the form |
| Rejected control | `[aria-invalid="true"]` | Danger border, paired with the message that `aria-describedby` names |

### 7.7.6 Accessibility and Inclusive Design

Four properties are treated as invariants of the stylesheet rather than adornments: one focus ring drawn on `:focus-visible` for every focusable element with nothing setting `outline: none`; a 2.75 rem (44 px) minimum block size for every single-line control as the touch-target floor; `white-space: nowrap` on badges and deadlines so a phrase is never split; and `overflow-wrap: anywhere` on the three places unbounded user text reaches the page, which also lowers their contribution to min-content width so one unbroken run cannot widen a column or a table past its container. Contrast pairs are documented at their declaration sites, and the only low-contrast token (the hairline) is restricted to decorative separators. The keyboard and announcement contract — labels, `aria-current`, `aria-invalid`/`aria-describedby`, `role="status"`/`role="alert"`, caption and column scopes — is enumerated in 7.6.4.

### 7.7.7 Deliberate Constraints

- **No client-side styling hooks.** No inline `style` attribute exists in the template tree; every value comes from the stylesheet, so a visual change is one file.
- **No utility classes.** A class names a component that the templates emit, and the stylesheet header records that class names are "a contract with app/templates and none is invented here" (`app/static/css/app.css:11-13`).
- **No framework resets or third-party CSS.** A universal `border-box` reset and base element rules are the whole baseline, which keeps the cascade shallow and the 898-line file readable end to end.
- **No icons, images or webfonts.** The interface communicates through text, borders, weight and colour pairs, which is why the status word and the deadline word are always present in the markup.
- **No animation.** Every state change is a page load; hover and active states acknowledge a pointer press but nothing transitions over time.


## 7.8 References

- `app/templates/base.html` - the page shell: two-block contract, `app_path`-built stylesheet and navigation, `aria-current="page"` rule, flash include, 1080 px container, footer sentence, empty `data:` favicon
- `app/templates/dashboard.html` - the four metric cards, the Tasks and Project areas, both empty states, and the one-create-control rule
- `app/templates/tasks/list.html` - page heading, filter-bar include, the secondary "Create task" link, and the four result-line variants
- `app/templates/tasks/form.html` - the create and edit screens from one template: heading/action selection, five field groups, `novalidate`, deadline hint and unshowable-date echo
- `app/templates/tasks/detail.html` - the record's definition list, the two `display: contents` quick-action forms, comment list and add-comment form
- `app/templates/project.html` - project definition list, empty state, four-field form, date hint and echo rules, `autocomplete="off"`
- `app/templates/errors/400.html` - the `error.name`/`error.code`/`error.description` rendering and the single secondary action
- `app/templates/errors/404.html` - the request-neutral wording and the two secondary actions
- `app/templates/errors/500.html` - the information-disclosure boundary: no exception text, no retry control
- `app/templates/partials/_flash.html` - single `get_flashed_messages` call, `role="status"` versus `role="alert"` mapping, category fallback
- `app/templates/partials/_filter_bar.html` - the GET filter form, its three selects and two controls, and the no-auto-submit rule
- `app/templates/partials/_task_table.html` - six-column table, `<caption>`, per-row status form with carried filters, and the two empty states
- `app/templates/partials/_metric_card.html` - the `metric_card` macro and its single-`.metric` output
- `app/templates/partials/_field_errors.html` - the `error_summary` and `field_error` macros and the `<field>-error` id contract
- `app/templates/` - the complete UI template tree: 14 files, 1,133 lines, holding no script, inline style or event-handler attribute
- `app/static/css/app.css` - the whole visual system: 59 custom properties, 101 rule blocks, component and state rules, the single 640 px breakpoint, contrast notes
- `app/static/` - the static-asset root, which contains only `css/app.css`
- `app/blueprints/dashboard.py` - `dashboard.index` and the two-call context (`dashboard_metrics`, `get_project`)
- `app/blueprints/tasks.py` - the nine task endpoints, template contexts, the five write outcomes, the 400 descriptions and the seven flash strings
- `app/blueprints/project.py` - `project.view`, the `values` mapping for both first save and later edits, and the project flash
- `app/blueprints/` - the HTTP layer that parses a request, calls one service and renders or redirects
- `app/templating.py` - the four filters, the `format_deadline` and `app_path` globals, `reference_day`, the month names and the seven-day `soon` window
- `app/validation.py` - the parser contracts, the 16 `MSG_*` sentences, `FIELD_LIMITS`, `ASSIGNEE_UNGUARDED`-style sentinels (`ASSIGNEE_UNASSIGNED`), `TASK_STATUSES`-derived filter sets, and the query-string rejection messages
- `app/models.py` - `TASK_STATUSES`, `STATUS_LABELS` and `DEADLINE_FILTER_LABELS`, the vocabularies the controls render
- `app/__init__.py` - the five Jinja globals, the 400/404/500 handlers and the 405 handler that redirects a read of a write-only task action
- `app/config.py` - the session cookie settings (`SameSite=Lax`, `HttpOnly`) behind the flash transport, and the five-key configuration the UI runs on
- `app/db.py` - the `init-db` and `seed-db` CLI commands the dashboard's empty state tells the reviewer to run
- `requirements.txt` - the exact pins behind the rendering stack: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0
- Repository inspection with the Flask 3.1.3 test client on a temporary seeded database - measured every screen's status code and byte size, the rendered metric cards, the six table headers, the result-line variants, the two list empty states, the badge and deadline modifiers, rejected-submission markup (`aria-invalid`, `field-error` ids, the error summary), the flash markup, and the 400/404/405/500 responses


### 7.8.1 Measurement and Identifier Reconciliation

Two identifier and measurement details in this chapter are worth pinning, because the surrounding prose of the specification states them differently.

- **Custom-property count.** `app/static/css/app.css` declares 59 custom properties in its single `:root` block (lines 29-135) and consumes all 59 through `var()`, with none declared but unused; both counts were taken by enumerating the `--name:` declarations and the distinct `var(--name)` references in the file. Sections 1.2 and 2.4 describe the same block as 56 properties. Where this chapter gives a number — 7.1.1, 7.7.1 and the `app/static/css/app.css` entry in 7.8 — it uses the measured 59.
- **The one assignee sentinel.** `app/validation.py:167` defines exactly one sentinel, `ASSIGNEE_UNASSIGNED = "unassigned"`, submitted by the filter bar's Unassigned option and read back by `parse_task_filters` as "nobody". The `app/validation.py` entry in 7.8 describes that sentinel; no identifier named `ASSIGNEE_UNGUARDED` exists anywhere in the repository.


# 8. Infrastructure

## 8.1 Applicability Statement and Infrastructure Inventory

> **Detailed Infrastructure Architecture is not applicable for this system.** Taskboard is one Flask process serving one SQLite file to the operator who started it, on one machine. There is no second tier to size, no provider boundary to select, no network hop to design and no artifact to publish. What follows states that conclusion with its evidence, then documents the parts of infrastructure that do exist: the four artifacts of the whole deployment, the external dependencies they need, and the build, distribution and operating requirements the code implies.

### 8.1.1 Why Detailed Infrastructure Architecture Is Not Applicable

The verdict is a census result, not an assumption. A filesystem sweep for every file shape an infrastructure definition normally takes — `Dockerfile*`, `*compose*.yml`, `*.tf`/`*.tfvars`, `Procfile`, `Makefile`, `setup.py`, `setup.cfg`, `MANIFEST.in`, `*.yaml`/`*.yml`, `*.sh`, `*.service`, `*.conf`, `*.cfg`, `*.ini` — returns exactly one path in the whole checkout: `pyproject.toml`. A recursive text search for `docker`, `kubernetes`, `gunicorn`, `waitress`, `uwsgi`, `nginx`, `Procfile`, `terraform` and `ansible` outside the documentation folder returns no file at all. There is no `.github/` directory, no CI definition, no lockfile and no `.env` file.

| Absent artifact | What would normally live there | Where the behaviour lives instead |
|---|---|---|
| `Dockerfile`, compose file, registry config | Image build, base image, tag policy | Source tree run in place by a virtualenv interpreter |
| Kubernetes, Helm, Nomad, ECS, systemd unit | Scheduling, replicas, restart policy, resource limits | One foreground process started by hand (`flask --app app run`) |
| Terraform, CloudFormation, Ansible, Chef | Provisioning and host configuration | `create_app()` creating the database folder and applying the schema |
| CI workflow, `tox.ini`, `noxfile.py`, `Makefile` | Build triggers, staged gates, artifacts | One command, `./.venv/bin/python -m pytest`, configured in `pyproject.toml` |
| Reverse proxy, certificate, load balancer | TLS termination, routing, health polling | None — plain HTTP on loopback to a single listener |
| Migration directory, version table | Schema evolution against populated data | `app/schema.sql` drop-and-create, applied only when the `task` table is absent |

Three properties of the code make a multi-tier architecture the wrong shape, rather than merely an unimplemented one:

- **The state is a local file.** `app/db.py:105-134` opens the file named by the `DATABASE` setting through the standard-library `sqlite3` module; there is no client/server database to place on a data tier.
- **The path is resolved against the checkout.** `app/__init__.py:135-143` resolves a relative `DATABASE` against `os.path.dirname(app.root_path)` — deliberately not `app.instance_path`, which an installed distribution would shift to `<prefix>/var/app-instance` (`app/config.py:65-95`). Process and state are therefore tied to one host's directory layout.
- **The dependency closure is closed.** `requirements.txt` pins exactly seven Flask-family packages (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and nothing else. No cloud SDK, HTTP client, database driver, metrics client or tracing SDK is available to the running process, and no module in `app/` or `seed.py` imports `urllib`, `requests`, `http.client`, `socket`, `smtplib` or `boto3`.

### 8.1.2 The Whole Deployment: Four Artifacts on One Host

Everything an operator has to place is a Git checkout (54 tracked files, 601,957 bytes of non-documentation source), one virtual environment, one interpreter process, and one SQLite file with its two sidecars and its stderr stream.

| Layer | Provided by | Binding or location |
|---|---|---|
| Host | Any machine that can run CPython 3.12 with a writable directory; no hypervisor, cloud account or container runtime | — |
| Interpreter | CPython ≥ 3.12 (`requires-python = ">=3.12"`; measured 3.12.3) with its bundled SQLite (measured library 3.45.1) | `pyproject.toml` |
| Environment | One virtualenv built from `pip install -r requirements-dev.txt`; installed runtime closure ≈4.6 MiB | `.venv/`, excluded by `.gitignore` |
| Web server | Werkzeug 3.1.9 development server started by the Flask CLI; no bind address or port is set anywhere in code | Werkzeug default `127.0.0.1:5000` |
| Application | `create_app()` — Flask 3.1.3, three blueprints on 12 URL rules, four error handlers | `app/__init__.py:90-218` |
| Presentation | Jinja2 3.1.6 with autoescaping, 14 templates, one 28,776-byte stylesheet, no JavaScript | `app/templates/`, `app/static/css/app.css` |
| Command line | click 8.5.0 behind `init-db` and `seed-db` | `app/db.py:249-292` |
| Data store | Standard-library `sqlite3`, WAL journalling, `foreign_keys ON`, 30 s busy timeout | `DATABASE`, default `instance/taskboard.sqlite3` |
| Logging | `app.logger` raised from `NOTSET` to `INFO`, Flask's own stderr handler | No file sink, no rotation, no aggregation |

"The provisioning step" in this system is the application factory itself, and it is idempotent in every part: `os.makedirs(..., exist_ok=True)` creates the folder holding the database (`app/__init__.py:141`), `db.ensure_schema()` applies `app/schema.sql` only when the `task` table is missing (`app/db.py:196-218`), and an unusable `DATABASE` — a directory, an uncreatable folder, bytes that are not SQLite — is translated into one `Error: …` line naming the setting, the resolved path, the library's reason and the fix, so the process exits with status 1 instead of serving (`app/db.py:221-246`; `app/__init__.py:140-172`).

### 8.1.3 External Dependencies

Every external dependency of the deployment is a build-time or host-level one; none is a runtime service. The application makes no outbound connection, resolves no DNS name, fetches no certificate and calls no third-party API, and none of its 14 templates or its stylesheet references an external URL.

| Dependency | Constraint | Supplied by | Needed at |
|---|---|---|---|
| CPython interpreter | ≥ 3.12 (measured 3.12.3) | Host package manager or python.org installer | Build and run |
| SQLite library | Bundled with CPython (measured 3.45.1); no separate server or driver | The interpreter's `sqlite3` module | Run |
| `venv` and `pip` module | Bundled with CPython | The interpreter distribution | Build |
| PyPI runtime closure | 7 exact pins, `requirements.txt` | Package index, at build only | Build |
| PyPI test closure | 7 additional exact pins, `requirements-dev.txt` (pulls `-r requirements.txt`) | Package index, at build only | Build and gate |
| Writable filesystem | Directory holding `DATABASE`, creatable and writable by the process user | Host | Run |
| Web browser | Any current browser; loops over the host's own interface | Host | Run |
| Network egress | None at runtime; package index reachability only for the dependency install | — | Build only |

Two consequences follow directly. A host that can install `requirements-dev.txt` and write one directory is a fully provisioned host — there is no database server to install, no broker to configure, no service account or key to issue. And an air-gapped host is supported *after* the first install: nothing the application does at run time reaches the network.


## 8.2 Deployment Environment

### 8.2.1 Target Environment Assessment

**Environment type.** On-premises: a single machine owned by the operator — a developer workstation or a small server — running one Python process. The repository contains no configuration for a cloud, hybrid or multi-cloud target, and none of the seven runtime pins is a cloud SDK. The interface states the same scope to the visitor: the footer every page shares reads "Taskboard is a local, single-project task manager" (`app/templates/base.html:75`).

**Geographic distribution.** None, and none is possible as designed. The process opens the database file by path on its own filesystem (`app/db.py:105-134`), the relative path resolves against the checkout's parent directory (`app/__init__.py:135-143`), and nothing replicates, mirrors or ships the file anywhere. A second host would hold a second, unrelated database. Because the only client is the host's own browser over loopback, there is no inter-region latency to design for and no data-residency choice to make beyond where the host sits.

**Resource requirements.** Every figure below was measured on this checkout rather than estimated; the interpreter was CPython 3.12.3 across all of them.

| Resource | Requirement | Measured basis |
|---|---|---|
| Process memory | ~34 MiB resident for one serving process | `VmRSS 34,632 kB`, `VmSize 114,188 kB`, `VmPeak 179,724 kB` read from `/proc/<pid>/status` on the running server |
| CPU | Below one core; one thread at rest, thread-per-request while serving (`Flask.run` applies `options.setdefault("threaded", True)`) | 503-case suite exercising every screen in 20.18 s in one process; 4.1 % CPU at 4 s uptime |
| Disk — source | Under 10 MiB for the checkout plus installed wheels | 601,957 bytes tracked (`app/` 242,664; `tests/` 338,144); runtime closure ≈4.6 MiB with Werkzeug's 1,650 KiB the largest member |
| Disk — data | 40,960 bytes for an empty schema and for the seeded dataset alike; grows in 4,096-byte pages | `PRAGMA page_size` 4,096, `PRAGMA page_count` 10, `journal_mode` `wal` |
| Disk — budget | 1 GiB of headroom covers any plausible single-project board | Ten-page file plus a `-wal` and `-shm` sidecar that exist only while a connection is open |
| Network | Loopback only, no egress | Seeded payloads: `/` 1,913 bytes, `/tasks` 18,914 bytes, `/project` 2,736 bytes, `app.css` 28,776 bytes; measured round trip 13.7 ms and 17.9 ms on loopback |
| Log volume | Effectively constant | Five log call sites (`app/__init__.py:216-217`; `app/db.py:193`, `:279-280`) plus Werkzeug's one access line per request |

**Compliance and regulatory requirements.** No control a regulated deployment would require exists in the repository, and the configuration says so itself: the session key falls back to `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`, described in place as visibly fake (`app/config.py:29-32`), and the two cookie flags that are set — `HttpOnly` and `SameSite=Lax` (`app/config.py:56-57`) — sit beside no `SESSION_COOKIE_SECURE`.

| Control area | Status in this repository | Consequence for deployment |
|---|---|---|
| Transport security | No TLS listener, no certificate option, no reverse proxy, no `SESSION_COOKIE_SECURE` (measured default `False`) | Traffic is plaintext HTTP; any bind beyond loopback exposes content and the session cookie |
| Authentication and authorisation | Absent — no user model, login route or role check; all 12 URL rules answer any peer that can reach the port | The host's network position is the entire access control |
| Encryption at rest | Absent — the SQLite file is plaintext | Filesystem permissions and disk encryption are the host's responsibility |
| Audit trail | Absent — only start-up, schema and seed events are logged; no actor column exists in any table and no request is logged by the application | No who-changed-what record can be produced |
| Personal data handling | Sample identities are fictional (`@example.com`); the schema stores no credentials | Nothing in the product establishes consent, retention or erasure |
| Data retention and deletion | Only by replacing the file: `init-db` drops all four tables, `seed-db` rebuilds them | Retention is an operator file-management decision, not a feature |

The practical position: the deployment is suitable for non-regulated, single-machine use where the host is trusted and the path to the process is loopback. Handling personal or regulated data would first require TLS termination, an authentication layer, an audit log, encryption at rest and a documented retention procedure — none of which exists in the checkout.

### 8.2.2 Environment Management

**Infrastructure as Code.** There is no IaC: no `*.tf`, no CloudFormation or ARM template, no Ansible, Chef or Puppet content, no provisioning script and no `Makefile`. Reproducibility rests on three substitutes the repository does own, each idempotent so a re-run converges instead of duplicating.

| Substitute for IaC | Mechanism | Why it is sufficient here |
|---|---|---|
| Exact dependency specification | Two requirement files with `==` pins only — no ranges, extras, markers, hashes or index URLs | A fresh virtualenv resolves to exactly one dependency set |
| Declarative bootstrap in code | `os.makedirs(..., exist_ok=True)` for the database folder; `ensure_schema()` applying DDL only when `task` is absent | Provisioning a host reduces to starting the application once |
| Self-describing data model | `app/schema.sql` carries child-first `DROP TABLE IF EXISTS` statements plus all four tables and four indexes | A database is rebuilt from one file, and executing it twice in a row is safe |

The provisioning procedure, which is the whole of what an IaC template would otherwise describe:

| Step | Command | Effect and idempotence |
|---|---|---|
| 1. Install interpreter | Distribution package manager for CPython ≥ 3.12 | No-op when a conforming interpreter is present |
| 2. Create environment | `python3 -m venv .venv` | Safe to re-run; `.venv/` is git-ignored |
| 3. Install dependencies | `pip install -r requirements-dev.txt` | Installs the runtime closure plus the seven test pins; re-running converges |
| 4. Configure (optional) | `export DATABASE=…`, `export SECRET_KEY=…` | Both have working defaults, so the process starts with neither set |
| 5. Bootstrap schema (optional) | `flask --app app init-db`, or let the first start apply it | Drops and recreates all four tables; sidecars are recreated as needed |
| 6. Load sample data (optional) | `flask --app app seed-db` | Rebuilds the schema and inserts 1 project, 5 members, 12 tasks, 8 comments |

**Configuration management.** Configuration is five keys resolved in one place, `app/config.py:53-59`, with a precedence chain of caller mapping → environment variable → documented default. Exactly two environment variables are read anywhere in the codebase, and an empty value is treated as unset (`os.environ.get(...) or DEFAULT`), so `DATABASE=""` cannot produce an empty path.

| Setting | Default | Operational override |
|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3`, resolved against the checkout root into an absolute path | An absolute path on a backed-up volume |
| `SECRET_KEY` | `DEV_SECRET_KEY = "dev-only-insecure-secret-key"`, documented as development-only | A real secret supplied only through the environment |
| `SESSION_COOKIE_SAMESITE` | `"Lax"` | Left at `Lax`; overridable only through the caller mapping |
| `SESSION_COOKIE_HTTPONLY` | `True` | Left `True`; ditto |
| `TESTING` | `False` | Set only by the test fixtures (`tests/conftest.py:70-79`), never by an operator |

A caller-supplied mapping outranks the environment, which is exactly how each test pins its own temporary database and secret key — no test can be influenced by a developer shell. `create_app()` raises the `app` logger from `NOTSET` to `INFO` only when the caller has not chosen a level (`app/__init__.py:129-130`), which makes a host-level logging configuration the supported seam for changing log behaviour without a code change.

**Environment promotion strategy.** The repository defines no staging or production environment files and no per-tier configuration split, so promotion is expressed entirely by configuration precedence, with the test suite standing in as the verification tier (§8.9.4).

| Tier | Data | Distinguishing configuration |
|---|---|---|
| Development | Disposable `instance/taskboard.sqlite3`, git-ignored and rebuildable by `seed-db` | Nothing set; the development fallbacks apply |
| Verification | A fresh `tmp_path` SQLite file per test, seeded on demand | `TESTING=True`, a fixed test secret key, an absolute `DATABASE` (`tests/conftest.py:63-92`) |
| Operation | The database named by `DATABASE`, copied before any change | `DATABASE` and `SECRET_KEY` both set in the environment |

Promotion of a schema change is manual and unavoidable: `app/schema.sql` drops and recreates every table, and `ensure_schema()` applies it only when the `task` table is absent, so a changed schema is never applied to an existing database by restarting the application.

**Backup and disaster recovery.** The only state worth backing up is the SQLite file and its sidecars; everything else is reproducible from the checkout. Nothing in the repository schedules a backup, takes a snapshot or ships data anywhere.

| Asset | Failure mode | Recovery action |
|---|---|---|
| `taskboard.sqlite3` with `-wal` and `-shm` | Deleted, corrupted, or copied mid-write | Stop the process, copy the three files back (or take the copy with `sqlite3 … ".backup"`), restart; the schema is reapplied only if `task` is missing (`app/db.py:196-218`) |
| Database contents | Data loss with an intact schema | `flask --app app seed-db` rebuilds the schema and restores the 28-row sample dataset, printing one summary line |
| Unusable database | Start-up refuses with a one-line `ClickException`; the file is left untouched | Delete the file named in the message and re-run `seed-db` (`app/db.py:221-246`) |
| Application source | Host loss or a bad edit | Re-clone the checkout (66 commits on `main`, no tags) and reinstall the pins |
| Virtual environment | Interpreter upgrade or corruption | Recreate with `python3 -m venv .venv` and `pip install -r requirements-dev.txt` |

Recovery objectives follow from that model rather than from a published SLA. The **recovery point objective is set by how recently the file was copied** — the application keeps no journal beyond SQLite's own WAL, so a copy taken during a write without SQLite's backup API can be internally inconsistent. The **recovery time objective is minutes**: a file restore plus one process start, or in the worst case a re-clone plus a `seed-db` that costs seconds on a 40 KB database.

**Maintenance procedures.** Maintenance is file-and-process work with no automation behind it — no scheduled job, no migration tool and no supervisor.

| Task | Cadence | Command or action | Risk if done wrong |
|---|---|---|---|
| Gate a change | Before every deployment | `./.venv/bin/python -m pytest` from the repository root | None; the run writes only the `.coverage` data file |
| Back up the database | Before any reseed, schema edit or host change | Stop the process, copy the database and any `-wal`/`-shm` files | A copy taken while a writer is active can be inconsistent |
| Restart the process | After a code or configuration change | Stop the process, then `flask --app app run` | Requests are refused while it is down; there is no queue or drain |
| Reset to an empty schema | When data must go | `flask --app app init-db` | Destroys every row: the DDL opens with four `DROP TABLE IF EXISTS` |
| Restore the sample dataset | To return to a known board | `flask --app app seed-db` | Destroys every row and recomputes all dates from the day it runs |
| Capture logs | Continuously, if history is wanted | Redirect the process's stderr to a file and rotate it | A closed terminal takes the only failure record with it |
| Watch disk | Periodically | Check the database file size and any `-wal` sidecar | An unattended long-lived writer can grow the WAL until a checkpoint |
| Verify after restart | Every restart | The probe set in §8.6.2 plus the start-up INFO record | A silent misconfiguration looks identical to a healthy start |

The one procedure that needs care is a schema change, because the data layer has no migration mechanism: there is no version table, no migration directory and no `PRAGMA user_version` write anywhere. Applying a changed schema means exporting rows first:

1. Stop the process.
2. Copy the database and its sidecars — the rollback point for the whole change.
3. Export the rows (`sqlite3 taskboard.sqlite3 .dump`, or per-table CSV).
4. Edit `app/schema.sql`, the single home of the DDL.
5. Run `flask --app app init-db` to apply the new schema to an empty database.
6. Reload the exported rows with a reviewed script. Nothing in the repository performs this step; it is written per change and is the point at which a data error can enter.

Schema changes should therefore be batched, since each one costs a full export and reload. And because the database is treated as disposable by design — `.gitignore` excludes `instance/`, `*.sqlite3` and the sidecars, and `seed-db` rebuilds it — a decision to keep real data in it converts the file into a backed-up asset and makes step 2 a standing requirement rather than an option.


## 8.3 Cloud Services

**Cloud services are not used.** The repository gives the reason structurally rather than by preference: its entire persistence layer is one SQLite file opened in-process through the standard library (`app/db.py:105-134`), its whole runtime dependency set is seven Flask-family pins, and no module in `app/`, `seed.py` or the templates opens an outbound connection. There is consequently no provider to select, no core service to version, no availability zone to design for and no provider-specific compliance surface to inherit.

| Cloud capability | Required? | Why not |
|---|---|---|
| Managed database | No | The data layer is stdlib `sqlite3` on a local file; no hosted-database driver is in the closure |
| Object storage | No | Nothing reads or writes an object store; the only persisted artifact is the database file and the only served asset is `app/static/css/app.css` |
| Queue, broker, cache | No | All work is synchronous inside one request; the five service modules call `get_db()` and return frozen dataclasses |
| Secret manager, KMS, IAM | No | Configuration is two environment variables plus three defaults (`app/config.py:53-59`); no identity, role or key-management code exists |
| CDN, DNS, load balancer, certificate | No | The browser fetches one stylesheet from the same origin; `app_path` builds every link from the URL map (`app/templating.py:304-330`) |
| Cloud SDK or API client | No | The import census finds only Flask-family packages, `click` and the standard library |
| Compute instance | Only as plain hosting | The process needs a CPython 3.12 interpreter and a writable directory — nothing else |

**Provider selection and justification.** No provider is selected. The justification is the measured footprint: a ~34 MiB resident process, under one core, a 40 KB database and loopback-only traffic fit any machine that can run CPython 3.12, so a provider choice adds procurement and billing surface without adding a capability the application uses.

**High availability design.** None exists, and none is possible within the current architecture. Availability equals the uptime of one process on one host; the state is one file that two writers cannot safely share; there is no replica, no failover target, no health endpoint for a load balancer to poll and no session store beyond the flash cookie, so a second instance would contend for the SQLite write lock rather than add capacity. The only high-availability mechanisms present are local: WAL journalling lets a reader work from its snapshot while a writer holds the lock, and a 30-second busy timeout absorbs a competing writer instead of failing the page (`app/db.py:57-62`, `:119-134`).

**Cost optimisation.** There is no cloud spend to optimise, so the discipline is host-level: the deployment adds no idle managed service, no egress charge and no licence, and its storage grows in 4 KB pages only as rows are written. §8.8.2 prices the optional case of hosting the same single process on a small cloud virtual machine, which is a hosting decision rather than an application requirement.

**Security and compliance considerations.** Because no provider boundary exists, none of the controls a cloud deployment typically inherits is available — network isolation, managed key custody, provider audit logs, DDoS absorption, certificate management. The posture is entirely the host's: loopback-only binding, plaintext HTTP, no authentication, `HttpOnly` and `SameSite=Lax` cookies and Jinja autoescaping (§8.2.1, §8.7.3). A deployment needing any inherited control would have to add it at the host or network layer, and nothing in the repository describes how.


## 8.4 Containerization

**Containerization is not applicable to this system.** The checkout holds no `Dockerfile`, no `.dockerignore`, no compose file, no image reference, no registry configuration and no build step that produces or consumes an image, and `.gitignore` carries no image-related pattern. The only run mode in the repository is a source tree executed by a virtualenv interpreter — `pip install -r requirements-dev.txt`, then `flask --app app run` — so there is no image to select a base for, version, optimise or scan.

| Container concern | Position in this repository |
|---|---|
| Platform selection | None; no container runtime, daemon or CLI is referenced by any tracked file |
| Base image strategy | Not applicable — no image exists |
| Image versioning | Not applicable; the only version marker is `version = "0.1.0"` in `[project]`, which nothing reads at run time |
| Build optimisation | Not applicable; there is no build — the source is executed in place, with one hand-written stylesheet and no bundler |
| Security scanning | Not applicable, and absent at the host level too: no scanner, SBOM or vulnerability audit is configured |

Packaging the application into an image would not be free, because three properties of the code assume the checkout's own layout at run time. They are recorded so that any future containerisation is a reviewed design change rather than a surprise:

- **The database lives outside the package.** `create_app()` resolves a relative `DATABASE` against `os.path.dirname(app.root_path)` and creates the folder itself (`app/__init__.py:135-143`, `app/config.py:65-95`). An image would need a mounted volume for `instance/`, or an absolute `DATABASE` pointing at one — and that volume would carry the only state that survives the container.
- **`seed-db` imports a top-level module.** The command executes `from seed import seed_database` and, when that import fails on the name `seed`, reports "seed.py was not found at the repository root; run this command from there." (`app/db.py:82-84`, `:268-276`), so the working directory must be the repository root.
- **The DDL is read from the package.** `seed.py` resolves the schema as `Path(__file__).resolve().parent / "app" / "schema.sql"` (`seed.py:36`) and `app/db.py` reads it through `current_app.open_resource` (`app/db.py:64-67`, `:188-193`), so the `app/` package layout has to survive whatever mechanism delivers the code.

If an image is ever built, these are the minimum requirements the code imposes rather than choices: a base image supplying CPython 3.12 and the bundled SQLite, the repository root as working directory, a non-root user that can write the database folder, a volume for `DATABASE`, and a probe against `GET /` returning 200 — because no health route exists to probe instead.


## 8.5 Orchestration

**Orchestration is not applicable to this system.** Nothing in the checkout is scheduled, clustered, replicated, load-balanced or supervised: there is no Kubernetes manifest, Helm chart, compose file, Swarm or Nomad job, ECS task definition, systemd unit, supervisord configuration or process manager. The complete runtime is one process in the foreground of the shell that started it, listening on loopback, with the application's whole state in a file on the same host.

| Orchestration concern | Position in this repository |
|---|---|
| Platform selection | None; no orchestrator is referenced by any tracked file, and no YAML manifest of any kind exists |
| Cluster architecture | Not applicable — no cluster, node pool, namespace or scheduler; measured `Server: Werkzeug/3.1.9 Python/3.12.3` from one process |
| Service deployment strategy | Not applicable — a deployment is a process restart (§8.6.2) |
| Auto-scaling | Not applicable and not implementable as designed: scaling needs a health signal and a shared-state story, and neither exists — `/health`, `/healthz`, `/readyz` and `/metrics` all answer 404 |
| Resource allocation policies | None inside the application; limits can only be set on the host. `app/config.py` holds five keys, none of which is a CPU, memory or connection limit |

Two structural facts make replication unsafe rather than merely unnecessary, and they are why orchestration would be the wrong answer even if a platform were available:

- **A single-writer data file.** Every connection opens the same SQLite file; WAL lets readers work from their snapshot and the 30-second busy timeout absorbs a competing writer, but two processes writing serialise on the file lock rather than scale (`app/db.py:57-62`, `:105-134`).
- **A deliberately single project row.** `app/schema.sql:22-23` pins the project table with `CHECK (id = 1)`, so the data model has no tenant or shard to distribute across instances.

What a supervising mechanism would replace is the operator's own restart discipline: today the process is started by hand, its stderr is the only log destination, and there is no restart-on-failure or start-on-boot behaviour. If a supervisor is added, it must keep the instance single: a second copy of the process opens the same file and contends for the same write lock, and the only safe supervision is restart-in-place.


## 8.6 CI/CD Pipeline

No CI/CD service is configured in this repository: there is no `.github/` directory, no `.gitlab-ci.yml`, no `Jenkinsfile`, `tox.ini`, `noxfile.py`, `Makefile` or `.pre-commit-config.yaml`. What does exist is a complete, self-deciding build gate any runner can execute as one command — `pytest` collects the suite, measures branch coverage over `app/` and fails the run on a shortfall — plus the restart procedure the code implies. Those two are documented here as the build and deployment pipelines.

### 8.6.1 Build Pipeline

**Source control triggers.** Nothing in the repository initiates a build. The git history shows 66 commits on `main`, no tags, and no workflow file that was ever added and removed.

| Trigger | Status | Evidence |
|---|---|---|
| Commit or push hook | Absent — no CI definition of any kind | No `.github/`, no `*.yml`/`*.yaml`, no `Jenkinsfile` |
| Pull-request gate | Absent — merge commits are recorded with no automated check attached | `git log` merge commits; no workflow configuration |
| Manual invocation | The only real trigger | `./.venv/bin/python -m pytest` from the repository root (`requirements-dev.txt:3`) |
| Schedule, tag or release trigger | Absent | `git tag` returns nothing |

**Build environment requirements.** The environment is deliberately minimal, which is what lets the same command run on a workstation and on any runner.

| Requirement | Value | Why it is fixed there |
|---|---|---|
| Interpreter | CPython ≥ 3.12; measured 3.12.3 | `requires-python = ">=3.12"` in `pyproject.toml` |
| Isolated environment | One virtualenv built by `pip install -r requirements-dev.txt` | `requirements-dev.txt:1-4`; `.gitignore` excludes `.venv/` |
| System toolchain | None — no compiler, database server, broker, Node.js runtime or browser driver | Pure-Python Flask-family pins, stdlib `sqlite3`, in-process tests via Flask's own test client |
| Disk and network | Under 10 MiB working set; network only for the dependency install | 601,957 bytes of tracked source; no runtime egress |
| Duration | Dependency install in seconds; gate measured at 20.18 s bare and 25.32 s under coverage | Measured on this checkout with CPython 3.12.3 |
| Outputs | Terminal coverage table and the `.coverage` data file in the repository root | `pyproject.toml`; `.coverage` is git-ignored |

```bash
python3 -m venv .venv
./.venv/bin/pip install -r requirements-dev.txt
./.venv/bin/python -m pytest
```

**Dependency management.** Two requirement files with exact `==` pins and nothing else — no ranges, extras, environment markers, hashes, index URLs or lock file. The second file pulls the first in, and the install-through-the-dev-file rule exists so the runtime file is never typed alone.

| Set | Pins | Contents |
|---|---|---|
| Runtime closure | 7 | Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0 |
| Test-time additions | 7 | pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0 |
| Install rule | — | `pip install -r requirements-dev.txt` installs both sets |
| Integrity | — | No hashes and no lock file; pins are version-exact but not content-verified |

The consequence is that a build is reproducible in versions but not verified in bytes: `pip install --require-hashes` against a generated lock file would close that gap, and no such file exists today.

**Artifact generation and storage.** No artifact is built or stored. The distribution unit is the Git checkout itself.

| Artifact | Produced today? | Origin | Evidence |
|---|---|---|---|
| Wheel or sdist | No | `pip install .` would use the setuptools backend implied by the `[project]` table, since no `[build-system]` is declared | `pyproject.toml`; `.gitignore` already excludes `build/`, `dist/`, `*.egg-info/` |
| Container image | No | Nothing builds an image (§8.4) | Absence census |
| Static asset bundle | No | `app/static/css/app.css` is served as committed; no bundler or preprocessor | `app/static/css/app.css` |
| Test or coverage report | Partially | `.coverage` data file in the repository root; no JUnit XML or HTML report is configured | `addopts` carries `--cov-report=term-missing` only |

**Quality gates.** Two gates are enforced, and both on every invocation rather than at a chosen stage, because they are configured in `pyproject.toml` and applied by the runner.

| Gate | Threshold | Enforced by | Measured result |
|---|---|---|---|
| Test outcome | Every collected case passes | pytest exit status | 503 passed in 20.18 s, exit 0 |
| Branch coverage of `app` | ≥ 85.00 %, compared at two decimals | `fail_under = 85` with `precision = 2` in `[tool.coverage.report]`, applied by pytest-cov through `addopts` | 99.62 % (832 statements, 228 branches) |
| Coverage scope | The `app` package only | `source = ["app"]` and `--cov-branch` | `seed.py`, `Welcome.py` and root scripts are never measured |
| Absent gates | — | No linter, formatter, type checker, security scanner, dependency audit or secret scan is pinned or configured | `requirements-dev.txt` holds only the seven test-execution pins |

Two modules account for the entire margin below 100 % and are named in every run's `term-missing` output: `app/db.py` at 97.40 % (the already-initialised short-circuit in `ensure_schema`, line 216) and `app/services/members.py` at 90.91 % (`get_member` for an id outside SQLite's integer range, line 57). The gate should be read as a floor check, not a target: the tree sits 14.62 points above it.

### 8.6.2 Deployment Pipeline

**Deployment strategy.** The only viable strategy is an in-place, stop-the-world replacement: stop the process, place the new checkout or configuration, start the process again.

| Strategy | Applicability | Reason |
|---|---|---|
| Blue-green | Not applicable | Two live environments would both write the one SQLite file |
| Canary | Not applicable | Traffic splitting needs a balancer; the only client path is loopback to one listener |
| Rolling | Not applicable | Multiple instances behind a balancer exist nowhere in the repository |
| In-place restart (adopted) | Applicable | One process, one file, seconds to restart; the schema bootstrap makes a restart safe on a fresh or existing database |

**Environment promotion workflow.** Promotion repeats the same five steps at every tier; only the environment variables differ, because no per-tier configuration files and no deployment automation exist.

| Step | Action | Verification |
|---|---|---|
| 1. Gate | Run the suite in a virtualenv built from the pins | Exit 0 with the 85 % floor reached |
| 2. Preserve state | Copy the database and any `-wal`/`-shm` sidecars with the process stopped | The copy opens and reports the expected row counts |
| 3. Place code | Update the checkout to the intended commit | `git log -1` names the commit |
| 4. Configure | Set `DATABASE` and `SECRET_KEY` in the environment | The start-up INFO record appears; the resolved path appears at DEBUG |
| 5. Start and probe | Start the server and run the post-deployment probes below | Every probe matches its expectation |

**Rollback procedures.** With no migration framework and no versioned artifacts, rollback is expressed in files and processes.

| Change rolled back | Action | Data implication |
|---|---|---|
| Application code | Stop the process, `git checkout <previous commit>`, start again | Database untouched; the schema is applied only when `task` is missing |
| Configuration | Unset or correct `DATABASE`/`SECRET_KEY` and restart | A wrong `DATABASE` is reported as a one-line CLI error naming the path and the fix, the file left byte-identical |
| A `schema.sql` change | Restore the previous `schema.sql`; the new DDL cannot be un-applied to a populated database | Rows survive only if exported first — the DDL drops and recreates all four tables |
| Data damage (corruption, accidental `init-db` or `seed-db`) | Restore the copied file, or rebuild with `flask --app app seed-db` | A reseed returns the 28-row sample dataset and discards everything else |

**Post-deployment validation.** Each probe below is an observed behaviour of the current code, so a pipeline step can assert it without new instrumentation.

| Probe | Expected result | Basis |
|---|---|---|
| `GET /` | 200, 1,913 bytes seeded or 1,978 bytes empty, four metric cards | `app/blueprints/dashboard.py`; measured |
| `GET /tasks`, `GET /project` | 200, 18,914 and 2,736 bytes seeded | Measured |
| `GET /tasks/<unknown id>` | 404 rendered by `errors/404.html` inside the shared shell, not a Werkzeug page | `app/__init__.py:187-190`; measured 1,308 bytes |
| `GET /static/css/app.css` | 200, 28,776 bytes | Measured |
| `flask --app app seed-db` | Prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` | `seed.py:446-449` |
| Start-up log | INFO `Taskboard ready; database initialised from the configured DATABASE setting`; the path only at DEBUG | `app/__init__.py:216-217` |
| Response headers | `Server: Werkzeug/3.1.9 Python/3.12.3`, which confirms the runtime the process actually runs | Measured |

**Release management.** There is no release process to inherit: no annotated tags, no `CHANGELOG`, no `LICENSE`, no release notes and no version bump anywhere. `version = "0.1.0"` in `pyproject.toml` is the only version marker and nothing reads it at run time, so a release is whatever commit `main` points at when the gate passes and a consumer cannot distinguish two releases from the application's own output. The minimum improvement that fits the existing shape is an annotated tag on each gated commit, since the gate already produces the evidence a release note would cite.


## 8.7 Infrastructure Monitoring

The repository ships **no infrastructure monitoring**: no metrics endpoint, no agent or exporter, no tracing, no error tracker, no alert rule, no log aggregation, no operational dashboard and no health check. All 12 URL rules are reviewer-facing pages or the static route, and `/health`, `/healthz`, `/readyz` and `/metrics` each answer 404. What exists is a stderr log stream and the development server's own access log.

Section 6.5 owns the signal inventory, metric definitions, thresholds and incident procedures for that stream. This sub-section covers the infrastructure layer only: what an operator can measure about the host and the process, what the deployment costs to watch, and which security and audit controls are missing.

### 8.7.1 Resource and Performance Monitoring

| Signal | Instrumented? | What is actually available |
|---|---|---|
| Process liveness | No | The port accepts a connection or refuses it; nothing asserts liveness on a schedule |
| Memory and CPU | No | Host tooling only: `VmRSS 34,632 kB`, `VmSize 114,188 kB`, `VmPeak 179,724 kB`, one thread at rest, read from `/proc/<pid>/status` |
| Disk consumption | No | Host tooling plus the file's own size: 40,960 bytes in ten 4,096-byte pages, plus `-wal`/`-shm` while a connection is open |
| Request rate and latency | Partially | Werkzeug writes one access line per request — `127.0.0.1 - - [...] "GET / HTTP/1.1" 200 -` — with no duration and no size field; nothing aggregates it |
| Application errors | Partially | Flask emits one `ERROR` record with a traceback to stderr when a view raises; no counter, no alert, no retention |
| Database contention | No | A blocked statement waits up to 30 s and then the request ends on the 500 page; nothing measures the wait |
| Notification path | No | No alert rule, webhook, mailer or pager integration anywhere in the tree |

The five log call sites are the whole of the product's own telemetry: start-up at INFO (`app/__init__.py:216`), the resolved database path at DEBUG (`:217`), a schema-application record (`app/db.py:193`), and the seed command's INFO and DEBUG pair (`:279-280`). Two of them deliberately omit the filesystem path, so INFO output leaks no directory layout. No `dictConfig`, `basicConfig`, `FileHandler` or rotation exists, which means the log's lifetime is the terminal's lifetime.

A deployment that needs real monitoring must add it at the host or wrapper layer. The minimum set that fits this architecture, none of which is implemented:

| Control to add | Why this system needs it | Cheapest fitting implementation |
|---|---|---|
| External uptime probe | A dead single process is otherwise invisible | Poll `GET /` every minute; alert after two consecutive non-200 responses |
| stderr capture with rotation | The only failure signal is a stderr traceback a closed terminal loses | Redirect the process's stderr to a file and rotate it (§8.2.2) |
| Host resource sampling | Memory, disk and CPU have no in-app view | Sample the process's RSS and the database file size from the host |
| Restart on failure | Nothing restarts the process today (§8.5) | Any host-level supervisor, kept single-instance |

### 8.7.2 Cost Monitoring and Optimization

| Cost concern | Position | Consequence |
|---|---|---|
| Billing or usage metering | None — no cloud account, SDK or billing API is referenced anywhere | There is no spend to attribute, tag, budget or alert on |
| Cost of idle capacity | One process at ~34 MiB resident, under one core, a 40 KB database | The deployment's cost is the host's cost whether or not a request is served |
| Cost of verbosity | Five log call sites, no per-request application logging | Log volume, and therefore log storage cost, is effectively constant |
| Cost of data growth | Rows are text in 4 KB SQLite pages; the empty schema and the seeded dataset are both exactly 40,960 bytes | Storage grows only with real usage, and slowly |
| Optimisation lever inside the application | None meaningful — no cache to right-size, no pool to tune, no replica to downscale | Optimisation is entirely a host-sizing decision (§8.8) |

### 8.7.3 Security Monitoring and Compliance Auditing

**Security monitoring is absent.** There is no intrusion detection, web application firewall, rate limiting, failed-access auditing, file-integrity monitoring or log shipping. The process logs no authentication event because there is no authentication; it logs no authorisation decision because there are no roles; and it logs no data change because no service writes an audit row.

| Security control | Present? | Detail |
|---|---|---|
| Authentication and authorisation events | No | No user, login or role concept; all 12 URL rules are open to anyone who can reach the port |
| Data-change audit trail | No | `created_at` (and `updated_at` on project and task) exist, but no actor column anywhere, so who changed a row cannot be reconstructed |
| Access log | Partially | Werkzeug's per-request line on stderr: method, path, status, peer address; unparsed and unshipped |
| Transport and header hardening | No | No TLS, HSTS, CSP, `X-Frame-Options` or `X-Content-Type-Options`; measured headers are `Server`, `Date`, `Content-Type`, `Content-Length`, `Vary: Cookie`, `Connection: close` |
| Session protection present | Yes | `HttpOnly` and `SameSite=Lax` cookies, signed with a key that falls back to the visibly fake `DEV_SECRET_KEY` (`app/config.py:29-32`, `:56-57`) |
| Injection and XSS defence present | Yes | Parameterised SQL throughout the services, Jinja autoescaping on all 14 templates, a NUL-stripping parser in `app/validation.py` |
| Error-message hygiene | Yes | The 500 page carries no exception text; INFO records carry no filesystem path |

**Compliance auditing cannot be performed against this repository as it stands.** The only durable record of activity is the database's own row timestamps: there is no append-only log, no tamper-evident store, no retention period and no way to attribute a change to a person or a process. That is coherent with the product's stated scope — a local, single-project board for one operator who also owns the host (`app/templates/base.html:75`) — but a deployment in any audited context must add, at minimum, an actor-attributed change log, log retention with access control, and TLS with an authentication layer in front of the application.


## 8.8 Resource Sizing and Cost Estimates

### 8.8.1 Resource Sizing Guidelines

Sizing follows from the measured footprint in §8.2.1: the process is small, the state is tiny, and the binding constraint is not memory but the single-writer data file.

| Tier | Concurrent reviewers | vCPU | RAM |
|---|---|---|---|
| Documented use — one operator on the host | 1 | Any single core, shared is fine | 512 MiB (measured ~34 MiB resident) |
| Small team on one host, loopback or LAN | up to ~5 | 1 | 1 GiB |
| Beyond a handful of simultaneous writers | — | 1 | Not a sizing problem: the data layer serialises writers, so more capacity adds no write throughput |

| Storage element | Sizing rule | Measured anchor |
|---|---|---|
| Operating system and interpreter | Distribution minimum plus the CPython 3.12 install | Outside the repository |
| Checkout and virtual environment | Under 10 MiB including installed wheels | 601,957 bytes of tracked source; runtime closure ≈4.6 MiB |
| Database | Start at the 40,960-byte ten-page file; rows add hundreds of bytes each, so 1 GB of headroom covers any plausible single-project board | Empty schema and the 28-row seeded dataset are both exactly 40,960 bytes |
| Log destination | A few kilobytes per start, unbounded only if DEBUG is enabled | Five call sites, no per-request application logging |
| Backup copies | Two or three retained copies of the database file per host | Each copy is well under 1 MB today |

### 8.8.2 Infrastructure Cost Estimates

The repository's own deployment model has **no infrastructure cost**: it runs on a machine the operator already owns, with no managed service, egress, licence or hosted dependency. The tables price the realistic alternatives for a deployment that wants the host to belong to someone else, using list prices observed on 15 December 2026 and excluding tax.

| Option | Configuration | Monthly list price | Source |
|---|---|---|---|
| Self-hosted, as designed | Existing workstation or on-premises machine | $0 incremental | The only model the repository describes |
| Smallest cloud VM | 1 vCPU, 512 MiB, 10 GiB SSD, 500 GiB transfer | $4.00 | DigitalOcean Basic Droplet |
| Smallest cloud VM (alternative) | 2 burstable vCPU, 512 MB, 20 GB SSD, 1 TB transfer | $5.00 ($3.50 IPv6-only) | AWS Lightsail Nano-0.5GB |
| 1 GiB cloud VM | 1 vCPU, 1 GiB, 25 GiB SSD | $6.00 | DigitalOcean Basic Droplet |
| 1 GiB cloud VM (EU) | 1 vCPU, 1 GB, 20 GB NVMe, plus IPv4 €0.50 | €5.49–€6.49 (≈$6.00–$7.00) | Hetzner CPX02, by location |
| Block volume for the database | 10 GB attached volume | $1.00 | $0.10/GiB-month (DigitalOcean Volumes, Lightsail block storage) |
| Off-host backup target | Object storage bucket | $5.00 | DigitalOcean Spaces, 250 GiB plus 1 TiB egress |

| Deployment scenario | Components | Indicative monthly total | Annualised |
|---|---|---|---|
| Local host (documented model) | Existing machine, no added service | $0 | $0 |
| Minimal hosted instance | Smallest VM plus a 10 GB volume | ≈$5.00 | ≈$60 |
| Comfortable hosted instance | 1 GiB VM plus a 10 GB volume | ≈$7.00–$8.00 | ≈$84–$96 |
| Hosted with off-host backups | Comfortable VM, volume, object-storage bucket | ≈$12.00–$13.00 | ≈$144–$156 |

Three cost properties follow from the architecture rather than from a vendor choice. There is **no managed-database line item**, because SQLite runs in-process. There is **no CDN, load-balancer, NAT-gateway or egress line item**, because the only client is the host's own browser and the application makes no outbound request. And there is **no scale-driven cost curve**: a second instance would contend for the same write lock rather than add throughput, so cost grows only if the operator chooses a larger host.

**Scalability position.** Scaling is vertical only and bounded by the data layer. The application holds no in-memory state between requests beyond the per-request connection cached on `flask.g`, so more RAM or CPU buys headroom for concurrent readers but not capacity for concurrent writers; every write goes to one SQLite file, with the 30-second busy timeout as the only contention control. Concurrent writers are therefore capped at one, horizontal instances are unsafe without a server-side database and a schema change away from `CHECK (id = 1)`, and any requirement beyond that — several simultaneous editors, more than one project, a hosted multi-user service — is a product change before it is an infrastructure change.


## 8.9 Required Diagrams

### 8.9.1 Diagram Inventory

| Figure | Subject it establishes | Form |
|---|---|---|
| Figure 8.1 | Infrastructure architecture: the four artifacts of the whole deployment and their connections | Flowchart, left to right |
| Figure 8.2 | Deployment workflow: from a commit to a serving instance, with its gate and rollback | Flowchart, top down |
| Figure 8.3 | Environment promotion flow: the three tiers and what distinguishes each | Flowchart, left to right |
| Figure 8.4 | Network architecture: the single loopback path and the absent egress | Flowchart, left to right |

### 8.9.2 Infrastructure Architecture

**Figure 8.1 — The whole deployment on one host**

Every element below exists in the checkout or on the host; no boundary, proxy, queue or managed service is elided, because none exists.

```mermaid
flowchart LR
    subgraph ClientSide["Operator workstation browser"]
        BrowserNode["HTML forms and one stylesheet, no JavaScript"]
    end
    subgraph HostSide["Single host, no container runtime"]
        subgraph SourceSide["Source and environment"]
            CheckoutNode["Git checkout: 54 tracked files, 601,957 bytes of source"]
            VenvNode["One virtualenv from pip install -r requirements-dev.txt"]
        end
        subgraph ProcessSide["One CPython 3.12 process"]
            ServerNode["Werkzeug 3.1.9 development server on 127.0.0.1:5000"]
            FactoryNode["create_app: Flask 3.1.3, three blueprints, four error handlers"]
            TemplateNode["Jinja2 3.1.6, 14 templates, autoescaping on"]
        end
        subgraph StateSide["Local state"]
            DatabaseNode[("taskboard.sqlite3: WAL, 4096-byte pages, 40960 bytes")]
            SidecarNode["-wal and -shm sidecars, only while a connection is open"]
            LogNode["stderr stream: five records plus Werkzeug access lines"]
        end
    end
    CheckoutNode --> VenvNode
    VenvNode --> ServerNode
    BrowserNode -->|"plain HTTP on loopback, no TLS"| ServerNode
    ServerNode --> FactoryNode
    FactoryNode --> TemplateNode
    TemplateNode -->|"GET /static/css/app.css, 28776 bytes"| BrowserNode
    FactoryNode -->|"get_db: one connection per application context"| DatabaseNode
    DatabaseNode -.-> SidecarNode
    FactoryNode --> LogNode
```

### 8.9.3 Deployment Workflow

**Figure 8.2 — From commit to a serving instance**

The gate is the only automated decision in the flow; the remaining steps are operator actions, and the rollback branch is the inverse of the preserve-and-place steps.

```mermaid
flowchart TD
    CommitNode["Commit on main: 66 commits, no tags"] --> CheckoutStep["Clone or pull the checkout"]
    CheckoutStep --> EnvStep["python3 -m venv .venv and pip install -r requirements-dev.txt"]
    EnvStep --> GateStep{"Suite exit status"}
    GateStep -->|"non-zero"| StopNode["Stop: do not deploy"]
    GateStep -->|"0: 503 cases pass, 99.62 percent branch coverage"| BackupStep["Stop the process and copy the database with its sidecars"]
    BackupStep --> PlaceStep["Place the intended commit"]
    PlaceStep --> ConfigStep["Set DATABASE and SECRET_KEY in the environment"]
    ConfigStep --> StartStep["flask --app app run --host 127.0.0.1 --port 5000"]
    StartStep --> ProbeStep{"Probes: /, /tasks, /project, unknown id, app.css"}
    ProbeStep -->|"200 and 404 as expected"| LiveNode["In service: start-up INFO records on stderr"]
    ProbeStep -->|"5xx or connection refused"| RollbackNode["Stop, restore previous commit and copied file, restart"]
    RollbackNode --> ProbeStep
```

### 8.9.4 Environment Promotion Flow

**Figure 8.3 — Three tiers, one process model**

No separate staging host exists: the verification tier runs in the same interpreter and the same process model as operation, which is what makes the suite a meaningful gate for a deployment of this shape.

```mermaid
flowchart LR
    subgraph DevSide["Development tier: workstation"]
        DevData["DATABASE unset: instance/taskboard.sqlite3"]
        DevKey["SECRET_KEY unset: DEV_SECRET_KEY fallback"]
        DevRun["flask --app app run, schema applied on first start"]
    end
    subgraph VerifySide["Verification tier: same host, in process"]
        VerifyApp["create_app with TESTING and an absolute DATABASE in tmp_path"]
        VerifyGate["503 cases plus the 85 percent branch coverage floor"]
    end
    subgraph OpSide["Operation tier: local instance"]
        OpData["DATABASE set to a backed-up absolute path"]
        OpKey["SECRET_KEY set to a real key"]
        OpRun["flask --app app run on loopback, single instance"]
    end
    DevRun --> VerifyApp
    DevData --> VerifyApp
    DevKey --> VerifyApp
    VerifyApp --> VerifyGate
    VerifyGate -->|"exit 0"| OpData
    VerifyGate -->|"exit 0"| OpKey
    OpData --> OpRun
    OpKey --> OpRun
```

### 8.9.5 Network Architecture

**Figure 8.4 — One loopback socket, no egress**

There is no second tier to draw: no DNS name, load balancer, NAT rule, certificate or inter-service connection exists in the deployment.

```mermaid
flowchart LR
    subgraph HostNet["Host network namespace"]
        LoopbackNode["Loopback interface 127.0.0.1"]
        PortNode["TCP port 5000, Werkzeug default, --port overrides it"]
        AppNode["Single Werkzeug process, one thread per request"]
        StaticNode["GET /static/path serves app/static/css/app.css"]
        ErrorNode["400, 404, 405 and 500 pages inside the shared shell"]
    end
    ClientNode["Browser on the same host"] --> LoopbackNode
    LoopbackNode --> PortNode
    PortNode --> AppNode
    AppNode --> StaticNode
    AppNode --> ErrorNode
    AppNode -.->|"no outbound socket"| EgressNode["No egress: no HTTP client, no cloud SDK, no external asset"]
```

Because the state lives in a file on the same machine, the deployment needs no DNS name, no load balancer, no NAT rule and no inter-service connectivity — which is why a network diagram has no second tier to show. If the process is bound beyond loopback, it is directly reachable: no firewall rule, TLS terminator, authentication filter or rate limit sits in front of it, and the plaintext session cookie travels with every request.


## 8.10 References

- `pyproject.toml` — `requires-python = ">=3.12"`, `version = "0.1.0"` as the only version marker, the absent `[build-system]` table, `testpaths`/`pythonpath`, `addopts` with `--cov=app --cov-branch --cov-report=term-missing`, and the `fail_under = 85` gate at `precision = 2`
- `requirements.txt` — the seven-pin runtime closure (Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0) and the install-through-the-dev-file rule
- `requirements-dev.txt` — the seven test-time pins and the documented gate command `./.venv/bin/python -m pytest` from the repository root
- `.gitignore` — `instance/`, `*.sqlite3` and the `-wal`/`-shm`/`-journal` exclusions that make the database disposable, plus `.venv/`, `build/`, `dist/`, `*.egg-info/` and `.coverage`
- `seed.py` — `SCHEMA_PATH` resolved from `__file__` (`:36`) and `seed_database()`, which rebuilds the schema and prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` (`:446-449`)
- `app/__init__.py` — `create_app()`: repository-root resolution of `DATABASE` and folder creation (`:135-143`), logger raised from `NOTSET` to `INFO` (`:129-130`), schema bootstrap (`:168-172`), blueprint and handler registration, and the start-up INFO/DEBUG records (`:216-217`)
- `app/config.py` — `DEV_SECRET_KEY` (`:29-32`), `DEFAULT_DATABASE` (`:35`), the five configuration keys and their environment fallbacks (`:53-59`), and `resolve_database_path` (`:65-95`)
- `app/db.py` — `BUSY_TIMEOUT_SECONDS = 30.0` (`:62`), the per-context connection with WAL and `foreign_keys ON` (`:105-134`), `ensure_schema` applied only when `task` is absent (`:196-218`), `unusable_database_error` (`:221-246`), and the `init-db`/`seed-db` commands registered once by `init_app` (`:283-292`)
- `app/schema.sql` — the four child-first `DROP TABLE IF EXISTS` statements, the four tables with `CHECK (id = 1)` on `project`, the closed `status` set, and the four indexes
- `app/templating.py` — `app_path()` building links from the URL map (`:304-330`), which keeps every page same-origin and the shell renderable when `Host` cannot be encoded
- `app/validation.py` — the parsing layer whose wording and bounds the templates share, and the NUL-stripping input handling
- `app/blueprints/dashboard.py` — the dashboard view behind the `/` probe
- `app/services/members.py` — the module at 90.91 % coverage (`get_member`, line 57), one of the two gaps the gate reports
- `app/templates/base.html` — the shared shell and the footer line "Taskboard is a local, single-project task manager" (`:75`)
- `app/templates/errors/404.html` — the in-shell 404 page the post-deployment probe asserts
- `app/static/css/app.css` — the single 28,776-byte stylesheet served from the same origin, with no external asset reference
- `tests/conftest.py` — the per-test isolated application: `TESTING=True`, a fixed test secret key, and an absolute `DATABASE` inside `tmp_path` (`:63-92`)
- `app/` — the single package and the whole running product: configuration, data layer, five domain services, three blueprints, 14 templates and one stylesheet
- `tests/` — the 503-case suite whose measured runtime and coverage are the build gate's evidence
- `blitzy/documentation/` — the project's documentation set, including the delivery guides whose recorded run command is `flask --app app run --host 127.0.0.1 --port <port>`
- [web] DigitalOcean, *Droplet Pricing* (droplets page, read 2026-12-15) — $4.00 for 1 vCPU / 512 MiB / 10 GiB / 500 GiB transfer and $6.00 for the 1 GiB size
- [web] DigitalOcean Docs, *Volume Pricing* (last verified 2026-10-26) — $0.10 per GiB-month for block volumes
- [web] DigitalOcean Docs, *Spaces Pricing* (last verified 2026-11-17) — $5.00 per month for 250 GiB storage plus 1 TiB outbound transfer
- [web] AWS, *Instance bundles* (Lightsail User Guide) and *Amazon Lightsail Pricing* (read 2026-12-15) — Nano-0.5GB at $5.00 and Micro-1GB at $7.00, each $1.50 lower IPv6-only, and $0.10 per GB-month for block storage
- [web] Hetzner Online, *Regular Performance* cloud server pricing and *IP pricing* docs (read 2026-12-15) — CPX02 at €5.49–€6.49 net by location, plus €0.50 net per month for a Primary IPv4
- Section 6.5 (Monitoring and Observability) — owns the signal inventory, metric definitions, thresholds and incident procedures that this section references rather than restates
- Section 3.5 (Databases & Storage) — the schema and data-layer design behind the single-file storage position documented here
- Section 5.4 (Cross-Cutting Concerns) — the capability and logging strategy whose absence of monitoring, tracing and aggregation this section's operating model assumes


# 9. Appendices

## 9.1 Additional Technical Information

Chapters 1 through 8 narrate the system; this appendix holds the same ground in reference form. It gathers the technical material those chapters name but do not tabulate — the exact commands and their observable output, the five configuration keys, the eleven application routes, every sentence the interface can print, the bounds behind those sentences, the four tables and four indexes that persist them, the seeded board row by row, a census of the checkout, the identifier index that ties chapters 2 through 8 together, the failure modes with their remedies, and what the verification suite leaves unmeasured. Every value below was read from the checkout or measured on the running application; file paths name the single home of each fact so a reader can check it.

Two conventions apply throughout. A path in a table names the module that owns the fact, so a rule and the place to change it are always given together. And where a count in an earlier chapter and the code disagree, both are recorded with their sources rather than silently reconciled.

### 9.1.1 Operating Quick Reference

The product is operated entirely through the Flask CLI and one pytest invocation. `app/db.py` registers exactly two commands through `init_app`; `run` and `routes` are Flask's own, and the repository adds no script, no Makefile and no task runner.

| Purpose | Command | Observable result |
|---|---|---|
| Install every pin | `./.venv/bin/python -m pip install -r requirements-dev.txt` | Fourteen exact pins — the seven runtime pins pulled in by `-r requirements.txt` plus seven test-time pins. `requirements.txt` documents that it is never installed alone. |
| Create an empty board | `flask --app app init-db` | Prints `Initialized the database.` Four tables and four indexes exist, holding no rows. |
| Load the sample board | `flask --app app seed-db` | Prints `Seeded 1 project, 5 members, 12 tasks, 8 comments.` The command rebuilds the schema first, so a second run leaves the same rows rather than duplicates. |
| Serve the application | `flask --app app run --host 127.0.0.1 --port 5000` | Werkzeug's development server on the loopback address. Start-up applies the schema when the `task` table is absent, so an unseeded board serves zero counts instead of failing. |
| Run the suite and its gate | `./.venv/bin/python -m pytest` | `503 passed`; a per-module coverage table with missing lines printed, compared against `fail_under = 85` at `precision = 2`. |
| Inspect the surface without running tests | `python -m pytest --collect-only -q` | `503 tests collected`, and a non-zero exit: no test executes, so the coverage total falls to the measured 28.96% and fails the gate. |

```mermaid
flowchart LR
    subgraph Setup["Setup"]
        Pins["pip install -r requirements-dev.txt"]
    end
    subgraph Lifecycle["Database lifecycle"]
        Init["flask --app app init-db"]
        Seed["flask --app app seed-db"]
    end
    subgraph Serve["Serve"]
        Run["flask --app app run on 127.0.0.1:5000"]
    end
    subgraph Verify["Verify"]
        Tests["./.venv/bin/python -m pytest"]
    end
    Pins --> Init
    Pins --> Run
    Pins --> Tests
    Init --> Seed
    Seed --> Run
    Run --> Tests
```

Three operational conventions are worth stating because their absence is easy to misread. No `.env` loader exists among the fourteen pins, so `DATABASE` and `SECRET_KEY` must be exported into the process environment; `.gitignore` excludes `.env` and `.env.*` from version control even though nothing reads them. The database file and its `-wal`, `-shm` and `-journal` sidecars are all gitignored, which is what makes `seed-db` a complete recovery procedure rather than a convenience. And the CLI discovers the application through `create_app` — `app/__init__.py` exports it through `__all__` and defines no module-level `app` object — so every command and the server are started with `--app app`.

### 9.1.2 Configuration Reference

Configuration is code, not files: `app/config.py` returns a fresh five-key mapping per call, and `create_app` layers a caller-supplied mapping over it. Precedence is therefore caller mapping, then environment, then default. Both environment reads use `os.environ.get(...) or DEFAULT`, so an empty variable is treated as unset.

| Key | Default | Settable by | Effect |
|---|---|---|---|
| `DATABASE` | `instance/taskboard.sqlite3` | environment variable `DATABASE` | Resolved to an absolute path against the repository root and its parent folder created at start-up. The only file the product writes. |
| `SECRET_KEY` | `dev-only-insecure-secret-key` | environment variable `SECRET_KEY` | Signs the session cookie that carries flash text. The fallback is deliberately fake; no real key is committed. |
| `SESSION_COOKIE_SAMESITE` | `Lax` | caller mapping only | Restricts the flash cookie to same-site navigations. |
| `SESSION_COOKIE_HTTPONLY` | `True` | caller mapping only | Keeps the flash cookie out of reach of script. |
| `TESTING` | `False` | caller mapping only | Flask testing behaviour; `tests/conftest.py` sets it together with a temporary `DATABASE` and a fixed test key. |

One resolution rule deserves its own paragraph, because it is the one place where a Flask default is deliberately refused. `resolve_database_path` joins a relative value onto the repository root — `os.path.dirname(app.root_path)` — rather than onto `app.instance_path`, which for an installed distribution would move to `<prefix>/var/app-instance`, away from every documented location. An absolute value, such as the `tmp_path` database the fixtures pass, is returned unchanged; `~` is never expanded. The resolved path is logged at DEBUG only, so every INFO record stays free of filesystem paths, and a caller that sets the logger's level itself is honoured rather than overridden.

### 9.1.3 HTTP Surface Reference

The instantiated URL map holds twelve rules: eleven application rules across nine view functions, plus Flask's `static` rule. The `tasks` blueprint declares nine of the eleven rules over seven endpoints, because create and edit each pair a read rule with a write rule; none of the three blueprints uses `url_prefix`, so each route declares its full path.

| Path | Methods | Endpoint | Response |
|---|---|---|---|
| `/` | GET | `dashboard.index` | `dashboard.html`: four metric cards, the task table, the project panel; 200 |
| `/tasks` | GET | `tasks.list` | `tasks/list.html` with the filter bar and result line; 400 naming any rejected filter parameter |
| `/tasks/new` | GET | `tasks.create` | `tasks/form.html` with empty values and Status defaulted to Pending; 200 |
| `/tasks` | POST | `tasks.create` | 302 to the new task's detail page after `Task created.`; a rejected body re-renders the form at 200 |
| `/tasks/<int:task_id>` | GET | `tasks.detail` | `tasks/detail.html` with both quick actions and the comment list; 404 for an unknown id |
| `/tasks/<int:task_id>/edit` | GET | `tasks.edit` | `tasks/form.html` filled from the stored row; 404 for an unknown id |
| `/tasks/<int:task_id>` | POST | `tasks.edit` | 302 to the detail page after `Task updated.`; a rejected body re-renders at 200 |
| `/tasks/<int:task_id>/status` | POST | `tasks.set_status` | 302 to the detail page, or to the filtered list when the post carried `origin=list`; 400 naming `status`; 404 decided first |
| `/tasks/<int:task_id>/assign` | POST | `tasks.set_assignee` | 302 as above; an empty `assignee_id` clears the assignment and flashes `Task unassigned.`; 400 naming `assignee_id` |
| `/tasks/<int:task_id>/comments` | POST | `tasks.add_comment` | 302 to the detail page after `Comment added.`; a rejected body re-renders the detail page at 200 |
| `/project` | GET, POST | `project.view` | `project.html`; an accepted POST answers 302 to itself after `Project details saved.` |
| `/static/<path:filename>` | GET | `static` | The single stylesheet `css/app.css`, and no other asset |

Status codes measured with a seeded database on this checkout:

| Request | Measured response |
|---|---|
| `GET /` | 200, 1,913 bytes |
| `GET /tasks` | 200, 18,914 bytes |
| `GET /tasks/new` | 200, 2,758 bytes |
| `GET /tasks/1` | 200, 3,992 bytes |
| `GET /tasks/999` | 404, the application's own page |
| `GET /tasks?status=bogus` | 400, description beginning `status:` |
| `GET /tasks/1/status` | 302 to `/tasks/1` — the 405 handler redirecting a read of a write-only action |
| `GET /project` | 200, 2,736 bytes |
| `GET /nope`, `GET /health` | 404, the application's own page; no health or metrics endpoint exists |
| `HEAD /tasks/1/status` | 302, the same redirect without a body |

Three rejection paths exist and are chosen by where the offending value came from: a data-entry post re-renders its own form at 200 with per-field messages; a value outside a closed set — a quick action's status or assignee, or any filter — answers 400 naming the parameter; and an unknown task id answers 404 before any posted value is examined.

### 9.1.4 Message and Wording Catalogue

`app/validation.py` holds one constant per sentence a rule can produce, so a bound and the words describing it change together. All sixteen appear below verbatim.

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

Every other fixed string the product can show falls into the surface below.

| Surface | Copy |
|---|---|
| Flash after a create, an edit, a comment, a project save | `Task created.`, `Task updated.`, `Comment added.`, `Project details saved.` |
| Flash after a status change | `Status updated to Pending.`, `Status updated to In progress.`, `Status updated to Completed.` — composed from `STATUS_LABELS` |
| Flash after an assignment | `Assignee updated.`, or `Task unassigned.` when the assignment was cleared |
| 400 description, status action | `status: Select a valid status.` |
| 400 description, assign action | `assignee_id: Select a team member from the list.` |
| Empty states | `No tasks yet.`, `No project details yet.`, `No tasks match these filters.`, `No comments yet.` |
| List result line | `12 tasks`, `1 task`, `0 tasks`, `2 of 12 tasks match these filters`, `1 of 12 tasks matches these filters` |
| Cell and value fallbacks | `Unassigned`, `No deadline`, `No description.` |
| Control labels | `All` (each filter's empty option), `Unassigned`, `Title`, `Description`, `Assignee`, `Status`, `Deadline`, `Author`, `Comment`, `Name`, `Start date`, `End date` |
| Actions | `Apply filters`, `Clear filters`, `Create task`, `Create the first task`, `Edit project details`, `Save task`, `Save project details`, `Update status`, `Assign`, `Add comment`, `Back to the dashboard`, `Back to tasks` |
| Shell copy | Navigation `Dashboard`, `Tasks`, `Project`; footer `Taskboard is a local, single-project task manager used to exercise the interface.` |
| Form error summary | `There is a problem with this form. Please correct the fields below.` |
| 404 page addition | `The task or page you asked for does not exist. The task list shows every task that does.` |
| CLI success | `Initialized the database.` and `Seeded 1 project, 5 members, 12 tasks, 8 comments.` |
| CLI error, unusable database | `DATABASE '<path>' cannot be used: <reason>. Point DATABASE at a path this process can create and write; if that file exists and is not a SQLite database, delete it and re-run `flask --app app seed-db` to rebuild the schema and the sample data.` |
| CLI error, missing seed module | `seed.py was not found at the repository root; run this command from there.` |
| Log records | INFO `Taskboard ready; database initialised from the configured DATABASE setting`; DEBUG `Serving database at <path>`; INFO `Applied database schema from <path>`; INFO `Seeded the sample dataset into the database named by the DATABASE setting`; DEBUG `Seeded the sample dataset into <path>` |

Two asymmetries in that catalogue are deliberate. The flash partial renders a `success` category politely with `role="status"` and an `error` category assertively with `role="alert"`, and the stylesheet carries `flash--error`, but no code path flashes an error today: every rejection re-renders a form or aborts, so the alert branch is reachable only through Flask's own messaging. And the two quick-action 400 descriptions are the only user-facing sentences outside `app/validation.py` — they are the field message prefixed with the parameter name, which is why they read as malformed-request text rather than form guidance.

### 9.1.5 Bounds, Formats and Vocabularies

| Rule | Bound or allowed form | Home |
|---|---|---|
| Project name | Required, at most 120 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Task title | Required, at most 200 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Description, project and task | Optional, at most 2000 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Comment body | Required, at most 1000 characters | `app/validation.py` (`FIELD_LIMITS`) |
| Member name and role | 1 to 80 characters | `app/schema.sql` — bounds no form posts, because members arrive with the sample data |
| Calendar fields | Exactly ten characters of `YYYY-MM-DD`, ASCII digits only, hyphens at positions 4 and 7, a day that exists, at least `0001-01-01` | `app/validation.py`, and for rows no form wrote `app/schema.sql` |
| Date ordering | Project start not after project end; a task deadline not before the project start | `app/validation.py` |
| Member reference | A digit run of at most 19 significant digits naming an existing member; an empty value clears an assignment | `app/validation.py` (`resolve_member_id`) |
| Unassigned sentinel | The word `unassigned`, never confusable with an id | `app/validation.py` (`ASSIGNEE_UNASSIGNED`) |
| Status set | `pending`, `in_progress`, `completed`, defaulting to `pending` | `app/models.py` (`TASK_STATUSES`) and the schema `CHECK` |
| Deadline buckets | `overdue`, `today`, `week`, `none` | `app/models.py` (`DEADLINE_FILTER_LABELS`) |
| Submitted text | Surrounding whitespace trimmed and any NUL character removed | `app/validation.py` |

Presentation rules read from `app/templating.py`:

| Rendered value | Rule | Example |
|---|---|---|
| Date | Day not zero-padded, three-letter English month from `MONTHS`, no locale dependence | `5 Jan 2026` |
| Timestamp | The stored wall clock as written, seconds dropped, 24-hour zero-padded | `26 Oct 2026, 14:03` |
| Status label | `Pending`, `In progress`, `Completed`; an unknown stored value is echoed rather than hidden | `In progress` |
| Deadline indicator | Date, `DEADLINE_SEPARATOR` (U+00B7), then `Overdue`, `Due today` or `Due in N days`; completed work carries the date alone | `11 Nov 2026 · Due in 3 days` |
| Deadline window | `SOON_WINDOW_DAYS = 6`, so the indicator's "soon" state and the `week` bucket both span today through today + 6 | — |

The four deadline buckets are predicates, not stored values, and they are not disjoint by design: `today` matches a deadline equal to the reference day, `week` matches a range that includes its lower bound, so a task due today matches both; `overdue` excludes completed work, and `none` matches a row whose deadline is NULL. Additionally, the schema's `deadline` column check is a shape check only (`task.deadline` uses `GLOB` without `IS date(...)`, unlike `project.start_date` and `project.end_date`), so a value such as `2026-02-31` would be stored by any writer that bypassed `app/validation.py`; the parser is the only thing that rejects a non-existent calendar day on that column.

### 9.1.6 Persistence Reference

`app/schema.sql` is the single statement of the store, and the file opens with child-first `DROP TABLE IF EXISTS` statements so executing it repeatedly succeeds.

| Table | Columns | Rules only the schema enforces |
|---|---|---|
| `project` | `id`, `name`, `description`, `start_date`, `end_date`, `created_at`, `updated_at` | `CHECK (id = 1)` makes a second project row impossible; both dates must match the `GLOB` shape and satisfy `IS date(...)`; `description` defaults to an empty string |
| `member` | `id`, `name`, `role`, `email`, `created_at` | `length(name)` and `length(role)` between 1 and 80; `email` is `UNIQUE` and is how the sample data names a member |
| `task` | `id`, `project_id`, `title`, `description`, `assignee_id`, `status`, `deadline`, `created_at`, `updated_at` | `status` limited to the three values and defaulting to `pending`; `deadline` NULL or date-shaped; `project_id` and `assignee_id` are nullable foreign keys |
| `comment` | `id`, `task_id`, `author_id`, `body`, `created_at` | `task_id` is `NOT NULL` with `ON DELETE CASCADE`, `author_id` is `NOT NULL`: no comment outlives its task or names no member |

| Index | Columns | Read path it serves |
|---|---|---|
| `idx_task_status` | `task(status)` | The status filter and the dashboard's grouped aggregate |
| `idx_task_assignee` | `task(assignee_id)` | The assignee filter |
| `idx_task_deadline` | `task(deadline)` | The three date-bearing deadline buckets |
| `idx_comment_task` | `comment(task_id)` | One task's comment list |

| Connection setting | Value | Consequence |
|---|---|---|
| `timeout` | `BUSY_TIMEOUT_SECONDS = 30.0` | A statement that cannot take the lock waits 30 seconds rather than sqlite3's default five. No separate `PRAGMA busy_timeout` is issued, so the value has one home. |
| `row_factory` | `sqlite3.Row` | Every service reads columns by name, so a query's column order cannot matter. |
| `PRAGMA foreign_keys` | `ON`, applied per connection | Without it SQLite would treat the `REFERENCES` clauses and the cascade as documentation. |
| `PRAGMA journal_mode` | `WAL`, stored in the file | A reader works from the last committed snapshot while a writer holds the write lock, which is what the dashboard's aggregate read does. |

The connection lifecycle is fixed: `get_db()` caches one handle on `flask.g` under the key `db`, so a page that reads a task, its comments and its members uses one connection, and `close_db` closes it on `teardown_appcontext`. `ensure_schema` probes `sqlite_master` for the `task` table and applies the DDL only when it is absent, which is why a fresh checkout serves every screen before anyone runs `init-db`. `seed.seed_database` bypasses all of this deliberately: it opens its own connection to the path it is handed, because the CLI command and the test fixtures both call it outside a request.

### 9.1.7 Sample Dataset Reference

`seed.SAMPLE_DATA` is one project, five members, twelve tasks and eight comments, with dates written as day offsets from the single `date.today()` the loader reads, so every deadline bucket is populated on any day the command runs. Measured on a fresh database:

| Task | Status | Assignee | Deadline offset (days before comments) |
|---|---|---|---|
| Draft homepage wireframes | completed | Marcus Bell | −9, 1 comment |
| Set up CI for the site build | completed | Priya Nair | −5, 1 comment |
| Audit the current content inventory | completed | Amina Haddad | none |
| Implement the new hero component | in_progress | Daniel Rivera | 0, 2 comments |
| Migrate blog posts to the new CMS | in_progress | Priya Nair | 3, 1 comment |
| Review accessibility of the navigation | in_progress | Sofia Lindqvist | 6 |
| Write the deployment runbook | in_progress | Priya Nair | none |
| Collect stakeholder feedback on the copy | pending | Amina Haddad | −2, 2 comments |
| Build the pricing page | pending | Daniel Rivera | −1 |
| Define the redirect map | pending | Priya Nair | 4, 1 comment |
| Prepare the launch checklist | pending | Sofia Lindqvist | none |
| Optimise the hero images | pending | unassigned | 10 |

| Member | Role | Email |
|---|---|---|
| Amina Haddad | Product Owner | amina.haddad@example.com |
| Daniel Rivera | Frontend Engineer | daniel.rivera@example.com |
| Priya Nair | Backend Engineer | priya.nair@example.com |
| Marcus Bell | Designer | marcus.bell@example.com |
| Sofia Lindqvist | QA Engineer | sofia.lindqvist@example.com |

The project row is `Website Redesign`, described as a marketing site refresh with a new design system and CMS migration, starting 14 days before the load and ending 45 days after it; on this checkout that resolved to 2026-12-01 through 2027-01-29. Four reconciliations were measured through the services and are what make the dataset a fixture rather than decoration: `dashboard_metrics()` returns `{'total': 12, 'completed': 3, 'pending': 5, 'in_progress': 4}`, so the four dashboard cards reconcile as 12 = 5 + 4 + 3; the deadline buckets select 2 overdue, 1 due today, 4 inside the seven-day window and 3 without a deadline; the `unassigned` filter selects exactly 1 task, which is what makes the `Unassigned` cell fallback and the sentinel option reachable on a seeded board; and 6 of the 12 tasks carry at least one comment. Member emails use the reserved `example.com` domain, so the seed contains no real personal data.

### 9.1.8 Code and Template Inventory

| Path | Lines | Role |
|---|---|---|
| `pyproject.toml` | 30 | PEP 621 metadata, pytest options and the one home of the coverage gate |
| `requirements.txt` | 14 | Seven exact runtime pins, each with a one-line role |
| `requirements-dev.txt` | 25 | Seven test-time pins layered over the runtime set by `-r` |
| `README.md` | 1 | A 17-byte placeholder reading `NEW PRODUCT TEST`; no product documentation |
| `Welcome.py` | 1 | A single `print` call, imported by nothing |
| `seed.py` | 450 | `SAMPLE_DATA` and `seed_database(db_path)` |
| `.gitignore` | 44 | Virtualenv, database, bytecode, coverage and environment-file exclusions |
| `app/__init__.py` | 218 | `create_app`: wiring order, five Jinja globals, three blueprints, four error handlers, two log records |
| `app/config.py` | 95 | `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, `config_mapping`, `resolve_database_path` |
| `app/db.py` | 292 | The only `sqlite3.connect` caller, the pragmas, `init_db`, `ensure_schema`, `is_sqlite_integer`, and the two CLI commands |
| `app/schema.sql` | 89 | Four tables, four indexes, child-first drops |
| `app/models.py` | 180 | Four frozen dataclasses and three vocabularies |
| `app/validation.py` | 691 | Four form and query parsers, sixteen messages, `FIELD_LIMITS`, the date and member rules |
| `app/templating.py` | 347 | Four filters, three globals, `reference_day` |
| `app/blueprints/` | 706 | Eleven route decorators yielding twelve URL rules over nine view functions |
| `app/services/` | 831 | Fourteen service functions over four entities, returning frozen dataclasses |
| `app/templates/` | 1,133 | The shell, five views, five partials and three failure pages |
| `app/static/css/app.css` | 898 | The design tokens on `:root` and one responsive breakpoint |
| `tests/` | 8,260 | `conftest.py` plus eight modules; 503 collected cases over 225 test functions |

| Template | Lines | Purpose |
|---|---|---|
| `base.html` | 78 | The shell: head, header, navigation, flash region, content block, footer |
| `dashboard.html` | 104 | Four metric cards linking into the filtered list, the task table, the project panel |
| `project.html` | 140 | The single project's summary and form |
| `tasks/list.html` | 72 | Filter bar, result line, table include |
| `tasks/form.html` | 131 | The create and edit form for one task |
| `tasks/detail.html` | 157 | Stored values, both quick actions, the comment list and form |
| `partials/_task_table.html` | 112 | The row table, its per-row actions and the two empty states |
| `partials/_filter_bar.html` | 77 | Status, assignee and deadline selects plus the Apply control |
| `partials/_field_errors.html` | 50 | The per-form error summary and per-field inline messages with their `aria` wiring |
| `partials/_metric_card.html` | 40 | One dashboard card, rendered as a link |
| `partials/_flash.html` | 38 | The flash region: `role="status"` for success, `role="alert"` for error |
| `errors/400.html` | 46 | Malformed request, naming the parameter |
| `errors/404.html` | 50 | Unknown task or unmatched route |
| `errors/500.html` | 38 | Unexpected failure, with no traceback, message or log excerpt |

Product Python totals 12,070 lines across `app/`, `seed.py` and `tests/`; `Welcome.py` adds one line outside that set, and `git ls-files` reports 54 tracked files, 48 of them outside `blitzy/documentation/`.

One count needs reconciling, because chapters 1 and 2 and the present measurement disagree. `app/static/css/app.css` declares 59 custom properties in its `:root` block and consumes all 59 through `var()`, measured by counting the declarations and the distinct `var(--…)` names in the file; the earlier chapters quote 56. The measured 59 is the code fact, and the token set is fully consumed, so no declaration is dead. The stylesheet holds exactly one `@media (max-width: 640px)` block, at line 862.

### 9.1.9 Traceability Identifier Index

The feature identifiers from chapter 2 are the document's only stable anchors. This index maps each one to the route, the module and the screen that implement it, so a requirement can be followed from the catalogue to the code without re-reading the intervening chapters.

| ID | Feature | Route(s) | Implemented in |
|---|---|---|---|
| F-001 | Single Project Record | `GET`, `POST /project` | `app/blueprints/project.py`, `app/services/projects.py`, `project.html` |
| F-002 | Task Creation | `GET /tasks/new`, `POST /tasks` | `task_create` in `app/blueprints/tasks.py`, `tasks.create_task`, `tasks/form.html` |
| F-003 | Task Editing | `GET /tasks/<id>/edit`, `POST /tasks/<id>` | `task_edit` in `app/blueprints/tasks.py`, `tasks.update_task`, `tasks/form.html` |
| F-004 | Task List and Filtering | `GET /tasks` | `task_list`, `tasks.list_tasks`, `tasks/list.html`, `partials/_filter_bar.html` |
| F-005 | Task Status Workflow | `POST /tasks/<id>/status` | `task_set_status`, `tasks.set_status`, the status form on the detail page and on each row |
| F-006 | Task Assignment | `POST /tasks/<id>/assign` | `task_set_assignee`, `tasks.set_assignee`, `resolve_member_id` |
| F-007 | Deadline Tracking and Indicators | Read on every task screen and in the `deadline` filter | `app/templating.py` (`deadline_state`, `format_deadline`), the four bucket predicates in `tasks.list_tasks` |
| F-008 | Task Commenting | `POST /tasks/<id>/comments` | `task_add_comment`, `comments.list_comments` and `add_comment`, `tasks/detail.html` |
| F-009 | Dashboard Metrics | `GET /` | `dashboard.index`, `metrics.dashboard_metrics`, `partials/_metric_card.html` |
| F-010 | Team Member Directory | Read on the task form, the detail page and the filter bar | `services/members.py` (`list_members` ordered by `name, id`, `get_member`) |
| F-011 | Sample Data Seeding and Schema Bootstrap | CLI `init-db`, `seed-db` | `db.init_db`, `db.ensure_schema`, `db.seed_db_command`, `seed.py` |
| F-012 | Runtime Configuration and Database Path Resolution | Every start-up | `config.config_mapping`, `config.resolve_database_path`, `create_app` |
| F-013 | Error Handling and HTTP Semantics | `400`, `404`, `405`, `500` | The four handlers in `app/__init__.py`, `_bad_request` in `app/blueprints/tasks.py`, `app/templates/errors/` |
| F-014 | Presentation Shell and Display Formatting | Every screen | `base.html`, the four filters and three globals in `app/templating.py`, `app/static/css/app.css` |

Requirement identifiers in chapter 2 extend each feature identifier with a sequence — `F-001-RQ-001` and so on — and 68 such identifiers appear in the specification. Neither form is an acronym; both are recorded here so a reader encountering one in a requirement table knows it resolves to a row of this index.

### 9.1.10 Troubleshooting and Recovery

| Symptom | Cause | Remedy |
|---|---|---|
| `Error: DATABASE '<path>' cannot be used: <reason>` from any command | The folder could not be created, or the file exists and is not a SQLite database | Point `DATABASE` at a writable path; if the file is corrupt, delete it and re-run `flask --app app seed-db`, which rebuilds the schema and the sample rows |
| `Error: seed.py was not found at the repository root; run this command from there.` | The command ran outside the repository root, so `seed` is not importable; `pythonpath = ["."]` covers pytest only | Run the command from the repository root |
| `Command already registered` and `flask --app app` refuses to start | `init-db` or `seed-db` was added a second time | Leave registration to `db.init_app`; the factory must not add the commands itself |
| A page ends on the 500 page after a long pause | Another connection held the write lock past `BUSY_TIMEOUT_SECONDS = 30.0` | Close the other writer or wait it out; readers are unaffected under WAL |
| A `GET` of a quick-action path answers 302 instead of the action | The path is write-only and the 405 handler sends a read to the task it belongs to | Post the form; the redirect is the designed answer, not a fault |
| The board renders with zeros everywhere | Start-up applied the schema to a missing database, so the tables are empty | Run `flask --app app seed-db` for the sample board, or `init-db` for a deliberately empty one |
| A flash message never appears after a redirect | `SECRET_KEY` changed between the POST and the following GET, so the session cookie no longer verifies | Keep the key stable for the life of the process, or set it once in the environment |
| A deadline reads `No deadline` although a date was posted | The stored value holds no parseable date, so the cell falls back rather than showing a wrong one | Inspect the row: the parser rejects a malformed date, so the cause is a row written by another tool |

### 9.1.11 Verification Status and Known Gaps

`./.venv/bin/python -m pytest` on this checkout reported `503 passed` with 832 statements and 228 branches measured over `app/`, two statements missed and two branches partial, for a total of **99.62%** against the `fail_under = 85` floor. Both uncovered locations are reachable in production and neither is a defect in the suite's intent.

| Uncovered location | What it is | Why the suite does not reach it |
|---|---|---|
| `app/db.py:216` | `ensure_schema` returning `False` when the `task` table already exists | Every fixture builds an application on a fresh `tmp_path` database, so the bootstrap always has to apply the schema |
| `app/services/members.py:57` | `get_member` returning `None` for a `None` id | No caller passes `None`; the parsers resolve a submitted value before the service is asked |

Behaviours no automated case in the repository establishes:

- **Anything outside one process.** The only run mode is Werkzeug's development server. Multi-client contention, restart behaviour and the 30-second lock timeout are reasoned from configuration rather than exercised.
- **Anything a browser decides.** The suite asserts responses, not rendering: the CSS cascade, the single 640 px breakpoint, focus order and contrast live in `app/static/css/app.css` and are asserted nowhere.
- **A mounted URL prefix.** `app_path` builds every shell and error-page link from the application's own URL map bound to a fixed server name, verified at the URL root only; serving under a `SCRIPT_NAME` prefix is untested.
- **Time zones and daylight saving.** Timestamps are stored as SQLite writes them and rendered as written, so no case covers a host whose local offset differs from the stored text.
- **Recovery and change management.** There is no backup, snapshot, export, migration or restore path: the database is disposable by design and `seed-db` is the whole recovery procedure. There is also no CI pipeline, so the coverage gate runs only when a person runs pytest.
- **Operator documentation in the checkout.** `README.md` is a one-line placeholder, so the delivery documentation under `blitzy/documentation/` is the only operating narrative, and it lives outside the product's source tree.


## 9.2 Glossary

Terms are defined as the code and this specification use them, and the third column names the file where the definition is materialised, so every entry can be checked against the source. Acronyms are expanded separately in §9.3; the notations that are neither terms nor acronyms are collected at the end of that subsection.

| Term | Meaning in this specification | Established by |
|---|---|---|
| Application factory | `create_app(test_config=None)`, the single function that builds the application in a fixed order: configuration, database path and folder, data layer, template filters and globals, schema bootstrap, blueprints, error handlers | `app/__init__.py` |
| Board | The single project's dataset — the project row, its members, its tasks and their comments — as the screens render it | `app/schema.sql`; `seed.py` |
| Blueprint | A Flask route collection registered with no `url_prefix`, so each route declares its full path; three exist: `dashboard`, `tasks`, `project` | `app/blueprints/` |
| Bucket predicate | A deadline filter's SQL predicate rather than a stored value, so the four buckets are computed from `deadline` and `status` at query time and are not disjoint | `app/services/tasks.py` |
| Carried filter | The three filter values a list-origin quick action posts back as hidden `filter_status`, `filter_assignee` and `filter_deadline` inputs, so its redirect returns to the same filtered list | `app/blueprints/tasks.py` |
| Closed status set | The three values `pending`, `in_progress`, `completed`, enforced by a schema `CHECK` and accepted by every parser; the dashboard's four figures reconcile only because a fourth value cannot exist | `app/models.py`; `app/schema.sql` |
| Controlled vocabulary | A tuple or mapping declared once — statuses, deadline buckets, months, field limits — and published to templates so a control cannot offer a value the parser rejects | `app/models.py`; `app/validation.py`; `app/templating.py` |
| Coverage gate | The one quality threshold — `fail_under = 85` at `precision = 2` over branch coverage of `app` — configured once and applied by pytest-cov | `pyproject.toml` |
| Data-entry rejection | The response to a form post whose values fail validation: the same form re-rendered at 200 with the submitted values and per-field messages, no redirect and no write | `app/blueprints/tasks.py`; `app/blueprints/project.py` |
| Deadline indicator | What `format_deadline` renders: the absolute date and, for unfinished work inside the deadline window, a word joined by the separator | `app/templating.py` |
| Deadline state | The classification `overdue`, `today`, `soon` or none that selects an indicator's modifier class; completed work has no state, so finished work never reads as late | `app/templating.py` (`deadline_state`) |
| Deadline window | `SOON_WINDOW_DAYS = 6`: the span from the reference day through six days ahead that makes a deadline "soon" for the indicator and inside the `week` bucket for the filter | `app/templating.py` |
| Design token | A CSS custom property declared once on `:root` and consumed through `var()`; 59 exist in the only stylesheet and all 59 are consumed | `app/static/css/app.css` |
| Empty state | The in-page block a screen shows instead of data, such as `No tasks yet.` or `No tasks match these filters.` | `app/templates/` |
| Endpoint | The Flask route name a template builds a URL from, such as `tasks.detail`; twelve URL rules resolve to eleven application endpoints over nine view functions | `app/blueprints/`; `app/__init__.py` |
| Field limits | The mapping from control name to character bound — `project_name` 120, `title` 200, `description` 2000, `comment_body` 1000 — published to Jinja so a control's `maxlength` cannot disagree with the sentence a parser returns | `app/validation.py` |
| Filter bar | The Status, Assignee and Deadline selects plus Apply and Clear above the task table; each select's empty option reads `All` and means "not applied" | `app/templates/partials/_filter_bar.html` |
| Flash message | A one-sentence success announcement stored in the signed session cookie and rendered once after a redirect, as `role="status"` | `app/blueprints/`; `partials/_flash.html` |
| Idempotent seed | The property that `seed-db` run twice leaves the same four tables and the same rows, because the DDL drops them first | `app/schema.sql`; `seed.py` |
| Malformed-request description | The text a 400 page shows, naming the parameter the request got wrong; for the two quick actions it is the field message prefixed with the parameter name | `app/blueprints/tasks.py` |
| Member | A team member tasks are assigned to and comments are attributed to; read-only in the interface, arriving with the sample data | `app/schema.sql`; `app/services/members.py` |
| Metric card | One dashboard count rendered as a link into the task list filtered to the rows behind it | `app/templates/partials/_metric_card.html` |
| Origin hint | The hidden `origin` value a quick action posts; `list` returns the reviewer to the filtered list, anything else to the task's detail page | `app/blueprints/tasks.py` |
| Partial | A template included by others: `_metric_card`, `_filter_bar`, `_task_table`, `_flash`, `_field_errors` | `app/templates/partials/` |
| Post/redirect/get | The write pattern used on every accepted submission: a 302 and then a GET that re-reads the database, so a refresh cannot resubmit the write | `app/blueprints/` |
| Quick action | The status-change and assign forms on each list row and on the task detail page; each is a write-only endpoint | `app/blueprints/tasks.py`; `partials/_task_table.html` |
| Reference day | The single `date.today()` reading a request uses for every deadline rule, cached on `flask.g` under `deadline_reference_day`, so the bucket a row is selected by and the word beside its deadline describe one day | `app/templating.py` (`reference_day`) |
| Result line | The sentence above the task table that counts matches against the board: `12 tasks`, `1 task`, or `2 of 12 tasks match these filters` | `app/templates/tasks/list.html` |
| Schema bootstrap | The start-up probe that applies `app/schema.sql` only when the `task` table is absent | `app/db.py` (`ensure_schema`) |
| Sentinel value | The word `unassigned`, submitted by the assignee filter to select tasks nobody is assigned to; a word, so it can never be mistaken for an id | `app/validation.py` |
| Service | An HTTP-free module under `app/services/` that owns the SQL and rules for one entity and returns frozen dataclasses rather than rows; fourteen functions over four entities | `app/services/` |
| Shell | `base.html`: the head, header, navigation, flash region, content block and footer that every page and every error page extends | `app/templates/base.html` |
| Single home | The one module a rule or vocabulary is defined in, which every consumer reads instead of restating, so a wording or schema change propagates without a template edit | `app/models.py`; `app/validation.py`; `app/templating.py` |
| Task | The unit of work: a required title, an optional description, an optional assignee, one status and an optional date-only deadline | `app/schema.sql`; `app/models.py` |
| Three rejection paths | The rule that chooses between the three failure responses: re-render at 200 for a data-entry post, 400 naming the parameter for a closed-set value, 404 for an unknown task id decided before any posted value is read | `app/blueprints/tasks.py` |
| Traceability identifier | `F-nnn` for a feature in chapter 2 and `F-nnn-RQ-nnn` for one of its requirements; §9.1.9 maps the former to the routes and modules that implement it | chapter 2; §9.1.9 |
| Unusable-database error | The `click.ClickException` that turns a bad `DATABASE` setting into one `Error:` line naming the setting, the resolved path, the library's reason and the fix | `app/db.py` |
| Upsert | The single `INSERT … ON CONFLICT(id) DO UPDATE` that writes the project row for both the first save and later edits, preserving `created_at` | `app/services/projects.py` |
| Value object | A frozen dataclass — `Project`, `Member`, `Task`, `Comment` — built from a row, so no template indexes raw database data | `app/models.py` |
| Write-only action | An endpoint that answers a form post and no read request; a GET or HEAD of one is redirected to the task page it belongs to | `app/__init__.py` |


## 9.3 Acronyms

Each row expands the acronym as this document and the repository use it, and states what it names here. Rows marked *absent* record a technology the system deliberately does not use; they are listed because earlier chapters cite the absence, and a reader meeting the term in a requirement table needs to know it names nothing in this product.

| Acronym | Expansion | Use in this specification |
|---|---|---|
| ADR | Architecture Decision Record | The recorded form of the decisions in §5.3.6; no ADR file or directory exists in the checkout |
| API | Application Programming Interface | *Absent by design*: every response is an HTML page and no endpoint emits JSON |
| ARIA | Accessible Rich Internet Applications | The `aria-current`, `aria-label`, `aria-invalid` and `aria-describedby` attributes the templates apply — four attributes, no script |
| ASGI | Asynchronous Server Gateway Interface | *Absent*: named only as the asynchronous alternative to the WSGI stack this system runs on |
| CD | Continuous Delivery | The second half of CI/CD; *absent*, since no pipeline and no deployment automation exist |
| CDN | Content Delivery Network | *Absent*: the one stylesheet is served by the application itself, and no template or stylesheet references a remote asset |
| CI | Continuous Integration | *Absent*: no workflow file exists in the checkout; the phrase also appears inside the sample task `Set up CI for the site build` |
| CLI | Command-Line Interface | The Flask CLI behind `run`, `init-db`, `seed-db` and `routes`, plus click's single-line error output |
| CORS | Cross-Origin Resource Sharing | *Absent*: no CORS header is set, and the documented deployment answers one loopback origin |
| CPU | Central Processing Unit | A sizing unit for the hosting estimate in chapter 8, not a runtime concern of the application |
| CSP | Content Security Policy | *Absent*: no security response header is set, so Jinja autoescaping is the only injection defence |
| CSS | Cascading Style Sheets | One hand-written stylesheet, 59 custom properties and a single 640 px breakpoint |
| CSRF | Cross-Site Request Forgery | *Absent by design*: every write endpoint is token-free, acceptable only while the server binds the loopback address |
| CSV | Comma-Separated Values | *Absent*: the product neither imports nor exports a tabular file |
| DB | Database | Shorthand for the SQLite file holding the four tables |
| DDL | Data Definition Language | `app/schema.sql`, the single statement of the four tables and four indexes |
| DNS | Domain Name System | *Absent*: the documented run binds the literal loopback address, so no name resolution is involved |
| FK | Foreign Key | The `REFERENCES` clauses on `task.project_id`, `task.assignee_id`, `comment.task_id` and `comment.author_id`, enforced by `PRAGMA foreign_keys = ON` |
| HMAC | Hash-based Message Authentication Code | The signature itsdangerous applies to the flash cookie using `SECRET_KEY` |
| HSTS | HTTP Strict Transport Security | *Absent*: there is no TLS termination and no security header of any kind |
| HTML | HyperText Markup Language | The only response format the application produces, from fourteen templates |
| HTTP | Hypertext Transfer Protocol | Every interaction: links, form posts, 302 redirects, and the 400/404/405/500 answers |
| ID | Identifier | A primary key value, most often a task id in a path segment |
| ISO | International Organization for Standardization | ISO-8601, the stored form of every date (`YYYY-MM-DD`) and timestamp |
| JSON | JavaScript Object Notation | *Absent*: no endpoint emits it and no request body is parsed as it |
| JS | JavaScript | *Absent*: the template tree contains no script element and no event-handler attribute |
| KMS | Key Management Service | *Absent*: `SECRET_KEY` comes from the environment or the deliberately fake development default |
| KPI | Key Performance Indicator | The reported success figures: 503 passing cases, 99.62% coverage against the 85% floor, and the 12 = 5 + 4 + 3 reconciliation |
| NAT | Network Address Translation | *Absent*: no network boundary is crossed by the documented deployment |
| NUL | Null character, U+0000 | The one control character a submitted text value loses before it is stored, because SQLite would end the value there |
| ORM | Object-Relational Mapper | *Absent*: hand-written SQL in `app/services/` maps rows onto frozen dataclasses |
| PEP | Python Enhancement Proposal | PEP 621 project metadata in `pyproject.toml`, and PEP 604 union syntax in the type hints |
| PK | Primary Key | The `INTEGER PRIMARY KEY` column of each of the four tables |
| QA | Quality Assurance | The `QA Engineer` role in the sample dataset, and the testing strategy of chapter 6.6 |
| RAM | Random Access Memory | A sizing unit for the hosting estimate in chapter 8 |
| RBAC | Role-Based Access Control | *Absent*: there is no actor, so no role to hold and no audit trail to record |
| RPC | Remote Procedure Call | *Absent*: every call is a browser request answered with a page |
| RPO | Recovery Point Objective | *Not stated*: the database is disposable and rebuilt by `seed-db`, so no recovery point is promised |
| RTO | Recovery Time Objective | *Not stated*, for the same reason |
| SaaS | Software as a Service | *Absent*: nothing is subscribed to, and no third-party service is called |
| SDK | Software Development Kit | *Absent*: no vendor library or client is installed; the seven runtime pins are Flask and its closure |
| SLA | Service Level Agreement | No target exists anywhere in the repository; the only time bound the code states is the 30-second SQLite busy timeout |
| SQL | Structured Query Language | Every read and write, held as static statement text with every value bound as a parameter |
| SSD | Solid-State Drive | A sizing unit for the hosting estimate in chapter 8 |
| TLS | Transport Layer Security | *Absent*: one plain-HTTP hop on loopback, with no termination and no `Secure` cookie flag |
| TOML | Tom's Obvious Minimal Language | The format of `pyproject.toml`, which holds the pytest options and the coverage gate |
| TTL | Time To Live | *Absent*: no cache with an expiry exists; a flash message clears on the next request rather than after a duration |
| UI | User Interface | Five screens, five partials, three failure pages and one stylesheet |
| URI | Uniform Resource Identifier | The empty `data:` URI the shell declares as its icon, so no icon file is served |
| URL | Uniform Resource Locator | The eleven application rules of the route table, and every `url_for` or `app_path` call that builds a link |
| UTC | Coordinated Universal Time | The clock behind every `datetime('now')` timestamp, stored and displayed as written with no conversion |
| UTF-8 | Unicode Transformation Format, 8-bit | The encoding `app/schema.sql` is decoded as; the only non-ASCII character in the product is the middle dot, escaped as `\u00b7` |
| VM | Virtual Machine | The hosting unit the cost estimate in chapter 8 prices; nothing in the checkout provisions one |
| WAL | Write-Ahead Logging | The journal mode that lets a reader work from the last committed snapshot while a writer holds the lock |
| WSGI | Web Server Gateway Interface | The synchronous interface Flask, Werkzeug and the development server implement |
| XML | Extensible Markup Language | *Absent as a format*: no document is parsed or produced as XML, and HTML5 is the only markup the product emits |
| XSS | Cross-Site Scripting | The injection class Jinja autoescaping prevents; no template in the tree applies the `safe` filter |
| YAML | YAML Ain't Markup Language | *Absent as a configuration format*: no deployment manifest, compose file or configuration file of that kind exists |

Several notations recur in the document and are neither terms nor acronyms, so they are recorded here. Requirement identifiers take the forms `F-nnn` (a feature, `F-001` to `F-014`) and `F-nnn-RQ-nnn` (one of its requirements, 68 in total). Date and timestamp patterns use the conventional tokens `YYYY-MM-DD`, `HH:MM:SS` and `HH:MM`, and the deadline indicator uses `N` in `Due in N days`. Character references use `U+0000` and `U+00B7` for the NUL character and the middle dot. Storage and memory sizes are written in binary units — `KB`, `MB`, `GB` — as the hosting prices in chapter 8 quote them. A CSS custom property is written `--name` and consumed as `var(--name)`.


## 9.4 References

Every statement in this section rests on the files below or on measurement of the checked-out code. No web source was consulted.

**Repository root**

- `pyproject.toml` — `taskboard` 0.1.0, `requires-python = ">=3.12"`, the pytest options (`testpaths`, `pythonpath`, `addopts`) and the coverage gate `fail_under = 85` with `precision = 2` over `branch = true`, `source = ["app"]`.
- `requirements.txt` — the seven exact runtime pins with the one-line role recorded for each: Flask 3.1.3, Werkzeug 3.1.9, Jinja2 3.1.6, itsdangerous 2.2.0, MarkupSafe 3.0.4, click 8.5.0, blinker 1.9.0.
- `requirements-dev.txt` — the seven test-time pins layered over `requirements.txt` by `-r` (pytest 9.1.1, pytest-cov 7.1.0, coverage 7.17.0, iniconfig 2.3.1, packaging 26.3, pluggy 1.7.0, Pygments 2.21.0) and the documented suite invocation.
- `README.md` — the 17-byte placeholder `NEW PRODUCT TEST`, which establishes that the checkout carries no operating narrative of its own.
- `Welcome.py` — the unrelated one-line `print` script, imported by nothing.
- `seed.py` — `SAMPLE_DATA` (one project on offsets −14/+45, five members, twelve tasks with statuses, assignees and deadline offsets, eight comments) and `seed_database(db_path)`: the child-first drops, the re-execution of the schema, the email-keyed member lookup, the read-back of task ids and the `Seeded 1 project, 5 members, 12 tasks, 8 comments.` summary.
- `.gitignore` — the `instance/`, `*.sqlite3`, `-wal`, `-shm` and `-journal` rules that make the database disposable, plus the virtualenv, bytecode, coverage and `.env` exclusions.

**Application package**

- `app/__init__.py` — `create_app` in wiring order, the five Jinja globals, the three blueprint registrations, the 400/404/405/500 handlers, `_WRITE_ONLY_TASK_ENDPOINTS` with `_task_id_for_write_action`, and the INFO/DEBUG start-up records.
- `app/config.py` — `DEFAULT_DATABASE`, `DEV_SECRET_KEY`, the five-key `config_mapping` (`DATABASE`, `SECRET_KEY`, `SESSION_COOKIE_SAMESITE`, `SESSION_COOKIE_HTTPONLY`, `TESTING`) and `resolve_database_path` with the repository-root rationale.
- `app/db.py` — `BUSY_TIMEOUT_SECONDS = 30.0`, `SCHEMA_FILENAME`, `get_db`/`close_db` (`sqlite3.Row`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`), `init_db`, `ensure_schema`, `is_sqlite_integer`, `unusable_database_error`, and the `init-db`/`seed-db` commands with their messages.
- `app/schema.sql` — the DDL for `project`, `member`, `task` and `comment`, the child-first drops, `CHECK (id = 1)`, the date `GLOB` and `IS date(...)` rules, the closed status `CHECK`, `member.email UNIQUE`, the comment cascade and the four indexes.
- `app/models.py` — the frozen dataclasses `Project`, `Member`, `Task`, `Comment` and the vocabularies `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS`.
- `app/validation.py` — the four form and query parsers, the sixteen `MSG_*` sentences, `FIELD_LIMITS` 120/200/2000/1000, `DEFAULT_STATUS`, `STATUS_FILTERS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, the ISO date-shape rules and `resolve_member_id`.
- `app/templating.py` — `MONTHS`, `SOON_WINDOW_DAYS = 6`, `DEADLINE_SEPARATOR`, `reference_day`, `format_date`, `format_datetime`, `status_label`, `deadline_state`, `format_deadline`, `app_path` and `init_app`.
- `app/blueprints/` — `dashboard.py`, `project.py` and `tasks.py`: eleven route decorators yielding twelve URL rules over nine view functions, `_FILTER_KEYS`, `_ORIGIN_LIST`, the two quick-action 400 descriptions, the redirect rules and the six flash call sites.
- `app/services/` — `tasks.py`, `projects.py`, `comments.py`, `members.py` and `metrics.py`: fourteen service functions, the four bucket predicates, the `BEGIN DEFERRED` snapshot behind the dashboard and the project upsert.
- `app/templates/` — the shell, five views, five partials and three failure pages, and their fixed wording: the empty states, the result line, the cell fallbacks, the `All` and `Unassigned` options, and the `role="status"`/`role="alert"` flash categories.
- `app/static/css/app.css` — the 59 `:root` custom properties with their 59 `var()` consumers, and the single `@media (max-width: 640px)` block at line 862.

**Verification suite and delivery documentation**

- `tests/conftest.py` — `db_path`, `app`, `client` and `seeded_client`, `DATABASE_FILENAME`, `TEST_SECRET_KEY` and the statement that no pytest plugin is used.
- `tests/test_comments.py`, `test_config.py`, `test_dashboard.py`, `test_filters.py`, `test_project.py`, `test_seed.py`, `test_tasks.py`, `test_validation.py` — 225 test functions across eight modules, the 503 collected cases and the coverage the gap table in §9.1.11 is measured against.
- `blitzy/documentation/` — the delivery documentation set: one specification and five project guides, including the documented run step that binds `127.0.0.1:5000`.

**Measured during this section's preparation**

- `create_app` instantiated against a temporary database: `app.url_map.iter_rules()` produced twelve rules — eleven application rules over nine view functions plus `static` — and `app.jinja_env` confirmed four project filters (`deadline_state`, `format_date`, `format_datetime`, `status_label`) and seven project globals.
- Direct import of the vocabulary modules confirmed `TASK_STATUSES`, `STATUS_LABELS`, `DEADLINE_FILTER_LABELS`, `FIELD_LIMITS`, `DEADLINE_FILTERS`, `ASSIGNEE_UNASSIGNED`, `MONTHS`, `SOON_WINDOW_DAYS`, `DEADLINE_SEPARATOR`, `BUSY_TIMEOUT_SECONDS` and the five-key `config_mapping`, and enumerated exactly sixteen `MSG_*` constants with their text.
- `seed.seed_database` on a temporary path printed `Seeded 1 project, 5 members, 12 tasks, 8 comments.`; `metrics.dashboard_metrics()` returned `{'total': 12, 'completed': 3, 'pending': 5, 'in_progress': 4}` and `total_task_count()` returned 12.
- `tasks.list_tasks` with each deadline bucket returned 2 overdue, 1 due today, 4 inside the window and 3 without a deadline; the `unassigned` filter returned 1; the project row resolved to `Website Redesign`, 2026-12-01 through 2027-01-29.
- A test client against the seeded board produced the status codes and byte counts in §9.1.3, including the 302 from `GET /tasks/1/status` and `HEAD /tasks/1/status` to `/tasks/1`, and 404 for both `/nope` and `/health`.
- `./.venv/bin/python -m pytest` reported `503 passed in 26.69s`, 99.62% total coverage, 832 statements and 228 branches measured, naming `app/db.py:216` and `app/services/members.py:57` as the only uncovered statements; `--collect-only -q` reported `503 tests collected` and failed the gate at 28.96%.
- `wc -l` over `app/`, `app/templates/`, `app/static/css/app.css`, `seed.py`, `tests/`, `pyproject.toml`, `requirements*.txt`, `README.md`, `Welcome.py` and `.gitignore` produced every size in §9.1.8, and `git ls-files` reported 54 tracked files, 48 of them outside `blitzy/documentation/`.


