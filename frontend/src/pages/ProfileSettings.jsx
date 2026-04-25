import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function ProfileSettings() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const homePath = user?.role === 'faculty' ? '/faculty' : user?.role === 'club' ? '/club' : '/student';

  const [name, setName] = useState(user?.name || '');
  const [preview, setPreview] = useState(
    user?.profilePicture ? `http://localhost:5000${user.profilePicture}` : null
  );
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (file) formData.append('profilePicture', file);

      await api.put('/auth/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      await refreshUser();
      setSuccess('Profile updated successfully!');
      setFile(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const subLabel = user?.role === 'student'
    ? user?.usn
    : user?.role === 'club'
    ? `Club · ${user?.clubId}`
    : user?.designation || 'Faculty';

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-lg mx-auto px-4 py-10">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => navigate(homePath)} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
        </div>

        <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">

          {/* Avatar section */}
          <div className="flex flex-col items-center gap-3">
            <div
              className="w-24 h-24 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center cursor-pointer ring-4 ring-blue-50 hover:ring-blue-200 transition-all"
              onClick={() => fileRef.current?.click()}
              title="Click to change photo"
            >
              {preview ? (
                <img src={preview} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-blue-700 text-3xl font-bold">
                  {name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-sm text-blue-600 hover:underline"
            >
              Change profile picture
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpg,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
            <p className="text-xs text-gray-400">JPG, PNG or WebP · max 2 MB</p>
          </div>

          {/* Name field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Your full name"
              maxLength={80}
            />
          </div>

          {/* Read-only info */}
          <div className="bg-gray-50 rounded-lg px-4 py-3 space-y-1">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Account info (read-only)</p>
            <p className="text-sm text-gray-700">
              <span className="font-medium">ID: </span>{subLabel}
            </p>
            <p className="text-sm text-gray-700">
              <span className="font-medium">Role: </span>
              <span className="capitalize">{user?.role}</span>
            </p>
            {user?.role === 'student' && (
              <p className="text-sm text-gray-700">
                <span className="font-medium">Branch: </span>{user?.branch} · Sem {user?.semester} · Sec {user?.section}
              </p>
            )}
          </div>

          {/* Feedback */}
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          {success && <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">{success}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg text-sm transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
