import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import FacultyAvailability from '../components/FacultyAvailability';
import DocumentCard from '../components/DocumentCard';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Needs Changes', 'Overdue'];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadingFaculty, setLoadingFaculty] = useState(true);
  const [activePanel, setActivePanel] = useState('documents'); // 'documents' | 'availability' | 'meetings'
  const [meetings, setMeetings] = useState([]);
  const [meetingModal, setMeetingModal] = useState(null); // { facultyId, name }
  const [meetingMsg, setMeetingMsg] = useState('');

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
      setLoadingDocs(false);
    }
  };

  const fetchFaculty = async () => {
    try {
      const { data } = await api.get('/faculty');
      setFaculty(data);
    } catch {
      // ignore
    } finally {
      setLoadingFaculty(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [activeTab, search]);

  useEffect(() => {
    fetchFaculty();
    // Refresh faculty every 30 seconds
    const interval = setInterval(fetchFaculty, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchMeetings = () => {
    api.get('/meetings').then(r => setMeetings(r.data)).catch(() => {});
  };
  useEffect(() => { fetchMeetings(); }, []);

  const handleSendMeeting = async () => {
    if (!meetingModal || !meetingMsg.trim()) return;
    try {
      await api.post('/meetings', { to: meetingModal.facultyId, message: meetingMsg });
      setMeetingModal(null);
      setMeetingMsg('');
      fetchMeetings();
      setActivePanel('meetings');
    } catch {
      alert('Failed to send request');
    }
  };

  const stats = {
    total: documents.length,
    pending: documents.filter(d => d.overallStatus === 'Pending').length,
    approved: documents.filter(d => d.overallStatus === 'Approved').length,
    rejected: documents.filter(d => d.overallStatus === 'Rejected').length
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Student Dashboard</h1>
            <p className="text-gray-500 mt-0.5">
              {user?.branch} | Sem {user?.semester} | Section {user?.section}
            </p>
          </div>
          <Link to="/student/submit" className="btn-primary flex items-center gap-2 w-fit">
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

        {/* Panel Toggle */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActivePanel('documents')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activePanel === 'documents' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            My Documents
          </button>
          <button
            onClick={() => setActivePanel('availability')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activePanel === 'availability' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            Faculty Availability
          </button>
          <button
            onClick={() => setActivePanel('meetings')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${activePanel === 'meetings' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            Meetings
            {meetings.filter(m => m.status !== 'Pending').length > 0 && (
              <span className="w-5 h-5 rounded-full bg-green-500 text-white text-xs flex items-center justify-center">
                {meetings.filter(m => m.status !== 'Pending').length}
              </span>
            )}
          </button>
        </div>

        {activePanel === 'documents' ? (
          <div className="card">
            {/* Filters */}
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

            {/* Documents list */}
            {loadingDocs ? (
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
                <Link to="/student/submit" className="text-blue-600 hover:underline text-sm mt-1 inline-block">
                  Submit your first document →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map(doc => (
                  <DocumentCard key={doc._id} doc={doc} linkBase="/student/documents" />
                ))}
              </div>
            )}
          </div>
        ) : activePanel === 'meetings' ? (
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Meeting Requests</h2>
            {meetings.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No meeting requests yet. Request one from Faculty Availability.</p>
            ) : (
              <div className="space-y-3">
                {meetings.map(req => (
                  <div key={req._id} className="border border-gray-200 rounded-lg p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-gray-900">To: {req.to?.name} <span className="text-xs text-gray-400">({req.to?.designation})</span></p>
                      <span className={`badge text-xs px-2 py-1 rounded-full ${
                        req.status === 'Pending' ? 'bg-yellow-100 text-yellow-700' :
                        req.status === 'Accepted' ? 'bg-green-100 text-green-700' :
                        'bg-red-100 text-red-700'
                      }`}>{req.status}</span>
                    </div>
                    <p className="text-sm text-gray-600">{req.message}</p>
                    {req.comment && <p className="text-xs text-gray-500 italic">Faculty reply: {req.comment}</p>}
                    <p className="text-xs text-gray-400">{new Date(req.createdAt).toLocaleDateString('en-IN')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-1">Faculty Availability</h2>
            <p className="text-sm text-gray-500 mb-4">
              Showing availability for faculty assigned to your class
              {user?.assignedMentor && ` (Mentor: ${user.assignedMentor.name})`}
            </p>
            {loadingFaculty ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-14 bg-gray-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <FacultyAvailability faculty={faculty} onRequestMeeting={(fac) => setMeetingModal({ facultyId: fac._id, name: fac.name })} />
            )}
          </div>
        )}

        {/* Meeting request modal */}
        {meetingModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
              <h3 className="font-semibold text-gray-900">Request Meeting with {meetingModal.name}</h3>
              <textarea
                className="input min-h-[100px] resize-y"
                placeholder="Describe the reason for meeting..."
                value={meetingMsg}
                onChange={e => setMeetingMsg(e.target.value)}
              />
              <div className="flex gap-3 justify-end">
                <button className="btn-secondary" onClick={() => { setMeetingModal(null); setMeetingMsg(''); }}>Cancel</button>
                <button className="btn-primary" onClick={handleSendMeeting}>Send Request</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
