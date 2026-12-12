import type * as ReactNS from "react";

import { updateWorker, type WorkerInfo } from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { BrainIcon } from "./icons";
import { WorkerCollapseCard } from "./WorkerPanelsShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const INTERVALS = ["30m", "1h", "2h", "6h", "12h", "24h"];

/** Worker 的 heartbeat 值来自 list/detail 投影，字段缺失按关闭处理。 */
function heartbeatOf(worker: WorkerInfo): { enabled: boolean; every: string } {
  const w = worker as unknown as {
    llmHeartbeatEnabled?: unknown;
    autonomousChecksEnabled?: unknown;
    autonomousChecksEvery?: unknown;
  };
  const enabled =
    typeof w.llmHeartbeatEnabled === "boolean"
      ? w.llmHeartbeatEnabled
      : typeof w.autonomousChecksEnabled === "boolean"
        ? w.autonomousChecksEnabled
        : false;
  const every =
    typeof w.autonomousChecksEvery === "string" && w.autonomousChecksEvery !== ""
      ? w.autonomousChecksEvery
      : "30m";
  return { enabled, every };
}

/** 自主检查（heartbeat）：Worker 字段驱动，写 PUT /workers/{name}。 */
function WorkerHeartbeatPanel({
  worker,
  sheet,
}: {
  worker: WorkerInfo;
  sheet?: boolean;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const initial = heartbeatOf(worker);
  const [enabled, setEnabled] = React.useState(initial.enabled);
  const [every, setEvery] = React.useState(initial.every);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState("");

  const save = async (): Promise<void> => {
    setSaving(true);
    setMsg("");
    try {
      await updateWorker(worker.name, {
        llmHeartbeatEnabled: enabled,
        heartbeat: { enabled, every },
      });
      setMsg(tr("已保存：控制器异步 reconcile 后生效（最小间隔 30m）"));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : tr("保存失败"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<BrainIcon size={13} />}
      title={tr("自主检查（heartbeat）")}
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
      headerExtra={
        <>
          <div style={{ flex: 1 }} />
          <antd.Button
            size="small"
            type="primary"
            loading={saving}
            onClick={() => void save()}
          >
            {tr("保存")}
          </antd.Button>
        </>
      }
    >
      <div style={{ display: "grid", gap: 10, padding: 4 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <antd.Switch
            checked={enabled}
            onChange={(v: boolean) => setEnabled(v)}
          />
          <span style={{ fontSize: 12 }}>{tr("启用模型心跳")}</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: t.textSecondary }}>
            {tr("间隔")}
          </span>
          <antd.Select
            size="small"
            style={{ width: 120 }}
            value={every}
            disabled={!enabled}
            onChange={(v: string) => setEvery(v)}
            options={INTERVALS.map((v) => ({ value: v, label: v }))}
          />
        </div>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr(
            "由控制器 Worker 字段驱动；保存后异步 reconcile（含容器重建或配置刷新），最小间隔 30m。",
          )}
        </span>
        {msg ? (
          <antd.Alert
            type={msg.startsWith(tr("已保存")) ? "success" : "error"}
            showIcon
            message={msg}
          />
        ) : null}
      </div>
    </WorkerCollapseCard>
  );
}

export default WorkerHeartbeatPanel;
