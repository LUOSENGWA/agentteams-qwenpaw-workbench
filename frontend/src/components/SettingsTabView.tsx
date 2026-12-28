import type * as ReactNS from "react";

import { requestJson } from "../api";
import type { AccountItem, AddressEntry } from "../api";
import { formatTimeOfDay } from "../util";
import {
  CheckIcon,
  RefreshIcon,
  SearchIcon,
  WarnIcon,
} from "./icons";
import { useSettingsTabCore } from "./SettingsTabCore";
import ProfileAvatarEditor from "./ProfileAvatarEditor";
import { entryTlsCovered, entryTlsQrUrl, literalIP, rootCertificateInfo } from "../lib/entryTls";
import { qrGeometry } from "../lib/qrSvg";
import {
  AddrAuthEditor,
  ConnRow,
  EffectiveBadge,
  EMPTY_ADDR_AUTH,
  StartupPrefRow,
} from "./SettingsTabShared";
import HelpDot from "./HelpDot";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const { message } = antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const DownloadIcon = pick("DownloadOutlined");
const UploadIcon = pick("UploadOutlined");
const FileZipOutlined = pick("FileZipOutlined");
// 备份与恢复——导出弹窗复制按钮。
const CopyIcon = pick("CopyOutlined");

// 15.36 D：地址模式/特效档说明（label 精简后完整语义进 ? tooltip；
// 原选项文案逐字保留为 tooltip 文字，creds.ts 对应键继续登记）。
const ADDR_MODE_HELP: Record<"auto" | "lan" | "wan", string> = {
  auto: "自动（默认：最快可达自动切换）",
  lan: "固定内网（失败不自动切换）",
  wan: "固定外网（失败不自动切换）",
};
const FX_MODE_HELP: Record<"light" | "off" | "full", string> = {
  light: "轻量（默认：动画保留，模糊半径封顶，省 GPU）",
  off: "关闭特效（最省电：动画与模糊全停）",
  full: "完整特效（上游原样，最费 GPU）",
};

export function SettingsTabView(props: {
  p: Parameters<typeof useSettingsTabCore>[0];
  c: ReturnType<typeof useSettingsTabCore>;
}) {
  const { p, c } = props;
  const {
    config,
    configLoadState,
    onRetryConfig,
    onConfigChange,
    chatForceWide,
    onChatForceWideChange,
    sseState,
  } = p;
  const {
    tr,
    t,
    narrow,
    cardBox,
    matrixLan,
    setMatrixLan,
    matrixWan,
    setMatrixWan,
    addressMode,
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
    doVerifyEntry,
    fxMode,
    setFxMode,
    verifying,
    verifyRes,
    verifySource,
    sglangEnabled,
    setSglangEnabled,
    sglangLan,
    setSglangLan,
    sglangWan,
    setSglangWan,
    addrAuth,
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
    loggingIn,
    connTest,
    testing,
    importInputRef,
    exportOpen,
    setExportOpen,
    exportText,
    importOpen,
    setImportOpen,
    importText,
    setImportText,
    importing,
    exportPw,
    setExportPw,
    exportPwConfirm,
    setExportPwConfirm,
    exportBusy,
    importPw,
    setImportPw,
    exportConfig,
    importConfig,
    exportFull,
    doExportWithPw,
    copySettingText,
    doImportFull,
    exportDiagnostic,
    save,
    runConnTest,
    runVerify,
    doLogin,
  } = c;
  // 统一入口（D41）：入口地址已保存/正在填写 → 登录 = 入口 + 一个 Matrix
  // 账号/密码。Higress Console 地址/账号密码是旧版 Controller（无 /me 或
  // /api/v1/gateway）回退才需要的遗留凭据——单入口形态下隐藏、不要求。
  const singleEntryMode = Boolean(
    (config?.entry_url || config?.entry_url_wan || "").trim() ||
      (entryAddress || "").trim() ||
      (entryAddressWan || "").trim(),
  );
  // 当前 Matrix token 的身份 vs 表单里的入口账号：不一致=旧登录没换掉
  // （实测：账号改成 alice 但登录失败后页面仍显示 @admin 当前身份）。
  const tokenLocalpart = String(config?.matrix?.user_id || "")
    .replace(/^@/, "")
    .split(":")[0];
  const identityMismatch =
    Boolean(tokenLocalpart) &&
    Boolean(adminUsername.trim()) &&
    tokenLocalpart !== adminUsername.trim();
  // 账号与服务器：服务器 = 统一入口（host）；同一服务器下可保存多个账号。
  const hostOf = (u: string): string =>
    String(u || "")
      .replace(/^https?:\/\//, "")
      .replace(/\/+$/, "");
  const groupedAccounts = (() => {
    const map = new Map<string, AccountItem[]>();
    for (const a of accounts) {
      const host =
        hostOf(a.entry_url || a.entry_url_wan || "") || tr("未命名服务器");
      const list = map.get(host) || [];
      list.push(a);
      map.set(host, list);
    }
    return [...map.entries()];
  })();

  // Controller 双认证能力状态（/controller-auth；登录/保存/验证后重探）。
  const authState = controllerAuth?.state || "";
  // 已保存 token 实测失效（仅当后端明确要求重贴时才算「坏」——不可达
  // 时 tokenRequired=false，不能把网络问题说成凭据问题）。
  const tokenInvalid =
    !!controllerAuth?.controllerTokenConfigured &&
    controllerAuth?.controllerTokenValid === false &&
    !!controllerAuth?.tokenRequired;
  // admin 来自显式 token 时不得冒充 Matrix L1——单独标注 token 管理身份。
  const tokenBackedAdmin =
    !!controllerAuth?.controllerTokenValid && !!controllerAuth?.admin;
  const authLabel =
    authState === "matrix_l1"
      ? tr("Matrix L1（无需 Controller token）")
      : tokenInvalid
        ? tr("已保存的 Controller token 已失效/无权限")
        : authState === "legacy"
          ? tokenBackedAdmin
            ? tr("Controller 1.2.6（token 已配置）")
            : tr("当前 Controller 1.2.6：管理面需要 Controller token")
          : tokenBackedAdmin
            ? tr("已配置 Controller token（管理身份）")
            : authState === "matrix_scoped"
              ? controllerAuth?.permissionLevel === 3
                ? tr("Matrix L3（只读）")
                : tr("Matrix L2（只读）")
              : authState === "unreachable"
                ? tr("Controller 连接失败")
                : authState === "matrix_invalid"
                  ? controllerAuth?.authOverride
                    ? tr("入口地址的认证覆盖了 Bearer（Controller 收到网关凭据，401）")
                    : tr("Matrix 身份未被 Controller 接受")
                  : authState === "none"
                    ? tr("未登录 Matrix：Controller 管理面不可用")
                    : tr("Controller 认证检测中…");
  const authBad =
    authState === "unreachable" || authState === "matrix_invalid" || tokenInvalid;
  const authGood = authState === "matrix_l1" || tokenBackedAdmin;
  return (
    /* 10/30：配置页卡片按屏幕宽度自动排列——外层通栏承载横幅（通栏语义），
       内层卡片区 auto-fit（宽屏 2–3 列、窄屏自动 1 列），不再单列 720px 定宽。 */
    <div style={{ display: "grid", gap: 24, maxWidth: 1280 }}>
      {/* config 加载态横幅——加载中/失败必须显式。
 静默吞错会让用户把默认态当成已保存值（「没有记忆」事故根因）。 */}
      {config === null && (
        <div
          style={{
            ...cardBox,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 13,
            color: configLoadState === "failed"
              ? (t.mode === "dark" ? "#ff7875" : "#d4380d")
              : t.textSecondary,
            border:
              configLoadState === "failed"
                ? `1px solid ${t.mode === "dark" ? "rgba(255,77,79,0.35)" : "#ffccc7"}`
                : undefined,
          }}
        >
          {configLoadState === "failed" ? (
            <>
              <span>
                {tr(
                  "配置加载失败（插件后端可能正在重载）。页面上显示的是默认值，不是你的已保存配置——请勿直接保存，以免覆盖。",
                )}
              </span>
              {/* 按钮对齐 QwenPaw 风格——antd Button
  继承主题 token（主色/圆角/悬停/焦点环），不再手写边框。 */}
              <antd.Button
                size="small"
                danger
                onClick={onRetryConfig}
              >
                {tr("重试")}
              </antd.Button>
            </>
          ) : (
            <span>{tr("正在加载已保存配置…")}</span>
          )}
        </div>
      )}
      {/* ：配置健康横幅——后端主配置缺失/损坏时
  在跑默认值（defaults-fallback）或刚从备份自愈（restored-from-backup），
  页面必须显形：此时的表单是默认值而非用户配置，直接保存会把默认值
  盖回去（「内外网变回自动」类事故的 UI 侧防线）。 */}
      {config !== null &&
        (config.config_health?.state === "defaults-fallback" ||
          config.config_health?.state === "restored-from-backup") && (
        <div
          style={{
            ...cardBox,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 13,
            color: t.mode === "dark" ? "#ff7875" : "#d4380d",
            border: `1px solid ${t.mode === "dark" ? "rgba(255,77,79,0.35)" : "#ffccc7"}`,
          }}
        >
          <span>
            {tr(
              config.config_health?.state === "defaults-fallback"
                ? "配置主文件缺失或损坏且无备份——当前运行在默认值上，本页显示的是默认值。请先用「导入」恢复配置，或重新填写后保存（将写回新文件）。"
                : "配置主文件缺失或损坏，已从备份 config.bak.json 自动恢复。请核对设置是否完整。",
            )}
          </span>
        </div>
      )}
      {/* 未加载锁（14.30）：config===null（加载窗口/失败）时整个表单
  只读显形——此前默认态表单完整可编辑观感（密码框空着像要填），
  用户误判「配置丢了」重填（今早实锤）；10/8 wipe 的触发面也在此。
  保存按钮另被 disabled 门控、后端另有 no-rev 409 兜底，三层互备。 */}
      <div
        style={{
          display: "grid",
          // auto-fit：每列最小 340px 自适应——宽屏 2–3 列、窄屏自动落回 1 列；
          // alignItems:start 让各卡保持自然高度（不等高拉伸）。
          gridTemplateColumns: "repeat(auto-fit, minmax(min(480px, 100%), 1fr))",
          alignItems: "start",
          gap: 24,
          opacity: config === null ? 0.45 : 1,
          pointerEvents: config === null ? "none" : undefined,
        }}
        aria-disabled={config === null || undefined}
      >
      {/* 账号与服务器（对齐鸿蒙 App A2）：当前账号摘要 + 切换/添加账号。
  服务器（统一入口）为账号归属；同一服务器下可保存多个 Matrix 账号。 */}
      <div
        style={{
          gridColumn: "1 / -1",
          ...cardBox,
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontWeight: 700 }}>{tr("账号与服务器")}</span>
        <span style={{ fontSize: 12, color: t.textSecondary }}>
          {(() => {
            const cur = accounts.find((a) => a.id === accountsCurrent);
            const name =
              cur?.label ||
              cur?.admin_username ||
              String(config?.admin_username || "");
            const host = hostOf(
              cur?.entry_url_wan ||
                cur?.entry_url ||
                config?.entry_url_wan ||
                config?.entry_url ||
                "",
            );
            if (!name && !host) return tr("尚未保存账号");
            return `${name}${host ? " @ " + host : ""}`;
          })()}
        </span>
        <ProfileAvatarEditor />
        <antd.Button size="small" onClick={() => setAccountsOpen(true)}>
          {tr("切换账号")}
        </antd.Button>
        <antd.Button size="small" onClick={() => setAddAccountOpen(true)}>
          {tr("添加账号")}
        </antd.Button>
        <span style={{ fontSize: 12, color: t.textSecondary }}>
          {tr("同一入口（服务器）下可保存多个账号，切换即重新登录。")}
        </span>
      </div>
      <antd.Modal
        open={accountsOpen}
        title={tr("账号与服务器")}
        footer={null}
        onCancel={() => setAccountsOpen(false)}
        width={720}
      >
        <div style={{ display: "grid", gap: 12, maxHeight: "70vh", overflowY: "auto" }}>
          {accountsError ? (
            <div
              style={{
                fontSize: 12,
                color: t.mode === "dark" ? "#ff7875" : "#cf1322",
                background: "rgba(245,34,45,0.08)",
                padding: "6px 10px",
                borderRadius: 6,
                whiteSpace: "pre-wrap",
              }}
            >
              {accountsError}
            </div>
          ) : null}
          {accounts.length === 0 ? (
            <div style={{ color: t.textSecondary, fontSize: 12 }}>
              {tr("暂无已保存账号（保存当前入口配置后会自动生成一条）")}
            </div>
          ) : (
            groupedAccounts.map(([host, list]) => {
              const first = list[0];
              const modeLabel =
                first?.address_mode === "lan"
                  ? tr("固定内网")
                  : first?.address_mode === "wan"
                    ? tr("固定外网")
                    : tr("自动");
              return (
                <div key={host} style={{ display: "grid", gap: 6 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      color: t.textSecondary,
                      borderBottom: `1px solid ${t.border}`,
                      paddingBottom: 4,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{host}</span>
                    <span>{tr("地址模式：{mode}", { mode: modeLabel })}</span>
                    {first?.entry_url_wan ? (
                      <span>WAN: {hostOf(first.entry_url_wan)}</span>
                    ) : null}
                  </div>
                  {list.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        border: `1px solid ${t.border}`,
                        borderRadius: 6,
                        padding: "6px 10px",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {accountEditId === a.id ? (
                          <antd.Input
                            size="small"
                            aria-label={tr("账号名称")}
                            value={accountEditLabel}
                            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                              setAccountEditLabel(e.target.value)
                            }
                          />
                        ) : (
                          <div style={{ fontWeight: 600 }}>
                            {a.label || a.admin_username || a.id}
                            {a.id === accountsCurrent
                              ? ` · ${tr("当前")}`
                              : ""}
                          </div>
                        )}
                        <div
                          style={{
                            fontSize: 12,
                            color: t.textSecondary,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          @{a.admin_username || ""}
                          {a.label && a.label !== a.admin_username
                            ? ` · ${a.label}`
                            : ""}
                        </div>
                      </div>
                      {accountEditId === a.id ? (
                        <>
                          <antd.Button
                            size="small"
                            type="primary"
                            loading={accountBusy === a.id}
                            onClick={() => void doRenameAccount(a.id)}
                          >
                            {tr("保存")}
                          </antd.Button>
                          <antd.Button
                            size="small"
                            onClick={() => setAccountEditId("")}
                          >
                            {tr("取消")}
                          </antd.Button>
                        </>
                      ) : (
                        <>
                          <antd.Button
                            size="small"
                            type="primary"
                            loading={accountBusy === a.id}
                            disabled={
                              a.id === accountsCurrent || accountBusy !== ""
                            }
                            onClick={() => void doSwitchAccount(a.id)}
                          >
                            {tr("切换")}
                          </antd.Button>
                          <antd.Button
                            size="small"
                            disabled={accountBusy !== ""}
                            onClick={() =>
                              beginEditAccount(a.id, a.label || "")
                            }
                          >
                            {tr("改名")}
                          </antd.Button>
                          <antd.Button
                            size="small"
                            danger
                            loading={accountBusy === a.id}
                            disabled={
                              a.id === accountsCurrent || accountBusy !== ""
                            }
                            onClick={() => void doDeleteAccount(a.id)}
                          >
                            {tr("移除")}
                          </antd.Button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              );
            })
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <antd.Button type="primary" onClick={() => setAddAccountOpen(true)}>
              {tr("添加账号")}
            </antd.Button>
          </div>
        </div>
      </antd.Modal>
      <antd.Modal
        open={addAccountOpen}
        title={tr("添加账号与服务器")}
        footer={null}
        onCancel={() => setAddAccountOpen(false)}
        width={620}
      >
        <div style={{ display: "grid", gap: 10 }}>
          {accountsError ? (
            <div
              style={{
                fontSize: 12,
                color: t.mode === "dark" ? "#ff7875" : "#cf1322",
                background: "rgba(245,34,45,0.08)",
                padding: "6px 10px",
                borderRadius: 6,
                whiteSpace: "pre-wrap",
              }}
            >
              {accountsError}
            </div>
          ) : null}
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("在当前服务器或另一台服务器上添加一个 Matrix 账号；添加成功即切换过去（先验证登录，失败不改当前账号）。")}
          </div>
          <div
            style={{
              paddingTop: 10,
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ fontWeight: 600 }}>{tr("添加账号")}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("服务器")}
              </span>
              <antd.Radio.Group
                size="small"
                optionType="button"
                buttonStyle="solid"
                aria-label={tr("服务器")}
                value={accUseCustomServer ? "custom" : "current"}
                onChange={(e: { target: { value: string } }) =>
                  setAccUseCustomServer(e.target.value === "custom")
                }
                options={[
                  { label: tr("当前服务器"), value: "current" },
                  { label: tr("其他服务器"), value: "custom" },
                ]}
              />
            </div>
            {accUseCustomServer ? (
              <div style={{ display: "grid", gap: 6 }}>
                <antd.Input
                  placeholder={tr("内网入口地址")}
                  aria-label={tr("内网入口地址")}
                  value={accLan}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setAccLan(e.target.value)
                  }
                />
                <AddrAuthEditor
                  value={addrAuth["accserver:0"] || EMPTY_ADDR_AUTH}
                  onChange={(v) => setAddrAuthFor("accserver:0", v)}
                />
                <antd.Input
                  placeholder={tr("外网入口地址（可选）")}
                  aria-label={tr("外网入口地址（可选）")}
                  value={accWan}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setAccWan(e.target.value)
                  }
                />
                <AddrAuthEditor
                  value={addrAuth["accserver:1"] || EMPTY_ADDR_AUTH}
                  onChange={(v) => setAddrAuthFor("accserver:1", v)}
                />
                <antd.Select
                  aria-label={tr("账号添加地址模式")}
                  value={accMode}
                  onChange={(v: "auto" | "lan" | "wan") => setAccMode(v)}
                  options={[
                    { value: "auto", label: tr("自动") },
                    { value: "lan", label: tr("固定内网") },
                    { value: "wan", label: tr("固定外网") },
                  ]}
                />
              </div>
            ) : (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("当前服务器：{host}（沿用现有入口地址/地址模式/每槽认证）", {
                  host: hostOf(
                    config?.entry_url_wan || config?.entry_url || "",
                  ) || tr("未配置"),
                })}
              </div>
            )}
            <antd.Input
              placeholder={tr("名称（可选）")}
              aria-label={tr("账号名称")}
              value={accLabel}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setAccLabel(e.target.value)
              }
            />
            <antd.Input
              placeholder={tr("Matrix 账号")}
              aria-label={tr("Matrix 账号")}
              value={accUser}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setAccUser(e.target.value)
              }
            />
            <antd.Input.Password
              placeholder={tr("Matrix 密码")}
              aria-label={tr("Matrix 密码")}
              value={accPass}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setAccPass(e.target.value)
              }
            />
            <antd.Button
              type="primary"
              loading={accountBusy === "add"}
              onClick={() => void doAddAccount()}
            >
              {tr("添加并切换")}
            </antd.Button>
          </div>
        </div>
      </antd.Modal>
      {/* ── D41 单一入口（默认形态）──────────────────────────────
  AgentTeams 已收敛为一个入口地址：/api → Controller、/_matrix → Matrix、
  /v1 → 模型网关；Console 不对外。插件只需「入口地址 + 一个 Matrix 账号」，controller/matrix/模型地址全部由入口自动派生。旧多地址配置
  收进下方「高级 / 兼容配置」（默认收起，不丢字段、可回退）。 */}
      <div
        style={{
          gridColumn: "1 / -1",
          ...cardBox,
          display: "grid",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700 }}>{tr("AgentTeams 单一入口")}</span>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("一个地址 + 一个 Matrix 账号：内外网同一入口，Controller / Matrix / 模型地址由入口自动派生")}
          </span>
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {tr("AgentTeams 内网入口地址")}
            </div>
            <antd.Input
              placeholder={tr("http://127.0.0.1:18080 或 https://agentteams.example.com（内网入口，至少填一个）")}
              aria-label={tr("AgentTeams 内网入口地址")}
              value={entryAddress}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setEntryAddress(e.target.value)
              }
            />
            <AddrAuthEditor
              value={addrAuth["entry:0"] || EMPTY_ADDR_AUTH}
              onChange={(v) => setAddrAuthFor("entry:0", v)}
            />
          </div>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {tr("AgentTeams 外网入口地址（可选）")}
            </div>
            <antd.Input
              placeholder={tr("https://agentteams.example.com（外网入口，可留空）")}
              aria-label={tr("AgentTeams 外网入口地址")}
              value={entryAddressWan}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setEntryAddressWan(e.target.value)
              }
            />
            <AddrAuthEditor
              value={addrAuth["entry:1"] || EMPTY_ADDR_AUTH}
              onChange={(v) => setAddrAuthFor("entry:1", v)}
            />
          </div>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {tr("内外网选择策略（入口双槽）")}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <antd.Select
                value={addressMode}
                aria-label={tr("内外网选择策略（入口双槽）")}
                disabled={config === null}
                onChange={(v: "auto" | "lan" | "wan") => changeAddressMode(v)}
                style={{ flex: 1, minWidth: 0 }}
                options={[
                  { value: "auto", label: tr("自动") },
                  { value: "lan", label: tr("固定内网") },
                  { value: "wan", label: tr("固定外网") },
                ]}
              />
              <HelpDot title={tr(ADDR_MODE_HELP[addressMode])} />
            </div>
            <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
              {tr("自动：优先可用/健康缓存地址，内外网双槽均尝试；固定内网/固定外网：只用对应槽，失败不自动切换。")}
            </div>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {tr("Matrix 账号")}
              </div>
              <antd.Input
                placeholder={tr("Matrix 账号（通常 admin）")}
                aria-label={tr("Matrix 账号")}
                value={adminUsername}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                  setAdminUsername(e.target.value)
                }
              />
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {tr("Matrix 密码")}
              </div>
              <antd.Input.Password
                placeholder={
                  config?.admin_password &&
                  Boolean(String(config?.admin_username || "").trim()) &&
                  String(config?.admin_username || "").trim() ===
                    adminUsername.trim()
                    ? tr("已保存 · 留空保持不变")
                    : tr("Matrix 密码")
                }
                aria-label={tr("Matrix 密码")}
                value={adminPassword}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                  setAdminPassword(e.target.value)
                }
              />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <antd.Button
            type="primary"
            loading={saving}
            disabled={config === null}
            onClick={() => void save()}
          >
            {tr("保存并验证入口")}
          </antd.Button>
          <antd.Button
            loading={entryTesting}
            disabled={config === null}
            onClick={() => void doVerifyEntry()}
          >
            {tr("测试连接")}
          </antd.Button>
          <span
            style={{
              fontSize: 12,
              color: authBad
                ? (t.mode === "dark" ? "#ff7875" : "#cf1322")
                : authGood
                  ? (t.mode === "dark" ? "#95de64" : "#389e0d")
                  : t.textSecondary,
            }}
          >
            {config?.matrix?.user_id
              ? tr("当前身份：{uid}", { uid: config.matrix.user_id })
              : tr("尚未登录")}
            {identityMismatch ? `（⚠ ${tr("与入口账号不一致")}）` : ""}
            {" · "}
            {authLabel}
          </span>
        </div>
        {entryResult ? (
          entryResult.ok ? (
            <div
              style={{
                fontSize: 12,
                color: t.mode === "dark" ? "#95de64" : "#389e0d",
                background: "rgba(82,196,26,0.08)",
                padding: "6px 10px",
                borderRadius: 6,
              }}
            >
              <CheckIcon size={13} style={{ verticalAlign: "-2px" }} />{" "}
              {tr("入口连接成功：{base} · {state}（等级 {level}）", {
                base: entryResult.base || entryAddress,
                state:
                  entryResult.state === "matrix_l1"
                    ? tr("Matrix L1")
                    : tr("只读"),
                level: String(entryResult.permissionLevel ?? 0),
              })}
              {entryResult.note ? ` — ${entryResult.note}` : ""}
              {entryResult.dashboard?.available === true ? (
                <div>
                  {tr("Dashboard 可用：{url}（已自动填入，保存前可修改）", {
                    url: entryResult.dashboard.url || "",
                  })}
                </div>
              ) : entryResult.dashboard?.available === false ? (
                <div>{tr("该入口未启用 /dashboard（可手动填写 Dashboard 地址）")}</div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                fontSize: 12,
                color: t.mode === "dark" ? "#ff7875" : "#cf1322",
                background: "rgba(245,34,45,0.08)",
                padding: "6px 10px",
                borderRadius: 6,
              }}
            >
              <WarnIcon size={13} style={{ verticalAlign: "-2px" }} />{" "}
              {tr("入口连接失败：{err}", {
                err: entryResult.error || tr("未知错误"),
              })}
            </div>
          )
        ) : null}
        {config && !config.entry_url && config.entry_suggested ? (
          <div
            style={{
              fontSize: 12,
              color: t.textSecondary,
              background: t.hoverBg,
              padding: "6px 10px",
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span>
              {tr("检测到旧多地址配置（尚未迁移）。若你的部署已升级为单一入口，可填入建议地址并保存完成迁移：")}
            </span>
            <code>{config.entry_suggested}</code>
            <antd.Button
              size="small"
              onClick={() => setEntryAddress(config.entry_suggested || "")}
            >
              {tr("填入")}
            </antd.Button>
          </div>
        ) : null}
      </div>

      {singleEntryMode && (
        <div style={{ gridColumn: "1 / -1", ...cardBox, display: "grid", gap: 12 }}>
          <div style={{ fontWeight: 700 }}>{tr("入口管理员与 HTTPS")}</div>
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("Controller 1.3.0+ 能力（对齐 Dashboard）：管理员密码轮换、入口 LAN HTTPS 证书。")}
          </div>
          {adminPwError ? (
            <div style={{ fontSize: 12, color: t.mode === "dark" ? "#ff7875" : "#cf1322", background: "rgba(245,34,45,0.08)", padding: "6px 10px", borderRadius: 6 }}>{adminPwError}</div>
          ) : null}
          {adminPwOk ? (
            <div style={{ fontSize: 12, color: t.mode === "dark" ? "#95de64" : "#389e0d", background: "rgba(82,196,26,0.08)", padding: "6px 10px", borderRadius: 6 }}>{adminPwOk}</div>
          ) : null}
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontWeight: 600 }}>{tr("管理员密码轮换")}</div>
            {adminPwInfo && adminPwInfo.available === false ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("该 Controller 不支持或未启用管理员密码轮换：{reason}", {
                  reason: String(adminPwInfo.error || adminPwInfo.reason || ""),
                })}
              </div>
            ) : (
              <>
                <div style={{ fontSize: 12, color: t.textSecondary }}>
                  {tr("管理员账号：{user}。新密码 8–128 位；修改后若入口登录账号就是该管理员，本地密码会自动同步并重新登录。", {
                    user: adminPwInfo?.username || config?.admin_username || "-",
                  })}
                  {adminPwInfo?.pending ? " " + tr("（上一次改密尚未完成，请稍后再试）") : ""}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 8 }}>
                  <antd.Input.Password
                    placeholder={tr("当前密码")}
                    aria-label={tr("当前密码")}
                    value={adminCurPw}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setAdminCurPw(e.target.value)}
                  />
                  <antd.Input.Password
                    placeholder={tr("新密码（8–128 位）")}
                    aria-label={tr("新密码")}
                    value={adminNewPw}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setAdminNewPw(e.target.value)}
                  />
                  <antd.Input.Password
                    placeholder={tr("确认新密码")}
                    aria-label={tr("确认新密码")}
                    value={adminNewPw2}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setAdminNewPw2(e.target.value)}
                  />
                </div>
                <div>
                  <antd.Button type="primary" loading={adminPwBusy} disabled={!adminPwInfo || adminPwInfo.available === false} onClick={() => void doChangeAdminPassword()}>
                    {tr("修改管理员密码")}
                  </antd.Button>
                </div>
              </>
            )}
          </div>
          <div style={{ borderTop: `1px solid ${t.border}`, paddingTop: 10, display: "grid", gap: 8 }}>
            <div style={{ fontWeight: 600 }}>{tr("入口 LAN HTTPS 证书")}</div>
            {tlsError ? (
              <div style={{ fontSize: 12, color: t.mode === "dark" ? "#ff7875" : "#cf1322", background: "rgba(245,34,45,0.08)", padding: "6px 10px", borderRadius: 6 }}>{tlsError}</div>
            ) : null}
            {tlsOk ? (
              <div style={{ fontSize: 12, color: t.mode === "dark" ? "#95de64" : "#389e0d", background: "rgba(82,196,26,0.08)", padding: "6px 10px", borderRadius: 6 }}>{tlsOk}</div>
            ) : null}
            {entryTlsInfo && entryTlsInfo.available === false ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>
                {tr("该部署未启用入口 LAN HTTPS（Controller 需配置 AGENTTEAMS_PORT_HTTPS；reason={reason}）", {
                  reason: String(entryTlsInfo.error || entryTlsInfo.reason || ""),
                })}
              </div>
            ) : (
              <>
                <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
                  {tr("当前：IP {ip} · 端口 {port} · {kind} · 到期 {expires} · 指纹 {fp}", {
                    ip: entryTlsInfo?.ip || "-",
                    port: entryTlsInfo?.port || "-",
                    kind: entryTlsInfo?.generated ? tr("本地自动生成") : tr("上传证书"),
                    expires: entryTlsInfo?.expires ? String(entryTlsInfo.expires).slice(0, 19) : "-",
                    fp: (entryTlsInfo?.fingerprint || "").slice(0, 16) || "-",
                  })}
                </div>
                {(() => {
                  const target = literalIP(tlsIp);
                  if (!target || entryTlsCovered(entryTlsInfo, target)) return null;
                  return (
                    <div style={{ fontSize: 12, color: "#faad14", lineHeight: 1.7 }}>
                      {tr(
                        entryTlsInfo?.generated
                          ? "当前证书未覆盖 {ip}。请重新自签。"
                          : "当前证书未覆盖 {ip}。请上传包含该 IP 的证书。",
                        { ip: target },
                      )}
                    </div>
                  );
                })()}
                {(() => {
                  const rootCert = rootCertificateInfo(
                    entryTlsInfo,
                    typeof window !== "undefined" && window.isSecureContext,
                  );
                  if (!rootCert) return null;
                  return (
                    <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
                      {rootCert.downloadHref ? (
                        <a
                          download="AgentTeams-Root-CA.crt"
                          href={rootCert.downloadHref}
                        >
                          {tr("下载根证书")}
                        </a>
                      ) : null}
                      <details style={{ marginTop: 4 }}>
                        <summary style={{ cursor: "pointer" }}>
                          {tr("核对根证书指纹")}
                        </summary>
                        <div style={{ wordBreak: "break-all" }}>
                          SHA-256 {rootCert.fingerprint}
                        </div>
                        <div>
                          {tr("仅在可信设备上安装；请先与部署主机核对指纹，信任根证书会影响设备上的其他连接。")}
                        </div>
                      </details>
                    </div>
                  );
                })()}
                {(() => {
                  const url = entryTlsQrUrl(entryTlsInfo);
                  const qr = url ? qrGeometry(url) : null;
                  if (!url || !qr) return null;
                  const quiet = 4;
                  const size = qr.count + quiet * 2;
                  return (
                    <figure style={{ margin: 0, display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <svg
                        role="img"
                        aria-label={tr("扫码填入 {url}", { url })}
                        width={120}
                        height={120}
                        viewBox={`${-quiet} ${-quiet} ${size} ${size}`}
                        shapeRendering="crispEdges"
                      >
                        <rect x={-quiet} y={-quiet} width={size} height={size} fill="#fff" />
                        <path d={qr.path} fill="#000" />
                      </svg>
                      <figcaption style={{ fontSize: 11, color: t.textSecondary }}>
                        {tr("App 扫码填入地址")}
                      </figcaption>
                    </figure>
                  );
                })()}
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <antd.Input
                    placeholder={tr("入口 IP（如 192.168.1.10）")}
                    aria-label={tr("入口 IP")}
                    value={tlsIp}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => setTlsIp(e.target.value)}
                    style={{ maxWidth: 260 }}
                  />
                  <antd.Radio.Group
                    size="small"
                    optionType="button"
                    buttonStyle="solid"
                    aria-label={tr("证书来源")}
                    value={tlsGenerate ? "gen" : "upload"}
                    onChange={(e: { target: { value: string } }) => setTlsGenerate(e.target.value === "gen")}
                    options={[
                      { label: tr("自动生成（本地 CA）"), value: "gen" },
                      { label: tr("上传证书"), value: "upload" },
                    ]}
                  />
                  <antd.Button type="primary" loading={tlsBusy} onClick={() => void doApplyEntryTls()}>
                    {tr("应用证书")}
                  </antd.Button>
                </div>
                {!tlsGenerate && (
                  <div style={{ display: "grid", gap: 8 }}>
                    <antd.Input.TextArea
                      placeholder={tr("证书（PEM）")}
                      aria-label={tr("证书（PEM）")}
                      rows={3}
                      value={tlsCert}
                      onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => setTlsCert(e.target.value)}
                    />
                    <antd.Input.TextArea
                      placeholder={tr("私钥（PEM）")}
                      aria-label={tr("私钥（PEM）")}
                      rows={3}
                      value={tlsKey}
                      onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => setTlsKey(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12, color: t.textSecondary }}>
              <span>{tr("网络配置指南")}</span>
              {[
                ["lan", "局域网"],
                ["tunnel", "公网访问"],
                ["kubernetes", "Kubernetes"],
              ].map(([id, label]) => (
                <a
                  key={id}
                  href={`https://agentteams.cloud/docs/network/#${id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--app-accent, #FF7F16)" }}
                >
                  {tr(label)}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
      {controllerAuth?.name &&
      !(adminPwInfo && adminPwInfo.username === controllerAuth.name) ? (
        <div
          style={{
            gridColumn: "1 / -1",
            ...cardBox,
            display: "grid",
            gap: 12,
          }}
        >
          <div style={{ fontWeight: 700 }}>{tr("修改我的密码")}</div>
          <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.6 }}>
            {tr(
              "当前账号自助改密；成功后旧会话失效，当前入口账号会自动用新密码重新登录。",
            )}
          </div>
          {myPwError ? (
            <div style={{ fontSize: 12, color: t.mode === "dark" ? "#ff7875" : "#cf1322", background: "rgba(245,34,45,0.08)", padding: "6px 10px", borderRadius: 6 }}>
              {myPwError}
            </div>
          ) : null}
          {myPwOk ? (
            <div style={{ fontSize: 12, color: t.mode === "dark" ? "#95de64" : "#389e0d", background: "rgba(82,196,26,0.08)", padding: "6px 10px", borderRadius: 6 }}>
              {myPwOk}
            </div>
          ) : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 8 }}>
            <antd.Input.Password
              placeholder={tr("当前密码")}
              aria-label={tr("当前密码")}
              value={myPwCur}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setMyPwCur(e.target.value)
              }
            />
            <antd.Input.Password
              placeholder={tr("新密码（8–128 位）")}
              aria-label={tr("新密码")}
              value={myPwNew}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setMyPwNew(e.target.value)
              }
            />
            <antd.Input.Password
              placeholder={tr("确认新密码")}
              aria-label={tr("确认新密码")}
              value={myPwNew2}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setMyPwNew2(e.target.value)
              }
            />
          </div>
          <div>
            <antd.Button
              type="primary"
              loading={myPwBusy}
              onClick={() => void doChangeMyPassword()}
            >
              {tr("修改我的密码")}
            </antd.Button>
          </div>
        </div>
      ) : null}
      {/* 旧多地址/凭据配置收进「高级 / 兼容配置」——默认收起。
 老用户仍可在这里维护旧字段（含 Controller token、Higress Console、
 SGLang、地址模式、Matrix 手工登录）；字段与保存逻辑完全保留。 */}
      <antd.Collapse
        style={{ gridColumn: "1 / -1" }}
        items={[
          {
            key: "legacy",
            label: tr(
              singleEntryMode
                ? "高级 / 兼容配置（旧多地址、Controller token、SGLang、Matrix 手工登录）"
                : "高级 / 兼容配置（旧多地址、Controller token、Higress Console、SGLang、Matrix 手工登录）",
            ),
            children: (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(480px, 100%), 1fr))",
                  alignItems: "start",
                  gap: 24,
                }}
              >

      <div style={{ ...cardBox, display: "grid", gap: 16 }}>
        <div style={{ fontWeight: 700 }}>{tr("访问地址")}</div>
        {singleEntryMode ? (
          <div
            style={{
              fontSize: 12,
              color: t.textSecondary,
              background: t.hoverBg,
              borderRadius: 6,
              padding: "6px 10px",
              lineHeight: 1.6,
            }}
          >
            {tr("统一入口已启用：下面的旧多地址（Matrix/Controller/Higress）与旧凭据（Controller token、Higress Console）已忽略；登录与网关管理统一用入口 + 一个 Matrix 账号。清空入口地址保存后可回退旧多地址模式。")}
          </div>
        ) : null}
        {/* 凭据记忆状态总览——每个系统凭据是否已保存
 一眼可见（每个账号密码的认证都要分开的可视化）。 */}
        {config ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: 6,
              fontSize: 12,
              padding: 8,
              borderRadius: 6,
              background: "rgba(128,128,128,0.06)",
            }}
          >
            {([
              [
                tr("Matrix 登录"),
                Boolean((config.matrix as { user_id?: string } | undefined)?.user_id),
              ],
              [
                tr("Controller token"),
                Boolean(config.controllerTokenSource && config.controllerTokenSource !== "invalid"),
              ],
              [
                tr("Controller 地址凭据"),
                (config.controller_urls || []).some((e) => typeof e === "object" && e !== null && (e as { auth?: unknown }).auth),
              ],
              [
                tr("Higress 账号（Console 会话）"),
                Boolean(config.admin_username) && Boolean(config.console_session),
              ],
              [
                tr("Higress 地址凭据"),
                (config.gateway_admin_urls || []).some((e) => typeof e === "object" && e !== null && (e as { auth?: unknown }).auth),
              ],
              [
                tr("SGLang 地址凭据（通常不需要）"),
                ((config.sglang as { urls?: AddressEntry[] } | undefined)?.urls || []).some((e) => typeof e === "object" && e !== null && (e as { auth?: unknown }).auth),
              ],
            ] as [string, boolean][])
              .filter(
                ([label]) =>
                  !singleEntryMode ||
                  (!label.includes("Higress") &&
                    !/Controller token|Controller 地址凭据/.test(label)),
              )
              .map(([label, on]) => (
              <span
                key={label}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
                // // 悬停说明——SGLang 是本地推理服务，自身无认证；只有访问
                // 地址后面套了网关 Basic 门才需要，默认留空。
                title={label.includes("SGLang")
                  ? tr("SGLang 通常不需要凭据（本地推理服务自身无认证）——仅当访问地址经公网网关 Basic 门时填写，默认留空。")
                  : undefined}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: on ? "#52c41a" : "#d9d9d9",
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: on ? t.text : t.textSecondary }}>{label}</span>
              </span>
            ))}
          </div>
        ) : null}
        {/* (S1-4)：事件流连接态——「断开自动重连」从黑箱变可见。 */}
        {sseState ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              padding: "6px 10px",
              borderRadius: 6,
              background: sseState.status === "connected" ? "#f6ffed" : "#fffbe6",
              border: `1px solid ${sseState.status === "connected" ? "#b7eb8f" : "#ffe58f"}`,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: sseState.status === "connected" ? "#52c41a" : "#faad14",
                flexShrink: 0,
              }}
            />
            {sseState.status === "connected"
              ? tr("事件流：已连接")
              : tr("事件流：已断开——自动重连中（上次断开 {time}）", {
                  time: formatTimeOfDay(sseState.since),
                })}
          </div>
        ) : null}
        {!singleEntryMode && (
        <>
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("Matrix 地址（必填至少一个）")}
            <EffectiveBadge url={config?.effective?.matrix} label={tr("当前")} />
          </div>
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={matrixLan}
            aria-label={tr("Matrix 内网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setMatrixLan(e.target.value)
            }
            style={{ marginBottom: 8 }}
          />
          <AddrAuthEditor
            value={addrAuth["matrix:0"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("matrix:0", v)}
          />
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={matrixWan}
            aria-label={tr("Matrix 外网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setMatrixWan(e.target.value)
            }
          />
          <AddrAuthEditor
            value={addrAuth["matrix:1"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("matrix:1", v)}
          />
        </div>
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("Controller 地址（L1 管理 / Worker / Team 状态依赖；不填仅房间侧功能）")}
            <EffectiveBadge url={config?.effective?.controller} label={tr("当前")} />
          </div>
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={controllerLan}
            aria-label={tr("Controller 内网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setControllerLan(e.target.value)
            }
            style={{ marginBottom: 8 }}
          />
          <AddrAuthEditor
            value={addrAuth["controller:0"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("controller:0", v)}
          />
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={controllerWan}
            aria-label={tr("Controller 外网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setControllerWan(e.target.value)
            }
          />
          <AddrAuthEditor
            value={addrAuth["controller:1"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("controller:1", v)}
          />
        </div>
        </>
        )}

        {/* Dashboard 地址——Worker 详情「打开 Tracing」跳转目标。
 Tracing 是 Dashboard 的能力，插件只跳转（不复制页面）；
 未配置时按钮隐藏。 */}
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("Dashboard 地址（可选；Worker 详情「打开 Tracing」跳转目标）")}
          </div>
          <antd.Input
            placeholder="http://localhost:13000"
            value={dashboardUrl}
            aria-label={tr("Dashboard 地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setDashboardUrl(e.target.value)
            }
          />
          <div style={{ marginTop: 4, fontSize: 11, color: t.textSecondary }}>
            {tr("Tracing 是 Dashboard 的能力，插件只做跳转；未配置 Dashboard 地址时「打开 Tracing」按钮隐藏。")}
          </div>
        </div>

 {/* Higress 地址并入地址配置区（与
 Matrix/Controller/SGLang 同处），内网/外网按序降级、受地址模式
 固定档控制。
 Higress=模型管理面=L1 专属 → L2 模式
 隐藏（如果是 L2 登录，该隐藏的就隐藏）。 */}
        {ctlMode === "token" && !singleEntryMode && (
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("Higress Console 地址（模型管理面；内网/外网按序降级）")}
            <EffectiveBadge url={config?.effective?.gateway} label={tr("当前")} />
          </div>
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={gatewayAdminUrl}
            aria-label={tr("Higress 内网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setGatewayAdminUrl(e.target.value)
            }
            style={{ marginBottom: 8 }}
          />
          {/* Higress 内网地址覆盖凭据（四族同构；
 公网入口挂 Basic/key 门时用）。 */}
          <AddrAuthEditor
            value={addrAuth["gateway:0"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("gateway:0", v)}
          />
          <antd.Input
            placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
            value={gatewayWan}
            aria-label={tr("Higress 外网地址")}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setGatewayWan(e.target.value)
            }
            style={{ marginBottom: 8 }}
          />
          <AddrAuthEditor
            value={addrAuth["gateway:1"] || EMPTY_ADDR_AUTH}
            onChange={(v) => setAddrAuthFor("gateway:1", v)}
          />
        </div>
        )}

        {/* 地址手动固定档——固定档请求只用固定地址、失败
 诚实报错不静默 failover；探测循环照跑（显示层不受影响）。 */}
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("地址模式（内网/外网切换策略）")}
          </div>
          {/* 15.36 D：label 精简（完整说明进右侧 ? tooltip） */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <antd.Select
              value={addressMode}
              aria-label={tr("地址模式（内网/外网切换策略）")}
              disabled={config === null}
              onChange={(v: "auto" | "lan" | "wan") => changeAddressMode(v)}
              style={{ flex: 1, minWidth: 0 }}
              options={[
                { value: "auto", label: tr("自动") },
                { value: "lan", label: tr("固定内网") },
                { value: "wan", label: tr("固定外网") },
              ]}
            />
            <HelpDot title={tr(ADDR_MODE_HELP[addressMode])} />
          </div>
          <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
            {tr("切换即自动保存并生效。固定档下后台探测照跑（连通性测试仍可见另一条路径状态），但请求不再自动切换；失败会明确报错。")}
          </div>
        </div>

        {/* 控制台特效三档（light 默认；取代
 旧 console_calm 开关）。light=动画保留+模糊半径封顶（观感保留、
 成本降一个量级）；off=最省电（动画与模糊全停）；full=上游原样。 */}
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("控制台特效质量")}
          </div>
          {/* 15.36 D：label 精简（完整说明进右侧 ? tooltip） */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <antd.Select
              value={fxMode}
              aria-label={tr("控制台特效质量")}
              onChange={(v: "light" | "off" | "full") => {
                setFxMode(v);
                document.documentElement.dataset.wbFx = v;
                // config 未就绪时禁止落盘（与地址模式同源）。
                if (config === null) {
                  message.warning(tr("配置尚未加载完成，暂不能保存"));
                  return;
                }
                // 与地址模式同款：变更即落盘（轻量 PUT，带修订号——
                // 14.30 无 rev 409 门控，同地址模式路径）。
                void (async () => {
                  try {
                    await requestJson("/agentteams-proxy/config", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        config: { console_effects: v },
                        config_rev: config.config_rev,
                      }),
                    });
                    message.success(tr("特效档已保存并即时生效"));
                    onConfigChange();
                  } catch {
                    message.error(tr("特效档保存失败，请重试"));
                  }
                })();
              }}
              style={{ flex: 1, minWidth: 0 }}
              options={[
                { value: "light", label: tr("轻量") },
                { value: "off", label: tr("关闭特效") },
                { value: "full", label: tr("完整特效") },
              ]}
            />
            <HelpDot title={tr(FX_MODE_HELP[fxMode])} />
          </div>
        </div>

        {/* 连通性测试——逐地址测延迟，外/内网识别可视化。
 测表单当前值（可未保存）；保存成功后自动跑一次。 */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <antd.Button
              size="small"
              loading={testing}
              onClick={() =>
                void runConnTest(
                  buildAddrEntries("matrix"),
                  buildAddrEntries("controller"),
                  sglangEnabled ? buildAddrEntries("sglang") : [],
                  // Higress 双地址（内网框非空才测）。
                  gatewayAdminUrl.trim() || gatewayWan.trim()
                    ? buildAddrEntries("gateway")
                    : [],
                  // 手动测试：自动识别的协议回显到地址框。
                  true,
                )
              }
            >
              <SearchIcon size={14} style={{ verticalAlign: "-2px" }} /> {tr("连通性测试")}
            </antd.Button>
            <span style={{ fontSize: 12, color: "#888" }}>
              {tr("逐个地址测延迟（失败重试一次），识别外网/内网，测完自动切到最快；后台按状态自适应重测（稳定时低频、单地址不探测）")}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "#888", marginBottom: 8 }}>
            {tr("未写协议时 https 优先（探测失败回退 http），显式 http:// 不升级")}
          </div>
          {connTest ? (
            <div style={{ display: "grid", gap: 6, fontSize: 12 }}>
              {connTest.matrix.map((r) => (
                <ConnRow
                  key={`m-${r.url}`}
                  row={r}
                  tag="Matrix"
                  // 固定档——固定地址即使另一条更快也显示生效。
                  active={
                    connTest.effective.matrix === r.url ||
                    connTest.pinned?.matrix === r.url
                  }
                  pinned={connTest.pinned?.matrix === r.url}
                />
              ))}
              {connTest.controller.map((r) => (
                <ConnRow
                  key={`c-${r.url}`}
                  row={r}
                  tag="Controller"
                  active={
                    connTest.effective.controller === r.url ||
                    connTest.pinned?.controller === r.url
                  }
                  pinned={connTest.pinned?.controller === r.url}
                />
              ))}
              {connTest.sglang
                ? connTest.sglang.map((r) => (
                    <ConnRow
                      key={`s-${r.url}`}
                      row={r}
                      tag="SGLang"
                      active={false}
                      pinned={connTest.pinned?.sglang === r.url}
                    />
                  ))
                : null}
              {/* Higress 探测行（诊断面；含会话三态）。 */}
              {connTest.gateway?.length
                ? connTest.gateway.map((r) => (
                    <ConnRow
                      key={`g-${r.url}`}
                      row={r}
                      tag="Higress"
                      active={false}
                      pinned={connTest.pinned?.gateway === r.url}
                      showDetail
                    />
                  ))
                : null}
            </div>
          ) : null}
          {/* 测完自动切换要可见——横幅说清切没切、切到哪 */}
          {connTest ? (
            <div
              style={{
                marginTop: 8,
                fontSize: 12,
                padding: "6px 10px",
                borderRadius: 6,
                background: connTest.applied
                  ? connTest.switched?.matrix || connTest.switched?.controller
                    ? "color-mix(in srgb, var(--app-accent, #FF7F16) 8%, transparent)"
                    : "rgba(82,196,26,0.08)"
                  : "rgba(128,128,128,0.08)",
              }}
            >
              {connTest.applied ? (
                connTest.switched?.matrix || connTest.switched?.controller ? (
                  <>
                    <RefreshIcon size={13} style={{ verticalAlign: "-2px" }} /> {tr("已自动切换到最快可达")}：
                    {[
                      connTest.switched?.matrix
                        ? `Matrix → ${connTest.effective.matrix}`
                        : null,
                      connTest.switched?.controller
                        ? `Controller → ${connTest.effective.controller}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join("；")}
                  </>
                ) : (
                  <>
                    <CheckIcon size={13} style={{ color: "#52c41a", verticalAlign: "-2px" }} /> {tr("当前生效地址已是最快，无变化")}
                  </>
                )
              ) : (
                <>
                  {tr("测的是未保存的地址——保存后自动按延迟切换生效")}
                </>
              )}
            </div>
          ) : null}
        </div>

      </div>

      {/* 「认证」卡片（Controller 认证 + 启动偏好）。 */}
      <div style={{ ...cardBox, display: "grid", gap: 16 }}>
        <div style={{ fontWeight: 700 }}>{tr("认证与登录")}</div>
        {singleEntryMode ? (
          <div
            style={{
              fontSize: 12,
              color: t.textSecondary,
              background: t.hoverBg,
              borderRadius: 6,
              padding: "6px 10px",
              lineHeight: 1.6,
            }}
          >
            {tr("统一入口模式：登录 = 入口 + 一个 Matrix 账号/密码（上方「保存并验证入口」）。旧 Controller token、Higress Console 账号与地址已忽略。")}
          </div>
        ) : null}
        {!singleEntryMode && (
        <>
        {/* 当前 Controller 能力（双认证的唯一口径）——新 Controller
 （#1573+）由 /api/v1/me 判定 Matrix 身份等级；旧 1.2.6 无该接口，
 管理面仍需管理员 token。 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 12.5,
            padding: "8px 10px",
            borderRadius: 8,
            background: t.hoverBg,
            color: authBad
              ? (t.mode === "dark" ? "#ff7875" : "#cf1322")
              : authGood
                ? (t.mode === "dark" ? "#95de64" : "#389e0d")
                : t.textSecondary,
          }}
        >
          {authBad ? (
            <WarnIcon size={14} />
          ) : authGood ? (
            <CheckIcon size={14} />
          ) : (
            <RefreshIcon size={14} />
          )}
          <span style={{ flex: 1, minWidth: 0 }}>{authLabel}</span>
          <antd.Button size="small" onClick={() => void refreshControllerAuth()}>
            {tr("重新检测")}
          </antd.Button>
        </div>
        {/* Controller 认证双模式——Matrix 登录由能力接口自动识别权限；
 旧版 Controller 才需要粘贴管理员 token（备用）。 */}
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("Controller 认证（可选）")}
          </div>
          {/* 竖屏（376 点名）：Segmented 两长标签横排超宽 → 窄屏改
      Radio 纵向（业界移动端 segmented 溢出标准解法=单选纵列）。 */}
          {narrow ? (
            <antd.Radio.Group
              style={{ display: "grid", gap: 6, marginBottom: 8 }}
              aria-label={tr("Controller 认证（可选）")}
              value={ctlMode}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => {
                const m = e.target.value as "matrix" | "token";
                setCtlMode(m);
                if (m === "matrix" && controllerToken) setControllerToken("");
              }}
            >
              <antd.Radio value="matrix">{tr("Matrix 登录（能力自动识别）")}</antd.Radio>
              <antd.Radio value="token">{tr("旧版 Controller / 备用管理员 token")}</antd.Radio>
            </antd.Radio.Group>
          ) : (
            <antd.Segmented
              size="small"
              style={{ marginBottom: 8 }}
              aria-label={tr("Controller 认证（可选）")}
              value={ctlMode}
              onChange={(v: string | number) => {
                const m = v as "matrix" | "token";
                setCtlMode(m);
                if (m === "matrix" && controllerToken) setControllerToken("");
              }}
              options={[
                { label: tr("Matrix 登录（能力自动识别）"), value: "matrix" },
                { label: tr("旧版 Controller / 备用管理员 token"), value: "token" },
              ]}
            />
          )}
          {/* （14.17 「Matrix 登录和认证/登录卡片
 是不是重复或者冲突」）：一行点破两者关系——Matrix 登录是
 AgentTeams 消息系统的账号（=上方 Matrix 地址区同一账号），
 与 QwenPaw 页面自身的登录无关。 */}
          <div style={{ fontSize: 11.5, color: "#888", marginBottom: 10, lineHeight: 1.6 }}>
            {tr("「Matrix 登录」= AgentTeams 消息系统账号（与上方 Matrix 地址同一账号）；权限等级由 Controller 的 /api/v1/me 自动识别，与 QwenPaw 页面自身的登录是两回事，不冲突。")}
          </div>
          {ctlMode === "token" ? (
            /* 旧版 1.2.6 兼容：管理员 token 输入归入折叠区（默认收起）——
  单 matrix 形态默认零 token 输入，L2 会话恒用自己的 Matrix token
  （preferred_controller_token 身份化），此 token 只供 L1/legacy 会话。 */
            <antd.Collapse
              size="small"
              defaultActiveKey={[]}
              items={[
                {
                  key: "legacy126",
                  label: tr("旧版 Controller 1.2.6 兼容——管理员 token（粘贴 / env 注入）"),
                  children: (
            <div style={{ display: "grid", gap: 14 }}>
              {/* （14.17 「Higress 的认证和 controller
 token 认证应该分开吧」）：两块凭据拆成视觉上独立的两块——
 各带系统归属行，不再是「一套认证里的两个字段」。 */}
              <div style={{ display: "grid", gap: 6, padding: "8px 10px", background: t.hoverBg, borderRadius: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  {tr("旧版 Controller / 备用管理员 token（CRD/全量视图/日志）")}
                </div>
                <div style={{ fontSize: 11.5, color: "#888", lineHeight: 1.6 }}>
                  {tr("新 Controller（#1573+）的 L1 Matrix 账号登录后已可直接管理，无需此 token；旧版 Controller 1.2.6 没有 /api/v1/me，管理面仍需在这里粘贴管理员 token（也可部署期注入 env）。")}
                </div>
                {/* （「controller token 的文件路径可以
 删掉了，留个命令就行」）：文件路径字段删除，留获取命令。 */}
                <div style={{ fontSize: 11, color: "#888", lineHeight: 1.6 }}>
                  {tr("获取命令（在 Controller 宿主机执行，复制输出粘贴到下方）：")}
                  <code
                    style={{
                      display: "block",
                      padding: "3px 6px",
                      background: t.mode === "dark" ? "rgba(255,255,255,0.08)" : "#f5f5f5",
                      borderRadius: 4,
                      fontSize: 11,
                      userSelect: "all",
                    }}
                  >
                    docker exec agentteams-controller cat /var/run/agentteams/cli-token
                  </code>
                  {tr("非 docker 部署：部署期给 QwenPaw 进程注入环境变量 AGENTTEAMS_CONTROLLER_TOKEN（注入值优先于粘贴值需重贴才覆盖）。")}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <antd.Input.Password
                    placeholder={tr("粘贴 token 内容（见上方获取命令；部署期注入 env 时留空即可）")}
                    aria-label={tr("管理员 token")}
                    value={controllerToken}
                    onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                      setControllerToken(e.target.value)
                    }
                    style={{ flex: 1 }}
                  />
                  <antd.Button
                    size="small"
                    loading={verifying}
                    /* env 可用时留空也可验证（后端按 粘贴>env 解析）。 */
                    disabled={
                      !controllerToken.trim() &&
                      config?.controllerTokenSource !== "env"
                    }
                    onClick={() =>
                      void runVerify({
                        controller_token: controllerToken.trim() || undefined,
                      })
                    }
                  >
                    {tr("验证")}
                  </antd.Button>
                </div>
                {/* token 来源状态提示（值永不离开连接器进程，只见来源标记）。 */}
                {config?.controllerTokenSource === "env" ? (
                  <div style={{ fontSize: 12, color: "#389e0d" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CheckIcon size={13} /> {tr("当前使用 QwenPaw 宿主环境变量 AGENTTEAMS_CONTROLLER_TOKEN（手动粘贴的值优先。）")}</span>
                  </div>
                ) : config?.controllerTokenSource === "invalid" ? (
                  <div style={{ fontSize: 12, color: "#cf1322" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><WarnIcon size={13} /> {tr("token 内容含非法字符（复制时混入不可见字符）——重新复制纯 ASCII 内容，或改用 env 注入。")}</span>
                  </div>
                ) : null}
              </div>
              {/* ② Higress Console 认证已移至下方独立段（10/17 用户：两套认证是两回事）。 */}
              {verifyRes && !verifyRes.ok && verifySource === "controller" ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "#cf1322",
                    background: "rgba(245,34,45,0.08)",
                    padding: "6px 10px",
                    borderRadius: 6,
                  }}
                >
                  {tr("验证失败：{err}", {
                    err: verifyRes.error ? tr(verifyRes.error) : "",
                  })}
                </div>
              ) : null}
            </div>
                  ),
                },
              ]}
            />
          ) : (
            <div
              style={{
                fontSize: 12,
                color: "#888",
                marginBottom: 6,
                background: t.toolBg,
                padding: "6px 10px",
                borderRadius: 6,
              }}
            >
              {tr("使用当前登录的 Matrix 账号，无需 token。新 Controller（#1573+）会自动识别权限等级：L1 直接可管理，L2/L3 只读；旧版 Controller 1.2.6 没有该能力接口，管理面请切到「旧版 Controller / 备用管理员 token」粘贴 token。")}
            </div>
          )}
          {/* ② Higress Console 认证——旧版 Controller 回退专用；统一入口
     模式（登录=入口+Matrix 账号）下不显示、不要求（网关管理走
     Controller /api/v1/gateway，同一 Matrix L1 账号）。 */}
          {!singleEntryMode && (
          <div style={{ display: "grid", gap: 10, marginTop: 14, padding: "10px 12px", border: "1px solid rgba(128,128,128,0.18)", borderRadius: 8 }}>
              <div style={{ display: "grid", gap: 6, padding: "8px 10px", background: t.hoverBg, borderRadius: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  {tr("② Higress Console 认证（模型面：alias/提供商/路由）——独立认证系统，与 ① Controller 认证互不相关")}
                </div>
                <div style={{ fontSize: 11.5, color: "#888", lineHeight: 1.6 }}>
                  {tr("Higress Console 自己的账号体系（admin 账号+密码），与 Controller 认证互不相关、可各自独立配置。即使某部署中两者恰好同值，它们仍是两个不同系统的凭证——不可互相替代。")}
                </div>
                <antd.Input
                  placeholder={tr("admin 账号（如 admin）")}
                  aria-label={tr("Higress 管理员账号")}
                  value={adminUsername}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setAdminUsername(e.target.value)
                  }
                />
                <antd.Input.Password
                  placeholder={tr(
                    config?.admin_password
                      ? "admin 密码（已保存 · 留空保持不变）"
                      : "admin 密码",
                  )}
                  aria-label={tr("Higress 管理员密码")}
                  value={adminPassword}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setAdminPassword(e.target.value)
                  }
                />
                <div style={{ fontSize: 11, color: "#999", lineHeight: 1.5 }}>
                  {tr("密码安全起见永不回显——框空白不代表没记住；留空保存=沿用已存密码。")}
                </div>
                <div>
                  <antd.Button
                    size="small"
                    loading={verifying}
                    disabled={
                      !adminUsername.trim() && !adminPassword.trim()
                    }
                    onClick={() =>
                      void runVerify({
                        admin_username: adminUsername.trim(),
                        admin_password: adminPassword.trim() || undefined,
                        // 双地址（内/外网；空框过滤）。
                        gateway_admin_urls: [
                          gatewayAdminUrl.trim(),
                          gatewayWan.trim(),
                        ].filter(Boolean),
                      })
                    }
                  >
                    {tr("验证")}
                  </antd.Button>
                  <span style={{ fontSize: 11.5, color: "#888", marginLeft: 8 }}>
                    {tr("验证通过后自动保存（仅建立 Higress Console 会话；与 Controller token 无关，两者可同时配置）")}
                  </span>
                </div>
              </div>
              {verifyRes && !verifyRes.ok && verifySource === "higress" ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "#cf1322",
                    background: "rgba(245,34,45,0.08)",
                    padding: "6px 10px",
                    borderRadius: 6,
                  }}
                >
                  {tr("验证失败：{err}", {
                    err: verifyRes.error ? tr(verifyRes.error) : "",
                  })}
                </div>
              ) : null}
              {/* 验证成功常驻回报——alias 层自检
 （实报「还是看不见」= 静默平铺无锚点；验证即诊断，
 0 alias 时直接列出路由数与原因方向，不用再猜）。 */}
              {verifyRes && verifyRes.ok && verifyRes.gateway_routes !== undefined ? (
                <div
                  style={{
                    fontSize: 12,
                    color:
                      verifyRes.gateway_aliases && verifyRes.gateway_aliases.length > 0
                        ? (t.mode === "dark" ? "#95de64" : "#389e0d")
                        : (t.mode === "dark" ? "#faad14" : "#d46b08"),
                    background:
                      verifyRes.gateway_aliases && verifyRes.gateway_aliases.length > 0
                        ? "rgba(82,196,26,0.08)"
                        : "rgba(250,173,20,0.1)",
                    padding: "6px 10px",
                    borderRadius: 6,
                    display: "grid",
                    gap: 4,
                  }}
                >
                  {verifyRes.gateway_aliases && verifyRes.gateway_aliases.length > 0 ? (
                    <span>
                      {tr("Higress alias 自检：{n} 条路由 / {m} 个可解析 alias（模型下拉可见）", {
                        n: String(verifyRes.gateway_routes),
                        m: String(verifyRes.gateway_aliases.length),
                      })}
                      <span style={{ color: "#888" }}>
                        {" — " + verifyRes.gateway_aliases.join("、")}
                      </span>
                    </span>
                  ) : (
                    <span>
                      {tr("Higress alias 自检：{n} 条路由 / 0 个可解析 alias——精确匹配（EXACT/EQUAL）且 provider 存在的路由才会进模型下拉；若路由已配仍为 0，检查模型匹配规则是否为「精确匹配」", {
                        n: String(verifyRes.gateway_routes),
                      })}
                    </span>
                  )}
                </div>
              ) : null}
              {/* （L1 路径 A 成功后明示「还需 Controller
 token」）——路径 A（账号+密码）只建立 Higress Console 会话
 （模型下拉 alias 面）；Worker 运行配置 L1 字段 / CRD 管理
 需要 Controller 管理员 token（另一套凭证，无签发端点）。
 密码验证通过且 token 未配 → 常驻指引（取法命令 + 回贴入口）。 */}
              {verifyRes &&
              verifyRes.ok &&
              verifyRes.mode === "password" &&
              !controllerAuth?.admin &&
              !(
                config?.controller_token ||
                config?.controllerTokenSource === "env"
              ) ? (
                <div
                  style={{
                    fontSize: 12,
                    color: t.mode === "dark" ? "#faad14" : "#d46b08",
                    background: t.mode === "dark" ? "rgba(250,173,20,0.14)" : "rgba(250,173,20,0.1)",
                    padding: "6px 10px",
                    borderRadius: 6,
                    display: "grid",
                    gap: 4,
                    marginTop: 6,
                  }}
                >
                  <span>
                    {tr("L1 账号/密码验证通过 = 已持有网关 Console 会话（模型下拉的 alias 可用）。但 Worker 运行配置的 L1 字段（并发限流/上下文管理/shell 组等）与团队/人员管理还需要 Controller 管理员 token——另一套凭证，密码不替代 token。")}
                  </span>
                  <span>
                    {tr("获取（在部署宿主机执行后复制，切到上方「旧版 Controller / 备用管理员 token」模式粘进 token 字段）：")}
                    <code
                      style={{
                        background: t.toolBg,
                        borderRadius: 4,
                        padding: "1px 5px",
                        fontSize: 11.5,
                        overflowWrap: "anywhere",
                      }}
                    >
                      docker exec agentteams-controller cat /var/run/agentteams/cli-token
                    </code>
                  </span>
                </div>
              ) : null}
          </div>
          )}
          <div style={{ fontSize: 12, color: "#888", marginTop: 6 }}>
            {singleEntryMode
              ? tr("统一入口模式：登录只需「入口地址 + 一个 Matrix 账号/密码」——入口登录后 Controller 管理面（/api/v1/me）与网关/模型管理（/api/v1/gateway）都直接用这个 Matrix 账号（L1 可管理，L2/L3 只读），无需再填 Higress Console 地址/账号密码。Controller token 仅为旧版 Controller（无 /me 或 /api/v1/gateway）回退保留。")
              : tr("Matrix 登录后按 Controller 能力自动分流：L1 直接管理（CRD/全量视图/日志/网关管理 API），L2/L3 只读本团队数据；旧版 Controller 1.2.6 的管理面仍需「旧版 Controller / 备用管理员 token」。Higress Console 账号+密码是另一套独立凭据（模型下拉 alias 层），与 Controller 认证互不替代、可同时配置。")}
          </div>
        </div>
        </>
        )}
        <StartupPrefRow />
        {/* Matrix 登录（并入认证卡）——账号密码登录；当前身份显示在区块标题上。 */}
        {!singleEntryMode && (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontWeight: 600 }}>
            {tr("Matrix 登录")}
            {config?.matrix?.user_id ? (
              <span style={{ fontWeight: 400, color: "#888", marginLeft: 8 }}>
                {tr("当前身份：")} {config.matrix.user_id}
              </span>
            ) : null}
          </div>
          <antd.Input
            placeholder={tr("Matrix 账号（不含 @ 和域名）")}
            aria-label={tr("Matrix 账号（不含 @ 和域名）")}
            value={loginUser}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setLoginUser(e.target.value)
            }
          />
          <antd.Input.Password
            placeholder={tr("Matrix 密码")}
            aria-label={tr("Matrix 密码")}
            value={loginPassword}
            onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
              setLoginPassword(e.target.value)
            }
          />
          <div>
            <antd.Button
              type="primary"
              loading={loggingIn}
              onClick={() => void doLogin()}
            >
              {tr("登录")}
            </antd.Button>
          </div>
        </div>
        )}
      </div>

      {/* 「集群负载」独立卡片。
 部署者专属模块（L2 用户无 SGLang 集群）
 → L2 模式隐藏（该隐藏的就隐藏；切 L1 模式仍可配置，
 值已持久化不丢）。 */}
      {ctlMode === "token" && (
      <div style={{ gridColumn: "1 / -1", ...cardBox, display: "grid", gap: 12 }}>
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            {tr("集群负载（可选模块）")}
            <span style={{ fontWeight: 400, color: t.textSecondary, marginLeft: 8, fontSize: 12 }}>
              {tr("L1 专属——只有部署了本地 SGLang 推理集群才需要开启")}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 8,
            }}
          >
            <antd.Switch
              checked={sglangEnabled}
              aria-label={tr("集群负载（可选模块）")}
              onChange={setSglangEnabled}
              checkedChildren={tr("开启")}
              unCheckedChildren={tr("关闭")}
            />
          </div>
          {/* SGLang 双地址（内网/外网）——与 Matrix/Controller 同款：
 两条路径同一集群，后台自动测延迟切最快，无需手动切换。 */}
          <div style={{ display: "grid", gap: 8 }}>
            <antd.Input
              placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
              aria-label={tr("SGLang 内网地址")}
              value={sglangLan}
              disabled={!sglangEnabled}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setSglangLan(e.target.value)
              }
            />
            <AddrAuthEditor
              value={addrAuth["sglang:0"] || EMPTY_ADDR_AUTH}
              onChange={(v) => setAddrAuthFor("sglang:0", v)}
              disabled={!sglangEnabled}
            />
            <antd.Input
              placeholder={tr("192.168.1.10:6866 或 ctlr.example.com:7113（host:port，自动识别 https / http）")}
              aria-label={tr("SGLang 外网地址")}
              value={sglangWan}
              disabled={!sglangEnabled}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                setSglangWan(e.target.value)
              }
            />
            <AddrAuthEditor
              value={addrAuth["sglang:1"] || EMPTY_ADDR_AUTH}
              onChange={(v) => setAddrAuthFor("sglang:1", v)}
              disabled={!sglangEnabled}
            />
          </div>
          <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
            {tr("开启后首页/运维页显示各 DP rank 的排队/运行/显存负载（SGLang /v1/loads）。内网/外网是同一集群的两条访问路径，插件自动探测最快可达的一条。没有本地部署模型的用户保持关闭——零痕迹。")}
          </div>
        </div>
      </div>
      )}

              </div>
            ),
          },
        ]}
      />

      <div style={{ gridColumn: "1 / -1" }}>
        <antd.Button
          type="primary"
          loading={saving}
          // config 未就绪时禁用保存——默认态保存
 // 会用 UI 空值覆盖已保存的地址/模式（「没有记忆」事故放大点）。
          disabled={config === null}
          onClick={() => void save()}
        >
          {tr(
            config?.config_health?.state === "defaults-fallback"
              ? "保存（将用当前表单值重建配置文件）"
              : "保存配置",
          )}
        </antd.Button>
        {/* （「没有记忆」类症状必须可自证）：持久化自检行——
            上次落盘时间（config 文件 mtime）+ 目录可写性。写失败 PUT
            本就 500 显性报，此处补"落没落盘"锚点。 */}
        {config && (
          <span
            style={{ gridColumn: "1 / -1",
              fontSize: 12,
              alignSelf: "center",
              color: config.configWritable ? "#888" : (t.mode === "dark" ? "#faad14" : "#d48806"),
            }}
            title={config.configPath || undefined}
          >
            {config.configWritable
              ? config.configSavedAt
                ? tr("上次落盘 {time}").replace("{time}", formatTimeOfDay(config.configSavedAt * 1000))
                : tr("尚未落盘")
              : tr("⚠ 配置目录不可写——保存可能不落盘")}
          </span>
        )}
        {/* 凭据存在态自证（credential_state）：只显形「只存了用户名」
            的可操作缺口（saved=正常、none=裸 URL 本就无凭据，都不吵）。
            「basic 密码好像要重新填」→ 一眼判断是真缺（要填）还是
            已存留空即可（不用填）。 */}
        {(() => {
          const cs = config?.credential_state;
          if (!cs) return null;
          const parts: string[] = [];
          // 只显形「只存了用户名」的可操作缺口（saved=正常、none=裸 URL
          // 本就无凭据，都不吵）。admin_password 无 username-only 态
          // （用户名是独立字段恒在），不参与此告警。
          const scan = (label: string, states?: string[]) => {
            (states || []).forEach((s, i) => {
              if (s === "username-only")
                parts.push(
                  tr(
                    "凭据缺口：{label} 第 {n} 条只存了用户名（密码缺失，需补全）",
                  )
                    .replace("{label}", label)
                    .replace("{n}", String(i + 1)),
                );
            });
          };
          scan(tr("Matrix"), cs.matrix_homeservers);
          scan(tr("Controller"), cs.controller_urls);
          scan(tr("网关管理"), cs.gateway_admin_urls);
          if (!parts.length) return null;
          return (
            <span style={{ gridColumn: "1 / -1", fontSize: 12, alignSelf: "center", color: t.mode === "dark" ? "#faad14" : "#d48806" }}>
              ⚠ {parts.join("；")}
            </span>
          );
        })()}
      </div>

      {/* 「配置迁移与诊断」卡片。 */}

 {/* 「备份与恢复」卡片——含凭据完整
 配置（用户自己还原用；与上方脱敏导出/导入=交管理员排查 区分）。 */}
      <div style={{ gridColumn: "1 / -1", ...cardBox, display: "grid", gap: 12 }}>
        <div style={{ fontWeight: 700 }}>{tr("备份与恢复")}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <antd.Button
            icon={<DownloadIcon />}
            onClick={() => void exportFull()}
          >
            {tr("导出配置（含凭据）")}
          </antd.Button>
          <antd.Button
            icon={<UploadIcon />}
            onClick={() => setImportOpen(true)}
          >
            {tr("导入配置（含凭据）")}
          </antd.Button>
        </div>
        <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
          {tr("导出时设置本次密码（至少 8 位）——文件为 AES-256-GCM 密文信封（密码不落盘）；导入同一文件时输入该密码即可还原。导入前会先自动备份当前配置。")}
        </div>
      </div>

      {/* 导出（含凭据）——先设本次密码，再生成 v4 自包含密文信封。 */}
      <antd.Modal
        title={tr("导出配置（含凭据）")}
        open={exportOpen}
        onCancel={() => setExportOpen(false)}
        width={720}
        footer={
          exportText
            ? [
                <antd.Button
                  key="copy"
                  type="primary"
                  icon={<CopyIcon />}
                  onClick={() => copySettingText(exportText)}
                >
                  {tr("复制")}
                </antd.Button>,
                <antd.Button key="close" onClick={() => setExportOpen(false)}>
                  {tr("关闭")}
                </antd.Button>,
              ]
            : [
                <antd.Button key="cancel" onClick={() => setExportOpen(false)}>
                  {tr("取消")}
                </antd.Button>,
                <antd.Button
                  key="ok"
                  type="primary"
                  loading={exportBusy}
                  onClick={() => void doExportWithPw()}
                >
                  {tr("导出")}
                </antd.Button>,
              ]
        }
      >
        {exportText ? (
          <>
            <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 8 }}>
              {tr("以下为加密后的配置（AES-256-GCM）；导入时需要输入本次设置的密码。请只保存到可信位置。")}
            </div>
            <antd.Input.TextArea
              value={exportText}
              readOnly
              aria-label={tr("导出配置（含凭据）")}
              autoSize={{ minRows: 10, maxRows: 24 }}
              style={{ fontFamily: "monospace", fontSize: 12 }}
            />
          </>
        ) : (
          <>
            <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 8 }}>
              {tr("为本次导出设置一个密码（至少 8 位）。导出文件是 AES-256-GCM 加密的密文信封；密码不落盘，导入时必须输入同一密码。")}
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              <antd.Input.Password
                value={exportPw}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                  setExportPw(e.target.value)
                }
                onPressEnter={() => void doExportWithPw()}
                aria-label={tr("本次导出密码（至少 8 位）")}
                placeholder={tr("本次导出密码（至少 8 位）")}
                autoFocus
              />
              <antd.Input.Password
                value={exportPwConfirm}
                onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                  setExportPwConfirm(e.target.value)
                }
                onPressEnter={() => void doExportWithPw()}
                aria-label={tr("再次输入本次导出密码")}
                placeholder={tr("再次输入本次导出密码")}
              />
            </div>
          </>
        )}
      </antd.Modal>
      <antd.Modal
        title={tr("导入配置（含凭据）")}
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        onOk={() => void doImportFull()}
        confirmLoading={importing}
        okText={tr("导入")}
        cancelText={tr("取消")}
        width={720}
      >
        <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 8 }}>
          {tr("粘贴「导出配置（含凭据）」得到的 v4 密文信封 JSON 全文；导入时输入导出时设置的密码。导入会校验并先自动备份当前配置，再覆盖。")}
        </div>
        <antd.Input.Password
          value={importPw}
          onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
            setImportPw(e.target.value)
          }
          aria-label={tr("导出时设置的密码")}
          placeholder={tr("导出时设置的密码")}
          style={{ marginBottom: 8 }}
        />
        <antd.Input.TextArea
          value={importText}
          onChange={(e: ReactNS.ChangeEvent<HTMLTextAreaElement>) =>
            setImportText(e.target.value)
          }
          aria-label={tr("导入配置（含凭据）")}
          autoSize={{ minRows: 10, maxRows: 24 }}
          placeholder={`{\n  "v": 4,\n  "alg": "AES-256-GCM"\n}`}
          style={{ fontFamily: "monospace", fontSize: 12 }}
        />
      </antd.Modal>

      <div style={cardBox}>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>{tr("聊天页面")}</div>
      {/* 12.14：聊天分栏强制开关——宿主面板宽度判定为窄屏时的豁免。 */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <antd.Switch
          checked={Boolean(chatForceWide)}
          aria-label={tr("聊天页面强制左右分栏")}
          onChange={(v: boolean) => onChatForceWideChange?.(v)}
        />
        <div>
          <div style={{ fontWeight: 600 }}>{tr("聊天页面强制左右分栏")}</div>
          <div style={{ fontSize: 12, color: "#888" }}>
            {tr("忽略宽窄判定：房间列表与聊天框始终左右分栏、各自独立滚动。窄面板下可用拖动条调宽、⟨ 可收起列表。")}
          </div>
        </div>
      </div>
      </div>

      <div style={{ ...cardBox, display: "grid", gap: 12 }}>
        <div style={{ fontWeight: 700 }}>{tr("配置迁移与诊断")}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <antd.Button
            icon={<DownloadIcon />}
            onClick={() => void exportConfig()}
          >
            {tr("导出配置（脱敏）")}
          </antd.Button>
          <antd.Button
            icon={<UploadIcon />}
            onClick={() => importInputRef.current?.click()}
          >
            {tr("导入配置")}
          </antd.Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            aria-hidden="true"
            style={{ display: "none" }}
            onChange={(e) => void importConfig(e)}
          />
          <antd.Button
            icon={<FileZipOutlined />}
            onClick={() => void exportDiagnostic()}
          >
            {tr("导出诊断包")}
          </antd.Button>
        </div>
        <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.7 }}>
          {tr("导出配置含全部地址但不含密码/token（显示为 ***）——导入不会覆盖现有凭据。诊断包 = 脱敏配置 + 自检结果，用于排查问题时交给管理员。")}
        </div>
      </div>

 {/* 模块更新（#1526 三平面）已搬进「管理 → 团队 → 千锻」弹窗的
 「模块更新」tab（2026-11-07）：设置页不再挂载。 */}

 {/* 宿主 Agent 技能管理区块移除（
 「配置页的 QwenPaw 宿主 Agent 技能不需要了」）——SkillsTab 组件
 已删（死代码零残留）；宿主技能系统本体是 QwenPaw 核心功能，
 不受影响（SkillCenter 团队技能池保留）。 */}
      </div>
    </div>
  );
}
