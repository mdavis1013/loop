import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import NavBar from '../Components/NavBar.jsx';
import { useAuth } from '../Context/AuthorizationContext.jsx';
import './Collections.css';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

function Collections() {
    const { token } = useAuth();
    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(Boolean(token));
    const [message, setMessage] = useState('');

    const apiFetch = useCallback(
        (path, options = {}) =>
            fetch(`${API_BASE_URL}${path}`, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                }
            }),
        [token]
    );

    useEffect(() => {
        if (!token) return undefined;
        let ignore = false;

        async function load() {
            try {
                const response = await apiFetch('/api/lists');
                if (!response.ok) throw new Error('load failed');
                const data = await response.json();
                const full = await Promise.all(
                    (data.lists || []).map(async (list) => {
                        const detail = await apiFetch(
                            `/api/lists/${encodeURIComponent(list.id)}`
                        );
                        if (!detail.ok) return { ...list, places: [] };
                        const detailData = await detail.json();
                        return detailData.list;
                    })
                );
                if (!ignore) setLists(full);
            } catch {
                if (!ignore) setMessage('Could not load your collections.');
            } finally {
                if (!ignore) setLoading(false);
            }
        }

        void load();
        return () => { ignore = true; };
    }, [token, apiFetch]);

    async function removePlace(listId, place) {
        setMessage('');
        try {
            const response = await apiFetch(
                `/api/lists/${encodeURIComponent(listId)}/places/${encodeURIComponent(place.id)}`,
                { method: 'DELETE' }
            );
            if (!response.ok) throw new Error('remove failed');
            const data = await response.json();
            setLists((current) =>
                current.map((list) => (list.id === listId ? data.list : list))
            );
        } catch {
            setMessage(`Could not remove ${place.name}.`);
        }
    }

    async function deleteList(list) {
        if (!window.confirm(`Delete "${list.title}"? This can't be undone.`)) {
            return;
        }
        setMessage('');
        try {
            const response = await apiFetch(
                `/api/lists/${encodeURIComponent(list.id)}`,
                { method: 'DELETE' }
            );
            if (!response.ok) throw new Error('delete failed');
            setLists((current) => current.filter((item) => item.id !== list.id));
        } catch {
            setMessage(`Could not delete "${list.title}".`);
        }
    }

    if (!token) {
        return (
            <>
                <NavBar />
                <main className="collections-page">
                    <h1>Collections</h1>
                    <p>
                        <Link to="/login">Log in</Link> to see your collections.
                    </p>
                </main>
            </>
        );
    }

    return (
        <>
            <NavBar />
            <main className="collections-page">
                <h1>Your collections</h1>
                {message && <p className="collections-message">{message}</p>}
                {loading && <p>Loading…</p>}
                {!loading && lists.length === 0 && (
                    <p>
                        No collections yet. Open a place from{' '}
                        <Link to="/explore">Explore</Link> and use Add to
                        Collection.
                    </p>
                )}

                {lists.map((list) => (
                    <section key={list.id} className="collection-card">
                        <div className="collection-header">
                            <h2>
                                {list.title}{' '}
                                <span className="collection-count">
                                    ({(list.places || []).length})
                                </span>
                            </h2>
                            <button
                                type="button"
                                className="collection-delete"
                                onClick={() => deleteList(list)}
                            >
                                Delete collection
                            </button>
                        </div>

                        {(list.places || []).length === 0 ? (
                            <p className="collection-empty">No places saved yet.</p>
                        ) : (
                            <ul className="collection-places">
                                {list.places.map((place) => (
                                    <li key={place.id}>
                                        <div>
                                            <Link
                                                to={`/place/${encodeURIComponent(place.id)}`}
                                                state={{ place }}
                                            >
                                                {place.name}
                                            </Link>
                                            <p>{place.address}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removePlace(list.id, place)}
                                        >
                                            Remove
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                ))}
            </main>
        </>
    );
}

export default Collections;