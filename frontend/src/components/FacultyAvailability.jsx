const AVAILABILITY_CONFIG = {
  Available: { color: 'bg-green-100 text-green-800', dot: 'bg-green-500', label: 'Available' },
  Busy: { color: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500', label: 'Busy' },
  'In Class': { color: 'bg-blue-100 text-blue-800', dot: 'bg-blue-500', label: 'In Class' },
  Offline: { color: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400', label: 'Offline' }
};

export default function FacultyAvailability({ faculty, onRequestMeeting }) {
  if (!faculty || faculty.length === 0) {
    return (
      <div className="text-center text-gray-400 py-8">
        <p>No faculty assigned to your class yet.</p>
      </div>
    );
  }

  const grouped = faculty.reduce((acc, f) => {
    const key = f.designation || 'Other';
    if (!acc[key]) acc[key] = [];
    acc[key].push(f);
    return acc;
  }, {});

  const order = ['Principal', 'HOD', 'Deputy HOD', 'Event Coordinator', 'Mentor', 'Mentor-Lecturer', 'Lecturer', 'Other'];

  return (
    <div className="space-y-4">
      {order.filter(k => grouped[k]).map(designation => (
        <div key={designation}>
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{designation}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {grouped[designation].map(f => {
              const cfg = AVAILABILITY_CONFIG[f.availability] || AVAILABILITY_CONFIG.Offline;
              return (
                <div
                  key={f._id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-gray-200 transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-700 font-bold text-sm">{f.name.charAt(0)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{f.name}</p>
                    {f.subjects?.length > 0 && (
                      <p className="text-xs text-gray-400 truncate">{f.subjects.slice(0, 2).join(', ')}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                    <span className={`badge text-xs ${cfg.color}`}>{f.availability || 'Offline'}</span>
                  </div>
                  {onRequestMeeting && f.availability === 'Available' && (
                    <button
                      className="ml-1 text-xs text-blue-600 hover:underline flex-shrink-0"
                      onClick={() => onRequestMeeting(f)}
                    >
                      Request Meeting
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
