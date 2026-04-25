# Digital Approval Workflow & Faculty Availability Tracking System

A full-stack web application for managing digital document approvals with multi-stage workflows, faculty availability tracking, live meeting requests, club document submission, and a separate admin panel.

---

## Project Structure

```
s3/
â”œâ”€â”€ backend/          â€” Node.js + Express + MongoDB API
â”œâ”€â”€ frontend/         â€” React main app (Students + Faculty + Clubs) â†’ port 5173
â””â”€â”€ admin/            â€” React admin panel â†’ port 5174
```

---

## Prerequisites

- **Node.js** v18+
- **MongoDB Atlas** â€” update `MONGO_URI` in `backend/.env` with your connection string

---

## Setup & Run

Open **three separate terminals** and run each service:

### Terminal 1 â€” Backend

```bash
cd backend
npm install
npm run seed          # Creates default admin + demo users (run once)
npm run dev           # Starts API server on port 5000
```

### Terminal 2 â€” Frontend (Main App â€” Students, Faculty & Clubs)

```bash
cd frontend
npm install
npm run dev           # Starts on http://localhost:5173
```

### Terminal 3 â€” Admin Panel

```bash
cd admin
npm install
npm run dev           # Starts on http://localhost:5174
```

---

## Demo Credentials

| Role     | Login ID   | Password     | URL                        |
|----------|------------|--------------|----------------------------|
| Admin    | ADMIN001   | admin123     | http://localhost:5174      |
| Student  | CS21B001   | student123   | http://localhost:5173      |
| Faculty  | FAC001     | faculty123   | http://localhost:5173      |
| Club     | CLUB001    | club123      | http://localhost:5173      |

### Demo Faculty Accounts (all use password: `faculty123`)

| Faculty ID | Name               | Designation          |
|-----------|--------------------|----------------------|
| FAC001    | Dr. Ramesh Kumar   | Principal            |
| FAC002    | Prof. Anita Sharma | HOD (CSE)            |
| FAC003    | Mr. Vikram Nair    | Deputy HOD (CSE)     |
| FAC004    | Ms. Priya Iyer     | Mentor (CSE Sem3A)   |
| FAC005    | Mr. Suresh Babu    | Lecturer (CSE Sem3A) |
| FAC006    | Dr. Kavitha Reddy  | Event Coordinator    |

### Demo Club Account

| Club ID  | Club Name      | Password | Department | President    |
|----------|----------------|----------|------------|--------------|
| CLUB001  | Robotics Club  | club123  | CSE        | Arjun Mehta  |

---

## Features

### Student
- Login with USN + password
- Submit documents (Event / Leave / Project / Other)
- **Two-stage AI Validation** before submission:
  - Step 1: Subject line rule check (instant)
  - Step 2: File content extraction + cross-validation (PDF, DOCX, TXT, JPG/PNG via OCR)
  - Checks: sender name & ID present in file, document dates within Â±7 days of today (Event/Leave), subject keywords match document type, description â†” file content overlap
  - Shows âŒ Errors, âš ï¸ Warnings, âœ” Passed Checks, and extracted file summary
- **Subject line** (â‰¤ 200 chars) instead of a long description â€” all details go in the uploaded file
- Select from **role-based workflow options** (dynamic list based on logged-in role)
- View faculty availability â€” only relevant faculty shown, Deputy HODs excluded from student view
- **Request Meeting** with any available faculty directly from the availability panel
- Track document through a visual workflow pipeline
- Resubmit documents when changes are requested (version history saved)
- Real-time notifications (polling every 15 s)

### Faculty
- Login with Faculty ID + password
- Set availability (Available / Busy / In Class / Offline)
- Save digital signature (draw or type)
- **Submit documents** to HOD / Principal with faculty-specific workflow options
- View pending approvals (only documents at their current stage)
- View documents they submitted
- **Approve** (with signature + optional comment)
- **Request Changes** (sends back to submitter)
- **Reject** (terminates workflow, requires comment)
- **Meeting Requests** tab â€” view incoming student requests, Accept or Reject with a comment

### Club
- Login with Club ID + password (assigned by admin)
- Submit documents â€” **Event** or **Other** types only
- Fixed default workflow: **Faculty Coordinators â†’ HOD â†’ Principal**
- Optional custom workflow: add HODs from **other departments** after Principal
- Dashboard shows all submitted documents with status tracking
- Sidebar shows assigned faculty coordinators with live availability status
- Submission rules reminder shown on dashboard

### Admin
- Separate portal at port 5174 â€” JWT-authenticated
- Add / Edit / Delete students
  - Mentor dropdown filtered to faculty with designation Mentor or Mentor-Lecturer in the student's branch
  - Password always required (no "leave blank" option)
- Add / Edit / Delete faculty
  - Designations include: Lecturer, Mentor, Mentor-Lecturer, HOD, Deputy HOD, Principal, Event Coordinator, **Class Teacher**
  - Password always required on create and edit
- **Add / Edit / Delete clubs**
  - Assign Club ID, name, president name, department, password
  - Multi-select faculty coordinators from existing faculty list
- View system analytics with document status breakdown
- **Click any document row** in analytics to open a full detail modal (sender info, subject, all workflow stages with approver names, status, signature)
- **Print** button in document detail modal

---

## Workflow Types

### Student Workflows

| Key                              | Chain                                    |
|----------------------------------|------------------------------------------|
| mentor_dhod_hod                  | Mentor â†’ Deputy HOD â†’ HOD               |
| mentor_all_lecturers             | Mentor â†’ All class lecturers            |
| particular_lecturers             | Selected lecturers only                 |
| particular_lecturers_hod         | Selected lecturers â†’ HOD                |
| event_coordinator_hod_principal  | Event Coordinator â†’ HOD â†’ Principal     |
| custom                           | Student builds own chain                |

### Faculty Workflows (non-HOD)

| Key                    | Chain                               |
|------------------------|-------------------------------------|
| fac_dhod_hod           | Deputy HOD â†’ HOD                    |
| fac_dhod_hod_principal | Deputy HOD â†’ HOD â†’ Principal        |
| fac_hod                | HOD only                            |
| fac_hod_principal      | HOD â†’ Principal                     |
| fac_to_students        | Broadcast to own classes            |

### HOD Workflows (all broadcast â€” no approval required)

| Key                    | Recipients                              |
|------------------------|-----------------------------------------|
| hod_all_lecturers      | All lecturers in department             |
| hod_specific_lecturers | Selected lecturers in department        |
| hod_lecturers_students | All lecturers + students (dept)         |
| hod_class_teacher      | Class Teacher of department             |

### Club Workflows

| Key                              | Chain                                                          |
|----------------------------------|----------------------------------------------------------------|
| club_coordinator_hod_principal   | Faculty Coordinators â†’ Club's HOD â†’ Principal                 |
| club_custom                      | Coordinators â†’ HOD â†’ Principal â†’ Additional HODs (other depts)|

> **Note:** For `club_custom`, only HODs from departments other than the club's own department are shown for selection.

---

## Meeting Requests

- Students can send a meeting request to any **Available** faculty from the Faculty Availability panel
- Faculty receive requests in a **Meeting Requests** tab on their dashboard
- Faculty can Accept or Reject with an optional comment
- Students can track the status (Pending / Accepted / Rejected) in their **Meetings** tab

---

## AI Validation Rules

| Check | Details |
|---|---|
| Subject length | 10 â€“ 200 characters |
| Sender identity | Sender name and USN/Faculty ID/Club ID must appear in uploaded file |
| Date proximity | Dates in file must be within Â±7 days of today (Event and Leave types) |
| Title keyword match | Subject must contain a keyword relevant to the document type |
| File content overlap | Description keywords must match extracted file text |
| Type-specific rules | Event: date, venue, budget Â· Leave: reason, duration Â· Project: objective, outcome |

---

## SLA & Overdue
- Every document gets a **48-hour deadline** from submission
- Documents not resolved within 48 h are marked **Overdue**

## Version Control
- When faculty requests changes, the original subject + files are saved as a version
- Submitter edits and resubmits; workflow continues from the same stage

## File Upload Limits
- Supported types: PDF, DOCX, DOC, TXT, JPG, PNG
- **Attachments are required** â€” submission is blocked without a file
- Max file size: **5 MB** per file, up to **5 files** per submission

## Security
- Passwords: bcrypt-hashed
- Admin API: JWT-protected (`ADMIN_JWT_SECRET`)
- User API: JWT-protected (`JWT_SECRET`)
- Students see only faculty relevant to their class
- Extracted file text is sanitised before validation

---

## API Reference

### Auth
- `POST /api/auth/login` â€” `{ loginId, password }` â†’ `{ token, user }` (accepts USN, facultyId, or clubId)
- `GET /api/auth/me` â€” Returns current user

### Documents
- `POST /api/documents/validate` â€” Quick subject-only validation (Step 1)
- `POST /api/documents/validate-full` â€” Full AI validation with file extraction (Step 2)
- `GET /api/documents/workflow-options` â€” Role-based workflow list (student / faculty / HOD / club)
- `POST /api/documents` â€” Submit document (multipart/form-data, all roles)
- `GET /api/documents` â€” List documents (role-filtered)
- `GET /api/documents/pending-for-me` â€” Faculty: docs at their current stage
- `GET /api/documents/:id` â€” Document detail
- `PUT /api/documents/:id/approve` â€” Approve with signature
- `PUT /api/documents/:id/reject` â€” Reject with comment
- `PUT /api/documents/:id/request-changes` â€” Request changes
- `PUT /api/documents/:id/resubmit` â€” Resubmit after changes

### Faculty
- `GET /api/faculty` â€” Get relevant faculty (role-filtered; clubs see all faculty)
- `PUT /api/faculty/availability` â€” Update availability status
- `PUT /api/faculty/signature` â€” Save digital signature

### Meetings
- `POST /api/meetings` â€” Send meeting request `{ to, message }`
- `GET /api/meetings` â€” List own meeting requests (sent or received)
- `PUT /api/meetings/:id/respond` â€” Accept or Reject `{ status, comment }`

### Notifications
- `GET /api/notifications` â€” Get notifications
- `PUT /api/notifications/:id/read` â€” Mark as read
- `PUT /api/notifications/read-all` â€” Mark all as read

### Admin (JWT required)
- `POST /api/admin/login` â€” Admin login
- `GET/POST /api/admin/students` â€” List / create students
- `PUT/DELETE /api/admin/students/:id` â€” Update / delete student
- `GET/POST /api/admin/faculty` â€” List / create faculty
- `PUT/DELETE /api/admin/faculty/:id` â€” Update / delete faculty
- `GET/POST /api/admin/clubs` â€” List / create clubs
- `PUT/DELETE /api/admin/clubs/:id` â€” Update / delete club
- `GET /api/admin/analytics` â€” System analytics
- `GET /api/admin/documents/:id` â€” Full document detail (for admin modal)

---

## Key npm Packages

| Package | Purpose |
|---|---|
| pdf-parse | Extract text from PDF files |
| mammoth | Extract text from DOCX/DOC files |
| tesseract.js | OCR text extraction from images (JPG/PNG) |
| multer | File upload handling |
| jsonwebtoken | JWT auth |
| bcryptjs | Password hashing |
| mongoose | MongoDB ODM |
