const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Document = require('../models/Document');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const { validateDocument } = require('../utils/aiValidation');
const { runFullValidation } = require('../services/aiValidator');
const { resolveWorkflow, isBroadcastWorkflow } = require('../utils/workflowResolver');
const { createNotification } = require('../utils/notify');

const router = express.Router();

// Multer setup
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per file
  fileFilter: (req, file, cb) => {
    const allowed = /pdf|png|jpg|jpeg|docx|doc|txt/;
    if (allowed.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only PDF, TXT, image (JPG/PNG), and Word (DOCX) files are allowed'));
  }
});

// POST /api/documents/validate  (description-only, no files — used in step 1)
router.post('/validate', authMiddleware, (req, res) => {
  const { title, description, customTitle } = req.body;
  const result = validateDocument(title, description, customTitle);
  res.json(result);
});

// POST /api/documents/validate-full  (description + files — called before final submit)
router.post('/validate-full', authMiddleware, upload.array('files', 5), async (req, res) => {
  const { title, description, customTitle } = req.body;
  // Pass sender identity so the AI can validate ID and name appear in the document
  const senderName = req.user.role === 'club' ? (req.user.clubName || req.user.name) : req.user.name;
  const senderId   = req.user.usn || req.user.facultyId || req.user.clubId || '';
  try {
    const result = await runFullValidation({
      title,
      description,
      customTitle,
      files: req.files || [],
      senderName,
      senderId
    });
    // Always clean up temp files — this endpoint is validation only
    if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
    res.json(result);
  } catch (err) {
    if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
    console.error('[validate-full]', err);
    res.status(500).json({ message: 'Validation service error', error: err.message });
  }
});

// GET /api/documents/workflow-options  — role-based
router.get('/workflow-options', authMiddleware, (req, res) => {
  const { user } = req;
  let options = [];

  if (user.role === 'student') {
    // No direct-to-Principal option for students
    options = [
      { key: 'mentor_dhod_hod',              label: 'Mentor → Deputy HOD → HOD' },
      { key: 'mentor_all_lecturers',          label: 'Mentor → All My Lecturers' },
      { key: 'particular_lecturers',          label: 'Particular Lecturers Only',         needsSelect: true },
      { key: 'particular_lecturers_hod',      label: 'Particular Lecturers → HOD',       needsSelect: true },
      { key: 'event_coordinator_hod_principal', label: 'Event Coordinator → HOD → Principal' },
      { key: 'custom',                        label: 'Custom Workflow (Build Your Own)',  needsSelect: true }
    ];
  } else if (user.role === 'club') {
    options = [
      { key: 'club_coordinator_hod_principal', label: 'Faculty Coordinators → HOD → Principal' },
      { key: 'club_custom',                    label: 'Coordinators → HOD → Principal + Additional HODs', needsSelect: true }
    ];
  } else if (user.designation === 'HOD') {
    options = [
      { key: 'hod_all_lecturers',      label: 'All Lecturers (My Dept) — Broadcast',        isBroadcast: true },
      { key: 'hod_specific_lecturers', label: 'Specific Lecturers (My Dept) — Broadcast',   isBroadcast: true, needsSelect: true },
      { key: 'hod_lecturers_students', label: 'All Lecturers → Students (Broadcast)',        isBroadcast: true },
      { key: 'hod_class_teacher',      label: 'Class Teacher — Broadcast',                  isBroadcast: true }
    ];
  } else {
    // Lecturer / Mentor / Mentor-Lecturer / Class Teacher / Deputy HOD
    options = [
      { key: 'fac_dhod_hod',          label: 'Deputy HOD → HOD' },
      { key: 'fac_dhod_hod_principal', label: 'Deputy HOD → HOD → Principal' },
      { key: 'fac_hod',               label: 'HOD' },
      { key: 'fac_hod_principal',     label: 'HOD → Principal' },
      { key: 'fac_to_students',       label: 'Students of My Classes (Broadcast)', isBroadcast: true }
    ];
  }

  res.json(options);
});

// POST /api/documents — Submit a new document (students AND faculty)
router.post('/', authMiddleware, upload.array('files', 5), async (req, res) => {
  try {
    // Enforce files required
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'At least one supporting document must be attached.' });
    }

    const { title, customTitle, description, workflowType, selectedFacultyIds } = req.body;
    const parsedFacultyIds = selectedFacultyIds ? JSON.parse(selectedFacultyIds) : [];

    // Clubs can only submit Event or Other documents
    if (req.user.role === 'club' && !['Event', 'Other'].includes(title)) {
      if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
      return res.status(400).json({ message: 'Clubs can only submit Event or Other documents.' });
    }

    // AI validation uses clubId as senderId for clubs
    const senderName = req.user.role === 'club' ? (req.user.clubName || req.user.name) : req.user.name;
    const senderId   = req.user.usn || req.user.facultyId || req.user.clubId || '';
    const validation = await runFullValidation({
      title, description, customTitle,
      files: req.files || [],
      senderName, senderId
    });
    if (!validation.isValid) {
      if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
      return res.status(422).json({
        message: 'AI validation failed',
        errors: validation.errors,
        warnings: validation.warnings,
        passedChecks: validation.passedChecks,
        extractedSummary: validation.extractedSummary
      });
    }

    // Resolve workflow stages
    // For clubs, populate coordinators so workflow resolver can use them
    const submitter = req.user.role === 'club'
      ? await User.findById(req.user._id).populate('coordinators')
      : await User.findById(req.user._id).populate('assignedMentor');

    // Validate club has coordinators configured
    if (req.user.role === 'club' && ['club_coordinator_hod_principal', 'club_custom'].includes(workflowType)) {
      if (!submitter.coordinators || submitter.coordinators.length === 0) {
        if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
        return res.status(400).json({ message: 'No faculty coordinators are assigned to your club. Please contact the admin.' });
      }
    }
    const approverIds = await resolveWorkflow(workflowType, submitter, parsedFacultyIds);

    if (approverIds.length === 0) {
      if (req.files) req.files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
      return res.status(400).json({ message: 'Could not resolve workflow recipients. Check faculty/department setup.' });
    }

    const broadcast = isBroadcastWorkflow(workflowType);
    const stages = approverIds.map(approverId => ({
      approver: approverId,
      status: broadcast ? 'Approved' : 'Pending',
      comment: '',
      signature: null,
      actedAt: broadcast ? new Date() : null
    }));

    const filePaths = req.files.map(f => `/uploads/${f.filename}`);

    const doc = new Document({
      student:       req.user._id,
      title,
      customTitle:   customTitle || '',
      description,
      files:         filePaths,
      workflowType,
      workflowStages: stages,
      currentStageIndex: 0,
      overallStatus: broadcast ? 'Approved' : 'Pending',
      isBroadcast:   broadcast,
      submitterRole: req.user.role
    });

    await doc.save();

    // Notify recipients
    if (broadcast) {
      // Notify all recipients for broadcast
      await Promise.all(approverIds.map(id =>
        createNotification(id,
          `New circular/notice "${title}" from ${req.user.name}.`,
          'submitted', doc._id)
      ));
    } else {
      // Notify first approver only
      await createNotification(
        approverIds[0],
        `New document "${title}" submitted by ${req.user.name} requires your approval.`,
        'submitted', doc._id
      );
    }

    const populated = await Document.findById(doc._id)
      .populate('student', 'name usn facultyId branch semester section designation')
      .populate('workflowStages.approver', 'name facultyId designation');

    res.status(201).json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/documents — Get documents based on role
router.get('/', authMiddleware, async (req, res) => {
  try {
    let query = {};

    if (req.user.role === 'student') {
      // Own submitted docs + broadcast docs addressed to them
      query.$or = [
        { student: req.user._id },
        { 'workflowStages.approver': req.user._id, isBroadcast: true }
      ];
    } else if (req.user.role === 'club') {
      // Club sees documents they submitted
      query.$or = [
        { student: req.user._id },
        { 'workflowStages.approver': req.user._id }
      ];
    } else {
      // Faculty sees docs they submitted OR are an approver for
      query.$or = [
        { student: req.user._id },
        { 'workflowStages.approver': req.user._id }
      ];
    }

    // Optional status filter
    if (req.query.status) query.overallStatus = req.query.status;

    // Search by title
    if (req.query.search) {
      query.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { customTitle: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const docs = await Document.find(query)
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation signature')
      .sort({ createdAt: -1 });

    // Mark overdue documents
    const updated = docs.map(doc => {
      const obj = doc.toJSON();
      if (!['Approved', 'Rejected'].includes(obj.overallStatus) && new Date() > new Date(doc.deadline)) {
        obj.overallStatus = 'Overdue';
      }
      return obj;
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/documents/pending-for-me — Faculty: docs pending at their stage
router.get('/pending-for-me', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({ message: 'Faculty only' });
    }

    const docs = await Document.find({
      overallStatus: { $in: ['Pending', 'Overdue'] }
    })
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation')
      .sort({ createdAt: -1 });

    // Filter to documents where current stage approver is this faculty
    const myDocs = docs.filter(doc => {
      const stage = doc.workflowStages[doc.currentStageIndex];
      return stage && stage.approver && stage.approver._id.toString() === req.user._id.toString();
    });

    res.json(myDocs);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/documents/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id)
      .populate('student', 'name usn facultyId clubId clubName branch semester section collegeEmail designation department')
      .populate('workflowStages.approver', 'name facultyId designation signature');

    if (!doc) return res.status(404).json({ message: 'Document not found' });

    // Access control
    if (req.user.role === 'student') {
      const isSubmitter = doc.student._id.toString() === req.user._id.toString();
      const isRecipient = doc.workflowStages.some(s => {
        const approverId = s.approver?._id?.toString() || s.approver?.toString();
        return approverId === req.user._id.toString();
      });
      if (!isSubmitter && !isRecipient) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    res.json(doc.toJSON());
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/documents/:id/approve
router.put('/:id/approve', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') return res.status(403).json({ message: 'Faculty only' });

    const { comment, signature } = req.body;
    const doc = await Document.findById(req.params.id)
      .populate('student', 'name')
      .populate('workflowStages.approver', 'name');

    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!['Pending', 'Overdue'].includes(doc.overallStatus)) {
      return res.status(400).json({ message: 'Document is not in a pending state' });
    }

    const stage = doc.workflowStages[doc.currentStageIndex];
    if (!stage || stage.approver._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your turn to approve' });
    }

    stage.status = 'Approved';
    stage.comment = comment || '';
    stage.signature = signature || req.user.signature || '';
    stage.actedAt = new Date();

    if (doc.currentStageIndex + 1 >= doc.workflowStages.length) {
      // Final stage — fully approved
      doc.overallStatus = 'Approved';
      await createNotification(
        doc.student._id,
        `Your document "${doc.title}" has been fully approved!`,
        'approval',
        doc._id
      );
    } else {
      // Move to next stage
      doc.currentStageIndex += 1;
      const nextApprover = doc.workflowStages[doc.currentStageIndex].approver;
      await createNotification(
        nextApprover._id || nextApprover,
        `Document "${doc.title}" by ${doc.student.name} is waiting for your approval.`,
        'submitted',
        doc._id
      );
      await createNotification(
        doc.student._id,
        `Your document "${doc.title}" was approved by ${req.user.name} and moved to the next stage.`,
        'approval',
        doc._id
      );
    }

    await doc.save();

    const populated = await Document.findById(doc._id)
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation signature');

    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/documents/:id/reject
router.put('/:id/reject', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') return res.status(403).json({ message: 'Faculty only' });

    const { comment } = req.body;
    const doc = await Document.findById(req.params.id).populate('student', 'name _id');

    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!['Pending', 'Overdue'].includes(doc.overallStatus)) {
      return res.status(400).json({ message: 'Document is not in a pending state' });
    }

    const stage = doc.workflowStages[doc.currentStageIndex];
    if (!stage || stage.approver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your turn to act' });
    }

    stage.status = 'Rejected';
    stage.comment = comment || 'Rejected';
    stage.actedAt = new Date();
    doc.overallStatus = 'Rejected';

    await doc.save();

    await createNotification(
      doc.student._id,
      `Your document "${doc.title}" was rejected by ${req.user.name}. Reason: ${comment || 'No reason provided'}`,
      'rejection',
      doc._id
    );

    const populated = await Document.findById(doc._id)
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation signature');

    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/documents/:id/request-changes
router.put('/:id/request-changes', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty') return res.status(403).json({ message: 'Faculty only' });

    const { comment } = req.body;
    const doc = await Document.findById(req.params.id).populate('student', 'name _id');

    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!['Pending', 'Overdue'].includes(doc.overallStatus)) {
      return res.status(400).json({ message: 'Document is not in a pending state' });
    }

    const stage = doc.workflowStages[doc.currentStageIndex];
    if (!stage || stage.approver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your turn to act' });
    }

    stage.status = 'Needs Changes';
    stage.comment = comment || 'Please revise the document';
    stage.actedAt = new Date();
    doc.overallStatus = 'Needs Changes';
    doc.needsResubmission = true;

    await doc.save();

    await createNotification(
      doc.student._id,
      `${req.user.name} requested changes on your document "${doc.title}": ${comment}`,
      'changes_requested',
      doc._id
    );

    const populated = await Document.findById(doc._id)
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation signature');

    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/documents/:id/resubmit — Student resubmits after "Needs Changes"
router.put('/:id/resubmit', authMiddleware, upload.array('files', 10), async (req, res) => {
  try {
    if (req.user.role !== 'student') return res.status(403).json({ message: 'Students only' });

    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Document not found' });

    if (doc.student.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (doc.overallStatus !== 'Needs Changes') {
      return res.status(400).json({ message: 'Document does not require resubmission' });
    }

    const { description } = req.body;

    // Save version history
    doc.versions.push({
      title: doc.title,
      customTitle: doc.customTitle,
      description: doc.description,
      files: doc.files,
      submittedAt: new Date()
    });

    // Update document
    if (description) doc.description = description;
    if (req.files && req.files.length > 0) {
      doc.files = req.files.map(f => `/uploads/${f.filename}`);
    }

    // Reset the stage that requested changes back to pending
    const changeStage = doc.workflowStages[doc.currentStageIndex];
    if (changeStage) {
      changeStage.status = 'Pending';
      changeStage.comment = '';
      changeStage.actedAt = null;
    }

    doc.overallStatus = 'Pending';
    doc.needsResubmission = false;
    doc.deadline = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await doc.save();

    // Notify approver
    const approverId = changeStage && changeStage.approver;
    if (approverId) {
      await createNotification(
        approverId,
        `Student ${req.user.name} has resubmitted document "${doc.title}" with changes.`,
        'submitted',
        doc._id
      );
    }

    const populated = await Document.findById(doc._id)
      .populate('student', 'name usn branch semester section')
      .populate('workflowStages.approver', 'name facultyId designation signature');

    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
