// resourceControl.ts — #1536 资源控制（创建/删除 Team/Human/Worker 等）
// 权限判定纯函数：只给 Manager/Admin（L1 = permissionLevel 1）。
// 0.5.1-beta1.3 起 L2 分权 UX：L1-only 入口/区块对 L2 **整块不渲染**
// （不再「disabled + 需要 L1 提示」——L2 无 L1 账号，提示无用）；本纯函数
// 仍作为 L1 写路径的 fail-closed 门（level 未知 = false），deniedHint 仅
// 残留于 L1 内瞬态（admin 加载中入口临时 disabled）与后端 403 兜底。

/** 调用者（当前登录账号）可执行资源控制（创建/删除 Team/Human/Worker）？
 * 仅 L1（permissionLevel === 1）放行；未知（null/undefined/非 1 数值）
 * = false（fail closed——未知档位不得假设有权）。 */
export function canControlResources(
  level: number | null | undefined,
): boolean {
  return level === 1;
}

/** 入口禁用态的统一 Tooltip 文案（各入口同一措辞，i18n 键见 manage 域）。 */
export function resourceControlDeniedHint(tr: (s: string) => string): string {
  return tr("仅管理员可创建或删除资源");
}
