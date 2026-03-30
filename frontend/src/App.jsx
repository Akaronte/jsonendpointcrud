import React from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { LogOut, Database, UserCircle } from 'lucide-react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import AdminPanel from './components/AdminPanel';

// A Layout for authenticated views
const AuthLayout = ({ children, roleRequired }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const navigate = useNavigate();

  if (!token || !user) {
    return <Navigate to="/" replace />;
  }

  if (roleRequired && user.role !== roleRequired) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  return (
    <>
      <nav className="navbar">
        <div className="navbar-brand">
          <Database size={28} />
          <span>JSONpoints</span>
        </div>
        <div className="navbar-links">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginRight: '1rem' }}>
            <UserCircle size={22} color="var(--accent)" />
            <span style={{ fontWeight: 600 }}>{user.username} {user.role === 'admin' ? '(Admin)' : ''}</span>
          </div>
          {user.role === 'admin' && window.location.pathname !== '/admin' && (
            <button className="btn btn-secondary btn-small" onClick={() => navigate('/admin')}>Admin Panel</button>
          )}
          {user.role === 'admin' && window.location.pathname === '/admin' && (
            <button className="btn btn-secondary btn-small" onClick={() => navigate('/dashboard')}>Dashboard</button>
          )}
          <button className="btn btn-danger btn-small" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>
      <main className="container animate-fade-in">
        {children}
      </main>
    </>
  );
};

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route 
        path="/dashboard" 
        element={
          <AuthLayout>
            <Dashboard />
          </AuthLayout>
        } 
      />
      <Route 
        path="/admin" 
        element={
          <AuthLayout roleRequired="admin">
            <AdminPanel />
          </AuthLayout>
        } 
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
