const User = require('../models/User');

/**
 * Resolves a workflow type into an ordered array of User ObjectIds.
 * @param {string}   workflowType       - Predefined key or 'custom'
 * @param {Object}   submitter          - Populated submitter document (student or faculty)
 * @param {string[]} selectedFacultyIds - For picker-based workflow types
 * @returns {Promise<ObjectId[]>}
 */
async function resolveWorkflow(workflowType, submitter, selectedFacultyIds = []) {
  const dept = submitter.department || submitter.branch || '';

  const getHOD = (branch) => User.findOne({
    role: 'faculty', designation: 'HOD',
    $or: [{ 'classesHandled.branch': branch }, { department: branch }]
  });
  const getDeputyHOD = (branch) => User.findOne({
    role: 'faculty', designation: 'Deputy HOD',
    $or: [{ 'classesHandled.branch': branch }, { department: branch }]
  });
  const getPrincipal = () => User.findOne({ role: 'faculty', designation: 'Principal' });
  const getEventCoordinator = () => User.findOne({ role: 'faculty', designation: 'Event Coordinator' });
  const getLecturers = (branch, semester, section) => User.find({
    role: 'faculty',
    designation: { $in: ['Lecturer', 'Mentor-Lecturer', 'Class Teacher'] },
    classesHandled: { $elemMatch: { branch, semester, section } }
  });
  const getMentor = (student) => {
    if (student.assignedMentor) {
      return User.findById(student.assignedMentor._id || student.assignedMentor);
    }
    return null;
  };
  const getDeptLecturers = (branch) => User.find({
    role: 'faculty',
    designation: { $in: ['Lecturer', 'Mentor', 'Mentor-Lecturer', 'Class Teacher'] },
    $or: [{ department: branch }, { 'classesHandled.branch': branch }]
  });
  const getClassTeacher = (branch) => User.findOne({
    role: 'faculty', designation: 'Class Teacher',
    $or: [{ department: branch }, { 'classesHandled.branch': branch }]
  });

  let stages = [];

  switch (workflowType) {
    // ── STUDENT WORKFLOWS ────────────────────────────────────────────────────
    case 'mentor_dhod_hod': {
      const [mentor, dhod, hod] = await Promise.all([
        getMentor(submitter), getDeputyHOD(submitter.branch), getHOD(submitter.branch)
      ]);
      stages = [mentor, dhod, hod];
      break;
    }
    case 'mentor_dhod_hod_principal': {
      const [mentor, dhod, hod, principal] = await Promise.all([
        getMentor(submitter), getDeputyHOD(submitter.branch), getHOD(submitter.branch), getPrincipal()
      ]);
      stages = [mentor, dhod, hod, principal];
      break;
    }
    case 'mentor_all_lecturers': {
      const [mentor, lecturers] = await Promise.all([
        getMentor(submitter),
        getLecturers(submitter.branch, submitter.semester, submitter.section)
      ]);
      stages = [mentor, ...lecturers];
      break;
    }
    case 'particular_lecturers': {
      const faculty = await User.find({ _id: { $in: selectedFacultyIds } });
      stages = selectedFacultyIds
        .map(id => faculty.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      break;
    }
    case 'particular_lecturers_hod': {
      const [hod, faculty] = await Promise.all([
        getHOD(submitter.branch), User.find({ _id: { $in: selectedFacultyIds } })
      ]);
      const ordered = selectedFacultyIds
        .map(id => faculty.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      stages = [...ordered, hod];
      break;
    }
    case 'particular_lecturers_hod_principal': {
      const [hod, principal, faculty] = await Promise.all([
        getHOD(submitter.branch), getPrincipal(), User.find({ _id: { $in: selectedFacultyIds } })
      ]);
      const ordered = selectedFacultyIds
        .map(id => faculty.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      stages = [...ordered, hod, principal];
      break;
    }
    case 'event_coordinator_hod_principal': {
      const [ec, hod, principal] = await Promise.all([
        getEventCoordinator(), getHOD(submitter.branch), getPrincipal()
      ]);
      stages = [ec, hod, principal];
      break;
    }
    case 'custom': {
      const faculty = await User.find({ _id: { $in: selectedFacultyIds } });
      stages = selectedFacultyIds
        .map(id => faculty.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      break;
    }

    // ── FACULTY (Lecturer / Mentor / Mentor-Lecturer / Class Teacher) ────────
    case 'fac_dhod_hod': {
      const [dhod, hod] = await Promise.all([getDeputyHOD(dept), getHOD(dept)]);
      stages = [dhod, hod];
      break;
    }
    case 'fac_dhod_hod_principal': {
      const [dhod, hod, principal] = await Promise.all([
        getDeputyHOD(dept), getHOD(dept), getPrincipal()
      ]);
      stages = [dhod, hod, principal];
      break;
    }
    case 'fac_hod': {
      const hod = await getHOD(dept);
      stages = [hod];
      break;
    }
    case 'fac_hod_principal': {
      const [hod, principal] = await Promise.all([getHOD(dept), getPrincipal()]);
      stages = [hod, principal];
      break;
    }
    case 'fac_to_students': {
      // Broadcast to all students in the faculty's assigned classes (no approval)
      const classConditions = (submitter.classesHandled || []).map(c => ({
        branch: c.branch, semester: c.semester, section: c.section
      }));
      if (classConditions.length > 0) {
        const students = await User.find({
          role: 'student',
          $or: classConditions.map(c => ({
            branch: c.branch, semester: c.semester, section: c.section
          }))
        });
        stages = students;
      }
      break;
    }

    // ── HOD WORKFLOWS (broadcast) ────────────────────────────────────────────
    case 'hod_all_lecturers': {
      stages = await getDeptLecturers(dept);
      break;
    }
    case 'hod_specific_lecturers': {
      const faculty = await User.find({ _id: { $in: selectedFacultyIds } });
      stages = selectedFacultyIds
        .map(id => faculty.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      break;
    }
    case 'hod_lecturers_students': {
      const [lecturers, students] = await Promise.all([
        getDeptLecturers(dept),
        User.find({ role: 'student', $or: [{ branch: dept }, { branch: dept.toUpperCase() }] })
      ]);
      stages = [...lecturers, ...students];
      break;
    }
    case 'hod_class_teacher': {
      const ct = await getClassTeacher(dept);
      stages = [ct];
      break;
    }

    // ── CLUB WORKFLOWS ────────────────────────────────────────────────────────
    case 'club_coordinator_hod_principal': {
      // Coordinators (in stored order) → club's HOD → Principal
      const coordinatorIds = (submitter.coordinators || []).map(c => c._id || c);
      const [coordinatorDocs, hod, principal] = await Promise.all([
        coordinatorIds.length > 0 ? User.find({ _id: { $in: coordinatorIds } }) : [],
        getHOD(submitter.department),
        getPrincipal()
      ]);
      // Preserve coordinator order
      const orderedCoords = coordinatorIds
        .map(id => coordinatorDocs.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      stages = [...orderedCoords, hod, principal];
      break;
    }
    case 'club_custom': {
      // Same base chain + additional HODs from other departments (selectedFacultyIds)
      const coordinatorIds = (submitter.coordinators || []).map(c => c._id || c);
      const [coordinatorDocs, hod, principal, additionalHODs] = await Promise.all([
        coordinatorIds.length > 0 ? User.find({ _id: { $in: coordinatorIds } }) : [],
        getHOD(submitter.department),
        getPrincipal(),
        selectedFacultyIds.length > 0
          ? User.find({ _id: { $in: selectedFacultyIds }, designation: 'HOD' })
          : []
      ]);
      const orderedCoords = coordinatorIds
        .map(id => coordinatorDocs.find(f => f._id.toString() === id.toString()))
        .filter(Boolean);
      const orderedHODs = selectedFacultyIds
        .map(id => additionalHODs.find(h => h._id.toString() === id.toString()))
        .filter(Boolean);
      stages = [...orderedCoords, hod, principal, ...orderedHODs];
      break;
    }

    default:
      return [];
  }

  return stages.filter(Boolean).map(f => f._id);
}

// Broadcast workflow types — no approval required
const BROADCAST_TYPES = new Set([
  'fac_to_students',
  'hod_all_lecturers',
  'hod_specific_lecturers',
  'hod_lecturers_students',
  'hod_class_teacher'
]);

function isBroadcastWorkflow(workflowType) {
  return BROADCAST_TYPES.has(workflowType);
}

module.exports = { resolveWorkflow, isBroadcastWorkflow };
