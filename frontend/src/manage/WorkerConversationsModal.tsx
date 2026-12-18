/**
 * WorkerConversationsModal — headless 运行时（DSH / Pi）的统一「会话」视图。
 *
 * 每个 Matrix 房间的对话（chat）就是一条会话；子智能体会话按 parentSession
 * 挂在父会话下。数据 = Controller /workers/{name}/sessions(+detail) 的只读
 * 代理，点击左侧会话行加载右侧事件时间线。
 */
import type * as ReactNS from "react";

import {
  deleteWorkerSession,
  fetchWorkerSessionDetail,
  fetchWorkerSessions,
  httpErrorDetail,
  type WorkerInfo,
  type WorkerSessionDetail,
  type WorkerSessionEntry,
  type WorkerSessionsResult,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

function shortId(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  if (text.length <= 24) return text;
  return text.slice(0, 12) + "…" + text.slice(-8);
}

function formatTime(value: unknown): string {
  if (typeof value === "number" && value > 0) {
    try { return new Date(value).toLocaleString(); } catch { return String(value); }
  }
  if (typeof value === "string" && value) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return new Date(parsed).toLocaleString();
  }
  return "—";
}

interface Row {
  depth: number;
  session: WorkerSessionEntry;
}

export default function WorkerConversationsModal({
  worker,
  open,
  onClose,
  canDelete,
}: {
  worker: WorkerInfo;
  open: boolean;
  onClose: () => void;
  canDelete?: boolean;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [data, setData] = React.useState<WorkerSessionsResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [selectedId, setSelectedId] = React.useState("");
  const [detail, setDetail] = React.useState<WorkerSessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailErr, setDetailErr] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteErr, setDeleteErr] = React.useState("");
  const [confirming, setConfirming] = React.useState<WorkerSessionEntry | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      setData(await fetchWorkerSessions(worker.name));
    } catch (e) {
      setErr(httpErrorDetail(e) || tr("读取会话失败"));
    } finally {
      setLoading(false);
    }
  }, [worker.name, tr]);

  React.useEffect(() => {
    if (open) void load();
  }, [open, load]);

  React.useEffect(() => {
    if (!open) {
      setSelectedId("");
      setDetail(null);
      setDetailErr("");
    }
  }, [open]);

  const openSession = React.useCallback(async (id: string) => {
    setSelectedId(id);
    setDetail(null);
    setDetailErr("");
    setDetailLoading(true);
    try {
      setDetail(await fetchWorkerSessionDetail(worker.name, id));
    } catch (e) {
      setDetailErr(httpErrorDetail(e) || tr("读取会话详情失败"));
    } finally {
      setDetailLoading(false);
    }
  }, [worker.name, tr]);

  const doDelete = React.useCallback(async () => {
    if (!confirming || !confirming.id) return;
    setDeleting(true);
    setDeleteErr("");
    try {
      await deleteWorkerSession(worker.name, confirming.id);
      setConfirming(null);
      setSelectedId("");
      setDetail(null);
      await load();
    } catch (e) {
      setDeleteErr(httpErrorDetail(e) || tr("删除会话失败"));
    } finally {
      setDeleting(false);
    }
  }, [confirming, worker.name, load, tr]);

  const sessions = data?.sessions ?? [];
  const childrenByParent = new Map<string, WorkerSessionEntry[]>();
  for (const session of sessions) {
    if (!session.parentSession) continue;
    const list = childrenByParent.get(session.parentSession) ?? [];
    list.push(session);
    childrenByParent.set(session.parentSession, list);
  }
  const roots = sessions.filter((session) => !session.parentSession);
  const rooms = data?.rooms ?? [];
  const roomIds = new Set(rooms.map((room) => room.roomId ?? ""));
  const orphanRoots = roots.filter((root) => !roomIds.has(root.roomId ?? ""));
  const selected = detail?.session ?? sessions.find((session) => session.id === selectedId) ?? null;

  const rowsFor = (rootList: WorkerSessionEntry[]): Row[] => {
    const rows: Row[] = [];
    for (const root of rootList) {
      rows.push({ depth: 0, session: root });
      for (const child of childrenByParent.get(root.id ?? "") ?? []) {
        rows.push({ depth: 1, session: child });
      }
    }
    return rows;
  };

  const roomRows = rooms.map((room) => {
    const list = roots.filter((root) => (root.roomId ?? "") === (room.roomId ?? ""));
    return { role: room.role, roomId: room.roomId, rows: rowsFor(list) };
  });

  const renderRow = (row: Row) => {
    const session = row.session;
    const active = session.id === selectedId;
    const label = row.depth > 0
      ? (session.label || session.name || tr("子代理会话"))
      : (session.roomId ? shortId(session.roomId) : tr("房间会话"));
    return (
      <button
        key={(session.id || session.path || "") + ":" + row.depth}
        onClick={() => { if (session.id) void openSession(session.id); }}
        style={{
          display: "grid",
          gap: 1,
          width: "100%",
          padding: "5px 7px",
          paddingInlineStart: row.depth > 0 ? 22 : 7,
          border: "1px solid " + (active ? t.textSecondary : t.border),
          borderRadius: 5,
          background: active ? t.hoverBg : "transparent",
          color: "inherit",
          textAlign: "left",
          font: "inherit",
          cursor: session.id ? "pointer" : "default",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: row.depth > 0 ? 400 : 600, color: t.text }}>
          {(row.depth > 0 ? "↳ " : "") + label}
        </span>
        <span style={{ fontSize: 10, color: t.textSecondary }}>
          {(session.model || "") + " · " + (session.events ?? 0) + " " + tr("事件") +
            " · " + formatTime(session.modifiedAt || session.createdAt)}
        </span>
        {session.firstMessage ? (
          <span style={{ fontSize: 10, color: t.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {session.firstMessage}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <antd.Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={980}
      title={tr("会话") + " · " + worker.name}
      destroyOnClose
    >
      <div style={{ display: "flex", gap: 12, minHeight: 440 }}>
        <div style={{ width: 300, display: "grid", gap: 8, alignContent: "start", maxHeight: 560, overflow: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 11, color: t.textSecondary, flex: 1 }}>
              {tr("每个 Matrix 房间一个会话（chat 即会话）")}
            </span>
            <antd.Button size="small" type="text" loading={loading} onClick={() => void load()}>
              {tr("刷新")}
            </antd.Button>
          </div>
          {err ? <antd.Alert type="warning" showIcon message={err} /> : null}
          {data?.available === false ? (
            <antd.Alert type="info" showIcon message={tr("暂无法读取会话清单")} />
          ) : null}
          {roomRows.map((group) => (
            <div key={(group.role || "") + (group.roomId || "")} style={{ display: "grid", gap: 4 }}>
              <div style={{ fontSize: 10, color: t.textSecondary }}>
                {tr(group.role === "team" ? "团队房间" : "个人房间") + " · " + shortId(group.roomId)}
              </div>
              {group.rows.length
                ? group.rows.map(renderRow)
                : <span style={{ fontSize: 11, color: t.textSecondary }}>{tr("暂无会话")}</span>}
            </div>
          ))}
          {orphanRoots.length ? (
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ fontSize: 10, color: t.textSecondary }}>{tr("其他会话")}</div>
              {rowsFor(orphanRoots).map(renderRow)}
            </div>
          ) : null}
          {!loading && !err && rooms.length === 0 && sessions.length === 0 ? (
            <span style={{ fontSize: 11, color: t.textSecondary }}>{tr("该 worker 还没有会话")}</span>
          ) : null}
        </div>
        <div style={{ flex: 1, minWidth: 0, borderInlineStart: "1px solid " + t.border, paddingInlineStart: 12, maxHeight: 560, overflow: "auto" }}>
          {!selected ? (
            <span style={{ fontSize: 12, color: t.textSecondary }}>{tr("选择左侧会话查看对话内容")}</span>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "grid", gap: 2 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{shortId(selected.id)}</span>
                  {canDelete && selected.id ? (
                    <antd.Button size="small" danger loading={deleting} onClick={() => setConfirming(selected)}>
                      {tr("删除")}
                    </antd.Button>
                  ) : null}
                </div>
                <span style={{ fontSize: 11, color: t.textSecondary }}>
                  {(selected.model || "") + " · " + (selected.role || "") + " · " + (selected.events ?? 0) + " " + tr("事件")}
                  {selected.parentSession ? " · " + tr("父会话") + " " + shortId(selected.parentSession) : ""}
                </span>
              </div>
              {detailLoading ? <antd.Spin size="small" /> : null}
              {detailErr ? <antd.Alert type="warning" showIcon message={detailErr} /> : null}
              {deleteErr ? <antd.Alert type="warning" showIcon message={deleteErr} /> : null}
              {(detail?.events ?? []).map((event, index) => (
                <div key={index} style={{ display: "grid", gap: 2, padding: "5px 7px", border: "1px solid " + t.border, borderRadius: 5 }}>
                  <div style={{ display: "flex", gap: 8, fontSize: 10, color: t.textSecondary }}>
                    <span style={{ fontFamily: "monospace" }}>{event.type || "event"}</span>
                    <span style={{ marginInlineStart: "auto" }}>{formatTime(event.time)}</span>
                  </div>
                  {event.text ? <span style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{event.text}</span> : null}
                </div>
              ))}
              {detail && !detailLoading && (detail.events ?? []).length === 0 ? (
                <span style={{ fontSize: 11, color: t.textSecondary }}>{tr("该会话暂无可见消息")}</span>
              ) : null}
            </div>
          )}
          <antd.Modal
            open={Boolean(confirming)}
            title={tr("删除会话")}
            okText={tr("删除")}
            cancelText={tr("取消")}
            okButtonProps={{ danger: true, loading: deleting }}
            onOk={() => void doDelete()}
            onCancel={() => setConfirming(null)}
            destroyOnClose
          >
            <span style={{ fontSize: 12 }}>
              {tr("删除后该会话的事件时间线不可恢复；worker 会重启以重建房间映射。")}
            </span>
            {confirming ? (
              <div style={{ marginTop: 6, fontSize: 11, color: t.textSecondary }}>{shortId(confirming.id)}</div>
            ) : null}
          </antd.Modal>
        </div>
      </div>
    </antd.Modal>
  );
}
