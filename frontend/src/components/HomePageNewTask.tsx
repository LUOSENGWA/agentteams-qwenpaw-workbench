// P0-B item3 — 新建任务向导（三步：项目/房间选择 → 描述 → 确认发起）。
// 替代原单步 NewTaskModal（选 Leader 即建 DM）：
//  - 新群↔项目 room_id 强关联：先 openDm 拿 room_id → POST /api/v1/projects
//    带 source_room_id=<room_id>（CreateProject 唯一 create 阶段房间字段）
//    → 需求 intake 消息发进房间 → 跳房间；**不做 TASK: id 命名**（计划 §7 拍板）。
//  - 既有项目模式：选项目 → intake 发进项目房间（room_id 优先、
//    source_room_id 兜底）。
//  - 步骤校验纯函数 lib/newTaskWizard.ts（node --test 直跑）；
//    无 Controller（treeSource='room-fallback'）诚实降级：目标只留 Manager
//    入口 + 提示（与旧弹窗同口径）。

import type * as ReactNS from "react";

import {
  type WorkbenchConfig,
  createProjectWithRoom,
  fetchProjectRooms,
  fetchProjectSummaries,
  openDm,
  sendRoomMessage,
} from "../api";
import {
  WIZARD_DESC_MAX,
  WIZARD_TITLE_MAX,
  buildIntakeText,
  dmNameTemplate,
  initialDraft,
  mergeProjectRooms,
  projectRoomFor,
  scopeWizardTargets,
  resolveRegisteredIntakeRoom,
  validateStep,
  type WizardDraft,
  type WizardExistingProject,
  type WizardStep,
  type WizardTarget,
} from "../lib/newTaskWizard";
import { useThemeColors } from "../theme";
import { useT, getLang } from "../i18n";
import { PRIMARY } from "./HomePageShared";

/** 派单正文前缀：Leader 频道按正文 @ 判定提及（m.mentions 同时保留）。 */
function mentionPrefix(mxid: string): string {
  const local = (mxid || "").replace(/^@/, "").split(":")[0];
  return local ? "@" + local + " " : "";
}

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const activateOnKey = (e: ReactNS.KeyboardEvent<HTMLElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.click();
  }
};

// Entry line locale-aware: EN = "label (team)" / zh = "label（team）".
const fmtEntry = (label: string, team?: string): string =>
  team
    ? getLang() === "en"
      ? label + " (" + team + ")"
      : label + "\uFF08" + team + "\uFF09"
    : label;

function rowSelected(isSel: boolean, border: string): ReactNS.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 10,
    border: "1px solid " + (isSel ? PRIMARY : border),
    background: isSel ? "color-mix(in srgb, " + PRIMARY + " 8%, transparent)" : "transparent",
    borderRadius: 8,
    padding: "10px 12px",
    cursor: "pointer",
  };
}

export function NewTaskWizard({
  open,
  targets,
  accessibleTeams,
  isL1 = false,
  treeSource = "",
  config,
  onDm,
  onOpenRoom,
  onClose,
}: {
  open: boolean;
  /** 目标列表（团队 Leader + Manager 跨团队入口——HomePage 组装）。 */
  targets: WizardTarget[];
  /** ACL 范围：L2 用户实际拥有的团队（ControllerHuman.accessibleTeams）。
   * L1 恒为空数组/undefined —— 旧语义「空 = 全量」只对 L1 成立。 */
  accessibleTeams?: string[];
  /** beta9.29：调用者是否 L1（controllerAuth.admin || state==="matrix_l1"）。
   * 权限事实（agentteams-controller/internal/auth/authorizer.go L132-134：
   * case RoleAdmin, RoleManager: return nil // full access）= L1 绕过团队 ACL；
   * L2（RoleHuman）按 caller.Teams 过滤 + 写操作 requireSameTeam。因此
   * 「accessibleTeams 空」的含义必须按级别分派：L1 = 全量可见，L2 = 无可写团队
   *（见 scopedTargets）。 */
  isL1?: boolean;
  /** 'room-fallback' = Controller 未接入（诚实降级提示）。 */
  treeSource?: string;
  /** 工作区配置（取 matrix.user_id 作 requester）。 */
  config: WorkbenchConfig | null;
  /** DM 落地 + 跳转（既有验证路径：fetchTeamsSync→开房间+toast）。 */
  onDm?: (mxid: string, roomId?: string, name?: string) => Promise<void> | void;
  /** 打开既有项目房间。 */
  onOpenRoom?: (roomId: string) => void;
  onClose: () => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [step, setStep] = React.useState<WizardStep>(1);
  const [showErrors, setShowErrors] = React.useState(false);
  const [draft, setDraft] = React.useState<WizardDraft>(initialDraft());
  const [projects, setProjects] = React.useState<WizardExistingProject[]>([]);
  const [projectsState, setProjectsState] = React.useState<"idle" | "loading" | "ok" | "error">("idle");
  const [confirming, setConfirming] = React.useState(false);
  const [confirmError, setConfirmError] = React.useState<string | null>(null);
  /** 多 Leader 选择（用户指令 11-24：发起任务可多选；按 ACL 收窄）。 */
  const [targetKeys, setTargetKeys] = React.useState<string[]>([]);
  // beta9.29 ACL 级别感知（用户指令「L1/L2 只能选择自己有的团队」+ 事实核查）：
  // - L1（authorizer.go L132-134 RoleAdmin/RoleManager → nil full access）：
  //   团队 ACL 被设计内绕过，accessibleTeams 恒空但可选全量 → 返回 targets；
  // - L2（RoleHuman）：只保留 accessibleTeams 内的团队（跨团队 Manager 入口
  //   恒保留，其 DM/派发走 manager 自身的平台身份）；
  // - L2 且 accessibleTeams 为空 = 任何团队写操作必 403 → 返回空列表 +
  //   诚实空态（不展示任何必然失败的选项，避免「看得到、点必败」）。
  const scopedTargets = React.useMemo(
    () => scopeWizardTargets(targets, accessibleTeams, isL1),
    [targets, accessibleTeams, isL1],
  );

  const requester = config?.matrix?.user_id || "";

  // 打开即重置 + 拉既有项目列表（失败不静默：列表区显错误态）。
  React.useEffect(() => {
    if (!open) return;
    setStep(1);
    setShowErrors(false);
    setDraft(initialDraft());
    setTargetKeys([]);
    setConfirmError(null);
    let dead = false;
    setProjectsState("loading");
    fetchProjectSummaries()
      .then(async (rows) => {
        if (dead) return;
        const out: WizardExistingProject[] = [];
        for (const r of rows || []) {
          const id = typeof r.project_id === "string" ? r.project_id : "";
          if (!id) continue;
          out.push({
            key: id,
            title: typeof r.title === "string" && r.title ? r.title : id,
            teamId: typeof r.team_id === "string" ? r.team_id : undefined,
            roomId: typeof r.room_id === "string" ? r.room_id : undefined,
            sourceRoomId: typeof r.source_room_id === "string" ? r.source_room_id : undefined,
            status: typeof r.status === "string" ? r.status : undefined,
          });
        }
        // r185 projectView now carries the primary project room. Legacy
        // controller rows (or projects without a primary binding) still fall
        // back to the dedicated rooms endpoint; a row with room_id skips that
        // per-project request, removing the wizard N+1.
        const resolved = await Promise.all(
          out.map(async (p) => {
            if (p.roomId) return p;
            try {
              const resp = await fetchProjectRooms(p.key, p.teamId);
              return mergeProjectRooms(p, resp ? resp.rooms : undefined);
            } catch {
              return p;
            }
          }),
        );
        if (dead) return;
        setProjects(resolved);
        setProjectsState("ok");
      })
      .catch(() => {
        if (dead) return;
        setProjectsState("error");
      });
    return () => {
      dead = true;
    };
  }, [open]);

  // 校验与渲染同源：用 scopedTargets（ACL 过滤后的可选项）——否则 L2 仍可
  // 通过未渲染目标的旧 targetKey 通过校验（隐藏行可达 = 假 ACL）。
  const stepErrors = React.useMemo(
    () =>
      validateStep(step, draft, {
        targets: scopedTargets,
        existingProjects: projects,
      }),
    [step, draft, scopedTargets, projects],
  );

  const patch = (p: Partial<WizardDraft>) => setDraft((d) => ({ ...d, ...p }));

  React.useEffect(() => {
    setShowErrors(false);
  }, [step]);

  const next = () => {
    if (stepErrors.length) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const confirm = async () => {
    if (confirming) return;
    const list = targetKeys.length
      ? scopedTargets.filter((x) => targetKeys.indexOf(x.key) >= 0)
      : scopedTargets.filter((x) => x.key === draft.targetKey);
    if (!list.length) return;
    const tgt = list[0];
    setConfirming(true);
    setConfirmError(null);
    const L = {
      header: "【" + tr("发起任务") + "】",
      title: tr("任务标题"),
      requirement: tr("需求"),
      team: tr("团队"),
      entry: tr("入口"),
      expected: tr("期望"),
      requester: tr("发起人"),
      project: tr("项目"),
      projectId: tr("项目ID"),
      register: tr("注册要求"),
      crossTeam: tr("跨团队"),
    };
    try {
      if (draft.mode === "new-project") {
        // ① source/intake 房间只做 provenance：L1 + 注册 Leader DM 复用
        //    注册房间；其它入口 openDm。DM 永不作为项目房。
        const tpl = dmNameTemplate(tgt);
        const dmName = tr(tpl.key, tpl.params as Record<string, string | number>);
        const registeredRoom = resolveRegisteredIntakeRoom(tgt, isL1);
        let sourceRoom = "";
        if (registeredRoom) {
          sourceRoom = registeredRoom;
        } else {
          // create-or-reuse：重跑向导复用既有 DM。
          const dm = await openDm(tgt.mxid, dmName);
          sourceRoom = dm.room_id;
        }
        // ② 项目创建 = 插件后端建项目房（roomKind=project_room）→
        //    调项目创建接口；service 在创建事务里登记 role=project 绑定。
        //    失败 → 项目房保留在 Matrix（非破坏），可重试/补绑。
        let projectError = "";
        let createdProjectUid = "";
        let projectRoom = sourceRoom;
        try {
          const created = await createProjectWithRoom({
            name: draft.title,
            team: tgt.team,
            source_room_id: sourceRoom,
            invite: [tgt.mxid, ...list.slice(1).map((x) => x.mxid)],
            topic: draft.description,
          });
          const c = created.project as Record<string, unknown>;
          createdProjectUid = String(c.project_uid || c.project_id || "");
          if (created.room_id) projectRoom = created.room_id;
        } catch (e) {
          projectError = e instanceof Error ? e.message : String(e);
        }
        // ③ intake 消息发进项目房（项目创建失败也照发——房间有需求，项目可补建）。
        const intake = buildIntakeText(
          draft,
          {
            target: tgt,
            mode: "new-project",
            projectId: createdProjectUid || undefined,
            requester: requester || undefined,
          },
          L,
        );
        try {
          // 把 intake 消息 @ 到所选 Leader：leader 频道只在被 mention 时起回合，
          // 缺 m.mentions 会让派单静默丢失（E2E 2026-12-05 实锤）。
          await sendRoomMessage(projectRoom, mentionPrefix(tgt.mxid) + intake, undefined, undefined, [
            { mxid: tgt.mxid, localpart: tgt.mxid.replace(/^@/, "").split(":")[0] },
          ]);
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          antd.message.warning(
            tr("intake 消息发送失败：{e}（房间已就绪，可手动补发）", { e: msg }),
          );
        }
        if (projectError) {
          setConfirmError(
            tr("项目创建失败：{e}（可重试——房间会复用）", { e: projectError }),
          );
          return;
        }
        // ④ 跳转项目房（不是 DM）。
        if (onOpenRoom) onOpenRoom(projectRoom);
        else await onDm?.(tgt.mxid, projectRoom, dmName);
        // ④ 多 Leader：同一项目房里 @ 其余目标（房间创建时已邀请）。
        for (const extra of list.slice(1)) {
          try {
            await sendRoomMessage(
              projectRoom,
              mentionPrefix(extra.mxid) +
                buildIntakeText(
                  draft,
                  {
                    target: extra,
                    mode: "new-project",
                    projectId: createdProjectUid || undefined,
                    requester: requester || undefined,
                  },
                  L,
                ),
              undefined,
              undefined,
              [{ mxid: extra.mxid, localpart: extra.mxid.replace(/^@/, "").split(":")[0] }],
            );
          } catch {
            antd.message.warning(tr("部分 Leader 派发失败：{e}", { e: extra.label }));
          }
        }
      } else {
        // 既有项目：intake 发进项目房间 → 开房间。
        const p = projects.find((x) => x.key === draft.existingKey);
        const room = p ? projectRoomFor(p) : "";
        if (!p || !room) {
          setConfirmError(tr("所选项目无关联房间（无法发送需求）"));
          return;
        }
        try {
          await sendRoomMessage(
            room,
            mentionPrefix(tgt.mxid) +
              buildIntakeText(
                draft,
                { target: tgt, mode: "existing-project", projectTitle: p.title, requester: requester || undefined },
                L,
              ),
            undefined,
            undefined,
            [{ mxid: tgt.mxid, localpart: tgt.mxid.replace(/^@/, "").split(":")[0] }],
          );
        } catch (e) {
          setConfirmError(
            tr("intake 消息发送失败：{e}（房间已就绪，可手动补发）", {
              e: e instanceof Error ? e.message : String(e),
            }),
          );
          return;
        }
        onOpenRoom?.(room);
      }
      onClose();
    } catch (e) {
      setConfirmError(e instanceof Error ? e.message : String(e));
    } finally {
      setConfirming(false);
    }
  };

  const targetRow = (tgt: WizardTarget) => {
    const isSel = targetKeys.indexOf(tgt.key) >= 0;
    return (
      <div key={tgt.key} role="button" tabIndex={0} onKeyDown={activateOnKey} onClick={() => {
        const next = isSel ? targetKeys.filter((k) => k !== tgt.key) : targetKeys.concat([tgt.key]);
        setTargetKeys(next);
        setDraft((d) => ({ ...d, targetKey: next[0] || "" }));
      }} style={rowSelected(isSel, t.border)}>
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: "2px solid " + (isSel ? PRIMARY : t.border),
            background: isSel ? PRIMARY : "transparent",
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: t.text }}>
            {tgt.label}
            {tgt.crossTeam ? (
              <span style={{ fontSize: 10, color: PRIMARY, marginLeft: 8 }}>
                {tr("跨团队入口")}
              </span>
            ) : null}
          </div>
          <div
            style={{
              fontSize: 11,
              color: t.textSecondary,
              marginTop: 2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {(tgt.team || "") + " · " + tgt.mxid}
          </div>
        </div>
      </div>
    );
  };

  const modeRow = (mode: WizardDraft["mode"], title: string, desc: string) => {
    const isSel = draft.mode === mode;
    return (
      <div key={mode} role="button" tabIndex={0} onKeyDown={activateOnKey} onClick={() => patch({ mode })} style={rowSelected(isSel, t.border)}>
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: "2px solid " + (isSel ? PRIMARY : t.border),
            background: isSel ? PRIMARY : "transparent",
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: t.text }}>{title}</div>
          <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2 }}>{desc}</div>
        </div>
      </div>
    );
  };

  const errList = (errs: string[]) =>
    errs.length ? (
      <div style={{ display: "grid", gap: 2 }}>
        {errs.map((e) => (
          <div key={e} style={{ fontSize: 12, color: "#f5222d" }}>
            {tr(e)}
          </div>
        ))}
      </div>
    ) : null;

  const selTarget = targets.find((x) => x.key === draft.targetKey);
  const selProject = projects.find((p) => p.key === draft.existingKey);

  return (
    <antd.Modal
      open={open}
      title={tr("新建任务")}
      onCancel={() => {
        if (!confirming) onClose();
      }}
      width={640}
      centered
      styles={{ body: { maxHeight: "calc(100vh - 260px)", overflowY: "auto", paddingRight: 4 } }}
      footer={
        <antd.Space>
          <antd.Button onClick={onClose} disabled={confirming}>
            {tr("取消")}
          </antd.Button>
          {step > 1 ? (
            <antd.Button onClick={() => setStep((s) => (s === 3 ? 2 : 1))} disabled={confirming}>
              {tr("上一步")}
            </antd.Button>
          ) : null}
          {step < 3 ? (
            <antd.Button type="primary" disabled={confirming} onClick={next}>
              {tr("下一步")}
            </antd.Button>
          ) : (
            <antd.Button type="primary" loading={confirming} onClick={() => void confirm()}>
              {tr("确认发起")}
            </antd.Button>
          )}
        </antd.Space>
      }
    >
      <div style={{ margin: "2px 0 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: t.text }}>
            {tr(step === 1 ? "项目/房间" : step === 2 ? "需求描述" : "确认")}
          </span>
          <div
            role="progressbar"
            aria-label={tr("新建任务步骤")}
            aria-valuemin={1}
            aria-valuemax={3}
            aria-valuenow={step}
            style={{ flex: 1, display: "flex", gap: 4 }}
          >
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  background: n <= step ? PRIMARY : t.border,
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 11, color: t.textSecondary, whiteSpace: "nowrap" }}>
            {step} / 3
          </span>
        </div>
      </div>

      {/* ── Step 1：项目/房间选择 ── */}
      {step === 1 ? (
        <div style={{ display: "grid", gap: 10 }}>
          {treeSource === "room-fallback" ? (
            <antd.Alert
              type="info"
              showIcon
              message={tr("团队 Leader 列表不可用（Controller 未接入）——以下为 Manager 入口（跨团队）")}
            />
          ) : null}
          <div
            style={{
              display: "grid",
              gap: 8,
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            }}
          >
            {modeRow("new-project", tr("新建项目"), tr("创建项目与房间，并把需求作为首条消息"))}
            {modeRow("existing-project", tr("既有项目"), tr("把需求发进已有项目的房间"))}
          </div>

          {draft.mode === "existing-project" ? (
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>{tr("选择既有项目")}</div>
              {projectsState === "loading" ? (
                <antd.Skeleton active title={false} paragraph={{ rows: 2 }} />
              ) : projectsState === "error" ? (
                <antd.Alert
                  type="warning"
                  showIcon
                  message={tr("既有项目列表加载失败（controller 未接入或无项目）")}
                />
              ) : projects.length === 0 ? (
                <div style={{ fontSize: 12, color: t.textSecondary }}>
                  {tr("暂无既有项目（controller 未接入或尚无项目）")}
                </div>
              ) : (
                <antd.Select
                  style={{ width: "100%" }}
                  aria-label={tr("请选择一个既有项目")}
                  value={draft.existingKey || undefined}
                  onChange={(v: string) => patch({ existingKey: v })}
                  placeholder={tr("请选择一个既有项目")}
                  options={projects.map((p) => ({
                    value: p.key,
                    label: (p.title || p.key) + (p.status ? " · " + p.status : ""),
                  }))}
                />
              )}
            </div>
          ) : null}

          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>
              {tr("选择团队/Leader/Manager 入口")}
              {targetKeys.length > 1 ? <span style={{ marginLeft: 6, fontSize: 11, color: t.textSecondary }}>{tr("可多选")} · {targetKeys.length}</span> : <span style={{ marginLeft: 6, fontSize: 11, color: t.textSecondary }}>{tr("可多选")}</span>}
            </div>
            {scopedTargets.length === 0 ? (
              <div style={{ fontSize: 12, color: t.textSecondary, padding: "6px 0", lineHeight: 1.6 }}>
                {!isL1 &&
                treeSource !== "room-fallback" &&
                (!accessibleTeams || !accessibleTeams.length)
                  ? // L2 且无任何可写团队：Controller 写面 requireSameTeam 必 403，
                    // 诚实空态（不列必然失败的入口）。
                    tr("无可访问团队——当前身份没有可写入的团队，请联系管理员为你的账号分配团队后再发起任务")
                  : tr("未找到 Leader（团队结构未加载或 Controller 未接入）。请先到配置页检查 Controller 连接，再重新打开本弹窗。")}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 8, maxHeight: "min(220px, 32vh)", overflowY: "auto" }}>
                {scopedTargets.map(targetRow)}
              </div>
            )}
          </div>
          {errList(showErrors ? stepErrors : [])}
        </div>
      ) : null}

      {/* ── Step 2：需求描述 ── */}
      {step === 2 ? (
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, fontSize: 12, color: t.textSecondary, flexWrap: "wrap" }}>
            <antd.Tag style={{ marginRight: 0 }}>{tr(draft.mode === "new-project" ? "新建项目" : "既有项目")}</antd.Tag>
            {selTarget ? <span>{tr("入口")}: {selTarget.label}</span> : null}
            {draft.mode === "existing-project" && selProject ? (
              <span>{tr("项目")}: {selProject.title}</span>
            ) : null}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>{tr("任务标题")}</div>
            <antd.Input
              maxLength={WIZARD_TITLE_MAX}
              showCount
              aria-label={tr("任务标题")}
              value={draft.title}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => patch({ title: e.target.value })}
              placeholder={tr("一句话说明要做什么")}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>{tr("需求描述")}</div>
            <antd.Input.TextArea
              rows={6}
              maxLength={WIZARD_DESC_MAX}
              showCount
              aria-label={tr("需求描述")}
              value={draft.description}
              onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => patch({ description: e.target.value })}
              placeholder={tr("做什么 / 为什么 / 完成标准（1-2000 字）")}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>{tr("期望完成（可选）")}</div>
            <antd.Input
              maxLength={200}
              aria-label={tr("期望完成（可选）")}
              value={draft.expected || ""}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => patch({ expected: e.target.value })}
              placeholder={tr("期望时间/里程碑（自由文本）")}
            />
          </div>
          {errList(showErrors ? stepErrors : [])}
        </div>
      ) : null}

      {/* ── Step 3：预览确认 ── */}
      {step === 3 ? (
        <div style={{ display: "grid", gap: 10 }}>
          {confirmError ? (
            <antd.Alert type="error" showIcon message={confirmError} />
          ) : null}
          <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
            <div>
              <span style={{ color: t.textSecondary }}>{tr("模式")}: </span>
              <span style={{ color: t.text }}>{tr(draft.mode === "new-project" ? "新建项目" : "既有项目")}</span>
            </div>
            {selTarget ? (
              <div>
                <span style={{ color: t.textSecondary }}>{tr("入口")}: </span>
                <span style={{ color: t.text }}>
                  {fmtEntry(selTarget.label, selTarget.team)}
                </span>
              </div>
            ) : null}
            {draft.mode === "existing-project" && selProject ? (
              <div>
                <span style={{ color: t.textSecondary }}>{tr("项目")}: </span>
                <span style={{ color: t.text }}>{selProject.title}</span>
              </div>
            ) : null}
            <div>
              <span style={{ color: t.textSecondary }}>{tr("任务标题")}: </span>
              <span style={{ color: t.text }}>{draft.title.trim()}</span>
            </div>
            <div>
              <span style={{ color: t.textSecondary }}>{tr("需求描述")}: </span>
              <div
                style={{
                  color: t.text,
                  whiteSpace: "pre-wrap",
                  maxHeight: 140,
                  overflowY: "auto",
                  background: t.mode === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                  borderRadius: 6,
                  padding: "6px 8px",
                  marginTop: 4,
                }}
              >
                {draft.description.trim()}
              </div>
            </div>
            {draft.expected && draft.expected.trim() ? (
              <div>
                <span style={{ color: t.textSecondary }}>{tr("期望")}: </span>
                <span style={{ color: t.text }}>{draft.expected.trim()}</span>
              </div>
            ) : null}
          </div>
          <antd.Alert
            type="info"
            showIcon
            message={
              draft.mode === "new-project"
                ? tr("需求将作为首条消息发进房间，并与新项目强关联（room_id）")
                : tr("将向所选项目房间发送需求消息")
            }
          />
        </div>
      ) : null}
    </antd.Modal>
  );
}
