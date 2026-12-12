/**
 * WorkerSessionsPanel.tsx — headless 运行时（DSH / Pi）会话清单。
 *
 * DSH/Pi 每个 Matrix 房间一个会话，Controller /chats 只支持 qwenpaw；本面板
 * 读 Controller GET /workers/{name}/sessions（房间角色 + 会话头 + 模型 +
 * delegationDepth），只读展示；删除/恢复属后续写面。
 */
import type * as ReactNS from "react";

import { fetchWorkerSessionDetail, fetchWorkerSessions, httpErrorDetail, type WorkerInfo } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useForceReload } from "../lib/useForceReload";
import { PackageIcon } from "./icons";
import { WorkerCollapseCard } from "./WorkerPanelsShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

interface SessionRoom {
  role?: string;
  roomId?: string;
  sessionId?: string;
}

interface SessionEntry {
  id?: string;
  name?: string;
  parentSession?: string;
  origin?: string;
  label?: string;
  sessionVersion?: number;
  path?: string;
  size?: number;
  events?: number;
  createdAt?: number | string;
  modifiedAt?: number;
  model?: string;
  provider?: string;
  firstMessage?: string;
  roomId?: string;
  role?: string;
  delegationDepth?: number;
  subagent?: boolean;
}

interface SessionsResult {
  available?: boolean;
  reason?: string;
  worker?: string;
  runtime?: string;
  rooms?: SessionRoom[];
  sessions?: SessionEntry[];
}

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

function WorkerSessionsPanel({
  worker,
  sheet,
}: {
  worker: WorkerInfo;
  sheet?: boolean;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const [data, setData] = React.useState<SessionsResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [detail, setDetail] = React.useState<import("../api").WorkerSessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailErr, setDetailErr] = React.useState("");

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

  const openDetail = React.useCallback(async (session: SessionEntry) => {
    if (!session.id) return;
    setDetail({ id: session.id });
    setDetailLoading(true);
    setDetailErr("");
    try {
      setDetail(await fetchWorkerSessionDetail(worker.name, session.id));
    } catch (e) {
      setDetailErr(httpErrorDetail(e) || tr("读取会话详情失败"));
    } finally {
      setDetailLoading(false);
    }
  }, [worker.name, tr]);

  const { reload, loading: reloading } = useForceReload(load, ["worker-sessions"]);

  React.useEffect(() => {
    if (open && !data && !loading) void load();
  }, [open, data, loading, load]);

  const sessions = data?.sessions ?? [];
  const rooms = data?.rooms ?? [];
  const available = data?.available !== false;

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<PackageIcon size={13} />}
      title={tr("会话（Sessions）")}
      titleExtra={
        available && data ? (
          <antd.Tag style={{ marginInlineEnd: 0, fontSize: 10 }}>
            {sessions.length}
          </antd.Tag>
        ) : undefined
      }
      headerExtra={
        <>
          <div style={{ flex: 1 }} />
          <antd.Button size="small" type="text" loading={reloading} onClick={() => void reload()}>
            {tr("刷新")}
          </antd.Button>
        </>
      }
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
    >
      <div style={{ display: "grid", gap: 8 }}>
        {!available ? (
          <antd.Alert
            type="info"
            showIcon
            message={
              data?.reason === "controller_too_old"
                ? tr("当前 controller 版本不支持会话清单")
                : tr("暂无法读取会话清单")
            }
          />
        ) : null}
        {err ? <antd.Alert type="warning" showIcon message={err} /> : null}
        {rooms.length ? (
          <div style={{ fontSize: 11, color: t.textSecondary }}>
            {rooms.map((room) => (
              <div key={(room.role || "") + (room.roomId || "")}>
                {tr(room.role === "team" ? "团队房间" : "个人房间")} · {shortId(room.roomId)}
                {room.sessionId ? " · " + shortId(room.sessionId) : ""}
              </div>
            ))}
          </div>
        ) : null}
        {sessions.length === 0 && available && !loading ? (
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("该 worker 还没有会话（每收到一条消息生成一个房间会话）")}
          </span>
        ) : null}
        {sessions.map((session) => (
          <div
            key={(session.id || "") + (session.path || "")}
            onClick={() => void openDetail(session)}
            style={{ display: "grid", gap: 2, padding: "6px 8px", border: "1px solid " + t.border, borderRadius: 6, cursor: "pointer" }}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
              <span style={{ fontFamily: "monospace" }}>{shortId(session.id)}</span>
              <antd.Tag style={{ marginInlineEnd: 0, fontSize: 10 }}>
                {tr(session.role === "team" ? "团队" : session.role === "personal" ? "个人" : "未知").toString()}
              </antd.Tag>
              {session.subagent ? (
                <antd.Tag color="purple" style={{ marginInlineEnd: 0, fontSize: 10 }}>
                  {tr("子代理")} · {session.delegationDepth ?? 1}
                </antd.Tag>
              ) : null}
              {session.label ? (
                <span style={{ fontSize: 11, color: t.textSecondary }}>{session.label}</span>
              ) : null}
              {session.model ? <span style={{ color: t.textSecondary }}>{session.model}</span> : null}
              <span style={{ color: t.textSecondary }}>{tr("{n} 条事件", { n: session.events ?? 0 })}</span>
              <span style={{ color: t.textSecondary, marginInlineStart: "auto" }}>
                {formatTime(session.modifiedAt || session.createdAt)}
              </span>
            </div>
            {session.parentSession ? (
              <span style={{ fontSize: 10, color: t.textSecondary }}>
                {tr("父会话")} · {shortId(session.parentSession)}
              </span>
            ) : null}
            {session.firstMessage ? (
              <span style={{ fontSize: 11, color: t.textSecondary }}>{session.firstMessage}</span>
            ) : null}
          </div>
        ))}
      </div>
      <antd.Modal
        open={detail !== null}
        title={detail ? tr("会话详情") + " · " + shortId(detail.id) : tr("会话详情")}
        footer={null}
        width={760}
        onCancel={() => setDetail(null)}
        destroyOnClose
      >
        <div style={{ display: "grid", gap: 6, maxHeight: 520, overflow: "auto" }}>
          {detailLoading ? <antd.Spin size="small" /> : null}
          {detailErr ? <antd.Alert type="warning" showIcon message={detailErr} /> : null}
          {detail?.session ? (
            <div style={{ fontSize: 12, color: t.textSecondary }}>
              {detail.session.model || ""} · {detail.session.role || ""} · {detail.session.events || 0} events
              {detail.session.parentSession ? " · " + tr("父会话") + " · " + shortId(detail.session.parentSession) : ""}
            </div>
          ) : null}
          {(detail?.events ?? []).map((event, index) => (
            <div key={index} style={{ display: "grid", gap: 2, padding: "4px 6px", border: "1px solid " + t.border, borderRadius: 4 }}>
              <div style={{ display: "flex", gap: 8, fontSize: 11, color: t.textSecondary }}>
                <span style={{ fontFamily: "monospace" }}>{event.type || "event"}</span>
                <span>{event.seq ?? ""}</span>
                <span style={{ marginInlineStart: "auto" }}>{formatTime(event.time)}</span>
              </div>
              {event.text ? <span style={{ fontSize: 12 }}>{event.text}</span> : null}
            </div>
          ))}
        </div>
      </antd.Modal>
    </WorkerCollapseCard>
  );
}

export default WorkerSessionsPanel;
