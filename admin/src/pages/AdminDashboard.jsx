import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminNavbar from '../components/AdminNavbar';
import api from '../api/axios';

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/analytics').then(r => setAnalytics(r.data)).finally(() => setLoading(false));
  }, []);

  const STAT_CARDS = analytics ? [
    { label: 'Total Students', value: analytics.totalStudents, color: 'blue', link: '/students' },
    { label: 'Total Faculty', value: analytics.totalFaculty, color: 'purple', link: '/faculty' },
    { label: 'Total Documents', value: analytics.totalDocuments, color: 'gray', link: '/analytics' },
    { label: 'Pending', value: analytics.byStatus.pending, color: 'yellow', link: '/analytics' },
    { label: 'Approved', value: analytics.byStatus.approved, color: 'green', link: '/analytics' },
    { label: 'Rejected', value: analytics.byStatus.rejected, color: 'red', link: '/analytics' },
    { label: 'Needs Changes', value: analytics.byStatus.needsChanges, color: 'orange', link: '/analytics' },
    { label: 'Overdue', value: analytics.byStatus.overdue, color: 'rose', link: '/analytics' }
  ] : [];

  const STATUS_COLORS = {
    Pending: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Rejected: 'bg-red-100 text-red-800',
    'Needs Changes': 'bg-orange-100 text-orange-800',
    Overdue: 'bg-red-200 text-red-900'
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNavbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <div className="flex gap-3">
            <Link to="/students" className="btn-primary text-sm">+ Add Student</Link>
            <Link to="/faculty" className="btn-secondary text-sm">+ Add Faculty</Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => <div key={i} className="h-24 bg-white rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
              {STAT_CARDS.map(({ label, value, color, link }) => (
                <Link key={label} to={link} className="card p-4 hover:shadow-md transition-shadow block">
                  <p className="text-sm text-gray-500">{label}</p>
                  <p className={`text-3xl font-bold text-${color}-600 mt-1`}>{value}</p>
                </Link>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <Link to="/students" className="card flex items-center gap-4 hover:shadow-md transition-shadow cursor-pointer">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Manage Students</p>
                  <p className="text-sm text-gray-500">Add, edit, assign mentors</p>
                </div>
              </Link>
              <Link to="/faculty" className="card flex items-center gap-4 hover:shadow-md transition-shadow cursor-pointer">
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Manage Faculty</p>
                  <p className="text-sm text-gray-500">Add, edit, assign roles</p>
                </div>
              </Link>
              <Link to="/analytics" className="card flex items-center gap-4 hover:shadow-md transition-shadow cursor-pointer">
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Analytics</p>
                  <p className="text-sm text-gray-500">View system statistics</p>
                </div>
              </Link>
            </div>

            {/* Recent Documents */}
            <div className="card">
              <h2 className="font-semibold text-gray-900 mb-4">Recent Documents</h2>
              {analytics?.recentDocuments?.length === 0 ? (
                <p className="text-gray-400 text-sm">No documents submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left py-2 px-3 text-gray-500 font-medium">Student</th>
                        <th className="text-left py-2 px-3 text-gray-500 font-medium">Title</th>
                        <th className="text-left py-2 px-3 text-gray-500 font-medium">Status</th>
                        <th className="text-left py-2 px-3 text-gray-500 font-medium">Stage</th>
                        <th className="text-left py-2 px-3 text-gray-500 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.recentDocuments.map(doc => (
                        <tr key={doc._id} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-2 px-3">
                            <p className="font-medium">{doc.student?.name}</p>
                            <p className="text-xs text-gray-400">{doc.student?.usn}</p>
                          </td>
                          <td className="py-2 px-3">{doc.title}</td>
                          <td className="py-2 px-3">
                            <span className={`badge ${STATUS_COLORS[doc.overallStatus] || 'bg-gray-100 text-gray-600'}`}>
                              {doc.overallStatus}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-gray-500">
                            {doc.currentStageIndex + 1}/{doc.workflowStages?.length || 0}
                          </td>
                          <td className="py-2 px-3 text-gray-400 text-xs">
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
