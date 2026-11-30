import { useNavigate } from 'react-router-dom';
import { useAuth } from '../Context/AuthorizationContext.jsx';
import NavBar from '../Components/NavBar.jsx';

function Profile() {
    const { user, token } = useAuth();
    const navigate = useNavigate();

    if (!token || !user) {
        return (
            <>
                <NavBar />
                <main className="profile-page">
                    <h1>Profile</h1>
                    <p>Please log in to view your profile.</p>
                    <button onClick={() => navigate('/login')}>
                        Log in
                    </button>
                </main>
            </>
        );
    }

    return (
        <>
            <NavBar />
            <main className="profile-page">
                <h1>Profile</h1>
                <p><strong>Email:</strong> {user.email}</p>
                <p>
                    <strong>Member since:</strong>{' '}
                    {user.created_at
                        ? new Date(user.created_at).toLocaleDateString()
                        : 'Unavailable'}
                </p>
                <p>
                    <strong>Account type:</strong>{' '}
                    {user.role === 'business_owner' ? 'Business Owner' : 'Member'}
                </p>
            </main>
        </>
    );
}

export default Profile;