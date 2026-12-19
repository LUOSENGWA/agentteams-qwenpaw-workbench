// MCP 部署目录（Controller /api/v1/mcp-servers）：只读视图，展示服务、
// 传输、受信任与接线 Worker；注册表增删改仍留后续。
import type * as ReactNS from "react";

import {
  fetchMcpCatalog,
  httpErrorStatus,
  type McpCatalogServer,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { RefreshIcon } from "./icons";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const textOf = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export default function SkillCenterMcpCatalog(): JSX.Element | null {
  const tr = useT();
  const t = useThemeColors();
  const [servers, setServers] = React.useState<McpCatalogServer[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [unavailable, setUnavailable] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const out = await fetchMcpCatalog();
      setServers(Array.isArray(out.servers) ? out.servers : []);
      setUnavailable(false);
    } catch (e) {
      const status = httpErrorStatus(e);
      if (status === 404 || status === 403) {
        setUnavailable(true);
      } else {
        setError(tr("无法读取 MCP 部署目录"));
      }
    } finally {
      setLoading(false);
    }
  }, [tr]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (unavailable) return null;

  return (
    <antd.Card
      size="small"
      title={tr("MCP 部署目录（只读）")}
      extra={
        <antd.Button size="small" type="text" loading={loading} onClick={() => void load()}>
          <RefreshIcon size={12} /> {tr("刷新")}
        </antd.Button>
      }
      style={{ marginTop: 12 }}
    >
      <div style={{ display: "grid", gap: 8 }}>
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("Controller 部署目录：服务、传输方式与接线 Worker；注册表增删改仍不在工作台。")}
        </span>
        {error ? (
          <antd.Alert type="warning" showIcon message={error} />
        ) : servers.length === 0 && !loading ? (
          <antd.Empty description={tr("暂无 MCP 服务")} />
        ) : (
          servers.map((server) => {
            const name = textOf(server.name);
            if (!name) return null;
            const workers = Array.isArray(server.workers) ? server.workers : [];
            const source = textOf(server.source);
            const transport = textOf(server.transport);
            const url = textOf(server.url);
            return (
              <div
                key={name}
                style={{
                  border: `1px solid ${t.border}`,
                  borderRadius: 6,
                  padding: "8px 10px",
                  display: "grid",
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 600 }}>{name}</span>
                  {server.trusted ? <antd.Tag color="green">{tr("受信任")}</antd.Tag> : null}
                  {source ? <antd.Tag>{tr("来源")}: {source}</antd.Tag> : null}
                  {transport ? <antd.Tag>{transport}</antd.Tag> : null}
                </div>
                {url ? (
                  <span
                    style={{
                      fontSize: 11,
                      color: t.textSecondary,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={url}
                  >
                    {url}
                  </span>
                ) : null}
                <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, color: t.textSecondary }}>
                    {tr("接线 Worker")}:
                  </span>
                  {workers.length ? (
                    workers.map((worker) => (
                      <antd.Tag key={worker.name} style={{ marginInlineEnd: 0 }}>
                        {worker.name}
                        {worker.team ? ` · ${worker.team}` : ""}
                      </antd.Tag>
                    ))
                  ) : (
                    <span style={{ fontSize: 11, color: t.textSecondary }}>{tr("无")}</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </antd.Card>
  );
}
