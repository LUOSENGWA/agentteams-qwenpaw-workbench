// 项目页右栏「工作流」作用域内核（自 components/ProjectWorkflowPanel.tsx
// 的 F4 房间作用域逻辑原样抽出——beta9.30 升格为拓扑面作用域）。
//
// 语义（用户指令「据左栏打开的项目/子项目/群区分内容与范围」）：
// - 未选项目：由调用方渲染空态（本函数要求 project 非空）；
// - 选中项目 X：X 的 nodes / taskDetails 全量；
// - 打开 X 的房间 R（R 属该项目房间集）：
//   · R = 项目群房(projectRoomId) 或发起房(room_id) → 仍是全项目语义；
//   · R = 任务房（taskDetails[].room_id 命中）→ 只留该房间任务子集 +
//     可归属 DAG 节点（node.id/node.task 命中）；归属链断（无命中的
//     DAG 节点）→ 不隐藏、回退全项目节点（既有 fail-safe，不谎报空图）。
// 纯函数：node --test / vitest 直接加载（无 React/宿主依赖）。

import type { TaskDetail, WorkflowEvent, WorkflowNode } from "../api";
import { normalizeRoomId } from "./projectRooms.ts";
import { tasksForEvent } from "./workflowTasks.ts";

export interface ScopedProjectWorkflow {
  /** 当前是否为任务房作用域（false = 全项目视图）。 */
  isTaskRoomScope: boolean;
  /** 归一化后的作用域房间 id（空 = 无作用域）。 */
  scopeRoomN: string;
  /** 是否存在房间归属数据（旧 Controller/planning 态可能全空）。 */
  hasRoomAttribution: boolean;
  tasksScoped: TaskDetail[];
  nodesScoped: WorkflowNode[];
}

/** 项目工作流作用域裁剪（F4 口径，beta9.19 起行为不变）。 */
export function scopeProjectWorkflow(
  project: WorkflowEvent,
  scopeRoomId?: string,
): ScopedProjectWorkflow {
  const nodes = project.nodes ?? [];
  const tasks = tasksForEvent(project);
  const scopeN = normalizeRoomId(scopeRoomId || "");
  const projRoomN = normalizeRoomId(project.projectRoomId || "");
  const sourceRoomN = normalizeRoomId(project.room_id || "");
  const hasRoomAttribution = tasks.some((td) => !!td.room_id);
  // fail-safe：无项目群房标识时无法区分「项目群房 vs 任务房」→ 不装
  // 任务房作用域，回退全项目视图（避免项目群房被误裁成空子集）。
  const isTaskRoomScope =
    !!scopeN &&
    !!projRoomN &&
    scopeN !== projRoomN &&
    scopeN !== sourceRoomN &&
    hasRoomAttribution;
  if (!isTaskRoomScope) {
    return {
      isTaskRoomScope: false,
      scopeRoomN: scopeN,
      hasRoomAttribution,
      tasksScoped: tasks,
      nodesScoped: nodes,
    };
  }
  const tasksScoped = tasks.filter(
    (td) => normalizeRoomId(td.room_id || "") === scopeN,
  );
  if (tasksScoped.length === 0) {
    return {
      isTaskRoomScope: true,
      scopeRoomN: scopeN,
      hasRoomAttribution,
      tasksScoped: [],
      nodesScoped: [],
    };
  }
  const scopedIds = new Set(
    tasksScoped.filter((td) => !!td.task_id).map((td) => td.task_id),
  );
  const scopedTitles = new Set(tasksScoped.map((td) => td.title || ""));
  const hit = nodes.filter(
    (n) =>
      scopedIds.has(String(n.id ?? "")) ||
      (typeof n.task === "string" &&
        n.task !== "" &&
        (scopedIds.has(n.task) || scopedTitles.has(n.task))),
  );
  // 归属链断（该房间任务无法映射到 DAG 节点）→ 回退全项目节点。
  return {
    isTaskRoomScope: true,
    scopeRoomN: scopeN,
    hasRoomAttribution,
    tasksScoped,
    nodesScoped: hit.length > 0 ? hit : nodes,
  };
}
