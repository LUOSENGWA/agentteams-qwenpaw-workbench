// Matrix 当前账号资料变更通知（头像上传/切账号/登录/导入配置后刷新）。
// 独立小模块：组件 hook 与 API 层都能引用，避免互相 import 成环。
export const MATRIX_PROFILE_EVENT = "agentteams-matrix-profile-updated";

export function notifyMatrixProfileChanged(): void {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(MATRIX_PROFILE_EVENT));
  }
}
