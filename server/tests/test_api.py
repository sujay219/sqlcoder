import os
import importlib
import pytest
from fastapi.testclient import TestClient


class _DummyTokenizer:
    eos_token_id = 0

    def __call__(self, text, return_tensors="pt"):
        class _Inputs(dict):
            def to(self, device):
                return self

        return _Inputs({"input_ids": None, "attention_mask": None})

    def decode(self, ids, skip_special_tokens=True):
        return "SELECT 1;"


class _DummyModel:
    def to(self, device):
        return self

    def eval(self):
        return self

    def generate(self, **kwargs):
        import torch
        return torch.tensor([[0, 1, 2]])


@pytest.fixture
def app_client(monkeypatch):
    import transformers

    monkeypatch.setattr(transformers.AutoTokenizer, "from_pretrained", lambda *a, **kw: _DummyTokenizer())
    monkeypatch.setattr(transformers.AutoModelForCausalLM, "from_pretrained", lambda *a, **kw: _DummyModel())

    # Import after monkeypatch so module init uses dummies
    server_main = importlib.import_module("server.main")
    client = TestClient(server_main.app)
    return server_main, client


def test_schema_summary_returns_exact_sql(app_client):
    server_main, client = app_client
    schema_path = os.path.join(os.path.dirname(server_main.__file__), "schema.sql")
    with open(schema_path, "r", encoding="utf-8") as f:
        expected = f.read()

    resp = client.get("/schema/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert "schema" in data
    assert data["schema"] == expected


def test_prompt_endpoint_returns_non_empty_string(app_client, monkeypatch):
    server_main, client = app_client

    monkeypatch.setattr(server_main, "generate_sql", lambda prompt: "SELECT 42;")

    resp = client.post("/prompt", json={"prompt": "Find employees earning more than 100000"})
    assert resp.status_code == 200
    data = resp.json()
    assert "result" in data
    assert isinstance(data["result"], str)
    assert data["result"] != ""
