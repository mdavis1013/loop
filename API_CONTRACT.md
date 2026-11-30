# Loop API Contract
Base URL (local dev): `http://localhost:5001/api`

All request/response bodies are JSON. All authenticated requests send:

```
Authorization: Bearer <token>
```

---

## POST /api/auth/register

Create a new account.

**Request**
```json
{
  "email": "maria@example.com",
  "name": "Maria D",
  "role": "member",
  "password": "correcthorsebattery"
}
```
`name` is optional: the display name shown on reviews, up to 50 characters. Without one, the account's reviews show as "Loop member". The email address is never shown to other users.
`role` is optional (`member` or `business_owner`, default `member`). Anything else returns 400 `invalid_role`.

**Success — 201 Created**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "3f1b1e2a-...-uuid",
    "email": "maria@example.com",
    "name": "Maria D",
    "role": "member",
    "created_at": "2026-09-26T14:00:00+00:00"
  }
}
```

**Errors**
| Status | error code | when |
|---|---|---|
| 400 | `invalid_email` | email missing or malformed |
| 400 | `weak_password` | password shorter than 8 characters |
| 409 | `email_taken` | an account with that email already exists |
| 400 | `invalid_role` | role is not `member` or `business_owner` |
| 400 | `invalid_name` | name is not text, or longer than 50 characters |

```json
{ "error": "email_taken", "message": "An account with this email already exists." }
```

---

## POST /api/auth/login

**Request**
```json
{
  "email": "maria@example.com",
  "password": "correcthorsebattery"
}
```

**Success — 200 OK**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "3f1b1e2a-...-uuid",
    "email": "maria@example.com",
    "name": "Maria D",
    "role": "member",
    "created_at": "2026-09-26T14:00:00+00:00"
  }
}
```
`name` is `null` for accounts created before display names existed.

**Errors**
| Status | error code | when |
|---|---|---|
| 401 | `invalid_credentials` | wrong email OR wrong password (never distinguished — anti-enumeration) |

---

## Authenticated requests (every future protected route)

Any route wrapped in `@token_required` (bookmarks, reviews, upvotes, and
whatever Isabella/Kaylee build that needs to know who's asking) follows this
shape on auth failure — so the frontend can handle all of them with one
interceptor:

| Status | error code | when |
|---|---|---|
| 401 | `unauthorized` | missing/malformed `Authorization` header, or user was deleted |
| 401 | `token_expired` | token's `exp` has passed — frontend should redirect to login |
| 401 | `invalid_token` | token is malformed or signature doesn't match |

```json
{ "error": "token_expired", "message": "Token has expired." }
```

**Frontend integration note:** store the `token` (e.g. in memory + refresh
via a silent re-login, or localStorage if the team decides that's
acceptable for this project's threat model) and attach it to every request
to a protected route. Reviews, upvotes and replies are documented below; saved
lists will be added when they land. All protected routes return the 401 shape
above when the token is bad.

---

## `GET /api/places/<google_place_id>/reviews`

List the reviews for a place. No login required. `<google_place_id>` is the
`id` returned by `/api/places/search`.

**Success: 200 OK**
```json
{
  "reviews": [
    {
      "id": "4e91d616-...-uuid",
      "rating": 5,
      "comment": "Great spot",
      "author_id": "3f1b1e2a-...-uuid",
      "author_name": "Maria D",
      "upvote_count": 2,
      "replies": [
        {
          "id": "9c1f0a77-...-uuid",
          "review_id": "4e91d616-...-uuid",
          "body": "Thanks for sharing!",
          "author_id": "7a2d5c10-...-uuid",
          "author_name": "Cafe Owner",
          "author_role": "business_owner",
          "created_at": "2026-11-30T17:40:00+00:00"
        }
      ],
      "created_at": "2026-11-13T16:33:27+00:00"
    }
  ],
  "review_count": 1,
  "average_rating": 5.0
}
```

Reviews are newest first. `comment` can be `null`. `author_id` is the
reviewer's user id, so the frontend can tell which review is the signed-in
user's own (for example, to disable "Helpful" on it). `author_name` is the
reviewer's display name (the `name` they gave at sign-up), or `"Loop member"`
if they never set one. The email address is never returned.

Each review includes its `replies`, oldest first (an empty list if there are none).

---

## `POST /api/places/<google_place_id>/reviews`

Post a review. **Login required.** One review per user per place.

**Request**
```json
{
  "rating": 5,
  "comment": "Great spot",
  "place": {
    "name": "Sample Coffee Shop",
    "address": "1 Main St",
    "location": { "lat": 29.65, "lng": -82.32 }
  }
}
```

- `rating` is required: a whole number from 1 to 5.
- `comment` is optional text, up to 2000 characters.
- `place` is required **only the first time a place is reviewed** (it is how
  we save the place). It can be sent every time. It needs `name` and
  `location`; `address` is optional. Use the same fields the search results return.

**Success: 201 Created**
```json
{
  "review": {
    "id": "4e91d616-...-uuid",
    "rating": 5,
    "comment": "Great spot",
    "author_id": "3f1b1e2a-...-uuid",
    "author_name": "Maria D",
    "upvote_count": 0,
    "replies": [],
    "created_at": "2026-11-13T16:33:27+00:00"
  }
}
```

**Errors**
| Status | error code | when |
|---|---|---|
| 400 | `invalid_rating` | rating missing, not a whole number, or outside 1 to 5 |
| 400 | `invalid_comment` | comment is not text, or longer than 2000 characters |
| 400 | `place_required` | the place isn't saved yet and `place` is missing `name` or `location` |
| 401 | `unauthorized` / `token_expired` / `invalid_token` | see "Authenticated requests" |
| 409 | `already_reviewed` | this user already reviewed this place |

---

## `POST /api/reviews/<review_id>/upvote`

Upvote a review. **Login required.** No request body.

**Success: 200 OK**
```json
{ "upvote_count": 3 }
```

**Errors**
| Status | error code | when |
|---|---|---|
| 400 | `own_review` | the user is trying to upvote their own review |
| 401 | `unauthorized` / `token_expired` / `invalid_token` | see "Authenticated requests" |
| 404 | `not_found` | no review with that id |
| 409 | `already_upvoted` | this user already upvoted this review |

---

## `POST /api/reviews/<review_id>/replies`

Reply to a review. **Login required.** Any member or business owner can reply.

**Request**
```json
{ "body": "Thanks for sharing!" }
```

`body` is required: text, 1 to 1000 characters (leading and trailing spaces are trimmed).

**Success: 201 Created**
```json
{
  "reply": {
    "id": "9c1f0a77-...-uuid",
    "review_id": "4e91d616-...-uuid",
    "body": "Thanks for sharing!",
    "author_id": "7a2d5c10-...-uuid",
    "author_name": "Cafe Owner",
    "author_role": "business_owner",
    "created_at": "2026-11-30T17:40:00+00:00"
  }
}
```

`author_role` is `member` or `business_owner`, so the frontend can show a badge.
The email address is never returned.

**Errors**
| Status | error code | when |
|---|---|---|
| 400 | `invalid_reply` | body missing, not text, blank, or longer than 1000 characters |
| 401 | `unauthorized` / `token_expired` / `invalid_token` | see "Authenticated requests" |
| 404 | `not_found` | no review with that id |
| 500 | `server_error` | the reply could not be saved |

---

## General error shape

Every error response (from any endpoint, not just auth) follows:

```json
{ "error": "<snake_case_code>", "message": "<human readable>" }
```

Never assume `message` is stable for programmatic branching — branch on
`error` instead.