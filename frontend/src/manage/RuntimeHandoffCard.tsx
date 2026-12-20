/**
 * RuntimeHandoffCard.tsx — Worker 详情·运行时切换卡（0.5.2-beta2，#263/#1655）。
 *
 * 协议 = api/domains/runtimeHandoff（ETag CAS + phase 2s 轮询，与 dashboard
 * worker-runtime-handoff.tsx 同源；**禁用裸 PUT spec.runtime**——直改 CRD 绕过
 * preflight/checkpoint/恢复状态机，1.2.8 起切换唯一正规入口是本协议）。
 *
 * 门控与降级（「数据在才渲染」纪律）：
 * - L1-only（与唤醒/休眠/重启同门控）：无 token → 整卡不渲染；
 * - GET 404/405（老控制器无路由）→ unsupported 整卡隐藏，不报错；
 * - 其它读失败 → 卡内错误行 + 重读按钮（诚实显形，不吞错）；
 * - 503（状态存储不可用）= 读失败显形（后端文本原样透出）。
 *
 * 交互：
 * - 无在途 handoff：当前运行时 + 目标下拉（6 值，当前值禁用）+ 「开始切换」
 *   （危险操作确认：停当前实例、中断进行中的任务）；
 * - 在途：source → target + phase 状态标签 + 请求 id + target_failure 红字告警；
 *   2s 轮询至 completed（完成 = 成功提示 + invalidateTags + 写后强读）；
 * - POST 409（切换在途 / ETag 冲突 / 状态非 Running）→ 后端文本原样透出 +
 *   重读刷新（在途展示接管）。
 */
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  HANDOFF_TARGET_RUNTIMES,
  fetchRuntimeHandoff,
  httpErrorStatus,
  isHandoffInProgress,
  newHandoffRequestId,
  startRuntimeHandoff,
  type WorkerInfo,
  type WorkerRuntimeHandoffSnapshot,
  type RuntimeHandoffOperation,
} from "../api";
import { invalidateTags } from "../requestCache";
import { RUNTIME_LABELS, RUNTIME_TAG_COLOR } from "../components/WorkerManageShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** phase → 文案键（phase 全集见 api/domains/runtimeHandoff；未知 phase 原样透出）。 */
const PHASE_LABEL_KEY: Record<string, string> = {
  preflight: "预检中",
  draining: "停止领取新工作",
  checkpointed: "已保存检查点",
  source_lost: "源实例失联",
  stopping: "正在停止旧实例",
  stopped: "已确认旧实例停止",
  creating: "正在创建目标实例",
  recovering: "等待新实例就绪",
  completed: "运行时已切换",
};
/** phase → antd Tag 预设色（语义：进行=橙/青，完成态=绿，失联=红）。 */
const PHASE_TAG_COLOR: Record<string, string> = {
  preflight: "default",
  draining: "orange",
  checkpointed: "gold",
  source_lost: "red",
  stopping: "orange",
  stopped: "blue",
  creating: "cyan",
  recovering: "geekblue",
  completed: "green",
};

export default function RuntimeHandoffCard({
  worker,
  l1,
  onRefreshAdmin,
}: {
  worker: WorkerInfo;
  l1: boolean;
  /** WorkerDetailPane 同签名（silent, strong）；完成通知 = (true, true)
   * = 静默 + 写后强读（#1407）。 */
  onRefreshAdmin?: (silent?: boolean, strong?: boolean) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [snap, setSnap] = React.useState<WorkerRuntimeHandoffSnapshot | null>(null);
  const [unsupported, setUnsupported] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [readError, setReadError] = React.useState("");
  const [writeError, setWriteError] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  // 轮询重启触发器（读失败后手动重读成功 → 重新进入 2s 轮询环）。
  const [pollKey, setPollKey] = React.useState(0);
  const requestIdRef = React.useRef("");
  const lastCompletedRef = React.useRef<string | null>(null);
  const lastNameRef = React.useRef("");

  /** 单次读（错误语义见域文件）；completed 检测在此收口（完成提示一次）。 */
  const read = React.useCallback(async (): Promise<WorkerRuntimeHandoffSnapshot | null> => {
    try {
      const s = await fetchRuntimeHandoff(worker.name);
      setSnap(s);
      setReadError("");
      setLoading(false);
      const op = s.handoff;
      if (op && op.phase === "completed" && op.id !== lastCompletedRef.current) {
        lastCompletedRef.current = op.id;
        antd.message.success(
          tr("{name} 已切换到 {r}", {
            name: worker.name,
            r: RUNTIME_LABELS[op.target_runtime] ?? op.target_runtime,
          }),
        );
        // 切换完成 = Worker 运行态变更 → 失效缓存 + 写后强读（#1407）。
        invalidateTags(["teams", "admin"]);
        void onRefreshAdmin?.(true, true);
      }
      return s;
    } catch (e) {
      const st = httpErrorStatus(e);
      if (st === 404 || st === 405) {
        // 老控制器无此路由（或 worker 不存在）→ 能力探测失败：整卡隐藏。
        setUnsupported(true);
        setLoading(false);
        return null;
      }
      setLoading(false);
      setReadError(e instanceof Error ? e.message : tr("读取交接状态失败"));
      return null;
    }
  }, [worker.name, tr, onRefreshAdmin]);
  const readRef = React.useRef(read);
  React.useEffect(() => {
    readRef.current = read;
  }, [read]);

  const op: RuntimeHandoffOperation | null = snap?.handoff ?? null;
  const busy = isHandoffInProgress(op);

  // 读 + 轮询环：worker 切换复位；unsupported 不读；在途 2s 再读；
  // busy/pollKey 变（POST 成功 / 手动重读）→ 重新入环。
  React.useEffect(() => {
    if (unsupported) return;
    if (lastNameRef.current !== worker.name) {
      lastNameRef.current = worker.name;
      setSnap(null);
      setReadError("");
      setWriteError("");
      setTarget("");
      setLoading(true);
      lastCompletedRef.current = null;
      requestIdRef.current = "";
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      const s = await readRef.current();
      if (!alive) return;
      if (s && isHandoffInProgress(s.handoff)) timer = setTimeout(load, 2000);
    };
    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [worker.name, unsupported, busy, pollKey]);

  const reread = React.useCallback(async () => {
    setReadError("");
    const s = await readRef.current();
    if (s && isHandoffInProgress(s.handoff)) setPollKey((k) => k + 1);
  }, []);

  const confirmSwitch = React.useCallback(
    (t: string) => {
      antd.Modal.confirm({
        title: tr("确认运行时切换？"),
        content: tr("将停止当前实例并从目标运行时重新拉起；进行中的任务会被中断，状态尽量保存后恢复。"),
        okText: tr("开始切换"),
        cancelText: tr("取消"),
        onOk: async () => {
          if (!snap) return;
          if (!requestIdRef.current) requestIdRef.current = newHandoffRequestId();
          setPosting(true);
          setWriteError("");
          try {
            // 同一会话重试复用同一 request_id（服务端幂等回读，不另起）。
            const s = await startRuntimeHandoff(worker.name, t, snap.etag, requestIdRef.current);
            setSnap(s);
          } catch (e) {
            if (httpErrorStatus(e) === 409) {
              // 切换在途 / ETag 冲突 → 重读取最新态（在途展示接管），错误文本仍透出。
              void readRef.current();
            }
            setWriteError(e instanceof Error ? e.message : tr("提交切换请求失败"));
          } finally {
            setPosting(false);
          }
        },
      });
    },
    [snap, worker.name, tr],
  );

  const label = (r: string): string => (r ? (RUNTIME_LABELS[r] ?? r) : "—");

  if (!l1 || unsupported) return null;

  const currentRuntime = snap?.active_start?.runtime ||
    (op && op.phase === "completed" ? op.target_runtime : worker.runtime) ||
    "";

  return (
    <antd.Card
      size="small"
      title={<span style={{ fontWeight: 700 }}>{tr("运行时切换（Harness）")}</span>}
      styles={{ body: { padding: 10 } }}
    >
      <div style={{ display: "grid", gap: 6 }}>
        {loading && !snap ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>{tr("正在读取交接状态…")}</div>
        ) : readError ? (
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, color: "red", wordBreak: "break-all" }}>{readError}</div>
            <antd.Button size="small" onClick={() => void reread()}>
              {tr("重新读取")}
            </antd.Button>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
              <span style={{ color: t.textSecondary }}>{tr("当前运行时")}：</span>
              <antd.Tag
                color={RUNTIME_TAG_COLOR[currentRuntime] ?? "default"}
                style={{ margin: 0 }}
              >
                {label(currentRuntime)}
              </antd.Tag>
              {currentRuntime === "copaw" ? (
                <span style={{ fontSize: 11, color: t.textSecondary }}>{tr("（存量）")}</span>
              ) : null}
            </div>
            {busy ? (
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <antd.Tag color={PHASE_TAG_COLOR[op?.phase ?? ""] ?? "default"} style={{ margin: 0 }}>
                    {tr(PHASE_LABEL_KEY[op?.phase ?? ""] ?? op?.phase ?? "?")}
                  </antd.Tag>
                  <span style={{ fontSize: 12.5 }}>
                    {label(op?.source?.runtime ?? "")} → {label(op?.target_runtime ?? "")}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: t.textSecondary, wordBreak: "break-all" }}>
                  {tr("请求")}：{op?.id}
                </div>
                {op?.source_loss_reason ? (
                  <div style={{ fontSize: 11.5, color: "red" }}>{op.source_loss_reason}</div>
                ) : null}
                {snap?.target_failure ? (
                  <antd.Alert
                    type="error"
                    showIcon
                    style={{ fontSize: 11.5 }}
                    message={tr("目标实例启动异常")}
                    description={snap.target_failure}
                  />
                ) : null}
              </div>
            ) : op && op.phase === "completed" ? (
              <div style={{ fontSize: 12, color: "#52c41a" }}>
                {label(op.source?.runtime ?? "")} → {label(op.target_runtime)} · {tr("运行时已切换")}
              </div>
            ) : (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <antd.Select
                  size="small"
                  style={{ flex: 1, minWidth: 140 }}
                  aria-label={tr("选择目标运行时")}
                  value={target || undefined}
                  placeholder={tr("选择目标运行时")}
                  onChange={(v: string) => setTarget(v)}
                  options={HANDOFF_TARGET_RUNTIMES.map((r) => ({
                    value: r,
                    label: label(r),
                    disabled: r === currentRuntime,
                  }))}
                />
                <antd.Button
                  size="small"
                  type="primary"
                  disabled={!target || target === currentRuntime}
                  loading={posting}
                  onClick={() => confirmSwitch(target)}
                >
                  {tr("开始切换")}
                </antd.Button>
              </div>
            )}
            {writeError ? (
              <div style={{ fontSize: 12, color: "red", wordBreak: "break-all" }}>{writeError}</div>
            ) : null}
          </>
        )}
      </div>
    </antd.Card>
  );
}