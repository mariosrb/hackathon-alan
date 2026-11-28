"""Mo's chat route with a scripted Claude: tool loop, status context, meal logging, errors."""
from types import SimpleNamespace

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from glyco.api import create_app
from glyco.chat import MoChat
from glyco.service import GlycoService
from glyco.storage import Storage
from tests.conftest import make_series


def text(t):
    return SimpleNamespace(type="text", text=t)


def tool(name, args, id_="t1"):
    return SimpleNamespace(type="tool_use", name=name, input=args, id=id_)


class FakeClaude:
    """Replays a list of responses and records every request."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.requests = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.requests.append({**kwargs, "messages": list(kwargs["messages"])})  # the loop appends to the same list
        content, stop = self.responses.pop(0)
        return SimpleNamespace(content=content, stop_reason=stop)


@pytest.fixture
def setup(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    app = create_app(settings, service)
    with TestClient(app) as c:
        c.post("/users", json={"id": "u1", "name": "Test", "diabetes_type": "T1D"})
        s = make_series(start=(pd.Timestamp.now() - pd.Timedelta(hours=6)).floor("5min"), hours=6)
        c.post("/users/u1/readings", json={"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)}
                                                        for t, g in s.items()]})
        yield c, app, service


def use_fake(app, service, responses):
    fake = FakeClaude(responses)
    app.state.chat = MoChat(service, client=fake)
    return fake


def test_chat_runs_tools_and_injects_status(setup):
    c, app, service = setup
    fake = use_fake(app, service, [
        ([tool("get_glucose", {"hours": 2})], "tool_use"),
        ([text("Tu es stable 👌\n\nTu as prévu de manger ?")], "end_turn"),
    ])
    r = c.post("/users/u1/chat", json={"messages": [{"from": "mo", "text": "Salut !"}, {"from": "me", "text": "ça va ?"}],
                                       "first_name": "Léa"})
    assert r.status_code == 200, r.text
    assert r.json()["bubbles"] == ["Tu es stable 👌", "Tu as prévu de manger ?"]
    assert r.json()["tools_used"] == ["get_glucose"]

    first = fake.requests[0]["messages"]
    assert first[0]["role"] == "user"  # opening Mo line gets a synthetic user turn before it
    assert first[-1]["content"][0]["text"].startswith("<etat_actuel>")
    assert '"prenom": "Léa"' in first[-1]["content"][0]["text"]
    tool_result = fake.requests[1]["messages"][-1]["content"][0]
    assert tool_result["type"] == "tool_result" and '"readings"' in tool_result["content"]


def test_chat_logs_meal(setup):
    c, app, service = setup
    use_fake(app, service, [
        ([tool("log_meal", {"carbs_g": 70, "description": "pâtes"})], "tool_use"),
        ([text("C'est noté.")], "end_turn"),
    ])
    r = c.post("/users/u1/chat", json={"messages": [{"from": "me", "text": "oui note-le"}]})
    assert r.json()["tools_used"] == ["log_meal"]
    meals = c.get("/users/u1/meals").json()
    assert [m["carbs"] for m in meals] == [70.0]


def test_chat_errors(setup):
    c, app, service = setup
    use_fake(app, service, [])
    assert c.post("/users/nobody/chat", json={"messages": [{"from": "me", "text": "hey"}]}).status_code == 404
    assert c.post("/users/u1/chat", json={"messages": [{"from": "mo", "text": "hey"}]}).status_code == 422
    assert c.post("/users/u1/chat", json={"messages": []}).status_code == 422


def test_chat_without_claude_credentials(setup, monkeypatch):
    c, app, service = setup
    for k in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"):
        monkeypatch.delenv(k, raising=False)
    import anthropic
    app.state.chat = MoChat(service, client=anthropic.Anthropic(api_key=None, auth_token=None))
    r = c.post("/users/u1/chat", json={"messages": [{"from": "me", "text": "ça va ?"}]})
    assert r.status_code == 502  # the app falls back to its scripted answers
    assert "Claude" in r.json()["detail"]
