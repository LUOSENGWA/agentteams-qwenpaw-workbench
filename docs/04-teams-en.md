# Team Management

The old five sub-tabs (Teams (n) / Users (n) / Managers (n) / Channels / Skill Center) have been merged into the current **Manage** tab, which carries nine rail domains: Team Management / CRD Management / People / Files / Cluster / Knowledge Base / Models (L1 admins only) / Self-check / Config. Mapping: **Users (n) → the People domain; Managers (n) → the "Manager" rows in the Team Management domain's team list + Manager detail; Channels → the "Channel configuration" card in the Worker detail pane; Skill Center → the "Team skills" section in team settings** (the Worker detail pane also carries the Worker×skill / MCP matrix). Team structure data comes from the real Team/Worker CRDs (L1 = full scope, L2 = accessible scope).

(beta9.18 IA alignment, 2026-11-24)

## Team list / Worker tree (Team Management domain)

- **Team list + Worker tree**: each team shows its real Worker structure (spawn tree filled from the source of truth); Worker cards show runtime status/phase; **spawn-tree nodes show "Allowed tools / Allowed skills" tags** (v0.5.0-beta.13: the per-dispatch tool narrowing is persisted by the Worker runtime and surfaced through the Controller spawn endpoint; **rendered only when the data is available — zero noise otherwise**; visibility conditions in [Controller version compatibility](./15-controller-compatibility-en.md))
- **Inline Worker model editing** (since v0.5.0-beta.9): change a Worker's model right on the card (provider untouched, diff sends only what changed, save goes through `PUT /workers` merge semantics, read-back verification after save); rebinding a Worker re-fetches the baseline
- **Model dropdown = union** (since v0.5.0-beta.12, extended to the Manager table in v0.5.0-beta.12): all three entry points (create-worker dialog / team-create row / team-config inline) + the Manager table model column (v0.5.0-beta.12) share one candidate union (`../modelUnion`, same pre-write validation) = ① gateway aliases (route-resolvable, fetched live from Higress AI routes + providers via the L1 Higress-account Console session) ② builtin aliases (the 16 official AgentTeams aliases) ③ serving SGLang ∪ in-use models; without a Console session the alias layer hides, **with an explicit hint in token mode** (v0.5.0-beta.12: amber notice at the CRD panel top + above the Manager table — configure admin account+password to make it visible, or wait), free input unchanged
- **Create team / onboard / reconfigure / delete** (L1): CRD management. The creation flow has built-in defenses: row-level model/SOUL lands on the Worker CR before the Team is created, pre-write validation at three entry points (path-shape hard reject), post-create self-check (CRD read-back + phase polling)
- **Room-baseline warning**: right after first setup, before the room baseline is established, a warning banner shows at the top (Home's "Dispatch task" modal keeps only the Manager entry meanwhile)
- **Worker-row phase/runtime badges** (since v0.5.0-beta.12): each Worker row shows a `phase` status dot + `runtime` (+ version), sourced from the Worker CR fields; when admin data isn't loaded it falls back to the team-structure passthrough (zero new requests); **1:1 Worker rooms also show the phase/runtime badge pair in the chat header**
- **Private chat jumps to the personal room** (since v0.5.0-beta.12): clicking a Worker's "DM" jumps straight to that Worker's personal room (CR `roomID`) — a Worker container cannot accept a Matrix invite, so a freshly created DM room the Worker can never join (a dead end); it only falls back to creating a DM when there is no `roomID`

## User list (People domain)

Human CRD list: Matrix human accounts + permission level (level 1 admin / level 2 regular member). The Controller's Matrix auth only admits level 2 — a level-mismatched account in L2 mode gets 401 (see [Configuration reference](./12-config-en.md)).

## Manager rows / Manager detail (Team Management domain)

Manager instances and their status. A Manager is the in-team coordinator (messaging, room management, Worker status inspection) — not a human account.

- **Model column is editable** (since v0.5.0-beta.12, aligned with the dashboard manager-edit dialog): same model union dropdown + pre-write validation; save goes through `PUT /managers/{name} {model}` (Controller merge semantics — only non-empty fields applied, provider unchanged); the Controller reconcile restarts the Manager container to apply it (minute-scale)
- **Runtime column** (since v0.5.0-beta.12): each Manager shows its own `runtime` (a Manager CR field, zero new endpoints) — runtime management lives in Team management (the Manage page no longer carries the multi-runtime card)
- **Detail panel** (since v0.5.0-beta.12): opened by clicking a Manager row; shows image / version / MXID / personal room + **DM (jumps to the personal room)** + **Logs** (L1, last 300 lines, via the existing docker-logs proxy, zero new endpoints)

## Channel configuration ("Channel configuration" card in the Worker detail pane)

**Worker channel configuration** (lights up automatically once the upstream AgentTeams channel endpoint merges; until then a 404 placeholder card — expected):

- **Schema-driven form / JSON dual mode**: per-Worker channel cards (QQ/DingTalk etc.), form and JSON convert both ways from one source
- **Enable / disable, health check, restart**: per-Worker channel operations
- **QR-code authorization**: scan, and credentials auto-fill into the config (no hand-copying tokens)
- **Pre-save conflict pre-check**: compared against the Worker's existing config, conflicts flagged first
- **PUT hot-reload read-back verification**: re-read after save to confirm it took effect
- On 2.0 hosts, worker-level 404s are skipped automatically (no error)

## Skill Center (team-settings "Team skills" section / Worker detail pane)

Three sections: skill catalog / Worker×skill matrix / MCP matrix. See [Skill center & MCP](./11-skills-en.md).

## Room classification & project binding

Room classification (project-page room list, `TeamOverview.tsx`):

- **Two top-level categories**: **team groups** (member count > 2) vs **DM private chats** (≤2 members); the top-level Segmented switch is "All (n) / Team groups (n) / DMs (n)" (dispatched by `member_count`; unfilled counts as 0).
- **DM view sub-partition**: when L1 admin data provides a role mapping, the DM view filters by the counterpart's role (Leader / Worker / Manager / Other) via chips below the list; without role data it falls back to a flat list automatically.

Project↔room binding (`TeamOverviewCards.tsx` GroupCard):

- **The project name under the card title is a derived relationship**: the project-name row below the group card title (folder icon + `projectTitles.join("、")`) = the **room_id → project title mapping from Controller workflow events**; a room without a bound project simply doesn't render that row (no placeholder). The binding is driven by event data (registration/task events carry the room_id) and **is not a room attribute** — there is no "bind project to room" write operation on the frontend.
- **Room naming convention != binding mechanism**: in the d41 environment, task rooms are named `"TASK: <project-key>-..."` (the prefix carries the project key). That is a naming convention; the binding relies on the event mapping above, not on name parsing.
- **Why the project name on a card may disappear**: if a room's bound project is absent from workflow events (project deleted / event data missing), the mapping breaks and the project-name row stops rendering — that is a missing mapping, **not data loss**; the room itself and its messages remain intact.

## Permissions

| Operation | L2 | L1 |
|-----------|:---:|:---:|
| View teams/Workers (accessible scope) | ✅ | ✅ |
| Model editing (CRD three entry points + Manager table) | ❌ (Worker card is read-only) | ✅ |
| Create/onboard/reconfigure/delete (CRD) | ❌ | ✅ |
| Channel config writes | own team only | ✅ |
| Skill matrix / MCP matrix writes | own team only | ✅ |
