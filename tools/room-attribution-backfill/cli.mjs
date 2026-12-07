#!/usr/bin/env node
/**
 * 房间归属回填 CLI（旧版本升级迁移；默认 dry-run）。
 *
 * 用法：
 *   # 1) 只读演练（默认，零写请求）
 *   node tools/room-attribution-backfill/cli.mjs \
 *     --controller http://127.0.0.1:18080 --token "$AGENTTEAMS_CONTROLLER_TOKEN"
 *
 *   # 2) 离线证据演练（CI/评审：evidence JSON 可提交为 fixture）
 *   node tools/room-attribution-backfill/cli.mjs --evidence plan-evidence.json
 *
 *   # 3) 显式落库（幂等；只 PUT 新绑定，绝不 unbind/覆盖）
 *   node tools/room-attribution-backfill/cli.mjs \
 *     --controller http://127.0.0.1:18080 --token "$TOKEN" --apply
 *
 * 退出码：0 = 计划/落库成功（conflicts/refused 只报告，不视为失败）；
 *         1 = 证据采集失败或 apply 有失败项；2 = 参数错误。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { applyPlan, bindingBody, buildPlan, summarizePlan } from "./planner.mjs";
import { fetchEvidence, putBinding } from "./evidence.mjs";

function usage() {
  return [
    "room-attribution-backfill — 历史房间归属回填（默认 dry-run）",
    "",
    "  --controller <url>   Controller base URL（如 http://127.0.0.1:18080）",
    "  --token <token>      Controller Bearer token（或 env AGENTTEAMS_CONTROLLER_TOKEN）",
    "  --team <name>        只处理指定团队（可选）",
    "  --evidence <file>    离线证据 JSON（{projects, metaDocs, roomsByProject}），跳过采集",
    "  --apply              显式落库（默认只演练；写请求仅此模式发生）",
    "  --out <file>         把计划+结果写成审计 JSON",
    "  --json               以 JSON 输出到 stdout（供脚本消费）",
    "  -h, --help           帮助",
  ].join("\n");
}

function parseArgs(argv) {
  const opts = {
    controller: "",
    token: process.env.AGENTTEAMS_CONTROLLER_TOKEN || "",
    team: "",
    evidence: "",
    apply: false,
    out: "",
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`${arg} requires a value`);
      return argv[i];
    };
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "--controller") opts.controller = next();
    else if (arg === "--token") opts.token = next();
    else if (arg === "--team") opts.team = next();
    else if (arg === "--evidence") opts.evidence = next();
    else if (arg === "--apply") opts.apply = true;
    else if (arg === "--out") opts.out = next();
    else if (arg === "--json") opts.json = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

function loadEvidenceFile(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return {
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    metaDocs: raw.metaDocs && typeof raw.metaDocs === "object" ? raw.metaDocs : {},
    roomsByProject:
      raw.roomsByProject && typeof raw.roomsByProject === "object"
        ? raw.roomsByProject
        : {},
    errors: Array.isArray(raw.errors) ? raw.errors : [],
  };
}

function printHuman(plan, evidenceErrors, applyResult, { apply }) {
  const s = summarizePlan(plan);
  const lines = [];
  lines.push(`room attribution backfill — ${apply ? "APPLY" : "DRY-RUN"}`);
  lines.push(
    `projects scanned: ${s.projectsScanned}（有权威房间字段 ${plan.projectsWithEvidence.length} / 无 ${plan.projectsWithoutEvidence.length}）`,
  );
  lines.push(`to bind: ${s.toBind}   already attributed: ${s.alreadyAttributed}   conflicts: ${s.conflicts}   refused: ${s.refused}   rejected fields: ${s.rejected}`);
  for (const b of plan.bindings) {
    lines.push(`  + ${b.projectId}  <-  ${b.roomId}  [role=${b.role}]  evidence=${b.evidence.join(",")}`);
  }
  for (const c of plan.conflicts) {
    lines.push(`  ! conflict ${c.roomId}: ${c.claims.map((x) => `${x.projectId}(${x.evidence})`).join(" vs ")}`);
  }
  for (const r of plan.refused) {
    lines.push(`  - skip ${r.projectId}  <-  ${r.roomId}: already bound to ${r.boundProjectId}`);
  }
  for (const r of plan.rejected) {
    lines.push(`  x invalid ${r.projectId} ${r.field}=${JSON.stringify(r.value)} (${r.reason})`);
  }
  if (evidenceErrors.length > 0) {
    lines.push(`evidence errors: ${evidenceErrors.length}`);
    for (const e of evidenceErrors.slice(0, 20)) lines.push(`  ? ${JSON.stringify(e)}`);
  }
  if (applyResult) {
    lines.push(
      `apply: bound ${applyResult.applied.length} / duplicate(409, idempotent) ${applyResult.duplicates.length} / failed ${applyResult.failed.length}`,
    );
    for (const f of applyResult.failed) {
      lines.push(`  ! failed ${f.projectId} <- ${f.roomId} status=${f.status} ${f.error || ""}`);
    }
  }
  return lines.join("\n");
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n\n${usage()}\n`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  let evidence;
  try {
    if (opts.evidence) {
      evidence = loadEvidenceFile(opts.evidence);
    } else {
      if (!opts.controller) throw new Error("--controller is required (or pass --evidence)");
      if (!opts.token) throw new Error("--token/AGENTTEAMS_CONTROLLER_TOKEN is required");
      evidence = await fetchEvidence({
        controllerUrl: opts.controller,
        token: opts.token,
        team: opts.team,
      });
    }
  } catch (err) {
    process.stderr.write(`evidence collection failed: ${err.message}\n`);
    return 1;
  }

  const plan = buildPlan(evidence);
  let applyResult = null;
  if (opts.apply) {
    if (!opts.controller) {
      process.stderr.write("--apply requires --controller (writes go to the live Controller)\n");
      return 2;
    }
    if (!opts.token) {
      process.stderr.write("--apply requires --token/AGENTTEAMS_CONTROLLER_TOKEN\n");
      return 2;
    }
    applyResult = await applyPlan(
      plan,
      (binding) =>
        putBinding({
          controllerUrl: opts.controller,
          token: opts.token,
          projectId: binding.projectId,
          body: bindingBody(binding),
        }),
      { dryRun: false },
    );
  } else {
    applyResult = await applyPlan(plan, async () => ({ status: 0 }), { dryRun: true });
  }

  const audit = {
    generatedAt: new Date().toISOString(),
    mode: opts.apply ? "apply" : "dry-run",
    controller: opts.controller || "(offline evidence)",
    team: opts.team || "",
    summary: summarizePlan(plan),
    plan,
    evidenceErrors: evidence.errors || [],
    apply: applyResult,
  };
  if (opts.out) writeFileSync(opts.out, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(audit, null, 2)}\n`);
  } else {
    process.stdout.write(`${printHuman(plan, evidence.errors || [], applyResult, { apply: opts.apply })}\n`);
    if (opts.out) process.stdout.write(`audit: ${opts.out}\n`);
  }
  const evidenceFailed = (evidence.errors || []).length > 0;
  const applyFailed = applyResult && applyResult.failed.length > 0;
  return evidenceFailed || applyFailed ? 1 : 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    process.stderr.write(`unexpected failure: ${err && err.stack ? err.stack : err}\n`);
    process.exitCode = 1;
  });
