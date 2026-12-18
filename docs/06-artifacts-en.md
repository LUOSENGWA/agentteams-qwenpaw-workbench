# Artifacts & Projects

"Artifacts" has **two surfaces** with different sources of truth and data planes: the home "Artifacts" card is the **room-attachments surface** (Matrix), and the project-page Artifacts rail (right column) is the **project-deliverable-snapshot surface** (MFGraph). Don't conflate the two.

## Two data planes

| Surface | Content | Source & conditions |
|---------|---------|---------------------|
| **Home "Artifacts" card = room-attachments surface** | files/images posted in team rooms (Matrix `m.file`/`m.image` events), aggregated across rooms in reverse chronological order | Matrix room messages — frontend `fetchArtifacts` → connector `/artifacts` aggregation endpoint, **bypassing the Controller** and independent of project registration; the only path for files from unregistered projects |
| **Project-page "Artifacts" rail = project-deliverable-snapshot surface** | deliverable snapshots of a project (workspace event discovery → snapshot tree → file preview), organized by project/workspace | Controller **MFGraph endpoints** (`GET /api/v1/mfgraph/…`) — **exist only on stacks with the TaskForge gateway cutover enabled**; on any other stack the rail is an honest empty state (no fallback to any other data plane) |

> The two surfaces mean different things: the home card shows "files that were posted in chat", the project-page rail shows "project deliverable snapshots". Opening a project from the home card does not mean "every file on the home card appears on the project page".

## Project operations

For accessible projects (L2: your account's accessible scope; L1: everything):

- **Start / pause / resume** a project (write operations): the buttons are **gated by project state only** (pausable when active/planning/in_progress, resumable when paused) — **not gated by Controller capability** (there is no capability probe). On a Controller that doesn't support the capability, clicking the button shows an error toast (the button does not "disappear").
- **Artifacts** jump straight to this page for that project

## File preview

Click a file → preview (text/Markdown rendered; binaries show metadata). Both artifact surfaces share the same preview component.

## First-screen behavior

- The project-page Artifacts rail **auto-selects the first project on initial load by default** (0.5.2-beta9.9): it no longer sits in the "select a project or room from the left" empty state; later manual selection is never overridden.

## Common situations

- Project-page rail empty / shows a classified hint: the MFGraph endpoint is not reachable on the current stack (it exists only on cutover stacks) — honest degradation (the banner states the classified reason), no error, and no fallback to the Matrix room-attachments surface
- Home "Artifacts" card is empty: no file/image messages have been posted in the team rooms yet
