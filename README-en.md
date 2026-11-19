# AgentTeams QwenPaw Workbench

**Version**: 0.5.1-beta1.1 ｜ **Author**: LUOSENGWA
**Requirements**: QwenPaw 2.0 – 2.2 (`qwenpaw_version: >=2.0.0, <3.0.0` — 2.1+ unlocks host-skill details / knowledge graph / reindex; on 2.0 those features auto-degrade) + AgentTeams Controller (HiClaw cluster)

> 中文版本: [README.md](README.md)

## Overview

A team workbench for AgentTeams (HiClaw) clusters through QwenPaw: manage teams, workflows, projects, deliverables, workers and a 2D/3D knowledge graph, with in-room `@mentions` and approval of worker tool-execution security levels. Works both as an **in-console page** and a **desktop app window (PawApp)** — no host code changes required.

## Features

| Tab | Capabilities |
|-----|--------------|
| Home | Teams / tasks / workers / artifacts / recent activity / cluster load overview + pending-approval cards (approve/deny via the host's native approval chain) + quick actions + host-skills entry |
| Chat | Team room chat (direct Matrix), thread panel, member detail cards, room favorites / mute / leave / delete (Element-style), "All" single timeline (group/DM interleaved), message search, `@mentions`, in-chat workflow card live refresh (controller source, 15 s, v0.5.0-beta.12.9) |
| Notifications | Notification center (aggregated inbox of `@mentions` / task progress; click a card to jump to the room and locate the message) |
| Workflows | Board / topology two views (list & card views retired, v0.5.0-beta.16.16); the topology is a left project list (time/status/name sort) + right detail with independent column scroll (v0.5.0-beta.16.16), a top-down layered DAG (ready-state highlight, external-dependency note) + project task graph (pause / resume / replan); board column mapping shared with the dashboard; current view & selected project remembered across reloads; 15 s auto-refresh while the tab is visible (stops when switched away) |
| Artifacts | Project artifact file tree + online preview + download |
| Team Management | Worker hierarchy tree, approval mode (4 tool-execution security levels: strict / smart / auto / off), Team / Worker / Human CRD management + team access matrix (L1), create workers while creating teams; "Channels" sub-tab (worker channel config / enable-disable / health check / restart / QR-code auth / conflict pre-check, pending the upstream channel endpoint); "Skill Center" sections (skill catalog, pending the upstream skill endpoint / Worker × skill assignment matrix / MCP servers matrix) |
| Knowledge Base | Remote worker KB and local memory: browse, preview, download, 2D/3D knowledge graph (click a node to open the file preview directly); 2D graph zoom/pan + cluster focus + cluster separation (v0.5.0-beta.12.9) |
| Host Skills | Skill management for the local QwenPaw instance (SkillPool — host skills, not worker skills) |
| Self-check | L0-L3 layered self-check (L0 local environment / L1 connectivity / L2 auth & API / L3 per-room live test) |
| Ops | Cluster load, container logs (L1) |
| Config | **Single entry** (one AgentTeams entry URL + one L1 admin account; Controller/Matrix/model addresses derived from it; legacy multi-address config under the collapsed Advanced/compatibility section), Matrix login, dark theme, start-page toggle |

## Documentation

Product-grade feature docs (bilingual, one page per feature): [docs/](./docs/README.md) ｜ [English](./docs/README-en.md)

## Installation

> QwenPaw 2.x supports **hot install while running** (the CLI/console automatically use the hot-install API — no shutdown needed; reload the plugin / hard-refresh afterwards). Offline install remains supported.

**Option 1: Console UI (recommended)**

1. Open the QwenPaw console → **Settings → Plugin Manager**
2. Click **Install** and select the ZIP file (`agentteams-qwenpaw-workbench-v0.5.1-beta1.zip`, available in [Releases](https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench/releases))
3. Refresh the console after install — **AgentTeams QwenPaw Workbench** (with the AgentTeams logo icon) appears in the sidebar

**Option 2: CLI**

```bash
# stop QwenPaw first, then install from a local path
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.1-beta1.zip

# install from a URL (ZIP supported)
qwenpaw plugin install https://example.com/agentteams-qwenpaw-workbench-v0.5.1-beta1.zip

# force reinstall (in-place upgrade)
qwenpaw plugin install /path/to/agentteams-qwenpaw-workbench-v0.5.1-beta1.zip --force
```

**Option 3: GitHub Release URL**

```bash
qwenpaw plugin install https://github.com/LUOSENGWA/agentteams-qwenpaw-workbench/releases/download/v0.5.1/agentteams-qwenpaw-workbench-v0.5.1.zip
```

(The Console install dialog also accepts a URL.)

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
