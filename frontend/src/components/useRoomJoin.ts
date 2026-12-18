// 房间加入（Matrix join → 打开）——项目页「未加入房间」行的显式动作。
//
// 为什么需要它：项目详情/项目房间列表的数据源是写入端权威 /rooms 端点，
// 其中可能出现「项目已登记、但当前 Matrix 账号尚未加入」的房间（例如项目群
// 由 Controller 创建、管理员未被邀请）。旧 UI 这类行只是一行灰字（不可点、
// 无动作）= 用户报告「点开项目之后，项目群点不进去，只有一行字」。
// 本 hook 统一管理「加入中 / 加入失败原因」，让行保持可操作而不是死行。
//
// 加入语义 = POST /matrix/rooms/{id}/join（与接受邀请同一 CS-API 路径：
// 公开房/受邀房 join 即加入；无权限房间 403 会以行内原因诚实呈现）。

const host = window.QwenPaw.host;
const React = host.React;

export interface RoomJoinState {
  /** 正在加入的房间 id（空 = 无进行中）。 */
  joiningId: string;
  /** 房间 id → 最近一次加入失败原因（成功后清除）。 */
  errors: Record<string, string>;
  /** 触发加入；失败原因落 errors（不抛给调用方）。 */
  join: (roomId: string) => void;
}

export function useRoomJoin(
  onJoinRoom?: (roomId: string) => Promise<void> | void,
): RoomJoinState {
  const [joiningId, setJoiningId] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const join = React.useCallback(
    (roomId: string) => {
      if (!onJoinRoom) return;
      setJoiningId(roomId);
      setErrors((prev) => {
        if (!(roomId in prev)) return prev;
        const next = { ...prev };
        delete next[roomId];
        return next;
      });
      void Promise.resolve()
        .then(() => onJoinRoom(roomId))
        .catch((e: unknown) => {
          const msg = e instanceof Error && e.message ? e.message : String(e);
          setErrors((prev) => ({ ...prev, [roomId]: msg }));
        })
        .finally(() => {
          setJoiningId((cur) => (cur === roomId ? "" : cur));
        });
    },
    [onJoinRoom],
  );
  return { joiningId, errors, join };
}
