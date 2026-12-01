import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../Context/AuthorizationContext.jsx';
import NavBar from '../Components/NavBar.jsx';
import './Collections.css';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

function Collections() {
    const { token } = useAuth();

    const [collections, setCollections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedCollection, setSelectedCollection] = useState(null);
    const [collectionLoading, setCollectionLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [newTitle, setNewTitle] = useState('');

    useEffect(() => {
        if (!token) return;

        let ignore = false;

        async function loadCollections() {
            setLoading(true);
            setError('');

            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/lists`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                if (!response.ok) {
                    throw new Error('Failed to load collections');
                }

                const data = await response.json();

                if (!ignore) {
                    setCollections(data.lists || []);
                }
            } catch {
                if (!ignore) {
                    setError('Unable to load your collections.');
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        void loadCollections();

        return () => {
            ignore = true;
        };
    }, [token]);

    async function createCollection(event) {
        event.preventDefault();

        const title = newTitle.trim();

        if (!title || busy) return;

        setBusy(true);
        setError('');

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/lists`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ title })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to create collection');
            }

            const data = await response.json();

            setCollections(previous => [...previous, data.list]);
            setNewTitle('');
        } catch {
            setError('Unable to create collection.');
        } finally {
            setBusy(false);
        }
    }



    async function openCollection(collectionId) {
        setCollectionLoading(true);
        setError('');

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/lists/${encodeURIComponent(collectionId)}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load collection');
            }

            const data = await response.json();
            setSelectedCollection(data.list);
        } catch {
            setError('Unable to open this collection.');
        } finally {
            setCollectionLoading(false);
        }
    }

    async function deleteCollection(collectionId) {
        if (!window.confirm('Are you sure you want to delete this collection?')) {
            return;
        }

        setBusy(true);
        setError('');

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/lists/${encodeURIComponent(collectionId)}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to delete collection');
            }

            setCollections(previous =>
                previous.filter(collection =>
                    collection.id !== collectionId
                )
            );

            setSelectedCollection(previous =>
                previous?.id === collectionId ? null : previous
            );
        } catch {
            setError('Unable to delete this collection.');
        } finally {
            setBusy(false);
        }
    }

    async function removePlace(collectionId, placeId) {
        setBusy(true);
        setError('');

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/lists/${encodeURIComponent(collectionId)}/places/${encodeURIComponent(placeId)}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to remove place');
            }

            const data = await response.json();

            setSelectedCollection(data.list);

            setCollections(previous =>
                previous.map(collection =>
                    collection.id === collectionId
                        ? {
                            ...collection,
                            place_count: data.list.place_count
                        }
                        : collection
                )
            );
        } catch {
            setError('Unable to remove this place.');
        } finally {
            setBusy(false);
        }
    }

    if (!token) {
        return (
            <>
                <NavBar />

                <main className="collections-page">
                    <h1>My Collections</h1>
                    <p>Please log in to view your collections.</p>
                    <Link to="/login">Log in</Link>
                </main>
            </>
        );
    }

    return (
        <>
            <NavBar />

            <main className="collections-page">
                <h1>My Collections</h1>

                <p className="collections-subtitle">
                    Save your favorite spots and plan your next adventure.
                </p>
                {!selectedCollection && !loading && (
                    <form
                        className="collection-create-form"
                        onSubmit={(event) => void createCollection(event)}
                    >
                        <input
                            type="text"
                            aria-label="Collection name"
                            placeholder="New collection name..."
                            value={newTitle}
                            onChange={(event) => setNewTitle(event.target.value)}
                            maxLength={100}
                            disabled={busy || collectionLoading}
                            required
                        />

                        <button
                            type="submit"
                            disabled={busy || collectionLoading || !newTitle.trim()}
                        >
                            + Create Collection
                        </button>
                    </form>
                )}

                {loading && <p>Loading collections...</p>}

                {error && (
                    <p className="collections-error">{error}</p>
                )}

                {!loading && !error && collections.length === 0 && (
                    <div className="collections-empty">
                        <h2>No collections yet</h2>
                        <p>Start exploring and save your favorite places!</p>
                        <Link to="/explore">Explore places</Link>
                    </div>
                )}

                {collectionLoading && <p>Loading saved places...</p>}

                {!selectedCollection && (
                    <div className="collections-grid">
                        {collections.map((collection) => (
                            <div
                                key={collection.id}
                                className="collection-card"
                            >
                                <button
                                    type="button"
                                    className="collection-open"
                                    disabled={busy || collectionLoading}
                                    onClick={() =>
                                        void openCollection(collection.id)
                                    }
                                >
                                    <span className="collection-icon">
                                        📍
                                    </span>

                                    <h2>{collection.title}</h2>

                                    <p>
                                        {collection.place_count}{' '}
                                        {collection.place_count === 1
                                            ? 'place'
                                            : 'places'}
                                    </p>
                                </button>

                                <button
                                    type="button"
                                    className="collection-delete"
                                    disabled={busy || collectionLoading}
                                    onClick={() =>
                                        void deleteCollection(collection.id)
                                    }
                                >
                                    Delete
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {selectedCollection && (
                    <section className="collection-details">
                        <button
                            type="button"
                            className="collection-back"
                            disabled={busy}
                            onClick={() => setSelectedCollection(null)}
                        >
                            ← Back to Collections
                        </button>

                        <h2>{selectedCollection.title}</h2>

                        <p>
                            {selectedCollection.place_count} saved{' '}
                            {selectedCollection.place_count === 1
                                ? 'place'
                                : 'places'}
                        </p>

                        {selectedCollection.places.length === 0 && (
                            <div className="collections-empty">
                                <h3>No saved places yet</h3>
                                <p>
                                    Explore new places to add to this collection.
                                </p>
                                <Link to="/explore">Explore places</Link>
                            </div>
                        )}

                        <div className="saved-places">
                            {selectedCollection.places.map((place) => (
                                <div
                                    key={place.id}
                                    className="saved-place-card"
                                >
                                    <div>
                                        <h3>{place.name}</h3>
                                        <p>{place.address}</p>
                                    </div>

                                    <div className="saved-place-actions">
                                        <Link
                                            to={`/place/${encodeURIComponent(place.id)}`}
                                            state={{ place }}
                                        >
                                            View Place
                                        </Link>

                                        <button
                                            type="button"
                                            className="collection-delete"
                                            disabled={busy}
                                            onClick={() =>
                                                void removePlace(
                                                    selectedCollection.id,
                                                    place.id
                                                )
                                            }
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </>
    );
}

export default Collections;
