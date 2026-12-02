// （P7，「插件要加上和 dashboard 一样的模型
// 配置页面」）：模型网关配置页（插件版，只读 v1）。
//
// 数据面双源（与 dashboard 「controller-first 只读降级」同语义）：
// ① Higress Console 会话可用 → fetchGatewayAiRoutes/AiProviders 透传读
// （alias 层完整：路由 predicate + 上游 modelMapping + providers）
// ② 无会话 → fetchGatewayRouteCatalog（controller #1242 只读路由目录，
// controller token 鉴权，L1-only）
// ③ 旧 controller（404）→ 目录节隐藏 + 原因说明（版本门控，零报错）
//
// v1 只读：路由/提供商编辑（Console 写面透传）不在本版——写面依赖后端代理
// 白名单扩展，另排（P7b 待）。页面价值 = 无 dashboard 时看模型网关
// 实况 + Console 会话失效时的只读兜底（与 dashboard models-section 同）。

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
import { useThemeColors } from "./theme";
import { useT, translate, getLang } from "./i18n";
import {
  ProviderCreateModal,
  RouteCreateModal,
  type ProviderEditSource,
  type RouteEditSource,
} from "./GatewayCreateModals";
import { invalidateTags } from "./requestCache";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

type Source = "console" | "controller" | "none";

interface RouteRow {
  name: string;
  upstreams: string;
  aliases: string;
 /** P7b（全套抄 dashboard）：授权 consumer 与请求模型 alias 分列
 * （原先 controller 源把 allowedConsumers 填进 alias 列，语义错位）。 */
  consumers: string;
  /** console 源的 Console 原始记录（编辑预填全字段用；controller 源无）。 */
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
 // （P7）：preds 原先是 join("、") 后的字符串，下面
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
  return {
    name: r.name,
    upstreams: ups || "—",
    aliases: aliasSet.join("、") || (preds ? ROUTE_MATCH_MARK : "—"),
    consumers: (r.allowedConsumers || [])
      .map((c) => c.replace(/^@/, ""))
      .join("、") || "—",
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

function ModelsTab() {
  const t = useThemeColors();
  const tr = useT();
  const [loading, setLoading] = React.useState(false);
  const [source, setSource] = React.useState<Source>("none");
  const [consoleRoutes, setConsoleRoutes] = React.useState<AiRouteLite[]>([]);
  const [consoleProviders, setConsoleProviders] = React.useState<
    LlmProviderLite[]
  >([]);
  const [catalog, setCatalog] = React.useState<GatewayRouteCatalog | null>(null);
  const [note, setNote] = React.useState("");
  const [providerOpen, setProviderOpen] = React.useState(false);
  const [routeOpen, setRouteOpen] = React.useState(false);
  // 编辑入口（Console 源才有写面）——initial=Console 原始
  // 记录（全字段预填）；null=创建模式。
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
        const { routesList, providersList } = extractGatewayLists(
          routes.data,
          providers.data,
        );
        setConsoleRoutes(routesList);
        setConsoleProviders(providersList);
        setSource("console");
        setCatalog(null);
        return;
      }
      // Console 会话不可用（token 模式 / 会话失效）→ controller 只读目录降级。
      const cat = await fetchGatewayRouteCatalog();
      setCatalog(cat);
      setSource("controller");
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
        setNote(tr("数据不可用"));
      } else if (msg.includes("404")) {
        // 旧 controller（#1242 未部署）/ Console 均不可用。
        setSource("none");
        setNote(
          tr("模型网关数据不可用——Console 会话未配置且 Controller 版本过旧（需含 #1242 路由目录端点）"),
        );
      } else if (/HTTP 5\d{2}/.test(msg)) {
        // 5xx（如 501=controller 网关后端未配置 / 502=Console 不可达）——
        // 服务端问题，给可操作提示，不显原始错误噪音。
        setSource("none");
        setNote(
          tr("模型网关数据暂不可用（Controller 返回 5xx）——请检查 Controller 的网关后端配置（Higress Console 可达性与凭据），稍后重试"),
        );
      } else {
        setSource("none");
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
          // console 源=Console 原始记录（runtime 全字段；lite 类型是其子集）。
          rec: rec as unknown as RouteEditSource,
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
        }));

  const routeColumns = [
    { title: tr("路由"), dataIndex: "name", key: "name" },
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
    // 编辑/删除（仅 Console 源=有写面；controller 只读目录
    // 无原始记录，不显入口）。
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
    <div style={{ padding: 16, maxWidth: 1000 }}>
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
            ? tr("Higress Console（透传）")
            : source === "controller"
              ? tr("Controller 只读目录（#1242）")
              : tr("数据不可用")}
        </antd.Tag>
        <antd.Tag>{source === "console" ? tr("读写") : tr("只读")}</antd.Tag>
        <antd.Button size="small" onClick={() => void load(true)} loading={loading}>
          {tr("刷新")}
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

      {/* 写面提示按数据源区分（console=全功能透传；
 controller=只读，编辑/删除需 Console 会话）。 */}
      {source === "console" ? (
        <antd.Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message={tr("添加/编辑/删除经 Console 会话透传到 Higress Console（与 dashboard 模型管理面同款端点）")}
        />
      ) : source === "controller" ? (
        <antd.Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message={tr("当前为只读——编辑/删除需管理员账号密码验证（Console 会话）后开放")}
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
            // 5 列自然宽 > 窄容器 → 表内横滚（设计内，同 .wb-table-fade-r 档）。
            scroll={{ x: 640 }}
            locale={{ emptyText: tr("暂无 AI 路由") }}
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
                    // 编辑/删除（console 源=有写面）。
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
      />
      {/* 主题引用保留（表格外框与页面底色一致）——防 t 未用告警。 */}
      <div style={{ display: "none", background: t.bg }} />
    </div>
  );
}

// 面板级 memo——父级（WorkbenchPage）重渲染
// 且 props 无变化时跳过（修复前全仓零 memo，切 tab 帧断 183-200ms）。
export default React.memo(ModelsTab);
