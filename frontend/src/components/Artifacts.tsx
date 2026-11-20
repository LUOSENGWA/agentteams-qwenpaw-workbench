// 0.5.2-beta7.1 缺陷3：产物页单一 MFGraph 正源（用户定案「产物应该接入
// MFGraph，项目/子项目/房间产物都是」）。旧双平面（controller 项目产物
// 列表 + Matrix 房间媒体扫描 fallback）整体退役——MFGraph 面未接通时
// 诚实降级（横幅分类原因 + detail 证据），不再以房间附件扫描顶替正源。
//
// 数据链：
//   项目清单 = fetchWorkflowProjects()（工作流快照——活数据源，空名单
//              守卫由上游承担，本组件零特判）
//   项目树   = GET /agentteams-proxy/controller/api/v1/mfgraph/projects/{id}/tree
//              （project→subproject→workspace；字段宽容映射见
//               api/domains/mfgraph.ts——MFGraph 文档无逐字段 schema）
//   文件列表 = workspace head snapshot manifest（展开/选中懒加载）
//   文件内容 = GET /workspaces/{id}/files/{path}（文本内联预览 /
//              base64 dataUrl 图片预览与下载）
//   房间产物 = rooms prop 房间 ↔ 项目房间映射（source_room_id /
//              project_room_id / 任务房）→ 绑定项目的 MFGraph 树；
//              未绑定房间诚实标注。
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
  fetchMfFile,
  type WorkflowEvent,
  type MfgraphProbe,
  type MfProjectTree,
  type MfWorkspace,
} from "../api";
import { invalidateTags } from "../requestCache";
import { useWbViewport } from "../WbViewportContext";
import { PRIMARY, kindOf, type FileEntry } from "./ArtifactsShared";
import { FileListBlock } from "./ArtifactsFileList";
import { useTreeColWidth } from "./ArtifactsTreeCol";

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
  const { rooms = [], onBack } = props;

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
  const [projSort, setProjSort] = React.useState<"time_desc" | "name">(
    "time_desc",
  );
  const [teamFilter, setTeamFilter] = React.useState<string>("all");
  const [preview, setPreview] = React.useState<PreviewFile | null>(null);
  const [busy, setBusy] = React.useState(false);
  const { narrow } = useWbViewport();
  // 窄屏 drill-in——点节点 = 钻进右栏（整宽）+ ← 返回，与聊天同心智。
  const [listOpen, setListOpen] = React.useState(false);
  // 在途去重（展开/选中双触发不重复请求 manifest）。
  const inflight = React.useRef<Set<string>>(new Set());
  // 左栏（产物树）宽度可拖拽——200–480px（话题面板同款）。
  const {
    w: treeColW,
    dragging: treeColDragging,
    onDown: onTreeColDown,
  } = useTreeColWidth();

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

  // 可见项目（排序 + 团队筛选，纯前端，零后端改动）
  const visibleProjects = React.useMemo(() => {
    let list = [...(events || [])];
    if (teamFilter !== "all")
      list = list.filter((e) => e.team_id === teamFilter);
    list.sort((a, b) =>
      projSort === "name"
        ? (a.title || "").localeCompare(b.title || "")
        : (b.ts || 0) - (a.ts || 0),
    );
    return list;
  }, [events, projSort, teamFilter]);

  const teamOptions = React.useMemo(() => {
    const s = new Set<string>();
    for (const e of events || []) if (e.team_id) s.add(e.team_id);
    return Array.from(s);
  }, [events]);

  const loadTree = React.useCallback((pid: string) => {
    setTreeByProject((m) => ({ ...m, [pid]: { loading: true } }));
    return fetchMfProjectTree(pid)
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

  // 主加载：项目快照 + MFGraph 可用性探测 → 逐项目取树（互不拖垮）
  const refresh = React.useCallback(async (force = false) => {
    if (force) invalidateTags(["projects"]);
    setTreeByProject({});
    setWsFiles({});
    inflight.current.clear();
    const [proj, pr] = await Promise.all([
      fetchWorkflowProjects(force),
      probeMfgraph(force),
    ]);
    setEvents(proj.events);
    setProbe(pr);
    if (!pr.available) return;
    const pids = Array.from(
      new Set((proj.events || []).map((e) => e.runId)),
    ).slice(0, 50);
    await Promise.all(pids.map((pid) => void loadTree(pid)));
  }, [loadTree]);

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
    void Promise.all(need.map((pid) => void loadTree(pid)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamFilter, probeAvailable]);

  // workspace 文件（manifest）懒加载：展开或选中即触发；在途去重
  const ensureWsFiles = React.useCallback(
    (ws: MfWorkspace, projectTitle: string, spTitle: string) => {
      const st = wsFiles[ws.id];
      if (st?.files || st?.loading || inflight.current.has(ws.id)) return;
      inflight.current.add(ws.id);
      setWsFiles((m) => ({ ...m, [ws.id]: { loading: true } }));
      fetchMfWorkspaceFiles(ws.id)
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
            mfgraph: { wsId: ws.id, path: fe.path },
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
    },
    [wsFiles],
  );

  // 选中 workspace → 确保文件已载（窄屏钻入 / 宽屏行点都走这里）
  React.useEffect(() => {
    if (!selectedKey.startsWith("mf:ws::")) return;
    const parts = selectedKey.split("::");
    const pid = parts[2] || "";
    const wid = parts[3] || "";
    const ts = treeByProject[pid]?.tree;
    for (const sp of ts?.subprojects || []) {
      const ws = sp.workspaces.find((w) => w.id === wid);
      if (ws) {
        void ensureWsFiles(ws, ts?.title || pid, sp.title);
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
        const fc = await fetchMfFile(f.mfgraph.wsId, f.mfgraph.path);
        if (typeof fc.content === "string") {
          setPreview({
            name: f.name,
            url: "",
            content: fc.content,
            ...(fc.size != null ? { size: fc.size } : {}),
          });
        } else if (fc.dataUrl) {
          setPreview({
            name: f.name,
            url: fc.dataUrl,
            ...(fc.size != null ? { size: fc.size } : {}),
          });
        } else {
          antd.message.info(
            tr("二进制文件——MFGraph 文件接口未返回内容体，暂不可预览"),
          );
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
        const fc = await fetchMfFile(f.mfgraph.wsId, f.mfgraph.path);
        let blob: Blob;
        if (typeof fc.content === "string") {
          blob = new Blob([fc.content], {
            type: "text/plain;charset=utf-8",
          });
        } else if (fc.dataUrl) {
          const comma = fc.dataUrl.indexOf(",");
          const b64 = fc.dataUrl.slice(comma + 1);
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          blob = new Blob([bytes], {
            type: fc.dataUrl.slice(5, comma) || "application/octet-stream",
          });
        } else {
          antd.message.warning(
            tr("该文件无内容体（二进制且未返回 base64），暂不可下载"),
          );
          return;
        }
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
    for (const ev of visibleProjects) {
      const st = treeByProject[ev.runId];
      const kids: MfTreeNode[] = [];
      if (st?.tree) {
        for (const sp of st.tree.subprojects) {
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
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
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
          kids.push(
            sp.workspaces.length > 0
              ? {
                  key: kSp(ev.runId, sp.id),
                  title: sp.title,
                  children: wsKids,
                }
              : {
                  key: kSp(ev.runId, sp.id),
                  title: (
                    <span style={{ opacity: 0.65 }}>
                      {sp.title}（{tr("无工作区")}）
                    </span>
                  ),
                  isLeaf: true,
                },
          );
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
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontWeight: 600,
            }}
          >
            {ev.title || ev.runId}
          </span>
          {ev.status ? (
            <antd.Tag
              style={{ margin: 0, fontSize: 10, lineHeight: "16px" }}
            >
              {ev.status}
            </antd.Tag>
          ) : probe && !probe.available ? (
            <antd.Tag
              color="default"
              style={{ margin: 0, fontSize: 10, lineHeight: "16px" }}
            >
              {tr("MFGraph 未接通")}
            </antd.Tag>
          ) : null}
        </span>
      );
      nodes.push(
        kids.length > 0
          ? { key: kProj(ev.runId), title: titleEl, children: kids }
          : { key: kProj(ev.runId), title: titleEl, isLeaf: true },
      );
    }
    // 房间组（房间产物 = 绑定项目的 MFGraph 树）
    const roomKids: MfTreeNode[] = rooms.map((r) => {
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
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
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
  }, [visibleProjects, treeByProject, rooms, roomToProject, probe, tr]);

  const onTreeExpand = React.useCallback(
    (keys: ReactNS.Key[]) => {
      setExpandedKeys(keys);
      // 展开的 workspace 节点 → 懒载文件清单
      for (const k of keys) {
        const ks = String(k);
        if (!ks.startsWith("mf:ws::")) continue;
        const parts = ks.split("::");
        const pid = parts[2] || "";
        const wid = parts[3] || "";
        const t2 = treeByProject[pid]?.tree;
        for (const sp of t2?.subprojects || []) {
          const ws = sp.workspaces.find((w) => w.id === wid);
          if (ws) {
            void ensureWsFiles(ws, t2?.title || pid, sp.title);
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
      const pid = selectedKey.split("::")[2] || "";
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
      const parts = selectedKey.split("::");
      const pid = parts[2] || "";
      const sid = parts[3] || "";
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
      const parts = selectedKey.split("::");
      const pid = parts[2] || "";
      const wid = parts[3] || "";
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
      const rid = selectedKey.split("::")[2] || "";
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
        dataSource={rightCtx.rows}
        onRow={(row: WsRow) => ({
          onClick: () => {
            setSelectedKey(row.key);
            setListOpen(true);
            const ev = (events || []).find((e) => e.runId === row.pid);
            void ensureWsFiles(
              row.ws,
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
            ellipsis: true,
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

  return (
    // 高度链容器化（RoomChat 同款）：tabpane 定高 → 本根 flex 列 100%，
    // 内容区 flex:1 内滚（弃 calc(100vh-280px) 魔法值）。
    <div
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
        <antd.Select
          size="small"
          value={projSort}
          onChange={(v: unknown) => setProjSort(v as "time_desc" | "name")}
          style={{ width: 104 }}
          options={[
            { value: "time_desc", label: tr("最近活跃") },
            { value: "name", label: tr("名称") },
          ]}
        />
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

      {/* 主体：宽屏两栏（树 + 右栏，可拖拽分栏）；窄屏钻入式 */}
      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        {!narrow ? (
          <>
            <div
              style={{
                width: treeColW,
                flexShrink: 0,
                overflow: "auto",
                paddingRight: 8,
              }}
            >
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
              {rightBody}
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
    case "not_deployed":
      return tr("MFGraph 服务未部署（网关路由在，后端 404）");
    case "auth":
      return tr("MFGraph 鉴权失败（401/403）——请检查内核鉴权配置");
    case "error":
    default:
      return tr("MFGraph 暂不可用");
  }
}

// 面板级 memo——父级（WorkbenchPage）重渲染且 props 无变化时跳过。
export default React.memo(Artifacts);
