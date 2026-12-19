import { requestJson } from "../api/shared";
import { sendAddressedMessage } from "../api/domains/chat";
import type { ManagerInfo } from "../api/domains/crd";
import type { TeamRoom } from "../api/domains/teams";
import {
  developmentSquadNameError,
  developmentSquadPrompt,
  developmentSquadRepositorySlug,
  parseSquadManifest,
  type SquadManifest,
} from "./developmentSquadModel";

export interface SquadDeploymentResult {
  teamName: string;
  managerName: string;
  roomId: string;
  eventId: string;
}

export async function loadSquadManifests(): Promise<SquadManifest[]> {
  const payload = (await requestJson(
    "/agentteams-proxy/development-squad",
  )) as { manifests?: Array<{ id?: string; manifest?: unknown }> };
  const manifests = Array.isArray(payload?.manifests) ? payload.manifests : [];
  const out: SquadManifest[] = [];
  for (const item of manifests) {
    if (!item || typeof item.id !== "string") continue;
    try {
      out.push(parseSquadManifest(item.manifest, item.id));
    } catch {
      // Ignore malformed catalog entries; the rest of the official catalog
      // remains usable.
    }
  }
  return out;
}

export async function deployDevelopmentSquad(
  request: {
    name: string;
    repository?: string;
    model?: string;
    manifest: SquadManifest;
    requestId: string;
  },
  managers: ManagerInfo[] | undefined,
  rooms: TeamRoom[] | undefined,
): Promise<SquadDeploymentResult> {
  const invalidName = developmentSquadNameError(request.name);
  if (invalidName) throw new Error(invalidName);
  const repository = request.repository
    ? developmentSquadRepositorySlug(request.repository) ?? undefined
    : undefined;
  if (request.manifest.provider && !repository) {
    throw new Error("填写 owner/repository，或粘贴 GitHub 仓库链接。");
  }
  if (request.model?.trim() && !/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(request.model.trim())) {
    throw new Error("请填写有效的模型名称。");
  }
  const options = request.manifest.form.fields.find((field) => field.key === "model")?.options;
  if (request.model && options && !options.includes(request.model)) {
    throw new Error("请选择清单中的模型。");
  }
  const manager = (managers ?? []).find((item) => item.name === "default");
  if (
    !manager?.roomID ||
    !manager.matrixUserID ||
    !(manager.phase === "Running" || manager.state === "Running")
  ) {
    throw new Error("默认 Manager 尚未就绪，请在助手页面检查状态。");
  }
  if (rooms && !rooms.some((room) => room.room_id === manager.roomID)) {
    throw new Error("当前账号尚未加入 Manager 会话，请先在助手页面连接。");
  }
  const receipt = await sendAddressedMessage(
    manager.roomID,
    manager.matrixUserID,
    developmentSquadPrompt({ ...request, repository }),
  );
  return {
    teamName: request.name,
    managerName: manager.name,
    roomId: manager.roomID,
    eventId: receipt.event_id,
  };
}
