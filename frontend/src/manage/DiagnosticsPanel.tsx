/**
 * DiagnosticsPanel.tsx — 集群域「运行时诊断」二级页（#1651 P1-③，0.5.2-beta4）。
 *
 * v1.2.8 monitoring 端点（Manager/Admin 只读，无写动作）：
 * - GET /api/v1/monitoring               → 目标表（manager/worker/component）+ 逐行指标采样
 * - GET /api/v1/monitoring/{k}/{n}/logs  → 行展开容器日志（服务端脱敏，GET-only）
 *
 * 轮询：15s（与 OpsLogPane 同门控：显式 active + usePoller 内置 !document.hidden
 * + 内置失败退避）；静默失败保留上次内容并诚实标注，手动刷新失败显式报错。
 * 诚实规则（不编造）：
 * - 快照 405（老控制器无路由）→ 顶部提示 + 「组件日志」卡（Docker API 代理）指路；
 * - 快照 403 → 账号无权限提示；400/502/网络 → 诚实显形 + 重读；
 * - 全行 unsupported（无 embedded Docker 数据源）→ 表照显 + 顶部指路注记；
 * - 行级 missing/error/unsupported → availability 标签 + reason；
 * - 日志 404/501/502 → 行内诚实显形（不伪造日志）。
 */
import type * as ReactNS from "react";

import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { usePoller } from "../usePoller";
import { formatTimeOfDay } from "../util";
import {
  classifyDiagnosticsError,
  fetchMonitoringLogs,
  fetchMonitoringSnapshot,
  type MonitoringSnapshot,
  type MonitoringTarget,
} from "../api";
import { RUNTIME_LABELS } from "../components/WorkerManageShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const POLL_MS = 15000;
const PAGE_LIMIT = 50;
const LOG_TAIL = 300;

interface LogState {
  key: string;
  text: string;
  truncated: boolean;
  loading: boolean;
  err?: string;
}

export default function DiagnosticsPanel({ active = false }: { active?: boolean }) {
  const t = useThemeColors();
  const tr = useT();
  const [snap, setSnap] = React.useState<MonitoringSnapshot | null>(null);
  const [topErr, setTopErr] = React.useState<{ kind: string; msg: string } | null>(null);
  const [bgErr, setBgErr] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [expanded, setExpanded] = React.useState<{ kind: string; name: string } | null>(null);
  const [logState, setLogState] = React.useState<LogState | null>(null);

  // 轮询回调经 ref 取最新 page/search（避免 timer 随输入重建）。
  const pageRef = React.useRef(page);
  pageRef.current = page;
  const searchRef = React.useRef(search);
  searchRef.current = search;

  const refresh = React.useCallback(async (silent: boolean, pg: number, q: string) => {
    if (!silent) setLoading(true);
    try {
      const s = await fetchMonitoringSnapshot({
        page: pg,
        limit: PAGE_LIMIT,
        search: q.trim() || undefined,
      });
      setSnap(s);
      setTopErr(null);
      setBgErr(false);
    } catch (e) {
      const kind = classifyDiagnosticsError(e);
      if (silent) {
        // 后台轮询失败：保留上次内容（OpsLogPane 同款纪律），诚实标注。
        setBgErr(true);
      } else {
        setTopErr({ kind, msg: e instanceof Error ? e.message : String(e) });
      }
    } finally {
      if (!silent) setLoading(false);
    }
    // tr 不入 deps（纯查表）；fetch 域函数模块级稳定。
  }, []);

  usePoller({
    fn: () => void refresh(true, pageRef.current, searchRef.current),
    intervalMs: POLL_MS,
    active,
  });

  React.useEffect(() => {
    void refresh(false, 1, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchLogs = React.useCallback(async (kind: string, name: string) => {
    const key = kind + "/" + name;
    setLogState({ key, text: "", truncated: false, loading: true });
    try {
      const l = await fetchMonitoringLogs(kind, name, { tail: LOG_TAIL });
      setLogState((cur) =>
        cur && cur.key === key
          ? { key, text: l.text, truncated: l.truncated, loading: false }
          : cur,
      );
    } catch (e) {
      const k = classifyDiagnosticsError(e);
      const reason =
        e !== null && typeof e === "object" && typeof (e as { reason?: unknown }).reason === "string"
          ? (e as { reason: string }).reason
          : "";
      const msg =
        k === "not_found"
          ? tr("容器不存在或已移除")
          : k === "unsupported"
            ? reason
              ? reason
              : tr("该目标无容器数据源")
            : e instanceof Error
              ? e.message
              : String(e);
      setLogState((cur) =>
        cur && cur.key === key
          ? { key, text: "", truncated: false, loading: false, err: msg }
          : cur,
      );
    }
    // tr 不入 deps（纯查表）。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (expanded) void fetchLogs(expanded.kind, expanded.name);
    else setLogState(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  const kindLabel = (k: string) =>
    k === "component" ? tr("组件") : k === "manager" ? tr("Manager") : k === "worker" ? tr("Worker") : k;

  const availColor = (a: MonitoringTarget["availability"]) =>
    a === "available" ? "green" : a === "missing" ? "orange" : a === "error" ? "red" : "default";

  const fmtMb = (bytes: number) => Math.round(bytes / 1048576) + "";

  // 全行 unsupported（无 embedded Docker 数据源）→ 顶部指路注记。
  const allUnsupported =
    !!snap &&
    snap.items.length > 0 &&
    snap.items.every((it) => it.availability === "unsupported");

  const renderRow = (it: MonitoringTarget) => {
    const isOpen = !!expanded && expanded.kind === it.kind && expanded.name === it.name;
    const m = it.metrics;
    return (
      <div key={it.kind + "/" + it.name}>
        <div
          onClick={() => setExpanded(isOpen ? null : { kind: it.kind, name: it.name })}
          
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
            padding: "7px 8px",
            borderRadius: 6,
            border: `1px solid ${t.border}`,
            background: isOpen ? t.cardBg : "transparent",
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          <antd.Tag
            color={it.kind === "manager" ? "purple" : it.kind === "component" ? "geekblue" : "blue"}
            style={{ margin: 0 }}
          >
            {kindLabel(it.kind)}
          </antd.Tag>
          <span style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{it.name}</span>
          {it.runtime ? (
            <span style={{ color: t.textSecondary }}>{RUNTIME_LABELS[it.runtime] ?? it.runtime}</span>
          ) : null}
          {it.phase ? (
            <antd.Tag style={{ margin: 0 }} color={it.phase === "Running" ? "green" : "default"}>
              {it.phase}
            </antd.Tag>
          ) : null}
          <antd.Tag color={availColor(it.availability)} style={{ margin: 0 }}>
            {it.availability === "available"
              ? tr("可用")
              : it.availability === "missing"
                ? tr("容器缺失")
                : it.availability === "error"
                  ? tr("采样失败")
                  : tr("不支持")}
          </antd.Tag>
          {m ? (
            <span style={{ color: t.textSecondary, display: "inline-flex", gap: 10, flexWrap: "wrap" }}>
              {m.cpuPercent !== null ? (
                <span>{tr("CPU {c}%", { c: m.cpuPercent.toFixed(1) })}</span>
              ) : null}
              {m.memoryUsageBytes !== null ? (
                <span>
                  {m.memoryLimitBytes !== null
                    ? tr("内存 {u}/{l}MB", { u: fmtMb(m.memoryUsageBytes), l: fmtMb(m.memoryLimitBytes) })
                    : tr("内存 {u}MB", { u: fmtMb(m.memoryUsageBytes) })}
                </span>
              ) : null}
              <span>{tr("重启 {n}", { n: m.restartCount })}</span>
              {m.oomKilled ? (
                <antd.Tag color="red" style={{ margin: 0 }}>
                  {tr("OOM")}
                </antd.Tag>
              ) : null}
            </span>
          ) : null}
          <span style={{ marginLeft: "auto", color: t.textSecondary, fontSize: 11 }}>
            {isOpen ? tr("收起日志") : tr("查看日志")} ›
          </span>
        </div>
        {it.reason ? (
          <div style={{ fontSize: 10.5, color: t.textSecondary, padding: "2px 8px 0" }}>
            {it.reason}
          </div>
        ) : null}
        {m?.usageError ? (
          <div style={{ fontSize: 10.5, color: t.fail, padding: "2px 8px 0" }}>
            {tr("指标采集错误")}: {m.usageError}
          </div>
        ) : null}
        {isOpen ? (
          <div style={{ border: `1px solid ${t.border}`, borderTop: "none", borderRadius: "0 0 6px 6px", padding: 8 }}>
            {logState && logState.key === it.kind + "/" + it.name && logState.loading ? (
              <div style={{ fontSize: 12, color: t.textSecondary }}>{tr("加载中…")}</div>
            ) : null}
            {logState && logState.key === it.kind + "/" + it.name && logState.err ? (
              <div style={{ fontSize: 12, color: t.fail }}>{logState.err}</div>
            ) : null}
            {logState && logState.key === it.kind + "/" + it.name && !logState.loading && !logState.err ? (
              <div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                  <span style={{ fontSize: 10.5, color: t.textSecondary }}>
                    {tr("日志已脱敏（Bearer/Basic 与常见 secret 模式）")}
                  </span>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void fetchLogs(it.kind, it.name);
                    }}
                    style={{
                      marginLeft: "auto",
                      fontSize: 11,
                      color: t.textSecondary,
                      cursor: "pointer",
                      background: "none",
                      border: `1px solid ${t.border}`,
                      borderRadius: 4,
                      padding: "2px 8px",
                    }}
                  >
                    {tr("重取日志")}
                  </button>
                </div>
                {logState.truncated ? (
                  <div style={{ fontSize: 10.5, color: t.textSecondary, marginBottom: 3 }}>
                    {tr("日志已截断（仅最近 {n} 行）", { n: LOG_TAIL })}
                  </div>
                ) : null}
                <pre
                  style={{
                    margin: 0,
                    maxHeight: 240,
                    overflow: "auto",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                    fontSize: 11,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-all",
                    background: t.bubbleOther,
                    border: `1px solid ${t.border}`,
                    borderRadius: 6,
                    padding: 8,
                    color: t.text,
                  }}
                >
                  {logState.text || "\u00A0"}
                </pre>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  // 顶部诚实提示（按 kind）。
  const renderTopNote = () => {
    if (topErr) {
      const msg =
        topErr.kind === "unsupported"
          ? tr("此 Controller 未部署 monitoring 路由（需 v1.2.8+）；「组件日志」卡（Docker API 代理）仍可用")
          : topErr.kind === "forbidden"
            ? tr("当前账号无监控读取权限（需 Manager/Admin）")
            : tr("读取监控快照失败") + "：" + topErr.msg;
      return (
        <div style={{ fontSize: 12, color: topErr.kind === "other" ? t.fail : t.textSecondary, marginBottom: 8 }}>
          {msg}
          {topErr.kind === "other" ? (
            <button
              type="button"
              onClick={() => void refresh(false, page, search)}
              style={{ marginLeft: 8, fontSize: 11, color: t.text, cursor: "pointer", background: "none", border: `1px solid ${t.border}`, borderRadius: 4, padding: "2px 8px" }}
            >
              {tr("重读")}
            </button>
          ) : null}
        </div>
      );
    }
    if (allUnsupported) {
      return (
        <div style={{ fontSize: 11.5, color: t.textSecondary, marginBottom: 8 }}>
          {tr("无监控数据源（embedded 模式需 Docker socket）；「组件日志」卡（Docker API 代理）仍可用")}
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{tr("运行时诊断")}</span>
        {snap ? (
          <span style={{ fontSize: 10.5, color: t.textSecondary }}>
            {tr("监控模式：{m}", { m: snap.mode })} · {tr("采样于 {time}", { time: formatTimeOfDay(new Date(snap.sampledAt).getTime()) })}
          </span>
        ) : null}
        <span style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center" }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                void refresh(false, 1, search);
              }
            }}
            placeholder={tr("搜索")}
            style={{
              fontSize: 12,
              padding: "4px 8px",
              borderRadius: 6,
              border: `1px solid ${t.border}`,
              background: t.cardBg,
              color: t.text,
              width: 150,
            }}
          />
          <button
            type="button"
            onClick={() => {
              setPage(1);
              void refresh(false, 1, search);
            }}
            style={{ fontSize: 12, cursor: "pointer", color: t.text, background: "none", border: `1px solid ${t.border}`, borderRadius: 6, padding: "4px 10px" }}
          >
            {tr("搜索")}
          </button>
          <button
            type="button"
            onClick={() => void refresh(false, page, search)}
            style={{ fontSize: 12, cursor: "pointer", color: t.text, background: "none", border: `1px solid ${t.border}`, borderRadius: 6, padding: "4px 10px" }}
          >
            {tr("刷新")}
          </button>
        </span>
      </div>
      {renderTopNote()}
      {bgErr ? (
        <div style={{ fontSize: 10.5, color: t.textSecondary }}>
          {tr("后台轮询失败（显示上次快照）")}
        </div>
      ) : null}
      {loading && !snap ? (
        <antd.Skeleton active title={false} paragraph={{ rows: 4 }} />
      ) : null}
      {snap && !loading ? (
        <div style={{ display: "grid", gap: 6 }}>
          {snap.items.length === 0 ? (
            <div style={{ fontSize: 12, color: t.textSecondary, padding: 8 }}>{tr("暂无目标")}</div>
          ) : (
            snap.items.map(renderRow)
          )}
          {snap.totalPages > 1 ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11.5, color: t.textSecondary }}>
              <button
                type="button"
                disabled={snap.page <= 1}
                onClick={() => {
                  const p = snap.page - 1;
                  setPage(p);
                  void refresh(false, p, search);
                }}
                style={{ cursor: "pointer", color: t.text, background: "none", border: `1px solid ${t.border}`, borderRadius: 4, padding: "2px 8px", opacity: snap.page <= 1 ? 0.4 : 1 }}
              >
                {tr("上一页")}
              </button>
              <span>{tr("第 {p} / {tp} 页（共 {n}）", { p: snap.page, tp: snap.totalPages, n: snap.total })}</span>
              <button
                type="button"
                disabled={snap.page >= snap.totalPages}
                onClick={() => {
                  const p = snap.page + 1;
                  setPage(p);
                  void refresh(false, p, search);
                }}
                style={{ cursor: "pointer", color: t.text, background: "none", border: `1px solid ${t.border}`, borderRadius: 4, padding: "2px 8px", opacity: snap.page >= snap.totalPages ? 0.4 : 1 }}
              >
                {tr("下一页")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
