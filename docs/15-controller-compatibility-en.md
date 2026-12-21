# Controller version compatibility (why some features are not visible)

The workbench gets its data from the AgentTeams Controller. Some features depend on **newer controller endpoints**: when your controller version lacks an endpoint, the matching UI **is not rendered** or shows a **404 placeholder card** — this is **expected behavior, not a bug**. This page lists every data-dependent feature and its controller requirement.

## Quick check

1. Find your controller version: `docker images | grep agentteams` — the image tag carries generation + commit (the embedded single-container stack has no `/etc/agentteams/version` file; verified on both stacks 2026-11-24). The dashboard about page works too.
2. Cross-reference the table: features marked **"not in v1.2.3"** are **all merged into upstream main and ship in the upcoming v1.2.4 release** (upstream is cutting it around 2026-09-20; this feature batch *is* the body of v1.2.4). Upgrading the node controller to v1.2.4 lights them all up automatically — no plugin changes needed.

## Features × controller requirements

| Feature (workbench UI location) | Data endpoint | Controller requirement | Behavior when missing |
|------|------|------|------|
| Spawn tree (Teams → Team, per-project spawn aggregation) | projects `/spawns` aggregation endpoint | **not in v1.2.3 / in v1.2.4** (`64a77b5f`) | spawn tree not rendered |
| "Allowed tools / Allowed skills" tags on spawn nodes (v0.5.0-beta.13) | spawn endpoint `subagent_allowed_tools` / `subagent_skills` passthrough | **not in v1.2.3 / in v1.2.4** (same `64a77b5f`) | tags not shown (zero-noise by design) |
| Channels sub-tab (Teams → Channels) | worker channel configuration proxy endpoints | **not in v1.2.3 / in v1.2.4** (#1219) | 404 placeholder card (expected) |
| Worker runtime configuration editing | worker runtime configuration endpoints | **not in v1.2.3 / in v1.2.4** (#1231) | entry hidden |
| Worker built-in tool settings | worker tools settings endpoints | **not in v1.2.3 / in v1.2.4** (#1255) | entry hidden (consumer side next batch) |
| Team-scoped KB file reads (L2 data plane) | team worker KB file endpoint | **not in v1.2.3 / in v1.2.4** (#1208) | layer unavailable |
| Audit event query | audit events endpoint | **not in v1.2.3 / in v1.2.4** (#1270) | auto-hidden |
| Chat / knowledge graph / workflows / model gateway browse / CRD management / approvals | endpoints already in v1.2.3 | **v1.2.3 and later** | normal |

## What's in v1.2.4 (verified on upstream main 2026-09-19; 58 commits since v1.2.3)

- All endpoints above + the body of this PR batch: L2 permission model (capability foundation #1220/#1237, L2 write surface #1274/#1276, approvals #1216, skills #1212/#1252), skill center extensions (#1238/#1211), task state transition engine (#1233), audit (#1270/#1278), model/heartbeat/MCP catalog endpoints (#1242/#1247/#1250), Matrix group sender isolation (#1235), project workflow rendering + inspection API (#1230), and more
- **Runtime upgrades**: QwenPaw Worker runtime → 2.2.1 (`4179b9df`), Manager runtime → QwenPaw 2.2 (`d6150f20`) — v1.2.4 images ship the new runtimes
- All merged into main (author: predominantly LUOSENGWA); the tag awaits the release cut

## v1.2.5–v1.2.8 endpoint family (0.5.2 adaptation line, verified against upstream v1.2.8 source 2026-11-19)

The table above covers the v1.2.3→v1.2.4 period. The 0.5.2 workbench series adapts the **v1.2.5–v1.2.8 family** of controller endpoints (verified line-by-line against the upstream v1.2.8 source `dc3c3545`; see `state/r1-2/WB-1.2.8-GAPSCAN.md`). **v1.2.8 is a historical milestone; the current adaptation line has advanced to v1.2.9+/1.3.0** (see the v1.2.9+ section below, rechecked against upstream main `17f9571c6` on 2026-12-21). The workbench sets no version gate — on an older controller these features are simply invisible. Note also: the adaptation line now extends to the **task/v1 generation** (table below — orthogonal to version numbers: the generation depends on whether the stack has the TaskForge gateway cutover enabled, not on any specific v1.2.x tag).

### v1.2.5+ already consumed (shipped in 0.5.2)

| Feature (workbench UI location) | Data endpoint | Behavior when missing |
|------|------|------|
| Worker env (edit / effective-env readback) | `PUT /workers/{name}` (`env`/`envEditable`) | older controllers silently ignore the field (save succeeds, value inert) |
| Worker gateway identity probe + consumer auth repair | `POST /workers/{name}/gateway-probe` · `POST /gateway/consumers/{id}/bind` (the path parameter is `{id}`; the frontend sends `worker-<name>`) | raw error surfaced (404/501 = older controller) |
| Coding CLI install / upgrade / config | worker coding-cli endpoints | entry hidden |
| Worker checkpoints / project intervention timeline | `/workers/{name}/checkpoints/{graph,status}` · `/projects/{p}/history` | 404/405 → timeline not rendered (honest degradation) |
| Skill center (catalog / assignment matrix) | skills endpoints | entry hidden |
| LLM tuning (retries / rate limits / stream idle timeout) | `PUT /workers/{name}` field-level merge | unknown fields silently ignored |
| Worker channels / workspace files / quotas / model access | channel proxy · wfiles · quota · modelAccess endpoints | auto-hidden / 404 placeholder card |

### New in v1.2.8 (0.5.2 beta line, incrementally adapted)

| Feature (workbench UI location) | Data endpoint | Behavior when missing |
|------|------|------|
| Runtime diagnostics (Cluster → Diagnostics) | `GET /monitoring` · `GET /monitoring/{kind}/{name}/logs` | 404/405 → note + fallback to "component logs" card (Docker API proxy) |
| Runtime handoff (worker detail → runtime switch) | `GET/POST /workers/{name}/runtime-handoff` (ETag) | 404/405 → entry hidden |
| Manager model connectivity (Manager detail → model connectivity card) | `GET /managers/{name}/model-status` · `POST /managers/{name}/gateway-probe` | status line hidden; probe button shows the raw error |
| OpenClaw autonomy check (worker env panel) | `PUT /workers/{name}` `llmHeartbeatEnabled` | older controllers ignore the field (value not read back → switch snaps back) |
| Skill load-failure badge (worker status card / skill panel) | `skillWarnings` in `GET /workers` status | field absent → badge / alert not shown |
| Password reset (People → reset password) | `POST /humans/{name}/reset-password` + `passwordResetAvailable` on list rows | field absent → entry hidden (route never hit) |
| task-rooms archive family | task-rooms archive endpoints | Controller defaults to auto-archiving completed task rooms after 15 days; the workbench has no archive-list/restore UI yet (P1), so archived rooms disappear from Matrix sync |

- `POST /gateway/assets/...` (model/MCP catalog probing) is a **dashboard-side** endpoint; the workbench does not consume it, so it is not listed above.
- `GET /api/v1/tasks/recoverable` (recoverable interrupted tasks): **existence is generation-dependent** — night-line (verified on d41 alpha10.21 = 403 contract body, requires worker/team-leader service-account identity) = registered; **current 1.2.9+ main registers the route (the workbench still does not consume it)**. Not consumed by the workbench (no frontend call site) either way; noted here only for endpoint existence; it does not enter the consumption matrix above.
- "Older controller" = any of v1.2.7 or earlier; missing features uniformly degrade to "hidden or raw error" — no crashes, no fabricated data.


### New in v1.2.9+/1.3.0 (task-room human approval adapted in 0.5.2-beta9.533)

| Feature | Controller contract | Behavior on an older controller |
|---|---|---|
| Task-room human approval card | Task-room `org.agentteams.approval` card: `runtime:"task"` / `reply_format:"task_review"` / `task_id` / `request_id` / `context_id` (submission) / `status`. The workbench approve/reject call posts to `POST /api/v1/tasks/{id}/review-decision` with `submissionId`, `requestId`, the card message `eventId`, and `decision` | No such card; existing runtime and legacy approvals are unchanged |
| Human-approval state in task detail | `GET /api/v1/tasks/{id}` returns `humanApproval` (`pending`/`approved`/`rejected`); when pending, the review area shows a waiting notice and hides the leader accept/reject actions | Without `humanApproval`, the previous review actions remain visible |
| Pending attention | Approval attention records created by `requireHumanApproval` point to the task-room card and do not accept text replies | Existing attention behavior is unchanged |
| Other consumed capabilities | `/workers/{name}/health/probe` and Manager health probes, chat/context plus compact/cancel, task files/`traces`, Steer, task review/accept/rework/replan, model/MCP catalogs, HITL/secure-input, Development Squad, DSH configuration surfaces | Hidden or degraded when the route is missing |

**Still not consumed (P1)**: completed task rooms are auto-archived by default after 15 days. The workbench does not yet consume `GET /api/v1/task-rooms/archived`, `GET /api/v1/task-rooms/{roomId}/archive`, or `POST /api/v1/task-rooms/{roomId}/unarchive`; archived rooms disappear from Matrix sync and the workbench room list, with no archived-room restore entry.

## Route-capability gating from 0.5.2-beta9.288 (old controllers hide new features)

Starting with 0.5.2-beta9.288 (Knowledge) and beta9.290 (Join/Onboarding + external agents), the workbench probes whether the controller registers the routes used by **new feature entries**: **presence of the route decides, not a version number**. Probes run through the workbench controller proxy; results are cached and re-probed when the config revision changes (save / verify / login). On older controllers these new entries are not rendered; core features that work with old controllers (projects / teams / worker details / chat, etc.) are unaffected.

| New feature (workbench UI location) | Probe endpoint (through the controller proxy) | Hide rule | Other results (auth / network / 5xx) |
|------|------|------|------|
| Knowledge (0.5.2-beta9.288; Manage → Knowledge, Home quick entry) | `GET /api/v1/knowledge/scopes` | 404/405 → hidden: the manage rail row is not rendered and a saved manage section or deep link redirects to the team section; **no fallback to the old `/agentteams-proxy/kb/*` file channel** | still considered available (never hidden because of 401/403/503/network flake) |
| Top-level Join/Onboarding tab + Manage → External Agent (0.5.2-beta9.290) | `GET /api/v1/agents` | 404 → hidden (top-level tab, mobile quick bar entry, manage rail row, manage section/deep link redirect to home / team) | 200 and 405 count as available (405 = route exists: upstream #1811 currently registers POST /agents and GET /agents/{id} but no GET list handler yet); 401/403/5xx/network never hide |
| DSH plugin inventory panel (Worker detail → Plugins; upstream #1780) | per-worker `GET /api/v1/workers/{worker}/dsh-plugins` (404 → proxy `available:false, reason=controller_too_old`) | route absent → the DSH plugin inventory panel (and its `controller_too_old` notice) is not rendered; when the worker still has a `dsh-config-surface` entry surface, only the "DSH feature configuration" entry remains | auth/network failures cannot prove absence and never hide |

- The DSH entry-surface config (`dsh-config-surface`) keeps its old-shape fallback and is not hidden when only the plugin inventory endpoint is missing; when both `dsh-plugins` and `dsh-config-surface` are missing, the DSH plugin/config card disappears entirely.
- These probes only decide whether **new feature entries are rendered**; they do not change core features on old controllers and never fall back to a legacy channel.
- 401/403/5xx/network failures are not "route absent": they never hide a feature, so auth or network flakiness cannot mis-hide new controllers.

## task/v1 generation (TaskForge cutover stacks)

> The table above (v1.2.3→v1.2.8) is the **legacy-generation** endpoint line. task/v1-generation endpoints depend on whether the stack has the TaskForge gateway + cutover switch enabled, orthogonal to any specific v1.2.x tag. The 0.5.2-beta9.x workbench series **actually consumes** the following task/v1-generation endpoints (three forms = main line / night-legacy line / night+cutover gateway-cutover line; details follow the three-layer audit `state/r1-2/WB-API-AUDIT-20261123.md` §1/§2 master tables):
>
> - **legacy generation**: projects addressed by name, spawn/OSS `meta.json` as the source of truth;
> - **task/v1 generation**: the TaskForge service is the source of truth, projects/tasks addressed by uid (`project_uid` / task id).

| Endpoint family | Path | main line | night-legacy line | night+cutover (gateway cutover) | Notes |
|-----------------|------|:---------:|:-----------------:|:------------------------------:|-------|
| uid project surface | `GET/POST /api/v1/projects` | ✅ | conditionally registered (depends on the cutover switch) | ✅ (gateway forwards to the service) | project list/create; returns uid-surface projects on task/v1-generation stacks |
| Task list (project dimension) | `GET /api/v1/tasks?project_uid=` | ✅ | ✅ (when not cut over) | ✅ (gateway) | detail-level fallback data source + the connector aggregation endpoint's new-generation path |
| task-scope family | `GET /tasks/{id}` · files `GET/POST` · `complete`/`cancel`/`accept`/`plan`/`reject`/`submit`/`begin` · meta `GET/PUT` | ✅ | ✅ (individual endpoints gated by the cutover switch) | ✅ (gateway) | task cancel (post X-1 migration) works on all three forms |
| task-scope attention | `POST/GET /tasks/{id}/attention` · `POST /tasks/{id}/attention/resolve` | — | — | ✅ only | 404/403 → the frontend falls back to the legacy room surface (dual-track; not a dangling call) |
| task-scope artifacts/progress | `GET /tasks/{id}/artifacts` · `POST /tasks/{id}/progress/artifacts` | — | — | ✅ exists | the endpoint exists but the workbench **does not currently consume it** (no frontend call site) |
| project meta write | `PUT /api/v1/projects/{id}/meta` (If-Match CAS) | ✅ | **removed (U4-4)** | ✅ (restored by the gateway) | on night-legacy stacks project meta writes are dangling (the frontend has no capability gating) |
| project lifecycle writes | `POST /projects/{id}/pause` / `resume` / `complete` / `replan` / `cancel` (+ `POST /projects` create) | ✅ | **removed (U4-4)** | ✅ (restored by the gateway, forwarded to the service) | buttons are gated by project state only, not by capability — see [Artifacts & projects](./06-artifacts-en.md) |
| project rooms authority endpoint | `GET /api/v1/projects/{id}/rooms` | — | ⚠️ night-only | ⚠️ night-only | when the endpoint is absent the frontend derives project rooms from the workflow snapshot (no error) |
| project meta reconcile | `GET /api/v1/projects/{id}/meta:reconcile` | — | ⚠️ night-only | ⚠️ night-only | night-line-only endpoint |
| project artifacts rail | `GET /api/v1/mfgraph/…` (events / workspaces / snapshots family) | — | — | ✅ only (gateway) | the project-page Artifacts rail data plane; on main / night-legacy stacks the rail = honest empty state (see [Artifacts & projects](./06-artifacts-en.md)) |

### Contract-gap probes (honest degradation)

Endpoints the frontend actively probes and degrades without throwing (route gating for the knowledge `scopes` endpoint is described in the section above):

| Probe endpoint | UI purpose | Probe-result handling |
|----------------|------------|-----------------------|
| `GET /api/v1/model-access?worker=` | single-Worker model access info | 404 → degraded to "no access info" (`unsupported=true`), UI stays up |

These probes are an "honest degradation" design by nature: **an absent endpoint is not an error**; once upstream implements it, the corresponding UI lights up automatically.

## Rule (no version gate on the workbench side)

- The workbench **applies no version gate**: everything is "render if the data is there, hide if not" — new features on an old controller are invisible (not errors), and old features on a new controller are all visible.
- New feature entries that depend on new routes use route-capability probes: Knowledge / Join-Onboarding / external agents / the DSH plugin inventory follow the table above; 401/403/5xx/network failures never hide them; the Knowledge entry has no fallback to the old `/agentteams-proxy/kb/*` channel.
- Upgrading the controller does **not** require reinstalling/upgrading the workbench plugin: when the endpoints appear, the corresponding UI lights up automatically (the Channels sub-tab has a built-in 404 placeholder card as the transition).
- "upstream #n" = upstream AgentTeams PR numbers; commit ids = merge points on main (verified 2026-09-19).
