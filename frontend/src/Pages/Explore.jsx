
import PlacesMap from '../Components/PlacesMap';
import { useState } from 'react';
import './Explore.css';
import CitySearch from '../Components/CitySearch';
import {
    CATEGORIES,
    getPlaceCategory
} from '../Utilities/PlaceCategories';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

const CATEGORY_QUERIES = {
    all: 'Things to do',
    restaurant: 'Restaurants',
    nature: 'Parks and nature',
    nightlife: 'Bars and nightclubs',
    coffee: 'Coffee shops',
    attraction: 'Tourist attractions',
    shopping: 'Shopping',
    entertainment: 'Entertainment venues',
    other: 'Things to do'
};

function Explore() {
    const [city, setCity] = useState('');
    const [citySearched, setCitySearched] = useState('');
    const [places, setPlaces] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');

    const filteredPlaces = places.filter(place =>
        selectedCategory === 'all' ||
        getPlaceCategory(place) === selectedCategory
    );


    async function fetchPlaces(selectedCity, category = 'all') {
        if (!selectedCity.trim()) return;

        setCitySearched(selectedCity);
        setSelectedCategory(category);
        setLoading(true);
        setError('');

        try {
            const searchType = CATEGORY_QUERIES[category];
            
            const query = encodeURIComponent(
                `${searchType} in ${selectedCity}`
            );

            const response = await fetch(
                `${API_BASE_URL}/api/places/search?query=${query}`
            );

            if (!response.ok) {
                throw new Error('Failed to retrieve places');
            }

            const data = await response.json();

            setPlaces(data.places || []);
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

            {loading && <p>Loading places...</p>}

            {error && <p>{error}</p>}

            {!loading && !error && citySearched &&
                places.length === 0 && (
                    <p>No places found.</p>
                )
            }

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

                    {Object.entries(CATEGORIES).map(([key, category]) => (
                        <button
                            key={key}
                            type="button"
                            className={`category-filter ${
                                selectedCategory === key ? 'active' : ''
                            }`}
                            style={{ '--category-color': category.color }}
                            onClick={() => void fetchPlaces(citySearched, key)}
                            disabled={loading}
                        >
                            <span className="filter-dot" />
                            {category.label}
                        </button>
                    ))}
                </div>
            )}

            {!loading && places.length > 0 &&
                filteredPlaces.length === 0 && (
                    <p className="filter-empty">
                        No places in this category among your search results.
                    </p>
                )
            }

            {places.length > 0 && (
                <PlacesMap places={filteredPlaces} />
            )}

            <div className="places-results">
                {filteredPlaces.map((place) => (
                    <div key={place.id} className="place-card">
                        <h3>{place.name}</h3>
                        <p>{place.address}</p>
                        <p>Latitude: {place.location?.lat}</p>
                        <p>Longitude: {place.location?.lng}</p>
                    </div>
                ))}
            </div>
        </main>
    );
}

export default Explore;
