import { useLocation, useParams, Link } from 'react-router-dom';
import { useState } from 'react';
import PlaceReviews from '../Components/PlaceReviews';
import NavBar from '../Components/NavBar.jsx';
import AddToCollection from '../Components/AddToCollection';

import {
    CATEGORIES,
    getPlaceCategory
} from '../Utilities/PlaceCategories';

import './PlaceDetails.css';

function PlaceDetails() {
    const { placeId } = useParams();
    const { state } = useLocation();

    const place = state?.place;

    const [summary, setSummary] = useState(null);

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

                    <AddToCollection place={place} />
                </section>

                <section className="place-about">
                    <h2>About this place</h2>

                    <p>
                        {place.description ||
                            `${place.name} is located at ${place.address}.`}
                    </p>
                </section>

                <PlaceReviews
                    place={place}
                    onSummaryChange={setSummary}
                />
            </main>
        </>
    );
}

export default PlaceDetails;