/** Low-zoom glyph for a dot: supplements color/shape without adding text. */
export function dotStatusGlyph(status?: string): string {
  const s = (status || "").toLowerCase();
  if (s.includes("cancel")) return "⊘";
  if (s.includes("fail") || s.includes("error")) return "×";
  if (s.includes("block") || s.includes("paused")) return "!";
  if (s.includes("revis")) return "↻";
  if (s.includes("complet") || s.includes("done") || s.includes("success") || s.includes("merged")) return "✓";
  if (s.includes("run") || s.includes("progress") || s.includes("active") || s.includes("execut") || s.includes("assign")) return "▶";
  return "";
}
