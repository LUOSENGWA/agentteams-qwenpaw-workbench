/**
 * WorkerDshPluginsPanel.tsx — DSH 运行时「profile 插件」面板
 *（声明式扩展模型三面的 DSH 侧：qwenpaw = WorkerPluginsPanel 插件表 /
 *  pi = WorkerPackagesPanel 包栈 / deepseek-harness = 本面板）。
 *
 * 数据链：本面板 → workbench 后端 GET /workers/{name}/dsh-plugins →
 * Controller GET /api/v1/workers/{name}/dsh-plugins（deepseek-harness
 * 运行时门控 + embedded-only + 容器 exec 读库存）。库存条目 = headless
 * profile 的 package.json dependencies（source = 依赖 spec 原文，非
 * 解析版本）+ dsh.profile.bundles 激活列表 + cordis.patch.yml 补丁层。
 *
 * 写操作（install/remove）= 异步任务模型（区别于 pi 包面板的同步契约）：
 * POST operations → Controller 202 + task_id → 本面板每 3s 轮询任务状态
 *（running = 容器内 pnpm 执行中 / restarting = CLI 成功后 Stop/Start
 * 应用重启中 / done = 完成且已重启 / failed = CLI 或重启失败，output
 * 尾含原因，重启阶段失败带 "[restart]" 尾）。重启是操作成功定义的一部分：
 * headless profile startup-only，新 profile 状态只在下次启动生效。
 *
 * 写信任闸 = antd Modal.confirm 二次确认（同 pi 包面板纪律）；参数白名单
 * 裁决在 Controller 侧（spec 字符 allow-list + HTTP install → pnpm add
 * 动词映射），本面板不重复判定（400/403/409 原样透传展示）。
 *
 * 诚实降级：Controller 端点 404 → 后端 200 {available:false,
 * reason:"controller_too_old"}。DSH 插件库存面板是 #1780 新功能：上层
 * 已按能力探测把该卡降级/隐藏（featuresOnly 仅保留 entry-surface 配置），
 * 本面板对 controller_too_old 不再显示 info 提示；无 token →
 * reason:"no_token" 降级提示；initialized=false → 「profile 尚未初始化」
 * 空态（worker 从未以 DSH headless profile 启动过）。
 *
 * 纪律：React/antd 取宿主（window.QwenPaw.host）；i18n 键全量注册 en。
 */
import type * as ReactNS from "react";

import {
  fetchWorkerDshPluginDetail,
  fetchWorkerDshPlugins,
  fetchWorkerDshSchema,
  fetchWorkerDshEntrySurface,
  fetchWorkerDshPluginTask,
  updateWorkerDshPluginConfig,
  updateWorkerDshEntryConfig,
  httpErrorDetail,
  startWorkerDshPluginOperation,
  type WorkerDshPluginEntry,
  type WorkerDshPluginsResult,
  type WorkerDshSchemaResult,
  type WorkerDshEntrySurfaceEntry,
  type WorkerDshEntrySurfaceResult,
  type WorkerDshPluginTaskView,
  type WorkerInfo,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { useForceReload } from "../lib/useForceReload";
import { invalidateTags } from "../requestCache";
import {
  buildDshEntryConfig,
  buildDshEntryDraft,
  dshEntryDraftFromConfig,
  dshEntryCurrentConfig,
  dshEntryHasPatch,
  filterDshEntryFields,
  parseDshEntryConfigText,
  sameDshEntryValue,
  type DshEntryDraft,
} from "../lib/dshEntryDraft";
import {
  resolveDshEntryApply,
  resolveDshPluginConfigApply,
} from "../lib/dshApply.ts";
import {
  dshEntryValidationErrors,
  dshFieldErrorMessage,
  dshPluginConfigValidationErrors,
} from "../lib/dshFieldSchema.ts";
import { dshPluginDisabled } from "../lib/dshPluginPatch.ts";
import { enrichDshEntrySurface } from "../lib/dshSchemaSurface";
import { dshEntryIsModelManaged } from "../lib/dshEntryCatalog";
import {
  DSH_PLUGIN_OPERATION_TAGS,
  dshSurfaceIdentityChanged,
} from "../lib/dshSurfaceRefresh";
import { PackageIcon } from "./icons";
import { WorkerCollapseCard } from "./WorkerPanelsShared";
import DshPluginConfigForm, { dshSchemaFields } from "./DshPluginConfigForm";
import DshEntryFieldEditor from "./DshEntryFieldEditor";
import WorkerDshFeaturesSection, {
  type DshEntrySaveResult,
} from "./WorkerDshFeaturesSection";
import WorkerDshEntryCatalog from "./WorkerDshEntryCatalog";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** 轮询间隔（Controller 任务 2h TTL；pnpm 操作分钟级）。 */
const POLL_INTERVAL_MS = 3000;
/** 轮询上限：220 次 × 3s = 11min > Controller 侧 10min 操作超时。 */
const POLL_MAX_ATTEMPTS = 220;

const textOf = (v: unknown): string =>
  typeof v === "string" ? v.trim() : "";

/** 写操作回执（行内 Alert 展示）：ok + 人类可读文本。 */
interface OpResult {
  ok: boolean;
  text: string;
}

function WorkerDshPluginsPanel({
  worker,
  sheet,
  onChanged,
  featuresOnly = false,
  pluginsOnly = false,
}: {
  worker: WorkerInfo;
  /** 竖屏弹窗模式（NarrowSheet 承载）：去卡片外框，内容零改动。 */
  sheet?: boolean;
  /** 写成功后的通知：让父级重探测运行时 surface（插件集合可能改变配置面）。 */
  onChanged?: () => void;
  /** Controller 无 DSH 插件端点（#1780 旧 Controller）：隐藏插件库存面板
   *  与 controller_too_old 提示，只保留 DSH entry-surface 配置（旧 shape
   *  回退，非新页面）。 */
  featuresOnly?: boolean;
  /** The dynamic entry surfaces moved to the Runtime Config card; keep this
   * card for profile plugin inventory/operations only. */
  pluginsOnly?: boolean;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const [data, setData] = React.useState<WorkerDshPluginsResult | null>(null);
  const [schema, setSchema] = React.useState<WorkerDshSchemaResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [fetchErr, setFetchErr] = React.useState("");
  const [specInput, setSpecInput] = React.useState("");
  const [acting, setActing] = React.useState(false);
  const [opResult, setOpResult] = React.useState<OpResult | null>(null);
  const [task, setTask] = React.useState<WorkerDshPluginTaskView | null>(null);
  // 动态 entry-config surface（controller dsh-config-surface）：可写条目的
  // 字段/默认值/类型由 worker 自己的 dump schema 给出（schema-driven writable set）。
  const [surface, setSurface] = React.useState<WorkerDshEntrySurfaceResult | null>(null);
  const [surfaceNotice, setSurfaceNotice] = React.useState<{
    prev: string;
    next: string;
  } | null>(null);
  const lastSurfaceIdentity = React.useRef<{
    inventoryHash?: string;
    schemaSha?: string;
  } | null>(null);
  const [entryCtx, setEntryCtx] = React.useState<{
    entry: WorkerDshEntrySurfaceEntry;
    current: Record<string, unknown>;
    initial: DshEntryDraft;
    draft: DshEntryDraft;
    patched: boolean;
    mode: "form" | "json";
    jsonText: string;
  } | null>(null);
  const [entrySaving, setEntrySaving] = React.useState(false);
  const [entryErr, setEntryErr] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setFetchErr("");
    try {
      const [pluginsResult, schemaResult, surfaceResult] = await Promise.all([
        fetchWorkerDshPlugins(worker.name),
        fetchWorkerDshSchema(worker.name).catch(() => null),
        fetchWorkerDshEntrySurface(worker.name).catch(() => null),
      ]);
      setData(pluginsResult);
      setSchema(schemaResult);
      setSurface(surfaceResult);
      if (surfaceResult?.available) {
        const nextIdentity = {
          inventoryHash: textOf(surfaceResult.inventory_hash),
          schemaSha: textOf(surfaceResult.schema_sha256),
        };
        const previous = lastSurfaceIdentity.current;
        if (previous && dshSurfaceIdentityChanged(previous, nextIdentity)) {
          setSurfaceNotice({
            prev: previous.inventoryHash || previous.schemaSha || "",
            next: nextIdentity.inventoryHash || nextIdentity.schemaSha || "",
          });
        }
        lastSurfaceIdentity.current = nextIdentity;
      }
    } catch (e) {
      // 后端已把 404 降级成 200；到这里只剩硬错误（401/403/5xx/502/
      // 网络）——行内 warning，不弹窗（与包面板同口径）。
      setFetchErr(httpErrorDetail(e) || tr("获取失败"));
    } finally {
      setLoading(false);
    }
  }, [worker.name, tr]);

  // 手动刷新必穿透 30s 缓存（worker:dsh-plugins:*）——统一走 useForceReload。
  const { reload, loading: reloadLoading } = useForceReload(
    load,
    DSH_PLUGIN_OPERATION_TAGS,
  );

  React.useEffect(() => {
    if (open && !data && !loading) void load();
  }, [open, data, loading, load]);

  const plugins = data?.plugins ?? [];
  const available = data != null && data.available === true;
  const unavailable = data != null && data.available === false;
  const taskActive =
    task != null && (task.state === "running" || task.state === "restarting");
  // Older controllers expose only types/defaults on the entry surface. The
  // worker dump already fetched for the read-only schema view carries the
  // enum/const/union/bounds/description metadata; fill the gaps without
  // expanding the controller-exposed field set.
  const surfaceEntries = React.useMemo(
    () => enrichDshEntrySurface(surface?.entries ?? [], schema?.schema),
    [surface, schema],
  );
  const modelManagedEntries = React.useMemo(
    () => surfaceEntries.filter((entry) => dshEntryIsModelManaged(entry)),
    [surfaceEntries],
  );

  // ── 异步任务轮询（POST 202 之后开始；unmount 清理定时器）──
  const pollRef = React.useRef<{ timer: number; attempts: number } | null>(
    null,
  );

  const stopPolling = React.useCallback(() => {
    if (pollRef.current) {
      window.clearTimeout(pollRef.current.timer);
      pollRef.current = null;
    }
  }, []);

  React.useEffect(() => () => stopPolling(), [stopPolling]);

  const onTaskResolved = React.useCallback(
    (v: WorkerDshPluginTaskView) => {
      const tail = textOf(v.output).slice(-240);
      if (v.state === "done") {
        setOpResult({
          ok: true,
          text:
            tr("操作完成并已重启 worker（{a} {p}）", {
              a: textOf(v.action),
              p: textOf(v.arg),
            }) + (tail ? "\n" + tail : ""),
        });
        onChanged?.();
      } else if (v.state === "failed") {
        setOpResult({
          ok: false,
          text:
            tr("操作失败（exitCode={c}）", { c: String(v.exitCode ?? "?") }) +
            (tail ? "\n" + tail : ""),
        });
      }
      setActing(false);
      // 插件装/卸会同时改变插件库存、raw schema 和 dynamic entry surface；
      // 失效三个缓存后立即重拉，inventory hash 变化会在面板顶部提示。
      invalidateTags([...DSH_PLUGIN_OPERATION_TAGS]);
      void load();
    },
    [tr, load, onChanged],
  );

  const pollTask = React.useCallback(
    (taskId: string, attempt: number) => {
      void fetchWorkerDshPluginTask(worker.name, taskId).then((v) => {
        setTask(v);
        if (v.state === "done" || v.state === "failed") {
          stopPolling();
          onTaskResolved(v);
          return;
        }
        // running / restarting → 继续轮询。
        if (attempt >= POLL_MAX_ATTEMPTS) {
          stopPolling();
          setOpResult({
            ok: false,
            text: tr("任务轮询超时（11min）——请到 Controller 侧审计确认结果"),
          });
          setActing(false);
          return;
        }
        pollRef.current = {
          timer: window.setTimeout(
            () => pollTask(taskId, attempt + 1),
            POLL_INTERVAL_MS,
          ),
          attempts: attempt,
        };
      }).catch((e) => {
        // 404 = 任务已过期/不存在；502 = Controller 不可达——轮询不能
        // 继续（诚实：不假装成功，不静默降级）。
        stopPolling();
        setOpResult({ ok: false, text: httpErrorDetail(e) || tr("任务查询失败") });
        setActing(false);
      });
    },
    [worker.name, stopPolling, onTaskResolved, tr],
  );

  /** 统一写路径：提交 → 轮询任务 → 终态回执 → 重拉库存。 */
  const startOp = async (
    action: "install" | "remove" | "enable" | "disable",
    fields: { spec?: string; package?: string; plugin?: string },
  ): Promise<void> => {
    setActing(true);
    setOpResult(null);
    setTask(null);
    try {
      const r = await startWorkerDshPluginOperation(worker.name, action, fields);
      const taskId = typeof r.task_id === "string" ? r.task_id : "";
      if (!taskId) throw new Error(tr("Controller 响应缺少 task_id"));
      setTask({
        task_id: taskId,
        worker: worker.name,
        action,
        arg: fields.spec || fields.package || fields.plugin || "",
        state: "running",
      });
      pollTask(taskId, 1);
    } catch (e) {
      setActing(false);
      setOpResult({ ok: false, text: httpErrorDetail(e) || tr("操作失败") });
    }
  };

  /** 写信任闸：install 二次确认。 */
  const confirmInstall = (): void => {
    const spec = specInput.trim();
    if (!spec || acting) return;
    antd.Modal.confirm({
      title: tr("安装 DSH 插件？"),
      content: tr(
        "将向 worker「{w}」的 DSH headless profile 安装「{s}」（pnpm add）。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。",
        { w: worker.name, s: spec },
      ),
      okText: tr("安装"),
      cancelText: tr("取消"),
      onOk: async () => {
        await startOp("install", { spec });
        setSpecInput("");
      },
    });
  };

  /** 写信任闸：remove 二次确认（package 名 = 库存条目 name）。 */
  const confirmRemove = (row: WorkerDshPluginEntry): void => {
    const name = textOf(row.name);
    if (!name || acting) return;
    antd.Modal.confirm({
      title: tr("移除 DSH 插件？"),
      content: tr(
        "将从 worker「{w}」的 DSH headless profile 移除「{s}」（pnpm remove）。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。",
        { w: worker.name, s: name },
      ),
      okText: tr("移除"),
      okButtonProps: { danger: true },
      cancelText: tr("取消"),
      onOk: () => void startOp("remove", { package: name }),
    });
  };

  /** enable/disable = cordis.patch.yml 禁用覆盖条目（不走 pnpm）。 */
  const confirmToggle = (
    row: WorkerDshPluginEntry,
    disable: boolean,
  ): void => {
    const name = textOf(row.name);
    if (!name || acting) return;
    antd.Modal.confirm({
      title: tr(disable ? "禁用 DSH 插件？" : "启用 DSH 插件？"),
      content: tr(
        disable
          ? "将在 worker「{w}」的 DSH headless profile 中禁用「{s}」。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。"
          : "将在 worker「{w}」的 DSH headless profile 中启用「{s}」。操作完成后 worker 容器会重启以应用新 profile（分钟级，期间任务可能中断）。",
        { w: worker.name, s: name },
      ),
      okText: tr(disable ? "禁用" : "启用"),
      cancelText: tr("取消"),
      onOk: () => void startOp(disable ? "disable" : "enable", { plugin: name }),
    });
  };

  // 插件配置编辑（GET detail -> JSON 编辑 -> PUT config）。
  const [cfgCtx, setCfgCtx] = React.useState<{ plugin: string; text: string; schema?: unknown } | null>(null);
  const [cfgLoading, setCfgLoading] = React.useState(false);
  const [cfgSaving, setCfgSaving] = React.useState(false);
  const [cfgErr, setCfgErr] = React.useState("");

  const openPluginConfig = async (row: WorkerDshPluginEntry): Promise<void> => {
    const plugin = textOf(row?.name);
    if (!plugin) return;
    setCfgLoading(true);
    setCfgErr("");
    try {
      const detail = await fetchWorkerDshPluginDetail(worker.name, plugin);
      // detail.config = loader patch 条目 {id, config}；编辑面只露出 config 本体，
      // 避免保存时把条目结构再包一层（控制器写入 entry.config = 提交的 config）。
      const raw = detail.config;
      const entry =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? (raw as { config?: unknown })
          : undefined;
      const config =
        entry && entry.config && typeof entry.config === "object" && !Array.isArray(entry.config)
          ? (entry.config as Record<string, unknown>)
          : ((raw ?? {}) as Record<string, unknown>);
      setCfgCtx({ plugin, text: JSON.stringify(config, null, 2), schema: detail.configSchema });
    } catch (e) {
      antd.message.error(httpErrorDetail(e) || tr("读取插件配置失败"));
    } finally {
      setCfgLoading(false);
    }
  };

  const savePluginConfig = async (): Promise<void> => {
    if (!cfgCtx) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(cfgCtx.text || "{}");
    } catch {
      setCfgErr(tr("配置必须是合法 JSON 对象"));
      return;
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      setCfgErr(tr("配置必须是合法 JSON 对象"));
      return;
    }
    const validation = dshPluginConfigValidationErrors(
      cfgCtx.schema,
      parsed as Record<string, unknown>,
    );
    if (validation.length > 0) {
      setCfgErr(dshFieldErrorMessage(validation[0]));
      return;
    }
    setCfgSaving(true);
    setCfgErr("");
    try {
      const r = await updateWorkerDshPluginConfig(worker.name, cfgCtx.plugin, parsed as Record<string, unknown>);
      const apply = resolveDshPluginConfigApply(r);
      antd.message.success(
        apply === "restart"
          ? tr("已保存：需重启 DSH 进程加载新配置")
          : tr("已保存（下一轮生效）"),
      );
      setCfgCtx(null);
      // A plugin config write changes the profile patch layer; reload the
      // plugin inventory + entry surface so current values / patch tags
      // reflect the write immediately.
      await load();
      onChanged?.();
    } catch (e) {
      setCfgErr(httpErrorDetail(e) || tr("保存插件配置失败"));
    } finally {
      setCfgSaving(false);
    }
  };

  // ── 动态 entry-config（schema-driven 可写条目）：结构化表单 + 原生条目兜底共用 ──
  const openEntry = (
    entry: WorkerDshEntrySurfaceEntry,
    mode: "form" | "json" = "form",
  ): void => {
    const current = dshEntryCurrentConfig(entry, data?.patchLayer);
    const draft = buildDshEntryDraft(entry, current);
    setEntryErr("");
    setEntryCtx({
      entry,
      current,
      initial: draft,
      draft,
      patched: dshEntryHasPatch(entry, data?.patchLayer),
      mode,
      jsonText: mode === "json" ? JSON.stringify(current, null, 2) : "",
    });
  };

  const switchEntryMode = (next: "form" | "json"): void => {
    if (!entryCtx || entryCtx.mode === next) return;
    setEntryErr("");
    if (next === "json") {
      const built = buildDshEntryConfig(
        entryCtx.entry,
        entryCtx.draft,
        entryCtx.initial,
        entryCtx.current,
      );
      if (!built.ok) {
        setEntryErr(tr("字段值必须是合法 JSON") + " · " + built.field);
        return;
      }
      setEntryCtx({
        ...entryCtx,
        mode: "json",
        jsonText: JSON.stringify(built.config, null, 2),
      });
      return;
    }
    // JSON → Form：把当前 JSON 文本解析回草稿，不静默丢掉 JSON 编辑。
    const parsed = parseDshEntryConfigText(entryCtx.jsonText);
    if (!parsed.ok) {
      setEntryErr(tr("配置必须是合法 JSON 对象"));
      return;
    }
    const converted = dshEntryDraftFromConfig(entryCtx.entry, parsed.config);
    if (!converted.ok) {
      setEntryErr(tr("字段值必须是合法 JSON") + " · " + converted.field);
      return;
    }
    setEntryCtx({ ...entryCtx, mode: "form", draft: converted.draft });
  };

  const entryValidation = React.useMemo(() => {
    if (!entryCtx) return [];
    if (entryCtx.mode === "json") {
      const parsed = parseDshEntryConfigText(entryCtx.jsonText);
      if (!parsed.ok) return [];
      return dshEntryValidationErrors(
        entryCtx.entry,
        filterDshEntryFields(entryCtx.entry, parsed.config),
      );
    }
    const built = buildDshEntryConfig(
      entryCtx.entry,
      entryCtx.draft,
      entryCtx.initial,
      entryCtx.current,
    );
    return built.ok ? dshEntryValidationErrors(entryCtx.entry, built.config) : [];
  }, [entryCtx]);
  const entryFieldErrors = React.useMemo(() => {
    const out: Record<string, string> = {};
    for (const item of entryValidation) {
      if (!(item.field in out)) out[item.field] = item.message;
    }
    return out;
  }, [entryValidation]);

  const entryModalDirty = React.useMemo(() => {
    if (!entryCtx) return false;
    if (entryCtx.mode === "json") {
      const parsed = parseDshEntryConfigText(entryCtx.jsonText);
      if (!parsed.ok) return true;
      return !sameDshEntryValue(
        filterDshEntryFields(entryCtx.entry, parsed.config),
        entryCtx.current,
      );
    }
    const built = buildDshEntryConfig(
      entryCtx.entry,
      entryCtx.draft,
      entryCtx.initial,
      entryCtx.current,
    );
    return !built.ok || !sameDshEntryValue(built.config, entryCtx.current);
  }, [entryCtx]);

  const saveEntry = async (): Promise<void> => {
    if (!entryCtx) return;
    const { entry } = entryCtx;
    let config: Record<string, unknown>;
    if (entryCtx.mode === "json") {
      const parsed = parseDshEntryConfigText(entryCtx.jsonText);
      if (!parsed.ok) {
        setEntryErr(tr("配置必须是合法 JSON 对象"));
        return;
      }
      // controller 只接受 entry.fields 内的 key；旧 patch 里的隐藏字段
      // 不能原样回传（422 unknown field），保存前统一裁到可写字段。
      config = filterDshEntryFields(entry, parsed.config);
    } else {
      const built = buildDshEntryConfig(
        entry,
        entryCtx.draft,
        entryCtx.initial,
        entryCtx.current,
      );
      if (!built.ok) {
        setEntryErr(tr("字段值必须是合法 JSON") + " · " + built.field);
        return;
      }
      config = built.config;
    }
    const validation = dshEntryValidationErrors(entry, config);
    if (validation.length > 0) {
      setEntryErr(dshFieldErrorMessage(validation[0]));
      return;
    }
    setEntrySaving(true);
    setEntryErr("");
    try {
      const r = await updateWorkerDshEntryConfig(worker.name, textOf(entry.id), config);
      const apply = resolveDshEntryApply(entry, r);
      setEntryCtx(null);
      antd.message.success(
        apply === "restart"
          ? tr("{id} 已保存（需重启 Worker）", { id: textOf(entry.id) })
          : tr("{id} 已保存（下一轮生效）", { id: textOf(entry.id) }),
      );
      await load();
      onChanged?.();
    } catch (e) {
      setEntryErr(httpErrorDetail(e) || tr("保存失败"));
    } finally {
      setEntrySaving(false);
    }
  };

  const saveFeatureEntry = React.useCallback(
    async (
      entry: WorkerDshEntrySurfaceEntry,
      config: Record<string, unknown>,
    ): Promise<DshEntrySaveResult> => {
      const validation = dshEntryValidationErrors(entry, config);
      if (validation.length > 0) {
        return { ok: false, error: dshFieldErrorMessage(validation[0]) };
      }
      try {
        const r = await updateWorkerDshEntryConfig(worker.name, textOf(entry.id), config);
        const apply = resolveDshEntryApply(entry, r);
        antd.message.success(
          apply === "restart"
            ? tr("{id} 已保存（需重启 Worker）", { id: textOf(entry.id) })
            : tr("{id} 已保存（下一轮生效）", { id: textOf(entry.id) }),
        );
        await load();
        onChanged?.();
        return { ok: true };
      } catch (e) {
        return { ok: false, error: httpErrorDetail(e) || tr("保存失败") };
      }
    },
    [worker.name, tr, load, onChanged],
  );

  const columns = React.useMemo(
    () => [
      {
        title: tr("名称"),
        dataIndex: "name",
        key: "name",
        render: (v: unknown) => <span>{textOf(v) || "—"}</span>,
      },
      {
        title: tr("source（依赖 spec）"),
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
        title: tr("激活"),
        dataIndex: "active",
        key: "active",
        width: 78,
        render: (v: unknown, row: WorkerDshPluginEntry) => {
          if (dshPluginDisabled(textOf(row?.name), data?.patchLayer)) {
            return (
              <antd.Tag color="orange" style={{ marginInlineEnd: 0, fontSize: 10 }}>
                {tr("已禁用")}
              </antd.Tag>
            );
          }
          const b = typeof v === "boolean" ? v : null;
          return b == null ? (
            <span style={{ color: t.textSecondary }}>—</span>
          ) : (
            <antd.Tag
              color={b ? "green" : "default"}
              style={{ marginInlineEnd: 0, fontSize: 10 }}
            >
              {tr(b ? "已激活" : "未激活")}
            </antd.Tag>
          );
        },
      },
      {
        title: tr("操作"),
        key: "actions",
        width: 230,
        render: (_v: unknown, row: WorkerDshPluginEntry) => {
          // 核心适配器（agentteams-teamharness*）是 worker 运行契约的一部分：
          // 移除会让 worker 失去 TeamHarness adapter，禁止从 UI 卸载。
          const coreAdapter = textOf(row?.name).startsWith("agentteams-teamharness");
          const name = textOf(row?.name);
          const disabled = dshPluginDisabled(name, data?.patchLayer);
          return (
          <antd.Space size={4} wrap>
            {disabled ? (
              <antd.Button
                size="small"
                loading={acting}
                disabled={acting}
                onClick={() => confirmToggle(row, false)}
              >
                {tr("启用")}
              </antd.Button>
            ) : (
              <antd.Button
                size="small"
                loading={acting}
                disabled={acting || coreAdapter}
                title={coreAdapter ? tr("核心适配器不可禁用") : undefined}
                onClick={() => confirmToggle(row, true)}
              >
                {tr("禁用")}
              </antd.Button>
            )}
            <antd.Button
              size="small"
              loading={cfgLoading}
              disabled={acting}
              onClick={() => void openPluginConfig(row)}
            >
              {tr("配置")}
            </antd.Button>
            <antd.Button
              size="small"
              danger
              loading={acting}
              disabled={acting || coreAdapter}
              title={coreAdapter ? tr("核心适配器不可移除") : undefined}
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
    [tr, t, acting, data?.patchLayer],
  );

  // 插件即 surface：schema 驱动的动态表单项 + 当前 JSON 文本解析出的值。
  const cfgSchema = dshSchemaFields(cfgCtx?.schema) ? cfgCtx?.schema : null;
  const cfgValue = React.useMemo<Record<string, unknown>>(() => {
    if (!cfgCtx) return {};
    try {
      const parsed: unknown = JSON.parse(cfgCtx.text || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }, [cfgCtx]);

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<PackageIcon size={13} />}
      title={featuresOnly ? tr("DSH 功能配置") : tr("Worker 插件（DSH）")}
      titleExtra={
        !featuresOnly && available && data?.initialized !== false ? (
          <antd.Tag style={{ marginInlineEnd: 0, fontSize: 10 }}>
            {plugins.length}
          </antd.Tag>
        ) : undefined
      }
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
      headerExtra={
        <>
          {!featuresOnly && available && data?.initialized !== false ? (
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("共 {n} 个 · 激活 {m} 个", {
                n: plugins.length,
                m: plugins.filter((p) => p.active === true).length,
              })}
            </span>
          ) : null}
          <div style={{ flex: 1 }} />
          <antd.Button
            size="small"
            type="text"
            loading={loading || reloadLoading}
            disabled={taskActive}
            onClick={() => void reload()}
          >
            {tr("刷新")}
          </antd.Button>
        </>
      }
    >
      {/* 诚实降级：controller 未注册该端点（404）/ 无 token → 一行提示。 */}
      {!featuresOnly &&
      unavailable &&
      data &&
      data.reason !== "controller_too_old" ? (
        <antd.Alert
          type={
            data.reason === "controller_too_old" || data.reason === "no_token"
              ? "info"
              : "warning"
          }
          showIcon
          message={
            data.reason === "controller_too_old"
              ? tr("当前 controller 未提供 DSH 插件端点（需 controller 版本支持）")
              : data.reason === "no_token"
                ? tr("未配置 controller 凭据，暂不能读取 DSH 插件库存")
                : tr("DSH 插件库存读取失败（{reason}）", {
                    reason: data.reason || "unknown",
                  })
          }
        />
      ) : null}
      {fetchErr ? <antd.Alert type="warning" showIcon message={fetchErr} /> : null}
      {surfaceNotice ? (
        <antd.Alert
          type="info"
          showIcon
          closable
          onClose={() => setSurfaceNotice(null)}
          message={tr(
            "配置面已随插件集合刷新：inventory hash {prev} → {next}（条目与表单已重载）",
            { prev: surfaceNotice.prev || "—", next: surfaceNotice.next || "—" },
          )}
          style={{ marginBottom: 8 }}
        />
      ) : null}
      {!featuresOnly && opResult ? (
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
      {/* 异步任务进行中：running（pnpm 执行）/ restarting（应用重启）。 */}
      {!featuresOnly && taskActive ? (
        <antd.Alert
          type="info"
          showIcon
          message={
            <span style={{ fontFamily: "monospace", fontSize: 11 }}>
              {task?.state === "restarting"
                ? tr("CLI 已完成，正在重启 worker 应用新 profile（容器短暂停止）……")
                : tr("操作中：{a} {p}（容器内 pnpm 执行中，分钟级）……", {
                    a: textOf(task?.action),
                    p: textOf(task?.arg),
                  })}
            </span>
          }
          style={{ marginBottom: 8 }}
        />
      ) : null}
      {loading && !data ? (
        <antd.Skeleton active title={false} paragraph={{ rows: 2 }} />
      ) : null}
      {/* 安装行（读成功且 profile 已初始化后可用）：spec 输入 + 安装按钮。 */}
      {!featuresOnly && !loading && available && data?.initialized !== false ? (
        <div
          style={{
            display: "flex",
            gap: 6,
            marginBottom: 8,
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 11, color: t.textSecondary, flexShrink: 0 }}>
            {tr("spec")}
          </span>
          <antd.Input
            size="small"
            value={specInput}
            onChange={(e: { target: { value: string } }) =>
              setSpecInput(e.target.value)}
            placeholder={tr("@scope/plugin@version 或插件包 spec")}
            style={{ fontFamily: "monospace", fontSize: 11, flex: 1 }}
            disabled={acting}
          />
          <antd.Button
            size="small"
            type="primary"
            loading={acting}
            disabled={!specInput.trim() || acting}
            onClick={() => confirmInstall()}
          >
            {tr("安装")}
          </antd.Button>
        </div>
      ) : null}
      {/* 空态：profile 尚未初始化。 */}
      {!featuresOnly && !loading && available && data?.initialized === false ? (
        <div style={{ fontSize: 12, color: t.textSecondary }}>
          {tr("worker 的 DSH profile 尚未初始化（从未以 headless DSH profile 启动过）")}
        </div>
      ) : null}
      {/* 空态：已初始化但无插件。 */}
      {!featuresOnly && !loading && available && data?.initialized !== false && plugins.length === 0 ? (
        <div style={{ fontSize: 12, color: t.textSecondary }}>
          {tr("该 worker 的 DSH profile 未安装任何插件")}
        </div>
      ) : null}
      {/* 激活 bundles + cordis.patch.yml 原文（折叠）。 */}
      {!featuresOnly && !loading && available && data?.initialized !== false && data.bundles?.length ? (
        <div style={{ fontSize: 11, marginBottom: 6 }}>
          <span style={{ color: t.textSecondary }}>{tr("激活 bundles")}</span>
          <span style={{ fontFamily: "monospace", marginLeft: 4 }}>
            {data.bundles.join(", ")}
          </span>
        </div>
      ) : null}
      {!featuresOnly && !loading && available && data?.initialized !== false && textOf(data.patchLayerRaw) ? (
        <antd.Collapse
          size="small"
          style={{ marginBottom: 8 }}
          items={[
            {
              key: "patch",
              label: tr("cordis.patch.yml（loader patch/disable 层）"),
              children: (
                <pre style={{ margin: 0, fontFamily: "monospace", fontSize: 11, whiteSpace: "pre-wrap" }}>
                  {data.patchLayerRaw}
                </pre>
              ),
            },
          ]}
        />
      ) : null}
      {!featuresOnly && !loading && available && data?.initialized !== false && plugins.length > 0 ? (
        <antd.Table
          size="small"
          rowKey={(row: WorkerDshPluginEntry, index?: number) =>
            textOf(row.name) || String(index ?? "")}
          columns={columns}
          dataSource={plugins}
          pagination={false}
          scroll={{ x: 720 }}
        />
      ) : null}
      {schema?.available && schema.schema ? (
        <antd.Collapse
          size="small"
          style={{ marginTop: 8 }}
          items={[
            {
              key: "schema",
              label: tr("Profile schema（只读）"),
              children: (
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ fontSize: 11, color: t.textSecondary }}>
                    {tr("schema sha256：{hash}", { hash: textOf(schema.schema_sha256) })}
                    {typeof schema.entry_count === "number" && schema.entry_count > 0
                      ? " · " + tr("{n} entries", { n: schema.entry_count })
                      : ""}
                  </div>
                  <pre style={{ margin: 0, maxHeight: 240, overflow: "auto", fontFamily: "monospace", fontSize: 11, whiteSpace: "pre-wrap" }}>
                    {JSON.stringify(schema.schema, null, 2)}
                  </pre>
                </div>
              ),
            },
          ]}
        />
      ) : null}
      {!pluginsOnly && surface?.available ? (
        <WorkerDshFeaturesSection
          entries={surfaceEntries}
          patchLayer={data?.patchLayer}
          onSave={saveFeatureEntry}
          onAdvanced={(entry) => openEntry(entry, "json")}
        />
      ) : null}
      {!pluginsOnly && surface?.available ? (
        <>
          {modelManagedEntries.length > 0 ? (
            <div
              style={{
                marginTop: 8,
                fontSize: 11,
                color: t.textSecondary,
              }}
            >
              {tr(
                "模型/Provider 条目由 Worker「模型配置」统一选择器管理；动态表单不重复展示 {n} 个模型条目。",
                { n: modelManagedEntries.length },
              )}
            </div>
          ) : null}
          <WorkerDshEntryCatalog
            entries={surfaceEntries.filter((entry) => !dshEntryIsModelManaged(entry))}
            patchLayer={data?.patchLayer}
            inventoryHash={surface.inventory_hash}
            schemaSha={surface.schema_sha256}
            onEdit={(entry, mode) => openEntry(entry, mode)}
          />
        </>
      ) : null}
      {cfgCtx ? (
        <antd.Modal
          open
          title={tr("插件配置：{p}", { p: cfgCtx.plugin })}
          width={720}
          okText={tr("保存")}
          cancelText={tr("取消")}
          confirmLoading={cfgSaving}
          onOk={() => void savePluginConfig()}
          onCancel={() => {
            if (!cfgSaving) {
              setCfgCtx(null);
              setCfgErr("");
            }
          }}
        >
          <div style={{ display: "grid", gap: 8 }}>
            {cfgSchema ? (
              <DshPluginConfigForm
                schema={cfgSchema}
                value={cfgValue}
                onChange={(next) =>
                  setCfgCtx((prev) =>
                    prev ? { ...prev, text: JSON.stringify(next, null, 2) } : prev,
                  )
                }
                textSecondary={t.textSecondary}
              />
            ) : null}
            <antd.Input.TextArea
              rows={14}
              value={cfgCtx.text}
              onChange={(e: { target: { value: string } }) => setCfgCtx({ ...cfgCtx, text: e.target.value })}
              style={{ fontFamily: "monospace", fontSize: 12 }}
            />
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {tr("写入控制器可见的 loader 补丁条目；下一轮 DSH 进程启动时生效（无需重启 Worker）。")}
            </span>
            {cfgErr ? <antd.Alert type="error" showIcon message={cfgErr} /> : null}
          </div>
        </antd.Modal>
      ) : null}
      {entryCtx ? (
        <antd.Modal
          open
          title={tr("原生配置项：{id}", { id: textOf(entryCtx.entry.id) })}
          width={720}
          okText={tr("保存")}
          cancelText={tr("取消")}
          confirmLoading={entrySaving}
          onOk={() => void saveEntry()}
          onCancel={() => {
            if (!entrySaving) {
              setEntryCtx(null);
              setEntryErr("");
            }
          }}
        >
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <antd.Segmented
                size="small"
                value={entryCtx.mode}
                options={[
                  { label: tr("表单"), value: "form" },
                  { label: tr("JSON"), value: "json" },
                ]}
                onChange={(v: string | number) =>
                  switchEntryMode(String(v) === "json" ? "json" : "form")
                }
              />
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {tr("字段与默认值来自 worker 的 dump schema")}
              </span>
              {entryModalDirty ? (
                <antd.Tag color="orange" style={{ margin: 0, fontSize: 10 }}>
                  {tr("未保存")}
                </antd.Tag>
              ) : null}
            </div>
            <antd.Collapse
              size="small"
              items={[
                {
                  key: "entry-current",
                  label: tr("当前 profile patch 值"),
                  children: entryCtx.patched ? (
                    <pre
                      style={{
                        margin: 0,
                        fontFamily: "monospace",
                        fontSize: 11,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {JSON.stringify(entryCtx.current, null, 2)}
                    </pre>
                  ) : (
                    <span style={{ fontSize: 11, color: t.textSecondary }}>
                      {tr("尚未写入 profile patch；未填字段使用 schema 默认值。")}
                    </span>
                  ),
                },
              ]}
            />
            {entryCtx.mode === "json" ? (
              <antd.Input.TextArea
                rows={16}
                value={entryCtx.jsonText}
                onChange={(e: { target: { value: string } }) =>
                  setEntryCtx((prev) =>
                    prev ? { ...prev, jsonText: e.target.value } : prev,
                  )
                }
                style={{ fontFamily: "monospace", fontSize: 12 }}
              />
            ) : (
              <DshEntryFieldEditor
                entry={entryCtx.entry}
                fields={entryCtx.entry.fields ?? []}
                draft={entryCtx.draft}
                errors={entryFieldErrors}
                onChange={(draft) =>
                  setEntryCtx((prev) => (prev ? { ...prev, draft } : prev))
                }
              />
            )}
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {entryCtx.mode === "json"
                ? tr("直接编辑该配置项的 loader patch JSON；未写出的字段使用 DSH 默认值。")
                : tr("写入 loader 补丁条目 {id}；下一轮 DSH 进程启动时生效（无需重启 Worker）。", {
                    id: textOf(entryCtx.entry.id),
                  })}
            </span>
            {entryErr ? <antd.Alert type="error" showIcon message={entryErr} /> : null}
          </div>
        </antd.Modal>
      ) : null}
    </WorkerCollapseCard>
  );
}

export default WorkerDshPluginsPanel;
