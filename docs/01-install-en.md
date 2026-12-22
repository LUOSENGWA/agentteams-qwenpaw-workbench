# Install & Upgrade

## Prerequisites

| Item | Notes |
|------|-------|
| QwenPaw host | 2.0 – 2.x (<3.0.0) (plugin version gate `>=2.0.0, <3.0.0`) |
| AgentTeams cluster | A deployed AgentTeams single entry (Higress; recommended, D41 single-entry) or a legacy Controller + Matrix homeserver (the plugin reaches them through an in-process backend proxy; credentials live server-side, the browser stays zero-credential) |
| Install media | The ZIP built from this repo (`agentteams-qwenpaw-workbench-v0.5.2-beta9.536.zip`) or the matching version from Releases |

## Install

**Option 1: CLI (recommended)**

```
qwenpaw plugin install agentteams-qwenpaw-workbench-v0.5.2-beta9.536.zip
```

**Option 2: Console**

QwenPaw console → plugin management → upload the ZIP.

After install, the **AgentTeams Workbench entry** appears on the console home page. The plugin also works as a standalone PawApp desktop window (same feature set in both forms).

## Upgrade

1. Install the new ZIP: on QwenPaw 2.x you can **hot-install / overwrite in place with `--force` while running** (CLI `qwenpaw plugin install <zip> --force`, or upload via console plugin management; re-uploading an installed plugin requires force or removing it first)
2. If hot install is unsupported (or the console returns 409): remove the old version first, then install the new ZIP
3. Reload the plugin / hard-refresh the page: `Ctrl+Shift+R`

Upgrades keep your configuration: single-entry settings (entry URL + admin account/password) or legacy multi-address/credential fields are stored locally in the plugin backend and survive upgrades. Legacy fields remain readable — keep using them or migrate to a single entry from the Settings page hint.

## Uninstall

Console plugin management → remove the plugin. No server-side state remains (room messages and approval records live in Matrix/Controller, independent of the plugin lifecycle).

## Dual-version compatibility

| Host version | Behavior |
|--------------|----------|
| 2.2.x | Full feature set |
| 2.0 | Core features work; features depending on 2.1+ APIs (e.g. the host inbox approval bridge) auto-degrade — no crash, the entry points silently disappear |
| <2.0 / ≥3.0 | Registration refused by the version gate (expected) |

## Configure after install (single entry, since 0.5.1-beta1)

Open the plugin page → **Config tab**; by default only 3 fields are needed:

1. **AgentTeams entry URL**: the same entry inside and outside (e.g. `http://127.0.0.1:18080`, `https://agentteams.example.com`) — Controller/Matrix/model addresses are derived from it;
2. **Admin account**: the L1 admin account (usually `admin`) — **this is the Matrix account**;
3. **Admin password**.

Click **Save and verify entry**: the plugin signs in to Matrix and confirms L1 (`permissionLevel=1`) via `GET /api/v1/me`; afterwards Controller management surfaces/chat/notifications work directly, with no manual Controller token. Legacy deployments or old Controller 1.2.6 can expand **Advanced / compatibility** and keep using legacy fields (current adaptation line: AgentTeams 1.2.9+/v1.3.0 / Dashboard v1.4.5; unified entry is the default form and the Dashboard lives at `<entry>/dashboard`). See the [Configuration reference](./12-config-en.md).

## Verify after install

Open the plugin page → **Self-check tab**: L0 (backend alive) should be green; then run L1/L2 to check connectivity and auth (on a single entry these probe the derived addresses). See [Self-check & ops](./13-selfcheck-ops-en.md).
