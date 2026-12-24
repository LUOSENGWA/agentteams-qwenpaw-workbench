// Worker 头像选择（Dashboard PR #275 对齐 + 共享存储 A→B）：30 个 Agent 预设
// 与上传共用 Controller 的 /workers/{name}/avatar 共享接口；保存后 Controller
// 会尽力同步 Worker 的 Matrix profile。仅 L1 入口显示本组件（后端同样校验）。
import type * as ReactNS from "react";

import { putWorkerAvatar, type WorkerAvatarSaveResult } from "../api";
import { deleteWorkerAvatar, fetchWorkerAvatarBlob } from "../api/domains/workerAvatar";
import { deleteManagerAvatar, fetchManagerAvatarBlob, putManagerAvatar, type ManagerAvatarSaveResult } from "../api/domains/managerAvatar";
import { deleteTeamAvatar, fetchTeamAvatarBlob, putTeamAvatar, type TeamAvatarSaveResult } from "../api/domains/teamAvatar";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  AGENT_AVATAR_PRESETS,
  AGENT_AVATAR_SERIES,
  agentAvatarPresetsForSeries,
} from "../lib/agentAvatarPresets";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export default function WorkerAvatarEditor({
  workerName = "",
  teamName,
  managerName,
  displayName,
  onClose,
  onSaved,
}: {
  workerName?: string;
  /** When set, the editor targets the Team avatar instead of a Worker avatar. */
  teamName?: string;
  /** When set, the editor targets the Manager avatar instead. */
  managerName?: string;
  displayName?: string;
  onClose: () => void;
  onSaved?: (result?: WorkerAvatarSaveResult | TeamAvatarSaveResult | ManagerAvatarSaveResult) => void;
}) {
  const t = useThemeColors();
  const isTeam = !!teamName;
  const isManager = !!managerName;
  const targetName = teamName || managerName || workerName;
  const tr = useT();
  const [series, setSeries] = React.useState<string>(
    AGENT_AVATAR_SERIES[0]?.id || "animal",
  );
  const [preset, setPreset] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [retryAction, setRetryAction] = React.useState<null | "save" | "remove">(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const choices = agentAvatarPresetsForSeries(series);
  const selected = AGENT_AVATAR_PRESETS.find((item) => item.id === preset);
  const [preview, setPreview] = React.useState("");
  // The avatar currently stored for the target, shown until the user picks
  // a preset or a file (a letter is shown when none is set).
  const [currentPreview, setCurrentPreview] = React.useState("");

  React.useEffect(() => {
    let alive = true;
    let url = "";
    (isTeam
        ? fetchTeamAvatarBlob(targetName)
        : isManager
          ? fetchManagerAvatarBlob(targetName)
          : fetchWorkerAvatarBlob(targetName))
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setCurrentPreview(url);
      })
      .catch(() => {
        /* Unset or out of scope: keep the letter fallback. */
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isTeam, targetName]);

  React.useEffect(() => {
    if (!file) {
      setPreview(selected?.src || currentPreview || "");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, selected?.src, currentPreview]);

  const clearMessages = () => {
    setError("");
    setRetryAction(null);
  };

  const choosePreset = (id: string) => {
    setPreset(id);
    setFile(null);
    clearMessages();
  };

  const chooseFile = (next: File | null) => {
    if (!next) {
      setFile(null);
      return;
    }
    if (!AVATAR_TYPES.includes(next.type)) {
      setError(tr("仅支持 PNG/JPEG/WebP/GIF 图片"));
      return;
    }
    if (next.size > MAX_AVATAR_BYTES) {
      setError(tr("头像图片不超过 2MB"));
      return;
    }
    setFile(next);
    setPreset(null);
    clearMessages();
  };

  const remove = async () => {
    if (saving || removing) return;
    setRemoving(true);
    clearMessages();
    try {
      if (isTeam) {
        const teamResult = await deleteTeamAvatar(targetName);
        if (teamResult?.matrixSynced === false) {
          // The shared avatar is gone but other clients may still show the old
          // team room avatar; keep the dialog open and offer a retry.
          onSaved?.();
          setError(tr("头像已重置，但尚未同步到其他设备"));
          setRetryAction("remove");
          return;
        }
      } else if (isManager) {
        await deleteManagerAvatar(targetName);
      } else {
        await deleteWorkerAvatar(targetName);
      }
      antd.message.success(tr("已恢复默认头像"));
      onSaved?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("头像删除失败"));
    } finally {
      setRemoving(false);
    }
  };

  const save = async () => {
    if ((!file && !selected) || saving) {
      setError(tr("请选择头像图片"));
      return;
    }
    setSaving(true);
    clearMessages();
    try {
      let image: Blob | null = file;
      if (!image && selected) {
        const response = await fetch(selected.src);
        image = await response.blob();
      }
      if (!image) throw new Error(tr("请选择头像图片"));
      const result = isTeam
        ? await putTeamAvatar(targetName, image)
        : isManager
          ? await putManagerAvatar(targetName, image)
          : await putWorkerAvatar(targetName, image);
      onSaved?.(result);
      // Team avatars mirror to the team main room, Worker avatars to the Matrix
      // profile; Manager avatars live in shared storage only. A sync failure
      // keeps the stored avatar and leaves the dialog open so saving again retries.
      if (isTeam) {
        const teamResult = result as TeamAvatarSaveResult;
        if (teamResult.matrixSynced === false) {
          setError(tr("头像已保存，但尚未同步到其他设备"));
          setRetryAction("save");
          return;
        }
      } else if (!isManager) {
        const workerResult = result as WorkerAvatarSaveResult;
        if (workerResult.matrixSynced === false) {
          setError(
            tr("头像已保存，Matrix 同步失败：{err}", {
              err: workerResult.matrixError || tr("未知错误"),
            }),
          );
          setRetryAction("save");
          return;
        }
      }
      antd.message.success(tr("头像已更新"));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("头像上传失败"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <antd.Modal
      open
      title={tr("更换头像")}
      onCancel={() => {
        if (!saving) onClose();
      }}
      width={620}
      footer={[
        <antd.Button
          key="remove"
          danger
          loading={removing}
          disabled={saving}
          onClick={() => void remove()}
        >
          {tr("恢复默认")}
        </antd.Button>,
        <antd.Button
          key="cancel"
          disabled={saving}
          onClick={() => {
            if (!saving) onClose();
          }}
        >
          {tr("取消")}
        </antd.Button>,
        <antd.Button
          key="save"
          type="primary"
          loading={saving}
          disabled={!file && !selected}
          onClick={() => void save()}
        >
          {tr("保存")}
        </antd.Button>,
      ]}
    >
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.6 }}>
          {displayName || targetName} ·{" "}
          {tr(
            isTeam
              ? "选择预设或上传图片；保存后写入共享存储并同步到团队主房间。"
              : isManager
                ? "选择预设或上传图片；保存后写入共享存储。"
                : "选择预设或上传图片；保存后写入共享存储，并通过 Matrix profile 同步给其他客户端。",
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 12,
              overflow: "hidden",
              background: t.bubbleMine,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              fontSize: 20,
              color: t.textSecondary,
            }}
          >
            {preview ? (
              <img
                src={preview}
                alt={tr("头像预览")}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              (displayName || targetName || "?").slice(0, 1).toUpperCase()
            )}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <antd.Button
              size="small"
              onClick={() => inputRef.current?.click()}
            >
              {tr("选择图片")}
            </antd.Button>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              aria-label={tr("选择头像图片")}
              style={{ display: "none" }}
              onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) => {
                chooseFile(e.target.files?.[0] || null);
                e.target.value = "";
              }}
            />
            <span style={{ fontSize: 11, color: t.textSecondary }}>
              {file ? file.name : tr("未选择文件")}
            </span>
          </div>
        </div>
        <div
          role="group"
          aria-label={tr("头像系列")}
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            padding: 3,
            borderRadius: 8,
            background: t.bubbleMine,
          }}
        >
          {AGENT_AVATAR_SERIES.map((item) => (
            <antd.Button
              key={item.id}
              size="small"
              type={series === item.id ? "primary" : "text"}
              aria-pressed={series === item.id}
              onClick={() => {
                setSeries(item.id);
                setPreset(null);
                setFile(null);
                clearMessages();
              }}
            >
              {tr(item.label)}
            </antd.Button>
          ))}
        </div>
        <div
          role="group"
          aria-label={tr("预设头像")}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))",
            gap: 8,
            maxHeight: 320,
            overflowY: "auto",
          }}
        >
          {choices.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={preset === item.id}
              title={item.label}
              onClick={() => choosePreset(item.id)}
              style={{
                padding: 0,
                border:
                  preset === item.id
                    ? "2px solid var(--app-accent, #FF7F16)"
                    : `1px solid ${t.border}`,
                borderRadius: 10,
                overflow: "hidden",
                background: t.bubbleMine,
                cursor: "pointer",
                aspectRatio: "1 / 1",
              }}
            >
              <img
                src={item.src}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </button>
          ))}
        </div>
        {error ? (
          <div
            role="alert"
            style={{
              fontSize: 12,
              color: t.mode === "dark" ? "#ff7875" : "#cf1322",
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 4,
            }}
          >
            <span>{error}</span>
            {retryAction ? (
              <antd.Button
                size="small"
                type="link"
                style={{ padding: 0, height: "auto", fontSize: 12 }}
                onClick={() => {
                  if (retryAction === "save") void save();
                  else void remove();
                }}
              >
                {tr("重试同步")}
              </antd.Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </antd.Modal>
  );
}
