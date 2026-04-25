const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Sub-schema for classes handled by faculty
const classSchema = new mongoose.Schema({
  branch: { type: String, required: true },
  semester: { type: Number, required: true },
  section: { type: String, required: true }
}, { _id: false });

const userSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['student', 'faculty', 'club'],
    required: true
  },

  // ---- Common fields ----
  name: { type: String, required: true, trim: true },
  password: { type: String, required: true },

  // ---- Student fields ----
  usn: {
    type: String,
    sparse: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  branch: { type: String, trim: true },
  semester: { type: Number },
  section: { type: String, trim: true },
  collegeEmail: { type: String, trim: true, lowercase: true },
  assignedMentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  // ---- Club fields ----
  clubId: {
    type: String,
    sparse: true,
    unique: true,
    trim: true
  },
  clubName: { type: String, trim: true },        // display name of club
  presidentName: { type: String, trim: true },    // current president
  coordinators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // faculty coordinators

  // ---- Faculty fields ----
  facultyId: {
    type: String,
    sparse: true,
    unique: true,
    trim: true
  },
  designation: {
    type: String,
    enum: [
      'Lecturer', 'Mentor', 'HOD', 'Deputy HOD', 'Principal',
      'Event Coordinator', 'Mentor-Lecturer', 'Class Teacher',
      'Faculty Coordinator-CLUB001', 'Faculty Coordinator-CLUB002',
      'Faculty Coordinator-CLUB003', 'Faculty Coordinator-CLUB004',
      'Faculty Coordinator-CLUB005',
      null
    ],
    default: null
  },
  subjects: [{ type: String, trim: true }],
  classesHandled: [classSchema],
  availability: {
    type: String,
    enum: ['Available', 'Busy', 'In Class', 'Offline'],
    default: 'Available'
  },
  signature: { type: String, default: null }, // base64 or text
  department: { type: String, trim: true },   // for HOD/faculty department
  profilePicture: { type: String, default: null } // path to uploaded avatar

}, { timestamps: true });

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
