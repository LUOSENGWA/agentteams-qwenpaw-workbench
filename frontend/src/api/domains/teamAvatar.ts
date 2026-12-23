// Team 头像（Controller 共享存储）：GET/PUT /api/v1/teams/{name}/avatar。
// 与 Worker 头像同源（Controller OSS + ETag）；404 = 未设置。写权限在
// Controller 侧（admin 或该团队 L2 owner），这里只负责请求与错误上抛。
import { requestJson } from "../shared";

const teamAvatarPath = (name: string): string =>
  `/agentteams-proxy/controller/api/v1/teams/${encodeURIComponent(name)}/avatar`;

export interface TeamAvatarSaveResult {
  ok: boolean;
  avatarUrl: string;
  version: string;
  contentType: string;
  size: number;
}

/** 读取共享 Team 头像；未设置（404）返回 null，其他错误抛出。 */
export async function fetchTeamAvatarBlob(name: string): Promise<Blob | null> {
  const host = window.QwenPaw.host;
  const response = await host.fetch(teamAvatarPath(name), {
    headers: { Accept: "image/png,image/jpeg,image/gif,image/webp" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.blob();
}

/** 写入共享 Team 头像（原始图片字节）。 */
export async function putTeamAvatar(
  name: string,
  image: Blob,
): Promise<TeamAvatarSaveResult> {
  return (await requestJson(teamAvatarPath(name), {
    method: "PUT",
    headers: { "Content-Type": image.type || "application/octet-stream" },
    body: image,
  })) as TeamAvatarSaveResult;
}

/** 删除共享 Team 头像（DELETE，幂等：未设置也返回成功）。 */
export async function deleteTeamAvatar(name: string): Promise<void> {
  await requestJson(teamAvatarPath(name), {
    method: "DELETE",
  });
}
