const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const User = require('../models/User');
const Document = require('../models/Document');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

// POST /api/admin/login
router.post('/login', async (req, res) => {
  try {
    const { accessId, password } = req.body;
    if (!accessId || !password) {
      return res.status(400).json({ message: 'Access ID and password required' });
    }
    const admin = await Admin.findOne({ accessId });
    if (!admin) return res.status(401).json({ message: 'Invalid credentials' });

    const match = await admin.comparePassword(password);
    if (!match) return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: admin._id }, process.env.ADMIN_JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, admin: { _id: admin._id, name: admin.name, accessId: admin.accessId } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ==================== STUDENTS ====================

// GET /api/admin/students
router.get('/students', adminAuth, async (req, res) => {
  try {
    const students = await User.find({ role: 'student' })
      .populate('assignedMentor', 'name facultyId designation')
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(students);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/students
router.post('/students', adminAuth, async (req, res) => {
  try {
    const { usn, name, password, branch, semester, section, collegeEmail, assignedMentor } = req.body;

    if (!usn || !name || !password || !branch || !semester || !section) {
      return res.status(400).json({ message: 'USN, name, password, branch, semester, section are required' });
    }

    const existing = await User.findOne({ usn: usn.toUpperCase() });
    if (existing) return res.status(409).json({ message: 'USN already exists' });

    const student = new User({
      role: 'student',
      usn: usn.toUpperCase(),
      name,
      password,
      branch,
      semester: parseInt(semester),
      section,
      collegeEmail,
      assignedMentor: assignedMentor || null
    });
    await student.save();
    res.status(201).json(student.toSafeObject());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/admin/students/:id
router.put('/students/:id', adminAuth, async (req, res) => {
  try {
    const { password, ...rest } = req.body;
    const update = { ...rest };

    if (rest.usn) update.usn = rest.usn.toUpperCase();
    if (rest.semester) update.semester = parseInt(rest.semester);

    if (password) {
      update.password = await bcrypt.hash(password, 10);
    }

    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'student' },
      update,
      { new: true }
    ).select('-password').populate('assignedMentor', 'name facultyId designation');

    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/admin/students/:id
router.delete('/students/:id', adminAuth, async (req, res) => {
  try {
    const student = await User.findOneAndDelete({ _id: req.params.id, role: 'student' });
    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json({ message: 'Student deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ==================== FACULTY ====================

// GET /api/admin/faculty
router.get('/faculty', adminAuth, async (req, res) => {
  try {
    const faculty = await User.find({ role: 'faculty' })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(faculty);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/faculty
router.post('/faculty', adminAuth, async (req, res) => {
  try {
    const { name, facultyId, password, designation, subjects, classesHandled, department } = req.body;

    if (!name || !facultyId || !password || !designation) {
      return res.status(400).json({ message: 'Name, facultyId, password, designation are required' });
    }

    const existing = await User.findOne({ facultyId });
    if (existing) return res.status(409).json({ message: 'Faculty ID already exists' });

    const faculty = new User({
      role: 'faculty',
      name,
      facultyId,
      password,
      designation,
      subjects: subjects || [],
      classesHandled: classesHandled || [],
      department: department || ''
    });
    await faculty.save();
    res.status(201).json(faculty.toSafeObject());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/admin/faculty/:id
router.put('/faculty/:id', adminAuth, async (req, res) => {
  try {
    const { password, ...rest } = req.body;
    const update = { ...rest };

    if (password) {
      update.password = await bcrypt.hash(password, 10);
    }

    const faculty = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'faculty' },
      update,
      { new: true }
    ).select('-password');

    if (!faculty) return res.status(404).json({ message: 'Faculty not found' });
    res.json(faculty);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/admin/faculty/:id
router.delete('/faculty/:id', adminAuth, async (req, res) => {
  try {
    const faculty = await User.findOneAndDelete({ _id: req.params.id, role: 'faculty' });
    if (!faculty) return res.status(404).json({ message: 'Faculty not found' });
    res.json({ message: 'Faculty deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ==================== ANALYTICS ====================

// GET /api/admin/documents/:id  — full document for admin view / print
router.get('/documents/:id', adminAuth, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id)
      .populate('student', 'name usn facultyId clubId clubName branch semester section designation department')
      .populate('workflowStages.approver', 'name facultyId designation signature');
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/admin/analytics
router.get('/analytics', adminAuth, async (req, res) => {
  try {
    const [
      totalStudents,
      totalFaculty,
      totalDocuments,
      approved,
      rejected,
      pending,
      needsChanges,
      overdue
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'faculty' }),
      Document.countDocuments(),
      Document.countDocuments({ overallStatus: 'Approved' }),
      Document.countDocuments({ overallStatus: 'Rejected' }),
      Document.countDocuments({ overallStatus: 'Pending' }),
      Document.countDocuments({ overallStatus: 'Needs Changes' }),
      Document.countDocuments({ overallStatus: 'Overdue' })
    ]);

    // Recent documents — populate fully for admin
    const recentDocuments = await Document.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('student', 'name usn facultyId clubId clubName branch designation department')
      .populate('workflowStages.approver', 'name facultyId designation')
      .select('title customTitle description overallStatus createdAt currentStageIndex workflowStages isBroadcast submitterRole');

    res.json({
      totalStudents,
      totalFaculty,
      totalDocuments,
      byStatus: { approved, rejected, pending, needsChanges, overdue },
      recentDocuments
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/admin/me
router.get('/me', adminAuth, async (req, res) => {
  res.json({ _id: req.admin._id, name: req.admin.name, accessId: req.admin.accessId });
});

// ==================== CLUBS ====================

// GET /api/admin/clubs
router.get('/clubs', adminAuth, async (req, res) => {
  try {
    const clubs = await User.find({ role: 'club' })
      .populate('coordinators', 'name facultyId designation')
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(clubs);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/clubs
router.post('/clubs', adminAuth, async (req, res) => {
  try {
    const { clubId, name, presidentName, password, department, coordinators } = req.body;
    if (!clubId || !name || !password || !department) {
      return res.status(400).json({ message: 'Club ID, name, password, and department are required' });
    }
    const existing = await User.findOne({ clubId });
    if (existing) return res.status(409).json({ message: 'Club ID already exists' });

    const club = new User({
      role: 'club',
      clubId,
      name,
      presidentName: presidentName || '',
      password,
      department,
      coordinators: coordinators || []
    });
    await club.save();
    const populated = await User.findById(club._id)
      .populate('coordinators', 'name facultyId designation')
      .select('-password');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/admin/clubs/:id
router.put('/clubs/:id', adminAuth, async (req, res) => {
  try {
    const { password, coordinators, ...rest } = req.body;
    const update = { ...rest };
    if (coordinators !== undefined) update.coordinators = coordinators;
    if (password) update.password = await bcrypt.hash(password, 10);

    const club = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'club' },
      update,
      { new: true }
    ).select('-password').populate('coordinators', 'name facultyId designation');

    if (!club) return res.status(404).json({ message: 'Club not found' });
    res.json(club);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/admin/clubs/:id
router.delete('/clubs/:id', adminAuth, async (req, res) => {
  try {
    const club = await User.findOneAndDelete({ _id: req.params.id, role: 'club' });
    if (!club) return res.status(404).json({ message: 'Club not found' });
    res.json({ message: 'Club deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
