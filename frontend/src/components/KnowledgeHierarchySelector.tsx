import type * as ReactNS from "react";

import type { KnowledgeScope } from "../lib/kbProbe";
import {
  flattenKnowledgeHierarchy,
  hierarchyAggregateScopes,
  hierarchyKindLabel,
  hierarchyNodeStatus,
  hierarchyRootLabel,
  hierarchyRootNodes,
  isHierarchyNodeAggregatable,
  isHierarchyNodeSelectable,
  scopeById,
  type KnowledgeHierarchy,
  type KnowledgeHierarchyNode,
  type KnowledgeHierarchyRoot,
} from "../lib/knowledgeHierarchy";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const ROOTS: KnowledgeHierarchyRoot[] = ["teams", "humans", "projects"];

export interface KnowledgeHierarchySelectorProps {
  hierarchy: KnowledgeHierarchy;
  scopes: KnowledgeScope[];
  root: KnowledgeHierarchyRoot;
  onRootChange: (root: KnowledgeHierarchyRoot) => void;
  selectedScope: string;
  onSelectScope: (scopeId: string) => void;
  aggregateActive: boolean;
  aggregateKey: string;
  onAggregate: (node: KnowledgeHierarchyNode, key: string) => void;
  onClearAggregate: () => void;
}

/**
 * Relationship-tree entry for KB navigation.  Nodes are the controller's
 * hierarchy; read ACL / indexed state comes from /knowledge/scopes.  Only an
 * available (readable + indexed) node can be selected.  The aggregate action
 * is rendered only on aggregatable=true team/project/agent nodes.
 */
export default function KnowledgeHierarchySelector({
  hierarchy,
  scopes,
  root,
  onRootChange,
  selectedScope,
  onSelectScope,
  aggregateActive,
  aggregateKey,
  onAggregate,
  onClearAggregate,
}: KnowledgeHierarchySelectorProps) {
  const tr = useT();
  const t = useThemeColors();
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const nodes = hierarchyRootNodes(hierarchy, root);
  const flat = React.useMemo(() => flattenKnowledgeHierarchy(nodes), [nodes]);

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <antd.Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {tr("入口")}
        </antd.Typography.Text>
        {ROOTS.map((item) => {
          const active = item === root;
          return (
            <antd.Button
              key={item}
              size="small"
              type={active ? "primary" : "default"}
              onClick={() => onRootChange(item)}
              aria-pressed={active}
            >
              {tr(hierarchyRootLabel(item))} ({hierarchy[item].length})
            </antd.Button>
          );
        })}
        {aggregateActive ? (
          <antd.Button size="small" onClick={onClearAggregate}>
            {tr("退出聚合")}
          </antd.Button>
        ) : null}
      </div>

      {root === "projects" && !hierarchy.projectNodesAvailable ? (
        <antd.Typography.Text type="secondary" style={{ fontSize: 11 }}>
          {tr("项目节点数据源未配置，项目仅展示项目与智能体。")}
        </antd.Typography.Text>
      ) : null}

      <div
        style={{
          border: `1px solid ${t.border}`,
          borderRadius: 8,
          maxHeight: 360,
          overflow: "auto",
          padding: 4,
        }}
      >
        {flat.length === 0 ? (
          <div style={{ fontSize: 12, color: t.textSecondary, padding: 8 }}>
            {tr("该入口下没有可见资源")}
          </div>
        ) : (
          flat.map(({ key, node, depth }) => {
            const status = hierarchyNodeStatus(node, scopesMap);
            const selectable = isHierarchyNodeSelectable(node, scopesMap);
            const aggregatable = isHierarchyNodeAggregatable(node);
            const aggregateScopes = aggregatable
              ? hierarchyAggregateScopes(node, scopesMap)
              : [];
            const canAggregate = aggregatable && aggregateScopes.length > 0;
            const isActiveAggregate = aggregateActive && aggregateKey === key;
            const selected =
              !!node.scopeId && node.scopeId === selectedScope && !aggregateActive;
            const kindLabel = tr(hierarchyKindLabel(node.kind));
            const statusLabel =
              status === "unreadable"
                ? tr("不可读")
                : status === "unindexed"
                  ? tr("未索引")
                  : status === "display_only"
                    ? tr("仅展示")
                    : "";
            const meta = node.nodeType || node.role || "";
            return (
              <div
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  paddingLeft: depth * 14 + 2,
                  paddingRight: 2,
                  borderRadius: 6,
                  background: selected
                    ? "color-mix(in srgb, var(--app-accent, #FF7F16) 10%, transparent)"
                    : undefined,
                }}
              >
                <button
                  type="button"
                  data-node-key={key}
                  disabled={!selectable || aggregateActive}
                  onClick={() => {
                    if (selectable && node.scopeId) onSelectScope(node.scopeId);
                  }}
                  title={
                    node.scopeId
                      ? `${node.scopeId}${node.accessibleTeams?.length ? ` · ${node.accessibleTeams.join(", ")}` : ""}`
                      : undefined
                  }
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flex: 1,
                    minWidth: 0,
                    padding: "4px 6px",
                    border: "none",
                    borderRadius: 6,
                    background: "transparent",
                    color: selectable ? t.text : t.textSecondary,
                    cursor:
                      selectable && !aggregateActive ? "pointer" : "default",
                    font: "inherit",
                    textAlign: "left",
                    opacity: selectable ? 1 : 0.62,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      flexShrink: 0,
                    }}
                  >
                    {kindLabel}
                  </span>
                  <span
                    style={{
                      fontSize: 12.5,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    {node.label || node.id}
                  </span>
                  {meta ? (
                    <span
                      style={{
                        fontSize: 11,
                        color: t.textSecondary,
                        flexShrink: 0,
                      }}
                    >
                      {meta}
                    </span>
                  ) : null}
                  <antd.Tag style={{ margin: 0, flexShrink: 0 }}>
                    {node.dataPlane === "reme" ? "ReMe" : "PC"}
                  </antd.Tag>
                  {statusLabel ? (
                    <antd.Tag
                      color={
                        status === "unreadable"
                          ? "red"
                          : status === "unindexed"
                            ? "orange"
                            : undefined
                      }
                      style={{ margin: 0, flexShrink: 0 }}
                    >
                      {statusLabel}
                    </antd.Tag>
                  ) : null}
                </button>
                {aggregatable ? (
                  <antd.Button
                    size="small"
                    data-node-key={key}
                    disabled={!canAggregate || isActiveAggregate}
                    onClick={() => {
                      if (canAggregate) onAggregate(node, key);
                    }}
                  >
                    {isActiveAggregate ? tr("聚合中") : tr("聚合")}
                  </antd.Button>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
