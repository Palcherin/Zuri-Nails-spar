import { Suspense, lazy, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import RequireAuth from './RequireAuth';
import { login, useAuth } from './adminApi';
import AdminLogin from './adminLogin';

/* ------------------------------------------------------------------------------------------
   THE ADMIN PAGE LIST. To add a page, add one line here and drop the file in this folder.

     path   the address after /admin ('' is the home page, 'bookings' is /admin/bookings)
     label  the name in the menu and the page heading
     icon   a name from the icon list in AdminLayout.jsx
     file   the page's file name in this folder (without .jsx). It must have a default export.
     roles  who may open it. STAFF = admins and staff, ADMIN = admins only.

   A page whose file does not exist yet shows a "coming soon" card, so you can add the files one
   at a time without breaking anything. A page can have its own sub-pages (for example
   /admin/bookings/ZR-ABC123) by using <Routes> inside it, because each path below ends in /*.
------------------------------------------------------------------------------------------ */
const STAFF = ['admin', 'staff'];
const ADMIN = ['admin'];

export const NAV = [
  { path: '', label: 'Dashboard', icon: 'home', file: 'Dashboard', roles: STAFF },
  { path: 'bookings', label: 'Bookings', icon: 'calendar', file: 'BookingManager', roles: STAFF },
  { path: 'services', label: 'Services', icon: 'sparkles', file: 'ServiceManager', roles: ADMIN },
  { path: 'artists', label: 'Artists', icon: 'users', file: 'ArtistManager', roles: ADMIN },
  { path: 'inspo', label: 'Inspo and gallery', icon: 'photo', file: 'InspoManager', roles: ADMIN },
  { path: 'shop', label: 'Shop', icon: 'bag', file: 'ShopManager', roles: ADMIN },
  { path: 'gift-cards', label: 'Gift cards', icon: 'gift', file: 'GiftCardManager', roles: STAFF },
  { path: 'reviews', label: 'Reviews', icon: 'star', file: 'ReviewManager', roles: ADMIN },
  { path: 'messages', label: 'Messages', icon: 'mail', file: 'MessageManager', roles: STAFF },
  { path: 'settings', label: 'Settings', icon: 'sliders', file: 'SettingsManager', roles: ADMIN },
];

/* ---------- loading pages ---------- */
const modules = import.meta.glob('./*.jsx'); // every page file that exists in this folder

function ComingSoon({ item }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#3b1f2e]/20 bg-white p-8 text-center sm:p-12">
      <h2 className="font-serif text-2xl font-bold">{item.label}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#5a3a4b]">
        This page is not built yet. Add <code className="rounded bg-[#fbeff0] px-1.5 py-0.5">src/admin/{item.file}.jsx</code> with a default export and it will appear here.
      </p>
    </div>
  );
}

const PAGES = Object.fromEntries(
  NAV.map((item) => {
    const loader = modules[`./${item.file}.jsx`];
    return [item.path, loader ? lazy(loader) : () => <ComingSoon item={item} />];
  })
);

function PageLoader() {
  return (
    <div role="status" aria-live="polite" className="grid place-items-center py-24 text-sm text-[#5a3a4b]">
      <span className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#e6d6d3] border-t-[#B8325A]" aria-hidden="true" />
      Loading...
    </div>
  );
}

/* ---------- login ---------- */
const FIELD =
  'w-full rounded-lg border border-[#e6d6d3] bg-[#FBF3F0] px-3 py-2.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]';

function Login() {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from && location.state.from.startsWith('/admin') ? location.state.from : '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (isAuthed) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign in. Please try again.');
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[#3b1f2e] px-4 py-10 font-sans">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#B8325A] font-serif text-2xl font-bold text-white" aria-hidden="true">Z</span>
          <h1 className="mt-3 font-serif text-2xl font-bold text-[#3b1f2e]">Lumière Admin</h1>
          <p className="mt-1 text-sm text-[#5a3a4b]">Sign in to manage the studio.</p>
        </div>

        <form onSubmit={submit} className="grid gap-4" noValidate>
          <label className="grid gap-1.5 text-sm font-semibold text-[#3b1f2e]">
            Email
            <input className={FIELD} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-[#3b1f2e]">
            Password
            <input className={FIELD} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-[#f5e4e1] px-3.5 py-3 text-sm text-[#7a2640]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !email || !password}
            className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8325A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}

/* ---------- routes ---------- */
/** Mount once in your main router:  <Route path="/admin/*" element={<AdminApp />} /> */
export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<AdminLogin/>} />

      <Route
        element={
          <RequireAuth>
            <AdminLayout nav={NAV} />
          </RequireAuth>
        }
      >
        {NAV.map((item) => {
          const Page = PAGES[item.path];
          const element = (
            <RequireAuth roles={item.roles}>
              <Suspense fallback={<PageLoader />}>
                <Page />
              </Suspense>
            </RequireAuth>
          );
          return item.path === '' ? <Route key="home" index element={element} /> : <Route key={item.path} path={`${item.path}/*`} element={element} />;
        })}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}