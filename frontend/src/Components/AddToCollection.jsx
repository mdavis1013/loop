import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../Context/AuthorizationContext.jsx';
import { getPlaceCategory } from '../Utilities/PlaceCategories';
import './AddToCollection.css';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

function AddToCollection({ place }) {
    const { token } = useAuth();
    const [open, setOpen] = useState(false);
    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [newTitle, setNewTitle] = useState('');

    function apiFetch(path, options = {}) {
        return fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            }
        });
    }

    async function loadLists() {
        setLoading(true);
        try {
            const response = await apiFetch('/api/lists');
            if (!response.ok) throw new Error('load failed');
            const data = await response.json();
            setLists(data.lists || []);
        } catch {
            setMessage('Could not load your collections.');
        } finally {
            setLoading(false);
        }
    }

    function togglePanel() {
        const next = !open;
        setOpen(next);
        setMessage('');
        if (next && token) void loadLists();
    }

    async function savePlaceTo(listId, listTitle) {
        setBusy(true);
        setMessage('');
        try {
            const response = await apiFetch(
                `/api/lists/${encodeURIComponent(listId)}/places`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        google_place_id: place.id,
                        place: {
                            name: place.name,
                            address: place.address,
                            location: place.location,
                            category: getPlaceCategory(place)
                        }
                    })
                }
            );
            if (response.status === 409) {
                setMessage(`Already in "${listTitle}".`);
            } else if (!response.ok) {
                setMessage('Could not save this place. Please try again.');
            } else {
                setMessage(`Saved to "${listTitle}"!`);
                await loadLists();
            }
        } catch {
            setMessage('Could not save this place. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    async function createAndSave(event) {
        event.preventDefault();
        const title = newTitle.trim();
        if (!title) return;

        setBusy(true);
        setMessage('');
        try {
            const response = await apiFetch('/api/lists', {
                method: 'POST',
                body: JSON.stringify({ title })
            });
            if (!response.ok) {
                setMessage('Collection names must be 1 to 100 characters.');
                setBusy(false);
                return;
            }
            const data = await response.json();
            setNewTitle('');
            await savePlaceTo(data.list.id, data.list.title);
        } catch {
            setMessage('Could not create the collection.');
            setBusy(false);
        }
    }

    return (
        <div className="add-collection">
            <button
                className="add-collection-button"
                type="button"
                onClick={togglePanel}
                aria-expanded={open}
            >
                + Add to Collection
            </button>

            {open && (
                <div className="collection-panel">
                    {!token ? (
                        <p>
                            <Link to="/login">Log in</Link> to save places to a
                            collection.
                        </p>
                    ) : (
                        <>
                            {loading && <p>Loading your collections...</p>}

                            {!loading && lists.length === 0 && (
                                <p>
                                    You don't have any collections yet. Create
                                    one below.
                                </p>
                            )}

                            <ul className="collection-options">
                                {lists.map((list) => (
                                    <li key={list.id}>
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                void savePlaceTo(list.id, list.title)
                                            }
                                        >
                                            {list.title}
                                            <span> ({list.place_count})</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>

                            <form
                                className="collection-new"
                                onSubmit={createAndSave}
                            >
                                <input
                                    type="text"
                                    value={newTitle}
                                    maxLength={100}
                                    placeholder="New collection name"
                                    onChange={(e) => setNewTitle(e.target.value)}
                                />
                                <button type="submit" disabled={busy}>
                                    Create &amp; save
                                </button>
                            </form>
                        </>
                    )}

                    {message && (
                        <p className="collection-message" role="status">
                            {message}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

export default AddToCollection;