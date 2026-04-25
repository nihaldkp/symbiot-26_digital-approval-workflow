const mongoose = require('mongoose');

const workflowStageSchema = new mongoose.Schema({
  approver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Needs Changes'],
    default: 'Pending'
  },
  comment: { type: String, default: '' },
  signature: { type: String, default: null },
  actedAt: { type: Date, default: null }
}, { _id: true });

const documentVersionSchema = new mongoose.Schema({
  title: String,
  customTitle: String,
  description: String,
  files: [String],
  submittedAt: { type: Date, default: Date.now }
}, { _id: false });

const documentSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    enum: ['Event', 'Leave', 'Project', 'Other'],
    required: true
  },
  customTitle: { type: String, default: '' },
  description: { type: String, required: true },
  files: [{ type: String }], // stored file paths

  // Workflow
  workflowType: { type: String, required: true }, // predefined key or 'custom'
  workflowStages: [workflowStageSchema],
  currentStageIndex: { type: Number, default: 0 },

  overallStatus: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Needs Changes', 'Overdue', 'Draft'],
    default: 'Pending'
  },

  // SLA
  deadline: { type: Date },

  // Version history
  versions: [documentVersionSchema],

  // Track if student needs to resubmit
  needsResubmission: { type: Boolean, default: false },

  // Broadcast / informational mode (HOD circulars, faculty notices to students)
  isBroadcast: { type: Boolean, default: false },

  // Role of submitter (student, faculty, or club)
  submitterRole: { type: String, enum: ['student', 'faculty', 'club'], default: 'student' }

}, { timestamps: true });

// Auto-set deadline on creation (48 hours)
documentSchema.pre('save', function (next) {
  if (this.isNew && !this.deadline) {
    this.deadline = new Date(Date.now() + 48 * 60 * 60 * 1000);
  }
  next();
});

// Virtual: check if overdue
documentSchema.virtual('isOverdue').get(function () {
  if (['Approved', 'Rejected'].includes(this.overallStatus)) return false;
  return new Date() > this.deadline;
});

documentSchema.set('toObject', { virtuals: true });
documentSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Document', documentSchema);
