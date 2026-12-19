import asyncio

from agentteams_connector import task_paging, worker_status


def test_fetch_all_tasks_pages_and_dedupes(monkeypatch):
    calls = []

    async def fake_get(url, token):
        calls.append(url)
        if "offset=0" in url:
            return 200, {
                "tasks": [{"id": "t1"}, {"id": "t2"}],
                "limit": 2,
                "offset": 0,
                "has_more": True,
            }, "p1"
        return 200, {
            "tasks": [{"id": "t2"}, {"id": "t3"}],
            "limit": 2,
            "offset": 2,
            "has_more": False,
        }, "p2"

    monkeypatch.setattr(worker_status, "_ctl_get", fake_get)
    status, data, _text = asyncio.run(
        task_paging.fetch_all_tasks("http://ctl", "tok", project_uid="p/x", limit=2)
    )
    assert status == 200
    assert [t["id"] for t in data["tasks"]] == ["t1", "t2", "t3"]
    assert calls == [
        "http://ctl/api/v1/tasks?project_uid=p%2Fx&limit=2&offset=0",
        "http://ctl/api/v1/tasks?project_uid=p%2Fx&limit=2&offset=2",
    ]


def test_fetch_all_tasks_old_backend_stops_after_first_page(monkeypatch):
    calls = []

    async def fake_get(url, token):
        calls.append(url)
        return 200, {"tasks": [{"id": "t1"}]}, ""

    monkeypatch.setattr(worker_status, "_ctl_get", fake_get)
    status, data, _text = asyncio.run(task_paging.fetch_all_tasks("http://ctl", "tok"))
    assert status == 200
    assert [t["id"] for t in data["tasks"]] == ["t1"]
    assert calls == ["http://ctl/api/v1/tasks?limit=200&offset=0"]


def test_fetch_all_tasks_later_page_failure_drops_partial(monkeypatch):
    async def fake_get(url, token):
        if "offset=0" in url:
            return 200, {
                "tasks": [{"id": "t1"}],
                "limit": 1,
                "offset": 0,
                "has_more": True,
            }, ""
        return 503, {"error": "down"}, "down"

    monkeypatch.setattr(worker_status, "_ctl_get", fake_get)
    status, data, _text = asyncio.run(
        task_paging.fetch_all_tasks("http://ctl", "tok", limit=1)
    )
    assert status == 503
    assert data == {}
