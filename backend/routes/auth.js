const express = require('express');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Multer for profile picture uploads
const avatarDir = path.join(__dirname, '../uploads/avatars');
if (!fs.existsSync(avatarDir)) fs.mkdirSync(avatarDir, { recursive: true });

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, avatarDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `avatar-${req.user._id}${ext}`);
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) => {
    if (/jpg|jpeg|png|webp/.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only JPG, PNG, or WebP images are allowed for profile pictures'));
  }
});

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { loginId, password } = req.body;
    if (!loginId || !password) {
      return res.status(400).json({ message: 'Login ID and password are required' });
    }

    // Try student (USN) → faculty (facultyId) → club (clubId)
    let user = await User.findOne({ usn: loginId.toUpperCase() })
      .populate('assignedMentor', 'name facultyId designation availability signature');

    if (!user) {
      user = await User.findOne({ facultyId: loginId })
        .populate('assignedMentor', 'name facultyId designation availability signature');
    }

    if (!user) {
      user = await User.findOne({ clubId: loginId })
        .populate('coordinators', 'name facultyId designation availability');
    }

    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const match = await user.comparePassword(password);
    if (!match) return res.status(401).json({ message: 'Invalid credentials' });

    const token = signToken(user);
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
  res.json(req.user.toSafeObject());
});

// PUT /api/auth/profile — update name and/or profile picture
router.put('/profile', authMiddleware, avatarUpload.single('profilePicture'), async (req, res) => {
  try {
    const updates = {};

    // Name change
    if (req.body.name && req.body.name.trim().length >= 2) {
      updates.name = req.body.name.trim();
    }

    // Profile picture
    if (req.file) {
      // Delete old avatar if it exists and differs
      const user = await User.findById(req.user._id);
      if (user.profilePicture) {
        const oldPath = path.join(__dirname, '..', user.profilePicture.replace(/^\//, ''));
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch {}
        }
      }
      updates.profilePicture = `/uploads/avatars/${req.file.filename}`;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid updates provided.' });
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true })
      .populate('assignedMentor', 'name facultyId designation availability signature')
      .populate('coordinators', 'name facultyId designation availability');

    res.json(updated.toSafeObject());
  } catch (err) {
    console.error('[profile update]', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
