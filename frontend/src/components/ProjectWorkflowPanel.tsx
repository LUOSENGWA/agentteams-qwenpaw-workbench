// 项目页右栏「工作流」子 tab = 当前项目的工作流（项目作用域视图）。
// 0.5.2-beta9.17 UI 层级改造（用户指令 2026-11-24）：
// - 右栏工作流 = **当前项目**的工作流（此前 = 全局看板塞进右栏，用户原话
//   「全部塞进去而不是当前项目的工作流」）；
// - 看板 = 独立全局视图（所有项目与任务）= 顶部「看板」tab（不再是右栏内容）。
// 数据 = 全局快照 workflowEvents[runId]（nodes/taskDetails 已含在快照里，
// 零额外回源请求）。项目无节点（planning 态）→ 诚实空态，不谎报。
// beta9.19 F4：房间作用域——「点开哪个项目/子项目/群就显示哪部分的工作流」：
// 项目页打开某群（activeRoom 属该项目房间集）时本面板自动切到该群的工作流
// 部分（taskDetails[].room_id 命中过滤；项目群房/发起房 = 全项目语义）。

import { type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { statusMeta, fmtTime, dagNodeColors } from "../workflowboard/helpers";
import { buildWorkflowDag, WorkflowDagSvg } from "./WorkflowDag";
import { normalizeRoomId } from "../lib/projectRooms";
import { TopologyIcon } from "./icons";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface ProjectWorkflowPanelProps {
  /** 当前选中项目（null = 未选中 → 空态）。beta9.21：右栏不再提供全局看板
   * 入口（看板 = 独立页，唯一入口 = 首页快捷操作行「任务看板」按钮）。 */
  project: WorkflowEvent | null;
  /** beta9.19 F4：房间作用域 id = 项目页当前打开且属于该项目的房间；
   * undefined = 项目作用域（全量视图，现行行为）。 */
  scopeRoomId?: string;
  /** 作用域房间显示名（头部作用域行）。 */
  scopeRoomName?: string;
  /** beta9.28：打开任务看板/拓扑。传 runId = 在看板拓扑视图定位到该项目；
   * 不传 = 打开全局看板视图。右栏工作流行（项目头/任务行）都可点。 */
  onOpenWorkflow?: (runId?: string) => void;
}

export function ProjectWorkflowPanel({
  project,
  scopeRoomId,
  scopeRoomName,
  onOpenWorkflow,
}: ProjectWorkflowPanelProps) {
  const t = useThemeColors();
  const tr = useT();

  if (!project) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          minHeight: 160,
          padding: 16,
          textAlign: "center",
          gap: 10,
        }}
      >
        <div style={{ fontSize: 26, opacity: 0.45 }}>⛓</div>
        <antd.Typography.Text style={{ fontSize: 12.5, color: t.textSecondary }}>
          {tr("选中左侧项目后，这里显示该项目的工作流")}
        </antd.Typography.Text>
        {onOpenWorkflow ? (
          // beta9.28：空态不再是「只有一行字」——给显式看板入口。
          <antd.Button size="small" icon={<TopologyIcon size={12} />} onClick={() => onOpenWorkflow()}>
            {tr("打开任务看板")}
          </antd.Button>
        ) : null}
      </div>
    );
  }

  const meta = statusMeta(project.status || "unknown");
  const nodes = project.nodes ?? [];
  const tasks = project.taskDetails ?? [];
  // beta9.19 F4：房间作用域过滤（纯计算，不用 hook——本组件上方有
  // if (!project) 早退，条件 hook 会违反 React rules of hooks）。
  // 语义：scopeRoomId == 项目群房(projectRoomId) / 发起房(room_id) = 全项目
  //（该房间就是项目群 / 项目从该房发起 → 不裁剪，头部仍显作用域标签）；
  // 任务房（taskDetails[].room_id 命中）= 只留该房间的任务子集 + DAG 节点
  // 按 task_id / 任务名归属裁剪（归属链断 = 不隐藏无法归属的节点，回退全图）。
  const scopeN = scopeRoomId ? normalizeRoomId(scopeRoomId) : "";
  const projRoomN = normalizeRoomId(project.projectRoomId || "");
  const sourceRoomN = normalizeRoomId(project.room_id || "");
  // 归因数据面 = taskDetails[].room_id 是否有任何非空值（旧 Controller /
  // planning 态无 tasks_detail 时全空 = 无法判断房间归属 → 不装作用域，
  // 诚实回退全项目视图，不谎报「该房间无任务」）。
  const hasRoomAttribution = tasks.some((td) => !!td.room_id);
  // beta9.21 R5（audit920 边缘项）：快照缺 projectRoomId（projRoomN 空）时
  // 无法判定「作用域房 ≠ 项目群房」→ 项目群房会被误判为任务房作用域（过滤
  // 出空子集 = 假空态）。fail-safe：无项目群房标识 = 不装任务房作用域，
  // 回退全项目视图（与 hasRoomAttribution=false 同口径）。
  const isTaskRoomScope =
    !!scopeN &&
    !!projRoomN &&
    scopeN !== projRoomN &&
    scopeN !== sourceRoomN &&
    hasRoomAttribution;
  const tasksScoped = isTaskRoomScope
    ? tasks.filter((td) => normalizeRoomId(td.room_id || "") === scopeN)
    : tasks;
  const scopedIds = new Set(
    tasksScoped.filter((td) => !!td.task_id).map((td) => td.task_id as string),
  );
  const scopedTitles = new Set(tasksScoped.map((td) => td.title || ""));
  const nodesScoped = isTaskRoomScope
    ? tasksScoped.length === 0
      ? []
      : (() => {
          const hit = nodes.filter(
            (n) =>
              scopedIds.has(String(n.id ?? "")) ||
              (typeof n.task === "string" && n.task !== "" && scopedTitles.has(n.task)),
          );
          return hit.length > 0 ? hit : nodes;
        })()
    : nodes;
  const dag =
    nodesScoped.length > 0 ? buildWorkflowDag(nodesScoped as never[]) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {/* 项目头：标题 + 状态 + 任务数 = 归属上下文（这是「当前项目」的工作流）。
          beta9.28：整块可点 → 打开看板/拓扑并定位本项目（右栏工作流不再是
          「只有一行字」的不可交互区）。 */}
      <div
        onClick={() => onOpenWorkflow?.(project.runId)}
        title={tr("打开该项目的工作流看板/拓扑")}
        style={{
          padding: "8px 10px",
          borderBottom: `1px solid ${t.border}`,
          flexShrink: 0,
          cursor: onOpenWorkflow ? "pointer" : "default",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              background: meta.color,
              flexShrink: 0,
            }}
          />
          <antd.Typography.Text
            strong
            style={{ fontSize: 12.5, flex: 1, minWidth: 0 }}
            ellipsis={{ tooltip: project.title || project.runId }}
          >
            {project.title || project.runId}
          </antd.Typography.Text>
          <antd.Tag style={{ fontSize: 10, lineHeight: "16px", marginRight: 0, flexShrink: 0 }}>
            {meta.label}
          </antd.Tag>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            color: t.textSecondary,
            marginTop: 3,
          }}
        >
          <span>
            {tr("任务 {n} 个", { n: tasksScoped.length })}
            {project.ts ? " · " + fmtTime(project.ts) : ""}
          </span>
          {onOpenWorkflow ? (
            <antd.Button
              type="link"
              size="small"
              style={{ padding: 0, height: 16, fontSize: 11 }}
              onClick={(e: { stopPropagation: () => void }) => {
                e.stopPropagation();
                onOpenWorkflow(project.runId);
              }}
            >
              <TopologyIcon size={11} /> {tr("看板/拓扑")}
            </antd.Button>
          ) : null}
        </div>
        {/* beta9.19 F4：房间作用域标签行——点开哪个群就显示哪部分的工作流，
            标签明示当前视图的作用域（房间名 + 全项目/房间作用域区分）。 */}
        {scopeRoomName && scopeN ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              marginTop: 3,
              minWidth: 0,
            }}
          >
            <antd.Tag
              color={isTaskRoomScope ? "blue" : "default"}
              style={{ fontSize: 10, lineHeight: "16px", marginRight: 0, flexShrink: 0 }}
            >
              {isTaskRoomScope ? tr("房间作用域") : tr("全项目")}
            </antd.Tag>
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0,
              }}
            >
              {scopeRoomName}
            </span>
          </div>
        ) : null}
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto", padding: 8 }}>
        {/* 任务 DAG（有节点才渲染；planning 态无 DAG = 诚实空态） */}
        {dag ? (
          <div style={{ marginBottom: 10 }}>
            <WorkflowDagSvg dag={dag} nodeColors={dagNodeColors(t)} title="" />
          </div>
        ) : null}
        {nodesScoped.length === 0 && tasksScoped.length === 0 ? (
          // beta9.19 F4：房间作用域下无命中 = 诚实空态（该房间暂无工作流任务），
          // 不回落全项目列表（那正是用户说的「关系错」——A 群显示 B 群任务）。
          // beta9.28：空态也给显式看板入口（否则整块只有一行字、无从进入拓扑）。
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
            <antd.Typography.Text style={{ fontSize: 12, color: t.textSecondary }}>
              {isTaskRoomScope
                ? tr("该房间暂无工作流任务")
                : tr("该项目暂无任务——任务在群聊中登记或经 projectflow 创建后显示")}
            </antd.Typography.Text>
            {onOpenWorkflow ? (
              <antd.Button
                size="small"
                icon={<TopologyIcon size={12} />}
                onClick={() => onOpenWorkflow(project.runId)}
              >
                {tr("在工作流看板/拓扑中打开")}
              </antd.Button>
            ) : null}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {tasksScoped.map((td, i) => {
              const tm = statusMeta(td.status || "unknown");
              return (
                <div
                  key={td.task_id || i}
                  // beta9.28：任务行 = 顶栏工作流行 → 点击打开看板/拓扑并
                  // 定位本项目（不再是无 onClick 的死行）。
                  onClick={() => onOpenWorkflow?.(project.runId)}
                  title={tr("打开该项目的工作流看板/拓扑")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 8px",
                    borderRadius: 6,
                    border: `1px solid ${t.border}`,
                    background: t.cardBg,
                    minWidth: 0,
                    cursor: onOpenWorkflow ? "pointer" : "default",
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      background: tm.color,
                      flexShrink: 0,
                    }}
                  />
                  <antd.Typography.Text
                    style={{ flex: 1, minWidth: 0, fontSize: 12 }}
                    ellipsis={{ tooltip: td.title || td.task_id || "" }}
                  >
                    {td.title || td.task_id || tr("未命名任务")}
                  </antd.Typography.Text>
                  {td.assigned_to ? (
                    <span style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0 }}>
                      {td.assigned_to}
                    </span>
                  ) : null}
                  <antd.Tag style={{ fontSize: 10, lineHeight: "15px", marginRight: 0, flexShrink: 0 }}>
                    {tm.label}
                  </antd.Tag>
                </div>
              );
            })}
            {tasksScoped.length === 0 && nodesScoped.length > 0 ? (
              <antd.Typography.Text
                style={{ fontSize: 11.5, color: t.textSecondary, padding: "2px 4px" }}
              >
                {tr("任务明细暂缺——DAG 节点见上图")}
              </antd.Typography.Text>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
