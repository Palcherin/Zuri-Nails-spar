import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login, logout, signup, useAuth } from './adminApi';

const FIELD =
  'w-full rounded-lg border border-[#e6d6d3] bg-[#FBF3F0] px-3 py-2.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]';
const TAB = 'min-h-[44px] flex-1 rounded-full px-4 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8325A]';

// The server sends field problems as { errors: { email: '...', password: '...' } }.
const messageFrom = (err) => (err.data?.errors ? Object.values(err.data.errors).join(' ') : err.message) || 'Something went wrong. Please try again.';

/**
 * Sign in / create account page for the admin.
 * Sign in calls POST /api/auth/login. Create account calls POST /api/auth/signup.
 * Signup always makes a "customer", and customers cannot open the dashboard. Staff and admin
 * accounts are made with scripts/createAdmin.js or by an admin (POST /api/auth/users).
 */
export default function AdminLogin() {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from && location.state.from.startsWith('/admin') ? location.state.from : '/admin';

  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  if (isAuthed && !busy) return <Navigate to={from} replace />;

  const isSignup = mode === 'signup';
  const switchTo = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (isSignup) {
        await signup(name.trim(), email.trim(), password); // POST /auth/signup
        logout(); // a new account is a customer: it cannot use the dashboard until an admin promotes it
        setPassword('');
        setMode('signin');
        setNotice('Account created. Ask an administrator to give it staff access, then sign in.');
        setBusy(false);
      } else {
        await login(email.trim(), password); // POST /auth/login
        navigate(from, { replace: true });
      }
    } catch (err) {
      setError(messageFrom(err));
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[#3b1f2e] px-4 py-10 font-sans">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-5 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#B8325A] font-serif text-2xl font-bold text-white" aria-hidden="true">Z</span>
          <h1 className="mt-3 font-serif text-2xl font-bold text-[#3b1f2e]">Lumière Admin</h1>
          <p className="mt-1 text-sm text-[#5a3a4b]">{isSignup ? 'Create an account.' : 'Sign in to manage the studio.'}</p>
        </div>

        <div className="mb-5 flex gap-1 rounded-full bg-[#fbeff0] p-1" role="group" aria-label="Sign in or create account">
          <button
            type="button"
            aria-pressed={!isSignup}
            onClick={() => switchTo('signin')}
            className={`${TAB} ${!isSignup ? 'bg-[#B8325A] text-white' : 'text-[#3b1f2e]'}`}
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={isSignup}
            onClick={() => switchTo('signup')}
            className={`${TAB} ${isSignup ? 'bg-[#B8325A] text-white' : 'text-[#3b1f2e]'}`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="grid gap-4" noValidate>
          {isSignup && (
            <label className="grid gap-1.5 text-sm font-semibold text-[#3b1f2e]">
              Full name
              <input className={FIELD} type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="grid gap-1.5 text-sm font-semibold text-[#3b1f2e]">
            Email
            <input className={FIELD} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-[#3b1f2e]">
            Password
            <input
              className={FIELD}
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={isSignup ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignup && <span className="text-xs font-normal text-[#5a3a4b]">At least 8 characters.</span>}
          </label>

          {notice && (
            <p role="status" className="rounded-xl bg-[#e8f4ec] px-3.5 py-3 text-sm text-[#1c5a3a]">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-[#f5e4e1] px-3.5 py-3 text-sm text-[#7a2640]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !email || !password || (isSignup && !name)}
            className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8325A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? (isSignup ? 'Creating account...' : 'Signing in...') : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}