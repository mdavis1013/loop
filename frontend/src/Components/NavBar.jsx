import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../Context/AuthorizationContext.jsx';
import './NavBar.css';

function NavBar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    function handleLogout() {
        logout();
        navigate('/');
    }

    return (
        <nav className="loop-nav">
            <Link to="/" className="loop-nav-brand">Loop</Link>
            <div className="loop-nav-links">
                <Link to="/explore">Explore</Link>
                {user ? (
                    <>
                        <Link to="/collections">Collections</Link>
                        <Link to="/profile">{user.name || 'Profile'}</Link>
                        <button type="button" onClick={handleLogout}>Log out</button>
                    </>
                ) : (
                    <Link to="/login">Log in</Link>
                )}
            </div>
        </nav>
    );
}

export default NavBar;