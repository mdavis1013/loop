"""
Tests for GET /api/places/<id>/details. Google is faked, so no API calls are made.

Run from the backend/ folder with the venv active:
    python -m pytest -v tests/test_place_details.py
"""
import os

# Must be set BEFORE the app is created so the engine binds to the test DB.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg2://loop_user@localhost:5432/loop_test"
)

import pytest

from app import create_app
from app import places as places_module


class FakeResponse:
    def __init__(self, status_code=200, payload=None):
        self.status_code = status_code
        self._payload = payload or {}

    def json(self):
        return self._payload


@pytest.fixture(scope="module")
def client():
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


@pytest.fixture(autouse=True)
def api_key(monkeypatch):
    monkeypatch.setenv("GOOGLE_PLACES_API_KEY", "test-key")


def test_invalid_place_id_returns_404(client):
    res = client.get("/api/places/bad.id/details")
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"


def test_details_are_mapped_and_cached(client, monkeypatch):
    payload = {
        "nationalPhoneNumber": "(352) 555-0100",
        "websiteUri": "https://example.com",
        "regularOpeningHours": {"weekdayDescriptions": ["Monday: 9 AM - 5 PM"]},
        "rating": 4.5,
        "userRatingCount": 120,
        "editorialSummary": {"text": "A nice spot."},
        "googleMapsUri": "https://maps.google.com/?cid=1",
    }
    monkeypatch.setattr(places_module.requests, "get", lambda *a, **k: FakeResponse(200, payload))

    res = client.get("/api/places/success-place/details")
    assert res.status_code == 200
    details = res.get_json()["details"]
    assert details["phone"] == "(352) 555-0100"
    assert details["website"] == "https://example.com"
    assert details["hours"] == ["Monday: 9 AM - 5 PM"]
    assert details["googleRating"] == 4.5
    assert details["googleRatingCount"] == 120
    assert details["summary"] == "A nice spot."
    assert details["mapsUrl"] == "https://maps.google.com/?cid=1"

    # Second call must come from the cache, not Google.
    def boom(*args, **kwargs):
        raise AssertionError("Google should not be called again")

    monkeypatch.setattr(places_module.requests, "get", boom)
    assert client.get("/api/places/success-place/details").status_code == 200


def test_missing_fields_become_empty_values(client, monkeypatch):
    monkeypatch.setattr(places_module.requests, "get", lambda *a, **k: FakeResponse(200, {}))
    details = client.get("/api/places/sparse-place/details").get_json()["details"]
    assert details["hours"] == []
    assert details["phone"] is None
    assert details["summary"] is None


def test_google_404_returns_404(client, monkeypatch):
    monkeypatch.setattr(places_module.requests, "get", lambda *a, **k: FakeResponse(404))
    res = client.get("/api/places/unknown-place/details")
    assert res.status_code == 404


def test_google_error_returns_502(client, monkeypatch):
    monkeypatch.setattr(places_module.requests, "get", lambda *a, **k: FakeResponse(500))
    res = client.get("/api/places/broken-place/details")
    assert res.status_code == 502
    assert res.get_json()["error"] == "bad_gateway"


def test_network_failure_returns_502(client, monkeypatch):
    def fail(*args, **kwargs):
        raise places_module.requests.RequestException("network down")

    monkeypatch.setattr(places_module.requests, "get", fail)
    res = client.get("/api/places/offline-place/details")
    assert res.status_code == 502