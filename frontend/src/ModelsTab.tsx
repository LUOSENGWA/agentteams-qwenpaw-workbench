// 模型网关配置页：读取/编辑 Higress LLM Provider 与 AI Route。
//
// 读面：BFF 优先走 Controller 网关管理 API（`/api/v1/gateway/ai/*`，旧版
// 回退 Higress Console 会话）；两者都不可用时降级到 Controller 的只读路由
// 目录（#1242，L1）。未展示的字段在编辑时由 GatewayCreateModals 合并保留。
// `fallbackConfigWritable=false` 时 Controller 会剥离 fallbackConfig，页面
// 明确提示而不是假装可写。

import type * as ReactNS from "react";

import {
  deleteGatewayAiProvider,
  deleteGatewayAiRoute,
  fetchGatewayAiProviders,
  fetchGatewayAiRoutes,
  fetchGatewayRouteCatalog,
  type GatewayRouteCatalog,
} from "./api";
import { extractGatewayLists } from "./modelUnion";
import type { AiRouteLite, LlmProviderLite } from "./modelCatalog";
import {
  providerEndpointSummary,
  sanitizeProviderForDisplay,
} from "./lib/gatewayModel";
import { useThemeColors } from "./theme";
import { useT, translate, getLang } from "./i18n";
import {
  ProviderCreateModal,
  RouteCreateModal,
  type ProviderEditSource,
  type RouteEditSource,
} from "./GatewayCreateModals";
import { invalidateTags } from "./requestCache";
import ModelCatalogPanel from "./components/ModelCatalogPanel";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

type Source = "console" | "controller" | "none";
type Backend = "controller" | "console" | "unknown";

interface RouteRow {
  name: string;
  upstreams: string;
  aliases: string;
  /** 授权 consumer 与请求模型 alias 分列。 */
  consumers: string;
  path: string;
  modelPredicates: string;
  fallback: string;
  /** 网关原始记录（编辑预填全字段 + 只读详情用；只读目录源无）。 */
  rec?: RouteEditSource;
}

// alias 列的「按路由匹配」标记：生成（routeRowOf）与过滤（可请求模型全集）
// 必须同串——抽常量防止两端漂移。展示走 tr() 翻译（见列 render）。
const ROUTE_MATCH_MARK = "（按路由匹配）";

// Upstream provider weight line: EN face uses halfwidth parens + space, zh face uses fullwidth parens
// (defect #26: hardcoded fullwidth parens inside JSX/data strings leaking onto the EN face).
const fmtUpstream = (u: { provider: string; weight?: number | null }): string =>
  u.weight != null
    ? getLang() === "en"
      ? `${u.provider} (${u.weight}%)`
      : `${u.provider}（${u.weight}%）`
    : u.provider;

function routeRowOf(r: AiRouteLite): RouteRow {
  const ups = (r.upstreams || [])
    .map((u) => fmtUpstream(u))
    .join("、");
 //：preds 原先是 join("、") 后的字符串，下面
  // [...preds] spread 字符串 = 逐字符拆开（"d、e、p、s、k、-"）。
  // 拆成 predsArr（数组）+ 显示串两段，spread 用数组。
  const predsArr = (r.modelPredicates || []).map(
    (p) => `${p.matchType === "PRE" ? translate("前缀:") : ""}${String(p.matchValue)}`,
  );
  const preds = predsArr.join("、");
  const mappingKeys = (r.upstreams || [])
    .flatMap((u) => Object.keys(u.modelMapping ?? {}))
    .filter((k) => k && !k.includes("*"));
  const aliasSet = [...new Set([...mappingKeys, ...predsArr])];
  const consumers = [
    ...new Set([
      ...(r.allowedConsumers || []),
      ...(r.authConfig?.allowedConsumers || []),
    ]),
  ]
    .map((c) => c.replace(/^@/, ""))
    .join("、");
  const fallback = r.fallbackConfig?.enabled
    ? (r.fallbackConfig.upstreams || [])
        .map((u) => u.provider || "")
        .filter(Boolean)
        .join(" → ") || translate("已启用")
    : "—";
  const path = r.pathPredicate
    ? `${r.pathPredicate.matchType || "PRE"} ｜ ${String(r.pathPredicate.matchValue ?? "—")}`
    : "—";
  return {
    name: r.name,
    upstreams: ups || "—",
    aliases: aliasSet.join("、") || (preds ? ROUTE_MATCH_MARK : "—"),
    consumers: consumers || "—",
    path,
    modelPredicates: preds || "—",
    fallback,
  };
}

function providerRowName(p: LlmProviderLite): string {
  const mapping = p.rawConfigs?.modelMapping as
    | Record<string, string>
    | undefined;
  const keys = mapping ? Object.keys(mapping).filter((k) => !k.includes("*")) : [];
  return keys.length
    ? translate("{n}（{m} 映射）", { n: p.name, m: keys.length })
    : p.name;
}

const DETAIL_PRE: ReactNS.CSSProperties = {
  margin: 0,
  fontSize: 11,
  lineHeight: 1.5,
  maxHeight: 260,
  overflow: "auto",
  whiteSpace: "pre-wrap",
  wordBreak: "break-all",
  fontFamily: "monospace",
};

function ModelsTab() {
  const t = useThemeColors();
  const tr = useT();
  const [loading, setLoading] = React.useState(false);
  const [source, setSource] = React.useState<Source>("none");
  const [backend, setBackend] = React.useState<Backend>("unknown");
  const [fallbackConfigWritable, setFallbackConfigWritable] = React.useState<
    boolean | undefined
  >(undefined);
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const [consoleRoutes, setConsoleRoutes] = React.useState<AiRouteLite[]>([]);
  const [consoleProviders, setConsoleProviders] = React.useState<
    LlmProviderLite[]
  >([]);
  const [catalog, setCatalog] = React.useState<GatewayRouteCatalog | null>(null);
  const [note, setNote] = React.useState("");
  const [providerOpen, setProviderOpen] = React.useState(false);
  const [routeOpen, setRouteOpen] = React.useState(false);
  // 编辑入口（有写面时）——initial=网关原始记录（全字段预填）；null=创建模式。
  const [editingProvider, setEditingProvider] = React.useState<
    ProviderEditSource | null
  >(null);
  const [editingRoute, setEditingRoute] = React.useState<RouteEditSource | null>(
    null,
  );

  const openProviderModal = (rec: ProviderEditSource | null) => {
    setEditingProvider(rec);
    setProviderOpen(true);
  };
  const openRouteModal = (rec: RouteEditSource | null) => {
    setEditingRoute(rec);
    setRouteOpen(true);
  };

  const deleteRoute = async (name: string) => {
    try {
      const res = await deleteGatewayAiRoute(name);
      if (res.available) {
        antd.message.success(tr("已删除路由「{n}」", { n: name }));
        // 删路由=写路径 → 失效 gateway 再强刷。
        invalidateTags(["gateway"]);
        void load(true);
      } else {
        antd.message.error(res.detail || res.reason || tr("删除失败"));
      }
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : tr("删除失败"));
    }
  };
  const deleteProvider = async (name: string) => {
    try {
      const res = await deleteGatewayAiProvider(name);
      if (res.available) {
        antd.message.success(tr("已删除提供商「{n}」", { n: name }));
        // 删提供商=写路径 → 失效 gateway 再强刷。
        invalidateTags(["gateway"]);
        void load(true);
      } else {
        antd.message.error(res.detail || res.reason || tr("删除失败"));
      }
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : tr("删除失败"));
    }
  };

  // force 形参——手动刷新/保存/删除后传 true 绕
  // gateway 缓存读（仍写回），其余轮询/挂载走 30s TTL 缓存。
  const load = React.useCallback(async (force = false) => {
    setLoading(true);
    setNote("");
    try {
      const [routes, providers] = await Promise.all([
        fetchGatewayAiRoutes(force),
        fetchGatewayAiProviders(force),
      ]);
      if (routes.available && providers.available) {
        const { routesList, providersList, fallbackConfigWritable: fallbackWritable } =
          extractGatewayLists(routes.data, providers.data);
        setConsoleRoutes(routesList);
        setConsoleProviders(providersList);
        setSource("console");
        setBackend(
          routes.source === "controller" || routes.source === "console"
            ? routes.source
            : "unknown",
        );
        setFallbackConfigWritable(fallbackWritable);
        setCatalog(null);
        return;
      }
      // 网关管理面不可用（无 controller 管理权限且无 Console 会话）→ controller 只读目录降级。
      const cat = await fetchGatewayRouteCatalog();
      setCatalog(cat);
      setSource("controller");
      setBackend("unknown");
      setFallbackConfigWritable(undefined);
      setConsoleRoutes([]);
      setConsoleProviders([]);
      if (!cat.routes || cat.routes.length === 0) {
        setNote(tr("路由目录为空——检查 Higress 是否已配置 AI 路由"));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("403")) {
        // #1242 只读目录仅 L1 可读：模型域对 L2 已整体隐藏（ManageRail
        // adminOnly + ManagePage 域守卫），此分支只兜底竞态/深链——
        // 显中性空态（复用既有「数据不可用」键），不再显 L1 提示（0.5.1-beta1.3）。
        setSource("none");
        setBackend("unknown");
        setFallbackConfigWritable(undefined);
        setNote(tr("数据不可用"));
      } else if (msg.includes("404")) {
        // 旧 controller（#1242 未部署）/ Console 均不可用。
        setSource("none");
        setBackend("unknown");
        setFallbackConfigWritable(undefined);
        setNote(
          tr("模型网关数据不可用——网关管理凭据未配置且 Controller 版本过旧（需含 #1242 路由目录端点）"),
        );
      } else if (/HTTP 5\d{2}/.test(msg)) {
        // 5xx（如 501=controller 网关后端未配置 / 502=Console 不可达）——
        // 服务端问题，给可操作提示，不显原始错误噪音。
        setSource("none");
        setBackend("unknown");
        setFallbackConfigWritable(undefined);
        setNote(
          tr("模型网关数据暂不可用（Controller 返回 5xx）——请检查 Controller 的网关后端配置（Higress Console 可达性与凭据），稍后重试"),
        );
      } else {
        setSource("none");
        setBackend("unknown");
        setFallbackConfigWritable(undefined);
        setNote(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [tr]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const routeRows: RouteRow[] =
    source === "console"
      ? consoleRoutes.map((rec) => ({
          ...routeRowOf(rec),
          // 网关管理面原始记录（全字段；编辑与只读详情均用此记录）。
          rec,
        }))
      : (catalog?.routes || []).map((r) => ({
          name: r.name,
          upstreams: (r.upstreams || [])
            .map((u) => fmtUpstream(u))
            .join("、") || "—",
          // controller 源（#1242 目录）无 predicate/modelMapping → alias 不可知。
          aliases: "—（目录源无 alias 数据）",
          consumers: (r.allowedConsumers || [])
            .map((c) => c.replace(/^@/, ""))
            .join("、") || "—",
          path: "—",
          modelPredicates: "—",
          fallback: "—",
        }));

  const routeColumns = [
    { title: tr("路由"), dataIndex: "name", key: "name" },
    { title: tr("路径匹配"), dataIndex: "path", key: "path" },
    { title: tr("模型匹配"), dataIndex: "modelPredicates", key: "modelPredicates" },
    {
      title:
        source === "controller" ? tr("上游提供商") : tr("上游提供商（权重）"),
      dataIndex: "upstreams",
      key: "upstreams",
    },
    {
      // P7a：alias 逐字拆开 bug 修后，本列正常显示请求模型别名。
      // 展示位 tr()：标记串/目录源兜底串命中词典，普通 alias 名原样回退。
      title: tr("请求模型（alias）"),
      dataIndex: "aliases",
      key: "aliases",
      render: (v: string) => tr(v),
    },
    { title: tr("授权 Consumer"), dataIndex: "consumers", key: "consumers" },
    { title: tr("降级策略"), dataIndex: "fallback", key: "fallback" },
    // 编辑/删除（有网关写面时；controller 只读目录无原始记录，不显入口）。
    ...(source === "console"
      ? [
          {
            title: tr("操作"),
            key: "ops",
            width: 140,
            render: (_: unknown, row: RouteRow) => (
              <span style={{ display: "flex", gap: 6 }}>
                <antd.Button size="small" onClick={() => openRouteModal(row.rec ?? null)}>
                  {tr("编辑")}
                </antd.Button>
                <antd.Popconfirm
                  title={tr("删除路由「{n}」？", { n: row.name })}
                  okText={tr("删除")}
                  cancelText={tr("取消")}
                  onConfirm={() => void deleteRoute(row.name)}
                >
                  <antd.Button size="small" danger>
                    {tr("删除")}
                  </antd.Button>
                </antd.Popconfirm>
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div style={{ padding: 16, maxWidth: 1180 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <antd.Typography.Title level={4} style={{ margin: 0 }}>
          {tr("模型网关配置")}
        </antd.Typography.Title>
        <antd.Tag color={source === "console" ? "blue" : "orange"}>
          {source === "console"
            ? backend === "controller"
              ? tr("Controller 网关管理 API（读写）")
              : backend === "console"
                ? tr("Higress Console（透传）")
                : tr("网关管理（读写）")
            : source === "controller"
              ? tr("Controller 只读目录（#1242）")
              : tr("数据不可用")}
        </antd.Tag>
        <antd.Tag>{source === "console" ? tr("读写") : tr("只读")}</antd.Tag>
        {source === "console" && typeof fallbackConfigWritable === "boolean" ? (
          <antd.Tag color={fallbackConfigWritable ? "green" : "orange"}>
            {fallbackConfigWritable ? tr("降级配置可写") : tr("降级配置只读")}
          </antd.Tag>
        ) : null}
        <antd.Button size="small" onClick={() => void load(true)} loading={loading}>
          {tr("刷新")}
        </antd.Button>
        <antd.Button size="small" onClick={() => setCatalogOpen(true)}>
          {tr("平台模型目录")}
        </antd.Button>
        {source === "console" ? (
          <>
            <antd.Button
              size="small"
              type="primary"
              onClick={() => openProviderModal(null)}
            >
              {tr("添加提供商")}
            </antd.Button>
            <antd.Button size="small" onClick={() => openRouteModal(null)}>
              {tr("添加路由")}
            </antd.Button>
          </>
        ) : null}
      </div>

      {/* 写面提示按真实数据源区分（Controller 网关管理 API 或 Console 会话；
 controller 只读路由目录无写面）。 */}
      {source === "console" ? (
        <antd.Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message={tr("添加/编辑/删除经网关管理面透传到 Higress（Controller 网关管理 API 优先，旧版回退 Higress Console 会话）")}
        />
      ) : source === "controller" ? (
        <antd.Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message={tr("当前数据来自 Controller 只读路由目录；编辑/删除需要可用的 Controller 网关管理权限或 Higress Console 会话")}
        />
      ) : null}
      {source === "console" &&
      fallbackConfigWritable === false &&
      consoleRoutes.some((r) => r.fallbackConfig?.enabled) ? (
        <antd.Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message={tr("Controller 未开放降级配置写入（AGENTTEAMS_HIGRESS_FALLBACK_CONFIG_WRITE_ENABLED）；编辑并保存路由会移除现有 fallbackConfig。")}
        />
      ) : null}

      {note ? (
        <antd.Alert
          type={source === "none" ? "warning" : "info"}
          showIcon
          style={{ marginBottom: 14 }}
          message={note}
        />
      ) : null}

      {loading ? (
        <div style={{ padding: 30 }}>
          <antd.Spin />
        </div>
      ) : source === "none" ? (
        <antd.Empty description={tr("暂无模型网关数据")} />
      ) : (
        <>
          <antd.Typography.Text strong style={{ display: "block", margin: "10px 0 6px" }}>
            {tr("AI 路由（{n}）", { n: routeRows.length })}
          </antd.Typography.Text>
          <antd.Table
            size="small"
            rowKey="name"
            columns={routeColumns}
            dataSource={routeRows}
            pagination={routeRows.length > 10 ? { pageSize: 10 } : false}
            // 列多 → 表内横滚（设计内，同 .wb-table-fade-r 档）。
            scroll={{ x: 1000 }}
            locale={{ emptyText: tr("暂无 AI 路由") }}
            expandable={{
              rowExpandable: (row: RouteRow) => !!row.rec,
              expandedRowRender: (row: RouteRow) =>
                row.rec ? (
                  <pre style={DETAIL_PRE}>{JSON.stringify(row.rec, null, 2)}</pre>
                ) : null,
            }}
          />
          {source === "console" ? (
            <>
 {/* P7b（全套抄 dashboard）：可请求模型（alias）全集——
 路由 predicate/mapping 去重聚合，即 Worker 模型下拉的
 「网关 alias」分组内容（dashboard 模型页同信息）。 */}
              {(() => {
                const all = [...new Set(routeRows.flatMap((r) =>
                  r.aliases
                    .split("、")
                    .map((a) => a.trim())
                    .filter((a) => a && a !== ROUTE_MATCH_MARK),
                ))].sort();
                if (all.length === 0) return null;
                return (
                  <>
                    <antd.Typography.Text
                      strong
                      style={{ display: "block", margin: "16px 0 6px" }}
                    >
                      {tr("可请求模型（alias 全集，{n}）", { n: all.length })}
                    </antd.Typography.Text>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {all.map((a) => (
                        <antd.Tag key={a} style={{ margin: 0, fontFamily: "monospace" }}>
                          {a}
                        </antd.Tag>
                      ))}
                    </div>
                  </>
                );
              })()}
              <antd.Typography.Text
                strong
                style={{ display: "block", margin: "16px 0 6px" }}
              >
                {tr("LLM Provider（{n}）", { n: consoleProviders.length })}
              </antd.Typography.Text>
              <antd.Table
                size="small"
                rowKey="name"
                columns={[
                  {
                    title: tr("Provider"),
                    key: "p",
                    render: (_: unknown, p: LlmProviderLite) => providerRowName(p),
                  },
                  {
                    title: tr("类型"),
                    key: "type",
                    render: (_: unknown, p: LlmProviderLite) => p.type || "—",
                  },
                  {
                    title: tr("协议"),
                    key: "protocol",
                    render: (_: unknown, p: LlmProviderLite) => p.protocol || "—",
                  },
                  {
                    title: tr("端点"),
                    key: "endpoint",
                    render: (_: unknown, p: LlmProviderLite) =>
                      providerEndpointSummary(p.type || "", p.rawConfigs) || "—",
                  },
                  {
                    title: tr("凭据"),
                    key: "credentials",
                    render: (_: unknown, p: LlmProviderLite) =>
                      typeof p.tokenCount === "number" ? String(p.tokenCount) : "—",
                  },
                  {
                    // 编辑/删除（有网关写面时）。
                    title: tr("操作"),
                    key: "ops",
                    width: 140,
                    render: (_: unknown, p: LlmProviderLite) => (
                      <span style={{ display: "flex", gap: 6 }}>
                        <antd.Button
                          size="small"
                          onClick={() => openProviderModal(p as unknown as ProviderEditSource)}
                        >
                          {tr("编辑")}
                        </antd.Button>
                        <antd.Popconfirm
                          title={tr("删除提供商「{n}」？", { n: p.name })}
                          okText={tr("删除")}
                          cancelText={tr("取消")}
                          onConfirm={() => void deleteProvider(p.name)}
                        >
                          <antd.Button size="small" danger>
                            {tr("删除")}
                          </antd.Button>
                        </antd.Popconfirm>
                      </span>
                    ),
                  },
                ]}
                dataSource={consoleProviders}
                pagination={consoleProviders.length > 10 ? { pageSize: 10 } : false}
                scroll={{ x: 900 }}
                expandable={{
                  expandedRowRender: (p: LlmProviderLite) => (
                    <pre style={DETAIL_PRE}>
                      {JSON.stringify(sanitizeProviderForDisplay(p), null, 2)}
                    </pre>
                  ),
                }}
                locale={{ emptyText: tr("暂无 Provider") }}
              />
            </>
          ) : null}
        </>
      )}
      <ProviderCreateModal
        open={providerOpen}
        onClose={() => setProviderOpen(false)}
        onSaved={() => {
          // 保存 provider=写路径 → 失效 gateway 再强刷。
          invalidateTags(["gateway"]);
          void load(true);
        }}
        initial={editingProvider}
      />
      <RouteCreateModal
        open={routeOpen}
        onClose={() => setRouteOpen(false)}
        onSaved={() => {
          // 保存 route=写路径 → 失效 gateway 再强刷。
          invalidateTags(["gateway"]);
          void load(true);
        }}
        providerNames={consoleProviders.map((p) => p.name)}
        initial={editingRoute}
        fallbackConfigWritable={fallbackConfigWritable}
      />
      <antd.Drawer
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        width="90vw"
        title={tr("平台模型目录")}
      >
        {catalogOpen ? <ModelCatalogPanel /> : null}
      </antd.Drawer>
      {/* 主题引用保留（表格外框与页面底色一致）——防 t 未用告警。 */}
      <div style={{ display: "none", background: t.bg }} />
    </div>
  );
}

// 面板级 memo——父级（WorkbenchPage）重渲染
// 且 props 无变化时跳过（修复前全仓零 memo，切 tab 帧断 183-200ms）。
export default React.memo(ModelsTab);
