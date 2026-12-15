// Project ACL / member management API (controller proxy
// /api/v1/projects/{id}/acl). Request bodies and paths come from the pure
// helpers in lib/projectAcl; the service remains the permission authority.
//
// invite_to_room is deliberately never sent: the service rejects true until
// room-membership sync exists, and direct-human room invitations are handled
// controller-side.

import { controllerRequest, httpErrorStatus } from "../shared";
import {
  buildProjectAclHumanInviteBody,
  buildProjectAclHumanPatchBody,
  buildProjectAclTeamInviteBody,
  buildProjectAclTeamPatchBody,
  buildProjectAclTransferOwnerBody,
  normalizeProjectAcl,
  projectAclPath,
  projectAclPrincipalPath,
  type ProjectAclAccessMode,
  type ProjectAclDetail,
} from "../../lib/projectAcl";

function aclIfMatch(etag?: string): Record<string, string> | undefined {
  const value = etag?.trim();
  return value ? { "If-Match": value } : undefined;
}

/** GET project ACL. 404 returns null so the UI can distinguish "endpoint not
 * available / project not visible" from transport/auth errors; any other
 * failure is rethrown with its original HTTP detail. */
export async function fetchProjectAcl(
  projectId: string,
): Promise<ProjectAclDetail | null> {
  try {
    const raw = await controllerRequest("GET", projectAclPath(projectId));
    return normalizeProjectAcl(raw, projectId);
  } catch (error) {
    if (httpErrorStatus(error) === 404) return null;
    throw error;
  }
}

/** POST /acl human grant (add or update the direct role). */
export async function inviteProjectAclHuman(
  projectId: string,
  principalUid: string,
  role: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "POST",
    projectAclPath(projectId),
    buildProjectAclHumanInviteBody(principalUid, role),
    aclIfMatch(etag),
  );
}

/** POST /acl team grant (access_mode + optional workspace_scope; no role). */
export async function inviteProjectAclTeam(
  projectId: string,
  teamUid: string,
  accessMode: ProjectAclAccessMode,
  workspaceScope?: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "POST",
    projectAclPath(projectId),
    buildProjectAclTeamInviteBody(teamUid, accessMode, workspaceScope),
    aclIfMatch(etag),
  );
}

/** PATCH /acl/human/{uid} direct role change. */
export async function updateProjectAclHumanRole(
  projectId: string,
  principalUid: string,
  role: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "PATCH",
    projectAclPrincipalPath(projectId, "human", principalUid),
    buildProjectAclHumanPatchBody(role),
    aclIfMatch(etag),
  );
}

/** PATCH /acl/team/{uid} access-mode change (workspace_scope optional). */
export async function updateProjectAclTeamAccess(
  projectId: string,
  teamUid: string,
  accessMode: ProjectAclAccessMode,
  workspaceScope?: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "PATCH",
    projectAclPrincipalPath(projectId, "team", teamUid),
    buildProjectAclTeamPatchBody(accessMode, workspaceScope),
    aclIfMatch(etag),
  );
}

/** DELETE /acl/{type}/{uid} member or team grant removal. */
export async function removeProjectAclPrincipal(
  projectId: string,
  principalType: "human" | "team",
  principalUid: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "DELETE",
    projectAclPrincipalPath(projectId, principalType, principalUid),
    undefined,
    aclIfMatch(etag),
  );
}

/** POST /acl/transfer-owner (owner-only; new owner must be an existing direct
 * human member). */
export async function transferProjectAclOwner(
  projectId: string,
  principalUid: string,
  etag?: string,
): Promise<void> {
  await controllerRequest(
    "POST",
    projectAclPath(projectId, "/transfer-owner"),
    buildProjectAclTransferOwnerBody(principalUid),
    aclIfMatch(etag),
  );
}

/** POST /acl/leave (owner must transfer first; service enforces). */
export async function leaveProjectAcl(projectId: string, etag?: string): Promise<void> {
  await controllerRequest(
    "POST",
    projectAclPath(projectId, "/leave"),
    undefined,
    aclIfMatch(etag),
  );
}
