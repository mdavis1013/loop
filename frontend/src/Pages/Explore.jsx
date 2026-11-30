import PlacesMap from '../Components/PlacesMap';
import { useEffect, useState } from 'react';
import './Explore.css';
import CitySearch from '../Components/CitySearch';
import { CATEGORIES } from '../Utilities/PlaceCategories';
import NavBar from '../Components/NavBar.jsx';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

const SAVED_SEARCH_KEY = 'loop_last_search';

const CATEGORY_QUERIES = {
    all: 'Things to do',
    restaurant: 'Restaurants and dining',
    nature: 'Public parks, gardens and nature trails',
    nightlife: 'Bars, pubs and nightclubs',
    coffee: 'Coffee shops and cafes',
    attraction: 'Museums and historical landmarks',
    shopping: 'Shopping malls and retail stores',
    entertainment: 'Movie theaters, bowling alleys, arcades and amusement parks',
};

function loadSavedSearch() {
    try {
        return JSON.parse(sessionStorage.getItem(SAVED_SEARCH_KEY)) || {};
    } catch {
        return {};
    }
}

function buildSearchUrl(city, category) {
    const searchType = CATEGORY_QUERIES[category] || CATEGORY_QUERIES.all;
    const params = new URLSearchParams({ query: `${searchType} in ${city}` });
    return `${API_BASE_URL}/api/places/search?${params.toString()}`;
}

function Explore() {
    const [city, setCity] = useState(() => loadSavedSearch().city || '');
    const [citySearched, setCitySearched] = useState(
        () => loadSavedSearch().citySearched || ''
    );
    const [places, setPlaces] = useState(() => loadSavedSearch().places || []);
    const [selectedCategory, setSelectedCategory] = useState(
        () => loadSavedSearch().category || 'all'
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // When coming back to this page, refresh the saved results so the
    // Loop ratings are up to date (runs once, when the page loads)
    useEffect(() => {
        if (!citySearched || citySearched.length > 100) return undefined;

        let ignore = false;

        async function refreshSavedPlaces() {
            try {
                const response = await fetch(
                    buildSearchUrl(citySearched, selectedCategory)
                );
                if (!response.ok) return;
                const data = await response.json();
                if (!ignore) setPlaces(data.places || []);
            } catch {
                // keep showing the saved results if the refresh fails
            }
        }

        void refreshSavedPlaces();
        return () => { ignore = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function fetchPlaces(selectedCity, category = 'all') {
        if (!selectedCity.trim()) return;

        setCitySearched(selectedCity);
        setSelectedCategory(category);
        setLoading(true);
        setError('');
        setPlaces([]);

        try {
            const response = await fetch(buildSearchUrl(selectedCity, category));

            if (!response.ok) {
                throw new Error('Failed to retrieve places');
            }

            const data = await response.json();

            setPlaces(data.places || []);

            sessionStorage.setItem(
                SAVED_SEARCH_KEY,
                JSON.stringify({
                    city: selectedCity,
                    citySearched: selectedCity,
                    category,
                    places: data.places || []
                })
            );
        } catch (err) {
            console.error(err);
            setPlaces([]);
            setError('Unable to retrieve places. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    function handlingSearches(event) {
        event.preventDefault();
        void fetchPlaces(city.trim());
    }

    return (
        <>
            <NavBar />

            <main className="explore">
                <h1 className="explore-title">Explore</h1>

                <p className="explore-subtitle">
                    Find what the locals love, wherever you're headed!
                </p>

                <form className="search-bar" onSubmit={handlingSearches}>
                    <CitySearch
                        value={city}
                        onChange={setCity}
                        onSelect={(c) =>
                            void fetchPlaces(`${c.city}, ${c.state}`)
                        }
                    />

                    <button
                        type="submit"
                        className="search-button"
                        disabled={loading}
                    >
                        {loading ? 'Searching...' : 'Search'}
                    </button>
                </form>

                {citySearched && (
                    <p className="search-result">
                        Showing local spots in
                        <strong> {citySearched}</strong>
                    </p>
                )}

                {citySearched && (
                    <div className="category-filters">
                        <button
                            type="button"
                            className={`category-filter ${
                                selectedCategory === 'all' ? 'active' : ''
                            }`}
                            onClick={() => void fetchPlaces(citySearched, 'all')}
                            disabled={loading}
                        >
                            All
                        </button>
                        {Object.entries(CATEGORIES)
                            .filter(([key]) => key !== 'other')
                            .map(([key, category]) => (
                                <button
                                    key={key}
                                    type="button"
                                    className={`category-filter ${
                                        selectedCategory === key ? 'active' : ''
                                    }`}
                                    style={{ '--category-color': category.color }}
                                    onClick={() =>
                                        void fetchPlaces(citySearched, key)
                                    }
                                    disabled={loading}
                                >
                                    <span className="filter-dot" />
                                    {category.label}
                                </button>
                            ))}
                    </div>
                )}

                {loading && <p>Loading places...</p>}
                {error && <p>{error}</p>}

                {!loading && !error && citySearched &&
                    places.length === 0 && <p>No places found.</p>}

                {places.length > 0 && (
                    <PlacesMap places={places} />
                )}
                <div className="places-results">
                    {places.map((place) => (
                        <div key={place.id} className="place-card">
                            <h3>{place.name}</h3>
                            <p>{place.address}</p>
                        </div>
                    ))}
                </div>
            </main>
        </>
    );
}

export default Explore;