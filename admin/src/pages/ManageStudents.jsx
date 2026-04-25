import { useState, useEffect } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import api from '../api/axios';

const EMPTY_FORM = {
  usn: '', name: '', password: '', branch: 'CSE',
  semester: '3', section: 'A', collegeEmail: '', assignedMentor: ''
};

export default function ManageStudents() {
  const [students, setStudents] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState(null);

  const fetchAll = async () => {
    try {
      const [studRes, facRes] = await Promise.all([
        api.get('/admin/students'),
        api.get('/admin/faculty')
      ]);
      setStudents(studRes.data);
      setFaculty(facRes.data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleEdit = s => {
    setEditingId(s._id);
    setForm({
      usn: s.usn || '',
      name: s.name || '',
      password: '',
      branch: s.branch || 'CSE',
      semester: String(s.semester || '3'),
      section: s.section || 'A',
      collegeEmail: s.collegeEmail || '',
      assignedMentor: s.assignedMentor?._id || s.assignedMentor || ''
    });
    setShowForm(true);
    setError('');
  };

  const handleNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError('');
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = { ...form };
      if (!payload.password && editingId) delete payload.password;
      if (!payload.assignedMentor) payload.assignedMentor = null;

      if (editingId) {
        const { data } = await api.put(`/admin/students/${editingId}`, payload);
        setStudents(prev => prev.map(s => s._id === editingId ? data : s));
      } else {
        const { data } = await api.post('/admin/students', payload);
        setStudents(prev => [data, ...prev]);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this student? This cannot be undone.')) return;
    try {
      await api.delete(`/admin/students/${id}`);
      setStudents(prev => prev.filter(s => s._id !== id));
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed');
    }
  };

  const filtered = students.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.usn?.toLowerCase().includes(search.toLowerCase()) ||
    s.branch?.toLowerCase().includes(search.toLowerCase())
  );

  const mentorFaculty = faculty.filter(f =>
    ['Mentor', 'Mentor-Lecturer'].includes(f.designation) &&
    (!form.branch || f.department === form.branch ||
      (f.classesHandled || []).some(c => c.branch === form.branch))
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNavbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Manage Students</h1>
          <button onClick={handleNew} className="btn-primary">+ Add Student</button>
        </div>

        {/* Form */}
        {showForm && (
          <div className="card mb-6 border-blue-200 border-2">
            <h2 className="font-semibold text-gray-900 mb-4">{editingId ? 'Edit Student' : 'Add New Student'}</h2>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">USN *</label>
                  <input className="input" value={form.usn} onChange={e => setForm(p => ({ ...p, usn: e.target.value }))} required placeholder="e.g. CS21B001" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
                  <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required placeholder="Student name" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input className="input" type="password" required value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="Password *" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Branch *</label>
                  <input className="input" value={form.branch} onChange={e => setForm(p => ({ ...p, branch: e.target.value }))} placeholder="e.g. CSE, ISE, ECE" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Semester *</label>
                  <select className="input" value={form.semester} onChange={e => setForm(p => ({ ...p, semester: e.target.value }))} required>
                    {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Section *</label>
                  <input className="input" value={form.section} onChange={e => setForm(p => ({ ...p, section: e.target.value }))} placeholder="e.g. A, B, C" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">College Email</label>
                  <input className="input" type="email" value={form.collegeEmail} onChange={e => setForm(p => ({ ...p, collegeEmail: e.target.value }))} placeholder="student@college.edu" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Assigned Mentor</label>
                  <select className="input" value={form.assignedMentor} onChange={e => setForm(p => ({ ...p, assignedMentor: e.target.value }))}>
                    <option value="">-- Select Mentor --</option>
                    {mentorFaculty.map(f => (
                      <option key={f._id} value={f._id}>{f.name} ({f.designation})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : editingId ? 'Update Student' : 'Add Student'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setError(''); }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Search */}
        <div className="mb-4">
          <input className="input sm:max-w-sm" placeholder="Search by name, USN, or branch..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {/* Table */}
        <div className="card p-0 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-400">
              <p>No students found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {['USN', 'Name', 'Branch/Sem/Sec', 'Email', 'Mentor', 'Actions'].map(h => (
                      <th key={h} className="text-left py-3 px-4 text-gray-500 font-medium text-xs uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(s => (
                    <tr key={s._id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-blue-700">{s.usn}</td>
                      <td className="py-3 px-4 font-medium text-gray-900">{s.name}</td>
                      <td className="py-3 px-4 text-gray-600">{s.branch} / Sem{s.semester} / {s.section}</td>
                      <td className="py-3 px-4 text-gray-500">{s.collegeEmail || '—'}</td>
                      <td className="py-3 px-4 text-gray-500">
                        {s.assignedMentor?.name || <span className="text-gray-300">Not assigned</span>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(s)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Edit</button>
                          <button onClick={() => handleDelete(s._id)} className="text-red-500 hover:text-red-700 text-xs font-medium">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400 mt-2">{filtered.length} student{filtered.length !== 1 ? 's' : ''}</p>
      </div>
    </div>
  );
}
