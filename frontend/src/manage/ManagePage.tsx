/**
 * ManagePage.tsx — 「管理」页（顶层 tab key=team，替代旧 WorkerManage 页面壳）。
 *
 * 布局（10/29 评审确认，15.36 加 xwide 四栏，按容器宽度 1/2/3/4 栏）：
 * - xwide（w ≥ 1440）→ 4 栏：域导航 160（railOpen 收起为 56 icon-only）+ L1 列表 280（常显；
 *   files 例外无 L1 列——F-V3-3 列表去重，见 showL1）
 *   + 中栏 340 + 右栏 flex(min 400)——VS Code 活动栏/侧栏/编辑器/辅助栏模型：
 *   页头 toggle 管最左域导航列（160 ↔ 56 icon-only；L1 列内容 = 各域第一层：
 *   团队列表 / CRD 入口 / 人员列表 / 集群概览+入口卡）。
 *   集群/CRD 域 4 栏无右栏（16.27 A / 16.28：详情/表单已在中栏）——有效栏 =
 *   域导航 + L1 列（常显）+ mid。
 * - wide（1280–1439）→ 3 栏：左栏 200（内联）+ 中栏 360 + 右栏 flex(min 420)
 * - medium（1024–1279）→ 2 栏：中栏 360 + 右栏 flex；左栏 = 抽屉覆盖（默认收起）
 * - narrow（< 1024）→ 1 栏：中栏全宽；左栏 = 抽屉；右栏内容推为二级页（左上「←」返回）
 * 左栏展开/收起持久化 localStorage `manage.railOpen`（默认 wide 及以上开、其余关）；
 * 页头 toggle 用 MenuIcon（仓库 icons 无 PanelLeft 图标——等价替代，见报告假设）。
 * 横屏详情态页头显可点面包屑（L1 层名 → … → 当前层；当前层不可点），
 * 竖屏「←」返回不变。
 *
 * 集群域 logs/audit 为覆盖「中+右」两栏的二级页（横屏亦然，左栏保留）。
 * 各栏独立滚动（overflow:auto + height:100% 链，页面本身不滚）；
 * minmax(0,1fr) 防撑宽；颜色全走 useThemeColors token（无硬编码色）。
 *
 * 数据/刷新：承接旧 WorkerManage 的 30s 静默刷新（usePoller + activeRef
 * 门控 + refreshRef 稳定引用——rc-tabs 保活，切走不卸载，不门控则后台不零负载）。
 */
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { getConsistencyState, subscribeConsistency } from "../api";
import { usePoller } from "../usePoller";
import { MenuIcon } from "../components/icons";
import { ReloadIcon } from "../components/WorkerManageShared";
import ManageRail from "./ManageRail";
import {
  FULL_PAGE_SECTIONS,
  useManageNav,
  type ManageSection,
  type ManageSectionRequest,
} from "./useManageNav";
import type { ManageData, ManageVariant } from "./types";
import TeamSection from "./TeamSection";
import CrdSection from "./CrdSection";
import PeopleSection from "./PeopleSection";
import ExternalSection from "./ExternalSection";
import CodingRunsPanel from "../components/CodingRunsPanel";
import FilesSection from "./FilesSection";
import ClusterSection from "./ClusterSection";
import Artifacts from "../components/Artifacts";
import ModelCatalogPanel from "../components/ModelCatalogPanel";
import type { ControllerAuthStatus } from "../api/domains/settings";
import {
  gateManageSection,
  type ControllerCapabilities,
} from "../lib/controllerCapabilities";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export interface ManagePageProps extends ManageData {
  /** 当前 tab 是否激活（rc-tabs 保活：30s 轮询门控；稳定 ref 模式，
   * 传 ref 不传 boolean——prop 翻转不击穿 React.memo）。 */
  activeRef?: { current: boolean };
  /** section 深链（一次性请求：首页 SGLang 卡 → 集群管理；命令面板 →
   * 域 + 实体）。裸 section 字符串 = 只落域（旧行为），对象额外选中实体。 */
  sectionRequest?: ManageSectionRequest | null;
  onSectionRequestConsumed?: () => void;
  /** P0-B item4：初始域（WorkbenchPage 记忆/深链；挂载时生效）。 */
  initialSection?: ManageSection;
  /** P0-B item4：域变更上抛（WorkbenchPage 持久化/刷新副作用/admin 守门）。 */
  onSectionChange?: (s: ManageSection) => void;
  /** L1 门控（P0-B item4 起；0.5.1-beta1.3 扩展）：ManageRail 隐藏全部
   *  adminOnly 行（模型/CRD/人员/集群；beta9.38 知识库行解除、beta9.46 产物
   *  管理行解除）+ 域守卫（深链/记忆域误入重定向）。 */
  isAdmin?: boolean;
  /** beta9.46 TOPO-Q4：controller 双认证态（L2 团队 scope 数据源 =
   *  accessibleTeams，controller /me 语义；只被产物管理全页域消费）。 */
  controllerAuth?: ControllerAuthStatus | null;
  /** Controller 路由能力探测：旧 Controller 隐藏知识库 / 外部 Agent 新域，
   *  深链/记忆域自动重定向回团队域（不渲染隐藏域、不回退旧 /kb 通道）。 */
  controllerCapabilities?: ControllerCapabilities;
  /** P0-B item4：全页域渲染（原独立 tab 组件，WorkbenchPage 注入）。 */
  renderKnowledge?: () => ReactNS.ReactNode;
  renderModels?: () => ReactNS.ReactNode;
  renderSelfCheck?: () => ReactNS.ReactNode;
  renderSettings?: () => ReactNS.ReactNode;
  renderSkills?: () => ReactNS.ReactNode;
}

/** 左栏展开态持久化 key（任务书指定 manage.railOpen）。 */
const RAIL_KEY = "manage.railOpen";
/** 栏数断点（10/29 评审 + 15.36 xwide：xwide ≥1440 四栏 / wide ≥1280 三栏 /
 * medium 1024–1279 两栏 / narrow <1024 单栏）。 */
const XWIDE_W = 1440;
const WIDE_W = 1280;
const MEDIUM_W = 1024;

/** F-V3-3：4 栏 L1 列表列是否常显——files 例外（列表去重：文件页 4 栏 =
 * 域导航 + 中栏列表 + 内联详情，列表只出现一次；其余域 4 栏 = 域导航 +
 * L1 列 + 中栏 + 右栏）。纯函数（单测见 tests/files-v3-3.test.ts）。 */
export function showL1(section: ManageSection, cols: number): boolean {
  return cols === 4 && section !== "files";
}

/** 初始默认：wide 开、其余关；localStorage 有值则从值。 */
function readRailDefault(initialWide: boolean): boolean {
  try {
    const v = window.localStorage.getItem(RAIL_KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch {
    /* storage 不可用 → 走默认 */
  }
  return initialWide;
}

const SECTION_TITLE: Record<ManageSection, string> = {
  team: "团队管理",
  crd: "CRD 管理",
  people: "人员管理",
  files: "文件管理",
  cluster: "集群管理",
  // P0-B item4：正式并入 ManageRail 的 4 个全页域。
  knowledge: "知识库",
  models: "模型",
  selfcheck: "自检",
  settings: "配置",
  // 产物管理全页域（Artifacts 全局模式：全项目列表 + 团队筛选 + 逐项目树）。
  artifacts: "产物管理",
  external: "外部 Agent",
  skills: "技能中心",
  codingruns: "编码执行",
};

function ManagePage(props: ManagePageProps) {
  const t = useThemeColors();
  const tr = useT();
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const {
    initialSection,
    onSectionChange,
    isAdmin,
    controllerAuth,
    controllerCapabilities,
  } = props;
  const canManage = !!isAdmin || (controllerAuth?.state === "matrix_scoped" && (controllerAuth.permissionLevel ?? 3) <= 2);
  const nav = useManageNav(initialSection);
  // 域变更统一走 tracked（内部 state + 上抛 WorkbenchPage 持久化）。
  const { setSection: navSetSection } = nav;
  const setSection = React.useCallback(
    (s: ManageSection) => {
      const next = gateManageSection(
        s,
        controllerCapabilities,
      ) as ManageSection;
      navSetSection(next);
      onSectionChange?.(next);
    },
    [controllerCapabilities, navSetSection, onSectionChange],
  );
  // #1407 强一致读标记：最近一次「写后强读」经上游 ETag 复核（响应带
  // X-Consistency: strong）时页头显「已同步（强一致）」；无头（端点不
  // 支持/复核失败）不显示——诚实降级，不做全局切换开关。
  const consistency = React.useSyncExternalStore(
    subscribeConsistency,
    getConsistencyState,
  );

  const {
    teams,
    admin,
    treeLoading,
    adminLoading,
    adminFailCount = 0,
    onRefreshTree,
    onRefreshAdmin,
    onDm,
    hasToken,
    activeRef,
    treeSource = "",
    myUserId = "",
    l1TokenMode,
    workerSessionByName,
    onOpenSettings,
    renderKnowledge,
    renderSkills,
    renderModels,
    renderSelfCheck,
    renderSettings,
    rooms,
    attentionPendingByRoom,
    dashboardUrl,
    sectionRequest,
    onSectionRequestConsumed,
  } = props;

  const data: ManageData = {
    teams,
    admin,
    treeLoading,
    adminLoading,
    adminFailCount,
    onRefreshTree,
    onRefreshAdmin,
    onDm,
    hasToken,
    canManage,
    treeSource,
    myUserId,
    l1TokenMode,
    workerSessionByName,
    onOpenSettings,
    rooms,
    attentionPendingByRoom,
    dashboardUrl,
    activeRef,
  };

  // ── 30s 静默刷新（旧 WorkerManage 同款：activeRef 门控 + refreshRef）──
  const refreshRef = React.useRef({ tree: onRefreshTree, admin: onRefreshAdmin });
  refreshRef.current = { tree: onRefreshTree, admin: onRefreshAdmin };
  usePoller({
    fn: () => {
      if (activeRef && !activeRef.current) return;
      void refreshRef.current.tree?.(true);
      void refreshRef.current.admin?.(true);
    },
    intervalMs: 30000,
  });

  // ── 容器宽度 → 栏数（ResizeObserver；8px 滞回防断点抖动重渲）──
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [cw, setCw] = React.useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 0,
  );
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      setCw((prev) => (w > 0 && Math.abs(w - prev) >= 8 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cols: 1 | 2 | 3 | 4 =
    cw >= XWIDE_W ? 4 : cw >= WIDE_W ? 3 : cw >= MEDIUM_W ? 2 : 1;
  // 16.27 A / 16.28：集群/CRD 域 xwide 四栏无右栏（详情/表单已在中栏）→ 按 3 栏处理
  // （域导航 160/56 + L1 列常显 280 + mid）；files 无右栏（详情由 mid 持槽内联）
  // 且 F-V3-3 起无 L1 列（showL1：列表去重，rail + 列表 + 内联详情）；
  // 其它域四栏行为不变。
  const sectionNoRight =
    (nav.section === "cluster" || nav.section === "crd" || nav.section === "files") &&
    cols === 4;

  // ── 左栏展开/收起（持久化；默认 wide 开、其余关）──
  const [railOpen, setRailOpen] = React.useState<boolean>(() =>
    readRailDefault((typeof window !== "undefined" ? window.innerWidth : 0) >= WIDE_W),
  );
  const setRailPersist = React.useCallback((open: boolean) => {
    setRailOpen(open);
    try {
      window.localStorage.setItem(RAIL_KEY, open ? "1" : "0");
    } catch {
      /* storage 不可用则仅会话内生效 */
    }
  }, []);

  // ── section 深链消费（首页 SGLang 卡 → 集群管理；命令面板 → 实体；
  // 一次性；P0-B item4：深链可落 9 域任意一个（setSection 已 tracked 上抛）──
  React.useEffect(() => {
    if (!sectionRequest) return;
    if (typeof sectionRequest === "string") {
      setSection(sectionRequest);
    } else {
      const req = sectionRequest;
      setSection(req.section);
      if (req.section === "team") {
        // Worker 详情可脱离 selectedTeam（TeamSection 走 standalone 分支）；
        // 团队名优先于 Worker 名。
        if (req.worker) nav.openWorker(req.worker);
        else if (req.team) nav.openTeam(req.team);
      } else if (req.section === "people" && req.human) {
        nav.selectHuman(req.human);
      } else if (req.section === "files" && req.file) {
        nav.selectFile(req.file);
      }
    }
    onSectionRequestConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionRequest]);

  const {
    section: requestedSection,
    teamView,
    selectedTeam,
    selectedWorker,
    crdView,
    selectedHuman,
    clusterView,
    inDetail,
    backTeam,
    setCrdView,
    setPeopleView,
    setClusterView,
  } = nav;
  // 能力门控后的有效域：旧 Controller 上隐藏域一律按团队域渲染（深链、命令
  // 面板、持久化记忆（initialSection）多入口共用同一门，绝不先渲染一帧）。
  const section = gateManageSection(
    requestedSection,
    controllerCapabilities,
  ) as ManageSection;

  // 隐藏域被记忆/深链请求时，同步导航内部状态 + 上抛持久化层（回到团队域）。
  React.useEffect(() => {
    if (section !== requestedSection) setSection(section);
  }, [section, requestedSection, setSection]);

  // P0-B item4：全页域判定（知识库/模型/自检/配置/产物管理绕过栏 grid 单栏铺满）。
  const isFullPage = (FULL_PAGE_SECTIONS as readonly string[]).includes(section);
  // L1 域守卫（rail 行对 L2 已隐藏；此处守深链/记忆域误入）：
  // 模型/CRD/人员/集群 = 整域 L1 管理面，L2 一律回团队域。
  // beta9.38：知识库对 L2 开放（团队作用域 workspace-files 只读通道），不再守卫。
  // 产物管理对 L1+L2 开放；项目清单由项目 ACL 过滤，不再叠加团队 scope
  // 预过滤（直接 human 授权与非 accessibleTeams 团队项目也必须可见）。
  const L1_SECTIONS = ["models", "crd", "people", "cluster"] as const;
  React.useEffect(() => {
    if (!isAdmin && (L1_SECTIONS as readonly string[]).includes(section)) {
      setSection("team");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, isAdmin]);

  const renderFullPage = () =>
    section === "codingruns" ? (
      // 全局编码执行记录（dashboard coding-runs 页对齐；只读；L1 路径）。
      <div style={{ padding: 12, height: "100%", minHeight: 0, overflowY: "auto" }}>
        <CodingRunsPanel />
      </div>
    ) : section === "external" ? (
      // #1681 Phase 1 管理面：外部纳管 Agent / 接入码（L1-only，
      // 复用通用 Controller 代理；组件自取数，不依赖 ManageData）。
      <ExternalSection
        isAdmin={!!isAdmin}
        currentHuman={controllerAuth?.name || ""}
        humans={admin?.humans ?? []}
      />
    ) : section === "artifacts" ? (
      // 产物管理 = Artifacts 全局模式（不传 project prop；项目清单已由
      // controller/service 项目 ACL 过滤，旧的 accessibleTeams/team_id 预过滤
      // 会误伤直接 human 授权与非 accessibleTeams 团队的项目，已移除）。
      <Artifacts />
    ) : section === "knowledge"
      ? renderKnowledge?.()
      : section === "skills"
        ? renderSkills?.()
      : section === "models"
        ? renderModels?.()
        : section === "selfcheck"
          ? renderSelfCheck?.()
          : renderSettings?.();

  // ── 栏内容：variant 驱动各 section（mid / right / full）──
  const renderSection = (v: ManageVariant) =>
    section === "team" ? (
      <TeamSection nav={nav} cols={cols} data={data} variant={v} />
    ) : section === "crd" ? (
      <CrdSection nav={nav} cols={cols} data={data} variant={v} />
    ) : section === "people" ? (
      <PeopleSection nav={nav} cols={cols} data={data} variant={v} />
    ) : section === "files" ? (
      <FilesSection nav={nav} cols={cols} data={data} variant={v} />
    ) : (
      <ClusterSection nav={nav} cols={cols} data={data} variant={v} />
    );

  // 15.36 C：集群详情横屏也走 right 栏（不再覆盖中+右）；仅 narrow（1 栏）
  // 推 L2 二级页（full variant）。
  const isClusterDetail = section === "cluster" && clusterView !== "overview";
  const l2Active = cols === 1 && inDetail;
  // 16.32：L1↔L2 转场方向（进入=从右 push，返回=从左 pop）
  const l2PrevRef = React.useRef(l2Active);
  const l2Dir: "push" | "pop" | null =
    l2PrevRef.current === l2Active ? null : l2Active ? "push" : "pop";
  React.useEffect(() => {
    l2PrevRef.current = l2Active;
  }, [l2Active]);
  // narrow L2 二级页 variant：team 在拓扑态（选中团队、未进 worker/设置）时拓扑活在
  // mid 分支（TeamTopologyPane），须用 "mid" 才能渲染；worker/设置走 right 分支。
  // crd/people 详情表单本就在 right 分支，集群用 full。
  const l2Variant: ManageVariant = isClusterDetail
    ? "full"
    : section === "team" && teamView === "topology"
      ? "mid"
      : "right";

  const onL2Back = React.useCallback(() => {
    if (section === "team") backTeam();
    else if (section === "crd") setCrdView("list");
    else if (section === "people") setPeopleView("list");
    // files 无详情层（inDetail 恒 false，不进 L2，else 分支对其不可达）。
    else setClusterView("overview");
  }, [section, backTeam, setCrdView, setPeopleView, setClusterView]);

  // 二级页标题（竖屏 L2 顶栏）。
  const l2Title =
    section === "team"
      ? teamView === "worker"
        ? selectedWorker || ""
        : teamView === "settings"
          ? tr("团队设置")
          : selectedTeam || ""
      : section === "crd"
        ? crdView === "human"
          ? tr("员工入职")
          : crdView === "team"
            ? tr("创建团队")
            : tr("新建 Worker")
        : section === "people"
          ? selectedHuman || tr("人员管理")
          : section === "files"
            ? tr("文件管理")
            : clusterView === "audit"
              ? tr("审计")
              : clusterView === "upgrade"
                ? tr("运行时批量升级")
                : tr("日志");

  // 页头可点面包屑（横屏详情态在标题右侧；竖屏由 L2 顶栏承载）。
  // 段 = [L1 层] → [层 2] → … → [当前层（不可点）]；点击前缀段逐级回退。
  // cluster（15.36 C）：概览 → 日志/审计/运行时批量升级（详情在 right/mid 栏）。
  const crumbSegs: { label: string; onClick?: () => void }[] = [];
  if (!l2Active) {
    if (section === "team" && selectedTeam) {
      crumbSegs.push({ label: tr("团队列表"), onClick: () => nav.goTeamList() });
      crumbSegs.push({ label: selectedTeam, onClick: () => nav.goTeamTopology() });
      if (teamView === "worker" && selectedWorker) {
        crumbSegs.push({ label: selectedWorker });
      } else if (teamView === "settings") {
        crumbSegs.push({ label: tr("团队设置") });
      }
    } else if (section === "crd" && crdView !== "list") {
      crumbSegs.push({ label: tr("入口列表"), onClick: () => setCrdView("list") });
      crumbSegs.push({
        label:
          crdView === "human" ? tr("员工入职") : crdView === "team" ? tr("创建团队") : tr("新建 Worker"),
      });
    } else if (section === "people" && selectedHuman) {
      crumbSegs.push({ label: tr("人员列表"), onClick: () => nav.clearPeople() });
      crumbSegs.push({ label: selectedHuman });
    } else if (section === "cluster" && clusterView !== "overview") {
      crumbSegs.push({ label: tr("概览"), onClick: () => setClusterView("overview") });
      crumbSegs.push({
        label:
          clusterView === "logs"
            ? tr("组件日志")
            : clusterView === "audit"
              ? tr("审计")
              : tr("运行时批量升级"),
      });
    }
  }

  const paneStyle: ReactNS.CSSProperties = {
    minHeight: 0,
    minWidth: 0,
    overflowY: "auto",
    overflowX: "hidden",
  };

  const gridTemplate =
    cols === 4
      ? section === "files"
        ? // F-V3-3：files 四栏无 L1 列（列表去重——rail + 中栏列表 + 内联详情）：
          //   域导航 160/56 + mid 全宽（持槽内联详情）。
          railOpen
            ? "160px minmax(400px, 1fr)"
            : "56px minmax(400px, 1fr)"
        : sectionNoRight
          ? // 集群/CRD 四栏：域导航 160/56 + L1 列 280（常显）+ mid 全宽（无右栏）。
            railOpen
              ? "160px 280px minmax(400px, 1fr)"
              : "56px 280px minmax(400px, 1fr)"
          : railOpen
            ? "160px 280px 340px minmax(400px, 1fr)"
            : "56px 280px 340px minmax(400px, 1fr)"
      : cols === 3 && railOpen
        ? "200px 360px minmax(420px, 1fr)"
        : "360px minmax(420px, 1fr)";

  return (
    <div
      ref={rootRef}
      style={{
        height: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      {/* 页头：左栏 toggle（MenuIcon）+ 域标题/面包屑 + 自动刷新 + 手动刷新 */}
      <header
        style={{
          flex: "0 0 auto",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <button
          type="button"
          onClick={() => setRailPersist(!railOpen)}
          // 四栏：toggle 管最左域导航（160 ↔ 56 icon-only）；其余栏数管左栏（内联/抽屉）。
          title={
            cols === 4
              ? railOpen
                ? tr("收起导航")
                : tr("展开导航")
              : railOpen
                ? tr("收起左栏")
                : tr("展开左栏")
          }
          aria-label={
            cols === 4
              ? railOpen
                ? tr("收起导航")
                : tr("展开导航")
              : railOpen
                ? tr("收起左栏")
                : tr("展开左栏")
          }
          style={{
            width: 44,
            height: 44,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            border: `1px solid ${t.border}`,
            background: railOpen ? t.hoverBg : "transparent",
            color: t.textSecondary,
            borderRadius: 8,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <MenuIcon size={16} />
        </button>
        <span
          style={{
            fontWeight: 700,
            fontSize: 15,
            color: t.text,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
          }}
        >
          {tr(SECTION_TITLE[section])}
          {crumbSegs.length ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
                fontWeight: 400,
                fontSize: 12,
                color: t.textSecondary,
                minWidth: 0,
                overflow: "hidden",
              }}
            >
              <span style={{ flexShrink: 0 }}>/</span>
              {crumbSegs.map((s, i) => (
                <React.Fragment key={i}>
                  {i > 0 ? <span style={{ flexShrink: 0 }}>→</span> : null}
                  {s.onClick ? (
                    <button
                      type="button"
                      onClick={s.onClick}
                      style={{
                        height: 44,
                        padding: "0 6px",
                        border: "none",
                        background: "transparent",
                        color: t.textSecondary,
                        fontSize: 12,
                        cursor: "pointer",
                        borderRadius: 6,
                        maxWidth: 140,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flexShrink: 1,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = t.hoverBg;
                        e.currentTarget.style.color = t.text;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "transparent";
                        e.currentTarget.style.color = t.textSecondary;
                      }}
                    >
                      {s.label}
                    </button>
                  ) : (
                    <span
                      style={{
                        color: t.text,
                        fontWeight: 600,
                        maxWidth: 140,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flexShrink: 1,
                      }}
                    >
                      {s.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </span>
          ) : null}
        </span>
        <div style={{ flex: 1 }} />
        <span style={{ color: t.textSecondary, fontSize: 11, flexShrink: 0 }}>
          {tr("自动刷新 30 秒")}
        </span>
        {isAdmin === false ? (
          <antd.Button
            size="small"
            type="text"
            onClick={() => setCatalogOpen(true)}
          >
            {tr("平台模型目录")}
          </antd.Button>
        ) : null}
        {consistency === "strong" ? (
          <span
            style={{ color: "#52c41a", fontSize: 11, flexShrink: 0 }}
            title={tr("最近一次写后强读已通过上游一致性复核")}
          >
            {tr("已同步（强一致）")}
          </span>
        ) : null}
        {onRefreshTree || onRefreshAdmin ? (
          <antd.Button
            type="text"
            size="small"
            icon={<ReloadIcon />}
            loading={Boolean(treeLoading) || Boolean(adminLoading)}
            onClick={() => {
              void onRefreshTree?.();
              void onRefreshAdmin?.();
            }}
          >
            {tr("刷新")}
          </antd.Button>
        ) : null}
      </header>

      {l2Active ? (
        // ── L2 二级页：竖屏 1 栏详情 / 集群日志·审计覆盖中+右 ──
        <div
          className={l2Dir === "push" ? "wb-l2-push" : l2Dir === "pop" ? "wb-l2-pop" : undefined}
          style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column" }}
        >
          <div
            style={{
              flex: "0 0 auto",
              display: "flex",
              alignItems: "center",
              gap: 4,
              paddingBottom: 6,
            }}
          >
            {/* 「←」44px 命中区（方案 §3.3 竖屏返回）。 */}
            <button
              type="button"
              onClick={onL2Back}
              aria-label={tr("返回")}
              title={tr("返回")}
              style={{
                width: 44,
                height: 44,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "none",
                background: "transparent",
                color: t.text,
                fontSize: 18,
                cursor: "pointer",
                borderRadius: 8,
                flexShrink: 0,
              }}
            >
              ←
            </button>
            <span
              style={{
                fontWeight: 600,
                fontSize: 14,
                color: t.text,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0,
              }}
            >
              {l2Title}
            </span>
          </div>
          <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden" }}>
            {renderSection(l2Variant)}
          </div>
        </div>
      ) : isFullPage ? (
        // ── P0-B item4：全页域（知识库/模型/自检/配置/产物管理）单栏铺满；
        // 域导航 rail 保留（≥3 栏展开时内联成第一列；窄屏走抽屉）──
        <div
          style={{
            flex: "1 1 auto",
            minHeight: 0,
            display: "grid",
            gap: 12,
            gridTemplateColumns:
              cols >= 2 && railOpen ? "200px minmax(400px, 1fr)" : "minmax(400px, 1fr)",
          }}
        >
          {cols >= 2 && railOpen ? (
            <div style={paneStyle}>
              <ManageRail
                section={section}
                onSelect={setSection}
                isAdmin={isAdmin}
                capabilities={controllerCapabilities}
              />
            </div>
          ) : null}
          <div style={paneStyle}>{renderFullPage()}</div>
        </div>
      ) : cols >= 2 ? (
        // ── 2/3/4 栏：中栏 + 右栏（3 栏 wide 且展开时左栏内联成第三列；
        // 4 栏域导航恒内联成第一列（收起 56 icon-only），L1 列表列常显；
        // 集群/CRD 域 4 栏无右栏（16.27 A / 16.28）——mid 占最后一列）──
        <div
          className={l2Dir === "push" ? "wb-l2-push" : l2Dir === "pop" ? "wb-l2-pop" : undefined}
          style={{
            flex: "1 1 auto",
            minHeight: 0,
            display: "grid",
            gap: 12,
            gridTemplateColumns: gridTemplate,
          }}
        >
          {cols === 4 || cols === 3 && railOpen ? (
            <div style={paneStyle}>
              <ManageRail
                section={section}
                onSelect={setSection}
                collapsed={cols === 4 && !railOpen}
                isAdmin={isAdmin}
                capabilities={controllerCapabilities}
              />
            </div>
          ) : null}
          {showL1(section, cols) ? <div style={paneStyle}>{renderSection("l1")}</div> : null}
          <div style={paneStyle}>{renderSection("mid")}</div>
          {sectionNoRight ? null : (
            <div style={paneStyle}>{renderSection("right")}</div>
          )}
        </div>
      ) : (
        // ── 1 栏 L1：中栏全宽 ──
        <div style={{ flex: "1 1 auto", minHeight: 0, ...paneStyle }}>{renderSection("mid")}</div>
      )}

      {/* 左栏抽屉（medium/narrow：展开态 = 覆盖层；域切换后自动收起） */}
      {cols < 3 ? (
        <antd.Drawer
          placement="left"
          width={264}
          open={railOpen}
          onClose={() => setRailPersist(false)}
          title={tr("管理")}
          styles={{ body: { padding: "12px 8px", background: t.bg } }}
        >
          <ManageRail
            section={section}
            onSelect={(s) => {
              setSection(s);
              setRailPersist(false);
            }}
            isAdmin={isAdmin}
            capabilities={controllerCapabilities}
          />
        </antd.Drawer>
      ) : null}

      {catalogOpen ? (
        <antd.Drawer
          open={catalogOpen}
          onClose={() => setCatalogOpen(false)}
          width="90vw"
          title={tr("平台模型目录")}
        >
          <ModelCatalogPanel />
        </antd.Drawer>
      ) : null}
    </div>
  );
}

// 面板级 memo——父级（WorkbenchPage）重渲染且 props 无变化时跳过
//（沿用旧 WorkerManage 的 memo 模式；activeRef 为稳定 ref 不击穿）。
export default React.memo(ManagePage);
