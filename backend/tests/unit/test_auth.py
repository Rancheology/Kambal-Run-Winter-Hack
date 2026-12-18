import hmac

from common import auth


def test_valid_key(monkeypatch):
    monkeypatch.setenv("COORDINATOR_KEY", "secret")
    assert auth.is_coordinator({"x-coordinator-key": "secret"}) is True


def test_wrong_key(monkeypatch):
    monkeypatch.setenv("COORDINATOR_KEY", "secret")
    assert auth.is_coordinator({"x-coordinator-key": "nope"}) is False


def test_missing_header(monkeypatch):
    monkeypatch.setenv("COORDINATOR_KEY", "secret")
    assert auth.is_coordinator({}) is False


def test_empty_env_never_matches(monkeypatch):
    monkeypatch.setenv("COORDINATOR_KEY", "")
    assert auth.is_coordinator({"x-coordinator-key": ""}) is False
    assert auth.is_coordinator({}) is False


def test_uses_compare_digest(monkeypatch):
    monkeypatch.setenv("COORDINATOR_KEY", "secret")
    calls = []
    real = hmac.compare_digest

    def spy(a, b):
        calls.append((a, b))
        return real(a, b)

    monkeypatch.setattr(hmac, "compare_digest", spy)
    assert auth.is_coordinator({"x-coordinator-key": "secret"}) is True
    assert calls, "hmac.compare_digest was not used"
