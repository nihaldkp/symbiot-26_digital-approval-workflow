import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import collegeLogo from '../assets/logo.png';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isStudent = user?.role === 'student';
  const isClub = user?.role === 'club';
  const base = isStudent ? '/student' : isClub ? '/club' : '/faculty';

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to={base} className="flex items-center gap-2">
            <img src={collegeLogo} alt="VCE Logo" className="w-9 h-9" />
            <span className="font-semibold text-gray-900 hidden sm:block">Vidyavardhaka College of Engineering</span>
          </Link>

          {/* Nav links */}
          <div className="flex items-center gap-4">
            <Link
              to={base}
              className={`text-sm font-medium transition-colors ${location.pathname === base ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            >
              Dashboard
            </Link>
            {isStudent && (
              <Link
                to="/student/submit"
                className={`text-sm font-medium transition-colors ${location.pathname === '/student/submit' ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
              >
                Submit
              </Link>
            )}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity" title="Profile settings">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center">
                {user?.profilePicture ? (
                  <img
                    src={`http://localhost:5000${user.profilePicture}`}
                    alt="avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-blue-700 text-xs font-bold">
                    {user?.name?.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-gray-900 leading-none">{user?.name}</p>
                <p className="text-xs text-gray-500">
                  {isStudent ? user?.usn : isClub ? `Club · ${user?.clubId}` : `${user?.designation || 'Faculty'}`}
                </p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              className="text-sm text-gray-500 hover:text-red-600 transition-colors ml-1"
              title="Logout"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
