# 技能中心与 MCP

团队技能的统一面 = Worker 详情面板内的 **「Skills」卡**（管理 → 团队管理 → 团队列表 → Worker 节点 → 详情面板「Skills」卡，副题 "Catalog / assignment matrix (MCP is a separate card)"；点开展开 Skills 模态框）。注：插件原「宿主技能」独立 tab 已于 0.5.0-beta.14.16 移除（宿主 Agent 技能管理是 QwenPaw 核心功能，见宿主控制台；本插件不重复提供）。

> 以下结构以 0.5.2-beta9.80（2026-12-01）UI 实测为准（L1 EN + L2 CN 双实例截图）。「三个折叠节」形态是合并前设计稿；落地形态为下述 Skills 模态框。

## Skills 模态框（两节）

### ① 技能上传（POST /api/v1/skills）

- 上传技能（zip）+ **新建自定义技能** = 技能写入面
- Controller 侧技能清单（`GET /api/v1/skills`）不再单独成只读节：以矩阵技能行的来源标签（`plugin:teamharness`）形式呈现。上游技能端点未合并时相应行缺如（预期行为，不是故障）

### ② Worker 技能矩阵

- 矩阵头语义文本：**L1 = "L1 writable · PUT merge semantics · skills full-field replace"**；**L2 = "L2 我的团队 · 仅 skills 可写 · PUT 合并语义"**
- 按 Worker 展开卡：Worker 名 + 团队 + 角色（team_leader / team_worker）+ **运行时已装载 N** 徽章 + 收起
- 技能行按 **物化层 vs 分配层** 双语义：
  - **Materialized only 徽章**（CN 仅物化）= 物化层 = 运行时实际可调用；分配层空而这里非空时，来源 = 团队层自动物化 / 内置恢复 / 镜像自带
  - 每行 = 绿状态点 + 技能名 + 详情（Detail）+ 来源标签 + 仅物化徽章 + **预加载开关**（Preload）
- 保存走 `PUT /workers` 的 skills 字段（**合并语义**——只改技能字段，不动 Worker 其他配置）
- **权限**：L1 可写；L2 限本团队；被拒时明确提示原因，不静默失败

## MCP 独立卡

- **MCP 合并视图** = CRD 声明（`spec.mcpServers`）+ worker 自注册（内置插件 MCP 容器启动时注册进 QwenPaw）；env/headers **值已脱敏**
- 行 = server 名 + **self_registered** 徽章 + **enabled / disabled** + transport（stdio / streamable_http）+ 端点
- L1 显示完整 stdio 命令路径与 env 展开；L2 隐藏本地端点细节（显示「（无端点）」）= 权限域信息隐藏
- L1 可写（行级 Start switch 按钮）

## 宿主技能（已移出插件）

「宿主技能」= **本机 QwenPaw 实例自己的 SkillPool**（宿主 Agent 的技能），不是 Worker 的团队技能。该 tab 已于 **0.5.0-beta.14.16** 从插件移除（宿主技能系统是 QwenPaw 核心功能，在宿主控制台管理；本插件只保留团队侧「技能中心」，不重复提供宿主侧入口）。

## 常见情况

- 矩阵打开是空的：该 Worker 未分配技能（或 L2 下不在本团队范围）
- 保存被拒：提示里带 403/404 原因（权限不足 / Controller 版本未支持）
- 技能行缺如 / 仅物化徽章或来源标签缺失：等上游技能端点合并后自动点亮，无需升级插件
