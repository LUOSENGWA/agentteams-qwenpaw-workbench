// 首页工作流总图面（beta9.41 P11，TOPO-Q5 裁定 = 全高 Drawer，非首页 tab 独占页）。
//
// 内容 = TopologyView portfolio 级（三级全开——总图面是反向导航发起处：
// 点项目节点 = 跳项目页；点任务节点 = 巡检 Drawer；P10 约束只作用于项目页
// B 面，本面不受 levels 限制）。数据 = 全局快照 workflowEvents（零额外
// 请求）；空快照 = TopologyView 自带诚实空态。大窗口契约 = P7 同款
// min(960px, 68vw) 全高 Drawer。
import type { WorkflowEvent } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { TopologyView } from "../workflowboard/TopologyView";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import MetaEditorModal from "./MetaEditorModal";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface WorkflowOverviewDrawerProps {
  open: boolean;
  onClose: () => void;
  events: WorkflowEvent[];
  /** 项目节点点击 = 跳项目页（调用方负责关闭本 Drawer）。 */
  onOpenProject?: (runId: string) => void;
}

export function WorkflowOverviewDrawer(props: WorkflowOverviewDrawerProps) {
  const { open, onClose, events, onOpenProject } = props;
  const t = useThemeColors();
  const tr = useT();
  // 任务节点 = 巡检 Drawer（同款组件复用；ev = 任务归属项目，从快照反查）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const inspectEv = React.useMemo(() => {
    if (!inspectTaskId) return null;
    return (
      (events || []).find((ev) =>
        (ev.taskDetails || []).some((td) => td.task_id === inspectTaskId),
      ) ?? null
    );
  }, [inspectTaskId, events]);
  React.useEffect(() => {
    if (!open) {
      setInspectTaskId(null);
      setMetaTarget(null);
    }
  }, [open]);
  return (
    <>
      <antd.Drawer
        open={open}
        onClose={onClose}
        placement="right"
        width="min(960px, 68vw)"
        title={tr("工作流总图")}
      >
        <div style={{ paddingTop: 2 }}>
          <div style={{ fontSize: 11, color: t.textSecondary, marginBottom: 8 }}>
            {tr("点项目节点进入项目页，点任务节点巡检")}
          </div>
          <TopologyView
            events={events || []}
            scope="all"
            t={t}
            tr={tr}
            onSelectProject={(runId) => {
              onClose();
              onOpenProject?.(runId);
            }}
            onSelectTask={(taskId) => setInspectTaskId(taskId)}
          />
        </div>
      </antd.Drawer>
      <TaskInspectionDrawer
        ev={inspectEv}
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        metaSupported={metaSupported}
        onOpenMeta={(taskId, title) => setMetaTarget({ id: taskId, title })}
      />
      <MetaEditorModal
        open={!!metaTarget}
        kind="task"
        id={metaTarget?.id ?? ""}
        title={metaTarget?.title ?? ""}
        teamId={inspectEv?.team_id}
        onClose={() => setMetaTarget(null)}
        onUnsupported={() => {
          setMetaSupported(false);
          setMetaTarget(null);
        }}
      />
    </>
  );
}
