import { MessageIcon, WarnIcon } from "./icons";
import { fetchMemberMessages, type MemberMessage } from "../api";
import { useAvatarUrl } from "../useAvatar";
import { useSharedManagerAvatar, useSharedWorkerAvatar } from "../useWorkerAvatar";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import ApprovalControl from "./ApprovalControl";
import { formatChatTime } from "../util";
import { isQwenpawOnlyDisabled } from "../runtimeGuard";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const PRIMARY = "var(--app-accent, #FF7F16)";

const ROLE_LABEL: Record<string, string> = {
  leader: "领",
  worker: "工",
  critic: "审",
  unknown: "成员",
};

const ROLE_COLOR: Record<string, string> = {
  leader: "#fa8c16",
  worker: "#1677ff",
  critic: "#52c41a",
  unknown: "#999",
};

interface MemberDetailProps {
  mxid: string;
  displayName: string;
  avatarUrl?: string;
  /** 角色（领/工/审/成员）：从 Worker 树推断，未知时不显示。 */
  role?: string;
  /**
 * Worker 容器名（Worker 树正源映射）：提供时显示「工具执行安全」
 * 审批卡（5.0.0-beta.3：聊天房间页也可改审批模式）。人类成员无此映射。
 */
  workerName?: string;
  /** Manager 名（成员映射）：优先展示共享 Manager 头像（与消息头像同口径）。 */
  managerName?: string;
  /** 所在房间（最近消息扫描范围）。 */
  roomId?: string;
  roomName?: string;
  /** 打开/创建与该成员的私聊。 */
  onDm?: (mxid: string) => void;
  /** 在当前房间输入框插入 @提及（5.0.0-beta.4）。 */
  onMention?: (mxid: string) => void;
  /** 打开该 Worker 的会话抽屉（与消息头像「查看会话」同一入口）。 */
  onOpenChats?: (workerName: string) => void;
  /** 该 Worker 的 runtime（「查看会话」入口可见性门控；qwenpaw 独有面）。 */
  workerRuntime?: string;
  onClose: () => void;
}

/** 成员详情卡：头像/身份/角色 + 房间内最近消息 + DM。 */
export default function MemberDetail(props: MemberDetailProps) {
  const {
    mxid,
    displayName,
    avatarUrl,
    role,
    workerName,
    managerName,
    roomId,
    roomName,
    onDm,
    onMention,
    onOpenChats,
    workerRuntime,
    onClose,
  } = props;
  const t = useThemeColors();
  const tr = useT();
  const [messages, setMessages] = React.useState<MemberMessage[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  // 消息头像（9.556 Worker / 9.557 Manager）优先共享存储头像；成员详情卡与
  // 消息头像同一口径，避免点开头像后看到旧 Matrix 头像或字母回退。
  const sharedWorker = useSharedWorkerAvatar(workerName);
  const sharedManager = useSharedManagerAvatar(managerName);
  // mxc 头像走 blob objectURL（裂图修，8 处之一）。
  const avatarSrc = useAvatarUrl(avatarUrl);
  const resolvedAvatarSrc = sharedWorker || sharedManager || avatarSrc;

  React.useEffect(() => {
    if (!roomId) return;
    let alive = true;
    setLoading(true);
    setError("");
    fetchMemberMessages(roomId, mxid, 5)
      .then((res) => {
        if (alive) setMessages(res.messages || []);
      })
      .catch((e) => {
        if (alive)
          setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [roomId, mxid]);

  const roleLabel = role ? tr(ROLE_LABEL[role] || role) : null;
  const roleColor = role ? ROLE_COLOR[role] || "#999" : "#999";
  // 「查看会话」入口：与消息头像弹层同一功能、同一可见性门控
  // （worker chats 是 qwenpaw 独有面，非 qwenpaw runtime 不显示）。
  const chatsGated = !!workerName && !!onOpenChats && !isQwenpawOnlyDisabled(workerRuntime);

  return (
    <antd.Drawer
      open
      onClose={onClose}
      width={360}
      title={tr("成员详情")}
      styles={{ body: { padding: 14, background: t.bg } }}
    >
      {/* 身份区 */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <antd.Avatar
          size={48}
          src={resolvedAvatarSrc}
          style={{ backgroundColor: PRIMARY, fontSize: 20 }}
        >
          {displayName.slice(0, 1).toUpperCase()}
        </antd.Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 700, fontSize: 15, color: t.text }}>
              {displayName}
            </span>
            {roleLabel ? (
              <antd.Tag color={roleColor} style={{ margin: 0 }}>
                {roleLabel}
              </antd.Tag>
            ) : null}
          </div>
          <div
            style={{
              color: t.textSecondary,
              fontSize: 12,
              wordBreak: "break-all",
              marginTop: 2,
            }}
          >
            {mxid}
          </div>
        </div>
      </div>

      {/* 操作 */}
      <div style={{ display: "flex", gap: 8, margin: "12px 0", flexWrap: "wrap" }}>
        {onDm ? (
          <antd.Button
            size="small"
            type="primary"
            style={{ backgroundColor: PRIMARY, borderColor: PRIMARY }}
            onClick={() => {
              onDm(mxid);
              onClose();
            }}
          >
            <MessageIcon size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} /> {tr("私聊")}
          </antd.Button>
        ) : null}
        {onMention ? (
          <antd.Button
            size="small"
            onClick={() => {
              onMention(mxid);
              onClose();
            }}
          >
            @{tr("提及")}
          </antd.Button>
        ) : null}
        {chatsGated ? (
          <antd.Button
            size="small"
            onClick={() => {
              onOpenChats(workerName);
              onClose();
            }}
          >
            <MessageIcon size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} /> {tr("查看会话")}
          </antd.Button>
        ) : null}
      </div>

      {/* 工具执行安全（5.0.0-beta.3：房间页成员卡也可改审批模式） */}
      {workerName ? (
        <div style={{ margin: "12px 0" }}>
          <ApprovalControl workerName={workerName} />
        </div>
      ) : null}

      {/* 最近消息 */}
      <div
        style={{
          fontSize: 12.5,
          fontWeight: 700,
          color: t.textSecondary,
          margin: "10px 0 6px",
        }}
      >
        {tr("最近消息")}
        {roomName ? (
          <span style={{ fontWeight: 400, marginLeft: 6 }}>
            · {roomName}
          </span>
        ) : null}
      </div>
      {loading ? (
        <antd.Skeleton active paragraph={{ rows: 3 }} />
      ) : error ? (
        <div style={{ color: "#ff4d4f", fontSize: 12.5, display: "flex", alignItems: "center", gap: 4 }}><WarnIcon size={12} /> {error}</div>
      ) : messages.length === 0 ? (
        <div style={{ color: t.textSecondary, fontSize: 12.5 }}>
          {tr("暂无消息")}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 6 }}>
          {messages.map((m) => (
            <div
              key={m.event_id}
              style={{
                background: t.bubbleOther,
                borderRadius: 8,
                padding: "6px 10px",
                fontSize: 12.5,
                color: t.text,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              <div style={{ color: t.textSecondary, fontSize: 11, marginBottom: 2 }}>
                {formatChatTime(m.origin_server_ts)}
              </div>
              {m.body.slice(0, 300)}
            </div>
          ))}
        </div>
      )}
    </antd.Drawer>
  );
}
