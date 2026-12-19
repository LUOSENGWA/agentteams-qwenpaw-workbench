// 从 Controller MCP 部署目录选择服务器并预填 name/url/transport。
// 只做编辑辅助；保存仍走父组件现有路径。
import type * as ReactNS from "react";

import {
  fetchMcpCatalog,
  httpErrorStatus,
  type McpCatalogServer,
} from "../api";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export default function McpCatalogPicker({
  existing,
  onPick,
}: {
  /** 当前草稿中已有的 name（避免重复添加）。 */
  existing?: string[];
  onPick: (server: McpCatalogServer) => void;
}): JSX.Element | null {
  const tr = useT();
  const [servers, setServers] = React.useState<McpCatalogServer[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [unavailable, setUnavailable] = React.useState(false);
  const [picked, setPicked] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    let live = true;
    void fetchMcpCatalog()
      .then((out) => {
        if (!live) return;
        setServers(Array.isArray(out.servers) ? out.servers : []);
      })
      .catch((e) => {
        if (!live) return;
        const status = httpErrorStatus(e);
        if (status === 404 || status === 403) setUnavailable(true);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  if (unavailable) return null;
  const taken = new Set((existing ?? []).map((n) => n.trim()).filter(Boolean));
  const candidates = servers.filter((s) => s.name && !taken.has(s.name));
  return (
    <antd.Select
      size="small"
      showSearch
      optionFilterProp="label"
      loading={loading}
      disabled={loading || candidates.length === 0}
      placeholder={
        loading
          ? tr("加载部署目录…")
          : candidates.length === 0
            ? tr("部署目录无可选服务")
            : tr("从部署目录添加")
      }
      value={picked}
      options={candidates.map((s) => ({
        value: s.name,
        label: s.name,
      }))}
      onChange={(name: string) => {
        setPicked(name);
        const hit = candidates.find((s) => s.name === name);
        if (hit) onPick(hit);
        setPicked(undefined);
      }}
      style={{ minWidth: 190 }}
    />
  );
}
