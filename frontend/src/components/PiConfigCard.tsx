import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** Pi runtime configuration entry: model/provider live in the worker settings,
 * package declarations in the Pi package card, and env in the env card. */
export default function PiConfigCard({
  worker,
  onOpenSettings,
  onOpenPackages,
  onOpenEnv,
}: {
  worker: { model?: string; modelProvider?: string; runtime?: string; image?: string; team?: string; roomID?: string };
  onOpenSettings?: () => void;
  onOpenPackages?: () => void;
  onOpenEnv?: () => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const rows: { label: string; value: string }[] = [
    { label: tr("运行时"), value: worker.runtime || "pi" },
    { label: tr("模型"), value: worker.model || "-" },
    { label: tr("Provider"), value: worker.modelProvider || "agentteams-gateway" },
    { label: tr("镜像"), value: worker.image || "-" },
    { label: tr("团队"), value: worker.team || "-" },
    { label: tr("个人房"), value: worker.roomID || "-" },
  ];
  return (
    <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
      <antd.Alert
        type="info"
        showIcon
        message={tr("Pi 运行时配置")}
        description={tr("模型/Provider 在 Worker 设置中修改；扩展包用「Worker 包（Pi）」卡；环境变量用 Env 卡。")}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 6 }}>
        {rows.map((row) => (
          <div key={row.label} style={{ display: "flex", gap: 8, fontSize: 12, minWidth: 0 }}>
            <span style={{ color: t.textSecondary, flex: "0 0 auto" }}>{row.label}</span>
            <span style={{ color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: row.label === tr("个人房") ? "monospace" : undefined }}>{row.value}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <antd.Button size="small" onClick={onOpenSettings} disabled={!onOpenSettings}>{tr("打开 Worker 设置")}</antd.Button>
        <antd.Button size="small" onClick={onOpenPackages} disabled={!onOpenPackages}>{tr("打开 Pi 包配置")}</antd.Button>
        <antd.Button size="small" onClick={onOpenEnv} disabled={!onOpenEnv}>{tr("打开环境变量")}</antd.Button>
      </div>
    </div>
  );
}
