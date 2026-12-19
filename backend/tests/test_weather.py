import io
import json
import types
import urllib.error

import pytest

from api import handler as h

KEY = "weather-secret-key"
OWM = {"main": {"temp": 4.26, "feels_like": 1.04}, "weather": [{"description": "haze"}], "dt": 1766000000}
EVENT = {"routeKey": "GET /weather"}


@pytest.fixture(autouse=True)
def _fresh(monkeypatch):
    monkeypatch.setitem(h._weather, "body", None)
    monkeypatch.setitem(h._weather, "at", 0.0)
    monkeypatch.setenv("WEATHER_API_KEY", KEY)


def _resp(d):
    return io.BytesIO(json.dumps(d).encode())


def test_200_shape_and_rounding(monkeypatch):
    monkeypatch.setattr(h.urllib.request, "urlopen", lambda *a, **k: _resp(OWM))
    r = h.handler(EVENT, None)
    assert r["statusCode"] == 200
    assert json.loads(r["body"]) == {
        "city": "Delhi", "tempC": 4.3, "feelsLikeC": 1.0, "description": "haze",
        "updatedAt": "2025-12-17T19:33:20+00:00",
    }
    assert KEY not in r["body"]


def test_cache_hit(monkeypatch):
    calls = []
    monkeypatch.setattr(h.urllib.request, "urlopen", lambda *a, **k: calls.append(1) or _resp(OWM))
    h.handler(EVENT, None)
    h.handler(EVENT, None)
    assert len(calls) == 1


def test_missing_key_503(monkeypatch):
    monkeypatch.setenv("WEATHER_API_KEY", "")
    r = h.handler(EVENT, None)
    assert r["statusCode"] == 503
    assert json.loads(r["body"])["error"]["code"] == "WEATHER_UNAVAILABLE"


@pytest.mark.parametrize("exc", [urllib.error.URLError("x"), TimeoutError()])
def test_upstream_failure_503(monkeypatch, exc):
    def boom(*a, **k):
        raise exc

    monkeypatch.setattr(h.urllib.request, "urlopen", boom)
    r = h.handler(EVENT, None)
    assert r["statusCode"] == 503
    assert KEY not in r["body"]


class Clock:
    def __init__(self, monkeypatch):
        self.t = 1000.0
        monkeypatch.setattr(h, "time", types.SimpleNamespace(monotonic=lambda: self.t))


def _counting(monkeypatch, fn=None):
    calls = []

    def fake(*a, **k):
        calls.append((a, k))
        return fn() if fn else _resp(OWM)

    monkeypatch.setattr(h.urllib.request, "urlopen", fake)
    return calls


def test_outgoing_request(monkeypatch):
    calls = _counting(monkeypatch)
    h.handler(EVENT, None)
    (args, kwargs), = calls
    req = args[0] if args else kwargs["url"]
    url = req if isinstance(req, str) else req.full_url
    for part in ("lat=28.6139", "lon=77.2090", "units=metric", f"appid={KEY}"):
        assert part in url
    timeout = kwargs.get("timeout", args[2] if len(args) > 2 else None)
    assert timeout == 3


def test_cache_expiry(monkeypatch):
    clock = Clock(monkeypatch)
    calls = _counting(monkeypatch)
    h.handler(EVENT, None)
    clock.t += 599
    h.handler(EVENT, None)
    assert len(calls) == 1
    clock.t += 2  # now 601 s after the fetch
    assert h.handler(EVENT, None)["statusCode"] == 200
    assert len(calls) == 2


def test_failure_after_expiry_is_503_not_stale(monkeypatch):
    clock = Clock(monkeypatch)
    _counting(monkeypatch)
    assert h.handler(EVENT, None)["statusCode"] == 200
    clock.t += 601

    def boom(*a, **k):
        raise urllib.error.URLError("down")

    monkeypatch.setattr(h.urllib.request, "urlopen", boom)
    r = h.handler(EVENT, None)
    assert r["statusCode"] == 503
    assert json.loads(r["body"])["error"]["code"] == "WEATHER_UNAVAILABLE"


@pytest.mark.parametrize("body", [{}, {"main": {}}, {"main": {"temp": 1, "feels_like": 1}, "weather": [], "dt": 1}])
def test_malformed_body_503(monkeypatch, body):
    monkeypatch.setattr(h.urllib.request, "urlopen", lambda *a, **k: _resp(body))
    r = h.handler(EVENT, None)
    assert r["statusCode"] == 503
    assert json.loads(r["body"])["error"]["code"] == "WEATHER_UNAVAILABLE"
    assert h._weather["body"] is None  # bad result is not cached


def test_httperror_with_key_never_leaks(monkeypatch, capsys, caplog):
    def boom(*a, **k):
        raise urllib.error.HTTPError(f"https://x/?appid={KEY}", 401, f"bad appid={KEY}", {}, None)

    monkeypatch.setattr(h.urllib.request, "urlopen", boom)
    caplog.set_level(0)
    r = h.handler(EVENT, None)
    out = capsys.readouterr()
    assert r["statusCode"] == 503
    assert json.loads(r["body"])["error"]["code"] == "WEATHER_UNAVAILABLE"
    assert KEY not in r["body"] + out.out + out.err + caplog.text


def test_missing_key_does_not_call_upstream(monkeypatch):
    monkeypatch.delenv("WEATHER_API_KEY")
    calls = _counting(monkeypatch)
    assert h.handler(EVENT, None)["statusCode"] == 503
    assert calls == []
