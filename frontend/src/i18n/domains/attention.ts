// attention 决策域 i18n 字典：待决策 badge/弹窗/聚合页。
// 复用既有键：任务/状态/Worker/刷新/取消/推荐/升级/其他/{n} 条/加载失败/发送失败
// （不重复定义——i18n gate 要求 0 重键）。

export const attentionDict: Record<string, { en: string }> = {
  // ── 入口（badge / tab / 空态） ──
  "待决策": { en: "Pending Decisions" },
  "点击回答": { en: "click to answer" },
  // 房间卡徽章/ 房间页 pill共用文案（{n}=该房间待决策条数）。
  "⏳ 待决策 {n}": { en: "⏳ Pending {n}" },
  "暂无待决策": { en: "No pending decisions" },
  "决策数据不可用（controller 端点未部署或未连接）": {
    en: "Decision data unavailable (controller endpoint not deployed or not connected)",
  },
  "刷新失败": { en: "Refresh failed" },

  // ── kind 标签（其余 kind 复用既有键：升级/其他） ──
  "审批": { en: "Approval" },
  "决策": { en: "Decision" },

  // ── 弹窗字段 ──
  "问题": { en: "Question" },
  "请求时间": { en: "Requested" },
  "期限": { en: "Deadline" },
  "已过期": { en: "Expired" },
  "快捷回答": { en: "Quick answer" },
  "自定义回答": { en: "Custom answer" },
  "依据（可选）": { en: "Basis (optional)" },
  "提交": { en: "Submit" },
  "发送中": { en: "Sending…" },
  "已回答": { en: "Answered" },
  "上一条": { en: "Previous" },
  "下一条": { en: "Next" },
  "未定位到任务房间（无法发送）": { en: "Task room not resolved (cannot send)" },
  "答案将以当前登录身份（人类）发回任务房间": {
    en: "The answer is sent back to the task room as the logged-in human.",
  },

  // ── P2 聚合页 ──
  "回答": { en: "Answer" },
  "已回答历史": { en: "Answered history" },
  "暂无已回答记录": { en: "No answered records yet" },
  "需要人工决策的 attention 请求（读 controller 聚合；回答以当前登录身份发回任务房间）。": {
    en: "Attention requests that need a human decision (read from the controller aggregate; answers are sent back to the task room as the logged-in human).",
  },
  "第 {i}/{n} 题": { en: "Question {i} of {n}" },
  "终局题": { en: "Final question" },
  "补充说明（可选，≤500 字）": { en: "Comment (optional, ≤500 chars)" },
  "自由回答（≤500 字）": { en: "Free-form answer (≤500 chars)" },
  "请填写自由回答": { en: "Please enter a free-form answer" },
  "请选择一个选项或填写自由回答": { en: "Please select an option or enter a free-form answer" },
  "回答失败：{e}": { en: "Answer failed: {e}" },
  "回答失败（端点拒绝）": { en: "Answer failed (endpoint rejected)" },
  "该提交需在任务房的审批卡上批准或拒绝；文本答复不会生效。": {
    en: "Approve or reject this submission on the approval card in the task room; text replies do not count.",
  },
  "resolve 端点不可用且无任务房间（无法回答）": { en: "Resolve endpoint unavailable and no task room (cannot answer)" },
  "未定位到任务房间（无 task_id，无法发送）": { en: "Task room not resolved (no task id; cannot send)" },
  "答案以当前登录身份提交：优先结构化留痕，不可用时发回任务房间": {
    en: "Submitted as the logged-in human: structured audit first, task-room post as fallback",
  },
  "已回答（服务端已处理，去重）": { en: "Answered (processed server-side, deduplicated)" },
  "已回答（resolve 端点，留痕）": { en: "Answered (via resolve endpoint, traced)" },
  "已回答（本地回退，无 trace）": { en: "Answered (local fallback, no trace)" },
  "由 {s} 于 {t} 处理": { en: "Resolved by {s} at {t}" },
  "✅ 已锁定": { en: "✅ Locked" },
  "锁定时间": { en: "Locked at" },
  "待答": { en: "Pending" },
  "决策树节点": { en: "Decision tree nodes" },
  "排除范围": { en: "Out of scope" },
  "决策等级": { en: "Decision class" },
  "其他 envelope 字段": { en: "Other envelope fields" },
  // ── i18n 审计（2026-11-19）：系统通知标题补 en ──
  "🙋 需要你介入": { en: "🙋 Your input is needed" },
  "🛡️ 待你审批": { en: "🛡️ Waiting for your approval" },
  "⏸️ 项目等待介入": { en: "⏸️ Project needs input" },
  "💬 有人 @你": { en: "💬 Someone mentioned you" },
  "📋 待处理": { en: "📋 Needs attention" },
};
