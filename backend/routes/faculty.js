const express = require('express');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/faculty — Get relevant faculty for logged-in student
// OR all faculty for a faculty user
router.get('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'student') {
      const student = req.user;

      // Get all potentially relevant faculty
      const [mentor, lecturers, hods, deputyHods, principals, eventCoords] = await Promise.all([
        student.assignedMentor
          ? User.findById(student.assignedMentor._id || student.assignedMentor).select('-password')
          : null,
        User.find({
          role: 'faculty',
          designation: { $in: ['Lecturer', 'Mentor-Lecturer'] },
          classesHandled: {
            $elemMatch: {
              branch: student.branch,
              semester: student.semester,
              section: student.section
            }
          }
        }).select('-password'),
        User.find({
          role: 'faculty',
          designation: 'HOD',
          $or: [
            { 'classesHandled.branch': student.branch },
            { department: student.branch }
          ]
        }).select('-password'),
        User.find({
          role: 'faculty',
          designation: 'Deputy HOD',
          $or: [
            { 'classesHandled.branch': student.branch },
            { department: student.branch }
          ]
        }).select('-password'),
        User.find({ role: 'faculty', designation: 'Principal' }).select('-password'),
        User.find({ role: 'faculty', designation: 'Event Coordinator' }).select('-password')
      ]);

      // Deduplicate — exclude Deputy HODs from student view (not needed) — exclude Deputy HODs from student view (not needed)
      const seen = new Set();
      const all = [mentor, ...lecturers, ...hods, ...principals, ...eventCoords]
        .filter(Boolean)
        .filter(f => {
          const id = f._id.toString();
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });

      res.json(all);
    } else if (req.user.role === 'club') {
      // Club users see all faculty so they can display coordinators and pick HODs
      const faculty = await User.find({ role: 'faculty' }).select('-password');
      res.json(faculty);
    } else {
      // Faculty can see all faculty (for workflow building, etc.)
      const faculty = await User.find({ role: 'faculty' }).select('-password');
      res.json(faculty);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/faculty/availability
router.put('/availability', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({ message: 'Faculty only' });
    }
    const { availability } = req.body;
    const valid = ['Available', 'Busy', 'In Class', 'Offline'];
    if (!valid.includes(availability)) {
      return res.status(400).json({ message: 'Invalid availability status' });
    }

    await User.findByIdAndUpdate(req.user._id, { availability });
    res.json({ message: 'Availability updated', availability });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/faculty/signature
router.put('/signature', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({ message: 'Faculty only' });
    }
    const { signature } = req.body;
    if (!signature) return res.status(400).json({ message: 'Signature is required' });

    await User.findByIdAndUpdate(req.user._id, { signature });
    res.json({ message: 'Signature saved' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
