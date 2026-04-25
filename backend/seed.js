/**
 * Seed script — creates default admin + demo users.
 * Run once: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Admin = require('./models/Admin');
const User = require('./models/User');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  // Create default admin
  const existingAdmin = await Admin.findOne({ accessId: 'ADMIN001' });
  if (!existingAdmin) {
    await Admin.create({ accessId: 'ADMIN001', name: 'System Admin', password: 'admin123' });
    console.log('Admin created: ADMIN001 / admin123');
  } else {
    console.log('Admin already exists');
  }

  // Create demo faculty
  const demoFaculty = [
    {
      role: 'faculty', name: 'Dr. Ramesh Kumar', facultyId: 'FAC001',
      password: 'faculty123', designation: 'Principal',
      subjects: [], classesHandled: [], department: 'CSE'
    },
    {
      role: 'faculty', name: 'Prof. Anita Sharma', facultyId: 'FAC002',
      password: 'faculty123', designation: 'HOD',
      subjects: ['Data Structures'], classesHandled: [{ branch: 'CSE', semester: 3, section: 'A' }],
      department: 'CSE'
    },
    {
      role: 'faculty', name: 'Mr. Vikram Nair', facultyId: 'FAC003',
      password: 'faculty123', designation: 'Deputy HOD',
      subjects: ['Algorithms'], classesHandled: [{ branch: 'CSE', semester: 3, section: 'A' }],
      department: 'CSE'
    },
    {
      role: 'faculty', name: 'Ms. Priya Iyer', facultyId: 'FAC004',
      password: 'faculty123', designation: 'Mentor',
      subjects: ['DBMS'], classesHandled: [{ branch: 'CSE', semester: 3, section: 'A' }],
      department: 'CSE'
    },
    {
      role: 'faculty', name: 'Mr. Suresh Babu', facultyId: 'FAC005',
      password: 'faculty123', designation: 'Lecturer',
      subjects: ['Operating Systems', 'Computer Networks'],
      classesHandled: [{ branch: 'CSE', semester: 3, section: 'A' }],
      department: 'CSE'
    },
    {
      role: 'faculty', name: 'Dr. Kavitha Reddy', facultyId: 'FAC006',
      password: 'faculty123', designation: 'Event Coordinator',
      subjects: [], classesHandled: [], department: 'CSE'
    }
  ];

  for (const f of demoFaculty) {
    const exists = await User.findOne({ facultyId: f.facultyId });
    if (!exists) {
      await User.create(f);
      console.log(`Faculty created: ${f.facultyId} (${f.name})`);
    }
  }

  // Create demo student
  const mentorFac = await User.findOne({ facultyId: 'FAC004' });
  const existingStudent = await User.findOne({ usn: 'CS21B001' });
  if (!existingStudent) {
    await User.create({
      role: 'student',
      usn: 'CS21B001',
      name: 'Rahul Verma',
      password: 'student123',
      branch: 'CSE',
      semester: 3,
      section: 'A',
      collegeEmail: 'rahul@college.edu',
      assignedMentor: mentorFac ? mentorFac._id : null
    });
    console.log('Student created: CS21B001 / student123');
  }

  // Create demo club
  const hodFac = await User.findOne({ facultyId: 'FAC002' }); // HOD
  const ecFac  = await User.findOne({ facultyId: 'FAC006' }); // Event Coordinator
  const existingClub = await User.findOne({ clubId: 'CLUB001' });
  if (!existingClub) {
    await User.create({
      role: 'club',
      clubId: 'CLUB001',
      name: 'Robotics Club',
      presidentName: 'Arjun Mehta',
      password: 'club123',
      department: 'CSE',
      coordinators: [hodFac?._id, ecFac?._id].filter(Boolean)
    });
    console.log('Club created: CLUB001 / club123 (Robotics Club)');
  }

  console.log('\n=== Seed complete ===');
  console.log('Admin login    : accessId=ADMIN001, password=admin123');
  console.log('Faculty login  : facultyId=FAC001..FAC006, password=faculty123');
  console.log('Student login  : usn=CS21B001, password=student123');
  console.log('Club login     : clubId=CLUB001, password=club123');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
