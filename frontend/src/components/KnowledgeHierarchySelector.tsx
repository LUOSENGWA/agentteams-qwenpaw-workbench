import type * as ReactNS from "react";

import type { KnowledgeScope } from "../lib/kbProbe";
import {
  groupHierarchyChildrenByKind,
  hierarchyAggregateNextScopes,
  hierarchyNodeHasUsableContent,
  hierarchyNodeOwnScopeSelectable,
  hierarchyNodeStatus,
  hierarchyPathForScope,
  hierarchyRootLabel,
  isHierarchyContainerNode,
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
  aggregateNode: KnowledgeHierarchyNode | null;
  onAggregate: (node: KnowledgeHierarchyNode) => void;
  onClearAggregate: () => void;
}

/**
 * Cascading KB navigation: one Select per relationship level.
 *
 * From the concrete-object level onward each selected row can aggregate its
 * immediate next level: the direct children whose own scopes exist in
 * /knowledge/scopes and match the current data plane.  While a row is
 * aggregating, that row's next-level and deeper selectors are disabled; the
 * active row remains the sole place to turn aggregation off.  human rows never
 * aggregate.  human/team/project containers stay navigable even without their
 * own readable scope; only leaf scopes without an openable own scope (and
 * project_node) are disabled.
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
  aggregateNode,
  onAggregate,
  onClearAggregate,
}: KnowledgeHierarchySelectorProps) {
  const tr = useT();
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const chain = React.useMemo(
    () => hierarchyPathForScope(hierarchy, root, selectedNodeScope),
    [hierarchy, root, selectedNodeScope],
  );
  const rootNodes = hierarchy[root];
  const aggregateActive = aggregateNode !== null;
  const aggregateIndex = aggregateNode ? chain.indexOf(aggregateNode) : -1;
  const rowBlocked = (rowIndex: number): boolean =>
    aggregateActive &&
    (aggregateIndex < 0 || rowIndex > aggregateIndex);

  const statusSuffix = (status: ReturnType<typeof hierarchyNodeStatus>): string => {
    if (status === "unindexed") return ` · ${tr("未索引")}`;
    if (status === "unreadable") return ` · ${tr("不可读")}`;
    if (status === "display_only") return ` · ${tr("仅展示")}`;
    return "";
  };
  const nodeLabel = (node: KnowledgeHierarchyNode): string => {
    const nodePlane = node.dataPlane === "reme" ? "ReMe" : "PC";
    if (isHierarchyContainerNode(node)) {
      const ownOpenable = hierarchyNodeOwnScopeSelectable(
        node,
        scopesMap,
        plane,
      );
      return `${node.label || node.id} · ${nodePlane}${ownOpenable ? "" : ` · ${tr("仅分组")}`}`;
    }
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

  const rowStyle = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    minWidth: 0,
  } as const;
  const rowLabel = (text: string) => (
    <antd.Typography.Text
      type="secondary"
      style={{ fontSize: 12, flex: "0 0 auto" }}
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

  const renderAggregateToggle = (
    node: KnowledgeHierarchyNode,
    rowIndex: number,
  ) => {
    if (!isHierarchyNodeAggregatable(node)) return null;
    if (node.children.length === 0) return null;
    const nextScopes = hierarchyAggregateNextScopes(node, scopesMap, plane);
    const active = aggregateNode === node;
    const blocked = rowBlocked(rowIndex);
    const toggleDisabled =
      !active && (!nextScopes.length || blocked);
    return (
      <antd.Button
        size="small"
        type={active ? "primary" : "default"}
        disabled={toggleDisabled}
        aria-pressed={active}
        data-aggregate-node={node.id}
        style={{ flexShrink: 0 }}
        onClick={() => {
          if (active) onClearAggregate();
          else onAggregate(node);
        }}
      >
        {active ? tr("聚合中") : tr("聚合")}
      </antd.Button>
    );
  };

  const mainSelectStyle = {
    flex: "1 1 260px",
    minWidth: 0,
    maxWidth: "100%",
  } as const;
  const shortSelectStyle = {
    flex: "0 1 180px",
    minWidth: 0,
    maxWidth: "100%",
  } as const;

  return (
    <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
      <div style={rowStyle}>
        {rowLabel(tr("数据面"))}
        <antd.Select
          style={shortSelectStyle}
          showSearch
          optionFilterProp="label"
          value={plane}
          onChange={(value: KnowledgePlaneFilter) => onPlaneChange(value)}
          options={planeOptions}
        />
      </div>
      <div style={rowStyle}>
        {rowLabel(tr("归属"))}
        <antd.Select
          style={shortSelectStyle}
          showSearch
          optionFilterProp="label"
          value={root}
          onChange={(value: KnowledgeHierarchyRoot) => onRootChange(value)}
          options={rootSelectOptions}
        />
      </div>

      {rootNodes.length === 0 ? (
        emptyHint(tr("该入口下没有可见资源"))
      ) : (
        <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
          <div style={rowStyle}>
            {rowLabel(tr(hierarchyRootLabel(root)))}
            <antd.Select
              style={mainSelectStyle}
              showSearch
              optionFilterProp="label"
              value={rootValue >= 0 ? rootValue : undefined}
              disabled={rowBlocked(0)}
              placeholder={tr("选择对象")}
              onChange={(value: number | undefined) => {
                if (typeof value !== "number") return;
                const node = rootNodes[value];
                if (node) onSelectNode(node);
              }}
              options={rootNodeOptions}
            />
            {chain[0] ? renderAggregateToggle(chain[0], 0) : null}
          </div>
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
          <div
            key={`${parent.kind}:${parent.id}:${index}`}
            style={{ display: "grid", gap: 4, minWidth: 0 }}
          >
            <div style={rowStyle}>
              {rowLabel(tr("下一级"))}
              <antd.Select
                style={mainSelectStyle}
                showSearch
                optionFilterProp="label"
                value={childValue >= 0 ? childValue : undefined}
                disabled={rowBlocked(index + 1)}
                placeholder={tr("选择下一级")}
                onChange={(value: number | undefined) => {
                  if (typeof value !== "number") return;
                  const node = parent.children[value];
                  if (node) onSelectNode(node);
                }}
                options={options}
              />
              {selectedChild
                ? renderAggregateToggle(selectedChild, index + 1)
                : null}
            </div>
            {!childUsable ? (
              emptyHint(tr("当前数据面下没有可打开的知识库 scope"))
            ) : null}
          </div>
        );
      })}

      {chain.length > 0 ? (
        <antd.Typography.Text
          type="secondary"
          style={{
            fontSize: 11,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={chain.map((node) => node.label || node.id).join(" / ")}
        >
          {tr("当前路径")}: {chain.map((node) => node.label || node.id).join(" / ")}
        </antd.Typography.Text>
      ) : null}
    </div>
  );
}
