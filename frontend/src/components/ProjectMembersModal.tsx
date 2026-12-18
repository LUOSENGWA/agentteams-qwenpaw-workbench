// ProjectMembersModal.tsx — project ACL / member management (项目成员).
//
// Data: controller proxy GET /api/v1/projects/{id}/acl. Mutations use the
// dedicated POST/PATCH/DELETE/transfer-owner/leave endpoints through
// api/domains/projectAcl. The service is always the permission authority; this
// component only hides controls the signed-in identity cannot plausibly use
// (L1 admin or a direct project owner/admin) and surfaces backend errors.
//
// Human picker: the people list (admin /humans) is L1-only, so the field is an
// AutoComplete with principal free text as the fallback for L2 owners. Team
// grants carry only access_mode + workspace_scope (never a role). The UI never
// sends invite_to_room (the service rejects true; direct-human room invites are
// controller-side).

import type * as ReactNS from "react";

import {
  fetchProjectAcl,
  inviteProjectAclHuman,
  inviteProjectAclTeam,
  leaveProjectAcl,
  removeProjectAclPrincipal,
  transferProjectAclOwner,
  updateProjectAclHumanRole,
  updateProjectAclTeamAccess,
} from "../api/domains/projectAcl";
import { httpErrorDetail, httpErrorStatus } from "../api/shared";
import {
  PROJECT_ACL_ACCESS_MODES,
  PROJECT_ACL_ASSIGNABLE_ROLES,
  normalizeProjectAclAccessMode,
  normalizeProjectAclRole,
  projectAclCanEditMemberRole,
  projectAclCapabilities,
  projectAclErrorKind,
  projectAclInviteRoles,
  projectAclIsSelf,
  projectAclOwnerId,
  projectAclOwnerMember,
  type ProjectAclAccessMode,
  type ProjectAclDetail,
  type ProjectAclMember,
} from "../lib/projectAcl";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export interface ProjectMemberOption {
  name: string;
  displayName?: string;
}

/** Page-supplied identity/candidate context (all optional data is honest:
 * empty lists fall back to free-text principal/team input). */
export interface ProjectMembershipContext {
  isAdmin: boolean;
  principalCandidates: string[];
  humans: ProjectMemberOption[];
  teams: ProjectMemberOption[];
}

export interface ProjectMembersModalProps extends ProjectMembershipContext {
  open: boolean;
  projectId: string;
  projectTitle?: string;
  onClose: () => void;
  /** After /leave the project disappears from the caller's list. */
  onProjectLeft?: () => void;
  /** Optional seeded ACL (SSR/tests); production always fetches. */
  initialAcl?: ProjectAclDetail | null;
}

type MembersState =
  | { status: "loading" }
  | { status: "ok"; acl: ProjectAclDetail }
  | { status: "unavailable" }
  | { status: "error"; message: string };

type TFn = (text: string, vars?: Record<string, string | number>) => string;

/** Map a failed ACL request to honest, localized copy. Backend detail is kept
 * verbatim so 403/404/409 messages are never invented or swallowed. */
function aclErrorText(error: unknown, tr: TFn): string {
  const status = httpErrorStatus(error);
  const detail = httpErrorDetail(error);
  const suffix = detail ? `：${detail}` : "";
  switch (projectAclErrorKind(status)) {
    case "forbidden":
      return tr("权限不足（403）") + suffix;
    case "not_found":
      return tr("项目或成员不存在（404）") + suffix;
    case "conflict":
      return tr("操作冲突（409）") + suffix;
    case "stale":
      return tr("项目成员已被其他人修改（412），请刷新后重试") + suffix;
    case "invalid":
      return tr("请求无效") + suffix;
    case "server":
      return tr("服务端错误") + suffix;
    case "network":
      return tr("网络请求失败") + suffix;
    default:
      return tr("操作失败") + suffix;
  }
}

export function ProjectMembersModal(props: ProjectMembersModalProps) {
  const {
    open,
    projectId,
    projectTitle,
    onClose,
    onProjectLeft,
    isAdmin,
    principalCandidates,
    humans,
    teams,
    initialAcl,
  } = props;
  const tr = useT();
  const t = useThemeColors();

  const [state, setState] = React.useState<MembersState>(() => {
    if (initialAcl === undefined) return { status: "loading" };
    if (initialAcl === null) return { status: "unavailable" };
    return { status: "ok", acl: initialAcl };
  });
  const [refreshing, setRefreshing] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [humanInput, setHumanInput] = React.useState("");
  const [humanRole, setHumanRole] = React.useState<string>("reader");
  const [teamInput, setTeamInput] = React.useState("");
  const [teamMode, setTeamMode] = React.useState<ProjectAclAccessMode>("ro");
  const loadSeq = React.useRef(0);

  const loadAcl = React.useCallback(
    async (silent = false) => {
      if (!projectId) return;
      const seq = ++loadSeq.current;
      if (!silent) setState({ status: "loading" });
      else setRefreshing(true);
      try {
        const acl = await fetchProjectAcl(projectId);
        if (seq !== loadSeq.current) return;
        setState(acl ? { status: "ok", acl } : { status: "unavailable" });
      } catch (error) {
        if (seq !== loadSeq.current) return;
        setState({ status: "error", message: aclErrorText(error, tr) });
      } finally {
        if (seq === loadSeq.current) setRefreshing(false);
      }
    },
    [projectId, tr],
  );

  // Load when opened / project changes. Seeded ACL (SSR/tests) skips network.
  React.useEffect(() => {
    if (!open) return;
    if (initialAcl !== undefined) return;
    if (!projectId) {
      setState({ status: "unavailable" });
      return;
    }
    void loadAcl(false);
    return () => {
      loadSeq.current += 1;
    };
  }, [open, projectId, initialAcl, loadAcl]);

  const runAction = React.useCallback(
    async (
      key: string,
      action: () => Promise<void>,
      successText: string,
    ): Promise<boolean> => {
      if (busy !== null) return false;
      setBusy(key);
      try {
        await action();
        antd.message.success(successText);
        await loadAcl(true);
        return true;
      } catch (error) {
        if (httpErrorStatus(error) === 412) {
          antd.message.warning(tr("项目成员已被其他人修改，已刷新，请重试"));
          await loadAcl(true);
        } else {
          antd.message.error(aclErrorText(error, tr));
        }
        return false;
      } finally {
        setBusy(null);
      }
    },
    [busy, loadAcl, tr],
  );

  const confirmDestructive = (
    title: string,
    content: string,
    okText: string,
    action: () => Promise<boolean>,
  ) => {
    antd.Modal.confirm({
      title,
      content,
      okText,
      cancelText: tr("取消"),
      okButtonProps: { danger: true },
      onOk: () => action(),
    });
  };

  const roleLabel = (role: string): string => {
    switch (normalizeProjectAclRole(role)) {
      case "owner":
        return tr("所有者");
      case "admin":
        return tr("管理员");
      case "reviewer":
        return tr("审核者");
      case "contributor":
        return tr("贡献者");
      case "reader":
        return tr("读者");
      default:
        return role || "—";
    }
  };

  const accessModeLabel = (mode: string): string => {
    const normalized = normalizeProjectAclAccessMode(mode);
    if (normalized === "rw") return tr("读写");
    if (normalized === "ro") return tr("只读");
    return mode || "—";
  };

  const isAssignableRole = (role: string): boolean =>
    (PROJECT_ACL_ASSIGNABLE_ROLES as readonly string[]).includes(role);

  const roleOptions = PROJECT_ACL_ASSIGNABLE_ROLES.map((role) => ({
    value: role,
    label: roleLabel(role),
  }));
  const modeOptions = PROJECT_ACL_ACCESS_MODES.map((mode) => ({
    value: mode,
    label: accessModeLabel(mode),
  }));
  const humanOptions = humans.map((human) => ({
    value: human.name,
    label: human.displayName
      ? `${human.name} · ${human.displayName}`
      : human.name,
  }));
  const teamOptions = teams.map((team) => ({
    value: team.name,
    label: team.displayName ? `${team.name} · ${team.displayName}` : team.name,
  }));

  const acl = state.status === "ok" ? state.acl : null;
  const aclEtag = acl ? `acl-${acl.acl_version}` : undefined;
  const caps = projectAclCapabilities(acl, { isAdmin, principalCandidates });
  const ownerMember = projectAclOwnerMember(acl);
  const ownerId = projectAclOwnerId(acl);
  const inviteRoles = projectAclInviteRoles(acl, caps);
  const effectiveHumanRole = inviteRoles.includes(humanRole)
    ? humanRole
    : "reader";
  const inviteRoleOptions = inviteRoles.map((role) => ({
    value: role,
    label: roleLabel(role),
  }));

  const addHuman = () => {
    const principal = humanInput.trim();
    if (!principal) {
      antd.message.error(tr("请输入 principal"));
      return;
    }
    void runAction(
      "add-human",
      () => inviteProjectAclHuman(projectId, principal, effectiveHumanRole, aclEtag),
      tr("已添加成员"),
    ).then((ok) => {
      if (!ok) return;
      setHumanInput("");
      if (effectiveHumanRole === "owner") setHumanRole("reader");
    });
  };

  const addTeam = () => {
    const teamUid = teamInput.trim();
    if (!teamUid) {
      antd.message.error(tr("请输入团队名或 team_uid"));
      return;
    }
    void runAction(
      "add-team",
      () => inviteProjectAclTeam(projectId, teamUid, teamMode, undefined, aclEtag),
      tr("已添加团队授权"),
    ).then((ok) => {
      if (ok) setTeamInput("");
    });
  };

  const changeHumanRole = (principalUid: string, role: string) => {
    if (!isAssignableRole(role)) return;
    void runAction(
      `role:${principalUid}`,
      () => updateProjectAclHumanRole(projectId, principalUid, role, aclEtag),
      tr("已更新成员角色"),
    );
  };

  const changeTeamMode = (teamUid: string, mode: string) => {
    if (mode !== "rw" && mode !== "ro") return;
    void runAction(
      `mode:${teamUid}`,
      () => updateProjectAclTeamAccess(projectId, teamUid, mode, undefined, aclEtag),
      tr("已更新团队权限"),
    );
  };

  const removeMember = (principalUid: string) => {
    confirmDestructive(
      tr("移除项目成员？"),
      tr("将移除「{name}」的项目直接成员身份；团队授权仍可能赋予其访问权限。", {
        name: principalUid,
      }),
      tr("移除"),
      () =>
        runAction(
          `remove-human:${principalUid}`,
          () => removeProjectAclPrincipal(projectId, "human", principalUid, aclEtag),
          tr("已移除成员"),
        ),
    );
  };

  const removeTeam = (teamUid: string, mode: string) => {
    confirmDestructive(
      tr("移除团队授权？"),
      tr("将移除团队「{team}」的项目授权（{mode}）。", {
        team: teamUid,
        mode: accessModeLabel(mode),
      }),
      tr("移除"),
      () =>
        runAction(
          `remove-team:${teamUid}`,
          () => removeProjectAclPrincipal(projectId, "team", teamUid, aclEtag),
          tr("已移除团队授权"),
        ),
    );
  };

  const transferOwner = (principalUid: string) => {
    confirmDestructive(
      tr("转让项目所有权？"),
      tr("将把项目所有权转让给「{name}」；转让后你将成为项目管理员。此操作不可撤销。", {
        name: principalUid,
      }),
      tr("转让"),
      () =>
        runAction(
          `transfer:${principalUid}`,
          () => transferProjectAclOwner(projectId, principalUid, aclEtag),
          tr("已转让项目所有权"),
        ),
    );
  };

  const leaveProject = () => {
    confirmDestructive(
      tr("退出项目？"),
      tr("退出后将失去当前项目的直接成员权限；团队授权需要管理员移除。"),
      tr("退出"),
      async () => {
        if (busy !== null) return false;
        setBusy("leave");
        try {
          await leaveProjectAcl(projectId, aclEtag);
          antd.message.success(tr("已退出项目"));
          onProjectLeft?.();
          onClose();
          return true;
        } catch (error) {
          if (httpErrorStatus(error) === 412) {
            antd.message.warning(tr("项目成员已被其他人修改，已刷新，请重试"));
            await loadAcl(true);
          } else {
            antd.message.error(aclErrorText(error, tr));
          }
          return false;
        } finally {
          setBusy(null);
        }
      },
    );
  };

  const memberRow = (member: ProjectAclMember) => {
    const self = projectAclIsSelf(member.principal_uid, principalCandidates);
    const editable = projectAclCanEditMemberRole(member.role, caps);
    const roleIsAssignable = isAssignableRole(member.role);
    const isOwner = normalizeProjectAclRole(member.role) === "owner";
    const canTransfer = caps.canTransferOwner && !isOwner;
    // Self-removal is offered through "leave" instead of the member row.
    const canRemove = editable && !(self && caps.canLeave);
    return (
      <div
        key={member.principal_uid}
        data-member={member.principal_uid}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 10px",
          borderBottom: `1px solid ${t.border}`,
          minWidth: 0,
        }}
      >
        <div
          title={member.principal_uid}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 12.5,
            color: t.text,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {member.principal_uid}
        </div>
        {editable && roleIsAssignable ? (
          <antd.Select
            size="small"
            value={member.role}
            options={roleOptions}
            disabled={busy !== null}
            loading={busy === `role:${member.principal_uid}`}
            onChange={(value: string) =>
              changeHumanRole(member.principal_uid, value)
            }
            style={{ width: 132, flexShrink: 0 }}
          />
        ) : (
          <antd.Tag style={{ marginRight: 0, flexShrink: 0 }}>
            {roleLabel(member.role)}
          </antd.Tag>
        )}
        {canTransfer ? (
          <antd.Button
            type="link"
            size="small"
            disabled={busy !== null}
            onClick={() => transferOwner(member.principal_uid)}
          >
            {tr("转让所有权")}
          </antd.Button>
        ) : null}
        {canRemove ? (
          <antd.Button
            type="link"
            size="small"
            danger
            disabled={busy !== null}
            loading={busy === `remove-human:${member.principal_uid}`}
            onClick={() => removeMember(member.principal_uid)}
          >
            {tr("移除")}
          </antd.Button>
        ) : null}
      </div>
    );
  };

  return (
    <antd.Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnClose
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>{tr("项目成员")}</span>
          {projectTitle ? (
            <span
              style={{
                fontSize: 12,
                fontWeight: 400,
                color: t.textSecondary,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {projectTitle}
            </span>
          ) : null}
        </div>
      }
    >
      <div
        data-project-members="1"
        style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}
      >
        {state.status === "loading" ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "18px 0",
              color: t.textSecondary,
            }}
          >
            <antd.Spin size="small" />
            <span>{tr("正在加载项目成员…")}</span>
          </div>
        ) : null}

        {state.status === "unavailable" ? (
          <antd.Alert
            type="warning"
            showIcon
            message={tr("项目成员接口不可用")}
            description={tr(
              "当前 Controller 未提供项目 ACL 接口，或该项目对当前账号不可见（404）。",
            )}
          />
        ) : null}

        {state.status === "error" ? (
          <antd.Alert
            type="error"
            showIcon
            message={tr("加载项目成员失败")}
            description={state.message}
            action={
              <antd.Button size="small" onClick={() => void loadAcl(false)}>
                {tr("重试")}
              </antd.Button>
            }
          />
        ) : null}

        {state.status === "ok" ? (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "8px 10px",
                border: `1px solid ${t.border}`,
                borderRadius: 8,
                background: t.cardBg,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: t.textSecondary }}>
                  {tr("项目所有者")}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexWrap: "wrap",
                    marginTop: 2,
                  }}
                >
                  {ownerId ? (
                    <antd.Tag color="gold" style={{ marginRight: 0 }}>
                      {tr("所有者")}
                    </antd.Tag>
                  ) : null}
                  <span
                    style={{
                      fontSize: 13,
                      color: t.text,
                      wordBreak: "break-all",
                    }}
                  >
                    {ownerId || tr("该项目尚未设置所有者。")}
                  </span>
                  {state.acl.owner_team_id ? (
                    <span style={{ fontSize: 11, color: t.textSecondary }}>
                      {tr("所有者团队：{team}", {
                        team: state.acl.owner_team_id,
                      })}
                    </span>
                  ) : null}
                </div>
                {ownerId && !ownerMember ? (
                  <div
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      marginTop: 2,
                    }}
                  >
                    {tr("所有者仅存在于历史字段，尚无直接成员行。")}
                  </div>
                ) : null}
              </div>
              <antd.Button
                size="small"
                loading={refreshing}
                onClick={() => void loadAcl(true)}
              >
                {tr("刷新")}
              </antd.Button>
            </div>

            {!caps.canManage ? (
              <antd.Alert
                type="info"
                showIcon
                message={tr("当前仅可查看项目成员")}
                description={tr(
                  "只有项目所有者/管理员或 L1 管理员可以修改成员；实际权限由后端校验。",
                )}
              />
            ) : null}

            {caps.canManage ? (
              <div
                style={{
                  border: `1px solid ${t.border}`,
                  borderRadius: 8,
                  padding: 10,
                }}
              >
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: t.text,
                    marginBottom: 6,
                  }}
                >
                  {tr("添加授权")}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                    alignItems: "center",
                  }}
                >
                  <antd.AutoComplete
                    size="small"
                    value={humanInput}
                    onChange={(value: string) => setHumanInput(value)}
                    options={humanOptions}
                    placeholder={tr("principal 用户名或 human_uid")}
                    disabled={busy !== null}
                    allowClear
                    style={{ flex: "1 1 220px", minWidth: 180 }}
                  />
                  <antd.Select
                    size="small"
                    value={effectiveHumanRole}
                    options={inviteRoleOptions}
                    disabled={busy !== null}
                    onChange={(value: string) => {
                      if (inviteRoles.includes(value)) setHumanRole(value);
                    }}
                    style={{ width: 132 }}
                  />
                  <antd.Button
                    size="small"
                    type="primary"
                    loading={busy === "add-human"}
                    disabled={busy !== null || !humanInput.trim()}
                    onClick={addHuman}
                  >
                    {tr("添加")}
                  </antd.Button>
                </div>
                {humans.length === 0 ? (
                  <div
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      marginTop: 4,
                    }}
                  >
                    {tr(
                      "人员列表不可用（通常需要 L1 管理员权限）；可直接输入 principal 用户名或 human_uid。",
                    )}
                  </div>
                ) : null}
                {caps.isAdmin && !ownerMember && !ownerId ? (
                  <div
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      marginTop: 4,
                    }}
                  >
                    {tr(
                      "该项目尚无所有者；L1 管理员可添加一名人类成员并选择「所有者」补齐，之后由所有者转让。",
                    )}
                  </div>
                ) : null}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                    alignItems: "center",
                    marginTop: 8,
                  }}
                >
                  <antd.AutoComplete
                    size="small"
                    value={teamInput}
                    onChange={(value: string) => setTeamInput(value)}
                    options={teamOptions}
                    placeholder={tr("团队（名称或 team_uid）")}
                    disabled={busy !== null}
                    allowClear
                    style={{ flex: "1 1 220px", minWidth: 180 }}
                  />
                  <antd.Select
                    size="small"
                    value={teamMode}
                    options={modeOptions}
                    disabled={busy !== null}
                    onChange={(value: string) => {
                      if (value === "rw" || value === "ro") setTeamMode(value);
                    }}
                    style={{ width: 132 }}
                  />
                  <antd.Button
                    size="small"
                    type="primary"
                    loading={busy === "add-team"}
                    disabled={busy !== null || !teamInput.trim()}
                    onClick={addTeam}
                  >
                    {tr("添加")}
                  </antd.Button>
                </div>
                {teams.length === 0 ? (
                  <div
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      marginTop: 4,
                    }}
                  >
                    {tr("团队列表不可用；可直接输入团队名或 team_uid。")}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: t.text,
                  marginBottom: 6,
                }}
              >
                {tr("直接成员（{n}）", { n: state.acl.members.length })}
              </div>
              <div
                data-project-members-list="human"
                style={{
                  border: `1px solid ${t.border}`,
                  borderRadius: 8,
                  overflow: "hidden",
                }}
              >
                {state.acl.members.length === 0 ? (
                  <antd.Empty
                    image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
                    description={tr("尚无直接成员")}
                    style={{ margin: "12px 0" }}
                  />
                ) : (
                  state.acl.members.map(memberRow)
                )}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: t.text,
                  marginBottom: 6,
                }}
              >
                {tr("团队授权（{n}）", { n: state.acl.teams.length })}
              </div>
              <div
                data-project-members-list="team"
                style={{
                  border: `1px solid ${t.border}`,
                  borderRadius: 8,
                  overflow: "hidden",
                }}
              >
                {state.acl.teams.length === 0 ? (
                  <antd.Empty
                    image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
                    description={tr("尚无团队授权")}
                    style={{ margin: "12px 0" }}
                  />
                ) : (
                  state.acl.teams.map((team) => {
                    const normalizedMode = normalizeProjectAclAccessMode(
                      team.access_mode,
                    );
                    const modeIsKnown =
                      normalizedMode === "rw" || normalizedMode === "ro";
                    return (
                      <div
                        key={team.team_uid}
                        data-team={team.team_uid}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "6px 10px",
                          borderBottom: `1px solid ${t.border}`,
                          minWidth: 0,
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            title={team.team_uid}
                            style={{
                              fontSize: 12.5,
                              color: t.text,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {team.team_uid}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: t.textSecondary,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {tr("工作区范围：{scope}", {
                              scope: team.workspace_scope || "—",
                            })}
                          </div>
                        </div>
                        {caps.canManage && modeIsKnown ? (
                          <antd.Select
                            size="small"
                            value={normalizedMode}
                            options={modeOptions}
                            disabled={busy !== null}
                            loading={busy === `mode:${team.team_uid}`}
                            onChange={(value: string) =>
                              changeTeamMode(team.team_uid, value)
                            }
                            style={{ width: 120, flexShrink: 0 }}
                          />
                        ) : (
                          <antd.Tag style={{ marginRight: 0, flexShrink: 0 }}>
                            {accessModeLabel(team.access_mode)}
                          </antd.Tag>
                        )}
                        {caps.canManage ? (
                          <antd.Button
                            type="link"
                            size="small"
                            danger
                            disabled={busy !== null}
                            loading={busy === `remove-team:${team.team_uid}`}
                            onClick={() =>
                              removeTeam(team.team_uid, team.access_mode)
                            }
                          >
                            {tr("移除")}
                          </antd.Button>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: t.textSecondary,
                  marginTop: 4,
                }}
              >
                {tr(
                  "workspace_scope 由服务端登记，是否执行以及执行范围以服务端为准。",
                )}
              </div>
            </div>

            {caps.canLeave ? (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <antd.Button
                  size="small"
                  danger
                  disabled={busy !== null}
                  loading={busy === "leave"}
                  onClick={leaveProject}
                >
                  {tr("退出项目")}
                </antd.Button>
              </div>
            ) : caps.callerRole === "owner" ? (
              <div
                style={{
                  fontSize: 11,
                  color: t.textSecondary,
                  textAlign: "right",
                }}
              >
                {tr("项目所有者需先转让所有权才能退出。")}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </antd.Modal>
  );
}
