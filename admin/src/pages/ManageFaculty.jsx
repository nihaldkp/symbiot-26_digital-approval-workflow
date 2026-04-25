import { useState, useEffect } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import api from '../api/axios';

const DESIGNATIONS = [
  'Lecturer', 'Mentor', 'Mentor-Lecturer', 'HOD', 'Deputy HOD', 'Principal', 'Event Coordinator', 'Class Teacher',
  'Faculty Coordinator-CLUB001', 'Faculty Coordinator-CLUB002', 'Faculty Coordinator-CLUB003',
  'Faculty Coordinator-CLUB004', 'Faculty Coordinator-CLUB005'
];
const EMPTY_FORM = {
  name: '', facultyId: '', password: '', designation: 'Lecturer',
  department: '', subjects: '', classesHandled: [{ branch: 'CSE', semester: '3', section: 'A' }]
};

export default function ManageFaculty() {
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const fetchFaculty = async () => {
    try {
      const { data } = await api.get('/admin/faculty');
      setFaculty(data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchFaculty(); }, []);

  const handleEdit = f => {
    setEditingId(f._id);
    setForm({
      name: f.name || '',
      facultyId: f.facultyId || '',
      password: '',
      designation: f.designation || 'Lecturer',
      department: f.department || '',
      subjects: (f.subjects || []).join(', '),
      classesHandled: f.classesHandled?.length ? f.classesHandled.map(c => ({
        branch: c.branch, semester: String(c.semester), section: c.section
      })) : [{ branch: 'CSE', semester: '3', section: 'A' }]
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

  const updateClass = (idx, field, val) => {
    setForm(prev => {
      const updated = [...prev.classesHandled];
      updated[idx] = { ...updated[idx], [field]: val };
      return { ...prev, classesHandled: updated };
    });
  };

  const addClass = () => setForm(prev => ({
    ...prev, classesHandled: [...prev.classesHandled, { branch: 'CSE', semester: '3', section: 'A' }]
  }));

  const removeClass = idx => setForm(prev => ({
    ...prev, classesHandled: prev.classesHandled.filter((_, i) => i !== idx)
  }));

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        facultyId: form.facultyId,
        designation: form.designation,
        department: form.department,
        subjects: form.subjects.split(',').map(s => s.trim()).filter(Boolean),
        classesHandled: form.classesHandled.map(c => ({
          branch: c.branch,
          semester: parseInt(c.semester),
          section: c.section
        }))
      };
      if (!form.password) { setError('Password is required'); setSubmitting(false); return; }
      payload.password = form.password;

      if (editingId) {
        const { data } = await api.put(`/admin/faculty/${editingId}`, payload);
        setFaculty(prev => prev.map(f => f._id === editingId ? data : f));
      } else {
        const { data } = await api.post('/admin/faculty', payload);
        setFaculty(prev => [data, ...prev]);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save faculty');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this faculty member? This cannot be undone.')) return;
    try {
      await api.delete(`/admin/faculty/${id}`);
      setFaculty(prev => prev.filter(f => f._id !== id));
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed');
    }
  };

  const filtered = faculty.filter(f =>
    !search || f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.facultyId?.toLowerCase().includes(search.toLowerCase()) ||
    f.designation?.toLowerCase().includes(search.toLowerCase())
  );

  const AVAIL_COLORS = {
    Available: 'bg-green-100 text-green-700',
    Busy: 'bg-yellow-100 text-yellow-700',
    'In Class': 'bg-blue-100 text-blue-700',
    Offline: 'bg-gray-100 text-gray-500'
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNavbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Manage Faculty</h1>
          <button onClick={handleNew} className="btn-primary">+ Add Faculty</button>
        </div>

        {/* Form */}
        {showForm && (
          <div className="card mb-6 border-blue-200 border-2">
            <h2 className="font-semibold text-gray-900 mb-4">{editingId ? 'Edit Faculty' : 'Add New Faculty'}</h2>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
                  <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Faculty ID *</label>
                  <input className="input" value={form.facultyId} onChange={e => setForm(p => ({ ...p, facultyId: e.target.value }))} required placeholder="e.g. FAC001" disabled={!!editingId} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input className="input" type="password" required value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="Password *" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Designation *</label>
                  <select className="input" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} required>
                    {DESIGNATIONS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
                  <input className="input" value={form.department} onChange={e => setForm(p => ({ ...p, department: e.target.value }))} placeholder="e.g. CSE" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Subjects (comma separated)</label>
                  <input className="input" value={form.subjects} onChange={e => setForm(p => ({ ...p, subjects: e.target.value }))} placeholder="DBMS, OS, CN" />
                </div>
              </div>

              {/* Classes handled */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-gray-600">Classes Handled</label>
                  <button type="button" onClick={addClass} className="text-xs text-blue-600 hover:underline">+ Add Class</button>
                </div>
                {form.classesHandled.map((cls, idx) => (
                  <div key={idx} className="flex gap-2 mb-2 items-center">
                    <input className="input w-24" placeholder="Branch" value={cls.branch} onChange={e => updateClass(idx, 'branch', e.target.value)} />
                    <select className="input w-20" value={cls.semester} onChange={e => updateClass(idx, 'semester', e.target.value)}>
                      {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input className="input w-16" placeholder="Sec" value={cls.section} onChange={e => updateClass(idx, 'section', e.target.value)} />
                    {form.classesHandled.length > 1 && (
                      <button type="button" onClick={() => removeClass(idx)} className="text-red-500 hover:text-red-700 text-xs">✕</button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-3 mt-5">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : editingId ? 'Update Faculty' : 'Add Faculty'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setError(''); }}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        <div className="mb-4">
          <input className="input sm:max-w-sm" placeholder="Search by name, ID, designation..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="card p-0 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-400">No faculty found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {['Faculty ID', 'Name', 'Designation', 'Department', 'Subjects', 'Availability', 'Actions'].map(h => (
                      <th key={h} className="text-left py-3 px-4 text-gray-500 font-medium text-xs uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(f => (
                    <tr key={f._id} className="hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium text-blue-700">{f.facultyId}</td>
                      <td className="py-3 px-4 font-medium text-gray-900">{f.name}</td>
                      <td className="py-3 px-4">
                        <span className="badge bg-purple-100 text-purple-700">{f.designation}</span>
                      </td>
                      <td className="py-3 px-4 text-gray-500">{f.department || '—'}</td>
                      <td className="py-3 px-4 text-gray-500 max-w-[160px] truncate" title={f.subjects?.join(', ')}>
                        {f.subjects?.join(', ') || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`badge ${AVAIL_COLORS[f.availability] || 'bg-gray-100 text-gray-500'}`}>
                          {f.availability || 'Offline'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(f)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Edit</button>
                          <button onClick={() => handleDelete(f._id)} className="text-red-500 hover:text-red-700 text-xs font-medium">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400 mt-2">{filtered.length} faculty member{filtered.length !== 1 ? 's' : ''}</p>
      </div>
    </div>
  );
}
