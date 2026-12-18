// PDF / PPT 预览的纯判定与数据拉取契约（Dashboard v1.4.5 对齐）。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  detectDocumentKind,
  DOCUMENT_PREVIEW_MAX_BYTES,
} from "../src/documentPreview.ts";

test("detectDocumentKind: 扩展名识别 PDF/PPT/PPTX（大小写无关）", () => {
  assert.equal(detectDocumentKind("report.pdf"), "pdf");
  assert.equal(detectDocumentKind("REPORT.PDF"), "pdf");
  assert.equal(detectDocumentKind("deck.ppt"), "ppt");
  assert.equal(detectDocumentKind("deck.PPTX"), "ppt");
  assert.equal(detectDocumentKind("archive.pdf"), "pdf");
});

test("detectDocumentKind: MIME 兜底，未知类型不误判", () => {
  assert.equal(detectDocumentKind("download", "application/pdf"), "pdf");
  assert.equal(
    detectDocumentKind(
      "download",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ),
    "ppt",
  );
  assert.equal(detectDocumentKind("download", "application/msword"), null);
  assert.equal(detectDocumentKind("notes.txt", "text/plain"), null);
  assert.equal(detectDocumentKind("photo.png", "image/png"), null);
  assert.equal(detectDocumentKind(""), null);
});

test("DOCUMENT_PREVIEW_MAX_BYTES 与 Dashboard 上限一致（50MB）", () => {
  assert.equal(DOCUMENT_PREVIEW_MAX_BYTES, 50 * 1024 * 1024);
});

test("FilePreview 契约：PDF 用宿主同款原生 embed，PPT 用前端渲染器", () => {
  const preview = readFileSync("src/components/FilePreview.tsx", "utf8");
  const doc = readFileSync("src/components/DocumentPreview.tsx", "utf8");
  const files = readFileSync("src/manage/FilesSection.tsx", "utf8");
  assert.ok(preview.includes('from "./DocumentPreview"'));
  assert.ok(preview.includes("detectDocumentKind"));
  assert.ok(preview.includes("DOCUMENT_PREVIEW_MAX_BYTES"));
  assert.ok(preview.includes("state.docKind && state.docData"));
  assert.ok(doc.includes("<embed"));
  assert.ok(doc.includes('type="application/pdf"'));
  assert.ok(doc.includes('from "@web-ppt/core"'));
  assert.ok(doc.includes("dangerouslySetInnerHTML"));
  assert.ok(doc.includes("sanitizeSvg"));
  assert.ok(files.includes('ext === "pdf"'));
  assert.ok(files.includes('ext === "ppt"'));
  assert.ok(files.includes('ext === "pptx"'));
});
