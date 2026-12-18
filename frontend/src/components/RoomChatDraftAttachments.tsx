import type * as ReactNS from "react";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { ClipIcon, CloseIcon } from "./icons";
import { FilePreview, type PreviewFile } from "./FilePreview";
import { isImageAttachment } from "../lib/attachmentFile";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface DraftAttachment {
  id: string;
  file: File;
}

function DraftAttachmentTile({
  item,
  disabled,
  onRemove,
  onPreview,
}: {
  item: DraftAttachment;
  disabled: boolean;
  onRemove: (id: string) => void;
  onPreview: (item: DraftAttachment) => void;
}): ReactNS.ReactNode {
  const t = useThemeColors();
  const tr = useT();
  const [thumb, setThumb] = React.useState("");
  const image = isImageAttachment(item.file);

  React.useEffect(() => {
    if (!image) return;
    const url = URL.createObjectURL(item.file);
    setThumb(url);
    return () => URL.revokeObjectURL(url);
  }, [item.file, image]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        maxWidth: 240,
        padding: "4px 6px",
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        background: t.cardBg,
      }}
    >
      <button
        type="button"
        aria-label={`${tr("预览附件")}: ${item.file.name}`}
        title={tr("预览")}
        onClick={() => onPreview(item)}
        style={{
          width: 40,
          height: 40,
          flexShrink: 0,
          padding: 0,
          border: 0,
          borderRadius: 6,
          overflow: "hidden",
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: t.bubbleMine,
          color: t.textSecondary,
        }}
      >
        {image && thumb ? (
          <img
            src={thumb}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <ClipIcon size={18} />
        )}
      </button>
      <span
        title={item.file.name}
        style={{
          minWidth: 0,
          maxWidth: 140,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontSize: 12,
          color: t.textSecondary,
        }}
      >
        {item.file.name}
      </span>
      <antd.Button
        type="text"
        size="small"
        aria-label={`${tr("移除附件")}: ${item.file.name}`}
        title={tr("移除")}
        disabled={disabled}
        onClick={() => onRemove(item.id)}
        style={{ flexShrink: 0 }}
      >
        <CloseIcon size={12} />
      </antd.Button>
    </div>
  );
}

/** Attachment rail shown before send; files stay local until the user submits. */
export function RoomChatDraftAttachments({
  attachments,
  disabled = false,
  onRemove,
}: {
  attachments: DraftAttachment[];
  disabled?: boolean;
  onRemove: (id: string) => void;
}): ReactNS.ReactNode {
  const tr = useT();
  const [preview, setPreview] = React.useState<DraftAttachment | null>(null);
  const previewFile = React.useMemo<PreviewFile | null>(
    () =>
      preview
        ? {
            name: preview.file.name,
            url: "",
            mimeType: preview.file.type,
            size: preview.file.size,
            needsFetch: true,
            localFile: preview.file,
          }
        : null,
    [preview],
  );
  if (!attachments.length) return null;
  return (
    <div
      role="group"
      aria-label={tr("待发送附件")}
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 6,
        padding: "6px 6px 0",
      }}
    >
      {attachments.map((item) => (
        <DraftAttachmentTile
          key={item.id}
          item={item}
          disabled={disabled}
          onRemove={onRemove}
          onPreview={setPreview}
        />
      ))}
      <FilePreview file={previewFile} onClose={() => setPreview(null)} />
    </div>
  );
}
