// Higress 网关 Provider / AI Route 编辑弹窗。
//
// 写面契约：编辑必须先读取现有记录，再只覆盖表单拥有的字段；未展示的字段
// （rawConfigs 的 customSettings/类型专属键、tokenFailoverConfig 的其它阈值、
// route 的 domains/headerPredicates/urlParamPredicates/fallbackConfig/cors/
// customConfigs 等）经 merge 原样带回，避免整替换语义造成静默丢失。
// Provider/route 读面由 BFF 透传 Controller 网关管理 API 或 Higress Console
// 会话；fallbackConfig 的可写性由 Controller 的 fallbackConfigWritable 标志
// 决定，未开放时表单不提交该字段并明确提示。

import type * as ReactNS from "react";

import {
  createGatewayAiProvider,
  createGatewayAiRoute,
  fetchGatewayConsumers,
  fetchGatewayProviderTypes,
  updateGatewayAiProvider,
  updateGatewayAiRoute,
} from "./api";
import { useT } from "./i18n";
import type { AiRouteLite, LlmProviderLite } from "./modelCatalog";
import {
  PROVIDER_TYPE_VALUES,
  buildProviderRawConfigs,
  extractProviderRawExtras,
  isValidProviderConnectionId,
  mergeRouteUpdate,
  mergeTokenFailoverConfig,
  parseJsonRecord,
  parseMappings,
  parseModelPredicates,
  routeCredentialTypes,
  upstreamWeightsValid,
  type ProviderTypeDescriptor,
} from "./lib/gatewayModel";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** 与 Higress SDK `LlmProviderType` 同步的完整类型列表（Console 版本更新时
 * 只在此处增删；表单不宣称支持所有类型的专属 rawConfigs）。 */
const PROVIDER_TYPE_OPTIONS = PROVIDER_TYPE_VALUES.map((v) => ({ value: v, label: v }));

const TOKEN_FAILOVER_DEFAULTS = {
  failureThreshold: 1,
  successThreshold: 1,
  healthCheckInterval: 5000,
  healthCheckTimeout: 10000,
};

const LBL: React.CSSProperties = {
  fontSize: 12,
  color: "#888",
  marginBottom: 4,
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** 保存成功后的回调（创建/编辑共用——调用方刷新列表）。 */
  onSaved: () => void;
}

/** 编辑预填源（Higress Provider 记录；字段为读面实际返回的子集/全量）。 */
export type ProviderEditSource = LlmProviderLite;

/** 编辑预填源（Higress AI Route 记录；未编辑字段在提交时原样带回）。 */
export type RouteEditSource = AiRouteLite;

export function ProviderCreateModal({
  open,
  onClose,
  onSaved,
  initial,
}: ModalProps & { initial?: ProviderEditSource | null }) {
  const tr = useT();
  const [name, setName] = React.useState("");
  const [ptype, setPtype] = React.useState("openai");
  const [protocol, setProtocol] = React.useState<string>("openai/v1");
  const [tokensText, setTokensText] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [mappingsText, setMappingsText] = React.useState("");
  const [remoteProviderTypes, setRemoteProviderTypes] = React.useState<
    ProviderTypeDescriptor[] | null
  >(null);
  const [extrasText, setExtrasText] = React.useState("{}");
  const [failover, setFailover] = React.useState(false);
  const [failoverModel, setFailoverModel] = React.useState("");
  const [failureThreshold, setFailureThreshold] = React.useState<number | null | undefined>(
    TOKEN_FAILOVER_DEFAULTS.failureThreshold,
  );
  const [successThreshold, setSuccessThreshold] = React.useState<number | null | undefined>(
    TOKEN_FAILOVER_DEFAULTS.successThreshold,
  );
  const [healthCheckInterval, setHealthCheckInterval] = React.useState<number | null | undefined>(
    TOKEN_FAILOVER_DEFAULTS.healthCheckInterval,
  );
  const [healthCheckTimeout, setHealthCheckTimeout] = React.useState<number | null | undefined>(
    TOKEN_FAILOVER_DEFAULTS.healthCheckTimeout,
  );
  const [tokenCount, setTokenCount] = React.useState<number | undefined>(undefined);
  const [description, setDescription] = React.useState("");
  const [proxyName, setProxyName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const reset = () => {
    setName("");
    setPtype("openai");
    setProtocol("openai/v1");
    setTokensText("");
    setBaseUrl("");
    setMappingsText("");
    setExtrasText("{}");
    setFailover(false);
    setFailoverModel("");
    setFailureThreshold(TOKEN_FAILOVER_DEFAULTS.failureThreshold);
    setSuccessThreshold(TOKEN_FAILOVER_DEFAULTS.successThreshold);
    setHealthCheckInterval(TOKEN_FAILOVER_DEFAULTS.healthCheckInterval);
    setHealthCheckTimeout(TOKEN_FAILOVER_DEFAULTS.healthCheckTimeout);
    setTokenCount(undefined);
    setDescription("");
    setProxyName("");
  };

  const isEdit = !!initial;

  // 打开时预填（编辑）或清空（创建）；initial 身份变化（换行编辑）时重填。
  React.useEffect(() => {
    if (!open) return;
    if (initial) {
      const rc = initial.rawConfigs || {};
      const mm = rc.modelMapping as Record<string, string> | undefined;
      const tf = initial.tokenFailoverConfig ?? {};
      setName(initial.name);
      setPtype(initial.type || "openai");
      setProtocol(initial.protocol || "openai/v1");
      // tokens 不预填（留空=保持现有凭据，避免把回显值回写成真实凭据）。
      setTokensText("");
      setBaseUrl(typeof rc.openaiCustomUrl === "string" ? rc.openaiCustomUrl : "");
      setMappingsText(mm ? Object.entries(mm).map(([k, v]) => `${k}=${v}`).join("\n") : "");
      setExtrasText(JSON.stringify(extractProviderRawExtras(rc), null, 2));
      setFailover(!!tf.enabled);
      setFailoverModel(tf.healthCheckModel || "");
      setFailureThreshold(tf.failureThreshold ?? undefined);
      setSuccessThreshold(tf.successThreshold ?? undefined);
      setHealthCheckInterval(tf.healthCheckInterval ?? undefined);
      setHealthCheckTimeout(tf.healthCheckTimeout ?? undefined);
      setTokenCount(typeof initial.tokenCount === "number" ? initial.tokenCount : undefined);
      setDescription(initial.description || "");
      setProxyName(initial.proxyName || "");
    } else {
      reset();
    }
    // reset 为稳定逻辑（只调 state setter），不列入依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  // Feature-detect the future provider-types/schema API. When it is missing
  // (current Higress), the local Console-enabled list below is the fallback.
  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    void fetchGatewayProviderTypes()
      .then((res) => {
        if (alive) setRemoteProviderTypes(res.available ? res.types : null);
      })
      .catch(() => {
        if (alive) setRemoteProviderTypes(null);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const submit = async () => {
    const nm = name.trim();
    if (!nm) {
      antd.message.error(tr("名称不能为空"));
      return;
    }
    if (!isEdit && !isValidProviderConnectionId(nm)) {
      antd.message.error(
        tr("Provider 名称只能使用 1-40 位小写字母/数字/连字符，且首尾必须是字母或数字"),
      );
      return;
    }
    let extras: Record<string, unknown>;
    try {
      extras = parseJsonRecord(extrasText);
    } catch {
      antd.message.error(tr("高级 rawConfigs 必须是 JSON 对象"));
      return;
    }
    const tokens = tokensText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const rawConfigs = buildProviderRawConfigs({
      extras,
      baseUrl,
      modelMapping: parseMappings(mappingsText),
    });
    // Token presence is decided by the gateway; provider type rules are not
    // exposed by an API yet, so do not block creation on a copied local rule.
    if (
      failover &&
      [failureThreshold, successThreshold, healthCheckInterval, healthCheckTimeout].some(
        (v) => typeof v !== "number" || !Number.isFinite(v),
      )
    ) {
      antd.message.error(tr("启用令牌故障转移时需填写完整阈值与超时"));
      return;
    }
    const tokenFailoverConfig = mergeTokenFailoverConfig(
      initial?.tokenFailoverConfig,
      {
        enabled: failover,
        failureThreshold,
        successThreshold,
        healthCheckInterval,
        healthCheckTimeout,
        healthCheckModel: failoverModel,
      },
    );
    // 创建=全量（含 name）；编辑=与 dashboard serializeProviderForm(isUpdate)
    // 同款——body 不含 name（名称在 URL 路径上）、tokens 留空=不提交（Console
    // 保持现有凭据）。未展示字段（rawConfigs 未知键 / failover 阈值 / proxyName）
    // 全部保留。
    const body: Record<string, unknown> = { type: ptype, protocol };
    if (!isEdit) body.name = nm;
    if (tokens.length > 0) body.tokens = tokens;
    if (tokenFailoverConfig) body.tokenFailoverConfig = tokenFailoverConfig;
    if (proxyName) body.proxyName = proxyName;
    if (Object.keys(rawConfigs).length > 0 || (isEdit && initial?.rawConfigs)) {
      body.rawConfigs = rawConfigs;
    }
    setBusy(true);
    try {
      const res = isEdit
        ? await updateGatewayAiProvider(initial!.name, body)
        : await createGatewayAiProvider(body);
      if (res.available) {
        antd.message.success(
          isEdit
            ? tr("已更新提供商「{n}」", { n: initial!.name })
            : tr("已创建提供商「{n}」", { n: nm }),
        );
        reset();
        onSaved();
        onClose();
      } else {
        antd.message.error(res.detail || res.reason || (isEdit ? tr("更新失败") : tr("创建失败")));
      }
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : (isEdit ? tr("更新失败") : tr("创建失败")));
    } finally {
      setBusy(false);
    }
  };

  const openaiEndpointFields = ptype === "openai";
  const enabledRemoteTypes = (remoteProviderTypes ?? []).filter((t) => t.enabled !== false);
  const baseTypeOptions =
    enabledRemoteTypes.length > 0
      ? enabledRemoteTypes.map((t) => ({ value: t.value, label: t.label || t.value }))
      : PROVIDER_TYPE_OPTIONS;
  const typeOptions =
    ptype && !baseTypeOptions.some((o) => o.value === ptype)
      ? [{ value: ptype, label: tr("{t}（当前网关不可用）", { t: ptype }), disabled: true }, ...baseTypeOptions]
      : baseTypeOptions;

  return (
    <antd.Modal
      title={isEdit ? tr("编辑提供商") : tr("添加提供商")}
      open={open}
      onCancel={() => {
        if (!busy) onClose();
      }}
      onOk={() => void submit()}
      okText={isEdit ? tr("保存") : tr("创建")}
      cancelText={tr("取消")}
      confirmLoading={busy}
      width={620}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <div style={LBL}>{tr("名称")}</div>
          <antd.Input
            aria-label={tr("名称")}
            value={name}
            disabled={isEdit}
            onChange={(e: { target: { value: string } }) => setName(e.target.value)}
            placeholder="deepseek-cloud"
          />
          {isEdit ? (
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
              {tr("编辑模式：名称不可修改（按原名称提交）")}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
              {tr("1-40 位小写字母/数字/连字符，首尾为字母或数字")}
            </div>
          )}
          {isEdit && description ? (
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
              {tr("描述")}：{description}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={LBL}>{tr("类型")}</div>
            <antd.Select
              aria-label={tr("类型")}
              style={{ width: "100%" }}
              showSearch
              value={ptype}
              options={typeOptions}
              onChange={(v: string) => setPtype(v)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={LBL}>{tr("协议")}</div>
            <antd.Select
              aria-label={tr("协议")}
              style={{ width: "100%" }}
              value={protocol}
              options={[
                { value: "openai/v1", label: "openai/v1" },
                { value: "original", label: "original" },
              ]}
              onChange={(v: string) => setProtocol(v)}
            />
          </div>
        </div>
        <div>
          <div style={LBL}>
            {isEdit ? tr("令牌（每行一个，留空=保持现有凭据）") : tr("令牌（每行一个）")}
          </div>
          <antd.Input.TextArea
            aria-label={
              isEdit
                ? tr("令牌（每行一个，留空=保持现有凭据）")
                : tr("令牌（每行一个）")
            }
            rows={3}
            value={tokensText}
            onChange={(e: { target: { value: string } }) => setTokensText(e.target.value)}
            placeholder="sk-..."
          />
          {isEdit && typeof tokenCount === "number" ? (
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
              {tr("已配置 {n} 个凭据", { n: tokenCount })}
            </div>
          ) : null}
        </div>
        {openaiEndpointFields ? (
          <div>
            <div style={LBL}>{tr("Base URL（可选）")}</div>
            <antd.Input
              aria-label={tr("Base URL（可选）")}
              value={baseUrl}
              onChange={(e: { target: { value: string } }) => setBaseUrl(e.target.value)}
              placeholder="https://api.deepseek.com"
            />
          </div>
        ) : (
          <div style={{ fontSize: 11, color: "#999" }}>
            {tr("仅 OpenAI 类型使用 Base URL；其他类型的专属字段（含 providerBasePath）请写在下方的 rawConfigs JSON。")}
          </div>
        )}
        <div>
          <div style={LBL}>{tr("模型映射（每行 pattern=目标模型，可选）")}</div>
          <antd.Input.TextArea
            aria-label={tr("模型映射（每行 pattern=目标模型，可选）")}
            rows={2}
            value={mappingsText}
            onChange={(e: { target: { value: string } }) => setMappingsText(e.target.value)}
            placeholder="deepseek-v4-flash=deepseek-chat"
          />
        </div>
        <div>
          <div style={LBL}>{tr("高级 rawConfigs（JSON，可选；仅未结构化字段）")}</div>
          <antd.Input.TextArea
            aria-label={tr("高级 rawConfigs（JSON，可选；仅未结构化字段）")}
            rows={5}
            value={extrasText}
            onChange={(e: { target: { value: string } }) => setExtrasText(e.target.value)}
            placeholder='{"customSettings": [], "reasoningContentMode": "passthrough"}'
            style={{ fontFamily: "monospace", fontSize: 12 }}
          />
          <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
            {tr("保留并编辑未列出的 Higress rawConfigs 字段（如 customSettings、类型专属字段、providerBasePath）；openaiCustomUrl/modelMapping 由上方控件管理。")}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <antd.Switch aria-label={tr("令牌故障转移（可选）")} checked={failover} onChange={(v: boolean) => setFailover(v)} />
          <span>{tr("令牌故障转移（可选）")}</span>
        </div>
        {failover ? (
          <>
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div style={LBL}>{tr("最少连续失败次数（令牌不可用阈值）")}</div>
                <antd.InputNumber
                  aria-label={tr("最少连续失败次数（令牌不可用阈值）")}
                  style={{ width: "100%" }}
                  min={1}
                  value={failureThreshold}
                  onChange={(v: number | null) => setFailureThreshold(v)}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={LBL}>{tr("最少连续成功次数（令牌恢复阈值）")}</div>
                <antd.InputNumber
                  aria-label={tr("最少连续成功次数（令牌恢复阈值）")}
                  style={{ width: "100%" }}
                  min={1}
                  value={successThreshold}
                  onChange={(v: number | null) => setSuccessThreshold(v)}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div style={LBL}>{tr("健康检测间隔（毫秒）")}</div>
                <antd.InputNumber
                  aria-label={tr("健康检测间隔（毫秒）")}
                  style={{ width: "100%" }}
                  min={1}
                  value={healthCheckInterval}
                  onChange={(v: number | null) => setHealthCheckInterval(v)}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={LBL}>{tr("健康检测超时（毫秒）")}</div>
                <antd.InputNumber
                  aria-label={tr("健康检测超时（毫秒）")}
                  style={{ width: "100%" }}
                  min={1}
                  value={healthCheckTimeout}
                  onChange={(v: number | null) => setHealthCheckTimeout(v)}
                />
              </div>
            </div>
            <div>
              <div style={LBL}>{tr("健康检查模型（可选）")}</div>
              <antd.Input
                aria-label={tr("健康检查模型（可选）")}
                value={failoverModel}
                onChange={(e: { target: { value: string } }) => setFailoverModel(e.target.value)}
                placeholder={tr("健康检查模型（可选）")}
              />
            </div>
          </>
        ) : null}
      </div>
    </antd.Modal>
  );
}

interface UpstreamRow {
  provider: string;
  weight: number;
  mapping: string;
}

export function RouteCreateModal({
  open,
  onClose,
  onSaved,
  providerNames,
  initial,
  fallbackConfigWritable,
}: ModalProps & {
  providerNames: string[];
  initial?: RouteEditSource | null;
  /** false = Controller 不会写入 fallbackConfig（该字段只读且保存会清除）。 */
  fallbackConfigWritable?: boolean;
}) {
  const tr = useT();
  const [name, setName] = React.useState("");
  const [pathValue, setPathValue] = React.useState("/");
  const [predsText, setPredsText] = React.useState("");
  const [rows, setRows] = React.useState<UpstreamRow[]>([
    { provider: "", weight: 100, mapping: "" },
  ]);
  const [authEnabled, setAuthEnabled] = React.useState(true);
  const [keyAuth, setKeyAuth] = React.useState(true);
  const [consumers, setConsumers] = React.useState<string[]>([]);
  const [consumerOptions, setConsumerOptions] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);

  const reset = () => {
    setName("");
    setPathValue("/");
    setPredsText("");
    setRows([{ provider: "", weight: 100, mapping: "" }]);
    setAuthEnabled(true);
    setKeyAuth(true);
    setConsumers([]);
  };

  const updateRow = (idx: number, patch: Partial<UpstreamRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const isEdit = !!initial;

  // 打开时预填（编辑）或清空（创建）；initial 身份变化（换行编辑）时重填。
  React.useEffect(() => {
    if (!open) return;
    if (initial) {
      setName(initial.name);
      setPathValue(initial.pathPredicate?.matchValue || "/");
      setPredsText(
        (initial.modelPredicates || [])
          .map((p) => `${p.matchType === "PRE" ? "PRE" : "EQUAL"}:${p.matchValue}`)
          .join("\n"),
      );
      const ups = (initial.upstreams || []).map((u) => ({
        provider: u.provider,
        weight: u.weight ?? 100,
        mapping: Object.entries(u.modelMapping || {})
          .map(([k, v]) => `${k}=${v}`)
          .join("\n"),
      }));
      setRows(ups.length ? ups : [{ provider: "", weight: 100, mapping: "" }]);
      setAuthEnabled(initial.authConfig?.enabled ?? true);
      setKeyAuth(
        (initial.authConfig?.allowedCredentialTypes || []).includes("key-auth"),
      );
      setConsumers(initial.authConfig?.allowedConsumers || []);
    } else {
      reset();
    }
    // reset 为稳定逻辑（只调 state setter），不列入依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  // 路由表单的 consumer 下拉来自 Controller 的只读名单；拉取失败时仍可用
  // tags 输入名称（不阻塞路由编辑）。
  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    void fetchGatewayConsumers().then((names) => {
      if (alive) setConsumerOptions(names);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const submit = async () => {
    const nm = name.trim();
    if (!nm) {
      antd.message.error(tr("名称不能为空"));
      return;
    }
    const ups = rows.filter((r) => r.provider.trim());
    if (ups.length === 0) {
      antd.message.error(tr("至少需要一个上游"));
      return;
    }
    if (!upstreamWeightsValid(ups)) {
      antd.message.error(tr("上游权重总和必须为 100"));
      return;
    }
    if (authEnabled && routeCredentialTypes(initial?.authConfig, keyAuth).length === 0) {
      antd.message.error(tr("认证启用时至少需要一种凭据类型"));
      return;
    }
    // 创建/编辑同形状（dashboard updateRoute 发全量 CreateAiRouteRequest，
    // name=原名称——编辑不做改名）；编辑保留未展示字段，fallbackConfig 仅在
    // Controller 明确允许写入时保留，否则删除并提示。
    const body = mergeRouteUpdate(
      isEdit ? initial : undefined,
      {
        name: nm,
        pathValue: pathValue.trim() || "/",
        upstreams: ups.map((r) => ({
          provider: r.provider.trim(),
          weight: Number(r.weight) || 100,
          modelMapping: parseMappings(r.mapping),
        })),
        modelPredicates: parseModelPredicates(predsText),
        authEnabled,
        keyAuth,
        consumers,
      },
      { fallbackConfigWritable },
    );
    setBusy(true);
    try {
      const res = isEdit
        ? await updateGatewayAiRoute(initial!.name, body)
        : await createGatewayAiRoute(body);
      if (res.available) {
        antd.message.success(
          isEdit
            ? tr("已更新路由「{n}」", { n: initial!.name })
            : tr("已创建路由「{n}」", { n: nm }),
        );
        reset();
        onSaved();
        onClose();
      } else {
        antd.message.error(res.detail || res.reason || (isEdit ? tr("更新失败") : tr("创建失败")));
      }
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : (isEdit ? tr("更新失败") : tr("创建失败")));
    } finally {
      setBusy(false);
    }
  };

  const providerOptions = providerNames.map((n) => ({ value: n }));
  const consumerSelectOptions = consumerOptions.map((n) => ({ value: n, label: n }));

  return (
    <antd.Modal
      title={isEdit ? tr("编辑路由") : tr("添加路由")}
      open={open}
      onCancel={() => {
        if (!busy) onClose();
      }}
      onOk={() => void submit()}
      okText={isEdit ? tr("保存") : tr("创建")}
      cancelText={tr("取消")}
      confirmLoading={busy}
      width={640}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={LBL}>{tr("名称")}</div>
            <antd.Input
              aria-label={tr("名称")}
              value={name}
              disabled={isEdit}
              onChange={(e: { target: { value: string } }) => setName(e.target.value)}
              placeholder="deepseek-route"
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={LBL}>{tr("路径匹配")}</div>
            <antd.Input
              aria-label={tr("路径匹配")}
              value={pathValue}
              onChange={(e: { target: { value: string } }) => setPathValue(e.target.value)}
              placeholder="/"
            />
          </div>
        </div>
        <div>
          <div style={LBL}>{tr("请求模型匹配（每行 EQUAL:模型 / PRE:前缀，可选）")}</div>
          <antd.Input.TextArea
            aria-label={tr("请求模型匹配（每行 EQUAL:模型 / PRE:前缀，可选）")}
            rows={2}
            value={predsText}
            onChange={(e: { target: { value: string } }) => setPredsText(e.target.value)}
            placeholder={"EQUAL:deepseek-v4-flash\nPRE:qwen-"}
          />
        </div>
        <div>
          <div style={LBL}>{tr("上游")}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {rows.map((r, idx) => (
              <div key={idx} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <antd.AutoComplete
                  aria-label={tr("提供商")}
                  style={{ width: 210 }}
                  options={providerOptions}
                  value={r.provider}
                  onChange={(v: string) => updateRow(idx, { provider: v })}
                  placeholder={tr("提供商")}
                />
                <antd.InputNumber
                  aria-label={tr("权重")}
                  style={{ width: 90 }}
                  min={1}
                  max={100}
                  value={r.weight}
                  onChange={(v: number | null) => updateRow(idx, { weight: Number(v) || 0 })}
                />
                <antd.Input
                  aria-label={tr("模型映射 pattern=目标（可选）")}
                  style={{ flex: 1 }}
                  value={r.mapping}
                  onChange={(e: { target: { value: string } }) => updateRow(idx, { mapping: e.target.value })}
                  placeholder={tr("模型映射 pattern=目标（可选）")}
                />
                <antd.Button
                  size="small"
                  danger
                  disabled={rows.length <= 1}
                  onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                >
                  {tr("删除")}
                </antd.Button>
              </div>
            ))}
            <div>
              <antd.Button
                size="small"
                onClick={() => setRows((prev) => [...prev, { provider: "", weight: 100, mapping: "" }])}
              >
                {tr("添加上游")}
              </antd.Button>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <antd.Switch aria-label={tr("启用认证")} checked={authEnabled} onChange={(v: boolean) => setAuthEnabled(v)} />
          <span>{tr("启用认证")}</span>
          {authEnabled ? (
            <antd.Checkbox
              checked={keyAuth}
              onChange={(e: { target: { checked: boolean } }) => setKeyAuth(e.target.checked)}
            >
              Key Auth
            </antd.Checkbox>
          ) : null}
        </div>
        {authEnabled || initial?.authConfig?.allowedConsumers?.length ? (
          <div>
            <div style={LBL}>{tr("授权 Consumer（可选，可多选/输入）")}</div>
            <antd.Select
              aria-label={tr("授权 Consumer（可选，可多选/输入）")}
              mode="tags"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={consumers}
              options={consumerSelectOptions}
              onChange={(v: string[]) => setConsumers(v)}
              placeholder={tr("选择或输入 Consumer 名称")}
            />
          </div>
        ) : null}
        {isEdit && initial?.fallbackConfig?.enabled ? (
          fallbackConfigWritable === false ? (
            <antd.Alert
              type="warning"
              showIcon
              message={tr("Controller 未开放降级配置写入；保存路由将移除现有 fallbackConfig，且本表单不编辑降级策略。")}
            />
          ) : (
            <div style={{ fontSize: 11, color: "#999" }}>
              {tr("现有降级配置将保留（本表单不编辑降级策略）。")}
            </div>
          )
        ) : null}
      </div>
    </antd.Modal>
  );
}
