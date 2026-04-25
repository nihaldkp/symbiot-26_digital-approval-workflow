import { useState, useEffect } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import api from '../api/axios';

const DEPARTMENTS = ['CSE', 'ECE', 'ME', 'CE', 'EEE', 'ISE', 'MBA', 'MCA'];

const EMPTY_FORM = {
  clubId: '', name: '', presidentName: '', password: '',
  department: 'CSE', coordinators: []
};

export default function ManageClubs() {
  const [clubs, setClubs] = useState([]);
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
      const [clubRes, facRes] = await Promise.all([
        api.get('/admin/clubs'),
        api.get('/admin/faculty')
      ]);
      setClubs(clubRes.data);
      setFaculty(facRes.data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleEdit = c => {
    setEditingId(c._id);
    setForm({
      clubId: c.clubId || '',
      name: c.name || '',
      presidentName: c.presidentName || '',
      password: '',
      department: c.department || 'CSE',
      coordinators: (c.coordinators || []).map(f => f._id || f)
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

  const toggleCoordinator = id => {
    setForm(prev => ({
      ...prev,
      coordinators: prev.coordinators.includes(id)
        ? prev.coordinators.filter(c => c !== id)
        : [...prev.coordinators, id]
    }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (!form.password) { setError('Password is required'); setSubmitting(false); return; }

      const payload = {
        clubId: form.clubId,
        name: form.name,
        presidentName: form.presidentName,
        password: form.password,
        department: form.department,
        coordinators: form.coordinators
      };

      if (editingId) {
        const { data } = await api.put(`/admin/clubs/${editingId}`, payload);
        setClubs(prev => prev.map(c => c._id === editingId ? data : c));
      } else {
        const { data } = await api.post('/admin/clubs', payload);
        setClubs(prev => [data, ...prev]);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save club');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async id => {
    try {
      await api.delete(`/admin/clubs/${id}`);
      setClubs(prev => prev.filter(c => c._id !== id));
      setDeleteId(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed');
    }
  };

  const filtered = clubs.filter(c =>
    !search ||
    c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.clubId?.toLowerCase().includes(search.toLowerCase()) ||
    c.presidentName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNavbar />
      <div className="max-w-6xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Manage Clubs</h1>
            <p className="text-gray-500 text-sm mt-0.5">{clubs.length} club{clubs.length !== 1 ? 's' : ''} registered</p>
          </div>
          <button onClick={handleNew} className="btn-primary w-fit">+ Add Club</button>
        </div>

        {/* Search */}
        <div className="mb-4">
          <input
            type="text"
            className="input sm:w-72"
            placeholder="Search clubs..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Form */}
        {showForm && (
          <div className="card mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              {editingId ? 'Edit Club' : 'Add New Club'}
            </h2>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded p-3 text-red-700 text-sm mb-4">{error}</div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Club ID *</label>
                  <input
                    className="input"
                    value={form.clubId}
                    onChange={e => setForm(p => ({ ...p, clubId: e.target.value }))}
                    placeholder="e.g. CLUB001"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Club Name *</label>
                  <input
                    className="input"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Robotics Club"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">President Name</label>
                  <input
                    className="input"
                    value={form.presidentName}
                    onChange={e => setForm(p => ({ ...p, presidentName: e.target.value }))}
                    placeholder="e.g. Arjun Mehta"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                  <select
                    className="input"
                    value={form.department}
                    onChange={e => setForm(p => ({ ...p, department: e.target.value }))}
                    required
                  >
                    {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Password <span className="text-red-500">*</span></label>
                  <input
                    type="password"
                    className="input"
                    value={form.password}
                    onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                    placeholder="Set login password"
                    required
                  />
                </div>
              </div>

              {/* Coordinators multi-select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Faculty Coordinators <span className="text-gray-400 text-xs">(select one or more)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto border border-gray-200 rounded-lg p-2">
                  {faculty.map(f => (
                    <label key={f._id} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.coordinators.includes(f._id)}
                        onChange={() => toggleCoordinator(f._id)}
                        className="rounded"
                      />
                      <span className="text-sm">
                        <span className="font-medium text-gray-900">{f.name}</span>
                        <span className="text-gray-400 ml-1">({f.designation})</span>
                      </span>
                    </label>
                  ))}
                  {faculty.length === 0 && (
                    <p className="text-sm text-gray-400 p-2">No faculty found. Add faculty first.</p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : editingId ? 'Update Club' : 'Add Club'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setShowForm(false); setEditingId(null); setError(''); }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Table */}
        {loading ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-12 text-gray-400">
            <p>{search ? 'No clubs match your search.' : 'No clubs yet. Click "+ Add Club" to create one.'}</p>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Club</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Club ID</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">President</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Dept</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Coordinators</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c._id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium text-gray-900">{c.name}</td>
                    <td className="py-3 px-4 text-gray-600 font-mono text-xs">{c.clubId}</td>
                    <td className="py-3 px-4 text-gray-600">{c.presidentName || '—'}</td>
                    <td className="py-3 px-4 text-gray-600">{c.department}</td>
                    <td className="py-3 px-4 text-gray-500 text-xs">
                      {(c.coordinators || []).length === 0
                        ? <span className="text-gray-300">None</span>
                        : (c.coordinators || []).map(f => (
                          <span key={f._id} className="inline-block bg-gray-100 rounded px-1.5 py-0.5 mr-1 mb-1">
                            {f.name}
                          </span>
                        ))
                      }
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => handleEdit(c)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteId(c._id)}
                          className="text-xs text-red-500 hover:text-red-700 font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Delete confirm modal */}
        {deleteId && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4">
              <h3 className="font-semibold text-gray-900">Delete Club?</h3>
              <p className="text-sm text-gray-500">This will permanently remove the club account. Their submitted documents will remain.</p>
              <div className="flex gap-3 justify-end">
                <button className="btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
                <button className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700" onClick={() => handleDelete(deleteId)}>Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
