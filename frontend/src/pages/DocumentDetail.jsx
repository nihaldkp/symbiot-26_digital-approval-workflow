import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import WorkflowVisualizer from '../components/WorkflowVisualizer';
import SignaturePad from '../components/SignaturePad';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function DocumentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [comment, setComment] = useState('');
  const [signature, setSignature] = useState(user?.signature || '');
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [resubmitDesc, setResubmitDesc] = useState('');
  const [resubmitFiles, setResubmitFiles] = useState([]);
  const [showVersions, setShowVersions] = useState(false);

  const fetchDoc = async () => {
    try {
      const { data } = await api.get(`/documents/${id}`);
      setDoc(data);
      setResubmitDesc(data.description);
    } catch {
      navigate(-1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDoc(); }, [id]);

  const isMyTurn = () => {
    if (!doc || user?.role !== 'faculty') return false;
    if (!['Pending', 'Overdue'].includes(doc.overallStatus)) return false;
    const stage = doc.workflowStages?.[doc.currentStageIndex];
    return stage?.approver?._id === user._id || stage?.approver === user._id;
  };

  const handleApprove = async () => {
    if (!signature) {
      setShowSignaturePad(true);
      alert('Please add your digital signature before approving.');
      return;
    }
    setActionLoading('approve');
    try {
      const { data } = await api.put(`/documents/${id}/approve`, { comment, signature });
      setDoc(data);
      setComment('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve');
    } finally {
      setActionLoading('');
    }
  };

  const handleReject = async () => {
    if (!comment.trim()) {
      alert('Please provide a reason for rejection.');
      return;
    }
    if (!window.confirm('Are you sure you want to reject this document?')) return;
    setActionLoading('reject');
    try {
      const { data } = await api.put(`/documents/${id}/reject`, { comment });
      setDoc(data);
      setComment('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject');
    } finally {
      setActionLoading('');
    }
  };

  const handleRequestChanges = async () => {
    if (!comment.trim()) {
      alert('Please describe what changes are needed.');
      return;
    }
    setActionLoading('changes');
    try {
      const { data } = await api.put(`/documents/${id}/request-changes`, { comment });
      setDoc(data);
      setComment('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    } finally {
      setActionLoading('');
    }
  };

  const handleResubmit = async () => {
    setActionLoading('resubmit');
    const formData = new FormData();
    formData.append('description', resubmitDesc);
    resubmitFiles.forEach(f => formData.append('files', f));
    try {
      const { data } = await api.put(`/documents/${id}/resubmit`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setDoc(data);
    } catch (err) {
      alert(err.response?.data?.message || 'Resubmit failed');
    } finally {
      setActionLoading('');
    }
  };

  const STATUS_COLORS = {
    Pending: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Rejected: 'bg-red-100 text-red-800',
    'Needs Changes': 'bg-orange-100 text-orange-800',
    Overdue: 'bg-red-100 text-red-900'
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10 space-y-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-white rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (!doc) return null;

  const isOverdue = !['Approved', 'Rejected'].includes(doc.overallStatus) && new Date() > new Date(doc.deadline);
  const effectiveStatus = isOverdue ? 'Overdue' : doc.overallStatus;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900">
                {doc.title === 'Other' ? doc.customTitle : doc.title}
              </h1>
              <span className={`badge ${STATUS_COLORS[effectiveStatus] || STATUS_COLORS.Pending}`}>
                {effectiveStatus}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              Submitted by {doc.student?.name} ({doc.student?.usn || doc.student?.facultyId || doc.student?.clubId}) • {new Date(doc.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Workflow Visualizer */}
        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">Approval Workflow</h2>
          <WorkflowVisualizer
            stages={doc.workflowStages}
            currentStageIndex={doc.currentStageIndex}
            overallStatus={effectiveStatus}
            submitterRole={doc.submitterRole}
            submitterName={doc.student?.name}
          />
        </div>

        {/* Document Content */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-900">Document Details</h2>

          <div>
            <span className="text-xs text-gray-400 uppercase tracking-wide">Description</span>
            <p className="mt-1 text-gray-700 whitespace-pre-wrap text-sm">{doc.description}</p>
          </div>

          {doc.files?.length > 0 && (
            <div>
              <span className="text-xs text-gray-400 uppercase tracking-wide">Attachments</span>
              <div className="mt-2 space-y-1">
                {doc.files.map((f, i) => (
                  <a
                    key={i}
                    href={f}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                    </svg>
                    {f.split('/').pop()}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-gray-400">Deadline</span>
              <p className={`font-medium ${isOverdue ? 'text-red-600' : 'text-gray-900'}`}>
                {new Date(doc.deadline).toLocaleString()} {isOverdue && '(OVERDUE)'}
              </p>
            </div>
            <div>
              <span className="text-xs text-gray-400">Workflow Type</span>
              <p className="font-medium text-gray-900 capitalize">{doc.workflowType?.replace(/_/g, ' ')}</p>
            </div>
          </div>
        </div>

        {/* Faculty Action Panel */}
        {user?.role === 'faculty' && isMyTurn() && (
          <div className="card border-2 border-blue-200 bg-blue-50/30 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
              <h2 className="font-semibold text-blue-900">Action Required — Your Turn</h2>
            </div>

            {/* Signature */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">Digital Signature</label>
                <button
                  type="button"
                  onClick={() => setShowSignaturePad(!showSignaturePad)}
                  className="text-xs text-blue-600 hover:underline"
                >
                  {signature ? 'Update Signature' : 'Add Signature'}
                </button>
              </div>
              {signature && !showSignaturePad && (
                <div className="flex items-center gap-2">
                  <img src={signature} alt="Signature" className="h-10 border border-gray-200 rounded p-1 bg-white" />
                  <span className="text-xs text-green-600">✓ Signature ready</span>
                </div>
              )}
              {showSignaturePad && (
                <SignaturePad
                  existingSignature={signature}
                  onSave={sig => { setSignature(sig); setShowSignaturePad(false); }}
                />
              )}
              {!signature && !showSignaturePad && (
                <p className="text-xs text-red-500">⚠️ Signature required to approve</p>
              )}
            </div>

            {/* Comment */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Comment <span className="text-gray-400 text-xs">(required for reject / request changes)</span>
              </label>
              <textarea
                className="input min-h-[80px] resize-none"
                placeholder="Add your comment or feedback..."
                value={comment}
                onChange={e => setComment(e.target.value)}
              />
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleApprove}
                disabled={!!actionLoading}
                className="btn-success flex items-center gap-2"
              >
                {actionLoading === 'approve' ? 'Approving...' : '✓ Approve'}
              </button>
              <button
                type="button"
                onClick={handleRequestChanges}
                disabled={!!actionLoading}
                className="bg-orange-500 hover:bg-orange-600 text-white font-medium py-2 px-4 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {actionLoading === 'changes' ? 'Sending...' : '✏️ Request Changes'}
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={!!actionLoading}
                className="btn-danger flex items-center gap-2"
              >
                {actionLoading === 'reject' ? 'Rejecting...' : '✗ Reject'}
              </button>
            </div>
          </div>
        )}

        {/* Student Resubmit Panel */}
        {user?.role === 'student' && doc.overallStatus === 'Needs Changes' && (
          <div className="card border-2 border-orange-200 bg-orange-50/30 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
              <h2 className="font-semibold text-orange-900">Changes Requested — Please Update</h2>
            </div>

            {/* Show the feedback */}
            {doc.workflowStages?.[doc.currentStageIndex]?.comment && (
              <div className="bg-orange-100 border border-orange-200 rounded-lg p-3">
                <p className="text-xs text-orange-600 font-medium">Feedback from {doc.workflowStages[doc.currentStageIndex]?.approver?.name}:</p>
                <p className="text-sm text-orange-800 mt-1">{doc.workflowStages[doc.currentStageIndex]?.comment}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Updated Description *</label>
              <textarea
                className="input min-h-[120px] resize-y"
                value={resubmitDesc}
                onChange={e => setResubmitDesc(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Updated Attachments (optional)</label>
              <input
                type="file"
                multiple
                className="input text-sm"
                onChange={e => setResubmitFiles(Array.from(e.target.files))}
              />
            </div>
            <button
              type="button"
              onClick={handleResubmit}
              disabled={!!actionLoading}
              className="btn-primary"
            >
              {actionLoading === 'resubmit' ? 'Resubmitting...' : '🔄 Resubmit Document'}
            </button>
          </div>
        )}

        {/* Stage history */}
        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">Approval History</h2>
          <div className="space-y-3">
            {doc.workflowStages?.map((stage, idx) => (
              <div
                key={stage._id || idx}
                className={`flex items-start gap-3 p-3 rounded-lg ${stage.status === 'Approved' ? 'bg-green-50' : stage.status === 'Rejected' ? 'bg-red-50' : stage.status === 'Needs Changes' ? 'bg-orange-50' : 'bg-gray-50'}`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${stage.status === 'Approved' ? 'bg-green-500 text-white' : stage.status === 'Rejected' ? 'bg-red-500 text-white' : stage.status === 'Needs Changes' ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                  {idx === doc.currentStageIndex && ['Pending', 'Overdue'].includes(doc.overallStatus) ? '→' : idx + 1}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{stage.approver?.name || 'Unknown'}</p>
                      <p className="text-xs text-gray-400">{stage.approver?.designation}</p>
                    </div>
                    <span className={`badge text-xs ${stage.status === 'Approved' ? 'bg-green-100 text-green-700' : stage.status === 'Rejected' ? 'bg-red-100 text-red-700' : stage.status === 'Needs Changes' ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'}`}>
                      {stage.status}
                    </span>
                  </div>
                  {stage.comment && <p className="text-sm text-gray-600 mt-1 italic">"{stage.comment}"</p>}
                  {stage.signature && (
                    <div className="mt-1">
                      <img src={stage.signature} alt="sig" className="h-8 border border-gray-200 rounded bg-white p-0.5" />
                    </div>
                  )}
                  {stage.actedAt && (
                    <p className="text-xs text-gray-400 mt-1">{new Date(stage.actedAt).toLocaleString()}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Version History */}
        {doc.versions?.length > 0 && (
          <div className="card">
            <button
              className="flex items-center justify-between w-full font-semibold text-gray-900"
              onClick={() => setShowVersions(!showVersions)}
            >
              <span>Version History ({doc.versions.length})</span>
              <svg className={`w-4 h-4 transition-transform ${showVersions ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showVersions && (
              <div className="mt-4 space-y-3">
                {doc.versions.map((v, i) => (
                  <div key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">Version {i + 1}</span>
                      <span className="text-xs text-gray-400">{new Date(v.submittedAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-gray-600 whitespace-pre-wrap">{v.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
