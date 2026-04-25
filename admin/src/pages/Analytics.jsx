import { useState, useEffect } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import api from '../api/axios';

const STATUS_COLORS = {
  Pending: { bar: 'bg-yellow-400', bg: 'bg-yellow-50', text: 'text-yellow-700', badge: 'bg-yellow-100 text-yellow-800' },
  Approved: { bar: 'bg-green-500', bg: 'bg-green-50', text: 'text-green-700', badge: 'bg-green-100 text-green-800' },
  Rejected: { bar: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', badge: 'bg-red-100 text-red-800' },
  'Needs Changes': { bar: 'bg-orange-400', bg: 'bg-orange-50', text: 'text-orange-700', badge: 'bg-orange-100 text-orange-800' },
  Overdue: { bar: 'bg-rose-500', bg: 'bg-rose-50', text: 'text-rose-700', badge: 'bg-rose-100 text-rose-800' }
};

function DonutChart({ data, total }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = Object.entries(data).filter(([, v]) => v > 0);

  const COLORS = {
    Pending: '#facc15',
    Approved: '#22c55e',
    Rejected: '#ef4444',
    'Needs Changes': '#f97316',
    Overdue: '#e11d48'
  };

  return (
    <svg viewBox="0 0 160 160" className="w-40 h-40">
      <circle cx="80" cy="80" r={radius} fill="none" stroke="#f3f4f6" strokeWidth="22" />
      {total === 0 ? null : segments.map(([label, value]) => {
        const pct = value / total;
        const dash = pct * circumference;
        const el = (
          <circle
            key={label}
            cx="80" cy="80" r={radius}
            fill="none"
            stroke={COLORS[label] || '#94a3b8'}
            strokeWidth="22"
            strokeDasharray={`${dash} ${circumference}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 80 80)"
          />
        );
        offset += dash;
        return el;
      })}
      <text x="80" y="80" textAnchor="middle" dominantBaseline="middle" className="text-2xl font-bold" style={{ fontSize: '24px', fontWeight: 'bold', fill: '#111' }}>
        {total}
      </text>
      <text x="80" y="100" textAnchor="middle" style={{ fontSize: '11px', fill: '#6b7280' }}>
        docs
      </text>
    </svg>
  );
}

const TABS = [
  { key: 'all',     label: 'All' },
  { key: 'student', label: 'Students' },
  { key: 'faculty', label: 'Faculty' },
  { key: 'club',    label: 'Clubs' }
];

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState(null); // full document for modal
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [activeTab, setActiveTab] = useState('all');

  const openDoc = async (id) => {
    setLoadingDoc(true);
    try {
      const { data: doc } = await api.get(`/admin/documents/${id}`);
      setSelectedDoc(doc);
    } catch {
      alert('Failed to load document details');
    } finally {
      setLoadingDoc(false);
    }
  };

  useEffect(() => {
    api.get('/admin/analytics').then(r => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AdminNavbar />
        <div className="max-w-7xl mx-auto px-4 py-10 space-y-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-white rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  const { totalStudents, totalFaculty, totalDocuments, byStatus, recentDocuments } = data;
  const filteredDocs = activeTab === 'all'
    ? recentDocuments
    : recentDocuments.filter(d => d.submitterRole === activeTab);
  const chartData = { Pending: byStatus.pending, Approved: byStatus.approved, Rejected: byStatus.rejected, 'Needs Changes': byStatus.needsChanges, Overdue: byStatus.overdue };

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNavbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">System Analytics</h1>

        {/* Overview cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Students', value: totalStudents, color: 'blue', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197' },
            { label: 'Faculty', value: totalFaculty, color: 'purple', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
            { label: 'Documents', value: totalDocuments, color: 'gray', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
            { label: 'Approval Rate', value: totalDocuments > 0 ? `${Math.round((byStatus.approved / totalDocuments) * 100)}%` : '—', color: 'green', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' }
          ].map(({ label, value, color, icon }) => (
            <div key={label} className="card p-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 bg-${color}-100 rounded-xl flex items-center justify-center flex-shrink-0`}>
                  <svg className={`w-5 h-5 text-${color}-600`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className={`text-2xl font-bold text-${color}-600`}>{value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Document status breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Document Status Breakdown</h2>
            <div className="flex items-center gap-6">
              <DonutChart data={chartData} total={totalDocuments} />
              <div className="space-y-2 flex-1">
                {Object.entries(chartData).map(([label, value]) => {
                  const cfg = STATUS_COLORS[label];
                  const pct = totalDocuments > 0 ? Math.round((value / totalDocuments) * 100) : 0;
                  return (
                    <div key={label}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className={`font-medium ${cfg?.text}`}>{label}</span>
                        <span className="text-gray-500">{value} ({pct}%)</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div className={`h-1.5 rounded-full ${cfg?.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Status Summary</h2>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(chartData).map(([label, value]) => {
                const cfg = STATUS_COLORS[label];
                return (
                  <div key={label} className={`rounded-xl p-4 ${cfg?.bg}`}>
                    <p className={`text-2xl font-bold ${cfg?.text}`}>{value}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent documents table */}
        <div className="card">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="font-semibold text-gray-900">Recent Documents</h2>
            <div className="flex gap-1">
              {TABS.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    activeTab === tab.key
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >{tab.label}</button>
              ))}
            </div>
          </div>
          {filteredDocs?.length === 0 ? (
            <p className="text-gray-400 text-sm">No documents found for this category.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {['Submitter', 'Role', 'Title', 'Status', 'Progress', 'Submitted'].map(h => (
                      <th key={h} className="text-left py-2 px-3 text-xs text-gray-500 font-medium uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredDocs.map(doc => {
                    const cfg = STATUS_COLORS[doc.overallStatus];
                    const stages = doc.workflowStages?.length || 0;
                    const approved = doc.workflowStages?.filter(s => s.status === 'Approved').length || 0;
                    const submitterId = doc.student?.usn || doc.student?.facultyId || doc.student?.clubId || '';
                    const roleLabel = doc.submitterRole === 'faculty' ? 'Faculty' : doc.submitterRole === 'club' ? 'Club' : 'Student';
                    const roleBadge = doc.submitterRole === 'faculty' ? 'bg-purple-100 text-purple-700' : doc.submitterRole === 'club' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700';
                    return (
                      <tr key={doc._id} className="hover:bg-gray-50 cursor-pointer" onClick={() => openDoc(doc._id)}>
                        <td className="py-2 px-3">
                          <p className="font-medium text-gray-900">{doc.student?.name}</p>
                          <p className="text-xs text-gray-400">{submitterId}</p>
                        </td>
                        <td className="py-2 px-3"><span className={`badge text-xs ${roleBadge}`}>{roleLabel}</span></td>
                        <td className="py-2 px-3 font-medium text-gray-900">{doc.title === 'Other' ? doc.customTitle : doc.title}</td>
                        <td className="py-2 px-3"><span className={`badge ${cfg?.badge || 'bg-gray-100 text-gray-600'}`}>{doc.overallStatus}</span></td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 bg-gray-100 rounded-full h-1.5">
                              <div className="h-1.5 rounded-full bg-blue-500" style={{ width: stages > 0 ? `${(approved / stages) * 100}%` : '0%' }} />
                            </div>
                            <span className="text-xs text-gray-400">{approved}/{stages}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 bg-gray-100 rounded-full h-1.5">
                              <div className="h-1.5 rounded-full bg-blue-500" style={{ width: stages > 0 ? `${(approved / stages) * 100}%` : '0%' }} />
                            </div>
                            <span className="text-xs text-gray-400">{approved}/{stages}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-xs text-gray-400">
                          {new Date(doc.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Document Detail Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedDoc(null)}>
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-xl text-gray-900">{selectedDoc.title === 'Other' ? selectedDoc.customTitle : selectedDoc.title}</h2>
              <div className="flex items-center gap-2">
                <button
                  className="btn-secondary text-sm"
                  onClick={() => {
                    const w = window.open('', '_blank');
                    const title = selectedDoc.title === 'Other' ? selectedDoc.customTitle : selectedDoc.title;
                    const submitterId = selectedDoc.student?.usn || selectedDoc.student?.facultyId || selectedDoc.student?.clubId || '';
                    const roleLabel = selectedDoc.submitterRole === 'faculty' ? 'Faculty' : selectedDoc.submitterRole === 'club' ? 'Club' : 'Student';
                    const finalSig = [...(selectedDoc.workflowStages || [])].reverse().find(s => s.status === 'Approved' && s.signature);
                    w.document.write(`<html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;padding:24px;max-width:700px}h2{margin-bottom:8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f3f4f6}</style></head><body>`);
                    w.document.write(`<h2>${title}</h2>`);
                    w.document.write(`<p><strong>From:</strong> ${selectedDoc.student?.name} (${submitterId}) &mdash; ${roleLabel}</p>`);
                    w.document.write(`<p><strong>Subject:</strong> ${selectedDoc.description}</p>`);
                    w.document.write(`<p><strong>Status:</strong> ${selectedDoc.overallStatus}</p>`);
                    w.document.write(`<p><strong>Date:</strong> ${new Date(selectedDoc.createdAt).toLocaleDateString('en-IN')}</p>`);
                    w.document.write('<h3>Approval Workflow</h3><table><thead><tr><th>#</th><th>Approver</th><th>Designation</th><th>Status</th><th>Comment</th><th>Signature</th></tr></thead><tbody>');
                    selectedDoc.workflowStages?.forEach((stage, idx) => {
                      const sigCell = stage.signature ? `<img src="${stage.signature}" style="height:40px;border:1px solid #ccc;padding:2px;"/>` : '—';
                      w.document.write(`<tr><td>${idx + 1}</td><td>${stage.approver?.name || ''}</td><td>${stage.approver?.designation || ''}</td><td>${stage.status}</td><td>${stage.comment || ''}</td><td>${sigCell}</td></tr>`);
                    });
                    w.document.write('</tbody></table>');
                    if (finalSig) {
                      w.document.write(`<div style="margin-top:24px;border-top:1px solid #ddd;padding-top:16px"><strong>Final Approval Signature:</strong><br/><img src="${finalSig.signature}" style="height:60px;border:1px solid #ccc;padding:4px;margin-top:8px;"/></div>`);
                    }
                    w.document.write('</body></html>');
                    w.document.close();
                    w.print();
                  }}
                >
                  Print
                </button>
                <button className="text-gray-400 hover:text-gray-600" onClick={() => setSelectedDoc(null)}>✕</button>
              </div>
            </div>
            <div className="text-sm text-gray-600 space-y-1">
              <p><strong>From:</strong> {selectedDoc.student?.name} — {selectedDoc.student?.usn || selectedDoc.student?.facultyId} {selectedDoc.student?.designation ? `(${selectedDoc.student.designation})` : ''}</p>
              <p><strong>Branch:</strong> {selectedDoc.student?.branch || selectedDoc.student?.department}</p>
              <p><strong>Subject:</strong> {selectedDoc.description}</p>
              <p><strong>Status:</strong> <span className={`badge ${STATUS_COLORS[selectedDoc.overallStatus]?.badge || 'bg-gray-100 text-gray-600'}`}>{selectedDoc.overallStatus}</span></p>
              <p><strong>Submitted:</strong> {new Date(selectedDoc.createdAt).toLocaleDateString('en-IN')}</p>
              {selectedDoc.isBroadcast && <p className="text-blue-600 text-xs">Broadcast document</p>}
            </div>
            <div>
              <h3 className="font-semibold text-gray-800 mb-2">Workflow Stages</h3>
              <div className="space-y-2">
                {selectedDoc.workflowStages?.map((stage, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{stage.approver?.name}</p>
                      <p className="text-xs text-gray-400">{stage.approver?.designation} • {stage.approver?.facultyId}</p>
                      {stage.comment && <p className="text-xs text-gray-500 italic mt-1">{stage.comment}</p>}
                      {stage.actedAt && <p className="text-xs text-gray-400">{new Date(stage.actedAt).toLocaleDateString('en-IN')}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`badge text-xs ${
                        stage.status === 'Approved' ? 'bg-green-100 text-green-700' :
                        stage.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>{stage.status}</span>
                      {stage.signature && (
                        <img src={stage.signature} alt="sig" className="h-8 border rounded p-0.5 bg-white" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
