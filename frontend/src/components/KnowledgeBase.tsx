import type * as ReactNS from "react";

import {
  fetchKnowledgeContent,
  fetchKnowledgeGraph,
  fetchKnowledgeHierarchy,
  fetchKnowledgeScopes,
  fetchKnowledgeSearch,
  fetchKnowledgeTree,
  httpErrorDetail,
  httpErrorStatus,
  type KnowledgeGraphData,
  type KnowledgeSearchData,
  type KnowledgeTreeData,
  type KnowledgeContentData,
  type KnowledgeTreeNode,
} from "../api";
import type { KnowledgeScope } from "../lib/kbProbe";
import {
  aggregateKnowledgeScopes,
  cascadeKnowledgeKind,
  cascadeKnowledgePlane,
  classifyKnowledgeFailure,
  groupKnowledgeScopes,
  groupKnowledgeTree,
  kindFiltersForPlane,
  knowledgeKindFilterLabel,
  knowledgePlaneFilterLabel,
  knowledgeScopesForFilter,
  mergeKnowledgeGraphs,
  mergeKnowledgeTrees,
  nodeKindLabel,
  pickDefaultScope,
  scopeGroupLabel,
  scopeKindLabel,
  scopePlaneTooltip,
  settleWithConcurrency,
  toKnowledgeGraphView,
  visibleKnowledgeScopes,
} from "../lib/knowledgeService";
import type {
  KnowledgeFailureKind,
  KnowledgeKindFilter,
  KnowledgePlaneFilter,
  ScopedKnowledgeGraph,
  ScopedKnowledgeTree,
} from "../lib/knowledgeService";
import { useT } from "../i18n";
import { orderProjects, useProjectSortSettings } from "../lib/projectSort";
import { fetchProjectSummaries } from "../api/domains/workflow";
import KnowledgeHierarchySelector from "./KnowledgeHierarchySelector";
import {
  defaultHierarchyChainForNodes,
  firstOpenableHierarchyPath,
  hierarchyAggregateScopes,
  hierarchyChainKey,
  hierarchyNodeOwnScopeSelectable,
  hierarchyPathForKey,
  hierarchyRootForScope,
  hierarchyPathForScope,
  hierarchyScopeForChain,
  isKnowledgeHierarchyAvailable,
  isHierarchyNodeSelectable,
  pickDefaultHierarchySelection,
  pickDefaultHierarchyRoot,
  scopeById,
  truncateHierarchyChainForPlane,
  type KnowledgeHierarchy,
  type KnowledgeHierarchyNode,
  type KnowledgeHierarchyRoot,
} from "../lib/knowledgeHierarchy";
import { GraphCard } from "../kb/GraphCard";
import type { GraphNodeLike } from "../kb/types";
import { useKbColHeight } from "../kb/useKbColHeight";
import {
  KB_CARD_BODY_STYLE,
  KB_CARD_STYLE,
  KB_COL_STYLE,
  saveTextFile,
} from "../kb/util";
import MdText from "./MdText";
import { DownloadIcon, RefreshIcon, SearchIcon } from "./icons";
import { useThemeColors } from "../theme";
import { formatDateTime } from "../util";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const activateOnKey = (e: ReactNS.KeyboardEvent<HTMLElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.click();
  }
};

const SCOPE_STORAGE_KEY = "kb-scope-v1";

interface FailureState {
  kind: KnowledgeFailureKind;
  status: number | null;
  detail: string;
}

type Translate = (
  text: string,
  vars?: Record<string, string | number>,
) => string;

function failureFromError(error: unknown): FailureState {
  const status = httpErrorStatus(error);
  const detail =
    httpErrorDetail(error) ||
    (error instanceof Error ? error.message : String(error));
  return { kind: classifyKnowledgeFailure(status, detail), status, detail };
}

function failureTitle(tr: Translate, kind: KnowledgeFailureKind): string {
  switch (kind) {
    case "unauthorized":
      return tr("未登录或无可用凭据（请先用 Matrix 账号登录）");
    case "forbidden":
      return tr("无权访问知识库");
    case "not-wired":
      return tr("Knowledge API 未接线（索引器待接入）");
    case "not-deployed":
      return tr("Knowledge API 未部署");
    default:
      return tr("知识库请求失败");
  }
}

function readRememberedScope(): string {
  try {
    return window.localStorage.getItem(SCOPE_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function rememberScope(scope: string): void {
  try {
    window.localStorage.setItem(SCOPE_STORAGE_KEY, scope);
  } catch {
    /* noop */
  }
}

function formatIndexedAt(value: string): string {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? formatDateTime(ms) : value;
}

function baseName(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || path;
}

/**
 * 知识库 tab —— 统一 service Knowledge API（按 scope，只读）。
 *
 * 数据面：GET /api/v1/knowledge/{scopes|{scope}/tree|graph|content|search}
 * （经 controller 代理）。界面仅按 service 返回的 scope 渲染，
 * **不再按 runtime 或 L1/L2 在客户端拦截**：L1/L2 可见范围由 service
 * authz 决定，无可见 scope 时给空态。旧 QwenPaw 文件通道已下线。
 */
function KnowledgeBase(props: { refreshTick?: number; l2?: boolean }) {
  const { refreshTick = 0, l2 = false } = props;
  const tr = useT();
  const t = useThemeColors();
  const [reloadTick, setReloadTick] = React.useState(0);
  // 未索引（无 indexed_at）的 scope 默认不出现在 selector；当前选中的
  // 仍未索引 scope 始终保留。全空时显示全部并给提示。
  const [showEmptyScopes, setShowEmptyScopes] = React.useState(false);
  // Level 1/2 过滤与 Level 3 级联；聚合模式在 Level1+2 过滤后的全部 scope 上合并。
  const [planeFilter, setPlaneFilter] =
    React.useState<KnowledgePlaneFilter>("pc");
  const [kindFilter, setKindFilter] =
    React.useState<KnowledgeKindFilter>("all");
  const [aggregate, setAggregate] = React.useState(false);
  const [scopeNotice, setScopeNotice] = React.useState<string>("");
  const planeFilterRef = React.useRef(planeFilter);
  planeFilterRef.current = planeFilter;
  const kindFilterRef = React.useRef(kindFilter);
  kindFilterRef.current = kindFilter;
  const aggregateRef = React.useRef(aggregate);
  aggregateRef.current = aggregate;

  const [scopes, setScopes] = React.useState<KnowledgeScope[]>([]);
  const [scopesLoading, setScopesLoading] = React.useState(true);
  const [scopesFailure, setScopesFailure] =
    React.useState<FailureState | null>(null);
  const [scope, setScope] = React.useState("");
  const [hierarchy, setHierarchy] = React.useState<KnowledgeHierarchy | null>(
    null,
  );
  const [hierarchyRoot, setHierarchyRoot] =
    React.useState<KnowledgeHierarchyRoot>("teams");
  const [hierarchyPlane, setHierarchyPlane] =
    React.useState<KnowledgePlaneFilter>("pc");
  // Project options follow the Projects tab sort order (recent / name / custom).
  const projectSort = useProjectSortSettings();
  const [projectOrder, setProjectOrder] = React.useState<string[]>([]);
  React.useEffect(() => {
    let alive = true;
    fetchProjectSummaries()
      .then((rows) => {
        if (!alive) return;
        const items = rows
          .map((row) => ({
            runId: String(row.project_id || row.project_uid || ""),
            title: String(row.title || row.name || ""),
            ts: Date.parse(String(row.updated_at || "")) || 0,
          }))
          .filter((item) => item.runId);
        setProjectOrder(
          orderProjects(items, projectSort.sort, projectSort.customOrder).map(
            (item) => item.runId,
          ),
        );
      })
      .catch(() => {
        /* keep previous order when the registry is unavailable */
      });
    return () => {
      alive = false;
    };
  }, [projectSort.sort, projectSort.customOrder]);
  const [hierarchySelectionKey, setHierarchySelectionKey] =
    React.useState("");
  const [hierarchyAggregateNode, setHierarchyAggregateNode] =
    React.useState<KnowledgeHierarchyNode | null>(null);

  const [tree, setTree] = React.useState<KnowledgeTreeData | null>(null);
  const [graph, setGraph] = React.useState<KnowledgeGraphData | null>(null);
  const [treeLoading, setTreeLoading] = React.useState(false);
  const [graphLoading, setGraphLoading] = React.useState(false);
  const [treeFailure, setTreeFailure] = React.useState<FailureState | null>(
    null,
  );
  const [graphFailure, setGraphFailure] =
    React.useState<FailureState | null>(null);
  const [treeMoreLoading, setTreeMoreLoading] = React.useState(false);
  // 聚合视图（Level1+2 过滤后全部 scope 的 tree/graph 合并结果）。
  const [aggTree, setAggTree] = React.useState<KnowledgeTreeData | null>(null);
  const [aggGraph, setAggGraph] = React.useState<KnowledgeGraphData | null>(
    null,
  );
  const [aggTreeLoading, setAggTreeLoading] = React.useState(false);
  const [aggGraphLoading, setAggGraphLoading] = React.useState(false);
  const [aggFailure, setAggFailure] = React.useState<FailureState | null>(null);
  const [aggPartialFailures, setAggPartialFailures] = React.useState(0);

  const [contentPath, setContentPath] = React.useState("");
  const [contentScope, setContentScope] = React.useState("");
  const [content, setContent] = React.useState<KnowledgeContentData | null>(
    null,
  );
  const [contentLoading, setContentLoading] = React.useState(false);
  const [contentFailure, setContentFailure] =
    React.useState<FailureState | null>(null);

  const [searchQ, setSearchQ] = React.useState("");
  const [searchBusy, setSearchBusy] = React.useState(false);
  const [searchResult, setSearchResult] =
    React.useState<KnowledgeSearchData | null>(null);
  const [searchFailure, setSearchFailure] =
    React.useState<FailureState | null>(null);

  const scopeSeqRef = React.useRef(0);
  const hierarchySeqRef = React.useRef(0);
  const initialRememberedScopeRef = React.useRef(readRememberedScope());
  const hierarchyInitializedRef = React.useRef(false);
  const dataSeqRef = React.useRef(0);
  const aggSeqRef = React.useRef(0);
  const contentSeqRef = React.useRef(0);
  const searchSeqRef = React.useRef(0);
  const scopeRef = React.useRef(scope);
  scopeRef.current = scope;
  const hierarchyAggregateNodeRef =
    React.useRef<KnowledgeHierarchyNode | null>(null);
  hierarchyAggregateNodeRef.current = hierarchyAggregateNode;
  const activeHierarchy =
    isKnowledgeHierarchyAvailable(hierarchy) ? hierarchy : null;
  const hierarchyMode = activeHierarchy !== null;
  const { setRowRef, colH } = useKbColHeight();

  const loadScopes = React.useCallback((silent = false) => {
    const seq = ++scopeSeqRef.current;
    if (!silent) setScopesLoading(true);
    setScopesFailure(null);
    void fetchKnowledgeScopes()
      .then((list) => {
        if (seq !== scopeSeqRef.current) return;
        const remembered = readRememberedScope();
        setScopes(list);
        setScope((prev) => {
          const candidates = knowledgeScopesForFilter(list, {
            plane: planeFilterRef.current,
            kind: kindFilterRef.current,
          });
          if (prev && candidates.some((s) => s.id === prev)) return prev;
          return pickDefaultScope(candidates, remembered, { l2 });
        });
      })
      .catch((error) => {
        if (seq !== scopeSeqRef.current) return;
        setScopes([]);
        setScope("");
        setScopesFailure(failureFromError(error));
      })
      .finally(() => {
        if (seq === scopeSeqRef.current) setScopesLoading(false);
      });
  }, [l2]);

  const loadHierarchy = React.useCallback((force = false) => {
    const seq = ++hierarchySeqRef.current;
    void fetchKnowledgeHierarchy({ force })
      .then((value) => {
        if (seq !== hierarchySeqRef.current) return;
        setHierarchy(value);
        setHierarchyRoot((prev) =>
          value[prev].length > 0 ? prev : pickDefaultHierarchyRoot(value),
        );
      })
      .catch(() => {
        if (seq !== hierarchySeqRef.current) return;
        setHierarchy({
          available: false,
          humans: [],
          teams: [],
          projects: [],
          projectNodesAvailable: false,
          warnings: [],
        });
      });
  }, []);

  const resetContentAndSearch = React.useCallback(() => {
    contentSeqRef.current += 1;
    searchSeqRef.current += 1;
    setContentPath("");
    setContentScope("");
    setContent(null);
    setContentFailure(null);
    setContentLoading(false);
    setSearchQ("");
    setSearchResult(null);
    setSearchFailure(null);
    setSearchBusy(false);
  }, []);

  const loadTreeAndGraph = React.useCallback(
    (scopeId: string, keepSelection: boolean) => {
      const seq = ++dataSeqRef.current;
      if (!keepSelection) {
        resetContentAndSearch();
      }
      setTreeFailure(null);
      setGraphFailure(null);
      setTreeMoreLoading(false);
      if (!scopeId) {
        setTree(null);
        setGraph(null);
        setTreeLoading(false);
        setGraphLoading(false);
        return;
      }
      setTreeLoading(true);
      setGraphLoading(true);
      void Promise.allSettled([
        fetchKnowledgeTree(scopeId),
        fetchKnowledgeGraph(scopeId),
      ]).then(([treeRes, graphRes]) => {
        if (seq !== dataSeqRef.current) return;
        if (treeRes.status === "fulfilled") {
          setTree(treeRes.value);
        } else {
          setTree(null);
          setTreeFailure(failureFromError(treeRes.reason));
        }
        if (graphRes.status === "fulfilled") {
          setGraph(graphRes.value);
        } else {
          setGraph(null);
          setGraphFailure(failureFromError(graphRes.reason));
        }
        setTreeLoading(false);
        setGraphLoading(false);
      });
    },
    [resetContentAndSearch],
  );

  // scope 列表：mount / 切回知识库 refreshTick / 手动刷新。
  React.useEffect(() => {
    loadScopes();
  }, [loadScopes, refreshTick, reloadTick]);

  // 关系树入口：feature-detect。失败/404 时以 available:false 回落 legacy
  // 平铺选择器；不阻断 scopes/tree 的现有加载。
  React.useEffect(() => {
    loadHierarchy(false);
  }, [loadHierarchy]);

  // 层级接口降级后再次可用时重新做一次默认/remembered 选择。
  React.useEffect(() => {
    if (activeHierarchy) return;
    hierarchyInitializedRef.current = false;
  }, [activeHierarchy]);

  // 层级模式默认入口 = 团队优先。首次可用且无 remembered scope 时，优先选
  // 自身 scope 在当前数据面可打开的顶层对象；否则选有可读子孙的容器并
  // 自动落到第一个可打开的子孙 scope（避免主区空白）。若 remembered 对应
  // 路径在树中且整条链路可导航、末端 scope 可打开，保留它并把入口切到其
  // 关系根。legacy 平铺模式沿用 .312 默认。
  React.useEffect(() => {
    if (!activeHierarchy || scopes.length === 0) return;
    if (hierarchyInitializedRef.current) return;
    hierarchyInitializedRef.current = true;
    const map = scopeById(scopes);
    const remembered = initialRememberedScopeRef.current;
    if (remembered && map.has(remembered)) {
      const rememberedRoot = hierarchyRootForScope(activeHierarchy, remembered);
      const path = rememberedRoot
        ? hierarchyPathForScope(activeHierarchy, rememberedRoot, remembered)
        : [];
      const last = path[path.length - 1];
      if (
        rememberedRoot &&
        path.length > 0 &&
        path.every((node) =>
          isHierarchyNodeSelectable(node, map, hierarchyPlane),
        ) &&
        last &&
        hierarchyNodeOwnScopeSelectable(last, map, hierarchyPlane)
      ) {
        setHierarchyRoot(rememberedRoot);
        setHierarchySelectionKey(hierarchyChainKey(path));
        setScope(remembered);
        return;
      }
    }
    const selection = pickDefaultHierarchySelection(
      activeHierarchy,
      map,
      hierarchyPlane,
    );
    if (selection) {
      setHierarchyRoot(selection.root);
      setHierarchySelectionKey(hierarchyChainKey(selection.chain));
      setScope(selection.scope);
      return;
    }
    setHierarchySelectionKey("");
    setScope("");
  }, [activeHierarchy, scopes, hierarchyPlane]);

  // 层级入口代替平铺筛选：进入层级模式时把 legacy 筛选复位为全部，
  // 保证之后若 API 降级回平铺选择器，当前 scope 不会落在筛选之外。
  React.useEffect(() => {
    if (!hierarchyMode) return;
    setPlaneFilter("all");
    setKindFilter("all");
    setScopeNotice("");
  }, [hierarchyMode]);

  // legacy 聚合勾选切到层级模式时无行内聚合目标 → 关闭聚合，避免空状态。
  React.useEffect(() => {
    if (!hierarchyMode || !aggregate || hierarchyAggregateNode) return;
    aggSeqRef.current += 1;
    setAggregate(false);
    resetContentAndSearch();
  }, [
    hierarchyMode,
    aggregate,
    hierarchyAggregateNode,
    resetContentAndSearch,
  ]);

  // 层级接口降级时，清理节点级聚合状态（legacy 平铺聚合不受影响）。
  React.useEffect(() => {
    if (hierarchyMode || !hierarchyAggregateNode) return;
    aggSeqRef.current += 1;
    setHierarchyAggregateNode(null);
    setAggregate(false);
    resetContentAndSearch();
  }, [hierarchyMode, hierarchyAggregateNode, resetContentAndSearch]);

  // 关系树刷新（手动刷新/父页刷新）后 children 可能已变，退出节点级聚合，
  // 避免用旧节点对象继续聚合。
  React.useEffect(() => {
    if (!hierarchyAggregateNodeRef.current) return;
    aggSeqRef.current += 1;
    setAggregate(false);
    setHierarchyAggregateNode(null);
    resetContentAndSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hierarchy]);

  // scope 变化：清空选择并重新拉 tree+graph（聚合模式由聚合 effect 负责）。
  React.useEffect(() => {
    if (aggregate) return;
    loadTreeAndGraph(scope, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, aggregate]);

  // 手动刷新 / 切回页：保留当前预览，只重新拉 scope 列表与 tree+graph。
  const refreshKey = refreshTick + reloadTick;
  React.useEffect(() => {
    if (refreshKey === 0) return;
    loadHierarchy(true);
    if (!aggregateRef.current && scopeRef.current) {
      loadTreeAndGraph(scopeRef.current, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, loadHierarchy]);

  React.useEffect(() => {
    if (scope) rememberScope(scope);
  }, [scope]);

  const handlePlaneChange = (next: KnowledgePlaneFilter) => {
    const previousScope = scopeRef.current;
    const res = cascadeKnowledgePlane(scopes, {
      plane: next,
      currentScope: previousScope,
      l2,
    });
    // Level1 变 → Level2 重置为「全部类型」，Level3 取可用值。
    setPlaneFilter(res.plane);
    setKindFilter(res.kind);
    if (res.scope !== previousScope) setScope(res.scope);
    setScopeNotice(
      previousScope && !res.empty && res.changed ? res.scope : "",
    );
  };

  const handleKindChange = (next: KnowledgeKindFilter) => {
    const previousScope = scopeRef.current;
    const res = cascadeKnowledgeKind(scopes, {
      plane: planeFilter,
      kind: next,
      currentScope: previousScope,
      l2,
    });
    setKindFilter(res.kind);
    if (res.scope !== previousScope) setScope(res.scope);
    setScopeNotice(
      previousScope && !res.empty && res.changed ? res.scope : "",
    );
  };

  const handleScopeChange = (next: string) => {
    setScope(next);
    setScopeNotice("");
  };

  const handleAggregateChange = (checked: boolean) => {
    if (!checked) aggSeqRef.current += 1;
    setAggregate(checked);
    setHierarchyAggregateNode(null);
    setScopeNotice("");
    resetContentAndSearch();
  };

  const handleHierarchyNodeSelect = (
    node: KnowledgeHierarchyNode,
    key: string,
  ) => {
    const map = scopeById(scopes);
    if (!isHierarchyNodeSelectable(node, map, hierarchyPlane)) return;
    // Any scope-selector change closes an active row aggregate first.
    if (aggregate || hierarchyAggregateNode) {
      aggSeqRef.current += 1;
      setAggregate(false);
      setHierarchyAggregateNode(null);
    }
    setHierarchySelectionKey(key);
    setScope(
      hierarchyNodeOwnScopeSelectable(node, map, hierarchyPlane)
        ? node.scopeId || ""
        : "",
    );
    setScopeNotice("");
  };

  const handleHierarchyPlaneChange = (next: KnowledgePlaneFilter) => {
    if (next === hierarchyPlane) return;
    aggSeqRef.current += 1;
    setAggregate(false);
    setHierarchyAggregateNode(null);
    setHierarchyPlane(next);
    const map = scopeById(scopes);
    let nextChain: KnowledgeHierarchyNode[] = [];
    if (activeHierarchy) {
      const path = hierarchyPathForKey(
        activeHierarchy,
        hierarchyRoot,
        hierarchySelectionKey,
      );
      let kept = truncateHierarchyChainForPlane(path, map, next);
      if (kept.length > 0) {
        if (!hierarchyScopeForChain(kept, map, next)) {
          const last = kept[kept.length - 1];
          const desc = firstOpenableHierarchyPath(last.children, map, next);
          if (desc.length > 0) kept = [...kept, ...desc];
        }
        nextChain = kept;
      } else {
        nextChain = defaultHierarchyChainForNodes(
          activeHierarchy[hierarchyRoot],
          map,
          next,
        );
      }
    }
    setHierarchySelectionKey(hierarchyChainKey(nextChain));
    setScope(
      nextChain.length > 0
        ? hierarchyScopeForChain(nextChain, map, next)
        : "",
    );
    setScopeNotice("");
    resetContentAndSearch();
  };

  const handleHierarchyRootChange = (next: KnowledgeHierarchyRoot) => {
    if (next === hierarchyRoot) return;
    aggSeqRef.current += 1;
    setAggregate(false);
    setHierarchyAggregateNode(null);
    setHierarchyRoot(next);
    const map = scopeById(scopes);
    const chain = activeHierarchy
      ? defaultHierarchyChainForNodes(
          activeHierarchy[next],
          map,
          hierarchyPlane,
        )
      : [];
    setHierarchySelectionKey(hierarchyChainKey(chain));
    setScope(
      chain.length > 0
        ? hierarchyScopeForChain(chain, map, hierarchyPlane)
        : "",
    );
    setScopeNotice("");
    resetContentAndSearch();
  };

  const handleHierarchyAggregate = (node: KnowledgeHierarchyNode) => {
    setHierarchyAggregateNode(node);
    setAggregate(true);
    setScopeNotice("");
    resetContentAndSearch();
  };

  const handleHierarchyClearAggregate = () => {
    aggSeqRef.current += 1;
    setHierarchyAggregateNode(null);
    setAggregate(false);
    setScopeNotice("");
    resetContentAndSearch();
  };

  const openContent = React.useCallback(
    (path: string, scopeOverride?: string) => {
      const targetScope = scopeOverride || scope;
      if (!targetScope || !path) return;
      const seq = ++contentSeqRef.current;
      setContentPath(path);
      setContentScope(targetScope);
      setContent(null);
      setContentFailure(null);
      setContentLoading(true);
      void fetchKnowledgeContent(targetScope, path)
        .then((value) => {
          if (seq !== contentSeqRef.current) return;
          setContent(value);
        })
        .catch((error) => {
          if (seq !== contentSeqRef.current) return;
          setContent(null);
          setContentFailure(failureFromError(error));
        })
        .finally(() => {
          if (seq === contentSeqRef.current) setContentLoading(false);
        });
    },
    [scope],
  );

  const openGraphNode = React.useCallback(
    (node: GraphNodeLike) => {
      if (node.virtual) {
        antd.message.info(tr("该节点为虚拟根节点，不可打开"));
        return;
      }
      if (node.resolved === false) {
        antd.message.info(tr("未解析引用（对应文件不存在）"));
        return;
      }
      openContent(node.path || node.id, node.scope || scope);
    },
    [openContent, scope, tr],
  );

  const loadMoreTree = React.useCallback(() => {
    if (!scope || !tree?.nextCursor || treeMoreLoading) return;
    const cursor = tree.nextCursor;
    const scopeId = scope;
    setTreeMoreLoading(true);
    void fetchKnowledgeTree(scopeId, { cursor })
      .then((next) => {
        if (scopeRef.current !== scopeId) return;
        setTree((prev) => {
          if (!prev) return next;
          const seen = new Set(prev.nodes.map((n) => n.id));
          const merged = [...prev.nodes];
          for (const node of next.nodes) {
            if (!seen.has(node.id)) {
              seen.add(node.id);
              merged.push(node);
            }
          }
          return {
            ...prev,
            nodes: merged,
            nextCursor: next.nextCursor,
            stale: prev.stale || next.stale,
            degraded: prev.degraded || next.degraded,
          };
        });
      })
      .catch((error) => {
        if (scopeRef.current !== scopeId) return;
        setTreeFailure(failureFromError(error));
      })
      .finally(() => setTreeMoreLoading(false));
  }, [scope, tree, treeMoreLoading]);

  const runSearch = React.useCallback(
    (raw: string) => {
      const term = raw.trim();
      if (aggregate || !scope || !term) {
        searchSeqRef.current += 1;
        setSearchResult(null);
        setSearchFailure(null);
        setSearchBusy(false);
        return;
      }
      const seq = ++searchSeqRef.current;
      setSearchBusy(true);
      setSearchFailure(null);
      void fetchKnowledgeSearch(scope, term)
        .then((result) => {
          if (seq !== searchSeqRef.current) return;
          setSearchResult(result);
        })
        .catch((error) => {
          if (seq !== searchSeqRef.current) return;
          setSearchResult(null);
          setSearchFailure(failureFromError(error));
        })
        .finally(() => {
          if (seq === searchSeqRef.current) setSearchBusy(false);
        });
    },
    [aggregate, scope],
  );

  const filteredScopes = React.useMemo(
    () =>
      knowledgeScopesForFilter(scopes, {
        plane: planeFilter,
        kind: kindFilter,
      }),
    [scopes, planeFilter, kindFilter],
  );
  const indexedScopeCount = React.useMemo(
    () => filteredScopes.filter((s) => Boolean(s.indexedAt)).length,
    [filteredScopes],
  );
  const emptyScopeCount = filteredScopes.length - indexedScopeCount;
  const allScopesUnindexed =
    filteredScopes.length > 0 && indexedScopeCount === 0;
  const visibleScopes = React.useMemo(
    () =>
      visibleKnowledgeScopes(filteredScopes, {
        showEmpty: showEmptyScopes,
        selected: scope,
      }),
    [filteredScopes, showEmptyScopes, scope],
  );
  const scopesMap = React.useMemo(() => scopeById(scopes), [scopes]);
  const legacyAggregateScopes = React.useMemo(
    () =>
      aggregateKnowledgeScopes(scopes, {
        plane: planeFilter,
        kind: kindFilter,
        showEmpty: showEmptyScopes,
      }),
    [scopes, planeFilter, kindFilter, showEmptyScopes],
  );
  const selectedHierarchyChain = React.useMemo(
    () =>
      activeHierarchy
        ? hierarchyPathForKey(
            activeHierarchy,
            hierarchyRoot,
            hierarchySelectionKey,
          )
        : [],
    [activeHierarchy, hierarchyRoot, hierarchySelectionKey],
  );
  const selectedHierarchyNode =
    selectedHierarchyChain[selectedHierarchyChain.length - 1] || null;
  const selectedHierarchyAggregateCount = React.useMemo(
    () =>
      selectedHierarchyNode
        ? hierarchyAggregateScopes(
            selectedHierarchyNode,
            scopesMap,
            hierarchyPlane,
          ).length
        : 0,
    [selectedHierarchyNode, scopesMap, hierarchyPlane],
  );
  const selectedHierarchyOwnOpenable =
    selectedHierarchyNode !== null &&
    hierarchyNodeOwnScopeSelectable(
      selectedHierarchyNode,
      scopesMap,
      hierarchyPlane,
    );
  const hierarchyAggregateScopeList = React.useMemo(
    () =>
      hierarchyMode && hierarchyAggregateNode
        ? hierarchyAggregateScopes(
            hierarchyAggregateNode,
            scopesMap,
            hierarchyPlane,
          )
        : [],
    [hierarchyMode, hierarchyAggregateNode, scopesMap, hierarchyPlane],
  );
  const aggregateScopes = hierarchyMode
    ? hierarchyAggregateScopeList
    : legacyAggregateScopes;
  const scopeGroups = React.useMemo(
    () => groupKnowledgeScopes(visibleScopes),
    [visibleScopes],
  );
  const scopeInfo = React.useMemo(
    () => scopes.find((s) => s.id === scope) || null,
    [scopes, scope],
  );
  const activeTree = aggregate ? aggTree : tree;
  const activeGraph = aggregate ? aggGraph : graph;
  const activeTreeLoading = aggregate ? aggTreeLoading : treeLoading;
  const activeGraphLoading = aggregate ? aggGraphLoading : graphLoading;
  const activeTreeFailure = aggregate ? null : treeFailure;
  const activeGraphFailure = aggregate ? null : graphFailure;
  const aggregateScopeCount = aggregateScopes.length;
  const treeGroups = React.useMemo(
    () => groupKnowledgeTree(activeTree?.nodes || []),
    [activeTree],
  );
  const graphView = React.useMemo(
    () => (activeGraph ? toKnowledgeGraphView(activeGraph) : null),
    [activeGraph],
  );

  // 聚合视图：对 Level1+2 过滤后的全部 scope 拉 tree/graph（扁平 task 池，
  // 并发上限 4；单 scope 失败不中断其余，全部失败才报错）。
  React.useEffect(() => {
    if (!aggregate) return;
    const seq = ++aggSeqRef.current;
    if (aggregateScopeCount === 0) {
      setAggTree(null);
      setAggGraph(null);
      setAggTreeLoading(false);
      setAggGraphLoading(false);
      setAggFailure(null);
      setAggPartialFailures(0);
      return;
    }
    const tasks: { scope: string; kind: "tree" | "graph" }[] = [];
    for (const scope of aggregateScopes) {
      tasks.push({ scope: scope.id, kind: "tree" });
      tasks.push({ scope: scope.id, kind: "graph" });
    }
    setAggTree(null);
    setAggGraph(null);
    setAggTreeLoading(true);
    setAggGraphLoading(true);
    setAggFailure(null);
    setAggPartialFailures(0);
    void settleWithConcurrency(tasks, 4, async (task) => {
      return task.kind === "tree"
        ? await fetchKnowledgeTree(task.scope)
        : await fetchKnowledgeGraph(task.scope);
    })
      .then((settled) => {
        if (seq !== aggSeqRef.current) return;
        const treeEntries: ScopedKnowledgeTree[] = [];
        const graphEntries: ScopedKnowledgeGraph[] = [];
        const failedScopes = new Set<string>();
        let firstError: unknown = null;
        settled.forEach((result, index) => {
          const task = tasks[index];
          if (result.status === "fulfilled") {
            if (task.kind === "tree") {
              treeEntries.push({
                scope: task.scope,
                data: result.value as KnowledgeTreeData,
              });
            } else {
              graphEntries.push({
                scope: task.scope,
                data: result.value as KnowledgeGraphData,
              });
            }
          } else {
            failedScopes.add(task.scope);
            if (firstError === null) firstError = result.reason;
          }
        });
        if (treeEntries.length === 0 && graphEntries.length === 0) {
          setAggTree(null);
          setAggGraph(null);
          setAggFailure(failureFromError(firstError));
          setAggPartialFailures(0);
          return;
        }
        setAggTree(mergeKnowledgeTrees(treeEntries));
        setAggGraph(mergeKnowledgeGraphs(graphEntries));
        setAggFailure(null);
        setAggPartialFailures(failedScopes.size);
      })
      .finally(() => {
        if (seq !== aggSeqRef.current) return;
        setAggTreeLoading(false);
        setAggGraphLoading(false);
      });
  }, [aggregate, aggregateScopes, aggregateScopeCount]);

  // selector 搜索：label / id / kind 标签 / 数据面都能命中（保留 owner id
  // 文本，既有 Playwright 探针靠键入 pc-test 选中）；空 scope 也可搜到。
  const matchesScopeSearch = (s: KnowledgeScope, query: string): boolean => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [
      s.id,
      s.label,
      s.kind,
      scopeKindLabel(s.kind),
      tr(scopeKindLabel(s.kind)),
      scopeGroupLabel(s.kind),
      tr(scopeGroupLabel(s.kind)),
      scopePlaneTooltip(s.kind),
      tr(scopePlaneTooltip(s.kind)),
      s.indexedAt ? "" : tr("未索引"),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  };

  const failureAlert = (failure: FailureState) => (
    <antd.Alert
      type="error"
      showIcon
      message={failureTitle(tr, failure.kind)}
      description={
        failure.detail ? (
          <span style={{ wordBreak: "break-word" }}>{failure.detail}</span>
        ) : undefined
      }
      action={
        <antd.Button
          size="small"
          onClick={() => setReloadTick((n) => n + 1)}
        >
          {tr("重试")}
        </antd.Button>
      }
      style={{ marginBottom: 8 }}
    />
  );

  const scopeOptions = scopeGroups.map((group) => ({
    label: tr(group.label),
    options: group.scopes.map((s) => ({
      value: s.id,
      label: `${s.label || s.id} · ${s.id}${
        s.indexedAt ? "" : ` · ${tr("未索引")}`
      }`,
    })),
  }));
  const planeOptions: { value: KnowledgePlaneFilter; label: string }[] = (
    ["pc", "reme"] as KnowledgePlaneFilter[]
  ).map((plane) => ({
    value: plane,
    label: tr(knowledgePlaneFilterLabel(plane)),
  }));
  const kindValues: KnowledgeKindFilter[] = [
    "all",
    ...kindFiltersForPlane(planeFilter),
  ];
  const kindOptions: { value: KnowledgeKindFilter; label: string }[] =
    kindValues.map((kind) => ({
      value: kind,
      label: tr(knowledgeKindFilterLabel(kind)),
    }));

  const selectedNode = (node: KnowledgeTreeNode) => {
    if (node.virtual) {
      antd.message.info(tr("该节点为虚拟根节点，不可打开"));
      return false;
    }
    if (node.resolved === false) {
      antd.message.info(tr("未解析引用（对应文件不存在）"));
      return false;
    }
    return true;
  };
  const showContentView = aggregate
    ? aggregateScopeCount > 0 && !aggFailure
    : Boolean(scope);
  const searchControls = (
    <>
      <div style={{ flex: 1 }} />
      <antd.Input
        size="small"
        aria-label={tr("在当前 scope 内搜索知识…")}
        allowClear
        style={{ width: 280 }}
        disabled={!scope || aggregate}
        placeholder={
          aggregate
            ? tr("聚合模式下不可搜索")
            : tr("在当前 scope 内搜索知识…")
        }
        value={searchQ}
        onChange={(e: { target: { value: string } }) =>
          setSearchQ(e.target.value)
        }
        onPressEnter={() => runSearch(searchQ)}
        prefix={<SearchIcon size={12} />}
        suffix={searchBusy ? <antd.Spin size="small" /> : null}
      />
      <antd.Button
        size="small"
        disabled={!scope || aggregate}
        onClick={() => runSearch(searchQ)}
      >
        {tr("搜索")}
      </antd.Button>
    </>
  );

  return (
    <antd.Space direction="vertical" size={12} style={{ width: "100%" }}>
      <antd.Card
        size="small"
        title={
          <span
            style={{
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              gap: 8,
              minWidth: 0,
              width: "100%",
            }}
          >
            <span style={{ whiteSpace: "nowrap" }}>{tr("知识库")}</span>
            <antd.Typography.Text
              type="secondary"
              style={{
                fontSize: 12,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {tr("统一 Knowledge API · 按 scope，只读")}
            </antd.Typography.Text>
          </span>
        }
        extra={
          <antd.Button
            size="small"
            icon={<RefreshIcon size={12} />}
            onClick={() => setReloadTick((n) => n + 1)}
          >
            {tr("刷新")}
          </antd.Button>
        }
      >
        {scopes.length > 0 ? (
          <>
            {activeHierarchy ? (
              <>
                <KnowledgeHierarchySelector
                  hierarchy={activeHierarchy}
                  scopes={scopes}
                  root={hierarchyRoot}
                  onRootChange={handleHierarchyRootChange}
                  plane={hierarchyPlane}
                  projectOrder={projectOrder}
                  onPlaneChange={handleHierarchyPlaneChange}
                  selectedNodeKey={hierarchySelectionKey}
                  onSelectNode={handleHierarchyNodeSelect}
                  aggregateNode={aggregate ? hierarchyAggregateNode : null}
                  onAggregate={handleHierarchyAggregate}
                  onClearAggregate={handleHierarchyClearAggregate}
                />
                {!aggregate &&
                selectedHierarchyNode &&
                !selectedHierarchyOwnOpenable &&
                selectedHierarchyAggregateCount > 0 ? (
                  <antd.Typography.Text
                    type="secondary"
                    style={{
                      fontSize: 12,
                      display: "block",
                      marginTop: 6,
                    }}
                  >
                    {tr(
                      "当前节点无自身可打开的 scope；可聚合其子树 {n} 个 scope 查看知识。",
                      { n: selectedHierarchyAggregateCount },
                    )}
                  </antd.Typography.Text>
                ) : null}
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    flexWrap: "wrap",
                    marginTop: 8,
                  }}
                >
                  {searchControls}
                </div>
              </>
            ) : (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <antd.Typography.Text
                  type="secondary"
                  style={{ fontSize: 12 }}
                >
                  {tr("数据面")}
                </antd.Typography.Text>
                <antd.Select
                  aria-label={tr("数据面")}
                  style={{ width: 130 }}
                  value={planeFilter}
                  onChange={(value: KnowledgePlaneFilter) =>
                    handlePlaneChange(value)
                  }
                  options={planeOptions}
                />
                <antd.Typography.Text
                  type="secondary"
                  style={{ fontSize: 12 }}
                >
                  {tr("归属类型")}
                </antd.Typography.Text>
                <antd.Select
                  aria-label={tr("归属类型")}
                  style={{ width: 140 }}
                  value={kindFilter}
                  onChange={(value: KnowledgeKindFilter) =>
                    handleKindChange(value)
                  }
                  options={kindOptions}
                />
                <antd.Select
                  aria-label={tr("选择 scope")}
                  style={{ minWidth: 320 }}
                  showSearch
                  disabled={aggregate}
                  value={scope || undefined}
                  placeholder={tr("选择 scope")}
                  onChange={(value: string) => handleScopeChange(value)}
                  options={scopeOptions}
                  filterOption={(
                    input: string,
                    option?: { value?: unknown; label?: unknown },
                  ) => {
                    const q = input.trim().toLowerCase();
                    if (!q) return true;
                    const value =
                      typeof option?.value === "string" ? option.value : "";
                    const s = scopes.find((item) => item.id === value);
                    if (s) return matchesScopeSearch(s, input);
                    return String(option?.label ?? "")
                      .toLowerCase()
                      .includes(q);
                  }}
                />
                {emptyScopeCount > 0 && !allScopesUnindexed ? (
                  <antd.Checkbox
                    checked={showEmptyScopes}
                    onChange={(e: { target: { checked: boolean } }) =>
                      setShowEmptyScopes(e.target.checked)
                    }
                  >
                    {tr("显示空 scope")} ({emptyScopeCount})
                  </antd.Checkbox>
                ) : null}
                <antd.Checkbox
                  checked={aggregate}
                  onChange={(e: { target: { checked: boolean } }) =>
                    handleAggregateChange(e.target.checked)
                  }
                >
                  {tr("聚合")}
                </antd.Checkbox>
                {searchControls}
              </div>
            )}
            {!hierarchyMode &&
            !aggregate &&
            scopeNotice &&
            filteredScopes.length > 0 ? (
              <antd.Typography.Text
                type="warning"
                style={{ fontSize: 12, display: "block", marginTop: 4 }}
              >
                {tr("当前 scope 不在筛选内，已切换到 {id}", {
                  id: scopeNotice,
                })}
              </antd.Typography.Text>
            ) : null}
            {!hierarchyMode && !aggregate && filteredScopes.length === 0 ? (
              <antd.Typography.Text
                type="warning"
                style={{ fontSize: 12, display: "block", marginTop: 4 }}
              >
                {tr("当前筛选下没有可用 scope")}
              </antd.Typography.Text>
            ) : null}
            {aggregate ? (
              <>
                <antd.Alert
                  type={
                    aggregateScopeCount === 0 ||
                    (!hierarchyMode && aggregateScopeCount === 1)
                      ? "warning"
                      : "info"
                  }
                  showIcon
                  style={{ marginTop: 8 }}
                  message={
                    aggregateScopeCount === 0
                      ? hierarchyMode
                        ? tr("该节点子树没有可聚合的 scope")
                        : tr("当前筛选下没有可聚合的 scope")
                      : hierarchyMode || aggregateScopeCount > 1
                        ? tr("已聚合 {n} 个 scope", {
                            n: aggregateScopeCount,
                          })
                        : tr("仅 1 个 scope，聚合无意义")
                  }
                  description={
                    hierarchyMode
                      ? tr(
                          "聚合模式：当前行聚合其子树中匹配当前数据面的可读 scope（含自身）；下一级及更深选择器、scope 内搜索暂不可用；关闭该行聚合开关后恢复级联。",
                        )
                      : tr(
                          "聚合模式：scope 选择与 scope 内搜索暂不可用；点击节点可按其所属 scope 打开内容。关闭聚合后恢复单 scope 浏览/搜索。",
                        )
                  }
                />
                {aggPartialFailures > 0 ? (
                  <antd.Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 8 }}
                    message={tr("有 {n} 个 scope 拉取失败，已展示其余结果", {
                      n: aggPartialFailures,
                    })}
                  />
                ) : null}
                {aggFailure ? failureAlert(aggFailure) : null}
              </>
            ) : null}
            {!hierarchyMode && allScopesUnindexed ? (
              <antd.Alert
                type="warning"
                showIcon
                message={tr(
                  "当前筛选下所有 scope 均未索引（暂无知识节点）",
                )}
                style={{ marginTop: 8 }}
              />
            ) : null}
            {!aggregate && scopeInfo ? (
              <antd.Space
                size={10}
                wrap
                style={{ marginTop: 8 }}
              >
                <antd.Tooltip
                  title={tr(scopePlaneTooltip(scopeInfo.kind))}
                >
                  <antd.Tag style={{ margin: 0 }}>
                    {tr(scopeGroupLabel(scopeInfo.kind))}
                  </antd.Tag>
                </antd.Tooltip>
                {!scopeInfo.indexedAt ? (
                  <antd.Tag color="orange" style={{ margin: 0 }}>
                    {tr("未索引")}
                  </antd.Tag>
                ) : null}
                <antd.Typography.Text code style={{ fontSize: 12 }}>
                  {scopeInfo.id}
                </antd.Typography.Text>
                {scopeInfo.label && scopeInfo.label !== scopeInfo.id ? (
                  <antd.Typography.Text style={{ fontSize: 12 }}>
                    {scopeInfo.label}
                  </antd.Typography.Text>
                ) : null}
                {scopeInfo.stale ? (
                  <antd.Tag color="orange" style={{ margin: 0 }}>
                    {tr("投影可能过期（stale）")}
                  </antd.Tag>
                ) : null}
                {scopeInfo.indexedAt ? (
                  <antd.Typography.Text
                    type="secondary"
                    style={{ fontSize: 12 }}
                  >
                    {tr("索引时间：{t}", {
                      t: formatIndexedAt(scopeInfo.indexedAt),
                    })}
                  </antd.Typography.Text>
                ) : null}
                {scopeInfo.capabilities.length > 0 ? (
                  <antd.Typography.Text
                    type="secondary"
                    style={{ fontSize: 12 }}
                  >
                    {tr("能力：{c}", {
                      c: scopeInfo.capabilities.join(" / "),
                    })}
                  </antd.Typography.Text>
                ) : null}
              </antd.Space>
            ) : null}
          </>
        ) : null}

        {scopesLoading && scopes.length === 0 ? (
          <div style={{ padding: "24px 0", textAlign: "center" }}>
            <antd.Spin size="small" />
          </div>
        ) : null}

        {scopesFailure ? failureAlert(scopesFailure) : null}

        {!scopesLoading && !scopesFailure && scopes.length === 0 ? (
          <antd.Empty
            image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div style={{ maxWidth: 620, margin: "0 auto" }}>
                <div>{tr("当前账号可见的知识库 scope 为空")}</div>
                <antd.Typography.Text
                  type="secondary"
                  style={{ fontSize: 12 }}
                >
                  {tr(
                    "服务端尚未建立知识投影。请管理员配置 PowerContext / ReMe 数据源并执行 reindex；索引完成后此处会出现个人 / 团队 / 项目 / 智能体 scope。",
                  )}
                </antd.Typography.Text>
              </div>
            }
            style={{ margin: "24px 0" }}
          />
        ) : null}
      </antd.Card>

      {searchFailure ? failureAlert(searchFailure) : null}

      {searchResult ? (
        <antd.Card
          size="small"
          title={
            <span style={{ fontSize: 13 }}>
              {tr("当前 scope 搜索")}
              {searchResult.hits.length
                ? ` (${searchResult.hits.length})`
                : ""}
              {searchResult.degraded ? (
                <antd.Tag style={{ marginLeft: 6 }}>
                  {tr("仅关键词检索（向量检索暂不可用）")}
                </antd.Tag>
              ) : null}
            </span>
          }
        >
          {searchResult.hits.length === 0 ? (
            <antd.Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {tr("无搜索结果")}
            </antd.Typography.Text>
          ) : (
            <div
              style={{
                display: "grid",
                gap: 6,
                maxHeight: 260,
                overflow: "auto",
              }}
            >
              {searchResult.hits.map((hit, index) => (
                <div
                  key={`${hit.node.id}-${index}`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={activateOnKey}
                  onClick={() => openContent(hit.node.path, hit.node.scope)}
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "baseline",
                    padding: "6px 8px",
                    borderRadius: 6,
                    background: t.hoverBg,
                    cursor: "pointer",
                  }}
                >
                  {hit.node.kind ? (
                    <antd.Tag color="orange" style={{ margin: 0, flexShrink: 0 }}>
                      {tr(nodeKindLabel(hit.node.kind))}
                    </antd.Tag>
                  ) : null}
                  <span
                    style={{
                      fontSize: 12,
                      color: t.text,
                      flexShrink: 0,
                      maxWidth: 260,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={hit.node.path}
                  >
                    {hit.node.label || hit.node.path}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {hit.snippet || hit.node.path}
                  </span>
                </div>
              ))}
            </div>
          )}
        </antd.Card>
      ) : null}

      {showContentView ? (
        <>
          <GraphCard
            graph={graphView}
            loading={activeGraphLoading}
            error={
              activeGraphFailure
                ? failureTitle(tr, activeGraphFailure.kind)
                : ""
            }
            onOpenNode={openGraphNode}
          />

          <div ref={setRowRef} style={{ width: "100%" }}>
            <antd.Row gutter={12}>
              <antd.Col
                span={10}
                style={{
                  ...KB_COL_STYLE,
                  height: colH ?? KB_COL_STYLE.height,
                }}
              >
                <antd.Card
                  size="small"
                  style={KB_CARD_STYLE}
                  styles={{ body: KB_CARD_BODY_STYLE }}
                  title={
                    <span style={{ fontSize: 13 }}>
                      {aggregate ? tr("知识树（聚合）") : tr("知识树")}
                    </span>
                  }
                >
                  {activeTreeFailure ? (
                    failureAlert(activeTreeFailure)
                  ) : (
                    <antd.Spin spinning={activeTreeLoading}>
                      {treeGroups.length > 0 ? (
                        <>
                          {treeGroups.map((group) => (
                            <div key={group.key} style={{ marginBottom: 8 }}>
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: t.textSecondary,
                                  marginBottom: 4,
                                }}
                              >
                                {tr(group.label)} ({group.nodes.length})
                              </div>
                              {group.nodes.map((node) => {
                                const selected =
                                  contentPath !== "" &&
                                  contentPath === node.path &&
                                  contentScope === node.scope;
                                return (
                                  <div
                                    key={node.id}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={activateOnKey}
                                    onClick={() => {
                                      if (selectedNode(node)) {
                                        openContent(node.path, node.scope);
                                      }
                                    }}
                                    title={`${node.scope} · ${node.path}`}
                                    style={{
                                      cursor: "pointer",
                                      fontSize: 12,
                                      padding: "3px 6px",
                                      borderRadius: 4,
                                      display: "flex",
                                      alignItems: "baseline",
                                      gap: 6,
                                      background: selected
                                        ? "color-mix(in srgb, var(--app-accent, #FF7F16) 10%, transparent)"
                                        : undefined,
                                      color: selected
                                        ? "var(--app-accent, #FF7F16)"
                                        : t.text,
                                    }}
                                  >
                                    <span
                                      style={{
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                        flex: 1,
                                      }}
                                    >
                                      {node.label || baseName(node.path)}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: 11,
                                        color: t.textSecondary,
                                        flexShrink: 0,
                                        maxWidth: 120,
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {aggregate
                                        ? `${node.scope} · ${node.path}`
                                        : node.path}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                          {!aggregate && activeTree?.nextCursor ? (
                            <antd.Button
                              size="small"
                              loading={treeMoreLoading}
                              onClick={loadMoreTree}
                            >
                              {tr("加载更多")}
                            </antd.Button>
                          ) : null}
                        </>
                      ) : activeTree && activeTree.nodes.length === 0 ? (
                        <antd.Empty
                          image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
                          description={
                            <div>
                              <div>
                                {aggregate
                                  ? tr("该筛选下暂无知识节点")
                                  : tr("该 scope 暂无知识节点")}
                              </div>
                              <antd.Typography.Text
                                type="secondary"
                                style={{ fontSize: 11 }}
                              >
                                {aggregate
                                  ? tr(
                                      "所选数据面/归属类型的 scope 尚未索引内容。",
                                    )
                                  : tr(
                                      "该 scope 尚未索引内容，或数据源未启用。",
                                    )}
                              </antd.Typography.Text>
                            </div>
                          }
                          style={{ margin: "24px 0" }}
                        />
                      ) : null}
                    </antd.Spin>
                  )}
                </antd.Card>
              </antd.Col>
              <antd.Col
                span={14}
                style={{
                  ...KB_COL_STYLE,
                  height: colH ?? KB_COL_STYLE.height,
                }}
              >
                <antd.Card
                  size="small"
                  style={KB_CARD_STYLE}
                  styles={{ body: KB_CARD_BODY_STYLE }}
                  title={
                    <span style={{ fontSize: 13 }}>
                      {contentPath ? baseName(contentPath) : tr("预览")}
                    </span>
                  }
                  extra={
                    content &&
                    content.content &&
                    !contentLoading &&
                    !contentFailure ? (
                      <antd.Button
                        size="small"
                        onClick={() =>
                          saveTextFile(baseName(contentPath), content.content)
                        }
                      >
                        <DownloadIcon
                          size={12}
                          style={{
                            verticalAlign: "-1px",
                            marginRight: 3,
                          }}
                        />{" "}
                        {tr("下载")}
                      </antd.Button>
                    ) : null
                  }
                >
                  {contentLoading ? (
                    <antd.Spin
                      style={{ display: "block", margin: "40px auto" }}
                    />
                  ) : contentFailure ? (
                    failureAlert(contentFailure)
                  ) : content ? (
                    content.content ? (
                      <div>
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            flexWrap: "wrap",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          {content.node.kind ? (
                            <antd.Tag style={{ margin: 0 }}>
                              {tr(nodeKindLabel(content.node.kind))}
                            </antd.Tag>
                          ) : null}
                          {aggregate && content.scope ? (
                            <antd.Tag style={{ margin: 0 }}>
                              {content.scope}
                            </antd.Tag>
                          ) : null}
                          {content.revision ? (
                            <antd.Typography.Text
                              type="secondary"
                              style={{ fontSize: 11 }}
                            >
                              {tr("版本：{v}", { v: content.revision })}
                            </antd.Typography.Text>
                          ) : null}
                          {content.updatedAt ? (
                            <antd.Typography.Text
                              type="secondary"
                              style={{ fontSize: 11 }}
                            >
                              {tr("更新时间：{t}", {
                                t: formatIndexedAt(content.updatedAt),
                              })}
                            </antd.Typography.Text>
                          ) : null}
                          {content.stale ? (
                            <antd.Tag color="orange" style={{ margin: 0 }}>
                              {tr("投影可能过期（stale）")}
                            </antd.Tag>
                          ) : null}
                        </div>
                        {content.contentType.includes("json") ? (
                          <pre
                            style={{
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                              fontSize: 12,
                              margin: 0,
                              color: t.text,
                            }}
                          >
                            {content.content}
                          </pre>
                        ) : (
                          <div
                            style={{
                              fontSize: 13,
                              lineHeight: 1.7,
                              color: t.text,
                            }}
                          >
                            <MdText
                              text={content.content}
                              maxLength={100000}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <antd.Empty
                        image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
                        description={tr("该节点没有可读取的正文")}
                        style={{ margin: "40px 0" }}
                      />
                    )
                  ) : (
                    <antd.Empty
                      image={antd.Empty.PRESENTED_IMAGE_SIMPLE}
                      description={tr("点击左侧节点查看内容")}
                      style={{ margin: "40px 0" }}
                    />
                  )}
                </antd.Card>
              </antd.Col>
            </antd.Row>
          </div>
        </>
      ) : null}
    </antd.Space>
  );
}

// 面板级 memo——父级（WorkbenchPage）重渲染且 props 无变化时跳过。
export default React.memo(KnowledgeBase);
