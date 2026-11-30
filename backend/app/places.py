"""
Places search proxy.
Based on backend_flask.py, moved into a Blueprint so it runs
inside create_app (flask run and the tests only use that factory).
"""
import os
import re
import requests
from flask import Blueprint, jsonify, request
from sqlalchemy import func


from .extensions import cache, db
from .models import Place, Review

places_bp = Blueprint("places", __name__)

# When True, return mock data and never call Google.
demo_status = False

MOCK_PLACES = [
    {
      "category": "American Restaurant",
      "displayName": "The TOP",
      "formattedAddress": "30 N Main St, Gainesville, FL 32601, USA",
      "id": "ChIJ2-LhlIyj6IgRQ8m7dbD2M2I",
      "location": {
        "lat": 29.652562399999994,
        "lng": -82.3252783
      },
      "primaryType": "american_restaurant",
      "types": [
        "american_restaurant",
        "vegan_restaurant",
        "vegetarian_restaurant",
        "restaurant",
        "food",
        "point_of_interest",
        "establishment"
      ]
    },
    {
      "category": "Restaurant",
      "displayName": "Mom's OG",
      "formattedAddress": "1017 W University Ave, Gainesville, FL 32601, USA",
      "id": "ChIJmZH-14Kj6IgR_cTSYvvHbfg",
      "location": {
        "lat": 29.6518473,
        "lng": -82.33580979999999
      },
      "primaryType": "restaurant",
      "types": [
        "restaurant",
        "food",
        "point_of_interest",
        "establishment"
      ]
    },
    {
      "category": "Restaurant",
      "displayName": "Cantina Añejo",
      "formattedAddress": "1680 W University Ave Ste 10, Gainesville, FL 32603, USA",
      "id": "ChIJCWUjSeSj6IgRyfGXNw8Atdw",
      "location": {
        "lat": 29.652231399999998,
        "lng": -82.34440810000001
      },
      "primaryType": "restaurant",
      "types": [
        "restaurant",
        "taco_restaurant",
        "mexican_restaurant",
        "event_venue",
        "bar",
        "food",
        "point_of_interest",
        "establishment"
      ]
    },
    {
      "category": "Fusion Restaurant",
      "displayName": "The Dunbar",
      "formattedAddress": "732 NW 4th St, Gainesville, FL 32601, USA",
      "id": "ChIJl-EDM7Oj6IgR9TfspMN0vAY",
      "location": {
        "lat": 29.6588477,
        "lng": -82.3289583
      },
      "primaryType": "fusion_restaurant",
      "types": [
        "fusion_restaurant",
        "restaurant",
        "food",
        "point_of_interest",
        "establishment"
      ]
    },
    {
      "category": "Restaurant",
      "displayName": "Spurrier's Gridiron Grille",
      "formattedAddress": "4860 Steve Spurrier Way, Gainesville, FL 32608, USA",
      "id": "ChIJCQWagjCj6IgRrl321v-25OE",
      "location": {
        "lat": 29.624412200000002,
        "lng": -82.39522819999999
      },
      "primaryType": "restaurant",
      "types": [
        "restaurant",
        "food",
        "point_of_interest",
        "establishment"
      ]
    }
]


def _add_review_summaries(places):
    """Attach Loop review stats to each place (not cached, so it stays fresh)."""
    ids = [p["id"] for p in places if p.get("id")]
    if not ids:
        return places
    rows = (
        db.session.query(
            Place.google_place_id, func.count(Review.id), func.avg(Review.rating)
        )
        .join(Review, Review.place_id == Place.id)
        .filter(Place.google_place_id.in_(ids))
        .group_by(Place.google_place_id)
        .all()
    )
    stats = {gid: (count, float(avg)) for gid, count, avg in rows}
    return [
        {
            **p,
            "reviewCount": stats.get(p["id"], (0, None))[0],
            "averageRating": stats.get(p["id"], (0, None))[1],
        }
        for p in places
    ]


@places_bp.get("/search")
def search_places():
    query = (request.args.get("query") or "").strip()
    if not query:
        return jsonify({"error": "bad_request", "message": "Query required"}), 400

    if demo_status:
        return jsonify({"places": _add_review_summaries([
            {**p, "name": p["displayName"], "address": p["formattedAddress"]}
            for p in MOCK_PLACES
        ])})

    base_query = " ".join(query.upper().split())
    cache_key = "places_search:" + base_query
    cache_val = cache.get(cache_key)

    # returns stored request if query exists in cache
    if cache_val is not None:
        return jsonify({"places": _add_review_summaries(cache_val["places"])})

    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        return jsonify({"error": "server_error", "message": "Places API key not set"}), 500

    try:
        resp = requests.post(
            "https://places.googleapis.com/v1/places:searchText",
            headers={
                "X-Goog-Api-Key": api_key,
                "X-Goog-FieldMask": (
                    "places.id,"
                    "places.displayName,"
                    "places.formattedAddress,"
                    "places.location,"
                    "places.primaryType,"
                    "places.primaryTypeDisplayName,"
                    "places.types"
                ),
            },
            json={"textQuery": query, "pageSize": 20},
            timeout=5,
        )
        resp.raise_for_status()
    except requests.RequestException:
        return jsonify({"error": "bad_gateway", "message": "Places lookup failed"}), 502

    places = [
        {
            "id": p.get("id"),
            "name": (p.get("displayName") or {}).get("text"),
            "address": p.get("formattedAddress"),
            "displayName": (p.get("displayName") or {}).get("text"),
            "formattedAddress": p.get("formattedAddress"),
            "location": {
                "lat": (p.get("location") or {}).get("latitude"),
                "lng": (p.get("location") or {}).get("longitude"),
            },
            "primaryType": p.get("primaryType"),
            "category": (p.get("primaryTypeDisplayName") or {}).get("text"),
            "types": p.get("types", []),
        }
        for p in resp.json().get("places", [])
    ]

    # caching query results (without review stats, those are added fresh each time)
    cache.set(cache_key, {"places": places})
    return jsonify({"places": _add_review_summaries(places)})

@places_bp.get("/autocomplete")
def autocomplete_places():
    text = " ".join((request.args.get("input") or "").split())
    if len(text) < 2:
        return jsonify({"suggestions": []})

    cache_key = "places_autocomplete:" + text.lower()
    cached = cache.get(cache_key)
    if cached is not None:
        return jsonify(cached)

    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        return jsonify({"error": "server_error", "message": "Places API key not set"}), 500

    try:
        resp = requests.post(
            "https://places.googleapis.com/v1/places:autocomplete",
            headers={"X-Goog-Api-Key": api_key},
            json={"input": text, "includedPrimaryTypes": ["(cities)"]},
            timeout=5,
        )
        resp.raise_for_status()
    except requests.RequestException:
        return jsonify({"error": "bad_gateway", "message": "Autocomplete lookup failed"}), 502

    suggestions = []
    for item in resp.json().get("suggestions", []):
        prediction = item.get("placePrediction") or {}
        formatted = prediction.get("structuredFormat") or {}
        suggestions.append({
            "id": prediction.get("placeId"),
            "text": (prediction.get("text") or {}).get("text"),
            "main": (formatted.get("mainText") or {}).get("text"),
            "secondary": (formatted.get("secondaryText") or {}).get("text"),
        })

    results = {"suggestions": [s for s in suggestions if s["text"]]}
    cache.set(cache_key, results)
    return jsonify(results)



PLACE_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,200}$")
DETAILS_FIELD_MASK = ",".join([
    "nationalPhoneNumber",
    "websiteUri",
    "regularOpeningHours.weekdayDescriptions",
    "rating",
    "userRatingCount",
    "editorialSummary",
    "googleMapsUri",
])


@places_bp.get("/<place_id>/details")
def place_details(place_id):
    if demo_status or not PLACE_ID_PATTERN.match(place_id):
        return jsonify({"error": "not_found", "message": "No details for this place."}), 404

    cache_key = "place_details:" + place_id
    cached = cache.get(cache_key)
    if cached is not None:
        return jsonify({"details": cached})

    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        return jsonify({"error": "server_error", "message": "Places API key not set"}), 500

    try:
        resp = requests.get(
            f"https://places.googleapis.com/v1/places/{place_id}",
            headers={
                "X-Goog-Api-Key": api_key,
                "X-Goog-FieldMask": DETAILS_FIELD_MASK,
            },
            timeout=5,
        )
    except requests.RequestException:
        return jsonify({"error": "bad_gateway", "message": "Place details lookup failed"}), 502

    if resp.status_code == 404:
        return jsonify({"error": "not_found", "message": "No details for this place."}), 404
    if resp.status_code != 200:
        return jsonify({"error": "bad_gateway", "message": "Place details lookup failed"}), 502

    try:
        raw = resp.json()
    except ValueError:
        return jsonify({
            "error": "bad_gateway",
            "message": "Google returned an unreadable response.",
        }), 502
    details = {
        "phone": raw.get("nationalPhoneNumber"),
        "website": raw.get("websiteUri"),
        "hours": (raw.get("regularOpeningHours") or {}).get("weekdayDescriptions") or [],
        "googleRating": raw.get("rating"),
        "googleRatingCount": raw.get("userRatingCount"),
        "summary": (raw.get("editorialSummary") or {}).get("text"),
        "mapsUrl": raw.get("googleMapsUri"),
    }
    cache.set(cache_key, details)
    return jsonify({"details": details})