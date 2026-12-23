/** 头像占位字符：取展示名首个可见字符（中英文/数字），空则回退 #。 */
export function avatarLetter(name: string): string {
  const s = String(name || "").trim();
  if (!s) return "#";
  const first = Array.from(s)[0];
  return /[a-zA-Z0-9]/.test(first) ? first.toUpperCase() : first;
}
