const mongoose = require('mongoose');

const meetingRequestSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  to:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true },
  status: {
    type: String,
    enum: ['Pending', 'Accepted', 'Rejected'],
    default: 'Pending'
  },
  comment: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('MeetingRequest', meetingRequestSchema);
