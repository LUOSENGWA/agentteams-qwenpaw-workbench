import type { DocumentKind } from "../documentPreview";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { parse as parsePowerPoint, renderSlideToSvg } from "@web-ppt/core";
import type { Presentation } from "@web-ppt/core";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface DocumentPreviewProps {
  kind: DocumentKind;
  data: ArrayBuffer;
  onError: (message: string) => void;
}

/** PDF 用宿主同款浏览器原生 <embed>；PPT/PPTX 用纯前端 SVG 渲染。 */
export function DocumentPreview({
  kind,
  data,
  onError,
}: DocumentPreviewProps) {
  return kind === "pdf" ? (
    <PdfPreview data={data} />
  ) : (
    <PowerPointPreview data={data} onError={onError} />
  );
}

function PdfPreview({ data }: { data: ArrayBuffer }) {
  const tr = useT();
  const [url, setUrl] = React.useState("");

  React.useEffect(() => {
    const objectUrl = URL.createObjectURL(
      new Blob([data], { type: "application/pdf" }),
    );
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [data]);

  if (!url) return <DocumentLoading />;

  return (
    <div style={{ minHeight: 360 }}>
      <embed
        src={url}
        type="application/pdf"
        title={tr("PDF 预览")}
        style={{
          width: "100%",
          height: "70vh",
          minHeight: 360,
          border: 0,
          display: "block",
          borderRadius: 8,
        }}
      />
    </div>
  );
}

function PowerPointPreview({
  data,
  onError,
}: {
  data: ArrayBuffer;
  onError: (message: string) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const onErrorRef = React.useRef(onError);
  onErrorRef.current = onError;
  const [presentation, setPresentation] = React.useState<Presentation | null>(
    null,
  );
  const [page, setPage] = React.useState(0);
  const [svg, setSvg] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    let loaded: Presentation | null = null;
    setPresentation(null);
    setSvg("");
    setPage(0);
    void (async () => {
      try {
        const parsed = await parsePowerPoint(data.slice(0));
        if (cancelled) {
          parsed.dispose?.();
          return;
        }
        if (!parsed.slides.length) {
          throw new Error("演示文稿没有可预览的页面");
        }
        loaded = parsed;
        setPresentation(parsed);
      } catch (error) {
        if (!cancelled) onErrorRef.current(messageOf(error));
      }
    })();
    return () => {
      cancelled = true;
      loaded?.dispose?.();
    };
  }, [data]);

  React.useEffect(() => {
    if (!presentation) return;
    const slide = presentation.slides[page];
    if (!slide) return;
    try {
      setSvg(
        sanitizeSvg(renderSlideToSvg(presentation, slide, { textMode: "svg" })),
      );
    } catch (error) {
      onErrorRef.current(messageOf(error));
    }
  }, [page, presentation]);

  if (!presentation) {
    return <DocumentLoading />;
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 240,
          background: t.toolBg,
          borderRadius: 8,
          padding: 8,
          overflow: "auto",
        }}
      >
        {svg ? (
          <div
            role="img"
            aria-label={tr("PPT 预览")}
            style={{ width: "100%" }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <DocumentLoading />
        )}
      </div>
      <PageControls
        page={page + 1}
        total={presentation.slides.length}
        onPage={(next) =>
          setPage(
            Math.min(
              presentation.slides.length - 1,
              Math.max(0, next - 1),
            ),
          )
        }
      />
    </div>
  );
}

function DocumentLoading() {
  const tr = useT();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        minHeight: 180,
        color: "#999",
      }}
    >
      <antd.Spin size="small" /> {tr("加载预览…")}
    </div>
  );
}

function PageControls({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (next: number) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        marginTop: 10,
        color: t.textSecondary,
        fontSize: 12,
      }}
    >
      <antd.Button
        size="small"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        {tr("上一页")}
      </antd.Button>
      <span>{`${page} / ${total}`}</span>
      <antd.Button
        size="small"
        disabled={page >= total}
        onClick={() => onPage(page + 1)}
      >
        {tr("下一页")}
      </antd.Button>
    </div>
  );
}

/**
 * PowerPoint 文件内容不可信：SVG 注入前移除脚本、事件处理器、外部/嵌套
 * 文档和可导航链接，只保留静态图形/文字。预览不执行宏，也不下载外链资源。
 */
function sanitizeSvg(markup: string): string {
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new Error("SVG 输出解析失败");
  }
  const blocked = new Set([
    "script",
    "foreignobject",
    "iframe",
    "object",
    "embed",
    "link",
    "meta",
    "style",
  ]);
  for (const element of Array.from(doc.querySelectorAll("*"))) {
    const tag = element.tagName.toLowerCase();
    if (blocked.has(tag)) {
      element.remove();
      continue;
    }
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        element.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === "href" || name === "xlink:href") &&
        /^\s*(javascript|data:text\/html)/i.test(attr.value)
      ) {
        element.removeAttribute(attr.name);
      }
    }
    if (tag === "a") {
      element.removeAttribute("href");
      element.removeAttribute("xlink:href");
      element.removeAttribute("target");
      element.removeAttribute("rel");
    }
  }
  const root = doc.documentElement;
  root.setAttribute("width", "100%");
  root.removeAttribute("height");
  root.setAttribute(
    "style",
    "display:block;width:100%;height:auto;max-height:65vh;margin:0 auto;",
  );
  return new XMLSerializer().serializeToString(root);
}
