import type { RunSubagentInfo } from "../api";
import type { AggregatedCall } from "./ChatIR";

export interface SubagentChildRow {
  name: string;
  task: string;
  statusKey: string;
  indices: number[];
}

export interface ProcessRow {
  key: string;
  callIndex?: number;
  child?: SubagentChildRow;
}

const STATUS_LABEL: Record<string, string> = {
  creating: "创建中",
  running: "工作中",
  completed: "已完成",
  failed: "失败",
  stopped: "已停止",
  interrupted: "已停止",
  shutdown: "已关闭",
  errored: "失败",
  pendingInit: "创建中",
  created: "已创建",
};

function labelOf(status: string, fallback: string): string {
  return STATUS_LABEL[status] || STATUS_LABEL[fallback] || "结果未确认";
}

function childEntries(call: AggregatedCall): RunSubagentInfo[] {
  if (call.subagents && call.subagents.length > 0) return call.subagents;
  if (!call.subagentLabelKey) return [];
  const target = (call.subagentTarget || "").trim();
  if (!target) return [];
  const split = target.indexOf(" · ");
  return [
    {
      ...(split < 0 ? {} : { name: target.slice(0, split) }),
      task: split < 0 ? target : target.slice(split + 3),
    },
  ];
}

function parentFallback(call: AggregatedCall): string {
  if (call.status === "fail") return "failed";
  if (call.status === "call") return "creating";
  return "created";
}

/** Group tool calls that report the same child run into one compact row.
 * Calls without children remain individual process rows. */
export function subagentRows(calls: AggregatedCall[]): ProcessRow[] {
  const rows: ProcessRow[] = [];
  const groups = new Map<string, ProcessRow>();
  calls.forEach((call, index) => {
    const entries = childEntries(call);
    if (entries.length === 0) {
      rows.push({ key: call.key, callIndex: index });
      return;
    }
    entries.forEach((child, offset) => {
      const key = String(child.id || child.name || `anonymous-${index}-${offset}`);
      let row = groups.get(key);
      if (!row) {
        const name = String(child.name || `子智能体 ${groups.size + 1}`);
        row = {
          key: `child-${key}`,
          child: {
            name,
            task: "",
            statusKey: "结果未确认",
            indices: [],
          },
        };
        groups.set(key, row);
        rows.push(row);
      }
      const target = row.child!;
      if (!target.indices.includes(index)) target.indices.push(index);
      if (!target.task && child.task) target.task = String(child.task);
      target.statusKey = labelOf(
        String(child.status || ""),
        parentFallback(call),
      );
    });
  });
  return rows;
}
