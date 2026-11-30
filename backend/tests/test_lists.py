"""
Tests for the saved lists API (collections).

Run from the backend/ folder with the venv active:
    python -m pytest -v tests/test_lists.py

Uses the SEPARATE test database (never the shared Supabase one).
"""
import os

# Must be set BEFORE the app is created so the engine binds to the test DB.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg2://loop_user@localhost:5432/loop_test"
)

import pytest

from app import create_app
from app.extensions import db
from app.models import ListItem, Place, SavedList

PASSWORD = "Pass1234!"
PLACE = {
    "name": "Test Cafe",
    "address": "1 Main St",
    "location": {"lat": 29.65, "lng": -82.32},
}


@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True

    # Safety net: refuse to wipe anything that isn't clearly a test database.
    uri = str(app.config["SQLALCHEMY_DATABASE_URI"])
    assert "test" in uri, f"Refusing to run tests against non-test DB: {uri}"
    return app


@pytest.fixture()
def client(app):
    with app.app_context():
        db.drop_all()
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


# ----------------------------------------------------------------- helpers

def signup(client, email="maria@test.com"):
    res = client.post("/api/auth/register", json={"email": email, "password": PASSWORD})
    return res.get_json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def make_list(client, token, title="Date night"):
    return client.post("/api/lists", json={"title": title}, headers=auth(token))


def list_id_of(client, token, title="Date night"):
    return make_list(client, token, title).get_json()["list"]["id"]


def add_place(client, token, list_id, gid="place-1", place=PLACE):
    body = {"google_place_id": gid}
    if place is not None:
        body["place"] = place
    return client.post(f"/api/lists/{list_id}/places", json=body, headers=auth(token))


# ------------------------------------------------------------ login needed

@pytest.mark.parametrize(
    "method,path",
    [
        ("post", "/api/lists"),
        ("get", "/api/lists"),
        ("get", "/api/lists/some-id"),
        ("post", "/api/lists/some-id/places"),
        ("delete", "/api/lists/some-id/places/place-1"),
        ("delete", "/api/lists/some-id"),
    ],
)
def test_every_route_requires_login(client, method, path):
    res = getattr(client, method)(path)
    assert res.status_code == 401


# ------------------------------------------------------------- create list

def test_create_list_success(client):
    res = make_list(client, signup(client), "  Date night  ")
    assert res.status_code == 201
    created = res.get_json()["list"]
    assert created["title"] == "Date night"
    assert created["place_count"] == 0
    assert SavedList.query.count() == 1


@pytest.mark.parametrize("bad_title", ["", "   ", 123, None, "x" * 101])
def test_create_list_invalid_title_returns_400(client, bad_title):
    res = client.post(
        "/api/lists", json={"title": bad_title}, headers=auth(signup(client))
    )
    assert res.status_code == 400
    assert res.get_json()["error"] == "invalid_name"
    assert SavedList.query.count() == 0


def test_create_list_without_body_returns_400(client):
    res = client.post("/api/lists", headers=auth(signup(client)))
    assert res.status_code == 400
    assert res.get_json()["error"] == "invalid_name"


# ------------------------------------------------------------ get my lists

def test_get_my_lists_only_returns_own_lists_with_place_count(client):
    maria = signup(client, "maria@test.com")
    sam = signup(client, "sam@test.com")

    coffee = list_id_of(client, maria, "Coffee crawl")
    list_id_of(client, maria, "Empty list")
    list_id_of(client, sam, "Sam's list")
    add_place(client, maria, coffee)

    lists = client.get("/api/lists", headers=auth(maria)).get_json()["lists"]
    assert {entry["title"] for entry in lists} == {"Coffee crawl", "Empty list"}
    counts = {entry["title"]: entry["place_count"] for entry in lists}
    assert counts == {"Coffee crawl": 1, "Empty list": 0}


# ------------------------------------------------------------ get one list

def test_get_list_returns_places(client):
    token = signup(client)
    list_id = list_id_of(client, token)
    add_place(client, token, list_id)

    res = client.get(f"/api/lists/{list_id}", headers=auth(token))
    assert res.status_code == 200
    saved = res.get_json()["list"]
    assert saved["place_count"] == 1
    assert saved["places"][0]["id"] == "place-1"
    assert saved["places"][0]["name"] == "Test Cafe"
    assert saved["places"][0]["location"] == {"lat": 29.65, "lng": -82.32}


def test_get_missing_list_returns_404(client):
    res = client.get("/api/lists/does-not-exist", headers=auth(signup(client)))
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"


def test_get_someone_elses_list_returns_404(client):
    list_id = list_id_of(client, signup(client, "maria@test.com"))
    res = client.get(f"/api/lists/{list_id}", headers=auth(signup(client, "sam@test.com")))
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"


# --------------------------------------------------------------- add place

def test_add_place_creates_place_on_first_use(client):
    token = signup(client)
    list_id = list_id_of(client, token)

    res = add_place(client, token, list_id)
    assert res.status_code == 201
    assert res.get_json()["list"]["place_count"] == 1
    assert Place.query.filter_by(google_place_id="place-1").count() == 1
    assert ListItem.query.count() == 1


def test_add_existing_place_without_details_works(client):
    token = signup(client)
    first = list_id_of(client, token, "First")
    second = list_id_of(client, token, "Second")
    add_place(client, token, first)

    res = add_place(client, token, second, place=None)
    assert res.status_code == 201
    assert Place.query.count() == 1


def test_add_duplicate_place_returns_409(client):
    token = signup(client)
    list_id = list_id_of(client, token)
    add_place(client, token, list_id)

    res = add_place(client, token, list_id)
    assert res.status_code == 409
    assert res.get_json()["error"] == "already_in_list"
    assert ListItem.query.count() == 1


def test_add_new_place_without_details_returns_400(client):
    token = signup(client)
    list_id = list_id_of(client, token)

    res = add_place(client, token, list_id, place=None)
    assert res.status_code == 400
    assert res.get_json()["error"] == "place_required"
    assert Place.query.count() == 0


def test_add_place_without_google_place_id_returns_400(client):
    token = signup(client)
    list_id = list_id_of(client, token)

    res = client.post(
        f"/api/lists/{list_id}/places", json={"place": PLACE}, headers=auth(token)
    )
    assert res.status_code == 400
    assert res.get_json()["error"] == "place_required"


def test_add_place_to_someone_elses_list_returns_404(client):
    list_id = list_id_of(client, signup(client, "maria@test.com"))
    res = add_place(client, signup(client, "sam@test.com"), list_id)
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"
    assert ListItem.query.count() == 0


def test_same_place_can_be_in_two_lists(client):
    token = signup(client)
    first = list_id_of(client, token, "First")
    second = list_id_of(client, token, "Second")

    assert add_place(client, token, first).status_code == 201
    assert add_place(client, token, second).status_code == 201
    assert ListItem.query.count() == 2
    assert Place.query.count() == 1


# ------------------------------------------------------------ remove place

def test_remove_place_success(client):
    token = signup(client)
    list_id = list_id_of(client, token)
    add_place(client, token, list_id)

    res = client.delete(f"/api/lists/{list_id}/places/place-1", headers=auth(token))
    assert res.status_code == 200
    assert res.get_json()["list"]["place_count"] == 0
    assert ListItem.query.count() == 0


def test_remove_place_not_in_list_returns_404(client):
    token = signup(client)
    first = list_id_of(client, token, "First")
    second = list_id_of(client, token, "Second")
    add_place(client, token, first)

    res = client.delete(f"/api/lists/{second}/places/place-1", headers=auth(token))
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"


def test_remove_unknown_place_returns_404(client):
    token = signup(client)
    list_id = list_id_of(client, token)

    res = client.delete(f"/api/lists/{list_id}/places/nope", headers=auth(token))
    assert res.status_code == 404


def test_remove_place_from_someone_elses_list_returns_404(client):
    maria = signup(client, "maria@test.com")
    list_id = list_id_of(client, maria)
    add_place(client, maria, list_id)

    res = client.delete(
        f"/api/lists/{list_id}/places/place-1",
        headers=auth(signup(client, "sam@test.com")),
    )
    assert res.status_code == 404
    assert ListItem.query.count() == 1


# ------------------------------------------------------------- delete list

def test_delete_list_removes_list_and_its_places(client):
    token = signup(client)
    list_id = list_id_of(client, token)
    add_place(client, token, list_id)

    res = client.delete(f"/api/lists/{list_id}", headers=auth(token))
    assert res.status_code == 200
    assert res.get_json() == {"message": "deleted"}
    assert SavedList.query.count() == 0
    assert ListItem.query.count() == 0
    assert Place.query.count() == 1  # the place itself stays


def test_delete_someone_elses_list_returns_404(client):
    list_id = list_id_of(client, signup(client, "maria@test.com"))
    res = client.delete(
        f"/api/lists/{list_id}", headers=auth(signup(client, "sam@test.com"))
    )
    assert res.status_code == 404
    assert SavedList.query.count() == 1


def test_delete_missing_list_returns_404(client):
    res = client.delete("/api/lists/nope", headers=auth(signup(client)))
    assert res.status_code == 404