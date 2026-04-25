import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const WORKFLOW_OPTIONS = [
  { key: 'mentor_dhod_hod', label: 'Mentor → Deputy HOD → HOD' },
  { key: 'mentor_dhod_hod_principal', label: 'Mentor → Deputy HOD → HOD → Principal' },
  { key: 'mentor_all_lecturers', label: 'Mentor → All My Lecturers' },
  { key: 'particular_lecturers', label: 'Particular Lecturers Only' },
  { key: 'particular_lecturers_hod', label: 'Particular Lecturers → HOD' },
  { key: 'particular_lecturers_hod_principal', label: 'Particular Lecturers → HOD → Principal' },
  { key: 'event_coordinator_hod_principal', label: 'Event Coordinator → HOD → Principal' },
  { key: 'custom', label: 'Custom Workflow (Build Your Own)' }
];

const NEEDS_FACULTY_SELECT = ['particular_lecturers', 'particular_lecturers_hod', 'particular_lecturers_hod_principal', 'custom'];

export default function SubmitDocument() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [workflowOptions, setWorkflowOptions] = useState([]);
  const [title, setTitle] = useState('Event');
  const [customTitle, setCustomTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [workflowType, setWorkflowType] = useState('mentor_dhod_hod');
  const [selectedFaculty, setSelectedFaculty] = useState([]);
  const [customOrder, setCustomOrder] = useState([]); // for custom workflow

  const [faculty, setFaculty] = useState([]);
  const [validationIssues, setValidationIssues] = useState([]);
  const [fullValidation, setFullValidation] = useState(null); // { isValid, errors, warnings, passedChecks, extractedSummary }
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1); // 1: details, 2: workflow, 3: review

  useEffect(() => {
    api.get('/faculty').then(r => setFaculty(r.data)).catch(() => {});
    api.get('/documents/workflow-options').then(r => {
      setWorkflowOptions(r.data);
      if (r.data.length > 0) setWorkflowType(r.data[0].key);
    }).catch(() => {});
  }, []);

  // Step 1 → 2: Quick description-only validation
  const handleValidate = async () => {
    setValidationIssues([]);

    // Block if no files attached
    if (files.length === 0) {
      setValidationIssues(['At least one supporting document must be attached.']);
      return false;
    }

    try {
      const { data } = await api.post('/documents/validate', { title, description, customTitle });
      if (!data.valid) {
        setValidationIssues(data.issues);
        return false;
      }
      return true;
    } catch {
      return true;
    }
  };

  // Step 2 → 3: Full AI validation (description + uploaded files)
  const handleFullValidate = async () => {
    setValidating(true);
    setFullValidation(null);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('customTitle', customTitle);
      formData.append('description', description);
      files.forEach(f => formData.append('files', f));
      // Pass sender identity for AI verification
      if (user) {
        formData.append('senderName', user.name || '');
        formData.append('senderId', user.usn || user.facultyId || '');
      }

      const { data } = await api.post('/documents/validate-full', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFullValidation(data);
      return data.isValid;
    } catch (err) {
      // If the endpoint errors out, don't block submission
      console.warn('Full validation failed:', err.message);
      return true;
    } finally {
      setValidating(false);
    }
  };

  const handleNextStep = async () => {
    if (step === 1) {
      const ok = await handleValidate();
      if (ok) setStep(2);
    } else if (step === 2) {
      const ok = await handleFullValidate();
      if (ok) setStep(3);
      // If not valid, stay on step 2 and show results below the workflow selector
    }
  };

  const toggleFacultySelect = (id) => {
    setSelectedFaculty(prev =>
      prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]
    );
  };

  const addToCustomOrder = (id) => {
    if (!customOrder.includes(id)) setCustomOrder(prev => [...prev, id]);
  };
  const removeFromCustomOrder = (id) => setCustomOrder(prev => prev.filter(f => f !== id));

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitting(true);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('customTitle', customTitle);
    formData.append('description', description);
    formData.append('workflowType', workflowType);

    const facultyIds = workflowType === 'custom' ? customOrder : selectedFaculty;
    formData.append('selectedFacultyIds', JSON.stringify(facultyIds));

    files.forEach(f => formData.append('files', f));

    try {
      await api.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      navigate(homePath);
    } catch (err) {
      const msg = err.response?.data;
      if (msg?.errors && msg.errors.length > 0) {
        setFullValidation(msg);
        setStep(2);
      } else if (msg?.issues) {
        setValidationIssues(msg.issues);
        setStep(1);
      } else {
        alert(msg?.message || 'Submission failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const needsFacultyPicker = workflowOptions.find(o => o.key === workflowType)?.needsSelect || false;
  const currentWorkflowIsBroadcast = workflowOptions.find(o => o.key === workflowType)?.isBroadcast || false;
  const effectiveTitle = title === 'Other' ? customTitle || 'Document' : title;

  // Role-based home path
  const homePath = user?.role === 'faculty' ? '/faculty' : user?.role === 'club' ? '/club' : '/student';

  // For club_custom workflow: only HODs from other departments are selectable
  const pickerFaculty = (user?.role === 'club' && workflowType === 'club_custom')
    ? faculty.filter(f => f.designation === 'HOD' && f.department !== user?.department)
    : faculty;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(homePath)} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Submit Document</h1>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-6">
          {['Document Details', 'Workflow', 'Review & Submit'].map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${step > i + 1 ? 'bg-green-500 text-white' : step === i + 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                {step > i + 1 ? '✓' : i + 1}
              </div>
              <span className={`text-sm ${step === i + 1 ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>{s}</span>
              {i < 2 && <div className="w-8 h-0.5 bg-gray-200 ml-2" />}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <div className="card space-y-5">
              <h2 className="font-semibold text-lg text-gray-900">Document Details</h2>

              {/* Validation issues */}
              {validationIssues.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-red-600 font-medium text-sm">⚠️ AI Validation Issues</span>
                    <span className="badge bg-red-100 text-red-700 text-xs">Document cannot be submitted</span>
                  </div>
                  <ul className="space-y-1">
                    {validationIssues.map((issue, i) => (
                      <li key={i} className="text-sm text-red-700 flex items-start gap-1">
                        <span className="mt-0.5">•</span> {issue}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Document Type *</label>
                <select className="input" value={title} onChange={e => { setTitle(e.target.value); setValidationIssues([]); }}>
                  <option value="Event">Event</option>
                  {user?.role !== 'club' && <option value="Leave">Leave</option>}
                  {user?.role !== 'club' && <option value="Project">Project</option>}
                  <option value="Other">Other</option>
                </select>
              </div>

              {title === 'Other' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Custom Title *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Enter document title"
                    value={customTitle}
                    onChange={e => setCustomTitle(e.target.value)}
                    required
                  />
                </div>
              )}

              {/* Description hint */}
              {title !== 'Other' && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-700">
                  <strong>AI will check (in description AND uploaded file):</strong>
                  {title === 'Event' && ' date, venue/location, budget/cost'}
                  {title === 'Leave' && ' reason for leave, duration/dates'}
                  {title === 'Project' && ' objective/goal, expected outcome'}
                </div>
              )}

              {/* Description — short subject line */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject / Description *</label>
                <input
                  type="text"
                  maxLength={200}
                  className="input"
                  placeholder={
                    title === 'Event' ? 'e.g. Permission for Annual Day 2025 on 15 Jan' :
                    title === 'Leave' ? 'e.g. Leave request for 3 days due to medical reason' :
                    title === 'Project' ? 'e.g. Proposal to build IoT-based attendance system' :
                    'Brief subject of this document'
                  }
                  value={description}
                  onChange={e => { setDescription(e.target.value); setValidationIssues([]); }}
                  required
                />
                <p className="text-xs text-gray-400 mt-1">{description.length}/200 characters — keep it concise. All details go in the uploaded file.</p>
              </div>

              {/* File uploads */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Supporting Document <span className="text-red-500">*</span>
                  <span className="ml-2 text-xs font-normal text-gray-400">(PDF, DOCX, TXT, JPG, PNG — max 5MB each, up to 5 files)</span>
                </label>
                <div className={`rounded-lg border-2 border-dashed p-3 transition-colors ${
                  files.length === 0 ? 'border-red-300 bg-red-50' : 'border-green-300 bg-green-50'
                }`}>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.docx,.doc,.txt"
                    className="w-full text-sm file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                    onChange={e => { setFiles(Array.from(e.target.files)); setFullValidation(null); setValidationIssues([]); }}
                  />
                  {files.length === 0 ? (
                    <p className="text-xs text-red-500 mt-1">Required — AI will extract and verify content from your file(s).</p>
                  ) : (
                    <div className="mt-2 space-y-1">
                      {files.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-gray-600">
                          <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="font-medium">{f.name}</span>
                          <span className="text-gray-400">({(f.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      ))}
                      <p className="text-xs text-green-600 mt-1">AI will scan and validate content from these files.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button type="button" onClick={handleNextStep} className="btn-primary">
                  Next: Select Workflow →
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="card space-y-5">
              <h2 className="font-semibold text-lg text-gray-900">Select Approval Workflow</h2>

              <div className="space-y-2">
                {workflowOptions.map(opt => (
                  <label
                    key={opt.key}
                    className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${workflowType === opt.key ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <input
                      type="radio"
                      name="workflow"
                      value={opt.key}
                      checked={workflowType === opt.key}
                      onChange={() => { setWorkflowType(opt.key); setSelectedFaculty([]); setCustomOrder([]); }}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-800">{opt.label}</p>
                      {opt.isBroadcast && (
                        <p className="text-xs text-blue-600 mt-0.5">This will be sent as a broadcast (no approval required)</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>

              {currentWorkflowIsBroadcast && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                  <strong>Broadcast:</strong> This document will be delivered directly to all recipients. No approval steps are required.
                </div>
              )}

              {/* Faculty picker for "particular_lecturers" / club_custom types */}
              {needsFacultyPicker && workflowType !== 'custom' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {user?.role === 'club'
                      ? 'Select Additional HODs (from other departments)'
                      : 'Select Faculty Members'}
                    <span className="text-red-500"> *</span>
                  </label>
                  {user?.role === 'club' && (
                    <p className="text-xs text-blue-600 mb-2">These HODs will be added <strong>after</strong> the required chain (Coordinators → Your HOD → Principal).</p>
                  )}
                  <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-2">
                    {pickerFaculty
                      .filter(f => user?.role === 'club'
                        ? f.designation === 'HOD'
                        : ['Lecturer', 'Mentor', 'Mentor-Lecturer', 'HOD', 'Deputy HOD', 'Principal', 'Event Coordinator'].includes(f.designation))
                      .map(f => (
                        <label key={f._id} className={`flex items-center gap-3 p-2 rounded cursor-pointer hover:bg-gray-50 ${selectedFaculty.includes(f._id) ? 'bg-blue-50' : ''}`}>
                          <input
                            type="checkbox"
                            checked={selectedFaculty.includes(f._id)}
                            onChange={() => toggleFacultySelect(f._id)}
                          />
                          <div>
                            <p className="text-sm font-medium text-gray-800">{f.name}</p>
                            <p className="text-xs text-gray-400">{f.designation}{f.department ? ` · ${f.department}` : ''}{f.subjects?.length ? ` · ${f.subjects.join(', ')}` : ''}</p>
                          </div>
                        </label>
                      ))}
                    {pickerFaculty.filter(f => user?.role === 'club' ? f.designation === 'HOD' : true).length === 0 && (
                      <p className="text-sm text-gray-400 p-2">No eligible faculty found.</p>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Order of selection = order of approval</p>
                </div>
              )}

              {/* Custom workflow builder */}
              {workflowType === 'custom' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Build Your Workflow</label>
                    <p className="text-xs text-gray-400 mb-3">Click faculty to add them in sequence. Remove to reorder.</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-2">
                      {faculty.map(f => (
                        <button
                          key={f._id}
                          type="button"
                          onClick={() => customOrder.includes(f._id) ? removeFromCustomOrder(f._id) : addToCustomOrder(f._id)}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-colors ${customOrder.includes(f._id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
                        >
                          {customOrder.includes(f._id) && (
                            <span className="w-5 h-5 bg-blue-600 text-white text-xs rounded-full flex items-center justify-center flex-shrink-0">
                              {customOrder.indexOf(f._id) + 1}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">{f.name}</p>
                            <p className="text-xs text-gray-400">{f.designation}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {customOrder.length > 0 && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs font-medium text-gray-500 mb-2">Approval sequence:</p>
                      <div className="flex items-center gap-1 flex-wrap">
                        {customOrder.map((id, idx) => {
                          const f = faculty.find(f => f._id === id);
                          return (
                            <div key={id} className="flex items-center gap-1">
                              <span className="badge bg-blue-100 text-blue-800 text-xs">
                                {f?.name || 'Unknown'}
                              </span>
                              {idx < customOrder.length - 1 && <span className="text-gray-400">→</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary">← Back</button>
                <button type="button" onClick={handleNextStep} className="btn-primary min-w-[180px]" disabled={validating}>
                  {validating ? (
                    <span className="flex items-center gap-2">
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      Validating files...
                    </span>
                  ) : 'Next: Review →'}
                </button>
              </div>

              {/* AI Validation Results panel */}
              {fullValidation && (
                <div className={`rounded-xl border-2 p-4 space-y-3 ${fullValidation.isValid ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{fullValidation.isValid ? '✅' : '❌'}</span>
                    <span className="font-semibold text-sm">
                      {fullValidation.isValid ? 'AI Validation Passed' : 'AI Validation Failed — fix errors to continue'}
                    </span>
                  </div>

                  {fullValidation.errors?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-red-700 mb-1">Errors</p>
                      <ul className="space-y-1">
                        {fullValidation.errors.map((e, i) => (
                          <li key={i} className="text-sm text-red-700 flex items-start gap-1">
                            <span>❌</span> {e}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {fullValidation.warnings?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-yellow-700 mb-1">Warnings</p>
                      <ul className="space-y-1">
                        {fullValidation.warnings.map((w, i) => (
                          <li key={i} className="text-sm text-yellow-700 flex items-start gap-1">
                            <span>⚠️</span> {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {fullValidation.passedChecks?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-green-700 mb-1">Passed Checks</p>
                      <ul className="space-y-1">
                        {fullValidation.passedChecks.map((c, i) => (
                          <li key={i} className="text-sm text-green-700">{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {fullValidation.extractedSummary && fullValidation.extractedSummary !== 'No files uploaded.' && (
                    <div className="border-t border-gray-200 pt-3">
                      <p className="text-xs font-semibold text-gray-500 mb-1">Extracted Document Summary</p>
                      <p className="text-xs text-gray-600 italic">{fullValidation.extractedSummary}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="card space-y-5">
              <h2 className="font-semibold text-lg text-gray-900">Review & Submit</h2>

              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div>
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Document Type</span>
                  <p className="font-medium text-gray-900">{effectiveTitle}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Description</span>
                  <p className="text-sm text-gray-700 mt-0.5 whitespace-pre-wrap">{description}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Workflow</span>
                  <p className="font-medium text-gray-900">
                    {workflowOptions.find(o => o.key === workflowType)?.label || workflowType}
                  </p>
                </div>
                {files.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-400 uppercase tracking-wide">Attachments</span>
                    <p className="text-sm text-gray-700">{files.map(f => f.name).join(', ')}</p>
                  </div>
                )}
                <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-xs text-yellow-800">
                  ⏱️ This document will have a 48-hour approval deadline.
                </div>
                {fullValidation?.isValid && (
                  <div className="bg-green-50 border border-green-200 rounded p-3 text-xs text-green-800">
                    ✅ AI validation passed — document is ready for submission.
                    {fullValidation.passedChecks?.map((c, i) => (
                      <div key={i}>{c}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary">← Back</button>
                <button type="submit" className="btn-primary min-w-[140px]" disabled={submitting}>
                  {submitting ? 'Submitting...' : '🚀 Submit Document'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
