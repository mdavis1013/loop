/* ====== CREATING THE AUTOCOMPLETE ======*/
import { useEffect, useState } from 'react';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

// Backup list, only used if the Google autocomplete request fails
const CITIES = [
    {city: "Gainesville", state: "FL"},
    {city: "Miami", state: "FL"},
    {city: "Tampa", state: "FL"},
    {city: "Orlando", state: "FL"},
    {city: "Lakeland", state: "FL"},
    {city: "Ocala", state: "FL"},
    {city: "Lake Wales", state: "FL"},
    {city: "Tallahassee", state: "FL"},
    {city: "St. Petersburg", state: "FL"},
    {city: "Naples", state: "FL"},
    {city: "Ft. Lauderdale", state: "FL"}
];

function localSuggestions(value) {
    const qu = value.trim().toLowerCase();
    if (!qu) return [];
    return CITIES.filter((c) => c.city.toLowerCase().startsWith(qu));
}

export default function CitySearch({value, onChange, onSelect}) {
    const [open, setOpen] = useState(false);
    // null means "use the backup list"
    const [remote, setRemote] = useState(null);

    // Ask the backend for city suggestions once the user pauses typing
    useEffect(() => {
        const text = value.trim();
        if (!open || text.length < 2) {
            setRemote(null);
            return undefined;
        }

        let ignore = false;

        async function loadSuggestions() {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/places/autocomplete?input=${encodeURIComponent(text)}`
                );
                if (!response.ok) throw new Error('Autocomplete failed');
                const data = await response.json();
                if (!ignore) {
                    setRemote(
                        (data.suggestions || []).map((s) => ({
                            id: s.id,
                            city: s.main || s.text,
                            state: s.secondary || ''
                        }))
                    );
                }
            } catch {
                if (!ignore) setRemote(null);
            }
        }

        const timer = setTimeout(() => {
            void loadSuggestions();
        }, 300);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [value, open]);

    const suggestions = remote ?? localSuggestions(value);

    // picking a city
    function choosingCity(c) {
        onChange(c.state ? `${c.city}, ${c.state}` : c.city);
        setOpen(false);
        if (onSelect) onSelect(c); // telling Explore that a city was picked
    }

    return (
        <div className="city-search">
            <input
                type="text"
                className="search-input"
                placeholder="Search a city..."
                value={value}
                onChange={(e) => {onChange(e.target.value); setOpen(true);}}
                onBlur={() => setOpen(false)}
                onKeyDown={(e) => {if (e.key === "Enter") setOpen(false);}}
                aria-label="Search a city"
            />
            {/* show the suggestions as lists */}
            {open && suggestions.length > 0 && (
                <ul className="city-search-list">
                    {suggestions.map((c) => (
                        <li
                            key={`${c.id || c.city}-${c.state}`}
                            onMouseDown={() => choosingCity(c)}
                        >
                            {c.state ? `${c.city}, ${c.state}` : c.city}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}