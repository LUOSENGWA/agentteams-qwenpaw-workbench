/**
 * settingsBackfill.ts — 设置页「配置回填」键（纯函数，便于单测）。
 *
 * 账号/服务器切换会改入口双槽、地址模式、每槽认证、管理员账号；若只用
 * matrix.user_id 作为回填键，同账号跨服务器/换认证时不会重新回填。
 * 键覆盖「账号 + 服务器 + 认证方式」，任一变化都会触发配置页字段重新预填。
 */
export interface SettingsBackfillConfig {
  matrix?: { user_id?: string };
  entry_url?: string;
  entry_url_wan?: string;
  address_mode?: string;
  admin_username?: string;
  config_schema?: string;
  entry_auth_lan?: { type?: string; username?: string } | null;
  entry_auth_wan?: { type?: string; username?: string } | null;
}

function authKey(a: { type?: string; username?: string } | null | undefined): string {
  return `${a?.type || "none"}:${a?.username || ""}`;
}

export function settingsBackfillKey(
  cfg: SettingsBackfillConfig | null | undefined,
): string {
  if (!cfg) return "";
  const uid = String(cfg.matrix?.user_id || "") || "__not-logged-in__";
  return [
    uid,
    String(cfg.entry_url || ""),
    String(cfg.entry_url_wan || ""),
    String(cfg.address_mode || "auto"),
    String(cfg.admin_username || ""),
    String(cfg.config_schema || ""),
    authKey(cfg.entry_auth_lan),
    authKey(cfg.entry_auth_wan),
  ].join("|");
}
