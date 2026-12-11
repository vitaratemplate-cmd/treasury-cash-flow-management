import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { STAFF_ROLES } from '../services/authService';
import { Spinner } from './ui';
import { tr } from '../lib/i18n';

// One guard per user type. Reservoir has a single staff type; roles only decide which routes open inside /admin.
export function RequireStaff({ allowedRoles }: { allowedRoles?: string[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen bg-paper"><Spinner label={tr('common.checkingSession')} /></div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!STAFF_ROLES.includes(user.role)) return <Navigate to="/admin/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/admin" replace />;
  return <Outlet />;
}
