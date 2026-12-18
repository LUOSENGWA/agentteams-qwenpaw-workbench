/**
 * Ensure a normal QwenPaw console chat lives in a dedicated "AgentTeams"
 * group in the host sidebar. PawApp-owned chats are hidden by the host
 * sidebar, so this creates/uses an ordinary console chat instead.
 */
export type AgentTeamsChatGroupResult = {
  groupId: string;
  chatId: string;
  createdGroup: boolean;
  createdChat: boolean;
};

type ChatRecord = {
  id?: string;
  session_id?: string;
  name?: string;
  user_id?: string;
  group_id?: string;
};

const GROUP_NAME = "AgentTeams";
const CHAT_SESSION_ID = "agentteams-secretary";
const CHAT_NAME = "AgentTeams 秘书";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const host = window.QwenPaw?.host;
  if (!host || typeof host.fetch !== "function") {
    throw new Error("QwenPaw host.fetch is unavailable");
  }
  const response = await host.fetch(path, init);
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!response.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data);
    throw new Error(`HTTP ${response.status}: ${detail.slice(0, 200)}`);
  }
  return data as T;
}

export async function ensureAgentTeamsChatGroup(): Promise<AgentTeamsChatGroupResult> {
  const groupsResponse = await requestJson<unknown>("/chats/groups");
  const groups = Array.isArray(groupsResponse)
    ? groupsResponse
    : (groupsResponse as { groups?: unknown[] })?.groups || [];
  let group = groups.find(
    (item): item is { id: string; name?: string; kind?: string } =>
      typeof item === "object" &&
      item !== null &&
      (item as { name?: string }).name === GROUP_NAME &&
      (item as { kind?: string }).kind === "custom",
  ) as { id: string } | undefined;
  let createdGroup = false;
  if (!group) {
    group = await requestJson<{ id: string }>("/chats/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: GROUP_NAME }),
    });
    createdGroup = true;
  }

  const chatsResponse = await requestJson<unknown>("/chats?channel=console");
  const chats = Array.isArray(chatsResponse)
    ? chatsResponse
    : ((chatsResponse as { chats?: unknown[] })?.chats || []);
  const records = chats.filter(
    (item): item is ChatRecord => typeof item === "object" && item !== null,
  );
  const existing = records.find((chat) => chat.session_id === CHAT_SESSION_ID);
  if (existing?.id) {
    let moved = false;
    if (existing.group_id !== group.id) {
      await requestJson(`/chats/${encodeURIComponent(existing.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group_id: group.id }),
      });
      moved = true;
    }
    return {
      groupId: group.id,
      chatId: existing.id,
      createdGroup,
      createdChat: moved,
    };
  }

  const userId = records.find(
    (chat) =>
      chat.user_id &&
      chat.session_id &&
      !String(chat.session_id).startsWith("pawapp:"),
  )?.user_id || "default";
  const created = await requestJson<{ id: string }>("/chats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: CHAT_SESSION_ID,
      name: CHAT_NAME,
      user_id: userId,
      channel: "console",
      group_id: group.id,
    }),
  });
  if (!created.id) {
    throw new Error("QwenPaw returned a chat without id");
  }
  return {
    groupId: group.id,
    chatId: created.id,
    createdGroup,
    createdChat: true,
  };
}
