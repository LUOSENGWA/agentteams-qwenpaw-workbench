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
- **beta9.17/9.18 IA changes (the dual-track data source itself is unchanged)**: (1) a new top-level "Board" tab = the global board as a standalone top-level view; (2) the old top-level "Workflows" tab retired — the project-scoped workflow moved into the "Workflow" sub-tab of the "Projects" tab's right rail; (3) the event-list / card views were already retired in v0.5.0-beta.16.16 (see "Current views" below).

## Current views: two surfaces

Since beta9.17 the workflow views are split into two surfaces (the event-list / card views were retired in v0.5.0-beta.16.16; the old "four views" table is obsolete; the Mermaid view merged into topology and retired):

1. **The "Board" tab = the global board** (new standalone top-level view in beta9.17) — the global WorkflowBoard rendered full-width: the task board of all projects and tasks, interleaved across projects + the project rail. Internally an antd.Segmented switch between the **Board / Topology** views; **the view choice and the topology's selected runId persist across reloads** (same ui-state mechanism as the top tabs).
2. **The "Projects" tab right-rail "Workflow" sub-tab = the current project's workflow** (beta9.17) — project header (title + status + task count) + task DAG + task details list; nothing selected = empty state (beta9.21: the "Open the global board" button removed = board and workflow fully separated, the right rail provides no board entry; the global board entry = the "Task board" button in the home quick-actions row). Data = the global snapshot's `workflowEvents[runId]`, zero extra requests.

### Board / Topology = master-detail (rebuilt in v0.5.0-beta.13)

- **Left: project list** (time / status / name sort, independent scrolling); **right: project detail** — click to select, no page jumps
- **Topology = top-down layered DAG** (no longer a force graph): ready-state highlight + external-dependency notes
- **Task inspection drawer**: per-task current worker/runtime, latest artifacts, state-transition timeline, duration
- **In-chat workflow cards go live**: workflow cards posted in rooms are overlaid with fresh controller data every 15 s + LIVE badge (the degraded track intentionally shows no badge)

- Switching to the "Projects" tab triggers a silent refresh immediately (2 s debounce); opening the task-board standalone page triggers one forced refresh (refreshWorkflow(true)); the primary update path is SSE `task_status` events (the old 15 s fallback polling is retired); a 60 s fallback poller takes over while SSE is disconnected
- If the selected runId becomes invalid (workflow ended/rebuilt), it auto-falls back to the first workflow with nodes — no blank page

(beta9.18 IA alignment, 2026-11-24)

## Topology details

- One execution tree per workflow: nodes = execution units (Worker task cells, filled from the spawn source of truth), edges = dispatch/dependency
- In the topology view only projects with nodes draw a DAG (an honest note is shown when the task graph is empty: the project may still be in planning)
- Click a node for details

## Standalone task board page

The former sidebar "Task board" menu item was a **standalone page** split out of the main workbench (route `/plugin/agentteams-qwenpaw-workbench/board`, KanbanPage; **removed in beta9.22** — two same-named board entries coexisting made users read it as a "new plugin"; per user directive the entry was consolidated) — the route is kept for deep-link compatibility only, the sidebar keeps just "Team workbench". (beta9.9 fixed a dead entry caused by the menu id colliding with the route id). Its data plane reuses existing endpoints (project summaries + the connector's aggregated workflow snapshot + task-level `GET /tasks/{id}/meta?team=`, polled every 5 s) with **zero new HTTP surfaces**; the board likewise applies the beta9.10 `tasks_detail` fallback when `nodes` is empty. (Do not confuse this with the task-board standalone page inside the workbench — that is the global view inside the workbench, entered via the "Task board" button in the home quick-actions row (sole entry since beta9.21).)

## Relationship to other pages

- Home's "Task progress" card is the count summary of the same data plane (connector aggregation + dual-track) — clicking through lands on the "Workflow" sub-tab of the "Projects" tab's right rail (the current project's workflow)
- The "Artifacts" sub-tab of the "Projects" tab right rail aggregates deliverables per project; workflows are the process, artifacts are the results
- L2 users see only projects their account can access; L1 sees everything
