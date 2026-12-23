// Manager 头像（Controller 共享存储）：GET/PUT/DELETE /api/v1/managers/{name}/avatar。
// 与 Worker/Team 头像同源（Controller OSS + ETag）；404 = 未设置。写权限在
// Controller 侧（仅 L1 admin），这里只负责请求与错误上抛。
import { requestJson } from "../shared";

const managerAvatarPath = (name: string): string =>
  `/agentteams-proxy/controller/api/v1/managers/${encodeURIComponent(name)}/avatar`;

export interface ManagerAvatarSaveResult {
  ok: boolean;
  avatarUrl: string;
  version: string;
  contentType: string;
  size: number;
}

/** 读取共享 Manager 头像；未设置（404）返回 null，其他错误抛出。 */
export async function fetchManagerAvatarBlob(name: string): Promise<Blob | null> {
  const host = window.QwenPaw.host;
  const response = await host.fetch(managerAvatarPath(name), {
    headers: { Accept: "image/png,image/jpeg,image/gif,image/webp" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.blob();
}

/** 写入共享 Manager 头像（原始图片字节）。 */
export async function putManagerAvatar(
  name: string,
  image: Blob,
): Promise<ManagerAvatarSaveResult> {
  return (await requestJson(managerAvatarPath(name), {
    method: "PUT",
    headers: { "Content-Type": image.type || "application/octet-stream" },
    body: image,
  })) as ManagerAvatarSaveResult;
}

/** 删除共享 Manager 头像（DELETE，幂等：未设置也返回成功）。 */
export async function deleteManagerAvatar(name: string): Promise<void> {
  await requestJson(managerAvatarPath(name), {
    method: "DELETE",
  });
}
