import type * as ReactNS from "react";
import type { ThemeColors } from "../theme";
import type { AggNode } from "./aggregateModel";
import {
  aggregateNodeAncestors,
  aggregateNodeDependencies,
  aggregateNodeRoomId,
  aggregateNodeTaskNodes,
  aggregateNodeTeamId,
} from "./aggregateNodeDetails";
import TruncatedId from "../components/TruncatedId";
import { shortActor } from "./helpers";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

type Tr = (key: string, vars?: Record<string, string | number>) => string;
type StatusInfo = { label: string; color: string };

export interface AggNodeInfoDrawerProps {
  node: AggNode;
  nodes: Map<string, AggNode>;
  t: ThemeColors;
  tr: Tr;
  kindOf: (node: AggNode) => string;
  statusOf: (node: AggNode) => StatusInfo;
  expanded: boolean;
  onClose: () => void;
  onToggleExpand: (id: string) => void;
  onOpenProject?: (projectId: string) => void;
  onOpenRoom?: (roomId: string) => void;
  onSelectTask?: (taskId: string) => void;
  onOpenNode?: (node: AggNode) => void;
}

function sectionLabelStyle(t: ThemeColors): ReactNS.CSSProperties {
  return {
    fontSize: 10.5,
    fontWeight: 600,
    color: t.textSecondary,
    marginBottom: 5,
  };
}

function pillStyle(
  t: ThemeColors,
  clickable: boolean,
): ReactNS.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
    padding: "2px 8px",
    borderRadius: 999,
    border: `1px solid ${t.border}`,
    background: t.popoverBg,
    color: t.text,
    fontSize: 11,
    lineHeight: 1.5,
    font: "inherit",
    cursor: clickable ? "pointer" : "default",
    textAlign: "left",
  };
}

function NodePill(props: {
  node: AggNode;
  t: ThemeColors;
  kindOf: AggNodeInfoDrawerProps["kindOf"];
  statusOf: AggNodeInfoDrawerProps["statusOf"];
  onClick?: () => void;
}) {
  const { node, t, kindOf, statusOf, onClick } = props;
  const kind = kindOf(node);
  const status = statusOf(node);
  const text = kind === status.label ? kind : `${kind} · ${status.label}`;
  const content = (
    <>
      <span
        aria-hidden="true"
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          background: status.color,
          flexShrink: 0,
        }}
      />
      <span
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {node.label}
      </span>
      <span style={{ color: t.textSecondary, flexShrink: 0 }}>{text}</span>
    </>
  );
  if (!onClick) {
    return <span style={pillStyle(t, false)}>{content}</span>;
  }
  return (
    <button
      type="button"
      style={pillStyle(t, true)}
      onClick={onClick}
      title={node.label}
    >
      {content}
    </button>
  );
}

export function AggNodeInfoDrawer(props: AggNodeInfoDrawerProps) {
  const {
    node,
    nodes,
    t,
    tr,
    kindOf,
    statusOf,
    expanded,
    onClose,
    onToggleExpand,
    onOpenProject,
    onOpenRoom,
    onSelectTask,
    onOpenNode,
  } = props;
  const kind = kindOf(node);
  const status = statusOf(node);
  const taskNodes = React.useMemo(
    () => aggregateNodeTaskNodes(node, nodes),
    [node, nodes],
  );
  const dependencies = React.useMemo(
    () => aggregateNodeDependencies(node, nodes),
    [node, nodes],
  );
  const ancestors = React.useMemo(
    () => aggregateNodeAncestors(node, nodes),
    [node, nodes],
  );
  const roomId = aggregateNodeRoomId(node, nodes);
  const teamId = aggregateNodeTeamId(node, nodes);
  const childCount = node.children.length;
  const taskCount = taskNodes.length;
  const dependencyCount = node.dependsOn?.length ?? 0;

  const statusCounts = React.useMemo(() => {
    const counts = new Map<
      string,
      { label: string; color: string; count: number }
    >();
    for (const task of taskNodes) {
      const statusInfo = statusOf(task);
      const key = `${statusInfo.label}\u0000${statusInfo.color}`;
      const current = counts.get(key);
      if (current) current.count += 1;
      else {
        counts.set(key, {
          label: statusInfo.label,
          color: statusInfo.color,
          count: 1,
        });
      }
    }
    return Array.from(counts.values());
  }, [taskNodes, statusOf]);

  const stats: Array<{ label: string; value: number }> = [];
  if (node.kind !== "workflow" && taskCount > 0) {
    stats.push({ label: tr("任务数"), value: taskCount });
  }
  if (childCount > 0) {
    stats.push({ label: tr("直接下级"), value: childCount });
  }
  if (dependencyCount > 0) {
    stats.push({ label: tr("依赖任务"), value: dependencyCount });
  }

  const actions: Array<{
    key: string;
    label: string;
    onClick: () => void;
    primary?: boolean;
  }> = [];
  if (node.kind === "workflow" && node.taskId && onSelectTask) {
    actions.push({
      key: "inspect",
      label: tr("任务巡检"),
      primary: true,
      onClick: () => {
        onClose();
        onSelectTask(node.taskId as string);
      },
    });
  } else if (node.kind === "project" && onOpenProject) {
    actions.push({
      key: "project",
      label: tr("打开项目"),
      primary: true,
      onClick: () => {
        onClose();
        onOpenProject(node.projectId);
      },
    });
  } else if (node.kind === "room" && roomId && onOpenRoom) {
    actions.push({
      key: "room",
      label: tr("打开房间"),
      primary: true,
      onClick: () => {
        onClose();
        onOpenRoom(roomId);
      },
    });
  }
  if (node.children.length > 0) {
    actions.push({
      key: "expand",
      label: expanded ? tr("收起子拓扑") : tr("展开子拓扑"),
      onClick: () => onToggleExpand(node.id),
    });
  }
  if (
    node.kind !== "project" &&
    node.kind !== "workflow" &&
    node.projectId &&
    onOpenProject
  ) {
    actions.push({
      key: "project",
      label: tr("打开项目"),
      onClick: () => {
        onClose();
        onOpenProject(node.projectId);
      },
    });
  }
  if (node.kind !== "room" && roomId && onOpenRoom) {
    actions.push({
      key: "room",
      label: tr("打开房间"),
      onClick: () => {
        onClose();
        onOpenRoom(roomId);
      },
    });
  }

  const idRows: Array<{ label: string; value?: string; idLabel: string }> = [
    { label: tr("项目 ID"), value: node.projectId, idLabel: tr("项目") },
    { label: tr("团队 ID"), value: teamId, idLabel: tr("团队") },
    { label: tr("房间 ID"), value: roomId, idLabel: tr("房间") },
    { label: tr("任务 ID"), value: node.taskId, idLabel: tr("任务") },
    { label: tr("节点 ID"), value: node.id, idLabel: tr("节点") },
  ];

  return (
    <antd.Drawer
      open
      onClose={onClose}
      width="min(480px, 100vw)"
      title={
        <span
          style={{
            fontSize: 14.5,
            fontWeight: 600,
            lineHeight: 1.4,
            overflowWrap: "anywhere",
          }}
        >
          {node.label}
        </span>
      }
      extra={
        <antd.Button size="small" onClick={onClose}>
          {tr("关闭")}
        </antd.Button>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: 12,
          fontSize: 12.5,
          minWidth: 0,
          overflowWrap: "anywhere",
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <antd.Tag style={{ margin: 0 }}>{kind}</antd.Tag>
          {kind !== status.label ? (
            <antd.Tag color={status.color} style={{ margin: 0 }}>
              {status.label}
            </antd.Tag>
          ) : null}
          {node.assignedTo ? (
            <antd.Tag style={{ margin: 0 }}>
              {tr("执行者")}: {shortActor(node.assignedTo)}
            </antd.Tag>
          ) : null}
        </div>
        {ancestors.length > 0 ? (
          <div style={{ fontSize: 11, color: t.textSecondary, lineHeight: 1.5 }}>
            {ancestors.map((ancestor) => ancestor.label).join(" › ")}
          </div>
        ) : null}
        {actions.length > 0 ? (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {actions.map((action) => (
              <antd.Button
                key={action.key}
                size="small"
                type={action.primary ? "primary" : "default"}
                onClick={action.onClick}
              >
                {action.label}
              </antd.Button>
            ))}
          </div>
        ) : null}
        {node.summary ? (
          <div>
            <div style={sectionLabelStyle(t)}>{tr("摘要")}</div>
            <div
              style={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                lineHeight: 1.6,
                maxHeight: 180,
                overflowY: "auto",
                padding: 8,
                border: `1px solid ${t.border}`,
                borderRadius: 6,
                background: t.popoverBg,
              }}
            >
              {node.summary}
            </div>
          </div>
        ) : null}
        {stats.length > 0 ? (
          <div>
            <div style={sectionLabelStyle(t)}>{tr("概览")}</div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(94px, 1fr))",
                gap: 6,
              }}
            >
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    border: `1px solid ${t.border}`,
                    borderRadius: 6,
                    padding: "6px 8px",
                    background: t.cardBg,
                  }}
                >
                  <div style={{ fontSize: 10.5, color: t.textSecondary }}>
                    {stat.label}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {node.kind !== "workflow" && statusCounts.length > 0 ? (
          <div>
            <div style={sectionLabelStyle(t)}>{tr("状态分布")}</div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {statusCounts.map((statusCount) => (
                <antd.Tag
                  key={statusCount.label}
                  color={statusCount.color}
                  style={{ margin: 0 }}
                >
                  {statusCount.label} · {statusCount.count}
                </antd.Tag>
              ))}
            </div>
          </div>
        ) : null}
        {dependencies.length > 0 ? (
          <div>
            <div style={sectionLabelStyle(t)}>{tr("依赖任务")}</div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {dependencies.map((dependency) =>
                dependency.node ? (
                  <NodePill
                    key={dependency.taskId}
                    node={dependency.node}
                    t={t}
                    kindOf={kindOf}
                    statusOf={statusOf}
                    onClick={
                      onOpenNode
                        ? () => onOpenNode(dependency.node as AggNode)
                        : undefined
                    }
                  />
                ) : (
                  <span key={dependency.taskId} style={pillStyle(t, false)}>
                    <span style={{ color: t.textSecondary }}>
                      {dependency.taskId}
                    </span>
                  </span>
                ),
              )}
            </div>
          </div>
        ) : null}
        {childCount > 0 ? (
          <div>
            <div style={sectionLabelStyle(t)}>{tr("直接下级")}</div>
            <div
              style={{
                display: "grid",
                gap: 2,
                maxHeight: 236,
                overflowY: "auto",
                paddingRight: 2,
              }}
            >
              {node.children.map((childId) => {
                const child = nodes.get(childId);
                if (!child) return null;
                const content = (
                  <>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        background: statusOf(child).color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        textAlign: "left",
                      }}
                    >
                      {child.label}
                    </span>
                    <span
                      style={{
                        color: t.textSecondary,
                        fontSize: 10.5,
                        flexShrink: 0,
                      }}
                    >
                      {kindOf(child) === statusOf(child).label
                        ? kindOf(child)
                        : `${kindOf(child)} · ${statusOf(child).label}`}
                    </span>
                  </>
                );
                return onOpenNode ? (
                  <antd.Button
                    key={childId}
                    type="text"
                    size="small"
                    onClick={() => onOpenNode(child)}
                    style={{
                      height: "auto",
                      padding: "3px 6px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-start",
                      gap: 6,
                      fontSize: 12,
                      textAlign: "left",
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      {content}
                    </span>
                  </antd.Button>
                ) : (
                  <div
                    key={childId}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "3px 6px",
                      fontSize: 12,
                    }}
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
        <details style={{ fontSize: 12 }}>
          <summary
            style={{
              cursor: "pointer",
              color: t.textSecondary,
              fontSize: 11,
            }}
          >
            {tr("技术信息")}
          </summary>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "78px minmax(0, 1fr)",
              gap: "6px 8px",
              alignItems: "center",
              marginTop: 8,
            }}
          >
            {idRows.map((row) =>
              row.value ? (
                <React.Fragment key={row.label}>
                  <span style={{ color: t.textSecondary }}>{row.label}</span>
                  <span style={{ minWidth: 0 }}>
                    <TruncatedId value={row.value} label={row.idLabel} />
                  </span>
                </React.Fragment>
              ) : null,
            )}
          </div>
        </details>
      </div>
    </antd.Drawer>
  );
}
