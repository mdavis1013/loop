"""
Saved lists ("collections"): create, list, view, add/remove places, delete.
All routes need a login, and a user can only see and change their own lists.
"""
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from .auth import token_required
from .extensions import db
from .models import ListItem, Place, SavedList
from .reviews import _error, _place_from_payload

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
# 200 {"lists": [{id, title, place_count}, ...]}  (only the current user's)
@lists_bp.get("/lists")
@token_required
def get_my_lists():
    saved_lists = SavedList.query.filter_by(user_id = request.current_user.id).all()
    return jsonify({
        "lists": [_list_dict(saved_list) for saved_list in saved_lists]
    }), 200


# GET /api/lists/<list_id>
# 200 {"list": {id, title, place_count, places: [...]}}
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
# 409 already_in_list: place is already in this list
@lists_bp.post("/lists/<list_id>/places")
@token_required
def add_place(list_id):
    saved_list = _get_own_list(list_id)
    if saved_list is None:
        return _error("List missing or not yours.", 404, "not_found")

    data = request.get_json(silent=True) or {}
    google_place_id = data.get("google_place_id")
    if not isinstance(google_place_id, str) or not google_place_id.strip():
        return _error("google_place_id is required.", 400, "place_required")
    google_place_id = google_place_id.strip()

    place = Place.query.filter_by(google_place_id=google_place_id).first()
    if place is None:
        place = _place_from_payload(google_place_id, data.get("place"))
        if place is None:
            return _error(
                "Place details are required the first time a place is saved.",
                400,
                "place_required",
            )
                db.session.add(place)
                try:
                    db.session.flush()
                except SQLAlchemyError:
                    db.session.rollback()
                    return _error("Could not save the place.", 500, "server_error")

    already_saved = ListItem.query.filter_by(
        list_id=saved_list.id, place_id=place.id
    ).first()
    if already_saved is not None:
        return _error("This place is already in the list.", 409, "already_in_list")

    db.session.add(ListItem(list_id=saved_list.id, place_id=place.id))
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _error("This place is already in the list.", 409, "already_in_list")
    except SQLAlchemyError:
        db.session.rollback()
        return _error("Could not save the place.", 500, "server_error")

    return jsonify({"list": _list_dict(saved_list, include_places=True)}), 201


# DELETE /api/lists/<list_id>/places/<google_place_id>
# 200 {"list": {...with places}}
# 404 not_found: list not yours, place unknown, or place not in this list
@lists_bp.delete("/lists/<list_id>/places/<google_place_id>")
@token_required
def remove_place(list_id, google_place_id):
    saved_list = _get_own_list(list_id)
    if saved_list is None:
        return _error("List missing or not yours.", 404, "not_found")

    place = Place.query.filter_by(google_place_id=google_place_id).first()
    item = None
    if place is not None:
        item = ListItem.query.filter_by(
            list_id=saved_list.id, place_id=place.id
        ).first()
    if item is None:
        return _error("That place is not in this list.", 404, "not_found")

    db.session.delete(item)
    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return _error("Could not remove the place.", 500, "server_error")

    return jsonify({"list": _list_dict(saved_list, include_places=True)}), 200


# DELETE /api/lists/<list_id>
# 200 {"message": "deleted"}
# 404 not_found: missing or not yours
# The list's items are deleted with it (cascade on SavedList.items).
@lists_bp.delete("/lists/<list_id>")
@token_required
def delete_list(list_id):
    saved_list = _get_own_list(list_id)
    if saved_list is None:
        return _error("List missing or not yours.", 404, "not_found")

    db.session.delete(saved_list)
    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return _error("Could not delete the list.", 500, "server_error")

    return jsonify({"message": "deleted"}), 200