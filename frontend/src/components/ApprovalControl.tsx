import { WarnIcon, InfoIcon } from "./icons";
import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import {
  fetchApprovalList,
  fetchWorkerApproval,
  httpErrorDetail,
  httpErrorStatus,
  setApprovalLevel,
  setWorkerApproval,
  updateWorker,
} from "../api";
import { useT } from "../i18n";
import { isQwenpawOnlyDisabled, RuntimeNotice } from "../runtimeGuard";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const ReloadIcon = pick("ReloadOutlined");

const activateOnKey = (e: ReactNS.KeyboardEvent<HTMLElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.click();
  }
};

// #1216 审批端点「不可用」判定——
// 404 = 旧 Controller（无该端点）；
// 502 "worker returned an unparsable running config" = 上游路径缺陷
// （worker_approval.go 拨号漏 /api 前缀 → Worker SPA 回退 200 HTML →
// 解析失败；上游 fix 待合入并重建 Controller 后转正）。
// 两者都回退旧端点（docker 直读 / PUT running-config，L1-only），不
// 把裸 502 甩给用户。
function approvalUpstreamGone(e: unknown): boolean {
  const st = httpErrorStatus(e);
  if (st === 404) return true;
  if (st === 502) return /unparsable running config/i.test(httpErrorDetail(e));
  return false;
}

// ── Worker 工具执行安全（QwenPaw 原生四模式对接）────────
// QwenPaw 设置页「工具执行安全」同款四模式（ToolExecutionLevelCard）：
// 关闭 OFF / 自动 AUTO / 智能 SMART / 严格 STRICT。
// 数据源：容器 agent.json（archive 直读，与远端 KB 同通道）；
// 写入：容器内 PUT /api/workspace/running-config（GET→改→整 PUT，
// live 热加载，push_loop 同步 MinIO）。
// 抽为共享组件（Worker 管理树 + 聊天房间成员卡两处用）
// + 官方描述块整套搬 + L2 权限提示（401/403 橙色提示不报错）。
// 官方 ToolExecutionLevelCard 逐件对齐——
// ① 四模式图标整套搬（官方 lucide-react：STRICT=Ban / SMART=
// AlertTriangle / AUTO=Shield / OFF=CircleCheck，ISC，内联 SVG
// 零新依赖，THIRD-PARTY-NOTICES 已注）
// ② 卡片式选择器（官方 Radio 卡：图标+粗体标签+次级描述，选中
// 边框=模式色 2px，可点整卡）
// ③ 顶部官方 info 提示行（alertMessage 原文）
// ④ 描述表 Tag 框重叠修（固定 width:62 装不下「严格（STRICT）」
// 溢出压描述 → 自适应宽度 + nowrap）
// ⑤ 删「说明（官方）」折叠块 + 官方控制台演示截图（四档卡片
// 选择器已含官方图标+文案，说明块重复，故去掉）
// 数据面统一 #1216 主路径——读/写优先走 Controller
// 审批端点（catch-all 透传：admin token 在=L1，空=Matrix access_token
// L2 team-scoped 可读写本团队 Worker，上游已合并）；404（旧
// Controller）→ 回退旧端点（docker 直读/PUT running-config，L1-only）。
// 删「上游 L2 写路径 PR 合并后自动开放」过期文案；补 OFF capability
// 静态提示（#1273：OFF 需 approval_policy，L1 固有/L2 需显式授权）。

/** 官方 lucide 图标（ISC，路径逐字取自 lucide：Ban/AlertTriangle/
 * Shield/CircleCheck）——内联 SVG 避免引入 lucide-react 依赖。 */
function LucideIcon({
  d,
  circle,
  size = 18,
  color,
}: {
  d: string;
  circle?: boolean;
  size?: number;
  color: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      {circle ? <circle cx="12" cy="12" r="10" /> : null}
      <path d={d} />
    </svg>
  );
}

const ICON_D: Record<string, { d: string; circle?: boolean }> = {
  // lucide Ban（严格=无条件拦截）
  STRICT: { circle: true, d: "m4.9 4.9 14.2 14.2" },
  // lucide AlertTriangle（智能=中高风险需审批）
  SMART: {
    d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z M12 9v4 M12 17h.01",
  },
  // lucide Shield（自动=默认守护）
  AUTO: {
    d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
  },
  // lucide CircleCheck（关闭=全放行）
  OFF: { circle: true, d: "m9 12 2 2 4-4" },
};

const APPROVAL_LABEL: Record<string, string> = {
  OFF: "关闭",
  AUTO: "自动",
  SMART: "智能",
  STRICT: "严格",
};
// 官方 ToolExecutionLevelCard 四档文案（console/src/locales zh/en 原文）。
const APPROVAL_CARD_LABEL: Record<string, string> = {
  OFF: "关闭模式",
  AUTO: "自动模式",
  SMART: "智能模式",
  STRICT: "严格模式",
};
const APPROVAL_DESC: Record<string, string> = {
  OFF: "关闭所有工具审批，所有工具自动执行",
  AUTO: "仅被明确标记为需要审批的工具才会要求审批（默认）",
  SMART: "低风险工具自动放行，中高风险工具需要审批",
  STRICT: "所有工具调用都需要审批，最高安全级别",
};
const APPROVAL_COLOR: Record<string, string> = {
  OFF: "#52c41a",
  AUTO: "#1890ff",
  SMART: "#faad14",
  STRICT: "#ff4d4f",
};
const LEVEL_ORDER = ["STRICT", "SMART", "AUTO", "OFF"] as const;

function LevelIcon({ lv, size = 18 }: { lv: string; size?: number }) {
  const spec = ICON_D[lv];
  if (!spec) return null;
  return (
    <LucideIcon
      d={spec.d}
      circle={spec.circle}
      size={size}
      color={APPROVAL_COLOR[lv]}
    />
  );
}

/** 官方卡片式四档选择器（ToolExecutionLevelCard Radio 卡同款：
 * 图标+粗体标签+次级描述，整卡可点，选中=模式色 2px 边框）。 */
function LevelCardGrid({
  sel,
  onPick,
}: {
  sel: string;
  onPick: (lv: string) => void;
}) {
  const tr = useT();
  const t = useThemeColors(); 
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
      {LEVEL_ORDER.map((lv) => {
        const active = sel === lv;
        return (
          <div
            key={lv}
            role="button"
            tabIndex={0}
            onClick={() => onPick(lv)}
            onKeyDown={activateOnKey}
            style={{
              display: "flex",
              gap: 8,
              alignItems: "flex-start",
              padding: "7px 9px",
              borderRadius: 8,
              border: `1px solid ${
                active ? APPROVAL_COLOR[lv] : "rgba(0,0,0,0.1)"
              }`,
              borderWidth: active ? 2 : 1,
              background: active ? "rgba(0,0,0,0.015)" : "transparent",
              cursor: "pointer",
              transition: "all 0.2s",
              minWidth: 0,
            }}
          >
            <div style={{ marginTop: 2 }}>
              <LevelIcon lv={lv} size={17} />
            </div>
            <div style={{ minWidth: 0, fontSize: 11.5, lineHeight: 1.45 }}>
              <div style={{ fontWeight: 700, fontSize: 12 }}>
                {tr(APPROVAL_CARD_LABEL[lv])}
              </div>
              <div style={{ color: t.textSecondary }}>
                {tr(APPROVAL_DESC[lv])}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ApprovalControl({
  workerName,
  runtime,
  workerDetail,
}: {
  workerName: string;
  /** ：Worker runtime——非 qwenpaw 时禁用四档
   * 卡 + 说明（审批是 QwenPaw 独有面，服务端 400；提前挡住不撞 400）。 */
  runtime?: string;
  /** Worker 详情上下文（团队管理拓扑展开区）：与其他管理段（运行配置/
   * 环境变量/资源管理）同款卡片外壳 + 12px 折叠槽位——图标 x 位置逐行
   * 对齐，拓扑关系视觉严谨。房间成员卡等独立上下文不传（原样式）。 */
  workerDetail?: boolean;
}) {
  const tr = useT();
  const t = useThemeColors(); 
  const gated = isQwenpawOnlyDisabled(runtime);
  const [level, setLevel] = React.useState<string | null>(null);
  const [readError, setReadError] = React.useState("");
  const [sel, setSel] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  // #1216 端点 502 上游缺陷已观测——回退 401 时
  // 给精确提示（不是「L2 可读写」的误导文案）。
  const [upstreamBug, setUpstreamBug] = React.useState(false);

  // 权限错误判定：401/403 = 凭据无效或对该 Worker 无权限。
 // #1216 已合并（上游）：L2 可读写本团队 Worker（team-scoped）；
  // team leader 只读→PUT 403；OFF 需 approval_policy capability
  // (#1273)→PUT 403 透传。404=旧 Controller（无 #1216）→回退旧端点。
  const isPermError = /401|403|forbidden|unauthorized/i.test(readError);

  const load = React.useCallback(() => {
    setReadError("");
    const applyLevel = (lv: string) => {
      setLevel(lv);
      setSel(lv);
    };
    // #1216 主路径（L1/L2 统一，live 视图）；404=旧 Controller /
    // 502-unparsable=上游路径缺陷 → 回退旧端点（docker 直读 agent.json，
    // L1-only）。
    void fetchWorkerApproval(workerName)
      .then((d) => {
        applyLevel(String(d.approval_level || "AUTO").toUpperCase());
      })
      .catch((e) => {
        if (!approvalUpstreamGone(e)) {
          setReadError(e instanceof Error ? e.message : String(e));
          return;
        }
        setUpstreamBug((p) => p || httpErrorStatus(e) === 502);
        void fetchApprovalList(workerName)
          .then((d) => {
            const it = d.items.find((x) => x.agent === workerName);
            if (it?.approval_level) {
              applyLevel(it.approval_level);
            } else if (it?.error) {
              setReadError(it.error);
            } else {
              setReadError(
                tr("该 Worker 未读到 approval_level（容器布局差异）"),
              );
            }
          })
          .catch((e2) =>
            setReadError(e2 instanceof Error ? e2.message : String(e2)),
          );
      });
  }, [workerName, tr]);

  React.useEffect(() => {
    if (gated) return; // D4 #2：非 qwenpaw 不拨号
    void load();
  }, [load, gated]);

  const apply = React.useCallback(
    async (v: string) => {
      if (!v || v === level) return;
      setBusy(true);
      const ok = (lv: string) => {
        setLevel(lv);
        setSel(lv);
        antd.message.success(
          `${tr("「{name}」工具执行安全已设为 {lv}（live 生效）", {
            name: workerName,
            lv: tr(APPROVAL_LABEL[lv] || lv),
          })}`,
        );
      };
      try {
        // #1216 主路径（L1/L2 统一；live 生效，上游回读验证）。
        let primary502 = false;
        try {
          const d = await setWorkerApproval(workerName, v);
          const lv = String(d.approval_level || v).toUpperCase();
          if (lv === "OFF" || lv === "AUTO") {
            try {
              await updateWorker(workerName, {
                approvalMode: lv === "OFF" ? "allow" : "ask",
              });
            } catch (e) {
              if (httpErrorStatus(e) === 403) {
                antd.message.info(
                  tr(
                    "当前账号无权写 Worker CR（L2/只读身份）；审批仅运行期生效，重启后可能回退；持久化需 L1 管理员",
                  ),
                );
              } else {
                antd.message.warning(
                  tr(
                    "审批已 live 生效，但写入 Worker CR 失败（重启后可能回退）：{detail}",
                    { detail: e instanceof Error ? e.message : String(e) },
                  ),
                );
              }
            }
          } else {
            antd.message.info(
              tr(
                "「{name}」{lv} 仅运行期生效；重启后由 Worker CR 决定",
                {
                  name: workerName,
                  lv: tr(APPROVAL_LABEL[lv] || lv),
                },
              ),
            );
          }
          ok(lv);
          return;
        } catch (e) {
          if (!approvalUpstreamGone(e)) throw e; // 403/400 等 = 透传
          primary502 = httpErrorStatus(e) === 502;
          if (primary502) setUpstreamBug(true);
        }
        // 404=旧 Controller（无 #1216）/ 502-unparsable=上游路径缺陷 →
        // 旧端点（docker PUT running-config，L1-only）。
        try {
          const r = await setApprovalLevel(workerName, v);
          ok(r.level);
        } catch (e2) {
          // 主路径 502（上游缺陷）且旧端点也无权/失败 → 精确提示，不甩裸错。
          if (primary502) {
            antd.message.error(
              tr(
                "设置失败：当前 Controller 审批端点有上游路径缺陷（502，修复待合入并重建）；旧端点不可用——{detail}",
                { detail: e2 instanceof Error ? e2.message : String(e2) },
              ),
            );
            return;
          }
          throw e2;
        }
      } catch (e) {
        antd.message.error(
          `${tr("设置失败")}: ${e instanceof Error ? e.message : String(e)}`,
        );
      } finally {
        setBusy(false);
      }
    },
    [level, tr, workerName],
  );

  // Worker 详情上下文 = 与运行配置/环境变量/资源管理同款卡片外壳
  // （22px 左缩进 + 同款边框圆角）；独立上下文（房间成员卡）= 原轻边框。
  const shellStyle: ReactNS.CSSProperties = workerDetail
    ? {
        margin: "4px 0 4px 22px",
        border: "1px solid rgba(127,127,127,0.25)",
        borderRadius: 8,
      }
    : {};
  const innerStyle: ReactNS.CSSProperties = workerDetail
    ? { padding: "8px 10px", fontSize: 12 }
    : {
        padding: "8px 10px",
        border: `1px solid rgba(0,0,0,0.06)`,
        borderRadius: 8,
        fontSize: 12,
      };

  if (gated) {
    // D4 #2：非 qwenpaw 运行时——禁用卡 + 说明（不渲染四档、不拨号）。
    return (
      <div style={shellStyle}>
        <div style={innerStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {workerDetail ? <span style={{ width: 12, fontSize: 10, flexShrink: 0 }} /> : null}
            <span style={{ color: "#bbb", fontWeight: 600 }}>
              {tr("工具执行安全")}（{runtime}）
            </span>
          </div>
          <RuntimeNotice runtime={runtime} compact />
        </div>
      </div>
    );
  }

  return (
    <div style={shellStyle}>
      <div style={innerStyle}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: workerDetail ? 6 : 8,
            flexWrap: "wrap",
            marginBottom: 6,
          }}
        >
          {workerDetail ? (
            // 12px 折叠槽位——与上方卡片行 ▸/▾ 同宽，图标 x 逐行对齐。
            <span style={{ width: 12, fontSize: 10, flexShrink: 0 }} />
          ) : null}
          <span
            title={tr("QwenPaw 原生「工具执行安全」四模式（设置页同款）")}
            // gap 6 = 卡片族段头图标-标题间距（段头对齐：标题 x=70 轨）。
            style={{ fontWeight: 600, fontSize: 12, display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <LevelIcon lv="AUTO" size={13} />
            {tr("工具执行安全")}
          </span>
          <span
            style={{
              color: "#1890ff",
              fontSize: 11,
              flexBasis: "100%",
            }}
          >
            <InfoIcon size={11} style={{ verticalAlign: "-1px", marginRight: 3 }} /> {tr("配置工具调用的审批策略，控制智能体执行工具时的安全级别")}
          </span>
        </div>

        {level ? (
          <>
            <LevelCardGrid
              sel={sel || level}
              onPick={(v) => setSel(v)}
            />
            <div
              style={{
                marginTop: 5,
                color: t.textSecondary,
                fontSize: 10.5,
                lineHeight: 1.4,
              }}
            >
              {tr(
                "OFF（关闭审批）需 approval_policy 权限：L1 管理员固有；L2 需显式授权（上游 #1273），无权限时提交返回 403",
              )}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 8,
                flexWrap: "wrap",
              }}
            >
              <antd.Tag
                color={APPROVAL_COLOR[level]}
                style={{ margin: 0, fontSize: 11, whiteSpace: "nowrap" }}
              >
                {tr("当前模式")}: {tr(APPROVAL_LABEL[level] || level)}（{level}）
              </antd.Tag>
              {sel && sel !== level ? (
                <antd.Button
                  className="wb-touch-lg"
                  size="small"
                  type="primary"
                  loading={busy}
                  onClick={() => void apply(sel)}
                >
                  {tr("应用")}: {tr(APPROVAL_CARD_LABEL[sel] || sel)}
                </antd.Button>
              ) : (
                <span style={{ color: t.textSecondary, fontSize: 11 }}>
                  {sel === level ? tr("无变更") : ""}
                </span>
              )}
            </div>
          </>
        ) : readError ? (
          <div
            style={{
              color: isPermError ? "#faad14" : "#ff4d4f",
              fontSize: 11.5,
              padding: "4px 0",
            }}
          >
            {isPermError
              ? (upstreamBug
                  ? tr("审批端点有上游路径缺陷（502，修复待合入并重建 Controller）；该账号旧端点无权限——L1 账号可经旧端点读取")
 : tr("无权限读取（401/403）——请检查身份凭据。L2 账号可读写本团队 Worker（上游 #1216，已合并）"))
              : <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><WarnIcon size={11} /> {readError}</span>}
          </div>
        ) : (
          <antd.Spin size="small" />
        )}

        <div style={{ marginTop: 6, display: "flex", gap: 4 }}>
          <antd.Button
            size="small"
            type="text"
            aria-label={tr("刷新")}
            icon={<ReloadIcon />}
            onClick={() => void load()}
          />
        </div>
      </div>
    </div>
  );
}

export default ApprovalControl;
