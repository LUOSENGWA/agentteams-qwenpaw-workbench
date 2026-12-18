// Project ACL / member management pure helpers (no React/host deps).
//
// Backend contract (already implemented in the controller proxy):
//   GET    /api/v1/projects/{id}/acl                 -> ProjectACLDetail
//   POST   /api/v1/projects/{id}/acl                 {principal_type, principal_uid, role | access_mode[, workspace_scope]}
//   PATCH  /api/v1/projects/{id}/acl/{type}/{uid}    {role | access_mode[, workspace_scope]}
//   DELETE /api/v1/projects/{id}/acl/{type}/{uid}
//   POST   /api/v1/projects/{id}/acl/transfer-owner  {principal_type:"human", principal_uid}
//   POST   /api/v1/projects/{id}/acl/leave
//
// The service currently rejects invite_to_room=true (room sync is not
// implemented), so the UI never sends that field. The backend is always the
// permission authority; the helpers below only drive honest UI gating.
//
// All exports are pure so node --test can load this file directly.

/** Direct-member roles, highest privilege first (ACL 16 §2.2). */
export const PROJECT_ACL_ROLES = [
  "owner",
  "admin",
  "reviewer",
  "contributor",
  "reader",
] as const;
export type ProjectAclRole = (typeof PROJECT_ACL_ROLES)[number];

/** Roles assignable through add / role change. Ownership moves only through
 * transfer-owner (owner-only, one owner at a time). */
export const PROJECT_ACL_ASSIGNABLE_ROLES = [
  "admin",
  "reviewer",
  "contributor",
  "reader",
] as const;
export type ProjectAclAssignableRole = (typeof PROJECT_ACL_ASSIGNABLE_ROLES)[number];

/** Team grants carry only access_mode + workspace_scope (never a role). */
export const PROJECT_ACL_ACCESS_MODES = ["rw", "ro"] as const;
export type ProjectAclAccessMode = (typeof PROJECT_ACL_ACCESS_MODES)[number];

export interface ProjectAclMember {
  principal_uid: string;
  role: string;
}

export interface ProjectAclTeamGrant {
  team_uid: string;
  access_mode: string;
  workspace_scope?: string;
}

export interface ProjectAclDetail {
  project_uid: string;
  owner_type: string;
  owner_id: string;
  owner_team_id: string;
  acl_version: number;
  members: ProjectAclMember[];
  teams: ProjectAclTeamGrant[];
}

export interface ProjectAclCaller {
  /** True only for an L1/admin Controller caller (Matrix L1 or admin token). */
  isAdmin: boolean;
  /** Identifiers that may appear in a direct member row for the signed-in
   * account (Human CR name, Matrix user id, …). */
  principalCandidates: readonly string[];
}

export interface ProjectAclCapabilities {
  /** Canonical role of the signed-in account's direct member row ("" = none). */
  callerRole: string;
  isOwner: boolean;
  isAdmin: boolean;
  /** Add members/teams, change roles/access modes, remove grants. */
  canManage: boolean;
  /** Owner or L1 admin may change/remove existing admin rows; a direct project
   * admin may not (service guard `cannot_manage_peer_admin`). */
  canManageAdmins: boolean;
  /** Transfer ownership is owner-only (service rejects admin/system callers). */
  canTransferOwner: boolean;
  /** Non-owner direct members may leave; an owner must transfer first. */
  canLeave: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Mirror the service's role vocabulary (incl. legacy aliases). Unknown
 * non-empty roles are preserved lower-cased so the UI never hides stored data. */
export function normalizeProjectAclRole(raw: unknown): string {
  const role = asString(raw).toLowerCase();
  switch (role) {
    case "owner":
    case "admin":
    case "reviewer":
      return role;
    case "contributor":
    case "member":
    case "write":
      return "contributor";
    case "reader":
    case "viewer":
    case "read":
      return "reader";
    default:
      return role;
  }
}

/** Mirror the service's access-mode aliases. Unknown values are preserved. */
export function normalizeProjectAclAccessMode(raw: unknown): string {
  const mode = asString(raw).toLowerCase();
  if (mode === "rw" || mode === "write") return "rw";
  if (mode === "ro" || mode === "read") return "ro";
  return mode;
}

function roleRank(role: string): number {
  const index = (PROJECT_ACL_ROLES as readonly string[]).indexOf(role);
  return index < 0 ? PROJECT_ACL_ROLES.length : index;
}

/** Defensive mapping of GET/POST/PATCH/DELETE ACL responses. Missing optional
 * fields are left empty rather than invented; members/teams are sorted by
 * role/uid for stable rendering. */
export function normalizeProjectAcl(
  raw: unknown,
  fallbackProjectId = "",
): ProjectAclDetail {
  const object = asRecord(raw);

  const membersByUid = new Map<string, ProjectAclMember>();
  const rawMembers = Array.isArray(object.members) ? object.members : [];
  for (const item of rawMembers) {
    const row = asRecord(item);
    const principalUid = asString(row.principal_uid);
    const role = normalizeProjectAclRole(row.role);
    if (!principalUid || !role || membersByUid.has(principalUid)) continue;
    membersByUid.set(principalUid, { principal_uid: principalUid, role });
  }
  const members = [...membersByUid.values()].sort((a, b) => {
    const delta = roleRank(a.role) - roleRank(b.role);
    if (delta !== 0) return delta;
    return a.principal_uid < b.principal_uid
      ? -1
      : a.principal_uid > b.principal_uid
        ? 1
        : 0;
  });

  const teamsByUid = new Map<string, ProjectAclTeamGrant>();
  const rawTeams = Array.isArray(object.teams) ? object.teams : [];
  for (const item of rawTeams) {
    const row = asRecord(item);
    const teamUid = asString(row.team_uid);
    if (!teamUid || teamsByUid.has(teamUid)) continue;
    const grant: ProjectAclTeamGrant = {
      team_uid: teamUid,
      access_mode: normalizeProjectAclAccessMode(row.access_mode),
    };
    const scope = asString(row.workspace_scope);
    if (scope) grant.workspace_scope = scope;
    teamsByUid.set(teamUid, grant);
  }
  const teams = [...teamsByUid.values()].sort((a, b) =>
    a.team_uid < b.team_uid ? -1 : a.team_uid > b.team_uid ? 1 : 0,
  );

  const version =
    typeof object.acl_version === "number" && Number.isFinite(object.acl_version)
      ? object.acl_version
      : 0;

  return {
    project_uid: asString(object.project_uid) || fallbackProjectId,
    owner_type: asString(object.owner_type),
    owner_id: asString(object.owner_id),
    owner_team_id: asString(object.owner_team_id),
    acl_version: version,
    members,
    teams,
  };
}

/** The direct member row carrying role=owner (ACL authority). */
export function projectAclOwnerMember(
  acl: ProjectAclDetail | null | undefined,
): ProjectAclMember | null {
  return acl?.members.find((member) => member.role === "owner") ?? null;
}

/** Owner principal id: the owner member row first, then the legacy owner_id
 * fallback the service still returns for pre-backfill projects. */
export function projectAclOwnerId(
  acl: ProjectAclDetail | null | undefined,
): string {
  return projectAclOwnerMember(acl)?.principal_uid || asString(acl?.owner_id);
}

/** De-duplicated trimmed non-empty strings. */
export function uniquePrincipals(values: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const principal = asString(value);
    if (!principal || seen.has(principal)) continue;
    seen.add(principal);
    out.push(principal);
  }
  return out;
}

/** Candidate principal ids for the signed-in account. The controller claims
 * actor ids by username/MXID, while older ACL rows may carry a human uid, so
 * include the controller-auth name, a self-matching Human CR name and the
 * Matrix user id. UI gating only; the service remains authoritative. */
export function projectAclPrincipalCandidates(input: {
  controllerAuthName?: string;
  matrixUserId?: string;
  humans?: readonly { name?: string; matrixUserID?: string }[];
}): string[] {
  const matrixUserId = asString(input.matrixUserId);
  const values: unknown[] = [input.controllerAuthName];
  for (const human of input.humans ?? []) {
    const humanMatrix = asString(human.matrixUserID);
    if (matrixUserId && humanMatrix && humanMatrix === matrixUserId) {
      values.push(human.name);
    }
  }
  values.push(matrixUserId);
  return uniquePrincipals(values);
}

/** Derive UI controls from the signed-in identity and the loaded ACL. */
export function projectAclCapabilities(
  acl: ProjectAclDetail | null | undefined,
  caller: ProjectAclCaller,
): ProjectAclCapabilities {
  const candidates = uniquePrincipals(caller.principalCandidates);
  const direct = acl?.members.find((member) =>
    candidates.includes(member.principal_uid),
  );
  const role = normalizeProjectAclRole(direct?.role);
  const isOwner = role === "owner";
  const isAdmin = caller.isAdmin === true;
  return {
    callerRole: role,
    isOwner,
    isAdmin,
    canManage: isAdmin || isOwner || role === "admin",
    canManageAdmins: isAdmin || isOwner,
    canTransferOwner: isOwner,
    canLeave: role !== "" && role !== "owner",
  };
}

/** Whether a member row may be edited/removed by the signed-in caller. Owners
 * are never edited in place (ownership moves via transfer-owner); a direct
 * project admin cannot touch peer admins. */
export function projectAclCanEditMemberRole(
  role: string,
  capabilities: ProjectAclCapabilities,
): boolean {
  const canonical = normalizeProjectAclRole(role);
  if (!capabilities.canManage || canonical === "owner") return false;
  if (canonical === "admin" && !capabilities.canManageAdmins) return false;
  return canonical !== "";
}

/** Roles offered in the add-human form. Ownership normally moves only through
 * transfer-owner, but an L1 admin may establish the first owner of an
 * ownerless (pre-backfill) project via the invite endpoint; the service still
 * validates that the principal is human and that at most one owner exists. */
export function projectAclInviteRoles(
  acl: ProjectAclDetail | null | undefined,
  capabilities: ProjectAclCapabilities,
): string[] {
  const roles: string[] = [...PROJECT_ACL_ASSIGNABLE_ROLES];
  if (capabilities.isAdmin && !projectAclOwnerMember(acl)) {
    roles.push("owner");
  }
  return roles;
}

/** Whether the signed-in account is the row itself (compare all candidates). */
export function projectAclIsSelf(
  principalUid: string,
  principalCandidates: readonly string[],
): boolean {
  const uid = asString(principalUid);
  if (!uid) return false;
  return uniquePrincipals(principalCandidates).includes(uid);
}

/** Request-body builders (shared by the API layer and tests). */
export function buildProjectAclHumanInviteBody(
  principalUid: string,
  role: string,
): Record<string, unknown> {
  return {
    principal_type: "human",
    principal_uid: asString(principalUid),
    role,
  };
}

export function buildProjectAclTeamInviteBody(
  teamUid: string,
  accessMode: ProjectAclAccessMode,
  workspaceScope?: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    principal_type: "team",
    principal_uid: asString(teamUid),
    access_mode: accessMode,
  };
  const scope = asString(workspaceScope);
  if (scope) body.workspace_scope = scope;
  return body;
}

export function buildProjectAclHumanPatchBody(
  role: string,
): Record<string, unknown> {
  return { role };
}

export function buildProjectAclTeamPatchBody(
  accessMode: ProjectAclAccessMode,
  workspaceScope?: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = { access_mode: accessMode };
  const scope = asString(workspaceScope);
  if (scope) body.workspace_scope = scope;
  return body;
}

export function buildProjectAclTransferOwnerBody(
  principalUid: string,
): Record<string, unknown> {
  return { principal_type: "human", principal_uid: asString(principalUid) };
}

/** Controller-proxy path (no `/api/v1` prefix; the API layer adds it). */
export function projectAclPath(projectId: string, suffix = ""): string {
  return `/projects/${encodeURIComponent(projectId)}/acl${suffix}`;
}

export function projectAclPrincipalPath(
  projectId: string,
  principalType: "human" | "team",
  principalUid: string,
): string {
  return projectAclPath(
    projectId,
    `/${encodeURIComponent(principalType)}/${encodeURIComponent(principalUid)}`,
  );
}

export type ProjectAclErrorKind =
  | "forbidden"
  | "not_found"
  | "conflict"
  | "stale"
  | "invalid"
  | "server"
  | "network"
  | "unknown";

/** Classify an ACL request failure so the UI can give honest guidance. */
export function projectAclErrorKind(status: number | null): ProjectAclErrorKind {
  if (status === null) return "network";
  if (status === 401 || status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 412) return "stale";
  if (status === 400 || status === 422) return "invalid";
  if (status >= 500) return "server";
  return "unknown";
}
