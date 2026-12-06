import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** Project group management, mirroring QwenPaw conversation-group controls. */
export default function ProjectGroupManager({
  open,
  groups,
  onClose,
  onRename,
  onMove,
  onDelete,
  onTogglePin,
}: {
  open: boolean;
  groups: { id: string; name: string; pinned?: boolean }[];
  onClose: () => void;
  onRename: (id: string, name: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
}) {
  const t = useThemeColors();
  const tr = useT();
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const commit = () => {
    if (editing && draft.trim()) onRename(editing, draft);
    setEditing(null);
  };
  return (
    <antd.Modal open={open} onCancel={onClose} footer={null} title={tr("分组管理")} width={420}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {groups.length === 0 ? (
          <span style={{ color: t.textSecondary, fontSize: 12 }}>{tr("暂无分组")}</span>
        ) : (
          groups.map((group, index) => (
            <div key={group.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {editing === group.id ? (
                <antd.Input
                  size="small"
                  autoFocus
                  value={draft}
                  onChange={(e: { target: { value: string } }) => setDraft(e.target.value)}
                  onPressEnter={commit}
                  onBlur={commit}
                />
              ) : (
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{group.name}</span>
              )}
              <antd.Button size="small" onClick={() => onTogglePin(group.id)}>{group.pinned ? tr("取消置顶") : tr("置顶")}</antd.Button>
              <antd.Button size="small" disabled={index === 0} onClick={() => onMove(group.id, -1)}>{tr("上移")}</antd.Button>
              <antd.Button size="small" disabled={index === groups.length - 1} onClick={() => onMove(group.id, 1)}>{tr("下移")}</antd.Button>
              <antd.Button size="small" onClick={() => { setEditing(group.id); setDraft(group.name); }}>{tr("重命名")}</antd.Button>
              <antd.Button size="small" danger onClick={() => onDelete(group.id)}>{tr("删除")}</antd.Button>
            </div>
          ))
        )}
      </div>
    </antd.Modal>
  );
}
