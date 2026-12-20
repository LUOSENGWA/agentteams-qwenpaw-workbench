// 窄栏项目树的缩进列表渲染：顶部根项目，逐层缩进；原生纵向滚动，不进行
// 画布缩放/平移。数据与 AggregateTopology 共用 buildAggTree，房间层显式保留。
import type * as ReactNS from "react";
import type { WorkflowEvent } from "../api";
import type { ThemeColors } from "../theme";
import { statusMeta } from "./helpers";
import { buildAggTree } from "./AggregateTopology";
import type { AggNode } from "./aggregateLayout";
import {
  aggregateDefaultExpanded,
  aggregateListRows,
  aggregateTreeRoots,
} from "./aggregateTreeList";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export type AggregateTreeListProps = {
  events: WorkflowEvent[];
  t: ThemeColors;
  tr: (k: string) => string;
  onOpenProject?: (runId: string) => void;
  onOpenRoom?: (roomId: string) => void;
  onSelectTask?: (taskId: string) => void;
};

function kindLabel(kind: AggNode["kind"], tr: (k: string) => string): string {
  if (kind === "project") return tr("项目");
  if (kind === "subproject") return tr("任务组");
  if (kind === "room") return tr("群");
  return tr("工作流");
}

export function AggregateTreeList(props: AggregateTreeListProps) {
  const { events, t, tr, onOpenProject, onOpenRoom, onSelectTask } = props;
  const nodes = React.useMemo(
    () => buildAggTree(events, [], undefined, false),
    [events],
  );
  const roots = React.useMemo(() => aggregateTreeRoots(nodes), [nodes]);
  const rootKey = roots.join("|");
  const defaultExpanded = React.useMemo(
    () => aggregateDefaultExpanded(nodes, roots, 1),
    [nodes, roots],
  );
  const [expanded, setExpanded] = React.useState<Set<string>>(
    () => new Set(defaultExpanded),
  );
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const lastRootKeyRef = React.useRef(rootKey);
  const treeRef = React.useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (lastRootKeyRef.current === rootKey) return;
    lastRootKeyRef.current = rootKey;
    setExpanded(new Set(defaultExpanded));
    setSelectedId(null);
    setHoverId(null);
  }, [rootKey, defaultExpanded]);

  const rows = React.useMemo(
    () => aggregateListRows(nodes, expanded),
    [nodes, expanded],
  );
  React.useEffect(() => {
    const id = pendingFocusRef.current;
    if (!id) return;
    pendingFocusRef.current = null;
    const buttons = treeRef.current?.querySelectorAll<HTMLButtonElement>('[role="treeitem"]');
    const target = buttons ? Array.from(buttons).find((b) => b.dataset.nodeId === id) : null;
    target?.focus();
  }, [rows]);
  const allExpandableIds = React.useMemo(
    () =>
      Array.from(nodes.values())
        .filter((n) => n.children.length > 0)
        .map((n) => n.id),
    [nodes],
  );

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activate = (n: AggNode) => {
    setSelectedId(n.id);
    if (n.kind === "workflow") {
      if (n.taskId) onSelectTask?.(n.taskId);
      return;
    }
    if (n.children.length > 0) toggle(n.id);
  };

  const openSecondary = (n: AggNode) => {
    if (n.kind === "project" && onOpenProject) {
      onOpenProject(n.projectId);
    } else if (n.kind === "room" && n.roomId && onOpenRoom) {
      onOpenRoom(n.roomId);
    }
  };

  const focusRow = (id: string) => {
    const buttons = treeRef.current?.querySelectorAll<HTMLButtonElement>('[role="treeitem"]');
    const target = buttons ? Array.from(buttons).find((b) => b.dataset.nodeId === id) : null;
    target?.focus();
  };

  const handleRowKey = (e: ReactNS.KeyboardEvent<HTMLButtonElement>, n: AggNode) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End" &&
        e.key !== "ArrowRight" && e.key !== "ArrowLeft") {
      return;
    }
    e.preventDefault();
    const buttons = treeRef.current?.querySelectorAll<HTMLButtonElement>('[role="treeitem"]');
    const list = buttons ? Array.from(buttons) : [];
    const at = list.indexOf(e.currentTarget);
    if (e.key === "ArrowDown") {
      list[Math.min(list.length - 1, at + 1)]?.focus();
      return;
    }
    if (e.key === "ArrowUp") {
      list[Math.max(0, at - 1)]?.focus();
      return;
    }
    if (e.key === "Home") {
      list[0]?.focus();
      return;
    }
    if (e.key === "End") {
      list[list.length - 1]?.focus();
      return;
    }
    const hasChildren = n.children.length > 0;
    if (e.key === "ArrowRight") {
      if (!hasChildren) return;
      if (!expanded.has(n.id)) {
        pendingFocusRef.current = n.children[0];
        setExpanded((prev) => new Set(prev).add(n.id));
      } else {
        focusRow(n.children[0]);
      }
      return;
    }
    if (e.key === "ArrowLeft") {
      if (hasChildren && expanded.has(n.id)) {
        setExpanded((prev) => {
          const next = new Set(prev);
          next.delete(n.id);
          return next;
        });
      } else if (n.parent) {
        focusRow(n.parent);
      }
    }
  };

  return (
    <div data-testid="agg-tree-list">
      <style>{
        ".agg-tree-row:focus-visible { outline: 2px solid var(--app-accent, #FF7F16); outline-offset: 1px; }"
      }</style>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginBottom: 4,
          minHeight: 24,
          fontSize: 11,
          color: t.textSecondary,
        }}
      >
        <span title={tr("项目 → 任务组 → 群 → 工作流")}>{tr("包含关系")}</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          onClick={() => setExpanded(new Set(allExpandableIds))}
          style={{
            border: "1px solid " + t.border,
            background: "transparent",
            borderRadius: 5,
            cursor: "pointer",
            padding: "1px 5px",
            fontSize: 10,
            color: t.textSecondary,
          }}
        >
          {tr("展开全部")}
        </button>
        <button
          type="button"
          onClick={() => setExpanded(new Set())}
          style={{
            border: "1px solid " + t.border,
            background: "transparent",
            borderRadius: 5,
            cursor: "pointer",
            padding: "1px 5px",
            fontSize: 10,
            color: t.textSecondary,
          }}
        >
          {tr("收起全部")}
        </button>
      </div>
      <div ref={treeRef} role="tree" aria-label={tr("包含关系")} style={{ display: "flex", flexDirection: "column" }}>
        {rows.map(({ node: n, depth }) => {
          const sm = statusMeta(n.status);
          const hasChildren = n.children.length > 0;
          const isOpen = expanded.has(n.id);
          const isSel = selectedId === n.id;
          const isHover = hoverId === n.id;
          const label = tr(n.label);
          const title = n.label + (n.sub ? " · " + n.sub : "");
          return (
            <button
              key={n.id}
              type="button"
              className="agg-tree-row"
              role="treeitem"
              aria-level={depth + 1}
              aria-expanded={hasChildren ? isOpen : undefined}
              aria-selected={isSel}
              aria-label={`${label} · ${kindLabel(n.kind, tr)} · ${sm.label}`}
              data-node-id={n.id}
              title={title}
              onClick={() => activate(n)}
              onDoubleClick={() => openSecondary(n)}
              onKeyDown={(e) => handleRowKey(e, n)}
              onMouseEnter={() => setHoverId(n.id)}
              onMouseLeave={() => setHoverId((v) => (v === n.id ? null : v))}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 5,
                width: "100%",
                minHeight: 42,
                marginBottom: 2,
                padding: "5px 7px",
                paddingLeft: 6 + depth * 16,
                border: "1px solid " + (isHover ? t.border : "transparent"),
                borderRadius: 6,
                background: isSel ? t.accentBg : "transparent",
                color: t.text,
                cursor: "pointer",
                textAlign: "left",
                fontFamily: "inherit",
                fontSize: 11.5,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  flexShrink: 0,
                  paddingTop: 1,
                  fontSize: 9,
                  color: t.textSecondary,
                }}
              >
                {hasChildren ? (isOpen ? "▾" : "▸") : ""}
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  marginTop: 4,
                  borderRadius: 4,
                  background: sm.color,
                  flexShrink: 0,
                }}
              />
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    fontWeight: n.kind === "project" ? 700 : 500,
                  }}
                >
                  {label}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    color: t.textSecondary,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span style={{ color: sm.color }}>{sm.label}</span>
                  {" · "}
                  {kindLabel(n.kind, tr)}
                </span>
              </span>
              {hasChildren ? (
                <span
                  style={{
                    flexShrink: 0,
                    marginTop: 1,
                    padding: "0 5px",
                    borderRadius: 8,
                    background: t.cardBg,
                    color: t.textSecondary,
                    fontSize: 10,
                    lineHeight: "16px",
                  }}
                >
                  {n.children.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
