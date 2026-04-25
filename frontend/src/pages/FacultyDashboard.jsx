import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import DocumentCard from '../components/DocumentCard';
import SignaturePad from '../components/SignaturePad';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const AVAILABILITY_OPTIONS = ['Available', 'Busy', 'In Class', 'Offline'];
const AVAILABILITY_COLORS = {
  Available: 'bg-green-100 text-green-800 border-green-200',
  Busy: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'In Class': 'bg-blue-100 text-blue-800 border-blue-200',
  Offline: 'bg-gray-100 text-gray-600 border-gray-200'
};

export default function FacultyDashboard() {
  const { user, refreshUser } = useAuth();
  const [pendingDocs, setPendingDocs] = useState([]);
  const [allDocs, setAllDocs] = useState([]);
  const [activePanel, setActivePanel] = useState('pending');
  const [availability, setAvailability] = useState(user?.availability || 'Available');
  const [updatingAvail, setUpdatingAvail] = useState(false);
  const [showSigPad, setShowSigPad] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [meetingRequests, setMeetingRequests] = useState([]);
  const [respondingMeeting, setRespondingMeeting] = useState(null); // { id, comment }

  const fetchDocs = async () => {
    try {
      const [pendingRes, allRes] = await Promise.all([
        api.get('/documents/pending-for-me'),
        api.get('/documents', { params: search ? { search } : {} })
      ]);
      setPendingDocs(pendingRes.data);
      setAllDocs(allRes.data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchDocs(); }, [search]);

  const fetchMeetings = () => {
    api.get('/meetings').then(r => setMeetingRequests(r.data)).catch(() => {});
  };
  useEffect(() => { fetchMeetings(); }, []);

  // Poll for new pending docs
  useEffect(() => {
    const interval = setInterval(() => {
      api.get('/documents/pending-for-me').then(r => setPendingDocs(r.data)).catch(() => {});
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  const handleAvailabilityChange = async (val) => {
    setAvailability(val);
    setUpdatingAvail(true);
    try {
      await api.put('/faculty/availability', { availability: val });
      await refreshUser();
    } catch {
      // revert
      setAvailability(user?.availability || 'Available');
    } finally {
      setUpdatingAvail(false);
    }
  };

  const handleSaveSignature = async (sig) => {
    try {
      await api.put('/faculty/signature', { signature: sig });
      await refreshUser();
      setShowSigPad(false);
      alert('Signature saved successfully!');
    } catch {
      alert('Failed to save signature');
    }
  };

  const handleRespondMeeting = async (id, status, comment) => {
    try {
      await api.put(`/meetings/${id}/respond`, { status, comment });
      fetchMeetings();
      setRespondingMeeting(null);
    } catch {
      alert('Failed to respond');
    }
  };

  const stats = {
    pending: pendingDocs.length,
    total: allDocs.length,
    approved: allDocs.filter(d => d.workflowStages?.some(s => s.approver?._id === user?._id && s.status === 'Approved')).length,
    rejected: allDocs.filter(d => d.workflowStages?.some(s => s.approver?._id === user?._id && s.status === 'Rejected')).length
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Faculty Dashboard</h1>
            <p className="text-gray-500 mt-0.5">
              {user?.designation} {user?.department ? `• ${user.department}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Link
              to="/faculty/submit"
              className="btn-primary text-sm"
            >
              + Submit Document
            </Link>
            {/* Availability selector */}
            <span className="text-sm text-gray-500">Status:</span>
            <div className="flex gap-1 flex-wrap">
              {AVAILABILITY_OPTIONS.map(opt => (
                <button
                  key={opt}
                  onClick={() => handleAvailabilityChange(opt)}
                  disabled={updatingAvail}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all ${availability === opt ? AVAILABILITY_COLORS[opt] + ' border-current' : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'}`}
                >
                  {opt}
                </button>
              ))}
            </div>
            {updatingAvail && <span className="text-xs text-gray-400">Saving...</span>}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Awaiting My Action', value: stats.pending, color: 'yellow' },
            { label: 'Total Involved', value: stats.total, color: 'blue' },
            { label: 'I Approved', value: stats.approved, color: 'green' },
            { label: 'I Rejected', value: stats.rejected, color: 'red' }
          ].map(({ label, value, color }) => (
            <div key={label} className="card p-4">
              <p className="text-sm text-gray-500 leading-tight">{label}</p>
              <p className={`text-2xl font-bold text-${color}-600 mt-1`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main document area */}
          <div className="lg:col-span-2">
            {/* Tabs */}
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setActivePanel('pending')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${activePanel === 'pending' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
              >
                Pending Actions
                {pendingDocs.length > 0 && (
                  <span className={`w-5 h-5 rounded-full text-xs flex items-center justify-center ${activePanel === 'pending' ? 'bg-white text-blue-600' : 'bg-red-500 text-white'}`}>
                    {pendingDocs.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActivePanel('all')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activePanel === 'all' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
              >
                All Documents
              </button>
              <button
                onClick={() => setActivePanel('meetings')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${activePanel === 'meetings' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
              >
                Meeting Requests
                {meetingRequests.filter(m => m.status === 'Pending').length > 0 && (
                  <span className={`w-5 h-5 rounded-full text-xs flex items-center justify-center ${activePanel === 'meetings' ? 'bg-white text-blue-600' : 'bg-red-500 text-white'}`}>
                    {meetingRequests.filter(m => m.status === 'Pending').length}
                  </span>
                )}
              </button>
            </div>

            {activePanel === 'all' && (
              <div className="mb-3">
                <input
                  type="text"
                  className="input"
                  placeholder="Search documents..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-3">
              {loading ? (
                [...Array(3)].map((_, i) => <div key={i} className="h-24 bg-white rounded-xl animate-pulse" />)
              ) : activePanel === 'meetings' ? (
                meetingRequests.length === 0 ? (
                  <div className="card text-center py-10 text-gray-400">No meeting requests yet.</div>
                ) : meetingRequests.map(req => (
                  <div key={req._id} className="card space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{req.from?.name}</p>
                        <p className="text-xs text-gray-400">{req.from?.usn} • {new Date(req.createdAt).toLocaleDateString('en-IN')}</p>
                      </div>
                      <span className={`badge text-xs px-2 py-1 rounded-full ${
                        req.status === 'Pending' ? 'bg-yellow-100 text-yellow-700' :
                        req.status === 'Accepted' ? 'bg-green-100 text-green-700' :
                        'bg-red-100 text-red-700'
                      }`}>{req.status}</span>
                    </div>
                    <p className="text-sm text-gray-700">{req.message}</p>
                    {req.status === 'Pending' && (
                      respondingMeeting?.id === req._id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            className="input text-sm"
                            placeholder="Optional comment..."
                            value={respondingMeeting.comment}
                            onChange={e => setRespondingMeeting(prev => ({ ...prev, comment: e.target.value }))}
                          />
                          <div className="flex gap-2">
                            <button className="btn-primary text-sm flex-1" onClick={() => handleRespondMeeting(req._id, 'Accepted', respondingMeeting.comment)}>Accept</button>
                            <button className="btn-secondary text-sm flex-1" onClick={() => handleRespondMeeting(req._id, 'Rejected', respondingMeeting.comment)}>Reject</button>
                            <button className="text-xs text-gray-400" onClick={() => setRespondingMeeting(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button className="text-xs text-blue-600 hover:underline" onClick={() => setRespondingMeeting({ id: req._id, comment: '' })}>Respond</button>
                      )
                    )}
                    {req.comment && <p className="text-xs text-gray-500 italic">Comment: {req.comment}</p>}
                  </div>
                ))
              ) : (activePanel === 'pending' ? pendingDocs : allDocs).length === 0 ? (
                <div className="card text-center py-10 text-gray-400">
                  <svg className="w-10 h-10 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <p>{activePanel === 'pending' ? 'No documents waiting for your action.' : 'No documents found.'}</p>
                </div>
              ) : (
                (activePanel === 'pending' ? pendingDocs : allDocs).map(doc => (
                  <DocumentCard key={doc._id} doc={doc} linkBase="/faculty/documents" />
                ))
              )}
            </div>
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            {/* Profile card */}
            <div className="card">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <span className="text-blue-700 text-xl font-bold">{user?.name?.charAt(0)}</span>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{user?.name}</p>
                  <p className="text-sm text-gray-500">{user?.facultyId} • {user?.designation}</p>
                </div>
              </div>

              {user?.subjects?.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs text-gray-400 mb-1">Subjects</p>
                  <div className="flex flex-wrap gap-1">
                    {user.subjects.map(s => (
                      <span key={s} className="badge bg-blue-50 text-blue-700 text-xs">{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {user?.classesHandled?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Classes</p>
                  <div className="flex flex-wrap gap-1">
                    {user.classesHandled.map((c, i) => (
                      <span key={i} className="badge bg-gray-100 text-gray-600 text-xs">
                        {c.branch} Sem{c.semester}-{c.section}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Digital Signature */}
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-900">Digital Signature</h3>
                <button
                  onClick={() => setShowSigPad(!showSigPad)}
                  className="text-xs text-blue-600 hover:underline"
                >
                  {user?.signature ? 'Update' : 'Create'}
                </button>
              </div>

              {user?.signature && !showSigPad ? (
                <div>
                  <img src={user.signature} alt="Your signature" className="h-16 border border-gray-200 rounded-lg p-2 bg-white w-full object-contain" />
                  <p className="text-xs text-green-600 mt-1">✓ Signature saved</p>
                </div>
              ) : (
                <p className="text-sm text-gray-400">No signature saved yet.</p>
              )}

              {showSigPad && (
                <div className="mt-3">
                  <SignaturePad existingSignature={user?.signature} onSave={handleSaveSignature} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
