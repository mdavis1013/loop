import { useLocation, useParams, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import PlaceReviews from '../Components/PlaceReviews';
import NavBar from '../Components/NavBar.jsx';
import AddToCollection from '../Components/AddToCollection';

import {
    CATEGORIES,
    getPlaceCategory
} from '../Utilities/PlaceCategories';

import './PlaceDetails.css';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

const SAFE_ID = /^[A-Za-z0-9_-]{1,200}$/;

function isWebUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
        return false;
    }
}

function PlaceDetails() {
    const { placeId } = useParams();
    const { state } = useLocation();

    const place = state?.place;

    const [summary, setSummary] = useState(null);

    // Optional extra info from Google (phone, hours, website...).
    // Hooks stay above the early return below.
    const [detailsState, setDetailsState] = useState({ key: '', data: null });
    const placeKey = place ? String(place.id) : '';
    const details = detailsState.key === placeKey ? detailsState.data : null;

    useEffect(() => {
        if (!SAFE_ID.test(placeKey)) return undefined;
        let ignore = false;

        async function loadDetails() {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/places/${encodeURIComponent(placeKey)}/details`
                );
                if (!response.ok) return;
                const data = await response.json();
                if (!ignore) {
                    setDetailsState({ key: placeKey, data: data.details || null });
                }
            } catch {
                // Google info is optional; the page works without it.
            }
        }

        void loadDetails();
        return () => { ignore = true; };
    }, [placeKey]);

    if (!place || String(place.id) !== placeId) {
        return (
            <>
                <NavBar />

                <main className="place-details">
                    <h2>Place information unavailable</h2>
                    <p>Return to Explore to select a location.</p>

                    <Link to="/explore">
                        ← Back to Explore
                    </Link>
                </main>
            </>
        );
    }

    const category = CATEGORIES[getPlaceCategory(place)];

    const phone = details?.phone || null;
    const website = isWebUrl(details?.website) ? details.website : null;
    const mapsUrl = isWebUrl(details?.mapsUrl) ? details.mapsUrl : null;
    const hours = Array.isArray(details?.hours) ? details.hours : [];
    const aboutText =
        details?.summary ||
        place.description ||
        `${place.name} is located at ${place.address}.`;

    return (
        <>
            <NavBar />

            <main className="place-details">
                <Link to="/explore" className="back-to-explore">
                    ← Back to Explore
                </Link>

                <section className="place-information">
                    <div className="place-header">
                        <div
                            className="place-category-icon"
                            style={{
                                backgroundColor: `${category.color}20`,
                                color: category.color
                            }}
                        >
                            {category.icon}
                        </div>

                        <div className="place-header-text">
                            <span
                                className="details-category"
                                style={{
                                    color: category.color,
                                    backgroundColor: `${category.color}20`
                                }}
                            >
                                {category.label}
                            </span>

                            <h1>{place.name}</h1>
                        </div>
                    </div>

                    <p className="details-address">
                        📍 {place.address}
                    </p>

                    <div className="details-rating">
                        {summary && summary.average != null && summary.count > 0 ? (
                            <p>
                                ⭐ {Number(summary.average).toFixed(1)}
                                {' '}({summary.count} Loop{' '}
                                {summary.count === 1 ? 'review' : 'reviews'})
                            </p>
                        ) : (
                            <p>No Loop reviews yet</p>
                        )}
                    </div>

                    {details?.googleRating != null && (
                        <p className="details-google-rating">
                            Google rating: {Number(details.googleRating).toFixed(1)}
                            {details.googleRatingCount
                                ? ` (${details.googleRatingCount.toLocaleString()} reviews)`
                                : ''}
                        </p>
                    )}

                    {(phone || website || mapsUrl) && (
                        <ul className="details-facts">
                            {phone && (
                                <li>
                                    📞{' '}
                                    <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                                        {phone}
                                    </a>
                                </li>
                            )}
                            {website && (
                                <li>
                                    🌐{' '}
                                    <a href={website} target="_blank" rel="noopener noreferrer">
                                        Website
                                    </a>
                                </li>
                            )}
                            {mapsUrl && (
                                <li>
                                    🗺️{' '}
                                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                                        Open in Google Maps
                                    </a>
                                </li>
                            )}
                        </ul>
                    )}

                    <AddToCollection place={place} />
                </section>

                <section className="place-about">
                    <h2>About this place</h2>

                    <p>{aboutText}</p>
                </section>

                {hours.length > 0 && (
                    <section className="place-hours">
                        <h2>Opening hours</h2>
                        <ul>
                            {hours.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    </section>
                )}

                <PlaceReviews
                    place={place}
                    onSummaryChange={setSummary}
                />
            </main>
        </>
    );
}

export default PlaceDetails;