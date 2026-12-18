# -*- coding: utf-8 -*-
"""Regression for the workbench status tool worker_tree shapes.

`_parse_sync_rooms` returns a list, while older callers/tests pass a
`{"teams": [...]}` wrapper. The status tool must accept both.
"""
from __future__ import annotations

from agentteams_connector.tools import _team_lines, _worker_teams


TEAMS = [{"team_name": "deepteam", "workers": [{"worker_name": "w1"}]}]


def test_worker_teams_accepts_list_and_dict():
    assert _worker_teams({"worker_tree": TEAMS}) == TEAMS
    assert _worker_teams({"worker_tree": {"teams": TEAMS}}) == TEAMS
    assert _worker_teams({"worker_tree": "bad"}) == []


def test_team_lines_renders_current_list_shape():
    assert "- deepteam: 1 Worker（w1）" in _team_lines({"worker_tree": TEAMS})
    assert "- deepteam: 1 Worker（w1）" in _team_lines(
        {"worker_tree": {"teams": TEAMS}}
    )
