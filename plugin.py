# -*- coding: utf-8 -*-
"""AgentTeams QwenPaw Workbench backend plugin entry point.

Registered capabilities (introduced v0.5.0-beta.12, current surface):

- ``register_http_router`` → ``/agentteams-proxy/*`` (config/login/连通性/
 selfcheck L0-L4/Matrix 代理/Controller 透传/workflow-events/teams-sync/
 房间 SSE/DM/上传/通知/sglang-loads/upgrade/matrix-auth/admin/token)
- ``register_slash_command("selfcheck")`` → run L0-L2 from the chat input
- ``register_tool("agentteams_qwenpaw_workbench_status")`` → agent 工具：查询当前
 登录用户的团队/房间/Worker 树状态（overview|rooms|teams；默认关闭）
- ``register_startup_hook`` / ``register_shutdown_hook`` (多对) → 背景钩子：
 后台地址自动重排（外/内网切换）、宿主收件箱审批桥、Matrix 代理保活、
 配置权限收紧（600）。详见各 hook 内注释。

The frontend entry (``dist/index.js``) renders the workbench page at
``/apps/agentteams-qwenpaw-workbench``.
"""

from __future__ import annotations

import logging
import os
import sys
from pathlib import Path
from typing import Any

from qwenpaw.plugins.api import PluginApi

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench")

_PLUGIN_DIR = Path(os.path.dirname(os.path.abspath(__file__)))


def _ensure_importable() -> None:
    """Expose the bundled ``agentteams_connector`` package on ``sys.path``."""
    plugin_dir = str(_PLUGIN_DIR)
    if plugin_dir not in sys.path:
        sys.path.insert(0, plugin_dir)


async def _selfcheck_handler(ctx: Any, args: Any) -> Any:
    """Slash command handler: /selfcheck [l0|l1|l2|all]."""
    from agentteams_connector import config as config_mod
    from agentteams_connector import selfcheck

    level = (args or "").strip().lower() or "all"
    cfg = config_mod.load_config()
    if level == "l0":
        result = selfcheck.run_l0()
    elif level == "l1":
        result = selfcheck.run_l1(cfg)
    elif level == "l2":
        result = selfcheck.run_l2(cfg)
    else:
        result = selfcheck.run_all(cfg)

    lines = ["AgentTeams 自检结果："]
    if "levels" in result:
        for lv in result["levels"]:
            lines.append(f"  {lv['level']}: {'✅' if lv['ok'] else '❌'}")
            for check in lv["checks"]:
                mark = "✅" if check["ok"] else "❌"
                detail = check.get("detail", "")
                hint = check.get("hint")
                line = f"    {mark} {check['name']}"
                if detail:
                    line += f" — {detail}"
                if hint:
                    line += f"（{hint}）"
                lines.append(line)
    else:
        for check in result["checks"]:
            mark = "✅" if check["ok"] else "❌"
            lines.append(f"  {mark} {check['name']} — {check.get('detail', '')}")

    # Slash command handler contract（QwenPaw 2.1 源码：runtime/slash_command_registry.py
    # CommandHandler = (HookContext, str) -> Awaitable[Msg | None]，Msg = agentscope.message
    # pydantic 模型，content 必须是 list[Block]）——宿主 builtin_commands.py 同款写法。
    from agentscope.message import Msg, TextBlock

    return Msg(
        name="assistant",
        role="assistant",
        content=[TextBlock(type="text", text="\n".join(lines))],
    )


async def _join_handler(ctx: Any, args: Any) -> Any:
    """Slash command handler: /join <接入码>（外部纳管 Agent 一键入群，
    #1681 Phase 1 插件侧契约 = exchange 同款链路；凭据写入本地安全存储
    和当前 Agent 的 Matrix 频道，聊天只显示脱敏摘要）。
    """
    from fastapi import HTTPException

    from agentteams_connector.routers import join_api

    code = (args or "").strip()
    if not code:
        from agentscope.message import Msg, TextBlock

        return Msg(
            name="assistant",
            role="assistant",
            content=[TextBlock(type="text",
                               text="用法：/join <接入码>（例如 /join JN-…）")],
        )
    try:
        result = await join_api.exchange_core(
            code, agent_id=getattr(ctx, "agent_id", None)
        )
    except HTTPException as exc:
        from agentscope.message import Msg, TextBlock

        return Msg(
            name="assistant",
            role="assistant",
            content=[TextBlock(type="text", text=f"兑换失败：{exc.detail}")],
        )

    from agentscope.message import Msg, TextBlock

    return Msg(
        name="assistant",
        role="assistant",
        content=[
            TextBlock(type="text", text=join_api.format_join_reply(result))
        ],
    )


class AgentTeamsWorkbenchPlugin:
    """Registers the proxy router, /selfcheck and /join slash commands."""

    def register(self, api: PluginApi) -> None:
        _ensure_importable()

        from agentteams_connector import __version__
        from agentteams_connector.router import build_router
        from agentteams_connector import sync_watcher

        # PawApp standard capabilities: expose the host-scoped chat routes
        # (paw.chat) and notifications to the workbench UI. The legacy
        # /agentteams-proxy router remains the primary backend API surface and
        # keeps compatibility with hosts that predate PawApp.
        try:
            from qwenpaw.pawapp import PawApp

            paw_app = PawApp(
                name="AgentTeams QwenPaw Workbench",
                app_id="agentteams-qwenpaw-workbench",
            )
            paw_app.enable_standard_capabilities()
            paw_app.register(api)
            logger.info("PawApp standard capabilities registered")
        except Exception:  # noqa: BLE001 - optional host SDK; keep legacy routes
            logger.info(
                "PawApp standard capabilities unavailable; legacy PluginApi routes remain active",
                exc_info=True,
            )

        api.register_http_router(
            build_router(),
            prefix="/agentteams-proxy",
            tags=["agentteams-qwenpaw-workbench"],
        )

        # v0.5.0-beta.12: agent 工具——补齐 plugin.json 声明（此前声明无实现=漂移）。
        # 默认关闭（enabled=False，用户在 agent 工具面板显式启用）；
        # 零 LLM 部署下无调用者，纯通用性能力（有 LLM 的宿主可让 agent 查团队状态）。
        from agentteams_connector import tools

        api.register_tool(
            tool_name="agentteams_qwenpaw_workbench_status",
            tool_func=tools.agentteams_qwenpaw_workbench_status,
            description=(
                "Query AgentTeams team status (rooms/members/worker tree) "
                "for the current logged-in user. scope: overview|rooms|teams."
            ),
            icon="🏢",
            enabled=False,
            tool_type="network",
        )

        api.register_tool(
            tool_name="agentteams_qwenpaw_workbench_memory",
            tool_func=tools.agentteams_qwenpaw_workbench_memory,
            description=(
                "Read AgentTeams memory anchors or entries for the bound external "
                "assistant (Phase 1 owner-anchor read-only). action: anchors|entries; "
                "anchor required for entries (for example team:deepteam or human:admin)."
            ),
            icon="🧠",
            enabled=False,
            tool_type="network",
        )
        api.register_tool(
            tool_name="agentteams_qwenpaw_workbench_knowledge",
            tool_func=tools.agentteams_qwenpaw_workbench_knowledge,
            description=(
                "Read AgentTeams knowledge scopes, tree, search or content for the bound "
                "external assistant (Phase 1 owner-anchor read-only). action: "
                "scopes|tree|search|content; scope required except scopes; search "
                "needs query; content needs path."
            ),
            icon="📚",
            enabled=False,
            tool_type="network",
        )

        api.register_tool(
            tool_name="agentteams_qwenpaw_workbench_tasks",
            tool_func=tools.agentteams_qwenpaw_workbench_tasks,
            description=(
                "List or act on AgentTeams tasks assigned to the bound external "
                "agent. action: list|get|claim|progress|submit|artifacts|timeline|"
                "artifact_register; task_id required except list; summary/notes "
                "optional for submit/progress; artifacts lists task deliverables; "
                "timeline lists recent task events; reviews lists task review records; "
                "attention lists task attention requests; artifact_register registers an "
                "artifact reference (name/object_key/sha256) on the agent's task; list "
                "accepts an optional status filter."
            ),
            icon="✅",
            enabled=False,
            tool_type="network",
        )

        # IM 式事件触发（30s 轮询太笨）：后台 /sync 长轮询
        # 循环，@提到我 → 写宿主收件箱 + SSE 推前端（events）。
        api.register_startup_hook(
            "agentteams-sync-watcher",
            lambda: sync_watcher.start(),
            priority=200,
        )
        api.register_shutdown_hook(
            "agentteams-sync-watcher",
            lambda: sync_watcher.stop(),
        )

        # v0.5.0-beta.12 宿主收件箱审批桥——Worker 工具审批请求
        # → 宿主收件箱（导航抖动+红点+审批条目+一键批准/拒绝）。
        # 特性探测降级：宿主无 create_pending_summary（<2.1）→ 整桥静默
        # 禁用，插件内审批卡不受影响。
        from agentteams_connector import host_bridge

        host_bridge.init()

        # v0.5.0-beta.12: 后台地址自动重排（外/内网切换自动识别，用户需求）：
        # 每 120s 并行探测全部配置地址测延迟，最快可达者生效（防抖滞回）。
        from agentteams_connector import address_probe

        api.register_startup_hook(
            "agentteams-address-probe",
            lambda: address_probe.start(),
            priority=210,
        )
        api.register_shutdown_hook(
            "agentteams-address-probe",
            lambda: address_probe.stop(),
        )

        # v0.5.0-beta.14.9：Worker 状态聚合扫描（前端状态灯的
        # 扇出收敛——连接器侧单点扫描 + /workers-status 单端点）。
        from agentteams_connector import worker_status

        api.register_startup_hook(
            "agentteams-worker-status",
            lambda: worker_status.start(),
            priority=220,
        )
        api.register_shutdown_hook(
            "agentteams-worker-status",
            lambda: worker_status.stop(),
        )

        # v0.5.0-beta.14.9：项目+工作流取数聚合扫描（工作流
        # 列表逐项目 36 路 /workflow 扇出收敛——连接器侧单点扫描 +
        # /projects-workflow 单端点）。
        from agentteams_connector import projects_workflow

        api.register_startup_hook(
            "agentteams-projects-workflow",
            lambda: projects_workflow.start(),
            priority=230,
        )
        api.register_shutdown_hook(
            "agentteams-projects-workflow",
            lambda: projects_workflow.stop(),
        )

        # v1.2.6-1.2.7：工作区文件镜像同步引擎（files/** ↔ Controller
        # 文件区，清单条件写回 If-Match；设计=文件同步-工作区镜像设计-
        # 20261107）。模块名 file_sync_engine（避与 sync_watcher 混淆），
        # 钩子名 agentteams-file-sync。启动 60s 后首跑，之后每 300s
        # （±30s jitter）；单轮异常吞掉记日志，不影响宿主。
        from agentteams_connector import file_sync_engine

        api.register_startup_hook(
            "agentteams-file-sync",
            lambda: file_sync_engine.start(),
            priority=250,
        )
        api.register_shutdown_hook(
            "agentteams-file-sync",
            lambda: file_sync_engine.stop(),
        )

        # AT 联动（设计 §6 行 6）：Agent 回合结束 → 标 dirty（2s 去抖合并）
        # → 立即跑一轮上行。特性探测：宿主无 register_agent_stop_handler
        # （旧版）→ 静默跳过，定时/手动/宿主 watcher 仍工作。
        register_stop = getattr(api, "register_agent_stop_handler", None)
        if callable(register_stop):
            def _file_sync_agent_stop(*_args: Any, **_kwargs: Any) -> None:
                try:
                    file_sync_engine.notify_agent_stop()
                except Exception:  # noqa: BLE001 - 回调绝不打断宿主回合
                    logger.debug("agent-stop file sync trigger failed", exc_info=True)

            try:
                # WB-REGRESSION D4：宿主 PluginApi.register_agent_stop_handler
                # 签名 = (self, handler, *, priority=100, name="")——handler 是
                # 唯一位置参、name 是 keyword-only；旧调用把 (name, handler) 当
                # 两个位置参 → 每次 boot TypeError → agent-stop 触发永久失效。
                register_stop(_file_sync_agent_stop, name="agentteams-file-sync-stop")
                logger.info("file sync agent-stop trigger registered")
            except Exception:  # noqa: BLE001 - 注册失败按能力缺失降级
                logger.info(
                    "register_agent_stop_handler present but rejected; "
                    "file sync agent-stop trigger disabled",
                    exc_info=True,
                )
        else:
            logger.info(
                "host has no register_agent_stop_handler; "
                "file sync agent-stop trigger disabled"
            )

        # v0.5.0-beta.14.10：KB 预热——上次访问的 agent 后台
        # 静默补 tree+graph（重启后首开知识库同样秒开）。fire-and-forget、
        # 预热失败无碍；不依赖 HTTP 自呼（直调 router 模块 _kb_prewarm_agent
        # → 注册表计算体，见 router.py _KB_PREWARM_HOOKS）。
        from agentteams_connector import kb_cache

        async def _kb_prewarm() -> None:
            import asyncio as _aio

            try:
                last = await _aio.to_thread(kb_cache.load, "last-agent")
                agent = str(((last or (0, {}))[1] or {}).get("agent") or "")
                if not agent:
                    return
                from agentteams_connector.router import _kb_prewarm_agent

                await _kb_prewarm_agent(agent)
            except Exception:  # noqa: BLE001 - 预热失败无碍
                pass

        def _kb_prewarm_hook() -> None:
            # 先查运行循环再建协程（T9 冒烟教训：无循环时裸 create_task
            # 留下未 await 的悬挂 coroutine 警告）。
            import asyncio as _aio

            try:
                _loop = _aio.get_running_loop()
            except RuntimeError:
                logger.debug("kb prewarm: no running event loop, skip")
                return
            _loop.create_task(_kb_prewarm())

        api.register_startup_hook(
            "agentteams-kb-prewarm",
            _kb_prewarm_hook,
            priority=240,
        )

        api.register_slash_command(
            "selfcheck",
            _selfcheck_handler,
            category="agentteams",
            help_text="运行 AgentTeams 连接自检（l0/l1/l2/all）",
        )

        # #1681 Phase 1：外部纳管 Agent 接入码一键入群（L2 侧使用——
        # 本机 QwenPaw 输入 /join JN-… 即兑换绑定，凭证落本地 600）。
        api.register_slash_command(
            "join",
            _join_handler,
            category="agentteams",
            help_text="外部纳管 Agent 接入码一键入群（/join JN-…）",
        )

        # #1681 Phase 1：启动绑定态检查（本地绑定凭证在位 → 异步拨
        # C-5 验活；结果只记日志，绝不打断宿主启动）。
        from agentteams_connector.routers import join_api

        api.register_startup_hook(
            "agentteams-join-binding-check",
            lambda: join_api.startup_binding_check(),
            priority=260,
        )

        logger.info(
            "AgentTeams QwenPaw Workbench backend registered "
            "(proxy + /selfcheck + sync watcher), version %s",
            __version__,
        )


plugin = AgentTeamsWorkbenchPlugin()
