import type * as ReactNS from "react";

import type { KnowledgeScope } from "../lib/kbProbe";
import {
  groupHierarchyChildrenByKind,
  hierarchyAggregateScopes,
  hierarchyNodeHasUsableContent,
  hierarchyNodeKey,
  hierarchyNodePlaneInfo,
  hierarchyNodeStatus,
  hierarchyPathForKey,
  hierarchyRootLabel,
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
  /** Project ids in the Projects tab sort order (recent / name / custom). */
  projectOrder?: string[];
  /** Full root-to-node cascade key (node keys, not scope ids). */
  selectedNodeKey: string;
  onSelectNode: (node: KnowledgeHierarchyNode, key: string) => void;
  aggregateNode: KnowledgeHierarchyNode | null;
  onAggregate: (node: KnowledgeHierarchyNode) => void;
  onClearAggregate: () => void;
}

/**
 * Cascading KB navigation: one Select per relationship level.
 *
 * Every selected level (including human, team, project, project_node and
 * agent) can aggregate all scopes in its subtree that match the active data
 * plane, including its own scope when it matches.  The toggle count is the
 * size of that deduplicated set.  While a row is aggregating, that row's
 * next-level and deeper selectors are disabled; the active row remains the
 * sole place to turn aggregation off.  Nodes with no matching subtree scopes
 * are disabled and labelled as having no data under the current plane.
 */
export default function KnowledgeHierarchySelector({
  hierarchy,
  scopes,
  root,
  onRootChange,
  plane,
  onPlaneChange,
  projectOrder,
  selectedNodeKey,
  onSelectNode,
  aggregateNode,
  onAggregate,
  onClearAggregate,
}: KnowledgeHierarchySelectorProps) {
  const tr = useT();
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const chain = React.useMemo(
    () => hierarchyPathForKey(hierarchy, root, selectedNodeKey),
    [hierarchy, root, selectedNodeKey],
  );
  const chainKeys = React.useMemo(() => {
    const out: string[] = [];
    let key = "";
    for (const node of chain) {
      key = key ? `${key}/${hierarchyNodeKey(node)}` : hierarchyNodeKey(node);
      out.push(key);
    }
    return out;
  }, [chain]);
  const orderNodes = (nodes: KnowledgeHierarchyNode[]): KnowledgeHierarchyNode[] => {
    if (!projectOrder || projectOrder.length === 0) return nodes;
    const rank = new Map(projectOrder.map((id, i) => [id, i]));
    return nodes
      .map((node, index) => ({ node, index }))
      .sort((a, b) => {
        const ra =
          a.node.kind === "project" ? (rank.get(a.node.id) ?? 1e9) : 1e9;
        const rb =
          b.node.kind === "project" ? (rank.get(b.node.id) ?? 1e9) : 1e9;
        return ra - rb || a.index - b.index;
      })
      .map((entry) => entry.node);
  };
  const rootNodes = orderNodes(hierarchy[root]);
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
    const info = hierarchyNodePlaneInfo(node, scopesMap, plane);
    const nodePlane = info.plane === "reme" ? "ReMe" : "PC";
    const name = node.label || node.id;
    if (info.noData) {
      return `${name} · ${nodePlane} · ${tr("当前数据面无数据")}${statusSuffix(
        hierarchyNodeStatus(node, scopesMap),
      )}`;
    }
    if (info.grouping) {
      return `${name} · ${nodePlane} · ${tr(
        "仅分组 · 可聚合 {n} 个 scope",
        { n: info.aggregateCount },
      )}`;
    }
    if (!info.ownOpenable) {
      return `${name} · ${nodePlane}${statusSuffix(
        hierarchyNodeStatus(node, scopesMap),
      )}`;
    }
    return `${name} · ${nodePlane}`;
  };
  const disabled = (node: KnowledgeHierarchyNode): boolean =>
    !isHierarchyNodeSelectable(node, scopesMap, plane);
  const optionMatches = (
    input: string,
    option?: { label?: unknown; value?: unknown },
  ): boolean => {
    const q = input.trim().toLowerCase();
    if (!q) return true;
    const text =
      typeof option?.label === "string"
        ? option.label
        : String(option?.label ?? option?.value ?? "");
    return text.toLowerCase().includes(q);
  };

  const rootSelectOptions = ROOTS.map((item) => ({
    value: item,
    label: tr(hierarchyRootLabel(item)),
  }));
  const planeOptions = (["pc", "reme"] as KnowledgePlaneFilter[]).map(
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
  const rootValue = chain[0]
    ? rootNodes.findIndex(
        (node) => hierarchyNodeKey(node) === hierarchyNodeKey(chain[0]),
      )
    : -1;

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
    const aggregateCount = hierarchyAggregateScopes(
      node,
      scopesMap,
      plane,
    ).length;
    if (aggregateCount === 0) return null;
    const active = aggregateNode === node;
    const blocked = rowBlocked(rowIndex);
    const toggleDisabled = !active && blocked;
    return (
      <antd.Button
        size="small"
        type={active ? "primary" : "default"}
        disabled={toggleDisabled}
        aria-pressed={active}
        data-aggregate-node={node.id}
        data-aggregate-count={aggregateCount}
        style={{ flexShrink: 0 }}
        onClick={() => {
          if (active) onClearAggregate();
          else onAggregate(node);
        }}
      >
        {active
          ? tr("聚合中 ({n})", { n: aggregateCount })
          : tr("聚合 ({n})", { n: aggregateCount })}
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
          filterOption={optionMatches}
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
          filterOption={optionMatches}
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
              filterOption={optionMatches}
              value={rootValue >= 0 ? rootValue : undefined}
              disabled={rowBlocked(0)}
              placeholder={tr("选择对象")}
              onChange={(value: number | undefined) => {
                if (typeof value !== "number") return;
                const node = rootNodes[value];
                if (node) onSelectNode(node, hierarchyNodeKey(node));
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
        const parentKey = chainKeys[index] || "";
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
                filterOption={optionMatches}
                value={childValue >= 0 ? childValue : undefined}
                disabled={rowBlocked(index + 1)}
                placeholder={tr("选择下一级")}
                onChange={(value: number | undefined) => {
                  if (typeof value !== "number") return;
                  const node = parent.children[value];
                  if (node) {
                    onSelectNode(
                      node,
                      parentKey
                        ? `${parentKey}/${hierarchyNodeKey(node)}`
                        : hierarchyNodeKey(node),
                    );
                  }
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
