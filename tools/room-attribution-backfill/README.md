# room-attribution-backfill — 历史房间归属回填（旧版本升级迁移）

把**写入端权威字段**里已存在、但读面没物化的「项目 ↔ 房间」关联写成
`res.project_rooms` 绑定，修复旧版本用户升级后 `GET /projects/{id}/rooms`
为空、项目房间列空白的问题。只读演练默认开启，落库必须显式 `--apply`。

设计/决策/风险见 `state/r1-2/ROOM-ATTRIBUTION-INVITE-BACKFILL-20261207.md`。

## 证据来源（全部写入端字段，绝不按房间名/标题猜）

| 证据 | 来源 | 产出绑定 |
| --- | --- | --- |
| `meta.room_id` | `GET /projects/{id}/meta`（服务行残差字段 / legacy meta.json）| role=project |
| `meta.project_room_id` | 同上（旧版 create-project.sh / manage-state.sh 写的字段；**历史缺口主体**）| role=project |
| `meta.tasks[].room_id` / `meta.loop.tasks[].room_id` | 同上（TaskMeta 同款写入端字段，task_id 必填）| role=task |
| 已归属判定 | `GET /projects/{id}/rooms` | 已返回 = 跳过（幂等）|

`source_room_id` 不在回填范围：两条读路径（服务 `metadata_json.source_room_id` 与
Controller legacy 链）本来就已透出，不需要物化。

## 用法

```bash
# 1) 只读演练（默认；零写请求）
node tools/room-attribution-backfill/cli.mjs \
  --controller http://127.0.0.1:18080 --token "$AGENTTEAMS_CONTROLLER_TOKEN"

# 2) 离线证据演练（评审/CI，不出网）
node tools/room-attribution-backfill/cli.mjs --evidence tools/room-attribution-backfill/evidence.sample.json

# 3) 显式落库（幂等；只 PUT 新绑定，绝不 unbind / 覆盖）
node tools/room-attribution-backfill/cli.mjs \
  --controller http://127.0.0.1:18080 --token "$TOKEN" --apply --out /tmp/backfill-audit.json
```

`--team <name>` 限定团队；`--json` 输出机读审计；退出码 0=成功（冲突/拒绝只报告）、
1=采集或 apply 失败、2=参数错误。

## 安全不变量

1. 默认 dry-run；写请求只在 `--apply` 显式出现。
2. 只新增绑定：永不 unbind、永不改绑（`room_id` 是绑定表主键，服务端 409 = 不 last-wins）。
3. 已归属（任一项目 `/rooms` 已返回）→ 跳过；已绑到别的项目 → refused 报告。
4. 同一房间被多个项目声明 → conflict，全部不绑，交人工裁决。
5. 非法 Matrix room id（不符合 `^![^:]+:.+$`）→ rejected，不进计划。
6. `is_primary` 恒 `false`（不猜主房间，最小化 `uk_project_primary` 冲突面）。
7. 幂等：落库后重跑 = bindings 0 / alreadyAttributed N；apply 第二次全部 409（按幂等成功计）。

## 测试

```bash
node --test tools/room-attribution-backfill/planner.test.mjs
node --test tools/room-attribution-backfill/evidence.test.mjs
```
