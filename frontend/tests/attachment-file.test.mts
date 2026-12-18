import assert from "node:assert/strict";
import { test } from "node:test";

import { isImageAttachment } from "../src/lib/attachmentFile.ts";

test("isImageAttachment matches MIME or image filename fallback", () => {
  assert.equal(isImageAttachment(new File(["x"], "photo.png", { type: "" })), true);
  assert.equal(isImageAttachment(new File(["x"], "clip.jpg", { type: "application/octet-stream" })), true);
  assert.equal(isImageAttachment(new File(["x"], "vector.svg", { type: "" })), true);
  assert.equal(isImageAttachment(new File(["x"], "diagram.webp", { type: "image/webp" })), true);
  assert.equal(isImageAttachment(new File(["x"], "notes.txt", { type: "text/plain" })), false);
  assert.equal(isImageAttachment(new File(["x"], "archive.bin", { type: "" })), false);
});
