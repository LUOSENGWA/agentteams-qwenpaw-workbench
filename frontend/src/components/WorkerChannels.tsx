/**
 * 📡 频道接入（，频道接入图形化调研结论实现）。
 *
 * 位置：「👷 团队管理」tab 内的子节（设计决策：不独立成 tab）。
 * 数据面：Controller 的频道代理端点（#1219/#1269 已合 main；
 * Controller < 合并版本（如 v1.2.3 验证实盘）→ 404 兜底）——
 * GET /workers/{name}/channels[|/types|/schemas]
 * GET/PUT /workers/{name}/channels/{ch}
 * GET .../{ch}/health | /qrcode | /qrcode/status
 * POST .../{ch}/restart | /conflict-check
 * 走既有通用 Controller 代理（api/ 白名单，后端零新端点）。
 *
 * 版本门：Controller < 合并频道端点的版本（v1.2.3 及更早验证实盘）
 * → 端点 404 → 整节显示占位说明（不炸 tab，与 L2 冲突检查版本门同模式）。
 *
 * 表单策略（调研结论「schema 驱动 + 零 per-channel 代码」）：
 * ① 插件频道（schemas 端点有 config_fields 元数据）→ 按元数据渲染；
 * ② 内置频道（无 schema 条目）→ 通用键值编辑器：现有配置字段按
 * 类型推断渲染（bool→Switch / number→InputNumber / 凭据键→
 * Password），支持增/删字段行。
 * 凭据不脱敏（设计决策：表单回写需已存值；L2 限本团队）。
 *
 * 写路径纪律：PUT = 全量频道配置（官方 /channels/{ch} PUT 语义）；
 * 保存前 conflict-check（并发保存踢出防护，上游非 mutating 端点）；
 * PUT 后 GET 读回校验（治 MinIO 丢 secret 类历史故）。
 */
import { BrickIcon, PlugIcon } from "./icons";
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT, useLang } from "../i18n";
import { usePoller } from "../usePoller";
import { isQwenpawOnlyDisabled, RuntimeNotice } from "../runtimeGuard";
import {
  type WorkerInfo,
  type WorkerChannelConfig,
  type ChannelSchema,
  fetchWorkerChannels,
  fetchWorkerChannelSchemas,
  fetchWorkerChannel,
  putWorkerChannel,
  fetchWorkerChannelHealth,
  restartWorkerChannel,
  conflictCheckWorkerChannel,
  fetchWorkerChannelQrcode,
  fetchWorkerChannelQrcodeStatus,
  fetchWechatQrStatusDirect,
  httpErrorStatus,
} from "../api";
import { WbTooltip } from "./WbTooltip";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

// 频道显示名（QwenPaw console constants.ts CHANNEL_LABELS 同集移植）。
const CHANNEL_LABELS: Record<string, string> = {
  imessage: "iMessage",
  discord: "Discord",
  dingtalk: "DingTalk",
  feishu: "Feishu",
  qq: "QQ",
  telegram: "Telegram",
  slack: "Slack",
  mqtt: "MQTT",
  mattermost: "Mattermost",
  matrix: "Matrix",
  console: "Console",
  voice: "Twilio",
  sip: "SIP",
  wecom: "WeCom",
  xiaoyi: "XiaoYi",
  wechat: "WeChat",
  onebot: "OneBot",
  yuanbao: "Yuanbao",
};
const CHANNEL_LABELS_ZH: Record<string, string> = {
  dingtalk: "钉钉",
  feishu: "飞书",
  qq: "QQ",
  wecom: "企业微信",
  wechat: "微信",
  matrix: "Matrix",
  discord: "Discord",
  telegram: "Telegram",
  slack: "Slack",
  console: "控制台",
  xiaoyi: "小艺",
  yuanbao: "元宝",
  onebot: "OneBot",
  mqtt: "MQTT",
  sip: "SIP",
  voice: "Twilio 语音",
  imessage: "iMessage",
  mattermost: "Mattermost",
};

/** 频道显示名（英文环境=CHANNEL_LABELS；中文环境=常见频道中文名）。 */
function channelLabel(key: string, lang: "zh" | "en"): string {
  const cap =
    key.split(/[_-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const en = CHANNEL_LABELS[key] || cap;
  return lang === "zh" ? CHANNEL_LABELS_ZH[key] || en : en;
}

/** 凭据类键名（Password 输入回显控制）。 */
function isSecretKey(key: string): boolean {
  return /token|secret|password|passwd|apikey|api_key|appkey|app_secret|appsecret|credential|authorization/i.test(key);
}

/** 配置值类型推断（通用编辑器）。 */
function inferType(v: unknown): "bool" | "number" | "string" {
  if (typeof v === "boolean") return "bool";
  if (typeof v === "number") return "number";
  return "string";
}

interface FieldRow {
  key: string;
  value: unknown;
  removed?: boolean;
}

/**
 * Per-channel keys hidden from the generic editor so the field set matches
 * the QwenPaw Console drawer (the console hand-writes one form per built-in
 * channel; this plugin renders config/schema keys generically and would
 * otherwise surface framework internals the console never shows).
 *
 * wechat: console exposes bot_token / bot_token_file / media_dir /
 * message_merge_* / access_control_dm|group / require_mention /
 * no_text_debounce. It does NOT expose base_url or the legacy
 * dm_policy / group_policy / allow_from / deny_message /
 * dm_disabled / group_disabled.
 *
 * Hiding also keeps the full-config PUT from writing these keys back
 * (buildConfig only serializes live rows).
 */
const CHANNEL_HIDDEN_KEYS: Record<string, ReadonlySet<string>> = {
  wechat: new Set([
    "base_url",
    "dm_policy",
    "group_policy",
    "allow_from",
    "deny_message",
    "dm_disabled",
    "group_disabled",
  ]),
};

function isHiddenChannelKey(channel: string | undefined, key: string): boolean {
  if (!channel) return false;
  return CHANNEL_HIDDEN_KEYS[channel]?.has(key) === true;
}

function configToRows(cfg: WorkerChannelConfig, channel?: string): FieldRow[] {
  const rows: FieldRow[] = [];
  for (const [k, v] of Object.entries(cfg)) {
    if (k === "enabled" || k === "bot_prefix" || k === "isBuiltin") continue;
    if (isHiddenChannelKey(channel, k)) continue;
    rows.push({ key: k, value: v });
  }
  // agentteams_matrix 的
  // share_session_in_group 旧版 Controller 下发的频道配置可能不带该字段
 // （语义后才进 payload）→ 缺省行注入 false（=按发送者隔离，
  // 上游 AGENTTEAMS_MATRIX_SHARE_SESSION 默认 false 同款）。旧 runtime
  // 忽略未知键（无害）；升级后该值即生效。
  // agentteams_matrix 展示三开关（思考 / 工具调用 / 工具结果）：插件侧
  // channel.py 里三个键各自独立生效（show_thinking / show_tool_calls /
  // show_tool_results）。这里缺省注入 false（=不把模型思考与工具原始输出
  // 丢进房间，用户可逐个单独打开）。
  if (channel === "agentteams_matrix") {
    for (const k of [
      "show_thinking",
      "show_tool_calls",
      "show_tool_results",
    ]) {
      if (!Object.prototype.hasOwnProperty.call(cfg, k)) {
        rows.push({ key: k, value: false });
      }
    }
  }
  if (
    channel === "agentteams_matrix" &&
    !Object.prototype.hasOwnProperty.call(cfg, "share_session_in_group")
  ) {
    rows.push({ key: "share_session_in_group", value: false });
  }
  return rows;
}

/** 已知频道字段专属标签（通用编辑器默认裸键名
 * 显示——布尔开关必须有语义化名字，否则用户不敢动）。 */
const FIELD_LABELS: Record<string, { zh: string; en: string }> = {
  share_session_in_group: {
    zh: "群会话共享（关=按发送者隔离，默认）",
    en: "Share one group session (off = per-sender isolation, default)",
  },
  show_thinking: { zh: "显示思考过程", en: "Show thinking" },
  show_tool_calls: { zh: "显示工具调用", en: "Show tool calls" },
  show_tool_results: { zh: "显示工具结果", en: "Show tool results" },
};
const FIELD_TIPS: Record<string, { zh: string; en: string }> = {
  share_session_in_group: {
 zh: "群聊会话语义（#7001，AgentTeams 默认行为=隔离）：开=群内所有成员共享一个会话（旧 room-wide 行为，多人上下文互相污染）；关=每个发送者独立会话（默认，防共享上下文爆炸）。保存即时热生效；worker 重新 reconcile 时 Controller 可能按部署默认（AGENTTEAMS_MATRIX_SHARE_SESSION 环境变量）再归一。",
 en: "Group session semantics (#7001; AgentTeams decision: default isolated): ON = all group members share one session (legacy room-wide; contexts cross-pollinate); OFF = per-sender isolated sessions (default). Hot-applied on save; the Controller may re-normalize to the deployment default (AGENTTEAMS_MATRIX_SHARE_SESSION) on the next worker reconcile.",
  },
  show_thinking: {
    zh: "开=把模型思考过程发到房间（可能很长，会以附件形式出现）；关=不显示（默认）。三个开关彼此独立：思考 / 工具调用 / 工具结果可分别控制。",
    en: "ON = send the model's thinking to the room (often long; may arrive as an attachment); OFF = hidden (default). The three switches are independent: thinking / tool calls / tool results.",
  },
  show_tool_calls: {
    zh: "开=把工具调用信息发到房间；关=不显示（默认）。独立于思考与工具结果。",
    en: "ON = send tool-call info to the room; OFF = hidden (default). Independent of thinking and tool results.",
  },
  show_tool_results: {
    zh: "开=把工具执行结果发到房间；关=不显示（默认）。独立于思考与工具调用。",
    en: "ON = send tool results to the room; OFF = hidden (default). Independent of thinking and tool calls.",
  },
};

export default function WorkerChannels(props: {
  workers: WorkerInfo[];
  active?: boolean;
}) {
  const { workers, active = true } = props;
  const t = useThemeColors();
  const tr = useT();
  const lang = useLang();
  const [sel, setSel] = React.useState("");
  // 版本门：404 = Controller 无频道端点（上游未合/Controller 未升级）。
  const [gate, setGate] = React.useState<"" | "404" | "err">("");
  const [channels, setChannels] = React.useState<Record<string, WorkerChannelConfig>>({});
  const [schemas, setSchemas] = React.useState<Record<string, ChannelSchema>>({});
  const [loading, setLoading] = React.useState(false);
  const [health, setHealth] = React.useState<Record<string, boolean | null>>({});
  const [healthBusy, setHealthBusy] = React.useState(false);

  // 编辑抽屉。
  const [drawerCh, setDrawerCh] = React.useState("");
  const [rows, setRows] = React.useState<FieldRow[]>([]);
  const [enabled, setEnabled] = React.useState(false);
  const [botPrefix, setBotPrefix] = React.useState("");
  const [newKey, setNewKey] = React.useState("");
  const [newValue, setNewValue] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [restartBusy, setRestartBusy] = React.useState(false);
  const [persisted, setPersisted] = React.useState<"" | "true" | "false" | "skipped">("");

  // 二维码授权（QwenPaw 同款流程：fetch→展示→轮询→凭据回填）。
  const [qrImg, setQrImg] = React.useState("");
  const [qrBusy, setQrBusy] = React.useState(false);
  const qrPollRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 连续失败计数：Controller 的频道代理是 5s 超时，而 iLink 的
  // get_qrcode_status 是长轮询（服务端挂 ~30s）。若 Controller 未升级到
  // 长轮询超时，每次轮询都会被掐断——必须让用户看见，而不是"扫了没反应"。
  const qrFailCountRef = React.useRef(0);
  const qrWarnedRef = React.useRef(false);

  React.useEffect(() => () => { if (qrPollRef.current) clearTimeout(qrPollRef.current); }, []);

  // 默认选中 Leader（不限 Leader——调研结论）。
  React.useEffect(() => {
    if (!sel && workers.length > 0) {
      const lead = workers.find((w) => w.role === "leader") || workers[0];
      setSel(lead.name);
    }
  }, [workers, sel]);

  const stopQrPoll = React.useCallback(() => {
    if (qrPollRef.current) {
      clearTimeout(qrPollRef.current);
      qrPollRef.current = null;
    }
    qrFailCountRef.current = 0;
    qrWarnedRef.current = false;
  }, []);

  const load = React.useCallback(async (silent = false) => {
    if (!sel) return;
    if (!silent) setLoading(true);
    try {
      const [chRes, schemaRes] = await Promise.allSettled([
        fetchWorkerChannels(sel),
        fetchWorkerChannelSchemas(sel),
      ]);
      if (chRes.status === "rejected") {
        const st = httpErrorStatus(chRes.reason);
        if (st === 404) {
          setGate("404");
          setChannels({});
          return;
        }
        setGate("err");
        antd.message.error(chRes.reason instanceof Error ? chRes.reason.message : tr("加载失败"));
        return;
      }
      setGate("");
      setChannels(chRes.value || {});
      if (schemaRes.status === "fulfilled") setSchemas(schemaRes.value || {});
    } finally {
      if (!silent) setLoading(false);
    }
  }, [sel, tr]);

  React.useEffect(() => {
    setGate("");
    setChannels({});
    setHealth({});
    setPersisted("");
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  // 保活 tab 激活时 30s 静默刷新（WorkerManage 同款节奏）。
  // 裸 setInterval → usePoller——切回全前端
  // 统一的轮询门控体系（usePoller 内置 !document.hidden，active 外部门
  // 语义不变；此前是唯一绕开体系的裸定时器，后续 usePoller 增强不同步）。
  usePoller({
    fn: () => void load(true),
    intervalMs: 30000,
    active,
  });

  // 频道面板门控——频道配置写的是 worker
  // 容器 agent.json（QwenPaw 独有面），非 qwenpaw runtime 拨号会 400/
  // 无数据。只读展示照读（列表/健康），写路径（抽屉）提前挡住。
  const selWorker = workers.find((w) => w.name === sel);
  const gated = isQwenpawOnlyDisabled(selWorker?.runtime);

  const openDrawer = React.useCallback(async (ch: string) => {
    if (gated) return; // D4 #3：非 qwenpaw 不展开抽屉（写路径）
    const cfg = channels[ch] || { enabled: false, bot_prefix: "" };
    setDrawerCh(ch);
    setEnabled(Boolean(cfg.enabled));
    setBotPrefix(String(cfg.bot_prefix ?? ""));
    setRows(configToRows(cfg, ch));
    setQrImg("");
    stopQrPoll();
    setPersisted("");
    // 读最新现值（避免卡片数据陈旧）。
    try {
      const fresh = await fetchWorkerChannel(sel, ch);
      setEnabled(Boolean(fresh.enabled));
      setBotPrefix(String(fresh.bot_prefix ?? ""));
      setRows(configToRows(fresh, ch));
    } catch {
      /* 现值读失败用卡片缓存 */
    }
  }, [channels, sel, stopQrPoll, gated]);

  const closeDrawer = React.useCallback(() => {
    setDrawerCh("");
    setQrImg("");
    stopQrPoll();
  }, [stopQrPoll]);

  const buildConfig = React.useCallback((): WorkerChannelConfig => {
    const cfg: WorkerChannelConfig = { enabled, bot_prefix: botPrefix };
    for (const r of rows) {
      if (r.removed || !r.key) continue;
      if (r.value === "" || r.value === null || r.value === undefined) continue;
      cfg[r.key] = r.value;
    }
    return cfg;
  }, [enabled, botPrefix, rows]);

  /** 二维码状态轮询（官方 useChannelQrcode 同节奏：2s；凭据回填=成功）。 */
  const pollQrStatus = React.useCallback(
    (token: string) => {
      stopQrPoll();
      const tick = async () => {
        try {
          // 微信通道走插件后端直连 iLink（绕过 Controller 频道代理 5s /
          // 通用代理 6s 的长轮询超时）；其它通道仍走 Controller 代理。
          const r =
            drawerCh === "wechat"
              ? await fetchWechatQrStatusDirect(token)
              : await fetchWorkerChannelQrcodeStatus(sel, drawerCh, token);
          if (r.credentials && Object.keys(r.credentials).length > 0) {
            stopQrPoll();
            setRows((prev) => {
              const next = prev.map((p) => ({ ...p }));
              for (const [k, v] of Object.entries(r.credentials || {})) {
                // 与 Console 对齐：微信只回填 bot_token（base_url 等框架内部
                // 字段不在抽屉展示，也不回写）。
                if (isHiddenChannelKey(drawerCh, k)) continue;
                const i = next.findIndex((p) => p.key === k && !p.removed);
                if (i >= 0) next[i] = { ...next[i], value: v };
                else next.push({ key: k, value: v });
              }
              return next;
            });
            antd.message.success(tr("扫码授权成功，凭据已回填（保存后生效）"));
            return;
          }
          if (r.status === "expired" || r.status === "fail" || r.status === "failed") {
            stopQrPoll();
            setQrImg("");
            antd.message.warning(tr("二维码已失效，请重新生成"));
            return;
          }
        } catch {
          // 单次失败继续轮询；连续失败必须可见（否则表现为"扫了没反应"）。
          qrFailCountRef.current += 1;
          if (qrFailCountRef.current >= 3 && !qrWarnedRef.current) {
            qrWarnedRef.current = true;
            antd.message.warning(
              tr(
                "二维码状态查询连续失败 {n} 次：Controller 频道代理需 ≥40s 长轮询（iLink 状态查询会挂起约 30s），当前 5s 超时会掐断；升级 Controller 后重试。",
                { n: qrFailCountRef.current },
              ),
            );
          }
        }
        qrPollRef.current = setTimeout(tick, 2000);
      };
      void tick();
    },
    [sel, drawerCh, stopQrPoll, tr],
  );

  const startQr = React.useCallback(async () => {
    setQrBusy(true);
    try {
      const r = await fetchWorkerChannelQrcode(sel, drawerCh);
      setQrImg(r.qrcode_img);
      pollQrStatus(r.poll_token);
    } catch (e) {
      const st = httpErrorStatus(e);
      if (st === 404) {
        antd.message.info(tr("该频道不支持二维码授权"));
      } else {
        antd.message.error(e instanceof Error ? e.message : tr("获取二维码失败"));
      }
    } finally {
      setQrBusy(false);
    }
  }, [sel, drawerCh, pollQrStatus, tr]);

  const save = React.useCallback(async () => {
    const cfg = buildConfig();
    setSaving(true);
    try {
      // 保存前冲突检查（非 mutating；端点不可用[版本差异]静默跳过）。
      let conflict = false;
      try {
        const c = await conflictCheckWorkerChannel(sel, drawerCh, cfg);
        conflict = Boolean(
          (c && typeof c === "object" && (c.conflict === true || c.has_conflict === true)) ||
          (Array.isArray(c?.conflicts) && (c.conflicts as unknown[]).length > 0),
        );
      } catch {
        /* 404/501 = 端点不可用 → 跳过（PUT 仍会成功或报错） */
      }
      if (conflict) {
        const ok = await new Promise<boolean>((resolve) => {
          antd.Modal.confirm({
            title: tr("检测到频道冲突"),
            content: tr("相同凭据可能正被其他 Agent 使用（保存后对方可能被踢出，如 QQ 双 AppID）。仍要保存？"),
            okText: tr("仍要保存"),
            cancelText: tr("取消"),
            onOk: () => resolve(true),
            onCancel: () => resolve(false),
          });
        });
        if (!ok) return;
      }
      await putWorkerChannel(sel, drawerCh, cfg);
      // 读回校验（治 MinIO 丢 secret 类事故）。
      let persistedOk: "true" | "false" | "skipped" = "true";
      try {
        const back = await fetchWorkerChannel(sel, drawerCh);
        const eq = JSON.stringify(back) === JSON.stringify(cfg);
        persistedOk = eq ? "true" : "false";
      } catch {
        persistedOk = "skipped";
      }
      setPersisted(persistedOk);
      setChannels((prev) => ({ ...prev, [drawerCh]: cfg }));
      if (persistedOk === "false") {
        antd.message.warning(tr("已保存，但读回校验不一致（push_loop 收敛中，稍后自动一致）"));
      } else {
        antd.message.success(tr("已保存（热加载，立即生效）"));
      }
      void load(true);
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : tr("保存失败"));
    } finally {
      setSaving(false);
    }
  }, [sel, drawerCh, buildConfig, load, tr]);

  const doRestart = React.useCallback(async () => {
    setRestartBusy(true);
    try {
      await restartWorkerChannel(sel, drawerCh);
      antd.message.success(tr("频道已重启"));
    } catch (e) {
      antd.message.error(e instanceof Error ? e.message : tr("重启失败"));
    } finally {
      setRestartBusy(false);
    }
  }, [sel, drawerCh, tr]);

  const checkHealth = React.useCallback(async () => {
    if (!sel) return;
    setHealthBusy(true);
    const keys = Object.keys(channels);
    const out: Record<string, boolean | null> = {};
    await Promise.all(
      keys.map(async (k) => {
        try {
          const r = await fetchWorkerChannelHealth(sel, k);
          out[k] = !r || r.healthy !== false ? true : false;
        } catch {
          out[k] = null; // 未知（端点不支持该频道/未配置）
        }
      }),
    );
    setHealth(out);
    setHealthBusy(false);
  }, [sel, channels]);

  const schema = drawerCh ? schemas[drawerCh] : undefined;
  const schemaFields = schema?.config_fields || [];
  // 元数据驱动的字段键集（与 rows 合并：元数据补空行，rows 里的额外键保留）。
  const metaKeys = schemaFields
    .map((f) => f.key || f.name || "")
    .filter(Boolean)
    .filter((k) => !isHiddenChannelKey(drawerCh, k)) as string[];
  const metaFor = (key: string) =>
    schemaFields.find((f) => (f.key || f.name) === key);

  const sortedRows = React.useMemo(() => {
    const base = [...rows];
    for (const mk of metaKeys) {
      if (!base.some((r) => r.key === mk && !r.removed)) {
        const f = metaFor(mk);
        base.push({ key: mk, value: f?.default ?? "" });
      }
    }
    // 元数据字段在前（按 schema 顺序），自由字段在后。
    return base.sort((a, b) => {
      const ia = metaKeys.indexOf(a.key);
      const ib = metaKeys.indexOf(b.key);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return 0;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, metaKeys.join(",")]);

  if (gate === "404") {
    return (
      <div>
        <antd.Alert
          type="info"
          showIcon
          message={tr("频道接入 API 不可用（Controller 版本较低）")}
          description={tr(
            "当前 Controller 版本（< 合并频道端点的版本，如 v1.2.3）无此 API。升级 Controller 后本节自动点亮（schema 驱动表单，零 per-channel 代码）。",
          )}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {/* ：非 qwenpaw runtime 顶部说明（写路径
  已挡；只读列表/健康照读）。 */}
      {gated ? <RuntimeNotice runtime={selWorker?.runtime} compact /> : null}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600 }}>{tr("Worker")}</span>
        {/* 单 Worker（拓扑资源管理嵌入）→ 定显名字，
 不再给只有一个选项的选择器。多 Worker 场景保持下拉。 */}
        {workers.length === 1 ? (
          <antd.Tag style={{ marginInlineEnd: 0, fontSize: 11.5 }}>
            {workers[0].name}
            {workers[0].role === "leader" ? "（Leader）" : ""}
          </antd.Tag>
        ) : (
          <antd.Select
            size="small"
            aria-label={tr("选择 Worker")}
            style={{ width: 220 }}
            value={sel || undefined}
            onChange={(v: string) => {
              setSel(v);
              setPersisted("");
            }}
            options={workers.map((w) => ({
              value: w.name,
              label: `${w.name}${w.role === "leader" ? "（Leader）" : ""}`,
            }))}
            placeholder={tr("选择 Worker")}
          />
        )}
        <div style={{ flex: 1 }} />
        <antd.Button size="small" onClick={() => void load()} loading={loading}>
          {tr("刷新")}
        </antd.Button>
        <antd.Button size="small" onClick={() => void checkHealth()} loading={healthBusy}>
          {tr("健康检查")}
        </antd.Button>
      </div>

      {loading && !Object.keys(channels).length ? (
        <antd.Spin />
      ) : (
        <div
          style={{
            display: "grid",
            gap: 10,
            gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
          }}
        >
          {Object.entries(channels).map(([key, cfg]) => {
            const on = Boolean(cfg.enabled);
            const h = health[key];
            return (
              <antd.Card
                key={key}
                size="small"
                hoverable
                onClick={() => void openDrawer(key)}
                title={
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {cfg.isBuiltin ? <BrickIcon size={13} style={{ verticalAlign: "-2px" }} /> : <PlugIcon size={13} style={{ verticalAlign: "-2px" }} />} {channelLabel(key, lang)}
                  </span>
                }
                extra={
                  <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {h !== undefined && h !== null && (
                      <antd.Tag color={h ? "green" : "red"} style={{ marginInlineEnd: 0 }}>
                        {h ? tr("健康") : tr("异常")}
                      </antd.Tag>
                    )}
                    <antd.Tag color={on ? "green" : "default"} style={{ marginInlineEnd: 0 }}>
                      {on ? tr("已启用") : tr("未启用")}
                    </antd.Tag>
                  </span>
                }
              >
                <div style={{ fontSize: 12, color: t.textSecondary, minHeight: 30 }}>
                  {schemas[key]?.description ||
                    (cfg.bot_prefix ? tr("前缀：{p}", { p: String(cfg.bot_prefix) }) : tr("未配置"))}
                </div>
              </antd.Card>
            );
          })}
          {!Object.keys(channels).length && (
            <antd.Empty description={tr("无频道配置")} />
          )}
        </div>
      )}

      <antd.Drawer
        title={drawerCh ? `${tr("编辑频道")}：${channelLabel(drawerCh, lang)}` : ""}
        open={Boolean(drawerCh)}
        onClose={closeDrawer}
        width={520}
        destroyOnClose
      >
        {drawerCh && (
          <div style={{ display: "grid", gap: 14 }}>
            <antd.Space>
              <antd.Switch
                aria-label={tr("频道启用")}
                checked={enabled}
                onChange={setEnabled}
                checkedChildren={tr("启用")}
                unCheckedChildren={tr("停用")}
              />
              {persisted !== "" && (
                <antd.Tag color={persisted === "true" ? "green" : persisted === "skipped" ? "default" : "orange"}>
                  {persisted === "true"
                    ? tr("读回校验一致")
                    : persisted === "skipped"
                      ? tr("读回校验不可用")
                      : tr("读回校验不一致")}
                </antd.Tag>
              )}
            </antd.Space>

            <antd.Input
              aria-label={tr("消息前缀 bot_prefix")}
              addonBefore={tr("消息前缀 bot_prefix")}
              value={botPrefix}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setBotPrefix(e.target.value)}
              placeholder={tr("（留空=不带前缀）")}
            />

            {qrImg && (
              <div style={{ textAlign: "center" }}>
                <img
                  src={`data:image/png;base64,${qrImg}`}
                  alt="qr"
                  style={{ width: 220, height: 220, border: `1px solid ${t.border}` }}
                />
                <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 6 }}>
                  {tr("用手机扫码授权，成功后凭据自动回填")}
                </div>
              </div>
            )}

            <div style={{ display: "grid", gap: 8 }}>
              {sortedRows.map((r, idx) => {
                if (r.removed) return null;
                const f = metaFor(r.key);
                const type = f?.type ? String(f.type) : inferType(r.value);
                const secret = Boolean(f?.secret) || isSecretKey(r.key);
                return (
                  <div key={`${r.key}-${idx}`} style={{ display: "grid", gap: 2 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {(() => {
                        // 语义化标签 + 悬停说明。
                        const lbl =
                          f?.label || FIELD_LABELS[r.key]?.[lang] || r.key;
                        const tip = FIELD_TIPS[r.key]?.[lang];
                        const span = (
                          <span
                            style={{
                              fontSize: 12,
                              color: t.textSecondary,
                              minWidth: 130,
                              cursor: tip ? "help" : undefined,
                            }}
                          >
                            {lbl}
                            {tip ? " ⓘ" : ""}
                          </span>
                        );
                        return tip ? (
                          <WbTooltip title={tip} key="tip">
                            {span}
                          </WbTooltip>
                        ) : (
                          span
                        );
                      })()}
                      <div style={{ flex: 1 }}>
                        {type === "bool" ? (
                          <antd.Switch
                            size="small"
                            aria-label={String(r.key)}
                            checked={Boolean(r.value)}
                            onChange={(v: boolean) =>
                              setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, value: v } : p)))
                            }
                          />
                        ) : type === "number" ? (
                          <antd.InputNumber
                            size="small"
                            style={{ width: "100%" }}
                            value={typeof r.value === "number" ? r.value : undefined}
                            onChange={(v: number | null) =>
                              setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, value: v ?? "" } : p)))
                            }
                          />
                        ) : secret ? (
                          <antd.Input.Password
                            size="small"
                            aria-label={String(r.key)}
                            value={r.value == null ? "" : String(r.value)}
                            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                              setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, value: e.target.value } : p)))
                            }
                          />
                        ) : (
                          <antd.Input
                            size="small"
                            aria-label={String(r.key)}
                            value={r.value == null ? "" : String(r.value)}
                            placeholder={f?.placeholder}
                            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                              setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, value: e.target.value } : p)))
                            }
                          />
                        )}
                      </div>
                      <antd.Button
                        size="small"
                        type="text"
                        danger
                        onClick={() =>
                          setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, removed: true } : p)))
                        }
                      >
                        {tr("删除")}
                      </antd.Button>
                    </div>
                    {f?.description ? (
                      <div style={{ fontSize: 11, color: t.textSecondary, paddingLeft: 136 }}>
                        {f.description}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              <antd.Input
                size="small"
                aria-label={tr("字段名")}
                style={{ width: 150 }}
                value={newKey}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setNewKey(e.target.value)}
                placeholder={tr("字段名")}
              />
              <antd.Input
                size="small"
                aria-label={tr("字段值")}
                style={{ flex: 1 }}
                value={newValue}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setNewValue(e.target.value)}
                placeholder={tr("字段值")}
              />
              <antd.Button
                size="small"
                disabled={!newKey.trim()}
                onClick={() => {
                  if (!newKey.trim()) return;
                  setRows((prev) => [
                    ...prev.map((p) => ({ ...p, removed: false })),
                    { key: newKey.trim(), value: newValue },
                  ]);
                  setNewKey("");
                  setNewValue("");
                }}
              >
                {tr("加字段")}
              </antd.Button>
            </div>

            <antd.Space wrap>
              <antd.Button type="primary" loading={saving} onClick={() => void save()}>
                {tr("保存（热加载）")}
              </antd.Button>
              <antd.Button loading={restartBusy} onClick={() => void doRestart()}>
                {tr("重启频道")}
              </antd.Button>
              {!qrImg && (
                <antd.Button loading={qrBusy} onClick={() => void startQr()}>
                  {tr("扫码授权（如支持）")}
                </antd.Button>
              )}
            </antd.Space>
          </div>
        )}
      </antd.Drawer>
    </div>
  );
}
