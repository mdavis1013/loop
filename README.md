# Loop

**Your city, unlocked.**

Loop helps travelers find the places locals actually love. Search a city, filter by category, explore an interactive map, read and write reviews, and save favorites to private collections. Everything lives in one app instead of scattered across many sites.

Built by Eva Chacin, Kaylee Driscoll, Isabella Torres, and Maria Davis for CEN3031

## Features

- **Accounts:** sign up and log in as a Member or a Business Owner (JWT authentication, hashed passwords)
- **Explore:** search any city and see results from Google Places
- **Category filters and map:** restaurants, parks and nature, nightlife, coffee and cafés, attractions, shopping, entertainment, shown on an interactive Leaflet / OpenStreetMap map and as preview cards
- **Place details:** Loop rating and review count alongside Google rating, phone, website, opening hours, and a link to Google Maps
- **Reviews:** star ratings and comments, with helpful upvotes
- **Replies:** reply to any review; replies from Business Owners show a "Business Owner" badge
- **Collections:** create private collections, add and remove places, and delete collections

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router, Leaflet (react-leaflet) with OpenStreetMap tiles |
| Backend | Flask (app factory and blueprints), Flask-SQLAlchemy, Flask-Bcrypt, Flask-Cors, Flask-Caching, PyJWT |
| Database | PostgreSQL (hosted on Supabase) |
| External API | Google Places API, including Place Details |
| Quality | pytest, ESLint, SonarCloud |

## Project structure

```
loop/
├── backend/
│   ├── app/            # Flask app: auth, places, reviews (and replies), lists, models, config
│   ├── tests/          # pytest suite
│   ├── init_db.py      # creates the database tables (dev convenience)
│   ├── run.py          # local dev entrypoint
│   └── requirements.txt
├── frontend/
│   └── src/            # Pages, Components, Context (auth)
├── API_CONTRACT.md     # endpoints, request and response shapes, error format
└── sonar-project.properties
```

## Getting started

### Prerequisites

- Python 3.10 or newer
- Node.js (current LTS) and npm
- A PostgreSQL database (we use Supabase; a local Postgres also works)
- A Google Places API key

### 1. Clone

```bash
git clone https://github.com/mdavis1013/loop.git
cd loop
```

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # then fill in the values (see below)
python init_db.py                # creates all tables
flask --app app run --port 5001 --debug
```

The frontend expects the API on port **5001**.

Environment variables (`backend/.env`):

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY` | Signs JWTs; use a long random string |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Separate database used only by the tests |
| `GOOGLE_PLACES_API_KEY` | Google Places API key |
| `JWT_EXPIRES_HOURS` | Token lifetime (default 24) |
| `CORS_ORIGINS` | Allowed frontend origin (default `http://localhost:5173`) |

Never commit `.env` or paste real keys into the repository.

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend calls `http://localhost:5001` by default; set `VITE_API_BASE_URL` in `frontend/.env` to change that.

## Running the tests

```bash
cd backend
pytest
```

The tests use a separate database (`TEST_DATABASE_URL`, default `postgresql+psycopg2://localhost/loop_test`), so create an empty one first. They cover authentication, reviews, replies, collections (lists), and place details. Lint the frontend with `npm run lint` from `frontend/`.

## API

All endpoints, request and response shapes, and the error format (`{"error": "<code>", "message": "..."}`) are documented in [API_CONTRACT.md](API_CONTRACT.md).

## Team workflow

Work happens on feature branches and is merged through pull requests with at least one review. SonarCloud and ESLint run on every pull request.

## Known limitations

- The Business Owner role is chosen at signup and is not verified, so an owner account can reply on any place.
- Replies are one level deep (no threading).
- Itineraries, navigation and personalized recommendations are planned but not built.