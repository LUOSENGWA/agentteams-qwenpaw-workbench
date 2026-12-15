// 0.5.2-beta7.2 缺陷3 第二轮：产物页 MFGraph 真实 API（lead 端点表
// B27-3/B28，d41 实机全验证）。beta7.1 的猜测路径（projects/{id}/tree、
// workspaces 列表、snapshots/{id}/manifest、workspaces/{id}/files/{path}）
// 在模块 0.1.0 全部不存在（404 "no such endpoint"）→ 整体重写。双平面
// （controller 项目产物列表 + Matrix 房间媒体扫描 fallback）维持退役——
// MFGraph 面未接通/不可用时诚实降级（横幅分类原因 + detail 证据）。
//
// 数据链（端点表全文见 api/domains/mfgraph.ts 头注）：
//   项目清单 = fetchWorkflowProjects()（工作流快照——活数据源，空名单
//              守卫由上游承担，本组件零特判）
//   项目树   = GET /mfgraph/events?project_uid=<P>（分页发现面）→
//              按 data.workspace_id 归组 → head 推导（branch_updated
//              优先、commit_created 退路）→ 合成子项目（无子项目端点）
//   display_name = 首次展开懒加载 GET /workspaces/{ws}?project_uid=<P>
//              （模块级缓存，失败保占位名）
//   文件列表 = GET /snapshots/{head}/tree（递归 + next_cursor，展开/
//              选中懒加载，在途去重）
//   文件内容 = GET /snapshots/{head}/file?path=&project_uid=<P>
//              （RAW 内容：文本内联预览 / 二进制 dataUrl 预览+下载）
//   房间产物 = rooms prop 房间 ↔ 项目房间映射（source_room_id /
//              project_room_id / 任务房）→ 绑定项目的 MFGraph 树；
//              未绑定房间诚实标注。
//   项目作用域模式（传入 project prop）= 调用方已加载的项目对象直接 seed
//              events=[project]（零 fetchWorkflowProjects 请求）；探测/取树/
//              房间映射/图形子视图均自然只覆盖该项目。
//              beta9.35 F-R1：房间组再过滤 = 本项目权威房间 id（controller
//              GET /projects/{id}/rooms；端点未部署/未取回落写端字段派生）
//              ∩ 账号已加入房间（越 scope 房间不再出现在项目作用域树）；
//              F-R2：面板宽 <460px 钻入式单栏（树列默认 260 + 右栏最小 240
//              > rail 默认 320 → 两栏必塌陷）。
// beta9.46 TOPO-Q4：L2 团队 scope（visibleTeamIds prop）= 全局模式项目清单
//              + 团队选项按 accessibleTeams 过滤（无团队归属项目 fail-closed
//              排除；MFGraph events 无团队维度 → 过滤只落在项目清单层）。
import { BoxIcon, WarnIcon } from "./icons";
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { FilePreview, type PreviewFile } from "./FilePreview";
import {
  fetchWorkflowProjects,
  probeMfgraph,
  fetchMfProjectTree,
  fetchMfWorkspaceFiles,
  fetchMfWorkspace,
  fetchMfFile,
  rememberWsName,
  cachedWsName,
  type WorkflowEvent,
  type MfgraphProbe,
  type MfProjectTree,
  type MfWorkspace,
} from "../api";
import { invalidateTags } from "../requestCache";
import { normalizeRoomId } from "../lib/projectRooms";
import type { ProjectRoomsResponse } from "../api";
import { useWbViewport } from "../WbViewportContext";
import { PRIMARY, kindOf, type FileEntry } from "./ArtifactsShared";
import { FileListBlock } from "./ArtifactsFileList";
import { useTreeColWidth } from "./ArtifactsTreeCol";
import { MfGitGraph } from "./MfGitGraph";
import { filterByTeamScope, teamScopeOptions } from "../lib/artifactScope";
import {
  isProjectArchived,
  useProjectOrg,
  UNGROUPED_GROUP_ID,
} from "../lib/projectOrg";
import {
  useProjectSortSettings,
  writeProjectSort,
  type ProjectSort,
} from "../lib/projectSort";
import { orderProjectDisplay } from "../lib/projectViewOrder";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;
const icons = (host.antdIcons || {}) as Record<string, ReactNS.ComponentType>;
const EmptyIcon = (() => null) as unknown as ReactNS.FC<Record<string, unknown>>;
const pick = (name: string): ReactNS.FC<Record<string, unknown>> =>
  (icons[name] as ReactNS.FC<Record<string, unknown>>) || EmptyIcon;
const ReloadIcon = pick("ReloadOutlined");
const LeftIcon = pick("LeftOutlined");

interface ArtifactsProps {
  rooms?: { room_id: string; name: string }[];
  onBack?: () => void;
  /** 项目作用域模式：传入 project = events 直接 seed 为 [project]（零
   * fetchWorkflowProjects 请求，项目对象由调用方已加载传入），探测/取树/
   * 房间映射/图形子视图均只覆盖该项目；undefined/null = 全局模式（全项目
   * 列表 + 团队筛选 + 逐项目树，现状行为）。 */
  project?: WorkflowEvent | null;
  /** 项目作用域权威房间列表（controller GET /projects/{id}/rooms，与中栏
   * 「项目房间」同源）。null = 端点未部署 / undefined = 尚未取（两者均回落
   * 项目对象写端字段派生）；project-scope 模式下过滤房间组 = 项目权威房间
   * ∩ 账号已加入房间（rooms prop）。 */
  projectRooms?: ProjectRoomsResponse | null;
  /** MFGraph 定位聚焦（P4 节点详情产物→MFGraph link）：自动选中 wsId 对应的工作区
   * 行（与工作区汇总表行点同路径：selectedKey → 既有 effect 懒载文件清单）。
   * 项目树未载时等树到达后应用；应用一次，后续树更新不再重复应用。 */
  focus?: { wsId: string; path?: string } | null;
  /** beta9.46 TOPO-Q4：L2（Matrix 登录路径）团队 scope = accessibleTeams 团队
   * id 集合（controller /me 语义；命名空间 = controller 团队 id，与
   * WorkflowEvent.team_id ← 项目 owner_team_id 同源）。undefined = 无限制
   * （L1 全局 scope）。defined = 全局模式项目列表 + 团队选项只过滤在该集合内
   * （无团队归属项目 = fail-closed 排除）；项目作用域模式调用方上下文已定项目，
   * 不受影响。MFGraph events API 无团队维度（project_uid-scoped，实施时实证）
   * → 团队过滤只能落在项目清单层。 */
  visibleTeamIds?: string[];
}

// 树节点 key（:: 分隔——项目/工作区 id 可能含 : 与 -，裸 : 切分会歧义）
const K_ROOT = "mf";
const kProj = (pid: string) => "mf:proj::" + pid;
const kSp = (pid: string, sid: string) => "mf:sp::" + pid + "::" + sid;
const kWs = (pid: string, wid: string) => "mf:ws::" + pid + "::" + wid;
const K_ROOMS = "mf:rooms";
const kRoom = (rid: string) => "mf:room::" + rid;

interface TreeState {
  tree?: MfProjectTree;
  error?: string;
  loading?: boolean;
}
interface WsState {
  files?: FileEntry[];
  loading?: boolean;
  error?: string;
}
interface WsRow {
  key: string;
  ws: MfWorkspace;
  sp: string;
  pid: string;
}

type MfTreeNode = {
  key: string;
  title: ReactNS.ReactNode;
  children?: MfTreeNode[];
  isLeaf?: boolean;
};

function Artifacts(props: ArtifactsProps) {
  const t = useThemeColors();
  const tr = useT();
  const { rooms = [], onBack, project, projectRooms, focus, visibleTeamIds } = props;

  const [events, setEvents] = React.useState<WorkflowEvent[] | null>(null);
  const [probe, setProbe] = React.useState<MfgraphProbe | null>(null);
  const [treeByProject, setTreeByProject] = React.useState<
    Record<string, TreeState>
  >({});
  const [wsFiles, setWsFiles] = React.useState<Record<string, WsState>>({});
  const [selectedKey, setSelectedKey] = React.useState<string>(K_ROOT);
  const [expandedKeys, setExpandedKeys] = React.useState<ReactNS.Key[]>([
    K_ROOT,
  ]);
  const [teamFilter, setTeamFilter] = React.useState<string>("all");
  const [preview, setPreview] = React.useState<PreviewFile | null>(null);
  const [busy, setBusy] = React.useState(false);
  // beta9.31 T7：产物 tab 内子视图——树（现状）/ 图形（MFGraph git 风格图）。
  // graphTick = 手动刷新节拍（图形子视图按 pull 模型随刷新重拉事件）。
  const [subView, setSubView] = React.useState<"tree" | "graph">("tree");
  const [graphTick, setGraphTick] = React.useState(0);
  // beta9.123：产物树与项目左栏共用同一份 projectOrg 分组 / 归档（同步）。
  const org = useProjectOrg();
  // 项目排序/自定义顺序/组内顺序与项目左栏、首页总图共用同一份持久化设置。
  const { sort: projSort, customOrder, groupOrders } = useProjectSortSettings();
  const [orgTab, setOrgTab] = React.useState<"active" | "archived">("active");
  const { narrow } = useWbViewport();
  // 窄屏 drill-in——点节点 = 钻进右栏（整宽）+ ← 返回，与聊天同心智。
  const [listOpen, setListOpen] = React.useState(false);
  // 在途去重（展开/选中双触发不重复请求 manifest）。
  const inflight = React.useRef<Set<string>>(new Set());
  // 左栏（产物树）宽度可拖拽——200–480px（话题面板同款）。
  const {
    w: treeColW,
    dragging: treeColDragging,
    ref: treeColRef,
    onDown: onTreeColDown,
  } = useTreeColWidth();
  // beta9.35 F-R2：面板实际宽度（非 viewport）决定两栏能否共存——树列最小
  // 200 + 分隔 20 + 右栏最小 240 = 460px，低于走钻入式单栏（viewport narrow
  // 判定对「宽视口 + 窄 rail」无效：工作台 rail 面板默认 320px）。
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const [panelW, setPanelW] = React.useState(0);
  React.useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width || 0);
      setPanelW((prev) => (Math.abs(prev - w) > 1 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const panelNarrow = panelW > 0 && panelW < 460;

  // 项目房间映射（房间产物→项目）：source_room_id / project_room_id / 任务房
  const roomToProject = React.useMemo(() => {
    const m = new Map<string, WorkflowEvent>();
    for (const ev of events || []) {
      const ids: (string | undefined)[] = [
        ev.room_id,
        ev.projectRoomId,
        ...(ev.taskDetails || []).map((td) => td.room_id),
      ];
      for (const id of ids) {
        if (id && !m.has(id)) m.set(id, ev);
      }
    }
    return m;
  }, [events]);

  // 可见项目（排序 + 分组 + 团队筛选，纯前端，零后端改动）；项目作用域模式 =
  // 仅该项目（单一项目，团队筛选/项目排序控件不渲染）。顺序/分组与项目左栏、
  // 首页总图共用 orderProjectDisplay（含组顺序 + 组内顺序）。
  const projectDisplay = React.useMemo(() => {
    let list: WorkflowEvent[];
    if (project) {
      list = [project];
    } else {
      // beta9.46 TOPO-Q4：L2 团队 scope（fail-closed 语义见 src/lib/artifactScope.ts；
      // beta9.47 抽纯谓词供单测）。
      list = filterByTeamScope(events, visibleTeamIds);
      // 活跃/已归档 与项目左栏同源（projectOrg.archive）。
      list = list.filter((e) => (orgTab === "archived") === isProjectArchived(e.runId));
      if (teamFilter !== "all")
        list = list.filter((e) => e.team_id === teamFilter);
    }
    return orderProjectDisplay(
      list,
      projSort,
      customOrder,
      groupOrders,
      org,
    );
  }, [
    events,
    projSort,
    customOrder,
    groupOrders,
    teamFilter,
    project,
    visibleTeamIds,
    orgTab,
    org,
  ]);
  const visibleProjects = projectDisplay.order;

  // beta9.46 TOPO-Q4：L2 团队 scope = 团队选项同样收窄到可见集合（不出现
  // 「看得到选不了」；谓词 = src/lib/artifactScope.ts，beta9.47 抽纯函数）。
  const teamOptions = React.useMemo(
    () => teamScopeOptions(events, visibleTeamIds),
    [events, visibleTeamIds],
  );

  const loadTree = React.useCallback((pid: string, title?: string) => {
    setTreeByProject((m) => ({ ...m, [pid]: { loading: true } }));
    return fetchMfProjectTree(pid, title || pid)
      .then((tree) =>
        setTreeByProject((m) => ({ ...m, [pid]: { tree } })),
      )
      .catch((e: unknown) => {
        const err = e as { detail?: string };
        setTreeByProject((m) => ({
          ...m,
          [pid]: {
            error:
              err.detail || (e instanceof Error ? e.message : String(e)),
          },
        }));
      });
  }, []);

  // 主加载：项目快照 + MFGraph 可用性探测 → 逐项目取树（互不拖垮）。
  // 项目作用域模式 = events 直接 seed 为 [project]（零项目列表请求，
  // 项目对象由调用方已加载传入），仅对该项目探测 + 取树。
  const refresh = React.useCallback(async (force = false) => {
    setGraphTick((n) => n + 1);
    setTreeByProject({});
    setWsFiles({});
    inflight.current.clear();
    if (project) {
      setEvents([project]);
      const pr = await probeMfgraph(project.runId, force);
      setProbe(pr);
      if (pr.available) {
        await loadTree(project.runId, project.title || project.runId);
      }
      return;
    }
    if (force) invalidateTags(["projects"]);
    const proj = await fetchWorkflowProjects(force);
    setEvents(proj.events);
    // 探针 = 项目上下文（无租户级探针端点）：以首个项目为探针载体；
    // 无项目 = 无需探测（不显横幅，空列表即状态）。
    const pids = Array.from(
      new Set((proj.events || []).map((e) => e.runId)),
    ).slice(0, 50);
    if (pids.length === 0) {
      setProbe({ available: true });
      return;
    }
    const pr = await probeMfgraph(pids[0], force);
    setProbe(pr);
    if (!pr.available) return;
    await Promise.all(
      pids.map((pid) => {
        const ev = (proj.events || []).find((e) => e.runId === pid);
        return void loadTree(pid, ev?.title || pid);
      }),
    );
  }, [loadTree, project]);

  React.useEffect(() => {
    void refresh(false);
  }, [refresh]);

  // 团队筛选变化 → 仅补取新增项目树（不整体重刷）
  const probeAvailable = probe ? probe.available : false;
  React.useEffect(() => {
    if (events === null || !probeAvailable) return;
    const need = visibleProjects
      .map((e) => e.runId)
      .filter((pid) => !treeByProject[pid]);
    if (need.length === 0) return;
    void Promise.all(
      need.map((pid) => {
        const ev = (events || []).find((e) => e.runId === pid);
        return void loadTree(pid, ev?.title || pid);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamFilter, probeAvailable]);

  // 0.5.2-beta9.9 D5：首次加载默认选中第一个项目（此前主区恒为「从左侧选择
  // 一个项目或房间」提示 = 首屏空白）。仅在未选中过（selectedKey === K_ROOT）
  // 时触发 = 不覆盖用户后续手动选择。
  React.useEffect(() => {
    if (selectedKey !== K_ROOT || !project) return;
    const first = visibleProjects[0];
    if (first?.runId) {
      setSelectedKey(kProj(first.runId));
      setListOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleProjects, project]);

  // workspace 文件（head 快照树）懒加载：展开或选中即触发；在途去重。
  // 0.5.2-beta7.2：文件 = GET /snapshots/{head}/tree（递归扁平）；无
  // head（无产物事件）= 诚实空列表；并行懒加载 display_name（缓存）回填树名。
  const ensureWsFiles = React.useCallback(
    (ws: MfWorkspace, pid: string, projectTitle: string, spTitle: string) => {
      const st = wsFiles[ws.id];
      if (st?.files || st?.loading || inflight.current.has(ws.id)) return;
      inflight.current.add(ws.id);
      setWsFiles((m) => ({ ...m, [ws.id]: { loading: true } }));
      fetchMfWorkspaceFiles(pid, ws.headSnapshotId || "")
        .then((entries) => {
          const files: FileEntry[] = entries.map((fe) => ({
            key: "mf:file::" + ws.id + "::" + fe.path,
            name: fe.name,
            kind: kindOf(fe.name),
            size: fe.size,
            source:
              spTitle && spTitle !== projectTitle
                ? projectTitle + " / " + spTitle
                : projectTitle,
            time: 0,
            sender: "MFGraph",
            mfgraph: {
              wsId: ws.id,
              projectId: pid,
              snapshotId: ws.headSnapshotId || "",
              path: fe.path,
            },
          }));
          setWsFiles((m) => ({ ...m, [ws.id]: { files } }));
        })
        .catch((e: unknown) => {
          const err = e as { detail?: string };
          setWsFiles((m) => ({
            ...m,
            [ws.id]: {
              error:
                err.detail || (e instanceof Error ? e.message : String(e)),
            },
          }));
        })
        .finally(() => {
          inflight.current.delete(ws.id);
        });
      // display_name 懒加载（模块级缓存；静默容错——名称保占位）
      if (!cachedWsName(ws.id)) {
        void fetchMfWorkspace(ws.id, pid)
          .then((info) => {
            if (!info.displayName) return;
            rememberWsName(ws.id, info.displayName);
            setTreeByProject((m) => {
              const st2 = m[pid];
              if (!st2?.tree) return m;
              let changed = false;
              const tree = {
                ...st2.tree,
                subprojects: st2.tree.subprojects.map((sp) => ({
                  ...sp,
                  workspaces: sp.workspaces.map((w) => {
                    if (w.id !== ws.id) return w;
                    changed = true;
                    return { ...w, name: info.displayName };
                  }),
                })),
              };
              return changed ? { ...m, [pid]: { ...st2, tree } } : m;
            });
          })
          .catch(() => {
            /* 名称保占位 */
          });
      }
    },
    [wsFiles],
  );

  // P4 focus（产物→MFGraph 定位）= 自动选中对应工作区行（与工作区汇总表行点
  // 同路径：selectedKey → 下方既有 effect 懒载文件清单）。只应用一次——树
  // 刷新后重复应用会覆盖用户手动选择。
  const focusAppliedRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!focus || !project) return;
    const focusKey = focus.wsId + "|" + (focus.path || "");
    if (focusAppliedRef.current === focusKey) return;
    const pid = project.runId;
    const ts = treeByProject[pid]?.tree;
    if (!ts) return;
    for (const sp of ts.subprojects || []) {
      const ws = sp.workspaces.find((w) => w.id === focus.wsId);
      if (!ws) continue;
      focusAppliedRef.current = focusKey;
      setSelectedKey(kWs(pid, ws.id));
      setListOpen(true);
      return;
    }
  }, [focus, project, treeByProject]);

  // 选中 workspace → 确保文件已载（窄屏钻入 / 宽屏行点都走这里）
  // 键格式 mf:ws::PID::WID → split("::") = ["mf:ws", PID, WID]，
  // 故 parts[1] = PID、parts[2] = WID。
  React.useEffect(() => {
    if (!selectedKey.startsWith("mf:ws::")) return;
    const parts = selectedKey.split("::");
    const pid = parts[1] || "";
    const wid = parts[2] || "";
    const ts = treeByProject[pid]?.tree;
    for (const sp of ts?.subprojects || []) {
      const ws = sp.workspaces.find((w) => w.id === wid);
      if (ws) {
        void ensureWsFiles(ws, pid, ts?.title || pid, sp.title);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, treeByProject]);

  // ── 文件预览 / 下载（MFGraph 文件内容 API）────────────────
  const openMfFile = React.useCallback(
    async (f: FileEntry) => {
      if (!f.mfgraph) return;
      try {
        const fc = await fetchMfFile(
          f.mfgraph.snapshotId,
          f.mfgraph.projectId,
          f.mfgraph.path,
        );
        if (fc.content !== null) {
          setPreview({
            name: f.name,
            url: "",
            content: fc.content,
            size: fc.size,
          });
        } else if (isPreviewableImage(f.name, fc.contentType)) {
          setPreview({
            name: f.name,
            url: bytesToDataUrl(fc.bytes, fc.contentType),
            size: fc.size,
          });
        } else {
          antd.message.info(tr("二进制文件——暂不可内联预览，请下载查看"));
        }
      } catch (e: unknown) {
        const err = e as { detail?: string };
        antd.message.error(
          tr("文件加载失败：{d}", {
            d: (err.detail || (e instanceof Error ? e.message : String(e)))
              .slice(0, 120),
          }),
        );
      }
    },
    [tr],
  );

  const downloadMfFile = React.useCallback(
    async (f: FileEntry) => {
      if (!f.mfgraph) return;
      try {
        // 0.5.2-beta7.2：raw 内容 → 直接 Blob（content-type 来自响应头）。
        const fc = await fetchMfFile(
          f.mfgraph.snapshotId,
          f.mfgraph.projectId,
          f.mfgraph.path,
        );
        const blob = new Blob([fc.bytes], {
          type: fc.contentType || "application/octet-stream",
        });
        const objUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objUrl;
        a.download = f.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      } catch (e: unknown) {
        const err = e as { detail?: string };
        antd.message.error(
          tr("下载失败：{d}", {
            d: (err.detail || (e instanceof Error ? e.message : String(e)))
              .slice(0, 120),
          }),
        );
      }
    },
    [tr],
  );

  const onOpenFile = React.useCallback(
    (f: FileEntry) => {
      if (f.mfgraph) void openMfFile(f);
    },
    [openMfFile],
  );

  // ── 树构建（项目/子项目/工作区 + 房间组）──────────────────
  const treeData = React.useMemo<MfTreeNode[]>(() => {
    const nodes: MfTreeNode[] = [];
    // beta9.123：全局产物树项目节点先独立收集，再按 projectOrg 分组挂组头。
    const projNodes: MfTreeNode[] = [];
    for (const ev of visibleProjects) {
      const st = treeByProject[ev.runId];
      const kids: MfTreeNode[] = [];
      if (st?.tree) {
        let totalWs = 0;
        for (const sp of st.tree.subprojects) {
          totalWs += sp.workspaces.length;
          const wsKids: MfTreeNode[] = sp.workspaces.map((ws) => ({
            key: kWs(ev.runId, ws.id),
            title: (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <span style={{ overflowWrap: "anywhere", minWidth: 0 }}>
                  {ws.name}
                </span>
                {ws.branches && ws.branches.length > 0 ? (
                  <antd.Tag
                    style={{ margin: 0, fontSize: 10, lineHeight: "16px" }}
                  >
                    {ws.branches.length}
                  </antd.Tag>
                ) : null}
              </span>
            ),
          }));
          if (sp.workspaces.length === 0) continue;
          // 合成子项目（无子项目端点，id=项目自身）→ 工作区直接挂
          // 项目节点下，避免「项目名 → 项目名」冗余层级。
          if (sp.id === ev.runId) {
            kids.push(...wsKids);
          } else {
            kids.push({
              key: kSp(ev.runId, sp.id),
              title: sp.title,
              children: wsKids,
            });
          }
        }
        if (totalWs === 0) {
          // 事件面空（无 workspace 事件）= 诚实空态
          kids.push({
            key: "empty::" + ev.runId,
            title: (
              <span style={{ opacity: 0.65 }}>
                {tr("暂无工作区（MFGraph 无产物事件）")}
              </span>
            ),
            isLeaf: true,
          });
        }
      } else if (st?.loading) {
        kids.push({
          key: "loading::" + ev.runId,
          title: <span style={{ opacity: 0.5 }}>{tr("加载中…")}</span>,
          isLeaf: true,
        });
      } else if (st?.error) {
        kids.push({
          key: "err::" + ev.runId,
          title: (
            <span style={{ color: "#ff4d4f" }}>{tr("项目树不可用")}</span>
          ),
          isLeaf: true,
        });
      }
      const titleEl = (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
          }}
        >
          <span style={{ overflowWrap: "anywhere", fontWeight: 600, minWidth: 0 }}>
            {ev.title || ev.runId}
          </span>
        </span>
      );
      projNodes.push(
        kids.length > 0
          ? { key: kProj(ev.runId), title: titleEl, children: kids }
          : { key: kProj(ev.runId), title: titleEl, isLeaf: true },
      );
    }
    if (project) {
      nodes.push(...projNodes);
    } else {
      // 组头（与项目左栏分组一致：用户组 → 固定来源组 → 未分组，
      // 组顺序/组内顺序由 projectDisplay 统一给出）。
      const projectNodeByPid = new Map<string, MfTreeNode>();
      projNodes.forEach((n) => {
        const keyStr = String(n.key);
        if (keyStr.startsWith("mf:proj::")) projectNodeByPid.set(keyStr.slice("mf:proj::".length), n);
      });
      const groups: { id: string; name: string; fixed?: boolean; projects: WorkflowEvent[] }[] =
        projectDisplay.grouped
          ? projectDisplay.groups
          : [{ id: UNGROUPED_GROUP_ID, name: "未分组", projects: visibleProjects }];
      groups.forEach((group) => {
        const kids = group.projects
          .map((ev) => projectNodeByPid.get(ev.runId))
          .filter((node): node is MfTreeNode => !!node);
        if (!kids.length) return;
        const name =
          group.fixed || group.id === UNGROUPED_GROUP_ID
            ? tr(group.name)
            : group.name;
        nodes.push({
          key: "mf:grp::" + group.id,
          title: (
            <span style={{ fontWeight: 600 }}>
              {name}（{kids.length}）
            </span>
          ),
          children: kids,
        });
      });
    }
    // 房间组（房间产物 = 绑定项目的 MFGraph 树）。
    // beta9.35 F-R1（v2）：项目作用域模式 = 当前项目权威房间 id（controller
    // GET /projects/{id}/rooms = 中栏「项目房间」同源写端字段）∩ 账号已加入
    // 房间（rooms prop 已过用户 ACL）。端点未部署（null）或尚未取（undefined）
    // = 回落项目对象写端字段派生（room_id / projectRoomId /
    // taskDetails[].room_id）。无交集房间 = 不推 K_ROOMS 节点（诚实：如非成员
    // 账号未获邀请进 seed source 房 → 房间组缺席而非越 scope 列表）。
    let scopedRooms = rooms;
    if (project) {
      const ids = new Set<string>();
      const addRid = (id?: string | null) => {
        const n = normalizeRoomId(id);
        if (n) ids.add(n);
      };
      if (projectRooms && projectRooms.rooms.length > 0) {
        for (const rm of projectRooms.rooms) addRid(rm.room_id);
      } else {
        addRid(project.room_id);
        addRid(project.projectRoomId);
        for (const td of project.taskDetails || []) addRid(td.room_id);
      }
      scopedRooms =
        ids.size > 0
          ? rooms.filter((r) => ids.has(normalizeRoomId(r.room_id)))
          : [];
    }
    const roomKids: MfTreeNode[] = scopedRooms.map((r) => {
      const ev = roomToProject.get(r.room_id);
      return {
        key: kRoom(r.room_id),
        title: (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              minWidth: 0,
            }}
          >
            <span style={{ overflowWrap: "anywhere", minWidth: 0 }}>
              {r.name || r.room_id.slice(0, 16)}
            </span>
            {ev ? (
              <span style={{ fontSize: 10, opacity: 0.55 }}>
                {ev.title || ev.runId}
              </span>
            ) : (
              <antd.Tag
                style={{ margin: 0, fontSize: 10, lineHeight: "16px" }}
              >
                {tr("未绑定")}
              </antd.Tag>
            )}
          </span>
        ),
        isLeaf: true,
      };
    });
    if (roomKids.length > 0) {
      nodes.push({
        key: K_ROOMS,
        title: (
          <span style={{ fontWeight: 600 }}>
            {tr("房间（{n}）", { n: roomKids.length })}
          </span>
        ),
        children: roomKids,
      });
    }
    return [
      {
        key: K_ROOT,
        title: (
          <span style={{ fontWeight: 700 }}>
            <BoxIcon
              size={13}
              style={{ marginRight: 6, verticalAlign: "-2px" }}
            />
            {tr("MFGraph 产物")}
          </span>
        ),
        children: nodes,
      },
    ];
  }, [projectDisplay, visibleProjects, treeByProject, rooms, roomToProject, probe, project, projectRooms, tr]);

  // 组头默认展开 → 项目节点首屏仍可见（不把项目藏进折叠组）。
  React.useEffect(() => {
    if (project) return;
    const keys = [
      K_ROOT,
      ...projectDisplay.groups.map((g) => "mf:grp::" + g.id),
      "mf:grp::__none__",
    ];
    setExpandedKeys((prev) => Array.from(new Set([...prev, ...keys])));
  }, [project, projectDisplay]);

  const onTreeExpand = React.useCallback(
    (keys: ReactNS.Key[]) => {
      setExpandedKeys(keys);
      // 展开的 workspace 节点 → 懒载文件清单
      for (const k of keys) {
        const ks = String(k);
        if (!ks.startsWith("mf:ws::")) continue;
        // 键格式 mf:ws::PID::WID → parts[1] = PID、parts[2] = WID。
        const parts = ks.split("::");
        const pid = parts[1] || "";
        const wid = parts[2] || "";
        const t2 = treeByProject[pid]?.tree;
        for (const sp of t2?.subprojects || []) {
          const ws = sp.workspaces.find((w) => w.id === wid);
          if (ws) {
            void ensureWsFiles(ws, pid, t2?.title || pid, sp.title);
            break;
          }
        }
      }
    },
    [treeByProject, ensureWsFiles],
  );

  // 选中项目/子项目 → 顺带展开（旧版「点行无展开反馈」教训）
  const onTreeSelect = React.useCallback((keys: ReactNS.Key[]) => {
    const key = String(keys[0] || K_ROOT);
    setSelectedKey(key);
    if (key.startsWith("mf:grp::")) {
      setExpandedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      return;
    }
    setListOpen(true);
    if (key.startsWith("mf:proj::") || key.startsWith("mf:sp::")) {
      setExpandedKeys((prev) =>
        prev.includes(key) ? prev : [...prev, key],
      );
    }
  }, []);

  // ── 右栏数据（工作区汇总表 / 文件列表 / 提示）─────────────
  const rightCtx = React.useMemo(() => {
    if (selectedKey === K_ROOT || selectedKey === K_ROOMS) {
      return {
        kind: "hint" as const,
        note: tr("从左侧选择一个项目或房间"),
      };
    }
    if (selectedKey.startsWith("mf:proj::")) {
      // 键格式 mf:proj::PID → parts[1] = PID。
      const pid = selectedKey.split("::")[1] || "";
      const ev = (events || []).find((e) => e.runId === pid);
      const ts = treeByProject[pid]?.tree;
      const rows: WsRow[] = [];
      for (const sp of ts?.subprojects || []) {
        for (const ws of sp.workspaces) {
          rows.push({ key: kWs(pid, ws.id), ws, sp: sp.title, pid });
        }
      }
      return {
        kind: "workspaces" as const,
        title: ev?.title || pid,
        rows,
      };
    }
    if (selectedKey.startsWith("mf:sp::")) {
      // 键格式 mf:sp::PID::SID → parts[1] = PID、parts[2] = SID。
      const parts = selectedKey.split("::");
      const pid = parts[1] || "";
      const sid = parts[2] || "";
      const ts = treeByProject[pid]?.tree;
      const sp = (ts?.subprojects || []).find((x) => x.id === sid);
      const rows: WsRow[] = (sp?.workspaces || []).map((ws) => ({
        key: kWs(pid, ws.id),
        ws,
        sp: sp?.title || "",
        pid,
      }));
      return { kind: "workspaces" as const, title: sp?.title || sid, rows };
    }
    if (selectedKey.startsWith("mf:ws::")) {
      // 键格式 mf:ws::PID::WID → parts[1] = PID、parts[2] = WID。
      const parts = selectedKey.split("::");
      const pid = parts[1] || "";
      const wid = parts[2] || "";
      const st = wsFiles[wid];
      const ev = (events || []).find((e) => e.runId === pid);
      return {
        kind: "files" as const,
        title: wid.slice(0, 12),
        files: st?.files || [],
        loading: st?.loading || false,
        error: st?.error || "",
        projectTitle: ev?.title || pid,
      };
    }
    if (selectedKey.startsWith("mf:room::")) {
      // 键格式 mf:room::RID → parts[1] = RID。
      const rid = selectedKey.split("::")[1] || "";
      const ev = roomToProject.get(rid);
      if (!ev) {
        return {
          kind: "hint" as const,
          note: tr("该房间未绑定 MFGraph 项目——无法列出产物"),
        };
      }
      const ts = treeByProject[ev.runId]?.tree;
      const rows: WsRow[] = [];
      for (const sp of ts?.subprojects || []) {
        for (const ws of sp.workspaces) {
          rows.push({
            key: kWs(ev.runId, ws.id),
            ws,
            sp: sp.title,
            pid: ev.runId,
          });
        }
      }
      return {
        kind: "workspaces" as const,
        title: ev.title || ev.runId,
        rows,
      };
    }
    return {
      kind: "hint" as const,
      note: tr("从左侧选择一个项目或房间"),
    };
  }, [selectedKey, events, treeByProject, wsFiles, roomToProject, tr]);

  const rightTitle =
    rightCtx.kind === "workspaces"
      ? rightCtx.title
      : rightCtx.kind === "files"
        ? rightCtx.projectTitle
        : tr("MFGraph 产物");

  // 工作区汇总表（项目 / 子项目 / 绑定房间选中时）
  const workspaceTable =
    rightCtx.kind !== "workspaces" ? null : rightCtx.rows.length === 0 ? (
      <antd.Empty
        description={
          probe && !probe.available
            ? tr("MFGraph 未接通——工作区列表不可用")
            : tr("该项目暂无工作区")
        }
      />
    ) : (
      <antd.Table
        rowKey="key"
        size="small"
        pagination={false}
        scroll={{ x: 460 }}
        dataSource={rightCtx.rows}
        onRow={(row: WsRow) => ({
          onClick: () => {
            setSelectedKey(row.key);
            setListOpen(true);
            const ev = (events || []).find((e) => e.runId === row.pid);
            void ensureWsFiles(
              row.ws,
              row.pid,
              ev?.title || row.pid,
              row.sp,
            );
          },
          style: { cursor: "pointer" },
        })}
        columns={[
          { title: tr("工作区"), dataIndex: "ws", render: (ws: MfWorkspace) => ws.name },
          {
            title: tr("子项目"),
            dataIndex: "sp",
            render: (v: string) => v || "—",
          },
          {
            title: tr("分支"),
            dataIndex: "ws",
            width: 90,
            render: (ws: MfWorkspace) =>
              ws.branches && ws.branches.length
                ? ws.branches.join(", ")
                : "—",
          },
          {
            title: tr("文件数"),
            dataIndex: "ws",
            width: 80,
            render: (ws: MfWorkspace) => {
              const st = wsFiles[ws.id];
              return st?.files
                ? st.files.length
                : st?.loading
                  ? "…"
                  : "—";
            },
          },
        ]}
      />
    );

  // 文件列表（workspace 选中时）
  const filesTable =
    rightCtx.kind !== "files" ? null : rightCtx.loading ? (
      <div style={{ padding: 24, textAlign: "center" }}>
        <antd.Spin />
      </div>
    ) : rightCtx.error ? (
      <antd.Alert
        type="warning"
        showIcon
        message={tr("文件列表加载失败")}
        description={rightCtx.error}
      />
    ) : (
      <FileListBlock
        visibleFiles={rightCtx.files}
        selectedKey={selectedKey}
        narrow={narrow}
        onOpen={onOpenFile}
        onDownload={downloadMfFile}
      />
    );

  // 右栏主体（宽屏右栏 / 窄屏钻入共用）
  const rightBody = (
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
      {rightCtx.kind === "hint" ? (
        <antd.Empty description={rightCtx.note} />
      ) : (
        <>
          {workspaceTable}
          {filesTable}
        </>
      )}
    </div>
  );

  // 项目作用域模式的作用域标签（树区顶部——让作用域可见；全局模式不渲染）。
  const scopeTag = project ? (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontSize: 12,
        color: t.textSecondary,
        minWidth: 0,
      }}
    >
      <BoxIcon size={12} style={{ flexShrink: 0 }} />
      <span
        style={{
          fontWeight: 600,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {project.title || project.runId}
      </span>
      <antd.Tag style={{ margin: 0, flexShrink: 0 }}>
        {tr("项目作用域")}
      </antd.Tag>
    </div>
  ) : null;

  // 项目内产物：选中项目（或项目作用域右栏）后不再显示左侧项目/工作区树，
  // 主区直接展示该项目的产物；全局管理页提供返回项目列表，项目右栏提供返回工作区。
  const projectFocused =
    Boolean(project) ||
    (!project &&
      (selectedKey.startsWith("mf:proj::") ||
        selectedKey.startsWith("mf:sp::") ||
        selectedKey.startsWith("mf:ws::") ||
        selectedKey.startsWith("mf:room::")));
  const focusedProjectUID = project
    ? project.runId
    : selectedKey.startsWith("mf:proj::") ||
        selectedKey.startsWith("mf:sp::") ||
        selectedKey.startsWith("mf:ws::")
      ? selectedKey.split("::")[1] || ""
      : selectedKey.startsWith("mf:room::")
        ? roomToProject.get(selectedKey.split("::")[1] || "")?.runId || ""
        : "";
  const focusedWorkspaceName = React.useMemo(() => {
    if (!selectedKey.startsWith("mf:ws::")) return "";
    const parts = selectedKey.split("::");
    const pid = parts[1] || "";
    const wid = parts[2] || "";
    for (const sp of treeByProject[pid]?.tree?.subprojects || []) {
      const ws = sp.workspaces.find((w) => w.id === wid);
      if (ws) return ws.name || wid.slice(0, 12);
    }
    return wid.slice(0, 12);
  }, [selectedKey, treeByProject]);
  const projectFocusTitle = project
    ? focusedWorkspaceName || ""
    : focusedProjectUID
      ? rightTitle
      : "";
  const projectBackButton = projectFocused ? (
    project ? (
      selectedKey !== kProj(project.runId) ? (
        <antd.Button
          icon={<LeftIcon />}
          size="small"
          type="text"
          onClick={() => setSelectedKey(kProj(project.runId))}
        >
          {tr("返回项目产物")}
        </antd.Button>
      ) : null
    ) : (
      <antd.Button
        icon={<LeftIcon />}
        size="small"
        type="text"
        onClick={() => {
          setSelectedKey(K_ROOT);
          setListOpen(false);
        }}
      >
        {tr("返回项目列表")}
      </antd.Button>
    )
  ) : null;

  // beta9.121：Tree/Graph 共用同一左栏——Graph 使用左树当前选中项目。
  const graphProjectId = React.useMemo(() => {
    if (selectedKey.startsWith("mf:proj::")) return selectedKey.slice("mf:proj::".length);
    const hit = (visibleProjects || []).find((p) => selectedKey.includes(p.runId));
    return hit?.runId || visibleProjects[0]?.runId || "";
  }, [selectedKey, visibleProjects]);

  return (
    // 高度链容器化（RoomChat 同款）：tabpane 定高 → 本根 flex 列 100%，
    // 内容区 flex:1 内滚（弃 calc(100vh-280px) 魔法值）。
    <div
      ref={panelRef}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        height: "100%",
        minWidth: 0,
      }}
    >
      {/* 顶栏：返回 + 标题 + 团队筛选 + 排序 + 刷新 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        {onBack ? (
          <antd.Button
            icon={<LeftIcon />}
            size="small"
            onClick={onBack}
            type="text"
          >
            {tr("返回")}
          </antd.Button>
        ) : null}
        <span style={{ fontWeight: 700, fontSize: 14 }}>{tr("产物")}</span>
        <antd.Tag color="orange" style={{ margin: 0 }}>
          MFGraph
        </antd.Tag>
        <antd.Segmented
          size="small"
          value={subView}
          onChange={(v: unknown) => setSubView(v === "graph" ? "graph" : "tree")}
          options={[
            { label: tr("树"), value: "tree" },
            { label: tr("图形"), value: "graph" },
          ]}
        />
        <span style={{ flex: 1 }} />
        {teamOptions.length > 1 ? (
          <antd.Select
            size="small"
            value={teamFilter}
            onChange={(v: unknown) => setTeamFilter(String(v))}
            style={{ width: 130 }}
            options={[
              { value: "all", label: tr("全部团队") },
              ...teamOptions.map((tm) => ({
                value: tm,
                label: tm.slice(0, 12),
              })),
            ]}
          />
        ) : null}
        {project ? null : (
          // 项目作用域模式 = 单一项目，排序无意义，不渲染。
          <antd.Select
            size="small"
            value={projSort}
            onChange={(v: unknown) => writeProjectSort(v as ProjectSort)}
            style={{ width: 112 }}
            options={[
              { value: "recent", label: tr("最近活跃") },
              { value: "name", label: tr("名称") },
              { value: "custom", label: tr("自定义") },
            ]}
          />
        )}
        {project ? null : (
          <antd.Segmented
            size="small"
            value={orgTab}
            onChange={(v: string | number) => setOrgTab(v as "active" | "archived")}
            options={[
              { label: tr("活跃"), value: "active" },
              { label: tr("已归档"), value: "archived" },
            ]}
          />
        )}
        <antd.Button
          icon={<ReloadIcon />}
          size="small"
          type="text"
          loading={busy}
          onClick={() => {
            setBusy(true);
            void refresh(true).finally(() => setBusy(false));
          }}
        >
          {tr("刷新")}
        </antd.Button>
      </div>

      {/* MFGraph 降级横幅——诚实：分类原因 + detail 证据（不静默空列表，
          也不再以房间附件扫描顶替正源）。 */}
      {probe && !probe.available ? (
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "flex-start",
            background: "color-mix(in srgb, " + PRIMARY + " 8%, transparent)",
            border:
              "1px solid color-mix(in srgb, " + PRIMARY + " 33%, transparent)",
            borderRadius: 8,
            padding: "8px 12px",
            fontSize: 12,
            color: t.text,
          }}
        >
          <WarnIcon size={14} style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>
              {unavailText(probe.reason, tr)}
            </div>
            {probe.detail ? (
              <div
                style={{
                  color: t.textSecondary,
                  marginTop: 2,
                  wordBreak: "break-all",
                }}
              >
                {probe.detail}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* 主体：树视图 = 宽屏两栏（树 + 右栏，可拖拽分栏）/ 窄屏钻入式；
          图形视图 = MFGraph git 风格 lane 图（beta9.31 T7，同一刷新节拍）。 */}
      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        {projectFocused ? (
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                flexWrap: "wrap",
                minWidth: 0,
              }}
            >
              {projectBackButton}
              {project ? scopeTag : (
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: 12.5,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  {projectFocusTitle}
                </span>
              )}
              {project && projectFocusTitle ? (
                <span
                  style={{
                    fontSize: 12.5,
                    color: t.textSecondary,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  {projectFocusTitle}
                </span>
              ) : null}
            </div>
            {subView === "graph" ? (
              <MfGitGraph
                projects={visibleProjects}
                projectId={graphProjectId}
                probe={probe}
                refreshTick={graphTick}
              />
            ) : (
              rightBody
            )}
          </div>
        ) : !narrow && !panelNarrow ? (
          <>
            <div
              ref={treeColRef}
              style={{
                width: treeColW,
                flexShrink: 0,
                overflow: "auto",
                paddingRight: 8,
              }}
            >
              {scopeTag}
              {/* beta9.46 TOPO-Q4：L2 团队 scope 过滤后为空 = 诚实空态提示
                  （无提示的空树会被误读为故障）。 */}
              {!project && probe && probe.available && visibleProjects.length === 0 ? (
                <div style={{ padding: 12, fontSize: 12, color: t.textSecondary }}>
                  {tr("暂无可见产物项目")}
                </div>
              ) : null}
              <antd.Tree
                blockNode
                treeData={treeData}
                selectedKeys={[selectedKey]}
                expandedKeys={expandedKeys}
                onExpand={onTreeExpand}
                onSelect={onTreeSelect}
              />
            </div>
            {/* 拖拽分栏（拖拽期直接改 DOM，松手提交 state） */}
            <div
              onMouseDown={onTreeColDown}
              title={tr("拖动调整产物树宽度")}
              style={{
                width: 10,
                flexShrink: 0,
                cursor: "col-resize",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 2px 0 10px",
              }}
            >
              <div
                style={{
                  width: 3,
                  height: 28,
                  borderRadius: 2,
                  background: treeColDragging
                    ? PRIMARY
                    : "rgba(128,128,128,0.35)",
                }}
              />
            </div>
            <div
              style={{
                flex: 1,
                minWidth: 0,
                marginLeft: 10,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: t.textSecondary,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {rightTitle}
              </div>
              {subView === "graph" ? (
                <MfGitGraph
                  projects={visibleProjects}
                  projectId={graphProjectId}
                  probe={probe}
                  refreshTick={graphTick}
                />
              ) : (
                rightBody
              )}
            </div>
          </>
        ) : listOpen ? (
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <antd.Button
                icon={<LeftIcon />}
                size="small"
                type="text"
                onClick={() => setListOpen(false)}
              >
                {tr("返回")}
              </antd.Button>
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 12.5,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {rightTitle}
              </span>
            </div>
            {rightBody}
          </div>
        ) : (
          <div style={{ flex: 1, minWidth: 0, overflow: "auto" }}>
            {scopeTag}
            <antd.Tree
              blockNode
              treeData={treeData}
              selectedKeys={[selectedKey]}
              expandedKeys={expandedKeys}
              onExpand={onTreeExpand}
              onSelect={onTreeSelect}
            />
          </div>
        )}
      </div>

      <FilePreview file={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

/** 字节流 → dataUrl（图片内联预览；raw 字节，无 base64 信封依赖）。 */
function bytesToDataUrl(bytes: ArrayBuffer, contentType: string): string {
  const mime = contentType || "application/octet-stream";
  const bin = new Uint8Array(bytes);
  let b64 = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bin.length; i += CHUNK) {
    b64 += String.fromCharCode(...Array.from(bin.subarray(i, i + CHUNK)));
  }
  return `data:${mime};base64,${btoa(b64)}`;
}

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico"]);
function isPreviewableImage(name: string, contentType: string): boolean {
  const ct = (contentType || "").toLowerCase();
  if (ct.startsWith("image/")) return true;
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? IMAGE_EXT.has(name.slice(dot + 1).toLowerCase()) : false;
}

/** 降级横幅文案（原因分类——给用户可行动的结论，不是通用「不可用」）。 */
function unavailText(
  reason: MfgraphProbe["reason"],
  tr: (s: string, vars?: Record<string, string | number>) => string,
): string {
  switch (reason) {
    case "gateway_missing":
      return tr(
        "MFGraph 网关路由未接通（Controller 尚无 /api/v1/mfgraph 路由）——产物面板暂不可用",
      );
    case "auth":
      return tr("MFGraph 鉴权失败（401/403）——请检查内核鉴权配置");
    case "bad_id":
      return tr("MFGraph ID 格式错误（26 位 ULID 校验失败）——客户端数据异常，请刷新");
    case "no_project":
      return tr("MFGraph 需要项目上下文（X-Atf-Project）——请从项目视图进入后重试");
    case "contract_gap":
      return tr("MFGraph 不支持该端点（模块版本漂移或端点表变更）——请核对内核版本");
    case "not_found":
      return tr("MFGraph 资源未找到（跨项目访问或快照已失效）");
    case "error":
    default:
      return tr("MFGraph 暂不可用");
  }
}

// 面板级 memo——父级（WorkbenchPage）重渲染且 props 无变化时跳过。
export default React.memo(Artifacts);
