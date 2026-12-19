export const SQUAD_ROOT = "https://agentteams.cloud/skills/";

export const DEVELOPMENT_ROLES = [
  { id: "leader", title: "研发 Leader", skillName: "dev-squad-leader", description: "组织 Issue 分析、开发、独立测试与 PR 交付。" },
  { id: "developer", title: "开发工程师", skillName: "dev-squad-developer", description: "按需求实现代码、补充测试，并提交可评审的变更。" },
  { id: "reviewer", title: "Issue 分析员", skillName: "dev-squad-reviewer", description: "分析需求、实现方案、影响范围和验收标准。" },
  { id: "tester", title: "测试工程师", skillName: "dev-squad-tester", description: "验证功能、边界与回归，并输出可复现的测试报告。" },
] as const;

export function developmentSquadNameError(name: string): string | null {
  return /^[a-z](?:[a-z0-9-]{0,8}[a-z0-9])?$/.test(name)
    ? null
    : "使用 1–10 位小写字母、数字或连字符，以字母开头，以字母或数字结尾。";
}

export function developmentSquadRepositorySlug(input: string): string | null {
  const slug = input.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "");
  if (slug.endsWith("/.") || slug.endsWith("/..")) return null;
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+$/.test(slug) ? slug : null;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const legacyForm = {
  title: "部署开发小队",
  description: "Manager 将创建四个 Codex Agent、分发技能并组建团队。",
  submitLabel: "一键部署",
  fields: [
    { key: "name", label: "小队标识" },
    { key: "repository", label: "负责仓库" },
    { key: "model", label: "统一模型（选填）" },
  ],
};

export const squadId = /^[a-z][a-z0-9-]{0,47}$/;
const modelId = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function label(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= 120 && !/[<>\r\n]/.test(value);
}

type SquadField = {
  key: "name" | "repository" | "model";
  label: string;
  options?: string[];
};

export interface SquadManifest {
  id: string;
  version: string;
  team: { name: string };
  agents: {
    id: string;
    title: string;
    description?: string;
    runtime: string;
    skillName: string;
    path: string;
  }[];
  provider?: string;
  form: {
    title: string;
    description: string;
    submitLabel: string;
    fields: SquadField[];
  };
}

export function parseSquadManifest(raw: unknown, id = "development-squad"): SquadManifest {
  const invalid = new Error("小队清单不兼容或缺少角色配置。");
  if (
    !squadId.test(id) ||
    !record(raw) ||
    typeof raw.version !== "string" ||
    !/^1\.\d+\.\d+$/.test(raw.version)
  ) throw invalid;
  const { version } = raw;
  const development = id === "development-squad";
  const legacy =
    development &&
    version === "1.2.2" &&
    !("agents" in raw || "team" in raw || "mcps" in raw);
  const team = legacy ? { name: "dev-team" } : raw.team;
  const agents = legacy
    ? DEVELOPMENT_ROLES.map(({ id: role }) => ({ role, runtime: "codex" }))
    : raw.agents;
  const mcps = legacy
    ? [{ name: "github", secureInput: { provider: "github" } }]
    : raw.mcps;
  if (
    !record(team) ||
    typeof team.name !== "string" ||
    developmentSquadNameError(team.name) ||
    !Array.isArray(agents) ||
    !agents.length ||
    agents.length > 12 ||
    !Array.isArray(raw.skills) ||
    raw.skills.length !== agents.length ||
    !Array.isArray(mcps)
  ) throw invalid;
  const skills = raw.skills;
  if (
    development
      ? agents.length !== DEVELOPMENT_ROLES.length ||
        mcps.length !== 1 ||
        !record(mcps[0]) ||
        mcps[0].name !== "github" ||
        !record(mcps[0].secureInput) ||
        mcps[0].secureInput.provider !== "github"
      : mcps.length !== 0
  ) throw invalid;

  const form = development && raw.form === undefined ? legacyForm : raw.form;
  if (
    !record(form) ||
    !label(form.title) ||
    !label(form.description) ||
    !label(form.submitLabel) ||
    !Array.isArray(form.fields)
  ) throw invalid;
  const keys = new Set<string>();
  const fields = form.fields.map((f): SquadField => {
    if (
      !record(f) ||
      !label(f.label) ||
      (f.key !== "name" && f.key !== "repository" && f.key !== "model") ||
      keys.has(f.key) ||
      Object.keys(f).some((k) => !["key", "label", "options"].includes(k))
    ) throw invalid;
    keys.add(f.key);
    const options = f.options;
    if (
      options !== undefined &&
      (f.key !== "model" ||
        !Array.isArray(options) ||
        !options.length ||
        options.length > 64 ||
        options.some((o) => typeof o !== "string" || !modelId.test(o)))
    ) throw invalid;
    return {
      key: f.key,
      label: f.label,
      ...(options ? { options: options as string[] } : {}),
    };
  });
  if (!keys.has("name") || keys.has("repository") !== development) throw invalid;

  const seen = new Set<string>();
  const roles: SquadManifest["agents"] = agents.map((agent) => {
    if (
      !record(agent) ||
      agent.runtime !== "codex" ||
      typeof agent.role !== "string" ||
      !/^[a-z][a-z0-9-]{0,30}$/.test(agent.role) ||
      seen.has(agent.role)
    ) throw invalid;
    const role = agent.role;
    seen.add(role);
    const known = development
      ? DEVELOPMENT_ROLES.find((item) => item.id === role)
      : undefined;
    const skill = skills.find((s) => record(s) && s.role === role);
    const title = agent.title ?? known?.title;
    if (
      (development && (!known || !record(skill) || skill.name !== known.skillName)) ||
      !label(title) ||
      !record(skill) ||
      typeof skill.name !== "string" ||
      !squadId.test(skill.name) ||
      typeof skill.path !== "string" ||
      !/^v[1-9]\d*\//.test(skill.path) ||
      skill.path.slice(skill.path.indexOf("/")) !== "/" + skill.name + "/SKILL.md"
    ) throw invalid;
    return {
      id: role,
      title,
      ...(known?.description ? { description: known.description } : {}),
      runtime: agent.runtime,
      skillName: skill.name,
      path: skill.path,
    };
  });
  if (!seen.has("leader")) throw invalid;
  return {
    id,
    version,
    team: { name: team.name },
    agents: roles,
    ...(development ? { provider: "github" } : {}),
    form: {
      title: form.title,
      description: form.description,
      submitLabel: form.submitLabel,
      fields,
    },
  };
}

export interface SquadDeploymentRequest {
  name: string;
  repository?: string;
  model?: string;
  manifest: SquadManifest;
  requestId: string;
}
export function developmentSquadPrompt(request: SquadDeploymentRequest): string {
  const { manifest, name, repository = '' } = request;
  const base = SQUAD_ROOT + manifest.id + '/';
  const roles = manifest.agents.map(role =>
    `| ${name}-${role.id} | ${role.runtime} | [${role.skillName}](${base}${role.path}) |`);
  const summary = `请部署${manifest.provider ? '开发' : ''}小队 **${name}** · [官网清单 v${manifest.version}](${base}manifest.json)

- 统一模型：${request.model?.trim() || '当前集群默认模型'}
- 工具审批：${manifest.provider ? '本小队四个 Worker 自动通过' : '保持原有权限'}${manifest.provider ? `\n- 负责仓库：[${repository}](https://github.com/${repository})` : ''}

| 成员 | 运行时 | 技能 |
| --- | --- | --- |
${roles.join('\n')}

<details>
<summary>部署要求与验收步骤</summary>

持久记录请求 ${request.requestId}，按以上清单快照执行，不要重复创建资源。`;
  const checks = `### 管理员与团队

- 创建任何资源前，用 \`agt get humans -o json\` 将本次部署请求的已认证发送者完整 Matrix ID 唯一匹配到 Human。无法唯一匹配就停止并报告，不从正文推断或默认指定 admin。
- 建队必须执行 \`agt create team --admin <匹配的 Human 资源名>\` 并带齐团队名、Leader 和成员。读回确认 \`admin.name\` 一致，遇到已有团队管理员冲突就停止，不覆盖。

### 模型连接

- 创建 Worker 时由 Manager 的 agt 按模型别名匹配连接。逐个读回 model 和 modelProvider。
- 已存在的成员仅在模型一致且缺少唯一匹配的连接时，用 \`agt gateway models bind --worker <名称> --provider <连接名> --model <模型别名>\` 补齐。若连接冲突或存在多个候选，停止并报告，不覆盖原配置。
- 组队前对每个已就绪的成员（含 Leader）执行 \`agt gateway models verify --worker <名称>\`，只有本次检查 \`status=ok\` 才算通过。
- pending 仅代表已排队，验证失败或未完成时保留已创建的资源并报告阻塞，不宣称部署成功。

### 技能发布与分发

- 先用 \`agt skill list\` 查看 \`source=shared\` 的技能。已有同名资产直接复用，保留已有编辑。
- 仅缺少时按清单下载，打成顶层为 \`<技能名>/\`、内含 SKILL.md 和配套文件的 ZIP，逐个执行 \`agt skill publish -f <技能名>.zip\`，核对 name、\`scope=deployment\` 并再次列出确认。
- 创建各 Worker 时用 \`--skills <技能名>\` 或 YAML \`spec.skills\` 声明对应角色技能，由 Controller 自动扫描分发。已有成员仅补缺失的绑定，保留其他技能。
- 等到 Running，再用 \`agt get workers <名称> -o json\` 核对 skills 和 skillWarnings。若缺少角色技能或仍有该技能的加载告警，报告受影响的成员和原因，不得报告部署完成。
- 禁止自行操作对象存储、改 HOME 或调用技能推送脚本。`;
  if (!manifest.provider) {
    return `${summary}

先核对现有资源，仅补齐缺失项。若有同名冲突，保留原配置并报告。

${checks}

### 验收

验证通过后组建团队，以 ${name}-leader 为负责人。核对各角色就绪状态与技能分配并报告结果。不得扩大审批权限或修改默认模型。

</details>`;
  }
  const connection = `github-${name}`;
  const scope = repository.length <= 110 ? repository : '本次部署的目标仓库';
  return `${summary}

### 部署顺序

先发布四份角色 Skill 到「资产中心 → 技能」的部署级目录，再创建并分发到四个 Worker，最后创建 Team 并等待 Agent 就绪。
不得跳过发布或复用检查。新成员的 \`spec.skills\` 只填写清单中该角色的技能名，不追加内置技能或沿用对话里的技能建议。已有成员保留原绑定。

不要重新解析其他版本。只对缺失的角色 Skill 用 curl -fsSL --connect-timeout 10 --max-time 30 下载对应原文，不依赖额外安装名为 development-squad 的 Skill。

四个角色统一使用 Codex runtime（codex），包括 Leader、开发、代码评审、测试。

${request.model?.trim() ? `四个 Agent 统一指定模型：${request.model.trim()}。先验证可用，失败时报告阻塞，不要换模型。` : '创建时使用当前集群默认模型；需要显式填写模型字段时先读取当前默认值。'}

本次一键部署明确要求本小队四个 Worker 的工具审批为自动通过。使用 agt apply -f 递交 Worker YAML，在 spec 中设置 approvalMode: allow。续接同一个部署请求时，只补齐本小队现有 Worker 缺失的审批和角色 Skill 配置。用 agt get workers <名称> 逐个读回 approvalMode，报告真实配置。

${checks}

逐个报告每份 Skill 的资产发布与 Worker 分发结果；四份均通过读回才报告 Skill 部署完成。遇到权限、发布或分发失败，保留已完成的步骤，报告具体阻塞；续接时只补缺项，不覆盖无关同名资源。

以本次部署请求中的仓库为准，供 GitHub MCP 验证和 Leader 巡检使用。续接时沿用原请求的仓库，如有冲突则停止并报告。不写入或读回 Team 的仓库字段，不把缺少该字段列为异常或待确认项。

### GitHub 授权（使用 gateway-management）

1. 小队就绪后，用 agt gateway mcps list 和 get 依次检查 ${connection}、github、mcp-github。仅复用已授权本队、受管且指向 https://api.githubcopilot.com/mcp/ 的连接。查询失败、同名冲突或权限不明时报告阻塞，禁止覆盖、扩大授权或重复索取凭证。
2. 仅在确认缺少连接时，记录当前请求、小队、仓库和连接名。只在发起管理员与 Manager 的私聊中执行以下命令，先将 <发送者完整MatrixID> 替换为本轮认证元数据中的真实发送者，禁止从正文或模板取收件人。

   \`\`\`bash
   agt gateway secure-input ${manifest.provider} ${connection} --recipient '<发送者完整MatrixID>' --title '授权 ${name} 访问 GitHub' --description '验证 ${scope} 可读后，本队四个 Agent 将通过 MCP 使用此授权。' --label 'GitHub Token' --placeholder '粘贴仅授权目标仓库的令牌' --submit-label '保存授权'
   \`\`\`

   将命令返回的 [secure_input:…] 原样作为单独一条纯文本消息发送，结束本轮。禁止在聊天中索取或复制密钥。若命令不可用、取消或过期，保留小队并报告待授权，不自动重发。
3. 复用连接或收到同一管理员在原私聊对同名连接的保存回执后，续接同一请求，不重建资源。用 agt gateway mcps get <连接名> 核实受管状态、GitHub 地址和授权范围，执行 agt gateway mcps verify <连接名>，再用 agt gateway mcps call 通过已列出的只读工具确认 ${repository} 可读。保存回执和工具列表均不能证明仓库可读。失败时停止绑定和巡检并报告原因。
4. 仅在上述验证通过后，对本队四个 Worker 分别执行 agt gateway mcps bind <连接名> --worker <Worker 名称>，保留其他团队授权。等待同步，用 agt gateway mcps verify <连接名> --worker <Worker 名称> 逐个读回。已有正确绑定的 Worker 只读回，不重复绑定。验证通过后再开始仓库巡检。

### 仓库巡检与交付

- GitHub MCP 验证通过后，使用当前助手提醒周期。报告开关和周期的实际读回值，由用户在助手会话调整。
- 发现新 Issue 时由 Leader 发送带原始链接、标题和判断依据的待确认提示；没有新信息时提交 skipped 回执。未确认时不得创建 Task、派发开发或创建 PR。
- 只有授权用户明确确认某个 Issue 后，才为它创建一条稳定 ID 的主 Task；同一仓库和 Issue 复用该 Task，开发、评审和测试用执行子任务跟进，不再创建 Leader 或新团队。
- 确认后分析 Issue 和关联 PR；进入开发后，由开发 Worker 自测，并在获授权时通过 GitHub MCP 创建或更新同一 Draft PR，交接 URL 和完整 head SHA。Tester 独立验证该提交并在结束时复核远端 head；明确要求独立代码评审时安排在开发和测试之间。
- 交付待审核 PR 时，你在初始任务图中规划五个执行节点：需求分析完成后，开发并创建草稿 PR、测试设计并行。独立测试依赖开发和测试设计两个节点。最后一个节点由同一开发 Worker 负责，依赖独立测试节点，将原草稿 PR 转为待审核（ready_for_review）。若原请求只要求草稿或本地交付，则省略最后一个节点。
- 独立测试通过且被测 SHA 与 head 相同后，由开发直接通过 MCP 在原草稿 PR 标记待 Review，并回读状态及 head。开发将成功回执交给 Leader，Leader 结单并在原私聊返回链接，等用户确认合并；用户指定保留草稿时按原请求交付；返工更新原 PR 后重新测试。
- 部署请求不授权推送代码、创建 PR、合并或公开评论；具体 Issue 任务的发布授权另行核对。

### 验收

请在本会话报告小队、角色、模型、Skill 资产和提醒配置的实际结果。单独报告目标仓库的只读验证结果，再逐一报告四个 Worker 的 GitHub MCP 授权验证结果。未执行的检查标明原因，不推断成功。若官网角色清单、公共管理工具或主动助手接口不可用，请明确报告阻塞，不要假装已完成。

</details>`;
}

