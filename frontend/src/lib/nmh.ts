// NMH 结构化载体纯函数库（P0-B item1/2；contracts/attention.json 契约）。
// 零 import → node --test 直导（Node 24 原生类型擦除）；
// attention.ts 对组件面 re-export（export * from "../lib/nmh"）。

// ─────────────────────────────────────────────────────────────────────

/** NMH 选项（envelope options 嵌套别名；与 AttentionOption 同形）。 */
export interface NmhOption {
  id: string;
  label: string;
  description?: string;
}

/** NMH 问题 envelope（record 级 attention[].nmh）。
 * kind=nmh_question；node=决策树节点 id（≤64，无空白/括号/斜杠）；
 * index/total=该节点题序（1-based）；phase=explore|lock；
 * terminal = phase==='lock' || index===total（契约 nmh.terminal）。 */
export interface NmhEnvelope {
  kind?: string;
  node?: string;
  index?: number;
  total?: number;
  phase?: string;
  /** 嵌套别名（提供时与顶层一致；视图层取顶层优先、别名兜底）。 */
  options?: NmhOption[];
  suggested?: string;
  expires_at?: string;
  question?: string;
  /** boolean 或所 echo 的 option id 列表（契约 options_echo）。 */
  options_echo?: boolean | string[];
  /** 其余 envelope 字段原样透传（展示用，不定义语义）。 */
  [key: string]: unknown;
}

/** NMH 锁定决策树节点（task meta nmhLock.nodes[]）。 */
export interface NmhLockNode {
  id: string;
  /** answered | pending（契约固定两值；其余值按 pending 降级显示）。 */
  status: "answered" | "pending";
  answer?: string;
}

/** NMH spec 四字段（04-NMH L172：goal/acceptance/out_of_scope/decision_class）。 */
export interface NmhSpecRef {
  goal?: string;
  acceptance?: string[];
  out_of_scope?: string[];
  decision_class?: string;
  [key: string]: unknown;
}

/** NMH 终局锁定（task 级 nmhLock/nmh_lock；仅终局显式 resolve 写入，
 * locked_at 为服务端 UTC——前端只展示，绝不本地计算）。 */
export interface NmhLock {
  locked_at?: string;
  nodes?: NmhLockNode[];
  spec_ref?: NmhSpecRef;
  /** 其余 envelope 字段（决策树/约束/术语对齐摘要等）原样透传。 */
  [key: string]: unknown;
}

/** 把上游任意值收编为 NmhEnvelope（非对象/数组/空 → null）。
 * 纯函数（单测 tests/nmh-question.test.mts）；未知字段原样保留。 */
export function normalizeNmhEnvelope(raw: unknown): NmhEnvelope | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const out: NmhEnvelope = {};
  for (const k of ["kind", "node", "phase", "question", "expires_at"] as const) {
    const v = o[k];
    if (typeof v === "string" && v) out[k] = v;
  }
  for (const k of ["index", "total"] as const) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 1) out[k] = v;
  }
  const rawOpts = Array.isArray(o.options) ? o.options : [];
  const opts: NmhOption[] = [];
  for (const x of rawOpts) {
    if (!x || typeof x !== "object") continue;
    const xo = x as Record<string, unknown>;
    if (typeof xo.id !== "string" || !xo.id) continue;
    opts.push({
      id: xo.id,
      label: typeof xo.label === "string" && xo.label ? xo.label : xo.id,
      ...(typeof xo.description === "string" && xo.description
        ? { description: xo.description }
        : {}),
    });
  }
  if (opts.length) out.options = opts;
  if (typeof o.suggested === "string" && o.suggested) out.suggested = o.suggested;
  const oe = o.options_echo;
  if (typeof oe === "boolean") out.options_echo = oe;
  else if (Array.isArray(oe)) out.options_echo = oe.filter((x): x is string => typeof x === "string");
  const known = new Set(["kind", "node", "phase", "question", "expires_at", "index", "total", "options", "suggested", "options_echo"]);
  // 已知键中已被丢弃的非法值不得经兜底复活（否则 total:"3" 这类脏值回渗）。
  for (const [k, v] of Object.entries(o)) if (!known.has(k) && !(k in out)) out[k] = v;
  return out;
}

/** 把上游任意值收编为 NmhLock（非对象/数组/空 → null）。
 * nodes 只收 {id, status, answer?} 合法条目；未知顶层字段原样保留。 */
export function normalizeNmhLock(raw: unknown): NmhLock | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const out: NmhLock = {};
  if (typeof o.locked_at === "string" && o.locked_at) out.locked_at = o.locked_at;
  if (Array.isArray(o.nodes)) {
    const nodes: NmhLockNode[] = [];
    for (const x of o.nodes) {
      if (!x || typeof x !== "object") continue;
      const xo = x as Record<string, unknown>;
      if (typeof xo.id !== "string" || !xo.id) continue;
      nodes.push({
        id: xo.id,
        status: xo.status === "answered" ? "answered" : "pending",
        ...(typeof xo.answer === "string" && xo.answer ? { answer: xo.answer } : {}),
      });
    }
    if (nodes.length) out.nodes = nodes;
  }
  if (o.spec_ref && typeof o.spec_ref === "object" && !Array.isArray(o.spec_ref)) {
    const s = o.spec_ref as Record<string, unknown>;
    const spec: NmhSpecRef = {};
    if (typeof s.goal === "string" && s.goal) spec.goal = s.goal;
    if (Array.isArray(s.acceptance)) spec.acceptance = s.acceptance.filter((x): x is string => typeof x === "string");
    if (Array.isArray(s.out_of_scope)) spec.out_of_scope = s.out_of_scope.filter((x): x is string => typeof x === "string");
    if (typeof s.decision_class === "string" && s.decision_class) spec.decision_class = s.decision_class;
    for (const [k, v] of Object.entries(s)) if (!(k in spec)) spec[k] = v;
    if (Object.keys(spec).length) out.spec_ref = spec;
  }
  const knownLock = new Set(["locked_at", "nodes", "spec_ref"]);
  // 已知键中已被丢弃的非法值不得经兜底复活（原始 nodes 脏数组/坏 spec_ref 不回流）。
  for (const [k, v] of Object.entries(o)) if (!knownLock.has(k) && !(k in out)) out[k] = v;
  return out;
}

/** NMH 单题视图（一次一问：题面/选项/推荐/期限/题序/终局判定）。
 * 顶层字段优先、envelope 嵌套别名兜底（契约：两者并存时必须相等）。
 * 非 NMH 记录（无 nmh / kind 冲突）→ null（UI 走旧决策面）。 */
export interface NmhQuestionView {
  /** 决策树节点 id（[D3] 展示）。 */
  node?: string;
  index?: number;
  total?: number;
  phase?: string;
  /** 终局题（phase=lock 或 index=total）——契约 terminal。 */
  terminal: boolean;
  /** 题面（顶层 question 优先）。 */
  question: string;
  options: NmhOption[];
  /** 推荐选项 id（仅提示，绝不自动选中/提交——NMH §8）。 */
  suggested?: string;
  /** 期限（UTC ISO；顶层 expires_at 优先）。 */
  expiresAt?: string;
  optionsEcho?: boolean | string[];
}

/** 单题所需最小源（结构化类型：attention 域的 AttentionItem 直接满足）。 */
export interface NmhQuestionSource {
  nmh?: NmhEnvelope | null;
  /** 顶层题面（优先于 envelope 嵌套别名）。 */
  question?: string | null;
  /** 顶层选项（优先于 envelope 嵌套别名）。 */
  options?: NmhOption[] | null;
  /** 推荐选项 id（顶层优先）。 */
  suggested?: string | null;
  /** 期限 UTC ISO（顶层优先）。 */
  expires_at?: string | null;
}

export function buildNmhQuestionView(item: NmhQuestionSource): NmhQuestionView | null {
  if (!item.nmh || typeof item.nmh !== "object") return null;
  const e = item.nmh;
  if (e.kind && e.kind !== "nmh_question") return null;
  const options: NmhOption[] =
    item.options && item.options.length
      ? item.options
      : (e.options || []).map((o) => ({ ...o }));
  const question = (item.question || e.question || "").trim();
  if (!question && options.length === 0) return null; // 无题面无选项 = 无源，不渲染
  const index = typeof e.index === "number" ? e.index : undefined;
  const total = typeof e.total === "number" ? e.total : undefined;
  return {
    ...(e.node ? { node: e.node } : {}),
    ...(index !== undefined ? { index } : {}),
    ...(total !== undefined ? { total } : {}),
    ...(e.phase ? { phase: e.phase } : {}),
    terminal: e.phase === "lock" || (index !== undefined && total !== undefined && index >= total),
    question,
    options,
    ...(item.suggested ?? e.suggested ? { suggested: (item.suggested ?? e.suggested) as string } : {}),
    expiresAt: item.expires_at ?? e.expires_at,
    ...(e.options_echo !== undefined ? { optionsEcho: e.options_echo } : {}),
  };
}

/** NMH 锁定卡视图（只读 + 回看；纯函数，单测 tests/nmh-lock.test.mts）。
 * 只从 envelope 已有字段取数——缺字段缺行，绝不伪造（🏳️ fail-closed）。 */
export interface NmhLockView {
  lockedAt?: string;
  nodes: NmhLockNode[];
  spec: NmhSpecRef | null;
  /** 其余 envelope 字段（决策树/约束/术语对齐摘要等；key=原始键名）。 */
  extras: { key: string; value: unknown }[];
}

const LOCK_KNOWN_KEYS = new Set(["locked_at", "nodes", "spec_ref"]);
const SPEC_KNOWN_KEYS = new Set(["goal", "acceptance", "out_of_scope", "decision_class"]);

export function lockPlanSections(raw: unknown): NmhLockView | null {
  const lock = normalizeNmhLock(raw);
  if (!lock) return null;
  const extras: { key: string; value: unknown }[] = [];
  for (const [k, v] of Object.entries(lock)) {
    if (!LOCK_KNOWN_KEYS.has(k) && v !== undefined) extras.push({ key: k, value: v });
  }
  const spec = lock.spec_ref
    ? { ...lock.spec_ref }
    : null;
  if (spec) {
    for (const [k, v] of Object.entries(spec)) {
      if (!SPEC_KNOWN_KEYS.has(k) && v !== undefined) {
        extras.push({ key: `spec_ref.${k}`, value: v });
        delete spec[k];
      }
    }
  }
  // 无数据 → null（🏳️ 不渲染空锁定卡；fail-closed，与头部纪律一致）。
  if (!lock.locked_at && !(lock.nodes && lock.nodes.length) && !lock.spec_ref && extras.length === 0) {
    return null;
  }
  return {
    ...(lock.locked_at ? { lockedAt: lock.locked_at } : {}),
    nodes: lock.nodes || [],
    spec: spec && Object.keys(spec).length ? spec : null,
    extras,
  };
}


