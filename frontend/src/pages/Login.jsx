import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import collegeLogo from '../assets/logo.png';

export default function Login() {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(loginId, password);
      if (user.role === 'student') navigate('/student');
      else if (user.role === 'club') navigate('/club');
      else navigate('/faculty');
    } catch (err) {
      const status = err.response?.status;
      showToast(status === 401 ? 'Wrong USN / ID or Password' : (err.response?.data?.message || 'Login failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      {/* Toast popup */}
      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-red-600 text-white px-5 py-3 rounded-xl shadow-xl animate-bounce-in">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-medium text-sm">{toast}</span>
          <button onClick={() => setToast('')} className="ml-2 opacity-70 hover:opacity-100">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      <div className="w-full max-w-md">
        <div className="card">
          <div className="text-center mb-8">
            <img src={collegeLogo} alt="VCE Logo" className="w-24 h-24 mx-auto mb-4 drop-shadow-md" />
            <h1 className="text-2xl font-bold text-gray-900">Vidyavardhaka College of Engineering</h1>
            <p className="text-gray-500 mt-1">Digital Document Approval System</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                USN / Faculty ID / Club ID
              </label>
              <input
                type="text"
                className="input"
                placeholder="e.g. CS21B001, FAC001, or CLUB001"
                value={loginId}
                onChange={e => setLoginId(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 p-4 bg-gray-50 rounded-lg text-xs text-gray-500">
            <p className="font-medium mb-1">Demo Credentials:</p>
            <p>Student: CS21B001 / student123</p>
            <p>Faculty: FAC001 / faculty123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
