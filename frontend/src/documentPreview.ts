/** 文档预览类型判定与大小守卫（纯函数，无 DOM 依赖）。 */
export type DocumentKind = "pdf" | "ppt";

/** 与 Dashboard 对齐的文档预览上限：50MB（超过只给下载）。 */
export const DOCUMENT_PREVIEW_MAX_BYTES = 50 * 1024 * 1024;

/**
 * 按扩展名和 MIME 识别可渲染文档。
 * PDF 与 PowerPoint（.ppt/.pptx）使用独立的渲染路径；未知类型返回 null。
 */
export function detectDocumentKind(
  name: string,
  mimeType?: string,
): DocumentKind | null {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
  const mime = (mimeType || "").toLowerCase();
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (
    ext === "ppt" ||
    ext === "pptx" ||
    mime.includes("powerpoint") ||
    mime.includes("presentationml.presentation")
  ) {
    return "ppt";
  }
  return null;
}
