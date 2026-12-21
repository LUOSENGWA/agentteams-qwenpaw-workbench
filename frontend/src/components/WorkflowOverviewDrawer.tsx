// 首页工作流总图面（beta9.41 P11，TOPO-Q5 裁定 = 全高 Drawer，非首页 tab 独占页）。
//
// 内容 = AggregateTopology portfolio 级（三级全开——总图面是反向导航发起处：
// 点项目节点 = 跳项目页；点任务节点 = 巡检 Drawer；P10 约束只作用于项目页
// B 面，本面不受 levels 限制）。数据 = 全局快照 workflowEvents（零额外
// 请求）；空快照 = AggregateTopology 自带诚实空态。大窗口契约 = P7 同款
// min(960px, 68vw) 全高 Drawer。
import type { WorkflowEvent } from "../api";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { AggregateTopology } from "../workflowboard/AggregateTopology";
import {
  isProjectArchived,
  projectGroupBucketId,
  projectGroupBuckets,
  UNGROUPED_GROUP_ID,
  useProjectOrg,
} from "../lib/projectOrg";
import { TaskInspectionDrawer } from "../workflowboard/panels";
import {
  useProjectSortSettings,
  writeProjectSort,
  type ProjectSort,
} from "../lib/projectSort";
import { projectTopologyOrder } from "../lib/projectViewOrder";
import { tasksForEvent } from "../lib/workflowTasks.ts";
import MetaEditorModal from "./MetaEditorModal";
import { ProjectOrgSyncNotice } from "./ProjectOrgSyncNotice";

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
  // 排序/自定义顺序/组内顺序与项目页左栏同一份持久化设置（自动热同步）。
  const { sort, customOrder, groupOrders } = useProjectSortSettings();
  const [orgTab, setOrgTab] = React.useState<"active" | "archived">("active");
  const [orgFilter, setOrgFilter] = React.useState<string>("all");
  const groupBuckets = React.useMemo(
    () => projectGroupBuckets(events || [], org),
    [events, org],
  );
  const bucketIdOf = React.useCallback(
    (ev: WorkflowEvent) =>
      projectGroupBucketId(ev.runId, ev.source, org.projectGroup),
    [org.projectGroup],
  );
  const filteredEvents = React.useMemo(
    () =>
      (events || []).filter((ev) => {
        if ((orgTab === "archived") !== isProjectArchived(ev.runId)) return false;
        if (orgFilter === "all") return true;
        return bucketIdOf(ev) === orgFilter;
      }),
    [events, orgTab, orgFilter, org, bucketIdOf],
  );
  // 首页总图与项目页项目列表共用显示顺序（排序 + 分组桶顺序 + 组内顺序）。
  const topologyOrder = React.useMemo(
    () =>
      projectTopologyOrder(
        filteredEvents,
        sort,
        customOrder,
        groupOrders,
        org,
        tr,
      ),
    [filteredEvents, sort, customOrder, groupOrders, org, tr],
  );
  // 任务节点 = 巡检 Drawer（同款组件复用；ev = 任务归属项目，从快照反查）。
  const [inspectTaskId, setInspectTaskId] = React.useState<string | null>(null);
  const [metaSupported, setMetaSupported] = React.useState(true);
  const [metaTarget, setMetaTarget] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  // Aggregate snapshot already carries taskDetails (task rows hydrate on the
  // API side); the drawer renders the filtered snapshot directly.
  const displayEvents = filteredEvents;
  const inspectEv = React.useMemo(() => {
    if (!inspectTaskId) return null;
    return (
      displayEvents.find((ev) =>
        tasksForEvent(ev).some((td) => td.task_id === inspectTaskId),
      ) ?? null
    );
  }, [inspectTaskId, displayEvents]);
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
          <ProjectOrgSyncNotice />
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <antd.Segmented
              size="small"
              aria-label={tr("状态")}
              value={orgTab}
              onChange={(v: string | number) => setOrgTab(v as "active" | "archived")}
              options={[
                { label: tr("活跃"), value: "active" },
                { label: tr("已归档"), value: "archived" },
              ]}
            />
            <div data-testid="wf-overview-sort">
              <antd.Segmented
                size="small"
                aria-label={tr("排序方式")}
                value={sort}
                onChange={(v: string | number) =>
                  writeProjectSort(v as ProjectSort)
                }
                options={[
                  { label: tr("时间 ↓"), value: "recent" },
                  { label: tr("名称 A-Z"), value: "name" },
                  { label: tr("自定义"), value: "custom" },
                ]}
              />
            </div>
            <antd.Select
              size="small"
              aria-label={tr("筛选分组")}
              value={orgFilter}
              onChange={(v: unknown) => setOrgFilter(String(v))}
              style={{ width: 132 }}
              options={[
                { value: "all", label: tr("全部") },
                { value: UNGROUPED_GROUP_ID, label: tr("未分组") },
                ...groupBuckets
                  .filter((b) => !b.fixed && b.id !== UNGROUPED_GROUP_ID)
                  .map((b) => ({ value: b.id, label: b.name })),
                ...groupBuckets
                  .filter((b) => b.fixed)
                  .map((b) => ({ value: b.id, label: tr(b.name) })),
              ]}
            />
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("点项目节点展开拓扑，双击进入项目页；点任务节点巡检")}
            </span>
          </div>
          <AggregateTopology
            events={displayEvents}
            projectOrder={topologyOrder.projectOrder}
            orgGroups={topologyOrder.orgGroups}
            projectGroupOf={topologyOrder.projectGroupOf}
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
        onOpenRoom={(roomId) => {
          onClose();
          onOpenRoom?.(roomId);
        }}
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
