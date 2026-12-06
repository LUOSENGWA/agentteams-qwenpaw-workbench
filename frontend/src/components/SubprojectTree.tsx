/**
 * SubprojectTree.tsx — 项目子项目树（work.project_nodes 读写）。
 *
 * 数据面：controller 代理 GET/POST/DELETE /api/v1/projects/{id}/nodes；
 * 404 = 端点未部署 → 诚实空态；有子节点的父节点删除由后端拒绝，UI 展示错误。
 */
import type * as ReactNS from "react";

import {
  createProjectNode,
  deleteProjectNode,
  fetchProjectNodes,
  type ProjectNodeInfo,
} from "../api/domains/workflow";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

type TreeState =
  | { status: "pending" }
  | { status: "absent" }
  | { status: "ok"; nodes: ProjectNodeInfo[] }
  | { status: "error"; message: string };

export default function SubprojectTree({ projectId }: { projectId: string }) {
  const t = useThemeColors();
  const tr = useT();
  const [state, setState] = React.useState<TreeState>({ status: "pending" });
  const [tick, setTick] = React.useState(0);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);
  const [createParent, setCreateParent] = React.useState<string | null>(null);

  React.useEffect(() => {
    let dead = false;
    setState({ status: "pending" });
    void fetchProjectNodes(projectId)
      .then((nodes) => {
        if (dead) return;
        setState(nodes === null ? { status: "absent" } : { status: "ok", nodes });
      })
      .catch((e: unknown) => {
        if (dead) return;
        setState({
          status: "error",
          message: String((e as Error)?.message || e),
        });
      });
    return () => {
      dead = true;
    };
  }, [projectId, tick]);

  const reload = React.useCallback(() => setTick((n) => n + 1), []);

  const onCreate = React.useCallback(async () => {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await createProjectNode(projectId, {
        name,
        node_kind: createParent ? "phase" : "subproject",
        ...(createParent ? { parent_node_id: createParent } : {}),
      });
      antd.message.success(tr("子项目已创建"));
      setCreateOpen(false);
      setNewName("");
      setCreateParent(null);
      reload();
    } catch (e) {
      antd.message.error(String((e as Error)?.message || e));
    } finally {
      setBusy(false);
    }
  }, [newName, projectId, reload, tr, createParent]);

  const doDelete = React.useCallback(
    async (nodeId: string) => {
      try {
        const hasChildren = (state.status === "ok" ? state.nodes : []).some(
          (x) => x.parent_node_id === nodeId,
        );
        await deleteProjectNode(projectId, nodeId, hasChildren);
        antd.message.success(tr("子项目已删除"));
        setPendingDelete(null);
        reload();
      } catch (e) {
        antd.message.error(String((e as Error)?.message || e));
      }
    },
    [projectId, reload, tr, state],
  );

  const nodes = state.status === "ok" ? state.nodes : [];
  return (
    <div
      style={{
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        padding: "6px 8px",
        marginBottom: 8,
        background: t.cardBg,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <span style={{ fontSize: 11.5, fontWeight: 600 }}>{tr("子项目")}</span>
        {state.status === "ok" ? (
          <span style={{ fontSize: 10.5, color: t.textSecondary }}>
            {tr("{n} 个", { n: nodes.length })}
          </span>
        ) : null}
        <antd.Button
          size="small"
          type="link"
          style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
          onClick={() => {
            setCreateParent(null);
            setCreateOpen(true);
          }}
          disabled={state.status === "absent"}
        >
          {tr("新建子项目")}
        </antd.Button>
        <span
          style={{
            marginLeft: "auto",
            fontSize: 10,
            color: t.textSecondary,
          }}
        >
          {state.status === "pending"
            ? tr("读取中…")
            : state.status === "absent"
              ? tr("端点未部署")
              : state.status === "error"
                ? tr("读取失败")
                : ""}
        </span>
      </div>
      {state.status === "ok" && nodes.length === 0 ? (
        <div style={{ fontSize: 11, color: t.textSecondary, padding: "4px 0 2px" }}>
          {tr("暂无子项目——项目树 API 创建后显示")}
        </div>
      ) : null}
      {state.status === "error" ? (
        <div style={{ fontSize: 10.5, color: t.textSecondary, padding: "4px 0 2px" }}>
          {state.message}
        </div>
      ) : null}
      {nodes.length > 0 ? (
        <div style={{ maxHeight: 140, overflowY: "auto", marginTop: 4 }}>
          {nodes.map((n) => {
            const depth = Math.max(0, (n.path || "").split("/").length - 1);
            const hasChildren = nodes.some((x) => x.parent_node_id === n.node_id);
            return (
              <div
                key={n.node_id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 0",
                  paddingLeft: depth * 12,
                  minWidth: 0,
                  fontSize: 11.5,
                }}
                title={n.node_id}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    background: depth === 0 ? t.textSecondary : t.border,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {n.name}
                </span>
                <antd.Tag
                  style={{
                    marginRight: 0,
                    fontSize: 10,
                    lineHeight: "16px",
                    flexShrink: 0,
                  }}
                >
                  {n.node_kind}
                </antd.Tag>
                <antd.Button
                  size="small"
                  type="text"
                  style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
                  onClick={() => {
                    setCreateParent(n.node_id);
                    setCreateOpen(true);
                  }}
                >
                  {tr("添加子节点")}
                </antd.Button>
                {pendingDelete === n.node_id ? (
                  <span style={{ display: "flex", gap: 2, flexShrink: 0 }}>
                    <antd.Button
                      size="small"
                      type="text"
                      danger
                      style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
                      onClick={() => void doDelete(n.node_id)}
                    >
                      {hasChildren ? tr("含子节点删除") : tr("确定删除？")}
                    </antd.Button>
                    <antd.Button
                      size="small"
                      type="text"
                      style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
                      onClick={() => setPendingDelete(null)}
                    >
                      {tr("取消")}
                    </antd.Button>
                  </span>
                ) : (
                  <antd.Button
                    size="small"
                    type="text"
                    danger
                    style={{ padding: "0 4px", height: 20, fontSize: 10.5 }}
                    onClick={() => setPendingDelete(n.node_id)}
                  >
                    {tr("删除")}
                  </antd.Button>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
      <antd.Modal
        title={createParent ? tr("新建子节点") : tr("新建子项目")}
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          setCreateParent(null);
        }}
        onOk={() => void onCreate()}
        confirmLoading={busy}
        okText={tr("创建子项目")}
        cancelText={tr("取消")}
        destroyOnClose
      >
        <antd.Input
          value={newName}
          onChange={(e: { target: { value: string } }) => setNewName(e.target.value)}
          placeholder={tr("子项目名称")}
          onPressEnter={() => void onCreate()}
          maxLength={255}
          autoFocus
        />
      </antd.Modal>
    </div>
  );
}