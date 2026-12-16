import type * as ReactNS from "react";

import type { KnowledgeScope } from "../lib/kbProbe";
import {
  groupHierarchyChildrenByKind,
  hierarchyAggregateScopes,
  hierarchyNodeStatus,
  hierarchyPathForScope,
  hierarchyRootLabel,
  isHierarchyNodeAggregatable,
  isHierarchyNodeSelectable,
  scopeById,
  type KnowledgeHierarchy,
  type KnowledgeHierarchyNode,
  type KnowledgeHierarchyRoot,
} from "../lib/knowledgeHierarchy";
import { useT } from "../i18n";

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
  onAggregate: (node: KnowledgeHierarchyNode) => void;
  onClearAggregate: () => void;
}

/**
 * Cascading KB navigation: one Select per relationship level.
 *
 * Level 1 = entry kind (teams / humans / projects); level 2 = the concrete
 * root object; deeper levels appear only when the current node has children.
 * The current scope is the deepest selected node with a scopeId.  Hierarchy
 * nodes are intersected with /knowledge/scopes: unavailable nodes are
 * disabled, and project_node is display-only.  Aggregation is offered for
 * the deepest selected node when it is aggregatable (team/project/agent).
 */
export default function KnowledgeHierarchySelector({
  hierarchy,
  scopes,
  root,
  onRootChange,
  selectedScope,
  onSelectScope,
  aggregateActive,
  onAggregate,
  onClearAggregate,
}: KnowledgeHierarchySelectorProps) {
  const tr = useT();
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const chain = React.useMemo(
    () => hierarchyPathForScope(hierarchy, root, selectedScope),
    [hierarchy, root, selectedScope],
  );
  const current = chain.length > 0 ? chain[chain.length - 1] : null;
  const rootNodes = hierarchy[root];
  const selectDisabled = aggregateActive;

  const statusSuffix = (status: ReturnType<typeof hierarchyNodeStatus>): string => {
    if (status === "unindexed") return ` · ${tr("未索引")}`;
    if (status === "unreadable") return ` · ${tr("不可读")}`;
    if (status === "display_only") return ` · ${tr("仅展示")}`;
    return "";
  };
  const nodeLabel = (node: KnowledgeHierarchyNode): string => {
    const plane = node.dataPlane === "reme" ? "ReMe" : "PC";
    return `${node.label || node.id} · ${plane}${statusSuffix(
      hierarchyNodeStatus(node, scopesMap),
    )}`;
  };
  const disabled = (node: KnowledgeHierarchyNode): boolean =>
    !isHierarchyNodeSelectable(node, scopesMap);

  const rootSelectOptions = ROOTS.map((item) => ({
    value: item,
    label: tr(hierarchyRootLabel(item)),
  }));
  const rootNodeOptions = rootNodes.map((node, index) => ({
    value: index,
    label: nodeLabel(node),
    disabled: disabled(node),
  }));
  const rootSelectable = rootNodes.some((node) => !disabled(node));
  const rootValue = chain[0] ? rootNodes.indexOf(chain[0]) : -1;

  const rowLabel = (text: string) => (
    <antd.Typography.Text
      type="secondary"
      style={{ fontSize: 12, width: 64, flexShrink: 0 }}
    >
      {text}
    </antd.Typography.Text>
  );
  const emptyHint = (text: string) => (
    <antd.Typography.Text type="secondary" style={{ fontSize: 11 }}>
      {text}
    </antd.Typography.Text>
  );

  const getNextOptions = (parent: KnowledgeHierarchyNode) => {
    const groups = groupHierarchyChildrenByKind(parent.children);
    return groups.map((group) => ({
      label: tr(group.label),
      options: group.nodes.map((node) => ({
        value: parent.children.indexOf(node),
        label: nodeLabel(node),
        disabled: disabled(node),
      })),
    }));
  };

  const currentSelectable =
    !!current &&
    isHierarchyNodeSelectable(current, scopesMap) &&
    isHierarchyNodeAggregatable(current);
  const aggregateScopes =
    current && isHierarchyNodeAggregatable(current)
      ? hierarchyAggregateScopes(current, scopesMap)
      : [];
  const canAggregate = currentSelectable && aggregateScopes.length > 0;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {rowLabel(tr("归属"))}
        <antd.Select
          style={{ width: 170 }}
          showSearch
          optionFilterProp="label"
          value={root}
          disabled={selectDisabled}
          onChange={(value: KnowledgeHierarchyRoot) => onRootChange(value)}
          options={rootSelectOptions}
        />
      </div>

      {rootNodes.length === 0 ? (
        emptyHint(tr("该入口下没有可见资源"))
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {rowLabel(tr(hierarchyRootLabel(root)))}
          <antd.Select
            style={{ minWidth: 300 }}
            showSearch
            optionFilterProp="label"
            value={rootValue >= 0 ? rootValue : undefined}
            disabled={selectDisabled}
            placeholder={tr("选择对象")}
            onChange={(value: number | undefined) => {
              if (typeof value !== "number") return;
              const node = rootNodes[value];
              if (node && node.scopeId) onSelectScope(node.scopeId);
            }}
            options={rootNodeOptions}
          />
          {!rootSelectable ? (
            emptyHint(tr("没有可打开的知识库 scope（未索引或不可读）"))
          ) : null}
        </div>
      )}

      {chain.map((parent, index) => {
        if (parent.children.length === 0) return null;
        const selectedChild = chain[index + 1] || null;
        const options = getNextOptions(parent);
        const childSelectable = parent.children.some((node) => !disabled(node));
        const childValue = selectedChild
          ? parent.children.indexOf(selectedChild)
          : -1;
        return (
          <div key={`${parent.kind}:${parent.id}:${index}`} style={{ display: "grid", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {rowLabel(tr("下一级"))}
              <antd.Select
                style={{ minWidth: 300 }}
                showSearch
                optionFilterProp="label"
                value={childValue >= 0 ? childValue : undefined}
                disabled={selectDisabled}
                placeholder={tr("选择下一级")}
                onChange={(value: number | undefined) => {
                  if (typeof value !== "number") return;
                  const node = parent.children[value];
                  if (node && node.scopeId) onSelectScope(node.scopeId);
                }}
                options={options}
              />
            </div>
            {!childSelectable ? (
              emptyHint(tr("没有可打开的知识库 scope（未索引或不可读）"))
            ) : null}
          </div>
        );
      })}

      {chain.length > 0 || aggregateActive ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {chain.length > 0 ? (
            <antd.Typography.Text
              type="secondary"
              style={{ fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              title={chain.map((node) => node.label || node.id).join(" / ")}
            >
              {tr("当前路径")}: {chain.map((node) => node.label || node.id).join(" / ")}
            </antd.Typography.Text>
          ) : null}
          {aggregateActive ? (
            <>
              <antd.Tag color="processing" style={{ margin: 0 }}>
                {tr("聚合中")}
              </antd.Tag>
              <antd.Button size="small" onClick={onClearAggregate}>
                {tr("退出聚合")}
              </antd.Button>
            </>
          ) : current && isHierarchyNodeAggregatable(current) ? (
            <antd.Button
              size="small"
              disabled={!canAggregate}
              onClick={() => {
                if (canAggregate) onAggregate(current);
              }}
            >
              {tr("聚合")}
            </antd.Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
