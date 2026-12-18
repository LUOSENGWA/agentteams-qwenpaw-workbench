// 房间加入（Matrix join）错误语义（beta9.33）——
// 复现证据见 state/r1-2/UI-DESIGN-20261125-workbench-rail-topology-artifacts.md §1 第 5 行：
// - 500 M_UNKNOWN "error sending request" = 房间 ID 的服务器名（!room:SERVER 的
//   SERVER 段）≠ 本环境 homeserver（regtest 时代旧数据残留，homeserver 无法
//   路由到旧服务器名）；
// - 403 M_FORBIDDEN "cannot join a room that is not public" = 私有房间且
//   当前账号未被邀请（种子项目绕过 controller 直接写库、源房裸建）；
// - 「401」= 用户对该 403 响应体 "Auth check failed..." 的读法；本库对
//   401 / token 失效统一映射为「登录状态已失效」。
// 纯函数（无宿主依赖，node --test 可直接加载）。

import { httpErrorDetail, httpErrorStatus } from "../api/shared";
import { translate } from "../i18n";

/** 解析 Matrix ID 的服务器名段（MXID @user:SERVER / 房间 ID !room:SERVER；
 *  无冒号或解析失败 = 空串）。 */
export function serverPartOfMatrixId(id: string): string {
  const s = (id || "").trim();
  const i = s.indexOf(":");
  if (i < 0 || i === s.length - 1) return "";
  return s.slice(i + 1);
}

/** 预检：房间 ID 的服务器名 ≠ 自身 MXID 的服务器名 → 返回远端服务器名
 *  （该房间不可能被本环境 homeserver 加入，不必发请求）；
 *  返回 null = 本地房间或无法解析（放行到真实请求，由服务端裁决）。 */
export function roomServerMismatch(roomId: string, myUserId: string): string | null {
  const localServer = serverPartOfMatrixId(myUserId);
  const roomServer = serverPartOfMatrixId(roomId);
  if (!localServer || !roomServer) return null;
  return roomServer === localServer ? null : roomServer;
}

/** join 失败的语义化描述（requestJson 错误形态 = "HTTP {status}: {detail}"）。
 *  命中已知形态返回中文语义文案（经 translate 走 en 字典），未命中回退
 *  原始错误消息（不吞错、不谎报成功）。 */
export function describeJoinFailure(e: unknown): string {
  const status = httpErrorStatus(e);
  const detail = httpErrorDetail(e) || "";
  if (status === 401 || /M_UNKNOWN_TOKEN|M_GONE|Unknown token/i.test(detail)) {
    return translate("登录状态已失效——请刷新页面后重试");
  }
  if (status === 403 && /not `public`|cannot join/i.test(detail)) {
    return translate("该房间为私有且当前账号未被邀请，无法直接加入");
  }
  if (
    status === 500 &&
    /error sending request|Request error/i.test(detail)
  ) {
    return translate("无法连接该房间所在服务器（房间可能已失效或服务器名不匹配）");
  }
  if (e instanceof Error) return e.message;
  return String(e);
}
