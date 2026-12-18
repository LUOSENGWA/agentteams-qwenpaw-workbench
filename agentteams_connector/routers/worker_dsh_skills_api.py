# -*- coding: utf-8 -*-
"""Worker DSH 技能域（只读）：适配器按角色投影的角色技能清单。

背景：DSH worker 的「技能」不是配置面（controller surface v3 不声明 skills
face；Controller /workers/{n}/skills 仅支持 qwenpaw worker），而是 TeamHarness
适配器每 turn 从 plugin.yaml 按角色投影到
<worker home>/runtime/dsh-skills/<dir>/SKILL.md 的只读技能根
（cordis.patch.yml 的 skill-filesystem 插件 customSkillDirs 指向该目录）。
本域经 Controller Docker API 代理 docker exec 读固定命令（零注入面）：

- GET /workers/{worker}/dsh-skills
      → {ok, worker, available, root, count, skills:[{dir,name,description}]}

权限：L1 only（docker exec 需 Controller admin 鉴权）。只读，零写路径。
容器名解析复用 runtime_env_api._resolve_container（部署前缀不固定）。
"""
from __future__ import annotations

import re
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from .. import config as config_mod
from ..router import _token_or_none
from .runtime_env_api import _resolve_container
from .upgrade_api import _exec

_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9\-]{0,62}$")
_EXEC_TIMEOUT = 10.0


def _skill_cmd(worker: str) -> str:
    """固定读命令：逐 SKILL.md 取 front-matter 的 name/description。

    worker 名先过 _NAME_RE 再插入（零注入面）；目录不存在时静默返回空。
    """
    root = f"/root/agentteams-fs/agents/{worker}/runtime/dsh-skills"
    return (
        f'd={root}; [ -d "$d" ] || exit 0; '
        'for s in "$d"/*/SKILL.md; do [ -f "$s" ] || continue; '
        'n=$(basename "$(dirname "$s")"); '
        'nm=$(sed -n "s/^name:[[:space:]]*//p" "$s" | head -1); '
        'ds=$(sed -n "s/^description:[[:space:]]*//p" "$s" | head -1); '
        'printf "%s\t%s\t%s\n" "$n" "$nm" "$ds"; done'
    )


def _unquote(value: str) -> str:
    v = value.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in {"'", '"'}:
        return v[1:-1]
    return v


def build_worker_dsh_skills_router() -> APIRouter:
    router = APIRouter()

    @router.get("/workers/{worker}/dsh-skills")
    async def worker_dsh_skills(worker: str) -> Dict[str, Any]:
        """DSH 角色技能清单（只读）。L1 only。"""
        token = _token_or_none(config_mod.load_config())
        if not token:
            raise HTTPException(
                status_code=403,
                detail="需要 Controller 管理员 token（L1）才能读取 Worker 技能",
            )
        worker = (worker or "").strip()
        if not _NAME_RE.match(worker):
            raise HTTPException(status_code=400, detail="worker 名称非法")
        container = await _resolve_container(token, worker)
        if not container:
            raise HTTPException(
                status_code=502,
                detail=f"未找到 Worker {worker} 的容器（Docker 清单无匹配）",
            )
        try:
            _st, raw = await _exec(token, container, _skill_cmd(worker),
                                   timeout=_EXEC_TIMEOUT)
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502, detail=f"读取 Worker 技能失败：{exc}") from exc
        skills: List[Dict[str, str]] = []
        for line in (raw or "").splitlines():
            if not line.strip():
                continue
            parts = line.split("\t")
            if len(parts) < 3:
                continue
            skills.append({
                "dir": parts[0].strip(),
                "name": _unquote(parts[1]),
                "description": _unquote(parts[2]),
            })
        root = f"/root/agentteams-fs/agents/{worker}/runtime/dsh-skills"
        return {
            "ok": True,
            "worker": worker,
            "available": bool(skills),
            "root": root,
            "count": len(skills),
            "skills": skills,
        }

    return router