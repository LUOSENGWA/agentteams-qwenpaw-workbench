// 当前账号头像（对齐 Dashboard #400 个人头像）：上传经 Media → 写 Matrix
// profile.avatar_url。Dashboard 的本地头像仓库不改；写 Matrix 头像后 Matrix
// 客户端/成员列表可见（工作台自己的头像展示读 Matrix profile）。
import type * as ReactNS from "react";

import {
  fetchMatrixProfile,
  setMatrixAvatar,
  uploadMedia,
  type MatrixProfile,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { MxcAvatar } from "../MxcAvatar";
import {
  MATRIX_PROFILE_EVENT,
  notifyMatrixProfileChanged,
} from "../lib/matrixProfileEvents";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

// 模块级缓存 + in-flight 去重：头部与设置页各挂一个 hook 也只会发一次
// /matrix/profile/me；切账号/登录/头像变更由 MATRIX_PROFILE_EVENT 统一刷新。
let profileCache: MatrixProfile | null = null;
let profileLoaded = false;
let profileInflight: Promise<MatrixProfile> | null = null;

function loadMatrixProfile(force = false): Promise<MatrixProfile> {
  if (!force && profileLoaded && profileCache) {
    return Promise.resolve(profileCache);
  }
  if (profileInflight) return profileInflight;
  profileInflight = fetchMatrixProfile()
    .then((p) => {
      profileCache = p;
      profileLoaded = true;
      return p;
    })
    .finally(() => {
      profileInflight = null;
    });
  return profileInflight;
}

/** 当前账号资料 hook（缓存 + 头像/账号变更事件刷新）。未登录/失败 → null。 */
export function useMatrixProfile(): { profile: MatrixProfile | null } {
  const [profile, setProfile] = React.useState<MatrixProfile | null>(profileCache);
  React.useEffect(() => {
    let live = true;
    const apply = (p: MatrixProfile | null) => {
      if (live) setProfile(p);
    };
    const onEvent = () => {
      loadMatrixProfile(true).then(apply).catch(() => apply(null));
    };
    loadMatrixProfile()
      .then(apply)
      .catch(() => apply(null));
    window.addEventListener(MATRIX_PROFILE_EVENT, onEvent);
    return () => {
      live = false;
      window.removeEventListener(MATRIX_PROFILE_EVENT, onEvent);
    };
  }, []);
  return { profile };
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export default function ProfileAvatarEditor() {
  const t = useThemeColors();
  const tr = useT();
  const { profile } = useMatrixProfile();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const fallback = (
    profile?.display_name ||
    profile?.user_id ||
    ""
  ).replace(/^@/, "").slice(0, 1).toUpperCase();

  const choose = (f: File | null) => {
    setError("");
    if (!f) {
      setFile(null);
      return;
    }
    if (!AVATAR_TYPES.includes(f.type)) {
      setError(tr("仅支持 PNG/JPEG/WebP/GIF 图片"));
      return;
    }
    if (f.size > MAX_AVATAR_BYTES) {
      setError(tr("头像图片不超过 2MB"));
      return;
    }
    setFile(f);
  };

  const save = async () => {
    if (!file) {
      setError(tr("请选择头像图片"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const contentUri = await uploadMedia(file, { purpose: "avatar" });
      if (!contentUri) throw new Error(tr("头像上传失败"));
      await setMatrixAvatar(contentUri);
      antd.message.success(tr("头像已更新"));
      setOpen(false);
      setFile(null);
      // 事件通知头部与设置页的共享缓存刷新（事件处理内已合并 in-flight）。
      notifyMatrixProfileChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("头像上传失败"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <MxcAvatar
          url={profile?.avatar_url || ""}
          size={28}
          style={{ backgroundColor: "var(--app-accent, #FF7F16)" }}
        >
          {fallback || "?"}
        </MxcAvatar>
        <antd.Button size="small" onClick={() => setOpen(true)}>
          {tr("更换头像")}
        </antd.Button>
      </span>
      <antd.Modal
        open={open}
        title={tr("更换头像")}
        onCancel={() => {
          if (!saving) setOpen(false);
        }}
        footer={[
          <antd.Button
            key="cancel"
            disabled={saving}
            onClick={() => setOpen(false)}
          >
            {tr("取消")}
          </antd.Button>,
          <antd.Button
            key="save"
            type="primary"
            loading={saving}
            onClick={() => void save()}
          >
            {tr("保存")}
          </antd.Button>,
        ]}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.6 }}>
            {tr("上传一张图片作为当前账号的 Matrix 头像（≤2MB；PNG/JPEG/WebP/GIF）；保存后同步到 Matrix profile，成员列表和其它 Matrix 客户端都会看到。")}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <MxcAvatar
              url={preview || profile?.avatar_url || ""}
              size={64}
              style={{ backgroundColor: "var(--app-accent, #FF7F16)" }}
            >
              {fallback || "?"}
            </MxcAvatar>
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
                  choose(e.target.files?.[0] || null);
                  e.target.value = "";
                }}
              />
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {file ? file.name : tr("未选择文件")}
              </span>
            </div>
          </div>
          {error ? (
            <div style={{ fontSize: 12, color: t.mode === "dark" ? "#ff7875" : "#cf1322" }}>
              {error}
            </div>
          ) : null}
        </div>
      </antd.Modal>
    </>
  );
}
