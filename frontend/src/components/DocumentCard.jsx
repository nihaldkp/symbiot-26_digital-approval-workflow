import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const STATUS_STYLES = {
  Pending: 'bg-yellow-100 text-yellow-800',
  Approved: 'bg-green-100 text-green-800',
  Rejected: 'bg-red-100 text-red-800',
  'Needs Changes': 'bg-orange-100 text-orange-800',
  Overdue: 'bg-red-100 text-red-900',
  Draft: 'bg-gray-100 text-gray-600'
};

export default function DocumentCard({ doc, linkBase }) {
  const { user } = useAuth();

  const status = doc.overallStatus;
  const effectiveStatus = !['Approved', 'Rejected'].includes(status) && new Date() > new Date(doc.deadline)
    ? 'Overdue'
    : status;

  const totalStages = doc.workflowStages?.length || 0;
  const doneStages = doc.workflowStages?.filter(s => s.status === 'Approved').length || 0;
  const progress = totalStages > 0 ? Math.round((doneStages / totalStages) * 100) : 0;

  return (
    <Link
      to={`${linkBase}/${doc._id}`}
      className="block card hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-gray-900 truncate">
              {doc.title === 'Other' ? doc.customTitle || 'Other' : doc.title}
            </h3>
            <span className={`badge ${STATUS_STYLES[effectiveStatus] || STATUS_STYLES.Pending}`}>
              {effectiveStatus}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-1 line-clamp-2">{doc.description}</p>

          <div className="flex items-center gap-4 mt-3 flex-wrap">
            {user?.role === 'faculty' && doc.student && (
              <span className="text-xs text-gray-500">
                By: <span className="font-medium">{doc.student.name}</span> ({doc.student.usn})
              </span>
            )}
            <span className="text-xs text-gray-400">
              {new Date(doc.createdAt).toLocaleDateString()}
            </span>
            {doc.files?.length > 0 && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
                {doc.files.length} file{doc.files.length > 1 ? 's' : ''}
              </span>
            )}
            {doc.deadline && effectiveStatus === 'Pending' && (
              <span className="text-xs text-gray-400">
                Deadline: {new Date(doc.deadline).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      {totalStages > 0 && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
            <span>Approval progress</span>
            <span>{doneStages}/{totalStages} approved</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-1.5">
            <div
              className={`h-1.5 rounded-full transition-all ${effectiveStatus === 'Rejected' ? 'bg-red-400' : 'bg-blue-500'}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </Link>
  );
}
