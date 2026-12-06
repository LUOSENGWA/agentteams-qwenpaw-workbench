// 首页工作流总图面（beta9.41 P11，TOPO-Q5 裁定 = 全高 Drawer，非首页 tab 独占页）。
//
// 内容 = TopologyView portfolio 级（三级全开——总图面是反向导航发起处：
// 点项目节点 = 跳项目页；点任务节点 = 巡检 Drawer；P10 约束只作用于项目页
// B 面，本面不受 levels 限制）。数据 = 全局快照 workflowEvents（零额外
// 请求）；空快照 = TopologyView 自带诚实空态。大窗口契约 = P7 同款
// min(960px, 68vw) 全高 Drawer。
import type { TaskDetail, WorkflowEvent } from "../api";
import { fetchProjectWorkflow } from "../api/domains/workflow";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { AggregateTopology } from "../workflowboard/AggregateTopology";
import {
  isProjectArchived,
  projectGroupOf,
  useProjectOrg,
} from "../lib/projectOrg";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import { orderProjects, readProjectSort, readProjectCustomOrder } from "../lib/projectSort";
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
  /** 房间节点点击 = 打开该房间聊天（调用方负责关闭本 Drawer）。 */
  onOpenRoom?: (roomId: string) => void;
}

export function WorkflowOverviewDrawer(props: WorkflowOverviewDrawerProps) {
  const { open, onClose, events, onOpenProject, onOpenRoom } = props;
  const t = useThemeColors();
  const tr = useT();
  // 项目分组 / 归档筛选（与左栏项目列表同一份本地组织面，参照 QwenPaw 会话）。
  const org = useProjectOrg();
  const [orgTab, setOrgTab] = React.useState<"active" | "archived">("active");
  const [orgFilter, setOrgFilter] = React.useState<string>("all");
  const filteredEvents = React.useMemo(
    () =>
      (events || []).filter((ev) => {
        if ((orgTab === "archived") !== isProjectArchived(ev.runId)) return false;
        if (orgFilter === "all") return true;
        const gid = projectGroupOf(ev.runId);
        return orgFilter === "__none__" ? !gid : gid === orgFilter;
      }),
    [events, orgTab, orgFilter, org],
  );
  // 首页总图排序与项目页项目列表共用同一持久化设置（recent/name/custom）。
  const projectOrder = React.useMemo(() => {
    const sort = readProjectSort();
    const custom = readProjectCustomOrder();
    return orderProjects(
      filteredEvents.map((ev) => ({ runId: ev.runId, title: ev.title, ts: ev.ts })),
      sort,
      custom,
    ).map((p) => p.runId);
    // filteredEvents reference changes with org filters; re-read storage on each open render.
  }, [filteredEvents]);
  // 任务节点 = 巡检 Drawer（同款组件复用；ev = 任务归属项目，从快照反查）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  // The aggregate snapshot carries workflow nodes only; hydrate the task rows
  // for the visible projects so task groups and room attribution stay live.
  const [detailByRun, setDetailByRun] = React.useState<Record<string, TaskDetail[]>>({});
  const displayEvents = React.useMemo(
    () =>
      filteredEvents.map((ev) => {
        const details = (ev.taskDetails || []).length
          ? ev.taskDetails
          : detailByRun[ev.runId];
        return details?.length ? { ...ev, taskDetails: details } : ev;
      }),
    [filteredEvents, detailByRun],
  );
  const inspectEv = React.useMemo(() => {
    if (!inspectTaskId) return null;
    return (
      displayEvents.find((ev) =>
        (ev.taskDetails || []).some((td) => td.task_id === inspectTaskId),
      ) ?? null
    );
  }, [inspectTaskId, displayEvents]);
  React.useEffect(() => {
    if (!open) {
      setInspectTaskId(null);
      setMetaTarget(null);
      return;
    }
    const missing = filteredEvents
      .filter((ev) => !(ev.taskDetails || []).length && !detailByRun[ev.runId])
      .slice(0, 40);
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.allSettled(
      missing.map(async (ev) => {
        const detail = await fetchProjectWorkflow(ev.runId, ev.team_id);
        return [ev.runId, (detail.tasks_detail || []) as TaskDetail[]] as const;
      }),
    ).then((results) => {
      if (cancelled) return;
      setDetailByRun((prev) => {
        const next = { ...prev };
        for (const result of results) {
          if (result.status === "fulfilled") next[result.value[0]] = result.value[1];
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, filteredEvents, detailByRun]);
  return (
    <>
      <antd.Drawer
        open={open}
        onClose={onClose}
        placement="right"
        width="90vw"
        extra={
          <antd.Button size="small" onClick={onClose}>
            {tr("关闭")}
          </antd.Button>
        }
        title={tr("工作流总图")}
      >
        <div style={{ paddingTop: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <antd.Segmented
              size="small"
              value={orgTab}
              onChange={(v: string | number) => setOrgTab(v as "active" | "archived")}
              options={[
                { label: tr("活跃"), value: "active" },
                { label: tr("已归档"), value: "archived" },
              ]}
            />
            <antd.Select
              size="small"
              value={orgFilter}
              onChange={(v: unknown) => setOrgFilter(String(v))}
              style={{ width: 132 }}
              options={[
                { value: "all", label: tr("全部") },
                { value: "__none__", label: tr("未分组") },
                ...org.groups.map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("点项目节点展开拓扑，双击进入项目页；点任务节点巡检")}
            </span>
          </div>
          <AggregateTopology
            events={displayEvents}
            projectOrder={projectOrder}
            orgGroups={org.groups}
            projectGroupOf={projectGroupOf}
            t={t}
            tr={tr}
            onOpenProject={(runId) => {
              onClose();
              onOpenProject?.(runId);
            }}
            onOpenRoom={(roomId) => {
              onClose();
              onOpenRoom?.(roomId);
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
