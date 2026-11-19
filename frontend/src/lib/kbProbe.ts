// Knowledge API（W4）探测纯函数（P0-B 硬约束；1412-02 §4.2 契约）。
// 零 import → node --test 直导；kb.ts re-export 探测+分类面。

// ── Knowledge API（W4）可用性探测（P0-B 硬约束）──────────────────
// 契约：GET /api/v1/knowledge/scopes（agentteams-service knowledge
// 模块，1412-02 §4.2；scopes[] 冻结字段 id/kind/label/parent/stale/
// indexed_at/capabilities）。投影后端默认未接线（UnwiredSource）→
// 503 upstream_unavailable。
// 通道纪律：插件代理只有 matrix|controller 两个 target（不新增 service
// target——已确认不可达），探测走 controller 路径：
//   今天 controller 未实现该路由 → 404（not-deployed）；
//   部署日后转发到 service → 503 upstream_unavailable（not-wired，
//   预期态，indexer 未接线）/ 200（available）。
// 探测永不抛错（一切失败分类进四态）→ UI 只能显示「unavailable 态」
// 小标签，**禁错误弹窗**（lead P0-B 硬约束）。

export type KnowledgeProbeStatus = "available" | "not-wired" | "not-deployed" | "error";

export interface KnowledgeScope {
  id: string;
  /** human | team | agent | project。 */
  kind: string;
  label: string;
  parent?: string;
  stale: boolean;
  indexedAt?: string;
  capabilities: string[];
}

export interface KnowledgeProbeResult {
  status: KnowledgeProbeStatus;
  scopes: KnowledgeScope[];
  /** 非 available 时的原始 detail（展示层一般不用，诊断用）。 */
  detail?: string;
}

/** 纯函数：探测分类（node --test 直跑，tests/kb-probe.test.mts）。
 * 200=available；503 且 detail 含 upstream_unavailable=not-wired
 * （indexer 未接线——部署预期态）；503 其它=error；404|405=not-deployed
 * （路由未部署/不可达）；其余（含网络层无状态）=error（不弹窗）。 */
export function classifyKnowledgeProbe(
  status: number | null,
  detail: string,
): KnowledgeProbeStatus {
  if (status === 200) return "available";
  if (status === 503) {
    return /upstream_unavailable/.test(detail) ? "not-wired" : "error";
  }
  if (status === 404 || status === 405) return "not-deployed";
  return "error";
}

