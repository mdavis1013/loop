"""
TEMPLATE for backend/app/lists.py (saved lists / "Add to Collection").

How to use: fill in every TODO by copying the matching piece from backend/app/reviews.py.
The structure, status codes, and error codes below are the spec, so keep them as written.

Check backend/app/models.py first. The names below are assumptions:
    SavedList: id, user_id, title
    ListItem:  id, list_id, place   (unique on list_id + place_id)
    Place:     id, google_place_id, name, address, latitude, longitude, category
If a column is named differently, use the real name.

Register it in backend/app/__init__.py next to reviews_bp:
    from .lists import lists_bp
    app.register_blueprint(lists_bp, url_prefix="/api")
"""
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from .auth import token_required
from .extensions import db
from .models import ListItem, Place, SavedList
from .reviews import _error, _place_from_payload

# TODO: reuse the helpers from reviews.py instead of rewriting them.
# Either import them (from .reviews import _error, _place_from_payload)
# or copy them over. _place_from_payload creates the Place row on first use
# from the request's "place" payload.

lists_bp = Blueprint("lists", __name__)
MAX_TITLE_LEN = 100


def _list_dict(saved_list, include_places=False):
    """Shape returned to the frontend."""
    items = ListItem.query.filter_by(list_id=saved_list.id).all()
    data = {
        "id": saved_list.id,
        "title": saved_list.title,
        "place_count": len(items),
    }
    if include_places:
        places = []
        for item in items:
            place = db.session.get(Place, item.place_id)
            places.append({
                "id": place.google_place_id,
                "name": place.name,
                "address": place.address,
                "category": place.category,
                "location": {"lat": place.latitude, "lng": place.longitude},
            })
        data["places"] = places
    return data


def _get_own_list(list_id):
    """Return the current user's list, or None.
    Someone else's list counts as not found (404), so ids can't be probed."""
    saved_list = db.session.get(SavedList, list_id)
    if saved_list is None or saved_list.user_id != request.current_user.id:
        return None
    return saved_list


# POST /api/lists   body: {"title": "Date night"}
# 201 {"list": {...}}
# 400 invalid_name: missing, not a string, blank, or longer than 100 chars
@lists_bp.post("/lists")
@token_required
def create_list():
    data = request.get_json(silent = True) or {}
    title = data.get("title")

    #title validation
    if not isinstance(title, str):
        return _error("Name is not a string", 400, "invalid_name")
    elif len(title.strip()) == 0:
        return _error("Missing name", 400, "invalid_name")
    elif len(title.strip()) > MAX_TITLE_LEN:
        return _error(
            f"Title must be at most {MAX_TITLE_LEN} characters.", 400, "invalid_name"
        )
    title = title.strip()
    saved_list = SavedList(user_id = request.current_user.id, title = title)

    db.session.add(saved_list)

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _error("Could not save the list", 500, "server_error")


    return jsonify({"list": _list_dict(saved_list)}), 201


# GET /api/lists
# 200 {"lists": [{id, name, place_count}, ...]}  (only the current user's)
@lists_bp.get("/lists")
@token_required
def get_my_lists():
    saved_lists = SavedList.query.filter_by(user_id = request.current_user.id).all()

    return jsonify({
        "lists": [_list_dict(saved_list) for saved_list in saved_lists]
    }), 200

# GET /api/lists/<list_id>
# 200 {"list": {id, name, place_count, places: [...]}}
# 404 not_found: missing or not yours
@lists_bp.get("/lists/<list_id>")
@token_required
def get_list(list_id):
    saved_list = _get_own_list(list_id)
    if saved_list is None:
        return _error("List missing or not yours.", 404, "not_found")

    return jsonify({
        "list": _list_dict(saved_list, include_places = True)
    }), 200


# POST /api/lists/<list_id>/places
# body: {"google_place_id": "ChIJ...", "place": {"name", "address", "location": {"lat", "lng"}}}
# 201 {"list": {...with places}}
# 404 not_found: list missing or not yours
# 400 place_required: place is new and no place payload was sent (same rule as reviews)
# 409 already_in_list: place is already in this list (catch IntegrityError, then rollback)
@lists_bp.post("/lists/<list_id>/places")
@token_required
def add_place(list_id):
    # TODO: find the Place by google_place_id, or create it the same way reviews.py does,
    # then add ListItem(list_id=..., place_id=...)
    return _error("Not implemented yet", 501, "not_implemented")


# DELETE /api/lists/<list_id>/places/<google_place_id>
# 200 {"list": {...with places}}
# 404 not_found: list not yours, place unknown, or place not in this list
@lists_bp.delete("/lists/<list_id>/places/<google_place_id>")
@token_required
def remove_place(list_id, google_place_id):
    # TODO
    return _error("Not implemented yet", 501, "not_implemented")


# DELETE /api/lists/<list_id>
# 200 {"message": "deleted"}
# 404 not_found: missing or not yours
# Delete the list's ListItem rows first, then the list.
@lists_bp.delete("/lists/<list_id>")
@token_required
def delete_list(list_id):
    # TODO
    return _error("Not implemented yet", 501, "not_implemented")


# ----------------------------------------------------------------------
# TESTS to write in backend/tests/test_lists.py (copy test_reviews.py's
# app/client fixtures and the signup/auth helpers):
#  - every route returns 401 without a token
#  - create list: success, blank name 400, name over 100 chars 400
#  - get my lists: only returns the current user's lists, with place_count
#  - get one list: 404 for a missing list, 404 for someone else's list
#  - add place: 201 creates the Place on first use, 409 on duplicate,
#    400 place_required, 404 for someone else's list
#  - remove place: success, 404 when the place isn't in the list
#  - delete list: success, 404 for someone else's list, and the list's
#    places are gone afterwards
#  - the same place can be in two different lists
# ----------------------------------------------------------------------
