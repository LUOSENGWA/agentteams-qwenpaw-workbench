/**
 * entryDraft.ts — D41 单一入口草稿校验（纯函数，便于脱离宿主单测）。
 *
 * 单入口设置页只保留 3 个字段：入口地址 + Matrix 账号 + Matrix 密码。
 * 地址允许省略协议（`host:port`）——与其余地址条目一致，由后端按
 * https 优先探测解析；显式协议只接受 http/https。密码已保存时留空 =
 * 保持已存值（hasSavedPassword）。
 */

export interface EntryDraft {
  entry: string;
  /** 外网入口（对齐鸿蒙 App A8）：与 entry（内网）双槽，至少一个非空。 */
  entryWan?: string;
  username: string;
  password: string;
  /** 后端 credential_state.admin_password === "saved"（留空=保持不变）。 */
  hasSavedPassword: boolean;
}

/** 草稿入口地址归一：去首尾空白 + 去尾斜杠（协议由后端探测）。 */
export function normalizeEntryDraftUrl(raw: string): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  return s.replace(/\/+$/, "");
}

/** 校验单入口草稿；通过返回 null，失败返回可展示的中文错误。 */
export function validateEntryDraft(d: EntryDraft): string | null {
  const lan = normalizeEntryDraftUrl(d.entry);
  const wan = normalizeEntryDraftUrl(d.entryWan || "");
  if (!lan && !wan) return "请填写 AgentTeams 入口地址（内网或外网至少一个）";
  for (const entry of [lan, wan]) {
    if (!entry) continue;
    if (/\s/.test(entry))
      return "入口地址不能包含空格（示例 http://agentteams.example.com）";
    const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(entry);
    if (scheme && !/^https?$/i.test(scheme[1])) return "入口地址仅支持 http/https";
  }
  if (!d.username.trim()) return "请填写 Matrix 账号";
  if (!d.password.trim() && !d.hasSavedPassword)
    return "请填写 Matrix 密码";
  return null;
}
