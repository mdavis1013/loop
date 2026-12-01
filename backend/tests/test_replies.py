"""
Tests for review replies: POST /api/reviews/<review_id>/replies.

Run from backend/ with the venv active:
    python -m pytest -v tests/test_replies.py
"""
import pytest

from tests.test_reviews import PASSWORD, app, auth, client, post_review, signup  # noqa: F401


def signup_as(client, email, role, name=None):
    body = {"email": email, "password": PASSWORD, "role": role}
    if name:
        body["name"] = name
    return client.post("/api/auth/register", json=body).get_json()["token"]


def make_review(client):
    """A review written by one member; returns (review_id, author_token)."""
    token = signup(client, "author@test.com", name="Author")
    review_id = post_review(client, token).get_json()["review"]["id"]
    return review_id, token


def reply(client, token, review_id, body="Thanks for sharing!"):
    return client.post(
        f"/api/reviews/{review_id}/replies",
        json={"body": body},
        headers=auth(token),
    )


def test_reply_requires_login(client):
    review_id, _ = make_review(client)
    res = client.post(f"/api/reviews/{review_id}/replies", json={"body": "hi"})
    assert res.status_code == 401


def test_reply_to_unknown_review_returns_404(client):
    token = signup(client, "replier@test.com")
    res = reply(client, token, "no-such-review")
    assert res.status_code == 404
    assert res.get_json()["error"] == "not_found"


@pytest.mark.parametrize("body", ["", "   ", None, 123])
def test_reply_with_invalid_body_returns_400(client, body):
    review_id, _ = make_review(client)
    token = signup(client, "replier@test.com")
    res = reply(client, token, review_id, body=body)
    assert res.status_code == 400
    assert res.get_json()["error"] == "invalid_reply"


def test_reply_over_1000_characters_returns_400(client):
    review_id, _ = make_review(client)
    token = signup(client, "replier@test.com")
    res = reply(client, token, review_id, body="x" * 1001)
    assert res.status_code == 400
    assert res.get_json()["error"] == "invalid_reply"


def test_reply_success_returns_public_shape(client):
    review_id, _ = make_review(client)
    token = signup(client, "replier@test.com", name="Replier")
    res = reply(client, token, review_id, body="  Agreed!  ")
    assert res.status_code == 201
    data = res.get_json()["reply"]
    assert data["body"] == "Agreed!"
    assert data["author_name"] == "Replier"
    assert data["author_role"] == "member"
    assert data["review_id"] == review_id
    assert "email" not in str(data)


def test_reply_without_name_shows_loop_member(client):
    review_id, _ = make_review(client)
    token = signup(client, "noname@test.com")
    res = reply(client, token, review_id)
    assert res.get_json()["reply"]["author_name"] == "Loop member"


def test_business_owner_reply_shows_role(client):
    review_id, _ = make_review(client)
    token = signup_as(client, "owner@test.com", "business_owner", name="Cafe Owner")
    res = reply(client, token, review_id)
    assert res.status_code == 201
    assert res.get_json()["reply"]["author_role"] == "business_owner"


def test_replies_appear_in_review_list_oldest_first(client):
    review_id, _ = make_review(client)
    token = signup(client, "replier@test.com", name="Replier")
    reply(client, token, review_id, body="first")
    reply(client, token, review_id, body="second")

    res = client.get("/api/places/place-1/reviews")
    replies = res.get_json()["reviews"][0]["replies"]
    assert [r["body"] for r in replies] == ["first", "second"]


def test_review_without_replies_has_empty_list(client):
    make_review(client)
    res = client.get("/api/places/place-1/reviews")
    assert res.get_json()["reviews"][0]["replies"] == []