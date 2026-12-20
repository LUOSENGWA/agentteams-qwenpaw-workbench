/**
 * Content-driven Project workspace layout.
 *
 * The old shell used three unrelated numbers (1280/768/500px) and could leave
 * a 191px chat column on a 768px tablet. These helpers make the chat width the
 * invariant: project panels shrink/drawer before the conversation does.
 */
export const PROJECT_WORKSPACE_MAIN_PAD = 40;
export const PROJECT_WORKSPACE_MIN_CHAT = 560;
export const PROJECT_LEFT_MIN = 380;
export const PROJECT_LEFT_MAX = 680;
export const PROJECT_LEFT_DEFAULT = 460;
export const PROJECT_WORKSPACE_NARROW_WIN = 1024;

export type ProjectWorkspaceTier = "wide" | "mid" | "narrow";

export interface ProjectWorkspaceLayoutInput {
  winW: number;
  leftWidth: number;
  railWidth: number;
}

export interface ProjectWorkspaceLayout {
  tier: ProjectWorkspaceTier;
  /** Effective left column width after reserving the chat minimum. */
  leftW: number;
  contentW: number;
  /** True only when the right rail can sit beside a comfortably wide chat. */
  sideRail: boolean;
}

export function computeProjectWorkspaceLayout(
  input: ProjectWorkspaceLayoutInput,
): ProjectWorkspaceLayout {
  const winW = Number.isFinite(input.winW) ? Math.max(0, input.winW) : 0;
  const contentW = Math.max(0, winW - PROJECT_WORKSPACE_MAIN_PAD);
  const narrow = winW < PROJECT_WORKSPACE_NARROW_WIN;
  const requestedLeft = Number.isFinite(input.leftWidth)
    ? input.leftWidth
    : PROJECT_LEFT_DEFAULT;
  const requestedRail = Number.isFinite(input.railWidth)
    ? input.railWidth
    : 320;
  if (narrow) {
    return {
      tier: "narrow",
      leftW: contentW,
      contentW,
      sideRail: false,
    };
  }
  const leftW = Math.max(
    PROJECT_LEFT_MIN,
    Math.min(
      PROJECT_LEFT_MAX,
      Math.min(requestedLeft, contentW - PROJECT_WORKSPACE_MIN_CHAT),
    ),
  );
  const sideRail = contentW - leftW - requestedRail >= PROJECT_WORKSPACE_MIN_CHAT;
  return {
    tier: sideRail ? "wide" : "mid",
    leftW,
    contentW,
    sideRail,
  };
}
