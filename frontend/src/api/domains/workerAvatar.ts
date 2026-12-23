// Worker 头像（对齐 Dashboard PR #275 + A→B 共享方案）：图片/选择经 Controller
// 的共享存储 API（/api/v1/workers/{name}/avatar）；PUT 后 Controller 会尽力
// 同步 Worker 的 Matrix profile。GET 走 host.fetch 拿二进制，404=未设置。
import { requestJson } from "../shared";

const workerAvatarPath = (name: string): string =>
  `/agentteams-proxy/controller/api/v1/workers/${encodeURIComponent(name)}/avatar`;

export interface WorkerAvatarSaveResult {
  ok: boolean;
  avatarUrl: string;
  version: string;
  matrixSynced: boolean;
  matrixError?: string;
  contentType: string;
  size: number;
}

/** 读取共享 Worker 头像；未设置（404）返回 null，其他错误抛出。 */
export async function fetchWorkerAvatarBlob(name: string): Promise<Blob | null> {
  const host = window.QwenPaw.host;
  const response = await host.fetch(workerAvatarPath(name), {
    headers: { Accept: "image/png,image/jpeg,image/gif,image/webp" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.blob();
}

/** 写入共享 Worker 头像（原始图片字节）。 */
export async function putWorkerAvatar(
  name: string,
  image: Blob,
): Promise<WorkerAvatarSaveResult> {
  return (await requestJson(workerAvatarPath(name), {
    method: "PUT",
    headers: { "Content-Type": image.type || "application/octet-stream" },
    body: image,
  })) as WorkerAvatarSaveResult;
}

/** 删除共享 Worker 头像（DELETE，幂等：未设置也返回成功）。 */
export async function deleteWorkerAvatar(name: string): Promise<void> {
  await requestJson(workerAvatarPath(name), {
    method: "DELETE",
  });
}
