# Workflows

Execution views for team tasks/workflows (L2 limited to accessible projects). The data source depends on the controller **generation** — see "Data source (dual-track · generations)" below.

## Data source (dual-track · generations)

The data plane has **two generations**, read through **two tracks**:

- **legacy generation**: the Controller projects/workflows surface is the source of truth (spawn / OSS `meta.json`), projects addressed by name;
- **task/v1 generation**: the TaskForge service is the source of truth, projects/tasks addressed by uid (`project_uid` / task id).

| Surface | Data path | Notes |
|---------|-----------|-------|
| List level (project list / right column / home "Task progress" card / board) | connector aggregation endpoint `GET /agentteams-proxy/projects-workflow` | dual-generation scan assembly: `projects` list + `workflows[project_uid]` (= `nodes` / `edges` / `interrupts` / `tasks_detail` / `title` / `status` / `summary`); on the new generation a single `GET /api/v1/tasks` call is grouped by `project_uid` |
| Detail level (single-project card / task inspection drawer) | primary track = Controller `GET /api/v1/projects/{id}/workflow`; that endpoint 404s under the task/v1 generation → fallback `GET /api/v1/tasks?project_uid={id}`, assembling `tasks_detail` locally | beta9.8 fixed the fallback parameter name (`?project=` → `?project_uid=`); non-404 errors still propagate |

- **beta9.10**: when `nodes` is empty, the board / workflow-board view falls back to consuming `tasks_detail` and synthesizes task rows — planning-state projects are no longer an empty board (verified live on d41: the board's "Completed" column shows task rows).

## Four views (Segmented switcher; the chosen view persists across refreshes)

| View | Best for |
|------|----------|
| **Events** | the timeline — what happened in a workflow, replayed in order |
| **Cards** | one card per workflow — status/phase/owner at a glance |
| **Board** | tasks in phase columns (live counts) — team load and blockers |
| **Topology** | layered execution DAG (live node counts) — dispatch chains and structure |

### Card / Topology = master-detail (rebuilt in v0.5.0-beta.13)

- **Left: project list** (time / status / name sort, independent scrolling); **right: project detail** — click to select, no page jumps
- **Topology = top-down layered DAG** (no longer a force graph): ready-state highlight + external-dependency notes
- **Task inspection drawer**: per-task current worker/runtime, latest artifacts, state-transition timeline, duration
- **In-chat workflow cards go live**: workflow cards posted in rooms are overlaid with fresh controller data every 15 s + LIVE badge (the degraded track intentionally shows no badge)

- The current view and the topology's selected runId **persist in page state** — refreshes / switching top tabs don't lose them
- **15s auto-refresh** (since v0.5.0-beta.12, aligned with the dashboard `refetchInterval:15000`): silent polling only while the Workflows tab is active (stops when switched away, no flicker)
- If the selected runId becomes invalid (workflow ended/rebuilt), it auto-falls back to the first workflow with nodes — no blank page

## Topology details

- One execution tree per workflow: nodes = execution units (Worker task cells, filled from the spawn source of truth), edges = dispatch/dependency
- Only workflows with nodes appear in the topology view (the Segment count is the number of workflows with a topology)
- Click a node for details

## Standalone task board page

The sidebar "Task board" entry is a **standalone page** split out of the main workbench (route `/plugin/agentteams-qwenpaw-workbench/board`, menu item id `agentteams-qwenpaw-workbench.board-entry` — beta9.9 fixed a dead entry caused by the menu id colliding with the route id). Its data plane reuses existing endpoints (project summaries + the connector's aggregated workflow snapshot + task-level `GET /tasks/{id}/meta?team=`, polled every 5 s) with **zero new HTTP surfaces**; the board likewise applies the beta9.10 `tasks_detail` fallback when `nodes` is empty.

## Relationship to other pages

- Home's "Task progress" card is the count summary of the same data plane (connector aggregation + dual-track) — clicking through lands here
- The Artifacts page aggregates deliverables per project; workflows are the process, artifacts are the results
- L2 users see only projects their account can access; L1 sees everything
