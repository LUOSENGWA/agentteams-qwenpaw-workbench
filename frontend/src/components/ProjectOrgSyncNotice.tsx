import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  discardLocalProjectOrgChanges,
  retryProjectOrgSync,
  useProjectOrgSync,
} from "../lib/projectOrgStore";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export function ProjectOrgSyncNotice() {
  const tr = useT();
  const t = useThemeColors();
  const sync = useProjectOrgSync();
  const [busy, setBusy] = React.useState<"" | "retry" | "reload">("");
  let text = "";
  let warn = false;
  let canRetry = false;
  let canReload = false;
  if (sync.phase === "loading" || sync.phase === "saving") {
    text = tr("项目分组同步中…");
  } else if (sync.phase === "conflict") {
    text = tr("项目分组在别处已更新，本地修改尚未同步");
    warn = true;
    canRetry = true;
    canReload = true;
  } else if (sync.phase === "unsupported") {
    text = tr("项目分组仅保存在本机（服务端未同步）");
    warn = true;
    canRetry = true;
  } else if (sync.phase === "permission") {
    text = tr("项目分组未同步：没有保存权限");
    warn = true;
    canRetry = true;
  } else if (sync.phase === "offline") {
    text = tr("项目分组未同步：网络不可用");
    warn = true;
    canRetry = true;
  } else if (sync.phase === "error") {
    text = tr("项目分组同步失败");
    warn = true;
    canRetry = true;
  } else if (sync.phase === "synced" && sync.hasLocalChanges) {
    text = tr("本地修改尚未同步");
    warn = true;
    canRetry = true;
  }
  if (!text) return null;
  const run = (kind: "retry" | "reload") => {
    if (busy) return;
    setBusy(kind);
    const action =
      kind === "retry"
        ? retryProjectOrgSync()
        : discardLocalProjectOrgChanges();
    void action.finally(() => setBusy(""));
  };
  return (
    <div
      data-testid="project-org-sync-notice"
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        flexWrap: "wrap",
        margin: "4px 6px 2px",
        padding: "4px 6px",
        borderRadius: 6,
        border: `1px solid ${t.border}`,
        background: t.toolBg,
        color: warn ? t.fail : t.textSecondary,
        fontSize: 11.5,
      }}
    >
      <span style={{ flex: "1 1 120px", minWidth: 0 }}>{text}</span>
      {canRetry ? (
        <antd.Button
          size="small"
          type="link"
          style={{ padding: 0, height: "auto" }}
          loading={busy === "retry"}
          onClick={() => run("retry")}
        >
          {tr("重试同步")}
        </antd.Button>
      ) : null}
      {canReload ? (
        <antd.Button
          size="small"
          type="link"
          style={{ padding: 0, height: "auto" }}
          loading={busy === "reload"}
          onClick={() => run("reload")}
        >
          {tr("载入服务端版本")}
        </antd.Button>
      ) : null}
    </div>
  );
}
