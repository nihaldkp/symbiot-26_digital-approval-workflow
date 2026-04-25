const express = require('express');
const MeetingRequest = require('../models/MeetingRequest');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// POST /api/meetings  — request a meeting
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { to, toId, message } = req.body;
    const recipient = to || toId;
    if (!recipient || !message) {
      return res.status(400).json({ message: 'Recipient and message are required' });
    }
    const mr = new MeetingRequest({ from: req.user._id, to: recipient, message });
    await mr.save();
    const populated = await MeetingRequest.findById(mr._id)
      .populate('from', 'name usn facultyId designation')
      .populate('to',   'name facultyId designation availability');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/meetings  — get my meeting requests (sent or received)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const meetings = await MeetingRequest.find({
      $or: [{ from: req.user._id }, { to: req.user._id }]
    })
      .populate('from', 'name usn facultyId designation')
      .populate('to',   'name facultyId designation availability')
      .sort({ createdAt: -1 });
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/meetings/:id/respond  — faculty accepts or rejects
router.put('/:id/respond', authMiddleware, async (req, res) => {
  try {
    const { status, comment } = req.body;
    if (!['Accepted', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Accepted or Rejected' });
    }
    const meeting = await MeetingRequest.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting request not found' });
    if (meeting.to.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    meeting.status = status;
    meeting.comment = comment || '';
    await meeting.save();
    const populated = await MeetingRequest.findById(meeting._id)
      .populate('from', 'name usn facultyId designation')
      .populate('to',   'name facultyId designation');
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
