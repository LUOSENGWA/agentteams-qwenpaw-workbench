// ResourceCards.tsx — 「管理」页团队域 · Worker 详情资源卡（方案 §4.1.3，P3）。
//
// 11 卡 = 旧拓扑 Worker 展开面板的管理段 + 合并分支 MCP/插件卡 + LLM 调优，
// 一格一卡（替代旧 4-tab 嵌套）。顺序 = QwenPaw Agent 页语义顺序：运行配置 /
// MCP / 工具 / 技能 / 频道 / 审批模式 / Coding CLI / 环境变量与网关 / LLM 调优 /
// Worker 插件 / 运行时升级。
//
// 卡 = 入口（标题 + 一行摘要 + 右尖角）；点击打开大弹窗（宽 720，
// 技能/运行时升级 900；竖屏 narrow → NarrowSheet）。内容懒挂载——
// 弹窗关闭时零后台负载（各面板自持 30s 轮询/懒加载，只在打开时运行）。
//
// 权限（0.5.1-beta1.3 L2 分权 UX 修复）：L1 管理面卡（运行配置 / LLM 调优 /
// 运行时升级）对 L2（!hasToken）**整卡不渲染**——原先只读降级 + 「需 L1」
// 提示，L2 无 L1 账号提示无用，按要求直接隐藏（面板内 l1 门控保留兜底）。
// 其余卡的 L2 写权由各面板自身 l1/403 门控（工具 PATCH 403 转只读等）；
// 「环境变量」卡仅 envEditable
// 明确 false（L2 遮蔽）时隐藏，undefined 照常出卡（旧 Controller 无字段 /
// 16.61 列表投影丢 envEditable → 面板不得消失；面板内 detail 诚实降级）。
//
// 16.31 运行时门控：QwenPaw-only 卡（cfg/mcp/plugins/tools/upgrade——
// 端点 = Controller 转发 worker 的 QwenPaw app 或 QwenPaw 专属字段）
// 在非 qwenpaw 运行时**隐藏**（口径 = 只显示通用的，不渲染后再报错；
// 各面板内部自带 gate 保留，双保险）。runtime 空/未上报的老 worker
// 不误伤（isQwenpawOnlyDisabled 空值放行）。Coding CLI 卡通用保留
// （容器内 exec，runtime-agnostic）。

import type * as ReactNS from "react";

import type { WorkerInfo } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { useWbViewport } from "../WbViewportContext";
import { invalidateTags } from "../requestCache";
import { isQwenpawOnlyDisabled } from "../runtimeGuard";
import { filterByBucket, type CapabilityBucket } from "../lib/configSectionModel";
import type { RuntimeSurface } from "../api/domains/memberConfig";
import NarrowSheet from "../components/NarrowSheet";
import WorkerRuntimeConfig from "../components/WorkerRuntimeConfig";
import WorkerRuntimeConfigSurface from "../components/WorkerRuntimeConfigSurface";
import {
  fetchMemberConfig,
  fetchRuntimeSurface,
  MemberConfigError,
  probeWorkspaceFilesSupported,
  probeWorkerDshCapabilities,
  type WorkerDshCapabilities,
} from "../api";
import WorkerEnvPanel from "../components/WorkerEnvPanel";
import WorkerHeartbeatPanel from "../components/WorkerHeartbeatPanel";
import WorkerCodingCliPanel from "../components/WorkerCodingCliPanel";
import WorkerWorkspaceFilesPanel from "../components/WorkerWorkspaceFilesPanel";
import WorkerMcpPanel from "../components/WorkerMcpPanel";
import WorkerPluginsPanel from "../components/WorkerPluginsPanel";
import WorkerDshPluginsPanel from "../components/WorkerDshPluginsPanel";
import WorkerDshApprovalPanel from "../components/WorkerDshApprovalPanel";
import WorkerDshSkillsPanel from "../components/WorkerDshSkillsPanel";
import WorkerPackagesPanel from "../components/WorkerPackagesPanel";
import SkillCenter from "../components/SkillCenter";
import WorkerTools from "../components/WorkerTools";
import WorkerChannels from "../components/WorkerChannels";
import ApprovalControl from "../components/ApprovalControl";
import RuntimeUpgradePanel from "../components/RuntimeUpgradePanel";
import WorkerLlmTuningPanel from "../components/WorkerLlmTuningPanel";
import {
  SettingsIcon,
  BoltIcon,
  CodeIcon,
  PlugIcon,
  BrickIcon,
  BrainIcon,
  WrenchIcon,
  MessageIcon,
  ShieldIcon,
  MonitorIcon,
  BoxIcon,
} from "../components/icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** L1 管理面卡（0.5.1-beta1.3）：L2（!hasToken）整卡不渲染。
 * env = runtime-env 端点 L1-only（服务端对 L2 身份 403/502 显式拒绝），且 L2 的
 * worker 对象走 slim 列表投影（envEditable 恒 undefined，`envEditable !== false`
 * 门永不命中）→ 必须入此集合整卡隐藏，否则 L2 展开即 502。 */
const L1_ONLY_CARD_IDS = new Set(["cfg", "llm", "upgrade", "env", "dsh-approval"]);

/** 能力卡（surface 驱动）：非 qwenpaw 运行时仅当该运行时 surface 的对应
 *  能力桶至少声明一个字段时才出卡。DSH 实盘（surface v3）只声明 model
 *  面——tools/skills/channels/approval 四卡点开只有「该运行时没有这部分
 *  配置面」的空态 = 死路，故按 surface 过滤（卡面文案本就自称 surface 驱动）。 */
const CAPABILITY_CARD_IDS = new Set(["mcp", "tools", "skills", "channels", "approval"]);

interface ResourceCardDef {
  id: string;
  title: string;
  desc: string;
  icon: (p: { size?: number; style?: ReactNS.CSSProperties }) => ReactNS.ReactElement;
  /** 宽屏弹窗宽度（竖屏走 NarrowSheet，不用此值）。 */
  width: number;
  /** 16.31：QwenPaw 运行时独有功能——非 qwenpaw 运行时整卡隐藏
   *（端点 = Controller 转发 worker 的 QwenPaw app 或 QwenPaw 专属
   *字段；通用卡不设此项）。 */
  qwenpawOnly?: boolean;
}

export default function ResourceCards({
  worker,
  hasToken,
  canManage,
  onOpenSettings,
}: {
  worker: WorkerInfo;
  hasToken?: boolean;
  canManage?: boolean;
  onOpenSettings?: () => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const { narrow } = useWbViewport();
  const [openCard, setOpenCard] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);

  // P8c：非 qwenpaw 运行时先探一次 surface（该运行时有没有配置面）。
  // 有 → 显示「运行配置」卡（surface 驱动）；404/405 → 不显示该卡。
  const nonQwenpawRuntime = isQwenpawOnlyDisabled(worker.runtime);
  const isDshRuntime =
    (worker.runtime ?? "").trim().toLowerCase() === "deepseek-harness";
  const [surfaceReady, setSurfaceReady] = React.useState(false);
  const [surface, setSurface] = React.useState<RuntimeSurface | null>(null);
  // 插件/包写操作会改变运行时配置面（新增或移除 face）。面板成功后回调
  // 这里重探测一次 surface，让能力卡按新的声明热跟随，无需刷新页面。
  const [surfaceTick, setSurfaceTick] = React.useState(0);
  const refreshSurface = React.useCallback(() => {
    setSurfaceTick((n) => n + 1);
  }, []);
  React.useEffect(() => {
    if (!nonQwenpawRuntime || !worker.runtime) {
      setSurfaceReady(false);
      setSurface(null);
      return;
    }
    let alive = true;
    void fetchRuntimeSurface(worker.runtime)
      .then((s) => {
        if (!alive) return;
        setSurface(s);
        setSurfaceReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setSurface(null);
        setSurfaceReady(false);
      });
    return () => {
      alive = false;
    };
  }, [nonQwenpawRuntime, worker.runtime, surfaceTick]);

  // 能力桶 → 该 surface 是否至少声明一个字段（surface 未载入时全 false：
  // 能力卡先不渲染，载入后按声明出现，避免「点开即空态」的死路卡）。
  const bucketHasFields = React.useMemo(() => {
    const out: Record<string, boolean> = {};
    if (!surface) return out;
    for (const id of CAPABILITY_CARD_IDS) {
      out[id] = filterByBucket(
        worker.runtime ?? "",
        surface,
        id as CapabilityBucket,
      ).some((face) => face.fields.length > 0);
    }
    return out;
  }, [surface, worker.runtime]);

  // 配置读写平面探测（1.2.9 surface 卡诚实降级）：controller 的 member-config
  // 读写平面未注册该运行时 → GET /config 返 runtime_unknown
  // (409 + supported 列表) → 把 cfg/mcp/tools/skills/channels/approval 六张
  // 卡置「禁用 + 说明」（与 Chats 入口卡同款惯用法：disabled + not-allowed +
  // desc 换禁用原因）。qwenpaw 不探测（六卡走独立面板，与 member-config
  // 无关）；其他错误（503 kube 模式 / 老 controller 无此端点 / 403）维持
  // 现状不误标。已注册的 headless 运行时（DSH/Pi）走 surface 面板，读写
  // 走同一个 member-config 平面。
  const [cfgPlaneUnsupported, setCfgPlaneUnsupported] = React.useState<string[] | null>(null);
  React.useEffect(() => {
    if (!nonQwenpawRuntime || !worker.name) {
      setCfgPlaneUnsupported(null);
      return;
    }
    let alive = true;
    setCfgPlaneUnsupported(null);
    void fetchMemberConfig(worker.name)
      .then(() => {
        if (alive) setCfgPlaneUnsupported(null);
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof MemberConfigError && e.code === "runtime_unknown") {
          const sup = (e.detail as { supported?: unknown } | undefined)?.supported;
          setCfgPlaneUnsupported(
            Array.isArray(sup) ? (sup as string[]) : ["hermes", "openclaw"],
          );
        }
      });
    return () => {
      alive = false;
    };
  }, [nonQwenpawRuntime, worker.name]);

  // 读写平面未接通 → 禁用的 surface 卡集合（cfg 仅对非 pi 运行时禁用）。
  const disabledSurfaceCards = React.useMemo(() => {
    if (!cfgPlaneUnsupported) return new Set<string>();
    const s = new Set<string>(["mcp", "tools", "skills", "channels", "approval"]);
    if ((worker.runtime ?? "").trim().toLowerCase() !== "pi") s.add("cfg");
    return s;
  }, [cfgPlaneUnsupported, worker.runtime]);

  // 「工作区文件」版本门（QwenPaw ≥ 2.1 / 新控制器才有路由）：探测通过才出卡
  // （404 老控制器 / 503 kube 模式 / W8 越权 → 隐藏，不报错）。仅 qwenpaw /
  // runtime 未上报时探测（非 qwenpaw 卡片会被 qwenpawOnly 过滤，不付探测成本）。
  const [wfilesSupported, setWfilesSupported] = React.useState(false);
  React.useEffect(() => {
    if (nonQwenpawRuntime) {
      setWfilesSupported(false);
      return;
    }
    let alive = true;
    setWfilesSupported(false);
    void probeWorkspaceFilesSupported(worker.name)
      .then((ok) => {
        if (alive) setWfilesSupported(ok);
      })
      .catch(() => {
        if (alive) setWfilesSupported(false);
      });
    return () => {
      alive = false;
    };
  }, [nonQwenpawRuntime, worker.name]);

  // DSH 插件库存 / entry-surface 能力探测（#1780）：只把「Controller 路由
  // 缺失」判为 unsupported（后端 404 → controller_too_old）；鉴权/网络抖动
  // 为 unknown，保持现有 UI（不误隐藏）。隐藏库存面板时 entry-surface 配置
  // 仍保留（另起「DSH 功能配置」卡，不隐藏旧 shape 回退的配置面）。
  const [dshCapabilities, setDshCapabilities] =
    React.useState<WorkerDshCapabilities>({
      plugins: "unknown",
      entrySurface: "unknown",
    });
  React.useEffect(() => {
    if (!isDshRuntime || !worker.name) {
      setDshCapabilities({ plugins: "unknown", entrySurface: "unknown" });
      return;
    }
    let alive = true;
    setDshCapabilities({ plugins: "unknown", entrySurface: "unknown" });
    void probeWorkerDshCapabilities(worker.name)
      .then((caps) => {
        if (alive) setDshCapabilities(caps);
      })
      .catch(() => {
        /* 网络/鉴权未知：保持 unknown（不隐藏） */
      });
    return () => {
      alive = false;
    };
  }, [isDshRuntime, worker.name]);
  const dshPluginsUnsupported =
    isDshRuntime && dshCapabilities.plugins === "unsupported";
  const dshEntrySurfaceUnsupported =
    isDshRuntime && dshCapabilities.entrySurface === "unsupported";

  const envCount = React.useMemo(
    () => Object.keys(worker.env ?? {}).length,
    [worker.env],
  );

  const cards: ResourceCardDef[] = React.useMemo(() => {
    // 16.31：非 qwenpaw 运行时隐藏 QwenPaw-only 卡（只显示通用的）。
    // runtime 空/未上报 → 放行（老 worker 不误伤，同 runtimeGuard 判据）。
    const nonQwenpaw = isQwenpawOnlyDisabled(worker.runtime);
    const list: ResourceCardDef[] = [];
    // 「运行配置」：qwenpaw → 既有 5 分区面板；其他运行时 → 仅当该运行时
    // 声明了 surface 才出卡（surface 驱动，没声明 = 没卡）。
    if (!nonQwenpaw || surfaceReady || (worker.runtime ?? "").trim().toLowerCase() === "pi") {
      list.push({
        id: "cfg",
        title: tr("运行配置"),
        desc: nonQwenpaw ? tr("该运行时的配置面（L1 可编辑）") : tr("并发 / 上下文 / shell 组（L1 可编辑）"),
        icon: SettingsIcon,
        width: 960,
      });
    }
    // 顺序 = QwenPaw Agent 页语义顺序（MCP → 工具 → 技能 → 频道 → 审批模式
    // → Coding CLI → 环境变量 → LLM 调优 → Worker 插件 → 运行时升级）。
    // 非 QwenPaw 时五张能力卡的 desc 换「配置面（surface 驱动）」口径，
    // QwenPaw 保持原文案（面板实现不变，见 renderContent）。
    // DSH 审批模式 = 权限预设（容器 env DSH_PERMISSION_MODE；surface v3 不声明
    // approval 面 → 通用 approval 卡按 surface 过滤不出现，此卡是真控制面）。
    if ((worker.runtime ?? "").trim().toLowerCase() === "deepseek-harness") {
      list.push({
        id: "dsh-approval",
        title: tr("审批模式"),
        desc: tr("DSH 权限预设（容器 env DSH_PERMISSION_MODE）"),
        icon: ShieldIcon,
        width: 720,
      });
    }
    if ((worker.runtime ?? "").trim().toLowerCase() === "deepseek-harness") {
      list.push({
        id: "dsh-skills",
        title: tr("技能"),
        desc: tr("DSH 角色技能（适配器按角色投影 · 只读）"),
        icon: BrainIcon,
        width: 720,
      });
    }
    list.push(
      {
        id: "mcp",
        title: tr("MCP"),
        desc: nonQwenpaw
          ? tr("该运行时的 MCP 配置面（surface 驱动）")
          : (worker.mcpServers?.length ?? 0) > 0
            ? tr("{n} 个 server（CRD 声明 + 自注册合并视图）", {
                n: worker.mcpServers?.length ?? 0,
              })
            : tr("CRD 声明 + Worker 自注册合并视图"),
        icon: PlugIcon,
        width: 720,
      },
      {
        id: "tools",
        title: tr("工具"),
        desc: nonQwenpaw
          ? tr("该运行时的工具配置面（surface 驱动）")
          : tr("内置工具启用列表"),
        icon: WrenchIcon,
        width: 720,
      },
      {
        id: "skills",
        title: tr("技能"),
        desc:
          (nonQwenpaw
            ? tr("该运行时的技能配置面（surface 驱动）")
            : (worker.skills?.length ?? 0) > 0
              ? tr("已配 {n} 项 · 目录 / 分配矩阵", { n: worker.skills?.length ?? 0 })
              : tr("目录 / 分配矩阵（MCP 独立卡）")) +
          // 技能装载/启用异常（1.2.8 运行时自报，omitempty）：有值才附注。
          (worker.skillWarnings?.length
            ? tr(" · {n} 项加载异常", { n: worker.skillWarnings.length })
            : ""),
        icon: BrainIcon,
        width: 900,
      },
      {
        id: "channels",
        title: tr("频道"),
        desc: nonQwenpaw
          ? tr("该运行时的频道配置面（surface 驱动）")
          : tr("频道配置 + 二维码授权"),
        icon: MessageIcon,
        width: 720,
      },
      {
        id: "approval",
        title: tr("审批模式"),
        desc: nonQwenpaw
          ? tr("该运行时的审批配置面（surface 驱动）")
          : tr("审批档位"),
        icon: ShieldIcon,
        width: 720,
      },
      {
        id: "cli",
        title: tr("Coding CLI"),
        desc: tr("安装 / 升级 / 配置（1.2.5+）"),
        icon: CodeIcon,
        width: 720,
      },
    );
    // 工作区文件（知识库）——版本门：探测通过才出卡（老控制器 404 隐藏）。
    // 紧跟 Coding CLI 之后（任务书顺序）；qwenpawOnly（上游仅 qwenpaw runtime）。
    if (wfilesSupported) {
      list.push({
        id: "wfiles",
        title: tr("工作区文件"),
        desc: tr("memory / digest · 文本可编辑"),
        icon: BoxIcon,
        width: 720,
        qwenpawOnly: true,
      });
    }
    // 自主检查卡（heartbeat）：Worker 字段驱动，pi/dsh 共用（其余 runtime 无此字段投影）。
    const heartbeatRuntime = (worker.runtime ?? "").trim().toLowerCase();
    if (heartbeatRuntime === "pi" || heartbeatRuntime === "deepseek-harness") {
      list.push({
        id: "heartbeat",
        title: tr("自主检查"),
        desc: tr("模型心跳（Worker 字段，异步生效）"),
        icon: BrainIcon,
        width: 480,
      });
    }
    // 环境变量卡——仅 envEditable 明确 false（L2 遮蔽）隐藏；undefined
    // （旧 Controller / 列表投影丢字段）照常出卡，面板内 detail 降级。
    if (worker.envEditable !== false) {
      list.push({
        id: "env",
        title: tr("环境变量与网关"),
        desc:
          envCount > 0
            ? tr("{n} 个变量 · 模型 / MCP 网关探测", { n: envCount })
            : tr("spec.env · 模型 / MCP 网关探测"),
        icon: BoltIcon,
        width: 720,
      });
    }
    // LLM 调优卡 = QwenPaw 原生能力（重试/限流/流式超时）。OpenClaw /
    // Hermes 的等价字段在各自 surface 里（models/gateway/agent face），
    // 由「运行配置」渲染，不再重复一张卡。
    list.push({
      id: "llm",
      title: tr("LLM 调优"),
      desc: tr("重试 / 限流 + 流式超时（流式组热生效）"),
      icon: BrainIcon,
      width: 720,
      qwenpawOnly: true,
    });
    // DSH 插件库存卡：Controller 无 dsh-plugins 且无 dsh-config-surface 时
    // 整卡隐藏；仅有 dsh-config-surface 时降级为「DSH 功能配置」卡（保留
    // entry-surface 配置，只是不再显示插件库存/安装入口）。
    if (!(dshPluginsUnsupported && dshEntrySurfaceUnsupported)) {
      list.push({
        id: "plugins",
        title: dshPluginsUnsupported
          ? tr("DSH 功能配置")
          : tr("Worker 插件"),
        desc: dshPluginsUnsupported
          ? tr("DSH 原生配置项（下一轮生效）")
          : tr("qwenpaw：插件表（只读）· pi：包声明模型 · dsh：profile 插件通道"),
        icon: BrickIcon,
        width: 720,
        // 双模型卡（01号 §7 定案）：qwenpaw → WorkerPluginsPanel（只读
        // 插件表，Controller 转发 worker QwenPaw /api/plugins）；
        // pi → WorkerPackagesPanel（包栈 + install/remove/update，
        // Controller 代理 worker bridge 管理面）；其余非 qwenpaw runtime
        // → 诚实空态「通道未接」。故不再 qwenpawOnly（16.31 过滤不适用）。
      });
    }
    list.push({
      id: "upgrade",
      title: tr("运行时升级"),
      desc: tr("QwenPaw 运行时就地升级（L1 · 二次确认）"),
      icon: MonitorIcon,
      width: 900,
      // QwenPaw-only：升级对象 = 容器内 QwenPaw 运行时。
      qwenpawOnly: true,
    });
    // 16.31 运行时过滤：非 qwenpaw → 去掉 QwenPaw-only 卡（通用卡保留；
    // 极端组合下全空 = 空 grid，布局自适应不塌，面板内部 gate 仍兜底）。
    // 0.5.1-beta1.3：L2（!hasToken）再滤掉 L1 管理面卡（cfg/llm/upgrade）。
    return (nonQwenpaw ? list.filter((c) => !c.qwenpawOnly) : list)
      .filter(
        (c) =>
          !nonQwenpaw ||
          !CAPABILITY_CARD_IDS.has(c.id) ||
          bucketHasFields[c.id] === true,
      )
      .filter((c) => (canManage || hasToken) || !L1_ONLY_CARD_IDS.has(c.id));
  }, [worker.envEditable, worker.env, worker.mcpServers, worker.skills, worker.runtime, worker.name, envCount, tr, nonQwenpawRuntime, surfaceReady, bucketHasFields, wfilesSupported, hasToken, dshPluginsUnsupported, dshEntrySurfaceUnsupported]);

  // 16.31：切 worker（运行时/envEditable 变化）后已打开的卡若被过滤掉
  // → 关掉弹窗（防 openCard 悬空 = 空标题空内容 Modal）。
  React.useEffect(() => {
    if (openCard && !cards.some((c) => c.id === openCard)) setOpenCard(null);
  }, [cards, openCard]);

  // 面板内容懒挂载——只在弹窗打开时渲染（各面板自持轮询/懒加载）。
  // 技能卡 sections 排除 "mcp"（MCP 有独立卡，不重复）。
  const renderContent = React.useCallback(
    (id: string) => {
      switch (id) {
        case "cfg":
          return nonQwenpawRuntime ? (
            <>
              <WorkerRuntimeConfigSurface
                key={`surf-${worker.name}`}
                name={worker.name}
                runtime={worker.runtime ?? ""}
                l1={!!canManage || !!hasToken}
                sheet
                externalManaged={worker.containerManaged === false}
                onChanged={() => invalidateTags(["admin", "teams"])}
              />
              {(worker.runtime ?? "").trim().toLowerCase() === "deepseek-harness" &&
              !dshPluginsUnsupported ? (
                <div style={{ marginTop: 12 }}>
                  <WorkerDshPluginsPanel
                    worker={worker}
                    sheet
                    featuresOnly
                    onChanged={refreshSurface}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <WorkerRuntimeConfig
              name={worker.name}
              l1={!!canManage || !!hasToken}
              onOpenSettings={onOpenSettings}
              sheet
            />
          );
        case "heartbeat":
          return <WorkerHeartbeatPanel worker={worker} sheet />;
        case "env":
          return (
            <WorkerEnvPanel
              worker={worker}
              l1={!!canManage || !!hasToken}
              sheet
              onChanged={() => invalidateTags(["admin"])}
            />
          );
        case "llm":
          return (
            <WorkerLlmTuningPanel
              worker={worker}
              l1={!!canManage || !!hasToken}
              sheet
              onChanged={() => invalidateTags(["admin"])}
            />
          );
        case "cli":
          return (
            <WorkerCodingCliPanel
              worker={worker}
              sheet
              onChanged={() => invalidateTags(["admin"])}
            />
          );
        case "wfiles":
          return (
            <WorkerWorkspaceFilesPanel
              key={`wfiles-${worker.name}`}
              worker={worker}
              l1={!!canManage || !!hasToken}
              sheet
            />
          );
        case "mcp":
          return nonQwenpawRuntime ? (
            <WorkerRuntimeConfigSurface
              key={`surf-mcp-${worker.name}`}
              name={worker.name}
              runtime={worker.runtime ?? ""}
              l1={!!canManage || !!hasToken}
              sheet
              bucket="mcp"
              externalManaged={worker.containerManaged === false}
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          ) : (
            <WorkerMcpPanel worker={worker} sheet />
          );
        case "dsh-approval":
          return (
            <WorkerDshApprovalPanel
              key={`dsh-approval-${worker.name}`}
              name={worker.name}
              sheet
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          );
        case "dsh-skills":
          return (
            <WorkerDshSkillsPanel
              key={`dsh-skills-${worker.name}`}
              name={worker.name}
              sheet
            />
          );
        case "plugins": {
          const pRuntime = (worker.runtime ?? "").trim().toLowerCase();
          if (pRuntime === "pi") {
            return (
              <WorkerPackagesPanel
                worker={worker}
                sheet
                onChanged={refreshSurface}
              />
            );
          }
          if (pRuntime === "deepseek-harness") {
            // DSH 运行时 = profile 插件通道（Controller 经容器 exec 执行
            // dsh plugin CLI + 异步任务模型；worker 侧无管理面）。
            return (
              <WorkerDshPluginsPanel
                worker={worker}
                sheet
                featuresOnly={dshPluginsUnsupported}
                pluginsOnly={!dshPluginsUnsupported}
                onChanged={refreshSurface}
              />
            );
          }
          if (nonQwenpawRuntime && pRuntime !== "") {
            // 双模型诚实空态：其余 runtime 扩展管理通道未接，不拨号、不假数据。
            return (
              <div style={{ padding: 10 }}>
                <antd.Alert
                  type="info"
                  showIcon
                  message={tr("此运行时（{r}）的扩展管理通道尚未接入", {
                    r: pRuntime,
                  })}
                />
              </div>
            );
          }
          return <WorkerPluginsPanel worker={worker} sheet />;
        }
        case "skills": {
          const skillsPanel = nonQwenpawRuntime ? (
            <WorkerRuntimeConfigSurface
              key={`surf-skills-${worker.name}`}
              name={worker.name}
              runtime={worker.runtime ?? ""}
              l1={!!canManage || !!hasToken}
              sheet
              bucket="skills"
              externalManaged={worker.containerManaged === false}
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          ) : (
            // L2 会话（无 admin token）→ SkillCenter L2 模式（?team=本团队目录）；
            // 缺 l2 时 L2 用户走无 team 调用 → Controller 400 "team scope required"。
            <SkillCenter l2={!hasToken} onlyWorker={worker.name} sections={["catalog", "matrix"]} />
          );
          // 技能装载/启用异常（1.2.8 运行时自报）：有值才渲染 Alert（零噪音）。
          const swarns = worker.skillWarnings;
          if (!swarns || swarns.length === 0) return skillsPanel;
          return (
            <div style={{ display: "grid", gap: 8 }}>
              <antd.Alert
                type="warning"
                showIcon
                message={tr(
                  "{n} 项技能加载/启用异常（非阻塞——已装载技能不受影响）",
                  { n: swarns.length },
                )}
                description={swarns
                  .slice(0, 5)
                  .map((w, i) => (
                    <div
                      key={i}
                      style={{ fontFamily: "monospace", fontSize: 11 }}
                    >
                      {w}
                    </div>
                  ))}
              />
              {swarns.length > 5 ? (
                <div style={{ fontSize: 11, color: t.textSecondary }}>
                  {tr("…另 {n} 项（完整列表见 Worker status）", {
                    n: swarns.length - 5,
                  })}
                </div>
              ) : null}
              {skillsPanel}
            </div>
          );
        }
        case "tools":
          return nonQwenpawRuntime ? (
            <WorkerRuntimeConfigSurface
              key={`surf-tools-${worker.name}`}
              name={worker.name}
              runtime={worker.runtime ?? ""}
              l1={!!canManage || !!hasToken}
              sheet
              bucket="tools"
              externalManaged={worker.containerManaged === false}
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          ) : (
            <WorkerTools workers={[worker]} />
          );
        case "channels":
          return nonQwenpawRuntime ? (
            <WorkerRuntimeConfigSurface
              key={`surf-ch-${worker.name}`}
              name={worker.name}
              runtime={worker.runtime ?? ""}
              l1={!!canManage || !!hasToken}
              sheet
              bucket="channels"
              externalManaged={worker.containerManaged === false}
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          ) : (
            <WorkerChannels workers={[worker]} active />
          );
        case "approval":
          return nonQwenpawRuntime ? (
            <WorkerRuntimeConfigSurface
              key={`surf-appr-${worker.name}`}
              name={worker.name}
              runtime={worker.runtime ?? ""}
              l1={!!canManage || !!hasToken}
              sheet
              bucket="approval"
              externalManaged={worker.containerManaged === false}
              onChanged={() => invalidateTags(["admin", "teams"])}
            />
          ) : (
            <ApprovalControl
              workerName={worker.name}
              runtime={worker.runtime}
            />
          );
        case "upgrade":
          // active 显式传——原 useTabActive("ops") 门在顶层运维 tab
          // 移除后恒 false（面板已支持宿主激活）。15.35：worker 详情
          // 上下文=单 worker 紧凑模式（仅该 worker 的检查/升级，无批量）。
          return (
            <RuntimeUpgradePanel
              active
              workerName={worker.name}
              runtime={worker.runtime}
            />
          );
        default:
          return null;
      }
    },
    [
      worker,
      hasToken,
      onOpenSettings,
      nonQwenpawRuntime,
      refreshSurface,
      dshPluginsUnsupported,
    ],
  );

  const open = openCard ? cards.find((c) => c.id === openCard) ?? null : null;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {cards.map((c) => {
        const cardDisabled = disabledSurfaceCards.has(c.id);
        return (
          <button
            key={c.id}
            type="button"
            disabled={cardDisabled}
            onClick={() => {
              if (!cardDisabled) setOpenCard(c.id);
            }}
            onMouseEnter={() => setHoverId(c.id)}
            onMouseLeave={() => setHoverId(null)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              width: "100%",
              minHeight: 44,
              padding: "8px 12px",
              textAlign: "left",
              border: `1px solid ${t.border}`,
              borderRadius: 8,
              background: hoverId === c.id && !cardDisabled ? t.hoverBg : t.cardBg,
              color: "inherit",
              cursor: cardDisabled ? "not-allowed" : "pointer",
              font: "inherit",
              opacity: cardDisabled ? 0.65 : 1,
            }}
          >
          <c.icon size={15} style={{ color: t.textSecondary, flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 1 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
              {c.title}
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
              {cardDisabled
                ? tr("当前 controller 配置读写平面仅支持 {list}（surface 已声明，读写未接通）", {
                    list: cfgPlaneUnsupported?.join("、") ?? "",
                  })
                : c.desc}
            </span>
          </span>
          <span style={{ color: t.textSecondary, fontSize: 15, flexShrink: 0 }}>
            ›
          </span>
          </button>
        );
      })}

      {narrow ? (
        <NarrowSheet
          open={!!openCard}
          title={open?.title ?? ""}
          onClose={() => setOpenCard(null)}
          // 16.29：面板首元素为 tab 条/面板标题行——紧贴弹窗标题栏下沿
          // （去 8px 顶部空隙，滚动时缝隙不再透出内容）。
          flushTop
        >
          {open ? renderContent(open.id) : null}
        </NarrowSheet>
      ) : (
        <antd.Modal
          open={!!openCard}
          width={open?.width ?? 720}
          style={{ maxWidth: "calc(100vw - 32px)" }}
          title={open?.title ?? ""}
          onCancel={() => setOpenCard(null)}
          footer={null}
          styles={{
            body: {
              maxHeight: "min(72vh, 760px)",
              overflowY: "auto",
              // 横向不滚：内容自身收缩（宽表面板/长字段名），需要横向滚的
              // 子表各自带容器滚动，不在弹窗体上出现整条横向滚动条。
              overflowX: "hidden",
              minWidth: 0,
              paddingTop: 4,
            },
          }}
        >
          {open ? renderContent(open.id) : null}
        </antd.Modal>
      )}
    </div>
  );
}
