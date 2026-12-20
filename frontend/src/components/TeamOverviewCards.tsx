/** TeamOverview 子模块——自 TeamOverview.tsx 纯搬移拆出
 * （行为零变化）。 */
import {
  PictureIcon,
  ClipIcon,
  StarIcon,
  StarOutlineIcon,
  MessageIcon,
  FolderIcon,
} from "./icons";
import type * as ReactNS from "react";
import type { TeamRoom } from "../api";
import type { WorkerSessionState } from "../workerSessionState";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { MxcAvatar } from "../MxcAvatar";
import { formatChatTime } from "../util";
import WorkerSessionDot from "./WorkerSessionDot";
import {
  CARD_RADIUS,
  GREEN,
  lastBodyPreview,
  memberShortName,
  unreadBadgeOf,
  UnreadBubble,
} from "./TeamOverviewShared";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

const activateOnKey = (e: ReactNS.KeyboardEvent<HTMLElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.click();
  }
};

/** 团队群卡片（beta9.7 精简·去头像）：标题行（房间名独立顶行、全宽自动换行、
 * 2 行 clamp + hover 显全名）+ meta 行（时间/收藏/未读徽章，名称正下方小字行）
 * +项目名+N 人 tag+最后消息预览+成员 chips（点成员发 DM）。
 * 长房名换 2 行时 meta 不再挤在名称右侧（观感杂乱源）——整体下移独立一行。
 * 去掉左侧占位头像与右侧成员头像堆叠（人数语义
 * 由「N 人」tag 承担）——卡片信息密度降一档。 */
export function GroupCard({
  room,
  user_id,
  onOpenRoom,
  onDm,
  isFavorite = false,
  onToggleFavorite,
  workerMxids,
  projectTitles,
  attentionCount,
}: {
  room: TeamRoom;
  user_id?: string;
  onOpenRoom?: (roomId: string) => void;
  onDm?: (mxid: string, roomId?: string) => void;
  /** 本房间项目名（卡片名称下小字显示）。 */
  projectTitles?: string[];
  /** B3：收藏态（客户端本地）。 */
  isFavorite?: boolean;
  onToggleFavorite?: (roomId: string) => void;
  /** 全部 Worker MXID——任一 Worker 正在输入则显蓝点。 */
  workerMxids?: Set<string>;
  /** 本房间 attention 待决策条数（>0 时 meta 行显琥珀徽章；纯信息，不加点击）。 */
  attentionCount?: number;
}) {
  const t = useThemeColors();
  const tr = useT();
 // beta9.7：未读徽章改挂名称行尾（原挂占位头像角标；头像已移除）；
 // 排版·2：整体下移至名称正下方 meta 行（长名换行不再挤压 meta）。
  const ub = unreadBadgeOf(room);
 // （P8b）：成员列表默认隐藏（成员多的房间 chips 占卡高度，
  // 房间列又长又密），点「N 人」tag 展开/收起。
  const [membersOpen, setMembersOpen] = React.useState(false);
  // 团队群只表达 running（Worker 正在打字）；不显 done/idle
  //（无 per-user last-sender 数据，人类消息会误触绿）。
  const groupRunning = !!workerMxids && (room.typing || []).some((m) =>
    workerMxids.has(m),
  );
  // hover 显示 room_id（antd.Card 自带 title prop 会渲染成卡头，
  // 必须用外层 div 的原生 title 属性）。
  return (
    <div title={room.room_id}>
    <antd.Card
      hoverable
      onClick={() => onOpenRoom?.(room.room_id)}
      style={{ borderRadius: CARD_RADIUS, cursor: "pointer" }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* 标题行（群卡片排版·2）：房间名 = 卡片顶部独立一行、全宽自动换行
              （beta9.10 的 2 行 clamp 保留；长名换 2 行时不再挤压右侧 meta，
              时间/收藏/未读徽章整体下移为名称正下方的 meta 行）。
              hover title={room.name} 显全名不丢信息。 */}
          <div
            title={room.name}
            style={{
              minWidth: 0,
              fontWeight: 600,
              fontSize: 15,
              // beta9.10（D4 群卡片排版）：项目页 col2 房间列仅 ≈259px，
              // 长房名（TASK: d41-direct-harness-…）此前 whiteSpace:normal
              // 无限换行 = 3-4 行高卡 = 列表参差 + 卡片高度不一致。
              // 保留 2 行截断：溢出隐藏，悬停 title 显全名（信息不丢）。
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              wordBreak: "break-word",
            }}
          >
            {room.name}
            {groupRunning ? <WorkerSessionDot state="running" /> : null}
          </div>
          {/* meta 行（自名称行尾下移）：时间 + 收藏星 + 未读徽章（小字紧凑行，
              位于名称正下方；行为全部保持：收藏 stopPropagation 防误开房间、
              未读徽章红=highlight/灰=普通未读）。 */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginTop: 2,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontSize: 11,
                color: t.textSecondary,
                fontWeight: 400,
                flexShrink: 0,
              }}
            >
              {formatChatTime(room.last_ts)}
            </span>
            {/* B3：收藏切换（stopPropagation 防误开房间） */}
            <span
              role="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite?.(room.room_id);
              }}
              style={{
                cursor: "pointer",
                fontSize: 15,
                color: isFavorite ? "#faad14" : t.textSecondary,
                opacity: isFavorite ? 1 : 0.45,
                display: "inline-flex",
                flexShrink: 0,
              }}
              title={isFavorite ? tr("取消收藏") : tr("收藏到顶部")}
            >
              {isFavorite ? <StarIcon size={15} /> : <StarOutlineIcon size={15} />}
            </span>
            {/* 未读徽章（红=highlight/灰=普通未读）。 */}
            {ub ? (
              <span
                style={{
                  minWidth: 18,
                  height: 18,
                  padding: "0 5px",
                  boxSizing: "border-box",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9,
                  fontSize: 11,
                  fontWeight: 600,
                  color: "#fff",
                  background: ub.color,
                  flexShrink: 0,
                }}
              >
                {ub.count > 99 ? "99+" : ub.count}
              </span>
            ) : null}
            {/* 房间操作（退出/退出并删除）已收口到「房间详情」Drawer。 */}
          </div>
          {/* 房间名下面显示项目名
 （数据=Controller 工作流事件 room_id→title；无项目不占行）。 */}
          {projectTitles && projectTitles.length ? (
            <div
              style={{
                fontSize: 11,
                color: t.textSecondary,
                marginTop: 2,
                // 多项目名自动换行（不 ellipsis 截断）；卡高随内容。
                whiteSpace: "normal",
                wordBreak: "break-word",
              }}
            >
              <span style={{ display: "inline-flex", verticalAlign: "-1px", marginRight: 3 }}>
                <FolderIcon size={10} />
              </span>
              {projectTitles.join("、")}
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
            {/* P8b：N 人 tag 兼作成员列表开关（点成员仍走 chip 的 DM 入口） */}
            <antd.Tag
              style={{ margin: 0, cursor: "pointer", userSelect: "none" }}
              title={membersOpen ? tr("隐藏成员") : tr("显示成员")}
              onClick={(e: ReactNS.MouseEvent) => {
                e.stopPropagation();
                setMembersOpen(!membersOpen);
              }}
            >
              {tr("{n} 人", { n: room.member_count })} {membersOpen ? "▴" : "▾"}
            </antd.Tag>
            {/* attention 待决策徽章（L2：纯信息提示，卡片点击行为不变）。 */}
            {attentionCount ? (
              <antd.Tag
                color="orange"
                style={{ margin: 0, fontSize: 11, lineHeight: "18px" }}
              >
                {tr("⏳ 待决策 {n}", { n: attentionCount })}
              </antd.Tag>
            ) : null}
          </div>
          {/* 最后消息正文预览（72 字 + 媒体标记）。 */}
          {(() => {
            const p = lastBodyPreview(room.last_body);
            return p ? (
              <div
                style={{
                  fontSize: 12,
                  color: t.textSecondary,
                  marginTop: 4,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={p.text}
              >
                {p.marker === "img" ? <PictureIcon size={11} style={{ verticalAlign: "-1px", marginRight: 2 }} /> : p.marker === "file" ? <ClipIcon size={11} style={{ verticalAlign: "-1px", marginRight: 2 }} /> : null}
                {p.text}
              </div>
            ) : null;
          })()}
          {/* 成员 chips：点击成员 → DM（任务发起入口）。
 P8b：默认隐藏（membersOpen 才渲染），点「N 人」tag 展开。 */}
          {onDm && membersOpen ? (
            <div
              style={{
                display: "flex",
                gap: 6,
                marginTop: 8,
                flexWrap: "wrap",
              }}
            >
              {Object.entries(room.members || {}).map(([mxid, member]) => (
                <antd.Tag
                  key={mxid}
                  style={{
                    margin: 0,
                    cursor: mxid === user_id ? "default" : "pointer",
                  }}
                  onClick={(e: ReactNS.MouseEvent) => {
                    e.stopPropagation();
                    if (mxid !== user_id) onDm(mxid);
                  }}
                >
                  {memberShortName(mxid, member)}
                  {mxid === user_id ? tr("（我）") : <MessageIcon size={10} style={{ marginLeft: 3, verticalAlign: "-1px" }} />}
                </antd.Tag>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </antd.Card>
    </div>
  );
}

/** DM 紧凑卡片：头像 + 对方名 + 未读。 */
export function DmCard({
  room,
  user_id,
  onOpenRoom,
  isFavorite = false,
  onToggleFavorite,
  sessionState,
  attentionCount,
}: {
  room: TeamRoom;
  user_id?: string;
  onOpenRoom?: (roomId: string) => void;
  /** B3：收藏态（客户端本地）。 */
  isFavorite?: boolean;
  onToggleFavorite?: (roomId: string) => void;
  /** 对方 Worker 的 session 状态（仅 Worker 个人房间有值）。 */
  sessionState?: WorkerSessionState;
  /** 本房间 attention 待决策条数（>0 时名称行显琥珀徽章；纯信息，不加点击）。 */
  attentionCount?: number;
}) {
  const other = Object.entries(room.members || {}).find(
    ([mxid]) => mxid !== user_id,
  );
  const t = useThemeColors();
  const tr = useT();
  // 对方 localpart（@alice:domain → alice）——显示名回退 + 头像首字母源。
  const otherLocalpart = other
    ? (other[0].split(":")[0] || "").replace(/^@/, "") || other[0]
    : "";
  // 显示名：优先真实 m.room.name（发起任务流程写入），无名房间回退
  // 「私聊 · <对方 localpart>」——不再显示空白。name_fallback=true 是
  // 后端对无名房间的回退命名，不算真实房名。
  const otherName =
    room.name && !room.name_fallback
      ? room.name
      : other
        ? tr("私聊 · {name}", { name: otherLocalpart })
        : room.name;
  // 头像首字母从对方名取（避免回退名「私聊 · …」首字母是「私」）。
  const avatarInitial = (otherLocalpart || room.name || "?")
    .slice(0, 1)
    .toUpperCase();
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenRoom?.(room.room_id)}
      onKeyDown={activateOnKey}
      title={room.room_id}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 12px",
        borderRadius: 8,
        cursor: "pointer",
        border: `1px solid ${t.border}`,
        background: t.popoverBg,
      }}
    >
 {/* 未读徽章挂头像右上角（原名称行内灰胶囊）。 */}
      {(() => {
        const avatar = (
          <MxcAvatar
            url={other?.[1].avatar_url}
            size={32}
            style={{ backgroundColor: GREEN, flexShrink: 0 }}
          >
            {avatarInitial}
          </MxcAvatar>
        );
        // 自绘 UnreadBubble（居中+含住+白描边环）。
        const ub = unreadBadgeOf(room);
        return (
          <div style={{ position: "relative", flexShrink: 0, lineHeight: 0 }}>
            {avatar}
            {ub ? <UnreadBubble count={ub.count} color={ub.color} /> : null}
          </div>
        );
      })()}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: 14,
            // DM 名自动换行防省略号丢信息（行尾收藏/⋯随 inline 流续排）。
            whiteSpace: "normal",
            wordBreak: "break-word",
          }}
        >
          {otherName}
          {sessionState ? <WorkerSessionDot state={sessionState} /> : null}
          {/* B3：收藏切换（stopPropagation 防误开房间） */}
          <span
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite?.(room.room_id);
            }}
            style={{
              cursor: "pointer",
              fontSize: 14,
              color: isFavorite ? "#faad14" : t.textSecondary,
              opacity: isFavorite ? 1 : 0.45,
              marginLeft: 6,
              display: "inline-flex",
            }}
            title={isFavorite ? tr("取消收藏") : tr("收藏到顶部")}
          >
            {isFavorite ? <StarIcon size={14} /> : <StarOutlineIcon size={14} />}
          </span>
          {/* attention 待决策徽章（L2：纯信息提示，卡片点击行为不变）。 */}
          {attentionCount ? (
            <antd.Tag
              color="orange"
              style={{
                margin: 0,
                marginLeft: 6,
                fontSize: 11,
                lineHeight: "18px",
                verticalAlign: "1px",
              }}
            >
              {tr("⏳ 待决策 {n}", { n: attentionCount })}
            </antd.Tag>
          ) : null}
          {/* 房间操作（退出/退出并删除）已收口到「房间详情」Drawer。 */}
        </div>
        <div
          style={{
            fontSize: 12,
            color: t.textSecondary,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={(() => {
            const p = lastBodyPreview(room.last_body);
            return p ? `${tr("最后消息")}：${p.text}` : undefined;
          })()}
        >
          {tr("最后消息")} {formatChatTime(room.last_ts) || "—"}
          {(() => {
            const p = lastBodyPreview(room.last_body);
            return p ? (
              <span style={{ marginLeft: 6, opacity: 0.85 }}>
                {p.marker === "img" ? <PictureIcon size={11} style={{ verticalAlign: "-1px", marginRight: 2 }} /> : p.marker === "file" ? <ClipIcon size={11} style={{ verticalAlign: "-1px", marginRight: 2 }} /> : null}
                {p.text}
              </span>
            ) : null;
          })()}
        </div>
      </div>
    </div>
  );
}
