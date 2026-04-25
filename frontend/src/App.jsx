import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import ClubDashboard from './pages/ClubDashboard';
import SubmitDocument from './pages/SubmitDocument';
import DocumentDetail from './pages/DocumentDetail';
import ProfileSettings from './pages/ProfileSettings';

function PrivateRoute({ children, role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'student') return <Navigate to="/student" replace />;
  if (user.role === 'club') return <Navigate to="/club" replace />;
  return <Navigate to="/faculty" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<HomeRedirect />} />
          <Route
            path="/student"
            element={<PrivateRoute role="student"><StudentDashboard /></PrivateRoute>}
          />
          <Route
            path="/student/submit"
            element={<PrivateRoute role="student"><SubmitDocument /></PrivateRoute>}
          />
          <Route
            path="/student/documents/:id"
            element={<PrivateRoute role="student"><DocumentDetail /></PrivateRoute>}
          />
          <Route
            path="/faculty"
            element={<PrivateRoute role="faculty"><FacultyDashboard /></PrivateRoute>}
          />
          <Route
            path="/faculty/submit"
            element={<PrivateRoute role="faculty"><SubmitDocument /></PrivateRoute>}
          />
          <Route
            path="/faculty/documents/:id"
            element={<PrivateRoute role="faculty"><DocumentDetail /></PrivateRoute>}
          />
          <Route
            path="/club"
            element={<PrivateRoute role="club"><ClubDashboard /></PrivateRoute>}
          />
          <Route
            path="/club/submit"
            element={<PrivateRoute role="club"><SubmitDocument /></PrivateRoute>}
          />
          <Route
            path="/club/documents/:id"
            element={<PrivateRoute role="club"><DocumentDetail /></PrivateRoute>}
          />
          <Route
            path="/profile"
            element={<PrivateRoute><ProfileSettings /></PrivateRoute>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
