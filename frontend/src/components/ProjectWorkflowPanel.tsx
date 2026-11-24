// 项目页右栏「工作流」子 tab = 当前项目的工作流（项目作用域视图）。
// 0.5.2-beta9.17 UI 层级改造（用户指令 2026-11-24）：
// - 右栏工作流 = **当前项目**的工作流（此前 = 全局看板塞进右栏，用户原话
//   「全部塞进去而不是当前项目的工作流」）；
// - 看板 = 独立全局视图（所有项目与任务）= 顶部「看板」tab（不再是右栏内容）。
// 数据 = 全局快照 workflowEvents[runId]（nodes/taskDetails 已含在快照里，
// 零额外回源请求）。项目无节点（planning 态）→ 诚实空态，不谎报。

import { type WorkflowEvent } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { statusMeta, fmtTime, dagNodeColors } from "../workflowboard/helpers";
import { buildWorkflowDag, WorkflowDagSvg } from "./WorkflowDag";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface ProjectWorkflowPanelProps {
  /** 当前选中项目（null = 未选中 → 空态 + 全局看板入口）。 */
  project: WorkflowEvent | null;
  /** 跳全局看板 tab（独立视图：所有项目与任务）。 */
  onGotoBoard?: () => void;
}

export function ProjectWorkflowPanel({ project, onGotoBoard }: ProjectWorkflowPanelProps) {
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
        }}
      >
        <div style={{ fontSize: 26, marginBottom: 8, opacity: 0.45 }}>⛓</div>
        <antd.Typography.Text style={{ fontSize: 12.5, color: t.textSecondary }}>
          {tr("选中左侧项目后，这里显示该项目的工作流")}
        </antd.Typography.Text>
        {onGotoBoard ? (
          <antd.Button
            size="small"
            type="dashed"
            style={{ marginTop: 10 }}
            onClick={onGotoBoard}
          >
            {tr("打开全局看板（所有项目和任务）")}
          </antd.Button>
        ) : null}
      </div>
    );
  }

  const meta = statusMeta(project.status || "unknown");
  const nodes = project.nodes ?? [];
  const tasks = project.taskDetails ?? [];
  const dag = nodes.length > 0 ? buildWorkflowDag(nodes as never[]) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {/* 项目头：标题 + 状态 + 任务数 = 归属上下文（这是「当前项目」的工作流） */}
      <div
        style={{
          padding: "8px 10px",
          borderBottom: `1px solid ${t.border}`,
          flexShrink: 0,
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
        <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 3 }}>
          {tr("任务 {n} 个", { n: tasks.length })}
          {project.ts ? " · " + fmtTime(project.ts) : ""}
        </div>
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto", padding: 8 }}>
        {/* 任务 DAG（有节点才渲染；planning 态无 DAG = 诚实空态） */}
        {dag ? (
          <div style={{ marginBottom: 10 }}>
            <WorkflowDagSvg dag={dag} nodeColors={dagNodeColors(t)} title="" />
          </div>
        ) : null}
        {nodes.length === 0 && tasks.length === 0 ? (
          <antd.Typography.Text style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("该项目暂无任务——任务在群聊中登记或经 projectflow 创建后显示")}
          </antd.Typography.Text>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {tasks.map((td, i) => {
              const tm = statusMeta(td.status || "unknown");
              return (
                <div
                  key={td.task_id || i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 8px",
                    borderRadius: 6,
                    border: `1px solid ${t.border}`,
                    background: t.cardBg,
                    minWidth: 0,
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
            {tasks.length === 0 && nodes.length > 0 ? (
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
