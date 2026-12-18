// 任务文件 / Trace 读面（Controller 1.2.9+）：看板巡检 Drawer 与 Kanban 任务详情共用。
// 失败 / 旧 Controller / 非主任务 → 诚实降级（null → 不可用提示）。
import type * as ReactNS from "react";
import {
  fetchTaskFiles,
  fetchTaskTraces,
  type TaskFileEntry,
  type TaskTracesSummary,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export default function TaskFileTraceSections({ taskId }: { taskId: string }) {
  const t = useThemeColors();
  const tr = useT();
  // undefined = 加载中；null = 不可用（失败/旧 Controller/未启用）。
  const [files, setFiles] = React.useState<TaskFileEntry[] | null | undefined>(undefined);
  const [traces, setTraces] = React.useState<TaskTracesSummary | null | undefined>(undefined);
  React.useEffect(() => {
    if (!taskId) {
      setFiles(null);
      setTraces(null);
      return;
    }
    let alive = true;
    setFiles(undefined);
    setTraces(undefined);
    void (async () => {
      const [f, tr2] = await Promise.all([
        fetchTaskFiles(taskId),
        fetchTaskTraces(taskId),
      ]);
      if (!alive) return;
      setFiles(f);
      setTraces(tr2);
    })();
    return () => {
      alive = false;
    };
  }, [taskId]);
  return (
    <>
      <div style={{ margin: "10px 0" }}>
        <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("任务文件")}</div>
        {files === undefined ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("加载中…")}
          </div>
        ) : files === null ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("任务文件不可用（旧 Controller 或服务不可达）")}
          </div>
        ) : files.length === 0 ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("暂无任务文件")}
          </div>
        ) : (
          files.map((f, i) => (
            <div key={i} style={{ fontSize: 12, padding: "2px 0" }}>
              {f.name}
              {f.kind ? ` · ${f.kind}` : ""}
              {typeof f.size === "number" ? ` · ${f.size} B` : ""}
              {f.sensitive ? ` · ${tr("敏感")}` : ""}
            </div>
          ))
        )}
      </div>
      <div style={{ margin: "10px 0" }}>
        <div style={{ fontWeight: 600, marginBottom: 4 }}>{tr("任务 Trace")}</div>
        {traces === undefined ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("加载中…")}
          </div>
        ) : traces === null ? (
          <div style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("Trace 不可用（旧 Controller / 未配置 Langfuse / 非主任务）")}
          </div>
        ) : (
          <div style={{ fontSize: 12 }}>
            {tr("traces {n} · evidence {e} · links {l} · gaps {g}", {
              n: String(traces.traces),
              e: String(traces.evidence),
              l: String(traces.links),
              g: String(traces.gaps.length),
            })}
            {traces.gaps.length > 0 ? (
              <div style={{ color: t.textSecondary }}>
                {traces.gaps.slice(0, 3).join("; ")}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}
