# Configuration Reference

Since **0.5.1-beta1** the Settings page defaults to a **single entry**: one AgentTeams entry URL + one L1 admin account. Legacy multi-address/multi-credential settings live in the collapsed **Advanced / compatibility** section (collapsed by default); their fields stay readable and editable, and clearing the entry URL rolls back to the legacy form.

## Single entry (default, recommended)

| Field | Notes |
|-------|-------|
| **AgentTeams entry URL** | The single entry exposed by Higress (same address inside and outside). On that origin: `/api` → Controller, `/_matrix` → Matrix, `/v1` → model gateway; Console is not public. Examples: `http://127.0.0.1:18080` (local d41 environment), `https://agentteams.example.com` (production). |
| **Admin account** | The L1 admin account (usually `admin`) — **this is the Matrix account** (Controller Human L1), not a separate system account. |
| **Admin password** | Password of that account. Never echoed back: leave the field blank when already saved to keep it unchanged. |

### Save and verify entry

1. Persist the config (entry URL + admin account/password);
2. The plugin signs in to Matrix at the entry (`POST {entry}/_matrix/client/v3/login`) and obtains an access token; the token is stored only in the local plugin backend (the frontend only ever sees redacted `***`; it never reaches the browser);
3. It calls `GET {entry}/api/v1/me` and confirms `permissionLevel=1` = L1 admin;
4. Afterwards Controller management surfaces (CRD management / full views / logs), chat and notifications work directly — **no manual Controller token and no Higress Console session needed** (Console is not public on single-entry deployments).

The **Test connection** button runs the same validation with unsaved draft values (nothing is persisted), so you can verify before saving.

### Derived from the entry (no extra input)

| Capability | Actual address |
|------------|----------------|
| Controller API | `{entry}/api/v1/*` |
| Matrix homeserver | `{entry}/_matrix/*` |
| Model gateway | `{entry}/v1/*` |

### Compatibility & migration

- **Legacy multi-address config** (Matrix/Controller LAN+WAN entries, Controller token, Higress Console, SGLang, address mode, …) stays readable after upgrade; the Settings page shows a "legacy multi-address config detected" hint with a one-click suggested entry to migrate.
- Migration writes the new fields only (`entry_url` + `config_schema=single`) and derives the canonical addresses; **legacy fields are not hard-deleted** (rollback / older plugin versions can still read them).
- Saving with an empty entry URL **rolls back to the legacy multi-address form**; the advanced fields take effect again.
- **Official releases 1.2.8 (v1.2.8) / Dashboard v1.4.3**: the unified entry is the default form for new deployments; the Dashboard lives at `<entry>/dashboard` (optional route). After a successful entry verification the plugin probes it and pre-fills the Dashboard URL when empty; selfcheck L1 shows an informational "Dashboard (/dashboard)" row (non-gating).
- **Legacy Controller 1.2.6** has no `/api/v1/me`: chat/room-side features still work with a single entry, but management surfaces require a Controller token under **Advanced / compatibility** (compat path). Newer Controllers (#1573+) accept the L1 Matrix account directly, no token required.

## Advanced / compatibility (collapsed by default)

Single-entry deployments normally need **none** of these; they are for legacy deployments, old Controllers, or network topologies without a unified entry.

| Field group | Purpose / notes |
|-------------|-----------------|
| Matrix addresses (LAN/WAN) | Legacy multi-address mode: multiple access paths to the same homeserver, latency-probed and auto-switched; per-address Basic/Bearer credential overrides |
| Controller addresses (multi) | Legacy multi-address mode: Controller API list (primary/backup, LAN/WAN), each probed on save |
| Controller token | Management token for legacy Controller 1.2.6; not needed for an L1 Matrix account on newer Controllers |
| Higress Console URL/credentials | Legacy deployment model-management surface (alias/providers data source); not public on single-entry deployments, so related pages auto-degrade |
| SGLang cluster load | Optional module (L1-only; only for local SGLang inference clusters) |
| Address mode (auto/lan/wan) | Legacy multi-address pinning policy (pin LAN / pin WAN / auto); meaningless with a single entry |
| Manual Matrix login | Sign in with a Matrix account/password (L2 or non-single-entry scenarios); a single entry performs this automatically on save |

## L1 / L2 permission matrix (full)

| Capability | L2 (regular Matrix member) | L1 (single-entry admin / legacy token) |
|------------|:---:|:---:|
| Team/Worker lists (accessible scope) | ✅ | ✅ (full) |
| Chat / approvals / notifications / knowledge base | ✅ | ✅ |
| Project operations (start/pause/resume) | ✅ accessible projects | ✅ |
| Project artifacts (including projects outside its rooms) | ❌ | ✅ |
| CRD management (team creation / onboarding / reconfiguration / deletion) | ❌ | ✅ |
| Worker model inline editing | own team only | ✅ |
| Channel config writes / skill & MCP matrix writes | own team only | ✅ |
| Cluster load (SGLang/GPU) | ❌ | ✅ |
| Model-dropdown gateway aliases (gateway surface) | ❌ | ✅ (needs a Higress Console session on legacy deployments) |

## Self-check & model gateway

- After install, open the **Self-check tab**: L0 (backend alive) → L1 (connectivity) → L2 (auth & API) → L3 (per-room live test); with a single entry, L1/L2 probe the derived addresses.
- Console is not public on single-entry deployments → the **Model gateway** page (providers/alias browsing and writes) auto-degrades; legacy deployments can restore it by configuring the Higress Console URL/credentials under Advanced.
- **Model-access probe (honest degradation)**: per-Worker model-access info is probed via `GET /api/v1/model-access?worker=`; **neither controller line implements this endpoint yet** → on 404 the frontend by-design degrades to "no access info" (no throw, UI stays up). The shared model-access table list `GET /api/v1/model-access-tables` is a real endpoint (present on both controller lines). See [Controller version compatibility](./15-controller-compatibility-en.md) "Contract-gap probes".

## Credential security

- **Zero browser credentials**: page JS never holds Matrix/Controller credentials to call external services directly; everything goes through the in-process QwenPaw host proxy. The Matrix token from entry auto-login, legacy Controller tokens and Console sessions live only in the local plugin backend.
- Token values **never reach the frontend**: the UI only sees source markers (e.g. `controllerTokenSource: config|env|invalid`) and redacted `***`.
- **Full backup (self-contained v4 encrypted envelope, aligned with the Harmony App)**: `GET /config/export` requires the per-export `X-AT-Export-Password` header (≥8 chars, never stored) and returns `{v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct}` — no plaintext credentials in the response. `POST /config/import` decrypts with the same password, validates the schema, backs up the current config and overwrites (wrong password / tampering / legacy plaintext → readable 400). The password derives a KEK via PBKDF2-SHA256 (100k iterations) to wrap a random CEK; nothing is written to disk. The display endpoint `GET /config` is always redacted and needs no password.

## Deployment forms & ports (legacy multi-address reference)

- Single-entry deployments (D41): only the entry URL matters; the plugin does not need Controller/Matrix host ports.
- Common legacy multi-address ports (chosen at deploy time, indicative only): Controller API `6866`, Higress Console `6868`, data plane `6867`, Element/console `6869`; embedded all-in-one deployments may not publish the Controller port (use the container bridge IP:8090). Follow your installer output.

## Multiple accounts and servers (Harmony App A2 alignment)

- The "Accounts & servers" card saves the current entry and account as a record; it supports **switching accounts**, **adding an account and server** (separate dialog), renaming, changing the password (after verification), and removal (the current account cannot be removed).
- Each record stores the LAN/WAN entry URLs, per-slot auth, address mode, Matrix admin account and password (`GET /accounts` redacts secrets).
- Switching first verifies the target account (reusing a cached session or signing in); a failure leaves the current account unchanged and rolls back. On success the settings page repopulates the current account and server info (entry slots, address mode, per-slot auth, Matrix account, password placeholder) and the "Accounts & servers" card header.
- Each account caches its last successful Matrix session (`matrix_user_id` / `matrix_access_token` / `matrix_device_id`, redacted in GET): when the cached session still matches the username, switching reuses it with **no password login** (`sessionReused:true`); otherwise it signs in once. Repeated password logins hit the Matrix 429 limit (~2 minutes); errors include `retry_after`.
- Failure classification: gateway auth failure (gateway 401/403), per-slot auth overriding Authorization (`/api/v1/me` 401), Matrix credential failure, Matrix rate limit (429). In single-entry mode legacy Controller token / Higress Console credentials are ignored; `verify-entry` reuses a still-valid session.
