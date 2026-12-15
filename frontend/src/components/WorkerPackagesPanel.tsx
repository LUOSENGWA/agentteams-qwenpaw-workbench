/**
 * WorkerPackagesPanel.tsx — Pi 运行时「包」面板（声明式扩展包模型，
 * 双模型 UI 的 Pi 侧：qwenpaw = WorkerPluginsPanel 插件表 / pi = 本面板）。
 *
 * 数据链：本面板 → workbench 后端 GET /workers/{name}/packages →
 * Controller GET /api/v1/workers/{name}/packages（pi-only 门控 + 凭证
 * 不可用统一 503）→ worker 容器内 bridge 管理面 /v1/packages。
 * 栈条目 = baked-in（镜像内置层，不可移除）+ runtime-installed
 * （$PI_CODING_AGENT_DIR/settings.json 声明层，可移除）。
 *
 * 写操作（install/remove/update）走 v1 信任闸 = 前端 Modal.confirm 二次
 * 确认（设计 03号 §8.3）；白名单裁决单一在 worker 侧 bridge
 * packagePolicy，本面板不重复判定（403 source_not_allowed 原样透传）。
 *
 * 诚实降级（任务书口径）：Controller 端点 404 → 后端 200
 * {available:false, reason:"controller_too_old"} → 一行 info 提示；
 * 无 token → reason:"no_token" 同款降级；写路径无 token/404 → 502 +
 * 版本提示（动作不能静默降级成「读不到」）。
 *
 * 纪律：React/antd 取宿主（window.QwenPaw.host）；i18n 全量注册 en 键。
 */
import type * as ReactNS from "react";

import {
  disableWorkerPackage,
  enableWorkerPackage,
  fetchWorkerPackages,
  httpErrorDetail,
  installWorkerPackage,
  removeWorkerPackage,
  updateWorkerPackages,
  type WorkerInfo,
  type WorkerPackageEntry,
  type WorkerPackagesResult,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useForceReload } from "../lib/useForceReload";
import { invalidateTags } from "../requestCache";
import { PackageIcon } from "./icons";
import { WorkerCollapseCard } from "./WorkerPanelsShared";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const textOf = (v: unknown): string =>
  typeof v === "string" ? v.trim() : "";
const boolOf = (v: unknown): boolean | null =>
  typeof v === "boolean" ? v : null;

/** 写操作回执（行内 Alert 展示）：ok + 人类可读文本。 */
interface OpResult {
  ok: boolean;
  text: string;
}

function WorkerPackagesPanel({
  worker,
  sheet,
  onChanged,
}: {
  worker: WorkerInfo;
  /** 竖屏弹窗模式（NarrowSheet 承载）：去卡片外框，内容零改动。 */
  sheet?: boolean;
  /** 写成功后的通知：让父级重探测运行时 surface（插件集合可能改变配置面）。 */
  onChanged?: () => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const [data, setData] = React.useState<WorkerPackagesResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [fetchErr, setFetchErr] = React.useState("");
  const [sourceInput, setSourceInput] = React.useState("");
  const [acting, setActing] = React.useState(false);
  const [opResult, setOpResult] = React.useState<OpResult | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setFetchErr("");
    try {
      setData(await fetchWorkerPackages(worker.name));
    } catch (e) {
      // 后端已把 404 降级成 200；到这里只剩硬错误（401/403/5xx/502/
      // 网络）——行内 warning，不弹窗（任务书口径）。
      setFetchErr(httpErrorDetail(e) || tr("获取失败"));
    } finally {
      setLoading(false);
    }
  }, [worker.name, tr]);

  // 手动刷新必穿透 30s 包缓存（worker:packages:*）——统一走 useForceReload。
  const { reload, loading: reloadLoading } = useForceReload(
    load,
    ["worker-packages"],
  );

  React.useEffect(() => {
    if (open && !data && !loading) void load();
  }, [open, data, loading, load]);

  // 停用后 Pi bridge 不再列出该包（它只列 settings.json 声明），但文件仍在盘上；
  // 本会话内保留停用行以便重新启用（刷新后需要等 bridge 支持 present-but-disabled 视图）。
  const [disabledSources, setDisabledSources] = React.useState<string[]>([]);
  const declaredPackages = data?.packages ?? [];
  const declaredSources = new Set(
    declaredPackages
      .filter((p) => textOf(p?.origin) === "runtime-installed")
      .map((p) => textOf(p?.source) || textOf(p?.id)),
  );
  const disabledRows = disabledSources
    .filter((src) => src && !declaredSources.has(src))
    .map(
      (src) =>
        ({
          id: src,
          name: src.replace(/\/+$/, "").split("/").pop() || src,
          origin: "runtime-installed",
          source: src,
          enabled: false,
        }) as unknown as WorkerPackageEntry,
    );
  const packages = [...declaredPackages, ...disabledRows];
  const runtimeInstalledCount = packages.filter(
    (p) => textOf(p?.origin) === "runtime-installed",
  ).length;
  const available = data != null && data.available === true;
  const unavailable = data != null && data.available === false;

  /** 统一写路径：执行 → 展示回执 → 重拉栈（api 层已 invalidateTags）。 */
  const runOp = async (
    fn: () => Promise<Record<string, unknown>>,
  ): Promise<void> => {
    setActing(true);
    setOpResult(null);
    let ok = false;
    try {
      const r = await fn();
      const output =
        typeof r.output === "string" ? r.output.slice(-240) : "";
      setOpResult({ ok: true, text: output || tr("操作成功") });
      ok = true;
    } catch (e) {
      setOpResult({ ok: false, text: httpErrorDetail(e) || tr("操作失败") });
    } finally {
      setActing(false);
    }
    // 无论成败都重拉栈（状态可能已变；30s 缓存已被写操作失效）。
    invalidateTags(["worker-packages"]);
    await load();
    if (ok) onChanged?.();
  };

  /** v1 信任闸（03号 §8.3）：install 二次确认。 */
  const confirmInstall = (): void => {
    const src = sourceInput.trim();
    if (!src || acting) return;
    antd.Modal.confirm({
      title: tr("安装扩展包？"),
      content: tr(
        "将向 worker「{w}」安装来源「{s}」。白名单裁决在 worker 侧（不在白名单 → 403 source_not_allowed）。",
        { w: worker.name, s: src },
      ),
      okText: tr("安装"),
      cancelText: tr("取消"),
      onOk: async () => {
        await runOp(() => installWorkerPackage(worker.name, src));
        setSourceInput("");
      },
    });
  };

  /** v1 信任闸：remove 二次确认（source 用栈中显示的声明形原样回传）。 */
  const confirmRemove = (row: WorkerPackageEntry): void => {
    const src = textOf(row.source) || textOf(row.id);
    if (!src || acting) return;
    antd.Modal.confirm({
      title: tr("移除扩展包？"),
      content: tr(
        "将从 worker「{w}」移除「{s}」（仅影响声明层，镜像内置层不受影响）。",
        { w: worker.name, s: src },
      ),
      okText: tr("移除"),
      okButtonProps: { danger: true },
      cancelText: tr("取消"),
      onOk: () => runOp(() => removeWorkerPackage(worker.name, src)),
    });
  };

  /** 启用/停用声明层包（Pi settings.json；房间进程重启后生效）。 */
  const confirmSetEnabled = (row: WorkerPackageEntry, enabled: boolean): void => {
    const src = textOf(row.source) || textOf(row.id);
    if (!src || acting) return;
    antd.Modal.confirm({
      title: tr(enabled ? "启用扩展包？" : "停用扩展包？"),
      content: tr(
        enabled
          ? "将在 worker「{w}」启用「{s}」（改写 settings.json 声明，房间进程重启后生效）。"
          : "将在 worker「{w}」停用「{s}」（文件保留但不加载，房间进程重启后生效）。",
        { w: worker.name, s: src },
      ),
      okText: tr(enabled ? "启用" : "停用"),
      cancelText: tr("取消"),
      onOk: async () => {
        await runOp(() =>
          enabled
            ? enableWorkerPackage(worker.name, src)
            : disableWorkerPackage(worker.name, src),
        );
        setDisabledSources((prev) =>
          enabled ? prev.filter((x) => x !== src) : prev.includes(src) ? prev : [...prev, src],
        );
      },
    });
  };
  /** v1 信任闸：全量 update 二次确认。 */
  const confirmUpdateAll = (): void => {
    if (acting) return;
    antd.Modal.confirm({
      title: tr("全量更新扩展包？"),
      content: tr(
        "将更新 worker「{w}」全部已声明扩展包（离线模式下 worker 侧跳过）。",
        { w: worker.name },
      ),
      okText: tr("更新"),
      cancelText: tr("取消"),
      onOk: () => runOp(() => updateWorkerPackages(worker.name)),
    });
  };

  const columns = React.useMemo(
    () => [
      {
        title: tr("名称"),
        dataIndex: "name",
        key: "name",
        render: (v: unknown, row: WorkerPackageEntry) => (
          <span>{textOf(v) || textOf(row.id) || "—"}</span>
        ),
      },
      {
        title: tr("来源层"),
        dataIndex: "origin",
        key: "origin",
        width: 108,
        render: (v: unknown) => {
          const o = textOf(v);
          if (o === "baked-in") {
            return (
              <antd.Tag color="purple" style={{ marginInlineEnd: 0, fontSize: 10 }}>
                {tr("镜像内置")}
              </antd.Tag>
            );
          }
          if (o === "runtime-installed") {
            return (
              <antd.Tag color="green" style={{ marginInlineEnd: 0, fontSize: 10 }}>
                {tr("已安装")}
              </antd.Tag>
            );
          }
          return <span style={{ color: t.textSecondary }}>—</span>;
        },
      },
      {
        title: tr("source"),
        dataIndex: "source",
        key: "source",
        ellipsis: true,
        render: (v: unknown) =>
          textOf(v) ? (
            <span style={{ fontFamily: "monospace", fontSize: 11 }}>
              {textOf(v)}
            </span>
          ) : (
            <span style={{ color: t.textSecondary }}>—</span>
          ),
      },
      {
        title: tr("enabled"),
        dataIndex: "enabled",
        key: "enabled",
        width: 78,
        render: (v: unknown) => {
          const b = boolOf(v);
          return b == null ? (
            <span style={{ color: t.textSecondary }}>—</span>
          ) : (
            <antd.Tag
              color={b ? "green" : "default"}
              style={{ marginInlineEnd: 0, fontSize: 10 }}
            >
              {tr(b ? "enabled" : "disabled")}
            </antd.Tag>
          );
        },
      },
      {
        title: tr("操作"),
        key: "actions",
        width: 84,
        render: (_v: unknown, row: WorkerPackageEntry) => {
          if (textOf(row.origin) !== "runtime-installed") {
            return (
              <span style={{ color: t.textSecondary, fontSize: 10 }}>
                {tr("内置不可移除")}
              </span>
            );
          }
          // 运行时声明层条目（origin=runtime-installed）只在 settings.json 声明存在时
          // 出现：Pi bridge 目前不回 enabled 字段（null），其语义就是「已声明=已启用」；
          // 显式 false 才表示停用（届时条目本应消失，保留兜底）。
          const rawEnabled = (row as { enabled?: unknown }).enabled;
          const on = rawEnabled === false ? false : true;
          return (
            <antd.Space size={4}>
              <antd.Button
                size="small"
                loading={acting}
                onClick={() => confirmSetEnabled(row, !on)}
              >
                {tr(on ? "停用" : "启用")}
              </antd.Button>
              <antd.Button
                size="small"
                danger
                loading={acting}
                onClick={() => confirmRemove(row)}
              >
                {tr("移除")}
              </antd.Button>
            </antd.Space>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tr, t, acting, worker.name],
  );

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<PackageIcon size={13} />}
      title={tr("Worker 包（Pi）")}
      titleExtra={
        available ? (
          <antd.Tag style={{ marginInlineEnd: 0, fontSize: 10 }}>
            {packages.length}
          </antd.Tag>
        ) : undefined
      }
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
      headerExtra={
        <>
          {available ? (
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("共 {n} 个 · 声明层 {m} 个", {
                n: packages.length,
                m: runtimeInstalledCount,
              })}
            </span>
          ) : null}
          <div style={{ flex: 1 }} />
          <antd.Button
            size="small"
            type="text"
            loading={acting}
            onClick={() => confirmUpdateAll()}
          >
            {tr("全量更新")}
          </antd.Button>
          <antd.Button
            size="small"
            type="text"
            loading={loading || reloadLoading}
            onClick={() => void reload()}
          >
            {tr("刷新")}
          </antd.Button>
        </>
      }
    >
      {/* 诚实降级：当前 controller 未注册该端点（404）/ 无 token → 一行提示。 */}
      {unavailable && data ? (
        <antd.Alert
          type={
            data.reason === "controller_too_old" || data.reason === "no_token"
              ? "info"
              : "warning"
          }
          showIcon
          message={
            data.reason === "controller_too_old"
              ? tr("当前 controller 未提供 worker 包端点（需 controller 版本支持）")
              : data.reason === "no_token"
                ? tr("未配置 controller 凭据，暂不能读取 worker 包栈")
                : tr("worker 包栈读取失败（{reason}）", {
                    reason: data.reason || "unknown",
                  })
          }
        />
      ) : null}
      {fetchErr ? <antd.Alert type="warning" showIcon message={fetchErr} /> : null}
      {opResult ? (
        <antd.Alert
          type={opResult.ok ? "success" : "warning"}
          showIcon
          closable
          onClose={() => setOpResult(null)}
          message={
            <span style={{ fontFamily: "monospace", fontSize: 11, whiteSpace: "pre-wrap" }}>
              {opResult.text}
            </span>
          }
          style={{ marginBottom: 8 }}
        />
      ) : null}
      {loading && !data ? (
        <antd.Skeleton active title={false} paragraph={{ rows: 2 }} />
      ) : null}
      <span style={{ fontSize: 11, color: t.textSecondary, display: "block", marginBottom: 8 }}>
        {tr(
          "Pi 扩展 manifest 目前不声明配置 schema；本卡管理包/扩展清单与其安装、移除、启停、更新。模型与 Pi 设置/MCP/运行限额在上方「运行配置」与「模型配置」卡中。",
        )}
      </span>
      {/* 安装行（读成功后可用）：source 输入 + 安装按钮（v1 信任闸）。 */}
      {!loading && available ? (
        <div
          style={{
            display: "flex",
            gap: 6,
            marginBottom: 8,
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
            {tr("source")}
          </span>
          <antd.Input
            size="small"
            value={sourceInput}
            onChange={(e: { target: { value: string } }) =>
              setSourceInput(e.target.value)}
            placeholder={tr("npm:@scope/pkg、git URL 或本地路径")}
            style={{ fontFamily: "monospace", fontSize: 11, flex: 1 }}
            disabled={acting}
          />
          <antd.Button
            size="small"
            type="primary"
            loading={acting}
            disabled={!sourceInput.trim()}
            onClick={() => confirmInstall()}
          >
            {tr("安装")}
          </antd.Button>
        </div>
      ) : null}
      {/* 空态：读成功且列表为空。 */}
      {!loading && available && packages.length === 0 ? (
        <div style={{ fontSize: 12, color: t.textSecondary }}>
          {tr("该 worker 未声明任何扩展包")}
        </div>
      ) : null}
      {!loading && available && packages.length > 0 ? (
        <antd.Table
          size="small"
          rowKey={(row: WorkerPackageEntry, index?: number) =>
            textOf(row.source) || textOf(row.id) || String(index ?? "")
          }
          columns={columns}
          dataSource={packages}
          pagination={false}
          scroll={{ x: 620 }}
        />
      ) : null}
    </WorkerCollapseCard>
  );
}

export default WorkerPackagesPanel;
