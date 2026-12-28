import type * as ReactNS from "react";

import { normalizeHttpUrl } from "../lib/httpUrl";
import { validateEntryDraft } from "../lib/entryDraft";
import { settingsBackfillKey } from "../lib/settingsBackfill";
import { notifyMatrixProfileChanged } from "../lib/matrixProfileEvents";
import {
  entryUrl,
  exportFullConfig,
  fetchControllerAuth,
  httpErrorStatus,
  importFullConfig,
  requestJson,
  testAddresses,
  verifyAdmin,
  verifyEntry,
  getAccounts,
  addWorkbenchAccount,
  activateWorkbenchAccount,
  loginWorkbenchAccount,
  deleteWorkbenchAccount,
  updateWorkbenchAccount,
  getAdminPassword,
  changeAdminPassword,
  changeMyPassword,
  getEntryTls,
  setEntryTls,
} from "../api";
import type {
  AddressEntry,
  AddressTestResult,
  ConfigTestResponse,
  AccountItem,
  AdminPasswordInfo,
  ControllerAuthStatus,
  EntryTlsInfo,
  VerifyAdminResult,
  VerifyEntryResult,
  WorkbenchConfig,
} from "../api";
import { useThemeColors } from "../theme";
import { useT, translate } from "../i18n";
import { literalIP } from "../lib/entryTls";
import { copyText } from "../util";
import { useWbViewport } from "../WbViewportContext";
import {
  buildAuthEntry,
  buildEntryAuth,
  entryAuthToDraft,
  entryToAuthDraft,
  EMPTY_ADDR_AUTH,
} from "./SettingsTabShared";
import type { AddrAuthDraft } from "./SettingsTabShared";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const { message } = antd;

export function useSettingsTabCore({
  config,
  onConfigChange,
  onLoginSuccess,
}: {
  config: WorkbenchConfig | null;
  // config 加载态（加载中横幅 / 失败+重试 / 保存钮门控）。
  configLoadState: "loading" | "ready" | "failed";
  onRetryConfig: () => void;
  onConfigChange: () => void;
  // 登录（账号切换）成功后 → 清本地旧账号数据 + 全量刷新。
  onLoginSuccess?: () => void;
  // 12.14：聊天分栏强制开关（忽略宽度判定）。
  chatForceWide?: boolean;
  onChatForceWideChange?: (v: boolean) => void;
  // (S1-4)：事件流连接态（设置页可见——排障一眼定位 S1 类问题）。
  sseState?: { status: "connected" | "reconnecting"; since: number };
}) {
  const tr = useT();
  // 设置页 UI 整理——分节卡片底色跟随主题（宿主配色）。
  const t = useThemeColors();
  const { narrow } = useWbViewport();
  const cardBox: React.CSSProperties = {
    border: `1px solid ${t.border}`,
    borderRadius: 8,
    padding: 12,
    background: t.cardBg,
  };
  const [matrixLan, setMatrixLan] = React.useState("");
  const [matrixWan, setMatrixWan] = React.useState("");
  // 地址手动固定档（auto=自动切换[默认] / lan=固定内网 / wan=固定外网）。
  const [addressMode, setAddressMode] = React.useState<"auto" | "lan" | "wan">("auto");
  const [controllerLan, setControllerLan] = React.useState("");
  const [controllerWan, setControllerWan] = React.useState("");
  const [controllerToken, setControllerToken] = React.useState("");
  // token 文件路径字段已删（「文件路径可以删掉了，
  // 留个命令就行」）——获取方式=下方命令提示 + 粘贴；env 作部署期注入兜底。
  // Higress Console 会话（admin 账号+密码，验证通过才
  // 由 verify-admin 持久化；普通保存不提交凭据）。密码不回填（脱敏），
  // 留空=保持已存值。
  const [adminUsername, setAdminUsername] = React.useState("");
  const [adminPassword, setAdminPassword] = React.useState("");
  // Higress 双地址——gatewayAdminUrl=内网（变量名保持省
  // diff），gatewayWan=外网（内网不可达时自动降级）。
  const [gatewayAdminUrl, setGatewayAdminUrl] = React.useState("");
  const [gatewayWan, setGatewayWan] = React.useState("");
  // Dashboard 地址（可选）——仅用于 Worker 详情「打开 Tracing」跳转；
  // 空=未配置（入口隐藏）。
  const [dashboardUrl, setDashboardUrl] = React.useState("");
  // D41 单一入口：一个入口地址（admin 账号/密码复用上方同一组字段——
  // 单入口模式账号即 Matrix 账号；权限级别由 Controller 判定）。
  const [entryAddress, setEntryAddress] = React.useState("");
  // 外网入口（对齐鸿蒙 App A8）：内网 entry_url + 外网 entry_url_wan 双槽。
  const [entryAddressWan, setEntryAddressWan] = React.useState("");
  // 多账号（对齐鸿蒙 App A2）：账号列表 / 添加 / 一键切换。
  const [accounts, setAccounts] = React.useState<AccountItem[]>([]);
  const [accountsCurrent, setAccountsCurrent] = React.useState("");
  const [accountsOpen, setAccountsOpen] = React.useState(false);
  const [addAccountOpen, setAddAccountOpen] = React.useState(false);
  const [accountBusy, setAccountBusy] = React.useState("");
  const [accLabel, setAccLabel] = React.useState("");
  const [accLan, setAccLan] = React.useState("");
  const [accWan, setAccWan] = React.useState("");
  const [accUser, setAccUser] = React.useState("");
  const [accPass, setAccPass] = React.useState("");
  const [accountsError, setAccountsError] = React.useState("");
  // 添加账号的服务器选择：默认=当前服务器（只需账密）；其他=自定义入口双槽。
  const [accUseCustomServer, setAccUseCustomServer] = React.useState(false);
  const [accMode, setAccMode] = React.useState<"auto" | "lan" | "wan">("auto");
  const [accountEditId, setAccountEditId] = React.useState("");
  const [accountEditLabel, setAccountEditLabel] = React.useState("");
  // 入口管理员安全（Controller 1.3.0+）：管理员密码轮换 + 入口 LAN HTTPS。
  const [adminPwInfo, setAdminPwInfo] =
    React.useState<AdminPasswordInfo | null>(null);
  const [adminCurPw, setAdminCurPw] = React.useState("");
  const [adminNewPw, setAdminNewPw] = React.useState("");
  const [adminNewPw2, setAdminNewPw2] = React.useState("");
  const [adminPwBusy, setAdminPwBusy] = React.useState(false);
  const [adminPwError, setAdminPwError] = React.useState("");
  const [adminPwOk, setAdminPwOk] = React.useState("");
  const [myPwCur, setMyPwCur] = React.useState("");
  const [myPwNew, setMyPwNew] = React.useState("");
  const [myPwNew2, setMyPwNew2] = React.useState("");
  const [myPwBusy, setMyPwBusy] = React.useState(false);
  const [myPwError, setMyPwError] = React.useState("");
  const [myPwOk, setMyPwOk] = React.useState("");
  const [entryTlsInfo, setEntryTlsInfo] =
    React.useState<EntryTlsInfo | null>(null);
  const [tlsIp, setTlsIp] = React.useState("");
  const [tlsGenerate, setTlsGenerate] = React.useState(true);
  const [tlsCert, setTlsCert] = React.useState("");
  const [tlsKey, setTlsKey] = React.useState("");
  const [tlsBusy, setTlsBusy] = React.useState(false);
  const [tlsError, setTlsError] = React.useState("");
  const [tlsOk, setTlsOk] = React.useState("");
  const [entryTesting, setEntryTesting] = React.useState(false);
  const [entryResult, setEntryResult] = React.useState<VerifyEntryResult | null>(
    null,
  );
  // 控制台特效三档（默认 light；取代旧
  // consoleCalm bool——light=动画保留+模糊封顶 / off=全停 / full=原样）。
  const [fxMode, setFxMode] = React.useState<"light" | "off" | "full">(
    "light",
  );
  const [verifying, setVerifying] = React.useState(false);
  const [verifyRes, setVerifyRes] = React.useState<VerifyAdminResult | null>(null);
  // 验证来源标记（10/17 用户：admin token 认证与 Higress 认证是两回事——
  // 错误回报各归各自块，不共享锚点）。
  const [verifySource, setVerifySource] = React.useState<
    "controller" | "higress" | null
  >(null);
  // 可选模块：集群负载（L1 专属）
  const [sglangEnabled, setSglangEnabled] = React.useState(false);
  // SGLang 双地址（内网/外网）——与 matrix/controller 同构。
  const [sglangLan, setSglangLan] = React.useState("");
  const [sglangWan, setSglangWan] = React.useState("");
  // 每地址公网凭据（key=<kind>:<idx>，idx 0=内网 1=外网）。
  const [addrAuth, setAddrAuth] = React.useState<Record<string, AddrAuthDraft>>(
    () => ({
      "matrix:0": EMPTY_ADDR_AUTH,
      "matrix:1": EMPTY_ADDR_AUTH,
      "entry:0": EMPTY_ADDR_AUTH,
      "entry:1": EMPTY_ADDR_AUTH,
      "accserver:0": EMPTY_ADDR_AUTH,
      "accserver:1": EMPTY_ADDR_AUTH,
      "controller:0": EMPTY_ADDR_AUTH,
      "controller:1": EMPTY_ADDR_AUTH,
      "sglang:0": EMPTY_ADDR_AUTH,
      "sglang:1": EMPTY_ADDR_AUTH,
    }),
  );
  const setAddrAuthFor = React.useCallback(
    (key: string, v: AddrAuthDraft) =>
      setAddrAuth((prev) => ({ ...prev, [key]: v })),
    [],
  );
  // 表单当前值 → 提交条目（URL + 可选凭据；空=空串，后端合并时保留为
  // 空槽占位——只填外网时不得把外网挤到内网位）。
  // gateway 族（Higress 双地址，同构）。
  const buildAddrEntries = React.useCallback(
    (kind: "matrix" | "controller" | "sglang" | "gateway"): AddressEntry[] => {
      const urls =
        kind === "matrix"
          ? [matrixLan, matrixWan]
          : kind === "controller"
            ? [controllerLan, controllerWan]
            : kind === "gateway"
              ? [gatewayAdminUrl, gatewayWan]
              : [sglangLan, sglangWan];
      return [0, 1].map((i) =>
        buildAuthEntry(
          // 协议自动识别：无协议原样提交（`host:port`）——后端保存/测试时
          // https 优先探测，显式 http/https 保留（不再强行补 http://）。
          normalizeHttpUrl(urls[i]),
          addrAuth[`${kind}:${i}`] || EMPTY_ADDR_AUTH,
        ),
      );
    },
    [
      matrixLan,
      matrixWan,
      controllerLan,
      controllerWan,
      gatewayAdminUrl,
      gatewayWan,
      sglangLan,
      sglangWan,
      addrAuth,
    ],
  );
  // 协议识别结果回显——只在「差异就是后端补了协议」时写回输入框
  // （host:port → https://host:port）；显式协议/用户其余输入原样不动。
  const echoResolvedScheme = React.useCallback(
    (
      saved: AddressEntry[] | undefined,
      submitted: AddressEntry[],
      setters: [(v: string) => void, (v: string) => void],
    ) => {
      for (const i of [0, 1]) {
        const original = entryUrl(submitted[i]);
        const before = original.replace(/\/+$/, "");
        const after = entryUrl(saved?.[i]);
        if (!before || !after || after === original) continue;
        if (after.replace(/^https?:\/\//i, "") === before) setters[i](after);
      }
    },
    [],
  );
  // 连通性测试行回显——行带 resolved_from 时表示后端自动补了协议。
  const echoResolvedRows = React.useCallback(
    (
      rows: AddressTestResult[] | null | undefined,
      submitted: AddressEntry[],
      setters: [(v: string) => void, (v: string) => void],
    ) => {
      const byInput = new Map<string, string>();
      (rows || []).forEach((r) => {
        if (r.resolved_from) {
          byInput.set(r.resolved_from.replace(/\/+$/, ""), r.url);
        }
      });
      for (const i of [0, 1]) {
        const v = entryUrl(submitted[i]).replace(/\/+$/, "");
        const resolved = v ? byInput.get(v) : undefined;
        if (resolved) setters[i](resolved);
      }
    },
    [],
  );
  // Controller 认证双模式（Matrix 登录能力自动识别 / 旧版管理员 token）。
  const [ctlMode, setCtlMode] = React.useState<"matrix" | "token">("matrix");
  // Controller 双认证能力（/controller-auth）：新 Controller 的 Matrix L1
  // 直接可管理；旧 1.2.6 才需要管理员 token。登录/保存/验证后重探。
  const [controllerAuth, setControllerAuth] =
    React.useState<ControllerAuthStatus | null>(null);
  const refreshControllerAuth = React.useCallback(async () => {
    try {
      setControllerAuth(await fetchControllerAuth());
    } catch {
      /* 连接器重载窗口：保旧值，不误判 */
    }
  }, []);
  React.useEffect(() => {
    if (!config) return;
    void refreshControllerAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.matrix?.user_id, config?.config_rev, refreshControllerAuth]);
  const [loginUser, setLoginUser] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [loggingIn, setLoggingIn] = React.useState(false);
  // 连通性测试（手动触发；后台每 120s 自动重排，此处只看结果）
  const [connTest, setConnTest] = React.useState<ConfigTestResponse | null>(null);
  const [testing, setTesting] = React.useState(false);
  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  // 备份与恢复（含凭据完整配置）——导出=弹窗
  // 全文本（复制按钮）；导入=粘贴+确认（后端校验+先自动备份当前态+覆盖）。
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportText, setExportText] = React.useState("");
  const [importOpen, setImportOpen] = React.useState(false);
  const [importText, setImportText] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  // 完整备份 v4 自包含信封（每次导出单独设密码；导入须输入同一密码）。
  // exportPw/exportPwConfirm = 导出弹窗内的本次密码与确认；importPw = 导入弹窗密码。
  const [exportPw, setExportPw] = React.useState("");
  const [exportPwConfirm, setExportPwConfirm] = React.useState("");
  const [exportBusy, setExportBusy] = React.useState(false);
  const [importPw, setImportPw] = React.useState("");

  const downloadJson = React.useCallback(
    (filename: string, data: unknown) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [],
  );

  const exportConfig = React.useCallback(async () => {
    try {
      const cfg = await requestJson("/agentteams-proxy/config");
      downloadJson("agentteams-qwenpaw-workbench-config.json", cfg);
    } catch (e) {
      message.error(e instanceof Error ? e.message : tr("导出失败"));
    }
  }, [downloadJson]);

  const importConfig = React.useCallback(
    async (e: ReactNS.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = ""; // 重置 input.value——同一文件可再次选择
      if (!file) return;
      try {
        const text = await file.text();
        const cfg = JSON.parse(text) as Record<string, unknown>;
        // 走专用 import 端点（非 PUT /config）——导入=用户显式整盘
        // 替换语义，自带「覆盖前状态备份」回滚点，且不受修订号门控
        // （14.30 无 rev 保存 409；导入不需要也不应需要旧页面状态）。
        await requestJson("/agentteams-proxy/config/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cfg),
        });
        message.success(tr("配置已导入"));
        onConfigChange();
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : tr("导入失败（JSON 格式错误？）"),
        );
      }
    },
    [onConfigChange],
  );

  // 完整配置导出：弹窗内先设本次导出密码（≥8 位 + 二次确认），
  // 再由后端生成 v4 自包含密文信封（明文凭据不进响应、密码不落盘）。
  const exportFull = React.useCallback(() => {
    setExportText("");
    setExportPw("");
    setExportPwConfirm("");
    setExportOpen(true);
  }, []);

  const doExportWithPw = React.useCallback(async () => {
    if (exportPw.length < 8) {
      message.warning(tr("导出密码至少 8 位"));
      return;
    }
    if (exportPw !== exportPwConfirm) {
      message.warning(tr("两次输入的密码不一致"));
      return;
    }
    setExportBusy(true);
    try {
      const env = await exportFullConfig(exportPw);
      setExportText(JSON.stringify(env, null, 2));
      setExportPw("");
      setExportPwConfirm("");
    } catch (e) {
      message.error(e instanceof Error ? e.message : tr("导出失败"));
    } finally {
      setExportBusy(false);
    }
  }, [exportPw, exportPwConfirm, tr]);

  // 复制兜底：navigator.clipboard 不可用（宿主 webview 差异）→ execCommand。
  const copySettingText = React.useCallback(
    (text: string) => {
      const done = () => message.success(tr("已复制到剪贴板"));
      const fail = () => message.error(tr("复制失败——请手动全选复制"));
      // typeof 守卫（与真值判断语义一致）：TS 5.9 对「函数引用真值判断 + 分支内
      // 普通函数调用」误报 TS2774，真值写法在分支体含函数调用时不可用。
      if (typeof navigator.clipboard?.writeText === "function") {
        copyText(text, (ok) => {
          if (ok) done();
          else fail();
        });
        return;
      }
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        if (document.execCommand("copy")) done();
        else fail();
      } catch {
        fail();
      } finally {
        document.body.removeChild(ta);
      }
    },
    [tr],
  );

  // 完整配置导入——粘贴 JSON → 后端校验 +
  // 自动备份当前配置 + 覆盖（失败 400 可读错误经 message 透出）。
  const doImportFull = React.useCallback(async () => {
    const text = importText.trim();
    if (!text) {
      message.warning(tr("请先粘贴配置 JSON"));
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      message.error(tr("导入失败（JSON 格式错误？）"));
      return;
    }
    if (!importPw) {
      message.warning(tr("请输入导出时设置的密码"));
      return;
    }
    setImporting(true);
    try {
      const res = await importFullConfig(parsed, importPw);
      message.success(
        res.restart === "none"
          ? tr("配置已导入（同步已自动重启）")
          : tr("配置已导入（建议刷新页面确认生效）"),
      );
      setImportOpen(false);
      setImportText("");
      setImportPw("");
      // 导入可能换入口/账号/认证：走统一身份重置（清旧账号视图与缓存），
      // 不要只 refreshConfig 继续显示旧身份数据。
      if (onLoginSuccess) onLoginSuccess();
      else onConfigChange();
    } catch (e) {
      message.error(e instanceof Error ? e.message : tr("导入失败"));
    } finally {
      setImporting(false);
    }
  }, [importText, importPw, tr, onConfigChange, onLoginSuccess]);

  const exportDiagnostic = React.useCallback(async () => {
    try {
      const [cfg, selfcheck] = await Promise.all([
        requestJson("/agentteams-proxy/config"),
        requestJson("/agentteams-proxy/selfcheck/all", { method: "POST" }),
      ]);
      downloadJson("agentteams-qwenpaw-workbench-diagnostic.json", {
        exported_at: new Date().toISOString(),
        config: cfg,
        selfcheck,
        version:
          (window as unknown as Record<string, unknown>)
            .__AGENTTEAMS_WORKBENCH_VERSION__ || "unknown",
      });
    } catch (e) {
      message.error(e instanceof Error ? e.message : tr("诊断包导出失败"));
    }
  }, [downloadJson]);

  // 回填 effect 冻结——首载（或换账号）
  // 后初始化一次，之后 config 引用变化（保存/验证/登录都触发 onConfigChange
  // → 主组件 re-GET → 新对象）不再重置表单草稿。此前用户未保存的凭据编辑
  // （如填了 Higress 密码、改了控制器 basic 密码）会被任意一次验证/保存
  // 引发的 config 刷新整体冲掉（「输完 Higress 账号密码，控制器的
  // basic 认证又要重新输入」）。换账号=doLogin→onLoginSuccess 清数据+重挂载，
  // 新实例自然重新初始化；user_id 变化兜底（同实例热切账号场景）。
  const backfillKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!config) return;
    // 回填键覆盖账号 + 服务器 + 认证方式：切换账号（即使同用户名跨服务器）
    // 或换入口/认证后，配置页会重新预填当前账号与服务器信息。
    const key = settingsBackfillKey(config);
    if (backfillKeyRef.current === key) return;
    backfillKeyRef.current = key;
    setMatrixLan(entryUrl(config.matrix_homeservers?.[0]));
    setMatrixWan(entryUrl(config.matrix_homeservers?.[1]));
    // 每地址凭据回填（脱敏 *** 不进
    // 输入框，存 stored 标记——空框=保持不变）。
    setAddrAuth({
      "matrix:0": entryToAuthDraft(config.matrix_homeservers?.[0]),
      "matrix:1": entryToAuthDraft(config.matrix_homeservers?.[1]),
      "controller:0": entryToAuthDraft(config.controller_urls?.[0]),
      "controller:1": entryToAuthDraft(config.controller_urls?.[1]),
      "sglang:0": entryToAuthDraft(config.sglang?.urls?.[0]),
      "sglang:1": entryToAuthDraft(config.sglang?.urls?.[1]),
      // 统一入口每槽鉴权（对齐鸿蒙 A8b）。
      "entry:0": entryAuthToDraft(config.entry_auth_lan),
      "entry:1": entryAuthToDraft(config.entry_auth_wan),
      // Higress 双地址凭据（四地址族同构）。
      "gateway:0": entryToAuthDraft(config.gateway_admin_urls?.[0]),
      "gateway:1": entryToAuthDraft(config.gateway_admin_urls?.[1]),
    });
    // 地址模式回填（垃圾值后端已降级 auto）。
    setAddressMode(config.address_mode || "auto");
    setControllerLan(entryUrl(config.controller_urls?.[0]));
    setControllerWan(entryUrl(config.controller_urls?.[1]));
    // token 脱敏 *** 不进输入框（同密码协议：空框=
    // 保持不变；此前字面量回显 + 不清空直接输入 = 拼接串覆盖真 token）。
    setControllerToken(
      config.controller_token && config.controller_token !== "***"
        ? config.controller_token
        : "",
    );
    // admin 账号 / 网关地址回填；密码只标记「已配置」不回填。
    setAdminUsername(config.admin_username || "");
    // D41 单一入口地址回填（旧多地址配置为空——不自动预填迁移建议，
    // 避免用户顺手保存把旧部署（内外网不同入口）误迁成单入口）。
    setEntryAddress(config.entry_url || "");
    setEntryAddressWan(config.entry_url_wan || "");
    // Higress 双地址（内/外网），legacy 单值回退内网框。
    setGatewayAdminUrl(
      entryUrl(config.gateway_admin_urls?.[0]) || config.gateway_admin_url || "",
    );
    setGatewayWan(entryUrl(config.gateway_admin_urls?.[1]));
    // Dashboard 地址回填（空=未配置）。
    setDashboardUrl(config.dashboard_url || "");
    // 特效三档回填（旧 console_calm
    // bool 迁移：显式 false=full，其余=light）+ 门控属性同步（模块级已先写
    // light，此处以配置覆写；旧 data-wb-calm 已退役）。
    const _fxMode =
      config.console_effects ?? (config.console_calm === false ? "full" : "light");
    setFxMode(_fxMode);
    document.documentElement.dataset.wbFx = _fxMode;
    setAdminPassword("");
    setSglangEnabled(config.sglang?.enabled || false);
    // 双地址读取；旧配置单地址 url 回退（后端亦会迁移）。
    setSglangLan(entryUrl(config.sglang?.urls?.[0]) || config.sglang?.url || "");
    setSglangWan(entryUrl(config.sglang?.urls?.[1]) || "");
    // 已有 token（本地配置粘贴 / 宿主 env）的用户默认落在 L1 模式。
    if (
      config.controller_token ||
      config.controllerTokenSource === "env"
    )
      setCtlMode("token");
  }, [config]);

  const save = async () => {
    // D41 单入口草稿校验（地址/必填/账号密码）——入口为空=旧多地址形态，
    // 走原保存路径不受影响。
    if (normalizeHttpUrl(entryAddress) || normalizeHttpUrl(entryAddressWan)) {
      const draftErr = validateEntryDraft({
        entry: entryAddress,
        entryWan: entryAddressWan,
        username: adminUsername,
        password: adminPassword,
        // 已存密码只属于「同一个已存账号」——改了账号名还留空=沿用旧账号
        // 密码（实测：改成 alice 登录失败，报管理员账号或密码不正确）。
        hasSavedPassword:
          Boolean(config?.admin_password) &&
          Boolean(String(config?.admin_username || "").trim()) &&
          String(config?.admin_username || "").trim() ===
            adminUsername.trim(),
      });
      if (draftErr) {
        message.warning(tr(draftErr));
        return;
      }
    }
    setSaving(true);
    try {
      const resp = await requestJson("/agentteams-proxy/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // 并发写保护——页面加载时的修订号；保存前磁盘配置已被外部
          // 改动 → 409（下方 catch 显形提示）。
          config_rev: config?.config_rev ?? undefined,
          // 损坏态（defaults-fallback）显式恢复：健康横幅已警示「当前
          // 在跑默认值」，用户仍选择保存=确认用表单值重建文件 → 放行
          // 防呆守卫（不传=守卫照常拦截，防误覆盖损坏现场）。
          force_persist:
            config?.config_health?.state === "defaults-fallback" || undefined,
          config: {
            // 条目 str | {url, auth?}（凭据随条目走）。
            matrix_homeservers: buildAddrEntries("matrix"),
            controller_urls: buildAddrEntries("controller"),
            // token 空=不覆盖已存（后端字段合并保留
            // 旧值；空串/脱敏 *** 都不落盘）——此前回显 *** 字面量+拼接=覆盖。
            controller_token: controllerToken || undefined,
            // 地址模式（auto/lan/wan）——保存后不重启即生效。
            address_mode: addressMode,
            // 特效三档直存。
            console_effects: fxMode,
            sglang: {
              enabled: sglangEnabled,
              urls: buildAddrEntries("sglang"),
            },
            // Higress 双地址（凭据随条目，四族同构）。
            gateway_admin_urls: buildAddrEntries("gateway"),
            // D41 单一入口（一个入口地址 + 一个 Matrix 账号）。
            // 空串=保持/回退旧多地址形态；非空=单入口：后端派生
            // controller/matrix 地址并自动登录（响应 entry_auth）。
            entry_url: normalizeHttpUrl(entryAddress),
            // 外网入口 + 每槽鉴权（对齐鸿蒙 A8/A8b）：空串/ none = 清除该槽。
            entry_url_wan: normalizeHttpUrl(entryAddressWan),
            entry_auth_lan: buildEntryAuth(addrAuth["entry:0"]),
            entry_auth_wan: buildEntryAuth(addrAuth["entry:1"]),
            admin_username: adminUsername.trim() || undefined,
            admin_password: adminPassword.trim() || undefined,
            // Dashboard 地址（可选；空串=清空 → Tracing 入口隐藏）。
            // 规范化用 normalizeHttpUrl：显式 http/https 保留，去尾斜杠；
            // 无协议原样（链接侧 tracingUrl 按 https 优先补全）。
            dashboard_url: normalizeHttpUrl(dashboardUrl),
          },
        }),
      });
      // 无协议地址回显——后端保存时按 https 优先解析协议，落盘值即
      // 解析结果；发生了自动识别就把地址框改成解析后的 URL。
      const savedCfg = resp as Partial<WorkbenchConfig> & {
        warnings?: string[];
      };
      echoResolvedScheme(
        savedCfg.matrix_homeservers,
        buildAddrEntries("matrix"),
        [setMatrixLan, setMatrixWan],
      );
      echoResolvedScheme(
        savedCfg.controller_urls,
        buildAddrEntries("controller"),
        [setControllerLan, setControllerWan],
      );
      echoResolvedScheme(
        savedCfg.sglang?.urls,
        buildAddrEntries("sglang"),
        [setSglangLan, setSglangWan],
      );
      echoResolvedScheme(
        savedCfg.gateway_admin_urls,
        buildAddrEntries("gateway"),
        [setGatewayAdminUrl, setGatewayWan],
      );
      // Dashboard 地址回显规范化结果（去尾斜杠/保留显式协议）。
      if (typeof savedCfg.dashboard_url === "string") {
        setDashboardUrl(savedCfg.dashboard_url);
      }
      if ((savedCfg.warnings || []).includes("scheme_unresolved")) {
        message.warning(
          tr(
            "未探测到服务，已按 https 保存；若服务只支持 http，请显式写 http://",
          ),
          8,
        );
      }
      // 凭据回读校验——落盘形态（str=无凭据/basic/
      // bearer）与表单意图逐位置对表，不一致=当场显形（「已保存但没
      // 记住」不再无痕：成功 toast 后紧跟警告列出异常位置）。
      const check: Record<string, string[] | undefined> =
        (resp as { credential_check?: Record<string, string[]> })
          ?.credential_check || {};
      const mismatch: string[] = [];
      const expect = (fam: "matrix" | "controller" | "sglang" | "gateway") => {
        const rows = buildAddrEntries(fam);
        const got = check[fam] || [];
        rows.forEach((entry, i) => {
          const isObj = typeof entry === "object" && entry !== null;
          const want = isObj
            ? (entry as { auth?: { type?: string } }).auth?.type || "str"
            : "str";
          if ((got[i] || "str") !== want) {
            mismatch.push(
              translate("{fam} 第 {i} 个地址", {
                fam: { matrix: "Matrix", controller: "Controller", sglang: "SGLang", gateway: "Higress" }[fam],
                i: i + 1,
              }),
            );
          }
        });
      };
      (["matrix", "controller", "sglang", "gateway"] as const).forEach(expect);
      if (mismatch.length > 0) {
        message.warning(
          tr("部分地址凭据未按预期保存：{where}——请重新填写并保存", {
            where: mismatch.join("、"),
          }),
          6,
        );
      }
      message.success(tr("配置已保存（已自动探测生效地址）"));
      // D41 单入口：保存后后端自动用管理员账密登录并回传状态（token
      // 落盘、Controller L1 直用）；失败=配置已存但连接未通，显性提示。
      const entryAuth = (resp as { entry_auth?: VerifyEntryResult }).entry_auth;
      if (entryAuth) {
        setEntryResult(entryAuth);
        if (entryAuth.ok) {
          message.success(
            tr("单入口连接成功（{state}）", {
              state: entryAuth.admin ? tr("L1 管理员") : tr("只读账号"),
            }),
          );
          void refreshControllerAuth();
        } else if (entryAuth.error) {
          message.warning(
            tr("配置已保存，但入口登录失败：{err}", {
              err: tr(entryAuth.error),
            }),
            8,
          );
        }
      }
      // 密码不回显：保存成功后清空输入框（空=留空保持不变）。
      setAdminPassword("");
      onConfigChange();
      notifyMatrixProfileChanged();
      // 账号档案随配置同步（PUT /config 已 upsert_current）→ 刷新列表，
      // 否则「账号与服务器」摘要/当前标记还是保存前的旧 id。
      void loadAccounts();
      // 保存后立即连通性测试——用户当场看到两条路径的延迟与状态。
      // 草稿凭据随测（未保存也能当场验证公网门）。
      // gateway=Higress 探测（诊断面）。
      void runConnTest(
        buildAddrEntries("matrix"),
        buildAddrEntries("controller"),
        buildAddrEntries("sglang"),
        buildAddrEntries("gateway"),
      );
    } catch (e) {
      // 409=页面打开后配置被外部改动——
      // 显性提示刷新重存，而不是把错误吞成一句「保存失败」。
      if (httpErrorStatus(e) === 409) {
        onConfigChange();
        message.error(
          tr(
            "配置已被外部修改——本页显示的是打开时的旧值，已放弃本次保存。请核对最新配置后再保存。",
          ),
          8,
        );
        return;
      }
      message.error(e instanceof Error ? e.message : tr("保存失败"));
    } finally {
      setSaving(false);
    }
  };

  // 连通性测试——测表单当前值（可未保存）；后端并行探测测延迟，
  // 列表与已配置一致时顺手按最快可达重排生效地址（applied）。
  // gateway=Higress 探测（可达性+会话三态，诊断面）。
  const runConnTest = React.useCallback(
    async (
      matrix?: AddressEntry[],
      controller?: AddressEntry[],
      sglang?: AddressEntry[],
      gateway?: AddressEntry[],
      // 手动测试：把后端自动识别的协议回显到地址框（后台轮询不回显，
      // 免得覆盖用户正在输入的值）。
      echoBack = false,
    ) => {
      setTesting(true);
      try {
        const res = await testAddresses(matrix, controller, sglang, gateway);
        setConnTest(res);
        if (echoBack) {
          echoResolvedRows(res.matrix, matrix || [], [setMatrixLan, setMatrixWan]);
          echoResolvedRows(res.controller, controller || [], [
            setControllerLan,
            setControllerWan,
          ]);
          echoResolvedRows(res.sglang, sglang || [], [setSglangLan, setSglangWan]);
          echoResolvedRows(res.gateway, gateway || [], [
            setGatewayAdminUrl,
            setGatewayWan,
          ]);
        }
      } catch (e) {
        message.error(
          e instanceof Error ? e.message : tr("连通性测试失败"),
        );
      } finally {
        setTesting(false);
      }
    },
    [echoResolvedRows],
  );

  // L1 验证（Controller token / Higress 账号两块独立，验证通过才持久化凭据）。
  const runVerify = React.useCallback(
    async (body: {
      admin_username?: string;
      admin_password?: string;
      controller_token?: string;
      gateway_admin_url?: string;
      // Higress 双地址（列表优先；空框已过滤）。
      gateway_admin_urls?: string[];
    }) => {
      setVerifying(true);
      setVerifyRes(null);
      setVerifySource(
        body.admin_username || body.admin_password
          ? "higress"
          : "controller",
      );
      try {
        const res = await verifyAdmin(body);
        setVerifyRes(res);
        if (res.ok) {
          // token 模式带来源说明（config/env——env 不落盘，轮换=更新宿主 env）。
          message.success(
            res.mode === "token" && res.message
              ? tr(res.message)
              : tr("验证通过（{mode}）", {
                  mode:
                    res.mode === "password"
                      ? tr("admin 账号密码（Higress Console 会话已持有）")
                      : tr("管理员 token"),
                }),
          );
          onConfigChange();
          // token 到手 = 能力可能翻转（admin/tokenRequired）→ 重探。
          void refreshControllerAuth();
        }
      } catch (e) {
        setVerifyRes({
          ok: false,
          error: e instanceof Error ? e.message : String(e),
        });
      } finally {
        setVerifying(false);
      }
    },
    [onConfigChange, refreshControllerAuth, tr],
  );

  // D41 单一入口「测试连接」——草稿地址/账密直接验证（不落盘）。
  const doVerifyEntry = React.useCallback(async () => {
    const entry = normalizeHttpUrl(entryAddress);
    const draftErr = validateEntryDraft({
      entry,
      entryWan: entryAddressWan,
      username: adminUsername,
      password: adminPassword,
      hasSavedPassword:
        Boolean(config?.admin_password) &&
        Boolean(String(config?.admin_username || "").trim()) &&
        String(config?.admin_username || "").trim() === adminUsername.trim(),
    });
    if (draftErr) {
      message.warning(tr(draftErr));
      return;
    }
    setEntryTesting(true);
    setEntryResult(null);
    try {
      const res = await verifyEntry({
        entry_url: entry,
        entry_url_wan: normalizeHttpUrl(entryAddressWan),
        entry_auth_lan: buildEntryAuth(addrAuth["entry:0"]),
        entry_auth_wan: buildEntryAuth(addrAuth["entry:1"]),
        address_mode: addressMode,
        admin_username: adminUsername.trim(),
        admin_password: adminPassword.trim() || undefined,
      });
      setEntryResult(res);
      if (res.ok) {
        // 统一入口（Core ≥1.2.8）：Dashboard 挂在 <entry>/dashboard，
        // 探测可用且当前为空时自动填入（仅填表，保存仍由用户确认）。
        if (res.dashboard?.available === true && res.dashboard.url && !dashboardUrl.trim()) {
          setDashboardUrl(res.dashboard.url);
        }
        message.success(
          tr("入口连接成功（{state}）", {
            state: res.admin ? tr("L1 管理员") : tr("只读账号"),
          }),
        );
      } else {
        message.error(res.error || tr("入口连接失败"));
      }
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      setEntryResult({ ok: false, error: err });
      message.error(err);
    } finally {
      setEntryTesting(false);
    }
  }, [
    entryAddress,
    entryAddressWan,
    addrAuth,
    addressMode,
    adminUsername,
    adminPassword,
    config?.admin_password,
    dashboardUrl,
    tr,
  ]);

  // ── 多账号（对齐鸿蒙 A2）────────────────────────────────────
  const loadAccounts = React.useCallback(async () => {
    try {
      const res = await getAccounts();
      setAccounts(res.accounts || []);
      setAccountsCurrent(res.current || "");
    } catch {
      // 旧后端无账号接口时静默（不影响单账号主流程）。
    }
  }, []);

  React.useEffect(() => {
    void loadAccounts();
  }, [loadAccounts, accountsOpen, config?.config_rev]);

  const doSwitchAccount = React.useCallback(
    async (id: string) => {
      if (!id || accountBusy) return;
      setAccountBusy(id);
      setAccountsError("");
      try {
        const res = await activateWorkbenchAccount(id);
        await loadAccounts();
        if (res.switched === false || res.ok === false) {
          // 先验证后切换：验证失败时 config 未变、当前账号不变。
          const err = String(res.error || tr("切换失败"));
          setAccountsError(err);
          message.error(err);
          return;
        }
        // 账号切换是完整身份切换：清 React 侧 rooms/tree/workflow/attention/
        // pending 并由同一入口全量重取；只刷新 config 会留下上个账号数据。
        if (onLoginSuccess) onLoginSuccess();
        else onConfigChange();
        message.success(tr("已切换账号"));
      } catch (e) {
        const err = e instanceof Error ? e.message : String(e);
        setAccountsError(err);
        message.error(err);
      } finally {
        setAccountBusy("");
      }
    },
    [accountBusy, loadAccounts, onConfigChange, onLoginSuccess, tr],
  );

  const doDeleteAccount = React.useCallback(
    async (id: string) => {
      if (!id || accountBusy) return;
      setAccountBusy(id);
      setAccountsError("");
      try {
        const res = await deleteWorkbenchAccount(id);
        await loadAccounts();
        if (res.removed === false) {
          const err = tr("当前账号不能移除，请先切换到其他账号");
          setAccountsError(err);
          message.warning(err);
          return;
        }
        message.success(tr("账号已移除"));
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      } finally {
        setAccountBusy("");
      }
    },
    [accountBusy, loadAccounts, tr],
  );

  const beginEditAccount = React.useCallback(
    (id: string, label: string) => {
      setAccountsError("");
      setAccountEditId(id);
      setAccountEditLabel(label);
    },
    [],
  );

  const doRenameAccount = React.useCallback(
    async (id: string) => {
      if (!id || accountBusy) return;
      setAccountBusy(id);
      setAccountsError("");
      try {
        const res = await updateWorkbenchAccount(id, { label: accountEditLabel.trim() });
        setAccountEditId("");
        await loadAccounts();
        if (res.ok === false) {
          message.error(String(res.error || tr("改名失败")));
          return;
        }
        message.success(tr("账号名称已更新"));
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e));
      } finally {
        setAccountBusy("");
      }
    },
    [accountBusy, accountEditLabel, loadAccounts, tr],
  );

  const doAddAccount = React.useCallback(async () => {
    const lan = normalizeHttpUrl(accLan);
    const wan = normalizeHttpUrl(accWan);
    if (accUseCustomServer && !lan && !wan) {
      const err = tr("请填写入口地址（内网或外网至少一个）");
      setAccountsError(err);
      message.warning(err);
      return;
    }
    if (!accUser.trim() || !accPass.trim()) {
      const err = tr("请填写管理员账号和密码");
      setAccountsError(err);
      message.warning(err);
      return;
    }
    setAccountBusy("add");
    setAccountsError("");
    try {
      const body: Parameters<typeof addWorkbenchAccount>[0] = {
        label: accLabel.trim(),
        admin_username: accUser.trim(),
        admin_password: accPass.trim(),
        activate: true,
      };
      if (accUseCustomServer) {
        // 自定义服务器：带入口双槽 + 地址模式 + 每槽鉴权。
        body.entry_url = lan;
        body.entry_url_wan = wan;
        body.address_mode = accMode;
        body.entry_auth_lan = buildEntryAuth(addrAuth["accserver:0"]);
        body.entry_auth_wan = buildEntryAuth(addrAuth["accserver:1"]);
      }
      await addWorkbenchAccount(body);
      setAccLabel("");
      setAccLan("");
      setAccWan("");
      setAccUser("");
      setAccPass("");
      setAccUseCustomServer(false);
      await loadAccounts();
      onConfigChange();
      setAddAccountOpen(false);
      message.success(tr("账号已添加并切换"));
    } catch (e) {
      // 后端验证失败的具体原因（网关认证被拒/账号密码不对）就地显形。
      const err = e instanceof Error ? e.message : String(e);
      setAccountsError(err);
      message.error(err);
    } finally {
      setAccountBusy("");
    }
  }, [
    accLabel,
    accLan,
    accWan,
    accUser,
    accPass,
    accUseCustomServer,
    accMode,
    addrAuth,
    loadAccounts,
    onConfigChange,
    tr,
  ]);

  // ── 入口管理员安全（Controller 1.3.0+）─────────────────────
  const loadEntrySecurity = React.useCallback(async () => {
    try {
      setAdminPwInfo(await getAdminPassword());
    } catch {
      setAdminPwInfo({ available: false, reason: "unreachable" });
    }
    try {
      const tls = await getEntryTls();
      setEntryTlsInfo(tls);
      if (tls) {
        const host = typeof window !== "undefined" ? literalIP(window.location.hostname) : "";
        const accessIP = host && host !== "::1" && !host.startsWith("127.") ? host : "";
        setTlsIp((prev) => prev || accessIP || String(tls.ip || ""));
      }
    } catch {
      setEntryTlsInfo({ available: false, reason: "unreachable" });
    }
  }, []);

  React.useEffect(() => {
    void loadEntrySecurity();
  }, [loadEntrySecurity, config?.config_rev]);

  const doChangeAdminPassword = React.useCallback(async () => {
    setAdminPwError("");
    setAdminPwOk("");
    if (!adminCurPw || !adminNewPw) {
      setAdminPwError(tr("请填写当前密码和新密码"));
      return;
    }
    if (adminNewPw !== adminNewPw2) {
      setAdminPwError(tr("两次输入的新密码不一致"));
      return;
    }
    if (adminNewPw.length < 8 || adminNewPw.length > 128) {
      setAdminPwError(tr("新密码需为 8–128 个字符"));
      return;
    }
    if (adminNewPw === adminCurPw) {
      setAdminPwError(tr("新密码不能与当前密码相同"));
      return;
    }
    setAdminPwBusy(true);
    try {
      const res = await changeAdminPassword({
        currentPassword: adminCurPw,
        newPassword: adminNewPw,
      });
      if (res.ok === false) {
        setAdminPwError(String(res.warning || tr("修改失败")));
        return;
      }
      setAdminCurPw("");
      setAdminNewPw("");
      setAdminNewPw2("");
      const note = res.localCredentialUpdated
        ? tr("本地入口账号密码已同步并重新登录")
        : tr("本地入口账号不是该管理员账号，未改本地密码");
      setAdminPwOk(res.warning || tr("管理员密码已修改（{note}）", { note }));
      message.success(tr("管理员密码已修改"));
      await loadEntrySecurity();
      onConfigChange();
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      setAdminPwError(err);
      message.error(err);
    } finally {
      setAdminPwBusy(false);
    }
  }, [
    adminCurPw,
    adminNewPw,
    adminNewPw2,
    loadEntrySecurity,
    onConfigChange,
    tr,
  ]);

  const doChangeMyPassword = React.useCallback(async () => {
    setMyPwError("");
    setMyPwOk("");
    if (!myPwCur || !myPwNew) {
      setMyPwError(tr("请填写当前密码和新密码"));
      return;
    }
    if (myPwNew !== myPwNew2) {
      setMyPwError(tr("两次输入的新密码不一致"));
      return;
    }
    if (myPwNew.length < 8 || myPwNew.length > 128) {
      setMyPwError(tr("新密码需为 8–128 个字符"));
      return;
    }
    if (myPwNew === myPwCur) {
      setMyPwError(tr("新密码不能与当前密码相同"));
      return;
    }
    setMyPwBusy(true);
    try {
      const res = await changeMyPassword({
        currentPassword: myPwCur,
        newPassword: myPwNew,
      });
      if (res.ok === false) {
        setMyPwError(String(res.warning || tr("修改失败")));
        return;
      }
      setMyPwCur("");
      setMyPwNew("");
      setMyPwNew2("");
      const note = res.localCredentialUpdated
        ? tr("当前入口账号已同步新密码并重新登录")
        : tr("本地入口账号不是当前账号，未更新本地密码");
      setMyPwOk(res.warning || tr("密码已修改（{note}）", { note }));
      message.success(tr("密码已修改"));
      await refreshControllerAuth();
      onConfigChange();
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      setMyPwError(err);
      message.error(err);
    } finally {
      setMyPwBusy(false);
    }
  }, [myPwCur, myPwNew, myPwNew2, tr, refreshControllerAuth, onConfigChange]);

  const doApplyEntryTls = React.useCallback(async () => {
    setTlsError("");
    setTlsOk("");
    if (!tlsIp.trim()) {
      setTlsError(tr("请填写入口 IP"));
      return;
    }
    if (!tlsGenerate && (!tlsCert.trim() || !tlsKey.trim())) {
      setTlsError(tr("上传证书需同时填写证书和私钥"));
      return;
    }
    setTlsBusy(true);
    try {
      const res = await setEntryTls({
        ip: tlsIp.trim(),
        generate: tlsGenerate,
        ...(tlsGenerate
          ? {}
          : { certificate: tlsCert, privateKey: tlsKey }),
      });
      setEntryTlsInfo(res);
      if (res.available === false) {
        setTlsError(tr("该部署未启用入口 LAN HTTPS"));
        return;
      }
      setTlsOk(tr("入口 LAN HTTPS 证书已应用"));
      message.success(tr("入口 LAN HTTPS 证书已应用"));
      setTlsCert("");
      setTlsKey("");
      await loadEntrySecurity();
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      setTlsError(err);
      message.error(err);
    } finally {
      setTlsBusy(false);
    }
  }, [tlsIp, tlsGenerate, tlsCert, tlsKey, loadEntrySecurity, tr]);

  // 地址模式变更即落盘（auto/lan/wan 对统一入口双槽与旧多地址列表同时生效）。
  const changeAddressMode = React.useCallback(
    (v: "auto" | "lan" | "wan") => {
      setAddressMode(v);
      if (config === null) {
        message.warning(tr("配置尚未加载完成，暂不能保存"));
        return;
      }
      void (async () => {
        try {
          await requestJson("/agentteams-proxy/config", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              config: { address_mode: v },
              config_rev: config.config_rev,
            }),
          });
          message.success(tr("地址模式已保存并即时生效"));
          onConfigChange();
        } catch {
          message.error(tr("地址模式保存失败，请重试"));
        }
      })();
    },
    [config, onConfigChange, tr],
  );

  const doLogin = async () => {
    if (!loginUser || !loginPassword) {
      message.warning(tr("先填写 Matrix 账号和密码"));
      return;
    }
    setLoggingIn(true);
    try {
      await loginWorkbenchAccount(loginUser, loginPassword);
      message.success(tr("登录成功"));
      // 登录后不能假设 L2：立即用 /controller-auth 探测（新 Controller 的
      // L1 Matrix 账号会直接拿到管理能力）。
      void refreshControllerAuth();
      onConfigChange();
      // 切账号 = 数据源切换。后端 /login 已同步清 60s 聚合缓存 +
      // 重置 sync 游标；前端本地旧账号的房间/树/管理数据必须清掉并重取，
      // 否则切完账号屏幕还挂着上一个账号的内容（真机反馈）。
      onLoginSuccess?.();
    } catch (e) {
      message.error(e instanceof Error ? e.message : tr("登录失败"));
    } finally {
      setLoggingIn(false);
    }
  };

  return {
    tr,
    t,
    narrow,
    cardBox,
    matrixLan,
    setMatrixLan,
    matrixWan,
    setMatrixWan,
    addressMode,
    setAddressMode,
    controllerLan,
    setControllerLan,
    controllerWan,
    setControllerWan,
    controllerToken,
    setControllerToken,
    adminUsername,
    setAdminUsername,
    adminPassword,
    setAdminPassword,
    gatewayAdminUrl,
    setGatewayAdminUrl,
    gatewayWan,
    setGatewayWan,
    dashboardUrl,
    setDashboardUrl,
    entryAddress,
    setEntryAddress,
    entryAddressWan,
    setEntryAddressWan,
    changeAddressMode,
    accounts,
    accountsCurrent,
    accountsOpen,
    setAccountsOpen,
    addAccountOpen,
    setAddAccountOpen,
    accountBusy,
    accLabel,
    setAccLabel,
    accLan,
    setAccLan,
    accWan,
    setAccWan,
    accUser,
    setAccUser,
    accPass,
    setAccPass,
    accountsError,
    setAccountsError,
    accUseCustomServer,
    setAccUseCustomServer,
    accMode,
    setAccMode,
    accountEditId,
    accountEditLabel,
    setAccountEditLabel,
    beginEditAccount,
    doRenameAccount,
    setAccountEditId,
    doSwitchAccount,
    doDeleteAccount,
    doAddAccount,
    adminPwInfo,
    adminCurPw,
    setAdminCurPw,
    adminNewPw,
    setAdminNewPw,
    adminNewPw2,
    setAdminNewPw2,
    adminPwBusy,
    adminPwError,
    adminPwOk,
    doChangeAdminPassword,
    myPwCur,
    setMyPwCur,
    myPwNew,
    setMyPwNew,
    myPwNew2,
    setMyPwNew2,
    myPwBusy,
    myPwError,
    myPwOk,
    doChangeMyPassword,
    entryTlsInfo,
    tlsIp,
    setTlsIp,
    tlsGenerate,
    setTlsGenerate,
    tlsCert,
    setTlsCert,
    tlsKey,
    setTlsKey,
    tlsBusy,
    tlsError,
    tlsOk,
    doApplyEntryTls,
    entryTesting,
    entryResult,
    setEntryResult,
    doVerifyEntry,
    fxMode,
    setFxMode,
    verifying,
    setVerifying,
    verifyRes,
    setVerifyRes,
    verifySource,
    setVerifySource,
    sglangEnabled,
    setSglangEnabled,
    sglangLan,
    setSglangLan,
    sglangWan,
    setSglangWan,
    addrAuth,
    setAddrAuth,
    setAddrAuthFor,
    buildAddrEntries,
    ctlMode,
    setCtlMode,
    controllerAuth,
    refreshControllerAuth,
    loginUser,
    setLoginUser,
    loginPassword,
    setLoginPassword,
    saving,
    setSaving,
    loggingIn,
    setLoggingIn,
    connTest,
    setConnTest,
    testing,
    setTesting,
    importInputRef,
    exportOpen,
    setExportOpen,
    exportText,
    setExportText,
    importOpen,
    setImportOpen,
    importText,
    setImportText,
    importing,
    setImporting,
    exportPw,
    setExportPw,
    exportPwConfirm,
    setExportPwConfirm,
    exportBusy,
    importPw,
    setImportPw,
    downloadJson,
    exportConfig,
    importConfig,
    exportFull,
    doExportWithPw,
    copySettingText,
    doImportFull,
    exportDiagnostic,
    backfillKeyRef,
    save,
    runConnTest,
    runVerify,
    doLogin,
  };
}
