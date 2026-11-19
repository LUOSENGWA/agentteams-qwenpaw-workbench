import esbuild from "esbuild";
import path from "node:path";
const dir = process.argv[2] || ".";
const PAGES = ["nmh", "wiz", "manage", "kb"];
for (const p of PAGES) {
  try {
    await esbuild.build({
      entryPoints: [path.join(dir, "harness", "entry-" + p + ".tsx")],
      bundle: true,
      outfile: path.join(dir, "harness", "bundle-" + p + ".js"),
      format: "iife",
      platform: "browser",
      jsx: "transform",
      target: "es2020",
      logLevel: "warning",
    });
    console.log(p + " OK");
  } catch (e) {
    console.error(p + " FAIL: " + e.message);
    process.exit(1);
  }
}

