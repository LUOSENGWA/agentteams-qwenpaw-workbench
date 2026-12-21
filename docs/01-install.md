# 安装与升级

## 前置条件

| 项 | 说明 |
|----|------|
| QwenPaw 宿主 | 2.0 – 2.x (<3.0.0)（插件版本门 `>=2.0.0, <3.0.0`） |
| AgentTeams 集群 | 已部署的 AgentTeams 单一入口（Higress；推荐，D41 单入口）或旧版 Controller + Matrix homeserver（插件通过宿主进程内代理访问，凭据在服务器端，浏览器零凭据） |
| 安装介质 | 本仓构建的 ZIP（`agentteams-qwenpaw-workbench-v0.5.2-beta9.533.zip`）或 Release 页对应版本 |

## 安装

**方式一：CLI（推荐）**

```
qwenpaw plugin install agentteams-qwenpaw-workbench-v0.5.2-beta9.533.zip
```

**方式二：控制台**

QwenPaw 控制台 → 插件管理 → 上传 ZIP。

装完后在控制台首页会出现 **AgentTeams Workbench 入口**；点击即进插件页。它也能作为 PawApp 独立桌面窗口打开（两种形态功能一致）。

## 升级

1. 安装新版 ZIP：QwenPaw 2.x 运行中可直接**热装/`--force` 原位覆盖**（CLI `qwenpaw plugin install <zip> --force`，或控制台插件管理上传；同一已安装插件重复上传需带 force/先删除）
2. 若宿主不支持热装（或控制台报 409）：先在插件管理删除旧版，再装新版 ZIP
3. 装完刷新插件/强刷页面：`Ctrl+Shift+R`

升级不丢配置：单入口配置（入口地址 + 管理员账号密码）或旧多地址/凭据配置都保存在本机（插件后端配置），升级后仍在；旧多地址字段保留读取，可继续使用或按设置页提示迁移到单入口。

## 卸载

控制台插件管理 → 删除插件。服务端无残留状态（房间消息、审批记录都在 Matrix/Controller 侧，与插件生命周期无关）。

## 双版本兼容说明

| 宿主版本 | 行为 |
|----------|------|
| 2.2.x | 全功能 |
| 2.0 | 核心功能可用；依赖 2.1+ API 的功能（如宿主收件箱审批桥）自动降级——插件不炸机、相关入口静默不可用 |
| <2.0 / ≥3.0 | 版本门拒绝注册（预期行为） |

## 装完配置（单入口，0.5.1-beta1 起）

打开插件页 → **配置 tab**，默认只需 3 个字段：

1. **AgentTeams 入口地址**：内外网同一入口（如 `http://127.0.0.1:18080`、`https://agentteams.example.com`）——Controller/Matrix/模型地址由入口自动派生；
2. **管理员账号**：L1 管理员账号（通常 `admin`）——**就是 Matrix 账号**；
3. **管理员密码**。

点 **保存并验证入口**：插件自动完成 Matrix 登录并用 `GET /api/v1/me` 确认 L1（`permissionLevel=1`），成功后 Controller 管理面/聊天/通知直接可用，无需再粘贴 Controller token。旧部署或旧 Controller 1.2.6 可展开「高级 / 兼容配置」继续用旧多地址字段（当前适配线：AgentTeams 1.2.9+/v1.3.0 / Dashboard v1.4.5，统一入口为默认形态；Dashboard 位于 `<入口>/dashboard`）。详见 [配置参考](./12-config.md)。

## 装完验证

打开插件页 → **自检 tab**：L0（后端存活）应绿；再点 L1/L2 看连通与认证状态（单入口下探测派生后的地址）。详见 [自检与运维](./13-selfcheck-ops.md)。
