// Outbound @mention detection shared by chat send paths (pure, node-testable).
// Element-style triple: localpart/display-name matching plus full Matrix ID.

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Extract room members explicitly mentioned in text. Matches localpart,
 * display name, or full Matrix ID; word boundaries avoid @sys matching
 * @sys-dev. */
export function detectMentions(
  text: string,
  members?: Record<string, { display_name?: string }>,
): string[] {
  const out: string[] = [];
  if (!members) return out;
  const lower = text.toLowerCase();
  for (const [mxid, member] of Object.entries(members)) {
    const local = (mxid.split(":")[0] || mxid).replace(/^@/, "").toLowerCase();
    const full = mxid.replace(/^@/, "").toLowerCase();
    const disp = (member?.display_name || "").trim().toLowerCase();
    const reLocal = new RegExp(`@${escapeRe(local)}(?![\\w.=-])`, "i");
    const reFull = new RegExp(`@${escapeRe(full)}(?![\\w.=-])`, "i");
    const reDisp = disp
      ? new RegExp(`@${escapeRe(disp)}(?![\\w.=-])`, "i")
      : null;
    if (reLocal.test(lower) || reFull.test(lower) || (reDisp && reDisp.test(lower))) {
      out.push(mxid);
    }
  }
  return out;
}
