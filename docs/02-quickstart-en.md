# 5-Minute Quickstart

## Step 1: open the plugin page

After install, the **AgentTeams Workbench** entry appears on the console home page — click it. It also opens as a PawApp desktop window.

## Step 2: configure (Settings tab)

Since 0.5.1-beta1 the Settings page has just **3 fields**: **AgentTeams entry URL → admin account → admin password**.

> **Release alignment**: AgentTeams **1.2.8 (v1.2.8)** is the official release; the unified entry (`AGENTTEAMS_UNIFIED_ENTRY=1`) is the default form for new deployments, and the companion **Dashboard v1.4.3** (= v1.4.2 + #281 project-API base-path fix) is served at the `<entry>/dashboard` subpath (optional route). This plugin **0.5.2** (0.5.1 line; beta1.7+ content folded in) is adapted to that form.

### ① AgentTeams entry URL (required)

Enter the **single entry** exposed by Higress (the same address inside and outside), e.g.:

- Local/test environment (d41 single entry): `http://127.0.0.1:18080`
- Production: `https://agentteams.example.com`

On that origin `/api` routes to the Controller, `/_matrix` to Matrix and `/v1` to the model gateway — **Controller/Matrix/model addresses are derived from the entry; no separate input needed**.

> **Core ≥1.2.8 unified entry** (`AGENTTEAMS_UNIFIED_ENTRY=1`, the default install form since 1.2.8): the Dashboard is served at the `<entry>/dashboard` subpath (optional route). After **Save and verify entry** succeeds, the plugin probes `/dashboard` and pre-fills the Dashboard URL (form prefill only — saving is still your call); after a Dashboard recreation the gateway routes re-converge automatically, so the entry URL never needs re-entry.

### ② Admin account + ③ Admin password (L1 admin)

- The account is the **L1 admin account** (usually `admin`) and it **is the Matrix account**, not a separate system account.
- Click **Save and verify entry**: the plugin signs in to Matrix at the entry with these credentials and confirms `permissionLevel=1` (L1) via `GET /api/v1/me`. Afterwards Controller management surfaces / chat / notifications work directly — **no manual Controller token required**.
- Leave the password blank when already saved to keep it unchanged; **Test connection** validates unsaved draft values first.

> **Legacy deployments / old Controller 1.2.6**: legacy multi-address config is preserved after upgrade; if the deployment has no unified entry yet or runs Controller 1.2.6, expand **Advanced / compatibility** and keep using the legacy fields (Matrix/Controller addresses, Controller token, Higress Console, …). The Settings page offers a one-click migration when it detects legacy multi-address config. See the [Configuration reference](./12-config-en.md).

Config is persisted locally in the plugin backend and survives restarts/upgrades; then run the Self-check tab to verify L0-L3.

## Step 3: go

- **Home**: team/task/approval overview, click "Dispatch task" to pick a Leader
- **Chat**: join team rooms, @-mention members
- **Team management**: team structure, Worker status, model configuration
- **Self-check**: L0-L3 layered health checks anytime

## Permission cheat sheet (L1 vs L2)

| Capability | L2 (regular Matrix member) | L1 (single-entry admin) |
|------------|:---:|:---:|
| Team/Worker lists (within the account scope) | ✅ | ✅ |
| Chat / approvals / notifications / knowledge base | ✅ | ✅ |
| Project operations (start/pause/artifacts) | ✅ (accessible projects) | ✅ |
| CRD management (team creation / onboarding / reconfiguration / deletion) | ❌ | ✅ |
| Full Worker/Team status | ❌ | ✅ |
| Cluster load (SGLang/GPU) | ❌ | ✅ |
| Skill matrix / MCP matrix writes | own team only | full |

Full matrix and legacy multi-address notes: [Configuration reference](./12-config-en.md).

