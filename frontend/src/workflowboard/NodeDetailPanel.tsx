// 节点详情内联面板（beta9.30 T3）。
//
// 数据全部来自项目快照 WorkflowEvent（零回源、零轮询）：
//   ① 元信息 = WorkflowNode（task/status/subagent/dependsOn）+ 归属 TaskDetail；
//   ② 事件流 = 归属 TaskDetail.history（转换引擎写入的状态转换审计）；
//   ③ 产物 = TaskDetail.spec_path/result_path/deliverables（条目带 mfgraph
//      locator 时可跳「产物」面板）；无产物则不渲染该区（不编造）；
//   ④ 动作 = 打开房间 / 任务巡检 / 元数据编辑（调用方接线）。
// 位置 = 拓扑图下方内联展开区；窄宽同构（不做双实现）。

import type * as ReactNS from "react";
import type { TaskDetail, WorkflowEvent, WorkflowNode } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import ArtifactLines from "../components/ArtifactLines";
import { nodeLabel, statusMeta } from "./helpers";
import {
  matchTaskForNode,
  nodeArtifactEntries,
  nodeDependencies,
  nodeHistory,
  type MfgraphLocator,
} from "../lib/nodeWorkflowDetail";
import { tasksForEvent } from "../lib/workflowTasks.ts";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 历史时间戳（ISO → HH:mm:ss；解析失败原样截断）。 */
function fmtTs(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts || "";
  const p = (n: number) => String(n).padStart(2, "0");
  return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
}

export interface NodeDetailPanelProps {
  node: WorkflowNode;
  project: WorkflowEvent;
  /** 作用域任务集（默认整个项目的 taskDetails）。 */
  taskDetails?: TaskDetail[];
  /** 作用域节点集（默认整个项目 nodes；依赖上下游解析用）。 */
  nodes?: WorkflowNode[];
  onClose?: () => void;
  /** 打开任务房（taskDetails[].room_id；无则不渲染按钮）。 */
  onGotoRoom?: (roomId: string) => void;
  /** 任务巡检 Drawer（调用方持有 Drawer 状态）。 */
  onInspect?: (taskId: string) => void;
  /** 任务元数据编辑（MetaEditorModal；调用方接线）。 */
  onOpenMeta?: (taskId: string, title: string) => void;
  /** 产物 MFGraph 定位 → 切「产物」面板。 */
  onOpenArtifacts?: (locator: MfgraphLocator) => void;
}

export function NodeDetailPanel(props: NodeDetailPanelProps) {
  const {
    node,
    project,
    taskDetails,
    nodes,
    onClose,
    onGotoRoom,
    onInspect,
    onOpenMeta,
    onOpenArtifacts,
  } = props;
  const t = useThemeColors();
  const tr = useT();

  const tasks = taskDetails ?? tasksForEvent(project);
  const nodeList = nodes ?? project.nodes;
  const task = matchTaskForNode(node, tasks);
  const deps = nodeDependencies(node, nodeList);
  const history = nodeHistory(task);
  const artifacts = nodeArtifactEntries(task);
  const info = statusMeta(task?.status || node.status || "unknown");

  const labelOfId = (id: string): string => {
    const hit = (nodeList ?? []).find((n) => String(n.id ?? "") === id);
    return hit ? nodeLabel(hit) : id;
  };

  const metaRows: Array<[string, string]> = [
    [tr("状态"), info.label],
    [tr("执行者"), node.subagent || task?.assigned_to || "—"],
    [tr("任务"), task?.task_id || node.task || node.id || "—"],
    [tr("房间归属"), task?.room_id || project.room_id || "—"],
    [
      tr("上游依赖"),
      deps.upstream.length > 0
        ? deps.upstream.map(labelOfId).join("、")
        : "—",
    ],
    [
      tr("下游节点"),
      deps.downstream.length > 0
        ? deps.downstream.map(labelOfId).join("、")
        : "—",
    ],
  ];

  const secStyle: ReactNS.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    color: t.textSecondary,
    margin: "10px 0 4px",
  };

  return (
    <div
      style={{
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        background: t.cardBg,
        padding: "8px 10px",
        marginTop: 10,
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <span
          style={{ width: 7, height: 7, borderRadius: 4, background: info.color, flexShrink: 0 }}
        />
        <span style={{ fontSize: 12.5, fontWeight: 700, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={nodeLabel(node)}>
          {nodeLabel(node)}
        </span>
        <antd.Tag style={{ marginRight: 0, fontSize: 10, lineHeight: "15px", flexShrink: 0 }}>
          {info.label}
        </antd.Tag>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("收起")}
            title={tr("收起")}
            style={{
              border: "none",
              background: "transparent",
              cursor: "pointer",
              color: t.textSecondary,
              padding: "0 2px",
              fontSize: 13,
              lineHeight: "16px",
            }}
          >
            ×
          </button>
        ) : null}
      </div>

      {/* ① 元信息 */}
      <div style={secStyle}>{tr("元信息")}</div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
          gap: "4px 10px",
          fontSize: 11,
        }}
      >
        {metaRows.map(([k, v]) => (
          <div key={k} style={{ display: "flex", gap: 6, minWidth: 0 }}>
            <span style={{ color: t.textSecondary, flexShrink: 0 }}>{k}</span>
            <span
              style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              title={v}
            >
              {v}
            </span>
          </div>
        ))}
      </div>

      {/* ② 节点作用域事件流（TaskDetail.history，快照数据） */}
      <div style={secStyle}>{tr("事件流")}</div>
      {history.length === 0 ? (
        <div style={{ fontSize: 11, color: t.textSecondary }}>{tr("该节点暂无事件")}</div>
      ) : (
        <div style={{ display: "grid", gap: 3, maxHeight: 180, overflow: "auto" }}>
          {[...history].reverse().map((h, i) => (
            <div
              key={`${h.seq ?? "x"}-${h.ts}-${i}`}
              style={{ display: "flex", gap: 6, alignItems: "baseline", flexWrap: "wrap", fontSize: 11 }}
            >
              <span style={{ color: t.textSecondary, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                {fmtTs(h.ts)}
              </span>
              <span style={{ color: t.textSecondary, whiteSpace: "nowrap" }}>
                {h.from ? h.from + " → " : ""}
                <span style={{ fontWeight: 600, color: info.color }}>{h.to}</span>
              </span>
              <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{h.action}</span>
              {h.actor ? (
                <span style={{ color: t.textSecondary }}>{h.actor.split(":")[0].replace(/^@/, "")}</span>
              ) : null}
              {h.note ? (
                <span style={{ color: t.textSecondary, maxWidth: 380 }} title={h.note}>
                  {h.note.length > 100 ? h.note.slice(0, 100) + "…" : h.note}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {/* ②.5 beta9.48 T5（D3）：任务规格正文（服务域 metadata_json.spec；
          旧代际行无 spec = 不渲染该区，不编造）。 */}
      {task && typeof task.spec === "string" && task.spec.trim() ? (
        <>
          <div style={secStyle}>{tr("规格")}</div>
          <div
            style={{
              fontSize: 11,
              color: t.text,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              maxHeight: 140,
              overflow: "auto",
              background: t.popoverBg,
              border: "1px solid " + t.border,
              borderRadius: 6,
              padding: "6px 8px",
            }}
          >
            {task.spec}
          </div>
        </>
      ) : null}

      {/* ③ 产物（无产物不渲染该区） */}
      {artifacts.length > 0 ? (
        <>
          <div style={secStyle}>{tr("产物")}</div>
          {task ? (
            <ArtifactLines
              runId={project.runId}
              taskId={task.task_id}
              compact
              lines={artifacts.map((a) => ({
                label:
                  a.kind === "spec"
                    ? tr("spec")
                    : a.kind === "result"
                      ? tr("结果产物")
                      : tr("交付物"),
                path: a.path,
              }))}
            />
          ) : null}
          {artifacts.some((a) => a.mfgraph) && onOpenArtifacts ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
              {artifacts
                .filter((a) => a.mfgraph)
                .map((a) => (
                  <antd.Button
                    key={a.path}
                    size="small"
                    type="link"
                    style={{ padding: 0, height: 18, fontSize: 11 }}
                    onClick={() => onOpenArtifacts(a.mfgraph as MfgraphLocator)}
                  >
                    {tr("在产物中打开")}
                  </antd.Button>
                ))}
            </div>
          ) : null}
        </>
      ) : null}

      {/* ④ 动作 */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
        {task?.room_id && onGotoRoom ? (
          <antd.Button size="small" onClick={() => onGotoRoom(task.room_id as string)}>
            {tr("打开房间")}
          </antd.Button>
        ) : null}
        {task?.task_id && onInspect ? (
          <antd.Button size="small" onClick={() => onInspect(task.task_id)}>
            {tr("任务巡检")}
          </antd.Button>
        ) : null}
        {task?.task_id && onOpenMeta ? (
          <antd.Button
            size="small"
            type="text"
            onClick={() => onOpenMeta(task.task_id, task.title || task.task_id)}
          >
            {tr("元数据")}
          </antd.Button>
        ) : null}
        {!task ? (
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            {tr("该节点尚未关联任务明细")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
