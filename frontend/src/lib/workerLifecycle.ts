/** Worker 生命周期失败摘要（Dashboard #367 对齐；只处理可展示的错误，不携带 registry 凭据）。 */
export interface WorkerLifecycleLike {
  phase?: string;
  containerState?: string;
  containerManaged?: boolean;
  updating?: boolean;
  retrying?: boolean;
  message?: string;
}

export interface WorkerLifecycleFailure {
  labelKey: string;
  /** 镜像拉取失败时只回显镜像名和 HTTP 状态，避免原 message 泄露凭据。 */
  image?: string;
  pullStatus?: string;
  detail?: string;
}

export function imagePullFailure(
  message: string | undefined,
): { image: string; status?: string } | null {
  const pull = message?.match(
    /(?:docker image pull|failed to pull image) ([\w./:-]+)(?= |$)(?: failed \(status (\d{3})\))?/,
  );
  if (!pull) return null;
  return { image: pull[1], ...(pull[2] ? { status: pull[2] } : {}) };
}

export function workerLifecycleFailure(
  worker: WorkerLifecycleLike,
): WorkerLifecycleFailure | null {
  if (worker.containerManaged === false) return null;
  const failed =
    worker.containerState === "create_failed" || worker.phase === "Failed";
  if (!failed && !worker.retrying) return null;
  const labelKey = worker.updating
    ? "更新失败"
    : failed
      ? "启动失败"
      : "运行异常";
  const pull = imagePullFailure(worker.message);
  if (pull) {
    return {
      labelKey,
      image: pull.image,
      ...(pull.status ? { pullStatus: pull.status } : {}),
    };
  }
  return {
    labelKey,
    detail:
      worker.retrying || worker.containerState === "create_failed"
        ? "未上报可展示的错误详情"
        : worker.message || "未上报可展示的错误详情",
  };
}
