// WorkerDshApprovalPanel — DSH 审批模式（权限预设）真控制面。
//
// 证据链（2026-12-12 实盘 r182 栈 + 镜像 agentteams-harness-deepseek:v1.2.7）：
//  - 适配器 runner.js 每 turn（含 resume）执行
//    ctx.get("permissionPresets").set(agent.session, process.env.DSH_PERMISSION_MODE)
//    → DSH 的审批/权限档位由容器 env DSH_PERMISSION_MODE 决定，不是 runtime.yaml 字段
//    （controller surface v2 曾声明 runtime.permissionMode，但镜像从不读它）。
//  - dsh-permission-presets 默认预设表：
//      workspace-write      = sandbox workspace-write + approval ask
//      danger-full-access   = sandbox danger-full-access + approval never
//  - 入口脚本仅在 AGENTTEAMS_YOLO=1 时兜底 danger-full-access，否则沿用容器 env。
//  - 写路径 = Worker spec.env（PUT /workers/{name}，env 整块替换）→ reconciler 重建容器后生效。
import type * as ReactNS from "react";

import { fetchWorkerDetail, updateWorker } from "../api/domains/crd";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { WorkerCollapseCard } from "./WorkerPanelsShared";
import { ShieldIcon } from "./icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export const DSH_PERMISSION_ENV_KEY = "DSH_PERMISSION_MODE";

export default function WorkerDshApprovalPanel(props: {
  name: string;
  sheet?: boolean;
  onChanged?: () => void;
}): JSX.Element {
  const { name, sheet, onChanged } = props;
  const tr = useT();
  const t = useThemeColors();
  const [open, setOpen] = React.useState(sheet === true);
  const [loading, setLoading] = React.useState(true);
  const [env, setEnv] = React.useState<Record<string, string>>({});
  const [value, setValue] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [loadErr, setLoadErr] = React.useState("");
  const [banner, setBanner] = React.useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadErr("");
    setBanner(null);
    try {
      const detail = await fetchWorkerDetail(name, { strong: true });
      const current = (detail.env ?? {}) as Record<string, string>;
      setEnv(current);
      setValue(current[DSH_PERMISSION_ENV_KEY] ?? "");
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [name]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const dirty = (env[DSH_PERMISSION_ENV_KEY] ?? "") !== value;

  const save = React.useCallback(async () => {
    if (saving || !dirty) return;
    setSaving(true);
    setBanner(null);
    try {
      const next: Record<string, string> = { ...env };
      if (value) next[DSH_PERMISSION_ENV_KEY] = value;
      else delete next[DSH_PERMISSION_ENV_KEY];
      await updateWorker(name, { env: next });
      setEnv(next);
      setBanner({
        type: "success",
        text: tr("已保存——容器重建后生效（DSH 每 turn 重新应用该预设）"),
      });
      onChanged?.();
    } catch (e) {
      setBanner({
        type: "error",
        text:
          (e instanceof Error ? e.message : String(e)) || tr("保存失败"),
      });
    } finally {
      setSaving(false);
    }
  }, [dirty, env, name, onChanged, saving, tr, value]);

  const options = [
    {
      value: "",
      label: tr("未设置（DSH 默认）"),
      desc: tr("不注入 DSH_PERMISSION_MODE，由镜像/预设表默认值决定"),
    },
    {
      value: "workspace-write",
      label: "workspace-write",
      desc: tr("仅工作区写入；更广的操作需审批（sandbox=workspace-write + approval=ask）"),
    },
    {
      value: "danger-full-access",
      label: "danger-full-access",
      desc: tr("完全文件访问，不弹审批（sandbox=danger-full-access + approval=never）"),
    },
  ];

  return (
    <WorkerCollapseCard
      open={open}
      sheet={sheet}
      icon={<ShieldIcon size={13} />}
      title={tr("审批模式（DSH 权限预设）")}
      headerExtra={
        <>
          <div style={{ flex: 1 }} />
          <antd.Button
            size="small"
            loading={loading}
            onClick={() => void load()}
          >
            {tr("重新读取")}
          </antd.Button>
          <antd.Button
            size="small"
            type="primary"
            loading={saving}
            disabled={loading || !dirty || !!loadErr}
            onClick={() => void save()}
          >
            {tr("保存")}
          </antd.Button>
        </>
      }
      onExpand={() => setOpen(true)}
      onCollapse={() => setOpen(false)}
    >
      <div style={{ display: "grid", gap: 10 }}>
        <antd.Alert
          type="info"
          showIcon
          message={tr(
            "DSH 的审批模式 = 权限预设，由容器环境变量 DSH_PERMISSION_MODE 决定；适配器每 turn（含恢复会话）重新应用。",
          )}
          description={tr(
            "保存会触发容器重建（spec 变更），进行中的任务会被中断；重建后该预设对每一 turn 生效。",
          )}
        />
        {loadErr ? (
          <antd.Alert
            type="error"
            showIcon
            message={tr("读取 Worker 配置失败")}
            description={loadErr}
          />
        ) : null}
        {banner ? (
          <antd.Alert
            type={banner.type}
            showIcon
            closable
            message={banner.text}
            onClose={() => setBanner(null)}
          />
        ) : null}
        <antd.Radio.Group
          value={value}
          disabled={loading || !!loadErr}
          onChange={(ev: { target: { value: string } }) => setValue(ev.target.value)}
          style={{ display: "grid", gap: 8 }}
        >
          {options.map((o) => (
            <antd.Radio key={o.value || "unset"} value={o.value}>
              <span style={{ fontSize: 12 }}>{o.label}</span>
              <div style={{ fontSize: 11, color: t.textSecondary }}>{o.desc}</div>
            </antd.Radio>
          ))}
        </antd.Radio.Group>
        <div style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("当前值")}：{env[DSH_PERMISSION_ENV_KEY] ?? tr("未设置")}
          {" · "}
          {tr("自定义环境变量共 {n} 项（整块写回，不改动其它键）", {
            n: String(Object.keys(env).length),
          })}
        </div>
      </div>
    </WorkerCollapseCard>
  );
}