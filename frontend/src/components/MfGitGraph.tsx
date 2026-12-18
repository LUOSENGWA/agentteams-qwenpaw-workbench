// MFGraph git 风格图（beta9.31 T7）——产物 tab 内「图形」子视图。
//
// 数据 = 既有 MFGraph 客户端（api/domains/mfgraph.ts）：GET /events 分页
// 拉全（fetchMfEventsAll）→ 纯函数 buildMfGitGraph 做 lane 布局（算法见
// lib/mfgraphLaneWalk.ts 头注；行=事件新→旧，lane=workspace，8 色调色板，
// 边=同 lane 线性时序，不画跨 lane 汇合边）。
// 详情 = 既有零新增端点：GET /snapshots/{id} + GET /snapshots/{id}/tree
// 递归扁平（fetchMfWorkspaceFiles）+ GET /file raw（fetchMfFile）+ 工作区
// display_name 懒加载（fetchMfWorkspace + 模块级缓存）。
// 空态 = 诚实空态（d41 全部项目 events 为空 = 模块已接通无数据，非故障）。
// 活刷新 = pull 模型：随产物面板的刷新按钮（父级 refreshTick）与项目切换
// 重新拉取，不开 SSE/轮询。

import type * as ReactNS from "react";
import {
  cachedWsName,
  fetchMfEventsAll,
  fetchMfFile,
  fetchMfSnapshot,
  fetchMfWorkspace,
  fetchMfWorkspaceFiles,
  rememberWsName,
  type MfEvent,
  type MfSnapshotInfo,
  type MfgraphProbe,
  type WorkflowEvent,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useWbViewport } from "../WbViewportContext";
import { FilePreview, type PreviewFile } from "./FilePreview";
import { FileListBlock } from "./ArtifactsFileList";
import { kindOf, type FileEntry } from "./ArtifactsShared";
import {
  buildMfGitGraph,
  MF_LANE_COLORS,
  MF_LANE_PALETTE,
  type MfGraphLayout,
  type MfGraphRow,
} from "../lib/mfgraphLaneWalk";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const ROW_H = 34;
const ROW_H_NARROW = 42;
const COL_W = 14;
const PAD_X = 10;
const NODE_R = 4;

/** 事件 kind → 行徽标色（未知 kind 回退灰，新 kind 上线不炸 UI）。 */
const KIND_COLOR: Record<string, string> = {
  workspace_created: "#8c8c8c",
  branch_created: "#722ed1",
  branch_updated: "#52c41a",
  commit_created: "#1677ff",
};

function shortId(id: string, head = 10): string {
  return id.length > head ? id.slice(0, head) + "…" : id;
}

function fmtEventTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const p = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return (
    (sameDay ? "" : p(d.getMonth() + 1) + "-" + p(d.getDate()) + " ") +
    p(d.getHours()) +
    ":" +
    p(d.getMinutes())
  );
}

function shortActor(actor: string): string {
  const a = (actor || "").trim();
  if (!a) return "";
  if (!a.startsWith("@")) return a;
  const i = a.indexOf(":", 1);
  return i > 0 ? a.slice(1, i) : a.slice(1);
}

function bytesToDataUrl(bytes: ArrayBuffer, contentType: string): string {
  const u8 = new Uint8Array(bytes);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(
      null,
      Array.from(u8.subarray(i, i + chunk)) as unknown as number[],
    );
  }
  return "data:" + (contentType || "application/octet-stream") + ";base64," + btoa(bin);
}

function isPreviewableImage(name: string, contentType: string): boolean {
  const ct = (contentType || "").toLowerCase();
  if (ct.startsWith("image/")) return true;
  return /.(png|jpe?g|gif|svg|webp|bmp|ico)$/i.test(name);
}

interface SnapshotState {
  loading: boolean;
  info?: MfSnapshotInfo;
  files?: FileEntry[];
  error?: string;
}

export function MfGitGraph(props: {
  /** 可见项目（产物面板的排序/团队筛选结果）。 */
  projects: WorkflowEvent[];
  /** 受控项目（与产物左树共享选中项目；缺省回退第一个项目）。 */
  projectId?: string;
  /** MFGraph 可用性探测（不可用时给降级空态）。 */
  probe?: MfgraphProbe | null;
  /** 父级产物面板刷新计数（手动刷新节拍）。 */
  refreshTick?: number;
}) {
  const { projects, probe, refreshTick = 0, projectId: controlledProjectId } = props;
  const t = useThemeColors();
  const tr = useT();
  const { narrow } = useWbViewport();

  const [projectId, setProjectId] = React.useState<string>("");
  // 项目集合变化（首载/筛选）→ 选中项失效则回退第一个项目。
  React.useEffect(() => {
    if (projects.length === 0) {
      if (projectId) setProjectId("");
      return;
    }
    if (!projects.some((p) => p.runId === projectId)) {
      setProjectId(projects[0].runId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects]);
  // 受控项目（左树选中项）变化 → 同步到图；外部可覆盖内部回退。
  React.useEffect(() => {
    if (controlledProjectId) setProjectId(controlledProjectId);
  }, [controlledProjectId]);

  const [events, setEvents] = React.useState<MfEvent[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [wsNames, setWsNames] = React.useState<Record<string, string>>({});
  const seqRef = React.useRef(0);

  const projectTitle =
    projects.find((p) => p.runId === projectId)?.title || projectId;
  const probeBlocked = !!probe && !probe.available;

  // pull 刷新：项目切换 / 父级刷新计数变化 → 重新拉事件（分页拉全，护栏 4 页）。
  React.useEffect(() => {
    if (!projectId || probeBlocked) {
      setEvents(null);
      setError("");
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    fetchMfEventsAll(projectId, 4, 200)
      .then((evs) => {
        if (seq !== seqRef.current) return;
        setEvents(evs);
        setError("");
      })
      .catch((e: unknown) => {
        if (seq !== seqRef.current) return;
        const err = e as { detail?: string };
        setError(err.detail || (e instanceof Error ? e.message : String(e)));
      })
      .finally(() => {
        if (seq === seqRef.current) setLoading(false);
      });
    return () => {
      // 旧请求结果由 seq 守卫丢弃，无需 abort。
    };
  }, [projectId, probeBlocked, refreshTick]);

  const layout: MfGraphLayout = React.useMemo(
    () => buildMfGitGraph(events || []),
    [events],
  );

  // lane workspace display_name 懒加载（既有模块缓存；失败保短 id 占位）。
  React.useEffect(() => {
    if (!projectId || layout.workspaceOrder.length === 0) return;
    let alive = true;
    for (const wid of layout.workspaceOrder) {
      if (!wid || wid === "__unknown") continue;
      const cached = cachedWsName(wid);
      if (cached) {
        setWsNames((m) => (m[wid] === cached ? m : { ...m, [wid]: cached }));
        continue;
      }
      void fetchMfWorkspace(wid, projectId)
        .then((info) => {
          if (!alive || !info.displayName) return;
          rememberWsName(wid, info.displayName);
          setWsNames((m) => ({ ...m, [wid]: info.displayName }));
        })
        .catch(() => {
          /* 名称保短 id 占位 */
        });
    }
    return () => {
      alive = false;
    };
  }, [projectId, layout.workspaceOrder]);

  const wsLabel = (wid: string): string => {
    if (wid === "__unknown") return tr("未归属工作区");
    return wsNames[wid] || cachedWsName(wid) || shortId(wid, 12);
  };

  // 行详情：快照详情 + 快照文件树（递归扁平）+ 文件预览/下载。
  const [selectedEventId, setSelectedEventId] = React.useState<string>("");
  const selected = layout.rows.find((r) => r.event.eventId === selectedEventId);
  const [snap, setSnap] = React.useState<SnapshotState>({ loading: false });
  const [preview, setPreview] = React.useState<PreviewFile | null>(null);

  React.useEffect(() => {
    setSelectedEventId("");
    setSnap({ loading: false });
  }, [projectId]);

  const openRow = React.useCallback(
    (r: MfGraphRow) => {
      setSelectedEventId((cur) => (cur === r.event.eventId ? "" : r.event.eventId));
      const sid = r.snapshotId;
      if (!sid) {
        setSnap({ loading: false });
        return;
      }
      setSnap({ loading: true });
      Promise.all([
        fetchMfSnapshot(sid, projectId),
        fetchMfWorkspaceFiles(projectId, sid).catch(() => []),
      ])
        .then(([info, files]) => {
          setSnap({
            loading: false,
            info,
            files: files.map((fe) => ({
              key: "mf:graph::" + sid + "::" + fe.path,
              name: fe.name,
              kind: kindOf(fe.name),
              size: fe.size,
              source: projectTitle,
              time: 0,
              sender: "MFGraph",
              mfgraph: {
                wsId: r.workspaceId,
                projectId,
                snapshotId: sid,
                path: fe.path,
              },
            })),
          });
        })
        .catch((e: unknown) => {
          const err = e as { detail?: string };
          setSnap({
            loading: false,
            error: err.detail || (e instanceof Error ? e.message : String(e)),
          });
        });
    },
    [projectId, projectTitle, tr],
  );

  const openFile = React.useCallback(
    async (file: FileEntry) => {
      if (!file.mfgraph) return;
      try {
        const fc = await fetchMfFile(
          file.mfgraph.snapshotId,
          file.mfgraph.projectId,
          file.mfgraph.path,
        );
        if (fc.content !== null) {
          setPreview({ name: file.name, url: "", content: fc.content, size: fc.size });
        } else if (isPreviewableImage(file.name, fc.contentType)) {
          setPreview({
            name: file.name,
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
            d: (err.detail || (e instanceof Error ? e.message : String(e))).slice(0, 120),
          }),
        );
      }
    },
    [tr],
  );

  const downloadFile = React.useCallback(async (file: FileEntry) => {
    if (!file.mfgraph) return;
    try {
      const fc = await fetchMfFile(
        file.mfgraph.snapshotId,
        file.mfgraph.projectId,
        file.mfgraph.path,
      );
      const blob = new Blob([fc.bytes], {
        type: fc.contentType || "application/octet-stream",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      antd.message.error(tr("下载失败"));
    }
  }, [tr]);

  const rowH = narrow ? ROW_H_NARROW : ROW_H;
  const gutter = PAD_X + Math.max(1, layout.columns) * COL_W;
  const graphH = layout.rows.length * rowH;

  const toolbar = (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span style={{ fontSize: 11.5, color: t.textSecondary }}>
        {projectId
          ? tr("当前项目：{p}", {
              p: (projects.find((p) => p.runId === projectId)?.title || projectId).slice(0, 28),
            })
          : tr("从左侧项目树选择项目后显示图形")}
      </span>
      {layout.eventCount > 0 ? (
        <span style={{ fontSize: 11.5, color: t.textSecondary }}>
          {tr("{ev} 个事件 · {ws} 条分支线", {
            ev: layout.eventCount,
            ws: layout.columns,
          })}
        </span>
      ) : null}
      {loading ? <antd.Spin size="small" /> : null}
    </div>
  );

  let body: ReactNS.ReactNode;
  if (probeBlocked) {
    body = <antd.Empty description={tr("MFGraph 未接通——图形不可用")} />;
  } else if (projects.length === 0) {
    body = <antd.Empty description={tr("暂无项目")} />;
  } else if (error) {
    body = (
      <antd.Alert type="warning" showIcon message={tr("MFGraph 事件加载失败")} description={error} />
    );
  } else if (loading && events === null) {
    body = (
      <div style={{ padding: 24, textAlign: "center" }}>
        <antd.Spin />
      </div>
    );
  } else if (layout.rows.length === 0) {
    // d41 实测：MFGraph 模块已接通、events 为 200+空数组（无数据），非故障。
    body = (
      <antd.Empty
        description={tr("该项目暂无 MFGraph 事件——模块已接通，等待首个 workspace 提交")}
      />
    );
  } else {
    body = (
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <div style={{ position: "relative", minWidth: gutter + 220 }}>
          <svg
            width={gutter}
            height={graphH}
            viewBox={"0 0 " + gutter + " " + graphH}
            aria-hidden
            style={{ position: "absolute", left: 0, top: 0 }}
          >
            {layout.edges.map((e, i) => {
              const x = PAD_X + e.column * COL_W;
              const y1 = e.fromRow * rowH + rowH / 2;
              const y2 = e.toRow * rowH + rowH / 2;
              const mid = (y1 + y2) / 2;
              return (
                <path
                  key={"e" + i}
                  d={"M " + x + " " + y1 + " C " + x + " " + mid + ", " + x + " " + mid + ", " + x + " " + y2}
                  fill="none"
                  stroke={MF_LANE_PALETTE[e.color % MF_LANE_COLORS]}
                  strokeWidth={1.6}
                  opacity={0.75}
                />
              );
            })}
            {layout.rows.map((r) => {
              const x = PAD_X + r.column * COL_W;
              const y = r.row * rowH + rowH / 2;
              const color = MF_LANE_PALETTE[r.color % MF_LANE_COLORS];
              const isSel = r.event.eventId === selectedEventId;
              const refTip = !!r.refName;
              return (
                <g key={"n" + r.event.eventId}>
                  {refTip ? (
                    <circle cx={x} cy={y} r={NODE_R + 2} fill="none" stroke={color} strokeWidth={1.4} />
                  ) : null}
                  <circle
                    cx={x}
                    cy={y}
                    r={isSel ? NODE_R + 1.5 : NODE_R}
                    fill={color}
                    stroke={isSel ? color : "none"}
                  />
                </g>
              );
            })}
          </svg>
          <div>
            {layout.rows.map((r) => {
              const color = MF_LANE_PALETTE[r.color % MF_LANE_COLORS];
              const isSel = r.event.eventId === selectedEventId;
              return (
                <div
                  key={r.event.eventId}
                  onClick={() => openRow(r)}
                  title={r.snapshotId ? tr("点击查看快照详情") : tr("该事件无快照")}
                  style={{
                    height: rowH,
                    paddingLeft: gutter,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    cursor: r.snapshotId ? "pointer" : "default",
                    borderRadius: 6,
                    background: isSel
                      ? "color-mix(in srgb, " + color + " 12%, transparent)"
                      : "transparent",
                  }}
                >
                  <antd.Tag
                    style={{
                      marginRight: 0,
                      fontSize: 10,
                      lineHeight: "16px",
                      flexShrink: 0,
                      borderColor: KIND_COLOR[r.kind] || "#8c8c8c",
                      color: KIND_COLOR[r.kind] || "#8c8c8c",
                      background: "transparent",
                    }}
                  >
                    {r.kind}
                  </antd.Tag>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 12,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={r.subject}
                  >
                    {r.subject}
                  </span>
                  {r.refName ? (
                    <antd.Tag style={{ marginRight: 0, fontSize: 10, lineHeight: "16px", flexShrink: 0 }}>
                      {r.refName}
                    </antd.Tag>
                  ) : null}
                  <span
                    style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0, maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    title={wsLabel(r.workspaceId)}
                  >
                    {wsLabel(r.workspaceId)}
                  </span>
                  {r.actorId ? (
                    <span style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0 }}>
                      {shortActor(r.actorId)}
                    </span>
                  ) : null}
                  <span style={{ fontSize: 10.5, color: t.textSecondary, flexShrink: 0 }}>
                    {fmtEventTime(r.occurredAt)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 行详情：快照详情 + 快照文件树（既有端点，懒加载） */}
        {selected ? (
          <div
            style={{
              border: "1px solid " + t.border,
              borderRadius: 8,
              background: t.cardBg,
              padding: "8px 10px",
              marginTop: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, flex: 1, minWidth: 0 }}>
                {tr("快照详情")}
              </span>
              {selected.snapshotId ? (
                <span style={{ fontSize: 10.5, color: t.textSecondary }}>
                  {shortId(selected.snapshotId, 16)}
                </span>
              ) : (
                <span style={{ fontSize: 10.5, color: t.textSecondary }}>{tr("该事件无快照")}</span>
              )}
            </div>
            {snap.loading ? (
              <div style={{ padding: 12, textAlign: "center" }}>
                <antd.Spin size="small" />
              </div>
            ) : snap.error ? (
              <antd.Alert type="warning" showIcon message={tr("快照详情加载失败")} description={snap.error} />
            ) : snap.info ? (
              <div style={{ fontSize: 11, marginTop: 4, lineHeight: 1.7 }}>
                {snap.info.message ? <div>{snap.info.message}</div> : null}
                <div style={{ color: t.textSecondary }}>
                  {tr("作者")}: {shortActor(snap.info.authorRef) || "—"} · {tr("分支")}:{" "}
                  {snap.info.refName || snap.info.branchId || "—"} · {tr("文件")}:{" "}
                  {snap.info.entryCount != null ? snap.info.entryCount : (snap.files || []).length}
                </div>
              </div>
            ) : null}
            {snap.files && snap.files.length > 0 ? (
              <div style={{ marginTop: 6, maxHeight: 260, overflow: "auto" }}>
                <FileListBlock
                  visibleFiles={snap.files}
                  selectedKey={selected.snapshotId || ""}
                  narrow={narrow}
                  onOpen={(f) => void openFile(f)}
                  onDownload={(f) => void downloadFile(f)}
                />
              </div>
            ) : snap.info && !snap.loading ? (
              <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 4 }}>
                {tr("该快照暂无文件")}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  // beta9.121：项目选择由产物左树统一（Tree/Graph 共用同一左栏），
  // 本组件不再自带第二套项目侧栏；宽度/高度由右栏容器决定。
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {toolbar}
      {body}
      <FilePreview file={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
