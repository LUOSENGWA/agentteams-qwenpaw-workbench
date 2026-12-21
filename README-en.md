# AgentTeams Workbench

**Version**: 0.5.2-beta9.534 ｜ **Author**: LUOSENGWA
**Requirements**: QwenPaw 2.0–2.x (`qwenpaw_version: >=2.0.0, <3.0.0` — tested on 2.3.0.post1; 2.1+ unlocks host-skill details / knowledge graph / reindex; on 2.0 those features auto-degrade) + AgentTeams Controller (HiClaw cluster)

> 中文版本: [README.md](README.md)

## Overview

A team workbench for AgentTeams (HiClaw) clusters through QwenPaw: manage teams, workflows, projects, deliverables, workers and a 2D/3D knowledge graph, with in-room `@mentions` and approval of worker tool-execution security levels. Works both as an **in-console page** and a **desktop app window (PawApp)** — no host code changes required.

## Features

Four top-level tabs: Home / Projects / Manage / Notifications (since beta9.19 — the task board was removed from the top level in beta9.19 and is now a standalone page reached from the Home quick-actions row; the mobile bottom quick bar mirrors the same four).

| Tab | Capabilities |
|-----|--------------|
| Home | Teams / tasks / workers / artifacts / recent activity / cluster load overview + pending-approval cards (room-approval source = the Worker Tool Guard's real queue; approve/deny sends the command with the `@Worker` mention, v0.5.0-beta.12) + quick actions (dispatch task, global search, notification center, knowledge base, skill center, quick config) |
| Projects | Three-column layout: left col1 = project list (project rows carry an "N rooms" room-count badge — shown only once the authoritative /rooms data has been fetched and is non-empty, beta9.17), col2 = the selected project's room list (project main room / task rooms / source rooms as segments; authoritative `GET /api/v1/projects/{uid}/rooms` > snapshot-derived fallback); nothing selected = the full room list. Center = team room chat (direct Matrix, thread panel, member detail cards, room favorites / mute / leave / delete, message search, `@mentions`, in-chat workflow card live refresh — controller source, 15 s, v0.5.0-beta.12.9). Right rail = two sub-tabs, "Workflow / Artifacts" — the workflow sub-tab shows the **current project's** workflow (project header (title + status + task count) + task graph + task details; **task-graph data plane = service task rows dual-source merge (beta9.48)**: the panel issues one `/api/v1/tasks?project_uid=P` fetch (30s cache) per selected project and merges the service task rows with the legacy workflow data (service rows first / legacy-only fields preserved / unmatched rows appended) → task nodes on the graph (status coloring: green border for completed / red dot for stuck) + three edge kinds (dependency blue solid / executes accent solid / affiliation grey dashed) + a legend row (dependency / executes / affiliation / stuck) + main_task_id executes-edges (orphan-filtered) + task-ID / executor on node cards + **task-room attribution line (beta9.49)** (authoritative /rooms endpoint kind=task entries joined — the only read path surfacing the service-plane tasks.origin_room_id column; task node card "⌂ room name" line + NodeDetailPanel "Room" row / "Open task room" button light up on their own + F4 room scope revives data-driven on its own; no room data = honest empty state, nothing rendered, nothing fabricated); projects with 0 tasks = honest empty state "No tasks for this project yet / service task rows · DAG nodes appear once registered" (the older-generation d41 controller /workflow endpoint answers 200-but-empty = service rows are the true source; this merge unlocks the graph face with no controller change); nothing selected = empty state + an "Open the global board (all projects and tasks)" button); the artifacts sub-tab = project artifact file tree + online preview + download. Rail open/close = explicit "Expand/Collapse Workflow/Artifacts" button at the right end of the top tab bar (wide ≥1280px: rail open by default; narrow: closed by default as a drawer; the old bottom-right floating capsule is gone, beta9.17). Project/task-surface 401/403 (e.g. an L2 identity without project/task-surface read permission) → honest failure banner at the top of the page ("Failed to load the project list (401/403 insufficient permission)") + remediation hint (no longer a silent "no projects", beta9.17) |
| Task Board (Home entry) | A standalone page (reached from the Home quick-actions row since beta9.20; it was a top-level tab in beta9.17–beta9.19) = the global WorkflowBoard rendered full-width: the task board of all projects and tasks, interleaved across projects + the topology view (Segmented switch, the view choice persists across reloads) + the project rail. Topology = left project list (time/status/name sort) + right detail in independently scrolling columns, a top-down layered DAG (ready-state highlight, external-dependency note) + the project task graph (pause / resume / replan); board column mapping shared with the dashboard. Switching to the tab triggers a silent refresh (SSE task_status events are the primary path, with a 60 s fallback while disconnected). This is the global view of all projects and tasks — it does not mix with the project-scoped workflow in the "Projects" tab's right rail |
| Manage | Rail domains (row-level gating): Team Management / People / Files / Artifact Management / Cluster / Knowledge Base / Models (L1 admins only) / Self-check / Config (the last four render as full-page domains); Create Team / New Worker live in Team Management, New User in People. Artifact Management = global artifact-project list (L2 = team-scope filter via the controller /me accessibleTeams, fail-closed honest empty state, beta9.46); Team Management = team list (including Manager rows) + team topology + Worker/Manager detail + team settings (including the team-skill "Skill Center" section: skill catalog / Worker × skill matrix / MCP matrix); Cluster = cluster overview (status/version + SGLang load) + container logs / audit / runtime batch upgrade; Models = model gateway config page (Higress Console session passthrough / Controller read-only route catalog, dual source; read-only v1, L1 only, hidden on older controllers via 404, v0.5.0-beta.12.5); Knowledge Base = remote worker KB and local memory browsing/preview/download + 2D/3D knowledge graph (click a node to preview the file directly, v0.5.0-beta.12); Self-check = L0-L3 layered self-check (L0 local environment / L1 connectivity / L2 auth & API / L3 per-room live test); Config = **single entry** (one AgentTeams entry URL + one L1 admin account; Controller/Matrix/model addresses derived from it; legacy multi-address config under the collapsed Advanced/compatibility section) + Matrix login + dark theme + start-page toggle. For L2 accounts the admin-only rows (People / Cluster / Models) are hidden entirely (Knowledge Base is L2-visible since beta9.38; Artifact Management is L2-visible with team scope since beta9.46) |
| Notifications | Notification center (aggregated inbox of `@mentions` / task progress; click to jump to the room and locate the message) + proactive new-room-invite notifications (desktop toast + notification-center entry; jump to the team overview to accept/reject) + proactive Worker tool-approval-request notifications (desktop toast + one-click approve/deny in the notification center, v0.5.0-beta.12) |

(IA aligned to 0.5.2-beta9.49, 2026-11-27)

## Documentation

Product-grade feature docs (bilingual, one page per feature): [docs/](./docs/README.md) ｜ [English](./docs/README-en.md)

## Installation

> QwenPaw 2.x supports **hot install while running** (the CLI/console automatically use the hot-install API — no shutdown needed; reload the plugin / hard-refresh afterwards). Offline install remains supported.

**Option 1: Console UI (recommended)**

1. Open the QwenPaw console → **Settings → Plugin Manager**
2. Click **Install** and select the ZIP file (`agentteams-qwenpaw-workbench-v0.5.2-beta9.534.zip`, available in [Releases](https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench/releases))
3. Refresh the console after install — **AgentTeams** (with the AgentTeams logo icon) appears in the sidebar

**Option 2: CLI**

```bash
# stop QwenPaw first, then install from a local path
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.534.zip

# install from a URL (ZIP supported)
qwenpaw plugin install https://example.com/agentteams-qwenpaw-workbench-v0.5.2-beta9.534.zip

# force reinstall (in-place upgrade)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.2-beta9.534.zip --force
```

**Option 3: GitHub Release URL**

```bash
qwenpaw plugin install https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench/releases/download/v0.5.1/agentteams-qwenpaw-workbench-v0.5.1.zip
```

(GitHub release assets may lag behind local beta builds; if this version is not published yet, use Option 1 or 2 with the matching ZIP. The Console install dialog also accepts a URL.)

**Upgrading**:

- Console: **remove the old version first** in the installed list, then install the new ZIP (the host rejects re-uploading an installed plugin with 409 "Uninstall it first before reinstalling"; no in-place overwrite via UI)
- CLI: `--force` overwrites in place (see above)

Configuration (Controller address/credentials) is kept in the plugin config and preferences such as favorites in browser localStorage — both survive the upgrade.

## Build from Source

This plugin does not guarantee a Release for every version; if you want the latest development code or to build your own derivative, you can build the installable ZIP from the public source.

**Prerequisites**:

- git
- Node.js ≥ 20 (LTS; build dependencies such as vite are devDependencies — do not omit them when installing)
- access to the npm registry (installing dependencies needs network)

**Quick (recommended)**:

```bash
git clone https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench.git
cd agentteams-qwenpaw-workbench
bash tools/build-from-source.sh
```

The script runs it all: `npm ci` (auto-fallback to `npm install` on failure) → `npm run build` (vite emits `dist/index.js` at the repo root) → `tools/pack-plugin-zip.sh` packs the install ZIP; it prints the ZIP path, byte size, sha256 and version at the end.
Artifact = `agentteams-qwenpaw-workbench-v<version>.zip` in the repo root (`<version>` is the `version` field of `plugin.json`).

**Manual steps (equivalent to the script, for troubleshooting / customization)**:

```bash
cd frontend && npm ci && npm run build
cd .. && bash tools/pack-plugin-zip.sh
```

(If `npm ci` fails with EINTEGRITY: a known issue where some lockfile integrity entries disagree with the registry — the script repairs the matching lock entry using the `wanted <bad> but got <real>` pair from the error and retries `npm ci`, restoring the lock when done. Manually: replace the wanted value with the got value from the error in `frontend/package-lock.json` and re-run `npm ci`.)

**Two repositories** (both are buildable):

- fork (contains the latest development): `git clone https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench.git`
- official: `git clone https://github.com/agentteams-group/agentteams-qwenpaw-workbench.git`

**Install**: the built ZIP is equivalent to a release ZIP — install per the Installation section above (console / CLI / Release URL, unchanged).

## Configuration

Open the workbench → **Config**:

### Single entry (default, recommended)

AgentTeams converges to a single entry (Higress exposes one address: `/api` → Controller, `/_matrix` → Matrix, `/v1` → model gateway; Console is not public). Only 3 fields are needed:

1. **AgentTeams entry URL**: the same entry inside and outside (e.g. `http://127.0.0.1:18080` or `https://agentteams.example.com`) — Controller / Matrix / model addresses are derived from it automatically;
2. **Admin account**: the L1 admin account (usually `admin`) — **this is the Matrix account**;
3. **Admin password**.

Click **Save and verify entry**: the plugin signs in to Matrix at the entry with these credentials and confirms L1 (`permissionLevel=1`) via `GET /api/v1/me` — afterwards Controller management surfaces / chat / notifications work directly, with no manual Controller token and no Higress Console session (Console is not public on single-entry deployments; model-management surfaces auto-degrade).

### Advanced / compatibility (legacy multi-address)

Legacy multi-address config (Matrix/Controller LAN+WAN entries, Controller token, Higress Console, SGLang, address mode, manual Matrix login) is preserved and moved into the collapsed **Advanced / compatibility** section (collapsed by default) — fields stay editable and older plugin versions can still read them. To migrate from legacy config, fill in the entry URL + admin credentials and save (legacy fields are not hard-deleted; clearing the entry URL rolls back to the legacy form).

**Note**: legacy Controller 1.2.6 has no `/api/v1/me` — with a single entry, management surfaces require a Controller token under Advanced (newer Controllers accept the L1 Matrix account directly).

After saving, run the **Self-check tab** to verify L0-L3 item by item. Full field reference: [Configuration reference](docs/12-config-en.md).

## Uninstall

- Console: Settings → Plugin Manager → Installed → Remove
- CLI:

```bash
qwenpaw plugin uninstall agentteams-qwenpaw-workbench
```

## FAQ

| Symptom | Resolution |
|---------|------------|
| Console re-upload of a ZIP returns 409 | Remove the old version first, then install (or use CLI `--force`) |
| Self-check L1 fails (entry unreachable) | Single entry: verify the entry URL and network; legacy multi-address deployments: verify the Controller/Matrix addresses, list all addresses for multi-node setups |
| L2 shows "no permission" | Expected — L2 can only access its own team's data; admin operations such as worker config changes require L1 |
| 3D graph unavailable | Falls back to the 2D graph automatically when the browser lacks WebGL |
| Room not visible / cannot enter | You must be invited first (team-scope rooms are invited automatically by the platform; accept in the "Invites" area once invited) |

## Open-Source Acknowledgments

- **Bundled third-party components** (three.js / 3d-force-graph / three-spritetext / fflate / lucide, with full license texts): [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
- **Ported code / protocol integration / design references** (QwenPaw, agentteams-dashboard, AgentTeams, Element, etc., each with its source noted): [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md)

## License

This plugin is open-sourced under the **Apache License 2.0** (see `LICENSE` in the repository root), consistent with the upstream AgentTeams project. Third-party components bundled in the package (three.js / 3d-force-graph / three-spritetext / fflate / lucide) carry their own licenses, with full texts in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Changelog

Version history: [CHANGELOG.md](CHANGELOG.md) (中文) / [CHANGELOG-en.md](CHANGELOG-en.md)

---

> **Repository**: [LUOSENGWA/agentteams-qwenpaw-workbench](https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench) (source + release packages; plugin registration ID is `agentteams-qwenpaw-workbench`)
