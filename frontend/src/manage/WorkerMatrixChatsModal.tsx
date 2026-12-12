// WorkerMatrixChatsModal — headless Matrix 桥运行时（DSH / Pi）的「会话」视图（房间历史）。
//
// 证据（2026-12-12 实盘）：DSH / Pi worker 无 QwenPaw app → Controller /chats 恒 400
// 「worker chats are only supported for qwenpaw workers」；适配器为每个 Matrix
// 房间分配稳定 DSH 会话并持久化到对象存储（runtime/.dsh/sessions），恢复走
// agents.resume。故 DSH 的会话 = 房间历史，本弹窗读 connector
// GET /matrix/rooms/{roomId}/messages（Matrix /messages dir=b）。
import type * as ReactNS from "react";

import type { WorkerInfo } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useWbViewport } from "../WbViewportContext";
import NarrowSheet from "../components/NarrowSheet";
import {
  fetchRoomMessages,
  fetchTeamsStructure,
  type RoomTimelineMessage,
} from "../api/domains/teams";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

interface RoomOption {
  key: string;
  label: string;
  roomId: string;
}

function fmtTs(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function WorkerMatrixChatsModal({
  worker,
  open,
  onClose,
}: {
  worker: WorkerInfo;
  open: boolean;
  onClose: () => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const { narrow } = useWbViewport();
  const [rooms, setRooms] = React.useState<RoomOption[]>([]);
  const [roomId, setRoomId] = React.useState("");
  const [messages, setMessages] = React.useState<RoomTimelineMessage[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");

  // 房间清单：个人房间（worker.roomID）+ 团队房间 / Leader DM（teams/structure）。
  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    const base: RoomOption[] = [];
    if (worker.roomID) {
      base.push({ key: "personal", label: tr("个人房间（DM）"), roomId: worker.roomID });
    }
    setRooms(base);
    setRoomId((prev) => (base.some((r) => r.roomId === prev) ? prev : base[0]?.roomId ?? ""));
    void fetchTeamsStructure()
      .then((res) => {
        if (!alive) return;
        const team = (res.tree || []).find((tm) => tm.team_name === worker.team);
        const extra: RoomOption[] = [];
        if (team?.room_id) {
          extra.push({ key: "team", label: tr("团队房间"), roomId: team.room_id });
        }
        if (team?.leader_dm_room_id) {
          extra.push({
            key: "leader-dm",
            label: tr("Leader↔Admin DM"),
            roomId: team.leader_dm_room_id,
          });
        }
        if (!extra.length) return;
        setRooms([...base, ...extra]);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [open, worker.roomID, worker.team, tr]);

  const load = React.useCallback(async (rid: string) => {
    if (!rid) return;
    setLoading(true);
    setErr("");
    try {
      const res = await fetchRoomMessages(rid, 50);
      setMessages(res.messages ?? []);
    } catch (e) {
      setMessages([]);
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open && roomId) void load(roomId);
  }, [open, roomId, load]);

  const ordered = React.useMemo(() => [...messages].reverse(), [messages]);

  const body = open ? (
    <div style={{ display: "grid", gap: 10, minWidth: 0 }}>
      <antd.Alert
        type="info"
        showIcon
        message={tr(
          "Headless Matrix 桥运行时（DSH / Pi）按 Matrix 房间持久化会话；Controller 的 /chats 端点仅支持 QwenPaw worker，此处显示房间消息历史。",
        )}
      />
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <antd.Select
          size="small"
          style={{ minWidth: 220, flex: "0 1 260px" }}
          value={roomId || undefined}
          onChange={(v: string) => setRoomId(v)}
          options={rooms.map((r) => ({ value: r.roomId, label: `${r.label} · ${r.roomId}` }))}
          placeholder={tr("无可用房间")}
        />
        <antd.Button size="small" loading={loading} onClick={() => void load(roomId)}>
          {tr("刷新")}
        </antd.Button>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("最近 {n} 条", { n: String(messages.length) })}
        </span>
      </div>
      {err ? (
        <antd.Alert type="error" showIcon message={tr("读取房间消息失败")} description={err} />
      ) : null}
      {!loading && !err && ordered.length === 0 ? (
        <div style={{ fontSize: 12, color: t.textSecondary, padding: 12 }}>
          {tr("该房间暂无可见消息")}
        </div>
      ) : null}
      <div style={{ display: "grid", gap: 6 }}>
        {ordered.map((m) => (
          <div
            key={m.event_id || `${m.sender}-${m.origin_server_ts}`}
            style={{
              border: `1px solid ${t.border}`,
              borderRadius: 8,
              padding: "6px 8px",
              background: t.cardBg,
            }}
          >
            <div style={{ fontSize: 10.5, color: t.textSecondary }}>
              {m.sender} · {fmtTs(m.origin_server_ts)}
            </div>
            <div style={{ fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {m.body}
            </div>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  if (narrow) {
    return (
      <NarrowSheet
        open={open}
        title={`${tr("会话")} · ${worker.name}`}
        onClose={onClose}
        flushTop
      >
        {body}
      </NarrowSheet>
    );
  }

  return (
    <antd.Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title={`${tr("会话")} · ${worker.name}`}
      width="min(calc(100vw - 32px), 900px)"
      centered
      styles={{
        body: {
          maxHeight: "min(76vh, 720px)",
          overflowY: "auto",
          overflowX: "hidden",
          minWidth: 0,
          padding: "12px 16px",
        },
      }}
    >
      {body}
    </antd.Modal>
  );
}