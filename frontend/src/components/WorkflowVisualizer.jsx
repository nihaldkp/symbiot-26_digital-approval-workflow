const STATUS_CONFIG = {
  Pending: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', dot: 'bg-yellow-400', icon: '⏳' },
  Approved: { color: 'bg-green-100 text-green-800 border-green-200', dot: 'bg-green-400', icon: '✅' },
  Rejected: { color: 'bg-red-100 text-red-800 border-red-200', dot: 'bg-red-400', icon: '❌' },
  'Needs Changes': { color: 'bg-orange-100 text-orange-800 border-orange-200', dot: 'bg-orange-400', icon: '✏️' },
  Overdue: { color: 'bg-red-100 text-red-800 border-red-200', dot: 'bg-red-500', icon: '⚠️' }
};

export default function WorkflowVisualizer({ stages, currentStageIndex, overallStatus, submitterRole, submitterName }) {
  if (!stages || stages.length === 0) return null;

  const roleInitial = submitterRole === 'faculty' ? 'F' : submitterRole === 'club' ? 'C' : 'S';
  const roleLabel  = submitterRole === 'faculty' ? 'Faculty' : submitterRole === 'club' ? 'Club' : 'Student';
  const roleColor  = submitterRole === 'faculty' ? 'bg-purple-600' : submitterRole === 'club' ? 'bg-green-600' : 'bg-blue-600';

  return (
    <div className="w-full overflow-x-auto py-4">
      <div className="flex items-start gap-0 min-w-max mx-auto w-fit">
        {/* Sender node */}
        <div className="flex flex-col items-center">
          <div className={`w-10 h-10 rounded-full ${roleColor} flex items-center justify-center text-white text-sm font-bold shadow`}>
            {roleInitial}
          </div>
          <span className="text-xs text-gray-500 mt-1 text-center">{roleLabel}</span>
          {submitterName && (
            <span className="text-xs text-gray-400 mt-0.5 text-center max-w-[72px] truncate" title={submitterName}>{submitterName.split(' ')[0]}</span>
          )}
        </div>

        {stages.map((stage, idx) => {
          const isActive = idx === currentStageIndex && ['Pending', 'Overdue'].includes(overallStatus);
          const isDone = stage.status === 'Approved';
          const isRejected = stage.status === 'Rejected';
          const isChanges = stage.status === 'Needs Changes';
          const isFuture = idx > currentStageIndex && !['Approved', 'Rejected'].includes(overallStatus);

          const cfg = STATUS_CONFIG[stage.status] || STATUS_CONFIG.Pending;

          return (
            <div key={stage._id || idx} className="flex items-start">
              {/* Connector line */}
              <div className="flex items-center mt-5">
                <div className={`h-0.5 w-10 ${isDone ? 'bg-green-400' : isRejected ? 'bg-red-300' : isActive ? 'bg-blue-400' : 'bg-gray-200'}`} />
                <div className={`w-2 h-2 rounded-full ${isDone ? 'bg-green-400' : isRejected ? 'bg-red-300' : isActive ? 'bg-blue-400' : 'bg-gray-200'}`} />
              </div>

              {/* Stage node */}
              <div className="flex flex-col items-center max-w-[90px]">
                <div className={`
                  w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all shadow-sm
                  ${isDone ? 'bg-green-500 border-green-500 text-white' :
                    isRejected ? 'bg-red-500 border-red-500 text-white' :
                    isChanges ? 'bg-orange-500 border-orange-500 text-white' :
                    isActive ? 'bg-blue-600 border-blue-600 text-white ring-4 ring-blue-100' :
                    'bg-gray-100 border-gray-300 text-gray-400'}
                `}>
                  {isDone ? '✓' : isRejected ? '✗' : isChanges ? '↩' : idx + 1}
                </div>

                <span className="text-xs text-gray-700 mt-1 text-center font-medium leading-tight">
                  {stage.approver?.name || 'Faculty'}
                </span>
                <span className="text-xs text-gray-400 text-center leading-tight">
                  {stage.approver?.designation || ''}
                </span>

                {/* Status badge */}
                <span className={`badge mt-1 border text-xs ${cfg.color}`}>
                  {stage.status}
                </span>

                {/* Comment tooltip */}
                {stage.comment && (
                  <div className="mt-1 max-w-[90px]" title={stage.comment}>
                    <p className="text-xs text-gray-400 truncate">{stage.comment}</p>
                  </div>
                )}

                {/* Timestamp */}
                {stage.actedAt && (
                  <p className="text-xs text-gray-300 mt-0.5">
                    {new Date(stage.actedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {/* Final status indicator */}
        {overallStatus === 'Approved' && (
          <div className="flex items-start">
            <div className="flex items-center mt-5">
              <div className="h-0.5 w-10 bg-green-400" />
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white text-lg">
                ✓
              </div>
              <span className="text-xs text-green-600 mt-1 font-medium">Done</span>
            </div>
          </div>
        )}
      </div>

      {/* Overall status */}
      {overallStatus && (
        <div className="mt-4 flex justify-center">
          <span className={`badge border text-sm px-3 py-1 ${(STATUS_CONFIG[overallStatus] || STATUS_CONFIG.Pending).color}`}>
            {(STATUS_CONFIG[overallStatus] || STATUS_CONFIG.Pending).icon} Overall: {overallStatus}
          </span>
        </div>
      )}
    </div>
  );
}
