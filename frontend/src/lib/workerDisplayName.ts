// Agent 展示名（对齐 Dashboard #287）：优先 Controller 的 workerName（显式
// 显示名），否则解析 IDENTITY.md 的 Name: 字段，最后回落 CR 名。
// 解析规则与 Dashboard `worker-display-name.ts` 保持一致（跳过 fenced code，
// 忽略模板占位 `_(pick something you like)_`）。
export interface WorkerDisplayNameSource {
  name?: string;
  worker_name?: string;
  workerName?: string;
  identity?: string;
}

export function workerIdentityName(identity?: string): string | undefined {
  let fence: string | undefined;
  for (const line of identity?.split(/\r?\n/) ?? []) {
    const fenceMarker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (fenceMarker?.[1].startsWith(fence) && !fenceMarker[2].trim()) {
        fence = undefined;
      }
      continue;
    }
    if (fenceMarker) {
      fence = fenceMarker[1];
      continue;
    }
    const field = /^ {0,3}(?:-\s+)?(?:\*\*Name:\*\*|\*\*Name\*\*:|Name:)\s*(.*)$/i.exec(
      line,
    );
    const value = field?.[1].trim();
    if (
      value &&
      !/^[_*`]?(?:\(pick something you like\))[_*`]?$/i.test(value)
    ) {
      return value;
    }
  }
  return undefined;
}

export function workerDisplayName(worker: WorkerDisplayNameSource): string {
  const explicit = (worker.workerName || "").trim();
  if (explicit) return explicit;
  return (
    workerIdentityName(worker.identity) ||
    worker.name ||
    worker.worker_name ||
    ""
  );
}
