import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './adminApi';

function NoAccess() {
  return (
    <div className="mx-auto grid max-w-md place-items-center gap-3 rounded-2xl border border-[#3b1f2e]/10 bg-white p-8 text-center">
      <h2 className="font-serif text-2xl font-bold text-[#3b1f2e]">No access to this page</h2>
      <p className="text-sm text-[#5a3a4b]">Your account does not have permission to open this section. Ask an administrator if you need it.</p>
      <Link
        to="/admin"
        className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8325A]"
      >
        Back to dashboard
      </Link>
    </div>
  );
}

/**
 * Keeps signed-out visitors out of the admin.
 *  - As a wrapper:        <RequireAuth><AdminLayout /></RequireAuth>
 *  - With roles:          <RequireAuth roles={['admin']}><Page /></RequireAuth>
 *  - As a layout route:   <Route element={<RequireAuth />}> ...children... </Route>
 * Hiding a link is not security: every admin API route must also check the role on the server.
 */
export default function RequireAuth({ roles, children }) {
  const { isAuthed, role } = useAuth();
  const location = useLocation();

  if (!isAuthed) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(role)) return <NoAccess />;
  return children ?? <Outlet />;
}