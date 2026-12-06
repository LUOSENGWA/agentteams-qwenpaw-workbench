/** 协议内部投影判定（controller coordination_transport.go coordinationPayload）。
 * controller 用 Matrix 房间作为 agent 调度传输：assistant_digest 等事件的
 * content 带 org.agentteams.coordination.channel_meta，其中
 * api_projection=true、teamharness_coordination.kind=assistant_digest。
 * 这类消息是给 Leader 的助手输入，不是人类聊天内容，渲染层统一丢弃。 */
export function isAgentInternalProjection(content: unknown): boolean {
  if (!content || typeof content !== "object") return false;
  const coordination = (content as Record<string, unknown>)["org.agentteams.coordination"];
  if (!coordination || typeof coordination !== "object") return false;
  const meta = (coordination as Record<string, unknown>).channel_meta;
  if (!meta || typeof meta !== "object") return false;
  const channel = meta as Record<string, unknown>;
  if (channel.api_projection !== true) return false;
  const th = channel.teamharness_coordination;
  const kind = th && typeof th === "object"
    ? String((th as Record<string, unknown>).kind || "")
    : "";
  return kind === "assistant_digest";
}