import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import DocumentCard from '../components/DocumentCard';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Needs Changes', 'Overdue'];

const STATUS_COLOR = {
  Available: 'bg-green-100 text-green-700',
  Busy: 'bg-yellow-100 text-yellow-700',
  'In Class': 'bg-blue-100 text-blue-700',
  Offline: 'bg-gray-100 text-gray-500'
};

export default function ClubDashboard() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchDocuments = async () => {
    try {
      const params = {};
      if (activeTab !== 'All') params.status = activeTab;
      if (search) params.search = search;
      const { data } = await api.get('/documents', { params });
      setDocuments(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [activeTab, search]);

  const stats = {
    total: documents.length,
    pending: documents.filter(d => d.overallStatus === 'Pending').length,
    approved: documents.filter(d => d.overallStatus === 'Approved').length,
    rejected: documents.filter(d => d.overallStatus === 'Rejected').length
  };

  const coordinators = user?.coordinators || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{user?.name}</h1>
            <p className="text-gray-500 mt-0.5">
              Club Portal · {user?.clubId} · {user?.department}
              {user?.presidentName && ` · President: ${user.presidentName}`}
            </p>
          </div>
          <Link to="/club/submit" className="btn-primary flex items-center gap-2 w-fit">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Document
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total', value: stats.total, color: 'blue' },
            { label: 'Pending', value: stats.pending, color: 'yellow' },
            { label: 'Approved', value: stats.approved, color: 'green' },
            { label: 'Rejected', value: stats.rejected, color: 'red' }
          ].map(({ label, value, color }) => (
            <div key={label} className="card p-4">
              <p className="text-sm text-gray-500">{label}</p>
              <p className={`text-2xl font-bold text-${color}-600 mt-1`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Documents panel */}
          <div className="lg:col-span-2 card">
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                className="input sm:w-64"
                placeholder="Search documents..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <div className="flex gap-1 flex-wrap">
                {STATUS_TABS.map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-24 bg-gray-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p>No documents found.</p>
                <Link to="/club/submit" className="text-blue-600 hover:underline text-sm mt-1 inline-block">
                  Submit your first document →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map(doc => (
                  <DocumentCard key={doc._id} doc={doc} linkBase="/club/documents" />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar: coordinators */}
          <div className="space-y-4">
            <div className="card">
              <h2 className="font-semibold text-gray-900 mb-3">Faculty Coordinators</h2>
              {coordinators.length === 0 ? (
                <p className="text-sm text-gray-400">No coordinators assigned.</p>
              ) : (
                <div className="space-y-2">
                  {coordinators.map(f => (
                    <div key={f._id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{f.name}</p>
                        <p className="text-xs text-gray-500">{f.designation} · {f.facultyId}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[f.availability] || 'bg-gray-100 text-gray-500'}`}>
                        {f.availability || 'Offline'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card bg-blue-50 border border-blue-100">
              <h3 className="font-semibold text-blue-900 mb-2">Submission Rules</h3>
              <ul className="text-xs text-blue-800 space-y-1 list-disc list-inside">
                <li>Document types: <strong>Event</strong> or <strong>Other</strong></li>
                <li>Default workflow: Coordinators → HOD → Principal</li>
                <li>Custom: add HODs from other departments after Principal</li>
                <li>All documents require at least one attached file</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
