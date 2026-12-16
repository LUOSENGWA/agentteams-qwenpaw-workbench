import type * as ReactNS from "react";

import type { KnowledgeScope } from "../lib/kbProbe";
import {
  groupHierarchyChildrenByKind,
  hierarchyAggregateScopes,
  hierarchyNodeHasUsableContent,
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
import { knowledgePlaneFilterLabel } from "../lib/knowledgeService";
import type { KnowledgePlaneFilter } from "../lib/knowledgeService";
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
  plane: KnowledgePlaneFilter;
  onPlaneChange: (plane: KnowledgePlaneFilter) => void;
  selectedNodeScope: string;
  onSelectNode: (node: KnowledgeHierarchyNode) => void;
  aggregateActive: boolean;
  onAggregate: (node: KnowledgeHierarchyNode) => void;
  onClearAggregate: () => void;
}

/**
 * Cascading KB navigation: one Select per relationship level.
 *
 * Data plane (all / PC / ReMe) filters which own scopes are openable and
 * which scopes enter aggregation.  human/team/project containers stay
 * navigable even when they have no readable own scope; only leaf scopes
 * without an openable own scope (and project_node) are disabled.  The
 * deepest selected node drives the aggregate action.
 */
export default function KnowledgeHierarchySelector({
  hierarchy,
  scopes,
  root,
  onRootChange,
  plane,
  onPlaneChange,
  selectedNodeScope,
  onSelectNode,
  aggregateActive,
  onAggregate,
  onClearAggregate,
}: KnowledgeHierarchySelectorProps) {
  const tr = useT();
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const chain = React.useMemo(
    () => hierarchyPathForScope(hierarchy, root, selectedNodeScope),
    [hierarchy, root, selectedNodeScope],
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
    const nodePlane = node.dataPlane === "reme" ? "ReMe" : "PC";
    const status = hierarchyNodeStatus(node, scopesMap);
    const planeFiltered =
      status === "available" &&
      plane !== "all" &&
      node.dataPlane !== plane &&
      !isHierarchyNodeSelectable(node, scopesMap, plane)
        ? ` · ${tr("当前数据面不可选")}`
        : "";
    return `${node.label || node.id} · ${nodePlane}${statusSuffix(status)}${planeFiltered}`;
  };
  const disabled = (node: KnowledgeHierarchyNode): boolean =>
    !isHierarchyNodeSelectable(node, scopesMap, plane);

  const rootSelectOptions = ROOTS.map((item) => ({
    value: item,
    label: tr(hierarchyRootLabel(item)),
  }));
  const planeOptions = (["all", "pc", "reme"] as KnowledgePlaneFilter[]).map(
    (item) => ({ value: item, label: tr(knowledgePlaneFilterLabel(item)) }),
  );
  const rootNodeOptions = rootNodes.map((node, index) => ({
    value: index,
    label: nodeLabel(node),
    disabled: disabled(node),
  }));
  const rootUsable = rootNodes.some((node) =>
    hierarchyNodeHasUsableContent(node, scopesMap, plane),
  );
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

  const aggregateScopes =
    current && isHierarchyNodeAggregatable(current)
      ? hierarchyAggregateScopes(current, scopesMap, plane)
      : [];
  const canAggregate =
    !!current &&
    isHierarchyNodeAggregatable(current) &&
    aggregateScopes.length > 0;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {rowLabel(tr("数据面"))}
        <antd.Select
          style={{ width: 130 }}
          showSearch
          optionFilterProp="label"
          value={plane}
          disabled={selectDisabled}
          onChange={(value: KnowledgePlaneFilter) => onPlaneChange(value)}
          options={planeOptions}
        />
      </div>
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
              if (node) onSelectNode(node);
            }}
            options={rootNodeOptions}
          />
          {!rootUsable ? (
            emptyHint(tr("当前数据面下没有可打开的知识库 scope"))
          ) : null}
        </div>
      )}

      {chain.map((parent, index) => {
        if (parent.children.length === 0) return null;
        const selectedChild = chain[index + 1] || null;
        const options = getNextOptions(parent);
        const childUsable = parent.children.some((node) =>
          hierarchyNodeHasUsableContent(node, scopesMap, plane),
        );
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
                  if (node) onSelectNode(node);
                }}
                options={options}
              />
            </div>
            {!childUsable ? (
              emptyHint(tr("当前数据面下没有可打开的知识库 scope"))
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
