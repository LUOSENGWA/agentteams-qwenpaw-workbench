// Failed first Leader handoff recovery card for the task detail drawer.
// Mirrors Dashboard #402 / AgentTeams controller #1958: the task resource
// route reports `task.notifications.handoff`, and only an operator who owns
// the recovery scope receives `retryNativeId`.
import { httpErrorDetail } from "../api";
import {
  fetchTaskHandoff,
  retryTaskHandoff,
  type TaskHandoffNotice,
} from "../api/domains/taskHandoff";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { usePoller } from "../usePoller";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export function TaskHandoffRetry({
  taskId,
  teamId,
  active,
}: {
  taskId: string;
  teamId?: string;
  active: boolean;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [notice, setNotice] = React.useState<TaskHandoffNotice | null>(null);
  const [retrying, setRetrying] = React.useState(false);
  const [error, setError] = React.useState("");
  const taskKeyRef = React.useRef(`${taskId}\u0000${teamId || ""}`);
  taskKeyRef.current = `${taskId}\u0000${teamId || ""}`;
  const requestSeqRef = React.useRef(0);

  const loadRef = React.useRef<() => Promise<void>>(async () => {});
  loadRef.current = async () => {
    const key = taskKeyRef.current;
    const seq = ++requestSeqRef.current;
    const next = await fetchTaskHandoff(taskId, teamId);
    if (taskKeyRef.current === key && requestSeqRef.current === seq) {
      setNotice(next);
    }
  };

  React.useEffect(() => {
    // Invalidate every request issued for the previous task/visibility.
    requestSeqRef.current += 1;
    setNotice(null);
    setError("");
    if (!active || !taskId) return;
    void loadRef.current().catch(() => {
      // Old controllers (404) and transient failures stay hidden; polling's
      // backoff owns retries while a previously shown failure may remain.
    });
  }, [active, taskId, teamId]);

  usePoller({
    fn: () => loadRef.current(),
    intervalMs: 5000,
    active: active && !!taskId && !retrying,
    minPokeMs: 0,
  });

  const retry = async () => {
    const nativeId = notice?.retryNativeId;
    if (!nativeId || retrying) return;
    const key = taskKeyRef.current;
    setRetrying(true);
    setError("");
    // Prevent an older poll response from re-showing the failure while the
    // explicit recovery request is in flight.
    requestSeqRef.current += 1;
    try {
      await retryTaskHandoff(taskId, nativeId, teamId);
      if (taskKeyRef.current !== key) return;
      antd.message.success(tr("已重新派发原任务"));
      await loadRef.current().catch(() => {
        /* the next poll tick will reconcile; do not mask the accepted retry */
      });
    } catch (e) {
      setError(httpErrorDetail(e) || tr("重新派发失败"));
    } finally {
      setRetrying(false);
    }
  };

  if (!active || !notice || notice.status !== "failed") return null;

  const danger = t.mode === "dark" ? "#ff7875" : "#cf1322";
  return (
    <div
      style={{
        border: `1px solid ${danger}`,
        borderRadius: 8,
        padding: "8px 12px",
        marginBottom: 12,
        background: t.mode === "dark" ? "rgba(255,120,117,0.08)" : "rgba(207,19,34,0.04)",
      }}
    >
      <div role="status" style={{ color: danger, fontWeight: 600, fontSize: 13 }}>
        {tr("任务启动失败")}
      </div>
      {notice.error ? (
        <div
          style={{
            color: t.textSecondary,
            fontSize: 12,
            marginTop: 4,
            whiteSpace: "pre-wrap",
          }}
        >
          {notice.error}
        </div>
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        {notice.retryNativeId ? (
          <antd.Button
            size="small"
            loading={retrying}
            onClick={() => void retry()}
          >
            {retrying ? tr("正在派发…") : tr("重新派发原任务")}
          </antd.Button>
        ) : null}
        {error ? (
          <span role="alert" style={{ color: danger, fontSize: 12 }}>
            {error}
          </span>
        ) : null}
      </div>
    </div>
  );
}
