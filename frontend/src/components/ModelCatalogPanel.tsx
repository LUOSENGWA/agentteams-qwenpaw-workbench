// 平台模型目录只读面板（ATHP-MODEL A2）：从 controller /api/v1/model-catalog 读取
// 运行时无关模板库与 (provider, model) 条目，展示能力元数据与 provenance。
// 只读：不写模板、不写条目；无端点（旧 Controller）时显式降级。

import type * as ReactNS from "react";
import {
  fetchModelCatalog,
  httpErrorStatus,
  type ModelCatalogEntry,
  type ModelCatalogResponse,
  type ModelCatalogTemplate,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const DETAIL_PRE: ReactNS.CSSProperties = {
  margin: 0,
  fontSize: 11,
  lineHeight: 1.5,
  maxHeight: 320,
  overflow: "auto",
  whiteSpace: "pre-wrap",
  wordBreak: "break-all",
  fontFamily: "monospace",
};

const fmtNum = (n?: number | null): string =>
  typeof n === "number" && Number.isFinite(n) ? n.toLocaleString() : "—";

const fmtBool = (v?: boolean | null): string => (v ? "✓" : "—");

const fmtInput = (v?: string[]): string =>
  Array.isArray(v) && v.length > 0 ? v.join(", ") : "—";

const fmtCost = (c?: { billing?: string } | null): string =>
  c && typeof c.billing === "string" && c.billing ? c.billing : "—";

function matchesQuery(parts: unknown[], q: string): boolean {
  if (!q) return true;
  return parts.some((p) => String(p ?? "").toLowerCase().includes(q));
}

export default function ModelCatalogPanel(): JSX.Element {
  const tr = useT();
  const t = useThemeColors();
  const [data, setData] = React.useState<ModelCatalogResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchModelCatalog());
    } catch (e) {
      const status = httpErrorStatus(e);
      if (status === 404) setError(tr("模型目录端点未部署"));
      else if (status === 403) setError(tr("当前身份无权读取模型目录"));
      else setError(tr("模型目录加载失败"));
    } finally {
      setLoading(false);
    }
  }, [tr]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const templates = data?.templates ?? [];
  const entries = data?.entries ?? [];
  const q = query.trim().toLowerCase();
  const filteredTemplates = React.useMemo(
    () =>
      templates.filter((r) =>
        matchesQuery(
          [r.id, r.name, r.providerFamily, r.modelFamily, ...(r.aliases ?? [])],
          q,
        ),
      ),
    [templates, q],
  );
  const filteredEntries = React.useMemo(
    () =>
      entries.filter((r) =>
        matchesQuery([r.provider, r.model, r.templateId, r.wire], q),
      ),
    [entries, q],
  );

  const templateColumns = [
    {
      title: tr("模型"),
      key: "model",
      render: (_: unknown, r: ModelCatalogTemplate) => (
        <div>
          <div>{r.name || r.id}</div>
          <div style={{ fontSize: 11, color: t.textSecondary }}>{r.id}</div>
        </div>
      ),
    },
    {
      title: tr("提供方"),
      key: "provider",
      render: (_: unknown, r: ModelCatalogTemplate) => r.providerFamily || "—",
    },
    {
      title: tr("上下文窗口"),
      key: "ctx",
      render: (_: unknown, r: ModelCatalogTemplate) => fmtNum(r.contextWindow),
    },
    {
      title: tr("最大输出"),
      key: "max",
      render: (_: unknown, r: ModelCatalogTemplate) => fmtNum(r.maxTokens),
    },
    {
      title: tr("输入"),
      key: "input",
      render: (_: unknown, r: ModelCatalogTemplate) => fmtInput(r.input),
    },
    {
      title: tr("工具调用"),
      key: "tools",
      render: (_: unknown, r: ModelCatalogTemplate) => fmtBool(r.toolCalling),
    },
    {
      title: tr("推理"),
      key: "reasoning",
      render: (_: unknown, r: ModelCatalogTemplate) =>
        fmtBool(Boolean(r.reasoning?.supported)),
    },
    {
      title: tr("计费"),
      key: "cost",
      render: (_: unknown, r: ModelCatalogTemplate) => fmtCost(r.cost),
    },
    {
      title: tr("过期"),
      key: "stale",
      render: (_: unknown, r: ModelCatalogTemplate) =>
        r.stale ? <antd.Tag color="orange">{tr("过期")}</antd.Tag> : "—",
    },
  ];

  const entryColumns = [
    {
      title: tr("提供方"),
      key: "provider",
      render: (_: unknown, r: ModelCatalogEntry) => r.provider || "—",
    },
    {
      title: tr("模型"),
      key: "model",
      render: (_: unknown, r: ModelCatalogEntry) => r.model || "—",
    },
    {
      title: tr("模板"),
      key: "template",
      render: (_: unknown, r: ModelCatalogEntry) => r.templateId || "—",
    },
    {
      title: tr("上下文窗口"),
      key: "ctx",
      render: (_: unknown, r: ModelCatalogEntry) => fmtNum(r.contextWindow),
    },
    {
      title: tr("最大输出"),
      key: "max",
      render: (_: unknown, r: ModelCatalogEntry) => fmtNum(r.maxTokens),
    },
    {
      title: tr("工具调用"),
      key: "tools",
      render: (_: unknown, r: ModelCatalogEntry) => fmtBool(r.toolCalling),
    },
    {
      title: tr("推理"),
      key: "reasoning",
      render: (_: unknown, r: ModelCatalogEntry) =>
        fmtBool(Boolean(r.reasoning?.supported)),
    },
    {
      title: tr("计费"),
      key: "cost",
      render: (_: unknown, r: ModelCatalogEntry) => fmtCost(r.cost),
    },
  ];

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
        }}
      >
        <antd.Tag color="blue">
          {tr("版本")} {data?.version || data?.catalog?.catalogVersion || "—"}
        </antd.Tag>
        <antd.Tag>
          {tr("模板数")} {templates.length}
        </antd.Tag>
        <antd.Tag>{tr("只读")}</antd.Tag>
        <antd.Input
          size="small"
          allowClear
          value={query}
          onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
            setQuery(e.target.value)
          }
          placeholder={tr("搜索模型 / 模板 ID / 提供方")}
          style={{ width: 300 }}
        />
        <antd.Button size="small" loading={loading} onClick={() => void load()}>
          {tr("刷新")}
        </antd.Button>
      </div>

      {loading && !data ? (
        <div style={{ padding: 30 }}>
          <antd.Spin />
        </div>
      ) : error ? (
        <antd.Alert
          type="warning"
          showIcon
          message={error}
          action={
            <antd.Button size="small" onClick={() => void load()}>
              {tr("刷新")}
            </antd.Button>
          }
        />
      ) : (
        <>
          <antd.Typography.Text strong>
            {tr("模型模板（{n}）", { n: filteredTemplates.length })}
          </antd.Typography.Text>
          <antd.Table
            size="small"
            rowKey="id"
            columns={templateColumns}
            dataSource={filteredTemplates}
            pagination={
              filteredTemplates.length > 10
                ? { pageSize: 10, showSizeChanger: false }
                : false
            }
            scroll={{ x: 1000 }}
            locale={{ emptyText: tr("没有匹配的模型模板") }}
            expandable={{
              expandedRowRender: (r: ModelCatalogTemplate) => (
                <pre style={DETAIL_PRE}>
                  {JSON.stringify(
                    {
                      provenance: r.provenance,
                      source: r.source,
                      unknownFields: r.unknownFields,
                    },
                    null,
                    2,
                  )}
                </pre>
              ),
            }}
          />
          {filteredEntries.length > 0 ? (
            <>
              <antd.Typography.Text strong>
                {tr("模型条目（{n}）", { n: filteredEntries.length })}
              </antd.Typography.Text>
              <antd.Table
                size="small"
                rowKey={(r: ModelCatalogEntry) =>
                  `${r.provider || ""}/${r.model || ""}`
                }
                columns={entryColumns}
                dataSource={filteredEntries}
                pagination={false}
                scroll={{ x: 900 }}
                expandable={{
                  expandedRowRender: (r: ModelCatalogEntry) => (
                    <pre style={DETAIL_PRE}>
                      {JSON.stringify(
                        {
                          provenance: r.provenance,
                          source: r.source,
                          sampling: r.sampling,
                          compat: r.compat,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  ),
                }}
              />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
