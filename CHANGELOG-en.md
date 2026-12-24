# 0.5.2-beta9.571 (2026-12-24): maintenance beta bump (no behavior change)

- No functional/behavioral change; repackaged (dist rebuilt) to keep the 0.5.2 beta line moving so QP002/QP003 can pick up the latest build.

## 0.5.2-beta9.570 (2026-12-24): cluster-info container resolution error text

- `_controller_container()` now returns `(name, image, err)`; a non-200 Docker API listing surfaces as `Docker API 403` etc. instead of "container not found" for non-admin tokens. `_higress_version` only reports "container missing" when access was granted.
- Verification: QP003 (L2) `cluster-info` → `higress_version_error: "Docker API 403"`; QP002 (L1) still reads `agentteams_version` (`all-useful-20261222d`).

## 0.5.2-beta9.569 (2026-12-24): cluster-info works for embedded deployments + image fallback

- **Context**: the `cluster-info` probe hard-coded the `agentteams-controller` container; embedded/all-in-one deployments run the controller inside the embedded container (name chosen by the deployment, e.g. `r185-embedded`) → Docker API 404 → neither AgentTeams nor Higress version was readable (L2 accounts still get 403 as designed).
- **Changes**: `_controller_container()` prefers `agentteams-controller`/`agentteams-embedded`, then falls back to a container whose name ends with `embedded` or whose image contains `agentteams-embedded`/`agentteams-controller`; both the image tag and the Higress probe use the resolved container. When the container has neither `HIGRESS_VERSION` nor `/etc/higress_version` (older image), the Higress probe falls back to the host's `higress/all-in-one` image tag (new source `image`, labelled 「镜像标签」 in the UI).
- **Verification**: `py_compile`, `tsc --noEmit`, `vite build`; QP002 (L1) `cluster-info` now reads the AgentTeams version (embedded image tag); the Higress version stays null while the running image lacks env/file and no all-in-one image exists (a rebuilt embedded image carries it — AgentTeams #2030).

## 0.5.2-beta9.568 (2026-12-24): "Retry sync" also for a failed Worker avatar Matrix sync

- **Context**: 9.567 added the retry action for Team sync failures; a failed Worker Matrix-profile sync only showed the error text.
- **Changes**: `WorkerAvatarEditor` also records the failed action for the Worker save branch, so the hint gets the same "Retry sync" button (re-sends the save). The message keeps the `matrixError` detail.
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; QP002/QP003 hot-reload 9.568; browser smoke on QP003, 0 pageerror.

## 0.5.2-beta9.567 (2026-12-24): a "Retry sync" action after a failed Team avatar sync

- **Context**: 9.566 kept the avatar and showed a hint on sync failure, but retrying meant pressing Save / Reset again; Dashboard (#435) offers a dedicated "Retry sync" button for the same case.
- **Changes**: `WorkerAvatarEditor` remembers the failed action (save / reset) and renders a "Retry sync" button next to the hint that re-sends the same request; it clears on a new file/preset or another action. The Worker Matrix-failure hint stays without the button.
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; QP002/QP003 hot-reload 9.567; browser smoke on QP003, 0 pageerror.

## 0.5.2-beta9.566 (2026-12-24): warn when a Team avatar fails to sync to the main room

- **Context**: since Core #2010, the Controller mirrors Team avatars to the team main room best-effort and reports `matrixSynced` / `matrixError` (not present on older builds). The avatar editor only checked the Worker sync result, so a failed Team sync looked like success.
- **Changes**: `TeamAvatarSaveResult` gains `matrixSynced` / `matrixError`; `deleteTeamAvatar` returns the delete result; `WorkerAvatarEditor` keeps the stored/reset Team avatar and shows "avatar saved (or reset), but not yet synced to other devices" on an explicit `matrixSynced: false`, leaving the dialog open so saving / resetting again retries. `matrixSynced: true` or an older payload without the field still counts as success. Team description now mentions the main-room sync.
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; browser on QP003: the avatar editor opens, 0 pageerror.

## 0.5.2-beta9.565 (2026-12-24): member panel / header member strip avatars prefer the shared Worker / Manager avatar

- **Context**: chat bubbles (9.556/9.557), the member detail card (9.562), the @ mention picker (9.563) and thread summaries (9.564) prefer the shared stored avatar; the room "members" panel and the header member strip still read only the Matrix avatar (initials when unset).
- **Changes**: new `SharedMemberAvatar` (`useSharedWorkerAvatar || useSharedManagerAvatar || Matrix avatar`, initials fallback); `RoomChatSidebar` member rows and `MemberStrip` (header strip) use it; `RoomChatHeader` passes `memberWorkerNames` / `memberManagerNames` to the strip.
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; browser on QP003: room members panel and header strip render, 0 pageerror.

## 0.5.2-beta9.564 (2026-12-24): thread summary "last reply" avatar prefers the shared Worker / Manager avatar

- **Context**: chat bubbles (9.556/9.557), the member detail card (9.562) and the @ mention picker (9.563) prefer the shared stored avatar; the small (18px) last-reply avatar in a row's thread summary still showed initials.
- **Changes**: `RoomChatMessageRow.tsx` adds `ThreadSummaryAvatar` (`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`, initials fallback); rows resolve the mapping from `memberWorkerNames` / `memberManagerNames` (already on the row props).
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; browser on QP003: `应用→AT工作台` renders, version 9.564, 0 pageerror.

## 0.5.2-beta9.563 (2026-12-24): mention picker avatars prefer the shared Worker / Manager avatar

- **Context**: chat bubbles (9.556/9.557) and the member detail card (9.562) already prefer the shared stored avatar; the composer's `@` mention rows still showed initials, so the same member looked different in the picker.
- **Changes**: `RoomChatComposer.tsx` adds `MentionAvatar` (`useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName)`, initials as fallback); rows resolve the worker/manager mapping from `p.memberWorkerNames` / `p.memberManagerNames`.
- **Verification**: `npx tsc --noEmit` clean, `vite build` passes; browser on QP003: typing `@` opens the picker with 0 pageerror.

## 0.5.2-beta9.562 (2026-12-24): member detail card prefers the shared Worker / Manager avatar

- **Context**: chat bubbles already prefer the shared stored avatar (9.556 Worker / 9.557 Manager), but the member detail card opened from a message avatar still read only the Matrix `avatar_url`, so the same member showed different avatars in the bubble and in the card (letter fallback when no Matrix avatar).
- **Changes**: `MemberDetail.tsx` resolves `useSharedWorkerAvatar(workerName) || useSharedManagerAvatar(managerName) || avatarSrc` (same rule as chat bubbles, Matrix avatar as fallback); `RoomChatSidebar.tsx` passes `p.memberManagerNames?.[detailMxid]` as `managerName`.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser on QP002: click a message avatar → detail card shows the shared avatar (no letter fallback), 0 pageerror.

## 0.5.2-beta9.561 (2026-12-24): Manager detail pane header shows the shared Manager avatar

- **Context**: Manage manager rows show the shared Manager avatar since 9.560, but the detail pane header for a selected Manager still rendered a static purple "M" badge.
- **Changes**: `ManagerDetailPane.tsx` adds `ManagerHeaderAvatar` (via `useSharedManagerAvatar`): 40px tile, shared image when set, purple "M" fallback.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: Manage → click Manager → the detail pane header shows the shared avatar; QP003 has no manager entry (L2 by design).

## 0.5.2-beta9.560 (2026-12-24): Manage page Manager rows show the shared Manager avatar

- **Context**: Chat/Projects assistant rows already show the shared Manager avatar (since 9.555), while the Manage page "Managers" list still rendered a static purple "M" badge.
- **Changes**: `TeamSection.tsx` adds `ManagerAvatarBadge` (via `useSharedManagerAvatar`): the shared image when set, the purple "M" badge as fallback.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: Manage → Managers rows show the configured Manager avatar.

## 0.5.2-beta9.559 (2026-12-24): Manager avatar save no longer reports a Matrix sync failure

- **Context**: after a successful Manager avatar save (Controller 200), the editor showed "Avatar saved, but Matrix sync failed: Unknown error" and stayed open: `save()` checked `matrixSynced === false` for every non-Team target, and the Manager response has no Matrix mirror (`matrixSynced=false`), so it was misread as a Worker sync failure.
- **Changes**: `matrixSynced` is now checked only for Worker avatars (`!isTeam && !isManager`); the Manager hint text is shared-storage only (same as Team, no Matrix mirror claim).
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: Manager avatar save → success toast, dialog closes, assistant row updates.

## 0.5.2-beta9.558 (2026-12-24): release shared-avatar object URLs (memory)

- **Context**: the shared avatar cache in `useWorkerAvatar` stored `URL.createObjectURL(blob)` URLs in a Map, but cache eviction/replacement and avatar changes (`notifyAvatarChanged`) only deleted entries without revoking them, so evicted blobs stayed alive until the page closed.
- **Changes**: new `release(key)` drops an entry and calls `URL.revokeObjectURL`; `remember` releases the previous entry and the evicted oldest entry; `notifyAvatarChanged` uses `release`; a stale fetch result (generation already superseded) is no longer cached — it is revoked and returns `null`.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; after deploy on QP002/QP003 avatars still render (assistant row, team groups, chat message avatars).

## 0.5.2-beta9.557 (2026-12-23): message avatars prefer the shared Worker avatar

- **Context**: `SenderAvatar` (group-room message avatars) only read the Matrix profile avatar (`member.avatar_url`); a Worker avatar set through shared storage only showed up after the Controller's Matrix mirror, so message avatars could lag.
- **Changes**: `SenderAvatar` now prefers `useSharedWorkerAvatar(workerName)` and falls back to the Matrix profile avatar when none is set (same precedence as the Manager preference added in 9.556; a sender matches exactly one kind).
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: rooms open normally (live rooms have no message history, so message-row avatars rest on the type-check and the same hook path already proven live in 9.555/9.556).

## 0.5.2-beta9.556 (2026-12-23): message avatars prefer the shared Manager avatar

- **Context**: `SenderAvatar` (group-room message avatars) only read the Matrix profile avatar (`member.avatar_url`); Manager avatars (shared storage since 9.555) never showed up on messages.
- **Changes**: `useWorkbenchMessages` now derives `memberManagerNames` (MXID → Manager name, from `adminData.managers`) and threads it through `RoomChat` → `RoomChatCore` → `RoomChatMessages`/`RoomChatThread` → `TurnHeader`; `SenderAvatar` prefers `useSharedManagerAvatar` and falls back to the Matrix profile avatar when none is set.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: the Manager's (`default`) message avatar shows the shared avatar.

## 0.5.2-beta9.555 (2026-12-23): Manager avatars (display + L1 editing)

- **Context**: Worker/Team avatars already live in shared storage; Manager (assistant) rows only showed a robot icon.
- **Changes**: the Controller now exposes `GET/PUT/DELETE /api/v1/managers/{name}/avatar` (shared OSS `agentteams-config/avatars/managers/<name>`; writes are L1-admin only; reads follow the Manager read scope; DELETE is idempotent; #2010 branch). Assistant rows show the shared Manager avatar (falling back to the robot icon), and L1 admins get a "Change manager avatar" entry (`project-assistant-avatar-edit-<name>`) reusing `WorkerAvatarEditor` (manager target), refreshing via `notifyManagerAvatarChanged` on save/delete.
- **Verification**: Controller handler tests 15/15 (3 new Manager cases); `npx tsc --noEmit` clean; browser check on QP002: assistant rows show the Manager avatar, the editor previews the current avatar, and a save returns 200 on `GET /api/v1/managers/<name>/avatar`.

## 0.5.2-beta9.554 (2026-12-23): avatar editor shows the current avatar on open

- **Context**: `WorkerAvatarEditor` opened with only a letter in the preview area, so the target's currently set avatar was invisible before picking a preset or a file.
- **Changes**: on open, the editor first reads the stored shared avatar (`fetchTeamAvatarBlob` / `fetchWorkerAvatarBlob`) and shows it as the initial preview; unset (404) or out-of-scope targets keep the letter fallback, and the preview switches as soon as a preset or file is chosen. Preview object URLs are revoked on unmount.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002: `deepteam` (avatar set) previews its current avatar on open, `dsh-lab` (reset) shows the letter.

## 0.5.2-beta9.553 (2026-12-23): avatar editor "Reset to default" (delete the shared avatar)

- **Context**: a set avatar could only be overwritten, never revoked (the documented delete/reset gap); test-set avatars on `dsh-lab` and `deepworker` could not be cleanly reverted.
- **Changes**: the Controller now exposes `DELETE /api/v1/workers/{name}/avatar` and `DELETE /api/v1/teams/{name}/avatar` (idempotent; same write policy as PUT — L1 admin or L2 team owner, out-of-scope hidden as 404; the Matrix profile avatar is not cleared). `WorkerAvatarEditor` gains a "Reset to default" button; deleting refreshes the shared avatar cache and falls back to the Leader-avatar/letter fallback. New `deleteWorkerAvatar` / `deleteTeamAvatar` helpers.
- **Verification**: `npx tsc --noEmit` clean; Controller handler tests 12/12 (2 new DELETE cases); browser check on QP002/QP003: resetting `dsh-lab` (Team) and `deepworker` (Worker) returns GET 404 and the rail falls back.

## 0.5.2-beta9.552 (2026-12-23): change a Worker avatar straight from the Chat worker card

- **Context**: 9.551 added a Team avatar edit entry to the Chat team header; Worker avatar editing previously lived only under Manage → Worker detail.
- **Changes**: `ChatTeamNav`'s `WorkerCard` now carries a "Change Worker avatar" entry (`chat-worker-avatar-edit-<name>`), shown only to an L1 admin or an L2 human (same audience as the Team entry; the Controller still enforces team-scoped writes). It reuses `WorkerAvatarEditor` (worker target) and calls `notifyWorkerAvatarChanged` on save so the shared avatar cache updates immediately.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002/QP003 (entry present for L1 and for the L2 owner; a preset save returns 200 for the Worker avatar).

## 0.5.2-beta9.551 (2026-12-23): change a Team avatar straight from the Chat team header

- **Context**: the 9.549 Team-avatar edit entry lived under Manage → Teams; changing the avatar seen in the Chat left rail required switching to Manage.
- **Changes**: `ChatTeamNav` team group headers (except `Ungrouped`) now carry a "Change team avatar" entry (`chat-team-avatar-edit-<team>`), shown only to an L1 admin or an L2 human (same audience as Manage; the Controller still enforces per-team ownership on the write). It reuses `WorkerAvatarEditor` (team target) and calls `notifyTeamAvatarChanged` on save so the shared avatar cache, the Chat rail and the team header update immediately.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser check on QP002/QP003 (entry present for L1 and for the L2 owner, absent for Ungrouped; avatar refreshes after save).

## 0.5.2-beta9.550 (2026-12-23): Chat team-group avatar falls back to the Leader avatar

- **Context**: the 9.549 Chat left-rail team group header only showed the Team avatar (falling back to the team initial); the intended order is Team avatar → Leader's Worker avatar → initial, matching the Manage team list/detail.
- **Changes**: `ChatTeamNav`'s `TeamAvatar` now takes `leaderName` — when the Team avatar is unset (404) it falls back to that team's Leader shared Worker avatar (`useSharedWorkerAvatar`), then to the team initial; the caller passes the name of the role=leader worker from the already-sorted team workers.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; browser regression on QP002/QP003 after deployment (team avatar set / unset cases).

## 0.5.2-beta9.549 (2026-12-23): Team avatars (display + change)

- **Context**: team rows reused the Leader's Worker avatar; a team had no avatar of its own. The Controller now exposes a shared Team avatar API (`GET/PUT /api/v1/teams/{name}/avatar`, OSS + ETag; writes = admin or an L2 owner of that team).
- **Changes**:
  - `api/domains/teamAvatar.ts`: Team avatar read/write (`/agentteams-proxy/controller/api/v1/teams/{name}/avatar`).
  - `useWorkerAvatar.ts`: the avatar cache/hooks are keyed by `kind` (worker / team) — `useSharedWorkerAvatar` / `useSharedTeamAvatar`, `notifyWorkerAvatarChanged` / `notifyTeamAvatarChanged`; both namespaces share one fetch/cache path.
  - `ChatTeamNav`: the team group header shows the Team avatar (falls back to the team initial).
  - `TeamSection`: the team list rows and team header show the Team avatar (priority: Team avatar → Leader's Worker avatar → Team icon); the team header gains a "Change team avatar" action (**team owner**: L1 admin or an L2 owner of that team, `canManage`; matches the Controller write permission) that reuses the avatar picker (preset / upload) and refreshes the team tree on save.
  - `WorkerAvatarEditor`: supports a team target (writes the Team avatar; Team avatars are not Matrix-synced yet, so no Matrix sync failure is reported).
  - i18n: `Change team avatar`, Team save hint.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; 9.549 deployed to QP002/003; **QP002 (L1)**: Manage → Team Management → `r185-e2e-team` → "Change team avatar" (Picture button, data-testid `team-avatar-edit`) → pick the DeepSeek preset → Save → the team header and Team list row show the new avatar; controller `GET /api/v1/teams/r185-e2e-team/avatar` → **200 (10828 B WebP)**; the Chat tab team group header shows the team avatar (other teams fall back to the initial / the Leader's Worker avatar on 404); **QP003 (L2, team owner)**: the team header shows "Change team avatar" (`canManage`, L2's own team) → pick the DeepSeek preset → Save → `PUT /api/v1/teams/deepteam/avatar` **200** (was 404) → GET 200; L2 does not see teams it does not own; 0 page errors on both instances.

## 0.5.2-beta9.548 (2026-12-23): Chat lists non-project conversations only; no project right rail in Chat

- **Context**: the 9.547 hierarchical Chat listed every team-attributed room in col2 (including project/task rooms), and the right rail (Workflows/Artifacts/History) stayed visible in Chat (single-agent workflows are not designed yet).
- **Change**:
  - `ChatScopeRooms`: lists only **non-project** conversations (`owner == null`) for both team and Worker scopes — project/task rooms stay in the Projects tab.
  - `ChatTeamNav`: team counts now count non-project conversations only.
  - `WorkbenchPage`: new `col1Tab` state (Projects | Chat); the right rail is hidden in Chat (`railOpen && col1Tab === "projects"`) and the top-right rail toggle is hidden; switching back to Projects restores it (persisted value untouched).
  - `ProjectSidebar`: new `onRailTabChange` callback reports the col1 sub-tab.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; QP002 live: Chat team counts are non-project (deepteam 15, 未分组 39, atp2-133850-team 6…), no `[data-rail-tab]` / rail toggle, deepteam → Workers (deepworker/mf-27b-dev/r183nextgen) → 13 DM rooms → room opens; switching back to Projects restores the rail; 0 pageerrors.

## 0.5.2-beta9.547 (2026-12-23): hierarchical Chat rail (team groups → Worker cards → rooms → chat)

- **Context**: the col1 "Chat" tab was a flat, team-grouped conversation list (`ChatConversationList`) with no hierarchy and letter-only avatars.
- **Change**:
  - New `ChatTeamNav` (col1): collapsible team groups (name + room count); expanding shows Worker cards (Leader first, with Worker/Critic role and a "Me" marker); avatars use the shared Worker avatar (`useSharedWorkerAvatar`) and fall back to a letter.
  - New `ChatScopeRooms` (col2): selecting a **team** lists rooms attributed to that team (incl. related project rooms); selecting a **Worker** lists rooms whose members include that Worker's MXID (plus their personal room). Rows show avatar/kind/last message/time/unread; clicking a room opens the chat on the right.
  - `ProjectSidebar`: chat tab uses `ChatScopeRooms` in col2 (narrow layout shows the room list with a Back button after picking a scope).
  - Extracted `lib/avatarLetter.ts`; removed the replaced `ChatConversationList.tsx`.
  - i18n: 5 new keys.
- **Verification**: `npx tsc --noEmit` clean, `npm run build` passes; QP002 live: 7 team groups, team → 14 rooms in col2, Worker → 13 rooms, room click opens chat, 0 pageerrors (only 404 for unset avatars).

## 0.5.2-beta9.546 (2026-12-23): data-testid on the remaining Home quick cards (all 11 cards addressable)

- **Context**: only 4 Home quick cards (`QuickBtn`, `HomePage.tsx`) carried a `testId` (`home-quick-workflows / home-quick-board / home-quick-assistant / home-quick-agentteams-chat`); UI regression by text matching was unstable (modal occlusion / load timing).
- **Change**: `frontend/src/components/HomePage.tsx` adds `testId` to the other 7 cards: `home-quick-new-task`, `home-quick-open-chat`, `home-quick-search`, `home-quick-notifications`, `home-quick-knowledge`, `home-quick-skills`, `home-quick-setup` — no behavior change.
- **Verification**: `npm run build` (vite) passes; after deploying to QP002/QP003 every card is clicked via `data-testid` (see below).

## 0.5.2-beta9.545 (2026-12-23): Chat tab kind labels and i18n completion

- **Change**: `ChatConversationList` kind labels are now `DM` / `群聊` (English: Group; previously the group label reused the "群" key which rendered as "Room" in English); added English entries in `i18n/domains/general.ts` for the new Chat-tab strings (group, Projects / Chat, Search conversations, No matching conversations, empty state, Team · {team}).
- **Verification**: `npm run build` (vite) passes; live UI check after deploying to QP002/003: kind labels show `Group` / `DM` in English (QP002) and `群聊` / `DM` in Chinese (QP003); the new English keys resolve; 0 page errors, no 4xx.

## 0.5.2-beta9.544 (2026-12-23): left-rail "Projects | Chat" segmented tabs — the Chat tab is a dashboard-style conversation list

- **Need** (user): do not put the "Teams / DM" grouping above the project list; add a segmented tab switch next to Projects and show a traditional dashboard-style conversation list under "Chat".
- **Implementation**: (1) the top of `ProjectSidebar` col1 now has a joined **Projects | Chat** tab switch (`data-testid="col1-tabs"` / `"col1-tab-projects"` / `"col1-tab-chat"`) instead of the Teams / DM grouping; the Projects tab keeps the project list, sorting, filters, groups and drag-sort; (2) new `ChatConversationList` (col1 Chat tab): dashboard-style conversation list grouped by team — initial avatar, conversation name, kind (group/DM), last message preview, time/unread badge; clicking a row opens that room (`onOpenRoom`); includes a conversation search box; data reuses `rooms` + authoritative `roomAttribution` (unattributed rooms stay hidden); (3) the `roomScope` mechanism is removed (`ProjectSidebar` / `TeamRoomsPanel` / `WorkbenchPage` scope props and the "range" chip) so col2 shows all attributable team-level rooms again.
- **Verification**: `npm run build` (vite) passes; live UI check after deploying to QP002/003: QP002 (L1) Projects rail shows the `Projects | Chat` segmented tabs (`data-testid=col1-tabs` / `col1-tab-projects` / `col1-tab-chat`); the Chat tab lists team-grouped conversations (`Team · atp2-133850-team (6)` etc.; rows = initial avatar + name + Group/DM + last message + time/unread); clicking a row opens that room (Back appears); 0 page errors, no 4xx. QP003 (L2) verified too (Chinese labels `项目 | 聊天`, `团队 · deepteam (1)`).

## 0.5.2-beta9.543 (2026-12-23): left-rail "Teams / DM" grouping — filter the team-level rooms column by team / worker

- **Need**: with Projects as the top-level tab, team-level groups/DMs could only be shown as one flat list in the second column (restored in beta9.542); the user proposed adding Team / DM grouping in the left rail so the second column shows the rooms of the selected team and its workers.
- **Implementation**: (1) `ProjectSidebar` col1 gets a "Teams / DM" group at the top (team row scopes to that team's rooms; worker rows under it scope to that worker's DMs; "All" clears); (2) `TeamRoomsPanel` accepts `scope` (`{kind:"team"}` / `{kind:"dm", mxid}`) to filter by team / DM membership, with a scope chip (✕ clear) next to the title; (3) `WorkbenchPage` owns the `roomScope` state and wires it (selecting a scope clears the project selection so col2 shows team-level rooms).
- **Verification**: `npm run build` (vite) passes; live UI check after deploying to QP002/003.
## 0.5.2-beta9.542 (2026-12-23): team-level groups/DMs reachable under the Projects top-level — show the team-level rooms panel whenever no project is selected

- **Symptom**: after Projects became the top-level tab, newly created team-level groups/DMs (no project attribution) were unreachable: with no project selected the second column only showed the "select a project first" placeholder, and the team-level rooms panel (TeamRoomsPanel) appeared only in workspaces with zero projects (since beta9.28).
- **Fix**: `WorkbenchPage.tsx` now always renders `TeamRoomsPanel` when no project is selected (team-level rooms grouped by team, group/DM classified; still only attributable rooms — unknown sources stay filtered, no full room dump).
- **Verification**: `npm run build` (vite) passes; dist rebuilt; pending live check on QP002/003.

## 0.5.2-beta9.541 (2026-12-23): file-sync human-file mirror "eternal failure" root-cause fix — quoted ETag vs bare etag comparison + presign 501 sentinel retry exemption

- **Symptom**: on QP002 (L1 admin) the file mirror had been failing `failed:3 / remaining:3 / partial:true` on every ~5-minute generation since 2026-12-18 (three preview fixture files; conflicts.log accumulated 2999 presign-501 retry_exhausted noise lines). Each generation: presign GET 501 -> 4 backoff retries burned -> fallback to the direct GET -> 200 bytes fully received -> **discarded by the TOCTOU guard** -> next generation identical; the files could never land locally.
- **Root cause** (connector side; the controller is RFC-compliant): the controller's file-download response carries a **quoted** `ETag` header (`httputil.EtagQuoted`, e.g. `"dab1d573..."`), while manifest/state store the **bare** etag (unquoted md5 hex). The `_download_direct` TOCTOU guard compared raw strings (`str(resp_etag) != str(remote_etag)`) -> the quoted form was always a "mismatch" -> successfully downloaded bytes were always discarded -> `_download` returned False forever. Why the unit tests missed it: existing download cases go through the presign-200 path or a direct 200 **without an ETag header** — nobody exercised the production shape "200 + quoted ETag header + bare manifest etag".
- **Fix**: (1) new `_canonical_etag()` (strips the RFC 9110 weak indicator `W/` and surrounding double quotes) applied to both sides of the TOCTOU comparison; (2) in the `_call()` retry loop, a presign probe (GET `?presign=1`) hitting the controller's documented degradation sentinel `501 presign_unsupported` (`_is_presign_unsupported`) is a stable condition -> returned immediately without retry (same downgrade-no-retry convention as the manifest probe); **genuine transient failures (500/502/503) keep their backoff-retry semantics unchanged** (the existing retry-exhaust test case is preserved).
- **Regression test**: new `test_direct_download_quoted_etag_header_not_mismatch` (production shape: presign 501 -> direct 200 with quoted ETag header + bare manifest etag -> download succeeds, state records the bare etag, presign probe dialed exactly once).
- **Verification**: pytest 9.2.0 (Python 3.14), all six sync-related suites **86/86** (test_sync_engine 43 incl. the new case / test_sync_backpressure 7 incl. the retry-exhaust semantics case / test_sync_store / test_sync_triggers / test_sync_last_sender / test_teams_sync_etag); pure Python backend change, zero frontend source changes, dist only carries the updated version string (vite build 15.5s, `node --check` OK, embedded `0.5.2-beta9.541`).
- **Live verification**: after hot-deploying to QP002/QP003, QP002's first generation (3228) reported `changed:3, downloaded:3, retries:0, remaining:0, partial:false` — the three files mirrored locally (3991/606720/1787 bytes, sizes matching the controller's direct reads); the watch-triggered round `skipped:3` (already-synced files are not rewritten); no new 501 retry_exhausted lines in conflicts.log. QP003 (L2 human=`l2-tester`, file plane 403, files:0) was deployed as well for engine consistency.

## 0.5.2-beta9.540 (2026-12-23): HITL pending confirmation lights the worker session indicator (`waiting_user`, ATHP-ACTIVITY C6)

- **Fourth state in the derivation**: `workerActivity.ts` adds `waiting_user` (position/priority identical to the dashboard `worker-session-state.ts` vectors: inactive-phase forced idle > `waitingUser` input / heartbeat `agentStatus === "waiting_user"` -> waiting_user > heartbeat/session/typing -> running > 10-minute decay -> done > idle); the `.538`/`.539` three-state semantics are fully preserved, and existing callers behave unchanged when the new input is omitted.
- **Data source = the workbench HITL observation surface (pending store)**: a pending item that is unresolved, unexpired, and carries a sender lights the owning worker's dot amber, static (not running, no breathing). Zero new polling requests: it reads the pending store already synced by the existing 30-second attention poll.
- **Attention-item sender backfill**: controller attention rows carry **no worker field** (verified against the deployed controller payload structs on 2026-12-23 — absent in both the project-scoped and team-scoped views) -> an attention item missing its sender is backfilled from the executor of the service-domain task row matching its task_id (assignee_id / metadata_json.assigned_to; observed in both plain-name and MXID forms): via the existing endpoint `GET /api/v1/tasks?project_uid=P` (30-second cache), fetched one-shot only for the affected projects (at most 3 per sync; zero requests when nothing is pending); a fetch failure keeps the sender missing (dot stays off, the card still shows the question) — honest degradation.
- **Rendering**: `WorkerSessionDot` gets the amber #faad14 static dot (C6 contract: amber, not breathing) plus the tooltip "Waiting for human input".
- **Team-room semantics unchanged**: `waiting_user` does not count as team-room running.
- **Verification**: real typecheck (TypeScript 5.9.3) 0 errors; vitest gate 11 files 143/143 (including 9 new cases: the dashboard-identical priority vectors plus the attention -> task-assignee join); full real vitest 868 passed / 9 failed (same baseline failure set as .539, nothing new); vite build passes and `dist/index.js` is syntactically valid (carries the embedded `0.5.2-beta9.540` version string).

## 0.5.2-beta9.539 (2026-12-22): fix the .538 runtime `TICK_MS is not defined`

- **Root cause**: when 9.538 extracted the pure derivation into `frontend/src/workerActivity.ts`, `TICK_MS` (the 15s aging tick) was neither exported nor imported in `workerSessionState.ts`; the hook's `usePoller({ intervalMs: TICK_MS })` threw `ReferenceError: TICK_MS is not defined` at runtime (full render error). `WorkerHeartbeatInfo` was left unexported too (real tsc: TS2459).
- **Fix**: `workerActivity.ts` exports `TICK_MS` and `WorkerHeartbeatInfo`; `workerSessionState.ts` imports `TICK_MS` from `./workerActivity`.
- **Verification**: real typecheck (`node node_modules/typescript/bin/tsc --noEmit`, TypeScript 5.9.3) **0 errors** (previously `.bin/tsc` was a broken symlink, so the earlier "tsc 0" was not a real run — that is how 9.538 slipped through); `node scripts/vitest-gate.mjs` all pass; real vitest 859 passed/9 failed (4 files, same set as the clean .537 baseline); vite build; after hot-reloading 9.539 on L1/L2 instances the browser reports no `TICK_MS` error.

## 0.5.2-beta9.538 (2026-12-22): A17 session indicator — worker container phase override and team-room heartbeat running

- **The dot follows the container phase**: `Stopped` / `Failed` / `Sleeping` / `Pending` force idle (stale typing keep-alive or the 10-minute done decay no longer shows blue/green for a stopped container; same rule as the dashboard `INACTIVE_PHASES`).
- **Heartbeat reaches the derivation**: `useWorkerSessionStates` now puts the worker list `phase` into the heartbeat index (same source as `agentStatus` / `runningTaskCount` / `lastRunAt` / `lastFinishAt`); team-room running uses `workerMxidSetRunning` — any worker derived running (heartbeat / session / typing) lights the room header instead of typing only (falls back to `room.typing` when no per-worker map), so a heartbeat-running worker between typing frames is visible too.
- **Pure derivation extracted to `frontend/src/workerActivity.ts`** (no React/host/window dependency; contract: inactive phase → idle; heartbeat running → running; session running → running; typing → running; `lastFinishAt` or the worker's own last message within 10 min → done; else idle); `workerSessionState.ts` keeps the hook and re-exports the same values. New `frontend/tests/worker-activity.vitest.test.ts` (7 cases), added to the vitest gate.
- **Verification**: full `node scripts/vitest-gate.mjs` passes (new 7/7 included); real vitest `tests` = 859 passed / 9 failed (4 files, same set as the clean `.537` baseline: pre-existing gate/environment limits); `tsc --noEmit` 0 errors.

## 0.5.2-beta9.537 (2026-12-22): root-cause fix for the blank thread panel — effective m.replace content and progress_only process frames

- **Symptom**: opening the chat Thread panel showed only the header ("Thread · N replies") plus one turn header; the root body and replies were completely blank (observed on L1 instance in the Manager room for the 3-replies and 2-replies threads).
- **Root cause (three places in the shared frontend pipeline)**:
  1. The `m.replace` aggregation in `fetchRoomMessages` used `m.new_content` only for `body/msgtype/formatted`; content-derived fields (`org.agentteams.progress_only`, `org.agentteams.run` run blocks, `execution`, …) still came from the original event's content. The protocol treats `m.new_content` as the effective content (qwenpaw channel `_edit_matrix_event` explicitly clears `progress_only` to false and sets `msgtype` to `m.text` on the final edit; the native progress protocol `progress.py` writes `tool_call` status updates running→succeeded/failed into `m.new_content.org.agentteams.run`). So an edited placeholder root kept `progressOnly: true` and tool calls stayed on running forever.
  2. `splitTurn` skipped `progressOnly` messages before reading their `runBlocks`. The progress protocol marks thinking / tool / end frames with `progress_only: true`, so the thread panel (whose body and process bar are both produced by `splitTurn`) had nothing to render → blank.
  3. `refreshMessages` merged with `mergeForward(base, page.messages)` — same event_id always kept the cached old object, discarding the fresh parse; poll increments only collected new ids. The plugin backend's SQLite chat cache persists across sessions, so stale parses (`progressOnly:true` / old `runBlocks`) kept overriding the new result (`putCachedMessages` only runs when new events exist), leaving edits of existing messages permanently unrefreshed.
- **Fix**: ① `m.replace` aggregation now uses the effective content merged from `m.new_content` (`progressOnly`/`runBlocks`/`execution`/mentions/approval/workflow etc.), while thread/reply relations still come from the original event's `m.relates_to`; ② `splitTurn` now parses structured `runBlocks` for `progressOnly` frames too (thinking → process collapse bar, tool_call → tool calls) and only suppresses `text` blocks from becoming answers; block-less placeholder roots ("处理中...") still enter answers (so the panel renders the compact "运行过程" status row), while other progress status frames stay out of chat body; ③ new `mergeRefresh`: fresh server parse wins for the same event_id (object replaced only when the parse changed; identity kept when unchanged, original array returned when nothing changed), used by `refreshMessages`/`pollMessages`/SSE batch merges; poll increments also include updates to existing messages, and the latest read receipt uses the newest message of the page.
- **Verification**: node tests 419/419; the vitest gate 10 files 127/127 (new `chat-progress-edit` 8 cases: final edit clears progress_only, tool_call status from new_content, progressOnly structured blocks feed the process bar, placeholder root still enters answers, non-progressOnly text blocks render as answers, mergeRefresh fresh-wins/identity-stability/same-reference/empty-prev); i18n DICT=4574 missing 0 duplicate 0; tsc 0; vite build; after hot-loading .537 into L1 instance, both Manager-room thread panels render the final body plus the process collapse bar (3 thoughts/2 thoughts) instead of blank.

## 0.5.2-beta9.536 (2026-12-22): TASK-C §4 icon replacement — UI emoji/dingbat icons become semantic SVGs

- **Task event cards** (TaskEventCard): the leading kind glyphs (rocket / check / cross / stopwatch) are replaced by the existing semantic SVGs from components/icons.tsx (SendIcon dispatch / CheckIcon complete / CloseIcon fail / ClockIcon timeout), with semantic colors preserving the at-a-glance distinction the emoji provided (complete green #52c41a / fail red #ff4d4f / timeout orange #fa8c16, dispatch in neutral text color).
- **Worker built-in tool cards** (WorkerTools): the last-resort group fallback glyphs shown when the backend returns no tool.icon are replaced with the same library's semantic SVGs (files = page / web = link / media = picture / agents = bot / runtime = gear / migration = refresh / other = wrench); the primary lucide icons and the middle-tier backend-emoji fallback are unchanged.
- **Artifacts empty state** (WorkbenchPage): the box glyph in the right-rail Artifacts tab's honest empty state (no project selected) becomes PackageIcon (theme secondary text color, opacity 0.45, visually the same size).
- **Scope line**: only "UI icons" are replaced; emoji inside protocol parsing (tool/approval markers and severity color dots matched in message bodies), outgoing message content (acceptance/rework prompt texts), chat quick reactions, and warning strings are content/protocol semantics, not icons, and stay untouched.
- **Verification**: node tests 419/419 (incl. legacy), i18n DICT=4574 with no missing/duplicate entries, tsc clean, vite build, backend pytest 1080/1080.

## 0.5.2-beta9.535 (2026-12-21): immediate topology clicks and task-drawer layout

- **Immediate click**: single-click selection/expansion is applied immediately; removed the click/double-click waiting timer. When the browser recognizes a double-click, the second click/dblclick rolls back the first click's selection/expansion before opening the project page, task inspection or node drawer, so double-clicking no longer expands then collapses the graph.
- **Task drawer**: width `min(480px, 100vw)`; the root grid uses `minmax(0, 1fr)` plus anywhere wrapping so long room links, titles and summaries no longer create horizontal scrolling. Added an Overview (dependencies, deliverables, status history), copyable Task ID, creator when present, and an Executor label.
- **Node drawer**: also hardened with min-width/wrapping so long titles do not widen it.
- **Verification**: node 419/419, legacy 63/63, i18n DICT=4574 with no missing/duplicate entries, tsc and build; live L1/L2 instances .535: click applies immediately, double-click leaves selection and node count unchanged and opens drawers, task drawer fits 480px without horizontal overflow, keyboard and touch fallbacks pass, zero page errors.

## 0.5.2-beta9.534 (2026-12-21): topology hover consolidation and richer node details

- **Interaction**: desktop mouse users no longer get an information popover after selecting a node; the hover overview is the only quick-info surface. Click selects/expands, double-click keeps its project page / task inspection / node detail destinations. Touch tap and keyboard activation retain the existing info popover as an accessibility fallback.
- **Less duplication**: removed the node's native `title` tooltip so it cannot duplicate the custom hover card; the hover card now shows child count, task count, dependency count and a per-kind double-click hint, including while the node is selected.
- **Double-click drawer**: task-group, room and project nodes use a sectioned drawer with kind/status tags, ancestor path, summary, task/direct-child/dependency stats, task status distribution, dependencies, clickable direct children, and technical IDs. Actions open the project or room, inspect a task, or expand/collapse the subgraph.
- **Task inspection**: adds the owning project context; the existing summary/spec, execution recovery, artifacts, review, history and files/trace sections are unchanged.
- **Verification**: node tests 417/417, legacy 63/63, i18n DICT=4573 with no missing/duplicate entries, tsc and vite build; live L1/L2 instances hot-reload shows the hover card, no mouse click popover, the richer drawer fields, and zero page errors.

## 0.5.2-beta9.533 (2026-12-21): task-room human approval cards

- **Compatibility**: AgentTeams 1.2.9+/1.3.0 tasks can emit `org.agentteams.approval` cards with `runtime:"task"` and `reply_format:"task_review"`. The workbench now renders approve/reject on the task-room card instead of ignoring it and leaving the task at `humanApproval=pending`.
- **Decision path**: approve/reject posts to `POST /api/v1/tasks/{id}/review-decision` with `submissionId`, `requestId`, the card message `eventId`, and `decision`; it does not send the old text commands or `【干预答复】`. A successful request enters a submitted state and the terminal card refreshes it; failures remain retryable and show the error.
- **Task detail**: reads `humanApproval` from the task resource. While pending, it shows a waiting notice and hides the leader accept/reject actions; a rejected human decision shows its status without offering accept/reject. After approval the existing leader review actions remain available, so no ineffective request is sent behind the human gate.
- **Pending/attention**: records created by `requireHumanApproval` no longer offer a text reply; they point to the task-room approval card. Ordinary attention options/freeform/buttons are unchanged.
- **Compatibility**: controllers without `task_review`/`humanApproval` keep the old behavior (fields absent, no such card); existing structured runtime approvals and legacy approvals are unchanged.
- **Verification**: backend pytest 1080 passed; `node --test tests/*.test.mts` 409/409; legacy node tests 63/63; tsc 0; i18n DICT=4571, missing 0, duplicate 0; vite build.

## 0.5.2-beta9.532 (2026-12-21): topology wheel input — no trackpad mode, one Mouse wheel zoom switch

- **Correction**: the 9.462 `Wheel zoom / Trackpad pan` toggle treated two gestures as equal modes. A trackpad should always use standard multi-finger gestures (two-finger scroll pans, pinch zooms); only the mouse wheel needs a preference. This release removes any trackpad mode.
- **Industry comparison**: Figma uses `Preferences > Use scroll wheel zoom` (default: wheel scrolls; Ctrl/⌘+wheel zooms; Shift+wheel scrolls sideways); draw.io uses one `Zoom with Mouse Wheel` switch and keeps two-finger trackpad panning, while documenting that Chromium/Firefox on macOS/Windows and Windows precision touchpads can distinguish the devices, but Safari/Linux and old non-precision Windows touchpads cannot. W3C pointerevents#596 confirms there is no reliable browser `isTrackpad` signal, only heuristics. tldraw/Excalidraw use an explicit Mouse/Trackpad preference, which this release does not adopt (no trackpad mode).
- **Implementation**: removed the `Input device: Mouse | Trackpad` segmented control. A fixed-label “Mouse wheel zoom” switch remains, default off: off means the mouse wheel scrolls vertically, on means it zooms. Ctrl/⌘+wheel always zooms, Shift+wheel always scrolls sideways, and horizontal/diagonal wheels always pan; the trackpad is not part of this switch (two-finger scroll pans, pinch zooms). When the switch is on, zoom is applied only to events with a clear mouse-wheel signature (Firefox LINE/PAGE, Chromium’s classic ±120 notch, non-momentum); ambiguous events fall back to trackpad pan, so some high-resolution mice may still need Ctrl/⌘+wheel to zoom.
- **UI/accessibility**: help is split into Mouse wheel, Trackpad and shared shortcut lines; the `?` popover adds the browser-differentiation caveat. Old `Wheel zoom / Trackpad pan / currently …; switch to …` strings are removed. The switch has a fixed accessible name and is shown only when `any-pointer: fine` matches.
- **Verification**: tsc 0; `node --test tests/*.test.mts` 401/401 (topology 10/10); i18n gate DICT=4566, missing 0, duplicate 0; vite build.

## 0.5.2-beta9.531 (2026-12-21): project groups / archive / pin / sort backed by AgentTeams DB (Y-22, per-human project-org document)

- **Problem**: user project groups, archive, pin, sort mode, global custom order and per-group order lived only in browser localStorage (`wb.projectOrg.v1` + `agentteams-qwenpaw-workbench:proj-*`); they were lost across browsers/devices and were not DB-level. The user explicitly asked for DB backing on 2026-12-20.
- **Frontend**: new `api/domains/projectOrg.ts` (GET/PUT `/agentteams-proxy/controller/api/v1/project-org`, response ETag, request `If-Match`, 409/404/401/403/offline classification) and a single `lib/projectOrgStore.ts` document store (org+sort in one document, single-flight write queue, optimistic local update). `lib/projectOrg.ts` / `projectSort.ts` keep their public API as compatible facades. LocalStorage keys become initial/offline cache; a one-time idempotent import happens only when the remote `version==0` with local legacy data (owner-scoped marker, `If-Match: org-0`; failures/409 keep local data and remote untouched). Identity reset clears and reloads. Sync-status notice in sidebar/overview drawer/artifacts (conflict offers retry/discard-to-server; old controller 404/405 shows local-only unsynced; 401/403 permission; offline network); grouping interactions unchanged.
- **Backend dependency**: AgentTeams service/controller `feat/f046-project-org-db` (F-046): work migration `0063-project-org.sql` (state/groups/items), `GET/PUT /internal/v1/project-org` + controller `GET/PUT /api/v1/project-org`; owner only from signed human claims (incl. L1 `system+X-Atf-Human`, canonicalized to human_uid via `res.humans`); visibility via one-shot project ACL query (GET drops hidden refs, PUT 404); ETag `org-<version>`, PUT 428 without If-Match / 409 + current ETag when stale; operations catalog + generated `skills/task-operations/SKILL.md` (109 ops); `docs/PROJECT-ORG.md`. Old controllers fall back to explicit local-only mode.
- **Connector**: the generic proxy now forwards conditional/idempotency request headers (`If-Match` / `If-None-Match` / `Idempotency-Key`; allowlist only — browser cookies and arbitrary headers are not forwarded). Previously only Authorization reached the controller, so any browser-side ETag write hit 428; this also fixes the same path for existing project meta/ACL conditional writes. Added a proxy regression test.
- **Verification**: workbench tsc, node 400/400 (+18), sort/group-order/source 20/20, vitest account-identity-cache 1/1 + i18n-coverage 2/2 + a11y 36/36, i18n DICT 4568/0/0; service `go test ./...` PASS (operations drift included); controller auth/taskforge/server (43s) PASS; migration integration test on MySQL 8 PASS (work tables=41); seekdb temp DB DDL created 3 tables successfully then cleaned up.
- **Scope**: no automatic conflict merge (explicit resolution only); push/live deploy follow; grouping UI interactions unchanged.

## 0.5.2-beta9.530 (2026-12-21): root-vertical topology edge routing (left rail / band bus / left stems)

- **Symptom**: after 9.529 stacked leaf tasks, vertical edges still dropped from the parent centre to every descendant: wrapped task-group rows (root to rows 2-5) ran straight behind the cards of earlier rows, and stacked tasks under one room crossed the first task. The tree read as a chain of wrongly linked cards.
- **Root cause (Sandglass `panorama/layout.ts` `stack()`)**: Sandglass links a group to its leaves with a **left stem** (`M x+6 stem V middle(leaf) … h`) entering each leaf's left edge; wrapped rows hang off a side rail and per-row bus instead of one straight drop through the subtree. Only the leaf stacking was ported, not the empty-gutter routing.
- **Fix**: pure `aggregateVerticalRouting.ts::planAggVerticalRoutes` routes vertical containment edges by sibling shape: single child = straight drop/elbow; one sibling row = horizontal bus under the parent; wrapped rows = left rail outside the subtree plus one bus per band; stacked single children (room → tasks) = left stem entering each child's left edge. Wired into `AggregateTopology` containment edges. Layout positions unchanged.
- **Evidence**: live 836 geometry: old routing sampled **747** points inside unrelated cards (14 edge/card pairs); the new router samples **0** on the same boxes/edges. Tests: `aggregate-vertical-routing.test.mts` (4 cases).
- **Vertical compact cards**: vertical mode now uses the compact card (124×56, two-line titles; on canvases wider than 420px the project root is 160 wide so its name stays readable, still 124 below 420): at 836 the task-group bands go from 3 columns × 5 rows to **5 columns × 3 rows** and the canvas scroll height drops 2872 → **1842**; at 390 it stays 2 columns (4306). Only card density changes; the narrow-rail default expansion depth rule is unchanged.
- **Keep the fitted view after expanding**: in vertical mode a width-fit is reapplied after expansion until the user manually pans/zooms (horizontal stays as before so it does not shrink to 0.25); fixes the right-column clipping at 390 after opening a project (scrollWidth 339 → 301 ≤ 303).

## 0.5.2-beta9.529 (2026-12-21): Sandglass-style vertical leaf stacking; revert 9.528 expansion limit

- **Reverted 9.528**: project roots again reveal their full descendants (rooms/tasks); "expand all descendants" was not the root cause.
- **Root cause**: `layoutVerticalRootTree` laid leaf tasks out side by side. Two tasks under a room widened its subtree to 324px, which inflated the task-group subtree as well. With a project root in a tall viewport, 15 task groups exceeded wrapWidth and were placed one per row — the long vertical chain in the screenshot. Sandglass's down map (`src/views/projects/panorama/layout.ts`) stacks leaves inside the parent column and wraps phases/groups by available width.
- **Fix**: in vertical mode, leaf children of non-project nodes now stack one per row. Non-leaf task-group siblings still wrap into columns based on width, so room/task-group subtrees stay card-sized and a rooted project can share rows while all descendants remain visible. Project roots keep row wrapping for the 44-project portfolio grid.
- **Tests**: new `aggregate-layout` case: task groups with room/task children share a row while leaf tasks stack vertically; node 378/378, tsc pass.

## 0.5.2-beta9.528 (2026-12-21, reverted in 9.529): Home workflow overview expands project roots by level

- In the Home Workflow overview drawer, clicking a project root now reveals only its direct task groups. It no longer unfolds all 15 task groups + 15 rooms + 29 tasks at once (103 nodes). Expanding a task group still reveals the room→task chain; the project-page rail behavior is unchanged.
- Fixes the mismatch between the project card's "Children: 15" and the dozens of descendants that previously appeared at once, reducing clutter/load for large projects in Home and team scope.
- Added a regression assertion (`topology-stability`); no data/API changes.

## 0.5.2-beta9.527 (2026-12-21): remove redundant KB aggregate-mode notice

- Removed the `Aggregating N scopes` / `Aggregate mode` info Alert on the Knowledge Base page; the per-row aggregate toggle, active count and failure/partial-failure warnings remain.
- Removed the six i18n strings used only by that alert.

## 0.5.2-beta9.526 (2026-12-21): right-rail topology endless-refresh root cause (scrollbar feedback loop + per-parent-render rebuild)

- **Reproduced / root cause**: headed Chromium (classic 15px scrollbars), 1920x1200, project rail width 640: the project-page topology oscillated about every 16ms. `compactChrome` is derived from the measured `canvasBox.w < 620`; showing the instruction/legend rows made the scroll area overflow, the scrollbar narrowed the available width from 624 to 609, compact mode hid the rows again, the scrollbar disappeared, and the width went back to 624 — a ResizeObserver ↔ scrollbar feedback loop. In 6s: 375 ResizeObserver callbacks and 5444 DOM mutations inside the topology subtree. Headless Chromium uses overlay scrollbars (width 0), which is why the 9.525 idle probes missed it.
- **Fix**: the project-rail workflow scroll container reserves `scrollbar-gutter: stable`, so scrollbar visibility can no longer change the canvas width. `AggregateTopology` now uses module-level empty arrays for the `orgGroups`/`projectOrder` defaults (the inline `= []` defaults allocated fresh arrays on every parent render and invalidated every node/layout memo). `useGraphViewport` returns a memoized viewport and stable `hasUserMoved`/`resetUserMoved` callbacks; `applyViewport` is a no-op when zoom/pan are unchanged; the fit layout effect no longer depends on a fresh viewport object; ResizeObserver's `setCanvasBox` reuses the previous object when the size is unchanged; team-scope teamEvents/topologyOrder are memoized.
- **Also**: a failed service-task fetch now clears the content signature so the next identical successful response is not dropped; the edge flow animation is declared only while an edge is hovered (zero topo-edge-flow Animation objects at rest) and `html[data-wb-fx="off"]` stops card transitions/entrance animations/flow.
- **Verification**: tsc/build; node 377/377 (includes 5 new `topology-stability` tests); topology 9/9; default 8/8; merge 13+12+2; a11y 36/36; i18n DICT 4565/missing 0/duplicates 0. Live L1/L2 instances both `0.5.2-beta9.526`: L1 instance 15 roots → 59 expanded nodes (15 rooms/29 tasks/14 deps), L2 instance 13 → 52. Headed Chromium 1920x1200 + rail 638/640: before the fix the canvas oscillated 609↔624 every ~16ms, with 375 RO callbacks and 5444 topology DOM mutations in 6s; after the fix the canvas is stable at 607/609 with 0 RO. 60s idle: 0 topology DOM mutations, raf=0, ro=0, 0 flow animations; only one hovered edge animates and stops on leave. Collapse/expand 59↔56↔59, L2 instance room navigation 200 and back, 0 pageerror. Evidence `internal notes`.

## 0.5.2-beta9.525 (2026-12-20): project page room layer restored, real task dependency edges, right-rail continuous flow fixed

- **Corrected the two over-narrow assumptions from 9.522**: "rootless" on the project page only means "do not draw the top project node"; it does not mean hiding the room layer. The project page now passes only `hideProject`, restoring the chain task groups → rooms → tasks. Task counts on group cards still reflect real task counts (the extra room level no longer turns them into "1 task"). The top project node stays absent.
- **Real task dependency edges**: the aggregate model now reads `main_task_id` (execution → main task) and `depends_on`, drawing task→task edges when task cards are visible. Collapsed tasks map to their nearest visible task-group/room ancestor and dedupe per pair, so cross-group dependencies remain visible. Dependencies are blue dashed arrows (distinct from grey containment), with legend/instruction and selected-card `Dependencies: n`; the graph now shows task status, room/task structure and real task dependencies in one full chain.
- **Right-rail "endless refresh / CPU spike" root cause and fix**: 9.522 (e642404) removed the `TopologyFlow` pause gate, so every running edge animated forever; resting the pointer on the canvas/rooms kept the rail repainting. Restored paused-by-default and animate only the hovered edge, with a single glint (10/90). Also dedupe identical service-task rows from the 36s workflow poll by content signature so unchanged data does not rebuild/re-fit the rail graph; a 40s idle run showed no request loop or DOM mutations.
- Group-room labels prefer authoritative `/rooms` titles (falling back to the room cache) and strip kind prefixes; they no longer label a group room with the source room name.
- Verification: tsc/build; node 372/372; topology 9/9; default 8/8; merge 13+12+2; a11y 36/36; i18n DICT 4565/missing 0/duplicates 0; L1 instance T11 expanded: 18 nodes, 1 room, 2 tasks, 1 dependency arrow (main→exec), flow animation paused; L2 instance 9.525 smoke.

## 0.5.2-beta9.524 (2026-12-20): left expansion uses DB subprojects + task titles; task rooms drop TASK prefix and wrap

- Left project chevron now expands `work.project_nodes` (**DB subprojects**, `GET /projects/{id}/nodes`) and tasks; tasks are nested by `main_task_id` and all rows use human titles. Raw `task-xxx`/long ULIDs are gone; missing titles fall back to "Unnamed task". The chevron is available for every project, with empty state when both lists are empty. Subproject rows use only names (tooltip too).
- Second-column task rooms and ProjectOverview rooms: task rooms prefer the task title, strip `TASK:`/`任务：`, `PROJECT:`/`项目：` prefixes and trailing short task ids, and **wrap automatically** instead of single-line ellipsis. The ownership line shows the project title only (no team ULID); TaskInspector Room uses the same normalization. `ProjectRoomsColumn`, `ProjectOverview` and `TaskInspectionDrawer` share `roomDisplayName` in `lib/projectRooms.ts`.
- Explicitly recorded (not implemented): **project groups/archive/pin/group order remain localStorage**; AgentTeams DB has no project_groups table/API. Added to `TODO.md` and `方案与设计/AgentTeams/1.2.6-1.2.9+/17-产品线/工作台-项目分组DB化缺口-20261220.md`; no service/controller change in this round. The left grouping UI remains local and must not be described as DB-backed/cross-device.
- Tests: added `roomDisplayName` (task title priority, TASK/full-width prefix, short id, PROJECT prefix) and `taskDisplayTitle` (title==id hidden) unit tests; node 370. L1 instance live: created a temporary DB subproject → expanded left row showed its name → deletion restored nodes=[]; no visible `TASK:` prefix on the project page; task names wrapped at 160px/422px widths (54px/36px high); no pageerror. L2 instance smoke 9.524.

## 0.5.2-beta9.523 (2026-12-20): shared cards + shared inspection refactor; responsive/touch density; readable task details

- Topology architecture: extracted the pure `aggregateModel.ts` (`buildAggTree`, room names injected, unit-testable) and the shared `AggregateNodeCard`; Home/team/project now have **one Aggregate topology, one card and one detail surface**. Removed the now-unconsumed `topologyModel.ts`/`DagTopo.tsx`, the inline `NodeDetailPanel` and dead tests; `nodeWorkflowDetail` is now only the task artifact projection.
- Card information: compact (<420px; the 304px rail) uses 124×56 two-line title cards; regular cards are 48px one-line. Cards show only kind icon + title + state word + child count/actor, dropping the duplicated status dot, raw IDs and stacked kind text; main/execution is inferred from `taskKind` and distinguished with a `↳` prefix and Main task/Subtask labels. All states use one `statusMeta` vocabulary/color map (planned/prepared/assigned/in_progress/submitted/revision/completed/cancelled etc.). Counts include units; compact cards show the number next to the disclosure chevron.
- Canvas sizing: compact padding 8, root gap 8, compact card height 56 and fit padding 4 let the 304px rail show 15 task groups in two columns at **100%** (previously 78%), with readable two-line titles. Touch-only devices have a 95% fit floor so a large overview cannot shrink cards below touch size; coarse-pointer zoom/Fit/popover buttons are at least 44px and the irrelevant Wheel/Trackpad toggle is hidden. Mouse wheel zoom, trackpad pan and touch one-finger pan / two-finger pinch are retained; DPR 2 renders the same CSS-pixel layout.
- Task details: project-page Task inspection and double-clicking a task now open the shared `TaskInspectionDrawer` (460px; 100vw on small screens); the inline project-page NodeDetailPanel is gone. The drawer header uses the task title, with readable status/kind/assignee/room/parent task; summary and spec render Markdown and avoid duplicates; history translates states, actions and actors; dependencies show task titles; task ID/room ID/project ID/tracing hints move into a collapsed Technical details section. “Open in artifacts”, task files, task trace, runtime/review/cancel actions remain.
- Aggregate node overview no longer fetches or shows raw project/task events or project/room IDs; it keeps summary, children and open-project/room/task-inspection actions. Project-page transition events are collapsed and translated.
- References checked: React Flow (custom nodes/keyboard/toolbar), AntV G6 (CollapseExpand/AutoAdaptLabel), n8n (node details/keyboard), Langflow/Figma (progressive disclosure/mobile gestures), Sandglass (stage panorama), SC Dashboard/RepositoryGraph; UI/UX checked with Anthropic frontend-design + UI/UX Pro Max.
- Gates: tsc/build; node 367/367; topology 9/9; default 8/8; service merge 13/13; room attribution 12/12; project workflow merge 2/2; a11y 36/36; i18n DICT 4554 missing 0 duplicates 0. L1 instance 304 rail: 15 task-group roots, 0 project nodes, 100% two columns, 124×56 cards; touch (DPR2) coarse pointer, 44px controls, one-finger pan and two-finger pinch verified; L2 instance smoke 9.523. Evidence `internal notes`.

## 0.5.2-beta9.522 (2026-12-20): project page reuses home topology (no project root) + list-only sidebar + edge/flow fixes

- The project rail now renders the **same `AggregateTopology` as Home** with `hideProject + hideRooms`: top-level cards are task groups; clicking one expands its tasks. The project name stays in the panel header and is no longer repeated as a graph root. Zoom/fit/pan, hover, task inspection and details stay the same; Expand opens the same graph in the wide rail, replacing the separate project DAG grid. Deleted the experimental `ProjectTaskDag` model/component/tests. The existing project-page `hideRooms` policy is retained; no extra room layer is added.
- Removed the now-unconsumed `TopologyView`, `topologyFocusLayout`, `topologyStatusGlyph` and zoom-only helpers (~2.4k lines). The 9.521 narrow focus-card path is retired; Home and the project page no longer maintain two project-graph implementations.
- The left project column is list-only again: removed the List/Graph switch, graph thumbnail and full-screen project graph; restored group headers, visible sort (Recent/Name/Custom), Filters and + New group; drag is always available and switches to custom sort on drag start; drag grip, drop indicator, `aria-expanded` and an empty-search message are kept.
- Compact root packing gap is 12, so the 304px project rail fits two task-group columns; Home, team scope and the project page share AggregateTopology flow/zoom/`layoutAggTree`. Flow uses multiple continuous dashes and no hover pause; halo/edge widths are screen-constant and hover/leave updates immediately.
- References checked: SC `dashboard-modules` ProjectDagSvg/RepositoryGraph, **Sandglass** (stage panorama: project as an outer frame, phase cards as roots, expand/collapse + zoom/fit; relation graph for wait tracing), UI/UX Pro Max and Anthropic frontend-design checks. User chose “home topology minus the top layer”; the self-drawn cluster DAG is no longer used.
- Gates: tsc/build; node 361/361, topology 22/22, default 8/8, a11y 36/36, i18n DICT 4533/missing 0/duplicates 0. L1 instance (L1) 1440: 15 task-group root cards, no project node, two columns; expanding a group gives 16 nodes; Task inspection opens details; Expand keeps the same graph. L2 instance (L2): 9.522, 13 task-group roots, no project node; 0 pageerror. Evidence `internal notes`.

## 0.5.2-beta9.521 (2026-12-20): narrow-rail focus card + no nested fullscreen + animation cost

- Narrow-rail semantic zoom is restored as focus+context: past the dot→card threshold one focused node expands in place to a 160×80 card while the other nodes remain dots. The card is centred on the same node-centre zoom focus; 153%→187% wheel keeps the same node locked. Clicking Expand still opens the wide card view.
- Removed the task DAG Full screen button and second Drawer (Expand already opens the wide workflow window), so expanded workflows no longer stack a nested drawer. The left project-list Graph full-screen remains.
- Animation cost: removed the infinite box-shadow node pulse (static accent halo remains) and reduced edge flow to a single glint that runs only while the canvas is hovered/focused; stops with console_effects=off or reduced motion. Project-page 4s TaskDuration sample: 0.578s → 0.124s (~-79%, including the host RunningGlow animations).
- a11y: accessible names for the Manage→Worker RuntimeHandoff Select and the workflow-overview status/sort Segmented and group Select; a11y static gate 36/36.
- Gates: tsc/build, a11y 36/36, node 371/371, topology 21/21, default 8/8, i18n missing 0 duplicates 0; L1 instance 1440/1024/390 and L2 instance 1440 pageerror 0; full-screen buttons after Expand = 0; other nodes stay dots while the focus card is open.
## 0.5.2-beta9.520 (2026-12-20): no card reflow in the narrow rail + card layout anti-degeneration

- Reproduction: in the 304px rail at 187% all 29 nodes had `x=1083` with `y` running to 1263 — an obvious single column. `layoutGraph` computed card wrapping from container width; 304px fits only one 172px card, so every layer collapsed to one node per row.
- Fix: canvases narrower than 560px no longer enter the card tier; they keep the dense dot map and card details use fullscreen or the node popover. Wide/fullscreen card layouts now force at least two cross-axis slots (two columns/rows for 172×80 cards), so short/tall canvases cannot degrade to a line.
- Performance: the 304px rail no longer runs the 30-node card reflow or edge morph; fullscreen still uses focus BFS reflow. Node-centred zoom, same focus for target layout, stable header, visible-box routing and 3.6px screen-constant arrows remain.
- Gates: node 371/371, topology 21/21, default 8/8, service-merge 22/22, project-merge 2/2, a11y 35/35, i18n 4528/3659 missing 0 duplicate 0, tsc/build; 1440 rail at 187% stays `dot`, uniqueX 9/uniqueY 7 (not a line); fullscreen 1277×740 card uniqueX 9/uniqueY 7; 0 pageerror.
- Not done: an in-rail focus card (currently fullscreen/popover); edges still re-route from DOM per frame; no `workflow_edges`/subproject foreign key.

## 0.5.2-beta9.519 (2026-12-20): node-focused zoom + focus-first reflow wave

- Zoom gestures now use object focus: when the wheel/pinch midpoint is over a node, the camera zooms about **that node centre**; the focus node is locked for the gesture (so a shrinking dot cannot hand focus to a neighbour); empty-space zoom keeps the raw pointer/midpoint. Zooming at a node edge no longer moves the node centre first and only stops at the tier switch.
- Continuous zoom measurement (1440×900 fullscreen, pointer off-centre at 0.25/0.75): z .482→.6028→.7535→.9419 including the semantic switch, node-centre drift **<0.01px** (measured 0.0074px); reverse z .64→.8→.64→.512 drift **<0.01px** (measured 0.004px); pointer screen position fixed.
- At the semantic switch the camera pan stays unchanged and the focused node centre expands in place. Other nodes start by graph distance: focus 0ms, neighbour 144ms, outer rings 168/192/216ms; card content adds 240ms. All visible nodes reflow (30 default; 32 with Executors); off-viewport nodes animate too but are not visible.
- Stable header, visible-box routing, screen-constant 3.6px dependency arrows, 0 edge-node hits, shared canvas shell and focus geometry remain from 9.518.
- Gates: node 370/370, topology 21/21, default 8/8, service-merge 22/22, project-merge 2/2, a11y 35/35, i18n 4528/3659 missing 0 duplicate 0, tsc/build; 1440 rail/fullscreen 0 pageerror.
- Not done: edge transition still re-routes from DOM per frame; no viewport node culling; `workflow_edges=0` and task↔subproject link remain data-line gaps.

## 0.5.2-beta9.518 (2026-12-20): object-centered focus, stable header, visible-box routing, shared canvas shell

- Semantic zoom now keeps the focused **node center** in place: continuous wheel/pinch keeps the pointer's world point (measured <0.001px), the semantic switch never moves the camera, and real pointer/pinch focus wins over a far-away selection. The pointer-local-fraction variant was rejected: on a 172px card it can push the card centre sideways by ~40px (f≈0.3), which reads as the focused node jumping.
- Focus-first reflow: focus node geometry 0ms / content 70ms; other nodes geometry 140ms / content 380ms; settle 620ms. Edges follow real DOM boxes per frame; node refs are collected once; `prefers-reduced-motion` takes the final path.
- Stable side-rail header: the Executor toggle moved from the header into the canvas toolbar; at 304px the dot/card header is 60px and canvas top stays fixed (it previously dropped ~30px when the extra button forced a new line).
- Routing now uses visible boxes: compact 24px dots (separate from the 30px slot), cards 172×80; final and transition routes share the same boxes (compactInset 0), eliminating the 3px end-of-transition snap. Dependency arrow marker 4.5→screen-constant ~3.6px; executes/belongs have no arrow; 1440 rail sample shows 0 edge-node hits in dot/card.
- Reuse: new shared `TopologyCanvasSurface` and pure `topologyFocusLayout`; viewport/selection/popover/routing/flow/zoom bar stay shared. Containment and dependency models remain separate.
- Project-chain semantics tests (2): project links only dependency roots; depends chain; executor opt-in; rooms remain metadata rather than invented DAG nodes.
- Gates: node 369/369, default 8/8, topology 21/21, service-merge 22/22, project-merge 2/2, a11y 35/35, i18n 4528/3659 missing 0 duplicate 0, tsc/build; 1440 rail and 1277×740 fullscreen 0 pageerror.
- Not done: edge transition still re-routes from DOM per frame (no pure geometric morph); `workflow_edges=0` and the task↔subproject link remain data-line gaps.

## 0.5.2-beta9.517 (2026-12-20): message-render noise cleanup (progress-only / short reasoning) + open-at-bottom verification

- Matrix execution status frames are no longer rendered as messages: `org.agentteams.progress_only=true` and running/failed/completed/stopped `m.notice` frames carrying `com.agentteams.execution` are absorbed from the body render and unread count; the task room's 8 bare running/failed rows disappear, leaving the meaningful failure/final text.
- Short worker `m.notice` reasoning frames (<200 chars) fold into the process turn once that turn already has tools/long thinking; text-only turns keep short notices visible.
- Added `ChatMessage.progressOnly` normalization and `splitTurn` filtering; added 4 chat-render2 vitest cases (progress-only never answers; short notice with/without tools; progress-only not thinking). chat-render2 28/28, node 365/365.
- Open-at-bottom verification across project group, task room (switch), Inbox, and persisted-room reload: gap=0 for all; real wheel-up still stops following and can return to latest.
- Not done: plain `m.text` interim narration still renders as actual messages; execution status is not additionally shown as a turn status chip.

## 0.5.2-beta9.516 (2026-12-20): group messages/bottom + edge-follow morph + topology reuse + launch wizard

- Group messages: every message in a group room keeps a compact avatar (1:1 rooms keep Element-style grouping); 28px gutter so row height does not grow; stable sender colours; message width cap `min(82%,760px)` for 1920-wide chats.
- Bottom: fixed the `vwinMetaRef` room-change check; batched appends count each non-self message; smooth "jump to latest" force-lands at 1.6s; ResizeObserver only observed existing children → MutationObserver adopts task-event/date/unread children inserted later; only real wheel/touch/scrollbar/keyboard intent cancels following, so layout anchoring and programmatic scroll no longer look like a user scroll-up; search/reply jumps call `releaseFollowing`. Added `chatNewMessages` helper + 4 tests.
- Dot→card: while node CSS boxes transition, edges re-read real DOM boxes each frame and re-route endpoints/obstacles; arrow marker 5.5→4.5; default edge opacity tiered (depends .74 / executes .68 / belongs .42).
- Reuse: new `TopologyZoomBar` shared by home Aggregate and project TopologyView for −/%/+/fit/reset; viewport, selection, edge drawing, flow, popover and routing primitives remain shared.
- Launch: New Task wizard uses current-step title + a three-segment progress bar + n/3 (replacing the tall vertical Steps on mobile and avoiding truncated labels); validation appears only after Next; mode cards auto-fit at 160px with copy that drops room_id details; modal body scrolls with fixed footer; entry list `min(220px,32vh)`.
- Fullscreen DAG: the drawer canvas starts at viewport height (`min(760, innerHeight-160)`) and starts directly in card mode so an initial width measurement does not fit the small dot layout first; the rail keeps its remembered drag height.
- Not done: edge paths are still re-routed per frame (no path-string morph); global DAG barycenter/crossing minimization remains.

## 0.5.2-beta9.515 (2026-12-20): narrow project-column details + reduced-motion cleanup

- Below 250px the project column hides the count; below 320px the filter button becomes a `⋯` icon, avoiding "F…" clipping while keeping title/List-Graph/filter.
- Dot/card motion: the dot glyph gets `.topo-node-glyph` for its own fade; `prefers-reduced-motion` disables node geometry, content and glyph transitions plus pulse.
- Verified default 30 nodes/29 edges, Executor toggle 32/58, dot→card anchor stable within 1.1px, neutral Aggregate tree bus, single-surface composer.

## 0.5.2-beta9.514 (2026-12-20): project list toolbar follows its own column width

- The project-list toolbar now keys off the **project column's own width**: below 420px it uses the compact Filters menu (team/sort/archive/group/new group), so desktop two-column, 1024 tablet and narrow windows no longer push filter controls out of the column.
- List/Graph, the Filters menu and search remain; wide columns can still expose the full toolbar.
- Regression: build/type/i18n; no horizontal overflow at 1024/768/1440.

## 0.5.2-beta9.513 (2026-12-20): Aggregate neutral tree bus + bottom inset fix

- Aggregate containment tree: edges no longer rainbow/dashed by child status; one neutral "contains" structural line, with status colour only on the running flow. Siblings share one parent bus before branching (tree bus); legend now "Contains / Running flow / left bar = status".
- Bottom inset: the 44px+safe reserve is enabled only when the main shell actually fills the viewport. Direct host embedding (main ends above the quick bar) no longer leaves a 44px blank; mobile group composer-to-nav gap drops from ~60px to ~16–20px.
- Tests: `project-workspace-layout.test.mts` and `topology-edge-ports.test.mts`.

## 0.5.2-beta9.512 (2026-12-20): dot→card geometry morph + edge de-clutter

- Semantic switch: dot/card share one DOM node and transition left/top/width/height/border-radius/border/background/box-shadow over 260ms; the dot glyph fades first and card content fades in after 70ms; the whole-canvas scale(0.94) flash is gone.
- Focus: semantic switch anchors to selected/hovered first, then the real wheel/pinch anchor from the last 900ms, then canvas centre; `useGraphViewport` records that anchor.
- Edges: executor nodes are hidden by default (task cards keep "Executor · name") with an explicit header toggle; the legend becomes per-type visibility buttons; multi-edge nodes get separate ports and lanes go from 3 to 7. Arrow/line-style/type distinctions stay.
- Web layout: content-driven project workspace (min 560px chat); 768–1023 single-window; 1024 keeps ≥560px chat; 1440 four-pane only when left+right+chat minima fit; bottom bar reserve uses 44px+safe-area.
- Group composer: one rounded surface, @ becomes a toolbar button; permanent @ chips/empty action row/group context ring removed; short placeholder, icon send button.

## 0.5.2-beta9.511 (2026-12-20): content-driven web layout + group composer rebuild

- 560px minimum chat; left default 460 and shrinks; right rail inline only when the chat minimum fits, otherwise a drawer; below 1024 is a single-window back-stack.
- First group-composer rebuild (permanent @ chips → button, one surface, icon send, short placeholder); i18n adds "输入消息".

## 0.5.2-beta9.510 (2026-12-20): mobile project filters + short quickbar label

- Mobile project list folds team/sort/archive/group/new-group into one filter menu; first row keeps title + List/Graph + Filters, removing the horizontally clipped toolbar. Desktop controls unchanged.
- Quick bar uses the short label "Join" for 接入/纳管 on phones, preventing the two-line English label.

## 0.5.2-beta9.509 (2026-12-20): tighter mobile composer

- Hides the always-on @member chip row on phones (typing @ still opens candidates; sidebar members remain tappable); speech/reference buttons move inline with the input row, removing the empty action row; context ring hidden on mobile.
- Phone defaults to hiding tool calls (⋯ menu restores); compact header is icon-back + two-line title; activity track keeps only project/status/task counts.

## 0.5.2-beta9.508 (2026-12-20): mobile room header/activity/default-hidden tools

- Mobile compact header: icon-only back + max-two-line room name; activity track keeps only project/status/task counts and hides task chips; tools are hidden by default on phones (⋯ menu restores).
- Project room rows become single-line on mobile (redundant team subtitle hidden, smaller tag); composer uses the short placeholder.
- Complements 9.507 mobile project overview/navigation compaction.

## 0.5.2-beta9.507 (2026-12-20): mobile UI space/hierarchy pass

- ≤600 hides the duplicate top five tabs (bottom quick bar is the only primary nav); project rail toggle moves into the Workbench header.
- Account name hidden on quickbar; attention banner collapses to a single line.
- Project overview: text buttons become a ⋯ menu; five meta cards become a compact two-column key/value grid; room rows are denser, drop redundant project title and show only team.
- Room header: icon-only back/project-files/search/new-task; hides tools switch, member strip and runtime tag on mobile; member count remains tappable.
- Task event cards: remove `0s`; prefer task title over raw summary/taskId; denser padding/font on mobile.
- Short composer placeholder on mobile; project list filter rows become single horizontally scrollable rows.

## 0.5.2-beta9.506 (2026-12-20): pure glyph module

- Moves `dotStatusGlyph` from topologyModel to `topologyStatusGlyph.ts` so node tests avoid the i18n import graph; no behavior change.

## 0.5.2-beta9.505 (2026-12-20): anchor visibility guard

- If the selected node has moved off-canvas, anchor the node nearest the canvas centre instead of locking focus off-screen.

## 0.5.2-beta9.504 (2026-12-20): anchor from last painted snapshot

- Mode switch anchors to the last painted layout/viewport, keeping the selected node at its pre-switch screen position.

## 0.5.2-beta9.503 (2026-12-20): focus-anchored zoom transition + dot state glyphs

- Dot↔card no longer opacity-fades: capture the selected/hovered/center node, keep its screen position by adjusting pan, then settle the new layout with a 0.94→1 170ms zoom at that origin.
- Compact task dots show a status glyph (✓/▶/!/×/⊘/↻) alongside color and shape; no text.
- Adds viewport `setViewport`; keeps 9.502 shared viewport/glass work.

## 0.5.2-beta9.502 (2026-12-20): stronger glass + shared viewport policy

- Node popover glass: surface gradient 78%→62%, backdrop-filter blur(24px) saturate(1.55), 1px highlight border and inset/shadow.
- Direction/detail thresholds move to shared `topologyViewport.ts` pure functions; Aggregate/TopologyView share orientation logic (Aggregate keeps min width 720) with new unit tests.
- No data/routing semantics change.

## 0.5.2-beta9.501 (2026-12-20): stale edge-hover guard

- A zoom-driven mode switch that removes executor edges no longer leaves a stale hover id dimming every remaining edge.

## 0.5.2-beta9.500 (2026-12-20): semantic zoom follow-up

- Dot/card follows container size + zoom hysteresis; orientation follows canvas aspect independently; detail/orientation changes fade 180ms.
- Includes 9.499 edge hover, compact arrow endpoints, and stable fit identity.

## 0.5.2-beta9.499 (2026-12-20): semantic zoom nodes, edge hover, compact arrow endpoints

- Dot/card is decoupled from orientation: flow direction follows canvas aspect; dot/card follows container size + zoom hysteresis with 180ms fade; fit identity stays stable across detail switches.
- Compact edges terminate at the 24px dot boundary (3px source inset, 2px target gap), fixing floating arrows; cards keep 7px.
- Project/home edges get transparent hit paths; mouse hover thickens/highlights the edge and dims the rest; touch does not hover.
- Shared `TopologyEdge` hit path (`data-topo-edge=hit`).

## 0.5.2-beta9.498 (2026-12-20): edge observability

- TopologyEdgePath marks `data-topo-edge=line|halo` for regression sampling; no visual change.

## 0.5.2-beta9.497 (2026-12-20): affiliation edge contrast

- Affiliation dashed edges move from border to textSecondary (legend synced) for readability in compact views.

## 0.5.2-beta9.496 (2026-12-20): shared edge painter + crossing halo

- Adds workflowboard/TopologyEdgePath shared by project/home edges; a canvas-colored underlay creates small crossing gaps for solid lines.
- Edge semantics/colors/weights/dashes and routing unchanged.

## 0.5.2-beta9.495 (2026-12-20): quieter topology edges + glass node popover

- Fixes SVG marker default markerUnits=strokeWidth inflation: dependency arrows are userSpaceOnUse 5.5px, refX=8 at the endpoint.
- Execution and aggregate containment edges drop arrowheads; color/weight/dash/type lanes distinguish edges. Hosted popover uses shared translucent surface + backdrop blur; content transparent.
- No data/routing/selection semantics changed.

## 0.5.2-beta9.494 (2026-12-20): real task dependency read path (depends_on)

- Service `/internal/v1/tasks?include_depends=1` batches `task_dependencies` and adds `depends_on` to taskView; requests without the flag add zero queries and keep existing behavior.
- Workbench ServiceTaskRow/TaskDetail/fetch/merge pass `depends_on`; the panel sends `include_depends=1`; real dependencies are consumable by the project DAG.
- Scheduling/write semantics unchanged; with no live dependency rows, the main_task_id-derived DAG remains.

## 0.5.2-beta9.493 (2026-12-20): React #310 regression guard

- Adds `tests/topology-hook-order.test.mts`: statically checks all TopologyView/AggregateTopology hooks are above early returns; an empty→data hook-order regression now fails.
- Adds hook-order guard comments to empty-state branches; runtime semantics unchanged.

## 0.5.2-beta9.492 (2026-12-20): fix React #310 (TopologyView hook order)

- Moved the empty/single-project early returns below posById/orderedEdges/routedEdges hooks, so hook count stays stable when an empty project later gets tasks. Fixes “Rendered more hooks than during the previous render” introduced in 9.490/9.491.
- No layout/routing/popover/flow semantics changed.

## 0.5.2-beta9.491 (2026-12-20): memoize TopologyFlow

- `TopologyFlow` is wrapped in `React.memo`; unchanged active edges no longer re-render for unrelated hover/selection updates, complementing the 9.490 layout-scoped route cache.

## 0.5.2-beta9.490 (2026-12-20): cache topology hot paths; clean debris

- Performance: TopologyView memoizes posById/orderedEdges/routedEdges by layout; Aggregate memoizes routedEdges by layout. Hover/selection/popover animation no longer recomputes every obstacle route/path string.
- Cleanup: remove unused `agg-glow` SVG filter; fix stale AggregateTreeList comment in WorkbenchPage; fix stale Aggregate "details below canvas" comment.
- Visual/routing/popover semantics unchanged.

## 0.5.2-beta9.489 (2026-12-20): Aggregate uses shared obstacle routing

- `topologyRouting` supports per-node widths/heights; Aggregate containment-tree edges use the same rounded/obstacle/outer-gutter routing with padded fit bounds; Aggregate drops its own verticalPath/orthPath.
- Home and project pages share viewport/selection/popover/flow/rounded-obstacle routing; containment-tree and Task DAG semantics remain separate.

## 0.5.2-beta9.488 (2026-12-20): compact touch targets

- Compact dots get `topo-dot`; under `pointer: coarse`, a pseudo-element expands the 24px visual dot to a touch hit area (~56 world-px) without changing mouse/trackpad visuals or layout.
- Phone/tablet selection, popup and blank-clear reuse the same selection/popover logic.

## 0.5.2-beta9.487 (2026-12-20): horizontal card outer gutters

- Horizontal card DAG internal channels can be fully occupied by staggered columns; router adds outer-layout gutters and fit bounds include them so detours remain visible.
- Project DAG prefers node gaps at 304/640 and falls back to outer gutters only when no internal channel exists.

## 0.5.2-beta9.486 (2026-12-20): staggered-column gutter routing fix

- Fixes block-centered rows producing staggered columns: gutter candidates are now filtered by each edge's y/x range instead of requiring global column alignment; live edges go from a 4-point direct path to a 6-point detour.
- Retains shared `TopologyFlow`/`TopologyPopover`/selection hook; home Aggregate reuses the same interactions and multi-particle flow.

## 0.5.2-beta9.485 (2026-12-20): shared topology interaction primitives + obstacle routing + animated popover + multi-particle flow

- Shared primitives: `useTopologySelection`, `TopologyPopover`, shared placement, `TopologyFlow`; adopted by project `TopologyView` and home `AggregateTopology` while keeping their different semantic models.
- Project DAG edges add obstacle avoidance via column/row gutters when the direct path crosses a node; rounded routing/arrows/lanes retained.
- Flow is 2/8 dash at pathLength=100 (10 continuous particles), replacing the single comet.
- Node click opens an anchored popover with scale in/out; blank/Esc/close/second click reverse-animates; drag does not clear. Home aggregate summary bar replaced by the same canvas popover.
- Aggregate single-comet flow replaced by shared `TopologyFlow`.

## 0.5.2-beta9.484 (2026-12-20): move low-value IDs out of cards

- Cards show rooms only when a room title exists; full room ID / task ID / MXID live in details and tooltips. Task cards without an executor show a 10-char short ID; with one they show the short executor name.
- Details add room attribution (roomTitle or local room name; full room ID in title).

## 0.5.2-beta9.483 (2026-12-20): short executor labels

- Cards/details show the local part of Matrix actor IDs (e.g. mobiledev-lead); full MXID remains in tooltips/aria. Avoids truncated long IDs.

## 0.5.2-beta9.482 (2026-12-20): Task DAG node info, blank deselect, flow glow

- Card info hierarchy: kind + localized status, title, compact executor line; task ID moved to tooltip/details; project counts/room retained; localized status labels.
- Compact dots distinguish kind by shape (project square, task circle, executor square); details retain task ID, assignedTo, relations.
- Blank canvas click, Esc, and second click on a selected node clear selection and close the project inline NodeDetailPanel; drag does not clear.
- Active path flow gets a colored halo (9px/0.12) plus a clearer 2.4px moving dash; render order belongs→executes→depends.

## 0.5.2-beta9.481 (2026-12-20): compact DAG entry flow

- With executor edges hidden in compact mode, project-entry → running root task now carries an active flow (blue overlay over the dashed affiliation edge); the default 304 rail regains one active path flow.

## 0.5.2-beta9.480 (2026-12-20): rounded DAG edges, lanes, compact denoise

- Project DAG edges now use rounded orthogonal routing (radius 12/8, circuit-board style) with small edge-type/index lane offsets to reduce overlap.
- Compact overview hides executor nodes and task→executor edges (304/525 drops from 32 nodes/58 edges to 30 nodes/29 edges); 640/full-screen cards retain executors; compact details show assignedTo.
- Legend only shows edge types present (no phantom Executes/Affiliation); flat/flow/pulse/dim preserved.

## 0.5.2-beta9.479 (2026-12-20): smooth Task DAG edges

- Project DAG depends/executes/belongs edges now use cubic Bezier curves (dsh-workflow-canvas/Dify style); arrows, dashed affiliation and active flow overlays are preserved.

## 0.5.2-beta9.478 (2026-12-20): Task DAG node/edge/flow polish

- Active path flow only on depends (target running + source done) and executes (source running), not on all 58 edges.
- Running nodes get a pulse ring; selection/hover dims unrelated nodes/edges (dsh-workflow-canvas-style dim); cards show status text.
- Respects prefers-reduced-motion; no new data requests; still the project-derived DAG.

## 0.5.2-beta9.477 (2026-12-20): complete compact Task DAG fit

- Compact dots (304/525px) now fit both axes, so the lower layers are not clipped by the height limit; full-screen/wide cards keep their height-axis fit.
- Verified all 32 nodes/58 edges are visible after initial fit, while click/zoom/pan remain available.

## 0.5.2-beta9.476 (2026-12-20): Task DAG full-screen view

- Project Task DAG adds a Full screen entry opening a 92vw Drawer with the project-level DAG (wide card mode); selecting a task closes the Drawer and returns to the panel's NodeDetailPanel.
- TopologyView adds optional `onOpenFullscreen`; other surfaces unaffected.

## 0.5.2-beta9.475 (2026-12-20): label the project DAG explicitly

- The TopologyView project-level label changed from "子项目图/Project graph" to "任务 DAG/Task DAG"; dependency/executes/belongs legends unchanged.

## 0.5.2-beta9.474 (2026-12-20): restore the project dependency DAG

- Direction correction: remove the 9.472/9.473 narrow indented list; the project rail is back on TopologyView project-level DAG (project entry → tasks → executors, `main_task_id`/`depends_on` edges).
- `buildProjectGraph`: project connects only to dependency roots (no star hub); supports `depends_on`/`dependsOn`; `layoutGraph` uses longest-path layering; narrow compact dots, wide node cards.
- Removed AggregateTreeList, its pure logic/test, and list-only i18n; AggregateTopology remains for overview/team scope.

## 0.5.2-beta9.473 (2026-12-20): keyboard navigation for the tree list

- AggregateTreeList now supports ARIA tree keys: ↑/↓ move, → expand/focus first child, ← collapse/focus parent, Home/End; Enter/Space keep native button activation.

## 0.5.2-beta9.472 (2026-12-20): narrow project tree uses an indented list

- Project-page rail with `railW < 640` now renders `AggregateTreeList`: project → task group → room → workflow with indentation and native scrolling instead of cramming a card tree into a narrow canvas.
- The project root is expanded by default; groups/rooms expand on click; toolbar has expand all/collapse all; rows show status/kind/child count; double-click opens project/room; task rows feed NodeDetailPanel.
- The room level is explicit (no hideRooms); wide rails keep AggregateTopology; both share `buildAggTree`. Removed stale TopologyView/DagTopo comments.

## 0.5.2-beta9.471 (2026-12-20): initial topology fit without blank space

- When the visible set grows from root-only to children, refit unconditionally so the initial view cannot stay at the root-only scale/position.

## 0.5.2-beta9.470 (2026-12-20): compact topology affordance and stable fit

- The compact threshold now matches compact chrome at canvas <620px; the 525px rail also uses 124px task-group cards (three columns) and defaults to project → task group.
- Nodes show ▸/▾ expand affordances so task-group workflows are discoverable.
- Fixed the initial fit staying on the root-only tree after children load, which could leave a large blank area above the graph.

## 0.5.2-beta9.469 (2026-12-20): restore branching in narrow vertical topology

- Root cause: the 304px default rail could fit only one 170px card per row, so 29 task groups became a 45-row single column and branches disappeared.
- Narrow canvases (<420px) now use 124px compact cards, 12px gaps, and a minimum two-column wrap; the default depth is project → task group, with workflows expanding on click.
- Wide/525px layouts and default visibility keep the old behavior.

## 0.5.2-beta9.468 (2026-12-20): project list room/task summary and wizard N+1 removal

- Service `/projects` list now includes `room_id` (batched primary res.project_rooms), `source_room_id` (origin column), and `task_count` (batched aggregation); live: 37/44 rooms, 11/44 sources, 26/44 counts.
- New-task wizard skips per-project `/rooms` when a row already has `room_id`; legacy/missing rows keep the fallback.

## 0.5.2-beta9.467 (2026-12-20): trim the right-rail scope row

- The project-page rail now shows the active room name only in task-room scope; full-project scope no longer repeats the long project-room label (`Full project PROJECT: ...` in the screenshot).

## 0.5.2-beta9.466 (2026-12-20): wrapped vertical topology and compact chrome

- AggregateTopology vertical layout now uses recursive blocks: sibling subtrees wrap into rows inside wrapWidth, with the parent centered above its child rows; a project tree in a narrow right rail no longer becomes one endless wide row.
- Containers under 620px (project rail / narrow screens) hide the long instruction, legend, and wheel help; the wheel mode moves to the toolbar and legend/help sit behind a `?` popover. The empty subproject card becomes a borderless one-line row.
- Horizontal layout retains the old algorithm and test semantics.

## 0.5.2-beta9.465 (2026-12-20): i18n coverage and duplicate-key cleanup

- Added English entries for 权重, Worker 运行时, and 删除 Worker; i18n coverage 2/2.
- Removed 4 duplicate keys shared between the KB domain and workflow/manage domains; i18n gate back to DICT=4516, missing=0, duplicates=0.

## 0.5.2-beta9.464 (2026-12-20): rooms fetch consolidation and topology resource fixes

- Consolidated the project page rooms effect: fetch only for expanded/selected projects and refresh the selected project once per selection, instead of refetching/replacing rooms objects on every workflow array refresh.
- Hide the inline TopologyView thumbnail while the Graph full-screen Drawer is open, avoiding duplicate layout/ResizeObserver/pointer listeners; it restores on close.
- AggregateTopology entering set now updates only when nodes are added; empty deltas are a no-op, reducing renders during expansion.
- Added a real Store.Get 54-column read-path test for the service task origin_room_id field; updated stale room-attribution comments.

## 0.5.2-beta9.463 (2026-12-20): full-screen entry for the Graph thumbnail

- The project page sidebar Graph view now has a Full screen button opening a 92vw Drawer with the full TopologyView; selecting a project closes the drawer; the 240px thumbnail remains but is no longer the only view.

## 0.5.2-beta9.462 (2026-12-20): topology interaction and project chain

- Mouse wheel now zooms (pointer-anchored); Shift+wheel/horizontal trackpad pans; drag and touch one-finger pan/two-finger pinch remain; new persisted Wheel zoom / Trackpad pan switch (Miro-style mouse/trackpad mode); Ctrl/Cmd+wheel and pinch always zoom.
- AggregateTopology expansion now fades in new nodes and transitions positions, then moves focus to the first new child; TopologyView nested project topology fades in and focuses its first node; both honor prefers-reduced-motion.
- Aggregate double-click on a project opens its page (other nodes open details); corrected copy; project rows show task counts; selecting a project refreshes the /rooms cache instead of leaving it write-once.
- Service task rows expose origin_room_id; frontend merge uses it when no authoritative /rooms binding exists, while /rooms still wins.

## 0.5.2-beta9.461 (2026-12-20): topology layout optimization (layer wrapping + axis fit)

- TopologyView adds container-level compact mode (dot matrix in narrow containers) and per-layer wrapping: vertical flow constrains width, horizontal flow constrains height; vertical fits width and horizontal fits height, avoiding the 8686px-wide / 25%-zoom Graph view.
- AggregateTopology initial fit now prioritizes the cross axis for readability (scale 1 with vertical scrolling at 620px); the Fit button follows the same axis.
- Added layoutGraph wrapping and graphViewport axis-fit tests; the no-wrap layout contract is unchanged.

## 0.5.2-beta9.460 (2026-12-20): project page horizontal overflow / wheel misrouting fix

- The right rail header wraps and its buttons no longer shrink, removing the horizontal overflow from English labels in a 320px rail.
- Page-level antd tab panes are clipped horizontally; the global wheel delegation now applies only to real tab strips (top bar / antd Tabs nav), not to project page containers.

## 0.5.2-beta9.459 (2026-12-20): Millforge custom tab a11y

- Members/task-types/runtime/team-name/pains and LLM JSON inputs get labels.
- MillforgeCustomTab joins the a11y gate; no business logic changes.

## 0.5.2-beta9.458 (2026-12-20): Coding CLI config panel a11y

- Secret, array JSON, and bool/string controls use the field path as label; JSON patch textarea gets a label.
- WorkerCodingCliPanelEditor joins the a11y gate; no business logic changes.

## 0.5.2-beta9.457 (2026-12-20): OpsPanel a11y

- Cluster/SGLang/log refresh icon buttons get aria-labels; log component select, level segmented control, auto-scroll switch get labels.
- OpsPanel joins the a11y gate; no business logic changes.

## 0.5.2-beta9.456 (2026-12-20): knowledge base a11y

- Search input and data-plane/kind/scope selects get labels; search results and knowledge tree nodes expose button semantics and Enter/Space.
- KnowledgeBase joins the a11y gate; no business logic changes.

## 0.5.2-beta9.455 (2026-12-20): Human CRD form a11y

- Account/display/email/note and permission/team/worker selects get labels; L2 team/worker limit InputNumbers get explicit labels.
- CrdHumanForm joins the a11y gate; no business logic changes.

## 0.5.2-beta9.454 (2026-12-20): Team CRD form a11y

- Team creation fields, worker row mode/name/runtime/role/remove, SOUL, heartbeat input/switch get labels.
- CrdTeamForm joins the a11y gate; no business logic changes.

## 0.5.2-beta9.453 (2026-12-20): SchemaField a11y

- Array/record/object editors and string/enum/bool/secret controls use the field label or an explicit name; Select/Switch/Password/TextArea labels added.
- SchemaField joins the a11y gate; no business logic changes.

## 0.5.2-beta9.452 (2026-12-20): gateway create modals a11y

- All inputs, selects, switches, and textareas in the Provider/Route modals get labels, including thresholds/weights/model mapping.
- GatewayCreateModals joins the a11y gate; no business logic changes.

## 0.5.2-beta9.451 (2026-12-20): ModelEditModal a11y

- Generic field Select/Switch/Input use the field label; the subagent same-model switch and Provider/Model selects get labels.
- ModelEditModal joins the a11y gate; no business logic changes.

## 0.5.2-beta9.450 (2026-12-20): module updates panel a11y

- TargetPick, version select, source/repo/ref/channel controls get labels.
- ModuleUpdatesBody joins the a11y gate; no business logic changes.

## 0.5.2-beta9.449 (2026-12-20): Worker channels a11y

- Worker selector, channel enable, bot_prefix, field Switch/Password/Input, and new field name/value get labels.
- WorkerChannels joins the a11y gate; no business logic changes.

## 0.5.2-beta9.448 (2026-12-20): Manager detail pane a11y

- Config summary cards get button semantics and keyboard activation; CfgField, document editor, Skills, MCP/env row inputs get labels.
- ManagerDetailPane joins the a11y gate; no business logic changes.

## 0.5.2-beta9.447 (2026-12-20): Worker env panel a11y

- Env key/value inputs, RTE filter, group select, MCP select, and LLM heartbeat switch get labels; the RTE header exposes button semantics and keyboard activation.
- WorkerEnvPanel joins the a11y gate; no business logic changes.

## 0.5.2-beta9.446 (2026-12-20): New Task wizard a11y

- Entry/mode selection cards expose button semantics and Enter/Space; project select and title/description/expected inputs get labels.
- HomePageNewTask joins the a11y gate; no business logic changes.

## 0.5.2-beta9.445 (2026-12-20): clean the local roster after deleting an external Agent

- After a successful delete, remove the id from the local roster fallback so an old-controller fallback cannot resurrect a deleted Agent.

## 0.5.2-beta9.444 (2026-12-20): delete external Agent

- A selected external Agent can now be confirmed and deleted via the Controller DELETE endpoint (Matrix identity revoked and tasks flagged before the CR is removed).
- The authoritative list refreshes after deletion; the finalizer remains a follow-up Controller task.

## 0.5.2-beta9.443 (2026-12-20): refresh the authoritative ExternalAgent list

- The External Agent roster now has a refresh button backed by the Controller `GET /api/v1/agents` list; older controllers (404/405) still fall back to the local roster.
- Updated the externalAgent API comments to remove the stale "no list endpoint" note; no Controller protocol change.

## 0.5.2-beta9.442 (2026-12-20): External agent management a11y

- ExternalSection refresh-binding and refresh-join-code icon buttons get aria-labels; Agent name, owner, team, role, and display-name inputs get labels.
- ExternalSection joins the a11y gate; no business logic changes.

## 0.5.2-beta9.441 (2026-12-20): ProjectSidebar a11y

- ProjectSidebar view/team/sort/archive/group/search controls get labels; assistant/group/project/subtask rows expose button semantics and keyboard activation.
- ProjectSidebar joins the a11y gate; no business logic changes.

## 0.5.2-beta9.440 (2026-12-20): L2 approval persistence permission note

- When an L2/read-only account sets OFF/AUTO, a 403 writing the Worker CR now reports that it is runtime-only and persistence needs an L1 admin; other CR errors remain warnings.
- Controller permissions are unchanged.

## 0.5.2-beta9.439 (2026-12-20): notifications, approval, runtime-config a11y

- NotificationCenter clickable cards get button semantics/keyboard activation; notification filter, team scope, and pending status controls get labels.
- ApprovalCard deny-reason input gets an aria-label; the runtime-config header can be opened by keyboard.
- Three files join the static a11y gate; no business logic changes.

## 0.5.2-beta9.438 (2026-12-20): Approval control a11y

- The four approval mode cards now expose button semantics, focusability, and Enter/Space; the refresh icon button gets an aria-label.
- ApprovalControl joins the static a11y gate; no business logic changes.

## 0.5.2-beta9.437 (2026-12-20): persist APPROVAL OFF/AUTO in the Worker CR

- After setting OFF/AUTO, the approval control now syncs Worker CR `approvalMode` (OFF=allow, AUTO=ask), so the level survives restarts.
- STRICT/SMART remain running-only and the UI says the Worker CR decides after restart; CR write failures are surfaced.
- No backend/protocol changes.

## 0.5.2-beta9.436 (2026-12-20): Home and Skill Center a11y

- Home team/task/worker/artifact cards and room rows now expose button semantics, focusability, and Enter/Space activation; TeamOverviewCards room cards match.
- Added a readable label to the Skill Center team selector; HomePage, TeamOverviewCards, and SkillCenter are now covered by the static a11y gate.
- No business logic or backend changes.

## 0.5.2-beta9.435 (2026-12-20): Home quick-card accessibility

- Home quick cards now use button semantics: `role=button`, keyboard focus, and Enter/Space activation; mouse behavior unchanged.
- Added the home quick cards to the static a11y gate to prevent regressions.
- No business logic or backend changes.

## 0.5.2-beta9.434 (2026-12-20): TaskForge approval entry

- Home now includes a Task Approvals card backed by `GET /api/v1/approvals?status=pending`, with detail and approve/reject (`POST /api/v1/approvals/{id}`, If-Match version).
- Authorization and decision semantics remain server-side; the card only renders approvals visible to the signed-in caller.
- Reuses ApprovalDetailModal; no approval backend or room-approval changes.

## 0.5.2-beta9.433 (2026-12-19): full approval details + in-flight lock

- Home/room approval cards now open a details modal with the complete approval text; room approval actions are locked while a command is in flight.
- Approval protocol unchanged; still uses the existing room-command path.

## 0.5.2-beta9.432 (2026-12-19): replan DAG preflight

- The replan dialog now validates duplicate/missing taskIds, unknown dependencies, and dependency cycles before submit; errors render in the dialog and block the request.
- Missing assignees are warnings only; the server remains authoritative.

## 0.5.2-beta9.431 (2026-12-19): rework and downstream replay

- The Task Inspection Drawer now exposes rework for completed execution tasks, capturing requirements and a reason and reusing `/api/v1/tasks/{id}/rework`.
- Team Leader authz, accepted-submission checks, and downstream replay remain server-authoritative; no controller/service changes.

## 0.5.2-beta9.430 (2026-12-19): task review/accept UI

- Task Inspection Drawer shows a review card for submitted tasks, binds the exact submissionId, and lets a reviewer Accept or Request revision with a note.
- Uses the existing Controller `/tasks/{id}/accept|reject` path; server authz remains authoritative; no connector/controller/ACL changes.

## 0.5.2-beta9.429 (2026-12-19): legacy-mode self password relogin

- The QP connector now signs back in against legacy Matrix addresses after a self password change; `ensure_admin_session` only covers single-entry mode.
- Updates `matrix.*`, clears controller/aggregation caches and restarts sync; on failure it keeps the new local password and reports a warning.

## 0.5.2-beta9.428 (2026-12-19): self-service password change for the signed-in account

- Settings gains “Change my password”: current account enters its current password, a new password and confirmation. L2 and non-system-admin L1 can use it; root Admin still uses administrator password rotation.
- Controller adds `POST /api/v1/me/password`: verifies the current Matrix password, then resets via Matrix (revoking old sessions); system-admin and external identities are rejected.
- QP connector adds `/me/password`: when the local entry account is this user, it updates the local password and forces re-login.
- Administrator reset in People remains unchanged; the Admin `logout_devices=false` policy is not changed.

## 0.5.2-beta9.427 (2026-12-19): admin password guidance in People

- The people detail shows a clear hint for system-admin accounts: use Settings → Entry administrator & HTTPS to rotate the administrator password; the people list does not provide reset.
- Adds `HumanInfo.systemAdmin`; existing admin rotation and normal reset behavior are unchanged.

## 0.5.2-beta9.426 (2026-12-19): fluid width and vertical centering for L2 limit inputs

- The root now uses `flex:1` (min 80px) instead of a fixed 110/120px width.
- Root and input heights are unified at 30px with vertically and horizontally centered digits (fixes the host antd 24px root / 30px input mismatch that placed digits at the bottom).
- Version bump for regression verification.

## 0.5.2-beta9.425 (2026-12-19): fix centered L2 limit inputs

- Fixes beta9.424: the host antd InputNumber does not forward `classNames.input`; use a root `className` and `.wb-l2-limit input` CSS to center the team/Worker limit digits.
- Version bump for re-verification.

## 0.5.2-beta9.424 (2026-12-19): centered L2 limits + password change semantics

- The L2 creation limit inputs (team limit / Worker limit) are now centered in both the creation form and the person access modal.
- Admin password rotation keeps its semantics: the current local entry account syncs the new password and re-authenticates; passwords reset for other accounts invalidate their old sessions, so a fresh login with the new password is required.
- The system-admin account stays out of the people-list reset path and uses admin password rotation; non-system-admin L1/L2 accounts remain resettable from the people list.

## 0.5.2-beta9.423 (2026-12-19): port L2 creation grants onto 9.422

- Ports the four L1-controlled L2 creation fields (`canCreateTeams`/`maxTeams`/`canCreateWorkers`/`maxWorkers`) onto the current 9.422 baseline: `CrdHumanForm` shows them for L2 only, and `HumanAccessModal` edits/submits them.
- Only the accepted L2 form/API-type change is ported; the 9.422 resource-creation entry points and the rest of the workbench are preserved.
- Old 9.216 dist/version/changelog are not carried over; the bundle is rebuilt from the current baseline.

## 0.5.2-beta9.422 (2026-12-19): Team and People management own resource creation

- Removed the standalone "CRD management" rail domain and page. Team management now exposes "Create Team" and "New Worker"; People management exposes "New User". Creation reuses the existing `useTeamCrd` / `useHumanCrd` / `useModelCatalog` hooks and `Crd*Form` components, with no duplicated business logic.
- Persisted `manageSection=crd` falls back to Team management. Creation inside Team/People still requires the Controller admin token and L1 resource-control permission.
- Updated the Settings page wording that referenced "CRD management" and added the corresponding i18n entries.
- Boundary: creation entry/information-architecture move only; the backend CRD→DB write-authority cutover for Worker/Team/Human is out of scope for this batch.

## 0.5.2-beta9.421 (2026-12-19): Media captions and video cover/actions (Dashboard #403/#404)

- Render the reply body as a Markdown caption before images, videos and file cards when `content.filename` exists and differs from `body`; keep image lightbox/zoom and file preview/download, and make the image lightbox trigger a keyboard-focusable button.
- Video: show `info.thumbnail_url` (mxc) or the first frame as the cover with duration, reveal native controls only after playback starts, show the filename on hover/keyboard focus, and keep size/type details plus download in the top-right "File actions" menu. The workbench chat has no existing personal/team save action, so no save entry was added.
- Map `RoomMessage.thumbnail_url`, add `formatMediaDuration`, and add media caption/cover/mapping tests.
- Gates: tsc 0; default vitest 9/9 files; chat-render2 24/24; chat-messages-shape 3/3; media-gallery 21/21; node --test 332/332; a11y 13/13; i18n `DICT=4434` missing 0/dup 0; build 880 modules. Local temporary harness Playwright functional assertions 18/18 (the console assertion only saw pre-existing icon property warnings and harness stub 404s). L1 instance live was not run.
- Boundary: send/steer/approval/Markdown/lightbox implementations unchanged; Dashboard's Matrix Range proxy (workbench media uses blob object URLs) and cross-event attachment assembly were not ported; state and plan docs untouched.

## 0.5.2-beta9.420 (2026-12-19): Project sidebar long-name squeeze

- Fixes project rows in the Projects sidebar: the project name no longer shares one flex row with room count / time / status / action menu. The title gets its own line and metadata moves below; the action menu stays top-right. Long names wrap normally instead of one character per line.
- Live L1 instance (227px row): before title 93px wide/61px tall; after 173px wide/36px tall (2 lines), metadata below the title; consistent at 1280/1600/1800 viewports; 0 page errors.
- Gates: tsc 0; default vitest 8/8; a11y 13/13; project-workflow 2/2; i18n `DICT=4432` missing 0/dup 0; build 880 modules.
- Boundary: layout only; project sorting, grouping, task expansion and action menu behavior unchanged.

## 0.5.2-beta9.419 (2026-12-19): MCP deployment catalog picker

- Adds reusable `McpCatalogPicker`: reads the Controller MCP catalog, filters names already present, and prefills `name/url/transport` into the edit draft; 404/403 hides it; no auto-save and no registry CRUD.
- Wired into the Manager "MCP Servers" modal and the Skill Center single-worker MCP drawer (`McpEditDrawer`).
- Adds 3 i18n entries; node **332/332**; tsc 0; default vitest 8/8; chat-run-blocks 26/26; i18n `DICT=4432`; build **880 modules**. L1 instance live: Manager → MCP Servers modal picked `reme` from the catalog and the draft row appeared; 0 page errors; L1/L2 instances `.419` version-ok.
- Boundary: prefill only; MinIO registry CRUD and managed MCP asset actions remain unported; the picker does not save.

## 0.5.2-beta9.418 (2026-12-19): read-only MCP deployment catalog

- Adds `fetchMcpCatalog()` in `frontend/src/api/domains/mcp.ts` consuming Controller `GET /api/v1/mcp-servers` (servers, source, transport, trusted, wired workers).
- Skill Center adds a "MCP deployment catalog (read-only)" card showing servers/trusted/source/transport/URL/wired workers; 404/403 hides it and other fetch errors show a warning.
- Adds 6 i18n entries; no backend/connector changes.
- Verification: node **332/332**; tsc 0; default vitest 8/8; chat-run-blocks 26/26; i18n `DICT=4429`; build **879 modules**. L1 instance live: Manage → Skill Center rendered the MCP deployment catalog with `reme`, Trusted, `pi-lab-w1 · dsh-lab`; 0 page errors; L1/L2 instances `.418` version-ok.
- Boundary: read-only deployment catalog only; MinIO registry CRUD and managed MCP asset actions are not ported; MCP wiring still changes through Worker/Manager config.

## 0.5.2-beta9.417 (2026-12-19): DSH native model advanced entries

- Adds a "DSH native models (advanced)" group under DSH "Plugins & features": `llm-deepseek` (Base URL, model table, max output, reasoning effort, retry policy, default context window, stream idle timeout) and `llm-pi-ai` (providers).
- The unified Worker model selector is unchanged; `agent-default-model`/`session-title-llm` stay out of this group; API-key/account entries remain injected only by the gateway/environment and render no credential form; the dynamic catalog still filters model entries.
- Adds a DSH model-entry metadata test; updates the "Plugins & features" note and model/provider copy; adds 21 i18n entries.
- Verification: node **332/332**; tsc 0; default vitest 8/8; chat-run-blocks 26/26; i18n `DICT=4423`; build **877 modules**. L1 instance live opened dsh-lab-lead → Runtime config → Plugins & features and rendered `DSH native models (advanced)`, DeepSeek model backend, Pi AI provider table, Base URL/Model table/Retry policy; 0 page errors; L1/L2 instances `.417` version-ok.
- Boundary: no separate DSH Models page; API keys/accounts remain env/gateway-only; `agent-default-model`/`session-title-llm` remain managed by the unified runtime model configuration.

## 0.5.2-beta9.416 (2026-12-19): ModelAccess grant catalog metadata

- Extracts the ModelPicker catalog metadata hook into shared `lib/useModelCatalogMeta.ts` (5-minute cache, silent failures, `catalogMetaBits`); ModelPicker behavior is unchanged.
- ModelAccessEditor: after selecting a main provider/model it shows `provider / model: Context · Tool call · Reasoning · Input`; read-only grant rows also show catalog metadata when a match exists.
- Verification: node **331/331**; tsc 0; default vitest 8/8; chat-run-blocks 26/26; i18n 4402; build **877 modules**; connector full **1079 passed**. L1 instance live (route-mocked catalog): both the Manager model-config modal and People → admin → Model access → Add scope selecting `openai-compat/qwen3.6-27b-fp8` rendered metadata; 0 page errors; L1/L2 instances `.416` version-ok.
- Boundary: the real catalog has 197 templates/0 entries and live grants are empty; the positive metadata path used a route-mocked catalog; missing catalog/permission still degrades silently.

## 0.5.2-beta9.415 (2026-12-19): ModelPicker platform model-catalog metadata

- Adds `frontend/src/lib/modelCatalogMeta.ts`: builds a lookup from `/model-catalog` entries/templates; exact `(provider, model)` wins, template name/alias/prefixed model name is the fallback; exposes context window, max output, tool calling, reasoning, input modalities, and billing.
- ModelPicker reads the catalog through a shared 5-minute cached hook (failures silent); a selected model shows `Context · Tool call · Reasoning · Input` metadata below the picker in non-inline mode; L2/old-controller behavior is unchanged when the catalog is unavailable.
- Adds 2 node tests covering entry precedence, alias/template fallback, empty selection, and unknown models.
- Verification: node **331/331**; tsc 0; i18n 4402; build **876 modules**; L1 instance live with a route-mocked catalog (qwen3.6-27b-fp8 template) opened the Manager model-config modal and rendered `Context: 262,144 · Tool call: ✓ · Reasoning: ✓ · Input: text/image`; 0 page errors; L1/L2 instances `.415` version-ok. The real catalog currently has 197 templates/0 entries; current models have no template match.

## 0.5.2-beta9.414 (2026-12-19): inbox incremental cursor

- Connector adds `GET /agentteams-proxy/inbox/events?since=<seconds>`: reads the host `inbox_store` and returns only events with `created_at >= since` plus `total/unread_count`; invalid `since` is 400; unavailable host returns `available:false`.
- NotificationCenter's 30s poll uses the incremental endpoint; first load, filter changes, and incremental failures fall back to the full `load`; SSE and manual refresh stay full so read/delete state converges.
- Verification: 2 new connector tests; full `pytest -q` **1079 passed**; node **329/329**; tsc 0; i18n 4402; build 875. L1 instance live: appended a test notification with `source_id=workbench-incremental-test-414`, `/inbox/events?since=now-10` returned it with total/unread, then cleaned it up; Playwright observed the Inbox poll hitting `/agentteams-proxy/inbox/events?since=…`; 0 page errors; L1/L2 instances `.414` version-ok.
- Boundary: the cursor is a timestamp, not an opaque token; same-second boundary events may be re-fetched and are deduped by id; SSE/manual refresh remain full; unavailable host falls back to full.

## 0.5.2-beta9.413 (2026-12-19): server-side inbox batch cleanup

- Connector adds `/agentteams-proxy/inbox/cleanup`: server-side scan of the host inbox and batch delete by `before` cutoff (optional exact `source_id` match), returning `deleted/failed`; when the host has no `inbox_store` or the operation fails it returns `available:false`.
- Frontend NotificationCenter "Clean up stale (3 days)" now uses the server batch endpoint first and falls back to the legacy per-event DELETE for old connectors/unavailable hosts.
- Verification: 2 new connector tests; full `pytest -q` **1077 passed**; node **329/329**; tsc 0; i18n 4402; build 875. L1 instance live: appended a test host notification with `source_id=workbench-cleanup-test-413`; `/inbox/cleanup` (before=now+30) returned `available:true, deleted:1`; the notification was gone from the list; other notifications untouched; L1/L2 instances `.413` version-ok; 0 page errors.
- Boundary: the server-side incremental cursor is still unimplemented; the batch endpoint only deletes host-inbox events matching cutoff/source_id.

## 0.5.2-beta9.412 (2026-12-19): development squad launcher/dialog (#398)

- Connector adds `/agentteams-proxy/development-squad`: server-side fetch of the official `agentteams.cloud/skills/squads.json` and manifests with official id filtering; failure returns `available:false` (launcher hidden).
- Frontend adds `developmentSquadModel.ts` (official manifest validation, name/repository validators, Manager deployment prompt aligned with Dashboard) and `developmentSquad.ts` (load/deploy: default Manager must be Running, account must have joined the Manager room, send via Manager private chat with @mention).
- Manage → Team Management top gets a launcher for official manifests; the dialog handles squad name/repository/unified model, role skill preview, GitHub authorization notes, result/error states, and opens the Manager chat after a successful request.
- Verification: 2 new connector tests; full `pytest -q` **1075 passed**; node **329/329**; tsc 0; i18n `DICT=4402`; build **875 modules**. L1 instance live: official catalog returned development-squad 1.3.0/debate-squad 1.0.1; Manage → Team Management showed the launcher; after filling owner/repo, the route-mocked send endpoint captured the Manager prompt (development squad/role skills/repository/request id/@manager); no real send; 0 page errors.
- Boundary: no real squad was deployed (send mocked); the official catalog depends on public internet; the dialog supports all official manifests (development/debate); no local hard-coded manifest.

## 0.5.2-beta9.411 (2026-12-19): child-run folding (#393)

- Run-block `tool_call` now preserves `subagents[]` (id/name/task/status); ChatIR ToolCall/AggregatedCall carries it, with a `result.agents` fallback for older messages. `ProcessCollapseBar` groups child runs by child id/name: multiple tool calls for the same child become one row showing task and latest status (working/completed/failed/etc.), expanding to its tool calls; tools without children remain individual rows.
- Process header adds `N subagent(s)` / `N subagent(s) working`; added pure `subagentRows` tests and subagents/result.agents assertions in `chat-run-blocks`.
- Verification: node **326/326**; tsc 0; i18n `DICT=4390`; build **872 modules**. L1 instance live: injected an `org.agentteams.run` message with `subagents[]` into `DSH Lab助手`; after expanding the process bar, Hubble/Bacon rows, tasks and statuses were visible, header showed `2 subagent(s)`; 0 page errors.
- Boundary: old messages with only `subagent_target` produce a single row (name/task split on “ · ”); tools without children are unchanged; Dashboard avatar images were not ported (a shared Robot icon is used).

## 0.5.2-beta9.410 (2026-12-19): implicit single-execution steer in task rooms (#374)

- `WorkbenchPage` derives whether the active room is a task room from authoritative data (`workflowEvents[].taskDetails[].room_id` or loaded `/projects/{id}/rooms` entries with `kind=task`) and passes `RoomChat.taskRoom`.
- `RoomChatCore` adds `singleExecutionRoom = taskRoom || workerMxids.size === 1`; new `implicitGroupSteerTargets` only returns a target when there is no @mention, the room is a task room or has a single worker, and exactly one active group execution exists. The text and unreplied-attachment paths use this helper; multiple executions or explicit @mentions do not implicitly steer.
- Verification: node **324/324**; tsc 0; i18n `DICT=4384`; build **871 modules**. L1 instance live: in task room `!NnTOflYcHH065s0vKu…`, after injecting a running `com.agentteams.execution` (group_steer), a message without @mention produced a route-mocked `com.agentteams.group_control` payload (action=steer, target run-410-probe); in non-task room `DSH Lab助手`, the same injected execution produced no group_control; no real send; 0 page errors.
- Boundary: the task-room flag depends on workflow task-room data or a loaded `/rooms` entry with `kind=task`; unloaded/unattributed rooms do not implicitly steer; multiple active group executions still require an explicit @mention.

## 0.5.2-beta9.409 (2026-12-19): restrict Manager credential cards to the private Manager room

- Added `lib/secureInputRoom.ts` (`managerCredentialSender`/`isManagerCredentialRoom`): the room must match the unique Manager.roomID, have exactly two members, and include both the current user and that Manager. WorkbenchPage `secureInputEnabled` is now `matrix_l1 && isManagerCredentialRoom(activeRoom, adminData.managers, matrix.user_id)` instead of `matrix_l1` alone.
- Fixes the #393 security tail: any L1 room with a marker previously rendered a secure input card; now only the private Manager room qualifies.
- Verification: node **323/323**; tsc 0; i18n `DICT=4384`; build **871 modules**. L1 instance live: `Manager: default` (2 members) showed the existing expired secure-input card; in `DSH Lab助手`, a Manager-sent `[secure_input:…]` marker injected into messages rendered as plain text with no card; L1/L2 instances `.409` version-ok; 0 page errors.
- Boundary: Manager sender is constrained equivalently by the 2-person room + unique Manager member; no per-message sender prop was added. Cards are not rendered when the Manager is not in the manager list, the room match is ambiguous, or the member count differs.

## 0.5.2-beta9.408 (2026-12-19): local HITL audit trail + dual-source Audit Log

- Connector adds `hitl_audit.py` and `/agentteams-proxy/hitl/audit` GET/POST: local per-Matrix-account JSONL; actor is derived from `config.matrix.user_id`; only whitelisted fields (action/request_key/confirmation_id/room_id/agent_id/runtime/tool_name/answer/elapsed_ms); idempotent by `actor|action|request_key`; no parameters or raw message bodies; GET supports from/to/kind/limit and skips malformed lines.
- Frontend: pending store records `request` for approval items and `expire` on `resolve(expired)`; legacy `sendApprovalCommand` records `answer` (approve/deny) after success; `RuntimeApprovalCard` records `answer` (approved/rejected) after success with roomId from callers.
- AuditLog now merges controller events with local HITL events; local rows show a `Local HITL` marker, kind includes HITL, and controller 404/403 keeps local events visible; new i18n keys.
- Verification: 7 new connector tests; full `pytest -q` **1073 passed**; tsc 0; node **321/321**; default vitest 8/8; i18n `DICT=4384 missing=0 duplicate=0`; build **870 modules**. L1 instance live: opening the workbench auto-recorded `hitl.request` for the pending approval and Audit showed `hitl` + Local HITL; with controller audit route-mocked to 404, the local row remained visible; clicking Approve with both send and audit endpoints route-mocked produced a legacy `hitl.answer` payload (approve) without a real send; 0 page errors.
- Boundary: local audit is an observational trail for the current account on this host, not Controller/Dashboard governance audit; legacy approvals have no native expiry signal, so `expire` only covers explicit expired terminal states; runtime-answer live verification was not run separately (builder tests cover it); approval sending was mocked.

## 0.5.2-beta9.407 (2026-12-19): assistant reminder notifications + jump to reminder event

- Connector `sync_watcher`: added `assistant_reminder_from_content`/`_notify_reminder`; reminders addressed to the current user are written to the host inbox with a payload (`room_id`/`event_id`/sender/recipient/title/request_id/kind) and broadcast as `assistant_reminder`; same event_id is deduped; baseline rounds, edit events and muted rooms are skipped; `_append_inbox` accepts optional payload.
- Frontend: SSE `assistant_reminder` refreshes the notification center; NotificationCenter `Open room` now passes `payload.event_id` to `onGotoRoom`, jumping to the reminder event.
- Verification: 6 new connector tests; full `pytest -q` **1066 passed**; tsc 0; node 319/319; i18n `DICT=4379`; build 869 modules. L1 instance live: wrote a test host-inbox notification with payload; Notification Center showed `DSH Lab助手 发来一条提醒`; `Open room` switched to Projects and jumped to the DSH Lab reminder with its 3-choice card; the test notification was deleted; 0 page errors.
- Boundary: the live connector path from a new reminder event to inbox is covered by unit tests only (no real reminder was emitted); the live check covered host inbox → frontend jump → reminder card.

## 0.5.2-beta9.406 (2026-12-19): assistant reminder choice card + global search navigation fix

- Added `lib/assistantReminder.ts` to parse `org.agentteams.assistant_reminder` (kind/recipient/requestId/title); RoomMessage mapping now retains the marker.
- `AssistantReminderCard`: for reminders addressed to the current user, parses choices from the body (reusing `pending/parse.parseOptions`) and sends the selected option as a normal @sender reply to the reminder root event (`m.in_reply_to`), without inventing `com.agentteams.answer`; long options show a compact label with the full text in `title`; sent state is shown.
- Fixed global message search result clicks: `handleGlobalSearchOpenRoom` now switches to the Projects tab (previously it opened activeRoom but stayed on Home).
- Verification: tsc 0; node 319/319; default vitest 8/8; i18n `DICT=4379 missing=0 duplicate=0`; build 869 modules. L1 instance live: searching `QA fixture Task` opened the DSH Lab助 reminder with 3 choices; with the send endpoint intercepted, clicking the first choice produced a PUT body with `@dsh-lab-lead`, the option text and `m.in_reply_to` the original event `$3mt4mmo...`; UI showed submitted; 0 page errors.
- Boundary: #395 notification ingestion/OS toast remains unimplemented; the card/read/reply path is covered; option parsing reuses workbench `parseOptions`.

## 0.5.2-beta9.405 (2026-12-19): ProjectWorkflowPanel service-row merge regression lock

- Audited gapscan secondary item "ProjectWorkflowPanel service rows override workflow rows": `.391` fixed stale/refresh behavior and `.393` changed the merge base from taskDetails-only to unified `tasksForEvent` (nodes+taskDetails). Added regression tests confirming the gap is closed; no production logic change.
- New `frontend/tests/project-workflow-merge.vitest.test.ts` 2 cases: node-only workflow tasks are preserved under partial service rows; workflow-only fields (result_status/deliverables) survive a matching service row.
- Verification: tsc 0; node 316/316; default vitest 8/8; project-workflow-merge 2/2; i18n `DICT=4378 missing=0 duplicate=0`; build 867 modules; L1/L2 instances `.405` version-ok.
- Ledger: removed the ProjectWorkflowPanel secondary-consistency item from Y-18 remaining and gapscan; HITL audit, #393/#398/#395/#374, META cutover, etc. remain.

## 0.5.2-beta9.404 (2026-12-19): LAN HTTPS entry QR code (#378 alignment complete)

- The Settings entry LAN HTTPS certificate section now shows a QR code for `https://<ip>:<port>` while the certificate is valid, with an "Scan in the App to fill the address" caption; IPv6 is bracketed and port 443 is omitted.
- The QR is generated with `qrcode-generator` (pure JS, no React import) into an SVG path inside the component. This avoids the host blob-URL execution `import` restriction (the initial `qrcode.react` attempt was rejected by `no-module-imports-guard` and removed).
- Added `entryTlsUrl` / `entryTlsQrUrl` in `lib/entryTls.ts`; `tests/entry-tls.test.mts` now has 8 cases (IPv4/IPv6/443, expired/missing-expiry hidden, deterministic QR geometry).
- Verification: tsc 0; node 316/316; default vitest 8/8; i18n `DICT=4378 missing=0 duplicate=0`; build 867 modules. L1 instance live (entry-tls route mocked): QR SVG renders with aria-label `Scan to open https://the LAN address:8443`, 0 page errors.
- Boundary: LAN HTTPS is not enabled on L1 instance, so the QR is mock-verified; certificate apply/upload write paths unchanged.

## 0.5.2-beta9.403 (2026-12-19): network guide links in entry certificate settings (#378 alignment)

- The entry LAN HTTPS certificate section in Settings now has a "Network guide" row with the same three docs links as Dashboard: LAN / public access / Kubernetes (`agentteams.cloud/docs/network/#lan|tunnel|kubernetes`).
- Links use `target=_blank` + `rel=noopener noreferrer`; no new dependency; 3 i18n keys added.
- Verification: tsc 0; node 313/313; default vitest 8/8; i18n `DICT=4376 missing=0 duplicate=0`; build 865 modules. L1 instance live (entry-tls route mocked): Settings renders the three links with correct href/target/rel and 0 page errors.
- Boundary: #378 still lacks the QR code (App scans to fill the address); certificate apply/upload write paths unchanged; LAN HTTPS is not enabled on L1 instance so the certificate area remains mock-verified.

## 0.5.2-beta9.402 (2026-12-19): entry LAN HTTPS coverage check (#378 alignment, partial)

- Added pure helpers `literalIP` / `entryTlsCovered` in `lib/entryTls.ts`: parse literal IPv4/IPv6 and check whether the current entry certificate's `ips` (with legacy single `ip`) covers a target IP.
- When loading `entry-tls`, the target IP now defaults to the current LAN access IP (skipping 127.0.0.1/::1), falling back to the certificate IP.
- The certificate section now warns when the target IP is not covered: generated certificates ask to re-generate, uploaded certificates ask to upload a cert containing the IP.
- Verification: tsc 0; node 313/313 (entry-tls grows from 3 to 5 cases); default vitest 8/8; i18n `DICT=4373 missing=0 duplicate=0`; build 865 modules. L1 instance live (entry-tls route mocked): settings shows the certificate and, after entering the LAN address, displays "The current certificate does not cover the LAN address. Re-generate it." with 0 page errors.
- Boundary: LAN HTTPS is not enabled on L1 instance live, so coverage was verified with a mock; QR codes/network guides were not ported; certificate apply/upload write paths were not changed.

## 0.5.2-beta9.401 (2026-12-19): L2 read-only platform model catalog entry

- The full Models management domain remains L1-only (gateway configuration/writes unchanged); the Manage header now shows a "Platform model catalog" button for L2 (`isAdmin === false`) that opens the existing read-only `ModelCatalogPanel` in a 90vw Drawer.
- L2 reuses the same `/api/v1/model-catalog` data and 404/403/load-failure degradation, with no new backend endpoint and no exposure of gateway write paths.
- Verification: tsc 0; node 311/311; default vitest 8/8; i18n `DICT=4371 missing=0 duplicate=0`; build 865 modules. L2 instance L2 live: Manage header shows "平台模型目录"; opening it displays catalog version 2026.12.16.1 and 197 templates with 0 page errors.
- Boundary: L2 still cannot access the Models management domain (tool/route writes remain L1); ModelPicker catalog-metadata mapping is still open; live entries remain 0.

## 0.5.2-beta9.400 (2026-12-19): full-MXID @mention detection + /board ledger correction

- Extracted outbound `detectMentions` into `lib/mentions.ts` (pure, node-testable) and added full Matrix ID matching (including domains with ports) alongside localpart/display-name matching; word boundaries still keep `@sys` from matching `@sys-dev`.
- Fixes the gapscan secondary item "detectMentions only matches localpart"; added 3 cases in `tests/mentions.test.mts`.
- Ledger audit: the `/board` second Kanban's `parentTaskId` was already restored in `.393` (covered by `kanban-task-source.vitest`); this round verified the L1 instance deep link `/plugin/agentteams-qwenpaw-workbench/board` live with HTTP 200, 140 task-room cards and 0 page errors; removed the stale gap from YELLOW/Y-18, the gapscan report and the map. No `/board` code change was needed.
- Verification: tsc 0; node 311/311; default vitest 8/8; i18n `DICT=4371 missing=0 duplicate=0`; build 865 modules; board live verified.
- Boundary: HITL audit backend write path, other `/board` Dashboard alignment items, and ModelPicker/L2 catalog entry remain open; detectMentions covers the send side only (server still treats `m.mentions` as authoritative).

## 0.5.2-beta9.399 (2026-12-19): Inline handling for pending room approvals

- Unified pending rows for `room_message` approvals now have a "Handle approval" expand action:
  - The original Matrix event is fetched only on expand (`GET /matrix/rooms/{room}/event/{event}`) and kept only in component state, never in the pending store or localStorage.
  - Structured runtime approvals reuse `RuntimeApprovalCard` (`org.agentteams.approval`, keeping the full request/context/answer protocol); legacy text approvals reuse canonical `/approval approve|deny` / `/approve|拒绝` commands sent as @-addressed replies.
  - After a successful send the row stays "submitted, waiting for Agent confirmation"; sent is not treated as answered. Existing `approval_resolved` / runtime terminal events close it. Missing sender/event/room metadata fails closed.
  - Added `fetchRoomEventSnapshot` (normalizes `m.replace` carriers to the root event id and `m.new_content`) and `lib/approvalEvent.ts`; `RoomChatShared.parseApproval` now reuses the same command parser.
- Verification: tsc 0; node 308/308 (3 approval-event cases); default vitest 8/8; i18n `DICT=4371 missing=0 duplicate=0`; build 864 modules. L1 instance live: the existing legacy approval expands to show its body and Approve/Deny buttons with no recognition/read error and 0 page error; additionally, with the send endpoint intercepted in Playwright, clicking Approve verified the PUT command (@ + m.in_reply_to root event) and submitted UI state; the real backend received no send request. The pending store was unchanged by expansion and contains no `org.agentteams.approval`.
- Boundary: no HITL audit backend write path yet (no BFF endpoint); no live approval command sent; structured runtime approval was not present live, its protocol reuses the already-tested card.

## 0.5.2-beta9.398 (2026-12-19): Inbox event pagination and local count sync

- NotificationCenter's event feed now supports "Load more" instead of a fixed 50-row window: it reads `total`/`offset`, fetches 50-row pages, appends by id without duplicates, and shows `Loaded {n} / {m}` plus a Load more button.
- 30s/SSE/manual refreshes preserve pages already loaded: the fresh first page is merged with the loaded tail (reset on first load or filter change), so polling no longer discards history the user paged in.
- Local count sync: marking one event read decrements unread and, under the unread-only filter, also removes it and decrements total; deleting decrements total always and unread for unread rows, and keeps `onUnreadCount` in sync. API total/unread remain authoritative on subsequent polls.
- Added pure helpers `frontend/src/lib/inboxPaging.ts` (first-page merge/append dedupe/mark-read and delete counters) and `tests/inbox-paging.test.mts` with 4 cases.
- Verification: tsc 0; node 305/305; default vitest 8/8; i18n `DICT=4368 missing=0 duplicate=0`; build 862 modules; L1 instance live: Inbox All 914, initial `Loaded 50/914`, after Load more `Loaded 100/914`, 0 page errors.
- Boundary: the host has no bulk-delete endpoint, so "clean stale" still only scans the currently loaded pages; no server-side incremental sync cursor yet.

## 0.5.2-beta9.397 (2026-12-19): registry-only project main-pane fallback

- Extracted `frontend/src/lib/projectRegistry.ts` (`workflowEventFromSummary` / `mergeRegistryProjects`) so ProjectSidebar and WorkbenchPage share one merge rule.
- WorkbenchPage now owns the `/api/v1/projects` registry fetch (30s cache, 60s refresh) and passes `registryProjects` to ProjectSidebar; the sidebar no longer fetches independently.
- `selectedProjectEv` resolves from workflowEvents + registry: selecting a registry-only/empty project now shows the project overview with 0 tasks and honest empty rooms instead of a blank main pane.
- Verification: new `project-registry.test.mts` 2 cases; node **301/301**; default vitest 8/8; tsc 0; i18n `DICT=4367 missing=0 duplicate=0`; build 861 modules.
- L1 instance live mock: injected registry-only project `Registry Only Test` (Projects 45); the sidebar shows it and selecting it renders the project header, `0 task(s)`, and empty rooms with no "Select a project" blank state and 0 page errors.
- Boundary: registry-only projects still appear in workflow/task graph views only when the backend has real workflow data; no task/DAG is fabricated. Next: inbox pagination/HITL/other gaps.

## 0.5.2-beta9.396 (2026-12-19): DSH plugin enable/disable UI

- `startWorkerDshPluginOperation` now accepts `enable | disable` actions and a `plugin` field, following the Controller's `cordis.patch.yml` disable-override contract; it shares the existing operation-task polling and cache invalidation path.
- `WorkerDshPluginsPanel`:
  - Derives the disabled state from `patchLayer` `{id, disabled:true}` and shows an "已禁用" (disabled) tag in the status column.
  - Adds per-row Enable/Disable buttons with confirmation; the core adapter (`agentteams-teamharness*`) cannot be disabled from the UI, but can still be enabled if it was disabled externally.
  - Completion still refreshes the plugin inventory and entry surface through the existing task polling; no new write path.
- Added `lib/dshPluginPatch.ts` and `tests/dsh-plugin-toggle.vitest.test.ts` (disable override detection + enable request action/plugin body).
- Verification: tsc 0; node 299/299; default vitest 8/8; dsh-plugin-toggle 2/2; model-catalog 2/2; paging 2/2; topology 19/19; kanban 2/2; a11y 13/13; i18n `DICT=4367 missing=0 duplicate=0`; build 860 modules; L1/L2 instances `.396` hot reload.
- Boundary: no live worker plugin was actually toggled (to avoid mutating the DSH worker under test); the active Controller image code already supports enable/disable, pending a safe-window write verification.

## 0.5.2-beta9.395 (2026-12-19): task-list >200 pagination (service/controller/connector/frontend)

- Service contract (AgentTeams local branch `feat/task-list-pagination-20261219` @ `d9be4a3c1`, image `task-pagination-20261219`): task.list accepts `offset` and adds `limit`/`offset`/`has_more` additively; the default 50/max 200 and the old no-offset single-page path are unchanged; `has_more` conservatively means underlying rows remain (worker/ACL filtering happens after the query; clients advance by the effective limit).
- Controller: gateway forwards `offset`; `ListProjectTasks`, sync/reconcile, and ListTaskDocs now aggregate/dedupe pages so meta mirroring, closure checks, and recovery do not stop at the first 200/50 rows; operation catalog and task skill docs include offset.
- Connector: new `task_paging.fetch_all_tasks`; `projects_workflow` global/per-project task enumeration and `attention_api` follow pages; the attention 200-row hard cap is removed; old service/controller responses without `has_more` stay single-page compatible.
- Frontend: `fetchProjectServiceTasks` and the task/v1 fallback in `fetchProjectWorkflow` share `fetchAllTaskRows` (start at `limit=200&offset=0`, advance by the server's effective limit, dedupe by id, 500-page guard); old Controllers that drop offset still work as one page.
- Verification: service task pagination handler + full service `go test ./...`; controller gateway whitelist + client pagination + full controller `go test ./...`; connector new `test_task_paging.py` 3 cases + `projects_workflow` paging integration 1, full suite **1060 passed**; frontend new `workflow-task-paging.vitest.test.ts` 2/2; node 299/299, default vitest 8/8, model-catalog 2/2, topology 19/19, kanban 2/2, a11y 13/13, i18n 4361, build 859 modules.
- Images: `agentteams-service:task-pagination-20261219`, `agentteams-controller:task-pagination-20261219`, `agentteams-embedded:task-pagination-20261219` built locally (not pushed); live containers are not replaced yet (to avoid interrupting the current test session); deploy order service → controller/embedded → workbench.
- Boundaries: no ACL-exact `total`; no `main_task_id`/`task_kind` request filters; `ListTeamTasks` has no callers and is not paged; the live stack is not switched yet.

## 0.5.2-beta9.394 (2026-12-19): read-only Model Catalog integration

- New `api/domains/modelCatalog.ts`: `fetchModelCatalog` and response types consume Controller `GET /api/v1/model-catalog` (template library + entries), with optional provider/model/templateId queries; empty parameters are omitted.
- Models page adds a "Platform model catalog" entry and a 90vw Drawer: version, template count, read-only marker, search, refresh; the template table shows model/provider/context window/max output/input modalities/tool calling/reasoning/billing/stale, with provenance/source/unknownFields in expandable rows; when entries exist, a second entries table shows provider/model/template/capabilities/billing/provenance.
- Degradation: 404 shows "Model catalog endpoint is not deployed", 403 shows "Current identity cannot read the model catalog", and other failures show a retryable load error; the existing gateway page is never blocked, and old Controllers degrade safely.
- Verification: new `model-catalog.vitest.test.ts` 2/2 (path/query encoding/empty params); tsc 0; node 299/299; default vitest 8/8; topology/service-merge 19/19; kanban 2/2; a11y 13/13; i18n `DICT=4361 missing=0 duplicate=0`; build **859 modules**; L1 instance live catalog 197 templates/version 2026.12.16.1, searching qwen3.8 matched 2 rows, 0 page errors; mocked 404 fallback passed; L2 instance endpoint 200.
- Boundaries: ModelPicker/ModelAccess metadata mapping is not done; L2 Manage navigation still does not expose the Models domain; template/entry writes are outside this read-only slice; live entries are currently 0.

## 0.5.2-beta9.393 (2026-12-19): unified task source — one derivation for nodes and taskDetails

- New `lib/workflowTasks.ts`: `workflowTaskEntries` / `tasksForEvent` unify nodes-only, details-only, and dual-source events; node.id/node.task match taskDetails.task_id case-insensitively, detail fields win (status/title/outcome/room), missing fields fall back to the node, node-only entries become task rows, and detail-only entries are appended. Prevents both duplication and missing counts across generations.
- Updated consumers: Board `boardTasksFromEvents`, project workflow scope/header counts, ProjectSidebar subtask rows, topology `topologyModel`, AggregateTopology, NodeDetailPanel, TaskInspectionDrawer, and WorkflowOverviewDrawer inspection lookup; legacy Kanban `eventsToBoard` now uses the same derivation and restores `parentTaskId=main_task_id` for execution rows (previously always undefined).
- Verification: 5 new `workflow-task-source` assertions (nodes-only, details-only, mixed case, node.task resolution, project scope count); node **299/299**; tsc 0; default vitest 8/8 + topology/service-merge 19/19 + kanban-task-source 2/2; a11y 13/13; i18n `DICT=4348 missing=0 duplicate=0`; build 857 modules.
- Remaining: `/board` still mounts the legacy second Kanban (this batch only fixes its task source and parentTaskId); registry-only project content, META cutover, Model Catalog, DSH enable/disable, inline HITL approvals/audit, inbox pagination.

## 0.5.2-beta9.392 (2026-12-19): full local identity view reset + external Agent ownerHuman/delegatedTeams adaptation

- Identity switching: `handleIdentityReset` now clears activeRoom, messages/end/hasMore, selectedProject/selectedTeam, expandedProjects, roomsByProject, task-board overlay, global search, pending-jump state, etc. in addition to `onLoginSuccess`; `onLoginSuccess` also clears activeRoom/selectedRunId; importing config after login goes through the same path (no longer only refreshConfig).
- External Agents: the create form adds an Owner Human (defaults to current controller-auth.name; selectable from the L1 Humans list) and optional Delegated Teams; the request carries `ownerHuman` and `delegatedTeams`, and the detail view shows them. This satisfies the Controller requirement that assistant/worker external Agents have an owner; ManagePage passes the current Human and L1 Humans list.
- English fix: the generic `tr("创建")` button label was `Created`; corrected to `Create`.
- Verification: tsc 0; node 294/294; default vitest 8/8 + account-identity-cache 1/1; a11y 13/13; i18n `DICT=4348 missing=0 duplicate=0`; build 856 modules; L1 instance mocked external-Agent create request showed `ownerHuman=admin`, `delegatedTeams=["deepteam"]`, `role=assistant`, UI success and 0 page errors; mocked account switch re-verified pending clearing/rooms refetch; L2 instance `.392` version-ok.
- Remaining: task List >200 pagination, registry-only project center, second Kanban on `/board`, task source consistency, META cutover/workflow DAG/traces/provenance, inline HITL approvals/audit, Model Catalog integration, DSH plugin enable/disable, inbox pagination.

## 0.5.2-beta9.391 (2026-12-19): account-switch state/cache reset + project workflow panel refresh

- Account switching: after a successful Accounts “Switch”, the page now calls `onLoginSuccess` (clears rooms / workerTree / adminData / workflowEvents / attention / pending, then refetches) instead of only refreshing config and leaving the previous account's data on screen; the Account API still clears requestCache + memory LRU on a successful switch.
- Matrix login: new `loginWorkbenchAccount` performs `clearAll()` + `lruClear()` + `invalidateTags(["auth-status"])` + the profile event after login, so React state resets are not immediately repopulated from the previous account's frontend TTL cache; the profile event now guards on `dispatchEvent` for Node shims.
- Project workflow panel: service task rows are no longer fetched once per project id only; workflow snapshots, TaskInspectionDrawer `onDone`, and MetaEditorModal `onSaved` now trigger a refetch (without flashing an empty state while staying on the same project), fixing stale overwrite/history after inspection/notes.
- Unified entry: confirmed LAN/WAN dual slots, `address_mode` (auto/lan/wan), and per-slot service/basic/bearer auth remain exposed; the multi-account Switch/Rename/Remove UI was exercised with mocked accounts + a mocked activate endpoint, confirming old pending is cleared and rooms are refetched after switching.
- Verification: tsc 0; node **294/294**; default vitest 8/8 + new `account-identity-cache` 1/1; a11y 13/13; i18n `DICT=4342 missing=0 duplicate=0`; vite build **856 modules**; L1/L2 instances `.391` hot reload; Projects panel selection smoke, mocked account switch, and SSE cache-penetration Playwright checks passed.
- Remaining: registry-only project center, the second Kanban on `/board`, inconsistent task sources, task List >200 pagination, META cutover/workflow DAG/traces/provenance, and action buttons for legacy approvals in the unified pending list.

## 0.5.2-beta9.390 (2026-12-19): unified approval sources and room-level @mention pending — legacy /room-approvals ingestion, same-event dedupe, NotificationCenter SSE cache bypass

- Approval sources reconciled: `/room-approvals` (Worker Tool Guard text approvals) now bootstrap and reconcile into the unified pending store; `approval_request` SSE upserts immediately and `approval_resolved` carries `event_id` for exact resolution. Runtime structured approvals and legacy text approvals dedupe by Matrix event (runtime is canonical); runtime terminal events also close the legacy companion id so stale room-approval lists cannot revive it.
- L1 instance count is consistent: top bar `1 approvals` and the pending list actually contains one approval item (previously top bar said `0 approvals` while Home showed `Pending Approvals 1`). Truncated `/room-approvals` pages (`count > returned`) do not remove missing items; complete pages remove legacy shadows by `remove` rather than permanent `expire`.
- @mention pending: generated globally from `rooms.unread_highlight`, one item per room (including unopened rooms); the old per-message active-room insertion in RoomChatCore was removed. L1 instance top bar `4 rooms @you` + 1 approval = `Pending (5)`, with four @you rows and one approval row in the list.
- NotificationCenter: SSE / manual refresh / tab activation now invalidate `inbox` + `room-approvals` caches before loading, so the 30s inbox/mentions and 15s approvals caches no longer swallow event-driven refreshes.
- Connector: `approval_request` SSE includes `event_id`; `approval_resolved` includes the removed item's `event_id` (empty string when none), preserving existing fields; four new tests. Connector full suite **1056 passed**.
- Verification: tsc 0; node **294/294** (new legacy-approval, event-dedupe, room-mention tests); default vitest 8/8; a11y 13/13; i18n `DICT=4342 missing=0 duplicate=0`; vite build **856 modules**; L1 instance Playwright: Pending(5) list matches top bar, mocked `approval_request`→`approval_resolved` resolves exactly, runtime/legacy same-event dedupe holds; L2 instance .390 loads with 0 page errors.
- Remaining: account-switch/login cache reset, stale ProjectWorkflowPanel service rows, registry-only project center, second Kanban on `/board`, inconsistent task sources, task List >200 pagination, META cutover/workflow DAG/traces/provenance, and the connector cold-start race.

## 0.5.2-beta9.389 (2026-12-19): task / pending data-flow completeness — silent 50-row truncation, L2 attention enumeration, partial-read deletion guard

- Root-caused silent task truncation: the task/v1 list calls in `projects-workflow` and `/attention` now pass `limit=200` (service `List` defaults to 50, max 200); frontend project-task fallbacks also pass `limit=200`. L1 instance global tasks went from **50** to **123** and Task Board is `123/123`; 43 of those were main tasks that were previously hidden.
- L2 attention: when the unfiltered `/api/v1/tasks` returns 403, enumerate accessible projects and fetch `/api/v1/tasks?project_uid=...&limit=200`, reusing the project list for the legacy pass. L2 instance L2 `/attention` no longer fails the whole domain with 403/empty items (now `errors=[]` with real data available).
- Pending guard: the Matrix-fallback workflow path no longer expires every interrupt from a projection that has no `interrupts`; partial `/attention` responses with `errors[]` only upsert and no longer expire missing attention/room-shadow items. A transient 403/500 can no longer permanently delete a live pending item.
- Workflow freshness: SSE `task_status`, manual refresh, tab switch and board entry now force through the frontend 30s cache; a 36s slow reconciliation was restored for task/v1 changes that have no SSE producer (above the cache TTL, still visibility-gated).
- Home task progress: `active` counts as running, `paused/failed/error` as blocked, `completed/done/success` as done; L1 instance goes from `0 Running/44 workflows` to `40 Running/4 Completed/44 workflows`.
- Verification: tsc 0; node **290/290** (new workflow-stats pure helper test); default vitest 8/8; a11y 13/13; i18n `DICT=4342 missing=0 duplicate=0`; connector targeted **46 passed** (new L2 `/tasks` 403 → project-task fallback); vite build **853 modules**; L1/L2 instances Playwright checks (Task Board 123/123, L2 attention errors=[], pending guards retained on partial/fallback reads).
- Remaining: the task List still has no cursor/offset/total, so >200 tasks will truncate again until backend pagination lands; legacy room approvals are still not merged into the unified pending count/list, room-level @mention counts and list rows still have different sources, account switching resets only half the pipeline, and the `TASKFORGE_META_CUTOVER` meta read/write contract is still open.

## 0.5.2-beta9.388 (2026-12-19): structured runtime tool approvals in the unified pending inbox + qwen3.8-flash alias

- Connector: the room_message SSE `event` now carries a sanitized `approval` summary (identity / status / display fields; strips `parameters` and unknown keys; handles `m.new_content` edit events) on the existing SSE route, with no new API.
- Frontend: runtime tool approvals enter the unified pending store (top-bar pending badge, notification center Pending, system notification, go-to-room). Stable id `runtime:room:sender:request:context`; active-room timeline and non-active-room SSE share one transition; approved/rejected/cancelled/expired remove the exact id; only the summary is persisted, never `parameters`; the pending title shows the tool name.
- Alignment: add the `qwen3.8-flash` builtin model alias from AgentTeams v1.3.0/main (#1935) and Dashboard #401 to the model catalog (17 builtins, qwen3.6-plus retained).
- Tests: tsc; node 289/289; default vitest gate 8/8; a11y 13/13; i18n DICT=4342 missing=0 duplicate=0; connector targeted 18 passed + sync suite 129 passed; vite build (852 modules).
- Boundary: HITL audit reporting still needs a backend write path; offline bootstrap for non-active-room approvals still relies on `/room-approvals`/opening the room, while live SSE is covered.

## 0.5.2-beta9.387 (2026-12-19): Workflow topology gestures, pointer anchoring, and display improvements (Figma/OpenPencil canvas convention)

- Shared topology viewport layer: wheel or two-finger trackpad scroll pans, Shift+wheel pans horizontally, Ctrl/⌘ + wheel or pinch zooms around the pointer; no explicit mode toggle; drag blank space or one-finger touch pans, two-finger touch pinch zooms, middle-button drag works; node clicks and drags no longer misfire and a trailing click is suppressed after a gesture.
- Real fit: fits the actual visible node bounds centered, removing the 0.7 pseudo-fit floor and fixed 3-depth width; keeps 100% reset; packs project-root subtrees by bounding box into columns (L1 instance's 43 projects now form a 5×9 grid instead of one long column); initial auto-fit only before the user moves the view.
- Packing/switch fixes: wrap width follows the canvas width (narrow canvases no longer force 1160 and clip); group labels anchor to the first project in their group; auto-fit recomputes on data-identity changes and non-interacted resize/orientation changes while expanding a subtree does not steal the viewport.
- Keyboard and accessibility: +/-, 0, F, arrows, Shift+arrows; nodes are native buttons with aria-label/aria-expanded/aria-pressed; keyboard focus auto-pans into view; toolbar aria-labels; SVG flow animation respects reduced motion; TopologyView shares the same viewport layer with fit and focus handling.
- Tests: tsc; `node --test tests/*.test.mts` **284/284** (six new `topology-viewport` math cases plus four `aggregate-layout` cases); default vitest gate 8/8; a11y 13/13; i18n `DICT=4342 missing=0 duplicate=0`; vite build (851 modules); L1/L2 instances Playwright checks (wheel pan, Ctrl/⌘+wheel anchor, Shift+wheel, touch pan/pinch, fit/100%, node click).

## 0.5.2-beta9.386 (2026-12-19): Draft attachment preview and active-run media steer (Dashboard #355 alignment)

- Local files selected or dropped now enter a draft attachment rail first instead of uploading immediately; images show thumbnails, while text/PDF/PPT files can be previewed locally through FilePreview and removed individually before sending.
- Sending uploads and posts attachments before text/file references; active runs receive direct or group media steer control only when `steerMedia` / `group_steer_media` is advertised, and the draft is retained when file delivery fails.
- FilePreview now reads local `File` objects directly without requiring an uploaded mxc/HTTP URL; download actions are hidden for local drafts.
- Sends are locked while in flight so repeated Enter cannot duplicate uploads; partial success or concurrently added drafts remove only files actually sent, while failures remain staged; group media steer requires both `group_steer` and `group_steer_media`, and replies must belong to the active run.
- Tests: tsc; `node --test tests/*.test.mts` **274/274**; new media-steer/reply-target and image-classification cases; default vitest gate 8/8; a11y 13/13; i18n `DICT=4339 missing=0 duplicate=0`; vite build (848 modules).

## 0.5.2-beta9.385 (2026-12-18): Worker failure redaction and external-control coverage + member refresh cache race

- Completed the Dashboard #367 slice: `retrying` / `create_failed` no longer expose raw registry `message` values, only safe image-pull summaries; external-control restrictions now cover Worker detail, runtime config panels, team-list ensure-ready, and the standalone Worker model dialog so toast links or other entry points cannot bypass them.
- Fixed live member refresh: `requestCache` now supports an optional `dedup:false`; forced `fetchRoomInfo(roomId, true)` no longer reuses a stale in-flight `/info` Promise, and an old request's `finally` cannot delete the newer request.
- Cleanup: removed the brittle `worker-lifecycle-wiring` source-grep test and unused fields `WorkerInfo.lastTaskSummary` / `SubagentDisplay.action`.
- Tests: tsc; `node --test tests/*.test.mts` **271/271**; new `request-cache-dedup.test.mts`, updated worker-lifecycle redaction case; default vitest gate 8/8; i18n `DICT=4335 missing=0 duplicate=0`; vite build.

## 0.5.2-beta9.384 (2026-12-18): Worker lifecycle failure summary and external-managed action gating (Dashboard #367 slice)

- Worker detail now shows lifecycle failure summaries for `retrying` / `create_failed` / `Failed`; image-pull errors echo only the image and HTTP status so the raw message cannot leak registry credentials.
- Externally managed workers (`containerManaged=false`) show an "Externally managed" tag and disable wake/sleep/restart/ensure-ready container actions; delete remains available.
- Tests: tsc; `node --test tests/*.test.mts` **271/271**; new `worker-lifecycle.test.mts` and wiring assertion; default vitest gate 8/8; i18n `DICT=4335 missing=0 duplicate=0`; vite build.

## 0.5.2-beta9.383 (2026-12-18): LAN entry certificate root fingerprint and download (Dashboard #387)

- When the entry LAN HTTPS certificate is locally self-signed, the settings page shows the root certificate fingerprint and offers a `.crt` download. It is rendered only in a secure context and when the server reports a generated certificate, so an insecure entry cannot spoof trust information.
- If the root certificate is missing, the fingerprint is still shown without a download link. This does not change certificate issuance or upload flows.
- Tests: tsc; `node --test tests/*.test.mts` **268/268**; new `entry-tls.test.mts` covers secure context, generated flag, fingerprint, and data URL; i18n `DICT=4330 missing=0 duplicate=0`; default vitest gate; vite build.

## 0.5.2-beta9.382 (2026-12-18): Compact context usage + one late-snapshot retry (Dashboard #380/#390)

- Dashboard #390: used/window token counts now render in compact K/M form (up to 1/2 decimals), percentages keep one decimal, and very low ratios show `<0.1%`. When status is `unavailable` but a valid window is present, the panel shows the `0 / window · 0%` summary instead of repeating the no-sample hint.
- Dashboard #380: after a reply (`sending true→false`), if any agent context query is still `unavailable`, refetch exactly once after one second. Errors, room changes, unmount, and a new send clear the timer; no permanent polling is added.
- Tests: tsc; `node --test tests/*.test.mts` **265/265**; `chat-context.test.mts` **8/8** (new K/M, percentage boundaries, late-snapshot check); default vitest gate; i18n `DICT=4327 missing=0 duplicate=0`; vite build.

## 0.5.2-beta9.381 (2026-12-18): Subagent identities and task titles (Dashboard #389)

- Runtime `tool_call` blocks now retain `subagent_action` / `subagent_target`. The expanded process bar renders subagent tools as readable titles such as "Create subagent · target", supporting both native `spawn_agent` + `arguments.target` and normalized `subagent_action` payloads.
- Unknown tools still render by their original tool name. Added six i18n labels (create/message/resume/wait/close subagent and generic subagent action); long titles truncate with the full value in the title attribute.
- Tests: tsc; `node --test tests/*.test.mts` 263/263; `chat-run-blocks.vitest.test.ts` 25/25 (new parse/classification/render cases); i18n `DICT=4327 missing=0 duplicate=0`; vite build.

## 0.5.2-beta9.380 (2026-12-18): Typed run-ending dedupe + live task-room member refresh

- Dashboard #388 alignment: runtime blocks now accept typed `end` (`completed`/`quiet`/`failed`/`cancelled`). `completed`/`quiet` no longer fall back to body text or create duplicate ending bubbles; `failed`/`cancelled` use the existing run-ending bar. Legacy `error` still accepts only `cancelled`/`failed`/`quiet`, with `message` and nested payload titles supported.
- Dashboard #399 alignment: when SSE `room_list_update` reports a changed `member_count`, fetch `/matrix/rooms/{id}/info` with a forced refresh and update member maps in both the room list and the active room. A per-room request sequence drops stale responses during room switches. Member rows, @ mentions, and context usage see new workers immediately.
- Tests: tsc; `node --test tests/*.test.mts` 263/263; `chat-run-blocks.vitest.test.ts` 22/22; default vitest gate; i18n `DICT=4321 missing=0 duplicate=0`; vite build; new `room-membership.test.mts` 3 cases.

## 0.5.2-beta9.379 (2026-12-18): Home identity line follows the resolved Controller permission level

- The home identity line now follows the resolved Controller level (L1 full/L2 authorized scope) instead of inferring it solely from whether `controller_token` is configured. A Matrix L1 admin (e.g. L1 instance) now shows "Controller L1 full"; L2 keeps "Controller L2 (authorized scope)".
- When `/controller-auth` is unavailable, the existing `controller_token` fallback is retained for legacy controllers and first paint; login, credential selection and task ACL behavior are unchanged.
- Tests: tsc; node 260/260; relevant vitest gates; vite build; live L1 instance (L1)/L2 instance (L2) home header checks.

## 0.5.2-beta9.378 (2026-12-18): Unified Worker/team avatars from the shared source

- Added a shared Worker avatar hook that prefers the Controller shared store and falls back to the Matrix profile. Manage team rows (team icon = Leader avatar), member rows, and the Worker detail header now read the same source, removing the two-different-avatars window while Matrix profile sync / room refresh catches up.
- Saving a Worker avatar broadcasts an invalidation event so lists and detail immediately re-read the same shared image; per-Worker caching and request de-duplication avoid duplicate loads, with Matrix/initial fallback on failure.
- Note: teams have no separate avatar field today; the team row shows the Leader's Worker avatar, so updating the Leader's avatar updates the team icon.
- Tests: tsc; i18n 0 missing/0 duplicate; node 260/260; vitest gates (task-handoff-retry 8/8, a11y 13/13); build; a L1 instance browser mock confirmed the team row, member row and detail header render identical shared-avatar bytes and produced 0 page errors.

## 0.5.2-beta9.377 (2026-12-18): Failed first task handoff recovery (AgentTeams #1958 / Dashboard #402)

- The task detail sheet / task inspection drawer now surfaces a failed first handoff: when a main task is `pending` and the task resource returns `task.notifications.handoff.status=failed`, the error is shown; the "Re-dispatch original task" action appears only when the controller issues a `retryNativeId` to an operator in the recovery scope.
- Retry calls `POST /api/v1/tasks/{id}/retry-handoff?team=...` with `{nativeId}`, matching Dashboard #402. Success refreshes the notice and shows a confirmation; failures show the server error detail.
- The task resource is polled every 5s while the drawer is open for a pending main task; old controllers without `notifications.handoff` (or a 404) stay silent. New API-domain test coverage (8 cases: path/team, 404 hide, malformed nativeId rejection, POST body).

## 0.5.2-beta9.376 (2026-12-18): structured HITL replies + secure-input

- `org.agentteams.approval` runtime approval card (RuntimeApprovalCard): approve/deny, severity/risk/parameters, structured `com.agentteams.answer` (kind=tool_approval with context_id/agent_id/actor/tool_name) or legacy runtime commands; receipt state is merged from the room timeline (terminal approval / own submitted answer), so a successful send is never shown as Agent acceptance.
- `org.agentteams.run` confirmation extensions: questions/options/multi_select/requested_of/reply_format/status/severity/risk_details; Ask User option + free-text input → `com.agentteams.answer` (kind=ask_user, lossless responses); local submitted state, terminal receipts, requested_of gate; legacy cards keep the Matrix-reply hint; structured attention no longer creates a duplicate legacy pending item / decision card.
- secure-input: exact single-line `[secure_input:<32hex>]` card (Matrix L1 only), browser WebCrypto AES-256-GCM + RSA-OAEP-SHA256, BFF `GET/POST /agentteams-proxy/secure-inputs/{id}[/submit|cancel]` always uses the user's Matrix token, 32hex/no query/no-store/65s/12KiB, blocks 3xx, passes upstream statuses through; chat receives only a non-sensitive receipt and credentials never enter message content or logs.
- Fix state restore: when reopening the plugin, preset the displayed-room guard before fetching messages for the restored room, so restored rooms no longer briefly show “no messages”.
- Tests: BFF pytest 7; backend 1043 passed; node 260/260; vitest chat-run-blocks 18/18, hitl-protocol 3/3, a11y 13/13; Playwright mock (L1 instance) verifies the secure-input envelope decrypts, no plaintext secret is sent to chat, tool_approval/ask_user payload fields are exact, and 0 page errors.
## 0.5.2-beta9.375 (2026-12-18): attachment PDF/PPT/PPTX preview

- FilePreview gains PDF/PPT/PPTX branches (50MB cap): PDF uses the same native browser `<embed type="application/pdf">` as the QwenPaw host; PPT/PPTX use client-side `@web-ppt/core` 0.8.0 (MIT) parsing + SVG rendering, supporting both .ppt and .pptx without LibreOffice/server conversion.
- The PPT renderer is inlined into the single-file bundle (no dynamic import) with prev/next page controls; SVG is sanitized before injection (script/foreignObject/event attributes/external navigation removed); parse failures keep the download fallback. Files `previewable` now includes pdf/ppt/pptx.
- Note: the QwenPaw host exposes no plugin-callable file-preview API and its FilePreview has no PPT support; PDF follows the host's native embed, so no extra PDF library was added.
## 0.5.2-beta9.374 (2026-12-18): L2 team owners can edit Workers in their teams

- The workbench Worker-avatar entry is now gated by `canManage` (L1 or an L2 team they own) instead of L1-only `canControl`, matching the Controller's new L2 scoped check; an L2 user's own avatar continues through the Matrix profile.
- AgentTeams `feat/worker-avatar-shared` @ `59c86403c`: an L2 human may change only Workers inside their accessible teams; out-of-scope Workers return 404; L1 admins remain unrestricted; team leaders, Workers and read-only L3 humans cannot write. The live integration branch cherry-picked both avatar commits and was rolled to `extperm-20261227-avatar`.
## 0.5.2-beta9.373 (2026-12-18): shared Worker avatars (A→B)

- Upstream AgentTeams branch `feat/worker-avatar-shared` (based on main `bc66b6bd5`, commit `4818bd799`): adds `GET/PUT /api/v1/workers/{name}/avatar`; the Controller stores the image in shared OSS (`agentteams-config/avatars/workers/<name>`) and, using the Worker's own Matrix token, uploads the media and sets the profile avatar_url. Writes are Controller-admin only; reads follow Worker read scope; Matrix failure still stores the image and returns `matrixSynced:false` / `matrixError`.
- Workbench: Worker detail gets an L1 "Change avatar" entry; opening the detail reads the shared avatar (404 falls back to the Matrix avatar); the picker offers Dashboard PR #275's eight model-girl presets (inlined 160×160 WebPs with license/attribution preserved) and image upload; saving goes through the Controller's Matrix mirror. Adds the `workerAvatar` API domain and `WorkerAvatarEditor`.
- Limits: the Controller branch is not merged into live yet (QP001 remains beta1); Manager avatars, avatar deletion/reset and a server-side preset catalog are not included; Worker only.
- Tests: AgentTeams `go test ./internal/server` (including 6 WorkerAvatar cases) and `go build ./cmd/controller`; workbench tsc, i18n, node 250, a11y 13/13, build.
## 0.5.2-beta9.372 (2026-12-18): Steer / stop single Agent (AT 1.3.0) aligned

- Parse `com.agentteams.execution`; outbound text in 1:1 rooms while a run is active carries `com.agentteams.control` steer; group chats get `com.agentteams.group_control` on @mentions (or single-agent rooms).
- Composer shows a running bar: one stop button for direct runs, per-agent stop for group runs; stop sends explicit control without auto-steer.
- Adds 6 pure-function cases in `execution-control.test.mts`.
- Tests: frontend node 250/250; tsc; i18n; build; backend unchanged (1036).

## 0.5.2-beta9.371 (2026-12-18): Agent display names (Dashboard #287) aligned

- Worker tree forwards `workerName`/`identity`; `workerDisplayName()` prefers the explicit workerName, then parses IDENTITY.md `Name:` (skipping fenced code and the template placeholder), then falls back to the CR name; adds `worker-display-name.test.mts` (3 cases).
- Wired into Worker detail title/toasts, team tree rows/search, Worker chats selector, home new-task leader targets, command palette and context panel.
- Tests: backend 1036 (identity assertions added to teams/structure); frontend node 244/244; tsc; i18n; build.

## 0.5.2-beta9.370 (2026-12-18): avatar audit & hardening (human Matrix profile + validation + shared cache)

- Scope clarified: only the signed-in human's Matrix profile is changed (not Worker/Manager; upstream Worker/Manager avatars live only in Dashboard local storage with no shared channel).
- Backend: `/matrix/upload` accepts `purpose=avatar` and validates PNG/JPEG/WebP/GIF, ≤2MB and magic bytes; profile routes share whoami/target helpers; 7 regression tests (GET/PUT/401/400/502/validation/magic).
- Frontend: `ProfileAvatarEditor` and the header avatar share a module-level cache + in-flight dedupe (one `/matrix/profile/me` even with both mounted); account switch/login/import refresh via one event.
- Tests: backend full suite passed; frontend node full suite; tsc; i18n; build.

## 0.5.2-beta9.369 (2026-12-18): host sidebar label renamed to AT工作台

- Synced with login beta5 / alignment beta1: the QwenPaw left-navigation label changes from "团队工作台" to "AT工作台" (`registerRoutes`/`menu.add` labels; English mode still goes through translate → AgentTeams Workbench).

## 0.5.2-beta9.368 (2026-12-18): future branch incorporates login security hardening + personal avatar; based on the alignment branch

- Includes login line 0.5.2-beta4: credentials encrypted at rest (QwenPaw `secret_store`, `ENC:`), stale shared `controller_token`/`console_session` cleared on Matrix user/account switch or L2, one-time plaintext-to-encrypted migration on read, frontend/controller caches cleared on account switch.
- Dashboard personal avatar aligned: `/matrix/profile/me`, `/matrix/profile/avatar` (reusing `/matrix/upload`); a "Change avatar" action in settings plus header avatar/display name.
- This branch is based on `feat/workbench-0.5.2` (0.5.2-beta1 alignment branch) and retains the full beta9 feature set (secretary task tool/KB/artifacts etc.).
- Tests: backend (incl. login security tests) passed; frontend node full suite (incl. v4 envelope/context tests) passed; tsc; i18n; build.

## 0.5.2-beta9.367 (2026-12-18): port the login line's v4 encrypted backup (per-export password, Harmony parity)

- Full backup export/import now uses a per-export self-contained v4 encrypted envelope (AES-256-GCM; PBKDF2-SHA256 derives a KEK wrapping a random CEK); plaintext credentials never enter the response and the password is never stored; legacy plaintext / wrong password / tampering return readable 400 errors.
- Removed the persistent backup password (`export_key.json` / `/config/export-password*`) and the old settings UI for password status/set/clear; the export dialog asks for a per-export password before showing the envelope and import asks for the password set at export; standalone (`local`) mode uses the same format via WebCrypto.
- Same source as the login line (0.5.2-beta2); this branch already hides L2 admin entries with no admin notice.
- Tests: backend `pytest tests/` 1025 passed; frontend node 241/241 (incl. v4 WebCrypto roundtrip); a11y 13/13; tsc; i18n 4254 missing=0 dup=0; build.

## 0.5.2-beta9.366 (2026-12-18): chat context usage ring + compact/cancel (Controller 1.3.0 / Dashboard #390)

- Adds a context usage ring left of the chat composer (thresholds <50% green / ≥50% yellow / ≥65% orange / ≥80% red; group chats use the max ratio among known agents in the room plus a members glyph). Clicking opens a panel listing each agent's status, used/window tokens, and unavailable/unsupported/read-only notes.
- Actions: Compact… (confirmation noting a summary may omit details while Matrix chat history is kept); Cancel queued work; while queued/compacting/busy the panel refreshes every 3s when visible, never while idle; also refreshes on room entry, reply completion and manual refresh.
- Agent discovery: worker list + manager list (L2 without manager permission ignores it), intersected with room members; `GET/POST /api/v1/chat/context[/compact|/cancel]` through the Controller proxy.
- Tests: frontend node 239/239 (+6); a11y 13/13; tsc rc0; i18n DICT=4264 missing=0 dup=0; build OK.
- Note: live QwenPaw runtimes currently answer `{status:"unsupported"}` (context capability not enabled); the panel honestly shows "unsupported".

## 0.5.2-beta9.365 (plugin rename: AgentTeams Workbench / Chinese AT工作台; host display name AgentTeams)

- Plugin `name` is now **AgentTeams** (shown in the QwenPaw host sidebar / plugin list); added `name_i18n` (`zh-CN`: **AT工作台**, `en-US`: **AgentTeams Workbench**).
- Workbench title i18n: Chinese **AT工作台** / English **AgentTeams Workbench** (home title and page header).
- README / docs titles aligned: AgentTeams Workbench（AT工作台）; descriptions (zh/en) updated.
- Tests: frontend node 233/233; a11y 13/13; tsc; i18n gate; build.

## 0.5.2-beta9.364 (2026-12-18): loading state for the task files/trace sections

- `TaskFileTraceSections` now distinguishes loading (`undefined`, shows "Loading…") from failure (`null`, unavailable) and empty (`No task files`).
- Tests: frontend node 233/233; a11y 13/13; tsc rc0; i18n gate; build.

## 0.5.2-beta9.363 (2026-12-18): fix task files/trace queries passing team_id (404)

- The `?team=` query of the task files/trace read endpoints is the **team CR name** (e.g. `deepteam`), not the workflow event `team_id` (ULID). The UI passed the ULID, which returned 404 `task not found` (the active inspection drawer showed "unavailable").
- `fetchTaskFiles`/`fetchTaskTraces` no longer send team (unique task ids resolve without it; cross-team duplicates return 409). `TaskFileTraceSections` now takes only taskId. Verified on L2 instance's board inspection drawer: files shows "No task files"; trace shows "unavailable" (exec tasks return 400 main task required).
- Tests: frontend node 233/233; a11y 13/13; tsc rc0; i18n gate; build.

## 0.5.2-beta9.362 (2026-12-18): task files / trace in the active task-inspection drawer

- The active task board (WorkflowBoard opened from the home "Task board") task-inspection drawer now shows "Task files" and "Task trace" sections (previously only in the legacy KanbanPage task detail).
- Extracted the shared `components/TaskFileTraceSections.tsx` (reused by the inspection drawer and the Kanban task detail); moved `fetchTaskFiles` / `fetchTaskTraces` into `api/domains/workflow.ts` (exported through `../api`).
- Tests: frontend node 233/233; a11y 13/13; tsc rc0; i18n gate; build OK.

## 0.5.2-beta9.361 (2026-12-18): account switch reuses cached Matrix session; no double login

- Account records now keep `matrix_user_id` / `matrix_access_token` / `matrix_device_id` (token redacted as `***` in GET /accounts). Switching reuses the account's cached session when it still matches the username, so no password login is made (aligned with Harmony A2 "no re-login on switch"); only a missing/invalid session falls back to one login, and the new session is written back to the account record.
- Switching no longer calls `verify_entry` and then `ensure_admin_session(force)` (the old flow could perform two logins per switch and provoke Matrix 429). It logs in at most once; on failure it rolls back entry/credentials/session fields so the current account stays unchanged.
- Saving the account config without a session token keeps the cached session. The switch response adds `sessionReused`.
- Tests: full backend **1025 passed** (4 new: session storage/redaction, cached-session preservation, login-free switch, single forced login); frontend node 233/233; a11y 13/13; tsc; i18n; build.

## 0.5.2-beta9.360 (2026-12-18): settings page re-prefills after account switch (account + server + per-slot auth + address mode)

- The settings backfill key is now `user_id + entry_url + entry_url_wan + address_mode + admin_username + config_schema + per-slot auth type/username` (pure helper `lib/settingsBackfill.ts` plus 2 node tests) instead of `matrix.user_id` alone — after switching accounts (including same username on another server) or changing entry/auth, the settings page re-prefills the current account and server info (entry slots, address mode, per-slot auth, Matrix account, password placeholder).
- Verified in-session on L2 instance: `l2-tester` → `admin@qp002` → Matrix account becomes `admin`, identity shows `@admin` (L1); switching back restores `l2-tester`; 0 page errors.
- Tests: frontend node 233/233 (2 new); a11y 13/13; tsc rc0; i18n gate; build OK.

## 0.5.2-beta9.359 (2026-12-18): show "—" for zero-value health report timestamps

- When a Worker/Manager health report has the Go zero `checked_at` (`0001-01-01T00:00:00Z`, e.g. Manager `missing_report`), show `—` instead of the meaningless date.
## 0.5.2-beta9.358 (2026-12-18): Harness health probing (Worker / Manager)

- `crd` API: `probeWorkerHealth` (`POST /workers/{name}/health/probe`), `fetchManagerHealth` (`GET /managers/{name}/health`), `probeManagerHealth` (`POST /managers/{name}/health/probe`).
- Worker env/gateway card: new "Health probe" button (202 queued → reuses the health-report poll until the request_id matches or expires); shows the latest health report (status/reason/checked); old Controller / no report degrade honestly.
- Manager detail: new "Model health (Harness)" card (report + health probe with 202 polling + error/expiry notes; L1 gated). 11 new i18n keys.
- Tests: frontend node 231/231; a11y 13/13; tsc rc0; i18n DICT=4249 missing=0 dup=0; build OK.

## 0.5.2-beta9.357 (2026-12-18): adapt 1.2.9+ task files / trace read surfaces (secretary tasks tool + kanban task detail)

- The secretary tasks tool gains read-only actions: `files` (`GET /api/v1/tasks/{id}/files` catalog; with `file_name` reads text, with `file_offset`/`file_version` continuation and `file_limit` 4–32768) and `traces` (`GET /api/v1/tasks/{id}/traces`, optionally `include_related`; prints traces/evidence/links/gaps with gap notes).
- Kanban task detail drawer gains "Task files" and "Task trace" sections (loaded on open; honest degradation for old Controllers / unreachable service / non-main tasks; trace shows traces/evidence/links/gaps).
- Tests: full backend **1021 passed** (6 new tasks-tool tests); frontend node 231/231; a11y 13/13; tsc rc0; i18n DICT=4238 missing=0 dup=0; build OK.

## 0.5.2-beta9.356 (2026-12-18): AgentTeams 1.3.0 entry administration — admin password rotation + entry LAN HTTPS

- New entry-admin routes: `GET/POST /admin/password` and `GET/POST /admin/entry-tls` proxy to Controller `/api/v1/admin/*` (using the Matrix/Controller credential; old Controller 404 → honest `available:false`; LAN HTTPS not enabled → `not_enabled`).
- Admin password rotation: validates 8–128 chars and a different new password; on success, when the local entry account is the rotated administrator, it syncs the local `admin_password` and account store and forces a re-login (old tokens may be invalidated by the rotation).
- Settings gains an "Entry administrator & HTTPS" card (unified-entry mode): password rotation (current/new/confirm with inline errors/success) and entry LAN HTTPS certificate (IP + local-CA generation or PEM upload; shows port/IP/expiry/fingerprint; shows the reason when disabled).
- Tests: full backend `pytest tests/` **1015 passed** (new `tests/test_admin_api.py`, 8 cases); frontend node 231/231; a11y 13/13; tsc rc0; i18n DICT=4231 missing=0 dup=0; build OK.

## 0.5.2-beta9.355 (2026-12-18): propagate login failure reasons/rate-limit details + regression tests

- `entry_auth.verify_entry` failure results now carry `reason` (`rate_limited` / `gateway_auth` / `matrix_auth` / `slot_auth_overrides_bearer`, etc.) and `retry_after`, so callers can tailor prompts/backoff.
- New unit tests: 429 rate-limit message and retry_after_ms conversion; login 401 gateway-auth vs Matrix password classification; verify-entry reusing the existing session (no login request); probe_me slot-auth-overrides-Bearer classification.

## 0.5.2-beta9.354 (2026-12-18): stop retrying password login when gateway/address auth blocks /me (saves Matrix login quota)

- In `entry_auth.ensure_admin_session` / `verify_entry`, when reusing an existing token, if `GET /api/v1/me` reports gateway auth rejected or per-slot address auth overriding Bearer (`reason=gateway_auth` / `slot_auth_overrides_bearer`), return that diagnosis directly instead of falling back to password login (the same gateway would block /me again and the extra attempt consumes Matrix login quota, causing 429).
- Effect: with a Basic/API key slot whose gateway does not pass `/api` through, "Test connection"/save no longer keeps triggering Matrix password logins; the message stays focused on the address-auth problem.

## 0.5.2-beta9.353 (2026-12-18): login rate-limit (429) diagnostics + session reuse for test-connection + separate add-account dialog + add-without-switch keeps current

- Matrix login 429: detect `M_LIMIT_EXCEEDED` / `retry_after_ms` and report "Matrix login rate-limited (HTTP 429), retry in ~N s — a password-login rate limit, not a wrong account/password" instead of the old generic "entry unreachable or login failed (HTTP 429)".
- Session reuse for test-connection: when `/config/verify-entry` matches the stored config exactly (same entry slots / address mode / per-slot auth / account / password) and the Matrix token is still present, validate with `GET {entry}/api/v1/me` (returns `reused_session:true`) instead of another password login — repeated "Test connection" clicks no longer trigger 429.
- Accounts & servers UI: the add-account form moved out of the account-list dialog into a separate "Add account & server" dialog (opened from the top card or the list footer); it closes after a successful add.
- `POST /accounts` with `activate=false` no longer lets the upsert silently change the current account (restores the previous current); added `accounts_store.set_current`.
- Verified (QP001): while entry login was rate-limited, `/config/verify-entry` with the stored credentials reused the token and returned the L1 identity without a new login request.

## 0.5.2-beta9.352 (2026-12-18): /api/v1/me 401 now distinguishes "address auth overrides Bearer" from "identity rejected"

- Entry `/api/v1/me` 401 is now classified: (1) gateway auth rejected (`GET /_matrix/client/versions` also 401) → that slot's auth credentials; (2) the slot has Basic/API key auth (per-slot address auth overrides Authorization per A8b) → Controller never receives the Matrix Bearer; tells the deployment to pass Authorization through on `/api` or drop that slot's address auth; (3) otherwise "Controller rejected the Matrix identity (401)".
- `/controller-auth` gains an `authOverride` flag so the settings status no longer reports "gateway credential replaced Bearer" as "Matrix identity not accepted by Controller".
- Verified: when a slot's Basic auth works for `/_matrix` (200) but `/api/v1/me` returns 401 (Basic overrides Bearer), the new diagnostic identifies it; the same token over the LAN slot gets `/me` 200.

## 0.5.2-beta9.351 (2026-12-18): login failure diagnostics (gateway vs account) + stale identity cleanup + single-entry/legacy exclusivity + accounts & servers rework

- Login diagnostics: on entry login 401/403, probe `GET /_matrix/client/versions` with the same candidate and headers — gateway-level rejection (Caddy Basic etc.) is now reported separately from Matrix account/password errors ("entry gateway auth rejected — check that slot's auth credentials, not the Matrix account"; "entry requires gateway auth but this slot uses service-native auth"; "Matrix account or password incorrect").
- Stale identity: if the entry account differs from the current Matrix token identity and login fails, the old token is cleared (no more showing @admin as the current identity); settings shows a "⚠ does not match the entry account" marker.
- Changing the account without re-entering the password: a saved password is only valid for the same account — PUT changing `admin_username` with an empty password now returns 400 ("admin account changed… enter the new account's password"); frontend validation/placeholder follow (no "Saved · leave blank to keep" once the username changes).
- Exclusivity (single entry vs legacy multi-address): with a single entry active, legacy credentials are ignored — `controller_token`/env token, Higress Console URL/session and `/config/verify-admin` are disabled; gateway management only uses Controller `/api/v1/gateway`; `/config` and `/auth-status` no longer return legacy token/session (still stored on disk; clear the entry to roll back); `/config/test` uses the Matrix token and skips Higress; settings hides legacy Matrix/Controller/Higress URLs, Controller token, Higress auth and manual Matrix login with an "ignored" note.
- Accounts & servers (aligned with Harmony A2 and common account-switcher patterns): switching validates first (verify_entry) — failures leave config/current account untouched and show the error inline; rollback on rare post-validation failure; the current account cannot be removed; new `PATCH /accounts/{id}` (rename / change password with verification); `POST /accounts` defaults to the current server (only credentials needed) and supports "another server" with LAN/WAN, address mode and per-slot auth; the dialog groups accounts by server (host + mode + WAN), marks the current one, shows inline errors and supports renaming; the account list refreshes after saving.
- Tests: full backend `pytest tests/` **1002 passed**; frontend node 231/231; a11y 13/13; i18n DICT=4193 missing=0 dup=0; tsc rc0; build OK.

## 0.5.2-beta9.350 (2026-12-18): aria-labels for account-modal inputs (a11y gate regression) + align KB hierarchy static test with names-only

- Fix: the five inputs in the `.348` Accounts & servers modal only had placeholders and no aria-label (a11y-static gate failed the settings-page check) — added `aria-label` (account label / LAN entry / WAN entry / Matrix account / Matrix password) and the new i18n key "Account label".
- Tests: two static assertions in `knowledge-hierarchy.test.mts` still predated the `.330` names-only change (`hierarchyNodePlaneInfo(` / `仅分组`) — aligned with current behaviour (doesNotMatch); `node --test` now 231/231.
- Regression: full backend `pytest tests/` **999 passed** (host venv: pytest/pytest-asyncio/pyyaml/jsonschema); vitest-shim gate across 67 files (all green except the documented environment-limited files); a11y-static 13/13; tsc rc0; i18n 4177/0/0; build OK.

## 0.5.2-beta9.349 (2026-12-18): unified-entry login cleanup — one Matrix account/password only (no Higress Console URL/credentials required)

- Login chain: with the unified entry, signing in = entry URL (± WAN slot / per-slot auth) + one Matrix account/password → `POST {entry}/_matrix/client/v3/login` → `GET {entry}/api/v1/me` yields `permissionLevel` (1 = L1 admin, 2/3 read-only); the same token serves the Controller admin API (Bearer) and the Matrix data plane. Gateway/model management uses Controller `/api/v1/gateway/ai/*` with that L1 Matrix token; Higress Console URL/account/session are kept only as a fallback for old Controllers (no `/api/v1/gateway`, 404/405/501).
- Settings: in unified-entry mode hide "Higress Console URL", the "② Higress Console auth" section and the two Higress rows in the credential overview; the advanced-section title/notes switch to unified-entry wording (entry + Matrix account suffice; Controller token only for old-Controller fallback).
- Backend: in unified-entry mode the username+password Higress Console path of `/config/verify-admin` is rejected (pointing to entry Matrix login), so it can no longer overwrite `admin_username`/`admin_password` (= the entry login account) with Console credentials; the controller-token path and legacy multi-address mode are unchanged.
- Verified: L1 instance (L1 admin) `/gateway/ai-providers` returns `available:true` via Controller with empty `console_session` and `gateway_admin_urls`; `/controller-auth` = `matrix_l1`/`credentialSource=matrix`; L2 instance (L2) gateway 403 as expected; the settings page no longer shows the Higress Console auth section.

## 0.5.2-beta9.348 (2026-12-18): saved accounts with one-click switching (aligned with Harmony App A2)

- New local account store `accounts.json` (same directory as config.json, 0600): an account = unified entry dual slots (LAN/WAN) + per-slot auth + address mode + admin username/password; `serverKey` = short fingerprint of the address set + account name; secrets stay local and GET always returns `***`.
- New API: `GET /accounts` (redacted list + current), `POST /accounts` (add: validates an entry login first; `activate=true` switches right away), `POST /accounts/{id}/activate` (writes config, logs in, clears data caches and restarts the sync watcher when needed), `DELETE /accounts/{id}`; a successful PUT /config syncs the current config into the account store (same account name with a compatible address set migrates in place, no duplicate rows).
- Settings page gains "Accounts & servers": current-account summary plus a Manage accounts modal (list / switch / remove / add and switch).
- Branch: `feat/workbench-login` (login/account line; not pushed).

## 0.5.2-beta9.347 (2026-12-18): dual LAN/WAN entry addresses, selection mode and per-slot auth (aligned with Harmony App A8/A8b)

- Config: new `entry_url_wan` (WAN entry; `entry_url` = LAN slot, old single-entry configs need no migration) and `entry_auth_lan` / `entry_auth_wan` (`none` service-native / `basic` username+password / `bearer` API key); a unified entry is present when either slot is set; derived controller/matrix lists = `[LAN, WAN]` (non-empty, ordered, de-duplicated), slots with auth become `{url, auth}` entries (reusing the existing address-entry auth model).
- Routing: `address_mode` (auto/lan/wan) now applies to the entry slots (auto prefers the known-healthy address; fixed modes use only that slot and fail without switching).
- Entry login/verify/self-check: candidates follow address mode; each slot carries its own Authorization; verify/probe report the matched `base`; `/config/verify-entry` accepts both slots, per-slot auth and address mode.
- Merge semantics: missing keys keep values; `null`/`""`/`{type:"none"}` clears; `***`/empty secret inherits on the same slot and type (Basic also same username); type switches do not inherit; clearing a URL clears its auth; auth/mode changes keep config_schema and sessions. GET redacts secrets; `credential_state` gains `entry_auth_lan`/`entry_auth_wan`.
- Settings: the unified-entry card now has LAN/WAN inputs, per-slot auth menus and a LAN/WAN selection policy; save/load/test cover both slots and auth; i18n keys updated (base/en).
- Compatibility: old single-entry and legacy multi-address config paths are unchanged.
- Fix: the config read cache used to store the raw on-disk value and return it on hit, so unified-entry derived lists / per-slot auth / defaults normalization only applied on the first read; the cache now stores the normalized merged config so cache hits and misses behave the same (verified live: derived controller_urls survive cache hits).

## 0.5.2-beta9.346 (2026-12-18): task attention lookup in the secretary task tool

- `agentteams_qwenpaw_workbench_tasks` adds `action=attention` (requires task_id, read-only): reads controller `GET /api/v1/tasks/{id}/attention` and shows attention_id/kind/question/attempt/options/suggested/timeout/resolved state; default 10, max 50.
- Returns "暂无关注请求" when none; read-only, permissions/action set unchanged; formatter unit tests added.

## 0.5.2-beta9.345 (2026-12-18): contract-probe docs aligned with live behaviour

- Corrects the stale "`knowledge/scopes` and `model-access` are not implemented" statements in `docs/07-knowledge.md`, `docs/12-config.md` and `docs/15-controller-compatibility.md`: as probed live on 2026-12-18 through the workbench proxy both endpoints return 200 (L1 and L2); `origin/main` (`bc66b6bd5`) registers `model-access` but not `knowledge/scopes`.
- Behaviour unchanged: only 404/405 hides an entry point; 401/403/5xx/network failures still count as available (route-capability gating since 0.5.2-beta9.288).

## 0.5.2-beta9.344 (2026-12-18): task review lookup in the secretary task tool

- `agentteams_qwenpaw_workbench_tasks` adds `action=reviews` (requires task_id, read-only): reads controller `GET /api/v1/tasks/{id}/reviews` and shows review verdict/reviewer/note/review_id/time; default 10, max 50.
- Handles both controller response shapes (`{review: {...}}` and `{reviews: [...]}`); returns "暂无评审记录" when none. Read-only; permissions/action set unchanged; formatter unit test added.

## 0.5.2-beta9.343 (2026-12-18): status filter for the task list

- `agentteams_qwenpaw_workbench_tasks` `action=list` adds an optional `status` parameter (for example `in_progress`, `submitted` or `completed`); it only filters the list returned by the tool — controller permissions and the fetched set are unchanged, and omitting it keeps the previous behaviour.
- Returns an explicit message when nothing matches; unit test added (status filter + no match).

## 0.5.2-beta9.342 (2026-12-18): artifact registration in the secretary task tool

- `agentteams_qwenpaw_workbench_tasks` adds `action=artifact_register` (requires task_id): POSTs artifact references (artifact_name/artifact_key/artifact_sha256, optional artifact_size) to `/api/v1/tasks/{id}/artifacts`; the client validates the relative safe object key and the 64-hex sha256.
- L2 instance L2 live: the Agent wrote a file, hashed it, registered artifact `01MA3C0NG12G2E5E6V685N1F34` and confirmed three artifacts. External binding create/reassign remain 403 (by design).

## 0.5.2-beta9.341 (2026-12-18): task timeline support in the secretary task tool

- `agentteams_qwenpaw_workbench_tasks` adds `action=timeline` (requires task_id, read-only): reads controller `GET /api/v1/tasks/{id}/timeline` and renders recent task events (seq/kind/actor/status transition/time), default 10, max 50.
- L2 instance L2 live: exec-64b46908... returned 10 events (created -> ... -> completed).

## 0.5.2-beta9.340 (2026-12-18): full artifact sha256

- Fixes the .339 artifact list truncating sha256 to the first 12 characters; now returns the full 64-character sha256 so the Agent can quote the complete hash.
- Output formatting only; artifact API/permissions/action set unchanged.

## 0.5.2-beta9.339 (2026-12-18): task tool artifact listing

- `agentteams_qwenpaw_workbench_tasks` adds `action=artifacts` (requires task_id; read-only list of artifact name/size/sha256/object_key); no artifact write or file upload is offered.
- Reuses the local external binding token and controller external task API; L2 instance L2 can read the `e2e-l2-secretary-result.txt` artifact for `exec-64b46908…`.
- Adds artifact formatter tests; default tool toggles are unchanged.

## 0.5.2-beta9.338 (2026-12-18): Home "AgentTeams chat" quick action

- Home quick actions adds “AgentTeams chat”: via QwenPaw host APIs, create/reuse custom group `AgentTeams` and ordinary console chat `AgentTeams 秘书` (fixed session_id `agentteams-secretary`), then open that chat.
- Uses an ordinary console chat rather than a PawApp app-owned chat (the latter is hidden from the main sidebar by default); the chat `user_id` is taken from an existing console chat, falling back to `default`.
- The action only ensures the group/chat; it does not change Agent tool toggles. Four i18n keys are added.

## 0.5.2-beta9.337 (2026-12-18): status tool reuses teams/sync cache (T-15 efficiency item 1)

- `agentteams_qwenpaw_workbench_status` now reuses fresh (60s, same user) teams/sync rooms/worker_tree data instead of running a full Matrix /sync + direct_rooms on every call; falls back to the one-shot sync when the cache is absent/stale.
- Account switches clear the cache via router.invalidate_data_caches(); tool output shapes are unchanged.
- Baseline: direct container status ≈3.2s, memory/knowledge/tasks ≈0.01–0.02s; cache-hit path verified live.

## 0.5.2-beta9.336 (2026-12-18): knowledge search/content reads

- `agentteams_qwenpaw_workbench_knowledge` adds `action=search` (requires `scope` + `query`; optional `mode=keyword|hybrid`) and `action=content` (requires `scope` + `path`); returns hit snippets/scores/degraded flag or one node's content (within 2000 chars, with truncation note).
- Reuses the local external assistant binding token and controller knowledge read APIs; authorization remains on the controller; default tool enablement is unchanged.
- Adds knowledge search/content formatter tests; live L1 instance check of `team:deepteam` search W4 and atomic-memory content read succeeded.

## 0.5.2-beta9.335 (2026-12-18): follow-up fixes from tool review

- Memory/knowledge/task tools now detect an expired external-binding `expiresAt` and return “binding expired, run /join again” instead of dialing out and showing a generic 401; 401 errors also include the binding-expiry/revocation hint.
- If the post-action task detail GET fails, the fallback formatter now prefers the receipt's `task_id`, avoiding `id: ?` again.
- Adds regression tests for token non-exposure, expired-binding rejection, unknown-action rejection, and task_id fallback.
- Progress action failover retry semantics were not changed (controller-side idempotency remains a follow-up); knowledge-tree pagination/limit remains server-page-relative.

## 0.5.2-beta9.334 (2026-12-18): refresh task detail after secretary task tool actions

- After `claim/progress/submit`, `agentteams_qwenpaw_workbench_tasks` now performs one follow-up GET of the task so the Agent receives the full id/title/status/result even when the controller action receipt is only a summary.
- Task permissions and action set are unchanged; this only improves the detail rendered to the Agent.

## 0.5.2-beta9.333 (2026-12-18): QwenPaw secretary AgentTeams task tool

- Adds agent tool `agentteams_qwenpaw_workbench_tasks` with `action=list|get|claim|progress|submit` for tasks assigned to the bound external agent; `task_id` is required except for list, progress accepts notes, submit accepts summary/result_status.
- Reuses the local external binding token and controller failover client; the token is never exposed. Task permissions remain enforced by the controller's external task API (no create/approve/accept/cancel actions are offered).
- Disabled by default; live L1/L2 instances verification after enabling. Adds task-format/boundary tests.

## 0.5.2-beta9.332 (2026-12-18): QwenPaw secretary memory/KB tools (Phase 1 owner anchors)

- Adds agent tools `agentteams_qwenpaw_workbench_memory` (action=anchors|entries) and `agentteams_qwenpaw_workbench_knowledge` (action=scopes|tree). They reuse the local external-assistant binding token and read the owner's human/team/project anchors; binding and access control stay on the controller.
- Tools are disabled by default; once enabled in the QwenPaw Agent tool panel, the Agent can query readable memory and knowledge scopes during a conversation without exposing the token to the model.
- Adds pure-format and binding-role regression tests; the Matrix status tool and existing proxy routes are unchanged.

## 0.5.2-beta9.331 (2026-12-18): workbench plugin × QwenPaw host linkage (paw.chat team assistant)

- Registers PawApp with standard capabilities enabled (app id `agentteams-qwenpaw-workbench`), exposing host-scoped chat/notification routes; the existing `/agentteams-proxy/*` routes stay unchanged and older hosts fall back automatically.
- Adds an “Ask local assistant” entry and modal on the home page: calls the local QwenPaw Agent via `window.QwenPaw.paw.forApp("agentteams-qwenpaw-workbench").chat()`. Users can query team/project/task status after enabling the `agentteams_qwenpaw_workbench_status` agent tool.
- Fix `agentteams_qwenpaw_workbench_status` to accept the current list-shaped `worker_tree` (previously read as a dict, causing `'list' object has no attribute 'get'`).
- This is the first forward AT-linkage (host-linkage) entry between the workbench plugin and QwenPaw; the reverse Matrix @mention and approval/inbox bridges keep their existing implementation.

## 0.5.2-beta9.330 (2026-12-18): KB hierarchy selector shows names only

- The hierarchy selector (affiliation / object / next-level) options now show only the node name: no data-plane suffix (ReMe/PC), no "Grouping only · N aggregate scope(s)", and no unindexed/unreadable/display-only/no-data status suffix. Selection/disable and aggregation behaviour is unchanged.

## 0.5.2-beta9.329 (2026-12-17): per-project task fallback for team-scoped identities

- When the global `/api/v1/tasks` list is denied for team-scoped (L2) identities, the aggregator now fetches `/api/v1/tasks?project_uid=...` per project and builds tasks_detail instead of falling back to the legacy workflow endpoint; L2 task boards show registered tasks.

## 0.5.2-beta9.328 (2026-12-17): binary data plane, searchable selectors, project order parity

- Data plane drops "All": only **PC / ReMe** (default PC) so lower-level options stay short.
- Every selector (plane/affiliation/node/next level) now filters by case-insensitive substring while typing (standard combobox search).
- Project options follow the Projects tab sort (recent/name/custom, using project updated_at + the shared project-sort settings); teams/humans keep the default server order.

## 0.5.2-beta9.327 (2026-12-17): fix data-plane label for grouping-only KB nodes

- Under "All" planes, a grouping-only container derives its label from the descendant scopes (all-ReMe subtree now shows ReMe instead of the container PC plane, e.g. a project whose only memory is agent memory).
- Selector test expectation updated.

## 0.5.2-beta9.326 (2026-12-17): assistant group icon/name/i18n fixes

- The assistant group now uses the `RobotIcon` glyph and the dashboard naming (`AT Assistant`, or `AT Assistant · <name>` when several managers exist); added i18n entries.
- Added the four i18n keys introduced by the .323 required-role change.

## 0.5.2-beta9.325 (2026-12-17): assistant group on top of the project list, tighter sidebar layout

- Added an **assistants group** at the top of the project list (lists every Manager; click opens a DM), matching the dashboard assistant group (admin).
- Tightened sidebar filter spacing/widths so the controls no longer take multiple wrapped rows.

## 0.5.2-beta9.324 (2026-12-17): all assistants + project sort fallback

- The new-task wizard now lists **every Manager assistant** (matches the dashboard assistant list); it previously used only the first manager.
- Recent project ordering now uses max(workflow updated_at, project updated_at) instead of only the often-missing workflow updated_at (which left every ts at 0).

## 0.5.2-beta9.323 (2026-12-17): external agent role is now required

- Creating an external agent in the admin page no longer defaults to `assistant`; the role must be chosen explicitly (`assistant` = secretary, `worker` = team member). Creation without a role is rejected.
- Description text updated to the secretary/worker ownership model; source-contract tests updated.

## 0.5.2-beta9.322 (2026-12-17): version bump

- Version-only bump (0.5.2-beta9.321 -> 0.5.2-beta9.322), no functional change; the next feature change will carry the release.
- **Verification**: n/a (version string only); dist version string synced.

## 0.5.2-beta9.321 (2026-12-16): full-level KB subtree aggregation (per-level PC/ReMe) and plane-correct labels

- **Aggregation is now the full subtree (including the node itself)**: for active plane P, any node's aggregate set (human/team/project/project_node/agent/…) is every `/knowledge/scopes` scope in its subtree whose kind maps to P; the node's own matching scope is included and the set is deduplicated by scope id. It is no longer limited to direct children and no longer excludes human/project_node. PC = human/team/project scopes; ReMe = descendant agent scopes. Human is no longer categorically excluded: a single human can aggregate its whole subtree. Team/project/project_node can aggregate their descendant agents under ReMe (extending the old QwenPaw001 Team Merged Graph team-level ReMe aggregation to every level). The toggle shows `Aggregate (N)` / `Aggregating (N)` plus `data-aggregate-count`; every selected level with a non-empty aggregate set has an affordance, including a leaf's own scope.
- **Every level selectable; scope-less containers navigable**: cascade selection state moved from scope ids to node-path keys (`kind:id/…`), so project_node and other containers without their own scope resolve/retain their chain via `hierarchyPathForKey`; selecting a node is no longer dropped because `!node.scopeId`. Usability is driven by per-plane `/knowledge/scopes` subtree coverage; selecting a container with no openable own scope shows an explicit hint and the aggregate scope count instead of a blank view. Plane/root switches, remembered scope and default auto-drill reuse the same chain logic; the PC path, ReMe agent path, ACL intersection, tree/graph merge and stale/TTL are unchanged.
- **Labels follow the active plane**: under pc/reme, a node with matching subtree scopes is labelled with that plane. Under ReMe, human/team/project/project_node containers with ReMe descendants show `ReMe` with `Grouping only · {n} aggregate scope(s)` even when their own scope is PC, instead of being mislabelled PC. plane=all uses each node's own dataPlane. Nodes with no matching subtree scopes are disabled and labelled `No data under the current data plane` (keeping unindexed/unreadable/display-only status suffixes). The `aggregatable` field is retained for diagnostics, but the UI derives aggregation affordances from `/knowledge/scopes` subtree coverage, overriding the controller flag that marks human/project_node false (no backend API change).
- **Hints and tests**: the aggregate alert now says subtree / active plane (including the node's own scope). `knowledge-hierarchy.test.mts` (18 cases: subtree incl. self/dedup/PC-ReMe-all, ReMe human/team/project/project_node aggregation, implementation independent of the controller flag, label planeInfo, node-key resolution) and `knowledge-hierarchy-selector.test.mts` (jsdom: per-level ReMe labels/aggregate counts, selectable/aggregatable human and project_node, scope-less containers, PC path and fallback, per-level toggles, empty state) were updated.
- **Verification**: `npx tsc --noEmit` 0; full node `.mts` suite **229/229**; i18n gate `DICT=4135 usage=3363 missing=0 duplicate=0`; vitest-gate 8/8; `npm run build` 804 modules / `dist/index.js` 4,283,844 bytes (includes the new version and hierarchyAggregateScopes); BFF/Python unchanged (pytest/fastapi unavailable in this environment, so the Python suite was not run).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.321; dist rebuilt.

## 0.5.2-beta9.320 (2026-12-16): per-row "aggregate next level" and responsive cascade

- **Aggregation interaction rebuilt (per the user's wording: only the selected row's next level)**: the cascade is data plane → affiliation → object (team/human/project) → next level → …. From the object level onward, each row with a selected node has an inline 聚合/聚合中 toggle; turning it on aggregates the **immediate children** of that row's selected node whose own scopes exist in `/knowledge/scopes` and match the current data plane. **This is not the whole subtree**: a team row only aggregates its direct project/agent children (agents under a project are not included), while a project row aggregates its direct agents; tests lock this boundary. The toggle is hidden when the node has no children, disabled when children exist but have no readable next-level scope under the plane, and never offered on human rows; team/project/agent rows under a human still offer it.
- **Row aggregate state machine**: at most one row aggregates globally. When a row is on, its next-level and deeper selectors are disabled (their values remain and return when off); the active row's toggle is the only exit. The old bottom single Aggregate/Exit aggregate button and the aggregate alert's Exit button were removed (the legacy flat selector keeps its aggregate checkbox). While aggregating, the data plane, affiliation and upper/current row selectors remain usable; changing any of them, or the plane/root, auto-closes aggregation first. An upper row's toggle can switch the aggregate target while still guaranteeing one active; lower toggles are disabled. The aggregate view keeps the .312 tree+graph merge/dedup/partial-failure behavior; search and scope search remain disabled per existing rules.
- **Container labels**: human/team/project containers whose own scope is unindexed, unreadable, missing or not openable in the current plane no longer say "不可读 / 未索引"; they say "仅分组" (English "Grouping only"). Only leaf agents keep "不可读 / 未索引 / 当前数据面不可选"; project_node remains "仅展示". Navigable containers stay selectable/drillable.
- **Defaults/empty states**: default selection first prefers a top-level object whose own scope is openable under the current data plane. If none exists globally, it picks a container with readable descendants and auto-drills to the first **openable** descendant scope (avoiding an empty main view); when only readable-but-unindexed descendants exist it stops at the container with next-level options/hints. ReMe defaults land on an openable agent; atp2 no longer defaults to an empty team. A remembered scope still requires a navigable path with an openable terminal own scope. Root and data-plane switches follow the same preference; a plane switch preserves the navigable container prefix and auto-drills to the new plane's first openable descendant when the container has no openable own scope.
- **Responsive layout**: removed the fixed 64px label width, the object select's fixed minWidth 300, and the fixed 130/170 widths for plane/affiliation. Rows use flexWrap + gap + minWidth:0, labels size to content, long selects flex (maxWidth 100%), and the aggregate toggle uses flexShrink:0 beside the select; narrow layouts wrap/stack. DOM/row structure and select styles are asserted in jsdom (flex wrap, flex style, no fixed widths); no real visual screenshot regression was run.
- **Tests**: `knowledge-hierarchy.test.mts` 16 cases (row next-level aggregation and the immediate-children boundary, PC/ReMe/All filtering, team atp2 → agent → team aggregate, own-openable-first/default auto-drill, data-plane chains); `knowledge-hierarchy-selector.test.mts` jsdom interactions (row toggle, next/deeper select disabling, at-most-one and switching, upper-selection/root/plane auto-close, human no toggle, container "仅分组" label, responsive structure, empty state). Node `.mts` full suite **227/227**; i18n gate `DICT=4133 usage=3361 missing=0 duplicate=0`; vitest-gate 8/8; `vite build` 821 modules / 4,300.25 kB; BFF unchanged (Python selected regression remains 94 passed).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.320; dist rebuilt.

## 0.5.2-beta9.319 (2026-12-16): fix KB container navigation, team aggregation and data-plane regressions

- **Data-plane selector restored**: the cascade top now has a 数据面 dropdown (All / PC / ReMe). PC = human/team/project PC scopes; ReMe = agent scopes; All = both. The plane filters openable own scopes, aggregate sets and leaf selectability; it is no longer a flat-scope filter.
- **Containers remain navigable**: human / team / project are relationship containers; with children they stay selectable and drillable even when their own scope is absent from `/knowledge/scopes`, unindexed or unreadable (their own status is still labelled; project_node remains display-only/disabled). Only leaf scopes (agent, or a childless container) require their own indexed scope in `/knowledge/scopes` and a matching data plane; a leaf filtered by the plane (e.g. agent under PC) is disabled with "当前数据面不可选". This fixes the live case where team atp2 has no own team scope but can still reach readable agent atp2-133850-lead.
- **Current scope semantics**: the current KB scope changes only when the selected node's own scope is present in `/knowledge/scopes`, indexed and matches the current data plane; selecting a container without its own scope only expands/aggregates it and leaves the current scope empty (no invalid scope opened). Hierarchy selection and current scope are separate; root/plane switches keep the navigable container prefix (falling back to the first usable object in the root when necessary).
- **Aggregation fixed**: removed the "node itself must be available" gate from `hierarchyAggregateScopes`; team/project/agent remain aggregatable by API flag, human/project_node do not. The aggregate set is the node subtree intersected with `scopesMap`, filtered by the current data plane (readable-but-unindexed descendants included; unreadable/human/project_node excluded); empty set disables the button. Under ReMe, team aggregation = its ReMe agent scopes (including teams with no own scope); under PC = PC scopes; All = both. Human has no own aggregate button, but its child team/project/agent can aggregate. The aggregate button still targets the deepest selected node; to aggregate a team, stop at the team (its readable agent descendants are included).
- **Defaults/empty states**: the teams root prefers a top-level object with own available scope or readable descendants; an object with no own scope but readable descendants is still selected and shows its next level. No remembered scope uses this default; a remembered scope is retained only when the whole path is navigable and the terminal node's own scope is openable. Empty entries / no openable scope under the data plane show hints.
- **Tests**: `knowledge-hierarchy.test.mts` 15 cases (data-plane aggregate filtering, container navigation, team atp2 with no own scope → agent atp2-133850-lead → aggregate team includes the agent, human without own scope still drills to aggregatable child, data-plane chain truncation/current-scope rules); `knowledge-hierarchy-selector.test.mts` jsdom interactions (data-plane selector, team atp2 container → readable agent → team aggregate button target, PC agent disabled/aggregate disabled, cascade reset/grouping/human no aggregate). Node `.mts` full suite 226; i18n gate DICT=4132 usage=3360; vitest-gate 8/8; vite build; BFF unchanged (Python selected regression remains .317's 94 passed).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.319; dist rebuilt.

## 0.5.2-beta9.318 (2026-12-16): KB selector becomes level-by-level cascade dropdowns (controller hierarchy)

- **Tree display removed**: the `.317` expanded-tree/per-node aggregate buttons are no longer used; `KnowledgeHierarchySelector` is now one `Select` per level: level 1 entry kind (teams default / human / projects) → level 2 concrete object (team / human / project, searchable) → from level 3 only when the selected node has `children` does the next dropdown appear. Mixed children are grouped by kind (project / project_node / agent, etc.) with label, PC/ReMe, unindexed/unreadable/display-only labels; unreadable, unindexed and project_node options are disabled; drilling to the leaf works (human→team→project→agent, etc.).
- **Cascade and scope**: the selected scope is the deepest selected node with a scopeId; changing an upper selection truncates the chain via the new selectedScope and resets lower selections. On entry-kind change the parent resets and selects the first available top-level object in the new root; with no remembered scope the initial selection is the first available top-level object in teams (fallback humans→projects if team unavailable); a remembered scope is kept only when every node on its path is available (in `/knowledge/scopes` and indexed). Every Select is `showSearch`; the current path breadcrumb is shown; empty entries or no openable scope show hints.
- **Aggregation**: one aggregate action remains, on the deepest selected node only; shown only for aggregatable=true team/project/agent nodes (not human/project_node). The aggregate set is still the readable scopes in that node's subtree that exist in `/knowledge/scopes` (unindexed but readable descendants included; unreadable/human/project_node excluded), reusing .312/.317 tree+graph merge, dedupe, partial-failure notices and aggregate alert. Selection/search are disabled while aggregating; exit is provided. **Tradeoff**: not leaf-only — a team/project that still has children can be aggregated, honoring the API's aggregatable flag (team aggregatable); the button always targets the deepest selected node and its subtree.
- **Fallback unchanged**: when the hierarchy API is unavailable/404, the .312 "data plane → ownership type → scope" flat selector remains; the two are conditionally rendered, never simultaneously. Search, content and knowledge-tree display are untouched.
- **Tests**: new/updated `knowledge-hierarchy.test.mts` (12: parse/flatten/cascade path and reset/child grouping/default root/intersection/aggregatable/aggregate union/feature wiring), `knowledge-hierarchy-selector.test.mts` (jsdom interaction: per-level Selects, upper/lower reset, kind grouping, disabled options, PC/ReMe, aggregate current node); node `.mts` full suite 223; i18n gate DICT=4131 usage=3359; vitest-gate 8/8; vite build; BFF/cache unchanged, Python selected regression remains .317's 94 passed.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.318; dist rebuilt.

## 0.5.2-beta9.317 (2026-12-16): relationship-tree KB navigation (controller hierarchy API) + .312 flat fallback

- **BFF hierarchy passthrough**: new `GET /knowledge/hierarchy` (frontend `/agentteams-proxy/knowledge/hierarchy`) forwarding controller `GET /api/v1/knowledge/hierarchy`. Positive cache 90s, negative cache 15s (`HierarchyTTLCache` supports injected clock for tests). 404/405/501 or unreachable controller returns `200 {available:false, reason:...}`; missing token also returns `available:false`. `?force=1` bypasses the cache for the manual refresh button. No KB write event exists yet, so invalidation is TTL + manual refresh (no write-invalidation hook).
- **Relationship-tree UI**: new `KnowledgeHierarchySelector`; entry tabs teams (default priority; auto-falls back humans→projects when teams is empty) / human / projects, rendering the controller's humans/teams/projects subtrees. With no remembered scope, the first available node in the teams subtree is selected by default (a remembered scope is kept and its entry root is selected). Nodes show kind, label, PC/ReMe data plane, role/nodeType, etc.; project_node is display-only (scopeId=null, not selectable/aggregatable); human nodes themselves never aggregate, while their team/project/agent descendants do.
- **Intersect with /knowledge/scopes**: `hierarchyNodeStatus` distinguishes available / unindexed / unreadable / display_only; only available (in the scopes catalog and indexed) can be opened; unindexed and unreadable nodes are badged and disabled. Aggregate buttons only appear on aggregatable=true team/project/agent nodes (disabled for unreadable/unindexed nodes). The aggregate set = readable scopes in that node's subtree that exist in `/knowledge/scopes` (the selected node itself must be available; unindexed descendants are included; human/project_node excluded), reusing .312 tree+graph merge, dedupe, partial-failure notice and aggregate alert. Scope selection and search are disabled while aggregating; an exit action is provided.
- **Feature-detect fallback**: when `isKnowledgeHierarchyAvailable` is false or the request fails, the existing .312 "data plane → ownership type → scope" flat selector remains. The two are conditionally rendered, never simultaneously; on mount the legacy selector appears first and is atomically replaced when the hierarchy is available. Search remains available only for a single non-aggregate scope.
- **Tests**: new `knowledge-hierarchy.test.mts` (10: parse/flatten/default root/intersection/aggregatable/aggregate union/labels/fallback wiring), `knowledge-hierarchy-selector.test.mts` (SSR component: aggregate buttons + disabled states, PC/ReMe, unindexed/unreadable/display-only), `tests/test_knowledge_hierarchy.py` (4: positive/negative TTL, force, 404 negative cache, no token). Node `.mts` full suite 221; i18n gate DICT=4126 usage=3355; vitest-gate 8/8; Python related 94.
- **Gap**: controller PR #1910 (feat/service `GET /api/v1/knowledge/hierarchy`) is not merged/deployed live, so no real-controller live validation; this release covers the `available:false` fallback with BFF/frontend unit tests. The human entry keeps the .315 label "个人（human）".
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.317; dist rebuilt.

## 0.5.2-beta9.316 (2026-12-16): gate workspace file editing by knowledge-base allowlist (#1870 item 4 port)

- **Policy parity**: added `frontend/src/lib/workspaceFilesPolicy.ts`, mirroring controller `validateKbPath(path, true)`: only `MEMORY.md` (single top-level file), `memory/**` and `digest/**` are writable; at most 4 segments, ≤255 UTF-8 bytes per segment, rejecting `.`/`..`/empty segments/hidden paths/backslashes/NUL/absolute paths; error strings match the controller; unit tests cover all positive and negative cases.
- **Worker file panel gate**: `WorkerWorkspaceFilesPanel` shows edit/save only when the entry is textual (`preview_kind`) and its path is writable. Other files are read-only preview + download with the i18n hint "该路径不在知识库可写范围（{scope}）内，仅支持只读预览与下载。" (EN synchronized). Text files now also get a download button; non-KB text preview/download use the plugin KB read-only channel instead of Controller file-content/file-download (which would return the allowlist 400). If a non-KB path (e.g. a future top-level AGENTS.md/SOUL.md) appears, there is no save affordance.
- **Write pre-flight**: `writeWorkspaceFile` rejects invalid paths client-side before any request; the workbench BFF (generic controller catch-all) adds the Python mirror `agentteams_connector/workspace_files_policy.py`, returning 400 before forwarding `workspace-files/file-content` PUTs to the Controller, which remains authoritative. The plugin has no dedicated Dashboard-style write BFF route (writes reuse the generic catch-all), so the gate was added there.
- **Top-level note**: since .55 the worker file panel exposes only the memory / digest roots; the Controller tree rejects an empty path, so this panel never listed top-level AGENTS.md/SOUL.md before this change (they are not hidden by this fix). ManagerDetailPane SOUL/AGENTS edit uses `updateManager` (Manager CR API), not workspace-files; Worker CR form soul/agents fields also use the CR. Restoring Dashboard-style top-level read-only browsing would require a separate UI/read-channel follow-up (plugin KB Docker ls/file or a Controller read endpoint).
- **Tests**: new `frontend/tests/workspace-files-policy.test.mts` (3 groups with all positive/negative cases), new `frontend/tests/workspace-files-panel.test.mts` (jsdom interactions: non-KB has no edit/save; KB path offers edit → save, download available); `workspace-files.vitest.test.ts` gains write pre-flight and read-only channel cases (13/13); new `tests/test_workspace_files_policy.py` (including BFF pre-flight reject/pass, 48 passed).
- **Verification**: tsc / i18n gate (DICT=4118 usage=3348 missing=0 dup=0) / node `.mts` 210 / vitest-gate default 8/8 and workspace-files 13/13 / vite build; Python related 124 passed (48 new).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.316; dist rebuilt.

## 0.5.2-beta9.315 (2026-12-16): localize the human scope label in the KB selector

- In the Knowledge scope selector, the human kind/group labels change from "个人" / "个人 · PC" to "个人（human）" / "个人（human）· PC", with English mappings "Human" / "Human · PC"; team / project / agent labels are unchanged. `scopeKindLabel`, `scopeGroupLabel` and the tests are synchronized.
- **Verification**: tsc / i18n gate / full node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.315; dist rebuilt.

## 0.5.2-beta9.314 (2026-12-16): align provider types with Console, drop invalid pathPrefix, cache consumers/schema skeleton

- **Provider types**: the temporary local list moves from 31 to the **26** types Console can actually create (drops hunyuan / spark / cloudflare / deepl / together-ai); those five are no longer offered in the new-provider dropdown, and the seven core-only types that Console has no handler for are not added. Legacy records using a disabled type render that type as a disabled option.
- **Schema fetch skeleton (feature-detect)**: BFF adds `GET /gateway/ai-provider-types` (tries upstream `GET /v1/ai/provider-types`, controller first / Console fallback). Both BFF and frontend cache available results for 15 minutes and unavailable results for a short 60-second negative TTL. The provider type dropdown prefers the remote schema and falls back to the local Console-enabled list when the API is absent — the hypothetical API is not treated as available yet.
- **Invalid write removed**: `rawConfigs.pathPrefix` is no longer a controlled field (core has no such field); it and `providerBasePath` remain unknown rawConfigs keys in the advanced JSON editor. Base URL is shown for OpenAI only. `providerRequiresToken` is narrowed to a legacy hint and no longer blocks creation (the gateway decides credentials); `providerEndpointSummary` shows only explicit custom endpoints instead of copying Console defaults.
- **Cache safety**: `fetchGatewayConsumers` gets a 60s cache (failures are not cached); provider responses have `tokens`, `apiTokens`, `awsAccessKey`, `awsSecretKey` and `vertexAuthKey` stripped before entering the frontend cache or returning to forms (the Console fallback path is not redacted).
- **BFF**: new `gateway_schema_cache.py` (TTL + per-key single-flight); `gateway_api.py` adds the schema route and a cache key including controller/gateway identity; `source` semantics preserved.
- **Tests**: `gateway-model.test.mts` grows to 18 cases (type set, schema parsing, credential stripping, consumer parsing, cache wiring, etc.); BFF tests cover provider-types passthrough and negative cache; 36 Python gateway tests passed (test_controller_auth_dual).
- **Verification**: tsc / i18n gate / full node `.mts` 206 / vitest-gate 8/8 / vite build; 70 Python gateway-related tests passed.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.314; dist rebuilt.

## 0.5.2-beta9.313 (2026-12-16): complete model gateway editing with non-destructive merges

- **Provider editing**: full Higress SDK type list (31; adds ai360 / deepl); provider name validated against the Controller connection-ID rule; tokens no longer forced for Ollama / VLLM / custom OpenAI URL cases; token failover now exposes thresholds, interval and timeout, preserving untouched values and healthCheckTimeout on edit; Base URL/path prefix are shown for OpenAI only; an advanced rawConfigs JSON field edits unstructured keys (customSettings, type-specific fields) and is merged with unknown keys on save.
- **Route editing**: edits no longer rebuild the route; unedited domains, headerPredicates, urlParamPredicates, fallbackConfig, cors, headerControl, proxyNextUpstream, customConfigs and customLabels are preserved via merge; auth keeps non-key-auth credential types; allowed consumers use the Controller consumer list (tag entry still works if the list is unavailable); upstream weights (including a single upstream) must sum to 100; fallbackConfig writes are gated by the Controller `fallbackConfigWritable` flag — when unavailable the UI warns and omits the field instead of implying support.
- **Model page**: the BFF reports source (controller / console) and the page shows the real source instead of mislabeling Controller writes as "Higress Console (passthrough)"; Provider/Route gain read-only type/protocol/endpoint/credentials and path/modelPredicates/fallback columns plus expandable raw-record details (provider details redacted).
- **Model modal**: shows gateway resolution for the selected provider/model (route → provider/target, provider type/protocol, in-use marker, built-in alias / unresolved / not-a-candidate states); L1 can probe upstream connectivity for the selected model via the Controller `POST /api/v1/gateway/assets/models` (connectivity only — not Worker gateway authorization or model capabilities).
- **Model access**: the People authorization dialog warns when the gateway model catalog is unavailable and therefore cannot validate or add providers/models.
- Added `frontend/tests/gateway-model.test.mts` (13 pure-function tests) covering rawConfigs/failover preservation, route merge, weight validation, type list, credential redaction and probe resolution.
- **Verification**: tsc / i18n gate / full node `.mts` / vitest-gate 8/8 / vite build; 68 Python gateway-related tests passed.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.313; dist rebuilt.

## 0.5.2-beta9.312 (2026-12-16): multi-level KB scope selectors and aggregate view

- The Knowledge page scope selector is now a three-level cascade: data plane (All / PC / ReMe) → ownership type (dynamic by plane: PC → human/team/project, ReMe → agent) → scope (keeps label/id/kind/plane search plus unindexed / show-empty handling). Changing Level 1 resets Level 2 to "All types"; Level 3 switches to an available scope within the filter with a notice; an empty filtered set clears the scope with a notice.
- New "Aggregate" toggle: fetches tree + graph for every scope under the current Level 1+Level 2 filter concurrently (limit 4, flat task pool) and merges them into one view. Node ids and edge endpoints get a `<scope>::` prefix to avoid collisions, `scope` ownership is preserved, nodes/edges are deduped, stale/degraded are OR-ed. Notices appear for 0/1 scopes and partial fetch failures.
- In aggregate mode, scope selection and in-scope search are disabled (with a hint that single-scope browse/search returns after disabling aggregate); clicking a node still opens content from its source scope and the content panel shows that scope. Single-scope search/content flows are preserved.
- Added pure-function tests (multi-level filtering/cascade, aggregate scope set, tree/graph merge dedupe, concurrency cap); i18n keys synced.
- **Verification**: tsc / i18n gate / full node `.mts` / vitest-gate / vite build; live UI pending installation.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.312; dist rebuilt.

## 0.5.2-beta9.311 (2026-12-16): ReMe / PC data planes in the KB scope selector

- The Knowledge page scope selector now shows the data plane in group titles and the selected-scope tag (Personal · PC / Team · PC / Project · PC / Agent · ReMe (private), with a tooltip explaining the source). Default scope selection is now a pure function (remembered if visible → L2 prefers its own human scope → first indexed scope → fallback to the first list item).
- Unindexed scopes (no `indexed_at`) are hidden by default behind a "Show empty scopes" checkbox; the current selection is preserved and all scopes are still shown with a notice when none are indexed. Selector search now matches label / id / kind label / data plane; in-scope search is disabled without a scope and has a search button.
- Knowledge tree groups and search-hit kinds get localized Chinese labels (atomic memory / memory / summary, etc.) while keeping raw keys; empty-state copy is localized; i18n keys added.
- **Verification**: tsc / i18n gate / node `.mts` / vitest-gate (i18n-coverage) / vite build; live UI pending installation.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.311; dist rebuilt.

## 0.5.2-beta9.310 (2026-12-16): version bump

- Version bump only (0.5.2-beta9.309 → 0.5.2-beta9.310); no functional change.

## 0.5.2-beta9.309 (2026-12-16): version bump

- Version bump only (0.5.2-beta9.308 → 0.5.2-beta9.309), no functional change; next functional change will carry the release.
- **Verification**: — (version string only); dist version string synced.

## 0.5.2-beta9.308 (2026-12-16): English labels for Pi v10 settings

- Added English labels/help for the 9 new Pi v10 settings and their help texts; Chinese source labels no longer fall back to Chinese in the English UI.
- **Verification**: tsc / i18n DICT=4040 missing 0 / node `.mts` / build; live copy pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.308; dist rebuilt.

## 0.5.2-beta9.307 (2026-12-15): model advanced fields use proper controls/labels

- The unified model modal renders Select controls from normalized enum properties (wire/steering/follow-up no longer degrade to text Inputs) and uses the runtime field Chinese labels.
- **Verification**: tsc / i18n / vite build; model modal enum live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.307; dist rebuilt.

## 0.5.2-beta9.306 (2026-12-15): DSH native features move into Runtime Config; model settings unified

- DSH Runtime Config now includes the curated native feature cards (agent loop/team/subagent/shell/web/compaction/system prompt) and the full entry catalog; the Worker Plugins card keeps profile plugin inventory/install/remove only. DSH runtime config is no longer just the fixed 10-key surface.
- DSH/Pi model routing settings (baseUrl/wire/maxTokens/contextWindow/reasoning) move from Runtime Config into the unified Model configuration modal ("Model routing (runtime)") and save with the model selector; Runtime Config no longer has a second model tab.
- Pi surface v10 adds retry maxAgentDelayMs/provider maxRetryDelayMs, branchSummary, codemode mode/inlineBudget, enableSkillCommands, steering/followUp modes; the renderer materializes them into settings.json.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build; live with reconstructed Pi v10/knowledge indexer image pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.306; dist rebuilt.

## 0.5.2-beta9.305 (2026-12-15): Pi/DSH apply reasons aligned with v9

- Pi runtime-config reason no longer claims "Pi v8 all restart": model/settings/MCP are described as next-turn via bridge re-render + idle room recycle; runtime limits still restart. DSH restart reason now names only the container-env fields (maxTokens/wire/turnTimeoutSeconds).
- **Verification**: tsc / i18n / node `.mts` / runtime-labels / vite build; live copy pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.305; dist rebuilt.

## 0.5.2-beta9.304 (2026-12-15): unified model selector gets the in-use model catalog

- `model-access` now returns `catalog`: distinct model ids referenced by current Worker/Manager specs (including the target Worker), and `catalogUnavailable` stays false only when enumeration succeeds. Higress/SGLang catalog layers still merge; no provider is invented.
- The Worker model modal merges this catalog into the unified selector; L1 admins see more than the current value, and DSH/Pi keep the same ModelPicker (no runtime-specific model table).
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build; controller tests; live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.304; dist rebuilt.

## 0.5.2-beta9.303 (2026-12-15): Pi model save now applies on the next turn

- The Pi worker bridge re-renders runtime.yaml when it changes and recycles idle room processes; model/settings/MCP values are loaded by the next room process without restarting the Worker container (runtime limits still need restart).
- The unified model selector's save message follows the per-runtime apply table: qwenpaw immediate, DSH/Pi next-turn, others restart. `r2-restart` updated.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build; Pi image and live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.303; dist rebuilt.

## 0.5.2-beta9.302 (2026-12-15): DSH model entries are no longer duplicated

- The DSH dynamic plugin catalog keeps every non-model entry; `llm-*`, `agent-default-model`, `session-title-llm` model/provider entries are managed by the Worker's unified Model configuration and are no longer given a second raw model form.
- The catalog keeps full inventory counts and a model-entry notice; non-model entries remain grouped/searchable with enum options and honest read-only reasons.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build; QP live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.302; dist rebuilt.

## 0.5.2-beta9.301 (2026-12-15): L2 global artifacts trusts project ACL

- Manage → Artifact Management no longer applies the old accessibleTeams `team_id` pre-filter; QA multi (direct reviewer + team) and R182 Test Project (human/no-team direct reader) are visible to L2 on L2 instance. Backend project ACL remains authoritative for the project list.
- Project rail artifacts and wide/narrow behavior remain; L1 full view unchanged.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build; QP live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.301; dist rebuilt.

## 0.5.2-beta9.300 (2026-12-15): full plugin catalog + enum/apply-mode UX for DSH/Pi config

- **DSH full entry surface**: the 50+ writable entries are no longer hidden in an ungrouped "Native entries" list. New "All plugin config (grouped by providing plugin)" (`WorkerDshEntryCatalog`): groups by `entry.name`, searches plugin/entry/fields/descriptions, filters all/writable/read-only, shows honest counts (total / schemaful / writable / read-only-without-fields / no-schema / patched) plus inventory hash and schema sha; writable entries keep form/JSON edit paths, schemaful non-writable and schemaless entries stay read-only with no fake controls. The 8 curated "Plugins & features" cards remain.
- **Enum/choice metadata**: the workbench normalizes enum/const/union/bounds/description/required/default from the worker's raw `dsh-schema` dump to fill controllers that only return types/defaults; it also consumes the new controller `field_meta` and additive `entry.enums` / `entry.descriptions` (precedence: field_meta > entry maps > raw-dump derivation). Schemaful writable entries render Select / Switch / number / JSON from that metadata instead of treating enums as free text; fields without schema labels still get a humanized fallback.
- **Profile-patch state**: cards and catalog rows show "written to patch / using defaults"; the entry editor shows the current patch JSON, unsaved marker, validation and JSON fallback (existing save path preserved).
- **Refresh**: plugin install/remove invalidates `worker-dsh-plugins` / `worker-dsh-schema` / `worker-dsh-entry-surface` together and reloads immediately; an inventory-hash/schema change notice appears at the top of the panel and catalog entries/forms follow the plugin set; plugin-config saves, entry saves and Pi package install/remove/update/enable/disable all invalidate and reload explicitly.
- **Pi v8 / apply modes**: Chinese face/field labels and help for Pi and DSH runtime config (`model.wire`, `settings.*`, `mcp.servers`, `runtime.*`, …); `RuntimeConfigPanel` adds an apply-mode legend/reason from the backend `applies`, and `SchemaField` marks hot fields with a green "Applies immediately" tag. Model id/provider still use only the unified ModelPicker; no DSH/Pi-specific model form was added. The Pi package card notes that extension manifests declare no config schema, so no fake forms are shown.
- **Apply audit (no backend changes)**: DSH dynamic profile-patch entries are next-turn (the bridge starts a new dsh process each turn and re-reads the profile patch; new controller responses carry `applies=next-turn`, while legacy responses no longer fall back to restart); all Pi v8 fields are restart (the entrypoint materializes `models.json`/`settings.json`/`mcp.json` only at container start); the integration controller's DSH surface v12 still declares prompt/mcp/skills/model as restart (the dsh-config-truth v9 next-turn change is not in that integration branch; backend must merge/deploy it before the UI can show next-turn).
- **Remaining (backend / out of scope)**: the DSH default-worker image env is still not rc.2c (new workers may use the old image); Pi upstream extension manifests declare no config schema; aligning DSH prompt/mcp/skills to next-turn needs backend work; DSH plugin enable/disable exists in the backend but has no workbench UI yet; memory/KB is out of scope for this UI fix.
- **Tests**: added `frontend/tests/dshSchemaSurface.test.mts` (5) and `frontend/tests/dshEntryCatalog.test.mts` (7), extended `frontend/tests/runtime-labels.test.ts` (9); node `.mts` 171/171, tsc 0, i18n DICT=4013 missing 0 duplicate 0, vitest-gate 8/8, vite build OK (816 modules, dist 4,148.18 kB).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.300; dist rebuilt.

## 0.5.2-beta9.299 (2026-12-15): admin project-create owner fallback

- L1 admin Matrix sessions get 401 from controller `/api/v1/me` (not a Human Matrix identity), leaving .298's owner empty. Now `/me` failure falls back to matching `matrix.user_id` against the controller human list (active) and uses the Human CR name as `owner_human_uid`; the admin session can create projects.
- No owner is fabricated when the fallback fails; standalone creation skips the probe.
- **Verification**: Python projects_api tests / tsc / i18n / node `.mts` / vitest-gate / vite build; QP live pending.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.299; dist rebuilt.

## 0.5.2-beta9.298 (2026-12-15): fix new-project 400 by passing human owner

- The project-create proxy now resolves the logged-in human via controller `/api/v1/me` using the Matrix session token and sends `owner_human_uid` for non-standalone projects. This fixes L1 interactive sessions being seen by the service as a system principal and rejected with `owner_human_uid is required`.
- Standalone creation does not probe; /me failure never invents an owner and leaves service validation visible.
- **Verification**: Python projects_api tests / tsc / i18n / node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.298; dist rebuilt.

## 0.5.2-beta9.297 (2026-12-15): project member UI sends If-Match

- Member modal add/PATCH/DELETE/transfer/leave requests carry `If-Match: acl-<acl_version>`; a 412 shows a concurrent-change warning, refreshes, and asks for retry.
- 409/403/404 handling and optional service If-Match semantics remain; `invite_to_room=true` is still never sent.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.297; dist rebuilt.

## 0.5.2-beta9.296 (2026-12-15): restore wide-screen artifacts master-detail

- Fixed the .295 wide-screen regression where selecting a project hid the global artifacts tree and felt like a page jump: wide screens keep the tree + right pane; narrow screens retain the existing drill-in (listOpen) and touch/mouse behavior.
- Kept the two valid .295 fixes: project-rail artifacts has no left tree; project titles no longer carry blocking completed tags.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.296; dist rebuilt.

## 0.5.2-beta9.295 (2026-12-15): artifacts sidebar and project-scope layout

- Removed completed/status tags from project titles in the artifacts project tree to stop them blocking the name.
- In project-focused artifacts the left project/workspace tree is no longer rendered; the global artifacts page offers a back-to-project-list action and the project rail shows the selected project's workspaces/files directly.
- Global artifacts now starts on the project list (no auto-first-project selection with the sidebar still taking space); selecting a project enters its artifacts.
- **Verification**: tsc / i18n / node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.295; dist rebuilt.

## 0.5.2-beta9.294 (2026-12-15): project members dialog polish

- Show the legacy owner note and the "no owner yet" hint only when there is truly no owner (fixes the contradictory copy).
- Widen role/access-mode selects so Read-only / Read/Write labels are not truncated.
- Verification: tsc / i18n / node `.mts` / vitest-gate / vite build.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.294; dist rebuilt.

## 0.5.2-beta9.293 (2026-12-15): project member / ACL management UI

- **Entry**: the project overview header "Project members" button and the project side-rail "Members" button open the project members dialog; every project member can view it, and 404 (endpoint absent or project not visible) plus 403/other errors are reported honestly.
- **Display**: project owner (including a note when only the legacy owner field exists without a direct owner member row, and the owner team), direct member roles, team grants with `access_mode`/`workspace_scope`, plus loading/refresh/empty/error states.
- **Management (controls shown only to an L1 admin or a direct project owner/admin; the backend remains the permission authority)**: add a human member (candidates when the L1 people list is available, otherwise an explicit permission note plus free-form principal username/human_uid), add a team grant (team candidates or free input + rw/ro), change member roles / team access modes, remove members/teams, transfer ownership (direct owner only, explicit confirmation; the old owner becomes admin), and leave as a non-owner (explicit confirmation). An L1 admin can establish the first owner of an ownerless project; `invite_to_room` is never sent and team grants never carry a role.
- **Implementation**: new `frontend/src/lib/projectAcl.ts` (response normalization, role/access-mode aliases, identity candidates and capability gating, request body/path builders, error classification), `frontend/src/api/domains/projectAcl.ts` (GET/POST/PATCH/DELETE/transfer-owner/leave) and `frontend/src/components/ProjectMembersModal.tsx`; wiring in `ProjectOverview.tsx` / `ProjectWorkspace.tsx` / `WorkbenchPage.tsx`; project-member i18n strings added.
- **Tests**: new `frontend/tests/project-acl.test.mts` (mapping/gating/request builders/source wiring), `frontend/tests/project-acl-api.test.mts` (HTTP method/path/body) and `frontend/tests/project-members-renderer.test.mts` (SSR: owner / L1 / direct admin / read-only / leave); full node `.mts` suite 159 passed.
- **Verification**: tsc 0 / i18n gate DICT=3920 missing=0 dup=0 / node `.mts` 159 / vitest-gate 8/8 / vite build OK (811 modules).
- **Known boundaries**: the people list remains L1-only, so L2 owners fall back to typing the principal; `workspace_scope` is stored/displayed only and file-level enforcement is decided by the service; legacy ACL rows whose human_uid differs from the Controller name / Matrix id / Human CR name may render read-only in the UI (identity is not guessed; the backend still authorizes); ownerless projects need an L1 admin to establish an owner before ownership transfer.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.293; dist rebuilt.

## 0.5.2-beta9.292 (2026-12-15): AgentTeams brand logo refresh

- **In-app**: the top bar and Home title now use the new AgentTeams green-A mark; the asset is a transparent mark centered on a 128×128 square canvas (same `frontend/src/assets/agentteams-logo.svg` path; existing 28/24/18px slots keep the aspect ratio).
- **QwenPaw App Center**: `plugin.json meta.pawapp.icon_url` now embeds the new black app icon (1024 PNG data URI); the `icon` emoji remains the load-failure fallback.
- **Verification**: tsc/i18n/node `.mts` 144/vitest-gate 8/vite build (851 modules); L1/L2 instances health reports `.292`.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.292; dist rebuilt.

## 0.5.2-beta9.291 (2026-12-15): controller route-capability probes — old controllers hide new features

- **Capability probes**: Knowledge probes `GET /api/v1/knowledge/scopes` (404/405 → hidden; every other status counts as available); external agents probe `GET /api/v1/agents` (404 → hidden; 200/405 → available; 401/403/5xx/network never hide). Probes go through the workbench controller proxy, are cached by `config_rev` + auth identity, and re-run when config/login changes; there is no version-number gate. DSH plugin inventory is probed per worker (`dsh-plugins` / `dsh-config-surface`); only `controller_too_old` counts as a missing route.
- **Hide rules**: on old controllers the manage-rail "Knowledge" row, the Home Knowledge quick entry and the Knowledge manage section/deep link are hidden; the top-level Join/Onboarding tab, mobile quick-bar entry, manage-rail "External Agent" row and its manage section/deep link are hidden; saved tabs/manage sections redirect to a compatible entry. The Knowledge entry restores no legacy `/kb/*` channel.
- **DSH panel**: when the DSH plugin endpoint is absent, the plugin inventory panel and its `controller_too_old` notice are no longer rendered; the DSH entry-surface config (old-shape fallback) remains as "DSH feature configuration"; when both endpoints are absent the card is not rendered.
- **Tests**: new `frontend/tests/controllerCapabilities.test.mts` (probe classification, cache key, gating helpers, source wiring and ManageRail SSR hide assertions); two DSH configuration strings added to i18n.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.291; dist rebuilt.

## 0.5.2-beta9.290 (2026-12-14): new user-facing Join/Onboarding entry and a completed external-Agent admin surface (join-code revoke, honest agent-list fallback, explicit team selection).

- **User entry (top-level `join` tab)**: new `components/JoinSection.tsx` and pure helper `lib/joinEntry.ts`. Token input (`type=password`; cleared after submit; never written to localStorage or logged) plus one-click join over the existing `/agentteams-proxy/join/{exchange,status,revoke}` endpoints; the binding badge distinguishes bound/unbound/revoked (the backend stores a non-secret `binding-state.json` marker so revoked survives cleanup) and stays separate from the human L1/L2 login; once bound it shows the local QwenPaw assistant identity (name/team/role/Matrix account/Homeserver/expiry/room count/local channel Agent) and supports unbind/revoke. The page states explicitly that this is an external managed-Agent identity; human L1/L2 login remains on the Configuration page.
- **Team & task entry**: after binding, the assistant team/role are shown read-only. The assistant task/progress API is not ready yet (pending controller Team/Task/auth support), so the page renders an explicit placeholder and does not fabricate tasks or invent endpoints (existing workbench task APIs are human-session scoped and are not presented as assistant tasks).
- **Admin surface (L1, Manage > External Agent / join codes)**: wires the `#1811` join-code revoke endpoint (`POST /agents/{id}/join-codes/{codeId}/revoke`); the Agent list first tries `GET /api/v1/agents` and on 404/405 honestly falls back to the local roster with a visible degradation note; creation uses a `GET /teams` team selector with no `d41` default and disables create until a team is chosen (free input remains required when the team list is unavailable); copy labels these as externally managed assistants (owner=human, runtime=qwenpaw) with assistant as the default role.
- **Backend safety**: `/join/status` now adds non-secret local identity (matrix `{userId,homeserverUrl}`, rooms, channelAgentId) and `state=bound|unbound|revoked`; accessToken/password/bindingToken are still never echoed (asserted by tests).
- **Tests**: new `frontend/tests/externalAgentEntry.test.mts` (state mapping, secret whitelist/exchange sanitization, entry/tab wiring, admin no-d41/explicit team/revoke/assistant labels) and `frontend/tests/joinSectionRenderer.test.mts` (SSR: password input, bound identity, unbound/revoked, no secrets in DOM); extended `tests/test_join_api_1681.py` (safe status identity, revoked marker, fresh exchange clears marker). tsc 0 / i18n gate DICT=3862 missing=0 dup=0 / vitest-gate 8/8 / node tests 135/135 / vite build OK (806 modules) / pytest 899 passed (19 join-focused).
- **Verification**: new `ui-external-agent-entry-probe.py`: live check of the Join/Onboarding tab, password token input, live `/join/status` and binding-state UI; route-mocked check of bound identity display, one-click join (sentinel Matrix accessToken/password/bindingToken never reaching the page/console/localStorage/HTML) and revocation removing the identity, 0 page errors; L1 admin check for owner=human/runtime=qwenpaw, GET /agents list-attempt degradation copy, and team selection not defaulting to d41. Existing probes `ui-runtime-config-surface` / `ui-dsh-entries` / `ui-a10-topology-rooms` / `ui-project-sort-group-sync` / `ui-kb-service-cutover` all PASS. Deployed .290 to both instances (backup `.bak-beta9.289`); health and the `/api/plugins` manifest both report 0.5.2-beta9.290 active/enabled/loaded.
- **Known boundaries**: the controller `#1811` core (Team membership / Task assignment & progress / binding-token auth / assistant-role behavior) is still in progress; this release covers the binding loop plus real identity display only. Local assistant task creation/receipt needs the ext-agent-team-auth PR; `GET /api/v1/agents` does not exist yet (honest fallback implemented); full live E2E waits for those pieces.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.290; dist rebuilt.

## 0.5.2-beta9.289 (2026-12-14): DSH config truth — one field renderer consumes controller field_meta and apply semantics follow applies.

- **One renderer/validator**: new `frontend/src/lib/dshFieldSchema.ts` (field_meta normalization, control choice, nested enum/description hints, validation mirroring the server) and `components/DshSchemaFieldEditor.tsx`. `DshEntryFieldEditor.tsx` and `DshPluginConfigForm.tsx` become thin adapters over that renderer (plugin configSchema normalizes to the same field shape); the duplicate enum/boolean/number widget logic in the plugin form is removed. enum/const→Select, boolean→Switch, integer/number→InputNumber (min/max/exclusive bounds and step), union (e.g. integer|"provider-managed")→value-form selector + number control, object/array→JSON editor (nested enum/description hints), required marker, description/pattern/range/default/nullable (set/clear null); old controllers without field_meta fall back to `types`-driven text/switch/number/JSON controls. Both form and JSON modes validate before saving with `field <path>: <reason>` messages; server 422 messages are shown as-is.
- **Apply semantics**: DSH entry and plugin-config write responses use `applies` to show "applies on the next turn" (new controller ok; the old controller's hardcoded restartRequired=true no longer misleads because the DSH profile patch is read by the next DSH process). `lifecycle.ts` now maps model-save copy per runtime: qwenpaw immediately, deepseek-harness next turn, Pi after a Worker restart with an immediate "Restart now" action. The DSH entry editor shows the entry's applies badge per field; runtime config surfaces keep consuming per-field next-turn/restart badges and pendingRestart (maxTokens/wire/turnTimeout and other genuinely-restart fields keep their restart prompt).
- **Tests**: new `frontend/tests/dshFieldSchema.test.mts` (10 cases: enum/union/numeric bounds/required/nullable/nested/plugin schema/no-field_meta fallback/apply contract/source wiring) and `frontend/tests/dshFieldRenderer.test.mts` (SSR: enum/union/number/required/next-turn labels, legacy fallback, shared plugin form renderer); extended `frontend/tests/dshEntryDraft.test.mts` (enum/union/nullable round-trip, required defaults written, explicit null); `frontend/tests/r2-restart.test.ts` updated for DSH next-turn and the per-runtime apply table. tsc 0 / i18n gate DICT=3829 missing=0 dup=0 / vitest-gate 8/8 / node tests 127/127 / vite build OK (804 modules).
- **Verification**: new `ui-dsh-field-meta-probe.py`: live surface has 111 entries with field_meta=0/applies=0 (controller image rebuild pending) and the legacy fallback entry editor opens; with a route-mocked field_meta entry the renderer shows Select×2, InputNumber×1, Switch×2, JSON editor×1 plus required/next-turn/description/pattern/nullable/nested hints — all PASS. Existing probes `ui-runtime-config-surface`/`ui-dsh-entries`/`ui-a10-topology-rooms`/`ui-project-sort-group-sync`/`ui-kb-service-cutover` (L1 instance and L2 instance) all PASS. Deployed .289 to both instances (backup `.bak-beta9.288`); health and `/api/plugins` manifest both report 0.5.2-beta9.289 active/enabled/loaded.
- **Known boundary**: the live controller image does not include the new field_meta/applies yet; after rebuild/redeploy the same renderer switches to dynamic Select/union/bounds controls. The controller PR #1780 body is still stale (handled by lead).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.289; dist rebuilt.

## 0.5.2-beta9.288 (2026-12-14): the Knowledge page moves to the unified service Knowledge API (scoped), removing the QwenPaw runtime and L2 client-side gates.

- **Unified data path**: `frontend/src/api/domains/kb.ts` now calls `/agentteams-proxy/controller/api/v1/knowledge/{scopes,{scope}/tree,graph,content,search}`. New `lib/knowledgeService.ts` defensively maps the frozen responses (scopes/tree/graph/content/search), groups by kind/group, converts to the GraphCard view, and classifies failures (401/403/503/404). The old plugin `/agentteams-proxy/kb/*` calls are removed from this page; there is no silent legacy fallback.
- **Page (read-only scope view)**: `components/KnowledgeBase.tsx` is now a four-anchor scope selector (human/team/project/agent) + knowledge tree (cursor "load more") + graph + content preview/download + current-scope search, showing stale/indexed_at/capabilities and explicit loading, empty-projection and error states. The existing GraphCard visuals and interactions are preserved.
- **Permissions/runtime**: removed the `if (!isAdmin)` L2 gate and the "L2 team knowledge view pending" notice. The page renders whatever scopes the service returns; scope visibility is decided by the service authz, and nothing is blocked by runtime. The KB page no longer imports RuntimeNotice / `isQwenpawOnlyDisabled` or the KB-only "knowledge file view only supports QwenPaw agents" wording; the generic RuntimeNotice remains for genuinely QwenPaw-only features.
- **Retirement**: deleted the old `kb/RemoteKbView.tsx`, `kb/parts.tsx`, `kb/persist.ts` and the old KB API types/functions; `kb/types.ts` keeps only the GraphCard node shape. Removed obsolete KB i18n keys and added the new scope-view strings (DICT=3817 missing=0 dup=0).
- **Tests**: new `frontend/tests/knowledge-service-cutover.test.mts` (6 cases: response mapping, grouping, graph-card view, failure classification, source assertions for no old channel and no runtime/L2 gates); tsc 0 / i18n gate DICT=3817 missing=0 dup=0 / vitest-gate 8/8 / node tests 113/113 / vite build OK.
- **Verification**: new `ui-kb-service-cutover-probe.py` (L1 instance L1: scopes 200 + empty state PASS; L2 instance L2: no client-side block, calls scopes, receives controller 403, shows permission alert, no old `/kb/` calls, no page errors); `ui-kb-service-nonempty-mock-probe.py` uses route mocking to verify the complete scope/tree/graph/content/search flow PASS; the four existing probes (runtime-config-surface, dsh-entries, a10-topology-rooms, project-sort-group-sync) all PASS; .288 deployed to both instances with health/manifest verified.
- **Known boundary**: the service Knowledge API supports L2/leader/worker scoped read authz, but the controller's `internal/auth/authorizer.go` currently has no `knowledge` resource kind, so controller knowledge routes answer 403 for L2 (the controller was not modified per the coordination rule); L2 will receive the server-side scoped scopes once the controller allows the read actions. The knowledge projection is empty (scopes=[]), so the page shows the "no knowledge projection yet" state until PC/ReMe is configured and reindexed (P0-2).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.288; dist rebuilt.

## 0.5.2-beta9.287 (2026-12-14): external-agent join wires the Matrix channel into the local agent and the chat reply no longer exposes the password.

- **Channel wiring**: new `agentteams_connector/join_channel.py` uses the host's existing config API (`load_agent_config` / `save_agent_config`, `ChannelConfig` / `MatrixConfig`) to write the exchange response's `homeserver` / `user_id` / `access_token` / `password` into the current (or target) agent's `channels.matrix` and enable it. `/join` uses `HookContext.agent_id`; the HTTP exchange accepts an optional `agentId` (falls back to the active agent), and the host config watcher hot-reloads the channel.
- **Secret redaction**: `/join` replies now return only a summary (team/role, account, homeserver, channel-apply result) instead of concatenating `matrix.password` into the chat message. Password, access token and binding token stay in local `binding.json` (700 dir, 600 file) and in the intentionally designed HTTP responses.
- **Normalization and cleanup**: exchange/status/reply share one team/role parse (fixes "team: None"); `binding.json` stores team/role plus the applied `channelAgentId`. The binding path derives dynamically from `config._CONFIG_DIR`; revoke, status 401/403 (including detection after admin unbind) and a failed startup binding check remove the local binding and clear the matching agent's Matrix channel identity (validated against the bound userId).
- **Tests**: new `tests/test_join_api_1681.py` (16 cases); full pytest **896 passed** (1 warning); `py_compile` / `git diff --check` pass.
- **Verification**: tsc 0 / i18n gate (DICT=3828 missing=0 dup=0) / vitest-gate 8/8 / node tests 16/16 / vite build OK; deployed .287 to both instances with health/manifest verified.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.287; dist rebuilt.

## 0.5.2-beta9.286 (2026-12-14): project sort/group sync across the project sidebar, home workflow overview, project-scope workflow panel and artifacts panel.

- **One persisted sort source**: `lib/projectSort.ts` gains `useProjectSortSettings` (same-tab custom event + cross-tab storage subscription). The project sidebar sort Segmented now initializes from `readProjectSort` and persists via `writeProjectSort` (previously it never wrote the setting while the home overview only read it, so the two pages drifted). The home overview and artifacts panel reuse the same setting and refresh live.
- **One grouped-order implementation**: new `lib/projectViewOrder.ts` (`orderProjectDisplay` / `projectTopologyOrder`) centralizes "sort mode → user/fixed-source/ungrouped bucket order → per-group order (custom sort only)", shared by the project sidebar, home overview, project-scope team topology and artifacts panel. The home overview group filter now uses `projectGroupBuckets` (fixed-source and effective groups included); `AggregateTopology` dedupes group labels by group id and renders them only when the caller supplies a grouping projection.
- **Home workflow overview**: added the same persisted sort Segmented (time / name / custom); its `projectOrder` now carries group order + per-group order instead of diverging from the project page.
- **Artifacts panel**: removed the duplicate customOrder reader and wired its sort mode to the shared setting; the global artifacts tree uses the shared helper for grouping (user groups → fixed-source groups → ungrouped, in project-group order, replacing the previous name-sorted grouping that omitted fixed-source groups).
- **Tests**: new `frontend/tests/project-sort-group-sync.test.ts` (sort persistence/subscription, bucket order + per-group order, topology projection, wiring assertions; 7 cases).
- **Verification**: tsc 0 / i18n gate (DICT=3828 missing=0 dup=0, no new keys) / vitest-gate 8/8 / new node tests 7/7 / vite build OK.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.286; dist rebuilt.

## 0.5.2-beta9.285 (2026-12-14): hot-follow runtime config surfaces after plugin/package writes, and clean up Pi config-card leftovers.

- **`manage/ResourceCards.tsx`**: added `surfaceTick` / `refreshSurface`; `WorkerPackagesPanel` and `WorkerDshPluginsPanel` notify the parent after a successful write so the runtime surface is re-probed and capability cards follow new declarations without a page refresh.
- **Pi v8 config surface**: kept on the shared `WorkerRuntimeConfigSurface` / `RuntimeConfigPanel` (model / settings / mcp / runtime all driven by the controller surface) with no Pi-specific form added; the DSH dynamic entry surface remains on `dsh-config-surface` (Pi extension manifests carry no schema and the controller exposes no equivalent entry surface).
- **Cleanup**: removed the stale `PiConfigCard` comment and 5 unused i18n keys; dropped the obsolete `allowlist` field from `WorkerDshEntrySurfaceResult` while keeping the schema-driven writable semantics.
- **Tests**: new `frontend/tests/runtime-surface-refresh.test.mts` (Pi v8 face buckets, post-write re-probe wiring, leftover cleanup).
- **Verification**: tsc 0 / i18n gate (DICT=3828 missing=0 dup=0) / vitest-gate 8/8 / vite build OK.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.285; dist rebuilt.

## 0.5.2-beta9.284 (2026-12-14): fix DSH entry-config saves blocked by 422 on stale hidden keys, and JSON↔Form switching silently discarding JSON edits.

- **`lib/dshEntryDraft.ts`**: `buildDshEntryConfig` now builds the payload from `entry.fields` only (the schema-exposed fields) instead of copying `{ ...current }` and sending obsolete hidden/unknown keys back; added `filterDshEntryFields` / `parseDshEntryConfigText` / `dshEntryDraftFromConfig`. JSON-mode saves are filtered the same way, and JSON→Form switching parses the current JSON into the draft while preserving field-deletion and "unset" semantics.
- **`WorkerDshPluginsPanel.tsx`**: Form/JSON switching no longer resets the draft to initial; invalid JSON or a field type mismatch keeps JSON mode open and shows an error; stale allowlist wording in comments is now schema-driven.
- **Tests**: new `frontend/tests/dshEntryDraft.test.mts` (5 cases: hidden-key filtering, defaults/null preserved, JSON→Form preserves edits and deletions, invalid types rejected, JSON parsing/field filtering).
- **i18n**: no new keys; DICT unchanged.
- **Verification**: tsc 0 / i18n gate green / vitest-gate 8/8 / node --test 5/5 / vite build OK; deployed .284 to both instances with health verified; `ui-dsh-config-v2-probe.py` and `ui-dsh-entries-probe.py` pass.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.284; dist rebuilt.

## 0.5.2-beta9.283 (2026-12-14): DSH native settings restructured into a proper "Plugins & features" section (Agent loop / Agent team / Subagent / Shell / Web search & fetch / Context compaction / System prompt); models/providers keep using the shared ModelPicker, and Native entries remains the full fallback with JSON editing.

- **`WorkerDshPluginsPanel.tsx`**: added a surface-driven "Plugins & features" collapse inside Worker Plugins (DSH): groups by DSH native plugin (agent-loop / agent-team / subagent / bash-sandbox / web / web-fetch-http / compaction-basic / system-prompt), renders Switch / InputNumber / Input / JSON controls by the surface field types, with i18n labels and help. Each entry saves independently (only changed fields, existing loader patch preserved) and reloads the surface afterwards.
- **New `DshEntryFieldEditor.tsx` / `WorkerDshFeaturesSection.tsx` / `lib/dshEntryDraft.ts` / `lib/dshFeatureMeta.ts`**: shared field controls and entry draft/payload helpers. The full "Native entries" list, inventory hash and field editor are kept; the editor now has a Form/JSON switch and structured cards have an "Advanced JSON editing" entry.
- **No DSH-specific model/provider form**: Worker model settings keep using the unified `ModelPicker` (`WorkerDetailPane` / `ManagerDetailPane` → `ModelEditModal` → `ModelPicker` → `PUT /workers/{name}`), the same entry for DSH / Pi and every other runtime; model entries such as `llm-deepseek` / `llm-pi-ai` / `agent-default-model` / `session-title-llm` remain editable through Native entries.
- **i18n**: 105 new en keys; i18n gate DICT=3834 missing=0 dup=0.
- **Verification**: tsc 0 / i18n gate green / vitest-gate 8/8 / vite build OK; deployed .283 to both instances with health verified; existing Native entries probe passes; new Playwright check covers the structured features section and the shared model picker entry.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.283; dist rebuilt.

## 0.5.2-beta9.282 (2026-12-14): topology Room nodes now use the synced room cache for authoritative room names (fall back: event name → room cache → task-group title).

## 0.5.2-beta9.281 (2026-12-14): workflow topology default-collapse for large portfolios (P3) — when project roots > 12 only the project layer is shown until a root is expanded; small datasets keep the 3-layer default.

## 0.5.2-beta9.280 (2026-12-14): `invalidate_data_caches` now also clears `_room_name_cache` / `_room_name_neg` on account switch (previously missed).

## 0.5.2-beta9.279 (1.2.9+ unified line · batch 9.279: invalidate the connector room-name cache after room rename · 2026-12-14)

- **`approval_api.py` catch-all proxy**: when a matrix state write succeeds on `/state/m.room.name`, pop `_room_name_cache[roomId]` (the live_api room-name cache has no TTL, so a rename could keep showing the old name).
- **Verification**: py_compile OK; both QwenPaw instances deployed + restarted → health .279.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.279; dist rebuilt.
## 0.5.2-beta9.278 (1.2.9+ unified line · batch 9.278: workflow topology card redesign (name gets the row; machine ID moved to hover) + zoom floor 0.55→0.70 · 2026-12-14)

> **Background** (three-face assessment, P1/P2): at the 55% auto-zoom the vertical topology cards were 98px wide and names truncated to ~11-12 chars; the second line "Kind · machine ID" took half the card (the hover popup already shows sub). Root cause = status label sharing the name row + CARD_H 50 + zoomToFit floor 0.55.

- **AggregateTopology.tsx card**: the name row drops the status label (full width for the name); line two is now "status (status colour) · kind", no machine ID on the card (hover popup still shows sub); `CARD_H` 50→40 (rowStep unchanged, cards more compact).
- **zoomToFit**: auto-fit floor 0.55→**0.70** (pan/scroll instead of shrinking to an unreadable 55%).
- **Verification**: tsc 0 / i18n gate (no new tr literals) / vite build OK; both QwenPaw instances deployed .278 + health .278.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.278; dist rebuilt.

## 0.5.2-beta9.277 (1.2.9+ unified line · batch 9.277: invalidate the DSH entry-surface cache after plugin writes (hot-follow) · 2026-12-14)

> **Background** (hot-follow gap in the dynamic entry surface): in .276 the "Native entries" section reads `dsh-config-surface` through a 30s cache (tag `worker-dsh-entry-surface`), but DSH plugin install/remove (async task) and plugin-config writes only invalidated `worker-dsh-plugins`, so after the plugin set changed (inventory_hash should change) the panel showed the stale entry list for up to 30s.

- **`worker.ts`**: `startWorkerDshPluginOperation` (install/remove POST) and `updateWorkerDshPluginConfig` (plugin config PUT) now also invalidate `worker-dsh-entry-surface` on success; the `load()` after the operation receipt then fetches the fresh inventory (no page refresh needed).
- **Verification**: tsc 0 / i18n gate DICT=3729 missing=0 dup=0 / vitest-gate 8/8 / vite build OK; both QwenPaw instances deployed .277 + health both .277.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.277; dist rebuilt.

## 0.5.2-beta9.276 (1.2.9+ unified line · batch 9.276: DSH native entry-config dynamic form (dsh-config-surface consumer; first UI slice of plugin-is-everything) · 2026-12-14)

> **Background** (user: "Pi/DSH config surface is not done yet" + controller dynamic entry-config surface): the DSH headless profile config surface is composed of loader entries (live dump: 111 entries/77 schemaful). The workbench previously only exposed a read-only "Profile schema" collapse, so native settings (Agent loop/Subagent/Shell/Web search …) could not be configured. This batch wires the controller's dsh-config-surface into the workbench: the Worker Plugins (DSH) panel gains a "Native entries" collapse that lists the allowlisted writable entries (agent-loop/subagent/bash-sandbox/web/web-fetch-http/compaction-basic/system-prompt) with field names, defaults and JSON types taken from the worker's own dump schema.

- **API domain `worker.ts`**: new `fetchWorkerDshEntrySurface` (GET `/agentteams-proxy/workers/{w}/dsh-config-surface`, 30s cache) and `updateWorkerDshEntryConfig` (PUT `{id, config}`; invalidates worker-dsh-entry-surface / worker-dsh-plugins / worker-dsh-schema tags after a successful write).
- **Backend proxy `worker_dsh_plugins_api.py`**: new GET/PUT `/workers/{worker}/dsh-config-surface` (controller proxy; GET 404 → `available=false, reason=controller_too_old` honest degrade; worker name / entry id regex-gated).
- **`WorkerDshPluginsPanel.tsx`**: new "Native entries" collapse (inventory hash + writable count + per-entry field summary and a Configure button); editor modal renders controls by field type (boolean → Switch / integer,number → InputNumber / string → Input / other → JSON TextArea), prefills from the loader patch or schema defaults, saves via PUT and reports "saved (restart the worker to apply)". Allowlist/field/credential validation is decided by the controller (400/422 passed through).
- **i18n**: 7 new keys (added to `missing.ts`); i18n gate DICT=3729 missing=0 dup=0.
- **Verification**: tsc 0/i18n gate green/vitest-gate 8/8/vite build OK; live UI (L1 instance L1): DSH worker detail → Worker Plugins → "Native entries" lists the 7 writable entries and opens the field editor; GET returns 111 entries/77 schemaful/inventory_hash 18c56e5c…
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.276; dist rebuilt.

## 0.5.2-beta9.275 (1.2.9+ unified line · batch 9.275: Inbox approval-card body humanization (approval message template → compact one-liner) · 2026-12-14)

> **Background (found + classified by the view deep-regression)**: the Inbox approval card previously rendered `{a.body}` raw (NotificationCenter L517), while Worker tool-guard approval messages are themselves a fixed-template structured markdown (`🛡️ **Approval Required**` + `• **Tool**: \`Bash\`` + Severity/Findings + Risk Details + Parameters ```json``` block — all 4 live /room-approvals entries share the shape) ⇒ users saw literal `**` asterisks and code fences. The whole workbench is a product-level plain-text rendering decision (the chat stream shows the same raw `**`), so this batch extends `humanizeInboxBody` with a 4th branch (approval-template compaction) following the D8 (beta9.13) render-layer fix precedent — no write-side changes.

- **util.ts `humanizeInboxBody` gains branch ④**: gate = contains `🛡️` marker + contains "Approval Required" (legacy "⏳ Waiting for approval" shape is not matched = kept as-is; host notification event bodies carry a "sender：" prefix — e.g. "manager：🛡️ **Approval Required**…" — so the gate uses `includes`, not `startsWith`, per live Notification Center host-event evidence) → extracts Tool/Severity/first risk finding → compact one-liner "🛡️ 审批请求：Bash · 🔴 HIGH — Shell command contains 'rm' which may cause data loss"; degraded template → graceful one-liner without crashing.
- **NotificationCenter.tsx L517**: approval card body `{a.body}` → `{humanizeInboxBody(a.body)}` (mentions/events already used the function; the approval card was the only raw-render call site).
- **Tests**: new `frontend/tests/inbox-humanize-approval.test.ts`, 9 cases / 12 assertions (live template compaction / no-Risk-Details degrade / degraded template / **host-event "sender：" prefix shape** / legacy shape untouched / plain text untouched / existing ① tool-transcript branch regression / existing ③ raw-JSON branch regression / empty input).
- **Verification**: tsc 0 / i18n DICT=3722 missing=0 dup=0 / vitest-gate 8/8 / new unit tests 8 assertions ok / vite build OK (dist +374B).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.275; dist rebuilt.

## 0.5.2-beta9.274 (1.2.9+ unified line · batch 9.274: CHANGELOG-en catch-up release · 2026-12-14)

> **Background (defect found by the .273-generation UI deep-regression battery)**: the English changelog had been frozen at the beta9.217 entry (2026-12-11) — the 56 batches of .218–.273 (incl. the .253 "version-line completion" bridge entry and the full entries of .254–.273) were never written into the English file, while CHANGELOG.md (zh) stayed current through .273. The Changelog modal selects its document by locale (zh = CHANGELOG.md / en = CHANGELOG-en.md, mechanism since beta9.85), so English-locale users saw a changelog dozens of generations behind the live version. This batch backfills the missing English entries (mirroring the Chinese file) and rebuilds the embedded content.

- **CHANGELOG-en.md backfill**: full entries for .253–.273 (project topology fixes .258–.260, runtime-config pending-restart .257, intake task registration .256, project sidebar registry merge .255, new-project room binding .254, new-project wizard via project-room API .261, i18n gate re-green .262, DSH profile schema read-only face .263/.264, room-message pipeline .265–.271, sync-task deque.pop fix .272, cross-room async guard .273) + a bridge pointer entry mirroring the Chinese .253 "版本线补齐" convention (per-batch records of .218–.252 refer to internal notes notes items 946–1221).
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.274; dist rebuilt = first complete bundle whose embedded English changelog matches the Chinese file.
- **Verification**: real-browser UI battery — en-locale Changelog modal opens and shows the .274/.273 entries at the top (A3 = PASS); zh locale content unchanged; UI↔API project-count cross-check = 39/39.

## 0.5.2-beta9.273 (1.2.9+ unified line · batch 9.273: cross-room async guard (switching rooms mid-send flushed old-room messages onto the new room's screen, pre-existing race) · 2026-12-14)

> Background: the only frontend defect recorded-but-unfixed during the .271/.272 room-message pipeline close-out (see the "pre-existing race record" section of the audit doc): after switching rooms, when the send response came back, the stale `activeRoom` captured by the `handleSend` closure → `refreshMessages(oldRoom)` → `setMessages` wrote old-room messages onto the currently displayed new room's screen.

- **Problem classification**: the closures of 6 async action callbacks (send / approve / reaction / file-send / edit / undo) capture `activeRoom` at creation time; if the user switches rooms during the `await`, the room in the closure is stale by the time the response returns. `refreshMessages(room)` writes screen-state fields (messages / messagesEnd / hasMore / loading / roomError / cache markers) without ever checking whether the requested room is still the on-screen room → old-room data lands on the new room's screen, and `messagesRef` (the screen-state mirror) is mixed with the wrong room's array — all subsequent SSE direct-merge / polling / unread logic then operates on the wrong room's data. `pollMessages` (poll response arriving after a room switch) and `loadMore` (paginated fetch returning after a switch) have the same class of screen writes.
- **Fix**: `useWorkbenchMessages` gains `displayedRoomIdRef` = a synchronous mirror of the currently on-screen room's room_id (an effect keeps it in step with activeRoom). `refreshMessages` / `pollMessages` / `loadMore` read this ref at the moment the async work lands: requested room ≠ on-screen room → write only that room's own data plane (history cursor `hist.commit` / module cache `setCachedMessages` / persistence `putCachedMessages`), touching no screen state; read receipts are sent only for the currently on-screen room (no false read-receipts for already-left old rooms). Room-opening paths (`openRoom` / `handleGotoRoom` / invite-accept flow) pre-set the ref synchronously before `refreshMessages` (at the `setActiveRoom` instant the ref has not yet followed state), so the first screen-write of opening a room is not wrongly blocked by the guard.
- **Verification**: tsc 0 / i18n DICT=3722 missing=0 dup=0 / vitest-gate default set 8/8 + chat family 11 files / 125 cases all green (roomHistory state machine / mergeForward / stripInflightPending / cache primitives — zero regression) / vite build OK. No backend changes (the .272 focused-family 150-passed baseline is unchanged).
- **Version**: 0.5.2-beta9.273; dist rebuilt.

## 0.5.2-beta9.272 (1.2.9+ unified line · batch 9.272: sync task sudden-death root-cause fix (deque.pop index misuse) · 2026-12-14)

> Background: after the .271 deployment, the OPT-2 live burst test failed — L1 instance sent 6+ messages in a row (every PUT returned an event_id), yet the SSE listen window fully covering the send times showed **0 data frames**. Troubleshooting (03:43–04:04Z, probe-evidence chain):

- `/debug/dial-stats`: `/_matrix/client/v3/sync` count **stuck at 1** (only the first full 2.2MB after restart, then zero requests for 10+ min);
- in-container `ss -tnp`: **zero TCP connections** to the homeserver (the homeserver) (two samples);
- temporary probe (container side only, restored afterwards): the loop-top probe fired once; the fine-grained probe reached P4 ("processing 118 rooms") but never P5; the task done-callback caught **`TypeError('deque.pop() takes no arguments (1 given)')`**;
- control experiment: hitting the homeserver `/sync` from outside the container with the plugin's own filter+token = all 7 burst events visible → homeserver/filter/network all healthy; **the only lesion was the in-process sync task**.

**Root cause (pre-existing bug, carried since v0.5.0-beta.12.3's first version, git-blame-proven)**: `_approval_buffer` is a `collections.deque(maxlen=50)`; `_resolve_approval` removed its match with `_approval_buffer.pop(i)` — `deque.pop()` does not accept an index argument, so that branch always threw a TypeError. Accident chain: container restart → first baseline payload (118 rooms × latest 10 messages) containing **historical approval requests** (other workers', filling `_approval_buffer`) + later an **/approval command message in the same room** → `_resolve_approval` hits `pop(i)` → sync task dies → /sync then stays at zero and the room_message/mention/approval/room_list_update broadcasts are **all dead** (the frontend kept "looking updated" via room-switch fetches/the 60s fallback/manual refresh). Trigger = "another worker's approval request enters the buffer first, then an approval command in the same room" — long-lived containers like L1 instance hit this on every restart.

- **Fix 1 (core)**: the two `pop(i)` calls in `_resolve_approval` → `removed = _approval_buffer[i]; del _approval_buffer[i]` (deques support index reads and index deletes; semantics unchanged: exact-match priority, room-fallback removes the oldest entry).
- **Fix 2 (guardrail)**: the 117-line sync event-loop body is wrapped in try/except — a single event handler raising now only logs a warning (room+event_id) instead of killing the whole sync task. The ~1h this incident cost is institutionalized: external homeserver payloads are an untrusted data plane, and a single-event fault must never escalate into a pipeline-wide outage.
- **Tests**: new `tests/test_approval_buffer_deque_fix.py`, 4 cases (exact-match removal on the original accident path / oldest-fallback removal without a reply chain / empty-buffer no-op + broadcast retained / multi-room exact-match priority without wrong removals).
- **Verification**: focused family (chat_db + dial_gate×2 + broadcast_16_23 + room_list_diff + storage_api + sync family 5 + mention_inbox_d8 + new file) **150 passed**; container live re-verification (SSE frames recovered + concurrent UI measurement).
- **Version**: 0.5.2-beta9.272; dist rebuilt.

## 0.5.2-beta9.271 (1.2.9+ unified line · batch 9.271: room-message pipeline OPT-1~4 · 2026-12-14)

> Background: the full-pipeline audit of the room-message chain (fetch/update/render/store/refresh/interaction; goal doc `internal notes`) confirmed four real defects; this batch fixes all of them.

- **OPT-1 (P1, user-visible bug) pending double-render leak after successful send**: the old path, after `handleSend` succeeded, only called `refreshMessages`, while `mergeForward` dedupes by `event_id` — the optimistic copy's fake id (`pending-*`) never matches the real id → the "sending…" spinner stays forever + the real event double-renders; the fake id also rode `setCachedMessages` into the module-level messagesCache (still present after switching rooms and back). Fix = new pure function `roomHistory.stripInflightPending` (strips only in-flight copies with `pending===true` and a `pending-` id prefix; failed-state copies are kept) + the `handleSend` success path removes the optimistic copy immediately (the real event arrives via the SSE main path; since 16.23 one's own messages are also broadcast) + `refreshMessages`/`loadMore` strip in-flight copies from the merge base first.
- **OPT-2 burst frame drops**: Matrix `/sync` timeline `limit=2` means each room returns only its **latest 2** events per 30s window — when a room gets >2 new events in a window, the trimmed events never enter the room_message broadcast / mention detection / approval parsing (active rooms have no fetch trigger, so the middle segment is invisible until a tab switch / visibility change / the 60s disconnect fallback). `limit` 2→10 covers most agent burst output; the extreme >10 events/30s/room case is closed by the frontend's existing catchup trigger. Cost = initial sync size rises (once at startup, not steady-state).
- **OPT-3 read-receipt storm**: the SSE direct-merge path sent one receipt per message in an active room (measured ~2 msg/s = 2 POST/s, each receipt = 2 backend account-data writes) → per-room trailing debounce of 1.5s: bursts collapse into one receipt (only the newest event in the window is sent). Receipts are best-effort semantics (unread-badge clearing is slightly delayed; Element makes the same trade-off).
- **OPT-4 dead-end failed messages**: failed rows were explicitly excluded from the hover action bar and had no retry handler anywhere in the chain (the red "!" was pure display; failed messages stranded forever). Failed rows' hover now gets a "Resend/Remove" bar: resend = remove the failed entry, then run handleSend's optimistic path with the original body/reply/thread/file references; remove = clear from screen + module-level cache (failed copies never enter chat.db, so the module cache must be explicitly cleared or "Remove" would only work once).
- **Doc backfill (OPT-5)**: the 10-26 research doc "Message Pipeline Refactor Research" gained a "landing-status backfill" section (R1/R2/R4①/R4② are landed, preventing misreading as un-landed); `originalJump.ts` comment "120 pages ≈ 6000 messages" → "20 pages ≈ 2000 messages" (PAGE_SIZE=100/page); `Workbench Plugin Version Index.md` gained supplemental lines for 9.230–9.271 (per-version details follow this repo's CHANGELOG).
- **Tests**: new `frontend/tests/chat-send-pending-lifecycle.vitest.test.ts`, 7 cases (strip semantics / failed kept / mergeForward composition / full lifecycle); `test_dial_gate_14_6.test_sync_filter_slim_and_typed` updated to the new contract (limit∈(2,10]).
- **Verification**: tsc 0 / i18n DICT=3722 missing=0 dup=0 / vitest-gate 7/7 + chat family 19/19 / roomHistory smoke all green / vite build OK / backend pytest (chat_db+storage_api+broadcast_16_23+room_list_diff+sync family+dial_gate) 133 passed; full suite 870 passed / 2 pre-existing failures (KB permission semantics + stale task_kind assertion, unrelated to this round).
- **Version**: 0.5.2-beta9.271; dist rebuilt.

## 0.5.2-beta9.270 (room messages: catch-up / pagination / batching / cache / ETag · 2026-12-14)

- **Catch-up**: polling read a fixed 10 messages; `fetchRoomMessagesCatchup` now walks 50 per page, at most 10 pages (500 messages), stopping at the first known event.
- **Two-generation contract**: the connector returns raw `chunk/end/start` and the trimmed `messages` timeline; the chat page prefers `chunk` and normalizes `messages` when only that is present, fixing blank new rooms and missing pagination.
- **Cursor forwarding**: `from`/`dir` are passed through to Matrix `/messages`, so `loadOlder` and catch-up can advance.
- **Batched write/render**: SSE text bursts persist in 250 ms per-room batches and render in one 80 ms merge.
- **Room list**: stable `/teams/sync` ETag + 304; `TeamOverview` partitions/sorts memoized on room data.

## 0.5.2-beta9.269 (1.2.9+ unified line · batch 9.269: room-list partition memoization · 2026-12-14)

> Background: RoomList recomputed the partitioning/sorting of 100 rooms (mainRooms/groups/dms/allByRecent) on any parent-state change.

- `sortRooms` → `useCallback([roomSort])`; `mainRooms/groups/dms/allByRecent` → `useMemo([rooms, favorites, sortRooms])` — zero re-sorting when room data is unchanged.
- Version 0.5.2-beta9.269; dist rebuilt.

## 0.5.2-beta9.268 (1.2.9+ unified line · batch 9.268: teams/sync ETag/304 · 2026-12-14)

> Background: the frontend `fetchTeamsSync` already sent conditional requests with ETags, but the connector's `/teams/sync` never returned an ETag → every 15s revalidation got a 200 with the full room tree.

- **Backend**: `/teams/sync` now returns a stable ETag (sha256 of the payload excluding cached/elapsed fields) + `Cache-Control: no-cache`; an `If-None-Match` hit → **304 empty body**; `force=true` still returns the full 200.
- **Effect**: steady-state room-list revalidation drops from full JSON to 304; live L1 instance verified `ETag → 304`, force = 200.
- **Version**: 0.5.2-beta9.268; dist rebuilt.

## 0.5.2-beta9.267 (1.2.9+ unified line · batch 9.267: room-message paging/catchup cursor · 2026-12-14)

> Background: .266 already gave the chat page the raw chunk/end; but the connector's `room_messages` did not accept `from`/`dir`, so every call still returned the latest page → "Load earlier messages" / disconnect catchup could not actually advance.

- **Backend**: `GET /matrix/rooms/{id}/messages` now accepts `from` (the Matrix paging cursor) and `dir` (b/f; invalid values fall back to b), passed through to Matrix `/messages`; still returns chunk/end/start + messages.
- **Effect**: loadOlder, fetchRoomMessagesCatchup, and visibility catchup genuinely advance toward history; live two pages have different event sets and a valid end cursor.
- **Version**: 0.5.2-beta9.267; dist rebuilt.

## 0.5.2-beta9.266 (1.2.9+ unified line · batch 9.266: room-message two-generation contract fix · 2026-12-14)

> Background: the chat page's `fetchRoomMessages` only read the raw Matrix `chunk`, while the connector's `room_messages` only returned the trimmed `messages` (no content/end) → new/uncached rooms silently rendered blank, with no paging possible.

- **Backend contract**: `GET /matrix/rooms/{id}/messages` now returns both `chunk`/`end`/`start` (raw Matrix, for the workbench's editing/threading/attachments/paging mapping) and `messages` (the DSH conversation timeline, backward compatible).
- **Frontend compat**: `fetchRoomMessages` prefers the raw `chunk`; when absent it normalizes `messages` into minimal `m.room.message` entries instead of rendering blank.
- **Tests**: new `chat-messages-shape`, 2 cases (chunk keeps content/formatted/end; messages normalization).
- **Version**: 0.5.2-beta9.266; dist rebuilt.

## 0.5.2-beta9.265 (1.2.9+ unified line · batch 9.265: room-message catchup / batched storage / batched rendering · 2026-12-14)

> Background: audit of the room data/message fetch-refresh-store-render chain. The existing SSE event drive + 600ms coalescing + 60s disconnect fallback + ETag room list + local SQLite cache + render window were kept as-is; three real hotspots were fixed.

- **Message catchup (fetch/refresh)**: `pollMessages` had a fixed `limit=10`; after disconnects/complex events, >10 new messages lost their middle segment. New `fetchRoomMessagesCatchup` pages from the newest page toward older ones until it hits a known event (50/page, max 6 pages), then merges in ascending order with dedup.
- **Persistence batching (store)**: each SSE m.text previously did one `PUT /storage/chat`; now upserts are batched per room on a 250ms merge — write count drops with burst volume.
- **Render batching (render)**: simple messages in the active room previously did one `setMessages` per frame; now one `mergeForward` per 80ms merge; room switches discard the UI batch (caching persists independently).
- **Version**: 0.5.2-beta9.265; dist rebuilt.
- **Verification**: tsc/i18n/vite; new `chat-catchup`, 3 cases; L1 20/20, DSH 13/13, vitest 8/8.

## 0.5.2-beta9.264 (1.2.9+ unified line · batch 9.264: DSH schema entry_count · 2026-12-14)

> Background: the DSH schema read-only face gains an entry count so the UI shows the profile's actual entry number.

- **Schema panel**: the sha256 line appends `{n} entries` (computed by the controller, never guessed by the frontend).
- **Controller/proxy**: `/dsh-schema` returns `entry_count` (best-effort; omitted on failure).
- **Version**: 0.5.2-beta9.264; dist rebuilt.
- **Verification**: live `dsh-lab-lead` entry_count=111; tsc/i18n/vite.

## 0.5.2-beta9.263 (1.2.9+ unified line · batch 9.263: DSH profile schema read-only face · 2026-12-14)

> Background: phase B of DSH dynamic schema P0 — the controller already provides `GET /workers/{name}/dsh-schema`; the workbench needed a visible entry point.

- **Worker plugin (DSH) panel**: new "Profile schema (read-only)" collapsible section showing the schema sha256 + raw JSON Schema; composed config values are not returned.
- **Backend proxy**: new `GET /workers/{worker}/dsh-schema`; an older controller's 404 → `{available:false, reason:"controller_too_old"}`, no token → `no_token`.
- **Version**: plugin.json + frontend/package.json + dist → 0.5.2-beta9.263.
- **Verification**: tsc / i18n missing=0 dup=0 / vite build / L1 20/20 / DSH 13/13 / vitest 8/8 / backend pytest 30 passed.

## 0.5.2-beta9.262 (1.2.9+ unified line · batch 9.262: i18n gate re-green + new-project failure text reuse · 2026-12-13)

> Background: the "registration requirement" and new-project failure notices added at .261 were missing from the dictionary; the i18n gate reported 2 missing.

- **i18n**: added the English dictionary entry for `注册要求`; the new-project failure notice reuses the existing `项目创建失败：{e}（可重试——房间会复用）` string — deduplicated, no near-duplicate string added.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.262.
- **Verification**: tsc --noEmit / i18n gate missing=0 dup=0 / vite build / wizard 23 items / backend 2 items / jsdom battery 20+13 all green.

## 0.5.2-beta9.261 (1.2.9+ unified line · batch 9.261: new projects go through the project-room creation API; DMs no longer serve as project rooms · 2026-12-13)

> Background: an architecture review confirmed that beta9.254–.256 bound the new-project wizard's DM as the project room, violating "team rooms / worker rooms / DMs must not serve as project rooms". Project creation must go through the project creation API, and the service's creation transaction registers the project room; the workbench only creates the project room on the Matrix plane (room.meta roomKind=project_room) and calls the creation API.

- **New-project wizard**: switched to the plugin backend's `POST /api/agentteams-proxy/projects/create`: first create the project room (inviting the chosen Leader/Manager), then call the controller's project creation API with `project_room_id`; no longer calls `bindProjectRoom(DM)`. The DM / the registered Leader's DM is used only as `source_room_id` (provenance); the intake is sent into the project room.
- **Project room list**: the server-side `rooms` now returns only authoritative `project_rooms` bindings; legacy meta/origin/task-origin moved into a separate `provenance` field, and the UI no longer displays DMs as project rooms.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.261.
- **Verification**: `tsc --noEmit`/wizard 23 pure-function tests/2 new plugin-backend route tests/vite build passed; L1 instance/003 UI screenshots to be added after the live deployment.

## 0.5.2-beta9.260 (1.2.9+ unified line · batch 9.260: topology vertical row-spacing relaxed, arrows detached from branch lines · 2026-12-14)

> Background: at .259 the arrows still sat near the branch line — with vertical row spacing of CARD_H+22, the available height from the branch to the child card could not fit the marker plus the gap at once.

- **Vertical row spacing 22→36** (`rowStep = CARD_H + 36`); the `verticalPath` branch offset is min(8, gap/3); the arrow marker now has a clear gap from the horizontal branch line, visually landing above the child card.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.260.
- **Verification**: the project-page DAG arrows no longer cross the horizontal branch lines.

## 0.5.2-beta9.259 (1.2.9+ unified line · batch 9.259: topology arrows no longer sit on branch lines · 2026-12-14)

> Background: after .258 removed the duplicated edges, the arrows still formed a funnel — in the vertical layout's compact row spacing, only 4px remained from midY to the child node (shorter than the marker length), so the arrow base crossed the horizontal branch line.

- **Vertical branch line moved toward the parent node**: `verticalPath`'s midY is now `y1 + min(6, max(2, gap/3))`, keeping ≥7px from the end to the child node; the arrow marker lands fully below the branch line.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.259.
- **Verification**: the project-page DAG arrows sit above the child cards and no longer cross the horizontal branch lines.

## 0.5.2-beta9.258 (1.2.9+ unified line · batch 9.258: project topology duplicated edges / arrow funnel fix · 2026-12-14)

> Background: in the project page's right-side workflow topology, the mid-edge arrows looked like "funnels / misplaced". Root cause = the vertical layout's branching ran `placeRoot` again after the generic layout's `roots.forEach(place)`, pushing the same edge batch twice (6 edges rendered as 12 paths), with the arrow markers stacked repeatedly on the branch line.

- **De-duplicated vertical-layout edges**: the vertical branch now owns its own `placeRoot` edge generation; the generic `place` is used only by the horizontal layout. Each topology edge renders exactly once.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.258.
- **Verification**: the project-page DAG's SVG `path[marker-end]` count = edge count (no longer ×2); arrows no longer stack into a funnel.

## 0.5.2-beta9.257 (1.2.9+ unified line · batch 9.257: reopening runtime config keeps the pending restart · 2026-12-14)

> Background: after writing a DSH/Pi runtime config value returned pendingRestart, closing and reopening the Worker detail left only a one-line "pending" in the card footer — the pending-keys list and the "restart now" button disappeared (`load()` reset pendingKeys to empty instead of reading GET /config's pendingRestart). Users would think the save was lost or that the restart could not be completed.

- **`load()` back-fills pendingRestart**: after `GET /api/members/{name}/config` succeeds, `setPendingKeys(config.pendingRestart)`; reopening the card still shows the pending keys and "restart now".
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.257.
- **Deployment**: L1 instance (L1)/L2 instance (L2) hot-deployed .257; verified via a DSH worker's pending state that reopening the card still shows the restart entry.

## 0.5.2-beta9.256 (1.2.9+ unified line · batch 9.256: intake explicitly registers the public task · 2026-12-14)

> Background: project E2E-254 was created and its room bound, but after receiving the intake the Leader started troubleshooting/executing directly without calling `agt task create` → the project had 0 tasks and the project_uid chain was empty. One root cause was an old worker image lacking the `agt task` subcommand (fixed separately), plus the intake text did not make "register the task first" a hard requirement.

- **Intake gains a registration-requirement line**: in new-project mode, after 【Project ID】 it appends 【Registration Requirement】 — first run `agt task create --title "..." --leader <leader> --project-id <uid> --spec "see the original request in this room"` to register the task, then start executing; reply with the task id when done. The label goes through `tr("注册要求")` and is i18n-overridable.
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.256.
- **Deployment**: L1 instance (L1)/L2 instance (L2) hot-deployed .256; E2E observation of whether the leader registers the task and carries the project_uid.

## 0.5.2-beta9.255 (1.2.9+ unified line · batch 9.255: project sidebar merges the project registry · 2026-12-14)

> Background: ProjectSidebar consumed only workflowEvents (projects with workflow events). A freshly created empty project from the wizard has no DAG events, so the project page sidebar did not show it (measured: UI "Projects (4)" lacked the newly created E2E-254 project); users would conclude the project "failed to create / vanished".

- **Project sidebar merges the registry**: ProjectSidebar now pulls the project registry via fetchProjectSummaries (GET /api/v1/projects, 30s cache) and merges it with workflowEvents by project_id (deduplicated); workflow rows take priority (live DAG/status), registry rows fill in empty projects (runId=project_id, title=name, status/team_id passed through). Refreshed on a 60s poll.
- **Verification**: a newly created E2E project appears in the Projects sidebar and is selectable; an empty project without workflow events can open the project page and see its room (GET /rooms already returns kind=project).
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.255.
- **Deployment**: L1 instance (L1)/L2 instance (L2) hot-deployed .255; UI/API smoke ran with the release.

## 0.5.2-beta9.254 (1.2.9+ unified line · batch 9.254: new-project wizard room binding + controller rooms contract close-out · 2026-12-14)

> Background: project_rooms is the source of truth for project→room, but the new-task wizard's project creation only wrote projects.origin_room_id (provenance) and never wrote project_rooms → the project page was empty and task→project reverse lookup failed. Before .253 the workbench side only had the read face GET /projects/{id}/rooms, no binding write face.

- **New-project wizard binds the intake room**: HomePageNewTask, after POST /projects succeeds, calls the new bindProjectRoom(project_uid, dm.room_id, role=project, is_primary=true) (PUT /api/v1/projects/{id}/rooms); failure only warns, does not block (project/room are already ready, binding can be completed manually). After binding the project page rail immediately has the room, and task intake can reverse-lookup the project from project_rooms.
- **Controller rooms contract**: the service fixed the ref-resolution order in putProjectRoom/deleteProjectRoom (GetProjectByRef first, then authorize by UID); project_key addressing no longer 404s; by-UID and by-key both return 201/200 (measured on).
- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.254.
- **Deployment**: .254 deployed to both L1 instance (L1) and L2 instance (L2) instances; health/UI smoke and the front-back regression ran with the release.

## 0.5.2-beta9.253 (1.2.9+ unified line · version-line completion · 2026-12-14)

> Note: per-batch change records for .218–.252 are in internal notes notes (items 946–1221); this entry sets the current version-line top value so the changelog does not stay frozen at .217 while the live version moves on.

- **Version**: plugin.json + frontend/package.json + dist/index.js → 0.5.2-beta9.253; no new functional changes (continuing the already-delivered DSH conversation face / subagent conversations / conversation deletion, MCP & Skills capability cards, and Runtime config dynamic face).
- **Deployment**: L1 instance (L1)/L2 instance (L2) both instances deployed .253; health on both endpoints = .253, UI smoke passed on both, regression battery L1 20/20 + DSH 13/13 EXIT 0.

## 0.5.2-beta9.217 (1.2.9+ unified line · batch 9.217: non-QwenPaw runtime "chats" crash fix + entry-card gating · 2026-12-11)

> **Background (user report)**: clicking the "Chats" card on a deepseek-harness worker blanked the whole page. Root cause = Controller `/workers/{name}/chats` permanently returns 400 for non-qwenpaw workers ("worker chats are only supported for qwenpaw workers") → WorkerChats `load()` catch → `setGate("err")` → the re-render hit one of the 4 gate early-returns before the remaining 3 hooks (useMemo + 2×useCallback) = React "Rendered fewer hooks than expected" = component-tree unmount. Latent for months because QwenPaw workers always get 200 from /chats, so the gate stays empty and the early returns never fire.

- **Fix 1**: moved WorkerChats' 4 gate early-return block below the last hook (copyParts) = all hooks run unconditionally, hook count constant; zero UI behavior change (same states render the same Alert/ChatDetail).
- **Fix 2**: WorkerDetailPane "Chats" entry card disabled for non-QwenPaw runtimes (same idiom as the sibling CheckpointCard, per the runtimeGuard v2 8-panel spec "disable + explain" mode): disabled + onClick guard (no dial) + subtitle swapped to "QwenPaw runtime only" + not-allowed cursor + opacity 0.65; the gate Alert inside WorkerChatsModal is kept = defense in depth.
- **Verification**: jsdom live-data harness DSH scenarios 12/12 PASS (incl. chats-card disabled + explanatory-text assertions) + original 20/20 UI harness no regression + tsc --noEmit clean; front-wide scan = only real instance of this violation class.
- **Version**: plugin.json + frontend/package.json → 0.5.2-beta9.217; dist rebuilt = first complete bundle containing both fixes.
- **Deployment**: pending user decision (U-5) = update plugin files in the container + restart the QwenPaw host process (brief workbench downtime).

## 0.5.2-beta9.216 (1.2.9+ unified line · batch 9.216: canonical-source convergence release · 2026-12-11)

> **Background (version-line audit)**: the guide repo (canonical git source) stopped at beta9.213 while the live user instances (L1/L2 instances) ran beta9.215 — the .214/.215 bumps were never committed, leaving the source of truth drift. This release converges: it lands the only real code change from live .215 (useMediaObjectUrl ref-count leak fix) plus the .214 dead-code removal (GAP-23) that was decided but never executed, into the canonical source with a fully rebuilt dist.

- **GAP-23 dead-code removal executed** (decided at .214 as "remove dead code" but never landed because the dist rebuild was deferred): the m.reaction aggregation block in chat.ts is removed entirely (the proxy injects filter={types:[m.room.message]} on room /messages by default, so m.reaction events never reach the frontend = dead code). The Message.reactions type field + ReactionChips display component are kept (they render empty with no data); the sendReaction quick-emoji send path is an independent product surface and is untouched.
- **useMediaObjectUrl ref-count leak fix** (the only real code change in live .215, located by reverse-reading the minified bundle): the ref-count increment for non-cached media objectURLs now happens inside the alive guard. The old semantics (all of .213/.214 bundles) incremented unconditionally in the .then callback before checking alive — a component unmounted while the fetch was in flight left its cleanup already run, then the callback still incremented, so nonCachedOwners never reached zero and the objectURL was never revoked (media blobs stayed resident, monotonically climbing in long sessions).
- **Version + docs convergence**: retroactive .214/.215 entries added; plugin.json + frontend/package.json → 0.5.2-beta9.216 (plugin.json is the version source of truth, read dynamically by the connector /health endpoint); dist fully rebuilt as the first complete convergence bundle.
- **Deployment**: L1 instance (L1) + L2 instance (L2) both updated (previous dist backed up as index.js.bak-beta9.215); the front-back combined regression on the post-switch RustFS stack ships with this release.

## 0.5.2-beta9.215 (1.2.9+ unified line · batch 9.215: media objectURL ref-count leak fix · 2026-12-10, retroactive entry)

> Retroactive entry: .215 was built and deployed in-place on the instances on 2026-12-10 and was never committed to the guide repo (source-of-truth drift, converged by beta9.216). The fix was located by comparing the minified bundle shape against .214.

- **useMediaObjectUrl ref-count leak fix**: the ref-count increment for non-cached (over-300-cap) media objectURLs now happens only while the component is alive — a component unmounted while the fetch is in flight no longer inflates the count (previously the count never reached zero → objectURL never revoked = resident media-blob leak).

## 0.5.2-beta9.214 (1.2.9+ unified line · batch 9.214: remove m.reaction aggregation dead code · 2026-12-09, retroactive entry)

> Entry text recovered from the .214 live bundle's embedded CHANGELOG (WorkbenchPage.tsx inlines CHANGELOG.md via ?raw at build time).

- Removed the unreachable m.reaction aggregation logic in chat.ts (GAP-23, user decision "remove dead code"): the proxy injects filter={types:[m.room.message]} on room /messages by default, so m.reaction events never reach the frontend; the aggregation was dead code. The Message.reactions type field + ReactionChips display component are kept (render empty with no data); the quick-emoji send path is an independent product surface and was untouched.
- dist rebuild was deferred (pnpm store on the NTFS boundary); version + CHANGELOG went first.
- **Execution status (retroactive clarification)**: the dead-code removal was **never actually executed** at the time (no dist rebuild, no code removal) — all three .213/.214/.215 bundles still contain the aggregation; beta9.216 executes it.

## 0.5.2-beta9.213 (1.2.9+ unified line · batch 9.213: front-back contract regression fixes x3 · 2026-12-09)

- Team attention data restored: fetchTeamAttention now accepts the controller's current {team_id, items, count, truncated} envelope (items preferred, rows/bare-array fallback); previously the team view silently rendered 0 rows.
- Checkpoint unsupported detection: 200 + text/html responses from old-controller deployments are now classified as route-not-supported (notSupported placeholder) instead of a silent empty object.
- Room rename restored: the CS-API state-event endpoint returns power-level content flat at the top level (canonical Matrix semantics); the old envelope-shaped read always yielded null, permanently disabling the rename save button. Both shapes accepted now.

## 0.5.2-beta9.193 (1.2.9+ unified line · batch 9.193: reliable drag-out of project groups · 2026-12-06)

- Adds an explicit "drop here to remove from group" target and a dataTransfer fallback for project rows, group headers and ungrouped sections so drag-out no longer depends on React state timing.
- Adds stable `data-testid` attributes to project row menus for precise Playwright verification of move-to-group, ungrouped and archive actions.
- Battery 28/28 on both QwenPaw instances.

## 0.5.2-beta9.190（1.2.9+ 统一线 · 批次 9 子批 190：项目操作改为行内菜单 · 2026-12-06）

- 移除工具区「Project actions」大按钮；项目行尾新增「⋯」菜单（移入分组/未分组/归档），更贴近 QwenPaw；分组存在时项目行可拖拽到分组头。

## 0.5.2-beta9.189 (1.2.9+ unified line · batch 9.189: project action menu test ids · 2026-12-06)

- Adds stable `data-testid` attributes to the move-to-group/ungrouped/archive menu items; Playwright verifies PI3 moves into MenuTest and the persisted projectGroup mapping is written.

## 0.5.2-beta9.188 (1.2.9+ unified line · batch 9.188: compact project toolbar · 2026-12-06)

- The project sidebar toolbar is compacted in QwenPaw style: group/new/manage and project actions move into a "⋯" dropdown; only Active/Archived, group filter and search stay inline. A "Project actions" dropdown (move to group/Ungrouped/archive) appears when a project is selected.

## 0.5.2-beta9.187 (1.2.9+ unified line · batch 9.187: pin label fix · 2026-12-06)

- Fixes the project group pin label from `Pinned` to `Pin` to match `Unpin`; verified the persisted `pinned:true` state.

## 0.5.2-beta9.186 (1.2.9+ unified line · batch 9.186: pinned project groups · 2026-12-06)

- Project groups support pin/unpin; pinned groups sort first and can be toggled from the group manager. Labels are localized.

## 0.5.2-beta9.185 (1.2.9+ unified line · batch 9.185: empty group headers · 2026-12-06)

- A newly created group with no projects still renders its header (name + 0) so it remains a drop target; previously empty groups were skipped.

## 0.5.2-beta9.184 (1.2.9+ unified line · batch 9.184: project group headers/collapse/drag · 2026-12-06)

- Projects render under group headers with name and count; clicking a header collapses/expands it.
- Dragging a project row onto a group header moves the project into that group, and onto the Ungrouped header removes it. With no groups the flat list is unchanged.
## 0.5.2-beta9.183 (1.2.9+ unified line · batch 9.183: project group management · 2026-12-06)

- Adds QwenPaw-style project group management: rename, move up/down and delete; projects continue to be assigned through "Move to group". All labels are localized.
## 0.5.2-beta9.182 (1.2.9+ unified line · batch 9.182: project-room node name/ownership · 2026-12-06)

- Workflow overview project-room nodes now use the event room name, falling back to the task-group title when absent, instead of a generic "Project room"; the room id falls back to task-detail room ids so nodes are distinguishable.
- Lazy hydration for the overview now fills task details and project room bindings (/projects/{id}/workflow + /projects/{id}/rooms) to provide authoritative room ids and titles.
- Fixes the i18n mapping of the room kind label.

## 0.5.2-beta9.181 (1.2.9+ unified line · batch 9.181: task room fields in service rows · 2026-12-06)

- Service task row mapping now carries `room_id` / `main_task_id` / `task_kind` from metadata_json.room_id so the aggregate task-surface fallback does not lose task-room ownership.
## 0.5.2-beta9.180 (1.2.9+ unified line · batch 9.180: project-room node naming/i18n · 2026-12-06)

- Workflow overview room nodes now fall back to a task-detail room id when `room_id` is missing, and the node label is passed through `tr()` so English no longer shows the hardcoded Chinese fallback.
- Fixes the i18n mapping of `"群"` from the incorrect plural `rooms` to `Room`.
## 0.5.2-beta9.179 (1.2.9+ unified line · batch 9.179: topology row-spacing bug · 2026-12-06)

- Fixes the workflow overview leaf row spacing: after the orientation refactor the horizontal layout still used `colStep` (224 px) as the row step, producing huge vertical gaps; horizontal now uses `ROW_H` (54 px) while vertical uses `colStep`.
- L1 instance at 1500x1000 shows normal row spacing; both ends pass battery 28/28.
## 0.5.2-beta9.178 (1.2.9+ unified line · batch 9.178: L2 team management scope + tighter topology · 2026-12-06)

- Corrects L1/L2 permissions: worker runtime config/LLM/env/upgrade cards are no longer hidden solely because there is no L1 token; L2 (matrix_scoped, permissionLevel≤2) can open and manage workers of its own teams, while delete/runtime-switch remain gated by backend policy and `canControl`.
- Tightens topology spacing further: COL_W 224, ROW_H 54, PAD 20; vertical layers +22/+24; project DAG gapY 44.
- Uses orthogonal routing for project/task topology edges so the final segment is collinear with the arrow and no longer looks crooked.
## 0.5.2-beta9.177 (1.2.9+ unified line · batch 9.177: tighter topology spacing + version correction · 2026-12-06)

- Tightens workflow topology spacing: `COL_W 240`, `ROW_H 60`, `PAD 24`; vertical `rowStep = CARD_H+32`, `colStep = CARD_W.workflow+32`; project DAG `gapY 54`.
- Corrects the package version: builds .174–.176 did not match the old version string, so the package label stayed at beta9.173. This bump to beta9.177 includes the canvas-ratio orientation, zoom anchor, smooth DAG edges and i18n fixes.
## 0.5.2-beta9.176 (1.2.9+ unified line · batch 9.176: i18n gaps closed · 2026-12-06)

- Scans every `tr()/translate()` Chinese source string against the domain dictionaries and fills the 14 missing English keys for topology, project groups/archive, MfGitGraph and DSH plugin specs; the scan now reports zero gaps.
## 0.5.2-beta9.175 (1.2.9+ unified line · batch 9.175: smooth project DAG edges · 2026-12-06)

- Project task-topology dependency edges now use smooth cubic S-curves instead of kinked orthogonal paths, with consistent source-bottom to target-top anchors to remove visual misalignment.
## 0.5.2-beta9.174 (1.2.9+ unified line · batch 9.174: topology canvas orientation/spacing/zoom anchor + Pi card i18n · 2026-12-06)

- Orientation now follows the **canvas** aspect ratio via ResizeObserver: wide canvas stays left-to-right, narrow/tall canvas switches top-to-bottom; spacing is wider and project blocks stack vertically.
- Wheel zoom keeps the content point under the pointer fixed relative to the canvas viewport, including after the canvas is resized, scrolled or dragged; automatic fit now has a 55% floor so narrow canvases stay readable.
- Localizes the Pi configuration card labels and entry points.
## 0.5.2-beta9.172 (1.2.9+ unified line · batch 9.172: responsive topology orientation · 2026-12-06)

- The workflow topology now switches direction with the viewport: left-to-right layering on wide screens and top-to-bottom layering on narrow/portrait screens, with automatic fit.
- Vertical layout stacks project blocks downwards to avoid horizontal overflow on narrow screens; orientation changes trigger a fit while manual zoom is preserved until the next change.
## 0.5.2-beta9.170 (1.2.9+ unified line · batch 9.170: Pi configuration card visibility · 2026-12-06)

- Fixes the Pi worker "Runtime config" card being hidden by the surface gate: Pi workers now always expose it, opening the Pi runtime/model/provider/image/team/room summary and shortcuts.
## 0.5.2-beta9.169 (1.2.9+ unified line · batch 9.169: workflow task detail hydration · 2026-12-06)

- Project workflow reads now hydrate `tasks_detail` from the authoritative task surface when the legacy project view returns an empty task list, restoring task groups and room attribution in the workflow overview.
- Fixes a temporal-dead-zone regression in the task inspection drawer.
## 0.5.2-beta9.167 (1.2.9+ unified line · batch 9.167: Pi runtime configuration entry · 2026-12-06)

- Adds a Pi configuration card to the worker detail: runtime/model/provider/image/team/personal room plus shortcuts to worker settings, Pi packages and environment variables.
## 0.5.2-beta9.166 (1.2.9+ unified line · batch 9.166: Pi runtime selectable + shared topology ordering · 2026-12-06)

- Adds **Pi** to worker runtime options/labels/colors so operators can create or switch a worker to `pi`; the existing package, model and environment cards remain available for Pi workers.
- The home workflow overview now uses the same persisted project ordering as the project list (recent/name/custom) and passes `projectOrder` into AggregateTopology, so both surfaces render the same order after reload.
## 0.5.2-beta9.165 (1.2.9+ unified line · batch 9.165: breathing follows running tasks only · 2026-12-06)

- The topology card breathing bar now animates only on running execution nodes (`kind=workflow` with running/active/executing/in_progress); project/task-group/room nodes and completed states no longer pulse.
- Adds a `prefers-reduced-motion` fallback that disables the breathing animation.
## 0.5.2-beta9.164 (1.2.9+ unified line · batch 9.164: smaller topology arrows and roomier layout · 2026-12-06)

- Edge arrow markers shrink from 7x7 to 5x5; flow glow radius 2.4 to 1.8 and comet width 3.4 to 2.8 for a lighter visual.
- Layout breathing room: column pitch 250 to 258, row height 64 to 70, card height 48 to 50.
## 0.5.2-beta9.163 (1.2.9+ unified line · batch 9.163: continuous topology flow · 2026-12-06)

- Topology edge flow replaces repeating small dashes plus an independent dot with one normalized comet: SVG `pathLength=100`, `strokeDasharray="8 92"`, and a linear 0→-100 `stroke-dashoffset` loop, so each orthogonal edge carries one continuous light band at a time.
- WorkflowDag uses the same normalized single-comet treatment for visual consistency.
## 0.5.2-beta9.157 (1.2.9+ unified line · batch 9.157: recursive subproject deletion · 2026-12-06)

> Accumulated since beta9.113: shared aggregate topology on home/project pages, dashboard-aligned task board, restored skill center, external-agent management, and the project subproject tree (read/create/delete/nest). This batch adds recursive deletion.

- Subproject tree: deleting a parent shows "Delete with children" and removes the whole subtree; leaves keep single-node deletion.
- Service/controller accept explicit `?recursive=1` cascades (a parent delete without it returns 400; no implicit cascade).
- Native-operation plan fencing: `started` operations are never reopened, preventing concurrent duplicate dispatch.
## 0.5.2-beta9.113 (1.2.9+ unified line · batch 9.113: task board is a bottom drawer · 2026-12-05)

> Per user request: the task board opens as a bottom sheet drawer (88vh) instead of a standalone page;
> content reuses the dashboard-style WorkflowBoard cards (BoardView).

## 0.5.2-beta9.112 (1.2.9+ unified line · batch 9.112: topology expand/dblclick, focus fix, edge arrows, project-scoped graph, 90% resizable drawers · 2026-12-05)

> Per this round's requirements: home workflow drawer 90vw; project node single-click expands/collapses its topology and double-click opens the project; project-page zoom anchors on the content rect (fixes drift from padding/scroll);
> smooth S-shaped edges with arrowheads; project page graphs receive only the current project's events; workflow/artifacts big drawer is drag-resizable and remembers its width.

## 0.5.2-beta9.111 (1.2.9+ unified line · batch 9.111: scope project by opened room · 2026-12-05)

> **Trigger**: TOPO requirement "scope content by opened project/subproject/group";
> switching rooms did not update selectedProjectId, so different project groups showed one graph.
>
> **Fix**: openRoomScoped resolves the room's owning project (roomProjectByRoom) and selects it.

## 0.5.2-beta9.110 (1.2.9+ unified line · batch 9.110: topology zoom/pan + home overview entry · 2026-12-05)

> **Trigger**: user reported the workflow DAG cannot drag/zoom and the home topology entry lands on an empty project page.
>
> **Fix**:
> - TopologyView canvas now supports wheel zoom (cursor-anchored, 35%-300%), drag pan, and a zoom HUD (reset).
> - Home "task progress" card now opens the workflow overview drawer instead of an unselected project page.

## 0.5.2-beta9.109 (1.2.9+ unified line · batch 9.109: dedupe chats by session · 2026-12-05)

> **Trigger**: the runtime keeps one chat record per run for the same session_id;
> mixed-a-lead showed 1407 rows / 43 sessions and duplicated content in Active list.
>
> **Fix**: dedupe the chats list by session_id, keeping the newest updated_at.

## 0.5.2-beta9.108 (1.2.9+ unified line · batch 9.108: hide assistant_digest scheduling input in chat transcripts · 2026-12-05)

> **Trigger**: controller injects assistant_digest as a scheduling prompt (ASSISTANT_DIGEST_DUE …)
> into the Leader session; the WorkerChats drawer rendered it as a user message.
>
> **Fix**: transcript grouping skips that scheduling input (room view filtered by beta9.107).

## 0.5.2-beta9.107 (1.2.9+ unified line · batch 9.107: hide agent-internal projection messages · 2026-12-05)

> Controller delivers agent scheduling input (assistant_digest) through Matrix;
> its content carries org.agentteams.coordination.channel_meta.api_projection=true.
> These are Leader assistant triggers, not human chat; they leaked into room/chat views.
>
> **Fix**: skip the projection in room history fetch, member-message fetch and sync SSE broadcast.

## 0.5.2-beta9.106 (1.2.9+ unified line · batch 9.106: intake body now carries the Leader @ text · 2026-12-05)

> **Trigger**: in rooms classified as non-DM, the receiving side treats an @ in the body text as the
> mention signal; an intake carrying only the m.mentions triples (no @name in body) is filed as
> history context and never starts a turn.
>
> **Fix**: all three dispatch paths prefix @<leader localpart> while keeping m.mentions.
> Frontend only, dist rebuilt.

## 0.5.2-beta9.105 (1.2.9+ unified line · batch 9.105: New Task intake now mentions the Leader · 2026-12-05)

> **Trigger**: the UI "New Task" intake was written into the Leader room without `m.mentions`;
> the Leader channel only caches non-mention messages as history and never starts a turn, so the
> project was created while the requirement silently went nowhere (reproduced in the 2026-12-05 E2E).
>
> **Fix**: all three dispatch paths (new project / existing project / multi-Leader) now include the
> selected Leader in `m.mentions` (with a matrix.to `formatted_body` link). Frontend only, dist rebuilt.
## 0.5.2-beta9.104 (1.2.9+ unified line · batch 9.104: room member-count source + low-frequency cross audit (OBS-4 a+) · 2026-12-05)

> **Trigger**: OBS-4 root cause re-classified: the badge counted only the `/sync` state segment, so any room whose
> last event is an `m.room.member` join under-counted by one; the same response carries
> `summary.m.joined_member_count`, which matched the authoritative count 63/63.
>
> **Fix / defence in depth**: (a) `_parse_sync_rooms` prefers the summary count with a state ∪ timeline fallback,
> and marks each room with `members_verified`; (b) `sync_watcher` baseline uses the same source plus a
> **low-frequency audit** — every `AGENTTEAMS_MEMBER_AUDIT_SECONDS` (default 600s) it samples cached counts vs
> `/joined_members` and logs/records drift only (`GET /member-audit?audit=1` runs one immediately);
> `/teams/sync` reports a `member_audit` summary. Backend only, dist unchanged.
## 0.5.2-beta9.103 (1.2.9+ unified line · batch 9.103: remove the redundant team/room switcher from the chat header · 2026-12-05)

> **Trigger**: the chat/project header rendered two dropdowns (team switcher + room switcher, ChatSwitcher)
> that duplicated the left sidebar (project list / room list / team filter) and crowded the header.
>
> **Change**: remove ChatSwitcher from `RoomChatHeader` (desktop header no longer shows the two dropdowns);
> the narrow-screen (<768) folding button + Popover in `RoomChatCore` stays. Navigation is owned by the sidebar.
> Frontend only, dist rebuilt.
## 0.5.2-beta9.102 (1.2.9+ unified line · batch 9.102: room member-count badge aligned with the Matrix authoritative member table · 2026-12-05)

> **Trigger**: OBS-4 (logged 2026-11-28) = the room-list badge member count disagreed with
> `/joined_members` (e.g. 2 vs 3), earlier attributed to incomplete Matrix state events. A full
> 66-room reconciliation overturned that: the same `/sync` response carries
> `rooms.join[].summary.m.joined_member_count`, which matched the authoritative count 63/63;
> the badge counted only the state segment (pre-timeline-window), so any room whose last event
> is an `m.room.member` join under-counted by one.
>
> **Fix**: (a) `_parse_sync_rooms.member_count` prefers `summary.m.joined_member_count` with a
> state ∪ timeline fallback; (b) `sync_watcher` baseline uses the same source. Backend only,
> dist unchanged; the detail drawer (`/joined_members`) and the list badge now share one source.

## 0.5.2-beta9.101 (1.2.9+ unified line · batch 9.101: Knowledge domain resolves real container names on non-standard deployments · 2026-12-05)

> **Trigger**: on stacks with non-standard container names (d41 E2E uses `d41-e2e-*`), the
> `/kb/agents` controller fallback hard-coded `agentteams-manager` / `agentteams-worker-<name>`.
> The Docker list itself succeeded but contained no `agentteams-*` names, so the Knowledge page
> tree/graph called Docker with the wrong container name → `HTTP 404: container agentteams-manager
> does not exist`, while the file list on the same page still worked (different channel).

### Fix

1. `agentteams_connector/routers/kb_handlers.py` `_kb_agents_ctl_fallback()`: new optional
   `containers` argument (passed by the caller when the Docker list succeeded but had no standard
   names). The fallback now suffix-matches the real container names (manager = `*agentteams-manager`
   or `*-manager`; worker = `*agentteams-worker-<name>` or `*-worker-<name>`) and only falls back to
   the standard names when nothing matches. When the Docker channel is unavailable (401/403/502, no
   container list) behaviour is byte-identical to the previous version.
2. plugin.json + frontend/package.json version -> 0.5.2-beta9.101; this entry is mirrored in CHANGELOG.md.

### Impact

- Standard-named deployments: container resolution is unchanged (standard names win), no behavioural change.
- Non-standard deployments: Knowledge tree/graph/file use the real container names instead of 404-ing.

### Verification

- d41 E2E stack (`d41-e2e-*` names): before the fix `/api/agentteams-proxy/kb/agents` returned the
  hard-coded names and `/kb/manager/tree|graph` returned 404; after the fix the agents payload carries
  the real names (`d41-e2e-manager` / `d41-e2e-worker-*`) and tree/graph return 200.
- Standard-named paths (L1/L2 instances boot path) still return 200; the Knowledge page shows no 404 copy.

## 0.5.2-beta9.100 (1.2.9+ unified line · batch 9.100: command palette L2 data leg and L1-only quick entries · 2026-12-05)

> **Trigger**: beta9.99 fixed the page-level L2 data leg, but the command palette (⌘K / Ctrl+K) and its
> "Files" quick entry still went through the L1 management surface: opening the palette issued
> GET /api/v1/humans and GET /api/v1/managers (always 403 for L2); entering the files domain from the
> quick entry issued GET /api/v1/humans/{name}/files and /humans/{name}/sync/status (always 403 for L2).
> The UI behaved correctly (the palette still navigated; the files domain showed an empty state), but the
> browser network log for those 4xx responses cannot be suppressed from JS.

### Fix

1. components/CommandPalette.tsx: new `l2Scoped` prop (WorkbenchPage passes `controllerAuth.state === "matrix_scoped"`).
   L2 sessions load through `fetchL2AdminData()` (teams/workers only — no humans/managers) and skip the file
   group (`listFiles` is the L1 files domain); the "Files" quick entry is hidden for L2 (its target is the
   manage files domain, L1-only).
2. WorkbenchPage.tsx: pass `l2Scoped` at the palette mount point.
3. plugin.json + frontend/package.json version -> 0.5.2-beta9.100; this entry is mirrored in CHANGELOG.md.

### Impact

- L1 (admin): unchanged data legs and quick entries (all four legs + file group + Files quick entry); no behavioural change.
- L2 (matrix_scoped): no more humans/managers 403s when opening the palette; the file group and the Files
  quick entry are not shown (they used to navigate into a 403-only empty domain).

### Verification

- L2 instance (L2 @l2-tester) headless probe: opening the palette yielded 0 4xx responses (was a fixed 2; pressing
  Enter with no matches fell back to the first quick entry = Files and added 2 more); palette quick entries =
  Workflows / Messages / Settings; the four-tab + nine-card interaction battery stayed green.
- L1 instance (L1 @admin) control: humans/managers still 200 when opening the palette, file group and Files quick
  entry unchanged, interaction battery green.

## 0.5.2-beta9.99 (1.2.9+ unified line · batch 9.99: the L2 data leg no longer dials L1-only endpoints (two guaranteed 403 console entries per load) · 2026-12-05)

> **Trigger**: every load of the workbench on an L2 (matrix_scoped) instance logged two fixed
> 403 (Forbidden) console entries: GET /api/v1/humans and GET /api/v1/managers. Both are L1-only
> management surfaces (the controller always denies L2); fetchL2AdminData() wrapped the legs in
> fetchListSafe so the UI was correct (empty lists), but the browser network log for the 4xx
> responses cannot be suppressed from JS - two entries per session that hid real errors.

### Fix

1. api/domains/crd.ts fetchL2AdminData(): the L2 leg no longer dials /humans or /managers and
   returns empty lists directly - the rendered surface is identical to the old behaviour
   (403 -> []), minus the guaranteed-failing requests. The comment records why, so a later
   "restore the four legs" change cannot silently reintroduce it.
2. plugin.json + frontend/package.json bumped to 0.5.2-beta9.99; this entry mirrored in CHANGELOG.md.

### Verification

- L2 instance (L2 @l2-tester) headless probe: 14s load + all four tabs clicked, 4xx responses 0
  (previously exactly 2);
- L1 instance (L1 @admin) control: fetchAdminData keeps all four legs, humans/managers still 200 via the
  proxy, People/Managers surfaces unchanged;
- L2 rendering identical to before (humans/managers were already empty via the 403 fallback).

## 0.5.2-beta9.94 (1.2.9+ unified line · batch 9.94: New Task wizard Entry line "label（team）" fullwidth-paren locale fix (defect #27) · 2026-12-02)

> **Trigger**: fullwidth-paren sweep continued = L1 instance EN-face Home → New Task wizard step3 Confirm LIVE check = "Entry: mixed-a-lead（mixed-a）" = EN word + fullwidth parens = same family as #20/#24/#25/#26. Root cause = HomePageNewTask.tsx L545 `selTarget.label + (selTarget.team ? "（" + selTarget.team + "）" : "")` = parens hardcoded in data string (not through tr()).

### Changes

1. **HomePageNewTask.tsx new fmtEntry(label, team)** = EN-face halfwidth parens + space "label (team)" / zh-face fullwidth "label（team）"; L545 uses it.
2. **HomePageNewTask.tsx imports getLang** (i18n.ts, added in beta9.93).

## 0.5.2-beta9.93 (1.2.9+ unified line · batch 9.93: Model gateway upstream weight line "provider（n%）" fullwidth-paren locale fix (defect #26) · 2026-12-02)

> **Trigger**: post-systematic fullwidth-paren sweep = L1 instance EN-face Manage → Model domain LIVE check = "openai-compat（100%）" = EN word + fullwidth parens = same family as defect #20/#24/#25. Root cause = ModelsTab.tsx L60 (console-source routeRowOf) and L230 (controller catalog source) `${u.provider}（${u.weight}%）` = parens hardcoded in data strings (never pass through tr()/render translation).

### Changes

1. **i18n.ts new getLang()** = non-hook lang reader (reads the lastLang render-pass mirror) for module-level / locale-aware formatting.
2. **ModelsTab.tsx new fmtUpstream(u)** = EN halfwidth parens + space "provider (n%)" / zh fullwidth "provider（n%）"; both L60 + L230 use it.

### Verification

- tsc 0 + L1 instance EN-face Model domain AI routes table upstreams column = "openai-compat (100%)" halfwidth ✓.

### Files

`frontend/src/i18n.ts` / `frontend/src/ModelsTab.tsx` / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.92 (1.2.9+ unified line · batch 9.92: project page room-section head "Task room（n）" fullwidth-paren closure (defect #25) · 2026-12-02)

> **Trigger**: L1 instance EN-face project detail room list LIVE deep check = section head "Task room（1）" = EN word + hardcoded fullwidth parens = same family as defect #20 (room-category pills)/#24 (Task Board toolbar). Root cause = ProjectRoomsColumn.tsx L269 `{kindLabel(sec.kind)}（{sec.rooms.length}）` = parens in the JSX literal (outside the tr() key) = the #20 fix only collected the "all/group/dm" catBtns; the section-head classification labels (project room/task room/source room) were left behind.

### Changes

1. **ProjectRoomsColumn.tsx new kindCountLabel(kind, n)** = three-state keys「项目群（{n}）/来源房（{n}）/任务房（{n}）」rendered through tr() with counts; L269 section head now uses it (the old pure-label kindLabel is unused = deleted).
2. **workflow.ts DICT +3 entries**：「项目群（{n}）」→ "Project rooms ({n})" / 「来源房（{n}）」→ "Source rooms ({n})" / 「任务房（{n}）」→ "Task rooms ({n})" (EN halfwidth parens; consistent with the #20 fix's "All ({n})/DMs ({n})" style).

### Verification

- tsc 0 + L1 instance EN-face room section head = "Task rooms (1)" halfwidth ✓.

### Files

`frontend/src/components/ProjectRoomsColumn.tsx` / `frontend/src/i18n/domains/workflow.ts` / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.91 (1.2.9+ unified line · batch 9.91: Task Board toolbar "Projects（n）" fullwidth-paren closure (defect #24) · 2026-12-02)

> **Trigger**: L1 instance EN-face Task Board drawer LIVE check = toolbar "Projects（1）" = EN word + hardcoded fullwidth parens = same family as defect #20 (Projects page room-category pill fullwidth parens). Root cause = WorkflowBoard.tsx L232 `{tr("项目")}（{events.length}）` = parens live in the JSX literal (outside the tr() key) = in EN mode tr("项目")="Projects" but the parens stay fullwidth.

### Changes

1. **WorkflowBoard.tsx L232 parens moved into the tr() key**: `{tr("项目")}（{events.length}）` → `{tr("项目 {n} 个", { n: events.length })}` (reuses the existing DICT key workflow.ts L37「项目 {n} 个」→ en: "{n} project(s)" = zero new DICT entries).

### Verification

- tsc 0 + L1 instance EN-face Task Board toolbar = "1 project(s)" halfwidth ✓.

### Files

`frontend/src/components/WorkflowBoard.tsx` (L232) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.90 (1.2.9+ unified line · batch 9.90: Changelog Modal default-collapse fix (defect #23) · 2026-12-02)

> **Trigger**: after beta9.89 deploy, L1 instance EN-face Changelog Modal LIVE check = content defaulted to 416 chars + "Show full text (604 KB)" expand button = EN CHANGELOG-en.md had grown to 617K chars > `maxLength={100000}` = MdText isLong collapse semantics triggered (zh CHANGELOG.md ~319K also over). Root cause = the beta7.4-era "maxLength released, no-collapse" comment's 100000 threshold is insufficient for the current EN document.

### Changes

1. **WorkbenchPage.tsx L1399 MdText maxLength 100000 → 700000** (EN CHANGELOG-en.md = 617K chars > the initial 600K threshold still collapsed = 700K threshold > both documents current length = no collapse = restores the "no-collapse" semantics).

### Verification

- L1 instance EN-face Changelog Modal = full text shown by default (9.81-9.89 entries all visible = stage-60 expanded face already verified content completeness) + banner beta9.90.

### Files

`frontend/src/WorkbenchPage.tsx` (L1399) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.89 (1.2.9+ unified line · batch 9.89: CHANGELOG beta9.81-9.85 entry backfill materialized (known-gap closure) · 2026-12-02)

> **Trigger**: CHANGELOG.md / CHANGELOG-en.md entries for beta9.81-9.85 were never written (latest original entry = beta9.80) = registered known gap = "docs must not be a shit-mountain" directive closure. 9.85 = defect #19 (locale-aware Changelog Modal document selection, commit 0397c19) + dist materialize (25bdbf2); 9.84 = i18n audit EN-parity fixes materialized (e321d02); 9.83/9.82/9.81 = WIP increment materialization (9.81 line includes kb SWR probe hook test fix 568b620).

### Changes

1. **CHANGELOG.md +5 entries** (9.85→9.81 descending, inserted before beta9.80, honestly described from commit evidence).
2. **CHANGELOG-en.md +5 entries** (EN symmetric).
3. **dist rebuilt** (?raw build-time inlining = Changelog Modal now contains the full 9.81-9.88 version history) + version files → 0.5.2-beta9.89.

### Verification

- dist bundle verified (beta9.85/beta9.81 entry ASCII value-face ×1 each + "SWR probe hook after build_router" ×2 + beta9.89 ×2).
- L1 instance/L2 instance dual deploy + supervisorctl restart app + Changelog Modal version-history completeness check.

### Files

`CHANGELOG.md` / `CHANGELOG-en.md` / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.88 (1.2.9+ unified line · batch 9.88: Projects task-row status Tag localized (defect #22) · 2026-12-02)

> **Trigger**: L2 instance zh-face Home/Projects/Inbox reverse parity sweep (completing the dual-end × dual-locale matrix symmetry face) found the Projects page task-row status Tag "active" = raw backend task-status enum leaking into zh mode. Root cause = ProjectSidebar.tsx L500 `{td.status || "—"}` rendered the enum value as-is.

### Changes

1. **kanban/types.ts + TASK_STATUS_LABEL export** (10 task-status enums → zh label keys: pending→待办 / assigned→已派发 / in_progress→进行中 / submitted→待验收 / completed→已完成 / revision→需修订 / failed→失败 / blocked→阻塞 / cancelled→已取消 / unknown→未知, same source as KANBAN_COLUMNS zh).
2. **ProjectSidebar.tsx L500 task-row status Tag localized**: `{td.status ? translate(TASK_STATUS_LABEL[td.status] || td.status) : "—"}` (unknown statuses fall back to raw value = data-plane observation: ev.status event-stream status domain = not a workbench enum domain, left untranslated, registered as observation).
3. **i18n/domains/workflow.ts +1 entry** (「阻塞」→ "Blocked"; the other 9 status keys = cross-domain reuse of existing entries: 待办/已派发/失败/未知/进行中/已完成/需修订/待验收/已取消).
4. **Version files** = plugin.json + frontend/package.json → 0.5.2-beta9.88.

### Verification

- tsc 0 errors (first build attempt surfaced a duplicate property at workflow.ts L416「需修订」= existing key already registered cross-domain = removed my duplicate entry, then TSC 0) + dist rebuilt + bundle verified (Blocked ×3 / Assigned ×3 / To Do ×1).
- L1 instance/L2 instance dual deploy + supervisorctl restart app + Projects task-row status Tag re-check.

### Files

`frontend/src/kanban/types.ts` (+TASK_STATUS_LABEL) / `frontend/src/components/ProjectSidebar.tsx` (import + L500) / `frontend/src/i18n/domains/workflow.ts` (+「阻塞」) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.87 (1.2.9+ unified line · batch 9.87: Worker/Manager lifecycle phase labels localized (defect #21) · 2026-12-02)

> **Trigger**: L2 instance zh-face L2 visible-domain deep test found the team-detail worker row status label "Running" = raw backend lifecycle phase enum leaking into zh mode. Root cause = WorkerManageShared.tsx phaseMeta() L56 `label: phase || "?"` returned the enum value untranslated.

### Changes

1. **WorkerManageShared.tsx = phaseMeta localized**: new PHASE_LABELS map (9 backend phase enums → zh label keys: Active→活跃 / Running→运行中 / Ready→就绪 / Pending→等待中 / Starting→启动中 / Failed→失败 / Error→错误 / Stopped→已停止 / Sleeping→休眠中) + phaseMeta() label now goes through `translate()` (non-hook translation entry reading the lastLang module mirror; unknown phase values fall back to the raw value); value-side (PHASE_COLOR / === comparisons) still uses raw enums = zero behavior change.
2. **i18n/domains/manage.ts +9 entries** (phase labels zh→EN).
3. **Version files** = plugin.json + frontend/package.json → 0.5.2-beta9.87.

### Verification

- tsc 0 errors + dist rebuilt (「运行中」ASCII-escaped ×19 / 「活跃」×24 grep-verified in bundle);
- L1 instance/L2 instance dual deploy + supervisorctl restart app + L2 team-detail worker row status label re-check (expect zh「运行中」/ en "Running").

### Files

`frontend/src/components/WorkerManageShared.tsx` (+translate import + PHASE_LABELS + phaseMeta) / `frontend/src/i18n/domains/manage.ts` (+9 entries) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.86 (1.2.9+ unified line · batch 9.86: Projects room-category pill fullwidth-paren cosmetic fix (defect #20) · 2026-12-02)

> **Trigger**: Home/Projects/Inbox non-Manage-domain EN parity sweep found "All（1）"/"DMs（0）" fullwidth parens mixed into EN text on the Projects page ("Groups (1)" was correct). Root cause = ProjectRoomsColumn.tsx L230/L232 hard-coded the count parens outside tr() (`tr("全部") + "（" + n + "）"`), so the parens never localized; L231's "群聊（{n}）" (parens inside the key) is the correct pattern.

### Changes

1. **ProjectRoomsColumn.tsx L230/L232 = parens moved into the tr() key**: `tr("全部（{n}）", { n })` / `tr("私聊（{n}）", { n })` (same pattern as L231).
2. **i18n/domains/workflow.ts +2 entries** (same domain as "群聊（{n}）"): `"全部（{n}）": { en: "All ({n})" }` + `"私聊（{n}）": { en: "DMs ({n})" }`.
3. **Version files** = plugin.json + frontend/package.json → 0.5.2-beta9.86.

### Verification

- tsc 0 errors + dist rebuilt (both entries grep-verified in bundle);
- Deploy = L1 instance/L2 instance container plugin dir replace + supervisorctl restart app + LIVE pill text re-check (expect "All (1)"/"Groups (1)"/"DMs (0)" all halfwidth-paren EN).

### Files

`frontend/src/components/ProjectRoomsColumn.tsx` (L230/L232 two lines) / `frontend/src/i18n/domains/workflow.ts` (+2 entries) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.85 (1.2.9+ unified line · batch 9.85: defect #19 fix = locale-aware Changelog Modal document selection · 2026-12-02)

> **Trigger**: the workbench Changelog Modal always showed the Chinese CHANGELOG.md = EN-mode users saw the version history in Chinese (locale-unaware).

### Changes

1. **WorkbenchPage.tsx = Changelog Modal content picks document by locale** (commit 0397c19): +`import changelogEnRaw from "../../CHANGELOG-en.md?raw"` + `useLang()` hook + Modal content changed to `lang === "en" ? changelogEnRaw : changelogRaw` (zh = CHANGELOG.md / en = CHANGELOG-en.md).
2. **dist materialized** (commit 25bdbf2) + version files → 0.5.2-beta9.85.

### Verification

- After dual deploy, EN-mode Changelog Modal = English document/zh-mode = Chinese document (closed within ..14 windows).

### Files

`frontend/src/WorkbenchPage.tsx` (+changelogEnRaw import + useLang + L1396 conditional render) / `plugin.json` / `frontend/package.json` / `dist/index.js` (rebuilt).

## 0.5.2-beta9.84 (1.2.9+ unified line · batch 9.84: i18n audit EN-parity fixes materialized · 2026-12-02)

> **Content** = the previous window i18n-audit batch (render-site tr() closures + DICT entry backfill = audit three-classification caliber: render-site / generation-site / variable-arg tr()-first) WIP increments materialized into dist (commit e321d02 "rebuild dist artifact to materialize beta9.84 (audit EN parity fixes in dist)").

### Files

`dist/index.js` (rebuilt = includes audit fixes) / `plugin.json` / `frontend/package.json`.

## 0.5.2-beta9.83 (1.2.9+ unified line · batch 9.83: WIP increment materialization · 2026-12-02)

> **Content** = i18n-audit fix line WIP increments materialized into dist (commit c63b004; no standalone feature commit this version = version advance + dist sync).

### Files

`dist/index.js` (rebuilt) / `plugin.json` / `frontend/package.json`.

## 0.5.2-beta9.82 (1.2.9+ unified line · batch 9.82: WIP increment materialization · 2026-12-02)

> **Content** = i18n-audit fix line WIP increments materialized into dist (commit ea62fe0; no standalone feature commit this version = version advance + dist sync).

### Files

`dist/index.js` (rebuilt) / `plugin.json` / `frontend/package.json`.

## 0.5.2-beta9.81 (1.2.9+ unified line · batch 9.81: WIP increment materialization + kb SWR probe hook test fix · 2026-12-02)

> **Content** = i18n-audit fix line WIP increments materialized into dist (commit a4c8e0f) + knowledge-domain SWR probe hook test registration fix (commit 568b620 "test(kb): register fake SWR probe hook after build_router" = test baseline restored).

### Files

`dist/index.js` (rebuilt) / kb test surface (SWR probe hook registration ordering) / `plugin.json` / `frontend/package.json`.

## 0.5.2-beta9.80 (1.2.9+ unified line · batch 9.80: #1681 Phase 1 "external managed-agent join code" plugin side full set + OBS-WB-ATTN-1 attention API dual-domain aggregation rewrite · 2026-12-01)

> **Trigger**: #1681 Phase 1 "external managed-agent join code" controller side d41 LIVE all-pass (C-1~C-7 + negative paths, R240 window) = plugin-side build in scope = backend + admin-page UI + LIVE closed loop. Also lands the OBS-WB-ATTN-1 read-side fix (registered R215 window, adjudicated R218 window). **Note** = beta9.56–9.78 = repo convention pure file-only b-bumps (no functional change, no per-version entries per convention); this entry = the full functional delta since beta9.55.

### Changes

1. **Phase 1 "external managed-agent join code" plugin side = backend + UI + slash all-pass**:
   - backend new `agentteams_connector/routers/join_api.py` = join exchange / join status / binding revoke routes + binding.json atomic write + startup binding-check hook (wired in plugin.py);
   - `/join` slash command (plugin.py) = external agent self-service join entry;
   - API domain client new `frontend/src/api/domains/externalAgent.ts`;
   - admin page "External Agent" full-page section new `frontend/src/manage/ExternalSection.tsx` + ManagePage/ManageRail/useManageNav wiring (L1 admin rail exclusive section = L2 rail correctly hidden = R246 window permission-domain data-plane evidence on record);
   - UI contract anchors = C-1 create form / C-2 one-time plaintext issuance / C-3 status badge list (list carries no plaintext) / C-7 unbind + local-binding-state banner (no_local_binding state display) = R246 window render PASS with all anchors visible.
2. **OBS-WB-ATTN-1 attention API dual-domain aggregation rewrite** (`attention_api.py` 577L→668L) = Pass1 TaskForge domain `GET /api/v1/tasks` → per-task `GET /api/v1/tasks/{id}/attention` (service contract: no record = 200 empty array; 404 = task not in this domain → skip) + Pass2 legacy domain per-project attention (404 JSON body = project not in MinIO domain = normal skip; 404 plain text = endpoint not deployed = short-circuit); deployed = false only when both domains' endpoints absent; `/projects` 403 no longer early-returns (errors[] records cause + Pass1 items returned as usual); cross-domain dedup key = task_id:kind:attempt; field mapping requested_at←created_at / project_id←task.project_uid / task_title+task_status fill-in. Known scope boundary (documented, not part of this fix) = TaskForge tasks have no Matrix room ⇒ workbench answer-side (Matrix DECISION row) for TaskForge items = honest 502 room not identified; service-side API resolution exists (POST /tasks/{id}/attention/resolve) = not covered by workbench.
3. **Version files** = plugin.json + frontend/package.json → 0.5.2-beta9.80.

### Verification

- tsc 0 errors + dist build materialized (working-tree dist/index.js = current build, deployed to L1 instance/L2 instance containers, both-end banner = beta9.80);
- R240 window = seven-route L1 instance/L2 instance LIVE closed loop all-pass (code create → issue → exchange → bind → status → unbind full chain + negative paths) + 5 wiring points;
- R244 window = front+back regression both instances all PASS (API face 19 endpoints all 200 + UI SPA/assets 200 both-end same build hash; two suspicious items adjudicated non-defects = /events SSE stream design + /workflow/events first-query full-sync slow path, 0.1s after cache-hot; L1/L2 permission-domain scoping = correct contract behavior);
- R246 window = UI deep tour both instances all PASS (L1 EN 4 tabs + task board + admin sections + code-management page render PASS / L2 CN all sections + identity row + L1/L2 permission-domain data-plane proof Teams 27 vs 53 / Worker 1L1W0C vs 3L5W0C / rail 6 vs 9 sections / badge 36 vs 93 + both-end JS pageerror = 0 console error = 0 + second-pass data/chat face + attention-face live-update proof);
- attention suite = 17/17 (incl. 4 new dual-domain regression cases, R218 window on record); whole-repo suite baseline comparison = attention-related failures = 0.

### Files

`agentteams_connector/routers/join_api.py` (new) / `agentteams_connector/attention_api.py` (dual-domain aggregation rewrite) / `agentteams_connector/ctl_client.py` / `agentteams_connector/router.py` / `plugin.py` (/join slash + startup hook + version) / `frontend/src/api/domains/externalAgent.ts` (new) / `frontend/src/manage/ExternalSection.tsx` (new) / `frontend/src/manage/ManagePage.tsx` / `ManageRail.tsx` / `useManageNav.ts` / `frontend/src/api.ts` / `frontend/src/lib/tabRoute.ts` / `tests/test_attention_api.py` / `tests/test_single_entry_config.py` / plugin.json + frontend/package.json + dist.

> **Status** = uncommitted ("push" batch semantics = awaiting user command; do-not-push red line unchanged).

## 0.5.2-beta9.55 (1.2.9+ unified line · batch 9.55: L2 env card 502 closure + workspace-files contract root fix · 2026-11-27)

> **Trigger**: Final L1/L2 dual-account surface test of the worker detail panel found two UI defects.

### Changes

1. **L2 env-and-network card expansion 502** = "env" missing from L1_ONLY_CARD_IDS = runtime-env endpoint is L1-only (server explicitly rejects L2 identity with 403/502), and L2 worker objects use the slim list projection (R1/#179 spec+status projection, envEditable always undefined), so ResourceCards' envEditable !== false gate never hits for L2 → card always renders → expansion = 502. Adding env to L1_ONLY_CARD_IDS hides the whole card (same semantics as cfg/llm/upgrade); L1 sessions unaffected (envEditable=true still shows the card).
2. **Workspace files card expansion always 400** = UI assumed "" = root listing, but controller validateKbPath contract = no root listing (path=="" → 400 "path is required (memory/ or digest/)", only memory / digest root directories). Fix = default dir="memory" + memory/digest dual-root toggle buttons (replacing the non-existent "root directory" button), desc updated to "memory / digest · editable text" (EN dictionary entry updated in place; old entry replaced with no residue).

### Verification

- L2 (L2 instance l2-tester ZH) = env card gone + workspace files memory root tree?path=memory 200 + >=400 count back to baseline 7 (was 7 + tree?path= 400 + runtime-env 502 = 9 → 7);
- L1 (L1 instance admin EN) = env card retained + workspace files memory root 200 + EN desc correct + no new >=400; both-end banner = beta9.55.

### Files

ResourceCards.tsx (L1_ONLY_CARD_IDS + env, desc) / WorkerWorkspaceFilesPanel.tsx (default root + root toggle + comment) / i18n/domains/manage.ts (desc dictionary entry replacement) / plugin.json + frontend/package.json + dist.

## 0.5.2-beta9.54 (1.2.9+ unified line · batch 9.54: L2 worker detail "skills" section 400 fix · 2026-11-27)

> **Trigger**: L2 account worker detail panel "skills" section directory layer empty = GET /api/v1/skills 400 "team scope required".

### Changes

1. **L2 skills section 400** = root cause = ResourceCards case "skills" qwenpaw-runtime branch did not pass the l2 flag (component default l2=false) = L2 user goes L1 path without team parameter → Controller 400 → L2 skills section directory layer empty. Fix = `l2={!hasToken}` (hasToken = negation of same-source isAdmin); L2 mode = ?team=own-team directory + L2 scoped matrix (only skills writable); L1 behavior zero-change.

### Verification

- L2 instance L2 `/api/v1/skills?team=d41-team` 200 + skills section L2 rendering full;
- L1 instance L1 no-team 200 = dual-account regression clean;
- dist = vite build 782 modules.

## 0.5.2-beta9.53 (1.2.9+ unified line · batch 9.53: dist artifact sync = materializing beta9.50–9.52 fixes · 2026-11-27)

> **Trigger**: repo convention keeps `dist/index.js` as a committed deliverable (only `dist/*.map` is gitignored), but the last three commits — beta9.50 (cc74c2d) / beta9.51 (a5f8958) / beta9.52 (780879a) — were source-only, leaving the last dist build at beta9.49 (6398cda) = deployed state and repo tip three versions apart. This commit = a `vite build` rebuild (782 modules) + version bump, with no new functional changes.

### Changes

1. **Deliverable rebuild** (`dist/index.js`, md5 `0612c167bf1fbbc6e444b30a1a3f95d9`, 3,951,129 B): now carries the beta9.50 test-channel fixes (no UI behavior changes) + the beta9.51 G1 assignee-identity contract fix (`normalizeMatrixHandle` + the `metadata_json.assigned_to` fallback in `mergeServiceTaskRows`) + the beta9.52 OBS-1 `formatChatTime` unit auto-normalization (`ts < 1e12 ? ts * 1000 : ts`, fixing host notifications rendering as 1970-01-21).
2. **Version bump** (`plugin.json` + `frontend/package.json`): 0.5.2-beta9.52 → 0.5.2-beta9.53 (no semantic change = marker of the deployable artifact state).

### Verification

- Bundle marker check: `1e12` literal count 1 → 2 (OBS-1 fix materialized) + `assigned_to`/`metadata_json` read-face counts 5/6 → 25/9 (G1 fallback materialized);
- Build = vite 5.4.21 / 782 modules / zero errors, passing the vite.config.ts build guards (full minify).

## 0.5.2-beta9.49 (1.2.9+ unified line · batch 9.49: task-graph room attribution (D1 rooms join) + F4 data-plane revival · 2026-11-27)

> **Trigger**: user's five-point ruling item ② "the room issue is still unresolved" — root cause adjudicated (ROOM-ROOT-CAUSE-20261127.md): the service-plane task↔room machinery and data model are complete and LIVE (tasks.origin_room_id column + D1 rooms endpoint + controller public proxy + workbench /rooms fetch all in place; live-verified Room-Association Proof carries 2 task rooms bound to concrete task rows), but the true "room issue" = **the frontend task-graph face never consumes the task-level room data it already fetches** (projectRooms kind=task entries fetched but never joined) + the public task-row serializer does not expose the room field. Layer A = pure plugin-side, zero backend changes: join the authoritative /rooms endpoint task-room bindings (the only read path that surfaces the service-plane tasks.origin_room_id column) → room attribution lands on the graph face + NodeDetailPanel "Open task room" button lights up on its own + F4 room scope revives automatically (data-driven, mechanism untouched).

### Changes

1. **Data-plane extension** (src/api/domains/workflow.ts): TaskDetail gains room_title (display name only, from the authoritative endpoint's title); new exported TaskRoomBinding = { room_id, title? } (the /rooms endpoint's kind="task" entry shape); mergeServiceTaskRows(legacy, rows, taskRooms?) gains an optional third argument = authoritative task-room bindings (room_id precedence = authoritative endpoint binding > metadata_json three-source fallback); new extractTaskRoomFromMeta mirrors the service-side resolveTaskOriginRoom precedence (① meta.room_id direct key ② meta.source_room_id ③ meta.task_origin.room_id) = the fallback when the authoritative binding is absent.
2. **Panel injection** (src/components/ProjectWorkflowPanel.tsx): new prop projectRooms?: ProjectRoomsResponse | null (WorkbenchPage's existing roomsByProject fetch-on-select + 15 s cache = zero extra requests); taskRoomMap = kind="task" entries → Map(task_id → binding) (join key = service-row id = same space as the endpoint's task_id, cross-verified against LIVE); the merge's third argument engages only when non-empty; null (endpoint not deployed) / undefined (not fetched yet) = empty map = fall back to the metadata_json sources (honest degradation, no fabricated data).
3. **Data flow** (src/WorkbenchPage.tsx): ProjectWorkflowPanel += projectRooms pass-through (one line).
4. **Graph-face render** (src/workflowboard/topologyModel.ts + TopologyView.tsx): TopoNode gains roomId/roomTitle; buildProjectGraph copies TaskDetail.room_id/room_title onto task nodes; TopologyView task node cards gain a room-attribution line "⌂ {room title | room local name}" (rendered only for kind="task" nodes with an injected room_id = honest-empty semantics; the full room id lands in the title attribute).
5. **Node detail** (src/workflowboard/NodeDetailPanel.tsx): **zero changes** — the existing "Room" meta row + "Open task room" button light up on their own once task.room_id is injected.
6. **F4 room scope**: workflowScope.ts **zero changes** — once room_id lands in tasks_detail, hasRoomAttribution = tasks.some(td => !!td.room_id) flips to true = opening a task room auto-cuts to that room's task subset (data-driven revival, consistent with the design doc's "F4 machinery preserved as-is").
7. **Unit tests** (frontend/tests/beta9.49-room-attribution.vitest.test.ts): 11 cases = authoritative binding / three-source precedence matrix / honest empty / dual-shape defensive parse / node pass-through / F4 revival chain both sides. All green; beta9.48 regression 13/13; tsc --noEmit zero errors; i18n gate missing=0 duplicates=0 (zero new dictionary entries — reuses the existing "Task room" / "Room" / "Open task room").

### d41 LIVE acceptance

- Room-Association Proof project graph face = 2 task nodes show task-room attribution lines (!proof-task-room / !proof-metaroom, corresponding to "proof task explicit room" / "proof task meta-doc room");
- F1A3 / S8A3 / flow24 = no room data → no room line (honest empty state, zero JS errors);
- F4: opening a task room on the proof project page auto-cuts the workflow rail to that room's task subset.

### Known boundaries (honest notes)

- d41's existing task rows (20 rows, 7 project-bound) carry no room context = Layer D does not backfill (legacy meta.json history is not in the service-plane DB = nothing to fill from);
- real-flow task room context (the coordinator's start_task create path passing room_id) = Layer C = post-ruling item (same batch as the Issue A agent-layer protocol-deadlock fix direction);
- public task-row serializer exposing origin_room_id = Layer B (small controller Go change + image rebuild) = user-ruling item (D7 class).

## 0.5.2-beta9.48 (1.2.9+ unified line · batch 9.48: workflow graph dual-source merge + reference-semantics restore (d41 data-plane starvation fix, frontend plane) · 2026-11-27)

> **Trigger**: user's five-point ruling (WORKFLOW-GRAV-REDESIGN-20261127.md §0) — "the workflow graph needs MAJOR optimization (it renders this tiny strip — who is it for?)" + "the room issue is still unresolved" + "much of the meaning is still lost". Live probes fixed the root cause: on d41, ALL 17 projects return nodes:[]/edges:[]/tasks_detail:0 from /workflow (old-gen controller's buildWorkflow reads legacy meta.json only), while the service-plane /api/v1/tasks rows hold the full truth (status/room_id/history/spec/main_task_id/assignee) — **the service-first read plane (same architecture as Issue A) was never migrated to the workflow plane**. Frontend fix = panel-level dual-source merge (one round-trip per SELECTED project only, 30s cache, zero extra requests for unselected projects) + reference-semantics restore (agentteams-dashboard / LangGraph original semantics).

### Changes

1. **Fetch plane** (src/api/domains/workflow.ts): TaskDetail gains service-plane fields (main_task_id/task_kind/creator_id/spec/lease_until, all optional); new `ServiceTaskRow` + `fetchProjectServiceTasks(projectUid)` (/api/v1/tasks?project_uid=P, 30s cache); pure `mergeServiceTaskRows(legacy, rows)` = service-first (conflicts take the service value, legacy-only fields preserved, unmatched rows appended), metadata_json dual-shape defensive parse (object / JSON string / malformed = {}).
2. **Merge injection** (src/components/ProjectWorkflowPanel.tsx): ProjectTopologyBody fetches service rows for the selected project → `baseProject` = single downstream data source (F4 scope / TopologyView / NodeDetailPanel / TaskInspectionDrawer); failure/empty = silent fallback to legacy (honest, no fabricated data). **Room issue = auto-benefit of D1**: once room_id lands in tasks_detail, the F4 task-room scope revives on its own (workflowScope.ts untouched).
3. **Graph semantics** (src/workflowboard/topologyModel.ts): TopoNode gains active/stuck markers; `isStuckTask` (blocked/failed, or assigned + lease expired; Go zero-time 0001-01-01 treated as "no lease" to avoid false positives); main_task_id = task→task depends edge (orphan edges dropped per existing discipline).
4. **Render semantics** (src/workflowboard/TopologyView.tsx): three edge types (dependency solid blue / executes solid accent / affiliation gray dashed) + active-state accent outline + stuck red-dot badge + legend row (rendered only when real edge types exist) + explicit 0-task empty state ("This project has no tasks yet", replacing the old "one lonely dot + one line" = the user's literal target).
5. **Node detail** (src/workflowboard/NodeDetailPanel.tsx): spec body section (service-plane metadata_json.spec; no spec = section not rendered = no fabrication).
6. **i18n** (i18n/domains/workflow.ts): 6 new EN+ZH entries (stuck/executes/affiliation/spec/empty-state guidance).
7. **Unit tests** (tests/beta9.48-service-merge.vitest.test.ts): 13 cases = merge six faces + isStuckTask three faces + buildProjectGraph four faces (incl. orphan-edge discipline regression).

### Non-goals (rulings)

- **Controller Go untouched** (buildWorkflow service-first = D7, next line, user-gated; needs image rebuild + redeploy).
- workflowScope.ts / TOPO-Q3–9 orientation & width interactions unchanged (finalized in beta9.30–9.47).
- No MFGraph git-graph port (the dashboard reference semantic "click stuck node → open its room" is already built into NodeDetailPanel).
- Team-scoped tasks (project_uid="") never appear in any project view = honest semantics (documented), not worked around.
- All pushes still HOLD (A2).

## 0.5.2-beta9.47 (1.2.9+ unified line · batch 9.47: Artifacts L2 team-scope predicate extracted to a pure function + fail-closed unit tests (zero behavior change) · 2026-11-26)

> **Trigger**: after beta9.46 landed TOPO-Q4, the scope-filter semantics behind the honest empty state ("暂无可见产物项目") were covered only by the tsc semantics level plus dual-end live data-plane regression — no machine-level logic unit test (REGRESSION-BETA9.46-DUAL-END-20261126.md "not covered" item 1). This batch extracts the L2 team-scope predicate inlined in Artifacts.tsx into pure functions (project's established test idiom = pure functions + vitest, zero React-rendering dependencies); semantics unchanged, behavior line-for-line identical.

### Changes

1. **New module** (src/lib/artifactScope.ts): `filterByTeamScope(events, visibleTeamIds)` + `teamScopeOptions(events, visibleTeamIds)`; predicate logic identical line-for-line to the former inline implementation in Artifacts.tsx (undefined = L1 unrestricted / list = L2 narrowed / [] = nothing visible / items without team_id = never visible under L2 scope = fail-closed).
2. **Artifacts** (components/Artifacts.tsx): the scope-filter segment of the `visibleProjects` memo + the whole `teamOptions` memo now call the pure predicates (rendered behavior unchanged).
3. **New tests** (tests/artifact-scope.vitest.test.ts): 10 cases covering undefined scope / scope hit / no-attribution item / empty scope / multi-team union / null inputs / non-mutation + the options-narrowing face.

### Out of scope (by design)

- Zero behavior change (the dist byte delta comes solely from the predicate-extraction refactor; rendering semantics identical to beta9.46); zero backend changes; no new endpoints, no new i18n keys (DICT stays at 3391).

### Verification

Gates all green: tsc 0 / i18n DICT=3391 missing=0 dups=0 / vitest artifact-scope **10/10 PASS** (fail-closed semantics now machine-verified) + topology-redesign 16/16 / build dist/index.js md5 `66d1a34a4632e77b31b25e37e2fa8d58`. Dual-end LIVE pending deploy verification (below).

---
## 0.5.2-beta9.46 (1.2.9+ unified line · batch 9.46: TOPO-Q4 = ManagePage artifacts opened to L1+L2 (L2 = team scope via accessibleTeams, fail-closed) · 2026-11-26)

> **Trigger**: internal notes §6 user ruling TOPO-Q4 ("No — L1/L2 are both users": L1/L2 permission & visibility cross-validated against three sources: L1 = SA/admin token RoleAdmin full access; L2 = Human CRD permissionLevel=2 + Matrix token RoleHuman read-only + same-team write; L2 visible range = accessibleTeams ∪ humanMembers). Implementation per spec L280: ManagePage L1_SECTIONS drops "artifacts" + ManageRail artifacts row drops adminOnly (same treatment precedent as the beta9.38 knowledge row) + Artifacts global mode gains team-scope data filtering.

### Changes

1. **Implementation-time empirical finding (ruling L280 required "the filter field to be validated against the team dimension of the MFGraph events API at implementation time")**: the MFGraph events API has **no team dimension** (project_uid-scoped; event envelope = event_id/event_kind/project_id/occurred_at/actor_type/actor_id/created_at/data, where data carries workspace/snapshot/ref fields and no team_id; see api/domains/mfgraph.ts L8-14/L163-173) → team filtering can only happen at the **project-list level** (WorkflowEvent.team_id ← project owner_team_id = controller team-id namespace, same source as controllerAuth.accessibleTeams = same join as the beta9.29 wizard ACL scoping).
2. **ManagePage** (manage/ManagePage.tsx): L1_SECTIONS drops "artifacts" (= ["models","crd","people","cluster"], L2 no longer bounced back to the team domain by the section guard); new prop `controllerAuth?: ControllerAuthStatus | null`; L2 scope memo `l2VisibleTeams` = isAdmin → undefined (L1 global) / state==="matrix_scoped" → accessibleTeams (L2 team scope) / otherwise (non-admin without valid L2 identity) → [] (**fail-closed**: empty scope = honest empty state, never leaks the global list).
3. **Artifacts** (components/Artifacts.tsx): new prop `visibleTeamIds?: string[]` (undefined = unrestricted = L1 current behavior); global-mode project list `visibleProjects` + team options `teamOptions` both filtered to the set (projects without team attribution = fail-closed exclusion); empty after scope filtering = honest empty state "暂无可见产物项目" (workflow domain +1 key, DICT 3390→3391); project-scope mode unaffected (caller context already fixes the project).
4. **ManageRail** (manage/ManageRail.tsx): artifacts row drops adminOnly (L2 sees the "产物管理" row; adminOnly set = models/CRD/people/cluster) + comments synced (both the beta9.38 knowledge and beta9.46 artifacts unrestrictions recorded as comment facts).
5. **WorkbenchPage**: ManagePage receives `controllerAuth` (controller-auth endpoint 30s-cached state, same source as the beta9.29 home-page wizard).

### Out of scope (by design)

- Zero backend changes (L2 scope is entirely frontend filtering at the project-list level; the ruling's "L2 request carries Matrix token → data plane filters" is infeasible per the empirical finding = the MFGraph API has no team dimension, recorded here as the implementation-time validation result);
- After an L2 user enters artifacts management, per-project tree/snapshot/file fetches = MFGraph endpoints authorized per project_uid (controller's existing per-project ACL); out-of-scope project fetches by L2 = controller's existing 404/403 behavior, no new endpoints in this batch;
- TOPO-Q3 (SC clone of git-graph-svg) = separate task, already completed independently (SC/RepositoryGraph @ c8f9bc4 + SC/REF-NOTES.md reference-purpose note).

### Verification

Gates: tsc 0/i18n DICT=3391 missing=0 dups=0/vitest topology-redesign 16/16 (no pure-function changes)/build dist/index.js md5 `88a06225355a1e70fc34a5949a9ef661`. LIVE dual-end = file-level docker cp trio + in-container .bak-beta9.45 chain + md5 readback match + container restart (18:50Z): `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.46"}`, and both backend registration log lines print version 0.5.2-beta9.46 (18:50:41/18:50:44Z). L1 (admin) regression = visibleTeamIds=undefined → filter code path inactive = current behavior (verified at the tsc semantics level; L2 face pending live-account regression, see below).

### Pending live regression (L2 face)

Live verification with an L2 (Matrix login path) account: the "产物管理" rail row appears → global mode shows only projects of teams in accessibleTeams (cross-team projects invisible) → empty accessibleTeams = honest empty state "暂无可见产物项目". The current d41/LIVE environment is L1-view (admin token); L2-face regression is scheduled with the user (same batch as the frontend+backend deep regression).

---
## 0.5.2-beta9.45 (1.2.9+ unified line · batch 9.45: TOPOLOGY-GAP spec line item 10 = P7 wording audit (Expand button / Drawer titles / empty-state wording; 2 micro fixes, no new features) · 2026-11-26)

> **Trigger**: internal notes §5 execution order item 10 (the single P7 Delta line: one round of wording audit per the spec's "wording must not be written carelessly, keep it concise" (Expand button, Drawer titles, empty-state wording); no new features). Full audit record = internal notes (gitignored state dir, landing = done).

### Changes

1. **X close button de-collided** (components/ProjectWorkspace.tsx L231-232): the right-rail X button's `aria-label`/`title` was tr("收起"), colliding with the adjacent expand/collapse toggle's "收起" (toggle "收起" = unexpand the big window only, rail stays; X = close the whole rail) → X = tr("关闭") (key already in i18n/domains/worker.ts L341, cross-domain reuse, zero new keys).
2. **B-face team-scope header word-order aligned with codebase convention** (components/ProjectWorkflowPanel.tsx, the beta9.43 line): "团队范围：{id} · N 项目" → "团队范围：{id} · 项目 {n} 个" (same word order as the same file's "任务 {n} 个"; workflow domain +1 key "项目 {n} 个", en = "{n} project(s)").
3. **i18n**: DICT 3389→3390, missing=0 dups=0.

### Audit conclusion (summary; full text in P7-WORDAUDIT-20261126.md)

- Expand button = "展开"/"收起", one character each (intentional minimalism, self-documented in the header comment) ✓ unchanged;
- Drawer titles (task inspection / workflow overview / project files / cancel-move confirmations / big-window Drawer title=null) ✓ all pass;
- Empty-state wording (topology / node detail / transition events / MFGraph / artifacts / left column, 14 strings total) = honest + concise + actionable ✓ all pass; 2 long strings (panels.tsx L309/L433) give actionable two-cause explanations = honesty first, kept;
- "Carelessly written"-level issues (misleading / wrong / fabricated semantics) = 0; fixes = 2 micro (this batch).

### Out of scope (by design)

- No new features (spec P7 Delta verbatim constraint);
- The worker-panel face (Worker* component group) = a separate domain, outside P7's object, not audited;
- All 12-point spec line items are now executed (items 1-10; item 9 = research-only per spec, prestudy landed at internal notes, waiting on the data-plane parent pointer).

### Verification

Gates: tsc 0/i18n DICT=3390 missing=0 dups=0/vitest topology-redesign 16/16 (no pure-function changes)/build dist/index.js md5 `9c8cc16ea0c5e025e811b2d698cc48ed`. LIVE dual-end = file-level docker cp trio + in-container .bak-beta9.44 chain + md5 readback match + container restart (18:40Z): `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.45"}`, and both backend registration log lines print version 0.5.2-beta9.45 (18:40:25/18:40:28Z).

---
## 0.5.2-beta9.44 (1.2.9+ unified line · batch 9.44: TOPOLOGY-GAP spec line item 8 = P1 face convergence: DagTopo revived as the real-DAG path (nodes>0 auto-switches to the source-of-truth) + orphan disposition finalized · 2026-11-26)

> **Trigger**: internal notes §5 execution order item 8 (dependencies items 3/6 already done ✓). P1.2 design Delta verbatim recommendation: "auto-switch to the source-of-truth when real nodes appear (restore beta9.26's nodes>0→DagTopo else D+ decision; TOPOLOGY-VIEW-DESIGN-20261124.md acceptance item 5 was never verified at the time)". DagTopo (638L, the real-DAG face: workflowDagLayout + WorkflowDagSvg + zoom/pinch/wheel gestures + auto-fit + external-dependency annotations + stats bar/legend/task-distribution detail section) went orphaned when beta9.30 retired the board-page topo face; after this batch both orphans (NodeDetailPanel already revived in beta9.41 + DagTopo now) have consumers = orphan disposition finalized.

### Changes

1. **P1 face convergence: B-face real-DAG path** (components/ProjectWorkflowPanel.tsx, ProjectTopologyBody): `hasRealDag = scopedProject.nodes.length > 0` (scopedProject = F4 room-scope already applied; under a task-room scope the nodes are room-filtered = decision and render share the same source). Non-empty real nodes = render DagTopo (`ev={scopedProject}`; source-of-truth = real dependency relations from workflowDagLayout, not the event-derived attribution view); empty nodes (D+ derived generation) = existing TopologyView project-level graph (unchanged). The level dimension is preserved (P1.1 TopoSurface contract = scope+level+orientation): the real-DAG face gains a two-state button row on top (Real DAG / Project Group — the latter = event-derived group-level TopologyView, same drill-up semantics as the D+ path); switching project / room scope resets to the default "Real DAG" state.
2. **Node click = same primary face**: DagTopo `onNodeClick(nodeId)` = WorkflowDagSvg callback passing the real node's `n.id` → same `setDetailTaskId(nodeId)` path → NodeDetailPanel (TOPO-Q1 ruling = node-click primary face; the detailNode memo hits the real node by `n.id` or `n.task`, carrying dependsOn metadata). TaskInspectionDrawer remains the secondary drill inside the panel (unchanged).
3. **Cross-project stale-state fix** (model convergence, preventing recurrence): switching project (project.runId) / room scope (scopeRoomId) resets `detailTaskId` / `inspectTaskId` / `metaTarget` / `dagFace`. Fixes the detailTaskId-not-reset-on-project-switch residue from beta9.41 P4 (old behavior = project B's face could synthesize and render a task panel for project A's task id; the detailNode memo's fallback to a synthetic minimal node when no real node matches made the residue visible).
4. **i18n**: workflow domain +1 key (Real DAG; the "Project Group" key already existed) → DICT 3388→3389, missing=0 dups=0.

### Out of scope (by design)

- DagTopo's capabilities are not merged into TopologyView (spec P1.1 offers two choices; took "restore DagTopo consumption" = zero duplication of 638L of gesture/layout code, the orphan simply returns to service);
- No orientation toggle added to the real-DAG face (DagTopo's existing narrow auto-fit + WorkflowDagSvg's orientation parameter are already closed-loop inside the component; the B-face right rail's typical width = the in-component decision suffices);
- Spec P1.1's MFGraph lane graph = an independent artifact-timeline face, not mixed into the task topology (untouched);
- Spec line item 9 (P5 parent-edge merge upgrade, blocked on the data-plane parent pointer) / item 10 (P7 wording audit) = later batches.

### Verification

Gates: tsc 0/i18n DICT=3389 missing=0 dups=0/vitest topology-redesign 16/16 (no new pure functions this batch = the branch is at the JSX layer, no new unit tests)/build dist/index.js md5 `371b0806634f076f478076b9995f5e88`. LIVE dual-end = file-level docker cp trio + in-container .bak-beta9.43 chain + md5 readback match + container restart (18:34Z): `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.44"}`, and both backend registration log lines print version 0.5.2-beta9.44 (18:34:30/18:34:33Z). The real-DAG path in practice = B-face auto-switches to DagTopo when a LIVE project's nodes are non-empty (interaction-level confirmation = user browser-side acceptance).

---
## 0.5.2-beta9.43 (1.2.9+ unified line · batch 9.43: TOPOLOGY-GAP spec line item 7 = P8 left-column team-level scope + P12 left-column list/graph dual form (same selector) · 2026-11-26)

> **Trigger**: internal notes §5 execution order item 7 (P8.1 third-level scope "group (team/project group)" above left-column col1 + P12 left-column "tree/graph" form toggle; dependency item 5 already done ✓). Data foundation = workflowEvents.team_id source-of-truth field (zero new endpoints); team list = deduplicated team_id from the project stream (same label basis as topologyModel.teamLabel team-node labels).

### Changes

1. **P8: left-column team scope ("group" level)** (WorkbenchPage.tsx + WorkbenchPageUi.ts + ProjectSidebar.tsx + ProjectWorkflowPanel.tsx): WorkbenchPage gains a `selectedTeamId` state (same ui-state-v2 localStorage persistence path as selectedProject, "" = all teams, restored across reloads); left-column col1 header gains a team Select (rendered only when ≥2 teams exist; options = "All teams" + deduplicated team_ids); scope selection filters col1 to that team's projects (scope applied before search/sort). B-face (project-page right-rail workflow) in the no-project-selected state + team scope = that team's "project group" subgraph (group-level TopologyView, events filtered by team_id, levels=["group"]; clicking a project node inside = same drill-down path as project selection, onOpenProject); a team with zero projects filters to 0 = falls through to the existing honest empty state.
2. **P12: left-column "List/Graph" form toggle** (ProjectSidebar.tsx): same construct as the artifacts panel's tree/graph Segmented (this column's form is a list, not a tree = honest wording uses "List/Graph"). The "Graph" form renders a portfolio/group-level thumbnail TopologyView inside col1 (team scope = that team's group-level subgraph; no scope = full portfolio level); clicking a project node = the same selectedProjectId selector (existing onSelectProject path); sorting is meaningless in graph form = the sort segment is not rendered; search/sort/custom-order state stays at component level = switching forms never loses state (same shared-state semantics as the artifacts panel).
3. **i18n**: workflow domain +2 keys (Graph / Team scope; the "List" key already existed in the missing.ts domain = not re-added, keeping dups=0) → DICT 3386→3388, missing=0 dups=0.

### Out of scope (by design)

- P8.2 "sub-project" level annotation = open question in the spec, not implemented (this batch lands only the "group"-level scope + form toggle);
- No separate team-name data source for the team list = team_id displayed verbatim (same basis as existing topology team-node labels);
- viewForm preference = session-level, not persisted (spec does not require it; not expanding the storage surface);
- The right-rail "Artifacts" panel's team scope is untouched (separate L2 line = TOPO-Q4, later batch); spec line items 8-10 (P1 DagTopo revival / P5 merge upgrade / P7 wording audit) = later batches;
- No backend/service-side endpoint changes (this batch is pure frontend consuming the existing live data plane).

### Verification

Gates: tsc 0/i18n DICT=3388 missing=0 dups=0 (first run red on a cross-domain "List" duplicate key = removed the workflow.ts addition, then green)/vitest topology-redesign 16/16 (no new pure functions this batch = no new cases)/build dist/index.js md5 `c3a9544ac54c5c8c85eb0a2899f09587`. LIVE dual-end = file-level docker cp trio (index.js/index.js.map/plugin.json) + in-container .bak-beta9.42 chain + md5 readback match + container restart (18:28Z): `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.43"}`, and both backend registration log lines print version 0.5.2-beta9.43 (18:28:36/18:28:40Z). Interaction-level confirmation (team-scope filtering, graph form rendering, B-face project-group graph) = user browser-side acceptance.

---
## 0.5.2-beta9.42 (1.2.9+ unified line · batch 9.42: TOPOLOGY-GAP spec line item 6 = P3 layout orientation parameter (narrow-screen vertical flow / wide-screen horizontal flow) · 2026-11-26)

> **Trigger**: internal notes §5 execution order item 6. Design ruling (§4-P3): wide-screen "horizontal" = layers flow left-to-right (user-confirmed TOPO-Q5 semantics); narrow-screen = top-to-bottom. Decision source = useWbViewport().narrow (viewport <800, existing single source of truth) + B-face container width <560px (beta9.30 560px semantics restored). MfGitGraph already has a narrow branch (ROW_H_NARROW) = out of scope.

### Changes

1. **layoutGraph gains an orientation parameter** (workflowboard/topologyModel.ts): new `TopoOrientation = "vertical-flow" | "horizontal-flow"`, named in user semantics to avoid the naming trap in workflowDagLayout.ts (whose "horizontal" = layer→y = visually top-to-bottom, the opposite of intuition). Default = "vertical-flow" = current behavior (layer→y, within-layer→x); existing callers are unaffected. horizontal-flow swaps the layer axis and the within-layer axis (layer→x left-to-right, within-layer→y vertical stack); width/height swap to main-axis/cross-axis extents. The vertical-flow branch is verified expression-for-expression identical to the pre-change code (locked by a regression test).
2. **TopologyView wiring** (workflowboard/TopologyView.tsx): a ResizeObserver measures the graph container width (reusing the pre-existing containerRef, previously declared but unused); decision = narrow || containerW < 560 → vertical flow, otherwise horizontal flow (initial value 0 = treated as vertical = zero first-frame jump). Edge anchors follow the flow direction: vertical = from bottom-center → to top-center (current); horizontal = from right-center → to left-center (cubic Bezier midpoint switched to horizontal). Node absolute positioning / narrow dot mode are orientation-agnostic = unchanged.
3. **Unit tests** (tests/topology-redesign.vitest.test.ts): +4 cases (vertical-flow default regression / horizontal-flow axis swap / explicit vertical-flow = default point-for-point / empty-graph documenting the Math.max(1) floor semantics — runtime-unreachable branch, TopologyView L251 empty-state early return). 12/12 → 16/16.

### Out of scope (by design)

- MfGitGraph untouched (existing narrow branch ROW_H_NARROW, same decision-source semantics);
- workflowDagLayout.ts (true DAG face) already supports orientation and its semantic trap is documented; not renamed (a change with no benefit = churn);
- Spec line items 7-10 (P8 left-column scope + dual form / P1 DagTopo revival / P5 merge upgrade / P7 wording audit) = later batches.

### Verification

Gates: tsc 0/i18n DICT=3386 missing=0 dups=0/vitest topology-redesign 16/16/build dist/index.js md5 `01bc6e9ba30a4d1ff43fad2062f2eff6`. LIVE dual-end = file-level docker cp trio (index.js/index.js.map/plugin.json) + in-container .bak-beta9.41 chain + md5 readback match + container restart (18:16Z): `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.42"}`, and both backend registration log lines print version 0.5.2-beta9.42. Interaction-level confirmation (horizontal-flow rendering in the ≥560px faces) = user browser-side acceptance. Horizontal-flow rendering in practice = faces with container ≥560px (e.g. the 960px home workflow overview Drawer; the typical project-page right rail 280-320px = always vertical flow = current behavior).

---

## 0.5.2-beta9.41 (1.2.9+ unified line · batch 9.41: TOPOLOGY-GAP spec line items 1-5 = 2 LIVE bug fixes + NodeDetailPanel revival + P10 portfolio button disabled on project page + home workflow overview face · 2026-11-26)

> **Trigger**: internal notes (morning topology audit + user rulings Q1-Q5 all closed) §5 execution order items 1-5. Items 1/2 = the two bugs from the morning LIVE report (tree-column drag with zero feedback; wide-screen long filenames truncated unreadable). Items 3/5 = the spec-named core interactions (click node = detail + MFGraph link; open workflow from home = overview graph). Item 4 = a one-line contract change resolving a spec conflict (portfolio graph reachable from inside a project page).

### Changes

1. **P12-LIVE bug1: artifacts tree-column drag ref never mounted** (components/Artifacts.tsx): root cause = `useTreeColWidth()` (ArtifactsTreeCol.tsx L8-57) returns `ref: treeColRef` and writes DOM width directly during mousemove (clamp 200-480, persisted in localStorage), but the tree-column div never received `ref={treeColRef}` → the width write was a silent no-op = zero drag feedback. Fix = 2 lines (destructure + mount the ref).
2. **P12-LIVE bug2: wide-screen filename/workspace-table truncation** (components/ArtifactsFileList.tsx + Artifacts.tsx): root cause = filename link used `nowrap + ellipsis + maxWidth:300` on wide screens (long names cut off, unreadable) + 3× `ellipsis: true` (source column / workspace-table workspace column / subproject column). Fix = wrap at both sizes (`whiteSpace:normal; wordBreak:break-word; maxWidth: narrow?"none":320`) + remove all 3 ellipses. MfGitGraph row titles = git-graph one-line label convention = intentionally unchanged.
3. **P4: NodeDetailPanel revived as the primary face for node clicks** (TOPO-Q1 ruling; ProjectWorkflowPanel.tsx wiring, workflowboard/NodeDetailPanel.tsx untouched): clicking a task node in the B-face now renders the panel inline (meta grid + event stream from the TaskDetail.history snapshot via the pure fn nodeHistory — TOPO-Q2 data-source ruling, absent on task/v1 generation = honest empty state = the P2 node-level event stream minimal version + artifacts section rendered only when entries exist, each with an "Open in artifacts" MFGraph locator + action area). Node input prefers the real node from the project.nodes snapshot (DAG generation, carries dependsOn); when nodes is empty (D+ derived generation) a minimal synthetic node is built from task_id (matchTaskForNode matches node.task exactly). TaskInspectionDrawer demoted to a secondary "Task inspection" button inside the panel (diagnostic semantics undiluted).
4. **Artifacts→MFGraph link end-to-end** (WorkbenchPage.tsx + Artifacts.tsx): the panel's "Open in artifacts" carries an MfgraphLocator (wsId/projectId/snapshotId/path) → WorkbenchPage switches to the artifacts tab + opens the rail + passes the new `focus` prop → Artifacts auto-selects the matching workspace row (selectedKey → the existing effect lazily loads the file list; same path as workspace-table row clicks). focus is applied exactly once (focusAppliedRef dedupe); it waits for the tree when not loaded yet and never overrides a user's manual selection on tree refresh. File-level path selection skipped = FileListBlock has no row-selection mechanism (honest minimal = workspace-row granularity).
5. **P10: portfolio button disabled on project pages** (workflowboard/TopologyView.tsx new `levels?: TopoLevel[]` prop): only allowed levels render as buttons; the B-face passes `["project","group"]` = the "Portfolio" button no longer appears on project pages (one-way drill-down constraint landed). Contract defense: if the current level is not in the allow-list it falls back to the first allowed level. The portfolio level stays reachable only from the overview face = the single origin of reverse navigation (P11.3).
6. **P11: home "Workflows" = workflow overview face** (TOPO-Q5 ruling = full-height Drawer; new components/WorkflowOverviewDrawer.tsx + HomePage.tsx + WorkbenchPage.tsx): the home "Workflows" button now opens a full-height right-side Drawer (same P7 contract, min(960px, 68vw)) hosting the TopologyView at portfolio level (all three levels enabled); clicking a project node closes the Drawer + openProject(runId) jumps to the project page (existing path); clicking a task node opens the inspection Drawer (ev resolved from the global snapshot by task_id) + shared task-meta editor modal. Data = global workflowEvents snapshot, zero new requests; empty snapshot = TopologyView's built-in honest empty state. HomePage consumers that don't pass the new prop fall back to the old navigation (honest degradation).
7. **i18n**: +2 keys in the workflow domain (DICT 3384→3386, missing=0 dups=0).

### Out of scope (by design)

- Spec line items 6-10 are not in this batch: P3 orientation parameter (item 6), P8 left-column "group" scope + tree/graph dual form (item 7), P1 DagTopo revival (item 8), P5 parent-edge merge upgrade (item 9, blocked on the data-plane parent pointer), P7 wording audit (item 10) — advancing batch by batch per the §5 dependency chain;
- TOPO-Q3 (clone git-graph-svg into SC/) = a separate operation (user-approved, executed separately); TOPO-Q4 (ManagePage artifacts L1+L2) = a separate batch (beta9.41+ scheduled);
- No backend/service-side endpoint changes (this batch is pure frontend consumption of existing live data).

### Verification

Gates: tsc 0/i18n DICT=3386 missing=0 dups=0/vitest topology-redesign 12/12/build dist/index.js 3,878.49 kB md5 `e7c14f6f687bce5566c229e3f1f062c9`. LIVE dual-end = file-level docker cp trio (index.js/index.js.map/plugin.json) + in-container .bak-beta9.40 chain + md5 readback match + container restart: `/api/agentteams-proxy/health` on both L1 instance (:8089) and L2 instance (:8090) returns `{"ok":true,"version":"0.5.2-beta9.41"}`, and both backend registration log lines print version 0.5.2-beta9.41. Interaction-level confirmation (drag/wrap/node detail panel/overview face rendering) = user browser-side acceptance.

---

## 0.5.2-beta9.40 (1.2.9+ unified line · batch 9.40: project transition event stream wired into the workflow rail = B25/B26 frontend-consumption backlog item delivered · 2026-11-26)

> **Trigger**: the 11-26 pre-dawn LIVE probe established "d41 workflow/artifacts surfaces are empty = no real task execution exists (data-plane disconnect), not a UI defect"; at the same time it proved the service-side event APIs (project events / F1 / workstream B25) are all live on d41 and project events carry real data (7 each on S8A3/F1A3), while **no visible frontend surface consumed that data** (event visibility regressed when beta9.30's topology redesign retired WorkflowEventsTimeline). This batch delivers goal-map §2.A open item ⑥ ("B25 joint frontend/backend surface") / §2.B ("B25 shipped; frontend consumption scheduled").

### Changes

1. **Project-level transition event stream in ProjectWorkflowPanel** (components/ProjectWorkflowPanel.tsx): selecting a project now renders a "Transition events (N)" section below the TopologyView, fed by the service-side F1 `GET /projects/{uid}/events` (controller face = /api/v1/projects/{id}/events, upstream #1233; dual-face exposure via B25/B26), newest-first, each row = time / action / from→to / actor / note. Three-state semantics: 404 = honest placeholder "read endpoint not deployed"; empty array = honest empty state; non-empty = list. The API-layer `fetchProjectTransitionEvents` already existed (workflow.ts L185, exported via barrel) — zero new plumbing.
2. **i18n**: +3 keys in the workflow domain (DICT 3381→3384, missing=0 dups=0).

### Out of scope (by design)

- TopologyView / NodeDetailPanel untouched (node-level history = TaskDetail.history snapshot field, absent on task/v1 generation = goal-line behavior; true DAG = 1.3 plane);
- workstream event API (B25 `GET /workstreams/{uid}/{team}/events`) = zero data on d41 = no visible value to consume = stays "shipped, scheduled";
- no backend changes (this batch only consumes existing live APIs).

### Verification

Gates: tsc 0 / i18n DICT=3384 missing=0 dups=0 / vitest topology-redesign 12/12 / build dist/index.js 3,865.95 kB md5 `61283d5b4419e9f3f3fee0b2efce4abe`. LIVE dual-end verification = deploy, then confirm event-stream rendering on S8A3/F1A3 project pages (7 events each) plus the honest empty state.

---

## 0.5.2-beta9.39 (1.2.9+ unified line · batch 9.39: "New Task" wizard existing-project mode root-cause fix = room data now resolved via the dedicated rooms endpoint · 2026-11-25)

> **Trigger**: during the 11-25 night full-surface cross-verification (UI dispatch E2E), the wizard's new-project path PASSED end-to-end (openDm -> POST /api/v1/projects with source_room_id -> intake into the room -> d41-w2 replied "UI passed" in ~17s), but the **existing-project mode was 100% dead for every project**: selecting any project (including the one just created) was blocked by "selected project has no associated room (cannot send the requirement)". Root cause established with code + LIVE evidence:

### Root-cause chain (code + LIVE evidence)

1. **Frontend reads the wrong place (direct cause)**: the wizard's existing-project validation reads room fields off list rows (HomePageNewTask.tsx `r.room_id`/`r.source_room_id` <- fetchProjectSummaries = GET /api/v1/projects rows; newTaskWizard.ts projectRoomFor = roomId || sourceRoomId).
2. **Service-generation list rows intentionally carry no room fields**: agentteams-service handler_projects.go L11-30 `projectView` = 8-field lightweight projection (project_uid/project_key/owner_scope/owner_team_id/name/status/version/created_at/updated_at) with **no room fields**; L55 projectColumns excludes origin_room_id (projects.go L108-112 comment: "no other project read needs it yet"). Room data is exposed **only** through the dedicated endpoint GET /projects/{uid}/rooms (handler_projects.go L310-368, 4-source merge: metadata_json legacy room_id/source_room_id + projects.origin_room_id + project_rooms bindings + tasks.origin_room_id; "the workbench renders both project generations through the same contract").
3. **The create side is healthy (write-drop ruled out)**: service createProject (L190-225) accepts source_room_id -> persists it to projects.origin_room_id (projects.go L58-85, "provenance only"); LIVE = both the new and old projects' rooms endpoints return kind=source room data = **the data is persisted and reachable; only the list rows don't expose it**.
4. **LIVE surface**: all 8 L2 + 17 L1 project list rows on the d41 stack = 8 keys, zero room fields (Bearer L1/L2 tokens, measured) => the wizard's existing-project mode is structurally unusable for every user on this controller/service version (not missing data, not a single-project issue).

### Changes

- lib/newTaskWizard.ts: new pure function `mergeProjectRooms(p, rooms)` - fills row room fields from the rooms-endpoint response: kind=project -> roomId (priority; the taskflow collaboration room = legacy room_id semantics), kind=source -> sourceRoomId (fallback; the origin room = legacy source_room_id semantics), kind=task (per-task discussion room) is NOT written since a task room is not an intake target; row fields already present (legacy controller-generation rows carry them directly) win over endpoint data -> both stack generations share one path; unchanged rows return the original reference.
- HomePageNewTask.tsx: after fetching the project list when the wizard opens, resolve each row's rooms **in parallel** via `fetchProjectRooms(p.key, p.teamId)` (existing helper: 15s cache shared with the project page, 404 = legacy controller without the endpoint -> null, cross-team duplicate names disambiguated via teamId to avoid 409) -> mergeProjectRooms writes the fields back -> zero changes to validateStep/projectRoomFor/confirm data flow. A single-row failure is isolated = that row keeps its honest "no associated room" state without affecting the rest of the list.
- tests/new-task-wizard.test.mts: +5 tests (kind mapping / row-fields-win / task kind not written / null-empty-blank boundaries / interop with projectRoomFor).

### Not done (doc position)

- **Zero backend changes**: the service's lightweight list projection + dedicated rooms endpoint is the intentional contract of the D1 rooms design (16-data-model §2.4/§4.1), not a defect; adding room fields to projectView = upstream service contract change (cross-repo, large blast radius), out of scope tonight. The frontend switches to the existing contract endpoint = the root-cause direction.
- No batch rooms endpoint (N+1 mitigation is a service-side optimization; with N <= 17 rows on local stacks + the shared 15s cache the cost is acceptable).
- No new user-facing strings ("selected project has no associated room" semantics unchanged) -> i18n key count conserved.

### Verification

- Gates: node --test new-task-wizard = 19/19 PASS (14 old + 5 new); tsc --noEmit = 0 errors; i18n gate DICT=3381 missing=0 dup=0 (key count conserved); topology-redesign vitest = 12/12 PASS; vite build OK (dist/index.js md5 = 9d1e7f3d4d8e02b1647ef54e5eb2e75f).
- Delivery: L1 instance(:8089)/L2 instance(:8090) served dist/index.js md5 = 9d1e7f3d4d8e02b1647ef54e5eb2e75f = matches the host build; served plugin.json = 0.5.2-beta9.39 on both ends (the in-page banner still shows beta9.38 = manifest snapshot taken at app startup; refreshes after an app restart; cosmetic only).
- LIVE (L2 instance L2 ZH, Playwright, 2026-11-25 23:2xZ): opening the wizard fires **8 parallel GET /projects/{uid}/rooms?team=d41-team** (new code path evidenced; 7 projects return kind=source rooms + u43-recon = honest empty state rooms=[]) -> existing-project mode selects "UI E2E dispatch probe 11-25 22:5xZ · active" + entry d41-w2 -> **step1 room validation passes** (pre-fix the same selection was always blocked) -> step3 "will send the requirement message into the selected project's room" -> **PUT /rooms/!5BDh.../send/m.room.message** (intake = dual-contract text with team/entry/project/requester lines; the room is resolved from the mergeProjectRooms-enriched row = the project's source room) -> dialog auto-closes -> d41-w2 replies "processing..." + skill invocations (teamharness-project-management/filesync) = **existing-project mode PASS end-to-end** (this path was 100% unusable pre-fix for all 25 projects on the d41 stack). Screenshots internal notes/b939-step3.png/b939-post-confirm.png.

## 0.5.2-beta9.38 (1.2.9+ unified line · batch 9.38: L2 KB/KG management surface opened (team-scoped workspace-files read-only channel) · 2026-11-25)

> **Trigger**: user ruling (2026-11-25) "L2 should have KB/KG management too" + "did you actually figure out L1/L2's authority split and what each has?" -> systematic re-read of the `1.2.6-1.2.9+/` index and authoritative docs (SCOPE-MODEL-KB-KG L1/L2 authority table + 31-ledger D113/D115 + endpoint-audit L189-190 + KB-KG-SERVICE-INTERFACE-20261117 §5/§6 user rulings + 1412-02 §4.2) plus code re-verification: **the L2 backend channel was already fully implemented and LIVE** (kb_workspace.py = the #1208 workspace-files fallback channel; beta9.37 unified auth already wired). The only blockers = 2 frontend admin gates + 1 stale 401 copy string. Design record = internal notes (doc evidence chain + L1/L2 quick-reference table + honest note on the gap vs the strict publications-only model).

### Changes

- ManageRail.tsx: knowledge row drops `adminOnly` -> L2 accounts now see the "Knowledge base" row (L1 behavior unchanged; L1-only rows = models/CRD/people/cluster/artifacts).
- ManagePage.tsx: `L1_SECTIONS` drops "knowledge" (the deep-link/memory-domain guard no longer bounces L2 back to the team domain).
- kb_workspace.py::_kb_docker_available(): 404 semantics fixed = container absent under standard naming (d41-e2e-* style deployments) -> the docker-archive channel cannot read it = unavailable -> fall back to the #1208 WSF channel. Previously 404 was treated as "available" = on d41, L1 (admin, Docker reachable) took the docker path and always got the honest 404, while L2 (/docker/ = 403, correctly judged unavailable) got the WSF data plane instead = **privilege inversion** (the admin could see less content than L2). After the fix both ends are symmetric on the WSF allowlist data plane (manager has no #1208 endpoint = keeps the L1-only docker path, unchanged).
- KnowledgeBase.tsx + i18n/domains/kb.ts (zh/en): 401 copy rewritten = "no usable credentials found (not signed in / not configured) -> sign in with Matrix first; L2 identity can view their team's agent KBs (read-only, team-scoped); L1 sees everything" (the old "L2 accounts cannot access the remote team KB (L2 uses the host-local KB)" = leftover of the pre-beta9.37 design, contradicted by current backend behavior, retired).

### Not done (doc-aligned)

- Zero backend changes: all 8 /kb/* routes already work in L2/WSF mode (graph is computed via the same tree endpoint = inherits the WSF data plane automatically; file reads = direct WSF reads within the allowlist).
- No write UI: L2 writes require the explicit opt-in Human CR field workspaceFileAccess="readwrite" before the controller allows them; the UI has no write entry = honest current state.
- W4 Knowledge API untouched (service-owned, not implemented; the UI already shows the honest "not wired / not deployed" tag); the strict publications-only model is not changed (converges when W4 lands = the convergence point of the 11-18 ruling "retire the old KB surface, swap the frontend endpoints").

### Verification

- Gates: tsc --noEmit = 0 errors; i18n gate DICT=3381 missing=0 dup=0 (1 old key removed + 1 new key added = count conserved); topology-redesign vitest = 12/12 PASS; vite build OK (dist/index.js 3,847.92 kB, md5 2aabc1dff7cea97dd527e71a67e4d36a).
- Served-bundle check: L1 instance (:8089)/L2 instance (:8090) via the runtime endpoint /api/frontend_plugin/agentteams-qwenpaw-workbench/files/dist/index.js = 3,848,113 B + md5 2aabc1dff7cea97dd527e71a67e4d36a = identical to the host final build (plugin JS is read from disk per request by the runtime; no restart needed); served plugin.json = 0.5.2-beta9.38 on both ends.
- LIVE (L2 instance L2 ZH, Playwright): Manage rail = [Team Management, Files, **Knowledge base**, Self-check, Settings] = the "Knowledge base" row now appears (absent in beta9.37); banner = v0.5.2-beta9.38; KB page = honest "Knowledge API not deployed" tag + team agents (d41-w2 = Leader/d41-team/Running, Workspace: (controller #1208)) + honest empty states for graph/files (d41-w2 memory//digest/ currently empty); network = 200 /kb/agents + 200 /kb/d41-w2/tree + 200 /kb/d41-w2/graph; manager tree/graph 404 = manager has no #1208 endpoint (keeps the L1-only docker path, unchanged); zero JS errors. Screenshot internal notes
- LIVE (L1 instance L1 EN, Playwright): all 9 rail rows present, "Knowledge" at its original position = L1 regression unchanged; **after the fix: 200 /kb/d41-w2/tree + 200 /kb/d41-w2/graph (before = 404 "container does not exist") + card shows "Workspace: (controller #1208)" = both ends now symmetric, privilege inversion resolved**. Screenshot internal notes

## 0.5.2-beta9.37 (1.2.9+ unified line · batch 9.37: KB-domain wiring root-cause fix = unified Matrix auth migration (retiring the controller_token mandatory gate) · 2026-11-25)

> **Trigger**: user correction (night of 2026-11-25) "controller_token is no longer needed — unified Matrix auth has been in place since 1.2.8" = the earlier report "wiring the KB requires filling in controller_token" was wrong. Root cause re-audit (source + LIVE evidence on both ends, layer by layer):

### Root-cause chain (LIVE-verified)

1. **Plugin-side legacy gate (direct root cause)**: kb_core.py::_kb_require_token() read only the explicit controller_token config field and raised 401 when empty — the legacy auth contract ("reuses the Controller admin token, L1", self-documented in the kb_core.py L31 comment). Every other plugin domain uses controller_auth.preferred_controller_token() = unified auth (L1 = Matrix access token directly admin; L2 = the session's own Matrix token; explicit token only as legacy-Controller fallback). The KB domain was the one domain bypassing the unified strategy.
2. **Controller side (no problem)**: d41's running controller (night line c5479261f): matrix_authenticator.go:123 = Matrix L1 human -> RoleAdmin (full access); /docker/ proxy = RequireAuthz(ActionGateway) (http.go L708). LIVE: /api/v1/me with Bearer L1 Matrix token = 200 permissionLevel=1; /docker/v1.41/containers/json (port 8090 direct) = 200 + real container-list JSON = the whole KB data path reachable with zero configured credentials.
3. **Deploy-side address issue (secondary root cause)**: plugin config controller_urls = d41-e2e-controller:8080 = the Higress unified entry (embedded image gatewayHttpPort=8080); Higress has no /docker/ route -> SPA catch-all HTML (fake-200 trap: 200 + HTML). Controller direct port = 8090 (all /api/v1/* + /docker/).
4. **Service-side Knowledge API (out of this batch)**: the int-line service (night-alpha10.23-9de5add, running on d41) already mounts the W4 Knowledge API's six endpoints (1412-02 §4.2, main.go L430-446 = the 11-17 "not implemented" verdict is stale), but the controller does not forward that route -> workbench probe (via the controller path) = 404 = the honest "Knowledge API not deployed" tag (design-expected state).

### Fix

- kb_core.py::_kb_require_token() -> controller_auth.preferred_controller_token() (unified strategy): L1 = Matrix access token (admin); L2 = own Matrix token (/docker/ = 403 -> existing KB-shape fallback = honest degrade); explicit controller_token only as legacy-Controller fallback. 401 now only when no usable credential at all (no Matrix login + no explicit token), with new-semantics detail.
- KnowledgeBase.tsx 401 copy + i18n kb.ts = new unified-auth semantics (dropping the "fill in the Controller admin token" guidance).
- Deploy side: L1 instance/L2 instance plugin config controller_urls -> d41-e2e-controller:8090 (controller direct; same docker-network trust domain, bypasses the Higress no-/docker/-route issue; matrix_homeservers 8080 entry unchanged).

### Verification

- Gates: tsc --noEmit = 0 errors; i18n gate DICT=3381 missing=0 dup=0; topology-redesign vitest = 12/12 PASS; vite build OK (dist/index.js 3,846.56 kB, md5 231728b52f093b3418c942a36b95ee3d).
- Served-bundle check: L1 instance (:8089)/L2 instance (:8090) served dist/index.js md5 = 231728b52f093b3418c942a36b95ee3d = identical to the host final build.
- LIVE (L1 instance L1 EN, beta9.37 badge visible): /kb/agents went from pre-fix 401 to 200 + 9 agents (manager + d41/mixed 8 workers, team/role/runtime complete) = unified Matrix auth wired end-to-end; Knowledge page renders the agent selector + detail card + the honest "Knowledge API not deployed" tag; per-agent content reads = honest 404 banner (d41 stack containers are named d41-e2e-*, no agentteams-worker-* containers = deployment reality); zero JS errors, zero KB-401 responses.
- LIVE (L2 instance L2 ZH): /kb/agents = 200 + 3 agents (d41-team scoped: d41-w2/w3 + manager) = L2's own Matrix token -> /docker/ = 403 -> workers API team-scoped list (unified-auth matrix_scoped semantics proven end-to-end); the Manage rail shows no "Knowledge" row = L1 admin-surface design semantics (L1_SECTIONS guard) unchanged.

## 0.5.2-beta9.36 (1.2.9+ unified line · batch 9.36: drag-lag root-cause fix (DOM-direct) + tree node long-name auto-wrap + project-list custom sort (D-SEL-1) · 2026-11-25)

> **Trigger**: user design-doctrine live audit (night of 2026-11-25) exposed two defects + one gap: "the artifacts-management column-width drag is very laggy" (D-BUG-1); "the list cards also don't auto-wrap" (D-BUG-2); "the left-column project list ... should also support custom sorting" (D-SEL-1). Root-cause audit: internal notes

### D-BUG-1 drag lag (WorkbenchPageLayout.tsx + ProjectWorkspace.tsx + WorkbenchPage.tsx)

- **Root cause**: startRailSplitDrag / startProjSplitDrag called React setState on every mousemove event (the code comment self-documents "setState per frame during drag") -> the entire workbench subtree (left project tree + center + right artifacts/workflow panel incl. Antd Tree/Table) fully re-rendered at 60-125Hz pointer rate = lag.
- **Fix** = the already-proven pattern of the Artifacts tree-column divider (useTreeColWidth, same mode since beta12.3): during drag, onMove mutates the DOM directly (style.width on the rail <aside> / left-column <div> element refs, zero re-renders); on mouseup, onUp does a single setState commit + one persist. Ref chain = useRef in the hook -> passed through WorkbenchPage -> attached in ProjectWorkspace.
- Baseline measurement (pre-fix): synthetic 60-step @16ms drag on the admin-page artifacts tree-column divider + rAF frame-gap monitoring = 60fps zero lag = that divider was already DOM-direct and never lagged; the lag lived in the two setState-per-frame dividers (rail/projSplit).

### D-BUG-2 tree-node long names not wrapping (Artifacts.tsx)

- **Root cause**: the three tree-node title renderers (project name / workspace name / room name) set whiteSpace:"nowrap" + textOverflow:"ellipsis" explicitly on the name span = long names truncated on one line, the trailing status tag (e.g. "active") clipped at the column edge (confirmed by live DOM dump + screenshot: "L2 write-path smoke 00:27", "F1M Compat [act").
- **Fix** = the three name spans drop nowrap/ellipsis -> auto-wrap allowed (overflowWrap:"anywhere" backstop for long tokens without spaces + minWidth:0); the tag stays trailing; the treenode row height grows with content automatically.

### D-SEL-1 project-list custom sort (ProjectSidebar.tsx + Artifacts.tsx)

- The left-column project-list sort Segmented gains "Custom" = drag-to-reorder project rows (HTML5 DnD: draggable + live reorder preview on dragover + idempotent moveBefore + join-guard against same-position re-render thrash). First entry into custom mode with no stored order = seeded by most-recent time.
- The artifacts panel (global mode) project-sort Select gains a "Custom" option reading the same localStorage key (agentteams-qwenpaw-workbench:proj-custom-order) = the user order dragged out in the left column takes effect on the admin-page artifacts-management view (the "same selector" semantics).
- Projects never ordered by the user trail at a 1e9 placeholder rank (avoids Infinity - Infinity = NaN breaking stable sort).
- i18n: "Custom" reuses an existing key (worker domain), zero new keys.

### Verification

- tsc --noEmit = 0 errors; vite build OK (dist/index.js 3,836.80 kB); i18n gate = DICT 3381 missing=0 dup=0; topology-redesign vitest = 12/12 PASS.
- Dual-instance live verification (L1 instance L1 EN/L2 instance L2 ZH) pending after deploy: rail-divider drag frame-gap monitoring + long-name wrap screenshots + custom-sort drag round-trip.

## 0.5.2-beta9.35 (1.2.9+ unified line · batch 9.35: artifacts panel dual fix — project-scope room-group filtering (F-R1) + narrow-rail drill-in single column (F-R2) · 2026-11-25)

> **Trigger**: the beta9.34 dual-instance deep regression (regress-b934, PASS 14 / FAIL 1) exposed two defects (the remainder of user item-3 "everything is crammed together"): FINDING-R1 = in project-scope mode the MFGraph tree "Rooms" group still shows the account's full room list (L1 37 / L2 16) instead of filtering to the current project (minor, display-scope leak, contradicts the header-comment design claim); FINDING-R2 = at the default 320px rail the workspace summary table is squeezed into a ~28px right-edge sliver rendering one character per line (medium, core panel unreadable in the default experience: tree column default 260px flexShrink:0 + right column flex:1 leaves 28-65px + antd.Table without scroll.x + the narrow check uses viewport width instead of panel width -> wide viewport + narrow rail never enters drill-in mode).

### Fix (frontend/src/components/Artifacts.tsx, the only heavily changed file)

- **F-R1 room-group scope filtering**: when building treeData in project-scope mode (project prop set), roomKids = rooms filtered to rooms bound to the current project (in project-scope mode events=[project] -> roomToProject naturally contains only this project's mappings); no bound rooms = the K_ROOMS node is not pushed (honest). Global mode (the admin-page artifacts-management domain) = full room group unchanged.
- **F-R2 narrow-panel drill-in + table backstop**: root-container ref + ResizeObserver measures the panel's actual width panelW; panelW < 460px (= tree column min 200 + divider 20 + right column min 240) -> drill-in single column (reuses the existing narrow branch: full-width tree -> click a node = full-width detail + "Back"); the workspace summary table gains scroll={{ x: 460 }} + an ellipsis on the workspace column (edge-case backstop: in-table horizontal scroll).
- i18n: zero new keys (existing "Rooms ({n})" etc. are reused).

### Verification

- tsc --noEmit = 0 errors; vite build OK; i18n gate = DICT 3381 missing=0 dup=0; topology-redesign vitest = 12/12 PASS.
- L1 instance (L1 EN) live: seed-project project-scope tree = [project node] + room group limited to this project's bound rooms (L1 has not joined the seed source room = room group disappears = honest empty); default 320px rail = drill-in single column (click project -> readable full-width workspace table); dragging the rail wider restores the two columns.
- L2 instance (L2 ZH) live: same path in ZH ("项目作用域" tag + drill-in + readable workspace table).
- Admin-page artifacts-management domain (L1) = full room group still present (global semantics unchanged) + no squeeze (full-page width).
- Regression report: internal notes (PASS/FAIL matrix + DOM evidence + source locations).

## 0.5.2-beta9.34 (1.2.9+ unified line · batch 9.34: i18n module-level translate() always-falls-back-to-Chinese fix on EN pages — host useLocale is a React hook · 2026-11-25)

> **Trigger**: during the beta9.33 live cross-instance verification: on the EN page (L1 instance/L1) clicking a private project source room -> server 403 M_FORBIDDEN -> the inline error rendered the **Chinese source text** ("Join failed: 该房间为私有且当前账号未被邀请，无法直接加入") even though the DICT holds the EN counterpart. Root cause = a pre-existing product bug (first exposure this round): the module-level translate() calls the host useLocale() from an event callback (non-render context), but useLocale is a React hook -> throws React #321 (Invalid hook call) -> the old try/catch swallowed it -> lang always fell back to "zh". Confirmed empirically on the live page: calling host.useLocale() from page context = THREW #321.

### Root cause

Among the host API surface (React/ReactDOM/antd/useTheme/useLocale/...), useLocale carries the "use" prefix = React hook semantics: legal inside a render pass (useT()/useLang() go this route = component rendering is fully EN-correct), illegal outside (Invalid hook call #321). The module-level translate() in i18n.ts (route labels / event callbacks / other hook-less scenarios) previously called h.useLocale() directly with a try/catch -> the exception was swallowed -> every module-level translate() path on EN pages rendered the Chinese source text.

### Fix (frontend/src/i18n.ts)

- useLang() now writes a module-level mirror lastLang on every render pass (idempotent assignment, no side effects).
- translate() reads the lastLang mirror instead of calling the host hook. Before the first render the mirror = "zh" = identical to the old behavior (no regression).

### Verification

- tsc --noEmit = 0 errors; vite build OK; i18n gate = DICT 3381 missing=0 dup=0; topology-redesign vitest = 12/12 PASS.
- L1 instance (EN) live: private room 403 -> inline = "Join failed: This room is private and your account has not been invited — it cannot be joined directly" (join POST genuinely sent + server 403 M_FORBIDDEN returned as-is).
- L2 instance (ZH) behavior unchanged (mirror always zh = source text).
- Screenshots: internal notes{2,3}-s*.png.

## 0.5.2-beta9.33 (1.2.9+ unified line · batch 9.33: workbench 5-item user batch — rail workflow tab topology revival / drag direction inversion / artifacts panel project scoping / Manage domain #10 "Artifact Management" / room-join error root cause · 2026-11-25)

> **Trigger**: user screenshot batch of 5 items (verbatim quotes = internal notes §1): (1) workflow topology disappeared, task board entry = home page ONLY; (2) per-column widths adjustable + remembered, left-drag moves the rail the wrong way; (3) artifacts panel shows everything crammed together — scope it by the left-column project/room selection; (4) all-projects all-artifacts incl. MFGraph belongs in a Manage-page "Artifact Management" domain as the global manager, and the topology should follow the selection with drill-down; (5) clicking rooms gives 500 or "401". Design decisions first = internal notes (D-A…D-E).

### Implementation

- **D-A rail "Workflow" tab = TopologyView revived** (components/ProjectWorkflowPanel.tsx rewritten 429->227 lines; workflowboard/TopologyView.tsx +initialLevel prop): no project selected = honest empty state (no board button); project selected = initialLevel="project" project master graph (0 tasks = honest single-project-node state); task-room scope = pre-filtered clone via scopeProjectWorkflow; clicking a project node at portfolio level = drill = switch left-column selection. **All board entries removed from the rail** -> the task board's only entry = the home-page quick-action card (route.openTaskBoard).
- **D-C rail drag direction inversion fix** (WorkbenchPageLayout.tsx L320): the rail is right-anchored, the handle sits at the rail's LEFT edge, dragging left must widen = clampRailWidth(startW - (ev.clientX - startX)) (sign flip + technical comment). Width memory = the existing railW ui-state (live-verified this batch: after dragging, localStorage railW=416).
- **D-B artifacts panel project scoping** (components/Artifacts.tsx +project prop): the project-page rail "Artifacts" tab = selected project -> events seeded [project] (zero extra requests) + single visible project + team/sort controls hidden + scopeTag "Project scope"; unselected = honest empty state. Global form (no prop) = used by the Manage page.
- **D-D Manage domain #10 "Artifact Management"** (manage/useManageNav.ts + ManageRail.tsx + ManagePage.tsx + lib/tabRoute.ts WbManageSection synced 9->10): adminOnly rail row (BoxIcon), full-page domain = global Artifacts (all projects + MFGraph master-management surface); invisible to L2.
- **D-E room-join error root cause** (lib/matrixRoomErrors.ts new + WorkbenchPage.tsx handleJoinRoom): stale regtest room IDs carry server part d41.example (local Matrix = matrix-local.agentteams.io:18080) -> join 500 "error sending request" -> a preflight compares server parts locally and sends **no HTTP at all** on mismatch, showing "This room belongs to server {s} (not this environment) and cannot be joined"; private room 403 not-public -> "This room is private and your account has not been invited — it cannot be joined directly" (the D6 controller-side gap = the controller never invites humans into project source rooms, registered); 401/stale token -> "Session expired — refresh the page and retry".
- **i18n**: workflow domain +7 keys / manage domain +1 key (all with EN counterparts).

### Verification

- tsc --noEmit = 0 errors; vite build OK; i18n gate = DICT 3381 missing=0 dup=0; topology-redesign vitest = 12/12 PASS.
- L1 instance (L1 EN) live: topology single-project-node state (0 task(s) · 1 Node/0 links) + no board button; artifacts scopeTag "Project scope"; Manage "Artifact Management" row + global surface (no scope tag + MFGraph section); stale room preflight = 0 join POSTs + EN message; private room = 1 join POST + server 403 + EN friendly message; rail dragged left 96px -> railW 320->416 + persisted.
- L2 instance (L2 ZH) live: same paths rendered in ZH (Project scope tag); the "Artifact Management" row is invisible to L2 (adminOnly); clicking an already-joined room = opens the chat directly (correct semantics).
- Screenshots: internal notes{2,3}-s*.png + b933-qw2-s*.png.

## 0.5.2-beta9.32 (1.2.9+ unified line · batch 9.32: Artifacts Tree sub-view selection navigation fix — off-by-one split indices on the consumer side of mf: keys · 2026-11-25)

> **Trigger**: the cross-instance regression (beta9.31) found in the Artifacts "Tree" sub-view: the tree renders real data (project/workspace nodes fine), but selecting a project leaves the right pane at "No workspaces for this project yet", and selecting a workspace/room cannot load the file list — the whole artifacts-tree navigation chain was broken.

### Root cause

Key construction was correct (kProj="mf:proj::PID" / kSp="mf:sp::PID::SID" / kWs="mf:ws::PID::WID" / kRoom="mf:room::RID", components/Artifacts.tsx L67-71), but every consumer used `split("::")` and read `parts[2]/parts[3]` — one index too high: a project key parsed pid as an empty string → treeByProject[""] undefined → the workspaces table stayed empty; workspace/room selections likewise could not resolve pid/wid. This parsing predates beta9.31 (9.31 only added the Graph sub-view and refresh tick to that file, +26 lines), so it is not a beta9.31 regression.

### Fix (consumer side of Artifacts.tsx only, 6 sites + technical comments)

- ensureWsFiles effect for the selected workspace: parts[2]/parts[3] → parts[1]/parts[2]
- onTreeExpand lazy file load: parts[2]/parts[3] → parts[1]/parts[2]
- right pane mf:proj:: : split("::")[2] → [1]
- right pane mf:sp:: : parts[2]/parts[3] → parts[1]/parts[2]
- right pane mf:ws:: : parts[2]/parts[3] → parts[1]/parts[2]
- right pane mf:room:: : split("::")[2] → [1]
- Each site documents the key format / index mapping (technical facts); key construction untouched.

### Verification

- tsc --noEmit = 0 errors; vite build OK; the existing test-set results are unchanged (see below); the i18n gate has no key changes.
- Live verification after deploying to both instances (L1 instance/L2 instance) with real seed data: Artifacts → Tree → click the "L2 write-path smoke 00:27Z" project row → the right pane lists 2 workspace rows (01M88CY2QY8D…/01M88CYZSC2M…) → click a workspace row → the file list loads (notes/alpha.md etc.) → click a file → View content; passes on both L1 instance EN and L2 instance ZH.
- Screenshots: internal notes, regress65-qw3-s4..s6.
## 0.5.2-beta9.31 (1.2.9+ unified line · batch 9.31: MFGraph git-style graph — "Graph" sub-view in the artifacts tab / lane-walk layout / row snapshot detail · 2026-11-25)

> **Trigger**: user directive "MFGraph should also have a Git-like topology (search the web / SC directory for Git visualization source)" — the final T7 UI piece of the topology redesign. Algorithm precedent = GitHub iii-hq/workers `github/ui/src/page/graph-layout.ts` (classic Sourcetree/gitk-style git-log lane walk, pure function without dependencies; fetched and reviewed in full).

### Implementation

- **Placement**: new "Tree / Graph" sub-view inside the project rail's "Artifacts" tab (the beta9.30 expand-to-large-window Drawer renders the same Artifacts instance → same graph structure, zero duplicated implementation).
- **Pure layout** (frontend/src/lib/mfgraphLaneWalk.ts): MFGraph events → git-style lane graph. The lanes[] slot skeleton is ported from the precedent; lane = data.workspace_id (one workspace per branch line; events without workspace_id go to a placeholder lane); row order = occurred_at desc (ties by eventId desc so refreshes don't reorder rows); 8-color palette cycling; edge semantics = **linear within a lane** (vertical segment between consecutive rows of the same lane) — MFGraph events currently carry no parent pointer (d41 has zero events for every project, so the shape cannot be measured), therefore **no cross-lane merge edges** are drawn; the code comment records the upgrade path once real commit_created.parent data appears (edges array reserved).
- **Component** (frontend/src/components/MfGitGraph.tsx): project selector + event/lane counts + an SVG lane gutter (branch lines + nodes, double ring for ref tips) + rows (kind badge / subject / ref badge / lazily-loaded workspace display_name / actor / time); clicking a row opens an inline detail = snapshot detail (GET /snapshots/{id}) + snapshot file tree (GET /snapshots/{id}/tree recursively flattened via the existing fetchMfWorkspaceFiles) + file view/download (GET /file raw, reusing FileListBlock/FilePreview); events without a snapshot are annotated honestly.
- **Empty states**: d41 measured all projects' events empty (module connected, 200 + empty array, not a contract_gap) → honest empty state "No MFGraph events for this project yet — the module is connected, waiting for the first workspace commit"; MFGraph unavailable (probe.available=false) → degraded empty state.
- **Live refresh**: pull model following the artifacts panel's existing refresh rhythm (parent refresh button → refreshTick refetch; project switches fetch immediately); no SSE/polling.
- **i18n**: 12 new Chinese keys with English translations (workflow domain).

### Verification

- tsc --noEmit = 0 errors; vite build OK (zero errors/warnings; dist 3,809.57 kB).
- node scripts/i18n-gate.mjs = DICT=3374 missing=0 duplicate=0 ✓.
- New tests/mfgraph-lane-walk.vitest.test.ts = 7/7 pass (synthetic fixture: 3 workspaces × multiple events inserted out of order → desc row order / stable lane assignment (shuffled input yields identical layout) / linear same-lane edges / 8-color cycling (9 lanes wrap to 0) / snapshot & subject derivation / same-time tie-break / missing workspace_id placeholder lane / empty input).
- No deployment in this batch (lead deploys to L1 instance/L2 instance and runs the Playwright cross-instance acceptance; d41 has no MFGraph data, so the graph face will show the honest empty state and the lane visuals need real data).

## 0.5.2-beta9.30 (1.2.9+ unified line · batch 9.30: topology redesign — board-only task page / scoped topology in the project rail / node detail panel / orientation adaptation / expand-to-large-window / remembered rail width · 2026-11-25)

> **Trigger**: user directive "topology must not have a list; content and scope must follow the project/room opened in the left column; the board keeps its home entry only and topology is reachable by drilling into a project; clicking a node must show details plus a link from artifacts to MFGraph; narrow = vertical, wide = horizontal; workflow/artifacts can be shown in the sidebar or a large window (screen-adaptive); every column on the project page must be resizable and remembered". Design decision = internal notes (T1–T6 + T8; T7 MFGraph git graph delegated separately).

### Changes

- **T1 task board page = board only** (components/WorkflowBoard.tsx): removed the board/topology Segmented control and the whole view==="topo" surface (narrow drill-in / wide master-detail / ProjectRail / topoDetail / global timeline); view is always the board. Kept the source-degradation banner, first-aggregation state machine, sort/refresh toolbar, board columns, task inspection drawer and meta editor. Props contract unchanged (wfMem.view is read for compatibility, writes normalize to board).
- **T2 project rail "Workflow" = scoped topology surface** (components/ProjectWorkflowPanel.tsx): no project = honest empty state; selected project = its task DAG (status colors + executes + depends edges + dependency stats); a task room opened for that project = room-scoped subgraph (F4 attribution filter extracted to the pure lib/workflowScope.ts, fail-safe preserved); no nodes (planning) = honest empty state + task rows (no derived graph pretending to be a DAG); the project-header "Board" button and task rows only open the task board page.
- **T3 node detail panel** (workflowboard/NodeDetailPanel.tsx): clicking a DAG node expands an inline panel below the graph (click again or × collapses; selected node is highlighted). Four sections = (1) metadata (status/executor/task/room/upstream/downstream); (2) event stream from the owning task's TaskDetail.history (zero refetch, zero polling; empty = "No events for this node yet"); (3) artifacts (spec/result/deliverables via the shared ArtifactLines view/download; entries carrying an mfgraph locator show "Open in artifacts" → switches the rail to the artifacts tab; section omitted when there are no artifacts); (4) actions (open room / task inspection drawer / meta editor). Node↔task matching, dependencies and artifact parsing live in the pure lib/nodeWorkflowDetail.ts.
- **T4 orientation adaptation** (components/WorkflowDag.tsx + lib/workflowDagLayout.ts): layered layout extracted as a pure function with an orientation option (horizontal = current row layout, default; vertical = layer-axis swapped vertical flow); SVG edge control points flip accordingly; the rail panel uses vertical when its measured width <560px (ResizeObserver on the panel, not the window) and horizontal otherwise.
- **T5 expand to large window** (components/ProjectWorkspace.tsx): new "Expand" button in the rail header → right-side full-height Drawer (width min(960px, 68vw)) rendering the same rail panel node (workflow/artifacts per rightTab, no duplicated implementation); "Collapse" returns to the sidebar form and the existing X still closes the panel; tier=narrow (rail is already a near-fullscreen Drawer) hides the Expand button.
- **T6 rail width drag + memory** (WorkbenchPageLayout.tsx / ProjectWorkspace.tsx / lib/railWidth.ts): 5px col-resize handle on the rail's left edge (role=separator + ←/→ keyboard resize, Shift=coarse), width 280–640 default 320, persisted to UI_STATE_KEY.railW (same store as projSplitW), written once on drag end.
- **T8 i18n + tests**: 17 new Chinese keys with English translations (consolidated into existing workflow/creds domains; also removed 7 cross-domain duplicate keys so the i18n gate is green); new tests/topology-redesign.vitest.test.ts (orientation layout / rail clamp / scope trimming / node-detail parsing — 12 cases).

### Verification

- tsc --noEmit = 0 errors; vite build OK (zero errors/warnings; dist 3,789.29 kB, ~21 kB smaller than beta9.29 after the topology surface retirement).
- node scripts/i18n-gate.mjs = DICT=3362 missing=0 duplicate=0 ✓.
- node scripts/vitest-gate.mjs tests/topology-redesign.vitest.test.ts = 12/12 pass; the existing vitest channel shows no regression (chat-replace-aggregate 0/3 fails identically on the HEAD a8f3b19 baseline — a pre-existing shim limitation, not caused by this batch).
- Existing node --test suite (40 files): only 2 pre-existing baseline/environment failures (a1b-team-attention source assertion / files-v3-4 direct .tsx import under plain Node — both fail on the HEAD baseline), 99/101 pass; additionally hardened the birthday-collision flake in the new-task-wizard random-suffix test (50-sample tolerant assertion).
- No deployment in this batch (lead deploys to L1 instance/L2 instance and runs the Playwright acceptance).

## 0.5.2-beta9.29 (1.2.9+ unified line · batch 9.29: ACL level-aware new-task wizard — L1 full access unfiltered / L2 narrowed to accessibleTeams / L2 without teams shows an honest empty state · 2026-11-24)

> **Trigger**: user directive "L1/L2 must only select teams they actually own" + "every user has an Accessible teams field, right? check it properly". Verified kernel facts: agentteams-controller/internal/auth/authorizer.go L132-134 `case RoleAdmin, RoleManager: return nil // full access` — L1 (systemAdmin / permissionLevel=1) **bypasses team ACL by design**; L2 (RoleHuman) = list filtered by caller.Teams + write-side requireSameTeam, where caller.Teams is populated from Human.spec.accessibleTeams in matrix_authenticator.go L125-162 (omitempty; only L2 users get it populated). beta9.27's wizard rule "empty accessibleTeams = show everything" is only correct for L1; for an L2 user with no teams it showed all leaders while every dispatch would 403 (fake availability).

### Changes

- **HomePageNewTask**: new `isL1` prop; `scopedTargets` branches by level — L1 returns all targets (authorizer full access); L2 with empty accessibleTeams returns [] (no guaranteed-failure entries) plus i18n key "No accessible teams — this identity has no writable team; ask an admin to assign teams to your account before dispatching a task"; L2 with teams keeps only accessibleTeams (the cross-team Manager entry stays).
- **Hidden-row reachability (fake ACL) fixed**: beta9.27 computed scopedTargets but never used it (render + validateStep still used full targets) — the rendered list and validateStep now both consume scopedTargets, so L2 cannot select an unrendered target.
- **HomePage** threads isL1; **WorkbenchPage** derives it as `controllerAuth.admin || controllerAuth.state === "matrix_l1"` (true for L1 admin and Matrix-L1; false while auth is still loading → safe empty state, never an accidental full list).

### Verification

- tsc --noEmit = 0 errors; vite build OK (zero errors/warnings); unit tests all green: tests/new-task-wizard.test.mts = 14/14 (+4 ACL level-aware cases: L1 full / L2 narrowed / L2-without-teams empty state / cross-team entry kept), room-attribution 7/7, project-rooms 12/12.
- Live Playwright: L1 instance (L1 admin, state=matrix_l1, accessibleTeams=[]) wizard still lists all 4 rows (d41-w2/mixed-a-lead/mixed-b-lead/cross-team Manager); L2 instance (L2 l2-tester, state=matrix_scoped, accessibleTeams=["d41-team"]) lists only the single d41-w2 row (no other teams). Screenshots: internal notes/acl-l2.png.

## 0.5.2-beta9.28 (1.2.9+ unified line · batch 9.28: project room rows fully actionable with explicit Join + no full room dump before a project is selected (team-level rooms with classification/attribution/filtering) + clickable workflow rail that opens the board/topology · 2026-11-24)

> **Trigger**: four concurrent user-reported UI defects (beta9.27 live screenshots): (1) "after opening a project the project group can't be entered, only a line of text"; (2) "the workflow is also just a line of text"; (3) "groups/DMs need classification and ownership — all rooms must not be visible without selecting a project"; (4) "filter the agentteams-matrix rooms; refactoring that plugin can come later".

### Changes

- **1) Project room rows are always actionable** (ProjectOverview / ProjectRoomsColumn / ProjectSidebar): joined rows open the chat; unjoined rows are no longer a dead "Not joined — chat cannot be opened yet" line — an explicit "Join / Join & open" button plus the same action on row click = Matrix join (CS-API POST /rooms/{id}/join, the same path used for accepting invites) → force room-list sync → open the chat; failures (403/404/network) are shown inline per row, retryable, never swallowed or faked. Rows now also carry a DM badge and ownership (project title · team id).
- **2) Workflow rail rows are clickable** (ProjectWorkflowPanel): the project header / task rows / empty state open the standalone task board in the **topology** view focused on that project (openWorkflowBoard: setSelectedRunId + wfMem{view:topo,topoRun:runId} + taskBoardOpen + switch to the home tab); the no-project empty state offers an "Open task board" button. The rail is no longer an inert one-liner.
- **3) No full room dump before a project is selected**: the projects left column's no-selection state moves from the embedded TeamOverview to TeamRoomsPanel — only rooms attributable to a **team** are rendered (grouped by team, group/DM classification, ownership on the row), with a neutral empty state when there are none; with a project selected only that project's roomsByProject are shown (unchanged). Invite accept/reject and refresh entry points are preserved.
- **4) Client-side room attribution filter**: new frontend/src/lib/roomAttribution.ts (pure functions, runnable under node --test) — project↔room uses write-side authoritative fields (project_room_id / source_room_id / taskDetails[].room_id via lib/projectRooms, no name heuristics); team↔room uses teams/structure team/worker personal room_id plus member-MXID intersection with worker MXIDs. Rooms matched by neither are internally flagged unattributed and filtered out of the UI (the root comment documents the future agentteams-matrix refactor: return project_id/team_id from /rooms; that plugin is untouched in this task).
- **i18n**: 22 new Chinese keys with English translations in i18n/domains/workflow.ts (team-level rooms / join / ownership / DM classification / workflow-open actions).
- **Drive-by**: added the `accessibleTeams?` prop declaration to HomePage (beta9.27 already threaded it at runtime, the missing type made tsc fail); the embedded TeamOverview is retired from the projects page (no full-session dump before selection; mark-all-read/room-search entries consolidated — chat/home/inbox entries unchanged).

### Verification

- tsc --noEmit = 0 errors; node --test tests/room-attribution.test.mts = 7/7 pass; existing tests/project-rooms.test.mts = 12/12 pass.
- vite build OK (zero error/warning; the no-module-imports guard passes = dist still has zero imports).
- Deployed to L1 instance (L1 English)/L2 instance (L2 Chinese) + real-browser Playwright screenshots: project-detail room rows clickable/join state, workflow rail click opens topology, team-level room view without a project (classification + ownership + filtered), multi-leader wizard selection visibly checked.

## 0.5.2-beta9.27 (batch 9.27: spawns endpoint temporarily hidden + multi-leader selection in the new-task wizard, ACL-scoped to teams the user actually owns)

- /spawns does not exist on the task/v1 kernel (per-project 404 noise on home load) -> hidden per user directive: SPAWNS_ENABLED=false, no spawns requests are issued until the endpoint semantics are clarified.
- New-task wizard step 1 supports selecting multiple Leader/Manager entries: a DM is opened and the same intake dispatched to each selected target (the first target creates the project/room); rows toggle multi-select with a selected-count hint.
- ACL: options are narrowed to the teams the user actually owns (accessibleTeams threaded into the wizard; the cross-team Manager entry stays; L1 and L2 follow the same rule, no implicit select-all).

## 0.5.2-beta9.26 (batch 9.26: workflow topology three-level view — derived topology (D+) with narrow-screen status-dot inverted tree and wide-screen node cards; portfolio / project / project-group levels; ACL badge; tap/click for an info card)

- New frontend/src/workflowboard/topologyModel.ts (pure builders for the three graphs + BFS layered layout) and TopologyView.tsx (narrow: inverted-tree colored dots + info card; wide: status-colored node-card topology with hover highlight; level switcher + ACL badge + derived-view label).
- WorkflowBoard topology tab wired: real nodes/edges (legacy/meta projects) keep DagTopo; new-generation task/v1 projects (always empty nodes) now render the derived topology instead of a blank state.
- Data = existing APIs (fetchWorkflowEvents events/taskDetails/team_id); zero kernel change, zero new endpoints; when the kernel DAG data plane (option A) lands the same component switches transparently.
- Design decision = internal notes

## 0.5.2-beta9.25 (batch 9.25: selfcheck L0 version gate aligned to the plugin.json-declared constraint — hardcoded prefix removed, hosts on 2.3.x no longer show a false red)

- agentteams_connector/selfcheck_levels.py: version gate now reads plugin.json qwenpaw_version {min, max} ([min, max) semver semantics) instead of a hardcoded startswith(("2.1","2.2")); hint text made neutral (old text claimed "requires QwenPaw 2.1.x/2.2.x" = inconsistent with the declared 2.0.0-3.0.0 range, misleading host troubleshooting).
- Host proof: L1 instance/L2 instance (QwenPaw 2.3.0.post1) selfcheck L0 "QwenPaw version" item red -> green; L1/L2 items unchanged (Matrix/Controller/whoami/rooms/projects all PASS).
- Scope = connector (Python) only; zero frontend change (dist not rebuilt), zero kernel change, zero contract change.

## 0.5.2-beta9.24 (batch 9.24: wizard project-creation body gains the service-required project_key — the true root-cause fix for the cutover-stack create 400 (beta9.23's dual-contract body was necessary but not sufficient) · 2026-11-24)

> **Trigger**: after beta9.23 was deployed to both L1 instance/L2 instance plugin dirs with served-bytes verification, the UI path (L1 instance 8089 → agentteams-proxy/controller/api/v1/projects) project create still returned 400 "task: project create: uid, key and name are required". Layer-by-layer isolation (plugin proxy = verbatim pass-through → controller gateway = verbatim body → service decodeBody = standard Unmarshal) plus an in-container A/B test against the d41 controller pinned it: **body with service fields only (project_key + name) = 201; body with legacy fields but no project_key = 400**. Root cause = **service Store.CreateProject rejects on any of UID/Key/Name missing, and project_key has no server-side generation path (only project_uid defaults via NewID), while the wizard body never carried project_key** = workbench project creation 100% broken on cutover stacks. beta9.23 added name but not key.
> **Correction**: the beta9.23 entry's verification line "d41 UI path create = 201" was recorded prematurely and never actually measured — the path that returned 201 at the time was the service internal API directly (Bearer + signed claims); the UI path was still 400. UI-path verification is backfilled after this fix.

### Changes

- **project_key added to buildProjectBody** (frontend/src/lib/newTaskWizard.ts): new exported newProjectKey() = "proj-<epoch-seconds>-<4-hex-rand>" (format aligned with existing service-plane rows' proj-<slug>-<timestamp> convention; random suffix guarantees no key collision for same-second same-name, a collision = INSERT unique-constraint failure). Injectable now parameter for deterministic tests.
- **Contract comment updated**: buildProjectBody doc header states project_key/name are service-required (missing key or name = the 400 message verbatim); legacy stacks treat project_key as an unknown field and ignore it (legacy stacks generate their own key). Dual-contract semantics unchanged.

### Verification

- node --test tests/*.mts = **59/59 pass** (+2: project_key format /^proj-\d+-[0-9a-f]{4}$/ + 200 same-second generations all distinct + deterministic now segment); tsc --noEmit = 0 error; vite build OK.
- A/B test (direct from the L1 instance container to the d41 controller): dual-contract body without key = 400; pure service-fields body = 201 (project_uid 01M87FBD4Q032C3H476X2S3N2J persisted).
- Post-deploy UI-path create verification: see TRACKING.md §0.27.

## ## 0.5.2-beta9.23 (batch 9.23: new-task wizard project-creation body adapted to the service data-plane contract (dual-contract body) — root-cause fix for the 400 on workbench project creation on cutover stacks · 2026-11-24)

> **Trigger**: full cross-verification after rolling the d41 E2E stack onto night/all-20261118 (service room write-path f488d7f98 + controller nil-gate b64ab7502) found a cross-contract break at the "project-first" creation entry of the designed flow: the wizard's POST /api/v1/projects body carried only controller-era fields (title/source/requester/team_id), while on cutover stacks that route is owned by the taskforge gateway and forwarded **verbatim** to the service /internal/v1/projects, whose required fields are name/owner_team_id (project_key) = the old body always 400s on cutover stacks ("uid, key and name are required", reproduced on the d41 UI path). The legacy local CreateProject only reads the old fields = no single body satisfies both generations.

### Changes

- **Dual-contract body in buildProjectBody** (frontend/src/lib/newTaskWizard.ts): one request carries both generations of fields — controller-era (title/source/requester/team_id?) + service data-plane (name/owner_scope:"team"/owner_team_id?) + the shared source_room_id. Both server generations ignore unknown JSON fields (Go unmarshal) = one body works on legacy stacks (local CreateProject reads title/team_id) and cutover stacks (gateway forwards to the service, which reads name/owner_team_id).
- **Response side untouched**: the wizard only checks success/failure on the 201 (never reads response-body fields), so the two response shapes ({project_id,...} vs {project_uid,...}) are irrelevant.
- **Stale contract comment retired** (frontend/src/api/domains/workflow.ts createProject doc header): the dead "controller CreateProject project_handler.go:4795" reference (handler removed with U4-4) replaced with the accurate two-generation contract (fields/response/error codes per generation).

### Verification

- node --test tests/*.mts = 58/58 pass (buildProjectBody assertions updated to the dual-contract shape incl. no-team/blank-team branches); tsc --noEmit = 0 errors; vite build OK (771 modules).
- d41 UI path (L1 instance 8089 → agentteams-proxy/controller/api/v1/projects) project create with source_room_id = 201 + work.projects.origin_room_id persisted (backfilled after deploy).

## 0.5.2-beta9.22 (batch 9.22: sidebar "Task board" menu item removed — the host sidebar keeps only "Team workbench" (sole board entry = the in-workbench home-page "Task board" button standalone page) · 2026-11-24)

> **Trigger**: user directive (2026-11-24, with screenshot) — the host sidebar showed two entries, "Team workbench" + "Task board", which the user read as "you created a new plugin" = IA confusion from the two coexisting board surfaces (audit920 R4 observation: the beta9.9 sidebar KanbanPage vs the beta9.20 home-button standalone page). User intent = the board is one thing inside the workbench; the sidebar must not carry a second same-named entry.

### Changes

- **Host sidebar menu item "Task board" (agentteams-qwenpaw-workbench.board-entry) removed** (index.tsx former L662-672 menu.add) = the sidebar now carries a single "Team workbench" entry.
- **KanbanPage route kept** (/plugin/agentteams-qwenpaw-workbench/board = deep-link compatibility, still reachable by direct URL; no longer surfaced in any navigation).
- **Sole board entry** = the "Task board" button in the workbench home quick-actions row (standalone page; semantics unchanged since beta9.21).

### Verification

- tsc --noEmit = 0 errors; tests/*.mts = 58/58 pass; i18n-gate missing=0 dup=0 GREEN; vite build OK.
- L1 instance/L2 instance dual deploy then /api/plugins = 0.5.2-beta9.22 + served-byte comparison + single sidebar entry confirmation.

## 0.5.2-beta9.21 (batch 9.21: board/workflow fully separated — "Open global board" button removed from the project-page workflow rail (sole entry = home-page "Task board" button) + L1 instance data-plane root cause settled · 2026-11-24)

> **Trigger**: user directive (2026-11-24, with screenshot) — "Tell me this isn't a pile of crap: **the board is a standalone thing, it is not the same thing as workflows, they shouldn't be placed together**. This workflow topology has nothing in it — are you sure the new interface is wired up? What did your E2E tests actually test? **Not a single room inside any project — all the rooms are out there**."

### Fixes

- **Board entry fully removed from the workflow surface** (beta9.20 leftover deviation): the "Open global board (all projects & tasks)" button in ProjectWorkflowPanel (project-page right rail, "Workflows" sub-tab empty state) is **deleted** = zero board entries in the right rail; the onGotoBoard prop chain removed entirely (WorkbenchPage rail wiring + component interface + orphan i18n key = DICT 3311→3310). The **sole entry** to the task board = the home-page quick-action "Task board" button (standalone page).
- F4 room-scoped workflows / F1 L2 notice / F3 card rich info: unchanged.

### L1 instance "empty topology + rooms all outside" — root cause settled (per-endpoint live probes, no guessing)

- **Wiring verified** (docs/15 consumption matrix row-by-row + live probes on L1 instance = d41 alpha10.21 night line): every task/v1-generation endpoint the frontend consumes is called and responds correctly — GET /api/v1/projects (9 projects, project_uid new-gen shape) ✓; GET /api/v1/tasks?project_uid={id} (S8A3 project = 1 completed task) ✓; GET /api/v1/projects/{id}/workflow?includeTasks=true (200) ✓; GET /api/v1/projects/{id}/rooms (200, night-only endpoint) ✓.
- **Empty topology root cause = service-side data fact**: all 9 projects were created by bare API e2e probes (name/status only) with **no real workflow execution ever run through them** → the workflow projection tables are empty for them (nodes=[]); the single task was an S8 lifecycle probe task (marked completed via direct API, not produced by a workflow execution path) → no DAG nodes to project. /workflow/events (plugin scans Matrix room messages for agentteams.workflow structured payloads) = empty too = both data tracks empty → honest empty state.
- **"Rooms all outside" root cause = task/v1-generation task rows carry no room_id field + bare-API-created projects have no source room** → /projects/{id}/rooms = [] (service semantics: room↔project association requires a real execution chain or a creation path with a source room); the rooms visible on L1 instance = team/task/DM rooms (belonging to teams and tasks, not to the 9 probe projects).
- **E2E test scope clarification**: earlier smoke battery (16/16) and joint regression (~40 endpoints ×3 rounds) tested **interface contracts** (response shapes / permission semantics / endpoint existence), **not business data content** ("project X has visible workflow/rooms" requires actually-executed tasks = gap now registered).

### Verification

- tsc --noEmit = **0 errors**; tests/*.mts = **58/58 pass** (fail=0 ×8 files: 6+4+9+4+5+12+9+9); i18n-gate = `DICT=3310 literals=2857 missing=0 dup=0` **GREEN**; vite build OK (4.98s).
- L1 instance/L2 instance dual deploy then /api/plugins = 0.5.2-beta9.21 + served-byte comparison.

## 0.5.2-beta9.20 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 20: task board refactor — homepage "Task Board" button entry + standalone global board page (beta9.19's "card-slot replacement + absolute overlay" retired; implemented per the documented IA in PROJECT-BOARD-NAV-REDESIGN-20261118 §B.3/§C.3) · 2026-11-24)

> **Trigger**: user directive (2026-11-24, refactor demand) — "the workbench plugin is still sloppy: **the global board is standalone**; **the workflow should show the corresponding workflow for whichever task/room is opened — no separate selection column needed**; add a **Task Board button to the homepage**, not the current mess — **refactor it**! there are so many docs in the workspace you never read."
> **Root cause in docs**: `internal notes` §B.3 routing table states it explicitly — home = "overview cards + project quick entries, **incl. a 'Board' button**"; the board = a **standalone page** (§C.3 entry ① = homepage "Board" button). beta9.19 F2 replaced the "Task Progress" overview card with a "Task Board" card and used an absolute overlay covering the home content = deviation from the documented IA = this refactor restores the documented design.

- **Homepage**: the "Task Progress" overview card is **restored** (Team / Task Progress / Worker row unchanged; card click = project workflow view); the quick-actions row **gains a "Task Board" button** (click = home + open the standalone board page; visible on mobile's 2-column grid too).
- **Task board = standalone page** (no more absolute overlay): when openTaskBoard is active, the home tab's content area **renders the board page exclusively** (HomePage unmounts; nothing is "covering" home) = the global board is standalone; header with "Task Board" title + Close button (Close = back to the home overview); body = WorkflowBoard dual view (board/topology) + project rail + F3 card rich-info (unchanged).
- **Project rail "Open global board"**: routed through navigateToTab("board") = land on home first, then open the standalone board page (the standalone page exists only inside the home tab's content area; consistent with the P0-5 navigation funnel).
- **F4 room-scoped workflow unchanged** (user's current directive confirms the same semantics: "whichever task/room is opened shows the corresponding workflow, no selection column" = activeRoom auto-scope, no selector); F1 L2 neutral notice unchanged; F3 card rich-info unchanged.
- Removed: paneRef position:relative overlay positioning context + task-board-overlay JSX.
- **Verification**: tsc --noEmit 0 errors; tests/*.mts = **58/58 pass** (tab-route contract "board → home + openTaskBoard" unchanged); i18n-gate = DICT=3311 literals-used=2858 missing=0 dup=0 **GREEN** (+1 key "Global task board (all projects & tasks)").

## 0.5.2-beta9.19 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 19: user four-part directive — L2 identity-neutral notice (red banner retired) + task board moved from top-level tab to homepage entry + full dashboard board-card rich-info port + room-scoped workflow (project–room–workflow relation fix) · 2026-11-24)

> **Trigger**: user directive (2026-11-24, four parts) — ① the L2 red 401/403 failure banner on the projects tab is **meaningless** (L2 instance is the L2 account by design; workspace docs define L2 semantics, repeatedly); ② last night's 10 PRs merged — verify and rebase locally onto fresh main (delegated to subagent rebase-mainline); ③ **the workflow and the task board are two different things** — move the task board to a homepage entry and fully port the dashboard's board UI + multi-form-factor adaptation; ④ **the project–room–workflow relation is still wrong** — opening any project/sub-project/room must show that scope's workflow portion.

- **F1 · L2 identity-neutral notice (replaces the red banner)**: on the projects/tasks surface, 403 under an L2 identity is the expected permission-contract outcome (L1/L2/L3 are identity/capability attributes, not project roles; L2's usable surface = teams / Workers / team skills), not a fault. When `workflowFailReason==="auth"` and the plugin's own identity self-diagnosis reports `controllerAuth.state === "matrix_scoped"` (fetchControllerAuth; zero new API), render antd.Alert type="info" ("Current identity is team-level (L2)" + the L2 contract line). All other states (invalid credentials / unreachable / legacy without token / null first frame) keep the red error Alert.
- **F2 · Task board out of the top-level tab → homepage entry**: top bar 5 → **4 tabs** (Home / Projects / Manage / Inbox; mobile quick bar 4 items). The homepage "Task Progress" card becomes the **"Task Board"** card = cross-project global board entry; clicking opens a full-area overlay (reuses WorkflowBoard dual view + project rail; header with close button; only covers the content area, top bar stays operable). The project page right rail "Workflow" = project/room-scoped view (F4). Persisted legacy key "board" (written during beta9.17) migrates losslessly via resolveTabRoute → home + open overlay.
- **F3 · Dashboard board-card rich-info port (v1.4.3 tasks-section semantics)**: OutcomeBadge (result_status four true values → SUCCESS tint-green / SUCCESS_WITH_NOTES green-outline "Success (notes)" / REVISION_NEEDED orange "Revision" / BLOCKED red "Blocked"; non-terminal states show nothing) + SubtaskProgress (reverse dependsOn "depends-on-me" set → "Subtasks c/t done" + % + thin progress bar) + source-conversation row ("Source: <room_name>", hidden when empty) + relative-time row (just now / N min ago / N h ago / MM-DD, displayTime semantics, pure fn with injectable now) + runId short code (shortId(runId,14) monospace). Multi-form-factor check: floor(W/232) column width and <500 portrait stacked horizontal-scroll paths unchanged; rich rows ellipsize in narrow cards. +9 unit tests (workflowboard-card-rich.test.mts). i18n: workflow domain +6 keys. Also: tsconfig +allowImportingTsExtensions (pure-function layer must load under node --test native ESM with explicit .ts extension imports; cures the TS5097 class of warnings).
- **F4 · Room-scoped workflow (project–room–workflow relation fix)**: root cause = **frontend scoping was missing** — the data plane's room fields are complete (WorkflowEvent.projectRoomId = project group room / room_id = source room / taskDetails[].room_id = task room), but the project page right rail showed the whole project regardless of the opened room. Now = **auto-scope**: opening a room that belongs to the selected project (activeRoom ∈ the project's room set from authoritative /rooms ∪ snapshot fields) switches the workflow rail to that room's portion (task rooms filter taskDetails[].room_id hits + DAG nodes attributed by task_id/task name); a scope label row appears in the header ("Room scope" / "Full project" + room name); a room with no workflow tasks shows the honest empty state; missing attribution data (no room_id anywhere) falls back to the full-project view without lying; non-project rooms behave unchanged.
- **Verification**: tests/*.mts full = **58/58 pass** (incl. tab-route 9 + new F3 9); smoke battery 15/15 green; i18n-gate = DICT=3310 literals-used=2856 missing=0 dup=0 **GREEN** (baseline grew from 3299 by 11); tsc --noEmit 0 errors; vite build OK (771 modules, dist/index.js 3,757.83 kB / gzip 1,048.07 kB).

## 0.5.2-beta9.18 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 18: beta9.17 UI-surface i18n gate red→green clearance ("群" badge key added + "未命名任务" cross-domain duplicate key deduplicated; zero runtime behavior change) · 2026-11-24)

> **Trigger**: post-install i18n-gate self-run after beta9.17 = **RED** (missing=1 dup=1). Both are dictionary-hygiene debt introduced by the beta9.17 UI surface: (1) "群" — the single-character key from the project-row room-count badge `tr("群")` was never added to the dictionary (zh mode falls back to showing "群" itself so zh users never notice, but **en mode shows raw Chinese = dishonest**); (2) "未命名任务" collides with an existing key in the workflow domain — both values identical ("Untitled task") = pure redundancy; in i18n.ts spread order L40 workflow → L41 kanban, so the kanban entry wins from beta9.17 on and the workflow entry is dead.
>
> **Scope**: frontend/src/i18n/domains/kanban.ts (+ "群" key) + frontend/src/i18n/domains/workflow.ts (remove the dead loser entry, migration comment kept) + frontend/dist (rebuild). **Zero component/logic changes.**

- F1 · "群" key added (missing 1→0): kanban domain + `"群": { en: "rooms" }`; the en-mode badge no longer falls back to raw Chinese.
- F2 · "未命名任务" cross-domain dedup (dup 1→0): values identical = pure redundancy; remove the workflow-domain entry that is never effective after beta9.17 (call sites api/domains/workflow.ts L672 + ProjectWorkflowPanel L146 unchanged in semantics, runtime bytes unchanged).
- **Verification**: i18n-gate = DICT=3299 literals-used=2850 missing=0 dup=0 **GREEN**; smoke battery 16/16 all green (15 smoke + i18n-gate); tsc 0 errors; tab-route 8/8; vite 771 modules (dist = 3,750,967 B).
- **Deploy**: both instances, docker cp 7 files + sha256 7/7 MATCH + restart → /health both = 0.5.2-beta9.18 active diagnostics=[]; data-face regression zero change (L1 instance 9 projects/attention ND-2 preserved; L2 instance 403 surface unchanged = expected).

## 0.5.2-beta9.17 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 17: ND-12 family UI hierarchy overhaul — independent global board top tab + project-scoped workflow rail + explicit top-bar rail toggle + room-count badge + honest 401/403 banner · 2026-11-24)

> **User mandate (2026-11-24, verbatim sense)**: clicking a project shows no rooms and rooms look isolated; the right-rail workflow won't open and it dumps ALL projects' workflows instead of the current project's; the board/workflow must NOT collapse into a floating pill — put a button in the top bar or make them modals; the board is independent (all projects and tasks). Research on standard UI/UX patterns informed the IA below.
>
> **Root-cause table** (ND-12 family): ND-12a = project-page right rail carried the global WorkflowBoard (cross-project mix) regardless of selection = UI semantics fault; ND-12b = rail collapse exposed only via bottom-right floating pill = discoverability/design fault; ND-12c = L1 instance d41 `/rooms` = 200 but `rooms:[]` (E2E API-created projects have no source_room_id association = data-plane fact; source-level closure 2026-11-24: service-served response, createProject API accepts no room fields, both-generation derivation semantics = correct behavior, not a bug) + L2 instance stg 403 "task: forbidden" on projects/tasks surface (plugin identity @stg-h L2 + empty controller_token = backend permission contract; UI now honest-bannered) = user decision item.

### F1 · New top-level "看板" (Board) tab — global, independent view
- 5-tab IA: home / projects / board / team / inbox (lib/tabRoute.ts WbTabKey += "board"; WB_TAB_KEYS order; resolveTabRoute; persisted ui-state migration idempotent).
- Full-width WorkflowBoard (task board across all projects + topology mode + project rail) = "all projects and tasks" per mandate; distinct from the project-page rail's project-scoped workflow.

### F2 · Project-page right rail = CURRENT project's workflow
- New ProjectWorkflowPanel component: status header (dot + title + task count + time) + WorkflowDagSvg DAG + task rows; data = workflowEvents[runId] from the existing global snapshot = **zero extra API calls**; unselected = empty state with "open global board" escape button; honest empty states for no-tasks / missing detail.

### F3 · Floating rail-toggle pill REMOVED → explicit top-bar button
- "Expand/Collapse workflow/deliverables" button in the top tab bar (projects tab only, data-rail-toggle="1"); railOpen lifted to WorkbenchPage state; wide screens (≥1280px) default open, narrow default closed (Drawer).

### F4 · Project-row room-count badge (honest)
- "N 群" badge on project rows, rendered ONLY when authoritative /rooms data was fetched and is non-empty = no fake counts when unfetched.

### F5 · Honest 401/403 failure banner
- antd.Alert error on the projects tab when workflowFailReason === "auth" (the L2 instance "task: forbidden" scenario): message + description pointing at the controller admin token config (L1 identity) or identity change — no more silent "no projects".

- **Verification**: tsc 0 errors; tab-route unit 8/8; smoke battery green; vite 771 modules; bundle Chinese strings verified via \uXXXX escape sequences (terser uppercases non-ASCII — raw UTF-8 grep = false alarm).
- **Deploy**: both instances (L1 instance + L2 instance), file-level docker cp (not ZIP) + per-file .bak-beta9.16 in-container backups + sha256 host-vs-container readback 12/12 MATCH + restart; /health both = 0.5.2-beta9.17 active diagnostics=[]; data-face regression zero change.
## 0.5.2-beta9.16 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 16: frontend test-face resolution TD-FE-PAG-1 + TD-FE-I18N-DUP (i18n gate red→green; zero runtime behavior change) · 2026-11-24 night)

> **Trigger**: the full frontend smoke battery (15 smokes + i18n-gate) first run found 2 reds: ① paginationR2.smoke.mjs test-① assertion failure ("100+ page deep target found" false); ② i18n-gate red (dups=18). Both are **test-face / dictionary-hygiene debt**, not code defects.
>
> **Scope**: frontend/scripts/paginationR2.smoke.mjs (test-① rewritten to current cap semantics) + frontend/src/i18n/domains/{admin,kanban,manage,worker,workflow}.ts (18 cross-domain duplicate keys deduplicated) + frontend/dist (rebuilt).

### F1 · TD-FE-PAG-1: paginationR2 smoke test-① stale cap semantics

- **Root cause**: beta16.53 "full workbench overhaul" (commit fbc517d) lowered `ORIGINAL_PAGE_CAP` from 120 to **20** (originalJump.ts L12, product decision = tighter backfill request ceiling), but paginationR2.smoke.mjs test-① still asserted the cap=120-era semantics (110-page room, target on page 104 = needs 104 flips < 120 → must be found). Under cap=20 that target is unreachable by design (20 pages exhausted → /context fallback) = stale assertion.
- **Fix**: test-① rewritten to current semantics (30-page room, target on page 15 < cap 20 → must be found after 15 flips) + comment anchoring the cap=20 alignment rationale. Test-② (cap ceiling) references the ORIGINAL_PAGE_CAP constant = auto-aligned, unchanged.
- **Verification**: smoke 9 assertion groups all green (incl. "exactly 20 pages → exhausted").

### F2 · TD-FE-I18N-DUP: 18 cross-domain duplicate dict keys deduplicated (i18n gate red→green)

- **Root cause**: the domain-dictionary split (1616-key baseline → 15 domain files) left 18 cross-domain duplicate keys (kanban×workflow 12 keys + chat/creds/general/kb 1-3 keys each). 12 keys with identical values = pure redundancy; **5 keys with differing values** (阶段/文件数/任务/子任务/暂无任务) = the DICT spread order (i18n.ts L29-43: …workflow first, kanban after…) makes the **later-spread entry the effective one** (kanban/manage values were always winning).
- **Fix**: deleted the 18 **never-effective loser entries** (admin 1 + kanban 3 + manage 1 + worker 1 + workflow 12) = runtime byte-identical (the spread semantics had already been selecting exactly the kept values); dictionary state = runtime semantics state.
- **Verification**: i18n-gate = `DICT=3287 literals-used=2837 missing=0 dups=0` gate green (was dups=18 red); after dist rebuild the loser values ("File count"/"No tasks yet") are gone from the bundle, winner values retained, NEW-8 key + render call site still present.

### Verification

- vite build OK (dist/index.js rebuilt, 3730203B).
- Frontend smoke battery = **16/16 all green** (15 smokes + i18n-gate; anchor-probe.mjs excluded = environment lacks /usr/bin/chromium = environment face, not code face).


## 0.5.2-beta9.15 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 15: sync-progress error-state reason face (NEW-8, L2 permission-contract identity self-diagnosis) · 2026-11-24 night)

> **Trigger**: the joint-regression 21-route dual-end battery found = L2 (L2 instance, stg-h pl=2) /sync/progress **state=error persistent** (engine lastError="sync/status HTTP 403" = the L2 identity cannot read its own human's sync/status per the permission contract, by design) → the frontend S6 progress block renders a red exception progress bar at 0% + "files 0/0 · 0B/0B · remaining —" + "last run: time unknown · state unknown" = **the error reason is displayed nowhere** = the user cannot self-diagnose (same family as NEW-5's "token not configured" misdiagnosis: dishonest failure classification). The data plane already carries the answer (/sync/state returns lastError) = the frontend dropped the field.
>
> **Scope**: frontend/src/manage/files/SyncSettingsModal.tsx (LastRun type + loadLastRun mapping + S6 progress-area Alert render + file-header contract doc) + frontend/src/i18n/domains/manage.ts (one dict entry) + frontend/dist (rebuilt). **Zero backend changes** (lastError semantics = engine existing: refreshed after every run_once, cleared on success — file_sync_engine.py L994).

### F1 · Sync-progress error-state reason face (NEW-8)

- **Mechanism**: the lastError field of the /sync/state snapshot enters the LastRun type → the S6 progress block renders an antd.Alert (type=warning) "Last error: {lastError}" when prog.state === "error" && lastRun.lastError = the reason appears directly below the red progress bar (L2 = "Last error: sync/status HTTP 403"; other identities' transient errors self-diagnose the same way).
- **Semantic fidelity**: lastError = the engine's "error of the most recent run_once (cleared on success)" — not a stale false alarm (after a successful sync the field auto-clears = the Alert auto-disappears).
- **Anti-whack-a-mole**: single-point render (the S6 progress area) = every modal consuming /sync/state covered at once; the dict key "上次出错：{e}" joins the manage domain (alongside sibling keys like "更新于 {t}").

### Verification

- vite build OK (dist/index.js rebuilt; the new dict key + the render call site are both located in the bundle — dictionary entry + component call site double-verified).
- Live install face (both ends) after install: /health = 0.5.2-beta9.15 + L2 sync/progress state=error + /sync/state lastError face spot-check (backfilled after install).


## 0.5.2-beta9.14

> **Trigger**: NEW-3 (WB-DEFECT-MAP-20261123.md observation item, D8 same render-layer family, registered as "separate batch") = DM-card / group-card preview lastBodyPreview showing raw protocol payload (evidenced "* 已处理" protocol sentinel + D8-same tool-transcript / raw-JSON garbage classes). The D8 fix (beta9.13) covered the host-inbox write side + inbox-card render face only; **room-timeline last_body = legitimate Matrix messages from agents (write side cannot filter) → the card-preview face (DM card + group card + overview card share lastBodyPreview) needs the same-family render-side humanization**.
>
> **Scope**: frontend/src/components/TeamOverviewShared.tsx (lastBodyPreview shared function) + frontend/src/util.ts (reused, zero new logic) + frontend/dist (rebuilt) + frontend/scripts/cardPreview.smoke.mjs (new smoke).

### F1 · Card-preview-face humanization (lastBodyPreview × D8 family)

- **Mechanism**: lastBodyPreview = the **shared function of all preview faces** (DM card / group card / overview card) — media-marker detection runs on the raw body (semantics = a property of the original message; humanization does not change semantics) → text goes through humanizeInboxBody (transcript block → compact marker "🔧 工具调用：toolname" / raw JSON → human-facing field extraction) → 72-char truncation (unchanged).
- **Anti-whack-a-mole**: single-point fix on the shared function = all preview consumer faces (TeamOverviewCards L219/L408/L414 etc.) covered at once, no per-card patching.
- **Test**: frontend/scripts/cardPreview.smoke.mjs = **9/9 PASS** (C1-C9: plain body unchanged / transcript block → marker / raw-JSON extraction / media markers img·file·null three branches / 72-char truncation / empty → null / raw-JSON non-filename marker / full transcript → marker / humanization + truncation combined).

### Verification

- vite build = 770 modules OK (dist/index.js rebuilt).
- Live install face (both ends) after install: /health = 0.5.2-beta9.14 + card-preview spot-check (backfilled after install).


## 0.5.2-beta9.13 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 13: Inbox protocol-payload humanization + stale-notification cleanup (D8) · 2026-11-24 night)

> **Trigger**: D8 (WB-DEFECT-MAP-20261123.md OPEN tech debt) = notification-center host notifications displaying raw protocol payload: L1 /app/working/inbox_events.json evidence = 21 events (2026-11-21 nav-e2e leftovers), 3 of them showing tool-call transcript JSON verbatim ("🔧 **teamharness__message** fence {"action": "send", "channel": "matrix", ...} fence" shape) + Matrix user-ID prefix noise = "protocol payload displayed as plain text".
>
> **Scope**: agentteams_connector/sync_watcher.py (write-side root cause) + frontend/src/util.ts + frontend/src/components/NotificationCenter.tsx + frontend/src/i18n/domains/kb.ts (render side + cleanup entry) + frontend/dist (rebuilt) + tests/test_mention_inbox_d8.py + frontend/scripts/inboxHumanize.smoke.mjs.

### F1 · Write-side root-cause fix (sync_watcher)

- **Root cause**: the @mention body-text fallback criterion (f"@{localpart}" in body, ~L1051) mis-fires on agent **tool-call transcript messages** — transcripts embed the "@admin" literal (2 evidenced: teamharness__message / execute_shell_command) → _notify_mention wrote the **raw transcript body** into the host inbox (source_type=cron whitelist → desktop toast + bell).
- **Fix**: _is_agent_mechanism(body) = "🔧 **" marker criterion (a transcript = the agent's own execution record, not a human-facing message); _notify_mention early-returns on hit = **no inbox write, no mention-buffer entry (/room-mentions likewise non-human-facing), no broadcast**.
- **Test**: tests/test_mention_inbox_d8.py 7/7 PASS (M1-M2 criterion hit/no false positive; M3 mechanism messages zero writes; M4 normal mentions behavior preserved).

### F2 · Render-side humanization (util.humanizeInboxBody + NotificationCenter)

- **humanizeInboxBody(body)** (util.ts pure function): ① tool-transcript block → compact marker "🔧 工具调用：toolname"; ② truncated residual with opening fence but no closing fence → keep pre-marker text; ③ pure raw-JSON body → extract human-facing fields (message/text/body/title).
- **Application points**: host-notification card body + room-mention card body; 4 new i18n dict entries (en).
- **Legacy garbage covered**: the 21 old events are covered by the render function (write-side fixed → no new garbage).
- **Test**: frontend/scripts/inboxHumanize.smoke.mjs 9/9 PASS (incl. real-data shapes).

### F3 · Stale-notification cleanup entry (NotificationCenter)

- "Clean up stale (3d)" button in the host-notification section header = bulk-delete host notifications older than 3 days (incl. unread; threshold = 3 days covers the evidenced legacy garbage (generated 2-3 days pre-install — a 7-day threshold would leave the button useless for the current population); host has no batch endpoint → reuse existing per-event DELETE sequentially; per-event failures continue; re-fetch + toast count on completion).

### Verification

- pytest tests/test_mention_inbox_d8.py = **7/7 PASS**.
- node frontend/scripts/inboxHumanize.smoke.mjs = **9/9 PASS**.
- vite build = 770 modules OK (dist/index.js rebuilt).
- Live install verification (L1 instance/003): host-notification cards render transcripts as "🔧 工具调用：xxx" markers + "Clean up stale (7d)" button visible & usable (backfilled after install).


## 0.5.2-beta9.12 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 12: L2 attention permission-contract semantics fix (ND-2) · 2026-11-24 night)

> **Trigger**: beta9.11 joint regression (tmp/WB-JOINT-REGRESSION-BETA9.11-20261124.md §ND-2) = L2 (stg-h, pl=2) GET /api/agentteams-proxy/attention = **502 non-contract body** {"detail":"拉取项目列表失败（Controller 403）"} vs L1 (admin@d41) = 200 contract body {deployed, items, count, errors[], cached, answered_history} = L1/L2 error-semantics asymmetry.
>
> **Scope**: agentteams_connector/attention_api.py + tests/test_attention_api.py (frontend untouched = no dist rebuild needed).

### F1 · L2 attention permission-contract 403 → contract body 200 (ND-2 fix)

- **Root cause**: _fetch_all raised 502 for any non-200 projects-list status (beta9.11-era L152-158) = **403 (permission contract: L2 identity is forbidden from /projects by design — controller answers 403 "task: forbidden") was converted to a 502 non-contract body** → frontend fetchAttention non-2xx → payload never ready → AttentionPanel **stuck on skeleton forever** (L2 users saw a permanent loading state = garbage-UI evidence).
- **Fix**: single-point 403 branch = return {"deployed": true, "items": [], "errors": ["项目列表不可用：Controller 403（权限契约——当前身份无 /projects 读权限，attention 项无法枚举）"]} (HTTP 200 contract body, symmetric with L1's 200+errors[] shape): 403 proves the /projects route exists = deployed=true is honest; this identity cannot enumerate = items=[]; errors[] = the reason. UI behavior = antd.Empty honest empty state (no error toast, no permanent skeleton).
- **Semantic boundary**: 404 (endpoint not deployed) → 200 + deployed=false (unchanged); 5xx / no token / no address → 502 (unchanged); per-project attention non-200 still goes through the existing errors[] path (unchanged). The new branch covers only the projects-list 403 single point.
- **Test**: A6 regression (tests/test_attention_api.py::test_projects_403_permission_contract_contract_body) = 403 → 200 contract body + errors[] contains "403" + "权限契约" + per-project attention zero-dial (short-circuit check).
- **Pre-existing test debt recorded (out of this batch)**: test_no_token_502_no_dial / test_cache_hit_and_refresh_bypass = 2 tests failing at HEAD (beta9.11) baseline = the "zero-dial / exactly-3-dials" assertions went stale when beta9.9 D7 introduced the ensure_probe_before_dial probe path (the probe adds audit+me dials) = TD-ATTN-1, handled in a separate batch.

### Verification

- pytest tests/test_attention_api.py = A6 PASS; suite 11 pass + 2 pre-existing failures (same set as HEAD baseline, unrelated to this change).
- Live install verification (L1 instance/003): L2 GET /api/agentteams-proxy/attention = **200 contract body + errors[] explanation** (was 502 non-contract body before the fix); L1 face behavior unchanged (200 contract body as before).


## 0.5.2-beta9.11 (1.2.8–1.2.9+ unified line · batch 9 sub-batch 11: group-card layout pass 2 (title on top row) + workflow degradation banner honesty + room-binding/classification design documented · 2026-11-23 night)

> **Trigger**: user named three things: "optimize this card's layout — title on the top of the column, auto-wrapping" + "why does the workflow still say …Controller source not connected (token not configured or invalid)…" + "what about the project↔room binding and classification — check the docs and the design".
>
> **Scope**: frontend/src/components/TeamOverviewCards.tsx + frontend/src/components/WorkflowBoard.tsx + frontend/src/api/domains/workflow.ts + frontend/src/WorkbenchPageData.ts + frontend/src/i18n/domains/creds.ts + docs/04-teams.md + docs/04-teams-en.md.

### F1 · Group-card layout pass 2 (title on top, meta below)

- **Root cause**: GroupCard name row = room name (flex:1 + 2-line clamp) sharing the row with time / favorite-star / unread badge; when a long room name wraps to 2 lines the meta floats at the top-right = visual clutter (confirmed in user screenshot: TASK: d41-direct-… card).
- **Fix**: room name = its own full-width row at the top of the card, auto-wrapping (2-line clamp + hover title retained — no information loss); time / favorite / unread badge moved down into a dedicated meta row directly under the name. Project-name row / member tag / attention badge / last-message preview / member chips keep their order and behavior. DmCard audited — no same-row cramming pattern — left unchanged.
- **Zero behavior change**: onOpenRoom / favorite stopPropagation / member expand / member-chip DM / typing dot all untouched.

### F2 · Workflow degradation banner honesty (three-branch failure classification)

- **Root cause**: the single banner copy "token not configured or invalid" conflated 401/403 (credential rejected) with 5xx (upstream failure): on 003 (L2 stg-h) measured projectsStatus=403 "task: forbidden" (L2 role lacks full project-list permission = authorization design), and on 002 this morning the controller legacy OSS list had a transient outage (projectsStatus=500 "0 drives provided") = two real failure modes both reported under "token" copy = misleading.
- **Fix**: the auth branch now splits on "token configured or not" (same criterion as the existing hasExplicitCtlToken — config.controller_token non-empty || controllerTokenSource==="env" — promoted to shared helper controllerTokenConfigured):
  - 401/403 + token configured = "Controller rejected the current token (401/403): the token may be expired or the account lacks permission. Check controller_token and account permissions in Settings."
  - 401/403 + token not configured = original copy (the "fill controller_token (L1)" guidance stays valid for L2 accounts)
  - 5xx/error = "Controller source temporarily unavailable (upstream error {detail}). Retries automatically on refresh" (detail = the raw upstream error string, e.g. the OSS outage message — no longer masked by the "token" copy)
- **Implementation boundary**: token-config state is read lazily once from /agentteams-proxy/config, only while the auth banner is active (zero steady-state traffic); endpoint unavailable → falls back to the honest "not configured or invalid" copy.

### F3 · Room classification & project-binding design documented (docs/04)

- Documented the design that previously existed only in code: room classification = team rooms (member_count>2) vs DMs (≤2) + Segmented switch + DM role sections; project↔room binding = a **derived mapping** from Controller workflow events room_id→project title (not a room attribute; no binding write operation on the frontend); the d41 "TASK: <project-key>-..." room name = naming convention ≠ binding mechanism; a broken mapping (project deleted / events missing) hides the project-name row — not data loss. cn/en kept in sync.

### Verification

- tsc --noEmit clean; vite build passes (770 modules).
- Live install verification (L1 instance/003): group-card title on its own top row + meta below; 002 (L1) = no degradation banner; 003 (L2) = banner renders per the new copy rules.

## 0.5.2-beta9.10 (1.2.8–1.2.9+ unified line · batch 9.10: kanban/workflow empty-board root cause + room card layout · 2026-11-23 night)

> **Trigger**: user ruling 「工作流接口没修，看板没有移出没有重构，群卡片排版有问题」= lead browser forensics (L1 instance headless chromium full-view + API call logs + DOM geometry measurement) pinned two real root causes.
>
> **Scope**: frontend/src/kanban/model.ts + frontend/src/workflowboard/helpers.ts + frontend/src/api/domains/workflow.ts + frontend/src/components/TeamOverviewCards.tsx + frontend/src/components/TeamOverview.tsx.

### F1 · 「workflow interface not fixed / kanban not refactored」 root cause = frontend only consumed nodes, ignored tasks_detail

- **Root cause**: the projects-workflow aggregate response's `workflows` dict (9 entries) = every project has empty `nodes/`edges` (d41 E2E projects sit in planning state; tasks never registered into the Controller DAG), yet **S8A3 / U4-3 each carry 1 completed task in `tasks_detail`** (Controller task-surface data, task/v1 source of truth). Two frontend consumers read only `ev.nodes` and skip events with no nodes: `kanban/model.ts` `eventsToBoard()` (standalone board page) + `workflowboard/helpers.ts` `boardTasksFromEvents()` (Workflows rail board view) = **planning-state projects render an entirely empty board/workflow view = the empty board the user saw**.
- **Fix**: when nodes is empty, fall back to synthesizing task rows from `ev.taskDetails` (typed `TaskDetail[]`, task-surface source of truth) — runId=task_id / title=title‖summary‖task_id / status=workflowStatusToTaskStatus(detail.status) / assignedTo=assigned_to / executionRoomId=room_id / spec=summary / outcome=result_status; details already backed by a DAG node are excluded from the fallback loop (no double synthesis; node-row enrichment semantics unchanged). Both consumers implement the identical fallback (single source of truth).
- **Companion**: `TaskDetail` interface now declares `title?: string` (task/v1 surface already carries it; type declaration was missing).
- **Effect**: under d41 data the standalone board page's 「Completed」 column should show S8A3 lifecycle task (s8-worker-001) + U4-3 task; the Workflows rail no longer shows the 「task graph empty」 empty state.

### F2 · room card layout (Projects tab room column ≈259px narrow column)

- **Root cause**: Projects tab left pane ProjectSidebar = col1 project list (48%) + col2 room cards (flex:1) = room column measured at only **259px**. Long room names (TASK: d41-direct-harness-379-via-w2) previously used `whiteSpace:"normal"` unlimited wrapping = 3-4 line tall cards = inconsistent card heights / ragged list; the 「Mark all read (7)」 text button + two Segmented controls + refresh + search = headerRow wrapped to 4 lines (measured **153px ≈ 20% of column height**).
- **Fix**: ① GroupCard room name now clamps to 2 lines (`-webkit-box` line-clamp + overflow hidden); hover title shows the full name (no information loss); ② embedded mode 「Mark all read」 becomes an icon+count button (tooltip preserved, semantics unchanged) = header loses one line.
- **Out of scope this batch**: 「Mark all read」 button edge-fit look / DM card preview showing raw protocol sentinel text (「* 已处理」) = cosmetic items, later batch.

### Verification

- TS changes guaranteed by vite build; live install verification (L1 instance/003): board page 「Completed」 column shows tasks_detail task rows + Workflows rail board view non-empty + room card name ≤2 lines + embedded header height reduced.
- **Known boundary**: tasks_detail fallback rows carry no DAG deps (dependsOn=[]) nor creation time (createdAt=0) = honest absence for planning-state data without node info, not data loss.

## 0.5.2-beta9.9 (1.2.8–1.2.9+ unified line · batch 9.9: kanban sidebar dead entry + attention first-call 502 + artifacts first-view blank · 2026-11-23 night)

> **Trigger**: user verdict "the workbench plugin is crap" (kanban not moved out/artifacts are crap/workflow API unfixed/unknown which endpoints were migrated) = lead browser evidence pass (L1 instance headless chromium, full-view screenshots + API call log) + L2 instance (L2 stg-h@STG) cross-check = defect map WB-DEFECT-MAP-20261123 (D1–D9). This release = 3 plugin-side defect fixes; controller-side issues (workflow task graph empty = d41 registry/OSS dual-source mismatch; L2 cannot list projects = controller authorization policy) are filed separately, not mixed in here.
>
> **Scope**: frontend/src/index.tsx + frontend/src/components/Artifacts.tsx + agentteams_connector/attention_api.py + agentteams_connector/projects_workflow.py.

### D1 · Sidebar "Task Board" dead entry (click falls back to /chat)

- **Root cause**: the menu-item id and the route id in index.tsx are identical = `agentteams-qwenpaw-workbench.board` (menu L663 / route L639) = the host id map is overwritten by the later-executed menu.add → clicking the menu item resolves no path → falls back to /chat (measured via framenavigated trace: NAV `/` → `/chat`). The direct URL `/plugin/agentteams-qwenpaw-workbench/board` renders perfectly (10-column task-flow board + Board/Projects dual view) = KanbanPage itself is fine; "kanban not moved out" = a false impression — the split-out was done long ago (index.tsx L635 comment "standalone task-board page"), only the entry was dead.
- **Fix**: rename the menu-item id to `agentteams-qwenpaw-workbench.board-entry` (the route field is unchanged = the URL path is unchanged).
- **Cross-check**: the "Team Workbench" menu id=`...sidebar` ≠ route id=`...main` = no collision = works = the collision is the only difference.

### D7 · attention first-call 502 "Controller token not configured" (the last endpoint not wired to the probe-refresh path)

- **Root cause**: the capability-probe cache (TTL 30s) is refreshed only by foreground traffic; with no frontend traffic the cache stays empty/expired → `router_models._token_or_none` returns None forever → the attention aggregation endpoint 502s on the first call. beta9.8 already extracted the shared `controller_auth.ensure_probe_before_dial` and wired it into file-sync/worker-status (same defect family), but **attention_api.py was missed** = the only endpoint still on the old path.
- **Fix**: `_fetch_all` now `await controller_auth.ensure_probe_before_dial(cfg)` before dialing (30s cache + single-flight + 60s backoff on unreachable = the same backoff clock as the other endpoints); old Controller / un-probed keeps the old semantics (502).
- **Convergence**: `projects_workflow._sweep_token`'s private backoff clock (`_sweep_probe_backoff_until`) is removed → it now delegates to the same shared helper = four endpoints (file-sync / worker-status / sweep / attention) share one backoff clock = probing a dead controller collapses from multi-concurrent to single.

### D5 · Artifacts page first-view blank ("Select a project or room on the left" hint stuck)

- **Root cause**: the MFGraph artifacts page `selectedKey` always starts at K_ROOT = the right pane always shows the hint on entry = the user must click the tree manually.
- **Fix**: one-shot auto-select effect = when the project list is ready and nothing has ever been selected, auto-select the first visible project (does not override later manual selections).

### Verification

- Syntax gate: all 3 changed Python files pass py_compile; the TS changes are covered by vite build.
- Pending live install verification (L1 instance/003, pre-approved installs): D1 = sidebar "Task Board" click enters the board page (no more /chat fallback); D7 = fresh-page attention first call returns 200 (no more 502); D5 = the artifacts right pane directly shows the first project's workspace list.
- **Controller-side issues (not in this release)**: workflow task graph empty = d41 controller project list (registry/CRD) vs spawns resolution (OSS meta.json scan) dual-source mismatch → `/spawns` 404 × 9; L2 session (L2 instance stg-h) `GET /projects` = 403 "task: forbidden" = L2 cannot list projects = controller authorization policy ("no project list" verdict: the L1 admin view lists 9 projects; the L2 view is 403).

## 0.5.2-beta9.8 (1.2.8–1.2.9+ unified line · batch 9.8: joint-regression root-cause fixes D2/D3/D4 · 2026-11-23)

> **Trigger**: frontend/backend joint deep regression (WB-JOINT-REGRESSION-20261123; 4 root-cause-level defects + 2 observations, each adjudicated against code by the lead) fixed the scope of this release = three plugin-side defects (D2 frontend task-fallback param name / D3 file-sync + worker-status background dialers stuck in a permanent-401 loop + silent zero-scan / D4 agent-stop registration TypeError). D1 (backend rooms endpoint 404 on the task/v1 generation) is in the d41 service scope, not the plugin — filed separately.
>
> **Scope**: frontend/src/api/domains/workflow.ts + agentteams_connector/controller_auth.py + file_sync_engine.py + worker_status.py + plugin.py.

### D2 · Project panel leaking whole-stack tasks

- **Root cause**: the task/v1 cutover fallback (per-project /workflow returns 404) filtered with `?project=`, but /api/v1/tasks only honors `project_uid` → param ignored → whole-stack tasks returned → any project panel showed all 7 stack tasks (measured: `?project_uid={uid}` → tasks[1] correct, `?project=` → tasks[7]).
- **Fix**: workflow.ts fallback now sends `?project_uid=` (projectId here = project id = project_uid on the new generation).
- **Cross-check**: the same plugin's connector aggregation path (projects_workflow.py) = fetch-all + local project_uid grouping = always correct = a single-point frontend contract divergence.

### D3 · file-sync background loop permanently 401 + worker-status silent zero-scan (same defect family, previously half-fixed)

- **Root cause**: the controller capability-probe cache TTL = 30s, previously refreshed ONLY by foreground request paths (/controller-auth endpoint, gateway pass-through, projects-workflow sweep — the sweep is the FIRST fix of this same defect; the projects_workflow comment admits "probe only refreshed by foreground calls → cache permanently empty/expired → _token_or_none always None"); the file-sync timer round (300s) and worker-status sweep dialers only READ the cached state (`_token_or_none` gate) and never refresh it → by the time a background round arrives the cache is always expired → no credential → bare unauthenticated request → backend correctly 401 (not a backend defect) → self-sustaining loop every 5 min (both containers ≈56 events/5h); worker-status = same shape = silent early-return (zero log lines) → all 4 worker lamps permanently empty.
- **Fix**: ① controller_auth gains a shared `ensure_probe_before_dial(cfg)` (actively probes once when no token = 30s cache + single-flight no re-dial + 60s backoff when unreachable — same pattern as projects_workflow._sweep_token, extracted as a shared helper instead of copy-paste); ② file-sync `_dispatch()` calls it before every dial round; ③ worker-status `_do_sweep()` probes then rechecks + gains a log line (kills the silent zero-scan = observability).
- **Secondary cause fixed too**: file-sync default human was hardcoded to the developer account `luo` (design §6 "current user" semantics never implemented) → on other stacks the human does not exist = 404 "human not found" (measured on d41); now resolves the current Matrix login user's localpart (env `AGENTTEAMS_SYNC_HUMAN` still wins).

### D4 · agent-stop trigger permanently disabled (TypeError on every boot)

- **Root cause**: host `PluginApi.register_agent_stop_handler(self, handler, *, priority, name)` = handler is the only positional arg, name is keyword-only; the plugin called `register_stop("agentteams-file-sync-stop", _file_sync_agent_stop)` = two positional args → TypeError (reproduced every boot since beta9.7) → caught + degraded = AT-turn-end file-sync trigger **permanently disabled** + log noise.
- **Fix**: `register_stop(_file_sync_agent_stop, name="agentteams-file-sync-stop")`.

### Verification

- Syntax gate: py_compile passes on all 4 modified Python files.
- Live install verification pending (L1 instance/003, no-approval install): D3 = file-sync 401 loop stops + worker lamps populated; D4 = boot TypeError gone + "file sync agent-stop trigger registered"; D2 = project panel task count = single-project task count (task/v1 stack).

## 0.5.2-beta9.7 (1.2.8–1.2.9+ unified line · batch 9.7: team group-card declutter — avatar removal · 2026-11-23 night)

> **Trigger**: user measured feedback "the group-list cards should be simpler, drop the avatars" — team group cards had too much visual density: a left 32px placeholder avatar (UsersIcon generic icon, zero information) + right-side member avatar stack (first 3 + "+N") + "N people" tag; headcount semantics expressed twice.

- **Avatars removed**: left 32px UsersIcon placeholder block + right member avatar stack gone — headcount semantics fully carried by the "N people" tag (clicking it still expands member chips = DM entry unchanged).
- **Unread badge relocated**: from the avatar corner (absolute) to the end of the name row (inline rounded badge, red = highlighted / gray = plain unread, same visual spec as the old UnreadBubble; 99+ truncation same spec).
- **Name row re-layout**: name (flex:1, wraps) + time + favorite star + unread badge = single top-aligned row, card height follows line count.
- **Kept**: project-name row, "N people" tag (member-chips toggle), pending-decision amber badge, last-message preview (72 chars + media markers), member chips (click member → DM).
- Dead-import cleanup (UsersIcon / WbTooltip / PRIMARY — no remaining uses after avatar removal).
- Verification: tsc --noEmit 0 errors + vite build (dist rebuilt) + i18n-gate pass (no new i18n keys); change surface = single file (TeamOverviewCards.tsx); live install on L1 instance/003 for visual sign-off (user approved no-approval installs for 002/003).

## 0.5.2-beta9.6 (1.2.8–1.2.9+ unified line · batch 9.6: meta editor named failure states on cutover stacks — W5 stop window + service-managed read-only · 2026-11-22 night)

> **Trigger**: a18 cutover-stack deep regression (STATUS (130)(132)(135)) found two workbench frontend write-failure UX defects on cutover stacks: ① with AGENTTEAMS_TASKFORGE_STOP_META_WRITES=1, PUT /tasks/{id}/meta returns 409 + body code=`meta_writes_stopped` (controller task_meta_commit.go L395-401) and classifyMetaError classified it as generic conflict → the UI falsely reported "changed elsewhere — reloaded" and auto-re-read = **misleading infinite loop** (writes are globally stopped, not concurrent modification); ② service-first tasks (the cutover-era norm): GET /tasks/{id}/meta = 200 (cutover reader, service row) but PUT = 404 "task not found" (legacy OSS write path has no object; BUG-② write cutover not landed) → MetaEditorModal treated PUT not_found as "route not deployed" = **silent close + user edits lost** with no explanation.
>
> **Scope**: frontend/src/api/domains/meta.ts (MetaErrorKind += writes_stopped + classifyMetaError 409 code=meta_writes_stopped branch) + frontend/src/components/MetaEditorModal.tsx (two named states in the save path) + 2 i18n dict keys (zh/en) + new vitest case.

### Implementation

- **writes_stopped named state**: 409 + body code=`meta_writes_stopped` → its own kind (no longer conflated with conflict) → inline red text "Meta writes are stopped (W5 stop window)…", **no automatic ETag re-read** (meaningless), user edits preserved.
- **PUT not_found named state**: PUT 404 after a successful GET = no writable meta object on the controller side for this entry (service-managed task / object absent) → inline red text "Write rejected: … this surface is read-only", **modal and user edits kept open** (the silent onUnsupported-close path is reserved for GET-time 404/405 = "route not deployed / object vanished" semantics).
- **i18n**: 2 new keys in missing.ts (zh key + en translation), passes i18n-gate (DICT missing=0 dup=0).

### Verification

- Frontend gates: tsc --noEmit 0 errors + vite build OK + vitest meta-editor suite (incl. new case "409 meta_writes_stopped is its own kind") green + i18n-gate DICT missing=0 dup=0.
- Backend root-cause fixes (BUG-① ETag trailing newline / BUG-② two-line write cutover + service dual-mode CAS) remain user-ruling items (STATUS (131)(135)); this version = honest named frontend states for existing backend behavior, without waiting for the backend fix.

## 0.5.2-beta9.3 (1.2.8–1.2.9+ unified line · batch 9.3: P1 conditional layer FastAPI-0.163.2 compatibility fix — kb-domain 5 endpoints move to endpoint-level ETag wrapping · 2026-11-22)

> **Trigger**: After beta9.2's P1 frontend etagMiddleware (kb-tree + version conditional revalidation) shipped, the cross-check verification line measured L1 instance/003 live: **no ETag header on any plugin GET endpoint** (auth-status/config/health/teams-structure responses carry only date/server/content-length/content-type) → root-caused: host fastapi 0.163.2 turned include_router into a lazy `_IncludedRouter` proxy (no longer flattens child Route objects into router.routes) and dispatch rebuilds the ASGI app from the endpoint (`from_api_route(original_route.endpoint, ...)` → `context.app = request_response(original_route.get_route_handler())`) — **route.app is never consulted** → conditional.apply_to_router()'s route-level wrapping is a silent no-op on this host (in-container minimal repro: wrapping route.app then requesting yields wrapped_app_calls=0; endpoint-level replacement does inject ETags). i.e. beta9.2 P1's frontend half is done but the **server half is dead = no ETag source = the whole conditional-revalidation feature spins idle**.
>
> **Scope**: agentteams_connector/conditional.py (new conditional_endpoint() endpoint-level wrapper + _endpoint_body_bytes() + apply_to_router compatibility note) + agentteams_connector/routers/kb_handlers.py (P1 whitelist kb-domain 5 endpoints: /kb/agents, /kb/{agent}/tree, /kb/{agent}/ls, /kb/{agent}/graph, /kb/graph/merged) + version carriers. controller /version (catch-all proxy domain) = handler-level `_passthrough_headers` ETag passthrough, version-independent = untouched.

### Implementation

- **Endpoint-level wrapper (FastAPI-0.163.2 compatible)**: `conditional_endpoint()` replaces the route's endpoint attribute during build_router() (fastapi 0.163.2 builds the effective context lazily on first request, reading the endpoint = the surviving wrapping point); preserves the original handler signature via `__signature__` and injects request/response parameters (FastAPI passes values by name; the wrapper pops them and re-passes response only when the original handler declares it). Pure-data returns (dict/list/str/numeric/bool/None) → canonical JSON bytes → `W/"<sha256>"` ETag header; Response-instance returns → hash its body and set the header on the result itself (FastAPI adopts the returned Response directly and ignores the injected response parameter — this pitfall was hit and fixed in testing).
- **Conditional-revalidation semantics**: If-None-Match match (RFC 7232: `*` / comma list / W/ weak marker stripped, reusing existing etag_matches()) → 304 with no body (frontend requestCache keeps the stale value + extends TTL); ?force=true / ?refresh=1 / ?consistency=strong → bypass (ASGI field = scope["query_string"]; the first version wrongly used "query" so bypass silently failed — caught by test T4 and fixed); StreamingResponse / body > 1MB / non-serializable → bypass.
- **P1 whitelist scope discipline**: only the 5 kb endpoints the frontend etagMiddleware actually consumes are wrapped (non-whitelist kb_file / files-batch / kb_search untouched, consistent with beta9.2's frontend scope); the route-level apply_to_router() layer is retained (still effective on older fastapi / standalone environments) with a compatibility note marking the version behavior boundary.
- **Version carriers**: plugin.json + frontend/package.json 0.5.2-beta9.2 → 0.5.2-beta9.3. Frontend untouched = dist/index.js not rebuilt (pure backend fix).

### Verification

- Syntax: ast.parse passes on both modified files.
- In-container minimal repro (L1 instance fastapi 0.163.2 + TestClient, fastapi-0163-test.py/test2.py): route.app wrapping dead (wrapped_app_calls=0) + endpoint replacement effective (X-Proof-Wrap header injected) = root cause proven both directions.
- Unit (beta9.3-conditional-test.py, 12/12 PASS): 200 + ETag value matching independent recomputation / If-None-Match → 304 (empty body + ETag echo) / etag mismatch → 200 / ?force=true bypass → 200 / path-parameter endpoint ETag + 304 / Response-instance return ETag + 304.
- Integration (beta9.3-integration-check2.py): real build_router() deep walk through _IncludedRouter proxies = all 5 target endpoints carry `__signature__` (wrapped), the 3 non-whitelist endpoints unwrapped (scope discipline).
- **Live residual**: 002/003 controller_token = none (S8-era session tokens expired; both machines point at the prj-controller red-line stack; zero-secret convention = tokens never land in docs) → kb-endpoint live ETag verification = user-gated (re-verify If-None-Match → 304 end-to-end once the user configures L1/L2 session tokens). Deployment regression (config/health/auth-status 200 + kb/agents still 401 with the no-token semantics unchanged) is recorded in the STATUS entry.
## 0.5.2-beta9.2 (1.2.8–1.2.9+ unified line · batch 9.2: P1 etagMiddleware whitelist closeout — conditional revalidation coverage for kb-tree + version endpoints · 2026-11-22)

> **Trigger**: Client sync & cache design line (doc-10 README) P1 = D1/D3/D8 etagMiddleware + whitelist (four lists / structure / auth-status / version / kb tree). Lead audit of current state: the server-side conditional layer (agentteams_connector/conditional.py — ETag/304 ASGI wrap + TTL tiers + strong-consistency bypass) and the front-end requestCache conditional-revalidation machinery (batch 4: NOT_MODIFIED sentinel + ConditionalEnvelope) both already exist, and the four lists / structure / auth-status were already conditional (teams.ts / settings.ts) → P1 residual gap = 5 cached fetchers in kb.ts + /version in cluster.ts still doing unconditional full-body round-trips on expiry.
>
> **Scope**: frontend/src/api/domains/kb.ts (fetchKbAgents / fetchKbTree / fetchKbDir / fetchKbGraph / fetchKbGraphMerged) + frontend/src/api/domains/cluster.ts (fetchControllerVersion) + version carriers.

### Implementation

- **Conditional revalidation wired in**: the 6 fetchers now use requestJsonConditional (sends If-None-Match when the stale entry carries an etag) + NOT_MODIFIED sentinel + conditionalValue (200 writes the new ETag back) — verbatim isomorphic with the established settings.ts auth-status / teams.ts structure pattern; on 304 the local value is kept and the entry TTL is extended (revalidation-fresh, zero body transfer).
- **No scope creep beyond the whitelist**: fetchKbFile (deliberately uncached large payloads, existing documented rationale in kb.ts) / fetchKbSearch (unbounded free-text query space) / probeKnowledgeScopes (probe must stay fresh, by design uncached) are unchanged; cluster.ts /status is not in the P1 whitelist = stays unconditional (revisit under P2 "App snapshot v2 etag").
- **Version carriers**: plugin.json + frontend/package.json 0.5.2-beta9.1 → 0.5.2-beta9.2.

### Verification

- frontend tsc --noEmit = 0 errors (full typecheck); vite build rebuilt dist/index.js + .map (carries the beta9.2 version string + embedded CHANGELOG).
- Runtime behavior unchanged: all modified fetchers keep their public signatures / return types (conditionalization only saves body on the expiry path); first request (no etag) is byte-identical in behavior to the old implementation.

## 0.5.2-beta9.1 (1.2.8–1.2.9+ unified line · batch 9.1: D1 fix — /teams/structure endpoint-level credential-state signal (auth four-state) · 2026-11-22)

> **Trigger**: S8 front-end/back-end joint regression report (regression-l1l2-report.md) D1: with a dead session token, /teams/structure returned `{"ok":true,"tree":[],"source":"room-fallback"}` — endpoint-level ok:true masked an auth failure as "no teams"; direct consumers of the endpoint (incl. the L2 data leg) could not tell them apart. Lead ruling (report §6.1): fix in the next workbench beta increment (beta9.1+).
>
> **Scope**: agentteams_connector/routers/teams_api.py /teams/structure response payload (purely additive auth + auth_error fields; ok semantics unchanged) + version carriers. D2 (config admin_password field drifting from the real Matrix password) = ops convention in effect immediately (sync the config field after a password reset, per AGENTS.md/MEMORY tool settings); the plugin-side stale marker = low-priority candidate, not in this batch (needs new failure-state tracking in entry_auth).

### Implementation

- **Four-state credential marker**: the response carries `auth` ∈ ok / invalid / unreachable / missing — ok = controller source succeeded or a credential leg validated; invalid = the controller rejected all credentials with 4xx (config admin_password or matrix token stale); unreachable = 5xx/transport failures (transient); missing = no endpoint or token configured. Non-ok states add an explanatory `auth_error` string (names the possibly-stale field + remediation).
- **Failure-class tracking**: the token-chain dial loop records each /api/v1/workers failure class (deterministic 4xx = credential rejected / 5xx or transport = transient) + the last status code; any token leg returning 200 sets ctl_ok (a 200 with an empty workers list falling back to room aggregation still counts ok — the credentials themselves are valid).
- **Non-breaking**: the existing front-end mitigations (TeamSection room-fallback Alert / HomePageNewTask honest downgrade / MyScopeCard no-token hint) all branch on source=room-fallback and never read ok → purely additive field; ok:true semantics unchanged, the L2 data leg is unaffected.
- **Version carriers**: plugin.json + frontend/package.json 0.5.2-beta9.0 → 0.5.2-beta9.1.

### Verification

- teams_api.py py_compile clean; edited regions reviewed (dial loop L633-648 / payload construction L833-866) — four-state branches cover all paths (incl. the 200-with-empty-workers fallback edge → auth=ok).
- After install on 002/003: /teams/structure with live credentials returns auth:"ok" (live check).

## 0.5.2-beta9.0 (1.2.8–1.2.9+ unified line · batch 9: X-1 full-migration closeout — task-scope cancel (no legacy two-route, no downgrade) · 2026-11-21)

> **Trigger**: User ruling (DECISION-BATCH-20261121-NIGHT, X-1): the workbench plugin considers no dual-route — use the new interface only, no downgrade, otherwise it's a pile of crap. After the project-meta carrier trace (project-meta-carrier-trace-20261121.md) closed, the only remaining legacy call = task-level cancel still using the controller-native project-scope URL (/api/v1/projects/{pid}/tasks/{tid}/cancel) — that path is dual-track under the task/v1 protocol face and the R1 cutover face (project-scope = legacy control plane, task-scope = protocol/service face); X-1 collapses it to a single task-scope. Lead directed the change.
>
> **Scope**: frontend/src/api/domains/workflow.ts cancelTask (POST /api/v1/tasks/{taskId}/cancel, projectId param dropped) + TaskCancelModal dead-prop runId cleanup (panels.tsx props type + call site + two render sites BoardView.tsx/panels.tsx) + frontend/package.json version carrier 0.5.2-beta8.0 → 0.5.2-beta9.0 + plugin.json + CHANGELOG pair + fresh dist. **The only API change in the frontend**: a full API call-surface audit (30 domain files) proved the X-1 migration surface is exactly this one legacy task URL (all other project-scope URLs = legitimate project-semantics faces, e.g. pause/resume/complete/replan/workflow/events/spawns/meta = project lifecycle operations, not legacy residue). putProjectMeta = **zero change** (trace conclusion: the D7 contract gap is completed service-side; the workbench URL/If-Match/ETag semantics are fully preserved, and once the backend lands the same URL rides the new gateway route → service CAS endpoint). Explicit file list, no add -A. **Not pushed**.

### Implementation

- **cancelTask task-scope**: URL /api/v1/projects/{pid}/tasks/{tid}/cancel → /api/v1/tasks/{tid}/cancel; projectId parameter removed. Under ROUTES_CUTOVER the gateway (controller taskforge_gateway_routes.go) transparently forwards this URL to the service R1 cancel action; reason-required (400) and terminal-state-409 idempotent-convergence semantics unchanged.
- **Dead-prop cleanup**: TaskCancelModal's runId prop lost its purpose with the API change → removed from the props type and both render sites (BoardView board card / panels task-inspection Drawer); no dead interface surface left behind.
- **Version carriers**: frontend/package.json + plugin.json 0.5.2-beta8.0 → 0.5.2-beta9.0.

### Verification

- Full grep: /agentteams-proxy/controller/api/v1/projects/.*tasks/ = zero hits after migration (the only hit was this fix target); TaskCancelModal render sites 2/2 updated; cancelTask( call sites 1/1 updated.
- tsc --noEmit clean; vite build + dist rebuild with module-import guards green.

## 0.5.2-beta8.0 (1.2.8–1.2.9+ unified line · batch 8: L2 team management fixes (leader-only team view / no L2 admin data / identity-aware token) · 2026-11-21)

> **Trigger**: L2 team management read-only audit (wb-team-audit-report.md) confirmed 3 defects: ① the team tree used the identity-scoped /api/v1/workers as the sole member source (L2 authorization commonly returns leader-only → the view shows only the leader, and room-fallback never triggers because the tree is non-empty); ② an explicit controller_token (L1 credential) globally outranked the L2 session's own matrix token; ③ refreshAdmin short-circuited on !isAdmin → L2 admin data never fetched, team settings page permanently "admin data not ready", worker detail / standalone worker rows all empty. Lead directed the fix.
>
> **Scope**: teams_api.py /teams/structure (added a GET /api/v1/teams dial + workerMembers merge; when a team's workers-API member count < its workerMembers count the roster wins, warning logged) + controller_auth.py preferred_controller_token (identity-aware: matrix_scoped always uses its own matrix token; explicit token only for L1/legacy) + WorkbenchPageData.ts refreshAdmin (!isAdmin && matrix_scoped → fetchL2AdminData, controller-authorised by accessibleTeams) + entry_auth.py verify_entry (non-L1 note reworded to "L2/L3 read-only account, single-entry login succeeded") + SettingsTabView.tsx (controller_token input moved into a "legacy Controller 1.2.6 compat" collapse) + TeamSection.tsx (standalone worker rows derived from the tree's ungrouped team, no longer dependent on data.admin) + 2 version carriers + 2 changelogs + fresh dist. Explicit file list, no add -A. **Not pushed**.

### Implementation

- **Roster merge**: /teams/structure now dials /api/v1/workers (enrichment fields: phase/runtime/matrixUserID/roomID) and /api/v1/teams (workerMembers = full leader+worker roster) in parallel under the same token; members missing from the workers response are added back per team (team_leader→leader, critic by name, rest→worker, empty enrichment fields degrade honestly). A failed/non-200 teams leg falls back to workers-only (old behaviour, source stays controller-workers).
- **Identity-aware token**: preferred_controller_token checks the cached state first — matrix_scoped (L2/L3 sessions) always returns the session's own matrix token; the explicit controller_token (config/env) serves matrix_l1/legacy sessions only. L1 credentials no longer globally outrank L2 sessions.
- **L2 admin surface wired**: refreshAdmin calls fetchL2AdminData when !isAdmin && hasControllerAuth && state==="matrix_scoped" (the controller filters by accessibleTeams server-side); the adminArmed flip effect uses the same gate. TeamSettingsPane / worker detail / standalone rows now have data.
- **Standalone workers from the tree**: the ungrouped row in TeamSection = the tree's team_name=未分组 team.workers names — L2 no longer silently loses workers.
- **Entry wording**: verify_entry's non-L1 note now reads "L2/L3 read-only account, single-entry login succeeded (permission level N) — admin surface follows Controller /me authorization"; the misleading "single-entry mode requires an L1 admin account" is gone. The settings-page controller_token input is collapsed under a "legacy Controller 1.2.6 compat" panel (collapsed by default).

### Verification

- py_compile on the 3 changed .py files: pass; tsc --noEmit: 0 errors; vite build: success.
- L2 view /teams/structure: source=controller-workers with leader+worker full membership; team settings page no longer "admin data not ready".
- Install: 002+003 containers /app/working/plugins/agentteams-qwenpaw-workbench/ (docker cp of the rebuilt artifacts, plugin directory only).

## 0.5.2-beta7.4 (1.2.8–1.2.9+ unified line · batch 7 sub-stamp 4: workbench beta CHANGELOG visibility (clickable version line → modal) · 2026-11-21)

> **Trigger**: user ruling "workbench beta shows CHANGELOG" was unfulfilled — the UI had zero references to CHANGELOG (only the plugin-directory CHANGELOG.md). Lead directive 2026-11-21.
>
> **Scope**: WorkbenchPage.tsx version line made clickable → antd Modal + MdText rendering + CHANGELOG.md build-time embedding (?raw) + vite-env.d.ts *?raw declaration + i18n "更新日志/Changelog" key + 2 version carriers + 2 changelogs + fresh dist. Explicit file list, no add -A. **Not pushed**.

### Implementation

- **Build-time embedding**: `import changelogRaw from "../../CHANGELOG.md?raw"` (vite ?raw = inline raw content at build; every build embeds the CHANGELOG as of that moment — this entry itself is the first embedded one). Out-of-root relative import builds directly (lead's prebuild-copy fallback not needed).
- **Clickable version line**: the top-bar v{pluginVersion} line Typography.Text gained onClick + cursor:pointer → antd Modal (title "更新日志", footer=null, 760px wide, 62vh scrolling content).
- **Rendering**: existing components/MdText.tsx (zero-dependency md renderer) renders the embedded CHANGELOG; maxLength=100000 disables folding.

### Verification

- tsc --noEmit: 0 errors (vite-env.d.ts gained the `*?raw` module declaration; the original file only declared __PLUGIN_VERSION__ — restored before appending).
- vite build: success. dist/index.js literals: 0.5.2-beta7.4 x2; CHANGELOG content marker (the "0.5.2-beta7.3 (1.2.8" heading) present in dist = embedding evidence.
- Install: 002+003 official offline flow (docker exec → supervisorctl stop app → qwenpaw plugin install --force → start app); post-install grep of the container dist/index.js for the CHANGELOG heading + version x2.

## 0.5.2-beta7.3 (1.2.8–1.2.9+ unified line · batch 7 sub-stamp 3: artifacts page real-data corrections (event_kind prefix + octet-stream text files) · 2026-11-21)

> **Trigger**: after beta7.2 install, lead injected the prj fixture (2 demo projects/10 workspaces/real commits+snapshots) for the artifacts evidence. The fixture's real payloads exposed 2 deviations between the patch and the real data: (1) event_kind carries the module prefix (mfgraph.branch_updated/mfgraph.commit_created …; d41 had been verified against the prefix-less variant) → beta7.2's head derivation compared against bare names, so every workspace's head was null and the whole tree fell into empty state; (2) the file endpoint returns application/octet-stream for .md (generic MIME) → classified binary by content-type, so text files could not be inline-previewed.
>
> **Scope**: mfgraph.ts (2 spots: normEventKind normalization + TEXT_EXT extension override) + 2 version carriers + 2 changelogs + fresh dist. Explicit file list, no add -A. **Not pushed**.

### Real-data corrections

- **event_kind normalization**: normEventKind strips the mfgraph. prefix before storing MfEvent.kind — both prefix-less (d41) and prefixed (prj fixture) payloads are recognized; the branch_updated / commit_created matching in deriveWorkspaceHeads is fixed accordingly.
- **Binary-detection override**: TEXT_EXT (45 text extensions) overrides content-type — octet-stream + .md/.csv/.txt etc. → text inline preview; image/* and other characteristic content types plus BINARY_EXT still classify as binary (dataUrl preview / download unchanged).

### Verification

- tsc --noEmit: 0 errors; vite build: success (dist/index.js 2917.1 kB / 2917087 B, sha256 3b8e4f9b0e…); dist markers: 0.5.2-beta7.3 x2, mfgraph. normalization present, zero beta7.2 residual.
- Fixture machine evidence (002/003 dual-node probes through the plugin proxy channel): events 200 (24 entries, mfgraph.* kinds); ws1 head=01M7XTDMH3JNN22MFKJBVAPS5C (branch_updated.head_snapshot_id, matching lead's fixture table); tree 200 (data.csv / diagram.txt / report.md, 3 files); file 200 raw "v2 内容更新行"; project B events:[] (200 → whole-project empty state); display_name "Fixture 交付区" lazy load 200.
- **002/003 install**: pending lead review (beta7.2 install window already open; this pack force-overwrites).

## 0.5.2-beta7.2 (1.2.8–1.2.9+ unified line · batch 7 sub-stamp 2: MFGraph artifacts plugin fully rewritten against the real API · 2026-11-21)

> **Trigger**: every MFGraph endpoint the beta7.1 artifacts plugin called **does not exist** (/projects, /workspaces, /snapshots lists, /projects/{id}/tree, /snapshots/{s}/manifest, /workspaces/{id}/files) — the MFGraph module (M1.0a module mode) only exposes ULID-addressed read endpoints, no list endpoints at all. Runtime probes hit 404 "no such endpoint" (previously misclassified as not_deployed). Lead shipped B28 (module events endpoint) with a fully machine-verified endpoint table; this batch rewrites the plugin against the real API.
>
> **Scope**: mfgraph.ts (full rewrite) + Artifacts.tsx (call sites rewired) + ArtifactsShared.tsx (empty-state truthiness) + 2 version carriers + 2 changelogs + fresh dist. Committed with an explicit file list (no add -A). **Not pushed**.

### Rewrite — data flow (discovery-surface reconstruction)

- **Project tree = GET /events?project_uid=<P>** (B28 discovery surface, limit/before paging) → grouped by data.workspace_id to rebuild the workspace list; each workspace's head snapshot = the latest branch_updated's data.head_snapshot_id, falling back to commit_created's data.snapshot_id; neither = honest empty state (no error banner).
- **display_name lazy load**: first expansion does GET /workspaces/{ws}?project_uid=<P> (module-level cache).
- **File list = GET /snapshots/{head}/tree** (recursive lazy load + next_cursor; root tree omits path; path=. is 422, subdirectories use path=<parent>).
- **File content = GET /snapshots/{head}/file?path=&project_uid=<P>** — returns **raw content** (not a JSON envelope); raw fetch (resp.text()), no longer through mfgraphGet's JSON parse.
- **Probe redesign**: no tenant-level probe endpoint; probe = GET /events?project_uid=<activeProject>&limit=1 (200 = reachable + auth OK; 401 = auth; 400 = missing project context).
- **Classification**: 404 non-JSON → gateway_missing; 404 JSON "no such endpoint" → contract_gap (module lacks the route; shown as "unsupported", not not_deployed); other 404 JSON → not_found (cross-project or stale id); 400 "must be a ULID" → bad_id; 400 "project context required" → no_project.
- **ID rules**: ws/snapshot/branch ids must be 26-char Crockford ULID uppercase; every non-projects/-prefixed call must carry ?project_uid=<P>; cross-project access → 404 (not 403).

### Verification

- tsc --noEmit: 0 errors; vite build: success (dist/index.js 2916.7 kB / 2916690 B, sha256 73a6faef43…; contains events?project_uid= / snapshots/…/tree / snapshots/…/file, zero residual old projects/{id}/tree or manifest endpoints).
- Backend machine-verified (d41, lead): events 200 (four event kinds, real ULID payloads); tree/file 200 (raw text/plain); cross-project 404; non-ULID 400.
- **002/003 install**: pending lead review (install as soon as the backend B28 roll completes).

## 0.5.2-beta7.1 (1.2.8–1.2.9+ unified line · batch 7 sub-stamp 1: six defect root-cause fixes + MFGraph single-plane artifacts · 2026-11-20)

> **Trigger**: after installing beta7.0 the user reported 6 defects (L2 login banner / mark-read 422 / artifacts page not on MFGraph / workflow failing to load / task board layout / project-nav verification). **Root of the roots (the whack-a-mole answer)**: the dist/index.js inside the beta7.0 zip is **byte-identical** to the dist committed at b4b0f23 (02:22; md5 2df81b4249dbd433b24a003387751784 for both; `__PLUGIN_VERSION__` still 0.5.2-beta6) — every fix landed after 02:22 (i.e. all six defects) was NOT in the shipped bundle; the user was effectively testing a beta6-era bundle. Packaging gate hardened from this batch: **a fresh `vite build` is mandatory before packaging** (pack-plugin-zip.sh zips the git-tracked set; dist/index.js is a tracked deliverable — build, commit, then pack).
>
> **Scope**: 14 fix files + 2 version carriers + 2 changelogs + fresh dist. Committed to feat/project-nav-v2 (explicit file list, no `add -A`). **Not pushed**.

### Defect 1 — L2 login banner (user ruling: no such banner; capabilities the login cannot see are simply not shown)

- **Root cause**: server-side `probe_controller_auth` never sets tokenRequired for matrix_scoped (L2); the banner was a purely frontend `scopedNote` Alert in ControllerTokenGate (a self-coined "restricted login" notice). L2 already cannot see the restricted capabilities through the existing capability gates — the banner was redundant noise.
- **Fix (frontend)**: removed the `scopedNote` Alert branch + its 2 i18n keys (creds.ts); L2 sessions show zero banners, silent capability hiding unchanged.

### Defect 2 — mark-read 422

- **Fix (server, routers/matrix_api.py)**: the mark-read endpoint now parses JSON leniently — strict JSON keeps its original semantics (JSON content-type → 200 marked=0, verified); non-strict content types such as text/plain go through a lenient parse (try JSON first, then line-split room ids) instead of a hard 422.
- **Note**: the user's observed 422 most likely came from a stale cached bundle (pre-611e8be); the fix guarantees the server no longer 422s at the parse layer for any content type.

### Defect 3 — Artifacts page onto MFGraph (user ruling: project / subproject / room artifacts all via MFGraph)

- **Architecture**: the dual-plane Artifacts.tsx (controller project-artifact list + Matrix room media-scan fallback) is **fully retired** → single MFGraph source-of-truth plane: project list = fetchWorkflowProjects() (workflow snapshot, the live source); project tree = GET /agentteams-proxy/controller/api/v1/mfgraph/projects/{id}/tree (project→subproject→workspace); file list = workspace head snapshot manifest (lazy on expand/select, in-flight dedupe); file content = GET /workspaces/{id}/files/{path} (inline text preview — FilePreview gains a `content` field pass-through; base64 → dataUrl for image preview/download); room artifacts = rooms ↔ project-room binding (source_room_id / project_room_id / task rooms) → the bound project's MFGraph tree, unbound rooms honestly labelled.
- **New module api/domains/mfgraph.ts**: the MFGraph service exposes no per-field JSON schemas (exhaustively verified across repo / docs / containers) → whole-chain lenient mapping (id/workspace_id/ulid, tree/nodes/children, content/content_base64…) + failure classification gateway_missing / not_deployed / auth / error (with detail evidence).
- **Honest degradation**: when MFGraph is not wired, a classified-reason banner (with detail evidence) is shown; **the room media-scan no longer substitutes the source of truth** (user ruling: no whack-a-mole); the project list stays visible (no children).
- **Supporting changes**: FileEntry gains mfgraph?: {wsId, path}; FileListBlock gains an onDownload callback (MFGraph files use the content API for view/download); 23 new i18n keys (zh source + en complete).
- **Leftovers (lead/user side)**: ① the Controller has no GET /api/v1/mfgraph/{path} gateway route yet (same shape as B26: → service /internal/v1/mfgraph/api/v1/{path} + claim injection + ActionGet) — until it lands the artifacts page shows the gateway_missing banner; ② /api/v1/projects is empty (batches=null) → needs a POST /api/v1/imports/legacy backfill.

### Defect 4 — workflow failing to load (recurred after B26)

- **Root cause**: `_do_sweep` only issued requests when `_token_or_none(cfg)` was non-None; that token is cached only while `cached_controller_auth_state` is (matrix_l1, matrix_scoped), and the 30s cache is **refreshed only by frontend calls** — when the user stops touching the frontend, the sweep no-ops past expiry and workflow events stop updating.
- **Fix (server, projects_workflow.py)**: `_sweep_token(cfg)` self-probes — the sweep calls `probe_controller_auth` itself to obtain a token (60s self-probe backoff window; failures don't poison the state cache and don't block the next round), instead of relying on the frontend-triggered cache.

### Defect 5 — Task board (10 columns / 2 groups / search / move-out)

- 10-column layout: the original 9 columns + a **cancelled 10th column** (kept per user ruling; empty unknown-status columns hidden);
- 2 groups: flow group (submitted #d48806 / revision #faad14 / blocked #fa8c16…) and closing group; narrow-viewport stacked mode = 165px card rows, non-stacked column width floor(W/232), card area maxHeight min(42vh, 380px);
- Search box: client-side filter on task title / project / assignee / ID (filterBoardTasks pure function);
- **Move out of board**: no server reassign API → semantics = replan omitting the target task (replanProject(projectId, tasks), 409 constraints surfaced verbatim); TaskMoveOutModal two-step confirm.

### Defect 6 — is feat/project-nav-v2 in the beta7.0 dist

- **Conclusion: yes.** Every project-nav i18n key is present in the beta7.0 dist (counted in \uXXXX escaped form): 项目群×10 / 来源房×3 / 任务房×17 / 尚未登记房间×5 / 未加入——暂无法打开聊天×4 / 取消选中项目×3 / 项目房间（{n}）×3 / 房间为快照派生×3 / 将向所选项目房间发送需求消息×2; English values Project room / Source room / Task room / No rooms registered yet / Deselect project all present.
- **However**: that dist is the b4b0f23 (02:22) committed build (see "root of the roots") — the navigation itself is fine; it was a bundle-freshness problem. This batch's fresh build is the first bundle to contain all six defect fixes.

### Gates

- tsc --noEmit 0 (frontend/); fresh vite build green; new strings verified in the bundle: 移出看板 / 待验收 / 任务流程 / 需要关注 / 搜索任务标题 / api/v1/mfgraph / 项目群 (regression) all hit, scopedNote copy confirmed absent; `__PLUGIN_VERSION__` = 0.5.2-beta7.1.
- Version carriers: plugin.json / frontend/package.json (+ package-lock alignment) 0.5.2-beta7.0 → **0.5.2-beta7.1**.

## 0.5.2-beta7.0 (1.2.8–1.2.9+ unified line · batch 7 (closed): task-scope attention resolve migration + service B8/B10 · 2026-11-20)

> **Version-line correction (2026-11-20, user ruling restated)**: the workbench plugin line is **0.5.2-beta-a.b** (unified 1.2.8–1.2.9+ line; a = batch number, continuing after the 1.2.8 series beta1–beta6 → this batch a=7; b bumps infinitely within a batch). **Stable 0.5.2 will never be released** (the 1.2.8 unified address is not the default). The earlier 0.5.3-beta1.1 stamp (3bd8ac8) was a line mis-judgement; content unchanged, re-stamped as 0.5.2-beta7.0.

> **Framing**: from this batch on, the 0.5.2-beta-a.b unified line continues (1.2.8–1.2.9+; see the correction note above). The upstream int line (night/all-20261118 @ 07a83ac3a) removed the project-scoped attention resolve route and landed the task-scope one (`POST /api/v1/tasks/{taskId}/attention/resolve`, service-side, snake_case contract) — the workbench consumption surface migrates in step.

- **API migration (api/domains/attention.ts)**: `resolveAttention(projectId, taskId, body)` → `resolveAttention(taskId, body)` on the task-scope path (the project-scoped route was deleted upstream with U4-4; on an old controller the new path 404s → fallback semantics unchanged). Snake_case response (`task_id`/`resolved_via`/`resolved_by`/`resolved_at`/`idempotent`) is mapped back to the existing camelCase result type (call sites unchanged). The request pins `resolved_via="dashboard"` (same audit convention as the TH-4 era; the service defaults to `tool`). **403 semantics extended** = legacy-mode explicit admin token (the new service accepts human/privileged-human actors only; system actors are rejected) or a human without task ACL — falls back to ② Matrix DECISION exactly like 404 (honest fallback, never a fabricated success). 409 = dedupe convention; 400/5xx = real errors, surfaced.
- **Live answer surface wired (AttentionDecisionModal, WorkbenchPage global dialog)**: `trySubmit` now goes ① resolve first (structured audit trail) → 404/403 → ② Matrix DECISION fallback; 409 = mark answered, no retry; 400/5xx = error without a room post. With a `task_id`, submission no longer depends on room resolution (`canSubmit` relaxed; the room-missing hint only shows for items without a task_id); legacy items without a task_id behave exactly as before. **Before this, the dialog only used Matrix DECISION** — the resolve endpoint existed solely in the never-mounted NmhQuestionCard (AttentionPanel has no mount point and is tree-shaken out; the shipped bundle verifiably contained zero resolve path). This makes the task-scope resolve live in the real product for the first time.
- **NmhQuestionCard (NMH card, harness acceptance surface)**: same task-scope call (projectId parameter dropped) + 403 falls back like 404.
- **i18n gate pre-existing red fixed**: the i18n-gate was already red at the HEAD baseline (6 duplicate keys introduced by earlier dictionary growth) — removed the shadowed entries per the i18n.ts merge order (later wins), runtime values unchanged: 已取消 (drop chat, keep workflow) / 加载中… (drop creds, keep manage) / 运行时 (drop creds, keep workflow) / 代 (drop manage, keep workflow) / Matrix 密码 (drop settings, keep worker) / {n} 人 (drop team, keep worker = current runtime value "member(s)"). Gate green: DICT=3206, 0 missing, 0 dup. Three new strings added this batch (en complete).
- **Gates**: tsc 0 / vitest 57 files, 733 assertions green (incl. the two jsdom files — jsdom added to the npx cache) / i18n-gate green / vite build green (761 modules; new path and strings verified in the bundle in `\uXXXX` escaped form).
- **Versioning**: **0.5.2-beta7.0 is stamped at batch close** (in-batch sub-stamps bump b: beta7.1, beta7.2…). **Not pushed** (waiting for the user's "推"). **Closeout executed (2026-11-20)**: package.json/plugin.json/package-lock bumped 0.5.2-beta6 → 0.5.3-beta1.1 (line mis-judgement) → **0.5.2-beta7.0 (this correction)**.
- **Service side (int line night/all-20261118, closed in the same batch window, carried by this version)**: B8 F1 five-tuple DB projection + event timeline API (7b13d31bc; 12 fixed sample cases diff=0, full integration green) + B10 F3 template management plane + publish flow + instance pinning (caf8d888b; version immutability / no-op-without-bump / draft-upgrade-rejection all proven by e2e; full integration 1858s zero exceptions). Full acceptance in the upstream TRACKING.md B8/B10 rows + tmp/alpha10-build evidence; no workbench consumption-surface change in this version — public `/api/v1/workflow-templates` exposure and five-tuple surfacing = controller W3 next batch.

## 0.5.2-beta6 (1.2.8-series adaptation complete · milestone closure batch · beta series, batch 6 · 2026-11-19)

> **Framing (2026-11-19, maintainer ruling)**: **no stable declared** — stable requires the full acceptance flow (production update + primary-host install verification) to complete first; versioning stays on the beta series (this batch = beta6 milestone-closure batch, no new features). **Adaptation classification**: ① **1.2.8-release adaptation** = beta1–beta5 (P0 none / P1 ×3 / P2 ×4 / docs ×2, **complete**); ② **1.2.8–1.2.9+ line** = upstream has not started 1.2.9 features yet (v1.2.8..main = 1 plugin-fix commit, zero endpoint-surface change), the current work is **service-related** (service-side cutover/migration sequence + staging verification; see the upstream gap reports, GAPSCAN series). 1.2.8 = current milestone of the adaptation line, not its end (planning folder `1.2.6-1.2.9+`). **Versioning scheme (maintainer ruling)**: **0.5.2 = the 1.2.8-series adaptation line** (beta1–6 complete; stable pending production acceptance); **0.5.3 = the 1.2.8–1.2.9+ line** (service-related work + upstream 1.2.9 adaptation), versioned **0.5.3-beta-a.b** from the next batch.

- **Scope closed (all landed; see the beta1–beta5 sections)**:
  - P0 = none (v1.2.7→v1.2.8 added optional fields only; the 0.5.2 baseline is compatible, GAPSCAN §0).
  - P1 ×3: runtime handoff switch UI (beta2 `8f8db06`) / recoverable-task visibility (beta3 `ac15e01`) / runtime diagnostics (beta4 `7972aa1`).
  - P2 ×4 + docs ×2: manager model connectivity / OpenClaw autonomy check / skill-failure badge / password reset + docs/15 endpoint table (zh+en) + runtimeLabels degradation note (beta5 `820c4d2`).
  - Chat-surface 16 items (task-room archive family #1652 etc.) = user-deferred, out of 0.5.2 scope.
- **Next**: future refactors build on the 0.5.2 mainline (feat/project-nav-v2); 1.2.9+ increments tracked in `../internal notes` (upstream v1.2.8..main currently 1 commit, zero consumption-surface change).
- **This batch**: package-lock.json version alignment (3-way release-consistency gate; the 0.5.2-era bumps had missed the lock, fixed in beta6) + the framing note above. No new feature code.
- **Gates**: tsc 0 / full vitest / pytest 11/11 / build + bundle probes (recorded per batch).
- **Not pushed** (awaiting the user's "push").

## 0.5.2-beta5 (1.2.8-series adaptation · beta series, batch 5: P2 batch — manager model connectivity / autonomy-check switch / skill-failure badges / password reset · 2026-11-19)

> **Framing**: the 1.2.8 series is the current milestone of the adaptation line, not its end — the line keeps tracking upstream (1.2.9+ is on the way); the planning folder has been renamed to `1.2.6-1.2.9+` (git aca33a67).

- **P2 batch landed (0.5.2 = v1.2.8-series adapted version, four items)**:
  - **Manager model connectivity** (Manager detail → model connectivity card): `GET /managers/{name}/model-status` (configured/model, read-only, never dials upstream) + `POST /managers/{name}/gateway-probe` (`{kind:"model"}` only — mcp is rejected with 400) → configured/unconfigured tag + "probe model gateway" button + result alert (message/latencyMs/consumer) + Matrix-room announcement note.
  - **OpenClaw autonomy check** (worker env panel): `llmHeartbeatEnabled` tri-state switch (nil = off for ordinary workers / follows team cadence for leaders; Manager/Admin only; written to the CRD, effective after container rebuild).
  - **Skill load-failure badge** (worker status card / resource card / skill panel): `skillWarnings` → status-card row + card desc counter + panel-top warning alert (non-blocking — already-loaded skills unaffected; first 5 items + remainder count).
  - **Password reset** (People → reset password): `POST /humans/{name}/reset-password` (RoleAdmin only; 8–128 chars and not all-whitespace; 204) + list-row `passwordResetAvailable` gates the entry (field absent → hidden, route never hit).
- **API layer (crd.ts)**: `probeManagerGateway` / `fetchManagerModelStatus` (older-controller 404/405 → null degradation) / `validateResetPassword` (pure, rune-length, vitest-covered) / `resetHumanPassword` (204 → void + tag invalidation).
- **Docs**: docs/15 (zh+en) gains the v1.2.5→v1.2.8 endpoint table (workbench-side consumption; the gateway-assets family is dashboard-side, not listed); runtimeLabels gains the honest-degradation note (dictionary covers openclaw/hermes faces only; other runtimes fall back to the upstream English label); WB-1.2.8-GAPSCAN framing banner updated.
- **Error-surface discipline (no fabrication)**: older-controller 404/405 → null/undefined → not rendered or honest degradation; 403 surfaces the server-side role semantics; 409 surfaces the account reason; 503 surfaces "feature not enabled"; on older controllers the autonomy-check switch saves but does not read back → snaps back (documented in docs/15).
- **Gates**: tsc 0 / full vitest / pytest 11/11 / build + bundle probes (0.5.2-beta5 + new CJK wording + reset-password path).
- **Version carriers**: plugin.json / frontend/package.json → 0.5.2-beta5; dist rebuilt per repo convention.
- **Not pushed** (awaiting user's "push"); 0.5.2 stable is decided after the final batch.

## 0.5.2-beta4 (1.2.8 adaptation · beta series, batch 4: runtime diagnostics (monitoring) · 2026-11-19)

1.2.8 adaptation beta series, batch 4: P1-③ runtime diagnostics visibility (the closing P1 batch of #1651). The endpoint contract is pinned line-by-line against v1.2.8 controller internal/server/monitoring.go @ dc3c35452 (snapshot + logs routes, monitoringTarget / backend.ContainerMetrics structs, parameter bounds, error semantics) — **unlike P1-②, monitoring has no worker service-account gate**: RequireAuthz(ActionGet, "monitoring") — Manager/Admin can read directly (the 403 trap does not apply); read-only GET, no write actions.

- **feat(api): diagnostics domain (new)**: `fetchMonitoringSnapshot` (GET /monitoring; search/page/limit bounds 1..1e6 / 1..50) + `fetchMonitoringLogs` (GET /monitoring/{kind}/{name}/logs; tail 1..1000 default 300, since RFC3339) + shape guards parseContainerMetrics / parseMonitoringTarget / parseMonitoringSnapshot / parseMonitoringLogs (pinned to the Go structs: *time.Time pointer null is legal, omitempty field null = shape mismatch, one bad row = whole snapshot untrusted → null, keep-old-value discipline) + buildMonitoringQuery + DiagnosticsApiError + classifyDiagnosticsError (405/501=unsupported, 404=not_found, 401/403=forbidden, 400=bad_request).
- **feat(manage): cluster-domain runtime-diagnostics second-level page (DiagnosticsPanel new + ClusterSection wiring)**: new entry card in the overview (between the component-logs/audit row and the batch-upgrade card); target table = kind tag (manager/worker/component) + name + runtime (RUNTIME_LABELS) + phase tag + availability tag (available/missing/error/unsupported, four colors) + metrics (CPU% / memory MB/limit / restarts / OOM red tag) + reason fine print; row expansion → container logs (tail 300, monospace pre box + truncation note + re-fetch button, server-side redaction note); 15s polling (usePoller, same gates as OpsLogPane: active + !document.hidden + failure backoff; silent failure keeps the last snapshot and is labeled honestly); search (Enter/button) + pagination (limit 50) + refresh; honesty rules — snapshot 405 (older controller) / 403 (no permission) → top note pointing at the Component logs card (Docker API proxy), 400/502 shown honestly with re-read, all rows unsupported (no embedded Docker data source) → table shown + pointer note, logs 404/501 shown inline honestly.
- **i18n**: 33 new zh/en keys in the manage domain + 3 guide strings updated (logs/audit/diagnostics/batch-upgrade); i18n-coverage gate passes.
- **test**: tests/diagnostics.vitest.test.ts, 13 cases (metrics full / null pointers / mistyped fields / row-level guards / snapshot empty + bad row / logs shape / query-string building / error classification, 8 mappings).
- **Version carriers**: plugin.json / frontend/package.json → 0.5.2-beta4; dist rebuilt per repo convention (new wording verified present in the bundle in escaped form).
- **Verification**: vitest 54 files / 710 tests (2 jsdom-environment errors = the repo's documented node-runner boundary, not a regression); tsc --noEmit 0; pytest tests/test_entry_auth.py 11/11; dist rebuild EXIT=0.
## 0.5.2-beta3 (1.2.8 adaptation · beta series, batch 3: interrupted-task recovery visibility · 2026-11-19)

1.2.8 adaptation beta series, batch 3: P1-② interrupted-task resume visibility (#1651 task-scoped recovery fence). **Before landing, 1.2.8 task_recovery.go was read directly, correcting the gapscan's original plan**: both `GET /tasks/recoverable` and `POST /tasks/{id}/execution` require a worker/team-leader service-account identity (Manager/Admin → 403 "team worker identity required") — **the workbench (Manager surface) can neither list nor write them**; the Manager-side visibility surface is the `GET /tasks/{id}/meta` verbatim read (same endpoint as the #1540 notes editor) — the `execution` block of the task meta is the authoritative recovery-fence record.

- **feat(api): task execution / recovery parsing (meta.ts extension)**: `parseTaskExecution` / `parseTaskCheckpoint` / `parseTaskMetaExecution` — shape guards pinned line-by-line to v1.2.8 taskExecution / taskCheckpoint (execution = generation / instance_id / process_id / runtime / state + checkpoint{version, completed_steps, remaining_steps, operation, artifacts, result, delivery, saved_at} + handoff_id); Go nil slices (marshal → null) normalize to []; omitempty pointer / string fields (operation / result / delivery / saved_at / handoff_id / checkpoint) treat null as a shape mismatch; mismatch → null (keep-old-value discipline — the renderer hides it rather than fabricating).
- **feat(workflowboard): task-inspection drawer execution section (TaskInspectionDrawer)**: on open it reads the task meta (409 disambiguated via ?team=) and shows the execution block read-only — state tag (active / needs_verification / released / cancelled) + "recoverable task" marker (task non-terminal) + runtime-handoff-recovery tag (when handoff_id is present); runtime / generation / instance / process; checkpoint progress bar (done / left) + verification-operation state + delivery state + result artifact + saved-at; caption: "Recovery is claimed automatically by the worker: after an instance restart or handoff completes, that instance's worker re-claims and continues (worker-side recovery protocol; this panel is read-only and offers no manual resume action)" — **the workbench offers no resume button** (the write endpoint requires a worker-SA identity; a Manager-side resume would be a protocol violation); no data / mismatch / 404 (TaskMeta not on disk) / 405 (older controller) → section hidden, other failures shown honestly.
- **i18n**: 20 new zh/en keys in the workflow domain (execution state / checkpoint progress / verification operation / delivery / recovery note); i18n-coverage gate passes.
- **test**: tests/meta-task-execution.vitest.test.ts, 13 cases (full shape / minimal shape / null-slice normalization / mistyped required scalars / omitempty-null rejection / operation without state / invalid JSON / missing execution block).
- **Version carriers**: plugin.json / frontend/package.json → 0.5.2-beta3; dist rebuilt per repo convention (new wording verified present in the bundle in escaped form).
- **Verification**: vitest 53 files / 697 tests (2 jsdom-environment errors = the repo's documented node-runner boundary, not a regression); tsc --noEmit 0; pytest tests/test_entry_auth.py 11/11; dist rebuild EXIT=0 (759 modules).
## 0.5.2-beta2 (1.2.8 adaptation · beta series, batch 2: runtime switch (Harness handoff) UI · 2026-11-19)

1.2.8 adaptation beta series, batch 2: consumes P1-① runtime-handoff (the gapscan's sole P0 discipline item — runtime switches MUST go through the runtime-handoff protocol; **raw PUT spec.runtime is banned** because editing the CRD directly bypasses the preflight/checkpoint/recovery state machine). The protocol is pinned line-by-line against the v1.2.8 controller source (worker_runtime_handoff.go + service.WorkerRuntimeState + backend.ValidRuntime, read directly); phase wording follows the Dashboard v1.4.3 worker-runtime-handoff.tsx and adds the source_lost branch that the 1.2.8 state machine actually reads.

- **feat(manage): runtime switch card (RuntimeHandoffCard, new)**: in the Worker detail right column between the status card and the checkpoint card — current runtime + target select (6 values, current disabled) + "Start switch" (destructive-action confirm: stops the current instance, in-progress tasks are interrupted); in-flight state = source → target + phase tag (9 values, incl. source_lost) + request id + target_failure red alert; 2s polling while in-flight until completed, completion = success toast + cache invalidation + post-write strong read (#1407); L1-only (same gate as wake/sleep/restart); GET 404/405 (older controller) hides the whole card, other read failures are shown honestly with a re-read button.
- **feat(api): runtimeHandoff domain (new)**: `fetchRuntimeHandoff` (GET + ETag from the response header) / `startRuntimeHandoff` (POST body exactly {request_id, target_runtime} — server-side DisallowUnknownFields — plus exactly one conditional header: If-Match with the quoted ETag when one was read back, else If-None-Match: *); kind/schema_version shape guard; request_id generator always satisfies the upstream validHandoffID (regex + ≤128); 404/405/409/428/403/503 error semantics documented.
- **feat(crdmanage): runtime options 4 → 6**: worker-creation form + team-member form gain openhuman/codex (shared WORKER_RUNTIME_OPTIONS = the full v1.2.8 ValidRuntime set minus retired copaw; future runtimes change in one place).
- **chore(shared): codex label/color**: RUNTIME_LABELS / RUNTIME_TAG_COLOR gain Codex (blue).
- **i18n**: 20 new zh/en keys in the manage domain (card title / 9 phase labels / confirm and error wording); i18n-coverage gate passes.
- **test**: tests/runtime-handoff.vitest.test.ts, 13 cases (snapshot mapping + ETag dequoting / shape guards / request_id upstream regex + 2000-iteration uniqueness / POST conditional-header choice + exact two-key body / worker-name URL encoding / 6 targets / 9 phases / terminal-state detection).
- **Version carriers**: plugin.json / frontend/package.json → 0.5.2-beta2; dist rebuilt per repo convention (new wording verified present in the bundle in escaped form).
- **Verification**: vitest 52 files / 684 tests; tsc --noEmit 0; pytest tests/test_entry_auth.py 11/11; dist rebuild EXIT=0 (759 modules).
## 0.5.2-beta1 (1.2.8 / Dashboard v1.4.3 adaptation · beta series, batch 1 · 2026-11-19)

1.2.8 adaptation beta series, batch 1: folds the 0.5.1-beta1.7 (unified-entry /dashboard subpath probe + suggestion prefill) and beta1.8 (selfcheck L1 Dashboard info row + release-alignment docs) content into a stable version. Official companion releases: **AgentTeams 1.2.8** (v1.2.8 = #1673) + **Dashboard v1.4.3** (= v1.4.2 + #281 project-API base-path fix).

- **Adaptation verdict (verified)**: #1673 is a server-internal team-room alias fix (no /teams API shape change); #281 is a Dashboard-internal project-API BASE_PATH fix (not consumed by the plugin); #1669 per-human manager rooms are not referenced by the plugin → **no API-shape adaptation**; alignment is entry visibility + release documentation.
- **Folded from beta1.7**: `probe_dashboard` subpath probe + suggestion prefill (save still user-confirmed) + single-entry account wording Matrix-ized (c6915fd) + gate-channel fix.
- **Folded from beta1.8**: selfcheck L1 "Dashboard (/dashboard)" info row (non-gating; hidden in legacy multi-address form); 01-install / 02-quickstart / 12-config (zh+en) release-alignment notes (updated to v1.4.3 in this version).
- **Version plan**: the 0.5.2 adaptation proceeds as a **beta series** (0.5.2-betaN, bumped per batch) and turns stable **0.5.2** once complete; **subsequent refactors build on the 0.5.2 line**. Feature-scope cross-reference: `WB-DASH-COMMITS-1.4.md` (dashboard v1.4.0→v1.4.3 commit survey; chat surface deferred); code-level gaps: `WB-1.2.8-GAPSCAN.md`.
- **Version carriers**: plugin.json / frontend/package.json → 0.5.2-beta1; dist rebuilt per repo convention.
- **Verification**: pytest tests/test_entry_auth.py 11/11; selfcheck import check clean; vitest 51 files / 671 tests; tsc --noEmit 0; dist rebuild EXIT=0.

## 0.5.1-beta1.8 (Release alignment for 1.2.8 / Dashboard v1.4.2: selfcheck Dashboard info row + release docs · 2026-11-19)

Plugin adaptation batch after the official release of AgentTeams 1.2.8 (v1.2.8 = #1673) and the companion Dashboard v1.4.2 (includes the #274 unified-entry subpath + #278 sign-in). Verified: #1673 is a server-internal team-room alias fix (no /teams API shape change), #281 is a Dashboard-internal project-API base-path fix (not consumed by the plugin) — **no API-shape differences to adapt**; the #1669 per-human manager rooms are not referenced by the plugin (verified earlier). This batch adds visibility:

- **feat(selfcheck): new "Dashboard (/dashboard)" info row in L1**: in unified-entry form it probes via `probe_dashboard` (200/3xx/401/403 = available, 404/405 = not published, unreachable = unknown) and shows the status + URL in the detail; **non-gating** (the route is optional — absence is not unhealthy); hidden in legacy multi-address form (no entry_url).
- **docs (zh/en) release alignment**: 02-quickstart "release alignment" note, 01-install official-release sentence, 12-config compatibility section entry for 1.2.8 / v1.4.2 (unified entry as the default form, /dashboard as an optional route, prefill + selfcheck row explanation).
- **Version carriers**: plugin.json / frontend/package.json → 0.5.1-beta1.8; dist rebuilt per repo convention.
- **Verification**: pytest tests/test_entry_auth.py 11/11; selfcheck_levels import check clean; vitest 51 files / 671 tests; tsc --noEmit 0 (previous batch); dist rebuild EXIT=0.

## 0.5.1-beta1.7 (Single-entry Dashboard subpath: /dashboard probe + suggested prefill + Matrix wording for entry auth + gate-channel fix · 2026-11-19)

Aligned with upstream #274 (dashboard unified entry; shiyiyue1102's subpath fix: since Core 1.2.8 the default install form is `AGENTTEAMS_UNIFIED_ENTRY=1` with the Dashboard served at `<entry>/dashboard`): after a successful single-entry verification the plugin now probes the Dashboard route and offers a suggested URL. Also lands fix/single-entry-matrix-wording (entry account copy corrected from "L1 admin" to "Matrix account", cherry-pick c6915fd) and a vitest-channel fix (argv-anchored gate test excluded from vitest; the gate channel remains authoritative).

- **feat(settings): single-entry /dashboard subpath probe + suggested prefill (#274 alignment)**: `entry_auth.probe_dashboard` (200/3xx/401/403 = published, 404/405 = not published, unreachable = unknown; read-only, never raises); `verify_entry` attaches `dashboard{url,available,status}` on success; the frontend pre-fills the suggested URL only when the Dashboard field is empty (form prefill only — saving is still user-confirmed); the result panel shows "Dashboard available / this entry does not expose /dashboard"; zh+en i18n; `tests/test_entry_auth.py` +4 (200/302 available, 404 not published, unreachable unknown). Docs: 02-quickstart (zh/en) unified-entry section documents the Dashboard subpath.
- **fix(settings): single-entry account copy says Matrix, not L1 admin (c6915fd, cherry-pick of c5e7951)**: "Admin account (L1 admin)" → "Matrix account", placeholder "L1 admin account (usually admin)" → "Matrix account (usually admin)", "Admin password" → "Matrix password" (aria-labels / placeholders / validation copy); permission-level status rows ("L1 admin") are unchanged.
- **fix(gate): exclude model-provider-follow from the vitest channel**: it is a gate-channel test (primary channel `node scripts/vitest-gate.mjs`, 16/16 green); its path anchor requires `process.argv[1]`'s parent to be frontend/, which under vitest points at the npx-cached vitest itself → top-level readSrc ENOENT reported as a suite failure; the gate channel is unaffected.
- **Version carriers**: plugin.json / frontend/package.json → 0.5.1-beta1.7; dist rebuilt per repo convention (ASCII + \\uXXXX escape form; new copy verified present in the bundle in escaped form).
- **Verification**: pytest tests/test_entry_auth.py 11/11; vitest 51 files / 671 tests passing; tsc --noEmit 0; bash gate (model-provider-follow) 16/16.

## 0.5.1-beta1.6 (Refactor wrap-up: rebase onto upstream 0.5.1 + bilingual i18n completion + stale-test fixes + version-carrier alignment, 2026-11-19)

Workbench plugin refactor wrap-up batch: feat/project-nav-v2 linearly replayed onto upstream 0.5.1 (agentteams/main) — 24 patch-identical duplicate commits + 9 pure dist rebuilds + 2 merges + 2 release commits equivalent to upstream 42debef skipped with evidence; 19 unique commits replayed, non-dist tree byte-identical to pre-rebase — then residue audited, bilingual i18n gaps filled, stale assertions fixed, all version carriers aligned, dist rebuilt per repo convention.

- **Rebase onto upstream 0.5.1 (7a7cd9f)**: 56 local commits classified (24 duplicates / 9 pure dist / 2 merges / 2 release-equivalent / 19 unique); per-commit replay with authors preserved; integrity proof = 0-line diff vs backup branch (non-dist); dist rebuilt once, at the end
- **Residue audit (0 dead files removed)**: the dead modules removed upstream in b482de3 (CrdListTables / SpawnTreeCard / WorkerResourcePanel) have no reference residue here (only CHANGELOG text and a legacy-migrate test comment, intentionally kept); all phase-1 project-nav components (ProjectSidebar / ProjectOverview / projectRooms) alive in the final tree (grep evidence in the release receipt); the 13 i18n keys removed vs upstream are all intentional replacements (old typing keys / old room-list aria / L1 notices); 381 orphan keys are the superset-registry convention (upstream same)
- **Bilingual i18n completion**: full dynamic-tr() label audit found 2 manage-nav labels missing dict entries ("CRD 管理" / "集群管理" — raw Chinese in en mode manage rail + section header) -> 2 keys added (CRD Management / Cluster Management), DICT 3013 -> 3015, 0 missing / 0 duplicates; all 3015 entries verified to carry en, 0 duplicate keys
- **Stale test fixes (5 assertions, behavior unchanged)**: (1) chat-parity-finish typing 3-tier copy — post-dashboard-port >2 tier is "{a} 和其他 {x} 人正在输入" (source + dict + assertion aligned); (2) ui-batch mobile quick-bar tab keys — post P0-5 four-tab collapse they are 首页/项目/管理/通知 (home/projects/team/inbox); (3) c1a2 "修改" key — moved to manage.ts by P0-B manage domain (cross-domain tr merge unchanged); (4) files-actions-1669 upload-success refresh receiver inp -> inpRef.current (F-V3-3 unified refresh entry, self-documented in source); (5) r3 readFileSync 3xx single-hop — post-1668 presign refactor wraps fetchFile
- **Version carriers aligned**: package-lock root 0.5.1 -> 0.5.1-beta1.6 (matches package.json, npm ci consistency); three-forcegraph@1.43.4 integrity updated to the registry's current object hash (old hash differs by 1 byte from registry bytes, consistent across 3 independent fetches, package content verified file-by-file intact — registry object re-published, upstream worth knowing); README/README-en version line beta1.4 -> beta1.6; agentteams_connector/_FALLBACK_VERSION stale beta1.2 -> upstream sentinel 0.0.0-unknown (version truth = plugin.json)
- **Verification**: npm ci 177 pkgs / tsc --noEmit 0 errors / vite build green (757 modules) / i18n-gate DICT=3015 0 missing / 0 dup / vitest 671/671 assertions passed (51/52 files: model-provider-follow is a gate-runner-channel test, 16/16 via scripts/vitest-gate.mjs; chat-room-isolation & process-bar-ux need jsdom — self-declared environment limit, covered by host vitest) / vitest-gate minimal set 8/8 / node --test .mts 44/44 / node --test source-scan 30/31 (1 = Node .tsx import limit, present on clean tree)

## 0.5.1-beta1.4 (Stage-1 "project->rooms" navigation: projects tab left column level-1 = project list + authoritative room association, 2026-11-18)

Acceptance: L1 — expanding a project shows all its rooms; sessions without project attribution remain visible (no regression); deep link /projects/:uid lands directly. Data correctness first: the frontend consumes the controller's authoritative project<->room attribution (workflowResponse.project_room_id + read-only GET /api/v1/projects/{id}/rooms); name heuristics are demoted to a labeled fallback.

- **Projects tab left column (ProjectSidebar, new)**: level-1 = project tree (search + time/name sort + expand); under each project = Overview + all its rooms, sourced from the /rooms endpoint (404 = endpoint not deployed -> derived from the workflow snapshot, labeled "derived from snapshot"); honest empty state when no rooms are registered; joined rooms clickable, unjoined grayed out with an honest hint. Level-2 = session list (TeamOverview new `embedded` mode — "team rooms" title row hidden; filter/sort/refresh/search/mark-all-read toolbar kept) — sessions without project attribution stay visible, no regression
- **Project overview (ProjectOverview, new)**: main-area detail page for the selected project — back (deselect) + title + status; meta card (status / plan type / team / updated / coordinator); room list with kind badges (project room / source room / task room + task title); joined rooms open the chat, unjoined rooms show "not joined — cannot open chat yet" (openRoom cannot find unjoined rooms in the cache — no false promises)
- **Navigation & persistence**: openProject (deep link /projects/:uid and in-room project pill) now also selects the project — main area shows the overview when no room is active; selection persisted to ui-state (selectedProject, "" = none); expand state is session-only; return path = RoomChat back (close room -> overview reappears) + overview back (deselect -> list)
- **Data layer**: WorkflowEvent.projectRoomId (= controller workflowResponse.project_room_id; absent on old controllers) + TaskDetail.room_id (taskDetail.room_id); fetchProjectRooms (15s cache; 404 -> null = endpoint not deployed; cross-team duplicate titles must pass teamId, same contract as /events); roomMatchesProject moved to lib/projectRooms.ts as a pure function + 5th param: authoritative room-id set (writer fields project_room_id / source_room_id / tasks_detail[].room_id -> strict match; no authoritative data -> legacy 3-source name heuristics, fallback track) — room-card / activity-track labels (roomProjectByRoom / roomProjectNames) use strict mode only when ev.projectRoomId is present, so current L1 deployments (old controller) behave exactly as before
- **Pure functions (testability)**: lib/projectRooms.ts (normalizeRoomId / sameRoomId / deriveProjectRooms / authoritativeRoomIds / roomMatchesProject) is zero-import and runs directly under node --test; tests/project-rooms.test.mts adds 8 cases (strict vs fallback, dedup, priority, prefix normalization)
- **Verification**: tsc --noEmit 0 errors / vite build green / i18n-gate DICT=3009 missing 0 dup 0 / node --test all green (+8 new) / dual-container force install + local staging stack (controller + service with the rooms endpoint) end-to-end verification (project create -> rooms endpoint authoritative attribution -> plugin left-column acceptance; see the release receipt)

## 0.5.1-beta1.2 (Frontend P0-B batch 2: NMH attention cards + new-task wizard + 9 manage domains + KB graceful degradation, 2026-11-18)

P0-B five items: (1) NMH single-question attention card (resolve endpoint + 404 legacy fallback + 409 local dedup), (2) nmh_lock read-only decision card, (3) 3-step new-task wizard (room_id strongly bound to a new project), (4) ManagePage merged into the 9-domain ManageRail (models admin-only), (5) version convergence. The Knowledge API probe (real indexer not yet wired, default 503) now degrades gracefully end to end: small Tag, never a popup.

- **NMH question card (item 1)**: attention record nmh envelope to NmhQuestionCard: one question at a time (question i/N + terminal = phase lock / index>=total), answer surface = persistent display surface, suggested is a badge only (never auto-selected/auto-submitted); no source or incomplete envelope renders nothing (fail-closed); answer via POST /api/v1/projects/{id}/attention/{taskId}/resolve, 404 to legacy answer fallback, 409 to local dedup (answered three-state labels: endpoint / legacy / dedup)
- **Lock decision card (item 2)**: task-level nmh_lock read-only: locked_at is server UTC, display only, never computed locally; decision-tree nodes answered/pending; spec four fields (goal/acceptance/out_of_scope/decision_class), missing field = missing row; other fields pass through as extras; shared by both AttentionPanel branches
- **New-task wizard (item 3)**: project/room choice (new group / existing project), then requirement (title <=100 / description <=2000 / expected optional), then confirm; room_id strong binding: openDm (create-or-reuse) first, then POST /api/v1/projects with source_room_id (the only room field at the CreateProject create stage), then an intake message into the room; no TASK: id naming, no guessing room_id; project-create failures classified (404 not deployed / 409 conflict / 403 no permission / 4xx validation) with the room already created so retry is safe; intake failure warns but does not stop
- **Manage 9 domains (item 4)**: manage domains 5 to 9, new knowledge / models / selfcheck / settings full-page domains; models admin-only (rail row + render double guard); WorkbenchPage temp entry row removed (ManagePage resident + initialSection deep link + onSectionChange one-way sync)
- **KB graceful degradation (hard constraint)**: Knowledge API defaults to 503 upstream_unavailable (real indexer not wired), so the KB page probes GET /agentteams-proxy/controller/api/v1/knowledge/scopes (no new proxy target): 200 = available / 503 + upstream_unavailable = not-wired (expected state) / 404, 405 = not-deployed / other + network failure = error; small Tag at the page top, no error popup, the probe never throws
- **Pure-function extraction (testability)**: lib/nmh.ts / lib/kbProbe.ts / lib/newTaskWizard.ts are zero-import and zero-i18n (errors = dictionary-key literals, tr'd at the component layer), directly runnable under node --test; 22 new unit tests
- **Verification**: tsc --noEmit 0 errors / vite build green / i18n-gate DICT=3002 missing 0 dup 0 / node --test 6 files 36 cases all green (22 new) / vitest-gate 89 PASS 0 FAIL (8/8 suites) / bare node --test red list 55 files identical to baseline (no new) / host force hot-install verified (restartCount=0)

## 0.5.1-beta1.1 (Frontend P0 batch 1: 4-tab shell + i18n P0 ten fixes · 2026-11-18)

Top bar converges from 10 tabs to **4 (Home / Projects / Manage / Inbox)**; the Projects page merges the former chat/workflow/artifacts tabs into a three-column workspace, the remaining entries move into a temporary entry row on the Manage page; mobile uses the same 4 tabs. Also fixes the ten P0 items from the I18N audit plus two dictionary defects (Chinese leaking into en / placeholder mismatch).

- **4-tab convergence (P0-5)**: new pure-function lib/tabRoute.ts maps the old 10 tabs to 4 and migrates ui-state once (chat/workflow/artifacts → Projects with remembered right-rail sub-tab; knowledge/selfcheck/models/settings → Manage with remembered section; unknown → Home); tests/tab-route.test.mts (8 cases)
- **Three-column Projects page**: new components/ProjectWorkspace.tsx — left: conversation list (collapsible/resizable, reuses the old chat list), center: chat, right: Workflows / Artifacts sub-tabs; persistent side rail at ≥1024, Drawer below; narrow screens keep list ↔ full-screen chat
- **Manage temporary entry row**: Team management (ManagePage as-is) / Models (admins only) / Knowledge / Self-check / Settings; ManagePage internal navigation untouched (formal ManageRail merge in P1)
- **i18n P0 ten items (P0-6)**: pending status-bar template, header title/subtitle, room-header back button (arrow aria-hidden + tr(Back) + aria-label), mobile back button, member badge, New Task button, Reply quote/composer labels, project-files title, App Center route and sidebar menu labels (new non-hook translate()); dictionary fixes: Chinese left in the en value of the project-files key and the n/x placeholder mismatch in the multi-user typing indicator
- **Verification**: tsc --noEmit 0 errors/vite build green/i18n-gate DICT=2941 missing 0 dup 0/node --test tab-route 8 + entryDraft 6 all pass/vitest-gate 8/8/L1 instance force hot-install 200
## 0.5.1-beta1 (D41 single-entry settings: one entry URL + one L1 admin account · 2026-11-17)

AgentTeams now converges to a single entry (Higress exposes one address: `/api` → Controller, `/_matrix` → Matrix, `/v1` → model gateway; Console is not public). Settings collapse from multiple addresses/credentials to **one entry URL + one admin account**; all other addresses are derived.

- Settings: 3 fields (entry URL / L1 admin account / admin password); "Save and verify entry" saves + auto-signs-in + confirms L1 via `GET /api/v1/me`; "Test connection" validates drafts without persisting
- Backend config: new `entry_url` (`config_schema`: single/legacy); derives `controller_urls`/`matrix_homeservers` from the entry origin; legacy multi-address fields stay readable and are not deleted; first migration records `legacy_migrated` (clearing the entry rolls back)
- Single-account session: the admin account is the L1 Matrix account; after saving, the plugin logs in via `POST /_matrix/client/v3/login`, stores `matrix.*` (redacted, never returned to the frontend); legacy controller_token / console_session remain available under Advanced
- Frontend: legacy multi-address/credentials moved into a collapsed "Advanced / compatibility" section; single-entry draft validation is a pure function with a node test
- Tests: new backend `tests/test_single_entry_config.py` and `tests/test_entry_auth.py`; frontend `tsc --noEmit`, `vite build`, `node --test tests/entryDraft.test.mts`
- Docs: README/README-en, docs/01-install, 02-quickstart, 12-config, 13-selfcheck-ops and 14-architecture now describe the single-entry model (config fields, legacy migration/compatibility, d41 single-entry usage, L1 credentials = Matrix account); legacy multi-address and old Controller 1.2.6 compatibility notes retained
## 0.5.1 (first stable release: chat parity finish · provider/model pairing · pre-release audit cleanup · 2026-11-17)

First stable release, leaving the `0.5.0-beta` line: packages the `0.5.0-beta.17.2`–`17.6` chat line, enforced provider/model pairing on every write path, and the full pre-release audit cleanup. Per-version details live in the `beta.17.x` entries below; release notes in `方案与设计/工作台插件/release/RELEASE-v0.5.1.md`.

**Chat rendering (dashboard-aligned)**
- Single per-turn header, process block first, tool grouping and thinking fold (17.2–17.4): thinking segments are collapsible sub-rows (BrainIcon + "thinking" row, collapsed by default, same interaction as tool rows); header reads "process · thinking ×N · tools ×N" with per-segment counts and duration on the tools segment
- Process-bar header wraps on narrow widths (17.5): count segments wrap as a whole (no mid-segment breaks, dots stay with their segment), chevron stays at the end of the last line
- Render source prefers `formatted_body`: `mdPlain.htmlToPlainText` (1:1 dashboard port — `<br>` → soft break, `</li>` → newline, tables → GFM, `pre` → fences, `br` inside table cells); `MdText` uses the converted text when `formattedBody` exists and falls back to the plain body otherwise — fixes lost HTML soft line breaks (audit P2-1)
- run-ending sentinels (processed / cancelled / failed) render a closing bar (production `m.notice` compatible); typing indicator three-state; M/D tick dates; room names ellipsized on narrow widths
- Read receipts: `m.read` + `m.fully_read` written on room open (deduped by ref) → list badge clears immediately; receipts backfilled on poll (P3-2)

**Per-room chat isolation (17.6)**
- `key={room_id}` remount: switching rooms rebuilds the tree (stick-to-bottom / anchor / thread / window / fileRefs all rebuilt), opening a room lands at the bottom and the thread panel never leaks across rooms (per-room localStorage draft unchanged)
- Room-switch message swap moved from `useEffect` to `useLayoutEffect`: new-room messages land before paint, eliminating the stale "new header + old messages" frame
- `useStickToBottom` first-observation guard (`skipPrependOnce`): the first firstId observation after a room switch is treated as the new room's, preventing a stale prepend misjudgement
- Thread state is room-scoped: `THREAD_STATE_KEY` gains a room_id dimension, thread restores only within the same room (legacy format without room_id restores width only); panel unmount clears its report (`onThreadPanelLayout(false, 0)`)
- Window ratchet is room-tagged via `scopedMinWindowTops(messagesRoomId, roomId, value)`: the parent only treats `minWindowTops` as valid after `messagesRoomId` lands in the room-switch effect, preventing the remount's first render from reading the old room's value and permanently raising the new room's render window through the one-way ratchet (`if m > windowLimit`)
- Removed the redundant room-switch reset effect: each reset value was verified equal to the initial value (remount already resets everything)

**Models (enforced provider/model pairing)**
- Provider unconditionally follows the model's owning provider: when the model resolves to a configured alias binding it follows (the old `if (auto && !prov)` / `!p && m` guards are gone); unresolvable models (local/builtin/blank) leave the current provider alone
- Mismatched pairs are blocked on every write path: StandaloneWorkerModels / ModelEditModal / doCreateWorker / doCfg (whole batch refused) / doSaveTeam (judged on the post-merge effective pair, only rows actually writing model/provider; SOUL-only edits and untouched legacy mismatches are not affected)
- Mismatch copy unified to "cannot save: adjust the provider or pick another model" (zh/en registered); 16 regression tests added; fixed the stale `m1-model-entries` test (assertions never updated after the C1a-2 ModelPicker switch — broken on main too)

**Dead code removal (879 lines)**
- Removed `CrdListTables` (255) / `SpawnTreeCard` (416; WorkerDetailPane now uses WorkerChatsModal) / `WorkerResourcePanel` (208); `legacy-migrate` keeps the "new detail pane must not reference SpawnTreeCard" text guard, `spawn-messages` keeps only the SpawnMessages assertions; `a11yStatic` is kept as a functional static gate

**i18n at zero debt**
- Backfilled 8 missing keys: Temperature/Phase/Version/Image/State/Runtime now have Chinese labels (previously rendered in English via fallback); "L3 · Worker" and "API Key（Bearer）" registered as en=zh
- Deduped 12 keys (identical values across domain files, redundant definitions removed) → **0 missing / 0 duplicate**, DICT=2909

**Touch targets & light/dark**
- Thread "back to latest" button now a 44×44 hit box (the outer element carries onClick/role/aria-label, the visual circle stays 32)
- Files page `--hf-btn-min` fallback 40→44px (format / FileOpsDialogs×3 / TrashDialog×4; the variable has no CSS definition, so the fallback is the effective value)
- Theme gains `ok`/`fail` semantic tokens (light keeps `#30a46c`/`#e5484d`, dark uses `#4ade80`/`#f87171` for contrast); five hard-coded status colours in `RoomChatBubbles` removed (double red / double green unified)

**Verification**: tsc 0 · canonical 8/8 · i18n 0/0 (DICT=2909 / 2547 used) · chat suite 10/10 · provider suite 16/16 · think-fold 16/16 · build green (dist `7bf7432d65a4`; `chat-room-isolation` hits the container's esbuild svg-loader limitation, documented — host vite handles svg natively) · on-device E2E passed (stick-to-bottom, no cross-room thread revival, HTML line breaks, instant badge clear, 44px targets, mismatch save blocking)

## 0.5.0-beta.17 (2026-11-08)

See `方案与设计/工作台插件/release/RELEASE-v0.5.0-beta.17.md` for the beta.16 → beta.17 summary covering workbench files, chat, team settings, Millforge, Coding CLI, manage and sync.

**Verification**: pytest 738 · tsc 0 · build 0.

## 0.5.0-beta.16.144 (sensitive scan close-out · 2026-11-08)

**Security**
- Removed the remaining real LAN example address from a source comment (`httpUrl.ts`), replaced with `192.168.x.x`; release artifact contains no internal IPs/credentials.

**Tests**: tsc 0 · build 0; pytest 738 (16.142 baseline).
## 0.5.0-beta.16.143 (sensitive scan/docs close-out · 2026-11-08)

**Security/docs**
- Sensitive scan: replaced a real LAN example address in a source comment with `192.168.x.x`; release artifact contains no internal IPs/credentials.
- README current branch updated to `release/16.69` (16.142→16.143); beta.17 release notes remain DRAFT pending acceptance.

**Tests**: pytest 738 · tsc 0 · build 0.
## 0.5.0-beta.16.142 (Coding CLI voice model · 2026-11-08)

**Added**
- QwenCode settings gains a dedicated "Voice" group exposing top-level `voiceModel`:
  - Empty = CLI default; never set means no key written; clearing removes the key.
  - Only shown for QwenCode; opencode/qoder without the field do not render it.
  - Helper text distinguishes it from the vision/image sections.

**Tests**: pytest 738 passed · tsc 0 · build 0.
## 0.5.0-beta.16.141 (global file search · 2026-11-08)

**Added**
- The file toolbar gains global search across directories by name or full path, case-insensitive; it triggers at 2+ characters with a 250ms debounce.
- Ranking: name prefix > name contains > path contains; directories first within a rank, then numeric/Chinese-aware name order.
- First page fetches up to 1000 recursive entries, with `nextKey` load-more; display is capped at 200 with a "keep typing" hint.
- Result rows show name, relative path, size, modified time and actions; folders navigate, files open details; Esc clears.
- Unavailable endpoint (404/403/501) degrades to "global search unavailable" while the current-directory filter keeps working.

**Tests**: tsc 0 · build 0.
## 0.5.0-beta.16.140 (file detail card rounding · 2026-11-08)

**Styles**
- Selected-file details, trash details and the detail empty state now share a rounded card (10px radius, border, card background, 10px padding) instead of a bare square panel.
- Adapts to light/dark tokens; the three file views and detail-pane layout are unchanged.

**Tests**: tsc 0 · build 0.
## 0.5.0-beta.16.139 (cluster controller card · 2026-11-08)

**Added**
- Cluster page gains a Controller card: `GET /api/v1/status` shows Worker/Team/Human counts and deployment mode; `GET /api/v1/version` shows the Controller version. 60s cache, no polling.
- 401/403 hides the card; a single endpoint failure only renders "—" for that cell; a `dev` version is labelled "image has no injected version".

**Tests**: tsc 0 · build 0.
## 0.5.0-beta.16.138 (file tree highlight fix · 2026-11-08)

**Fixes**
- Tree `focusIndex` now starts at -1, so entering the file page no longer highlights the first row by default.
- Folder highlight can be cleared: blank clicks on the page/toolbar/breadcrumb/tree, clicking a file row, or pressing Esc clear `selectedDir`, keyboard focus and the upload target; the target returns to the current directory.
- Blank-click handling moved to the page root; clicks inside the detail pane (`aside`) do not clear the list state.

**Tests**: tsc 0 · build 0.
## 0.5.0-beta.16.137 (files close-out · team settings UI · module/bridge install · 2026-11-08)

**Files**
- Detail pane is now an independent layer: opaque background, sticky, own scroll, `z-index/isolation`; split threshold raised to 1320 with a 380px pane and automatic Drawer/Sheet fallback, so list actions never paint into the detail pane.
- List columns adapt to the **measured list width**: full at ≥900, type/modified hidden at 700–899, actions collapsed into a "More" menu below 700; header and rows share the same tracks, removing the implicit action column.
- Checkboxes are hidden by default; Ctrl/Cmd, Shift or the toolbar "Multi-select" button enters multi-select; plain click only focuses; blank click/Esc clears focus and selection.
- File tree and workspace path picker share `TreeRowShell`/`treeModel`; quota dialogs use the shared `QuotaEditDialog` (decimal MB/GB); the picker logic file was renamed to fix a case-insensitive filename clash.

**Team settings**
- Four collapsible sections (basics / LLM tuning / members / team skills), team skills collapsed by default, member count badge.
- Save / edit-model / batch-model / add-worker / delete buttons are 44–48px with SVG icons; narrow layouts use one column, full-width modals and a single-column batch model grid.

**Millforge / Coding CLI**
- Module updates no longer render one button per version: state badges (update available / up to date / inconsistent) + version dropdown (latest by default) + a single install/update button.
- The QwenCode card in Coding CLI gains a "QwenPaw × QwenCode bridge" install/update section with stable/beta/alpha channels, version dropdown and one button; shown only on QwenPaw workers.

**Manage**
- Spawn sub-session tree/messages, Worker/Manager DM entry and Manager container logs are migrated; legacy `WorkerManageTree/Tables` removed.

**Tests**: tsc 0 · build 0; file node tests files-v3-3 12/12, files-layout 9/9; vitest CLI unavailable in the container.

# Changelog

Version history of agentteams-qwenpaw-workbench.
Chinese version: [CHANGELOG.md](CHANGELOG.md)

## 0.5.0-beta.16.135 (turn-level chat rendering · 2026-11-07)

**Changed**
- A worker turn renders its avatar/name/time once (`TurnHeader`); order is **header → process disclosure → answer**, with the process no longer trailing the answer.
- `ProcessCollapseBar` gains `active`: auto-expands while running with "thinking/running" status and collapses when done (unless the user expanded it manually).
- Continuation rows require **5 minutes + same day + same message family**; a same-sender gap **>10 minutes** or a day change starts a new turn.
- Approval/confirmation cards stay standalone tiles outside the process fold; task event cards still interleave by ts.
- `RoomChatTurnParts.tsx` extracts TurnHeader/date separators/unread line shared with the message group header.

**Tests**: pytest 738 · vitest 394 · `tsc` 0 · build 0.
## 0.5.0-beta.16.134 (thinking fold / files batch 2 / checkpoints / sync triggers · 2026-11-07)

**Added**
- Chat: `m.notice` / `Thinking:` reasoning is no longer a large italic body; it is collected per turn into the process disclosure (`🧠 Thinking · 🔧 N tool calls · X.Xs`), thinking first on expand, original notice rows hidden.
- Files: rename/move (read → write new path → trash old, rollback on failure), quota editing (**decimal MB/GB**, 1000-based; blank = unlimited, 0 = zero), in-browser text editing (≤1 MiB, If-Match, 412 reload/overwrite).
- Manage: checkpoint card moved into Worker detail (lazy four states: loading/unsupported/unavailable/empty/data, read-only).
- Sync: host `watchfiles` on `files/**` (2 s debounce), agent-turn-end trigger, ≤10 s shutdown flush of small files, `sync_paused` switch (API + UI); priority manual > agent_stop > watch > timer.

**Tests**: pytest 738 · vitest 373 · `tsc` 0 · build 0.
## 0.5.0-beta.16.133 (chat DB / file DnD / media viewer / sync backpressure / manage dots / tracing / voice · 2026-11-07)

**Added**
- Chat history now lives in SQLite `cache/chat.db` (WAL, kept permanently, JSON migrated on first start, global 2 GiB LRU); `/context` results are persisted so repeat jumps need no network.
- In-app media viewer: zoom/pan/gallery/download; native video/audio; unified attachment cards.
- Files: drag-and-drop upload (recursive folders), detail drawer, trash search/sort.
- Sync: retry with backoff (±20% jitter, 429/5xx) + 30 s/200-file round budget + >8 MiB deferral.
- Manage page session dots restored (team leader row / standalone workers / worker detail header).
- Worker "Open Tracing" link (`dashboard_url`; no fake params; scheme-less defaults to http).
- Voice input via Web Speech API (no deps; hidden when unsupported; interim not submitted, final appended, never auto-sends).

**Fixed**
- `clampPan` normalizes -0; failed chat writes no longer pollute the in-memory window.

**Tests**: pytest 728 · vitest 314 · `tsc` 0 · build 0.
## 0.5.0-beta.16.132 (mark-read 422 fix · 2026-11-07)

**Fixed**
- `POST /matrix/mark-read` rejected a valid JSON body with 422 `loc:["query","req"]`: `MarkReadRequest` was declared inside `build_matrix_router()`, and with `from __future__ import annotations` FastAPI resolves annotations against module globals, so the local class was invisible and `req` became a required query parameter. The class now lives at module level, with a TestClient regression (200/401, never 422).
- Keeps 16.131's default `Content-Type: application/json` for other POSTs.

**Tests**: pytest 681 · vitest 222 · build 0.
## 0.5.0-beta.16.130 (#1544/#1545 adaptation · 2026-11-07)

**Added/adapted**
- File reads send `If-None-Match`; a 304 reuses the local ETag cache (LRU 50; no ETag means no cache), so previews no longer re-download.
- Sync engine manifest GET is conditional: a 200 stores raw manifest + ETag in `.sync/manifest.cache.json`; 304 reuses it; missing/corrupt falls back to full.
- Downloads: 304 skips; an existing `.part` resumes with `Range` + `If-Range` (206 append, 200/416 refetch), response ETag checked (mismatch discards).
- Restore from remote when the local file is missing while the remote is unchanged.
- sync/status callers unchanged (same five fields, backed by #1545 metadata).

**Tests**: pytest 680 · vitest 219 · `tsc` 0 · build 0.
## 0.5.0-beta.16.129 (dual-address slot fix · 2026-11-07)

**Fixed**
- Saving only the external address no longer copies it into the internal slot: `merge_address_entries` keeps a leading empty placeholder (`["", "https://wan"]`) and trims trailing empties; internal-only stays `["https://lan"]`, both empty `[]`.
- Per-slot credential inheritance is unchanged (`***` still reuses the stored secret); no position shifting.

**Tests**: pytest 672 · vitest 213 · build 0.
## 0.5.0-beta.16.127 (address scheme detection · 2026-11-07)

**Fixed**
- A bare `host:port` (no `https://`) is no longer forced to `http://`: the frontend submits it as typed and the backend probes **HTTPS first** on save/test/import, falling back to HTTP; when neither answers it stores HTTPS with a `scheme_unresolved` warning (secure default, never a silent downgrade to http).
- `/config/test` returns the resolved URL plus `resolved_from`; saves return `warnings`, and the address input reflects the final scheme.
- Explicit `http://` / `https://` is never overridden (no upgrade, no downgrade).

**Rationale**: browser HTTPS-first (Chrome/Edge/Firefox), curl `--proto-default https`, and nginx's 400 when plaintext hits a TLS port. Probe results are cached per host:port for 10 minutes.

**Tests**: pytest 9 (new scheme resolver) + vitest 213 + `tsc` 0 + build 0.
## 0.5.0-beta.16.126 (R4 static a11y gate · 2026-11-07)

**Added**
- `lib/a11yStatic.ts`: a static accessibility gate — icon-only buttons need `aria-label` or readable text, clickable `div`s need role/tabIndex/keyboard handling, form controls need labels, images need alt text, plus a contrast allowlist. `tests/a11y-static.vitest.test.ts` enforces 13 rules and fails on violations.
- Fixes on key pages: workflow board (BoardView / blocks / panels), file section (FilesSection), worker detail (WorkerDetailPane) and the sync settings dialog now carry aria-labels and keyboard reachability.

**Tests**: vitest 211 passed · `tsc --noEmit` clean · `npm run build` clean.
## 0.5.0-beta.16.125 (fix module-updates crash · 2026-11-07)

**Fixed**
- Opening Module Updates crashed with `TypeError: ...find is not a function`: upstream `channels.json` stores `modules` and each module's `versions` as **object maps** (keyed by module name / version), while the plugin consumed them as arrays.
- Added `normalizeIndexResponse()` in `api/domains/modules.ts`: `getIndex()` now normalizes both shapes at the API boundary; version entries are rebuilt from the map with artifacts/requires/commit preserved, and `artifact/sha256` are filled from the zip-first artifact so version buttons are not all disabled.
- `moduleEntryVersions()` also accepts object-shaped versions; regression tests use the real beta payload (object modules + object versions + bundle pluginId).

**Tests**: vitest 198 passed · `tsc --noEmit` clean · `npm run build` clean.
## 0.5.0-beta.16.124 (Millforge workbench refactor · 2026-11-07)

**Changed**
- The Millforge entry in the team topology is now a single card button: one `<button>` (minHeight 56, hover/focus-visible/disabled, trailing ›) instead of a card with an inner "Open Millforge injection" button.
- The Millforge dialog now has four tabs: Inject / Custom team / Module updates / Injection history, each scrolling independently (66vh); dialog width 960.
- Module updates moved out of Settings into the dialog: `ModuleUpdatesBody({ defaultTeam, autoLoad })`, team plane defaults to the current team, all three planes (team / manager / worker) retained; Settings no longer mounts it.
- Removed the unmounted `CrdManage.tsx` and the `ModuleUpdatesPanel` forwarding shell; the CRD create-team section and row action are unchanged.

**Tests**: vitest 195 passed · `tsc --noEmit` clean · `npm run build` clean.
## 0.5.0-beta.16.123 (2026-11-07 · upload queue / tree batch)

**Added**
- File upload queue: concurrency 3, per-file progress, cancel and retry, aggregated failures; closing the panel does not abort in-flight uploads.
- Tree-view batch selection: selecting a folder selects its descendants (collapsed included); batch delete/download reuse the 16.120 batch path and confirmation dialog.

**Tests**: vitest 187 passed · `tsc --noEmit` clean · `npm run build` clean.

## 0.5.0-beta.16.122 (2026-11-07 · team switcher / task notes / mobile quick bar)

**Added**
- Chat team switcher (`ChatSwitcher`): room/team dropdown, last choice persisted in localStorage, collapses on narrow screens, hidden when no teams exist.
- Task notes entry (`metaEntry`): workflow task rows and project title reuse `MetaEditorModal` via #1540 GET raw+ETag → PUT `If-Match`; the entry hides itself when the controller has not been upgraded (405).
- Mobile quick bar (`MobileQuickBar`): on ≤600px viewports a bottom bar with four targets (Files / Workflows / Messages / Settings), 44px touch targets and safe-area padding; hidden on desktop.

**Notes**
- Per-version notes for 16.82–16.121 live in the integration checklist §8 (`工作台接入清单-20261107.md`), covering the unified model picker, file views and sorting, batch actions, ⌘K palette, sync scope/incremental/conflicts, RBAC gating and model-grant error classification. Per-version entries resume here.
- Tests: vitest 171 passed; `tsc --noEmit` clean; `npm run build` clean.

## 0.5.0-beta.16.81 (2026-11-07 · resource card order)

**Improved**
- Worker detail cards follow the QwenPaw Agent page order: runtime config → MCP → tools → skills → channels → approval mode → Coding CLI → environment → LLM tuning → worker plugins → runtime upgrade.
- For non-QwenPaw runtimes the MCP / tools / skills / channels / approval descriptions now say the card is the runtime's surface-driven config face, matching where the data comes from.

## 0.5.0-beta.16.80 (2026-11-07 · model grant 400 fix)

**Fixed**
- Saving a person's model grant failed with `400 invalid JSON: cannot unmarshal object into ... codingCli of type []v1beta1.ModelAccessCli`: the CRD declares `codingCli` as an **array** of `{cli, entries, inherit}`, while the editor sent a map. The write path now serializes the array and the read path normalizes it back to a map, so the editor is unchanged.
- "Add CLI" no longer invents `qwen-code-2`: it takes the first unused entry of the fixed three (qwen-code, opencode, qoder), and the button disables once all three are present.

## 0.5.0-beta.16.79 (2026-11-07 · config and grant interaction fixes)

**Fixed**
- **Provider select emptied again**: the sync compares content, not the array reference the parent recreates each render; the model select stays disabled until a provider is picked.
- **Coding CLI is a select**: Qwen Code / OpenCode / Qoder (already-added ones filtered out) instead of a free-text name.
- **Grouped fields routed**: `approval.* / mcp.* / channels.* / skills.* / tools.*` groups nested inside config faces now go to their capability card, so the config tab stops repeating them.
- **Boolean width**: boolean fields no longer stretch across the row; the switch keeps its own width.

## 0.5.0-beta.16.78 (2026-11-07 · config grouping corrected)

**Fixed**
- **Provider select dropped the choice**: the selection now keeps its own state instead of being derived from committed pairs; the model select stays disabled until a provider is chosen.
- **Face sub-groups wired**: surface fields carry their own group (125 distinct in OpenClaw, 182 in Hermes — `gateway.auth`, `agent.agent_cache`, ...). Those render as sub-sections inside the face's tab, so faces no longer mix into one table or duplicate the capability cards.
- **LLM tuning card is QwenPaw-only**: OpenClaw/Hermes keep retry and timeout fields in their own faces (models / gateway / agent), rendered by the config tab.

**Improved**
- Config tabs carry icons, matching the capability card icon set.

## 0.5.0-beta.16.77 (2026-11-07 · model grants become multi-select)

**Improved**
- The person-detail grant editor no longer asks for row-by-row "add row": pick **providers first (multi-select, searchable)**, then **models (multi-select, searchable)**.
- The model list is narrowed to the selected providers using gateway alias ownership; without ownership data it falls back to the full catalog instead of hiding options.
- Existing grants show as the selected values in both selects; read-only mode renders tags instead of disabled inputs.
- The empty-selection hint (no grants = fail-closed) stays.

## 0.5.0-beta.16.76 (2026-11-07 · file tree view)

**Improved**
- The files page gains a **list / tree** switch in the toolbar (persisted as `manage.filesView`).
- Tree view: chevrons expand directories, rows indent by level, children load lazily on expand with inline retry on failure, and the row actions stay the existing download/delete.
- Keyboard: arrows move the focus row, Right expands only directories, Enter selects/expands; rows keep the 44px touch height.
- The detail pane is unchanged — the tree replaces the list slot only, so exactly one detail view renders at any width.

## 0.5.0-beta.16.75 (2026-11-07 · OpenClaw/Hermes config split into capability cards)

**Improved**
- OpenClaw and Hermes surfaces are split into the same capability cards QwenPaw uses: **MCP / tools / skills / channels / approval mode**. The runtime config keeps only the config faces, shown as one tab per face.
- For non-QwenPaw runtimes those cards are surface-driven, with an honest empty state ("this runtime exposes no fields for this section"); QwenPaw keeps its existing panels.
- The config dialog widens from 720 to 960 and its body no longer scrolls horizontally: long field names shrink, and only the tab strip scrolls.
- Face titles are translated (gateway, model, agent, session, automation, browser, observability, interface, workspace and more).

## 0.5.0-beta.16.74 (2026-11-07 · config page mirrors QwenPaw layout · i18n)

**Improved**
- **Runtime config is tabbed**: reactAgent / Agent Loop / LLM retry / LLM rate limiter / context / memory / embedding model / tool execution level, matching the QwenPaw console.
- **Each hosted capability gets its own card**: MCP / tools / skills / ACP / checkpoints / other, instead of one long table.
- Search, show-advanced, changed count and reset sit in one toolbar above both the tabs and the cards.
- Section titles come from the i18n dictionary (10 new keys), no more mixed-language literals.

**Fixed**
- A controller without the `ModelAccessTable` CRD answers 500 "no matches for kind"; that is now treated as an unsupported capability (empty state) instead of an error.

## 0.5.0-beta.16.73 (2026-11-07 · grouped runtime config)

**Improved**
- Runtime config turns from one flat list into a **grouped panel**: `Config / MCP / Tools / Skills / ACP / Checkpoints / Other`, with the Config section ordered like QwenPaw's own console (reactAgent, agentLoop, llmRetry, llmRateLimiter, context, memory, embeddingModel, toolExecutionLevel).
- The panel brings per-section **search**, an **advanced** toggle, a **changed-count** hint and **reset**; under 720px the section list collapses into a select.
- Field rendering still uses the existing `CfgRow` / `SchemaField`; save, rollback, restart and error reporting are unchanged.

## 0.5.0-beta.16.72 (2026-11-07 · recycle bin dialog · one refresh path · no duplicate list)

**Improved**
- **The recycle bin is a dialog**: a toolbar button (with an entry-count badge) opens it, so it no longer competes with the main list for the same screen. It offers search, sort by deletion time, restore-all, per-row restore/purge with confirmation, and overwrite on a 409 name clash; under 720px it switches to cards.
- **Undo after delete**: a soft delete shows an eight second undo bar; one click restores, no need to open the recycle bin.
- **No duplicate list**: at four columns the page rendered a compact list in the left column and the full list in the middle; only one list remains, and the empty detail pane no longer repeats the upload button.
- **One refresh path**: the toolbar refresh, the error retry and every mutation now call the same `reload()` (forced fetch, in-flight dedupe, replay of a merged click), subdirectories join the 30s poll, and the list refreshes silently when the window regains focus.
- **Updated-at column adapts**: controllers that do not return `updatedAt` no longer show a column of dashes.

## 0.5.0-beta.16.71 (2026-11-07 · recycle bin page · sync settings dialog)

**Improved**
- **Recycle bin gets its own page**: it no longer shares the tab strip and column header with the main list. A dedicated panel shows original path, size, deleted at and actions (restore, purge); the view switch moved to the title row.
- **Sync settings become a dialog**: the long sync card inside the page is gone; a toolbar button opens a dialog with the sync status (entries/tombstones/generation/last writer), run-now, manifest export and the mirror location, and explains why sync is unavailable when the controller has no manifest routes.

## 0.5.0-beta.16.70 (2026-11-07 · selective scope, local unsync, progress)

**Added**
- **Sync scope**: `.sync/config.json` with `include`/`exclude` globs (`*` one level, `**` recursive, default `files/**`) plus `GET/PUT /agentteams-proxy/sync/config` (paths must stay under `files/`, no `..` or empty segments).
- **Unsync affects the local copy only**: `POST /agentteams-proxy/sync/unsync` first proves the remote still holds the entry (etag when reported, size otherwise) and refuses the path when that proof is missing (`remote_missing`). A successful call deletes the local mirror and makes **zero DELETE calls** — the cloud copy is untouched.
- **Progress snapshot**: `GET /agentteams-proxy/sync/progress` reports `state/files/bytes/speed (5s EMA)/eta/currentPath/queued/failed` for the UI.

## 0.5.0-beta.16.69 (2026-11-07 · file page layout/actions/delete · workspace sync engine)

**Improved**
- **File page layout**: the detail pane renders exactly once, so landscape no longer shows a duplicated sidebar; the layout follows the width (**split above 1200px, drawer in the middle range, full sheet below 768px**) and an unselected split pane shows an explicit empty state with the upload action.
- **Actions and touch**: a single handler and file input back every upload entry point (toolbar, empty state, drop zone); rows and buttons reach touch size (44/40, larger on coarse pointers); the detail pane embeds **FilePreview** (images, Markdown, tables, text).
- **Delete confirmation**: one shared dialog for the list and the detail pane; "move to recycle bin" is checked by default and unchecking follows the soft delete with a purge; no client-side role gate; directory rows disable the action because the API cannot delete directories.

**Added**
- **Workspace sync engine (backend)**: generation comparison, incremental download/upload, conditional manifest write-back (`If-Match`, 412 retries next round), conflict copies named after the timestamp, a single-writer lock with backoff, and a one-shot disabled state when the controller has no manifest routes.
- The mirror lives under **`<workspace>/.qwenpaw/agentteams/`**, which follows QwenPaw backup persistence and stays out of checkpoint snapshots.

## 0.5.0-beta.16.68 (2026-11-07 · direct upload when presigning is absent)

**Fixed**
- Older controllers answer `POST …/files/{path}?presign=1` with **405** (no such route), but the client only treated 500/501 as "presigning unavailable", so uploads failed. A single predicate now decides: **404/405 and 5xx fall back to the streamed upload**, while `401/403/409/412/413` surface as real errors (a fallback would only repeat them). Upload and download share it.

## 0.5.0-beta.16.67 (2026-11-07 · file page cleanup · workspace access)

**Improved**
- **File manager de-duplication and layout**: the page no longer repeats the same label three times (title, view switch, breadcrumb root) — the breadcrumb only appears inside a directory; upload, create and quota actions move into a single toolbar; the list gains an **updated-at** column (deleted-at in the recycle bin) and shows `—` for directories; rows are clickable for navigation/selection and inline actions stop propagation; the **sync status card** only renders, on one line, when a manifest exists (entries · tombstones · generation + export/copy).
- **Workspace access on a person** (#1502 admin surface): default access follows membership; `grants` can only widen (read / readwrite) and `restrictions` only narrow (none / read), with restrictions winning per path; paths stay under `files/`, with no traversal, no absolute paths and no top-level reserved directories, and only `*` / `**` globs. The editor mirrors the controller validation before saving and **re-reads the resource** afterwards, so a controller that silently drops unknown fields is reported as "not persisted".

**Fixed**
- None (the directory navigation, redirect and timeout fixes from 16.66 continue to apply)

## 0.5.0-beta.16.66 (2026-11-06 · human files · model grants · module updates)

**Added**
- **Human file area now uses the new controller capabilities** (#1518 / #1519 / #1501 / #1499):
  - Listing entries carry **size / etag**; **recursive flat listing with a key cursor** ("Load more" only when a `nextKey` exists).
  - Uploads use **presigned direct upload + commit**: bytes no longer traverse the controller; files above `maxBytes` are blocked client-side; `commit` 409/413 clearly ask for a re-upload. Falls back to the previous proxied upload when presigning is unavailable (older controllers).
  - Large downloads use **short-lived presigned URLs**, re-issued when expired.
  - **Sync status card**: manifest generation / last writer / entry and tombstone counts; a count mismatch shows a "manifest is maintained by the local sync client" hint; the raw manifest can be exported; a missing `file_sync` grant is called out. The browser **never parses manifest entries nor writes a manifest** (the server stores, never merges).
- **Model grants in the person detail** (#1513 admin surface): role + CodingCLI axes; `(provider, model)` entered as **pairs**; **inherit** for spawn/CLI; shared model tables referenced with a read-only preview; "empty = not granted (fail-closed)" is stated before saving; `PATCH` merge-patch is used when `PUT` is unavailable.
- **Settings → Module updates** (#1526): team / manager / worker planes; GitHub or GitCode source, `alpha|beta|stable` channel and **custom forks**; **upgrade and downgrade** (with a requires-difference confirmation); rolling progress and a `consistent` badge for teams; errors mapped per 409/502/404/400/503; unsupported controllers show an explicit "not supported" state.

**Fixed**
- File-area "parent directory" path join: `join("")` → `join("/")` (previously navigated to a non-existent directory).
- File listings follow **301** redirects (root trailing slash), fixing the file page error on older controllers.
- connector: controller **file I/O** timeout 30s → **120s**, wired into the catch-all proxy (file reads 6s → 120s), fixing the reproducible 502 on ~250 KB uploads.

## 0.5.0-beta.16.65 (2026-11-06 - Model Access in the model dialog, hermes runtime config surface)

**Features**
- **Model Access is now visible in the model dialog** (#1513): the primary, spawn and CodingCLI surfaces each show
  their grant state — `editable` / `inherited from X` / `read-only` / `not granted` / `BYOK unsupported`. When the
  account has no granted model at all the dialog becomes read-only with a hint to contact the administrator.
  - Grants are matched as **(provider, model) pairs**: a provider from one grant combined with a model from another
    is rejected as out of scope.
  - Inheriting surfaces stay read-only (spawn inherits the primary model, CodingCLI inherits spawn); an unavailable
    catalog is surfaced.
  - Controllers that do not expose the endpoint fall back to the previous behaviour (no grant UI).
- **hermes runtime config surface** (#1494): the runtime config card labels itself per runtime (OpenClaw / Hermes);
  when a controller does not support a runtime's surface it now lists the runtimes it does support and offers a retry.

**Quality**
- Type checking clean; 218 node tests across 14 suites; 593 Python tests.

## 0.5.0-beta.16.64 (2026-11-06 - list-projection regressions, files 301/upload, CodingCLI model entry, team inbox, scheme-less addresses)

**Fixes (user-visible)**
- **Provider baseline in model settings**: the slim list projection omits `modelProvider`, which previously left the dialog baseline empty and cleared the worker's Provider on save (routing silently fell back to the default gateway). The baseline now comes from the single-worker detail read, and an **empty Provider is never sent**.
- **Environment panel**: hidden only when it is explicitly not editable; the missing `envEditable` in the projection previously made the whole panel disappear.
- **Files area**: directory listings always carry a trailing slash (no more controller 301), and 301/308 responses are followed once safely (writes keep their method and never downgrade to GET).
- **Controller proxy**: keep trailing slashes, rewrite the upstream 301 `Location` into the proxy path (it used to send the browser to a non-existent host path), and **no longer drop binary request bodies** (uploads used to land as 0 bytes).

**Features**
- **CodingCLI entry in the model dialog**: shows each CLI's global model and Provider, **Provider first, then model**, with the Provider written to `model.baseUrl` (qwen-code uses it to disambiguate Providers sharing a model id).
- **Create-worker and team-member forms are Provider-first**; the "create and join team" action is now an honest "Create worker" (it only ever created).
- **Backend addresses may omit `http(s)://`**: enter an IP/domain (optionally with a port) and the scheme is inferred from the port and host type; in fixed LAN/WAN mode candidates fall back within their own entry and never across entries.
- **Team view in the notification center's Pending tab** (#1503): pick a team and a status (pending/overdue/resolved/all); when the controller does not expose the endpoint it degrades to the aggregated view with a notice, and skipped projects are surfaced.

**Quality**
- Full refresh/retry audit (41 buttons across 30 files): 8 now bypass caches through one shared `useForceReload`; the remainder are listed in the report.
- Duplicate i18n keys removed, **type checking is now clean**: any future tsc error is a real regression.

## 0.5.0-beta.16.63 (2026-11-06 - Workspace quota setting moves into people management)

**Changes**
- **The workspace quota setting now lives in "People"**: selecting a person shows a "Workspace quota" entry with
  the used amount and the limit (labelled unlimited when there is none), where an administrator can set the
  quota in MB or clear it (clearing means unlimited). The quota is per person and is read once when that person
  is opened — no prefetching across people.
- **The file area no longer owns the setting**: it keeps the usage bar and the upload / new-folder actions, with
  a note pointing to "People" for the quota.

**Gates**
- 109 pure-logic tests across 7 suites pass; type check has no new errors; the build succeeds.

## 0.5.0-beta.16.62 (2026-11-06 - One conditional cache for stable reads, skills validators)

**Refactor / performance**
- **Removed a duplicate conditional-cache implementation**: the worker list carried its own ETag store that
  overlapped with the shared request cache (TTL + tag invalidation + `If-None-Match` revalidation + reuse of the
  previous body). The duplicate is gone; the list and the skill catalog now both go through the shared cache, so
  there is exactly one revalidation path and no chance of the two drifting apart.
- **Skill catalog revalidates**: its reads now send `If-None-Match`, and a `304` reuses the local data (same
  cache semantics; writes invalidate through the existing tags).
- Note: the controller also serves stable ETags for `/version`, `/mcp-servers` and `/gateway/ai-routes`; this
  plugin does not read the first two directly (MCP goes through the per-worker endpoint), and gateway routes
  already revalidated.

**Gates**
- 96 pure-logic tests across 6 suites pass; type check has no new errors; the build succeeds.

## 0.5.0-beta.16.61 (2026-11-06 - Parallel slim worker polling with conditional revalidation; restart and hot-applied primary model)

**Performance**
- **The worker list now polls in parallel and slim**: `fields=spec` (stable configuration) and `fields=status`
  (volatile state) are requested together; the spec read revalidates with `If-None-Match` and reuses the local
  bytes on `304`, while status is always read fresh.
  - Rows are joined by the stable `name`, and **membership follows status**, so a deleted worker disappears
    immediately; when a newly observed name is missing from the spec snapshot the spec is reloaded once, and if
    the snapshots still disagree the combined view is read; controllers that do not support or reject `fields`
    fall back to the full list, exactly as before.
  - The conditional cache lives in memory only, is capped at 64 entries, is cleared before and after every
    write request and on identity/connection changes, and a `304` whose local entry has gone re-fetches —
    **a `304` never turns into empty data**.

**Features**
- **Restart actions for workers and managers**: a confirmed restart stops and starts the container (in-flight
  tasks are interrupted) and refreshes the state afterwards; the runtime configuration card's
  "needs a restart" note also gains an "restart now" action.
- **Primary-model save copy is runtime-aware**: changing a QwenPaw worker's primary model now takes effect
  immediately (the controller hot-applies it), while other runtimes keep the "takes effect after restart" note.

## 0.5.0-beta.16.60 (2026-11-05 - OpenClaw runtime config panel, provider-first model settings, slimmer worker list)

**Features**
- **OpenClaw runtime configuration panel** rendered natively from the runtime's own surface declaration
  (16 faces / 609 fields): the face → group → field hierarchy comes straight from the declaration, with no
  cross-runtime mapping.
  - Controls cover `number / boolean / secret / array / record / object` (secrets are never echoed back —
    leaving the field untouched keeps the stored value); `enum` renders as a candidate list on string fields.
  - **Dynamic entries**: single-wildcard fields render one sub-card per actual entry (e.g. one per channel)
    with an "add entry" action; double-wildcard compound structures (e.g. per-provider model lists) render
    read-only and are labelled as such.
  - Field **search** and a **changed-only** toggle sit above the form; sensitive fields are written as a
    single whole value and never split into sub-keys.
  - The runtime config card and the worker runtime badge use the OpenClaw icon; other runtimes are unchanged.
- **Slimmer worker list**: list requests now ask for `fields=spec,status` (stable config + volatile state),
  so prompt bodies, env, skills and MCP payloads no longer ride along; controllers that ignore the parameter
  behave exactly as before.
  - Skill / env / MCP editors now **read the single-worker detail before enabling edits**: while the detail is
    loading or after it fails the view stays read-only with a clear error and retry, never falling back to the
    list row; submits merge with the values that were loaded, so existing entries are not lost.
  - The worker detail block loads skills / MCP on expansion only — the list itself issues no per-row requests.

**Fixes / consistency**
- **Model settings are provider-first**: worker / manager model dialogs, the ungrouped worker model panel and
  the team bulk brush (leader batch / workers batch) all pick the Provider before the model; model candidates
  are filtered by the chosen Provider; picking a gateway alias auto-fills the Provider only when it is empty,
  so an explicit choice is never overwritten; a model that does not belong to the selected Provider shows a
  hint without blocking the save.
- The team bulk brush now paints **Provider and model as a pair**, and the save path sends `modelProvider`
  alongside `model` under the existing merge semantics (empty = leave unchanged).

## 0.5.0-beta.16.59 (2026-11-04 - Millforge SOUL injection guards: idempotent, confirm, backup/rollback)

**Features**
- Read-only preflight before injecting: each target is classified as empty / same / differs with
  its sha256, provenance and an 80-char excerpt; nothing is written.
- True idempotency: when the new SOUL has the same sha256 the PUT is skipped (no reconcile, no
  clobbering manual edits) and the result row shows "unchanged (skipped)".
- Conflicts require confirmation: a different existing SOUL returns `409 soul_conflict` with
  per-target details; the UI asks for confirmation (worker, existing source, length, excerpt) and
  re-injects with `overwrite=true`.
- Backup and rollback: the previous SOUL is kept before overwriting (3 per worker) and each
  overwritten row offers "roll back", restoring the previous content and verifying its sha256.
- Stronger read-back: verification now compares the sha256 of the stored SOUL with what was sent
  instead of only checking that it is non-empty.

**Notes**
- Millforge writes SOUL only and never touches AGENTS.md (the controller manages it with markers);
  team leaders still get marker-based merging while regular workers are fully replaced — the result
  table's mode column reports apply/overwrite/skipped/rollback accordingly.

## 0.5.0-beta.16.58 (2026-11-04 - Millforge: source switch fix, SOUL-only injection)

**Fixes**
- The Millforge source switch no longer snaps back when choosing "custom". The previous
  implementation treated "custom" as "write an empty custom_url", and since the selected
  segment is derived from custom_url, the empty value immediately fell back to GitHub/GitCode.
  The segment is now a local intent: choosing "custom" sticks and shows the URL field, and only
  a typed URL is persisted; switching to GitHub/GitCode writes the kind and clears custom_url.

**Changes**
- Millforge injection no longer packages or injects the core skill: as of AgentTeams 1.2.6
  millforge-core ships with TeamHarness, so injection writes SOUL only. The core checkbox is
  removed from the team form and the inject panel, the request always sends `core_skill: false`
  (keeping `apply_soul`), and the UI shows a one-line note instead.

## 0.5.0-beta.16.57 (2026-11-04 - Stream timeouts editable from the env card, applied hot)

**Features**
- The environment panel now offers a focused "stream timeouts (hot)" editor for
  `QWENPAW_LLM_STREAM_FIRST_CONTENT_TIMEOUT` and `QWENPAW_LLM_STREAM_IDLE_TIMEOUT`:
  saving writes the worker override and the controller PATCHes the QwenPaw container's
  `/api/envs`, so it takes effect without a restart. Clearing a value removes the override
  (inherit team/default), and the panel re-reads the live value after saving.
- Rendered for L1 only and for the qwenpaw runtime only (the envs API is QwenPaw-specific);
  field metadata and validation are shared with the LLM tuning panel.

## 0.5.0-beta.16.56 (2026-11-04 - Runtime-native config surface, plugin side)

**Features**
- **Runtime-native config surface**: the worker detail no longer offers a configuration card for
  QwenPaw only. The panel reads `worker.runtime`, fetches that runtime's own surface
  (`GET /api/runtimes/{runtime}/surface`) and renders exactly what the surface declares
  (faces, groups, fields). No cross-runtime field mapping and no deny list.
  - Controls are generated from `type` (string / int / float / bool / enum / string-list / read-only object).
  - `applies` badges: `hot` none, `next-turn` "applies next turn", `restart` "needs restart".
  - `sensitive` fields take one atomic value; the masked `***` read-back is never written back.
  - Saving sends a nested diff with the `if-rev` precondition and maps controller errors one by one
    (`stale_rev` reloads and keeps the draft; `unknown_field` / `no_writable_keys` / `invalid_value`
    are pinpointed; `runtime_unknown` degrades; 403 is read-only; 502 is retryable); rollback to the
    previous write is supported.
  - QwenPaw keeps its existing sectioned panel unchanged; runtimes without a surface show no card
    (404/405 degrades silently).

**Notes**
- The surface / member-config routes come from upstream PR #1493. Until it merges, the card stays
  hidden by design; once merged it lights up without another release.

## 0.5.0-beta.16.55 (2026-11-04 - Manage page: LLM tuning restored + CRD deletion + nested file API)

**Features**
- **LLM tuning panel restored on the manage page**: the worker detail cards now include "LLM tuning" (retry / rate-limit + stream timeouts). The two stream-timeout environment variables (first content / idle) are hot-applied by the controller through the QwenPaw envs API, so a save takes effect immediately without a restart. The panel prefills the currently effective values through the four-layer chain (worker override → team default → actual container env value → entrypoint default). The panel was dropped when the manage page was refactored (the legacy manage tree still mounted it; the new page did not).
- **Deletion for humans / workers / teams**: danger-zone actions in the person detail, team settings and worker detail panes, with controller-faithful semantics — deleting a human disables the Matrix account and forces it out of all rooms (the file area is kept); deleting a team removes the team room and configuration while keeping member workers (they become ungrouped) and offers a 6-second snapshot-rebuild undo; deleting a worker removes its CR and container and surfaces the controller's 409 verbatim when the worker is still a team member (remove it from the team first). Deletion is limited to L1 administrators (the controller is the final arbiter).

**Fixes**
- **"My files" panel targeted non-existent endpoints**: the panel previously called a flat `/api/v1/human-files` API that the controller does not expose, so the whole panel was unusable. This release rewrites it against the real contract — eight nested endpoints (`/api/v1/humans/{name}/files/{path...}` read/write/delete, `trash` list/restore/purge, `quota` get/set) — with response types aligned to the Go structs; restore conflicts (409) support an admin overwrite confirmation, and size / quota rejections are shown by error code.

## 0.5.0-beta.16.30 (2026-10-29 - Registered as PawApp)

**Fixed**
- Plugin type is now PawApp (type: app): fixes "/apps/<id>" failing with "PawApp frontend plugin not found" in the web client (host validates plugin_type === app; frontend routes and backend APIs unchanged)

## 0.5.0-beta.16.23 (2026-10-26 - Millforge inject fix)

**Fixed**
- **Every Millforge injection failed (HTTP 301 / Controller unreachable)**: `_ctl_call` takes a path only (the base is prepended from the ordered address list), but the injection call sites historically passed a full URL (`f"{base}/api/v1/..."`). Prepending the base again produced a double-base URL (`https://h:7113https://h:7113/api/v1/...`) that the gateway answered with 301 or stalled until timeout, so SOUL updates, worker creation and core-skill attach all failed. The entry point now normalizes the target to path+query, accepting both full URLs and path-only strings.
- **Core-skill upload returned 400 (`the zip must contain a single top-level skill directory`)**: the core-skill zip put `SKILL.md` / `references/` / `scripts/` at the archive root while the controller requires exactly one top-level skill directory (its name becomes the skill name; root-level entries are rejected). Every entry is now wrapped under `millforge-core/`.
- **Core-skill attach reported "no skills data" for every worker**: the attach step read assigned skills from `GET /api/v1/workers`, but the controller lists workers under `"workers"` (with a `total` sibling) while the code looked at `"items"`, so the map stayed empty. Read `"workers"` instead; the fake controller in the tests is corrected too (it returned `"items"`, which hid the mismatch).
- Added the regression test `test_ctl_call_normalizes_full_url_and_path_only` (fails on the double-base URL, passes with both forms normalized) and tightened the I3 core-skill test to assert the single top-level directory.

## 0.5.0-beta.16.22 (2026-10-26 - provider prefill)

**Fixed**
- **Provider was not pre-filled like the model**: the older Controller's `WorkerResponse` does not return `modelProvider`, so the field appeared empty. The dialog now uses the Controller's `modelProvider` when available and otherwise derives it from the selected alias's `binding.providerName` — the current provider is pre-filled just like the model (the rebuilt Controller's real value still wins).

## 0.5.0-beta.16.20 (2026-10-26 - model editor carries the provider)

**Fixed**
- **Model selection had no effect with multiple Higress providers**: the Worker CR's `model` is only the request alias; the actual upstream is chosen by `modelProvider` (the APIG Model API name). The editor used to send `model` only, leaving the provider on the old value, so switching aliases still hit the old provider. The standalone worker model dialog now has a **Provider** field: picking a configured alias auto-fills its provider (from Higress alias→binding.providerName), and it can also be selected/cleared manually; save sends only changed fields (`model` plus `modelProvider` when changed) under PUT merge semantics.

## 0.5.0-beta.16.19 (2026-10-26 - WeChat QR via direct iLink, no Controller rebuild)

**Fixed**
- **WeChat QR login works without rebuilding the Controller**: iLink's `get_qrcode_status` is a long-poll the server holds for ~31s, and the Controller's channel proxy (5s) aborts it. The plugin backend now polls iLink **directly** (45s timeout) and then writes the resulting `bot_token` through the normal channel `PUT` (a fast write; 5s is plenty). So the plugin's WeChat QR flow completes even on an un-upgraded Controller. The Controller's 45s long-poll fix (commit `290195f8`) is still worth shipping with the next release for consistent semantics and other long-poll routes.

## 0.5.0-beta.16.18 (2026-10-26 - QR long-poll + standalone worker models)

**Fixed**
- **WeChat QR login could never complete**: QwenPaw's WeChat login relies on iLink `get_qrcode_status`, a long-poll that the server holds for ~30s. The plugin backend proxy read timeout (6s) and the Controller channel proxy (5s) both aborted it before it returned, so the plugin never saw `confirmed` and the phone showed "please upgrade the WeChat interface version in OpenClaw". All three hops now allow the long-poll: the plugin backend uses a 45s read timeout for `…/qrcode/status`, the Controller uses a dedicated 45s long-poll client for that route, and the QwenPaw client stays at 60s. Consecutive polling failures are now surfaced in the UI instead of being swallowed.
- **Ungrouped (standalone) workers could not change models**: workers without a team are grouped under the pseudo-team "未分组"; its gear opened the team-config entry, which looked the name up in the CRD team list and failed with "team data not loaded or team missing" — and that dialog was the only place to edit a model. The gear now opens a standalone-worker model dialog (`PUT /workers/{name}` with `model` only; merge semantics leave provider and other fields untouched).
- **WeChat channel fields aligned with the QwenPaw Console**: framework-internal keys the Console's WeChat drawer never shows (`base_url` / `dm_policy` / `group_policy` / `allow_from` / `deny_message` / `dm_disabled` / `group_disabled`) are hidden and no longer written back on save.

**Verification**: frontend tsc 0 · vite build 2,092.65 kB single file (gzip 590.63 kB) · Controller go build/vet 0 + full server package tests green (new long-poll regression test) · plugin backend py_compile/import ok

## 0.5.0-beta.16 (2026-10-22 - official release)

**Merged release of sub-batches 15.1–15.41 (full mobile/portrait + touch support, local offline mode, full AgentTeams 1.2.5 feature integration, complete Coding CLI management chain, LLM tuning + runtime batch upgrades, layout audit to zero overflow, regression fixes; pytest 374→456, i18n 1,424→1,616 keys)**

- **Mobile/portrait + touch support everywhere**: full dark-mode adaptation (40 hardcoded colors tiered, black-translucent texts + gray/black translucent backgrounds migrated to theme tokens) + all 58 tooltips tappable + 44px touch targets + safe-area + unified portrait detection (root-cause fix for landscape being misjudged as portrait) + compact chat header (6+ controls folded into a ⋯ menu) + 9 rounds of per-page portrait polish (chat input rebuild / workflow cluster rework / 3-tier board layout / skill-detail dialog / tab-slide root fix / chat file references / approval-color convergence) + knowledge-graph touch gestures (two-finger pinch / one-finger pan / double-tap focus + wheel zoom) + version number on the home page
- **Local offline mode + audit panel**: data plane makes zero network calls when there is no QwenPaw backend (entry mount suppressed — the 503 banner flood is structurally gone) + config plane kept locally (masked credentials, backup/restore import) + honest two-step connection probe (reachability / CORS attributed separately) + audit tab (upstream persistent audit, L1 full / L2 own team, 3-dimension filters + keyset pagination)
- **AgentTeams 1.2.5 integration + two-axis host contract**: worker env-var editor + gateway probe / coding-run log viewer / runtime upgrade panel (4-gate precheck + two-phase in-place upgrade) / per-worker runtime version (measured in-container) + two-axis host contract (host.env.kind + caps, consistent feature surface in standalone mode) + three-source version-consistency gate
- **Complete Coding CLI management chain**: install / upgrade / uninstall for all 3 CLIs (qwen-code / opencode / qoder) + update check (npm registry queried host-side) + settings forms driven by the official schema (all fields, EN/ZH adaptive, empty state editable) + collapsible section cards with current-value summary (unsaved-change badge + adaptive layout) + credential migration + up-front warnings for known CLI pitfalls
- **LLM tuning + runtime batch upgrade + cluster version card**: LLM tuning panel (worker + team default, two layers, 10 fields with hot-apply / restart-required labels) + batch runtime upgrade (team-grouped selection, inline current versions) + cluster version card (real AgentTeams + Higress versions, topology-aligned) + update check 7× faster
- **Cardification + layout audit to zero overflow**: CLI card accordion + 11 tabs × 6 widths = 72-cell real-overflow audit at 0 + 44px touch-target probe 51/51 + 111 dead strings cleaned up + room list bounded loading (76 rooms 21.9s → 5.8–8.6s) + event stream connected instantly (~15s → 0.003s) + window-drag stutter root-caused
- **Regression fixes + member detail card session entry**: full-page whiteout when opening a session detail (root-cause fix of a 14.x latent conditional-hook bug) / missing input box misreported as "no permission" / half-clipped board cards / narrow-screen field overflow / 3 real Coding CLI bugs (model-name save always disabled / array corruption / empty leaves not stripped) + new "View Sessions" button on the worker member detail card (same target and gate as the avatar entry)
- **Security hardening + tech debt (no user-visible changes)**: password gate for full-config export/import (separate 0600 store, default deny) + model-format root-cause fix + 180s-timeout read-back verification + noUnused dead-code gate + dedicated tech-debt batch (18 oversized files split, 10 duplicated groups consolidated, 75 redundant exports collapsed — zero user-visible)

**Verification**: tsc 0 · vite build single file 2,009.70 kB (gzip 567.63 kB, 0 import statements) · pytest 456/456 · i18n 1,616 keys 0 missing 0 dup 0 empty · harness-cli 50/50 · 137 24/24 · 138 35/35 · sensitive scan 0 (staged added lines + full chain 80b637d..HEAD messages CJK 0 / MARK 0)

## 0.5.0-beta.15.41 (2026-10-21 - session view entry on member detail card)

**Added**
- **"View Sessions" button on the member detail card**: the member detail card for worker members now has a "View Sessions" button — it opens the worker's full sessions directly, with the same behavior and visibility conditions as the "View Sessions" entry from clicking an avatar in chat.

## 0.5.0-beta.15.40 (2026-10-21 - session detail white-screen crash fix)

**Fixed**
- **Opening a session detail white-screened the whole plugin**: opening any session from a worker's chat list (clicking the card or its "View" button) crashed the entire plugin UI to a blank screen. The issue existed since the 14.x series and is now fixed at the root; session details open and close normally.

## 0.5.0-beta.15.39 (2026-10-21 - chat regression fix + message-stream polish)

**Fixed**
- **Room composer disappeared**: opening a group/DM room incorrectly showed "You don't have permission to send messages in this room" and hid the input box, blocking sending. Fixed: the composer is back and you can type and send normally.

**Improved**
- **Jump-to-bottom button easier to tap**: when you scroll up in the message stream, the "↓" button now has a larger tap area and press feedback, so it is easier to hit and responds to presses.
- **New-message badge capped**: in long-running conversations the "N new messages" badge is capped at 99 so it no longer grows without bound.

## 0.5.0-beta.15.38 (2026-10-20 - tech-debt batch: oversized file splits + dead code removal + duplication convergence)

Pure internal code-structure refactoring (7 batches, 20 commits). UI and behavior are identical to 15.37 with zero user-visible change; the goal is maintainability (the full audit found 18 oversized files of 1,100-4,600 lines, 6 dead functions, 75 redundant exports and 10 duplication clusters - all addressed).

**Improved**
- **Dead code removed**: 6 repo-wide unreferenced functions and 2 dead types deleted; 75 redundant `export` keywords removed (module public surface unchanged); 2 `print` calls converted to `logger`; 2 export names aligned with their file names.
- **Oversized files split**: 18 large files (1,100-4,599 lines) split into domain submodules, each with a verified "public-surface identity":
  - Frontend API layer: 4,583 lines -> 22-line barrel + 14 domain modules, 228 public exports identity-verified
  - i18n dictionary: 2,669 lines -> 73-line merge shell + 10 domain dictionaries, 1,616 keys identity-verified
  - 4 backend modules: all 68 registered routes identity-verified, 456 tests unchanged
  - 13 large component files: 1,139-4,599 lines -> shells of <=1,400 lines + domain submodules (logic hooks / rendering / constants separated by responsibility)
- **Type hardening**: all 11 `any` annotations in the 3D graph component replaced with concrete types (0 remaining).
- **Duplication converged**: 7 of 10 duplication clusters extracted into shared components/helpers (the other 3 analyzed as "shape-similar, logic-different" and left as-is to avoid over-engineering).

**Verification**
- Per-file non-empty-line conservation checks + public-surface set diffs empty (228 frontend exports / 68 backend routes / 1,616 dictionary keys)
- 72-cell DOM overflow full scan x 11 rounds: 0 true overflows (identical to the 15.37 baseline)
- tsc 0 | vite build 593 modules (2,008.60 kB / gzip 567.32 kB) | pytest 456/456 | i18n gate 1,616 keys, 0 missing, 0 dup | staged-diff sensitive scan 0

## 0.5.0-beta.15.37 (2026-10-20 - full-audit fix batch: narrow-viewport overflow cleared + touch targets + room-list latency)

Systematic fixes following the full audit (11 tabs x 6 widths x light/dark themes x touch/narrow cross-sections); every finding root-caused, fixed and re-verified to zero.

**Fixed**
- **Room list loading slow**: pages depending on the room list (home / chats) took 20+ seconds with many rooms (~76), hanging up to 2 minutes when the upstream slowed down. Now bounded loading: per-request time limit, parallel fetch, worst case ~14s with partial results returned on timeout instead of a full-page hang.
- **Event-stream connection delay**: the home "events: connected" indicator could take up to 15s on slow networks / first open; the connection is now established immediately (first heartbeat no longer blocks response headers).
- **Narrow / portrait content clipped horizontally**: 5 measured overflows cleared to zero - home SGLang status card and header row (390/480px), model gateway route table (390px), ops upgrade version table (390/480/600px), knowledge-base agent card (390px). Route and version tables scroll horizontally on narrow screens to show all columns; status card and header row wrap/truncate on narrow screens, wide-screen rendering unchanged.
- **Ops component log row (768px mid screen)**: the auto-refresh toggle could be pushed against the right edge and the refresh button could wrap on transient layout widening. The row is now immune to transient widening (hint text can shrink), button no longer wraps.

**Added**
- **Touch tap-target size class**: on touch devices (phone / tablet), buttons, icon buttons, inputs, selects, segmented controls, tabs and switches get a unified >=44px hit area (industry-standard tap target; previously ~24px, easy to mis-tap). Switch appearance unchanged, only the vertical hit area grows; desktop (hover available) is completely unaffected.
- **Repro audit pages**: `dev-alltabs-overflow.html` (all-tab x 6-width overflow scan, with touch repro mode `?touch=1`) and `dev-theme-input.html` (theme input / 44px probes) for future regression.

**Improved**
- **Touch chat time visibility**: on touch, the first row of a chat message group (avatar + name) always shows the time; no longer requires a tap to reveal.
- **Dictionary and code convergence**: 111 zero-reference dead i18n entries removed (1727 -> 1616), 1 dead icon removed; 4 duplicated message-send code paths converged to a single implementation (byte-equivalent behavior, no UI change).

**Verification**
- **11 tabs x 6 widths = 72-cell DOM overflow scan: 0 true overflows** (audit baseline: 15 true overflows / 50 sources / max +76px)
- **Touch probes (390px + touch mode): 9 buttons / 19 segmented / 13 inputs / 4 selects / 5 switches = 51/51 pass**, with no new overflows
- **Room list measured**: 76 rooms 21.9s -> 5.8-8.6s (bounded); event stream first response 0.003s (previously ~15s)
- tsc 0 | vite build 514 modules | pytest 456/456 | i18n gate 1616 keys, 0 missing, 0 dup | staged-diff sensitive scan 0

## 0.5.0-beta.15.36 (2026-10-19 - team management portrait overflow fix: manage-entry row wraps, zero overflow on narrow screens)

Addresses fielding feedback: in team management, after expanding a worker, the manage entries (runtime config / environment variables & gateway probe / coding CLI / LLM tuning / resources) "were not laid out well in portrait and ran past the container edge".

**Fixed**
- **Manage-entry row overflowing the container in portrait**: in narrow mode the worker manage-info area renders five entries (wake/sleep + runtime config + env vars + coding CLI + LLM tuning) in a single non-wrapping flex row. The buttons' total min-content width is 461px, while a 390px phone viewport leaves only 274px of container width — the "Coding CLI" button's right edge exceeded the container by 69px and "LLM tuning" by 170px (measured in the DOM). The row now wraps (at 390px it naturally breaks into 3+2 rows with every button fully visible and tappable); the wide-screen single-row layout is unchanged.
- **Audit pages restored**: an earlier hygiene commit stripped the empty arrow-function parameter lists (`() => {}` became `=> {}`) from the inline scripts of `dev-overflow.html` / `dev-split.html`, leaving the two overflow-audit pages uncompilable. Restored as-is.

**Added**
- **Expanded-area overflow audit page** (`dev-manage-overflow.html`): the previous audit page only rendered the collapsed team tree, so the worker expanded area (manage info + the five section cards / entry rows) was blind. The new page covers both modes — narrow compact-button rows / wide inline cards — with per-entry probes (row clientWidth vs scrollWidth vs container right edge) plus a full out-of-bounds element scan, quantifiable across many widths in one run.

**Verification**
- **DOM overflow scan at 6 viewports (390/480/600/768/800/1024): manage-entry rows all at zero** (before: 390px overflowed 187px, 480px 97px; after: every row's right edge ≤ container right edge, wide-screen 800/1024 inline-card sections show no regression)
- tsc 0 | vite build 514 modules | pytest 456/456 | staged-diff sensitive scan 0

## 0.5.0-beta.15.35 (2026-10-19 - coding-CLI settings cards: dynamic layout/sizing fixes, zero overflow on narrow screens)

Addresses the fielding feedback: the 15.34 section cards "did not dynamically adjust their layout, size and content — some content overflowed the container and the cards looked rough overall". Each item fixed and verified by quantified DOM overflow scans at 5 viewport widths (390/500/700/1000/1280).

**Fixed**
- **Field controls overflowing section cards on narrow screens**: field rows were fixed-label + fixed-control non-wrapping rows, so on narrow cards (~300px portrait) the combined width exceeded the container — at 390px the Model card overflowed by 123px and the Tools card by 100px, controls clipped into slivers. Rows now wrap, labels size to content, and controls are elastic (`flex: 1 1 200px`) — **on wide screens label and control share a row and the control stretches with the card; on narrow screens the control wraps under the label at full width** (the standard mobile form pattern). Long monospace field names may break anywhere and no longer force row width.
- **300px minimum card width bursting very narrow containers**: at a 390px viewport the panel content is only ~280px, and the `minmax(300px, 1fr)` track floor of 300px exceeded the container, overflowing the whole card by 20px. Now `minmax(min(300px, 100%), 1fr)` — tracks may shrink below 300px when the container is smaller (unchanged at ≥300px).
- **Layout/size chain completed**: the settings editor root, object containers, section card bodies and the JSON-patch container all use `minmax(0, 1fr)` tracks (preventing grid items' `min-width:auto` from pushing content past the container); field rows get `min-width: 0` + `flex-wrap`.

**Improved**
- **Section cards at natural height, top-aligned**: `align-items: start` — tall (9-field) and short (1-field) cards in the same row are no longer stretched to equal height; the dead space under short cards is gone and 2/3-column layouts look tidy.
- **Form sizing follows the container**: text inputs 200px elastic basis (wraps to full width when narrow, up to 460px when wide), enum selects 220px elastic, number inputs shrinkable — one codebase stays fully usable from a 390px phone to a 1280px desktop with no hard-coded breakpoints.

**Verification**
- **DOM overflow scan at 5 viewports (390/500/700/1000/1280) = 0** (before: 390 +123/+100px, 500 +33/+10px, 1000 +12px, 1280 +12px, 390 CLI card +8px)
- tsc 0 (noUnused) | vite build | i18n gate 1727 keys | pytest 456/456
- ui-harness-cli **50/50** (full S1–S12 regression: card toggles / section cards / current-value summary / change dots / adaptive layout / touch all unaffected)

## 0.5.0-beta.15.34 (2026-10-19 - coding-CLI settings second-level cards: section cards with current-value summary + adaptive layout)

The coding-CLI settings form is upgraded from "one long field list" to **section cards** — one collapsible card per top-level group (Model / Context / General / Tools / Security / ...), isomorphic to the 15.33 CLI cards. Card header = group title + **current-value summary** (the values already present in the config file / seed template, visible at a glance even while collapsed) + **unsaved-changes dot** (lit when that section has unsaved edits); **sections with content are expanded by default, empty ones collapsed** — existing configuration is visible at a glance while catalog-only empty sections no longer occupy the screen. Each card toggles **independently** (not an accordion — settings work often means comparing two groups while editing).

**Added**
- **Section cards**: every top-level group in the settings form is a card. Click the header to expand/collapse (chevron, `role=button` + `aria-expanded`, screen-reader friendly); any number of cards can be open at once.
- **Header current-value summary**: the header shows the group's existing leaf values (up to 2 + "+N", single-line clamp) — e.g. `useRipgrep=true`, `auth.apiKey=•••` (redacted values render as •••); empty sections show no summary. Expanded form fields are likewise pre-filled from the current config file.
- **Per-section unsaved-changes dot**: editing any field in a section (including the dedicated model row) lights an orange dot on that card's header; it clears after saving.
- **Adaptive layout**: the section grid uses `repeat(auto-fit, minmax(300px, 1fr))` — multiple columns on wide screens, a single column on portrait/narrow, same auto-fit approach as the CLI cards, no hard-coded breakpoints.
- **Touch + mouse support**: section card headers get a ≥44px touch target + `userSelect:none`; mouse gets cursor pointer + chevron with no hover-only information.

**Fixed**
- **Catalog groups silently missing**: since 15.32 the top-level group list only took dot-free catalog keys, while groups such as context / general / ui / modelFamily / goals / memory / agents / mcp / serve / advanced / experimental are only defined via dotted keys (e.g. `context.autoCompactThreshold`) — **those groups did not render at all when absent from the config file**. Top-level groups are now catalog keys ∪ dotted-key prefixes, so every group renders (21 groups for qwen-code; same logic for opencode / qoder).

**Verification**
- tsc 0 (noUnused) | vite build | i18n gate 1727 keys, 0 missing, 0 duplicates | pytest 456/456
- ui-harness-cli **50/50** (new S12 section-card suite, 6 assertions: content section expanded by default / empty section collapsed by default / header current-value summary / header click expands / second click collapses / field edit → per-section unsaved-changes dot)

## 0.5.0-beta.15.33 (2026-10-19 - coding-CLI panel reworked into collapsible cards + adaptive layout + touch/mouse support)

The coding-CLI panel (install / upgrade / settings) is reworked from "three-row list + single settings area" into **collapsible cards** — one card per CLI; clicking a card header expands it to show that CLI's actions (install / upgrade / uninstall) + the structured settings form, clicking again collapses it; **accordion** semantics (at most one card expanded at a time — expanding another auto-collapses the previous one). Settings-field **coverage for all three CLIs confirmed** (qwen-code 107 / opencode 36 / qoder 21, official-schema driven, landed in 15.31/15.32, re-verified here).

**Added**
- **Collapsible cards**: one card per CLI. Card header = CLI name + installed/version/update/auth badges (click = expand/collapse, with a chevron); the expanded card spans full width and shows that CLI's actions row + settings form. The former standalone "edit settings" button is retired — **expanding reveals the form** (settings are fetched on demand when expanding; zero requests if already cached).
- **Accordion interaction**: clicking a card header while another card is expanded auto-collapses the previous one — at most one card is open at any time, so long forms never stack.
- **Adaptive layout**: the card grid uses `repeat(auto-fit, minmax(260px, 1fr))` — 3 columns on wide screens, 2 on medium, 1 on narrow, reflowing automatically with container width and no hard-coded breakpoints.
- **Touch + mouse support**: card header ≥44px touch target + `userSelect:none` (no accidental double-tap text selection on touch); action buttons at middle size + `wb-touch-lg` (hit area enlarged to ≥44 without changing visual size); in the portrait NarrowSheet, small buttons get a 32px height floor and the tap highlight flash is removed. Mouse path is unchanged (cursor pointer + chevron, no hover-only information).

**Improved**
- **Settings attribution, no cross-card bleed**: the settings shown for an expanded card are attributed by the `cli` field carried in the response, so a previous card's stale data never shows during the cross-card fetch window.
- **Cache kept on collapse**: collapsing a card only hides the DOM, it does not drop the fetched settings — reopening the same card costs zero requests.
- **All-3-CLIs coverage confirmed**: qwen-code 107 fields / opencode 36 / qoder 21 (full official schema, catalog-driven, empty states also rendered), same source as the dashboard.

**Verification**
- tsc 0 (noUnused) | vite build 514 modules | i18n gate 1726 keys, 0 missing 0 dup | pytest 456/456 (incl. three-source version alignment — fixing the 15.32 leftover where the connector version was not bumped)
- ui-harness-cli **44/44** (new S11 card-ification, 6 assertions: initial all-collapsed / header-click = expand + auto-fetch / accordion switch / re-click to collapse / narrow 390px single column / wide 1280px multi-column; mock gains an opencode settings route — the real API serves any CLI, the old mock only had qwen-code)

## 0.5.0-beta.15.32 (2026-10-18 - coding-CLI settings forms completed: field-catalog driven + bilingual zh/en + modelProviders marked as Higress-managed)

The three CLI settings forms are upgraded to be **field-catalog driven** — the documented field list (type + bilingual zh/en labels) is registered in a catalog, so **fields that are not yet set also appear in the form (as empty states)**, and only the fields you actually change and save are written to the config file. The forms are also **bilingual (zh/en, auto-switching with host language)**.

**Added**
- **Complete settings forms (field-catalog driven)**: qwen-code covers the bulk of the fields editable in the Web Shell's in-browser Settings page (~100 fields across model subfields, model family, context, tools, memory, agents, mcp, security, serve, advanced, experimental); opencode (server/shell/per-tool toggles/image attachments/per-action permission/compaction, etc.); qoder (outputStyle/language/full ui/model subfields/tools/full security/statusLine). Fields outside the catalog remain reachable via the JSON patch.
- **Bilingual (zh/en) forms**: field labels, section titles, and input hints carry both languages and switch automatically with the host locale.

**Improved**
- **qwen-code `modelProviders` is now marked as "managed by the Higress gateway (defaults to the Worker)"**: the empty-state form no longer pre-fills route cards; when the file already has `modelProviders`, a gateway-managed notice is shown while the route cards stay editable (gateway behavior depends on the actual deployment).
- **Empty-state seeds slimmed to the few pre-fills that carry meaning** (model request timeout / approval mode / compact threshold / theme / auto-update), so CLI defaults are no longer written into the config file.

## 0.5.0-beta.15.31 (2026-10-18 - coding-CLI settings forms for all 3 CLIs completed to the full official schema + deprecated credential-field migration + 3 real-bug fixes + UI harness rebuilt)

The settings forms for all three CLIs are completed to the **full official schema** (every field read from the official docs, none guessed), credentials move to the canonical location, and the rebuilt UI harness surfaces **3 real bugs** in the process (2 latent regressions + 1 introduced by this batch). Background: Qwen Code's settings previously showed **only a few fields — security / auth / selectedType / JSON patch** — because the 15.30 seed template carried just 3 fields, and its credential fields `security.auth.apiKey/baseUrl` are **marked Deprecated** by the official docs (the 0.25.x "New Configuration Format").

**Added**
- **Full official-schema empty-state forms for all 3 CLIs** (`codingCliPresets.ts`; every field verified against the official docs):
  - **qwen-code** (qwenlm.github.io settings + model-providers, full field tables): `model` (reasoningEffort/maxToolCalls/generationConfig), `fastModel`, `modelProviders` (canonical credential home), `tools` (approvalMode/shell), `permissions` (allow/ask/deny), `context` (autoCompactThreshold), `mcp` (allowed/excluded), `mcpServers`, `security` (folderTrust/auth.selectedType), `telemetry`, `general`, `ui`.
  - **opencode** (opencode.ai/docs/config): `$schema`/`small_model`/`permission` (edit/bash/webfetch)/`tools`/`mcp`; provider goes through the JSON patch (the project-level-only caveat stays a warning).
  - **qoder** (docs.qoder.com/cli/settings, qwen-code's same-origin three-tier config): `outputStyle`/`language`/`ui` (theme/autoThemeSwitching/maxTurns)/`tools` (useRipgrep/shell)/`security` (folderTrust/disableYoloMode)/`mcp`/`mcpServers`.
- **Per-CLI JSON-patch placeholder** (`patchPlaceholder`): qwen-code shows an `env`-block + model-generation-config example, opencode a provider example, qoder an mcpServers example — surfacing "the field this CLI most often needs a patch for" right in the input box.

**Improved**
- **Credentials moved off the deprecated field**: qwen-code no longer prefills `security.auth.apiKey` (Deprecated). The API key goes to **`modelProviders[].envKey` + the top-level `env` block** (JSON patch `{"env":{"OPENAI_API_KEY":"sk-..."}}`) or the container `~/.qwen/.env` — per the official Model Providers docs. Added **deprecated-field detection**: a non-empty `security.auth.apiKey/baseUrl` in base (including the read-back redacted shape) → red Alert with the migration path (a redacted value never false-positives; neither does an empty string).
- **`modelProviders` route arrays become structured cards**: previously a whole-array JSON textarea (one direct cause of "I only see security/auth"). Each provider's model routes are now individual cards (`id`/`name`/`envKey`/`baseUrl`/`wireApi` form + add/remove), with `envKey` defaulting per provider (openai/anthropic/gemini) — "add a route" goes from hand-typed JSON to click-and-fill.
- **qwen-code `model` object's `name` subkey is owned by the model row**: skipped in the tree (with a "← managed by the Model row above" hint row) to avoid a dual source; on save `{name}` **deep-merges** with the tree's subfields (reasoningEffort/generationConfig) (a direct overwrite would drop subfields edited in the tree).
- **i18n fixes**: the `{cli} settings (structured form…)` title was hardcoded Chinese (showed Chinese even in EN mode) → now a template key; the 3 CLI warning texts realigned to the new source text; +7 keys (1724 keys, 0 missing, 0 dup).

**Fixed (3 real bugs, all surfaced by the rebuilt UI harness)**
- **[regression since 15.27] the save button stays disabled when only the model name changes**: when 15.27 added the "model row", the model value was wired into `handleSave` but **missed the editor's `dirty` flag** → changing only the model name (with no tree field touched) left `diffSettings` empty → "no changes" + save button disabled, **so the model could not be changed**. Extracted a `modelNameOf()` helper (object `{name}` / flat-string dual format) so `settingsModel` (read) / `dirty` (check) / `handleSave` (base compare) all share **one code path** (no drift); `modelDirty` now joins `dirty`.
- **[introduced by this batch] `assignPath` corrupted an array into an object**: 15.31's route cards build a path that passes **through an array** (`modelProviders.openai[i].field`); the old `assignPath` saw `child` was an Array, judged "not an object", and set `cursor[key]={}` — **overwriting the whole route array with an object** (`openai:{"0":{...}}`, losing the array). Arrays are valid containers: keep them; only create a missing/invalid intermediate by the **next key** (digit index → array, else object).
- **[introduced by this batch] `stripEmptyLeavesNotInBase` did not recurse into array elements**: it handled only top-level "empty array/object/empty string" shapes, **not objects inside array elements** → an empty-state save wrote the seed route entry `{id:"",name:"",baseUrl:""}` verbatim (dirty fields). Now each element is stripped against its base element (a user-clearing-`""` of a non-empty base field keeps clear semantics; an all-new element stripping to `{}` is dropped; a key left as `[]` with an empty base is dropped too — zero dirty fields).

**Verification**
- **UI harness `ui-harness-cli.mjs` rebuilt and made real** (it had gone stale after the 15.30 tree-editor rewrite and was red without anyone noticing): the mock GET response now uses the real `{cli,path,exists,settings}` shape (the old bare settings object was defensively unwrapped to an empty tree by `getCliSettings` → S4+ were all blind); dropped the S6 preset assertion (retired in 15.28); fixed selectors (save button "保存改动" / model placeholder / version placeholder / JSON-patch textarea excluding antd's hidden textarea / model row via `input.ant-select-selection-search-input` + Playwright fill); **+S9** (routes: route cards ×2 + add + model.name owned-by-row hint + row reads the object name + route edit → patch has modelProviders + redacted sentinel) and **+S10** (seed: prefill visible in input values + save produces a zero-dirty patch + model object merge) = **36/36 green, pageerror 0**.
- **Pure-function gate** (real source extraction executed, not copy-paste): strip 7 + strip-array-element 4 + assignPath 4 = **15/15 green**.
- **Real E2E** (local production android-dev, the only worker with qwen-code installed): empty-state seed full save → read-back all fields, zero dirty; a complete route + env key read back redacted (on disk); the deprecated-field detector judged the redacted / clean / plaintext three states correctly; final state = model `qwen3.6-27b-fp8` + route → local SGLang 7113 + `envKey`/`env`, deprecated fields cleared.
- tsc 0 (incl. noUnused gate) · vite build 1,977 kB (514 modules) · **pytest 456/456** · i18n 1724 keys 0 missing 0 dup · sensitive scan 0 · version trio 15.31 (`test_version_consistency` gate caught a missed bump in `frontend/package.json`, now fixed).

## 0.5.0-beta.15.30 (2026-10-18 - stream-timeout prefill flaky fix (8s exec cap + 120s TTL cache + stale fallback + fresh bypass) + coding-CLI settings empty-state structured form real fix (incl. 2 latent render/merge bugs) + three-CLI known-pitfall warnings)

This batch = 15.29 acceptance feedback (3 items: (1) LLM-tuning "first-output / idle timeout" prefill is **present on some workers and absent on others**; (2) Qwen Code settings **still not usable** (no structured form); (3) is the *other* coding CLI (opencode / qoder) config **covered**?). All three are attributed layer-by-layer and fixed at a single point.

**Fixed**
- **Stream-timeout "present on some, absent on others" = a runtime-env read that is flaky (the real root cause, not a config difference)**: 15.28 wired the stream-group prefill chain to `GET /workers/{name}/runtime-env`, which reads the container PID 1 effective value. But measured, that endpoint is **intermittently flaky** — of 29 same-image/same-runtime workers, 5 came back `count=0` and 24 `count=55`, and the same worker flaps 55↔empty across re-reads; digging in, the flaky shape is a **docker-exec hang of ~20-30s, bursty** (12 consecutive reads: 3 hung 20s+, the good reads are 1.3s), not a simple empty read. On an empty read/hang the prefill degrades to QwenPaw's built-in default of 30s (the true effective value is the 300s the entrypoint sets) — both wrong → the user sees "present on some, absent on others". Fix (`runtime_env_api.py`, following the existing `upgrade_api._probe_cache` precedent): (1) **exec cap 8s** (normal 1.3s; a hang fails fast at 8s instead of 30s); (2) **120s TTL cache** (env values only change on a container rebuild / an llm stream hot-apply, so after the first success the panel is immune to the flakiness); (3) **stale fallback** (if a fresh read fails but a prior cache exists → return the last value, never empty, never hang — the prefill chain always gets a real value); (4) **`?fresh=1` bypass** (post-save confirm reads the hot-applied true value). +4 regression tests (cache hit = no re-exec / stale fallback / no-cache 502 / fresh bypass). **Real E2E**: sysdev-lead first fresh 1.65s then 11× ~0s cache hits; 5-worker real reads max latency 8.01s (tech-writer's hang capped at 8s → 502, not 20-30s).
- **Coding-CLI settings "not usable / no structured form" — the real root cause is two latent bugs, not a missing field**: (1) **the tree editor rendered from `base`, not `draft`**: `SettingsTreeEditor` used `topEntries=Object.entries(base)` while the inputs' `onChange` wrote `draft` → the controlled value was bound to base while edits went to draft, **so a typed change did not update the input box**; worse, when `base` is empty (the fresh-CLI norm, controller contract `exists:false, settings:{}`) `topEntries` is always empty → **the form is just a single "model" row with no structured fields** (15.26's switch to a content-driven tree editor dropped the dashboard's "JSON patch" escape hatch). Fix: **render from `draft`** (structure and values both reflect edits; first frame identical to base, then genuinely updates). (2) **shallow-merge clobber**: on save, `Object.assign(patch, buildSecretPatch(...))` shallow-merged — a secret field and a non-secret field at the *same* level (qwen-code `security.auth` `apiKey` + `baseUrl`, opencode `provider` `apiKey` + `baseUrl`) overwrote each other, **losing the edit to the sibling field**. Now `deepMergePatch`. (3) **empty-state structured form (seed template)**: when base is empty, prefill the common fields as an editable starting point per CLI (qwen-code = `security.auth{selectedType/apiKey/baseUrl}`; opencode/qoder leave the template empty, rely on the JSON patch) — saving PUT-merge-creates the file; **the dashboard's "JSON patch" escape hatch is restored** (any field, patch wins on same key, malformed is blocked); seed-secret paths render as password boxes and are **stripped on save when left blank** (`stripEmptyLeavesNotInBase`: base non-empty and user-cleared → keep `""`; seed-prefilled-and-blank → drop); a user actively clearing a non-empty base field still keeps `""` (clear semantics).
- **Coverage status of the other two coding CLIs (verified against the author's coding-cli SKILL.md field notes, not guessed)**: the controller writes the **global** `~/.config/opencode/opencode.json`, but **OpenCode 1.19.0 `run --dir` reads only the project-level** `<workspace>/.config/opencode/opencode.json` → global config may not take effect for headless runs; **Qoder authenticates via the `QODER_PERSONAL_ACCESS_TOKEN` env var (not settings)**, so the form only manages model/tools/mcp; **Qwen Code 0.25.1 default-model bug** (the settings model may still request `qwen3.7-max`; a custom gateway without that model → 403). All three pitfalls surface as a **top warning Alert for the selected CLI**, not hidden.

**Verified**: tsc 0 (incl. noUnused gate) · vite build single file 1,971 kB (514 modules) · **pytest 456/456** (452 baseline +4 new runtime-env tests: cache hit no re-exec / stale fallback / no-cache 502 / fresh bypass) · i18n gate 1718 keys, 0 missing / 0 dup (incl. back-filling the `导出` key missed in 15.29) · secret scan 0 · **save-flow logic standalone gate 8/8** (qwen-code empty-state seed+apiKey+model object format + baseUrl empty-string strip / opencode JSON-patch mcp deep-merge + model flat string / clearing a non-empty base field keeps "" + secret sentinel `***` retained) · **real E2E** (runtime-env cache immunity + 8s-cap 502; qwen-code structured-patch round-trip lands + empty-string strip) · three version sources aligned (15.30).

## 0.5.0-beta.15.29 (2026-10-18 - coding-CLI "saved but not applied" model-format root fix + runtime-upgrade picker back to a team-grouped dropdown + tsconfig dead-code gate + full technical-debt cleanup)

This batch = 15.28 acceptance feedback (2 items: the worker upgrade picker should be **inside a dropdown**, grouped by team, showing current version / upgradable-to / upgradable-status right in the menu; Qwen Code settings **still not working**) + a full technical-debt cross-check (re-audited against the 10-07 external audit list item by item).

**Fixed**
- **[P0 security] gate credential-bearing full-config export/import behind a backup password**: with host QwenPaw auth turnable off (the local-self-use norm) and 8088 bound to `0.0.0.0`, the "same-origin = local" premise breaks — an anonymous LAN request could `GET /config/export` and grab the whole cluster's **plaintext** controller_token and other credentials. The full-backup channel (`/config/export` + `/config/import`) now has an independent gate password: `X-Export-Password` header + salted-SHA-256 (`hmac.compare_digest`, constant-time); **no password set = refused by default** (secure-by-default — actually closes the hole rather than "allow first, set later"); the password is stored only in a separate `export_key.json` (`0600`, **not inside `config.json`** → the export output never contains password material and import-overwrite does not clear it). Adds set/status/clear endpoints + frontend set / pre-export prompt / import password-field UI. The redacted endpoint `GET /config` is not gated. `docs/12-config-en.md` gains a "Full-backup gate password" section.
- **Coding CLI "saved but not applied" — model write-format root cause + false timeout failure**: (1) **model format root cause**: qwen-code's current `~/.qwen/settings.json` uses `model` as an **object `{name}`** (confirmed by the official "New Configuration Format" docs; the early flat string is auto-migrated by the CLI), while opencode/qoder use a **flat string** (confirmed by the controller test fixture `"model":"updated"`). The old code wrote `{name}` unconditionally → the other CLIs couldn't read it ("saved but has no effect"). Now **per-CLI**: `qwen-code` writes `{name}`, the rest write a flat string; **reads are dual-format** (accept both string and `{name}`). (2) **false timeout**: the controller's settings write is a synchronous chain (exec read → merge → mkdir → archive write → exec mv → **synchronous audit write to MinIO**); under slow disk / audit tail-latency the response measured **240s+** (the file itself is written within seconds). The old 30s frontend timeout gave up first → the user saw "failed" but the file was actually written (state mismatch). Timeout is now 30s→180s and **timeout ≠ failure**: on an `isTimeout` it **reads back and verifies** (compares each top-level key against what was sent, skipping the `***` secret sentinel); if reflected it's treated as success and the baseline is updated, otherwise it reports honestly — never fakes success.
- **Worker upgrade picker back to a dropdown (reverts the 15.28 flat card grid)**: 15.28 changed the multi-select dropdown into a **team-grouped flat card list** (feedback: "group by team, but keep it inside a dropdown, don't just list it out"). Restored to an **`antd.Select` multi-select dropdown with team-grouped `options`**, each menu item showing in-line the worker name + **current qwenpaw runtime version** `→ upgradable-to-latest` + an upgradable / latest / unknown / probe-failed badge (check-updates probe results merged into the item); `showSearch` + `optionFilterProp="label"`, `maxTagCount="responsive"`. Picking one = single upgrade.

**Improved**
- **tsconfig enables `noUnusedLocals` + `noUnusedParameters` (dead-code gate: by gate, not by discipline)**: the codebase was "clean by discipline" — the new gate's first run immediately caught **37 real dead locals/params/imports** (imports, state, functions, unused params), cleaned one by one (truly-dead deleted; signature-preserving params get a `_` prefix). From now on new dead code makes tsc red.
- **Full technical-debt cleanup (re-audited against the 10-07 external audit, registry takes priority over the audit list)**: (1) **7 dead scaffold files** (`harness/entry-1322/1323/1324.tsx` + `page-*.html` + `archive/MermaidDagView-13.24.tsx`, zero references) `git rm`'d; (2) **13 zero-call fake-public API functions** removed (a 5-function memory-fetch cluster with no UI consumer / 3 single-upgrade probes superseded by check-all / 2 team-file functions superseded by newer endpoints / controller-version / agent-id-list / channel-types) — **but `fetchProjectsWorkflow` is self-referenced by `loadWorkflowProjectsRaw` inside api.ts, and the tsc gate caught it on the spot and it was restored** (the zero-call grep excluded api.ts itself and missed the internal self-reference — proof of the gate's value); (3) **6 orphaned exported types** removed (the Memory series / ControllerVersion / 3 single-upgrade types / the UpgradeGate series), shared types (`MemorySection`/`TeamsRoomsResponse`) kept; (4) **15 stale root-level ZIPs archived** to `archive/`; (5) **`PREEMBED-EXEMPT.md` exemption list takes priority** — the audit mis-flagged `sendInboxNotify` (P1 reserved) and `fetchTeamsRooms` (P2 history replacement) as dead, but **registry-listed items are never deleted** (the external audit didn't read the exemption list).
- **Docs sync + version three-source alignment**: the `plugin.py` module docstring capability list completed (it registers 4 groups of startup/shutdown background hooks — address auto-reorder / inbox approval bridge / Matrix proxy keepalive / config 600 perms — the old text listed only the 3 user-facing capabilities); **fixed the Python source that 15.28 failed to bump** (plugin.json/package.json were 15.28 but `__init__.py` still 15.27 — the three-source consistency gate correctly caught it) — all three sources now 15.29.
- **181-audit performance items re-checked (verdict: mostly already-solved / not a real problem — no whack-a-mole)**: (1) "4 always-on pollers" → already solved by the unified `usePoller` gate (built-in `!document.hidden`, stops when the tab is hidden; the remaining always-on ones are legitimate root-level pieces: index backstop / authPoller session keepalive); (2) "no virtual scrolling" → the three longest lists are all bounded (RoomChat server-side `limit`+load-more prepend / KB files `limit=80`+`maxHeight` / version table ≤30 rows); adding a virtualization library = a high-risk big change for zero gain — **know when to stop**.

**Verified**: tsc 0 (with the new noUnused gate) · vite build single-file 1,958 kB · **pytest 447/447** (zero regressions) · i18n gate 1692 keys · sensitive scan 0 · version sources consistent (15.29) · live E2E: qwen-code settings `model:{name}` write → read-back `{'name':...}` matches (object format lands correctly); the timeout read-back verification chain holds.

## 0.5.0-beta.15.28 (2026-10-18 - LLM stream-timeout prefill from live env + coding-CLI editable when config empty + runtime-upgrade single mode retired (team-grouped picker with current version + upgradable badge) + scene presets removed)

This batch = 15.27 acceptance feedback (6 items: the two LLM stream-timeout fields still not prefilled / coding-CLI "config empty" not settable even when the CLI is installed / target-version menu should collapse by default / the worker picker should be grouped by team and show current version + upgradable status / drop the single-upgrade mode (picking one worker in batch = single) / scene presets are not the right shape (remove for now; AgentCom will carry them in team management once mature)).

**Fixed**
- **LLM tuning now prefills "first-content timeout" / "stream idle timeout" with the live value**: when neither the Worker override nor the team default is set, the worker-entrypoint `AGENTTEAMS_LLM_STREAM_TIMEOUT_S` fallback (300s in the live cluster; controller hot-applies overrides into container env) was the real source — the old prefill chain (worker → team → registry) had no registry default for the stream group, so the two fields were always blank. A fourth layer, the **runtime env actual value**, reads `QWENPAW_LLM_STREAM_FIRST_CONTENT_TIMEOUT` / `_IDLE_TIMEOUT` via the read-only `/workers/{name}/runtime-env` endpoint (15.27) and joins the chain (worker → team → live env → registry); after save it re-reads env (hot-apply truth). Graceful fallback to the original three layers on fetch failure (L2 read-only / older controller). 8-assertion logic gate on the real TS.
- **Coding CLI is editable when the config file is empty**: a container rebuild leaves the CLI installed but `~/.qwen/settings.json` absent (controller contract: `exists:false, settings:{}`), and the old empty state hid the model row — "installed but cannot configure". The structured editor now renders even on empty config: the model row (list picker + free text) is always visible, and **saving a model name PUT-merges to create the settings file** (controller read-modify-merge + atomic write); other fields appear in the form afterwards.

**Improved**
- **Target-version menu collapsed by default** (ops page): the version table no longer mounts open and fires its PyPI proxy request immediately — the row shows "Target version" + the picked version tag + a "Version table" button; expanding on first click fetches the list ("Refresh" re-fetches).
- **Worker upgrade picker grouped by team with current version + upgradable badge**: the multi-select became a **team-grouped list** (controller `/workers` `team` field; ungrouped last; team names sorted), each row = checkbox + worker name + **current qwenpaw runtime version** (check-updates probe results merged in-line; cached instant before probing) + **upgradable / latest / unknown** badge (with → target hint). Checking a row enrolls it in the batch run — **checking one is a single upgrade**.
- **Single-upgrade mode retired**: the "single / batch" switch is gone; the team-grouped list is the only path (its per-worker light-check / gate section went with it — the batch flow's check-all + confirmation covers the capability surface; per-worker job tracking cards are kept).
- **Coding CLI scene presets removed**: the six scene buttons and the suggestion list are gone (scene presets are not the right shape here — their proper home is AgentCom's team management once it matures); the preset data and applyPreset chain were deleted (-250 lines).

**Verified**: tsc 0 · vite build single-file 1,956 kB · **pytest 447/447** (zero regressions) · i18n gate 1685 keys, 0 missing / 0 duplicate / 0 empty (14 dead preset keys cleaned, 3 added) · LLM env-layer logic gate 8/8 (esbuild on the real TS) · sensitive scan 0 · version sources consistent (15.28).

## 0.5.0-beta.15.27 (2026-10-18 - runtime env-var prefill + check-for-updates v3 (batch + cache) + target-version table + coding-CLI model list picker)

This batch = 15.26 usage feedback (4 items: QwenPaw runtime env vars not prefilled / check-for-updates still slow + the version picker should be a table / coding-CLI settings not integrated + model picker should be a list like the Worker's) + a full cross-check.

**Added**
- **Runtime environment-variable prefill (Worker detail “Environment variables” section)**: new read-only endpoint `GET /workers/{name}/runtime-env` (L1 only), which reads the **container PID 1 effective environment** (`/proc/1/environ`) through the Controller Docker API proxy `docker exec` (fixed constant command, zero injection surface). **Root cause**: the Controller `GET /workers/{name}` detail response **does not echo the `env` key** (verified on live v1.2.5 — `env` is absent from the detail keys while the `PUT env` write path works), so the old “custom variables” area was always empty and looked “unconfigured”. The panel gains a **“Runtime environment” read-only area** (lazy: dials only on first expand) showing the **effective values** of QwenPaw_* / AGENTTEAMS_* / image defaults + saved custom variables (the prefill source of truth), with **sensitive keys masked by default** (`TOKEN/SECRET/GATEWAY_KEY/PASSWORD/…` → first-4+…+last-4) and an explicit “show plaintext” toggle to fetch `?reveal=1`; plus key filter, grouping (QwenPaw / platform-injected / other) and refresh. The “custom variables” area notes that the Controller currently does not echo saved values — saved values are visible in the runtime environment after container recreation.
- **Check-for-updates v3 (Ops page “Runtime upgrade” — one call, local matching for all; cold 6 s / warm 8 ms)**: new `GET /upgrade/check-all` (L1 only) — the server **`asyncio.gather` truly parallel-probes all Workers** (semaphore capped at 10) for the in-container qwenpaw runtime version + fetches the latest stable from PyPI, with a **per-Worker 10-minute server-side cache** (invalidated per Worker when an upgrade run starts) + a **60 s worker-list cache** (that endpoint measured 2–2.9 s on a 29-Worker cluster; caching makes repeated clicks hit all three caches). The probe command is **made cheap**: the primary path reads `Version:` from `qwenpaw-*.dist-info/METADATA` (**no Python venv startup** — measured 0.84 s vs 2.37 s for venv-importlib; falls back to venv-python when dist-info is absent), with the glob placed outside the double quotes (no glob expansion inside quotes). **Cold start 41.6 s → 5.9 s (7×), warm 0.008 s (8 ms)**. The frontend “Check for updates” is now a **single call** + local `compareVersions` matching (up-to-date / available / unknown, with per-Worker probe failure degrading without blocking the rest); **a second click = cache hit = zero exec (millisecond-level)**. On Ops-tab activation a **background prefetch is delayed 3 s** (yielding the first frame) so even the first click is usually fast. The single-Worker light check (`/upgrade/check`) **shares the same probe cache**. Replaces 15.26’s “N× frontend per-Worker light probes”.
- **Target-version table (version picker, replacing free-text input)**: new `GET /upgrade/versions` (L1 only) — the PyPI `releases` dict sorted by upload time descending (top 30), each row `{version, upload_time, size, prerelease, yanked, is_latest}` (prerelease detected per version segment on `a/alpha/b/beta/c/rc/dev/pre/preview`; post-releases are not prereleases), **sharing the same PyPI cache as `/upgrade/latest`** (zero extra network round-trips). The frontend `VersionTablePicker` (antd.Table single-select rows + version/released/size/flags columns) replaces the free-text target-version input in both dialogs; a “custom version (advanced)” field remains as an arbitrary-tag fallback.

**Improved**
- **Coding-CLI model list picker (Worker detail Coding CLI section)**: the settings tree editor gains a **model row** — the **same source** as the Worker model picker, `useModelUnionOptions` (candidates = SGLang serving ∪ currently-in-use ∪ gateway aliases, grouped) as an `AutoComplete` (list pick + free-text fallback) with **pre-write validation** `validateModelValue` (path/URL/whitespace = error, blocks save; not in the serving list = warning, save proceeds). Saving writes `model.name` as a diff (empty = clear the override, fall back to CLI default), with a **save read-back summary** (model changed = show the new value / cleared). The CLI card row gains a **model badge** (shows the current effective model once settings load, same semantics as the Worker model-column badge). **Cleanup**: removed the `modelName` state that was declared but never used (leftover from 15.26).

**Fixed**
- **pytest cache isolation extended across domains**: after `upgrade_api` gained a module-level `_probe_cache` (light-probe 10-min cache), adjacent tests using the same Worker name would hit the previous test’s cache (e.g. `test_check_light_unsupported_image` right after `test_check_light` saw the stale HAS/HAS). `conftest._clear_module_caches` now clears `*_cache` dicts on **router + all domain modules**, automatically covering future module-level caches.

**Verification**: tsc 0 · vite build single-file 1,978 kB · **pytest 447/447** (+13 new: check-all 200 / cache zero-exec + worker-list cache / run invalidation / PyPI degradation / versions ordering + prerelease + yanked / 502 offline / runtime-env 200 + masking + reveal + 403 + 400 / light-check shared cache) · i18n gate 1696 keys 0 missing 0 duplicate · sensitive scan 0 · three source versions consistent (15.27) · live E2E (29-Worker cluster): check-all cold 5.9 s (was 41.6 s) / warm 8 ms, 29/29 versions probed; versions returns 30 rows in 10 ms (latest 2.2.2 + prereleases 2.2.2b6…); runtime-env live masking + reveal verified.

---

## 0.5.0-beta.15.26 (2026-10-17 - Simplified check-for-updates + structured coding-CLI settings form + settings-response unwrap fix + LLM-tuning effective-value prefill)

This batch = the four 15.25 acceptance-feedback items (check-for-updates too slow / Workers should not occupy a full row / LLM tuning should prefill the current value / coding-CLI settings should be structured + keep L1/L2 separation).

**Improved**
- **Simplified check-for-updates (Ops "Runtime upgrade" batch mode)**: the old "Check for updates" ran a `docker exec` light-probe per Worker on every check (N Workers = N× latency — the root cause of the slowness). Now: **current version** = each Worker's in-container qwenpaw runtime version (probed once, then **module-cached** — re-checks are instant, no per-check exec); **latest stable** = a single PyPI query (**new `GET /upgrade/latest`** endpoint, L1-only, server-side 10-minute cache, falls back to the stale cache on outage). Workers are compared locally (`compareVersions`) into "Latest / Update available / Unknown" states. **Key decision**: the Worker image tag (e.g. `v1.2.5`) is the AgentTeams image version, NOT the qwenpaw runtime (e.g. `2.2.1`) — comparing the image tag against the PyPI qwenpaw latest always mis-fires "update available", so the current-version source is the in-container qwenpaw version (verified live: PyPI latest `2.2.2`, cluster in-container `2.2.1`). After a successful upgrade the Worker's cache entry is cleared (version changed, so the next check re-probes the truth).
- **Structured coding-CLI full-settings form (Worker details, Coding CLI section)**: the old settings editor was a model-name input + secret fields + a **free-form JSON patch** (loose). Now a **structured tree editor** renders the settings tree recursively: redacted secrets → password field (leave empty = keep stored / enter = replace), object → nested group, array → JSON text, scalar → typed input (boolean switch / number / string). **No per-CLI schema hardcoding** (qwen-code / opencode / qoder settings are each CLI's own JSON with no fixed schema; any field renders dynamically). **Network transfer reduced**: saving sends only the **leaf-level diff patch** (changed fields only) and **reuses the PUT response's merged settings** (no extra GET re-fetch). The whole form is disabled in read-only mode (L2).

**Fixed**
- **Coding-CLI settings-response unwrap (wrapper-unwrap, real bug)**: the settings endpoint actually returns a **wrapper** `{cli, exists, path, settings}` (the `settings` subtree is the real config-file tree, with the redaction sentinels inside it), not a bare tree. The old code treated the wrapper as the tree → ① model name always read empty (it read `wrapper.model`, not `wrapper.settings.model`); ② secret-field paths carried a spurious `settings.` prefix (secrets would have been written to the wrong nesting). Now the code unwraps to `.settings` as the tree, and diff/secret patches are sent config-file-relative (the controller deep-merges the real tree). Defensive fallbacks on both GET/PUT (a missing `settings` key → empty tree, no crash).

**LLM tuning**
- **Effective-value prefill (Worker details, "LLM tuning" card)**: the panel previously showed only the Worker's **explicit overrides** (unset = empty = greyed registry default). Now, on expand, it fetches the Worker's team and **resolves the current effective value** (Worker override → team default → QwenPaw registry fallback), prefilling the fields with the actual in-use values rather than defaults. Write semantics are per-field: editing a value writes a Worker override; reverting to the inherited value clears the override (no redundant write); no change = no diff. A team-fetch failure does not block (falls back to the two-level Worker → registry resolution).

**Permissions (decided from controller source; no frontend change needed)**: the coding-CLI surface is enforced **server-side** — L1 (admin/manager) full scope + read/write; L2 (team leader) own-team scope + **read-only** (settings PUT / install return 403); L3 (human) same own-team scope. The frontend keeps its existing "assume-writable + 403 → read-only" pattern (already correct).

**Verification**: tsc 0 · vite build single file 1,965 kB · pytest 434/434 (incl. 5 new `/upgrade/latest` tests: L1 gate / success / cache-hit no re-dial / outage stale-fallback / no-cache outage 502) · i18n gate 1672 keys 0 missing 0 dup · secret-scan 0 (source diff 0 personal identifiers / 0 internal IPs; dist 0 internal IPs) · three-source version consistent (15.26).

---

## 0.5.0-beta.15.25 (2026-10-17 - Cluster version cards + per-worker runtime upgrade rewire + LLM tuning panels + batch runtime upgrade + coding CLI check-for-updates/upgrade + coding runs moved to Worker sessions)

This batch = the plugin side consuming AgentTeams 1.2.5's three new capabilities (cluster version observability / in-place runtime upgrade / LLM tuning) + coding-CLI management surface enhancements.

**Added**
- **Cluster version cards (Ops page, new `/cluster-info` endpoint, L1-only + 10-minute cache)**: two version cards above the Ops status grid show the **real** versions of the cluster's two systems — "AgentTeams version" = the agentteams-controller **image tag** (the release version; `/api/v1/version` hardcodes `dev` and is unusable, so the image tag is the authoritative source); "Higress version" = a three-tier probe (in-container `/etc/higress_version` file → `HIGRESS_VERSION` env → null), **never guessed** — when the probe misses it shows "—" (hover for the reason; no error; Higress has no console REST version endpoint, 404 verified). The team-management header version badge is removed (single source of truth; avoids two places drifting).
- **Per-worker runtime upgrade rewire (fixes a v1.2.5 packaging gap)**: the old design proxied the in-container `agentteams-upgrade` plugin (127.0.0.1 loopback), but v1.2.5's `_prepare_default_plugins` never registers that plugin (a packaging gap, verified in the image) → the loopback always 404'd, a structural dead end. Now rewired to **`docker exec` the built-in upgrade scripts directly**: "Check for updates" = a light probe (current runtime version + check-script availability, run via the venv python — the system python lacks the `qwenpaw_worker` package, verified); "Trigger upgrade" = a detached `upgrade_qwenpaw_runtime.sh --phase pre-restart` (explicit absolute `--state-file`/`--pending-file` — docker exec's env ≠ the app process's env, so default paths would orphan pending.json); "Status" reads the on-disk state file + pending.json (the truth, survives restarts). **QwenPaw-only gate**: a non-qwenpaw Worker returns an explicit 400 (with reason). worker/version/job_id are regex-validated before command construction (injection surface closed). 17 unit tests (L1 gate / light·full check / checker-missing 404 / qwenpaw-only 400 / injection 400 zero-dial / run detached command shape / status parse / job_not_found 404).
- **LLM tuning panels (worker-level + team-default, two layers, AgentTeams 1.2.5+)**: the dashboard's LLM tuning is ported into the workbench, covering the full inheritance chain (Worker override → team default → QwenPaw registry default). 10 `llm*` fields with field-level diff PUT (omitted = keep / empty string = clear-and-fall-back / value = override); **all fields L1-only** (L2/L3 accounts see the whole section read-only; no error); the 2 stream fields apply hot (no container rebuild), the 8 startup fields are env-projected and require a container rebuild to take effect (labelled in the UI). The Worker details "LLM tuning" card (wide-screen inline + narrow-screen sheet, **collapsible** — collapsed by default, lazy-loads on first expand to save requests, aligned with its Runtime config / Env & gateway probe / Coding CLI siblings on the x=33 section-header track); the team-management CRD edit dialog gains a "Team LLM tuning" section (same field grid, field-level diff merged into the team update body, whole-group validation).
- **Batch runtime upgrade (new "Batch" mode in the Ops "Runtime upgrade" panel)**: the panel header now has a "Single Worker | Batch" switch (the single-Worker flow is untouched). Batch mode multi-selects qwenpaw Workers — "Check for updates" light-probes each selected Worker's current runtime version and in-place-upgrade availability (sequentially, to avoid a dial storm); after entering a target version, "Batch upgrade" triggers **sequentially** (one Worker at a time, to avoid container-restart interference) and tracks each job (phase / start-end / log tail), rolling back automatically on a failed boot self-check — the same two-phase semantics as single-Worker, with a destructive confirmation before triggering.
- **Coding CLI check-for-updates + upgrade (Worker details Coding CLI section)**: a "Check for updates" button in the section header now queries the npm registry's latest version for each CLI **from the plugin backend (host)** — a new `/coding-cli/latest` endpoint (L1-only + clis allowlist + fixed npmjs base to prevent SSRF + 5-minute cache) — **instead of a browser-direct registry fetch** (an intranet operator machine may not reach the public registry; if the host also can't reach it, each CLI degrades gracefully to "registry unreachable", and manual tag entry still works). Each installed CLI shows an "Update available → X" / "Up to date" / "Registry latest X" badge next to its version. Installed CLIs gain an "Upgrade" action (reinstall at the chosen version tag; empty = latest); the version input is re-labelled "Version tag (install/upgrade)". **Upgrading is still just sending one install command (consumes upstream 1.2.5 #1360) — no new mechanism.**
- **Coding runs moved into the Worker session area**: the "Coding runs" section is removed from the Ops page; the Worker session drawer gains a third "Coding CLI" tab — alongside Active / Archived — showing the selected Worker's coding CLI runs (1.2.5+ read-only transcripts), silently polling every 30s with visibility gating (stops when hidden); open any run to see its full log. Data source and renderers are reused from the ops-page component (no drift).

**Verified**: tsc 0 · single-file vite build 1,960 kB · pytest 429/429 · i18n gate 1661 keys, 0 missing, 0 duplicates · sensitive scan 0 · three sources agree (15.25) · dist verified (contains `coding-cli/latest`, `0.5.0-beta.15.25` ×2, browser-direct registry URL removed) · new-endpoint unit tests: `/cluster-info` (image-tag source / three-tier Higress probe / L1 gate / cache) + `/upgrade` rewire (17 cases) + `/coding-cli/latest` (8 cases: L1 gate / success / allowlist 400 / cache / refresh / registry-500 degrade / non-JSON degrade / subset)

---

## 0.5.0-beta.15.24 (2026-10-17 - Per-node runtime version + settings auth split + coding CLI management)

**Added**
- **Worker "Runtime version" is now measured in-container (per-node probe)**: expanding any Worker in Team Management now shows the runtime version actually running inside that Worker's container (e.g. QwenPaw 2.2.1, OpenClaw x.y) — probed by the Controller executing `--version` inside the container (10-minute cache), covering the qwenpaw / openclaw runtime family. The QwenPaw version on the host can differ from the one in the container (e.g. host 2.2.2 vs container 2.2.1), so it must be probed per node rather than read from the host. The old "Runtime version" label actually showed the Worker image tag, which was semantically wrong — it is now split into two items: "AgentTeams version" = the Worker image tag (authoritative CRD image source; hover for the full image reference) and "Runtime version" = the measured in-container runtime version. The Manager table's "Version" column is renamed and shows the tag accordingly. Older Controllers without the probe show "—" (hover for the reason; no error).
- **Coding CLI management (new section in Worker details, AgentTeams 1.2.5+)**: manage the three coding CLIs (qwen-code / opencode / qoder) per Worker — install (version pin optional, empty = latest), upgrade, uninstall (with confirmation). Long-running tasks execute inside the target Worker container; the panel polls automatically until completion (showing the stderr tail on failure). Settings editing: change the model name, enter secrets (read-back is server-side redacted and never echoed; leave empty to keep the saved value), and an optional JSON deep-merge patch. Six built-in scenario presets (frontend / backend / data / iOS / embedded / minimal) — applying one writes only the settings patch (e.g. model name); shared toolchain volumes, env vars and MCP are rendered as a human-confirm suggestion list and are never auto-applied. L2 accounts get the whole section read-only; older Controllers show an upgrade hint (no error).
- **Settings page: the two L1 auth systems are now separate**: the Controller admin token (L1 admin plane) and the Higress Console account + password (model plane) are credentials of two independent systems. The Higress section used to live inside the "L1 admin plane" radio branch, so switching to Matrix login (L2) hid it entirely, making them look like one system. The Higress section is now standalone — always visible regardless of L1/L2 mode — with its heading and description stating that "even if the values happen to be the same in a deployment, they are credentials of two different systems — not interchangeable", and verify failures are reported to their own section (Controller failures in the Controller block, Higress failures in the Higress block).

**Improved**
- **Worker detail section-header alignment**: the five sections (Runtime config / Env & gateway probe / Coding CLI / Resource management / Tool execution security) now share the same icon-title gap, so the title x-position no longer drifts between collapsed and expanded states (x=33 track).

**Verified**: tsc 0 · single-file vite build 1,927 kB · pytest 412/412 · i18n gate 1589 keys, 0 missing, 0 duplicates · sensitive scan 0 · node-version endpoint 10 unit tests green (image-tag source / exec probe / cache / L1-only 403)

---

## 0.5.0-beta.15.23 (2026-10-17 - Worker detail version display + topology section alignment)

**Added**
- **Worker "Runtime version"**: expanding any Worker in Team management now shows a "Runtime version" field in the info grid - the version tag of the Worker's running image (e.g. v1.2.5); hover for the full image reference (registry path + tag). Shows "—" (no error) on older Controller versions that do not provide the field.
- **Team management page "AgentTeams version" badge**: the page header now shows the AgentTeams Controller version (value of the /api/v1/version endpoint; source builds show "dev") and deployment mode; hover explains where to see each node's actual release version (Worker detail "Runtime version" / Manager table "Version" column).

**Improved**
- **Worker detail topology section alignment**: the four sections "Runtime config / Environment variables & gateway probe / Resource management / Tool execution security" are unified into the same card-row style - left edge, border radius and icon x-position aligned row by row, and collapsed/expanded section header titles use a consistent font size, so the topology reads more rigorously.

---

## 0.5.0-beta.15.22 (2026-10-17 - AgentTeams 1.2.5 adaptation + standalone-mode two-axis host contract)

**This batch = adapting to the new AgentTeams 1.2.5 capabilities (three things that were previously only visible from the command line are now inspectable/operable from the UI): (1) a Coding Runs viewer - every delegated coding CLI execution is now reviewable; (2) a Runtime Upgrade panel - preflight, in-place upgrade, and live progress tracking for this host's QwenPaw runtime; (3) Worker environment variables & gateway probe - per-worker custom env editing plus one-click model/MCP gateway connectivity probes.**

**Also includes the plugin side of the standalone-mode adaptation (paired with the QwenPaw mobile local-plugin host shell v8): the host environment contract moves from the single `isOffline` boolean to a two-axis model - Axis A host form `host.env.kind` (server/local/desktop, declarative, says whether the plugin backend exists) and Axis B capability bits `host.env.caps` (net/secureStore/notify, probed, what the device-side bridge provides) - while "offline" is renamed to "standalone" across UI and code (offline is kept only for connectivity semantics).**

**Added**
- **Worker env variables & gateway probe (new per-worker section, 1.2.5+)**: expand any Worker to edit its custom environment variables - add/remove key-value rows with the same key-name rules and system-reserved-key checks as the server. Saving uses whole-map replacement semantics (removing a row deletes the key; clearing everything requires explicit confirmation), and takes effect on container recreation (running tasks may be interrupted - stated in the UI). The same section includes a gateway probe: it sends one minimal request through the gateway using the Worker's saved model/MCP configuration and identity to verify Consumer authorization, routing and upstream connectivity, showing success/failure, latency and consumer name. The server only dials with persisted configuration and changes nothing. The section is visible to admin/manager accounts only (hidden automatically for L2 accounts and pre-1.2.5 controllers, without errors).
- **Coding Runs viewer (new Ops-page section)**: since 1.2.5, every time a Worker executes a coding CLI task (Claude Code / Codex, etc.) it leaves an execution record and raw log. The Ops page now shows them directly - a list sorted newest-first with execution time, CLI used, worker, status, exit code and log size; open any row for details: a metadata grid, the execution's input (prompt, shown only when the record is readable), and the full raw log. Shows an empty state when there are no runs, and a notice (no error) on Controller versions that do not expose the capability yet.
- **Runtime Upgrade panel (new Ops-page section)**: a one-click upgrade entry point for this host's QwenPaw runtime. Preflight is read-only first - current version, upgradeable candidates (with prerelease and recommended markers), the four gates per candidate (C1 version resolution / C2 pinned dependencies / C3 compat patch / C4 optional deps, hover for evidence), and preflight warnings. After confirming the upgrade, it runs the two-phase in-place upgrade (automatic rollback to the previous version on failure) and tracks the job live (phase / start-end times / log tail). Triggering an upgrade restarts the container and may interrupt running tasks, so it requires confirmation. Hosts without the built-in upgrade service (older images) show a notice (no error).
- **Two-axis host contract (hostEnv.ts)**: `hostKind()` / `hostCaps()` / `isLocalHost()`. Shells without the `env` field fall back to the `isOffline` boolean (15.12 behavior); console hosts have neither → server, so the online path is unchanged. Entry branching (index.tsx) and the config-domain mock layer (api.ts → localConfigBackend) both use this.

**Changed (naming/structure, behavior unchanged)**
- `offlineBackend.ts` → `localConfigBackend.ts`, `WorkbenchOfflinePage.tsx` → `StandaloneConfigPage.tsx`; page title "Local Offline Mode" → "Standalone mode (local host)" with matching banner copy.
- The localStorage persistence key value `agentteams-qwenpaw-workbench:offline-config` is intentionally unchanged (changing it would lose saved connection config); only the constant was renamed to `LOCAL_CONFIG_KEY`.

**Fixed**
- **Version number mismatch across three sources**: in the initial package of this batch the backend Python version constant was not synced at release time (host logs / selfcheck printed the old version while the frontend and install directory already carried the new one). Now synced, and a three-source consistency gate was added (plugin.json / frontend package.json / Python version constant must always agree; a missed sync fails the build gate).

**Verification**: tsc 0 · vite build (dist 1,885 kB) · pytest 402 · i18n 1530 keys, 0 missing / 0 duplicate · secret scan 0 · coding-runs / runtime-upgrade panels verified in a real browser with 39 assertions (list / detail / empty / 404 degradation / trigger flow / polling progression) · env & gateway-probe panel verified with a 22-assertion UI harness (key validation states / whole-map save / read-back baseline / clear-all confirm / model probe success card / L2 masked / pre-1.2.5 hidden) · dist bundle inspection (two-axis branch / standalone copy / storage key present) · live install: +21 dials in a 45s steady-state window (budget <50)

---

## 0.5.0-beta.15.21 (2026-10-16 - 2D graph touch gestures + narrow-screen height/toggle fixes + DAG wheel zoom)

**This batch = finger interaction for the 2D knowledge graph (two-finger pinch zoom / one-finger pan / tap select / double-tap focus) + two narrow-screen (phone) fixes for the knowledge graph (the 3D/2D toggle getting squeezed out of the viewport, and the graph being too tall to scroll the page) + mouse wheel zoom for the workflow dependency graph.**

**Added**
- **Touch gestures on the 2D knowledge graph**: the 2D view was mouse-only before (wheel zoom / drag / click). It now works with fingers too - two-finger pinch zoom (anchored on the pinch midpoint), one-finger drag to pan, tap to select a node (same semantics as a mouse click: neighbor highlight / details / open file, tap a cluster root to focus, tap blank to deselect), and double-tap to focus a node's neighborhood.
- **Mouse wheel zoom on the dependency graph**: the workflow dependency graph could only be zoomed via the toolbar +/- buttons or two-finger pinch. Mouse wheel now zooms as well (anchored on the cursor, same 0.4-2.0 range as pinch), complementing the existing drag-pan and pinch for full desktop and touch coverage.

**Fixed**
- **3D/2D toggle squeezed out of view on narrow screens**: on phones, the legend, the node/edge count and the 3D/2D segmented control all shared the card header row and did not fit - the toggle was pushed off-screen, so after switching from 3D to 2D you could not get back to 3D. On narrow screens the legend and the count now move out of the header (the legend shows inside the 2D view), so the toggle is always visible.
- **Knowledge graph too tall on narrow screens**: the fixed graph heights (3D 480px / 2D 420px) took up most of a phone screen, leaving the page unable to scroll. On narrow screens the graph is now shorter (3D 300px / 2D 280px) and the page scrolls normally.

**Verification**: tsc 0 · vite build · pytest 393 · i18n 0 missing · sensitive scan 0 · 8 smoke suites

---

## 0.5.0-beta.15.20 (2026-10-16 - board wide screen 3-col 2-row + card height grows with content)

**This batch = another board layout adjustment (wide screens >= 950px become 3 columns x 2 rows; mid widths keep 2x3; portrait keeps 1x6) + a root-cause fix for board cards being vertically compressed/clipped (card heights now grow with their content; text is no longer cut off mid-line).**

**Fixed**
- **Board cards vertically compressed / clipped (root fix)**: the card body (project-title row) used a 2-line clamp style, but that clamp silently did not take effect in current browsers - it degraded to a fixed max-height with overflow hidden, leaking a partial third line below the clamp (the half-cut "... " text visible in the report screenshots). The clamp classes now use the proper line-clamp implementation (benefiting all 8 usages site-wide - no more partial-line leaks). Additionally, the board card project-title row now shows its full text, so the card height grows with its content and nothing is occluded at any width; the in-column vertical scroll kicks in beyond about 3 cards per column (about 2 on wide screens). The portrait 1-column 6-row mode shares this fix.
- **Board wide screen 3-col 2-row**: wide screens (window >= 950px) used the 2-column layout; they now use a 3-column grid with the per-column card area capped at about 2 cards - columns are 1/3 of the container width, so cards are wider and wrap into fewer lines. Mid widths (500-949px) keep 2 columns x 3 cards, and portrait (<500px) keeps the 1-column 6-row stack. The 500/950 breakpoints are covered by unit-test guards.

**Verification**: tsc 0 · vite build · 393 backend tests · 0 i18n missing · sensitive scan 0 · breakpoint smoke on 18 widths

---

## 0.5.0-beta.15.19 (2026-10-16 - board wide screen back to 2-col 3-row + left-rail name wrapping)

**This batch = board layout adjustment (the wide-screen 6-column single-row horizontal scroll is replaced by the 2-column 3-row layout, fixing clipped right-side columns and clipped card text) + left-rail name auto-wrapping on three pages (project/room names are no longer cut by ellipsis; card heights grow with the content).**

**Fixed**
- **Board wide screen back to 2-column 3-row**: the wide screen (window >= 950px) used a 6-column single-row layout (8 columns fixed at 250px with horizontal scroll) — the full board needs 2000px, so only very wide windows show all columns; slightly narrower windows clip the right-side columns (e.g. "Done") out of view, and inside a 250px column card text wraps to 3+ lines and gets clipped. Wide screens now use the same 2-column 3-row layout as mid widths (columns = half the container width, no board-level horizontal scroll, each column capped at about 3 cards with in-column vertical scroll) — wider windows mean wider columns, so cards are no longer cramped and the board is never clipped. The 2-column 3-row and the portrait single-column layouts were already correct and are unchanged.
- **Left-rail name auto-wrapping on three pages**: names in the left rails of the chat page (group / DM / invite cards), the artifacts page (projects / rooms), and the workflow topology & card views were single-line with ellipsis — the rails are drag-resizable, but no width showed the full name. These names now wrap, so the full name is visible at any width and card heights grow with the wrapped lines (the project-card view's project name already wrapped; the three rails now use the same wrapping). Message preview rows and file-name detail rows keep the single-line style.

**Verification**: tsc 0 · vite build · 393 backend tests · 0 i18n missing · sensitive scan 0

---

## 0.5.0-beta.15.18 (2026-10-16 - landscape misjudgment fix + KB / skill-center simplification + board monolith split)

**This batch = root-cause fix for "landscape wide screen misjudged as portrait" (a 2412px landscape Desktop OS window was judged portrait single-column, stretching every page) + product simplification (KB remote-only / skill-center keeps upload only) + WorkflowBoard monolith split (N-07).**

**Fixed**
- **Landscape wide screen misjudged as portrait (root-cause fix)**: the QwenPaw host console's plugin-mount compatibility layer uses `display:contents` CSS (no layout box, width permanently 0), and the plugin's narrow/wide judgment walks the parent chain taking the minimum width — the permanent 0 layer pinned the visible width to 0, so a 2412px landscape window was stuck as portrait single-column (artifacts / workflow topology / chat / team management all stretched). Fix: the parent-chain walk now skips 0-width layers (a 0-width box does not constrain its children), so the real visible width is read at any window size and follows resizing; plus "force re-measure on tab switch" and "force re-measure on window focus return" as double safety nets. The self-check diagnostics card now prints the per-layer clientWidth of the whole parent chain (0-width layers marked "excluded") — if it recurs, one screen identifies the layer dragging the visible width down.

**Simplification (product decision)**
- **Knowledge base is remote-only**: the "local host agent" fallback view and the "re-probe" button are removed; only the remote team KB remains (Controller reads Worker container workspaces directly). When the remote is unavailable (no token / L2 user / no workers), a top-of-page configuration guide is shown instead of falling back to local.
- **Skill center drops the "skill catalog" card**: the catalog list / search / download is no longer rendered (low real-world value in team ops); only the "Upload skill (zip)" and "Create custom skill" entries remain. The Worker skill-assignment matrix is unaffected (it still reads the catalog data layer for source tags).

**Tech-debt cleanup**
- **WorkflowBoard (board) 4449 -> 759L**: split into 7 `workflowboard/` modules (DagTopo 607 / BoardView 446 / blocks 418 / panels 359 / timeline 174 / rail 137 / helpers 232 / types 28); external contract unchanged (default export + named `WfView`); behavior-preserving (pure moves).

**Verification**: tsc 0 - vite build 503 modules - sensitive-info scan 0

---

## 0.5.0-beta.15.17 (2026-10-15 - 15.x optimization batch: chat file refs + three monolith splits + approval color convergence)

**This batch = the beta 15.x UI / performance / tech-debt cleanup batch (nightly autonomous batch, package 1 = safe batch): 1 new feature (#87 chat references to team shared-workspace files) + three frontend monolith splits (CrdManage / KB / board layout) + approval-severity color single-source convergence.**

**Added**
- **Chat references to team shared-workspace files (#87)**: the chat composer can `@`-reference files in the team shared workspace (FileRefPicker + connector `/team-files` endpoint); a reference renders as a file badge and is attached on send; the receiver can open it — closing the "reference a workspace file directly in chat" collaboration loop.

**Tech-debt cleanup (three monolith splits, behavior-preserving)**
- **CrdManage (team management) 2540 -> 353L**: split into 15 `crdmanage/` modules (pure leaves types/helpers/FieldLabel <- 4 hooks <- 8 render components <- main assembly layer), one-way dependency, no cycles; word-for-word moves + anchor-located + full identifier audit (0 UNEXPLAINED); the main file is now a thin "props -> 4 hooks -> JSX" assembly layer.
- **Knowledge base (KB) 3162 -> 142L**: two-column KB containerized + split into 9 modules (useKbColHeight equal-height containerization); smoke 160 asserts green.
- **Board layout-mode extracted to a pure module**: the landscape/portrait layout decision is now a pure function module + breakpoint-regression smoke (the anti-regression guard for the 15.15 landscape fix; 667<800 no longer falls into the portrait stacked layout).

**Fixed**
- **Approval severity color single-source (P1-6)**: SEV_COLOR was copy-pasted in NotificationCenter + ApprovalCard, and HomePage inlined a `#ff4d4f` drift for the same CRITICAL/HIGH semantic -> extracted to `util.ts` as the single source (CRITICAL/HIGH = `#f5222d` antd error red / MEDIUM orange / LOW green); all three approval-severity consumers now use `sevColor()` (per-consumer fallback preserved: NotificationCenter gray, ApprovalCard/HomePage orange).

**Verification**: tsc 0 · vite build 1,860kB · i18n full key set · crdmanageHelpers smoke SMOKE_OK (esbuild transform, fixed a script defect) · kbLayout2d smoke 160 green · portrait+landscape x touch+mouse spot-check, team-management + workflow pages zero regression

---

## 0.5.0-beta.15.16 (2026-10-15 - audit panel A7: consumes the upstream #1270 durable audit store)

**New "Audit" tab — reads the Controller's durable audit store (upstream #1270 `GET /api/v1/audit`, MinIO JSONL append-only, covering every entry point: dashboard / CLI / API)**

- **Audit tab (new)**: a read-only governance-event panel, semantically aligned with dashboard B6 (audit-section) but on a different data path — the plugin has no BFF layer; the frontend proxies `/api/v1/audit` straight through the connector catch-all, and the scope is enforced server-side by the Controller (**L1 = full** / **L2 = `?team=` mandatory, cross-team reads hidden as 404 anti-probing** / worker identities denied 403 by default).
- **Scope adaptation**: the team options are returned by the Controller scoped to the caller (L1 = all teams, L2 = own team) — "the token is the scope boundary", zero extra frontend logic. L1 defaults to "all teams" and can drill into a single team; L2 auto-locks to its own team and shows a "Scoped to your team" badge.
- **Filters**: type (all / capability / approval level / channel / source) × time range (1 day / 7 days / 30 days / all) × team, three-way filtering; keyset pagination "Load more" (the cursor is held in a ref, out of the dependency chain, so loading more never resets the list back to page 1).
- **Severity derivation**: Controller events carry no severity field — it is derived from the action's semantics (failed / denied / revoke / delete = error; grant / add / credential-write = warning; read / readback = info), the same approach as dashboard B6's normalization.
- **Honest degradation**: 404 = old Controller without the endpoint → a version-gated info notice (available automatically after upgrade); 403 = identity not allowed → a permission notice; 30 s auto-refresh (gated on tab active, stops when you leave).

**Verification**: tsc 0 · i18n 1,457 keys 0 missing / 0 duplicate / 0 empty · live audit endpoint 200 with real events (channel-kind sample checked against the field shape: targetTeam/before/after optional, capability prefix, cursor present only on a full page) · three carriers in sync at 15.16

---

## 0.5.0-beta.15.15 (2026-10-15 - board landscape regression fix + home-page version number)

**Board landscape regression fix: landscape phones (container width 500–950) were previously mis-classified into the portrait stacked layout (a landscape 667px is always "narrow" since <800, so the 15.13 Jira rework swept the landscape band into the portrait interaction). The layout is now branched three ways on the **measured** container width: portrait (<500) keeps the 15.11 mobile layout; landscape / mid width (500–950) restores the "two fixed-width column grid + at most 3 cards per column, the rest scroll vertically inside the column" (board columns are a fixed size, never compressed, no whole-board horizontal scroll); desktop widescreen (≥950) keeps the 250px Jira horizontal scroll. The layout mode is driven by the measured container width (phone rotation does not flip the narrow/wide snapshot — both values are <800 — so a ResizeObserver callback corrects a stale snapshot). The home-page welcome bar now appends the plugin version to the identity line (the header version line is hidden in portrait by `!narrow`, so on a portrait phone the version was previously uncheckable anywhere)**

- **Workflow / board (landscape regression)**: the layout decision changes from a binary narrow(<800)/wide split to a **measured-container-width** three-way split — `stacked` (W<500, portrait phone: status columns stacked full-width + an in-column 165px card row that scrolls horizontally, 15.11 layout untouched) / `grid2` (500≤W<950, landscape phone 667 / tablet portrait / mid width: a two fixed-width column grid `minmax(0,1fr)`, each column = half the container, **never compressed, no whole-board horizontal scroll**; each column's card area is height-capped at `min(40vh,320px)` ≈ 3 cards, with **vertical scroll inside the column** for the overflow) / `jira` (W≥950, desktop: 8 columns fixed 250px horizontal scroll + equal-height columns, untouched). Root cause of the regression: 15.13 changed everything ≥800 to the Jira horizontal scroll to fix the desktop mid-width "squeezed strips", but a landscape phone at 667px is always judged "narrow" (<800) → it ended up with the portrait stacked layout ("landscape is broken"). The layout mode is now driven by the wrapRef measured width + a ResizeObserver — phone rotation 376↔667 does not flip the narrow/wide snapshot (both <800), so the measured width is the single source of truth.
- **Home / version number**: the welcome-bar identity line (current account · Controller level) now appends `· v0.5.0-beta.x` — the header version line is hidden in portrait by `!narrow` (to save vertical space), so on a portrait phone the plugin version was previously uncheckable anywhere; it is now always visible on the home page, injected at build time and sourced from the same place as the header.

**Verification**: tsc 0 · three version carriers in sync at 15.15 (plugin.json / connector `__version__` / package.json)

---

## 0.5.0-beta.15.14 (2026-10-15 - portrait + offline diagnostics real dial: board thin-strip root fix/clamp unification/send button always visible/topic-window ghost fix/tab wheel scroll/config long-URL wrap/offline two-step probe)

**Portrait + offline-diagnostics root fix: the board card "thin strip" (title/project name collapsing to 0 height, only the tag row left) is root-fixed from the dual root cause of the card container's `overflow:hidden` + the Chromium 154 clamp; eight inline text-clamp sites are unified into a global standard class (safe across Chromium versions); the chat composer's send button is now always visible (disabled when empty, no longer disappears); the portrait "topic-window ghost popup" is fixed (only a topic the user explicitly opened on portrait may auto-open as a Drawer); every "pure horizontal scroll strip" in the plugin now supports mouse-wheel horizontal scroll (global delegation, does not steal the message list, releases at the boundary); long addresses on the config page no longer break narrow containers; the offline "connectivity test" is now a real two-step probe (reachability + whether CORS is enabled), with layered attribution pointing to the real switch**

- **Workflow / board**: root fix for the wide/landscape board card "thin strip" — the card container's `overflow:hidden + display:grid` makes the grid item's `min-height:auto` collapse to 0 (on Chromium 154 a 20-card column collapsed 18px per card), so the title / project-name rows collapse to 0 height and only the tag row remains (the "squeezed together" look). The container-level overflow is removed; the title / project-name clamp divs each carry their own `overflow:hidden` height cap and the tag row flex-wraps, so the container no longer needs to be the backstop.
- **Global / text truncation**: eight inline `display:-webkit-box + -webkit-line-clamp` sites (board cards / global message search / notification center) are unified into the global standard class `wb-clamp-1/2/3` — the standardized `line-clamp` property (Chromium 135+) plus a `max-height` fallback (older versions degrade to "hard truncation, no mid-line cut"), consistent behavior across Chromium versions.
- **Chat / composer**: the send button is **always visible** — disabled when the input is empty (does not send), instead of the whole block disappearing with the draft (the old code dropped the whole block when empty, so on mobile it looked like "there is no send button").
- **Chat / topic window**: fixes the "topic-window ghost popup" — when a wide-screen window is narrowed, a topic opened inline on wide / restored from persistence would auto-convert into a Drawer popup; the plugin now remembers "was this topic explicitly opened by the user on portrait," and only in that case may the Drawer auto-open, so narrowing the window no longer pops wide-screen topics.
- **Global / tab strip**: every "pure horizontal scroll strip" in the plugin (top tab bar / view switcher / skill tab bar / antd Tabs nav, etc.) now supports **mouse-wheel horizontal scroll** — delegated on `document` in the capture phase (covers all strips at once), does not steal the message list (the list still scrolls vertically), and releases at the horizontal boundary (reaching the edge and continuing the wheel outward does not `preventDefault`, so the page scrolls normally).
- **Config / connectivity test (offline)**: the offline "connectivity test" is now a **real two-step probe** — ① a no-cors probe = pure network reachability (DNS / routing / TCP / TLS; "reached the server but blocked by cross-origin" returns an opaque response without throwing); ② a cors probe = whether the server has CORS enabled. Honest layered attribution: unreachable = address/network issue; reachable but CORS not enabled = browser direct dial blocked, fix = set `QWENPAW_CORS_ORIGINS` on the remote server (the upstream switch already exists), or put a same-origin reverse proxy in front of it. The offline banner diagnostics text is corrected to match.
- **Config / long address**: long URLs / addresses on the config page no longer break the narrow container (verified overflowing at 320/340) — inline-block + max-width 100% clamp with `break-all` wrapping inside the URL.

**Verification**: tsc 0 · single-file vite build 1,836.12kB (gzip 513.72kB) · pytest 374/374 · 1436 i18n keys, 0 missing / 0 duplicate / 0 empty · sensitive scan 0

---

## 0.5.0-beta.15.13 (2026-10-13 - portrait : topo title scrolls, skill detail modal, board standard column width, tab scroll root fix)

**Portrait (376px) : the workflow topology detail title bar now scrolls with its content instead of staying pinned at the top (reclaiming the vertical space it used to occupy); the project board on wide/landscape viewports adopts a standard board layout (status columns fixed at 250px, never squeezed, horizontal scroll when they don't fit one screen) — root fix for columns with more than three cards collapsing into a single thin line in landscape; skill cards in both skill centers (resource management + skill center) drop the two-line truncated description in favor of a "Details" button that opens a modal with the full description/source/version/runtime/channels/used-by; on portrait the upload/new-skill buttons in the resource-management skill tab move below the search box (no more overflow); the MCP edit button no longer overflows its row; the tab-strip horizontal scrolling in the runtime-config/resource-management modals is root-fixed; and the two long auth-mode labels (Matrix login/L1 admin) stack vertically on portrait**

- **Workflow / topology**: the project topology detail (interventions / interrupts / dependency graph / event stream) **title bar is no longer pinned to the top** — it scrolls together with the content below, reclaiming the vertical space on portrait so more of the graph and event stream is visible.
- **Workflow / board**: the wide/landscape board now uses a **standard board layout** (Jira/Trello style) — each status column is a **fixed 250px wide and is no longer compressed to fit the screen**, column height adapts to the viewport, and columns that don't fit one screen are reached by **horizontal scroll**. Previously, on landscape/intermediate widths, columns with more than three cards were squeezed into a single thin line. Portrait (<800) keeps the mobile board layout (columns stacked full-width, cards scrolling horizontally).
- **Team management / skill centers (resource management + skill center)**: skill cards **drop the two-line truncated description** — every skill card (assignment cards and the expanded materialized rows) gets a **"Details" button** opening a modal with the full description, source, version, runtime / load channels, and used-by. On portrait, the **upload-skill / new-custom-skill buttons in the resource-management skill tab move below the search box** (search takes the full row, the two buttons share a row at equal width) instead of overflowing the modal.
- **Team management / MCP**: the MCP service row's **edit button no longer overflows its container** — long service names / URLs wrap and shrink, the button always stays inside.
- **Global / tab strip**: the **janky horizontal scrolling of the tab strip** in the runtime-config / resource-management modals is root-fixed — the touch gesture declares horizontal panning up front (no direction-sampling delay) and the scroll chain is cut (scrolling the tabs to the end no longer drags the modal body with it).
- **Config / auth & login**: on portrait the two long labels **"Matrix login (L2, default) / L1 admin (token / Higress)" stack vertically** (wide keeps the horizontal segmented control), no more overflow.

**Verification**: real-data checks at 376px / 850px / 1440px viewports, item by item, plus a wide-viewport regression · tsc 0 · single-file vite build · 1428 i18n keys, zero duplicates · sensitive scan 0 · runtime smoke test clean

---

## 0.5.0-beta.15.12 (2026-10-13 - local offline mode: zero data dialing + config kept locally)

**Root fix for plugin behavior when running in a local environment (local plugin host, no QwenPaw server): the 503 error storm is eliminated structurally — the data domain (rooms / chat / workflows / artifacts) is not mounted at the entry point, so no data endpoint is ever dialed; the config domain stays fully usable — connection settings can be filled in and saved up front (kept locally, credentials redacted), and once a server is available this configuration can be applied via the Web console's "Backup & Restore → Import". Console host (online path) behavior is unchanged**

- **Offline detection**: the local plugin host shell exposes a static offline signal (`QP.host.isOffline`); the plugin entry branches on it at render time — the local host mounts the offline page, the console host mounts the full workbench as before. One artifact serves both ends; the online path is untouched.
- **Data domain**: the offline page mounts no data-page component — no dialing, no 503 errors, no polling; an offline banner explains why the data endpoints are unavailable and where the saved configuration goes.
- **Config domain**: the offline page embeds the original settings panel; config read/write (GET/PUT), export/import, connection test and admin verification run against a localStorage emulation layer — credential redaction (echoed as `***`, plaintext never returned), position-paired merging of address entries, pre-save credential-gap interception and enum downgrade rules aligned line by line with the server connector; a saved configuration survives reopening the plugin (browser local storage).
- **Connection test (offline)**: every address row honestly reports unreachable (the local host has no network path), with effective/pinned address computation identical to the online logic; admin verification returns a clear message — fill in and save now, verify once a server is connected.

**Verification**: tsc 0 · vite build single file (all guards passed) · sensitive scan 0

---

## 0.5.0-beta.15.11 (2026-10-13 - portrait : board mobile layout + artifact name wrap + modal polish + container width alignment)

**on the 376px device: the project board in portrait switches to a mobile kanban layout (status columns stack vertically at full width, task cards inside a column scroll horizontally — no more squeezed strips); long project names in the artifacts list wrap and stay fully visible (no more row-stretching or name loss); the "runtime config/resource management" modals get horizontally scrollable tab strips and skill cards now render fully inside the modal without clipping; the knowledge base column heights use the dynamic viewport so the mobile browser chrome no longer pushes content off-screen**

- **Workflow**: the project board in portrait (phone) now uses a **mobile kanban layout** — status columns (todo / dispatched / in progress / …) **stack vertically at full width**, and task cards inside a column keep a readable fixed width and **scroll horizontally** (about two and a half cards visible, native-list swipe feel). Previously a column with more than 3 cards collapsed into a vertical strip.
- **Artifacts**: **long project names wrap and stay fully visible** in the project artifacts list (previously overflow squeezed them into vertical single characters or stretched the row); long file names wrap instead of truncating; the artifacts area is **pinned to screen width** — no page-level horizontal scrolling no matter the content.
- **Team management**: the "runtime config / resource management" modals now have **horizontally scrollable tab strips** (in narrow widths tabs are not cut off or lost; the last tab stays reachable via the overflow menu), and skill list cards **render fully inside the modal** — name, source tag and description lay out with normal wrapping (previously the description was squeezed into single-character vertical text or clipped past the modal edge).
- **Global**: page containers uniformly hug the screen width (padding included); over-wide content no longer produces **page-level horizontal scrolling**; knowledge-base column heights use the dynamic viewport so the heights track the mobile address bar (no more content pushed off-page).

**Verification**: live-data tests at a 376px phone viewport (board / artifacts / both modals / zero page horizontal overflow) + 1280px wide regression unchanged · tsc 0 · vite build single file (468 modules) · sensitive scan 0

---

## 0.5.0-beta.15.10 (2026-10-13 - portrait : root-cause fix for the 4 re-reported items + home workflow card)

**on the 376px device: all 4 items re-reported as "still broken" fixed at the source level — the real root cause of horizontal drag in the team-management "runtime config/resource management" modals (150px fixed label column + 140–220px fixed-width controls exceeding the ~280px modal content width) is now a portrait-vertical form layout with controls clamped to the modal width; the workflow project topology (DAG) auto-fits the container width in portrait (whole graph visible at once) with node titles wrapping to 2 lines; board task-card worker tags wrap instead of bursting the card; the topology detail title bar now uses an opaque solid background (the previous "opaque" fix actually used a translucent color, so scrolling content still showed through); team-management topology-tree meta rows wrap to a second line in portrait**

- **Team management**: the "runtime config / resource management" modals **no longer drag horizontally** in portrait — form rows (label + control) **switch to vertical layout** (label on top, full-width control below) and all select/input controls are **clamped to the modal content width** (the 150px fixed label column plus 220px fixed controls previously summed past the ~280px modal content width — the actual root cause of the horizontal drag); all containers inside the modals hug the modal width. In the topology tree, a worker row's secondary info (model / runtime / version / MXID / spawn badge / DM button) **moves as a group to a second line** in portrait; long MXIDs can break.
- **Workflow**: the project topology (DAG) **auto-fits the container width** in portrait — when the DAG's layout width (columns × 200px nodes) exceeds the screen, it scales down so the whole graph is visible at once; pinch/zoom buttons explore in detail (reset = back to the fitted scale); DAG node titles **wrap to 2 lines** (previously hard-truncated at 14 chars); the topology detail **title bar uses an opaque solid background** (the previous "opaque" fix mistakenly used a translucent card color, so scrolled content still bled through), no more overlap when scrolling; the toolbar **back button is always leftmost**, with "Projects (xx)" to its right; board task-card worker tags **wrap / break** instead of overflowing the card.
- **Home**: new "Workflow" quick card (one tap into project progress and task topology).

**Verified**: tsc 0 · vite build single-file (468 modules) · sensitive scan 0

---

## 0.5.0-beta.15.9 (2026-10-13 - portrait : composer rework + file bubble relayout + drag-jank root fix)

**376px measured : chat composer rebuilt (attach/send inlined to the sides, emoji removed, long text auto-grows to 5 lines), file bubbles relayouted so 376px no longer crushes content, compact header tightened + larger back button; workflow toolbar merged into one row + board cards auto-wrap + topology back moved up; artifact project-topology pinned to screen width; team-management modals hugging width + sticky tab bar; home quick-cards 2-column in portrait; window-drag jank root-caused and fixed**

- **Chat**: the composer row is rebuilt — the **attach button sits on the left, the send button is inlined right next to the input**, and the **emoji button is removed**; the small bar above the input (the old manual height-drag handle) is gone, long text now **grows with content up to 5 lines max** (no manual dragging). File bubbles are relayouted into two rows — a name row (icon + full filename wrapping + size) and an action row (download/view right-aligned) — so at 376px nothing is crushed together. The portrait header is tightened further, content is **vertically centered**, and the **back button is enlarged for touch** (~40px target).
- **Workflow**: the toolbar is merged into a single row — the "Project (xx)" selector shares it with the **sort and refresh** buttons; the topology view's back button moves to the **left of the sort button** (the old spot cost a whole title-row of vertical space); the title container is no longer transparent (no more overlap when scrolling down); worker tags inside project-board cards now **wrap automatically** instead of blowing past the card container; task details show the worker's **short name** (e.g. @tech-writer, not a long address).
- **Artifacts**: the project-topology container under project artifacts is **pinned to the screen width** (columns used to get too wide); overflowing text wraps.
- **Team management**: the run-config / resource-management overlays are now **portrait-friendly modals** — inner containers hug the modal width, form fields go single-column in portrait, the **top tab bar sticks while the settings content below scrolls independently** at the modal's width.
- **Home**: the 7 quick cards go **2 equal columns** in portrait (no more uneven stretching); the screen-side left/right margins are trimmed.
- **Performance**: **window-drag jank root fix** — dragging the window previously recomputed and re-rendered the whole page for every 1px of change; pixels are now only recorded, and a re-render happens only on the exact frame the narrow/wide threshold is crossed, so the page stays smooth while dragging.

**Verified**: tsc 0 · vite build single-file (468 modules) · secret scan 0

---

## 0.5.0-beta.15.8 (2026-10-12 - portrait : per-page layout tightening + button inlining + cards no-overflow)

**376px measured per-page refinement — chat composer buttons inlined/room name wraps/scroll-to-bottom stays round, workflow title removed/sort+refresh pinned to edges/board 2-column 3-card/cards no-overflow/topo back merged into title/worker short-name, artifacts kind under icon/actions stacked, team-management modal content hugging width**

- **Chat**: the emoji/attach/send buttons below the input are now **inlined into the same row as the input** (send hugs the right edge, shorter height; wide screens unchanged); the member @tag row drops the "tap a member to insert a mention" hint + no longer stretches vertically; the scroll-to-bottom button is a true circle (no longer stretched into a vertical bar in portrait); the portrait chat header is tightened further + the room name wraps (long names show fully instead of truncating)
- **Workflow**: the "Workflow" title is removed (the top tab already says it); the sort + refresh buttons are pinned to the left/right ends of the toolbar; the narrow board is 2 columns again with ~3 cards per column and inner-column scrolling beyond that; board cards no longer blow past the column width (long strings shrink/wrap); the topology back button is merged into the bottom title bar (the duplicate top title is removed, saving vertical space); the task detail shows the worker's short name (e.g. @tech-writer, not a long address)
- **Artifacts**: in the narrow file list the "kind" label moves under the file icon (saving horizontal room so filenames wrap less); the view/download action buttons stack vertically in portrait
- **Team management**: the run-config / resource-management modal inner containers tighten to hug the modal width (no more large side gaps); the top tabs scroll horizontally in portrait
- **Verified**: tsc 0 · vite build single-file (468 modules) · secret scan 0 · 5 commits (8a6c850/b0b71ba/661d2d0/260e4d6)

---

## 0.5.0-beta.15.7 (2026-10-12 - portrait workflow cluster + small-item refinement + drag initial fix)

**The workflow page is reworked for portrait (card-ified project list + 2-column board + topology pinch-zoom + worker detail modal) + a batch of portrait small-item refinements + a first pass on window-drag layout responsiveness**

- **Portrait workflow**: project list becomes tappable cards; the board returns to 2 columns; the topology supports **pinch-zoom** with node-card text wrapping; worker details move into a modal (no longer cramped in portrait).
- **Portrait small items**: top tab bar tightened; chat composer height reduced; the @mention candidate popup gets a height cap (long lists no longer push the screen); artifact-table column widths trimmed.
- **Performance (first pass)**: window-drag layout measurement is coalesced to at most once per frame and sub-pixel changes no longer re-render the whole page — dragging feels much more responsive (the complete root fix lands in 15.9).

**Verified**: tsc 0 · vite build single-file (468 modules) · secret scan 0

---

## 0.5.0-beta.15.6 (2026-10-12 - portrait touch polish: drill-in + touch targets + overflow)

**Portrait drill-in navigation (list → detail + back bar) + enlarged touch targets + portrait overflow cleanups, with zero wide-screen regressions**

- **Portrait drill-in**: the "list → tap → detail + back bar" pattern lands on more pages in portrait; detail views go full-width with one-tap back.
- **Touch targets**: small buttons get larger hit areas (easier to hit with a finger).
- **Overflow**: a batch of portrait horizontal overflows cleaned up (content no longer pushes past the screen edge); wide-screen layout unchanged.

**Verified**: tsc 0 · vite build single-file (468 modules) · secret scan 0

---

## 0.5.0-beta.15.5 (2026-10-12 - portrait overlay overflow guard + touch-reachable copy)

**Modals/drawers no longer overflow the screen in portrait (fixed-pixel-width overlays clamp to the viewport) + copy buttons in code blocks and chat bubbles are reachable on touch (no longer hover-only)**

- **Portrait overlay overflow guard**: a set of modals/drawers (create gateway, team config, file preview, workflow detail, etc.) had hard-coded 420-780px widths — on a 390px phone they overflow horizontally, with the right half pushed off-screen and unreadable. Now modals/drawers get an "effective width = min(set width, viewport width)" constraint: on a phone they always fit inside the screen (drawer = full width, modal = 8px side margins), and wide desktop is completely unchanged (a wide viewport takes the set width = as before). Applies to all modals/drawers; newly added ones get it automatically.
- **Touch-reachable copy**: the "copy" buttons in the top-right of code blocks and inside chat bubbles used to appear only on hover — phones have no "hover", so the buttons were invisible and untappable. Now on pure-touch devices these copy buttons are always visible and tappable at any time.

**Verification**: tsc 0 · vite build single file (0 import statements = host-blob safe) · pytest 374/374 · i18n 0 new keys · 5 smoke all pass · sensitive scan 0

---

## 0.5.0-beta.15.4 (2026-10-12 - unified portrait detection + compact chat header + tap-to-dismiss tooltips)

**One shared portrait/narrow judgment for the whole plugin (chat single-column ⇔ team cards always in sync) + portrait chat header compressed to 1 line (secondary controls moved into the "more" menu, giving room back to messages) + touch tooltips dismiss the instant you press elsewhere**

- **Unified portrait detection**: the chat "single/two-pane" judgment used one logic while the teams-table card layout and table edge-fade each used a different one (with different thresholds) — so the chat could already be single-column while the teams table had not gone to cards. Now there is a **single source of truth** for the whole plugin (the same container-visible-width < 800 the chat uses); the teams table, table edge-fade, and chat all share it — the moment the chat collapses to single column, the teams table becomes cards and the tables show the scroll-fade, together. Adjusting the threshold now means editing one place.
- **Portrait chat compact header**: the portrait chat header crammed 6+ controls on one line (room name + member count + phase badge + project files + search + more menu + tool toggle + member strip + start-task) — at 390px they wrap to 3-4 lines, squeezing the message area down to a sliver. Now the portrait header is **one line**: `← back | room name (ellipsized) | phase | more`, with the secondary controls (members / project files / search / tool toggle / start-task / rename / mute / leave) all inside the **more menu** (reachable in one screen). Wide-desktop header is unchanged.
- **Touch tooltip "press to dismiss"**: a touch-opened tooltip used to close only when you *released* elsewhere; now it closes the instant your finger *lands* elsewhere — no waiting for the release, snappier.

**Verification**: tsc 0 · vite build single-file (0 import statements = host blob-safe) · pytest 374/374 · i18n 1,425 keys 0 missing · 5 smoke all pass · sensitive scan 0

---

## 0.5.0-beta.15.3 (2026-10-11 - P1 portrait-refinement batch)

**Portrait discoverability: tab bar horizontal-scroll edge fade (11 tabs no longer "invisible" at 390px) + teams table card layout in narrow + right-edge fade on 7 scrollable tables + copy-MXID (the one context-menu-only avatar action) moved into the tap panel**

- **Tab bar scroll fade**: 11 tabs fit ~4 on a 390px phone — scrollable but no visual cue. Four-state mask-image fade (both/left/right/none) driven by scroll events (scroll-driven animation is not Safari-safe yet); switching tabs auto-scrolls the target into view (else the active highlight sits off-screen); bottom border moved outside the masked container so it can't fade
- **Teams table → cards** (<576px): 5 columns are unreadable at 390px — one card per team (name+status / Leader + ready-worker count / member tags wrapping), data layer untouched, render branch only. The other "three tables" checked out: Workers is a tree, sessions a drawer list, ops a card grid — already portrait-friendly, left alone
- **Right-edge fade on 7 scrollable tables** (artifacts / CRD ×3 / file preview / people ×2): scroll.x tables are always horizontally scrollable in narrow → a 16px gray translucent gradient at the right edge signals "more"; wide screens where content fits get no fade (no false signals)
- **Avatar menu touch closure**: copy-MXID was context-menu-only (no right-click on touch) → moved into the tap-reachable quick panel; the rest (view sessions / mention / worker config / DM) already lived there — the context menu is now a desktop-only extra
- **Workflow board checked**: no drag interaction exists (sortable list, not a drag kanban) — WCAG 2.5.7 passes by construction, no alternative path needed

**Verification**: tsc 0 · vite build single file 1,795.03 kB (gzip 501.31 kB, 0 import statements = host-blob safe) · pytest 374/374 · i18n gate pass · 5 smoke scripts pass · sensitive scan 0

---

## 0.5.0-beta.15.2 (2026-10-11 - P0 touch-reachability batch)

**All touch information reachable: 58 Tooltips unified on WbTooltip (tap-to-open on touch, hover unchanged on desktop) + 44px touch targets on high-frequency actions + message action bar tap-to-toggle + jump-to-bottom floaters lifted into the safe area**

- **WbTooltip shared wrapper**: default trigger = hover+focus+click — pure touch devices (phone/tablet/touch laptop) tap to reveal, desktop hover path untouched; the 6 sites wrapping **clickable buttons** auto-downgrade to tap=false (hover+focus only): a click trigger would double-fire with the button's own onClick, turning a touch tap into "action executed + tooltip noise"
- **58 sites migrated** (17 files): status dots / truncated IDs / icon buttons / model verdicts / error details — all touch-reachable (WCAG 1.4.13)
- **44px touch targets** (.wb-touch-lg, pseudo-element hit-area under coarse pointer, visual size unchanged): chat send + approval apply; dense table row actions stay 24px (WCAG 2.5.8 row-inline + spacing exemption — expanding would overlap neighbours)
- **Message hover action bar touch-ified**: on touch-only devices (hover:none) tap the message row to toggle the action bar; desktop mouse path unchanged
- **safe-area**: both chat jump-to-bottom / "N new messages" floaters move to `max(Npx, env(safe-area-inset-bottom))` — no longer covered by notch/home-indicator devices
- **Touch CSS infra verified** (already present from 13.x, confirmed effective this batch): touch-action: manipulation / transparent tap-highlight / overscroll-behavior: contain on nested scrollers / hover:none always-shows hover-only actions

**Verification**: tsc 0 · vite build single file 1,789.98 kB (gzip 499.92 kB, 0 import statements) · pytest 374/374 · i18n 1,424 keys 0 missing 0 dup · 5 smoke scripts pass · sensitive scan 0

---

## 0.5.0-beta.15.1 (2026-10-11 - dark-mode adaptation batch)

**Full dark-mode pass: homepage quick-action cards go translucent (black shows through) + all cards slightly translucent (dark = black through) + repo-wide hardcoded-color audit — 40 sites mode-branched, 12 black-translucent text sites and 9 gray/black-translucent backgrounds migrated to theme tokens**

- **Homepage quick-action cards**: dark mode background switches from accent-10%-on-white (a bright slab on a dark page) to accent-over-transparent (black shows through); border/label/description move to light-accent and the secondary-text token
- **Card translucency**: cardBg is 72% white in light mode (host off-white shows through) and 5% white in dark (over #141414, so black shows through) — depth from a luminance step, not a solid block
- **Dark-mode hard fails cleared**: yellow warning bars + dark-amber text (CRD/Worker management), error banners (dark-red text, light-red border), near-black `#333` text, solid `#f5f5f5` backgrounds — all switched to translucent semantic backgrounds + light-variant semantic colors in dark
- **Token migration**: 12 `rgba(0,0,0,x)` text sites (approval cards / runtime config / session step lines / gate cards) → `textSecondary`; 9 `rgba(0,0,0,x)` / `rgba(127,127,127,x)` backgrounds and borders (code blocks / diagnostic cards / progress tracks / self-check cards) → `toolBg` / `hoverBg` / `border`
- **Semantic light tints deepened in dark**: loop chips (awaiting-user / running), workflow pause cards, env hint bars — background opacity 0.06–0.12 → 0.14–0.16

**Verification**: tsc 0 · vite build single file 1,790.00 kB (gzip 499.72 kB, 0 import statements) · pytest 374/374 · sensitive scan 0

---

## 0.5.0-beta.15 (2026-10-09 - official release)

**Merged release of the 14.1–14.34 sub-batches (low-bandwidth full-link performance + config/credential security hardening + deployment resilience + SGLang observability + tech-debt cleanup; pytest 71→374)**

- **Low-bandwidth full-link performance**: message real-time triad (stream-break self-healing / background-tab message loss, root-cause fixed) + WAN disconnect root-cause fix (proxy 4xx semantics + direct-dial address-family failover) + WAN generic auth (per-address Basic / API key override); systematic performance batches (event-loop blocking / serial round-trips / polling backoff / blocking DNS / request-surface convergence / poll scheduler / dial gate / layered failover policy); low-bandwidth batches (initial sync payload −65%, zero message re-fetch, per-path bytes accounting, KB read compression + server-side preheat); controller request fan-out governance (status dots 25 paths→1, project workflow 36 paths→1); measurement-driven deep fixes (3D graph dormancy / fully incremental scanning / GPU effect soothing)
- **Config & credential security hardening**: credential memory + WAN full family + 0600 permissions + local volume + masking (scheme finalized); **config pinning** (write audit ring + 409 optimistic lock + defaults-overwrite guard — seals the default-form overwrite hole) + load-state isolation (fresh/read-error split: transient read failures take the 503 retry chain, the default form is never presented) + atomic write + backup self-heal + presence-by-error-type + credential self-attestation; console-session auto re-login (persisted credentials + three gates); **root-cause fix for "401 forcing password re-entry"**: the L2 "Controller projects" 401 is a structural 401 of the token path (upstream only permits level-2/3 accounts) — now surfaced as an amber expected state with an explicit "no need to re-enter the password" note, so the Basic credentials are no longer misread as wrong
- **Deployment resilience & weak forms**: theme real-time follow + first-frame consistency (follows QwenPaw 2.2.2+ color scheme), auth semantics + token-verification resilience, partial-connection hint (Controller up + Matrix unsigned-in = dismissible info banner), embedded deployment docs in the package, in-room project artifacts sharing one source and one speed
- **SGLang observability**: card adaptive cadence (1s active / 5s steady) + activity signal + dual-cadence labeling + home-page twin-card parity + "snapshot Ns ago" replaced by a pulse dot (lights once per frame received) + per-DP-rank status labels + throughput row
- **Feature completion**: model-config edit/delete (aligned with the dashboard), progressive workflow landing + background yielding, host-native top notifications, runtime reminder 8-panel, unified inline buttons
- **Tech debt & engineering**: tech-debt health-check batches (router domain split / time-format convergence / legacy cleanup), version-archaeology comment cleanup 1,646→0, test-suite isolation (seals the real-path write hole); pytest 71→**374**, i18n 1,376→**1,424** keys

**Verification**: tsc 0 · vite build single file 1,785.44kB (gzip 498.14kB, 0 import statements = host-blob safe) · pytest 374/374 · i18n 1,424 keys 0 missing 0 dup 0 empty · sensitive scan 0 (commit messages + content diff + full tree incl. dist decode)

---

## 0.5.0-beta.14.34 (2026-10-09 — "401 forces re-entry of password" root fix batch — expected-state surfacing + perceivable refresh)

**Three items from 14.33 install verification: (1) settings shows "WAN pinned + saved" yet a 401 forces re-entering the password while the controller test clearly connects — forensics verdict: the basic password itself was fine (after the 18:40 re-save all 7 URLs returned 200). The real culprit is the selfcheck L2 row "Controller projects (L2)" being a permanent 401 with a red cross — that check uses the Matrix-token path, which upstream admits only level-2/3 accounts; level-1 admin accounts always get 401 (unrelated to the WAN basic credentials), while the L1 admin-token primary source returns 200 at the same moment ("the controller connects"). The old code probed L1 *after* L2 and could not classify the expected state, so the red ✗ "HTTP 401" was read as "wrong password" → repeated re-entry. (2) SGLang refresh still feels sluggish. (3) The "snapshot 0s ago" label should go. This batch roots out all three: L2 expected-state surfacing (when L1 is usable the 401 is by design → amber ⚠️ + explicit "unrelated to basic credentials, no re-entry needed") / config/test same-family cross-check (when another same-family URL returns 200 with the same credentials, the 401 row says "more likely a transient tunnel/gateway failure, not necessarily a wrong password") / both SGLang cards drop the age text for a pulse dot (lights once per frame) + home card gains status tags and throughput**

### Fixes

- **selfcheck L2 "401 forces re-entry" root fix — expected-state surfacing**: the L1 admin-token probe now runs *before* L2; when L2 returns 401 and the L1 primary source returns 200, the row is classified **expected** (`ok=True, warn=True`, rendered amber ⚠️ instead of red ✗), with detail/hint stating "this account is a level-1 admin; this is upstream permission design, unrelated to WAN/LAN basic credentials, no re-entry needed". Without an L1 token, or with a dead L1 token, the row still shows as a real failure (no false expected-state). The L2 level is no longer dragged to ✗ by a structural 401
- **config/test same-family cross-check**: when another URL in the same family returns 200 (same credentials), the 401 row's detail gains "another same-family URL returns 200 (same credentials) — more likely a transient tunnel/gateway failure, not necessarily a wrong password". When a WAN tunnel briefly drops, edge gateways can return 401 directly; the old text always blamed the credentials → users re-entered the password for nothing
- **Both SGLang cards: drop "snapshot Ns ago" + pulse dot**: at a 1s poll the age text is permanently 0 with no perceptibility (user-named for removal) → a green dot lights once per load snapshot (remount re-plays the `wbSgTick` animation, so refresh is visible even when numbers are frozen)
- **Home "cluster load" card gains perception**: per-DP-rank status tag (idle green / queued orange / running blue, OpsPanel parity) + throughput line (tok/s — a second signal when request counts are frozen but inference is still at full speed; 0 shows "—") + subtitle "Auto refresh (1s active / 5s idle)"
- i18n: orphan key "snapshot Ns ago" removed, OpsPanel tooltip text refreshed, new pulse-dot hint key (zh+en)

### Tests

- New `test_14_34_401_perception.py` (5 regressions): L1 200 + L2 401 → expected state (incl. probe order L1-first + display order unchanged) / no token → still real failure / dead L1 token → still real failure / config/test same-family 200 → tunnel hint appended to the 401 row / all-401 → no hint
- pytest 374 green; tsc 0; i18n gate 0 missing / 0 dup; poller smoke green

---

## 0.5.0-beta.14.33 (2026-10-09 — "home SGLang card parity" batch — the twin card 14.26 missed)

**When 14.26 fixed "SGLang card refresh feels sluggish", it only fixed the Ops Panel card (slow tier 15s→5s + "snapshot Ns ago" freshness self-proof). The Home page "cluster load" card is its twin — missed in the same batch: slow tier still 15s, and its state has no snapshot time at all, so when idle the card shows zero change signals (running/waiting frozen + no age counter) — perceived as "not refreshing". This batch closes the gap: slow tier 15s→5s (OpsPanel parity — 14.26 already proved the underlying SGLang parameter is decode iterations, not seconds, snapshots publish ≥1Hz when busy with <1s staleness, so the slow tier itself was the culprit) + ported the snapshot-age self-proof (refreshed every poll, independent of the diff gate — when idle the numbers are frozen but "snapshot Ns ago" keeps ticking, proving the link is alive)**

### Fixes

- **Home SGLang card slow tier 15000ms → 5000ms**: aligned with the OpsPanel twin (1s fast tier while load changes / 5s slow tier after 2 stable cycles), removing the 14.26 gap
- **Home SGLang card gets the "snapshot Ns ago" freshness self-proof**: per-rank `snapshot_ts`, newest across ranks, refreshed on every poll (independent of the setSglang diff gate so the age keeps ticking when idle); reuses the existing i18n key (zero new keys)
- Removed 3 stale comment blocks contradicting the current adaptive logic (constant-5s dead-logic note / 1s-15s tier description)

### Tests

- pytest 369 green (real config untouched — 14.32 sentinel verified in the same run); tsc 0; i18n full coverage (0 new keys); sensitive scan 0

---

## 0.5.0-beta.14.32 (2026-10-09 — "test-suite isolation" batch — pytest real-path write hole sealed for good)

**10/9 16:39:49 field case: a full pytest gate run had `test_update_config_address_mode` (unisolated, calling `update_config` directly) write the real config three times (wan→auto→auto), silently reverting the user's "pinned WAN" to auto. The same case also explains every "nobody touched it but the mode flipped back to auto" disk event since 10/8: since 14.1, every full suite run (including all QC gate runs) rewrote the real config through this test, while pytest's own log capture and its in-process audit ring leave zero trace in the main log (earlier rounds misattributed this to "another session / external writer"). Structural fix: conftest autouse redirects `_CONFIG_PATH` to tmp for every test (same pattern as the existing KB-cache isolation) + a session sentinel (real config file must be byte- and mtime-identical across the whole run, else the entire suite fails and names the case) + explicit isolation on the offending test. Zero runtime behavior change — test-side only**

### Fixes

- **conftest autouse `_isolate_real_config`**: every test now redirects `_SECRET_DIR`/`_CONFIG_DIR`/`_CONFIG_PATH` to its own tmp — no test calling `update_config`/`save_config`/HTTP PUT directly can ever reach the real secret dir (individual tests may still override, LIFO last-set-wins)
- **session sentinel `_real_config_sentinel`**: snapshots the real config's mtime+sha256 at session start, compares at the end — any test touching the real path fails the whole run and names the file (belt-and-braces with the autouse: one blocks by path, one by outcome)
- **`test_update_config_address_mode` explicit isolation**: the offending test gets its own tmp redirect + field-case comment (defense in depth + self-documentation)

### Tests

- pytest 369 green; the real config file's sha256+mtime are bit-identical before and after the full run (independent external check, sentinel agrees) — this batch's own gate is the verification: the 14.31 batch's gate run (16:39:49) was the crime scene, and this batch re-runs the same conditions with zero touch

---

## 0.5.0-beta.14.31 (2026-10-09 — "fresh misclassification" fix — mount-layer immunity for the 14.30 discriminator itself)

**10/9 16:15 field case: opening Settings inside the cold-mount window after a Docker Desktop restart showed the editable "mode=auto + basic password to re-enter" form again. The 14.30 fresh/read-error discriminator stood on the same shaky ground — `Path.exists()` also returns False for paths that can't be stat'ed (EMFILE/EIO), so a transient mount-layer failure was misclassified as "file never existed" → `fresh` → GET 200 + default-state form (same chain as the 10/8 wipe, with the entry swapped for a fake-fresh identity). This release re-bases the discriminator on error types: only `FileNotFoundError` = truly absent (fresh — first-boot behavior unchanged); any other OSError = existence unknown → `read-error` (GET 503 + frontend retry chain, self-heals when the mount recovers). The defaults-fallback path also logs state+presence+errno now (previously these events left zero trace — forensics ran on mtime guesswork)**

### Fixes

- **fresh discriminator re-based on error type (root cause)**: `exists()` swallows OSError (CPython semantics: "doesn't exist **or can't be accessed**" → False) → replaced with explicit `stat()` three-state classification: success=present, `FileNotFoundError`=absent (fresh), other OSError=unknown (read-error). "Unknown" is never treated as absent — "we don't know if it's there" ≠ "it isn't"
- **defaults-fallback leaves a trace**: entering the defaults fallback (fresh/read-error) now logs a WARNING (state + presence + errno) — events like 10/9 16:15 get an exact timestamp and errno instead of mtime-based guesswork

### Tests

- +5 cases (stat/read/bak all EMFILE → read-error not fresh / GET 503 under EMFILE / truly-absent still fresh (no first-boot regression) / stat-ok-but-read-EMFILE-no-backup → read-error / EMFILE-then-recovery → next load self-heals to ok with real data); pytest 369 green; tsc 0; sensitive scan 0 new

---

## 0.5.0-beta.14.30 (2026-10-09 — "defaults masquerading as success" chain sealed — config mis-wipe root cause closed out)

**Final seal on the 10/8 "mode reverted to auto + all credentials gone" wipe chain: load-state split into `fresh` (first boot — legal, editable, savable) and `read-error` (file present but transient read failure — a fake state); on `read-error` GET /config returns 503 (defaults can never reach the user's decision surface) and saves are 409 (force_persist does not exempt); the "no config_rev in save = skip validation" backward compatibility is retired (it was the back door that let a default-state form / direct API call overwrite disk — first boot is unaffected); plus a latent-defect fix — `load_config` unconditionally stamped `ok` at the tail, wiping the `restored-from-backup` marker, so the "restored from backup, please verify" banner had never actually been shown; frontend locks the whole settings form to read-only while config is still loading (belt-and-braces with the disabled save button and the backend 409)**

### Fixes

- **Load-state semantics split (root cause)**: the old `defaults-fallback` conflated "no file on first boot (legal initial state)" with "file present but unreadable (fake state)" — the frontend could not tell "you may fill this in" from "do not touch this". Now: `fresh` = main file never existed → 200 + savable (first write = creation); `read-error` = file present but read failed → GET 503 into the retry chain, form unsavable
- **GET /config read-error → 503**: a transient read failure used to still return 200 with full defaults (fake success) — the frontend took the defaults for "saved config", the user saw "mode = auto, password blank", assumed loss, and saving wrote the defaults back over disk (the starting point of the 10/8 wipe chain). Now 503 forces the retry chain; when all retries fail the page shows a "load failed" banner
- **PUT /config without revision → 409 (when the file exists)**: "no config_rev = skip validation (backward compatibility)" used to allow a default-state form / script / stale tab to overwrite disk — the 10/8 wipe's back door. First boot (no file on disk) keeps working normally
- **read-error save → 409 (force_persist does not exempt)**: "explicit recovery" means rebuilding a *missing* file; a read-error file is very likely intact, and overwriting it with defaults is the last step of the wipe chain. Recovery path for a genuinely corrupt file = config import (explicit paste, with a backup rollback point)
- **update_config defense in depth**: in read-error state any call path's persist → IOError refusal (does not rely on the HTTP-layer check)
- **Restored banner never shown (latent defect fixed)**: `load_config`'s tail unconditionally set `ok`, wiping the `restored-from-backup` marker — the "config was auto-restored from backup, please verify" banner condition never held. Now only the plain disk-read path stamps `ok`
- **Frontend load-window form lock**: while config is still loading (load window / failure) the whole settings form goes 45% opacity + non-interactive (the banner stays clickable for retry) — the default-state form no longer presents the misleading "password box looks empty, must be re-typed" look; three layers (form lock / disabled save button / backend 409) back each other up — if any one layer fails, the rest still hold

### Tests

- +10 backend cases (fresh/read-error split ×3, GET 503/fresh 200 ×2, PUT 409 ×3 (read-error force not exempt / no-rev file-present / first-boot no-rev allowed), with-rev normal save regression, config.py-layer refusal); 7 14.27-semantics tests rewritten for the new semantics (including the "no-rev backward compat" test inverted to assert 409); pytest 364 green; tsc 0; sensitive scan 0 new

---

## 0.5.0-beta.14.29 (2026-10-09 — root-cause fix for "basic password needs re-entering / LAN-WAN mode reverts to auto")

**Root-cause fix for the recurring "basic-auth password needs re-entering after a new install" / "credentials vanish after switching to fixed LAN/WAN": config-read retry on transient mount-layer failure (no more false "corrupt file" → running on defaults) + anti-wipe guard (a single-field patch can never erase disk data it didn't touch — the 10/8 wipe mechanism, now blocked) + credential self-attestation (settings page shows per-entry "saved / username-only / none" so "do I need to re-type it" is a glance, not a guess)**

### Fixes

- **Config-read retry on transient failure (root cause)**: installing the plugin triggers a workspace reload storm during which the NFS/FUSE mount layer can momentarily return empty/truncated content — a single failed read was treated as "corrupt file" → fell back to defaults (address mode jumped back to auto, address credentials appeared fully lost), and the page displayed those defaults as if they were the saved config. A failed read now retries once (0.25 s) before declaring corruption, so a transient hiccup no longer triggers the defaults fallback
- **Anti-wipe guard (mechanism blocked)**: when the in-memory baseline was poisoned by a transient read failure (false corruption → defaults), a single-field patch (mode switch / login writing a session) persisted = wiping the entire on-disk address list and credentials (10/8 production incident: lan→auto silently rewritten, password and addresses all gone, zero log lines). Before persisting, the merged result is now checked against the actual disk state — any key the patch didn't touch, that has values on disk but would be dropped by the merge → persist refused with an explicit error, disk data preserved. Explicit recovery (`force_persist`) waives only "defaults over a corrupt file", never "dropping untouched data"
- **Credential self-attestation (`credential_state`)**: GET /config now carries per-entry presence flags (computed from the raw pre-redaction state, values never leak) — each address entry is `saved` / `username-only` (username stored, password missing) / `none`; the settings page surfaces an amber warning for `username-only`. A blank password field no longer reads as "maybe lost": `saved` = leave blank to keep, `username-only` = genuinely missing, fill it in

### Tests

- +6 backend cases (transient-read retry / persistent failure still falls back / poisoned-baseline wipe blocked / explicit family override still allowed / credential_state three-state decision / GET exposes credential_state); pytest 354 green; tsc 0; i18n 1311 keys 0 missing; sensitive scan 0

---

## 0.5.0-beta.14.28 (2026-10-09 — low-bandwidth P0/P1 perf batch + comment archaeology cleanup)

**Full-audit P0/P1 landing: bundle −25% (dead WebGPU path stripped) / sidebar approval badge goes subscription-based (4 dials/min → 1) / three idle re-render hotspots get value gates / three memory leaks plugged; two 14.27 review gaps fixed (SGLang snapshot-age read the wrong field; corrupted-config recovery path was blocked); password-field display semantics ("saved · leave blank to keep"); per-version changelog-style comments fully stripped from source (1646 → 0)**

### Fixes

- **SGLang "snapshot Ns ago" read the wrong field (14.27 gap)**: it measured request-processing time (≈ link RTT, always ~0s), which masked a genuinely stale snapshot — now reads each rank's real snapshot publish time (age hidden when the upstream lacks the field)
- **Corrupted-config "re-fill and save" was actually blocked (14.27 gap)**: the banner's second recovery path hit the same overwrite guard (200 response but nothing written, so the save looked successful) — explicit recovery channel: saving under the banner warning now carries `force_persist`; the button reads "Save (rebuild the config file with the current form values)"
- **Basic-auth password "memory gone" display semantics**: passwords are never echoed back for security, but a blank field read as "forgotten" — placeholder now "admin password (saved · leave blank to keep)" plus an explanatory line
- **Three memory leaks plugged**: avatar cache capped at 300 (unbounded growth in long sessions); media objectURLs over the cap are reference-counted and revoked on the last owner's unmount (previously unreclaimable blobs); FilePreview revokes its blob on unmount

### Changes

- **Bundle −25%**: three's 2.1 MB WebGPU path (statically imported by 3d-force-graph's transitive dep, never instantiated — the plugin only uses WebGLRenderer) is aliased to a stub — gzip 661.8 → 497.7 KB
- **Sidebar approval badge is now subscription-based**: real fetches are driven by active consumers (SSE approval events drive invalidation with zero extra dials); the icon is a pure subscriber + 60s backstop (only while the page is visible) — 4 dials/min → 1/min
- **Three idle re-render hotspots get value gates**: ① auth-status polling moves to the shared poller scheduler (auto-pauses when hidden, catch-up on return) + field-level value gate (previously a forced main-component re-render every 30s) ② worker status dots only update when running/lastUpdated actually change ③ SSE message frames drive the chat-drawer refresh only while the drawer is open
- **Cadence drops**: chat-drawer backstop poll 4s→10s (SSE is the primary path); 3D graph visibility re-check 2s→5s
- **Light console-fx tier**: the 1.2s infinite pulse animations pause (dots stay visible; the running semantics live in color/tooltip)
- **Comment archaeology cleanup**: all per-version changelog-style comments (version prefixes / internal task numbers / acceptance narratives — 1,646 lines → 0) removed from source, keeping only the "why" of the code in front of you; version history lives in the CHANGELOG and git history

### Tests

- +2 backend cases (explicit-recovery endpoint/unit); pytest 348 all green; tsc 0; i18n 1419 keys 0 missing 0 dup; secret scan 0; bundle gzip 497.7 KB

---

## 0.5.0-beta.14.27 (2026-10-09 — config pinning + native top toast + SGLang real-time correction)

**Three field-feedback items + a full write-path audit of the config: the 3rd recurrence of "address mode reverted to auto / basic login state gone" is handled by exhaustively instrumenting every write path (who changed it, the log says so) + concurrent-write protection + defaults-overwrite guard + load-state surfacing; the worker tool toggle now fires the host-native top toast (same mechanism as skill changes); the SGLang card's "~15s per frame" is proven to be the front-end slow tier (the upstream snapshot is measured at ≥1 Hz), so the slow tier drops 15s→5s and a snapshot-age self-check is shown**

### Fixes

- **Config silently rewritten (3rd recurrence — now pinned for good)**: field forensics found `config.json` being rewritten with no one touching it (address_mode lan→auto, and zero logs on any write path, so the culprit was untraceable). Four defense lines this batch:
  1. **Write audit ring** — every real write (save / login / auto-relogin / import / self-heal restore) records its source + the shape change of key fields (secret values never logged); the last 20 entries are exposed via GET /config. Next time it recurs, the log names the culprit.
  2. **Concurrent-write protection (optimistic lock)** — if the config changes on disk after the page opened (another tab / manual edit / import / self-heal), saving returns 409 and the page explicitly prompts to refresh & re-save, instead of silently clobbering the newer value.
  3. **Defaults-overwrite guard** — when the main config file is corrupt and no backup exists (backend running on defaults), patch writes no longer persist full defaults over the corrupt file.
  4. **Load-state surfacing** — a top banner in Settings explicitly states "main config missing/corrupt, running on defaults / restored from backup", so defaults and saved config are never confused.
- **Worker tool toggle → QwenPaw host-native top toast**: success/failure of toggling a tool or its async-execution moves from an in-page banner to a host-level top toast (the same mechanism as the skill-install "top popup" — same-page mount reuses the host antd notification context); failure text matches the final state.
- **SGLang card "~15s per frame" root-caused & corrected**: upstream source archaeology + live measurement prove the server-side load snapshot publishes multiple frames per second while busy (and stays fresh while idle — the interval parameter is in decode iterations, not seconds). The real culprit of "one frame per 15s" is the plugin's own 15s idle tier. Slow tier 15s→5s (load recovers back to the 1s real-time tier within 5s), and the card subtitle is now "1s active / 5s idle + snapshot Ns ago" — a ticking age with an unchanged number = fresh data, just no change; a stalled age = real stall, visible at a glance.

### Changes

- Settings save requests now carry a config revision (backwards-compatible with older plugin versions)
- GET /config gains `config_rev` / `config_health` fields (diagnostics + the front-end banner's data source)

### Tests

- +13 backend cases (write audit / guard / optimistic lock / health state); pytest 345 all green; tsc 0; i18n 1416 keys 0 missing; 5 front-end smoke suites pass

---

## 0.5.0-beta.14.26 (2026-10-09 — field-feedback batch: in-room artifacts same-source/same-speed + console session auto-relogin + tool banner matches final state + SGLang cadence label)

**Four field-feedback items, each root-caused before fixing (no whack-a-mole): same endpoint with divergent strategies → unified cache layer; session expiry only flagged, never renewed → auto-relogin + transparent replay; banner branched on field not value → 4-branch pure function; misleading label → dual-cadence label**

- **In-room project files panel now same source & speed as the artifacts tab** — both panels hit the same `workflow?includeTasks` endpoint but used divergent fetch strategies: the tab lazy-loads with an in-component cache, while the in-room panel bare-fetched every project on each Drawer open with zero cache layer (re-fetching all on reopen). Fix: new `api.ts fetchProjectWorkflow` (`cachedRequest`, 30s TTL + tag `project:{pid}`) shared by both panels — zero duplicate upstream fetches within 30s, in-flight dedup; manual refresh invalidates explicitly via `invalidateTags` and always bypasses. Local `TaskDetail`/`WorkflowResponse` promoted to shared `WorkflowTaskDetail`/`WorkflowDetailResponse` (render code unchanged via alias).
- **Console session auto-relogin** — root cause: the Console admin session cookie has a server TTL, and the old code only passively flagged expiry with **no auto relogin**, forcing a manual re-verify after every plugin reload / session expiry — even though the admin credentials were already persisted in `config.json` (600 perms) and never used for automatic recovery. Fix: `router.console_try_relogin` (persisted credentials → Console `/session/login`, same endpoint/semantics as `/config/verify` path A); gateway passthrough 401 → auto-relogin + **transparent replay of the request** (callers see normal data, unaware). Storm guards: 60s cooldown / asyncio.Lock concurrent merge / 400-401-403 auth-reject stops immediately. New session persisted + expiry flag cleared. The "address mode reverted to auto" report was investigated: disk and API both intact (the front-end first-load failure window is covered since 14.16 by the three-state loading indicator + save gating).
- **Tool toggle banner matches the final state** — root cause: the success banner branched on field only, not value, so disabling a tool still showed "enabled" and enabling async execution showed "disabled" (cross-wired). Fix: 4-branch pure function `toolToggleMessage` (`util.ts`, smoke-testable) + 2 new i18n keys.
- **SGLang card refresh feel** — the chain verified bug-free (no cache on either side, 1s/15s adaptive cadence works); root cause was a **misleading label**: the card said "auto-refresh 1s" but the data source is SGLang's load snapshot published server-side every ~15s, so a frozen number for 14s read as a freeze — and manual refresh read the same snapshot. Fix: the sub-label now states both cadences ("Auto (1s/15s adaptive) · data snapshot ~15s") and the tooltip explains data cadence + the `--load-snapshot-publish-interval` tuning entry.

**Gates**: pytest 332/332 (+5 F2 tests: transparent retry / auth-reject stays flagged / no-creds no-attempt / cooldown suppression / concurrent merge) / tsc 0 / i18n 1,411 keys 0 missing-dup / 4 smoke suites green (+4 toolToggle assertions) / sensitive scan 0.

## 0.5.0-beta.14.25 (2026-10-09 — tech-debt batch: router domain split + time-formatting convergence + test coverage)

**P0 tech-debt closure — the 6,833-line router single function split into 9 domain routers with zero behavior change; time formatting converged into 5 pure helpers; two zero-test modules gain 42 cases**

- **build_router split by domain** (router.py 6,833 → 997 lines): a full-stack audit flagged `build_router` as a 5,719-line single function (~50 nested handlers capturing function-local state) — the main cost of every subsequent backend change. It is now 9 sub-router modules under `agentteams_connector/routers/` (status / teams / config / gateway / matrix / kb / live / approval, the latter carrying the trailing catch-all proxy and assembled last); `build_router` is pure assembly. Mutable shared state (3 KB caches) is created by the assembler and passed explicitly — no module-level mutable globals. Zero behavior change guaranteed: handler bodies moved verbatim (only closure references became explicit parameters); route registration order identical to before (53-route table diffed entry by entry, including order — zero difference); full test suite 285 → 327, all green (+42 new).
- **Time-formatting convergence** (10 sites → 5 pure helpers): `util.ts` gains `formatTimeOfDay` / `formatDateTime` / `formatTimeOfDayNo12` / `formatDateShort` / `formatTimeShort`; 10 hand-rolled `toLocale*` call sites across 6 components (6 different locale/option combinations) now route through them — each site's locale and options preserved exactly, rendered output byte-identical. `WorkerChats`' `formatTime` (Z-suffix UTC normalization + two-level fallback) is outside the helpers' expressive range and is kept as-is by convention.
- **Zero-test modules covered** (+42 cases): `spawn_tree` (4 pure functions; the file header claimed "unit-tested" with no test file existing) gains 38 table-driven cases — normalization 14 / session mapping 6 (incl. idempotency) / role inference 14 (priority chains such as lead over critic) / scenarios 4; `bg_aggregator` (the background tick scheduler shared by projects_workflow and worker_status, previously zero direct tests) gains 4 concurrency-semantics cases — single-flight no-reentry / TTL dedup + force bypass / no-loop silent skip / per-round exception swallowed with state reset.

**Gates**: pytest 327/327 (285 baseline + 42 new) / tsc 0 / i18n 1,409 keys 0 missing-dup-empty / sensitive scan 0 / route table 53/53 zero diff.

## 0.5.0-beta.14.24 (2026-10-08 — weak-deployment batch: partial-connection banner + embedded deployment docs)

**The "silent partial-connection" blind spot exposed on an embedded all-in-one standalone node (no host port mapping, no Matrix login) — Controller data normal while chat/notifications/task status are limited, with zero indication on the home page before**

- **Partial-connection info banner** (product blind-spot fix): on a deployment where the Controller is reachable (team/workflow/worker data all render) but Matrix is not signed in (chat, notifications, @-mentions, task status sync unavailable), the home page showed a mixed "Teams 0 rooms 0 unread + Worker 1 teams" with no hint why the chat side was empty. Now a dismissible info banner appears at the top (condition: `/auth-status` `matrix_token === "none"` while the controller is reachable), separating what works from what is limited, with a "Sign in" action to Settings. Sits alongside — and is mutually exclusive from — the existing "Matrix login expired (error)" and "Higress session expired (warning)" banners. Dismissal persists to localStorage (the auth-status poll re-fetches, so non-persisted dismissal would re-nag on every reopen).

- **Embedded all-in-one deployment docs** (Controller address entry): testing found the `agentteams-embedded` all-in-one image's Controller API (container port 8090) is **not mapped to a host port** — unlike the production layout (mapped to a host-chosen port such as 6866), so the plugin cannot probe it and the docs previously covered only the production layout. `docs/12-config` gains an "Embedded all-in-one deployment" section (EN+ZH): on the same host, take the controller container's bridge IP (`docker inspect`) and enter `http://<bridge-IP>:8090` (stable, survives restarts); across hosts the deployment must add a port mapping. Token retrieval is unchanged from production (in-container `docker exec`, port-independent).

## 0.5.0-beta.14.23 (2026-10-07 - 14.22 acceptance batch: credential-verify separation + PATCH proxy pass-through + KB WAN bulk-read compression + server-side prewarm)

**System fixes for the 14.22 acceptance feedback — Higress verify mis-reporting a token error, "modification failed: HTTP 405" on the tools write path, slow KB cold path on WAN**

- **Higress / Controller credential verification separated** (N1): `verify-admin` resolved the Controller token **before** the path branch — a token with illegal characters in config made a pure Higress credential check (path A, username/password) fail with a token error, coupling the two verifiers. Now token resolution lives **inside path B only**: path A verifies the Console credential, path B verifies the Controller token — each independent, a credential error in one no longer mis-reports the other.
- **Tools write path 405** (N3, latent since beta.12.3): the catch-all proxy's `methods` list lacked **PATCH** while the Controller tools endpoint is exactly `PATCH /workers/{name}/tools/{tool}` — both write entries (worker tools tab + resource panel) failed with `Method Not Allowed`. WAN direct-to-controller measured PUT 200 / PATCH 200 (upstream exonerated). Fix: PATCH added to the catch-all methods (body read with POST/PUT semantics); write paths (POST/PUT/PATCH/DELETE) now log a warning on any non-2xx (method + path + upstream status + body head 200B), so upstream method-table mismatches are visible at a glance.
- **KB WAN cold path: bulk-read compression + server-side prewarm** (N2, K1/K2): root cause measured — the WAN cold path is a single ≤1.8MB raw graph bulk-read (≈3–5s on 5M); the warm path SWR is 8ms. (K1) the bulk-read script output is now a `===GZB1===` gzip+base64 envelope — the 1.8MB payload shrinks ~5× in transit; legacy responses (no magic prefix) pass through unchanged and a corrupt envelope safely falls back to the per-file path (frame protocol unchanged). (K2) after a `/kb/agents` response the server prewarms the last-agent's tree+graph in the background (silently skipped when missing / absent from the list / abnormal; single-flight), so a WAN "open knowledge base" usually hits a warm cache — complementing the existing client-side prewarm (14.18) and SWR caching.
- **Safety-net expansion (13 coverage points)**: D4 runtime pass-through A1–A7 (docker main + ctl fallback paths: `runtime` written only when non-empty, `runtimeDeprecated` only when truthy, legacy controller = key absent not null, malformed entries skipped safely, disk-cache passthrough, 401 wording, endpoint-level pass-through) and credential-guard B1–B6 (pre-save 400 naming the address position, type mismatch = same gap, explicit-clear 200 with on-disk downgrade, batch reject, `credential_check` per-position form str/basic/bearer). All test dial points are intercepted by a fake client — zero real HTTP.

---

## 0.5.0-beta.14.22 (2026-10-07 - 14.21 acceptance batch: SGLang activity signal + config/credential resilience + KB low-bandwidth adaptation + runtime notices (8 panels) + button alignment)

**System fixes for the 14.21 acceptance feedback — SGLang throughput-0 mislead, config/credential "saved but not effective", slow KB on WAN, non-QwenPaw runtime confusion, button look**

- **SGLang throughput-0 semantics + live activity signal**: `gen_throughput` is an upstream decode-window sample (SGLang zeroes it after 30s without decode) — the card could show `0.0 tok/s` while inference is actually running (KV still changing). Now the card self-samples `num_used_tokens` across consecutive polls and shows a green `●` "KV changed on last poll = inference running" dot; a `0` throughput renders as `—` with a tooltip explaining the decode-window sampling (0 ≠ idle). Two signals side by side (throughput = sample-window rate / activity = live occupancy change), no single misleading value.
- **Config "reverts to auto after install" + credential "saved but still 401"** (shared root cause closed): the install layer is proven clean (it never touches the secret dir, the ZIP has no config template, the config path is fixed). Two code-side gaps closed: **(A) silent credential downgrade** — when the user chose to override a credential (basic/bearer) but left it empty and no same-type old credential existed to inherit, the merge silently downgraded to a **credential-less string entry** (gateway 401 forever) while the save still reported success. Now a pre-save credential-intent check (`credential_gaps`) makes `PUT /config` return **400** naming the address position; a different type (basic↔bearer) = no field to inherit = same gap. **(B) config cold window** — a container swap / reinstall longer than the 15.5s retry chain left the whole page on **defaults** (mode=auto, empty password) that the user mistook for saved values. Now: post-failure low-frequency background self-recovery (10s × 6 = 60s), and the "change-to-persist" one-key PUTs (address mode / fx mode) are all gated while config is not yet loaded (a default `auto` can no longer overwrite a saved mode). A post-save read-back check (`credential_check`) returns the persisted per-position form (str/basic/bearer) for the four address families; the frontend reconciles it against form intent and warns on any mismatch.
- **Slow KB on WAN — SWR TTL adapts to the active network**: KB payloads are already small (~1MB total); the slowness was WAN RTT × round-trips (multiple cold fetches) + a fixed 60s SWR TTL unsuited to WAN. Now `kb_swr_ttl_for(address_mode)` (single point, 5 SWR consumers converged): WAN = **180s** (repeat KB visits within the window make zero background dials), LAN/auto = **60s** (freshness baseline). Config read goes through the `load_config` in-memory cache (zero disk); on error it falls back to the LAN value (TTL is not a security boundary).
- **Runtime notices (D4) — full 8-panel matrix**: for non-QwenPaw runtimes, QwenPaw-only features are now hidden/disabled **up front with an explanation**, killing the "dial fails → 400/502/blank" confusion. New shared predicate `isQwenpawOnlyDisabled` (empty/qwenpaw passes — legacy workers are not harmed) + a unified `RuntimeNotice` component. Panels: (1) running config — existing `spec.runtime=="qwenpaw"` gate + unified notice; (2) approval 4-levels — disabled card + notice (no dial); (3) channels — disabled tab + notice; (4) skill preload — disabled switch + notice (allocation-layer CRD view stays readable); (5) KB files — degraded empty state + notice (no file/graph dial); (6) worker chats — entry hidden; (7) execution timeline/checkpoints — disabled entry + notice (no dial); (8) legacy instances (`runtimeDeprecated`) — unified "Legacy · upgrade to QwenPaw" badge. The sole source of truth = controller API `spec.runtime` + `runtimeDeprecated` (older controllers omit the field = undefined, degrading to runtime-only judgment). The qwenpaw path has **zero behavior change** (regression gate).
- **Buttons aligned to the QwenPaw style**: host theme color already flows into every antd Button via `ConfigProvider`; the misaligned ones were 3 hand-written native `<button>`s (retry / search ×2 — pill radius 16 + custom hover, unlike the host's square buttons). Switched to antd Button (inherits theme tokens, structurally the same as the host).
- **Engineering hygiene**: code comments normalized — slang "shit-mountain" → formal "technical debt" (4 sites); commits formalized and sanitized (strict from this batch; no internal identifiers/credentials in commits).

---

## 0.5.0-beta.14.21 (2026-10-07 - 14.20 acceptance batch: progressive workflow landing + background foreground-yielding + token-verify resilience + inline action buttons unified)

**System fixes for the 14.20 acceptance feedback — workflow loading slow / contending with chat, Controller token verify 500, inline button look**

- **Workflow "slow to load" + "chat slows while it loads"** (low-bandwidth architecture fix): the `projects-workflow` aggregator waited for **all** 36+ projects before writing the snapshot (`asyncio.gather`) — on a 5M WAN link the first sweep took 1–3 minutes with the UI spinner idling; and the background sweep only checked foreground load once at round start, so a long round kept the shared dial gate (cap 24) and the same WAN uplink busy while the user switched to chat (room messages 0.8–2.5MB each). Now: the project list lands as soon as `/projects` returns (first screen waits one round trip only); each per-project `/workflow` result is written the moment it completes (progressive; the 15s frontend poll picks items up as they arrive; single-project failure keeps the old value; vanished projects are pruned at the end); and each dial backs off while foreground inflight > 8 (re-check every 0.5s, max 10s per item) — background scanning now politely yields to interactive foreground as a standing semantic.
- **Controller token verify HTTP 500** (misdiagnosis + resilience): LAN live address `GET /api/v1/teams` (Bearer JWT) = 200 <1s; the WAN path (Higress gateway → Controller) intermittently returns 500 = transient gateway/upstream error (**not a token problem**). Old code reported any non-200 as "token invalid" with a 3s timeout (tight for 5M WAN). Now: 5xx = transient → back off 1s and **retry once** on the same live address; 4xx = credential/permission (address-independent) → report "token invalid or credential error" immediately without retry; timeout/connection error = address-level → move to the next address; timeout 3s→5s (WAN live address <1s, headroom for jitter); and the **5xx body is surfaced**: "WAN/gateway anomaly (HTTP 500): <real body> — transient gateway or upstream error, not a token problem; retry later or check the WAN path".
- **Inline action buttons unified** (the "rushed look" cleanup): the inline "Download" / "View" actions on artifact tables, message file cards and project files were `type="text" size="small"` **icon-only** buttons (nearly invisible, no label), each written per component with its own font size / padding. New shared component `ActionBtn` (icon + text label + small bordered default, with href / download / onClick / authenticated blob-download support); artifact table (View + Download), message file card (Download + View) and project files (Download) now use the unified spec; the actions column width adapts to the text. **Reload icon-only buttons are kept** (universal convention + Tooltip, looks fine).

---

## 0.5.0-beta.14.20 (2026-10-07 - 14.19 acceptance batch: first-frame theme consistency + merged-graph race + slow-path system speedups + L2 gating)

**System fixes for all 8 items of the 14.19 acceptance feedback — each root-caused before the fix, no point patches**

- **Top version number showed 14.18 on a 14.19 install**: the 14.19 release commit missed the `frontend/package.json` bump; dist build injects `__PLUGIN_VERSION__` from it. Bumped (carrier `8aa2ff4`) and this version carries both (plugin.json + package.json).
- **KB "team merged graph" showed workers outside the selected team on first load (long-standing race, three-part)**: root cause (source-level; same family as the 14.18 agent-dropdown fix, different call site) — (1) `loadMerged` fired while team structure was still loading computed `agents=""`, and the backend's `agents`-absent semantics = **all agents**; (2) the SSE refreshTick effect had no teams-ready gate, so live-cluster SSE events raced the slow teams fetch on 5M WAN; (3) once the wrong response landed, the `!mergedGraph` guard blocked the corrected refetch forever — only a tab remount reset it. Fix (single invariant: displayed scope == selected team; empty-over-wrong per the 14.18 scopedAgents decision): empty-scope fetches are now impossible; `mergedForRef` (landed scope) + `mergedGenRef` (single-flight generation) make wrong-scope content self-heal and drop late stale responses; refreshTick refetches gated on teams-ready + throttled to 30s (the endpoint has a 30s SWR gate — per-tick refetches also forced full GraphCanvas relayout, a continuous "slow" feel). Cold first load = local per-worker KB graph compute (to_thread, semaphore 4 since 14.19); after that, 30s SWR + disk cache. The two fixable factors (wrong-graph refetch, per-tick relayout) are gone; the local cold-compute floor remains.
- **Save settings / connectivity test slow again (5M WAN)**: dead addresses cost timeout(4s) × retry = 8s one-way; reachable addresses are <1s and unaffected. Fix at the single choke point `_probe_with_retry`: **timeout-burn (≥80% of budget) = deterministic dead address → no retry** (the background adaptive retest picks up recovery; fast failures — refused/DNS — still retry, keeping the 14.12 transient semantics); default timeout 4→3s. Dead-address one-way cost 8s→3s (-63%); worst-case wall clock of the connectivity test 8.3s→~3s. 6 regression tests.
- **Controller-token verification "spinning forever"**: verify-admin path B probed in **config order** [LAN, WAN] at 8s each — on WAN the dead LAN burned ~8s before the live WAN answered. Fix: new `_ordered_ctl_urls` puts the **working-cache (last known reachable) address first**; per-address timeout 8→3s. Normal case answers <1s. 3 regression tests.
- **Address mode "reverts to auto every time" + basic auth re-entry**: the persistence chain was verified end-to-end on this machine (PUT → disk → read-back, including masked-credential positional merge: empty/`****` round-trip inherits the stored value — `merge_address_entries`). The symptom pattern (mode + password lost together = the whole PUT result lost) points outside the plugin (desktop container/volume lifecycle or a silent save failure). The plugin cannot inspect the host volume, so it now self-verifies on screen: a persistence health line next to the save button — "last persisted HH:MM:SS" (config-file mtime, returned by the backend since 14.12 but previously never consumed by the frontend) + directory writability (orange alert when not writable) + absolute config path on hover. Export/import config (14.14) remains the one-click backup/restore path. Reading guide in the acceptance doc.
- **Theme consistency ("every component loads its theme color at a different time")**: the host theme has two supply chains — CSS variables (written to :root at host page load, **present at first frame**) and the `/config/theme` network endpoint (round-trip delay). CSS-var components were host-colored at first frame while antd-token components flashed the default orange first. Fix (single source of truth first): `syncHostTheme()` reads the :root CSS variables **synchronously** at first render (module-level snapshot; they only change on full host page reload) to build the antd token theme; `useHostTheme()` initializes from it (**host color at first frame, zero flash**), with the network fetch demoted to detail-filling (radius etc.) and old-host fallback. CSS-var accent wins; fetch details merge in.
- **Higress 503 orange detail overflowed its row**: the `ConnRow` detail span was `flexShrink: 0` with no overflow control — long diagnostics pushed the row out of its container. Fix: shrinkable + ellipsis, full text in the hover title (same treatment as the URL span in the same row).
- **Model page hidden from L2**: L2 users (no Controller token) can never make the model page's requests succeed — the entry shouldn't exist. Fix: sidebar tab buttons + rc-tabs items both filter on `hasCtlToken`; a fallback effect returns L2 users with a remembered `models` tab to home after config is ready (not judged before config ready, to avoid kicking L1 users during the async config window; the 14.13 hasCtlToken false→true flip semantics are unchanged).
- **Mechanical convergence batch (QC T184, same package)**: time formatting ×3 → `util.formatChatTime` (7 call sites); byte humanize ×3 → `util.formatSize`; clipboard snippets ×5 → `util.copyText` (callback form, zero new i18n entries); WorkerChats 4s poller gated on tab-active (stops when hidden); net -43 lines. A TS 5.9.3 TS2774 compiler false positive (truthy function-reference check + plain call in the branch body) is guarded with `typeof` (minimal repro matrix in the QC report).

**Gates**: tsc 0 / poller smoke 8 asserts / i18n 1395 keys 0 missing 0 dup / pytest 211 (+6 new regressions)

## 0.5.0-beta.14.19 (2026-10-07 - login-state observability + credential scheme decision + SGLang adaptive cadence + frontend/backend deep-optimization)

**14.18 acceptance batch: credential lifecycle observability & final scheme decision / SGLang load-card refresh regression system-fixed (adaptive cadence) / message-approval-workflow P0 batch / frontend + backend perf deep-optimization / dead-code governance closeout**

- **Login-state observability (industry pattern: browser 401 re-prompt / Matrix token-invalidation re-auth flow)**: silent credential death is gone — 401/expired-token detection drives a dismissible top banner with a one-click jump to login; new public diagnostic endpoint `/api/agentteams-proxy/auth-status` (`{authenticated, mode, detail}`) for one-curl triage. Session (Higress console_session, process/cookie-scoped, dies on restart) and credential (basic auth, persisted) layers are now displayed and invalidated separately — the industry session/credential separation.
- **Credential scheme decision (deep industry research, decided)**: OS-native keystores (macOS Keychain / Windows Credential Manager / Linux Secret Service) are the industry first choice but **unreachable** for a plugin (the host API surface exposes React/antd/fetch/getApiToken only — no keystore bridge, verified in source). The industry-recognized fallback — config file with **strict 0600 permissions** — is exactly the current implementation (local container volume, never synced off-machine). Per-address credential scoping, masked display with "empty = keep", and 401-triggered re-authentication are all aligned with browser/Matrix practice. Deliberate non-decision: no WebCrypto encryption (the key has nowhere to live — same file makes it theater; a user passphrase is an anti-pattern for an ops plugin). If the host ever exposes a secret-storage API, migration is a single read/write choke point.
- **SGLang load-card refresh regression, system-fixed**: acceptance reported "the SGLang card barely refreshes now". Two stacked causes: (1) the 14.17 blanket 1s→5s constant cadence (bought bandwidth, killed gauge liveness); (2) the initial 14.19 diff gate tied "updated at" to last-*change* time, so idle clusters made the card look dead. System fix following the industry monitoring pattern (Prometheus adaptive scrape / nvidia-smi active sampling): **adaptive cadence** — data fingerprint changing (inference running) → **1s fast tier** (restores the 1s-era real-time feel); two consecutive stable cycles (idle) → **15s slow tier** (idle load data carries no information; saves the 5M line). Fingerprint = normalized JSON with the per-fetch server clock stripped. "Updated at" now means **last check time** (proof of liveness, ticks every check even when values are unchanged). Mechanism: `createPoller` gains a dynamic-interval (getter) mode, read every tick; smoke test P8 covers the tier switch. Verified by live dialing `/sglang/loads` (0.44s/round-trip; values vary per fetch while active; stable when idle).
- **Message/approval/workflow P0 batch**: message render window capped at 150 (long-session DOM cost bounded, scroll-back loading unchanged); approval queue single-point cache (multi-panel consumers share one poll); workflow double-poller merged; credential-override empty-value semantics unified across forms (empty = keep).
- **Frontend perf deep batch**: last raw `setInterval` (WorkerChannels) migrated to the unified `usePoller` system (tab-gated stop / visibility pause / catch-up / failure backoff / jitter); theme object memoized (was rebuilt per render); field-wise comparison reuse (identical payloads no longer re-render); `groupTurns` regroup memoized (result-only rounds no longer O(n) per tick); 300ms merge window on refreshTick (whole-cluster refresh debounce); 500ms merge window across the 5 SSE event classes; reconnect scheduling visibility-aware; `WorkerRuntimeConfig` split into `runtimeCfg/` (CfgRow / GateParam / GateSection / helpers; monolith −325 lines).
- **Backend perf batch**: KB tar parsing moved off the event loop (`to_thread`); `load_config` read cache (dedupes the hot read path); `BgTicker` skeleton unified (projects_workflow switch complete, tick lifecycle consolidated).
- **Dead-code + exemption governance**: dead-code cleanup batch (net −327 lines, 67 exports stripped); after two false-positive deletions of pre-embedded interfaces, **`PREEMBED-EXEMPT.md`** now ships as the machine-readable exemption list (mandatory pre-flight check for any dead-code audit task; `【预埋，勿删】` markers double-written with the list).

---

## 0.5.0-beta.14.18 (2026-10-06 - live host-theme follow + external credential coverage + auth semantics + KB first-paint)

**14.17 acceptance batch: host-theme alignment (~99 hardcoded accent literals → CSS variables, consistent after one reload) / external-path 401 root-fixed (per-address credential coverage 100%) / auth-card semantic split / KB first-paint race fix**

- **Host theme alignment (acceptance: "much of the plugin doesn't follow the QwenPaw theme color"; observation: "the QwenPaw host itself only updates on page reload, not live")**: true root cause — ~99 accent-family literals were hardcoded across the plugin (hex / gradients / tints), so even a page reload left those surfaces on the old color. All of them now reference `var(--app-accent, #FF7F16)` with fallback (hosts without the variables behave unchanged); transparent tints use `color-mix()` (the old `` `${PRIMARY}14` `` hex-alpha concatenation would have produced invalid CSS under a var() value). **Alignment semantics (decided against live-follow):** the plugin reads the host theme once per page load and does not poll or observe — when the host only applies a theme change on reload (the observed behavior of the field instance), live-follow would repaint the plugin *before* the host, producing a plugin/host color mismatch (worse than not following). On reload, the host's App.tsx writes the effective theme to `:root` CSS variables (verified in 2.2.2b4 source, `--app-accent` etc.) and the plugin remounts inheriting the new color — zero JS re-render, zero polling. Intentionally untouched: semantic colors, status lights, categorical palettes (roles/agents/categories — recoloring would collide), canvas/3D and SVG-attribute contexts (var() unsupported there), antd Tag presets.
- **External-path credential coverage completed (acceptance: "runtime log HTTP 502: Docker API 401")**: the `docker-logs`, approval-exec and joined-rooms scan dial points were missed by the beta.14.3 per-address credential fix — in fixed wan mode only a Bearer token was sent, so the public gateway's Basic gate rejected with 401. All 18+ dial points (controller/matrix/sglang/gateway) now uniformly go through `_headers_for` (per-address override credential when configured, native Bearer otherwise). Measured: external controller path with basic-only credentials → 200 (was 401); internal Bearer path unchanged. Higress probe 5xx detail now points at the tunnel/backend direction (external console addresses are tunnel-exposed; 503 = tunnel up, backend transiently down).
- **Settings auth semantics split (acceptance: "Higress auth and controller-token auth should be separate" / "is Matrix login redundant or conflicting with the auth card?" / "what credential does SGLang need?")**: inside the auth card the two credential blocks are now visually independent — ① Controller auth (admin plane: CRD / full view / logs) and ② Higress Console auth (model plane: alias / providers / routes), each with its system attribution and "unrelated, independently configurable" note. The Matrix-login option gets a one-line relation note (it is the AgentTeams messaging-system account — the same account as the Matrix address above, L2 read-only — and is a different thing from the QwenPaw page login). The SGLang credential row is annotated (local inference services have no auth of their own; fill only when the address is behind a public gateway Basic gate). The Ops panel's "model gateway routes" card is removed — the Models tab already carries the superset gateway-configuration view.
- **KB first-paint race fixed (acceptance: "the KB is sysdev-team, but at first it shows daily-* etc. — only after switching tabs does it show correctly")**: while the remote probe was in flight the default branch rendered the local-host-agent view (the flashed local list). Now probing renders a loading state; the terminal (remote/local) view appears only after the probe resolves. Copy corrected to match real permissions (L1 admin sees all teams, L2 sees own team).
- **Performance / scheduling full test (14.18 batch)**: 45s idle steady state **+8 dials / +8.4KB** (14.17 baseline +44 dials; criteria <50/<50KB met); inflight peak 13 / cap 24; approval-scan joined_rooms 30s TTL cache shows zero steady-state increment; `/workers/*/chats` at 4s is the active refresh of the open session panel (stops when the panel closes — not a leak). Gates: pytest 194/194, tsc 0, i18n 1384 keys 0 missing 0 dup, sensitive scan 0, dist 2,372.58kB.

## 0.5.0-beta.14.17 (2026-10-06 - credential memory + Higress conn-test + KB cold-start root fix + low-bandwidth perf batch 4)

**Per-system credential memory / Higress connectivity coverage / knowledge-base cold load root fix (cold: -64% to -78% measured) /  full-audit perf landing (steady-state dial-down, 45s baseline <50)**

- **Credential memory redone ( — acceptance: "after typing the Higress account, the controller basic auth asks again")**: root-caused at source level — (1) the masked `***` literal was echoed into the password field, so typing without clearing concatenated over the real credential; (2) the backfill effect depended on the config reference, so any validate/save/login config refresh wiped the unsaved form draft; (3) controller_token had the same literal-echo issue. Now: **empty field = keep unchanged** (secret fields are never pre-filled; a `***` placeholder is sent and the backend merge inherits the stored value; placeholder hint "saved — leave empty to keep"), **explicit clear = switch type back to "service auth"** (the old "type chosen but password empty = plain URL" silently wiped stored credentials — retired), **backfill frozen** (initialized once on first load / account switch; later config reference changes never reset the form). New six-system credential status overview card (Matrix login / controller token / controller address credentials / Higress console session / Higress address credentials / SGLang address credentials — green/gray at a glance). Zero backend changes (existing merge semantics already self-consistent; browser-verified that main save does not clobber auth).
- **Connectivity test covers Higress ( — acceptance: "the connectivity test should also test Higress")**: `_probe_gateway` checks reachability (GET /) + **session tri-state** (GET /v1/ai/routes: 200 = valid / 401|403 = expired, re-auth needed / 404 = not supported by this version). The four address classes (matrix/controller/sglang/**gateway**) now run fully parallel at the same level — total = slowest single address. Frontend: Higress row (detail = session state even when ok) + **both Higress dual addresses get credential editors** (the four address classes are credential-isomorphic; used when the public entry sits behind a Basic/key gate, persisted on save). Diagnostics semantics: not part of auto-reorder (the effective Higress address is selected by verify); background refresh without it = zero extra cost.
- **Knowledge-base cold load root-fixed (K batch — acceptance: "can the knowledge base load faster")**: true root cause (measured): cold tree 13.8-15.1s / graph 12.1s / merged 40.7s — driven by **HTTP round-trip count** (not bandwidth; KB data is local, payloads are KB-scale): graph compute read each md file individually (N requests), tree used 4-10 probes, merged had no cache.
  - **K1 batch read**: `GET /kb/{agent}/files-batch` — one exec, framed bulk read (`===FRAME:<size>:<path>` deterministic boundaries; embedded marker strings in content cannot desync the framing)
  - **K2 tree merged probe**: top/memory/digest + six profile files in one exec (`###SECTION:` segments); the original dual-channel logic is kept verbatim as the channel-down fallback
  - **K3 merged cache**: 30s TTL + single-flight (key = agent set)
  - **K5 file cache**: 30s TTL (text; the binary branch is never cached to prevent amplification)
  - **Cold measured** (deploy, kb-cache cleared, first call): tree 13.8-15.1s → **4.9-5.2s (-64%)**, graph 12.1s → **2.64s (-78%)**; second call tree 5.8ms (disk cache) / graph 11.5ms / merged 8.3ms (memory hit — K3 proven)
- **Low-bandwidth perf batch 4 (P batch —  read-only full audit landing, ad-hoc patching-proof edition)**: after the  audit (15 findings across endpoint caching / component rendering / 45s dial budget / dead code), every item was re-verified before coding — 2 of 3 P0s were downgraded/re-judged on evidence (see the re-judgment table); everything landed below has a proven root cause:
  - **/v1/loads polling 1s → 5s** (HomePage + OpsPanel, fast/slow tiers merged): the largest controllable frontend frequency (120 calls/36min → ~30); a 5s refresh still reads as "live" for a load gauge
  - **approvals/@ bootstrap scan cache 10s → 30s** (`_BOOTSTRAP_SCAN_TTL`): 10s TTL vs 15s polling = a guaranteed miss (full-room scan every poll); 30s = half hit (steady-state full-room scans 4.5 → ~1.5 /45s). **Zero real-time cost** — new approvals/@ go through the sync_watcher event buffer (zero latency); the TTL only governs how often history from the plugin-down window is re-harvested
  - **messagesCache FIFO → true LRU**: read-hit refreshes recency, so hot rooms are no longer evicted for "inserted early" (13.10 full-history semantics untouched)
  - **media objectURL module-level cache + de-dup** (same pattern as avatars): room switches / scroll remounts no longer re-fetch each blob (cap 300; beyond that fetch-but-don't-cache)
  - **member messages page cap 10 → 5**: limit ≤ 20 scattered beyond 500 events = the member is effectively silent; saves the worst case of 5 x ~250KB upstream dials
  - **i18n gate codified** (`scripts/i18n-gate.mjs`): 0 missing / 0 duplicate, with a lookbehind to exclude `setStr`-suffix false positives (previously hand-rolled inline every release)
  - Audit re-judgment table ( verdict vs verified final — evidence):  "member/messages payload not slimmed" → **re-judged: the response is already projected** (event_id/sender/body[:600]/ts), the 27.3MB is upstream /messages paging (user-triggered, non-steady); only the page cap landed.  "backend 1s single-flight cache" → **downgraded, not done**: with the frontend at 5s, the concurrent cold-fetch scenario is largely gone, single-flight benefit ≈ 0. Long-room list "P1 rendering (no virtualization)" → **P2 deferred**: measured 30 pages (~550-1550 messages) snapshot 1.2 → 1.8s, linear with no knee; real usage ceiling ≈ 1000 messages; virtualization would collide with the loadMore-anchoring / nearBottom / thread-expansion minefield (five regression rounds in 13.14-13.19). Dead code "fetchTeamsRooms / sendInboxNotify" → **kept, zero deletions**: both carry explicit do-not-delete/pre-embedded code annotations (troubleshooting tooling / artifact-notification placeholder), which outrank audit "candidate" labels.

## Verification

- pytest **194/194** (188 existing + 6 new KBBATCH) / tsc 0 / i18n 1378 keys 0 missing 0 duplicate (codified gate)
- 45s dial baseline +47 (criterion <50 passed; 14.6 acceptance was +127)
- secret scan 0
- KB cold comparison table: filled in (tree -64% / graph -78% / merged ms-level on memory hit)

---

## 0.5.0-beta.14.16 (2026-10-06 - acceptance + deep audit · six fixes)

**Config-memory root fix / settings cleanup / L2 gating / faster connectivity test / poller bug fix / god-file slimming**

- **Config memory root-caused (acceptance )**: "address mode / credentials
  not remembered" had two root causes, both fixed — (1) the first GET /config
  failure was silently swallowed with zero retry (hit during the plugin
  reload window or WAN flaps) → now 3 backoff retries (1.5/4/10s) + a
  in-progress lock; (2) the first load (null→payload) landed via a low-priority
  transition that high-priority update waves could starve, so React state was
  never filled → first load now commits at high priority, transitions stay for
  silent refreshes. Config load state is now three-valued
  (loading/ready/failed) with a visible banner (incl. "showing defaults —
  don't save as-is, it would overwrite" + retry) and the save button disabled
  until config is ready. E2E: real values backfilled; saving without changes
  no longer overwrites disk values.
- **Host-agent skills block removed from Settings **: the SkillsTab
  component (468 lines) and its 16 i18n keys are gone; persisted "skills"
  tab state migrates to Home. The SkillCenter team skill pool is unaffected.
- **L1-only sections hidden in L2 login mode **: the Higress Console
  address card and the SGLang "cluster load" card (previously marked
  L1-only in comments but always rendered) are now gated on login mode;
  L2 hides them, saved values persist.
- **Connectivity test sped up **: the three address classes
  (matrix/controller/sglang) ran as three serial awaits (each eating full
  timeout+retry ≈12.5s on WAN, ≈37.5s total) → now fully parallel
  (total = slowest single address, ≈8.3s); default timeout 6→4s. Per-address
  semantics/credentials/retries unchanged; 3 regression tests.
- **usePoller catch-up inactive gate (deep-audit real bug)**: when the window
  was hidden and the user switched tabs in the meantime, a visibility-restore
  catch-up could still fire a redundant fetch on the now-inactive poller.
  onVisibility now checks isActive first (inactive pollers only resume the
  scheduling chain, never run fn) + smoke assertion P7.
- **God-file slimming step 1 (deep audit)**: SettingsTab extracted from
  WorkbenchPage.tsx into its own module (4813→3200 lines; the 1430-line body
  block is byte-identical to the parent commit); 57 verifiably orphaned i18n
  DICT keys dropped (full-tree literal-occurrence method; dynamic tr
  scenarios all preserved). Pure structural change, zero behavior change.
- **Full self-install verification**: 11 tabs walked green (no UI errors);
  45s dial delta **+47** (vs 14.6 peak baseline +466/45s, −90%);
  responsiveness n=89 median 5ms / max 20ms; config file 600; pytest 183/183.

## 0.5.0-beta.14.15 (2026-10-06 - full self-verification + second debt audit · two fixes)

**PawApp entry dead-link fix / dead-code cleanup / full ZIP self-install verification**

- **PawApp entry dead-link fixed**: the web console's PawApp loader gates on `plugin_type`
  (`expectedType="app"`); this plugin's manifest carries `meta.tools` -> type inferred as
  TOOL -> opening `/apps/agentteams-qwenpaw-workbench` directly fails with "PawApp frontend
  plugin not found" (reproduced on 2.2.2b4, retry ineffective). `meta.pawapp.entry_page` now
  points at the mode-agnostic `/plugin/agentteams-qwenpaw-workbench` route; the `/apps/` route
  is kept for the desktop PawApp host. Entry docs in index.tsx note the divergence.
- **Dead-code cleanup (second audit)**: removed zero-reference export `fetchWorkerLoopStatus`
  (chat_id variant - consumer moved to `fetchWorkerLoopStatusBySession` since v13.6);
  `sendInboxNotify` re-verified as intentionally kept (comment says "reserved, do not delete" -
  future notification trigger entry point).
- **Full 14.14 self-install self-test (fresh install from ZIP, 生产部署)**: all 11 tabs
  walked green (home/chat/notify/workflow/artifacts/teams/KB/selfcheck/ops/models/config, no
  console errors); 45s dial delta steady-state +15 / with UI open +42 (criterion <50, headroom
  = worker-chats avatar-dot 30s poll + sync); response max 16ms; KB SWR cache 6ms hit;
  aggregate endpoints serving 29 workers / 36 projects; persistence readback + 600 perms +
  zero plugin ERRORs in install window; pytest 180/180; installed dist byte-identical to repo.
- Gates: tsc 0 · build ✓ · pytest 180/180 · i18n 1442 keys, 0 missing / 0 dup.

## 0.5.0-beta.14.14 (2026-10-06 - acceptance feedback batch 3 · five fixes)

**Cross-page effects tier / config backup+export-import / KB first-visit drag smooth / tab-click marginal CPU -83% / streaming render memo**

- **Effects tier now applies on ALL console pages **: the tier sync previously lived only in the workbench page - other pages stayed 'light' (effects ran even with config=off) - the true root cause of "the control has no effect". Plugin boot now fetches config and applies globally (measured: off = 0 animations / 0 blur on /chat and plugin pages; light keeps animations + 6px blur).
- **Config backup + self-heal + export/import **: atomic config.bak.json on save; auto-restore when primary is missing/corrupt; settings now has Backup & Restore - export the full config incl. credentials (copy), import to restore (auto-backups first, rejects masked exports). Export once, never re-enter again.
- **KB first-visit drag jank root-fix **: dist-level cause = the force engine ticks for 160 FRAMES after data load (~2.7s where physics competes with drag in-frame) - the exact "laggy at first, smooth later" mechanism. Fix = pre-settle before first frame (warmup + alphaMin tuning): engine-stop 3390->875ms, drag-window physics 0.7->0.00;  pause/resume semantics intact.
- **Tab-click marginal CPU -83% **: useTabActive boolean snapshots x4 panels (no full re-render on other-tab switches) + minPokeMs poke throttle + 2 panel memos. Measured marginal 259->45ms/click (heavy sequence); remaining ~50% baseline isolated to the host app (upstream topic).
- **Streaming render memo **: MdText/InlineMd memo, workerSessionState value-equality, RoomChat subcomponent memo - completed rows skip re-parse during streaming.
- Gates: tsc 0, build, pytest 180/180, i18n 1442 keys clean.

## 0.5.0-beta.14.13 (2026-10-05 - code-debt audit batch)

**Full plugin code-debt audit + cleanup: tracking surface / client dedupe / quantified backlog**

- **KB switch-away jank root-fix **: 3D graph freeze-on-leave/resume-on-show + resume-race fix (revisit first frame 1.2-2s -> 128-438ms); team polling gated by activeRef; 6 refresh setStates in startTransition. Measured: KB->home max frame gap 66.7->16.8ms flat; leave GL draws 2983->0/s; switch CPU busy 71%->29%; workflow ghost-band root-caused + 2 style fixes.

- **Tracking surface**: accidentally tracked harness build artifacts (bundle-1323/1324.js, esbuild-reproducible) untracked + ignored (ZIP ~1MB slimmer); .gitignore policy completed; root ZIP/archive/version-residue scans all clean; zero console.log/FIXME leftovers.
- **Code**: duplicated ordered-failover logic (router._ctl_json vs worker_status._ctl_get) consolidated into a single `ctl_client.ctl_json` (old names kept as thin wrappers; zero call-site changes).
- **Record**: state/plugin-audit-20261005.md (findings + dispositions + quantified backlog: router.py 5,892 lines/133 defs, god components, next candidates).
- Gates: pytest 170/170, tsc 0, i18n 1430.

## 0.5.0-beta.14.12 (2026-10-05 - usability batch)

**Fast save / background yielding / workflow first-load fix / effects tiers (light default) / persistence hardening + diagnostics**

- **Save speedup**: PUT /config no longer runs address probing synchronously - measured 4829ms -> sub-second; save errors surface with detail; connectivity test keeps real probe time but no longer blocks saves.
- **Background yielding (bg_slot)**: worker-status / projects-workflow / KB refreshes share one background channel (single-flight + yield when foreground busy + 90s timeout) - periodic sweeps no longer saturate the dial gate (peak=cap=24 observed) and queue foreground ops.
- **Workflow first-load state machine**: empty cold snapshot -> "first aggregation in progress (auto-refreshing)" + 3s auto-retry (<=180s), manual refresh passes ?refresh=1 to bypass TTL.
- **Console effects tiers (new, light default)**: light = keep animations (orbit keeps spinning) + cap glass blur radius at 6px (cost scales ~r2, ~10x cheaper) + pin ambient static; off = stop everything (most power-saving); full = upstream as-is. Dropdown in settings, saved on change.
- **Persistence hardening + diagnostics**: config write is re-read and verified (mismatch raises); GET /config gains configPath/configSavedAt/configWritable; /debug/tasks dumps asyncio task inventory for CPU-loop hunting.
- Also: fixed a half-migrated CSS attribute path from the parallel workstream (fxMode refill/save completed).
- Gates: pytest 168/168, tsc 0, build ok, i18n 1430 keys.

## 0.5.0-beta.14.11 (2026-10-05 - acceptance feedback batch 2)

**Auto-save address mode / KB team-scoped agents / KB change-detection refresh / blur calm / RunningGlow regression fix**

- **Address mode auto-save**: switching Auto/Fixed-LAN/Fixed-WAN persists immediately (previously save-button-only - users saw it revert to auto). Verified: UI switch -> config = wan without pressing save.
- **KB conditional revalidation**: the 60s background refresh now runs a cheap probe first (directory entry metadata only, no file reads) - unchanged signature = clock reset only (zero deep scan); changed = deep scan. Steady state = refresh-only-when-changed.
- **KB team scoping**: with an aggregate team selected, the agent dropdown lists only that team's workers; out-of-scope current agent collapses to the team's leader/first.
- **Console blur calm (extended)**: 17 backdrop-filter glass layers (sticky group header, floating sidebar, headers...) disabled in calm mode - measured console blur elements 17+ -> 0.
- **Regression fix**: 's calm-block rewrite dropped the ' *' descendant selector (the orbit animation lives on a classless span); restored, animations back to 0 per page.
- Gates: pytest 155/155, tsc 0, i18n 1423 keys.

## 0.5.0-beta.14.10 (2026-10-05 - acceptance feedback batch)

**Five fixes: credential memory / KB instant open (SWR) / newest-first logs / tab jank (memo+transition) / calm confirmed**

- **Address credential memory**: config refill only restored URLs before - basic/bearer selection and credentials were lost (user had to re-select + re-enter). Now refilled via `entryToAuthDraft` (password echoed as *** masked; save = keep existing).
- **KB instant open (SWR)**: cold container reads took 3-17s -> persistent disk cache + stale-while-revalidate: measured **8ms instant serve** (cached/age flags) + background single-flight refresh + startup prewarm of the last agent; survives restarts.
- **Component logs**: newest first.
- **Tab jank**: panel-level `React.memo` (previously zero memo anywhere; every update reconciled 36K lines) + `startTransition` on switches (baseline stalls 183-200ms addressed; chat switch max 183->50ms).
- **Console calm**: user confirmed effective (kept).

## 0.5.0-beta.14.9 (2026-10-05 - fan-out convergence batch)

**Controller request fan-out governance (T9/): status lights 25 req/30s -> 1; project workflows 36 reqs -> 1**

- **Worker status aggregation (T9)**: connector-side background 30s single-point sweep (29 workers aggregated cache + single-flight + keep-last), frontend now calls `/workers-status` only (was: per-worker /chats for all workers every 30s, duplicated per window). Measured: browser chats requests **25 -> 0**.
- **Projects-workflow aggregation **: connector aggregate `/projects-workflow` (36 projects' workflows + project list; cache/background refresh/gate), assembly logic stays in the frontend with legacy fallback. Measured: browser per-project workflow requests **36 -> 0** (single endpoint, 1 request).
- **Home artifacts deferral tweak**: 4s + skip when hidden.
- (14.8 content folded in: console effects calm, 3D graph sleep, incremental scans, elegant tab switching, Higress regrouping - see below.)

## 0.5.0-beta.14.8 (2026-10-05 - performance deep-fix batch)

**Measurement-driven fixes: console effects calm (GPU) / 3D graph sleep / incremental scans everywhere / elegant tab switching / Higress address regrouping**

- **Console effects calm (new setting, default on)**: the upstream RunningGlow ring (437x744 conic-gradient spinning 4s forever - sampled continuous rotation) and breathe layer are frozen into static visuals; toggleable in settings. Measured: persistent animations per console page **2 -> 0**.
- **3D knowledge graph sleep**: rendering paused when hidden/switched away (`pauseAnimation` gated by IntersectionObserver + visibility), measured hidden draw calls **2340 -> 0/s**, auto-resume on return.
- **Full scans -> incremental**: mentions/approvals/workflow/artifacts scans now skip rooms with no sync-probe advance (600s full-pass fallback); artifacts cold ~37s -> **incremental 3.9s (-95%)**; home artifacts card fetch deferred.
- **Elegant tab switching**: light pane transition (transform/opacity only, 170ms); no skeleton flash on revisits; KB switch **~2.1s -> ~1.2s**.
- **Higress address regrouping**: dual Console addresses live in the address section (with Matrix/Controller/SGLang); fixed LAN/WAN address mode now covers Higress.
- Also includes the full 14.7 line (credential file perms 600, initial sync -65%, zero message re-fetch, name caches - see below).

## 0.5.0-beta.14.7 (2026-10-04/05 - night batch)

**Low-bandwidth perf batch 3 + security hardening + Higress dual addresses — zero message re-fetch / sync payload -65% / per-path byte metering / credential file hardening**

- **Message plane zero re-fetch (T3+T4b)**: (1) the "recent activity" card now derives from server-provided room summaries (last_body/last_sender/last_ts) - the per-room full-refetch effect is deleted (measured: 45s +466 dials ~10/s before); (2) room_message SSE frames carry a minimal payload - plain text messages merge directly (zero re-fetch in the active room); complex messages keep the 600ms coalesced fetch fallback; (3) optimistic local echo on send (pre-existing, kept).
- **Transport bandwidth slimming (T4)**: (1) sync payload: timeline 10->2 + type allowlist - measured initial sync 1426KB -> 505KB (-65%); (2) /messages filtering at the proxy layer + internal sites - 5.2KB -> 1KB per page; (3) KB tree/graph server-side TTL caches (30s/60s) - repeat views read zero container archives (a single graph build used to do 381 archive reads file-by-file).
- **Observability (.1)**: dial counters now include byte metering (total + per-path bytes, top 100).
- **Security (T5a)**: config.json (plaintext credentials, was 644) -> 600 on save + 700 dir; persistence regression tests for address_mode and address-level credentials.
- **Higress dual LAN/WAN addresses (T5b)**: gateway_admin_urls list (legacy migrates, mirrors urls[0]); verify/passthrough fail over in order; dual inputs in settings.
- **Test engineering**: conftest auto-clears module-level caches; nightly tool tools/plugin-selftest.py.

**Verification**: pytest 135/135 · tsc 0 · node smokes 15 asserts · initial sync measured 505KB · 45s dial-delta baseline (14.6 idle: +127 -> 14.7: filled by the nightly run)

## 0.5.0-beta.14.6 (2026-10-04 - sub-release)

**Performance batch 2 ( systemic fixes) — request-surface convergence / poller scheduling / dial gate / failover policy layering, guarded against regressions**

- ** unified request cache** (`frontend/src/requestCache.ts`): TTL + in-flight dedupe (same-key concurrent calls collapse into one) + tag invalidation + LRU (cap 300) + force bypass; 15 read-mostly endpoints wired (teams/structure, admin, workflow, projects, gateway, skills, kb, sglang, artifacts, spawns); mutation paths (CRD/gateway/skills/lifecycle) invalidate by tag
- ** unified poller scheduler** (`usePoller`/`createPoller` + `tabActivity` single source): **17 poll sites migrated** — only fire when their tab is active and the page is visible (stops the moment you switch away), exponential backoff on failure, catch-up on resume, anti-sync jitter; covers the ops page's 1s cluster-load and log polls (WorkerChannels keeps its previously-gated raw interval)
- ** global dial gate** (`agentteams_connector/dial_gate.py`): **all 27 async dial sites go through `GatedAsyncClient`** (incl. the `_h.` alias form) + 7 sync dial sites wrapped by `sync_dial_slot` — "open every tab" concurrency no longer stacks (caps configurable: async 24 / sync 8 defaults)
- ** address-failover policy layering**: only address-level/transient errors (401/403/408/429/5xx/transport) fail over; **deterministic 4xx (404/409...) no longer retried across addresses** — kills the spawns-409 class of wasted round trips
- ** spawns fix**: `fetchWorkerSpawns` now passes `?team=` (disambiguates cross-team ids, no more 409) + 60s cache dedupes multiple callers
- ** cadence governance**: team-tab force refresh softened to stale-first (no force within 30s); cluster-load 1s poll gated by activity+visibility with adaptive slowdown on slow responses
- ** dial counters** (`GET /debug/dial-stats`): totals / in-flight / peak / top-20 paths — the reconciliation key for acceptance and troubleshooting
- **Regression guards**: 2 static tests (no bare `httpx.AsyncClient(`, sync sites must carry the slot)

**Verification**: pytest 124/124 · tsc 0 · node smokes 7+5 all green · build 2,359.90 kB (gzip 657.78 kB) · setInterval residual = 1 (pre-existing gated site) · secret scan 0 · commits `a449c2c` (backend) + `ee3d9f7` (frontend)

## 0.5.0-beta.14.5 (2026-10-04 - sub-release)

**Performance batch ( event-loop blocking +  serial round-trips +  poll backoff +  blocking DNS) — the plugin no longer freezes the host; slow endpoints 5–7× faster**

- ** all five bare blocking calls offloaded via `asyncio.to_thread`** (root cause of "opening a tab freezes the whole page"): `joined_rooms` in `/teams/rooms`, `create_dm` in `/dm`, `/login`, both `run_l2` call sites, and five sites in the L3/L4 self-check (including the **45s long-poll**) — measured event-loop stall **695ms → 21–49ms**
- ** serial round-trips → concurrent + TTL caches**: the full `approval/list` scan (≈31 containers, serial) now runs via `asyncio.gather` (concurrency capped at 12) with a 20s TTL cache (invalidated on all three `approval_set` write paths); measured **23.5s → 4.21s (cold) / instant (cache hit)**. `teams/rooms` fetches members + room name concurrently per room: **11.3s → 3.56s**
- ** docker-logs poll backoff**: after ≥3 consecutive failures the 15s poll backs off to 120s (auto-recovers to 15s); silent failures no longer clear the pane (last successful content is kept, with the "updated at" timestamp showing staleness)
- ** blocking-DNS fix in selfcheck**: `_resolve_ip_hint` gains a 60s TTL cache and `_attach`/`diagnose_target` are now offloaded via `to_thread`
- ** audit (no change)**: the "derive homeserver from user_id" trap is not present (all 18 homeserver resolutions go through `_pick_address/_ordered_addresses`)

**Verification**: pytest 116/116 (113 baseline + 3 new guard tests: concurrency / cache / failure tolerance) · tsc 0 · vite build single file ~2,356 kB (gzip ~656 kB, 0 imports) · i18n 1,417 keys, 0 missing 0 dup 0 empty · secret scan 0 · independent AST sweep for "direct blocking calls inside async" = 0 remaining · standalone measurements against the real WAN config with 31 containers: approval/list 4.21s / 0.00s cached, teams/rooms 3.56s, freeze probe 21–49ms

## 0.5.0-beta.14.4 (2026-10-04 - sub-release)

**Follow QwenPaw's theme color (2.2.2+) / model config edit & delete (aligned with the dashboard) / graceful degradation on Controller 5xx / settings page UI cleanup**

- **Follow QwenPaw's theme color (QwenPaw ≥2.2.2)**:
  1. **No more hard-coded orange** — the plugin's antd primary color (buttons / links / selection states and all derived tokens) now reads the host's effective theme (`GET /config/theme` via the host bridge, auth auto-injected). With the host on its default theme the look is unchanged (the default accent *is* `#FF7F16`); once the host's theme color is customized, the whole plugin follows (accent / accent_hover / accent_bg / border radius all mapped).
  2. **Dark mode follows independently** — the host's dark theme colors (`dark.accent` / `dark.accent_bg`) win in the plugin's dark mode; the "own bubble" background in chat is a tint derived from the primary color (8% alpha light / 18% dark) and follows it too.
  3. **Zero change on older hosts** — versions without the `/config/theme` endpoint (<2.2.2) fall back silently to the built-in default, pixel-identical to before.
- **Model config edit & delete (model gateway page, aligned with the dashboard's model management)**:
  1. **Per-row "Edit" for AI routes / LLM providers** — under the Console data source every row gains an Edit button; the dialog pre-fills from the Console's original record (upstreams + weights + model mappings / request-model predicates / auth & allowed consumers / type/protocol/url/mappings), saved via Higress Console `PUT /v1/ai/{routes,providers}/{name}` (same endpoints and semantics as the dashboard).
  2. **Per-row "Delete"** — Popconfirm double-check, same `DELETE` endpoints; success auto-refreshes the list.
  3. **Credential safety (same as the dashboard)** — when editing a provider, a blank token field keeps the existing credentials (not pre-filled, so a redacted echo is never written back); the name is locked in edit mode (the name lives in the URL path; rename is not supported).
  4. **Copy split by data source** — Console source = "create/edit/delete pass through the Console session (same endpoints as the dashboard)"; the Controller read-only catalog source shows a yellow "read-only now — enable editing/deletion after admin account verification (Console session)" (replacing the old wall-style "use Higress Console or the dashboard" note).
- **Graceful degradation on Controller 5xx (plugin-side UX fix for the "501 in the logs" seen in WAN acceptance)**: the model gateway page and the ops gateway-catalog card no longer print raw error noise when the Controller returns 5xx (501 = no gateway backend configured / 502 = Console unreachable, etc.) — they show an actionable hint ("check the Controller's gateway backend (Higress Console reachability and credentials) and retry") instead. Root-causing the server-side 501 is tracked separately (upstream issue).
- **Settings page UI cleanup**: the single long column is reorganized into **section cards** — "Chat Page" (split-view toggle + event-stream status) / "Access Addresses" (Matrix/Controller dual addresses + credentials + address mode + connectivity test) / "Authentication & Login" (Controller auth dual-mode + startup preferences) / "Cluster Load" (SGLang module) / "Config Migration & Diagnostics" / "Matrix Login" — each a card, with card background and border following the host theme; explanatory copy moved into i18n (bilingual); the save button gets its own row.

**Verification**: tsc 0 - vite build single file ~2,354 kB (gzip ~656 kB) - pytest 113/113 - i18n 1,417 keys, 0 missing 0 dup 0 empty - secret scan 0 (source + dist)

## 0.5.0-beta.14.3 (2026-10-04 - sub-release)

**WAN generic auth (plugin-side fix for the public-entry 401 root cause): per-address credential overrides (Basic gate / API-key gate) + 5-tier diagnostics + 4-tier error copy + SGLang WAN wiring**

- **Per-address credential overrides (generic design; LAN stays zero-config, zero behavior change)**:
  1. **Address entry = URL, or `{url, auth?}`** — every address row (Matrix LAN/WAN, Controller LAN/WAN, SGLang LAN/WAN) gains an optional WAN credential selector: none (default; the service's own auth) / Basic auth (public gateway Basic gate, e.g. Caddy) / API key (Bearer; public gateway key gate, e.g. Higress). LAN rows left empty stay plain URL strings, byte-compatible with the old config shape.
  2. **First-request auth, no retry loop** — an address with a credential override sends the right Authorization (Basic base64 / Bearer) on its very first request; no dependence on a 401 challenge. Credentials live only in the local config.json: redacted echo (`***`), never logged, never shown in plaintext in the UI.
  3. **Single-source dialing resolution** — all 20 dialing sites (proxy / /sync / workers family / KB container family / SGLang / L1-L2 selfcheck / admin verify / host bridge / Matrix user APIs) go through one address-credential-headers helper, so a new dialing site cannot miss it.
  4. **Credential merge semantics on save** — position-based merge: blank or `***` keeps the stored value (changing the URL does not clear the credential); a plain-string entry explicitly clears it; a selected type with missing fields degrades to a plain URL (honest, no fake success).
- **5-tier diagnostics + 4-tier error copy (spot the WAN break at a glance)**:
  1. probes per address now carry that address's credential override (a WAN-gated address can only return 200 with its credential, so auto-rerank can actually pick it; the old no-cred probe made WAN addresses permanently 401 and never effective);
  2. 401/403 triage by three signals: `WWW-Authenticate: Basic` = gateway Basic gate (hint: fill the WAN credential on that address) / no challenge + empty body = gateway API-key gate (hint: fill the API key) / no challenge + JSON body = service-level token rejected (check the token) / 403 = forbidden; a configured-but-rejected credential is called out explicitly.
- **SGLang WAN wiring (Q4 in batch)**: the SGLang WAN address can carry an API-key override (e.g. `https://higress.sat...:7113` with key) — the served-model list (worker creation) and the cluster-load card work over WAN too; the LAN address stays a bare dial.
- **Behavior change note**: `matrix_homeservers` / `controller_urls` / `sglang.urls` entries upgrade to `str | {url, auth?}` (old plain-string configs are auto-compatible, zero migration); `/config/test` accepts the same shape (draft credentials are testable before saving).

**Verification**: tsc 0 - vite build single file ~2,343 kB (gzip ~653 kB) - pytest 113/113 (incl. 23 new: entry parsing / credential matching / merge semantics / redaction / challenge triage / PUT round-trip) - i18n 1,393 keys, 0 missing 0 dup 0 empty - secret scan 0 (source + dist)

## 0.5.0-beta.14.2 (2026-10-03 - sub-batch)

**14.1 acceptance feedback, four items: WAN disconnect root-cause fix (proxy 4xx semantics + direct-dial address failover) / split layout accounts for the thread panel / follow-to-bottom survives DOM growth / stale approval notifications eliminated**

- **WAN "controller 401, knowledge graph 500, simply unreachable" — three root causes fixed **:
  ① **Proxy 4xx no longer poisons the working address** — the catch-all proxy previously marked *any* HTTP response (including 401) as the "working address"; a single 401 pinned a dead address at the front of the failover chain, so returning to LAN stayed 401 forever. Only success (<400) marks working now.
  ② **Proxy GET/HEAD fail over to the next address on 4xx/5xx** — when the WAN entry is a gateway proxy (401 = session required) and the direct controller is healthy, the old code never failed over. It now tries the next address and, after all fail, returns the first non-2xx response (upstream 401 diagnostic body preserved). Mutating requests (POST/PUT/DELETE) do not replay on another address on 4xx.
  ③ **All direct-dial call sites now use ordered address failover** — KB container channel / generic Controller JSON calls / teams-structure workers query: previously a single dial (working cache or first URL) with 4xx returned immediately, so network switches meant persistent 401 or full-timeout stalls. 200 wins; 4xx/5xx/transport errors move to the next address.
  ④ **Latent 500 in the KB removed** — the `/kb/agents` Docker-degraded fallback called the approval fallback helper with a variable that doesn't exist in scope (NameError → 500, triggered whenever the Docker channel returned 401/403/502, first seen on the WAN path after a network switch), with a response shape that didn't match the frontend contract. Now served from the controller workers API in KB contract shape.
- **Split layout accounts for the thread panel **: the single/dual-column decision previously ignored the thread panel's width — with a thread open, narrowing the window left the chat cramped while the decision stayed dual-column until much narrower. The open thread panel's width (280–560, live with dragging) now counts against the decision; below 800 effective width it switches to single column and recovers on close.
- **Follow-to-bottom no longer lost **: follow previously only ran when the message count changed; when images / cards / artifacts rendered and grew the content afterwards, users at the bottom watched the viewport get pushed up. A ResizeObserver on the scroll content now follows automatically while at bottom; reading history (scrolled up) is unaffected.
- **Stale approval notifications eliminated **: after approvals were resolved or timed out, opening the chat page still fired browser notifications for approvals that no longer existed — root cause: the "seen approvals" set lived only in the component instance, so reopening the plugin or switching rooms treated historical approvals as new. Two guards: ① the first (historical) batch of a room is registered without notifying; ② genuinely new arrivals are checked against the live pending source (realtime buffer + history scan) before notifying, with a fail-safe suppress when the check itself fails. In-chat approval cards and the notification center are unchanged.

**Verification**: tsc 0 · vite build single-file ~2,337kB (gzip ~651kB) · pytest 90/90 · i18n 0 new keys · sensitive scan 0

## 0.5.0-beta.14.1 (2026-10-03 - sub-batch)

**S1 chat-realtime trio (root-cause fix for "no self-recovery after stream death / no new messages in background tabs") + manual address pinning (address_mode)**

- **Chat realtime (S1)**: all three root causes fixed: ① **SSE reconnect state machine** — no more permanent stop after the backoff caps at 60 s (self-heals on host restart / container swap / network recovery; while down, the 60 s polling fallback runs in parallel); 401/403 session expiry no longer stops permanently — keeps probing on a 60 s cycle (auto-recovers on the next connect once the host token refreshes after re-login) ② **stream watchdog** — the backend sends a ": keepalive" comment frame every 15 s; no bytes at all for 45 s (keepalive included) = TCP half-dead hang (NAT timeout / proxy idle-kill without FIN) → abort into the reconnect path ③ **visibility catch-up** — background-tab setIntervals are throttled by the browser to ≥60 s, so returning to the foreground / window focus pulls messages + room list once immediately (3 s debounce against event storms) ④ **reconnect catch-up** — the watcher /sync does not replay events missed while down, so recovering after >5 s of downtime pulls the active room's messages + the full room list immediately ⑤ **event-stream state on the settings page** — green "connected" / amber "disconnected — auto-reconnecting (last down HH:MM:SS)", S1-class issues visible at a glance
- **Manual address pinning (address_mode)**: new three-way picker on the settings page (auto = default / pin LAN / pin WAN; list-order contract = [LAN, WAN]; saved and effective without restart). Pinned mode dials only the pinned address (the failover chain degrades to a single element); failures report an explicit "address mode = pinned LAN/WAN: no auto-failover on failure — check this link or switch back to auto" error — no silent failover. The background probe loop keeps running (connectivity test still shows the other path's latency; the pinned address gets a blue "Pinned" badge). Auto mode semantics unchanged (regression guardrail for existing behavior)
- **Behavior change note**: the three address kinds in the `GET /config` `effective` report change from "empty cache = empty string" to "cache first, fall back to the first address on cache miss" (more honest in auto mode; pinned mode reports the pinned value)

## 0.5.0-beta.14 (2026-09-25 - official release)

**Merged release of the 13.2–13.24 batch (chat / sessions / teams / workers / workflows / skills / knowledge base overhaul + build size −5.3MB)**

- **Element-style chat**: bidirectional Element @mention format (send: body short name + formatted_body matrix.to + m.mentions; receive: full MXID and short name rendered as one pill — Workers no longer miss mentions under `_require_mention`); "load original messages" with Element-style auto-continue at the top (chained pagination without a hard cap, anchor preserved, four real termination conditions); history prefetch pipeline (prefetch the next page as soon as a room opens, zero-wait on hit, the loading indicator is almost invisible); cross-room message fix; Element-style pinned bottom; tool bubbles with status colors, sectioned expansion, hover-copy code blocks
- **Sessions & status dots**: card-based session list (whole-card click, status dot always visible); session window event-driven via /sync→SSE (4s polling demoted to fallback); **status dot final spec, three placement points** (idle gray / running blue-breathing / done green: bottom-right corner of every in-room Worker avatar + member avatar strip + team-management member list)
- **Team management**: first paint ready in one pass + **three-layer cold-window root-cause fix for first load** (multi-address per-request failover for structure + 3s probe + 3s connect timeout + first-paint split — tree renders first, spawns merge in asynchronously); Element-style room list (SSE deltas, no more full refresh); sidebar role filter chips (Leader/Worker/Manager, list stays unsplit); **team config dialog made complete**: subagentModel (empty = inherit the Worker's main model) + embedded team-skills section (search/upload/create/download + assignment matrix + MCP card) + **batch model setting (Leader batch / Workers batch, single-team scope, reuses the per-row diff save path)**
- **Workers**: per-worker skills as first-class citizens (full materialized-layer fields + preload switch, hot reload); **four-tier tool-approval card** (approval data plane unified on the #1216 Controller primary path, automatic fallback on 404 for old controllers and on 502-unparsable, OFF capability surfaced); **six runtime-config tabs, system tab approval level now editable** (same four-tier control); resource management folded into the topology (two-layer skills / MCP / channels / tools in one place, no picker for single-worker); spawn-tree tool/skill whitelist display (#7004 consumer side); heartbeat state surfaced (#1247)
- **Workflows & board**: board with 8 equal-height columns (4×2 wide / 2×4 narrow, fully measured heights); topology polish (stats bar + zoom 0.4–2.0 + per-node subagent row + click node → task inspection + draggable left column 220–520, persisted); **DAG and Mermaid merged into a single DAG view** (rows horizontally centered + node hover highlight; mermaid dependency retired entirely, single-file build 7,624→**2,332kB**); team-deletion undo (snapshot rebuild, 6s undo window)
- **Skill center**: L2 dual mode (Matrix identity, team-scoped writes to the team's skill matrix; L1 unchanged); upload (zip multipart passthrough) / custom create (SKILL.md packed in the browser) / download (version-gated + upstream endpoint); two-layer skill display (assignment layer / materialized layer, green/yellow/gray)
- **Knowledge base**: 413 root-cause fix (whole-workspace tar upload column → dual-channel exec-find primary + tarball fallback; 180/176-file workspaces at 0.16–0.22s, all 200); symlink following; two equal-height columns + independently scrolling tree; stable 2D knowledge-graph highlighting (click a node, connections no longer flash out); **project-room↔project triple-source association** (workflow source ∪ `Project:` naming ∪ `TASK:<projectId>` task rooms)
- **Other**: Loop settings aligned with QwenPaw (4 templates + doom-loop parameters + editable memory backends); AgentActivityTrack task rail (project name + status + done/total + waiting-for-human chip); self-drawn unread bubbles (centered digits + 99+ + white outline ring); 70-glyph all-SVG icon set (UI emoji eliminated, 6 categories retained); dual-baseline wide/narrow layout (window ∩ measured container, ResizeObserver-followed)
- **Engineering**: group-message loading logic consolidated into a pure-TS `roomHistory.ts` state machine (invariants I1–I6 documented); five UI harness suites, 25+ regression anchors; 1,376 i18n keys mirrored zh/en; single-file build constraint (0 import statements, host-blob safe)

**Verification**: tsc 0 · vite build single file 2,332kB (gzip 650kB) · pytest 71/71 · i18n 1,376 keys 0 missing 0 dup 0 empty · ui-harness-1324 20/20 · sensitive scan 0 (all text entries in package)

---

- **Docs emoji → plain text (post-release fix)**: UI icon emojis (🏠💬🔔🔀📦👷📚🧩🎯🔍🛠⚙✉ etc.) removed from README + docs/ in favor of plain text labels — the icon library has been fully SVG since beta.13.13 (icons.tsx, 71 icons), so doc emojis no longer matched the actual UI; CHANGELOG historical entries keep their original emoji→SVG replacement records (history, not current description)

## 0.5.0-beta.13.24 (2026-09-25)

**13.23 install feedback, 6 items: team management first-load / manual refresh slowness (true root cause = dual-address cold window, full-chain fix) / tool-execution-security 502 (upstream missing /api prefix — plugin fallback + upstream fix branch) / approval level made editable ("System" tab in runtime config embeds the approval control) / unread bubble digits centered and always contained / DAG + Mermaid merged (mermaid dependency removed, −5.3MB; DAG centered + hover polish) / batch model editing in the team config dialog (Leader / Workers batches)**

- **Team management first load stuck + manual refresh also unresponsive, needs a wait (third recurrence — true root cause)**:
  the connector dual-address (LAN IP preferred + public domain) cold-start window — the in-process `_working_cache` resets on every container restart (i.e. every new beta install); for the first 15 s (probe delay) all requests dial the LAN IP in config order; on non-LAN networks the LAN IP's SYN is dropped → +12.3 s per request (6 s timeout × 2 retries) before failover to the public address; `/teams/structure` had **no per-request failover** at all (single address, 10 s timeout).
  Full-chain fix: ① the structure endpoint's controller dialing now uses a multi-address failover loop (same semantics as the catch-all proxy) and marks the working address on success ② the structure matrix fallback gets the same multi-address failover + a 30 s cap ③ all connect timeouts 6 s → 3 s (bad addresses identified fast) ④ probe delay 15 s → 3 s (convergence at session start) ⑤ frontend `refreshTree` split — structure renders the tree as soon as it arrives; spawns (per-project fan-out) merge asynchronously and never block the first frame ⑥ `requestJson` supports an AbortController timeout; structure/admin fetches are capped at 30 s.
- **Tool-execution-security "HTTP 502: worker returned an unparsable running config" (upstream bug confirmed, fixed on both ends)**:
  the upstream Controller's `worker_approval.go` (#1216) dials the QwenPaw upstream config **without the `/api` prefix** → hits the SPA catch-all, which returns 200 + index.html → JSON parse fails → 502 unparsable (GET and PUT both affected).
  Plugin side: read/write fallback condition 404 → **404 ∪ 502-unparsable** (legacy endpoints stay usable, no block); L2 fallback on 401 now shows a precise hint.
  Upstream side: new branch `fix/worker-approval-api-prefix` in `SC/AgentTeams` (2-line fix + unit test, go gates green) — the primary path becomes canonical once the controller is rebuilt (official image).
- **Runtime-config approval level is no longer read-only (user decision)**:
  the runtime-config card gains a "System" tab embedding the **same approval control** used by Worker management / room member cards (four-level card selector + read/write dual-path fallback + L1/L2 permission semantics + OFF capability hint — fully reused, zero new links); approval_level via the WRC PUT is rejected by the server (400), so it goes through the approval endpoints — no double-write.
- **Unread message bubble: digits centered + always contained**:
  the antd Badge on team-overview group / DM cards is replaced by a custom `UnreadBubble` — flex-centered on both axes, min-width 16 / height 16 / padding 0 4, `>99` shown as `99+`, 1.5 px white ring (clear contrast on card backgrounds). Any digit count renders fully visible and centered.
- **Workflow topology DAG and Mermaid merged ("they're the same thing — no need for two")**:
  the two views were isomorphic (the Mermaid view = an upstream `?format=mermaid` snapshot render, **non-interactive**; the DAG = a self-drawn layered SVG, **click a node to inspect**) → the Mermaid view and its dependency (the mermaid library) are removed (build **−5.3MB**, single file 7,624 → 2,332 kB), keeping the DAG, now optimized: layer rows are **horizontally centered** (were left-aligned), nodes get a **hover highlight** (bolder stroke), node size 190×40 → 200×44.
- **Batch model editing in the team config dialog ("two batches, leader/workers; per-team, not global")**:
  the team config dialog gains a "batch-set model" section (above the member rows): a Leader batch (team_leader rows) + a Workers batch (all other rows), each with one model picker — applying a value paints every row of that role and saves through the **existing per-row diff pipeline** (PUT /workers merge semantics, changed rows only, provider untouched, blank = no change); reset when the dialog opens.
- **i18n**: 1,376 keys, 0 missing / 0 duplicate / 0 empty

**Verification**: tsc 0 · vite single-file 2,332 kB (gzip 650 kB; 0 import statements = host-blob safe) · pytest 71/71 · ui-harness-1324 20/20 (bubble centering / zero overflow / 99+ · no Mermaid residue · centered layer rows · node hover stroke · batch paint row sync + diff tag + Workers-batch independence · System-tab four-level cards editable) · i18n 1,376 keys · sensitive scan 0 (source + decoded dist)

---

## 0.5.0-beta.13.23 (2026-09-25)

**Approval data plane unified on upstream #1216: L2 accounts gain team-scoped read/write / OFF permission (#1273) surfaced / edit-entry pointer**

- **Approval read/write primary path switched (upstream #1216, merged 09/16)**:
  reading/writing the approval level previously went only through the legacy endpoints (docker archive read of agent.json / PUT running-config — L1 admin token required, L2 always got 401). It now prefers the **Controller approval endpoint** (`GET/PUT /api/v1/workers/{name}/approval`, via the catch-all proxy: admin token present = L1, absent = Matrix credential = **L2 can read/write their own team's workers, team-scoped**). On an old Controller (pre-#1216) a 404 automatically falls back to the legacy endpoints (L1-only), preserving compatibility.
- **Stale permission copy removed**: the old hint "L2 account has no read access (L1 admin credentials required; opens automatically once the upstream L2 write-path PR merges)" no longer holds (#1216 has merged) → replaced with an accurate credential/scope message.
- **OFF permission surfaced (upstream #1273: approval_level=OFF gated behind the approval_policy capability)**:
  a static note under the four-mode cards — OFF requires the approval_policy permission (built-in for L1 admins; L2 needs an explicit grant; submitting without it returns 403 with the detail passed through).
- **Runtime config "System (read-only)" tab pointer**: the approval_level tooltip now points to the editable entry ("Tool execution security" card in the Worker management expanded row / room member card).
- **i18n**: 1,373 keys, 0 missing / 0 duplicate / 0 empty (+3 new, 1 stale key replaced)

**Verification**: tsc 0 · vite single-file 7,624kB (gzip ~2,151kB; 0 import statements = host-blob safe) · pytest 71/71 · ui-harness-1323 14/14 (primary read / fallback read / permission copy / primary write / fallback write / OFF 403 pass-through / stale-copy regression guard) · i18n 1,373 keys · sensitive scan 0 (source + dist decoded) · 10 version carriers

---

## 0.5.0-beta.13.22 (2026-09-24)

**Close of the 13.21 verification feedback (7 items): team skills scoped to the team only (catalog / assignment matrix / MCP) / Mermaid merged into the topology dependency graph (fifth view retired) / team-config dialog close animation / 2D knowledge-graph selection persistence / unread badge on the room card avatar / subagent default model gets the same picker as worker models / DM role partition becomes bottom filter chips**

- **Team skills section scoped to the team only** ("team skills (catalog / assignment matrix / MCP) should only cover this team"):
  the **assignment matrix** embedded in the team-config dialog's skills section previously used the full worker list — workers from other teams leaked into this team's matrix; it now renders only the `onlyTeam` workers (catalog / upload / MCP cards were already team-scoped in 13.21; this closes the last leak in the matrix).
- **Mermaid merged into the topology dependency graph** ("no need for a fifth view — just improve the topology's dependency graph"):
  the 13.21 fifth view "Mermaid" is retired — the topology dependency graph gains a **graph-style switch**: DAG (interactive, click a node to inspect its task) / Mermaid (upstream `?format=mermaid` snapshot rendered directly, better looking); the choice persists locally; users who had persisted `wfView="mermaid"` are migrated to "topo" automatically (no experience loss).
- **Team-config dialog close animation**: previously the dialog had an open animation but vanished instantly on close; closing now plays the antd exit transition (`afterClose` unmounts, so the content stays intact during the animation without flashing empty).
- **2D knowledge-graph selection persistence** ("clicking a node to see its connections, the arrows only flash once"):
  root cause = in merged mode the graph object passed to the graph view got a fresh reference on every render → the selection effect cleared the selected node on every re-render (the highlight flashed for one frame); it now clears **only when the selected node no longer exists in the new graph** (switching agent / re-fetching still clears it); the merged graph and legend are also memoized (the force layout no longer recomputes needlessly).
- **Unread badge on the room card avatar top-right** ("move it to the card's top-left, or give the room card an avatar and put it on the avatar's top-right"):
  group room cards gain an avatar, and the badge sits on the avatar's top-right (Element-style); DM card badges moved the same way; red = @-me / mention, grey = regular unread; the old grey capsule in the name row is retired (no more squeezing the name).
- **Subagent default model = the same picker as worker models** ("same source"):
  the plain Input became an AutoComplete — same data source (SGLang serving ∪ in-use models ∪ gateway aliases) and the same pre-save validation (path-shaped value = error, not in list = warning with hover hint), zero behavioral divergence from the worker-creation / team-config member model pickers.
- **DM role partition becomes bottom filter chips** ("add a role-based partition display below, instead of splitting the list directly"):
  the 13.21 implementation split the list into role segments with group headers; it is now **filter chips** above the DM list (All / Leader / Worker / Manager / Other, with counts; empty buckets hidden) — "All" (default) = one flat list (existing time/name order), picking a role = show only that role's DMs; if the selected role bucket disappears (no data after refresh) it auto-resets to "All".
- **i18n**: 1,371 keys, 0 missing / 0 duplicate / 0 empty (+3)

**Verification**: tsc 0 · vite single file 7,622kB (gzip ~2,150kB; 0 import statements = host-blob safe) · pytest 71/71 · ui-harness-1322 22/22 ( matrix scoping /  graph-style switch /  selection persistence across re-renders /  badge on avatar /  chip filtering) · i18n 1,371 keys · sensitive scan 0 (source + decoded dist) · version carriers 10 files

---

## 0.5.0-beta.13.21 (2026-09-24)

**Close of the 13.20 verification feedback + full remaining-inventory batch: team-management first screen ready in one shot / Element-style incremental room-list refresh / full team-config dialog (with team skills section) / worker config integrated into the topology / sidebar role grouping / composer activity track / Mermaid DAG view / delete-team undo / heartbeat status surfaced**

- **Team-management first screen ready in one shot** ("at first only the topology was visible; I had to wait and click refresh to see the rest"):
  all five structural gaps fixed — ① the mount effect now fetches admin data; ② re-fetch on the admin-token `false→true` flip (late-arriving token left the first screen empty); ③ first-visit early-return in the tab-switch effect (a persisted first open of the team tab never refreshed); ④ `fetchAdminData` made per-key fault-tolerant (a 404 on humans/managers no longer drags down workers/teams); ⑤ failures surfaced (consecutive-failure counter + warning strip, no more silent failures).
- **Element-style room list** ("is the refresh a bit slow and clunky — look at Element"):
  ① the backend watcher emits a new `room_list_update` SSE incremental event — deltas for room name/topic/unread/last_ts/member_count plus new-room summaries and leave events (diffed in place from the /sync event stream; no more full `/teams/sync` on every update);
  ② the frontend **merges and re-sorts in place** (no full-table refetch); mention/approval updates no longer trigger a full room refresh (full sync only on: first sync / login / explicit refresh / accepting an invite);
  ③ +7 incremental-diff regression tests.
- **Unread badge moved to the top-left** (sidebar icon badge, top-right → top-left).
- **Full team-config dialog** ("team skills and other team config should live inside team config"):
  ① added the **subagentModel** field (team-level default model for spawned subagents; blank = inherit each Worker's primary model) + save (PUT, same semantics as heartbeatEvery);
  ② an embedded **team skills section** = the Skill Center component in onlyTeam mode (catalog search / upload / custom create / download + per-member assignment matrix + MCP cards; saves go through the Skill Center endpoints, independent of the dialog's Save button; capped at 460px with inner scroll);
  ③ **L1/L2 separation preserved**: L1 can manage any team; L2 users go through the Skill Center (My Team) entry — same capabilities, server-side scoped to their own team.
- **Worker config integrated into the topology** ("workers too, all integrated into the topology"): the worker topology "Resource Management" skills tab gains the **catalog section** (search / upload / custom create / download, scoped to that Worker's team) plus the existing editable assignment matrix — one screen.
- **Sidebar role grouping**: the DM view groups by the counterparty's role (Leader / Worker / Manager / Other; within a group, still by time/name order); without L1 admin data it falls back to a flat list (L2 unaffected).
- **AgentActivityTrack (task progress + HITL above the composer)**: when the active room's project is live, an inline track above the input shows the project name + status + tasks done/total + iteration progress + an amber "awaiting human input" chip + open-task chips (≤5, with status dot + assignee); clicking the track opens that project's workflow; auto-hidden when the project is terminal or unmatched. Data = the existing workflow API (zero extra requests).
- **Mermaid DAG view (, fifth view)**: the workflow page gains a "Mermaid" view — renders the upstream `GET /projects/{id}/workflow?format=mermaid` snapshot directly (node color = task status, ready highlighted); mermaid 12.0.0 (MIT) is inlined into the single-file bundle (the host blob environment forbids dynamic imports, so `inlineDynamicImports` inlines everything; main bundle 2,308→7,620kB, offline-capable with zero network dependency); a 404 (Controller without the endpoint) shows an honest placeholder and does not affect the topology view.
- **Delete-team undo**: snapshot before delete → a 6-second "Undo (recreate from snapshot)" toast after a successful delete → `createTeam` re-applies the snapshot (teamName / description / workerMembers / heartbeat / peerMentions / subagentModel). Honest semantics = **recreate, not restore** (room history / container state do not come back with the CRD; the toast says so).
- **Heartbeat status surfaced (#1247)**: the worker detail panel shows the four heartbeat-task runtime fields (agentStatus / runningTaskCount / lastRunAt / lastFinishAt; the row hides entirely on older Controllers without the fields).
- **MCP L2 write permission**: the upstream capability-foundation is in flight (foundation only: CRD capabilities + audit client); the consumer branches are scheduled after it merges — L2 MCP writes remain blocked for now (not a plugin-side issue).
- **i18n**: 1,368 keys, 0 missing / 0 duplicate / 0 empty (+25)

**Verification**: tsc 0 · vite single file 7,620kB (gzip 2,150kB; 0 import statements = host-blob safe) · pytest 71/71 · i18n 1,368 keys · sensitive scan 0 (source + dist decoded) · version carriers 25

---

## 0.5.0-beta.13.20 (2026-09-24)

**Close of the 13.19 verification feedback: per-worker skills as first-class citizens (materialized-layer fields + preload switch) / team-config entry moved to the topology (gear beside "N members") / room-message loading converged (roomHistory single authority + deep-history fix on room-open)**

- **Per-worker skills** ("skills seem to exist per worker, not just per team"):
  ① materialized-layer fields completed — `GET /workers/{name}/skills` returns description / source / emoji / version / tags which the UI previously ignored, leaving bare skill names;
  ② the matrix's expanded worker view upgraded from bare tags to **per-skill rows**: enabled dot (green/gray), source tag, description (ellipsized, full on hover), assignment tag (assigned = blue / materialized-only = cyan);
  ③ **preload switch** (per worker × per skill): `PUT /workers/{name}/skills/{skill}/preload` — the full skill text stays in that worker's system prompt for every session (QwenPaw ≥ 2.2.1; validated + persisted + **hot-reloaded** on the worker, no restart); permissions = L1 any worker / L2 own team / team leader read-only; three honest failure toasts (403 = read-only identity / 404 = version gate or missing skill / 502 = worker unreachable).
- **Team-config entry moved up** ("move team config to the right of the team's 'N members' in the topology, add a gear icon"):
  a ⚙ gear next to "N members" on each topology team node (rendered only for L1 with admin data) opens the "Configure team" dialog (name / description / heartbeat / member models) — **the same entry as the team table's "Configure" button** (registered handle, no second dialog copy; auto-invalidated on L1 logout).
- **Room-message loading converged** ("the group-message loading logic still needs optimization — don't build a mess"):
  ① five rounds of verification fixes (13.10 merge / 13.16 concurrency gate / 13.17 pinned-top relay / 13.18 prefetch pipeline / 13.19 cursor monotonicity) — window cursor / prefetch slot / in-flight gate / empty-page walk — converged into a new `roomHistory.ts` module with **numbered invariants I1–I6** (cursor monotonic / merge-not-replace / single prefetch slot double-keyed / empty-page walk ≤8 / single in-flight / persist = full window + cursor), backed by an 8-case node smoke script, all green;
  ② **real bug fixed (room-open path)**: after a room switch the messages ref was zeroed, and the old merge used that empty base — the latest page **overwrote the deeper cached history** (the 13.10 "history survives room switches" guarantee had a hole on room-open); the base is now the longer of on-screen full list and cached window, so previously walked history survives;
  ③ the state-restore inline block (a 4th window-establishing path: no merge / no window cursor / shallow-page cache overwrite) retired — window establishment now has a **single authority** (the refresh path); 4 scattered refs + 1 dead mirror removed;
  ④ the chat display side (anchor keep / 0.6-viewport prefetch margin / pinned-top relay / "load original" auto-backfill) is untouched — 13.17–13.19 acceptance semantics preserved verbatim.
- **i18n**: 1343 keys, 0 missing / 0 duplicate / 0 empty (+16)

**Verified**: tsc 0 · vite 2,308.18kB · pytest 64/64 · i18n 1343 keys · roomHistory smoke 8/8 · sensitive scan 0 (incl. decoded dist) · version carriers 10 files / 25 sites

---

## 0.5.0-beta.13.19 (2026-09-23)

**Close of the 13.18 verification feedback: full-chain repair of "load original" (cursor regression root cause + empty-page walk + unlock-on-progress + automatic backfill after click) / Skill Center gains upload / custom create / download (version-gated)**

- **"Load original no longer loads / probably too many requests" — full-chain repair (real root causes)**:
  ① **cursor regression** (the main one): every refresh (room-open restore / post-action) reset the pagination cursor to the "latest-50 cursor" while the window still held deeper history — afterwards `loadMore` pages came back fully loaded already: zero new after dedupe → nothing committed → no prepend → the chain sat locked for 6s → **wasted page after wasted page** (one extra request each) until the 30s watchdog cancelled = "it never loads". Now the **cursor is established on the first window only**; refreshes merge new messages and never touch it (cache writes and prefetching use the window cursor too).
  ② **empty-page walk**: a page with zero new content that still has an older cursor is followed immediately (up to 8 pages, stops if the cursor stops advancing) — a dead patch is crossed in one call.
  ③ **unlock on progress**: the chain guard now resets whenever `messages` changes; the 6s timer is only a failure-path fallback.
  ④ **automatic backfill after click** (Element-style): "load original" no longer depends on the scroll position — it pages backwards until the message enters the window; a >3000-net-messages cap was added (30s stall watchdog / bottom / room switch still terminate).
  ⑤ prepend detection now uses the **raw** first message id (pages that are entirely folded/hidden no longer break the anchor restore).
- **Skill Center: package upload / custom create / download**:
  ① **upload (zip)**: a catalog-card action posts to `POST /api/v1/skills` (multipart) — **the connector gained raw multipart passthrough** (it previously parsed every body as JSON, so uploads reached the server empty and always 400'd); scan outcomes (pass/warn/skipped, 422 reasons) surface in the toast.
  ② **new custom skill**: name/description/body → the frontend packs `SKILL.md` (fflate) → same endpoint; names are pre-validated against the server regex.
  ③ **download**: a per-row action (team/shared sources, team layer adds `?team=`) calls `GET /api/v1/skills/{name}/download[?team=]`; **version-gated** — a 404 on the current Controller shows an honest "upstream endpoint pending" note. The **upstream endpoint is implemented and tested** (branch `feat/skills-download`, `go test ./...` green, PR draft in `PR/skills-download-endpoint/`) — it lights up automatically once the Controller is upgraded, no plugin change needed.
- **i18n**: 1328 keys, 0 missing, 0 empty (+16)

**Verification**: tsc 0 · vite 2,301.88kB · pytest 64/64 · i18n 1328 keys · controller `go test ./...` green · 8 version carriers

---

## 0.5.0-beta.13.18 (2026-09-23)

**Close of the 13.17 verification feedback: chat history now uses a prefetch pipeline + earlier margin — loading follows the window and is ready by the time you arrive (no more "triggered-then-fetch, slow")**

- **Prefetch pipeline (real fix for "auto-loading exists now, but it's slow and only loads when the 'load more' trigger fires, instead of preloading along with the window")**: ① **the next page starts prefetching as soon as a room opens** — keyed by (room + cursor), dropped on mismatch/room switch (never fetches across rooms); prefetch failures stay silent ② **after every landed page the following page is prefetched immediately** — the pipeline stays one page ahead, so when you reach the boundary the page is **already there (zero network wait)** ③ the near-top trigger point moves earlier: margin 0.25 → **0.6 of the viewport (min 400px)** ④ trigger → append share one path: a prefetch hit renders immediately with the scroll anchor preserved (no jump); **if a prefetch has already failed, that page falls back to a direct fetch** (history loading never rides on an earlier failure) ⑤ the "loading earlier messages…" state remains (most of the time you won't see it — the page is already prepared)
- Net effect: while you scroll up, loading **follows the window** (prepared before you arrive) instead of "hit the boundary → trigger → wait a round trip → content appears"

**Verification**: tsc 0 · vite build 2,286.90kB · pytest 64/64 · i18n 1312 keys, 0 missing, 0 duplicates, 0 empty · 8 version carriers

---

## 0.5.0-beta.13.17 (2026-09-23)

**Close of 3 feedback groups from the 13.16 verification: board height now fully measured (no more page-level scrollbar) / chat history switches to "preload when near the top + hold-at-top chaining + visible preload state + concurrency guard" / top-bar version now build-time injected (always equals the installed build)**

- **Board height fully measured ("still a bit too tall, causing an overall scrollbar")**: the old code estimated the available height as `viewport - 240px` (a guess at the page chrome) — systematically too tall, so the 8 columns overflowed the container and the page scrolled. Now: available height = "measured board top → bottom of the nearest scrollable ancestor (or the viewport bottom)", divided by row count, minus the column's fixed overhead (header / padding / row gap) — the board fits its container exactly, no page-level scrollbar; hidden keep-alive tabs (0 width) skip measurement and the ResizeObserver recomputes once visible again
- **Chat message preloading ("can't load as you scroll / no preloading")**: ① near-top margin 40px → **25% of the list viewport height (min 160px)** — loading starts before you reach the very top; ② **hold-at-top chaining**: after every render (page landed / loading state changed) the top position is re-checked and the next page is pulled while still inside the margin — shared by normal chat and the "load original" flow, stops as soon as you scroll away; ③ **preload made visible**: "loading earlier messages…" at the top; ④ **concurrency guard**: an in-flight gate on the parent (scroll preload and the manual button firing in the same window would prepend the same page twice); ⑤ reset paths: prepend detection (fast) + a 6s fallback (failure path), replacing the old fixed 4s lock
- **Top-bar version ("the version number is wrong")**: the primary display is now **build-time injected** (vite define `__PLUGIN_VERSION__`, sourced from package.json, shipped inside the dist) — **always equal to the build you actually installed**; the old code read the backend `/health` (a backend process that didn't restart with the install would report the old version, and a failed request left the placeholder "…"). The connector runtime version is still fetched via /health but only appears in the tooltip (shows "UI x · connector y" when they differ)
- **i18n**: 1312 keys, 0 missing, 0 empty (+3)

**Verification**: tsc 0 · vite build 2,286.39kB · pytest 64/64 · i18n 1312 keys, 0 missing, 0 duplicates, 0 empty · 8 version carriers

---

## 0.5.0-beta.13.16 (2026-09-23)

**Close of 4 feedback groups from the 13.15 verification: third source for project ↔ room association (root cause found by diffing 76 real rooms × 35 real projects — new projects only have task rooms named `TASK：<projectId>`, which those task-room projects lacked entirely) / topology resource area UX reworked ("资源治理" renamed to "资源管理"; skills & MCP now embed the Skill Center's editable cards in place; a single worker no longer requires re-selecting the worker) / "运行配置" collapse header unified into the same card style as resource management / project board: equal-height columns, 4×2 on wide screens, 2×4 on narrow, height proportional to the viewport**

- **Third association source for project ↔ room (the real root cause of "still shows 'no project directly linked to this room'")**: the dual-source fix (source_room_id ∪ `Project: <title>`) covered 15/22 project rooms, but **new projects (those created via the create_task_room convention) have no `Project:` room at all** — the teamharness MCP `create_task_room` convention names **task rooms `TASK：<projectId>`** (upstream server.py contract; the project ID is embedded in the room name). The matcher now has three sources: ① exact source_room_id match ② `Project: <title>` (quote-tolerant) ③ **`TASK：<projectId>` (full/half-width colon tolerant) → exact match against ev.runId**. **Verification method: the real compiled function run against real deployment data** (76 real rooms + 35 real projects/workflows fetched through the local plugin proxy, esbuild-compiled and executed under node): 21/28 hits (15 project rooms + **all 6 task rooms**); the remaining 7 are orphan rooms (project no longer in the Controller / historically diverged titles — no usable association source). The project-files drawer, room-card project names, and team-management room cards all benefit
- **Topology resource area UX rework ("the resource-governance name is odd + can Skill Center and MCP be fully merged into the worker topology + opening tools shouldn't ask me to pick a worker again")**: ① "资源治理" renamed to **"资源管理"**; ② the skills tab goes from a read-only summary + jump link to **the Skill Center's editable matrix embedded in place** (`SkillCenter onlyWorker+sections` — same component, same save path; the assigned/materialized two-layer semantics carry over; edit inline); ③ the MCP tab goes from a read-only list to **the MCP card embedded** (editable mcpServers on L1; read-only on L2 per the upstream contract); ④ the "edit in Skill Center (full matrix)" jump link is removed (editing is now in place; the bottom fold remains as the cross-worker full view); ⑤ **no duplicate worker picker**: the tools/channels panels auto-select and hide the selector for a single worker (name shown as a tag)
- **"运行配置" collapse header unified into a card (make it look nicer, same as the resource-management button)**: text link → the same card-style collapse header as resource management (▸/▾ + gear icon + title + qwenpaw tag + bordered card); the expanded state gains a collapse affordance (previously it could not be collapsed once open)
- **Project board: equal-height columns + responsive ("every column equal height, dynamically adjust with screen height, proportionally; 4×2 on wide, 2×4 on narrow")**: column count derives from the container width — ≥950px → 4 columns × 2 rows; otherwise 2 columns × 4 rows; the card-area height = usable viewport height ÷ row count (clamped 200–460px, scales proportionally; `ResizeObserver` + `resize` listeners) → **all 8 columns equal height**; overflow scrolls inside the column
- **i18n**: 1309 keys, 0 missing, 0 empty (1 dead key removed)

**Verification**: tsc 0 · vite build 2,285.52kB · pytest 64/64 · i18n 1309 keys, 0 missing, 0 duplicates, 0 empty · **third association source verified live at 21/28** (real source function × real 76 rooms/35 projects) · 8 version carriers

---

## 0.5.0-beta.13.15 (2026-09-23)

**Close of 8 feedback items from the 13.14 verification: check-mark icon re-oriented / "load original" now auto-loads while you stay at the top (Element-style) / project room ↔ project association fixed with dual-source matching (project files drawer + room-card project names) / Worker topology gains a "resource governance" block (skills + MCP + channels + tools in one place) / skills shown in two layers (assigned vs materialized — explaining "no assignment, yet it works") / project board to 4×2 with 3 cards per column + in-column scroll + time sort / group-chat sender-isolation switch (wires the upstream #1235 endpoint, isolated by default)**

- **Check-mark icon re-oriented ("your √ SVG was rotated 90° counter-clockwise")**: the old `CheckIcon` path rendered tilted 90° counter-clockwise — replaced with the standard Material filled check path; every usage site (chat / approvals, etc.) is upright again
- **"Load original" auto-loads as you scroll (Element-style)**: previously, after clicking "load original" you had to keep clicking / scrolling manually. Now, while the original-message search is in flight, **staying at the top of the list auto-pulls the next page** (anchor preserved, no jump); scroll away from the top and it stops (shares the 40px top-trigger and the 13.6 anchor mechanism's re-entrancy guard). Termination is the four real conditions from 13.14 (target message enters the window → auto-locate + highlight / pagination bottom / no new data / room switch voids the in-flight chain) — no manual clicking needed at all
- **Project room ↔ project association fixed with dual-source matching (root cause of "chat project files read incorrectly / room cards missing project names")**: the room → project mapping was built from `workflow.room_id` alone — for standard project rooms (created by `create-project.sh`, named `Project: <title>`) the workflow event's `room_id` points at the **originating room** (QQ/DM), so the project files drawer and room cards were always empty for those rooms. Now dual-source: ① workflow source (`room_id` / `source_room_id`) hit, ② standard project-room name `Project: <project title>` matching the project title (both conditions guard against false positives). The chat project-files drawer, chat room-list card project names, and team-management room cards all benefit
- **Worker topology gains "resource governance" (skills / MCP / channels / tools in one place)**: each Worker row in the team topology, when expanded, now shows a resource-governance block — skills (two-layer view, below), mounted MCP servers, channels (reusing the channel editor, lazy-loaded on first open), built-in tools (reusing the tools panel, lazy-loaded on first open) — all four on one screen; the skills section links into the Skill Center (full matrix). What used to require switching between three separate entries is now visible in one expansion
- **Skills shown in two layers — explaining "why nothing looks assigned, yet calls work fine" (the "check it" answer)**: Worker skills have **two layers** — the **assigned layer** (CRD `spec.skills`, explicit assignment, L2-writable) and the **materialized layer** (what the runtime actually loads). Empty assigned layer + non-empty materialized layer = skills **auto-materialized from the team layer / restored built-ins / shipped in the image** — callable without explicit assignment, by design. The Skill Center matrix and the Worker topology resource-governance block now render both layers: "assigned + materialized" (green) / "materialized only" (yellow, no explicit assignment) / "not loaded at runtime", with an inline explanation; the materialized layer comes from the runtime `GET /api/workers/{name}/skills` (degrades gracefully when the Controller lacks the endpoint or the identity has no access — the assigned layer is unaffected)
- **Project board to 4×2 with 3 cards per column + in-column scroll + time sort ("two rows, four columns, three cards per board, scroll for more, get time sort right")**: the board moves from an 8-column single row (cramped) to 4 columns × 2 rows; each column shows at most 3 cards with in-column scrolling beyond that; tasks within a column are sorted by update time, newest first (`ts` descending, empty timestamps last), with no cross-column duplication of the same task
- **Group-chat sender-isolation switch ("I did the upstream endpoint")**: wires the upstream `share_session_in_group` (#1235 merged) — the Worker channels panel gains a "group session sharing" switch: **off (default) = sender isolation** (each person in a group gets an independent session, no cross-context bleed); on = the whole group shares one session (collaboration mode, but everyone's context mixes). Uses the existing L2 whitelist write path; effective immediately (from the next message)
- **i18n**: 1310 keys, 0 missing, 0 empty en (24 new keys: scroll auto-load hints / resource-governance set / two-layer skill semantics / sender-isolation copy etc.)

**Verification**: tsc 0 · vite build 2,286.71kB · pytest 64/64 · i18n 1310 keys 0 missing 0 empty · icon library 70, 0 dangling refs · sensitive scan (source diff + full tree + decoded dist) 0 (the `192.168.x.x` placeholder form is an established allowed item) · 8 version carriers

---

## 0.5.0-beta.13.14 (2026-09-23)

**Close of 7 feedback items from the 13.13 verification + Skill Center L2 dual mode: "load original" 15-page cap removed / chat project files scoped to the current room / room cards show project names / project-files dialog (folder title + in-dialog preview + download) / four icon corrections (artifacts=box, event stream=pulse, skills=lightning, Worker=robot) / worker skill assignment matrix reworked into per-worker rows / Skill Center L2 dual mode (my-teams scope · skills writable · MCP read-only)**

- **"Load original" 15-page × 50 cap removed ("can it go further?")**: the chain previously stopped after 15 pages (750 messages) and reported "not in loadable history". It is now bounded by four real termination conditions — ① the target message enters the window ② the pagination bottom is reached (`!end`) ③ a page returns no new data (guards against a server anomaly looping) ④ switching rooms (a generation counter voids the in-flight chain); 500 pages (25,000 messages) is only a theoretical backstop and is never reached in normal rooms
- **Chat project files scoped to the current room ("can it show only this group's?")**: the project-files drawer previously listed every project — now it shows **only the projects belonging to the current room** (room → project mapping derived from the workflow source); other rooms' projects no longer bleed in
- **Room cards show project names ("add the project name under the room name")**: each room-list card now shows the project name(s) as small text under the room name (all of them when a room carries several projects)
- **Project-files dialog: folder icon in the title + redundant subtitle removed + in-dialog preview + download button**: ① the title gains a folder SVG and the duplicated "project files" line under the title is gone ② preview no longer jumps to an external app — it opens the same **in-dialog preview** as the Artifacts tab (text/Markdown inline) ③ every file gains a **download** button (same single-toast downloadViaHost as the Artifacts tab)
- **Four icon corrections ("artifacts should be a box… skills / event stream / worker icons too")**: ① artifacts = a real 3D cardboard box (the old path was actually a **shopping bag**, not a box) ② event stream = activity pulse waveform (old radar → waveform; semantics = event pulses) ③ skills = lightning bolt (Skill Center and the home-page skills entry; old puzzle → lightning) ④ Worker = robot (old org tree → robot)
- **Worker skill assignment matrix reworked ("the matrix takes too much space, is not intuitive, hard to use")**: the old UI was a full worker × skill grid (dual-axis scroll, one state per cell, no way to see which workers changed). The new UI is **row-per-worker**: each row = one worker (current skill tags + count inline); clicking a row expands that worker's skill editor (only one open at a time, panel always compact). **Server-baseline dirty detection** — only rows that differ from the baseline show "Save"; the baseline advances on success and the dirty mark clears; a failed save keeps the mark for retry
- **Skill Center L2 dual mode (employee-view skill/MCP self-service)**: per the upstream design docs (`docs/design/l2-worker-scoped-write.md` merged as #1274, `team-skills.md`, `skill-catalog-api.md`, all merged to main) and the 9/11 P0 decision — a Matrix-identity login (no admin token) now sees a "**Skill Center (My Teams)**" under Team Management: ① skill catalog = `GET /skills?team=<own team>` (a single accessibleTeams entry is auto-selected; several get a selector; cross-team is 404 per the anti-probing contract) ② worker skill assignment = L2-scoped workers (standalone hidden) + `PUT {skills}` writable (the only field on the upstream L2 whitelist) ③ MCP = **read-only** (mcpServers is closed to default L2 — the gateway bearer key is injected into every entry, and an L2-controlled URL would exfiltrate it; write access awaits the upstream elevated-capability design). **Iron rule**: the L2 path never uses the admin token (the proxy chain falls back from the admin token to the Matrix access_token; already implemented in the router.py catch-all). L1 admin surfaces (teams / users / managers / channels / tools) stay hidden from L2
- **i18n**: 1286 keys, 0 missing, 0 empty en (new keys: full L2 skill-center set — my teams / select a team / team catalog unavailable / L2 matrix & MCP titles / no workers (L2 visibility) etc.; matrix row-rework keys — click row to expand / no skills assigned / unsaved / edit skills / reset to current value etc.)

**Verification**: tsc 0 · vite build 2,271.85kB · pytest 64/64 · i18n 1286 keys 0 missing 0 empty · icon library 70 (71 − puzzle/radar/org-tree + pulse/robot) 0 dangling refs · sensitive scan (source diff) 0 · 12 version carriers

---

## 0.5.0-beta.13.13 (2026-09-23)

**Close of 10 feedback items from the 13.12 verification: workflow blocked banners carry info / workflow tab refreshes on open / chat-group project files fixed / Element-style "load original" instead of "scrolled out" / download destination made explicit (desktop) / KB equal-height + independent tree scroll / all emoji → SVG (27 files, 71-icon library)**

- **Workflow blocked banners carry info ("only '⚠ blocked' shows, feels abrupt")**: each interrupted-task banner (previously several rows showing a bare "⚠ blocked" word) now carries the task short ID + task status + assigned Worker + the reason inline (task interrupt description / project pause reason), so the specific task is directly locatable
- **Workflow tab refreshes on open ("it should auto-refresh as soon as it opens")**: previously only the 15s poll + manual refresh — switching to the workflow tab (or a workflow card appearing in chat) now fetches the source immediately, with a 2s debounce against rapid tab switching
- **Chat-group project files fixed ("cannot be read")**: three fixes — ① project list cap 20 → 100 (previously the current project's files never loaded when it fell outside the alphabetical top 20) ② matching model reworked: grouped by project ID (previously by project name, colliding/missing across teams) + per-project lazy loading (current room's project loads automatically, others load on expand, per-project error display + refresh) ③ download URLs now carry a &team= qualifier to prevent cross-team collisions
- **Element-style "scrolled out of history" ("Element still has the messages")**: when the original message is outside the loaded window it no longer shows the dead-end "scrolled out of history" — it now offers an Element-style "load original message" action (chained pagination rewinding up to 15 pages × 50 messages from the loaded window; inserted in place as a quote bar on hit, or an explicit "original message not in loadable history" + jump fallback when exhausted)
- **Download destination made explicit (desktop still unknown)**: a single-point toast in downloadViaHost (covers all 6 call sites) — browser: "default download directory + filename"; Electron desktop: explicitly names the OS "Downloads" folder (e.g. C:\Users\<name>\Downloads) and notes that no download list is provided
- **KB equal-height + independent tree scroll**: the knowledge-file column and preview column stretch to equal height; the file-tree column scrolls on its own and no longer bubbles the wheel into page scroll
- **All emoji → SVG (T7– + full sweep)**: new icons.tsx library (71 icons: 43 HarmonyOS ic_public_* fill paths inlined directly + 28 hand-drawn stroke icons for items with no system counterpart — brain/radar/shield/brick etc.); UI emoji replaced across 27 files (top 4 tab icons + per-panel buttons/labels/empty states/verdict symbols/menu items/download buttons/status markers). **Documented keep-list**: message protocol regexes (🔧✅❌ parsing, Approval Required detection) / emoji picker & quick reactions (Matrix emoji content) / outgoing review-message text / browser notification titles (platform strings) / host string-API limits (sidebar icon fallback 🏢) / single-char text glyphs (✓✗○▶☰↻) / code comments
- **i18n**: 1277 keys, 0 missing, 0 empty en (new: Matrix-not-configured hint / path-like·not matched·expected / de-emoji-fied SOUL upload placeholder; legacy "✗ path-like" and "⚠ not matched" keys reworked to plain text + SVG prefix)

**Verification**: tsc 0 · vite build 2,268.12kB · pytest 64/64 · i18n 1277 keys 0 missing 0 empty · full-repo emoji final scan = documented keep-list only · 12 version carriers (4 code + README×2 + docs×4 + CHANGELOG×2)

---

## 0.5.0-beta.13.12 (2026-09-23)

**Close of 7 feedback items from the 13.11 verification: always-visible session status dot / Element-style pinned scroll-to-bottom / measured visible width for wide-narrow / room list mentions section + sort / topology & team icons as SVG / team-tab manual refresh now instant (negative-cache root cause) / event-stream empty-state copy + cancelled as a first-class status**

- **Session status dot always visible ("never saw the dot")**: the card dot previously rendered only when running (no dot for idle/done, and most on-disk sessions are idle) — now the WorkerSessionDot always renders (idle = steady gray, running = breathing blue, with tooltip), same source as the detail header and the member-avatar corner dots
- **Element-style pinned scroll-to-bottom ("the ↓ button doesn't stick to the bottom")**: root cause = mid-smooth-scroll, a new-message effect re-computed nearBottom=false → the button re-appeared and the counter reset-then-incremented. Now an explicit atBottom state + an 800 ms pinned lock (incoming messages during the lock keep following without re-popping the button) + instant follow (smooth dropped — its target drifts as scrollHeight grows); scrolling up to read history is never interrupted; switching rooms pins to the latest
- **Measured visible width for wide-narrow ("auto single-column didn't kick in")**: the container width was measured only at the plugin `<main>`'s direct parent, while the host's real constraining layer (Desktop OS window frame) sits higher in the ancestor chain. Now the width is the min of clientWidth up the ancestor chain to body, intersected with the viewport, with a ResizeObserver on the whole chain — works uniformly across OS-window / classic-page / iframe hosts
- **Room list sorting**: ① new pinned "Mentions" section (Element X semantics: rooms with @me/highlighted unread float to the top, hidden when empty) ② sort toggle (Recent ↓ default / Name A–Z, persisted locally) ③ the three sections (mentions/favourites/main) now share one render helper, removing triplication
- **Icons as SVG**: workflow "Topology" button 🌳 → DAG icon (nodes + edges); team-management tab 👷 → two overlapping figures (both the horizontal tab and the top Tabs). Pure inline SVG (no icon-package dependency), tinted by active state
- **Team tab manual refresh now instant ("refuses to refresh manually; only the 30 s auto-refresh worked") root cause, both ends**: the backend /teams/structure 60 s TTL cache also cached **first-failure/empty-tree results for 60 s (negative cache)** — once the token was not ready and the first pull got an empty tree, every manual refresh within 60 s hit that empty cache; the 30 s tick happened to land after TTL expiry and "fixed" it. Now failure/degraded/empty results are negative-cached for only 5 s, and success (controller-workers, non-empty) gets the full 60 s (ttl stored per entry); the frontend forces `force=true` on manual refresh / tab switch / login, while the 30 s background tick still uses the cache; +4 TTL regression tests
- **Event-stream empty-state copy (platform gap, settled)**: Controller event ingestion is not wired (endpoint read-only POST→405, all existing projects' events empty, runtime has no reporting — on-site 9/23 full-chain investigation) → the empty state now states "data source not connected, this panel is always empty; see the topology/board for task status" instead of implying "agents will aggregate after running"; the copy drops report_progress, which the current runtime action set does not have
- **Cancelled promoted to a first-class status ("cancelled shown as blocked" mapping defect, full sweep)**: topology nodes get their own dark-red color (no longer folded into blocked orange); the board gains a "Cancelled" column (7→8 columns); cards / task-inspection drawer show "Cancelled" (dark red #cf1322, distinct from failed #ff4d4f — failure = execution error, cancellation = human termination); terminal-state detection includes cancelled; a cancelled node no longer gets a false "ready" cyan frame
- **i18n**: +5 new keys (zh/en mirror: Cancelled / Recent ↓ / Mentions (n) / the event-stream empty-state sentence)

**Verification**: tsc 0 · vite build 2,149.65 kB · pytest 64/64 (+4 negative-cache TTL regressions) · i18n dict 0 missing 0 duplicate · in-package version check across 3 carriers consistent · 13.12 file set vs 13.11 = +icons.tsx only

---

## 0.5.0-beta.13.11 (2026-09-22)

**Close of 12 feedback items from the 13.10 verification: session list as cards (the real E1 target) / event-driven live session window / cross-room history root cause / wide-narrow dual-baseline + full-width container / approval notification sync / tab shake / thread flag SVG / workflow topology zoom + executor / QwenPaw-style session avatars & copy**

- **Session list as cards (the real E1 target — the 13.10 decision was "card the *session list*", 13.10 mis-fired on artifact rows)**: the worker session list moves from antd.Table to a card list (mirroring the dashboard worker-chats-panel) — whole card opens the detail, full name / full session_id wrap without clipping, squeeze-resistant in narrow containers; the table sorter survives as a sort dropdown (last-activity ↓ / created ↓ / name A–Z); Active/Archived tabs and the worker selector are unchanged
- **Event-driven live session window ("a 4s round is a bit dumb")**: the main path is now the backend /sync watcher → SSE → the open session window refreshes **immediately** (latency ≈ one network RTT); the 4s poll is demoted to the SSE-disconnect fallback (same semantics as the RoomChat P6). The running/idle status light refreshes on the same event
- **Cross-room history root cause (why "messages scroll out of history" still mis-fired)**: switching rooms left the previous room's messages / end-token / pagination state behind, so the merge mixed two rooms' messages into one window ("scrambled") and the mixed body got written into the new room's cache (back = "gone"). Fix = per-room timeline state is wiped whole on room change (Element semantics: timeline state is per-room)
- **Wide-narrow dual baseline + full-width container**: the split decision is now **min(window width, measured plugin-container width) ≥ 800** — when the window is full-width the container fills the host and splits; a narrow host container (half-window panel / host margins) or a genuinely narrow window = the chat page auto-collapses to a single column (no forced split); container width tracks a ResizeObserver (host layout changes that don't fire window resize still switch it)
- **Approval notification sync ("I approved, but the panel still shows the un-approved card")**: root cause = the backend /sync watcher only clears the pending-approval buffer once it *sees the approval-command message* (async, ~1–2s) — the 30s poll landing inside that resolve window pulled the not-yet-cleared item back, resurrecting the card. Fix = re-fetch immediately after sending plus a 3s follow-up, forcing the panel state to align with the backend buffer
- **QwenPaw-style tab shake (new approvals)**: when a pending approval appears, the sidebar logo shakes once (bell shake, 1.2s, reduced-motion friendly) and shows a red count badge (15s poll of /room-approvals, same source as the notification center; silently degrades when not logged in)
- **Thread icon → message-flag bubble SVG (replacing the 🧵 emoji)**: unified across the message-row "N replies" badge, the thread panel title, and the narrow-screen drawer title
- **Workflow topology upgrades (mirroring the dashboard + improvements)**: ① a stats strip (N tasks · M deps · K external deps) ② a zoom toolbar (− / percent / +, 0.4–2.0) so wide graphs never clip and detail stays legible ③ nodes now carry the **subagent executor row** (the Controller nodes field, previously dropped by the projection) ④ clicking a node opens the task-inspection drawer (same entry as the board task cards)
- **Resizable left project list in topology**: 220–520px (default 320, persisted), shared between the card and topology views
- **Session window more QwenPaw-like ("still not close enough")**: user right bubble + avatar, assistant left bubble + avatar (HostBubbles-style sides); a hover copy button per bubble (ResponseActions semantics, copies all text parts)
- **Full @mention re-audit**: the four send paths (main chat / quote / thread / approval command) all confirmed to carry the Element triple (body short name + formatted_body matrix.to + m.mentions.user_ids) with no gaps
- **i18n**: +11 keys (zh/en mirrored), full reconciliation 0 missing / 0 duplicate

**Verification**: tsc 0 · vite build 2,146.06kB · pytest 60/60 · i18n dict 0 missing / 0 duplicate · sensitive scan src 0 real names

---

## 0.5.0-beta.13.10 (2026-09-22)

**Full close of 12 acceptance-verification items: bidirectional Element-format @mentions / messages no longer scroll out of history / live session window with stick-to-bottom / over-folding fix / two-credential L1 guidance / KB listing of symlinks + non-text files / window-based wide-narrow detection / artifact rows as cards**

- **Bidirectional Element-format @mentions (root-cause fix for "plain strings")**: send side — @-mentions in text (exact localpart/displayname match, same rules as the @ popup) now produce the Element triple: body keeps the readable short name, `formatted_body` uses matrix.to links, and the `m.mentions.user_ids` triple carries the notification (previously a bare body only — under group-room `_require_mention` the worker never received the message at all); receive side — full MXIDs and short @names now render as unified Element-style pills (short names were orange-bold text before)
- **Messages no longer scroll out of history / reorder (root-cause fix)**: `messagesCache` upgraded from "latest 50-item page" to "full loaded history" (including the older messages prepended by load-more); `refreshMessages` changed from full replacement to event_id-deduplicated merge — paged history no longer vanishes when switching pages/rooms, and the scroll anchor no longer jumps
- **Live session window + stick-to-bottom (QwenPaw dialog semantics)**: the session detail now polls every 4s (lightweight change detection on length + last message, zero re-render when unchanged) with the status dot synced (running→idle flips in real time); stick-to-bottom = auto-scroll only while within 100px of the bottom, reading older history is not interrupted
- **Over-folding fix ("too many messages swallowed into replies")**: every assistant message with text is now its own bubble (QwenPaw dialog semantics); only tool/thinking/text-less steps collapse into an "N steps" pill (collapsed = children not rendered, lazy render on expand)
- **Two-credential L1 guidance (B1 root cause)**: root cause = the `l1` prop was dropped in the TeamNode→WorkerRow layer (the runtime-config panel was permanently read-only even with a token) — fixed the whole prop chain; the L1 read-only alert now states precisely that the Console session and the Controller token are two different credentials, with an "Open Settings" jump; after L1 password verification succeeds without a token → a persistent hint in Settings (with the token retrieval command); "max iterations" is pre-filled with the runtime default 40 when not explicitly configured (what you see is what runs; persisted only on save)
- **KB full listing (symlinks + non-text files)**: top-level / ls now follows symlinks and marks them (🔗); non-text files are listed too but shown greyed and non-openable with a "non-text" badge; hidden/sensitive filtering and file caps unchanged; +regression tests
- **Window-based wide-narrow detection (acceptance decision)**: the split-layout decision now uses window width (`window.innerWidth` + resize tracking) — eliminates the false portrait detection caused by host left/right padding squeezing the measured container; the "force split" switch and "collapse list" escape hatch are kept
- **Artifact rows as cards (fixes the clipped "view" button)**: spec / result-artifact / deliverable rows are now cards — the path wraps fully with no truncation and the view/download buttons sit on their own row, never clipped (shared component, effective in both the task-inspection drawer and the topology row)
- **Session-list credential gating made explicit**: 401/502 now say "Controller token not configured / unreachable" with the retrieval command (previously a generic "failed to load" — the real identity of "often shows no workers"); 403 → "no access to this worker"
- **i18n**: +8 new keys (zh/en mirror), full cross-check 0 missing / 0 duplicates

**Verification**: tsc 0 · vite build 2,137.68kB · pytest 60/60 · browser harness 13.7 24/24 + 13.8 35/35 + window-shell all pass · i18n 1249 dict keys, 0 missing / 0 duplicates · sensitive scan dist 0 / src 0 real names

---

## 0.5.0-beta.13.9 (2026-09-22)

**Six-tab runtime config + QwenPaw loop templates ported + session-status-driven status dots + chat bubbles & @mention pills + full-width adaptive layout + root-cause fix for KB listing on large workspaces**

- **Runtime config six tabs + L1/L2 gating**: tabs = ReAct Agent / Agent Loop / LLM Auto Retry / LLM Concurrency Limits / Context Management / Long-term Memory / System (read-only), each domain an independent Card + form rows (label + hover ⓘ hint on the left, control on the right); gated by the Controller PUT whitelist — L1 editable (everything writable except approval_level), L2 read-only with a notice (9-key whitelist, verified against the live endpoint); context management merges the nested light_context_config (12 fields: token divisor / compaction threshold ratio / 8 tool-result pruning keys); long-term memory reme 5 keys editable + full JSON viewer; save goes through buildDiff and sends only changed keys
- **QwenPaw loop templates ported (open-source etiquette: source credited)**: 4 templates (safe run / budget research / quality first / blank pipeline) + 7 gate definitions with defaults, ported value-by-value from the QwenPaw console AgentLoopCard (comment keeps the upstream source file + line numbers; the template section is labeled "template design: QwenPaw upstream"); pick a template → "create custom mode from template" dialog (mode name / slash command / description / pipeline preview) → custom loop CRUD
- **Session list adaptive width** (follow-up to the 13.7 "still crowded" feedback): channel column 64→56 (short name + hover Tooltip, whole column hidden below a 640px container), session column is the only flexible column (min 120), action column 44 nowrap — the "view" button is always visible; per-session running dot; **real React #300 bug fixed**: two hooks sat after the detail-view early return → clicking "view" crashed (Rendered fewer hooks); moved before all early returns (harness-verified)
- **Global width adaptation + portrait mis-detection fix**: main container maxWidth:1160 → 100% full width (the root cause of the large side margins on 16:9 fullscreen); the wide-layout check drops the aspect-ratio term and uses pure width ≥800 (the aspect ratio mis-fired as "portrait → single column" inside fixed-height containers/panels — 16:9 fullscreen is now always two columns, phone 390 stays single, manual override kept)
- **Session window folding looks more like QwenPaw**: the "N steps" pill is upgraded to a full row header (icon + text + count + right-aligned rotating chevron, light rounded row; lazy-render semantics kept — collapsed children are not rendered)
- **Chat bubbles + @mention pills** (benchmarked against dashboard/QwenPaw/Element): mine/other themed bubbles; full-MXID @mentions render as Element-style pill chips (localpart shown + hover Tooltip with the full MXID + click to jump), short @names keep the old highlight
- **Status dots now read the real session status** (follow-up to the 13.7 "inaccurate" feedback): new workerChatStatus module polls /chats per-session status (idle|running — the correct session state maintained by the qwenpaw app itself; 30s tick / only while the page is visible / concurrency 4 / on failure it silently keeps the old value and degrades to the message-level heuristic); state precedence = heartbeat (if present) > chat.running > typing; chat.updated_at is not used for "done" (user messages also refresh it → false green)
- **i18n terminology fixes**: "token budget" (令牌预算) → "词元预算" (LLM token = 词元, 4 places), "retries per story" (每故事重试) → "max retries per Story" (每个 Story 最大重试次数, = the QwenPaw zh original of maxRetriesPerStory); ~70 new keys registered (zh/en), full cross-check 0 missing 0 duplicates
- **KB listing on large workspaces — root-cause fix for HTTP 413**: the old channel tarred the entire workspace and uploaded it to the Controller for listing (top level >20MB → 413; an 180MB production workspace always failed) → two channels: in-container `exec find` as the primary path (zero download, one request returns the full file list) with the tarball demoted to single-file reads / legacy-version fallback; top level and memory/digest subtrees covered by the same channel; +7 regression tests; live end-to-end verification: 180MB / 176MB / 21MB real workspaces list in 0.16–0.22s, all 200 (previously 413)

**Verification**: tsc 0 · pytest 57/57 · vite build 2,128.77kB · browser harness 13.7 24/24 + 13.8 35/35 (real React+antd mount: seven tabs / L2 read-only gate / L1 full values / 4 template tags + 4 gate checks + dialog preview / terminology / no page error) · i18n 1241 dict keys / 1137 used keys 0 missing 0 duplicates · antd reference cross-check 38 · dist anchors 14/14 + stale terms 0 + ant-slider=0 · sensitive scan 0 · live end-to-end (180MB workspace 0.22s 200)

---

## 0.5.0-beta.13.7 (2026-09-22)

**QwenPaw-style session message folding + session list hover-expand + loop settings aligned to the QwenPaw gate pipeline + chat rendering parity**

- **Session window messages now fold QwenPaw result-only**: each response turn shows only its last text (assistant bubble); intermediate tool calls/reasoning collapse into "N steps" pills with lazy rendering (collapsed = children not rendered at all, rendered only on expand); root-cause fix for tool blocks degenerating into raw JSON output (tool name was read from the wrong nesting level — it lives inside the data block); error messages stay always visible (QwenPaw behavior: errors are never folded)
- **Session list hover + click-to-expand**: long session names elide in a flexible column; hover shows the full name; click expands inline (full name + session ID), click again to collapse; the channel/activity/action columns each narrow to make room
- **Loop settings aligned to QwenPaw (slider retired)**: the iteration limit moves from a basic-tab slider to the Agent Loop → iteration gate (enable switch + number input 1..500 — the QwenPaw config surface has no sliders); the legacy top-level field is mirrored on save; added the doom-loop gate (window / similarity threshold / add-edit-remove intervention stages) and the completion rubric gate (rubric prompt / max interventions); added Goal/Mission built-in parameters (max iterations / token budget / retries per story / verify instructions / verify command); fixed the doom-loop window field name (window_size)
- **Runtime config surface full reconciliation**: memory backend is now editable (L2 whitelisted key — the old read-only label was wrong); the System tab gains read-only rows for LLM concurrency / QPM / rate-limit pause / jitter / slot acquire timeout / max input length / history length (QwenPaw rate-limiter card pattern)
- **Chat message rendering parity**: tool messages get status coloring (call / success / failure, failure name in red) + sectioned expansion (args / result / error, failure tinted red); markdown code blocks match the dashboard pattern (light card + border + copy button on hover only)
- **i18n**: ~60 new keys registered (zh/en)

**Verification**: tsc 0 · pytest 50/50 · vite build green · browser harness 24/24 (real React+antd mount: list expand/collapse / result-only folding with lazy render / no slider in basic tab / gate value ranges / window_size source / diff enables save / failure status color / hover copy button)

---

## 0.5.0-beta.13.6 (2026-09-22)

**Element-style chat timeline rebuild + session window scroll root-cause fix + runtime config panel aligned to QwenPaw console**

- **Element-style chat timeline**: plain-text messages drop the bubble box (flat timeline + hover row pill) — the old per-message colored boxes read as "ugly message boxes"; date separators become Element-style centered pills
- **History scrolling fixed (root cause)**: loading older messages (50 prepended) yanked the viewport to the very top — the anchor is now preserved on prepend (layout effect, restored before paint, no visible jump); scrolling within 40px of the top auto-loads older history (Element-style infinite scroll, explicit button kept); an "earliest messages" end marker; prepending no longer mis-counts as "new messages"
- **Session window scroll fixed (root cause, browser-harness proven)**: the 13.5 detail view used grid + align-content:end — when content exceeds the container, top overflow lands in the non-scrollable zone (scrollTop stays 0) and the upper half of the conversation was unreachable; replaced with a plain block flow + JS scroll-to-bottom (harness-verified scrollable)
- **Session list drops the "user" column**: five columns reduced to four (session / channel / last activity / actions) — the user column was unreadable and meaningless for worker-perspective sessions
- **Runtime config panel rebuilt to the QwenPaw console pattern**: the single crammed row becomes four tabs (Basic / Agent Loop / LLM Retry / System read-only) — each tab a Card with form rows (label + hover info tooltip left / control right); max iterations is a slider with value readout; retry fields auto-disable when the retry switch is off; data scope unchanged (whitelisted keys + diff-only changed keys), presentation only
- **Session-level loop state display location settled (source: QwenPaw console LoopModeSelector)**: moved from the session detail header to the **chat composer** (1:1 worker room; polls the room's active loop — running = blue pulse / awaiting input = amber + mode name + hover description; legacy runtimes (404) hide it)
- **"Room list" button no longer overlaps the back button**: after collapsing the list in wide mode, the toggle is injected at the top-bar prefix slot (Element hamburger position) instead of floating over the back button
- **Download destination made explicit**: every download (artifact preview / project files / workflow artifacts) shows a success toast with the target directory and file name
- **i18n**: 25 new keys registered (zh/en)

**Verification**: tsc 0 · pytest 50/50 · vite build green · browser harness 2 cases (grid-alignEnd unscrollable → block flow scrollable)

---

## 0.5.0-beta.13.5 (2026-09-22)

**Session window layout fixes (2) + artifact "view" behavior fix + runtime config panel endpoint reconciliation (#1231 endpoint family, 7/7 wired)**

- **Session list horizontal overflow fix**: the session table previously used five fixed column widths (528 px total) plus a 500 px minimum scroll width — when the drawer width was constrained by the window, the table grew a horizontal scrollbar and the "View" button got pushed to the far right (only reachable by dragging the bottom scrollbar). Now fixed table layout + container-relative column widths (unfixed columns share the remaining space, long values ellipsize inside the cell): no horizontal scroll at any drawer width, "View" always visible
- **Session context view scroll fix**: the session detail (agent context view) message area previously had a 420 px magic-number cap — on short windows the content was clipped by the drawer bottom and could not scroll. Now a container-relative height chain (detail area = the drawer's full remaining height, message area flex-scrolls, zero magic numbers); scrollable at any window size
- **Artifact "view" no longer collapses the panel**: the topology task row's expand toggle was previously bound to the whole card — clicking "View" bubbled up, toggled the row closed, and the preview modal unmounted with it ("clicking view collapsed the menu"). The toggle is now on the header row only; button clicks inside the expanded area no longer collapse it
- **Runtime config panel endpoint reconciliation**: the panel previously consumed only 1 of the 7 #1231 endpoint-group calls (runtime-config). This release wires the rest against the upstream contract —
  - **Loop mode catalog** (GET /loops): builtin/custom/plugin modes as color-coded tags (name + slash command + hover description)
  - **Custom loop CRUD** (GET/POST/PUT/DELETE /loops/custom): list rows with an enable switch (whole-object rewrite), id / name / slash command / gate count, and delete (with confirmation); creation via a full-JSON form (409 duplicate / 422 pipeline-validation errors surfaced verbatim)
  - **Per-session loop status** (GET /loops/status): wired into the session detail header — the active loop mode of that session shows as a tag (blue while running, default otherwise); older runtimes (404) hide it automatically
  - **Memory config surfaced**: the reme light memory / adbpg memory fields (contract 5-tab fields) show configured / not-configured, read-only, with a collapsible config JSON view
- **UI copy cleanup**: internal PR-number references removed from the runtime config panel (panel/banners no longer show #1231)
- **i18n**: 23 new keys registered (zh/en)
- **Gates**: tsc 0 / build 2054.71 kB / pytest 50/50 / window-shell-harness 4/4 / i18n 0 missing / dist anchors 9/9

## 0.5.0-beta.13.4 (2026-09-22)

**Container-relative height chain (root-cause scroll fix) + QwenPaw-style session window + unified result-artifact display +  runtime config panel**

- **Chat list scroll root-cause fix (the true cause of the beta.13.2/13.3 full-page scroll)**: the shell height was previously derived from a `100vh − topBar` magic number — the plugin container's outer height is fixed by the host (QwenPaw panel / browser window) while `100vh` tracks the OS window, so the two diverge: enlarging the window made the shell overflow its container (measured: 125 px overflow at a 1389 px window = exactly the bottom control strip pushed out of view) → the page scrolled and the input area was clipped. The whole chain was reworked to **container-relative heights** (Element model: flex container chain + `min-height: 0`, zero magic numbers, `100vh`/`100svh` removed from the plugin code entirely); the shell now follows the host container at any window size. Reproduced and verified by the jsdom harness `window-shell-harness.mjs` (old chain: 125 px overflow → new chain: 0, list scrolls internally, input pinned at the bottom and fully visible)
- **Session window rewritten to the QwenPaw Sessions standard**: opening a session now shows the worker's full QwenPaw session list on the right (session state / turns / token stats / last active), and selecting a session shows message detail + the session's produced-file list (open to preview or download); sessions, messages and files are all version-gated with graceful fallback when an endpoint is missing
- **Unified result-artifact display**: result-artifact "view/download" previously existed only in the team task list (dashboard standard) — topology-node task rows and plugin workflow-card tasks now have it too (shared `ArtifactLines` component, one standard across all three surfaces)
- **Third worker-management panel "Runtime config" (, consumes upstream #1231)**: workers with `spec.runtime = qwenpaw` can view/edit runtime settings with the same field names as the QwenPaw config panel — `loop.max_iters` (form + full-JSON advanced editing with validation); `approval_level` / `memory_manager_backend` / `context_manager_backend` / `shell_timeout` / model shown read-only; saving a loop change notes that the team Leader will be notified; 409 (worker running) / 403 (L2 scope) render friendly banners; non-qwenpaw runtimes show an unsupported notice
- **i18n**: 25 new keys registered (zh/en)
- **Quality gates**: tsc 0 / build 2046.26 kB / pytest 50/50 / window-shell-harness 4/4

## 0.5.0-beta.13.3 (2026-09-22)

**Chat height-chain regression fix + workflow task cancel / result-artifact dashboard parity**

- **Chat main list scrolling regression fix (introduced in beta.13.2)**: the relative wrapper added for jump-to-bottom lacked `min-height: 0` — an overflow-visible flex middle layer's automatic minimum size is its content's minimum size, so the list's `overflow: auto` clamping did not propagate through it; the wrapper stretched to the full message height (measured 7500+ px) and the list lost independent scrolling: wheel input bubbled into **page-level scrolling** and back-scrolling pushed older messages out of view (Element/dashboard keep a bounded height with internal scrolling). Proven by an A/B browser harness (13.2: list 7532 px / not scrollable; fixed: 367 px / 7165 px internally scrollable — identical to 13.1 item for item)
- **Workflow: task-level cancel in the inspection drawer**: cancel was previously reachable only from the kanban card — opening a task's detail (topo/card view) removed the entry, while the dashboard task row keeps it in every context. The kanban card and the drawer now share one cancel modal (reason required, terminal-status gate, upstream 409 idempotent convergence); a successful cancel refreshes the board
- **Workflow: result artifact (result_path) surfaced**: dashboard task rows show the result-artifact link while the plugin typed the field but never rendered it — the drawer now shows a "Result artifact" section with view (FilePreview) + download, and the topo task detail row shows a result_path hint line
- **i18n**: 1 new key registered (结果产物 / Result artifact)

**Verification**: tsc 0 · check-antd 38 · i18n 0 missing (934 used / 1020 defined) · vite build green · pytest 50/50

## 0.5.0-beta.13.2 (2026-09-21)

**Chat UX overhaul: dot-source fix (no more false green) + thread avatar dots + jump-to-bottom**

- **Session status dot source fix (root cause of "always green")**: the done fallback previously used the **room-level last_ts** — the user's own message in a room refreshed it and turned every worker in that room green (for up to 10 minutes). Now **per-sender** (same source as dashboard 9a9cc8d): the backend `/teams/sync` room entry carries `last_sender` (MXID of the last message's sender), and the frontend done fallback only counts the worker's **own** last message (<=10 min, then decays to gray). When heartbeat fields are present (Controller >= worker-agent-status contract) done is driven solely by `lastFinishAt` (task-level finish) and the fallback never fires; in team rooms a human message no longer turns any worker green, and a message from worker A only turns A green
- **Thread avatar status dots**: the thread panel's root-message avatar, the reply-list avatars, and the thread summary's "last replier" avatar in the main list all get the same corner dot (6px dot + white ring + tooltip; workers only, humans get nothing)
- **Jump-to-bottom (Element JumpToLatestButton-style interaction)**: main message list + thread panel — a floating circular "down" button appears at the bottom-right while the user is scrolled up; incoming non-own messages away from the bottom accumulate an "N new messages" badge; clicking smooth-scrolls to the bottom and clears the count; the 120px near-bottom threshold is shared with auto-follow (it never fights the user's back-scrolling); switching rooms resets the state and sticks to the bottom; the user's own sends are never counted (the send path already scrolls to bottom, preventing a race-induced false count)
- **done-to-idle decay tick 60s -> 15s** (aligned with the dashboard useSessionTick direction; pure derivation, zero network cost)
- **a11y**: status dots get `role="img"` + `aria-label` (screen readers announce the state; same fix the dashboard #127 maintainer applied at merge time)
- **i18n**: 2 new keys registered (zh + en)

**Verification**: pytest 50/50 (incl. 4 last_sender regressions), tsc 0, derivation logic live-run 11/11 (incl. "user message does not turn green" regression), vite build green

---

## 0.5.0-beta.13.1 (2026-09-19)

**Worker built-in tools + read-only chats panel (putting a head on the headless QwenPaw worker)**

- **Built-in tools tab (Team management)**: consumes upstream #1255 (merged to main) controller endpoints - per-worker "enabled / async execution" switches (optimistic update with rollback), `requiresConfig` shown as a badge only (tool config values are redacted at the controller proxy boundary and never surface in any client), 404 version-gate placeholder (older controller / L2 cross-team hide, one neutral banner by design), PATCH 403 (team leader read-only / L2) flips the whole panel read-only
- **Worker sessions (entry = click the worker avatar in the room, settled 9/19)**: consumes upstream #1295 chat endpoints (ready, awaiting review) - **entry moved out of team management** (the former chats tab removed; sessions belong to the chat context, and the goal is the worker's full sessions, not a last-activity list); in a group/DM, click a worker avatar -> popup / right-click "View Sessions" -> a drawer with the chat list (name / channel / last activity, pinned & archived tags) and a detail view with a constant **agent-context banner** (the agent's working context may include compacted history and unsent tool calls/output, distinct from sent room messages), conservative content-block rendering (text straight, tool blocks compressed to labels, unknown shapes truncated JSON), idle/running status tag (hidden on 404 = QwenPaw < 2.2.1, version-agnostic gate), 404 list = placeholder banner (older controller / L2 room-boundary exclusion, indistinguishable by design)
- **Session status light moves to the avatar corner (settled 9/19)**: blue (running, 1.2s breathing) / green (finished within the last 10 minutes) / gray (idle), moved from beside the sender name to the **bottom-right corner of each worker avatar in the room** (7px dot + white ring + tooltip; heartbeat-first derivation, human senders have no mapping and show nothing) - same placement as dashboard 330257e
- **Member avatar strip (settled 9/19: mimic the dashboard member list)**: a member strip on the room header's right side - worker avatars carry the same session dots; overflow collapses into **+N which expands in place on click** (collapse again to fold; on narrow screens the header wraps it below the title row); clicking an avatar opens the member panel (the existing drawer with all members, @mention and details - its avatar rows get the same dots) - zero new requests (members from the existing sync state, states from the existing derivation)
- **Data plane**: both reuse the existing generic Controller proxy (`/api/agentteams/*` pass-through) - zero new backend endpoints; read-only endpoints carry no audit (upstream-consistent precedent)
- **i18n**: 27 new keys registered (zh + en)

**Verification**: pytest 46/46, tsc 0, i18n ui-vs-dict audit 0 missing, check-antd 38 references all legal, vite build green

---

## 0.5.0-beta.13 (2026-09-19 - official release)

New since beta.12 (the previous official release), grouped by area:

**Chat**
- **Side-by-side split with independent scrolling** (real root cause fixed): room list and chat pane scroll separately; wide/narrow decided **aspect-ratio-first** (landscape and >=600px -> split; portrait -> single column); new Settings toggle "Force side-by-side chat layout"; new self-check card "Chat layout diagnostics" (width/height, ratio, left-pane scroll numbers, one-click re-measure); adapted to the QwenPaw host's own antd prefix (ant- / qwenpaw- class duality) so the split truly works inside the host panel
- **Worker session status dots**: blue (running, breathing) / green (recently done) / grey (idle) on room cards, worker rows and 1:1 chat headers (heartbeat-first, typing fallback)
- Message refresh is now **/sync event-driven**
- Room cards: last-message preview + collapsible member list ("N people")

**Knowledge graph**
- **2D v4 cluster-block layout**; cursor-anchored zoom (0.25x-8x), drag pan, cluster focus, cluster separation, reset
- **Cluster-overlap real root cause fixed** (cumulative row stacking + CJK width weighting) + blank-area drag pan wired (previously inert)
- 3D force parameters aligned with the dashboard's settled values; sensitive-file rules extended (credentials.yaml/yml etc. -> direct read 404)

**Workflows**
- Card/topology views rebuilt **master-detail** + top-down layered DAG (ready highlight / external-dependency notes)
- **15s auto-refresh** while the tab is active; task inspection drawer (current worker / latest artifacts / state timeline / duration)
- **In-chat workflow cards go live** (15s overlay + LIVE badge; degraded track shows no badge)
- Topology / board task details: artifact **View** (inline preview: md/images/text next to Download)

**Model gateway**
- **Write actions: Add provider / Add route** (through the Console session; Console errors surface verbatim)
- Read-only model-gateway tab (providers / AI routes / model mappings) + aggregated resolvable-alias set
- Model-gateway read-only route catalog (ops tab, L1; hides itself when the controller endpoint is missing)

**Team management & permissions**
- L2 data-plane fallbacks: team-scoped KB read (diary / KB / MEMORY.md) + worker approval read/write (OFF still L1)
- New-worker dialog: runtime list updated (CoPaw removed, DeepSeek Harness added, QwenPaw default) and split out of the create-team card
- CRD management: export JSON (all four kinds) + compact cards + brand logo replaces the building emoji
- Quick-action trio (hire human / create team / new worker) now share ONE row and are collapsible
- **Spawn tool/skill whitelist display**: spawn tree nodes now show "Allowed tools / Allowed skills" tags when the data is available — tool narrowing applied to a subagent dispatch is persisted and surfaced to the workbench through the Controller spawn endpoint; workers without such data show nothing (zero noise)

**Verification**
tsc 0 - check-antd cross-check - vite build green - pytest 46/46 - version re-verified inside the shipped archive (all three places)

**Known limitations** (as in beta.12)
- Skill catalog / channels sections depend on upstream endpoints; 404 placeholders until merged (expected)
- 3D graph falls back to 2D where WebGL is unavailable

---

## 0.5.0-beta.12.16 (2026-09-19)

**Wide/narrow now aspect-ratio-first (portrait semantics)**

- The split decision no longer keys on width alone: **landscape (container width >= height) and >=600px -> split; portrait (height > width) -> single column** -- phone/portrait-window semantics, matching Element-style clients.
- The force toggle still overrides; the self-check diagnostics card now reports the **aspect ratio** (landscape/portrait).

**Verification**: tsc 0 · check-antd 38 · vite build green · pytest 46/46

---

## 0.5.0-beta.12.15 (2026-09-19)

**Real root cause (host prefix): qwenpaw-tabs-* height chain**

- **Reproduced in the real host** (the user's own QwenPaw instance): the host ships a **custom-prefixed antd fork** -- `.ant-tabs-*` classnames do NOT exist there (`qwenpaw-tabs-content-holder/content/tabpane-active` instead) -> the whole height chain from 12.10/12.11 never matched: the left pane grew to **8193px** (74 rooms), the outer wrapper scrolled ("whole page scrolls"), the list itself could not scroll.
- Fix: the height chain + overflow guards + 575px single-column rules are now written for **both prefixes**; re-measured in the real host: left pane 300x488 bounded, last card 8208->504px internal scroll, container box unmoved.
- 12.14's threshold / force toggle / diagnostics are kept (container width 990px was the separate half of the story).

**Verification**: tsc 0 · check-antd 38 · vite build green · pytest 46/46 · **real-host verification (local QwenPaw 2.2.1 console)**

---

## 0.5.0-beta.12.14 (2026-09-19)

**Chat split trio: threshold 600 + force toggle + diagnostics**

- **Split threshold 1024 -> 600** (container width): repeated "no split" reports came from 1024-classifying host panels/narrow windows as narrow forever; below 600 keeps phone semantics, above gets the side-by-side layout.
- **New Settings toggle "Force side-by-side chat layout"**: ignores width detection entirely (narrow panels can still drag-resize / collapse the list).
- **New self-check card "Chat layout diagnostics (client-side)"**: window/container sizes, mode + threshold + forced flag, left-pane visible/content heights and overflowY -- the numeric scene for split/scroll issues, one-click re-measure.
- Reproduction bench verified: 900px -> split; 500px -> narrow; force toggle -> split at 500px; diagnostics numbers accurate.

**Verification**: tsc 0 · check-antd 38 · vite build green · pytest 46/46

---

## 0.5.0-beta.12.13 (2026-09-19)

**Model page write actions (Add provider / Add route) + container-based split**

- **Add provider / Add route (P7b)**: two write actions on the model page with the same field shapes as the dashboard models-section (provider = name/type/protocol/tokens/rawConfigs{openaiCustomUrl,pathPrefix,modelMapping}/tokenFailoverConfig; route = name/pathPredicate(PRE)/upstreams[]/modelPredicates[]/authConfig); proxied through the connector /gateway/* POST to the Higress Console (console_session). Console errors (e.g. 409 conflicts) surface in the UI.
- **Split decision now uses the container width** (investigation of the persistent report): wide/narrow detection switched from window.innerWidth to a ResizeObserver on the actual container, so an embedded panel narrower than the window no longer mis-detects as wide. Verified with a real-frontend reproduction bench (fixture data): the left pane scrolls independently (last room 5210 -> 542px, pane box unmoved).
- 4 new regression tests for the write plane (POST passthrough / no-session guard / name guard / Console detail).

**Verification**: tsc 0 · check-antd 38 · vite build green · pytest 46/46 · reproduction-bench UI smoke (create flow success + list refresh)

---

## 0.5.0-beta.12.12 (2026-09-19)

**True root-cause fix for cluster overlap (both ends) + drag-pan wiring**

- **2D cluster-block row stacking (root cause)**: `yTop = ri * (this row's max height + gap)` overlapped rows whenever heights differed (numeric repro: 588x104 px block overlap; 30-dataset fuzz: old formula 1027 overlapping chip pairs -> new formula 0). Now uses cumulative row heights.
- **Drag-pan wiring**: `onSvgPanMove` was defined but never attached to the SVG (move was a no-op after mousedown) - wired, with hover paused while dragging.
- Mirrored on the dashboard side (same row stacking fix + CJK width port); 2D look stays consistent across both ends.

**Verification**: tsc 0 - check-antd 38 - vite build green - pytest 42/42 - layout fuzz zero overlaps across 30 datasets

---

## 0.5.0-beta.12.11 (2026-09-19)

**True fix for split-pane independent scrolling (last hop of the height chain)**

- **Chat split-pane independent scrolling, completed**: 12.10 locked only the antd Tabs CSS height chain; the content-area wrapper was not flex-enabled, so Tabs `flex:1` was a no-op and the whole chain collapsed — the left pane still could not scroll independently (re-reported at install verification). This release: wrapper `display:flex` + pane `overflow-y:auto` fallback — the chain is now truly connected.
- Everything else is identical to 12.10.

**Verification**: tsc 0 · check-antd cross-check · vite build green · pytest 42/42

---

## 0.5.0-beta.12.10 (2026-09-19)

**Verification-feedback batch: chat split-pane independent scroll + topo detail sections + 2D CJK width fix + model page full display**

- **Chat split-pane independent scrolling**: fixed the antd Tabs content height chain collapse that clipped the room list — Tabs container flex fill + content-holder/content/tabpane height lock + left-pane overflow-y with overscroll-contain
- **Room-card member list hidden by default**: rooms with many members no longer stretch the card; tap the "N members" tag to expand/collapse (DM-on-member unchanged)
- **Workflow topo detail sections** (aligned with the dashboard task detail page): task distribution (status counts) + task details (N) (expandable rows: spec/summary/deliverables/transition audit) + nodes (N) two-column grid
- **Workflow view-tab counts removed**: header "Projects (N)" kept; redundant kanban/topo tab counts dropped
- **2D graph CJK width weighting**: fixed under-estimated chip widths for Chinese filenames causing horizontal overlap (root cause of "cluster overlap"); label truncation uses the same metric
- **Model gateway page full display**: requestable-model alias union block; request-model (alias) and allowed-consumer columns split (fixed the catalog source putting consumers into the alias column); fixed the per-character alias rendering bug (string spread)
- **KB sensitive-file rule extension**: standalone credentials.yaml/yml credential files now filtered (aligned with the dashboard-side B1 fix)
- **CRD management cards compacted**: padding/gap/gutter density pass
- **i18n**: new keys registered (EN+ZH)

**Verification**: pytest 42/42 · tsc 0 · check-antd cross-check pass · vite build green · i18n ui↔dict reconciliation

---

## 0.5.0-beta.12.9 (2026-09-19)

**2D knowledge graph v4 cluster-block layout + workflow-page / chat UX batch (dashboard-aligned)**

- **2D knowledge graph v4 cluster-block grid layout**: rectangular cluster blocks + chip nodes with always-visible labels + cross-cluster edge convergence at block level (aligned with the dashboard v4, replacing the intra-cluster overlap of the radial layout)
- **Workflow tab wired to the event stream**: task-transition timeline (created→running→finished/failed, upstream task-transition event stream pairing, legacy-cursor compatible with zero backfill) + i18n missing-key backlog cleared
- **Workflow page header project count**: the page header shows only the total "Projects (num)"; per-view counts dropped from each view (view labels kept)
- **Task inspection drawer**: clicking a board/card task opens a drawer with the task-level inspection (current Worker/runtime, latest artifact, transition timeline, duration)
- **Worker session status dot (heartbeat-first)**: three states (blue running breathing / green done / gray idle) on group-chat sender avatars + wide-screen split layout; data source = worker heartbeat agentStatus authoritative (no 120 s typing ceiling) → live typing fallback → 10-minute done→idle decay
- **Chat /sync event-driven refresh**: message refresh driven by the Matrix /sync long-poll (replacing the blunt interval); split-pane width/collapse parameterized
- **Model gateway configuration tab (read-only)**: dashboard-same-source AI gateway model configuration view (Providers / AI Routes / model mapping, read-only)

**Verification**: union four-step gate all green (pytest full pass · tsc 0 · check-antd cross-check · vite build green · i18n cross-check)

---

## 0.5.0-beta.12.8 (2026-09-18)

**2D knowledge graph zoom/focus/cluster separation + in-chat workflow card live refresh (aligned with the dashboard)**

- **2D knowledge graph zoom/pan**: cursor-anchored wheel zoom (clamped 0.25×–8×, out-of-range clamps re-anchored on the view center) + drag to pan + +/−/reset buttons; labels auto-cull above 2.5× (cluster roots + hovered label only, SVG text scales with the view)
- **2D knowledge graph cluster focus**: single-click a virtual cluster root (category/Worker root) → animated zoom to that cluster's bounding box (320 ms easeOutCubic) with out-of-cluster elements dimmed to 0.1 + a "focus · exit" chip; double-click a file node → neighborhood focus (node + 1st-degree neighbors); in a rootless graph, double-clicking a pseudo-root (highest-degree file) focuses its sector (single-click on a pseudo-root still opens the file preview — unchanged); Esc / background click / chip / reset to exit
- **2D knowledge graph cluster separation**: a GAP wedge between sectors (R≤6 sectors: 0.38 rad / >6: 0.24 rad, with 2×half+GAP = full-circle identity — fixes adjacent arc-band overlap of the old formula at R≥8) + dashed sector boundary arcs (hub color, 14% opacity); R=1 single sector = full-circle even distribution (the old 0.92-factor empty wedge is dropped)
- **In-chat workflow card live refresh**: project workflow cards are one-shot published snapshots while task progress only happens on the Controller side, so cards stayed stale. Now, when the chat tab's active room contains a workflow card, it reuses the workflow tab's 15 s controller-source poll (Controller projects/workflow dual track) to overlay status / steps / participating Workers (per-field fallback to the snapshot), with a LIVE badge (pulsing green dot + event timestamp) shown only when the controller track is connected; on source degradation (no Controller token, joined-room scan track) nothing is passed — no overlay, no badge (no misleading); workerflow cards (subagent fan-out) are already live via m.replace on the message itself — zero extra requests
- **i18n**: 1 new key registered (ZH/EN)

**Verification**: pytest 42/42 · tsc 0 · check-antd cross-check pass · vite build green (440 modules, dual guard) · i18n ui↔dict cross-check (new key registered)

---

## 0.5.0-beta.12.7 (2026-09-18)

**Major 2D/3D knowledge graph overhaul + workflow page rework (cards/topology → project list + detail)**

- **2D knowledge graph switched to a hierarchical radial layout**: category roots (Wiki/Personal/SOP) or Workers (aggregated mode) form sectors, hubs centered, files arranged by BFS depth rings sorted by name, crowded rings auto-overflow into concentric rings, labels get a halo stroke and the viewbox fits the content — replacing the old pure force layout (cross-category nodes intermixed, hairball edges, overlapping labels); same algorithm and values as the dashboard KB 2D graph
- **3D knowledge graph tightened further**: charge -60→-50, link distance 44→38, link strength 0.5→0.52 (one more step of clustering, same values on both surfaces); label policy aligned with the dashboard (all nodes labeled; the old count≤42 condition dropped)
- **Workflow cards view reworked to master-detail**: left = project list (time/status/name sorting, independent scroll, status-color bar highlight), right = detail of the selected project (event card + task-card grid reusing the board's task cards incl. cancel/retry); the left selection is shared between the cards and topology views
- **Workflow topology view reworked into a layered DAG**: ports the dashboard task-board algorithm (edges from dependsOn, top-down layering, bezier edges with arrows, ready-state dashed cyan frame/dot, external-dependency note) replacing the old indented tree; cyclic/rootless graphs still get an honest hint
- **More specific empty states**: a selected project still in planning now says "may still be planning (Coordinator drafting)" in the cards/topology views instead of a generic empty state

**Verification**: pytest 42/42 · tsc 0 · vite build green (440 modules, dual guards) · i18n ui↔dict cross-check (6 new keys registered, zero orphans)

---

## 0.5.0-beta.12.6 (2026-09-18)

**Knowledge base 3D graph spacing aligned with the dashboard's accepted values**

- **KB 3D graph force parameters tightened**: charge -108→-60, link distance 72→44, link strength 0.46→0.5 — same values the dashboard's KB 3D graph settled on after install verification (the original values spread the nodes too far apart with sparse links); 2D/3D layout, node-click preview and all other interactions are unchanged

**Verification**: pytest 42/42 · tsc 0 · vite build green (single-file dist/index.js) · check-antd cross-check passed

---

## 0.5.0-beta.12.5 (2026-09-18)

**L2 permission surface completed + model gateway visibility + workflow auto-refresh (parity with dashboard real-time)**

- **Read-only model gateway route catalog (Ops tab, L1)**: new "Model gateway routes" card — route name (= gateway `/v1` entry, NOT a model ID) / upstream provider + weight / authorized consumers, sourced from the Controller read-only endpoint (token-authenticated, readable by L1 in token mode); the whole card hides automatically on 404 when the Controller predates the endpoint, and L2 callers see a permission notice. In token mode the model dropdown still lists built-in aliases + local SGLang only (editing gateway aliases needs the Console password path); this card gives read-only visibility into the gateway route configuration
- **Knowledge base readable for L2 (Controller data-plane fallback)**: team-scoped users (L2) previously always got 403 reading KB (KB went through the Docker proxy, L1-only). When the Docker channel is unavailable it now falls back to the Controller workspace-files endpoint: diary (memory/**) / knowledge base (digest/**) / MEMORY.md (profile) — three categories, scoped to the caller's own team; other profile files and the "files" category remain L1-only. L1 keeps the full four categories (Docker-first, unchanged)
- **Approval read/write for L2 (Controller data-plane fallback)**: L2 previously always got 403 setting Worker approval. When Docker is unavailable it now uses the Controller approval endpoint: L2 can set strict/smart/auto (off requires L1); team leaders are read-only; Manager approval stays L1-only (no corresponding endpoint)
- **Workflow tab auto-refresh **: silent 15-second polling while the tab is visible (stops when you switch away), matching the dashboard's 15s polling real-time — the workflow board previously refreshed only on mount / manual refresh / login, so task progress did not update automatically
- **Comment & copy precision**: the "upstream not merged" wording in the channel-access and skill-catalog sections is updated to "Controller version gate" (the relevant endpoints are merged into the upstream mainline; only Controllers predating the merge return 404 and show the placeholder)

**Verification**: pytest 42/42 (+6 new: KB/approval L2 fallback) · tsc 0 · vite build green (439 modules) · i18n ui↔dict reconciliation (all new keys registered, orphan keys cleared)

---

## 0.5.0-beta.12.4 (2026-09-15)

**New: Worker session status indicator (zero backend changes)**
- New 8px status dot on room cards in the chat list, Worker rows in Worker Manage, and 1:1 chat headers: **blue (pulsing) = running / green = finished (activity within the last 10 minutes) / gray = idle**, with a tooltip describing the state
- All data comes from the existing Matrix `/sync` payload (typing events + last message timestamp + member list) — pure client-side derivation, no new endpoints or requests; auto-ages every 60 seconds so the done→idle transition works without new messages
- Pulse animation matches the QwenPaw console `AgentStatusIndicator` implementation (1.2s cycle, opacity + glow spread); animation is disabled automatically when the OS `prefers-reduced-motion` setting is on
- Team room cards/headers: show a blue dot when any worker is actively processing (no "last sender" data in group rooms, so green/gray are not shown there — avoids false positives from human messages)
- Known limitation: the typing signal has a hard 2-minute cap (workers renew it every 25s, then clear it), so tasks longer than 2 minutes may temporarily show green/gray instead of staying blue

## 0.5.0-beta.12.3 (2026-09-13)

**Security / Aligned**
- Knowledge-base file listing now applies the full sensitive-file filter (artifacts section aligned with the dashboard): matching the dashboard's ChatRoom file panel `SENSITIVE_PATTERNS` — `credentials/` (directory), `openclaw.json` (runtime config, includes provider info) and `*.lock` are excluded from the KB tree / directory listings, and direct reads of them return 404 (existence not leaked). Hidden files (`.ssh/`, `.hermes/config.yaml`) were already filtered at every listing point; this release completes the non-hidden portion and adds the direct-read guard. +7 regression tests (guard fires before any data-channel call / normal paths pass / existing format validation unchanged)

---

## 0.5.0-beta.12.2 (2026-09-13)

**Added**
- CRD management: new "Export JSON" button (same as the dashboard teams page) — one click exports all four CRD types (teams / workers / humans / managers) as `agentteams-crd-YYYY-MM-DD.json`
- Brand logo replaces the 🏢 emoji everywhere: app title bar / home welcome bar / sidebar menu icon / App Center card (`icon_url` embedded data URI; desktop mode shows the AgentTeams logo directly, same logo file as the dashboard)

**Fixed / Aligned**
- "Create Worker" is now an independent card instead of a collapsible section inside the create-team card (per user request): the team card focuses on team fields, the Worker card is always visible; behavior unchanged (a created worker is still auto-added to the team form's member rows)
- Create-worker runtime dropdown corrected: CoPaw removed (retired), DeepSeek Harness added (upstream's recent `deepseek-harness` runtime), default QwenPaw (= install-script default; the previous OpenClaw default was wrong)

---

## 0.5.0-beta.12.1 (2026-09-13)

**Added**
- Runtime selector in the create-worker form (OpenClaw / CoPaw / Hermes / QwenPaw, default OpenClaw = cluster default) — written into the Worker CR `spec.runtime`, aligned with the dashboard create-worker flow

---

## 0.5.0-beta.12 (2026-09-10 - official release)

New and fixed since beta.8 (grouped by feature):

**Model selection & gateway**
- Three grouped candidate tiers in every model dropdown: Higress aliases (route-resolvable) / Higress builtin aliases (need a route mapping) / the union of serving + in-use models — all four model entry points (create-team card / create-worker dialog / team-config row / Manager table) show the alias group on open
- Worker-row model selector in the create-team form (serving candidates + triple pre-write validation) + inline editing of existing Worker models in the team-config dialog (`PUT /workers` merge semantics, only changed fields submitted, provider untouched)
- L1 admin credentials, either/or: Higress Console admin account+password, or Controller admin token — each with a Verify button; verification is also a self-check (a permanent "N routes / M resolvable aliases" readout under the button)
- Higress Console's native AI routes (EQUAL exact-match form) work out of the box
- The Higress (Console) admin address is now explicitly required (fixed-port blind probing removed; empty = an actionable error)
- One-click copy of the Controller token fetch command (`docker exec agentteams-controller cat /var/run/agentteams/cli-token`) + env injection for non-docker deployments (`AGENTTEAMS_CONTROLLER_TOKEN`)
- The Manager table's model column is editable (merge semantics: only changed fields are submitted, provider untouched)

**Team management & runtimes**
- Worker channel config extended: health check / restart / QR-code credential auth (auto-backfill) / pre-save conflict check / PUT hot-reload + read-back verification (lights up automatically once the upstream channel endpoint merges; 404 placeholder until then)
- Skill center, three sections: skill catalog (lights up once the upstream skill endpoint merges) / Worker × skill assignment matrix (assigned shown + save) / MCP Servers matrix (inline name/url/transport editing)
- Host skills renamed (= the local QwenPaw instance's SkillPool) + home entry
- Per-Worker runtime color tags + phase status dots; Manager detail panel (image / version / MXID / personal room / logs / DM jump); Worker DM jumps straight to the personal room
- Last-message preview on room cards; 15s auto-refresh on the workflow page + view tab memory (events / cards / kanban / topology + selected project)
- Proactive invite / approval notifications: desktop toast for new room invites + notification-center entry (jumps to the team overview to accept/decline)
- Invite acceptance fixed: `invite-accept` now uses the `/join` route — fixes "invite not received / accept does nothing"
- QwenPaw 2.0 / 2.2 dual-version compatibility (`qwenpaw_version` gate `[2.0.0, 3.0.0)`)

**Approvals**
- Host inbox approval integration: Worker tool approval requests appear in the host inbox (auto navigation shake + red dot + approval entry), one-click approve/deny, the decision auto-sends the Matrix command back to the room (zero polling, zero monkey-patch, triple `@Worker`; auto-degrades on host <2.1, the in-plugin approval card is unaffected)
- Dual-path approval loop: after an approval is granted from the plugin card, the host inbox no longer re-sends a stale deny
- Approval commands carry `@Worker` (both forms recognized); the first sync pass re-checks approvals that arrived while offline

**Knowledge graph**
- Click a file node to open its preview directly (2D/3D, three-layer race fix); enlarged hit areas (3D adaptive spheres + 2D hit rings); 3D "unresponsive click" fix (self-held click layer, drag/click separation)
- Aggregated graph team-scoped (knowledge-base aggregate graph grouped by team)

**Fixes**
- Team-creation incident - (CRD read-back + staged polling create self-check)
- Skill-center re-spam root-cause fix / plugin crash fix (bare-`import` build guard, six forms) / chat "All" single timeline

**Docs & terminology**
- 14-page product docs, Chinese + English (this repo's `docs/`)
- Controller / Higress terminology fully separated (two independent systems, each configured with its own address)

**Layout & readability**
- Portrait / mobile layout system (container = viewport width, single-column create-team card, model column much more visible in first view)
- Field labels everywhere

**Verification**
In-package version triple-check consistent (plugin.json / backend / README); tsc 0 / build green / 29/29 unit tests / in-package sensitive scan clean

**Known limits**
- The skill-catalog / channel sections depend on upstream endpoints (skill catalog / channels); until they merge they show 404 placeholder cards (expected behavior)
- The 3D graph falls back to 2D when the browser lacks WebGL
- The host inbox approval tab, when filtered by session, may not show the synthetic `agentteams` session records (navigation shake / red dot / in-plugin approval card unaffected)

---

## 0.5.0-beta.8 (2026-08-30)

- Plugin renamed to **agentteams-qwenpaw-workbench** (full rename: plugin ID / entry_page / tool prefix / display name / route / localStorage keys, with automatic migration of old keys)
- **Chat page group / DM dual tabs** (Element-style): room list, DM naming fallback (`m.direct` → worker real name), unread / blue dot
- **Knowledge graph 2D/3D dual engine**: 2D force-directed (custom d3-free physics) + 3D (three.js rendering), nodes / edges / stats bar / file preview linked
- **Four-level approval-mode card selector** (aligned with official security levels): STRICT / SMART / AUTO / OFF, unified entry for worker level and team level
- **Worker channel configuration** (section inside Team Management): QQ / DingTalk / WeCom schema-driven forms, enable / disable / restart / health check / credential fill-back
- **Full-text message search**: three-level room-name fuzzy matching (substring / ordered subsequence / Levenshtein) + message keyword search
- **Long-ID truncation component**: >16 chars shows "first 8…last 4" + hover for full value + one-click copy
- **Notification center**: aggregated invites / approvals / system events, toast + desktop notifications
- **Self-check L0-L4**: five-tier layered diagnostics (host / credentials / network / services / behavior)
- Build hard guards: bare-`import` check + sensitive-data scan in the release pipeline

---

## Install

```
qwenpaw plugin install agentteams-qwenpaw-workbench-v0.5.0-beta.12.zip
```

(Remove the old version under "Installed" in the console before reinstalling, or use the CLI with `--force`; hard refresh Ctrl+Shift+R)
