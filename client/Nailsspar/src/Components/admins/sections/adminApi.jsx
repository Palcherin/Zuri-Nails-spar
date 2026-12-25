import { useMemo, useSyncExternalStore } from 'react';

/* One place for everything the admin pages need to talk to the server.
   - Base address comes from VITE_API_URL (for example http://localhost:5000/api). Without it, '/api' is used.
   - Sends the saved token as "Authorization: Bearer <token>" on every request.
   - A 401 answer clears the session, which sends the admin back to the login page.

   In a page:
     import { api } from './adminApi';
     const { items } = await api.get('/bookings', { query: { status: 'pending' } });
     await api.patch(`/bookings/${ref}/status`, { status: 'cancelled' });
     await api.post('/services', formData);            // FormData is sent as is (image uploads)
*/

export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

// Change this if your login route is called something else.
const LOGIN_PATH = '/auth/login';
const SIGNUP_PATH = '/auth/signup';

const TOKEN_KEY = 'zuri-admin-token';
const USER_KEY = 'zuri-admin-user';
const EVENT = 'zuri-admin-auth';

/* ---------- session storage ---------- */
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const announce = () => window.dispatchEvent(new Event(EVENT));

export function setSession(token, user) {
  write(TOKEN_KEY, token);
  write(USER_KEY, user ? JSON.stringify(user) : null);
  announce();
}
export function logout() {
  write(TOKEN_KEY, null);
  write(USER_KEY, null);
  announce();
}

// Reads the expiry and role out of a JWT without verifying it. The server does the real checking.
function payloadOf(token) {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b64))));
  } catch {
    return {};
  }
}
const expired = (token) => {
  const { exp } = payloadOf(token);
  return typeof exp === 'number' && exp * 1000 <= Date.now();
};

/* ---------- useAuth ---------- */
const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb); // another tab logged in or out
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};
const snapshot = () => `${read(TOKEN_KEY) || ''}|${read(USER_KEY) || ''}`;

/** { isAuthed, token, user, role, exp } and re-renders whenever someone logs in or out. */
export function useAuth() {
  const snap = useSyncExternalStore(subscribe, snapshot, () => '|');
  return useMemo(() => {
    const [token, rawUser] = [snap.slice(0, snap.indexOf('|')), snap.slice(snap.indexOf('|') + 1)];
    let user = null;
    try { user = rawUser ? JSON.parse(rawUser) : null; } catch { /* ignore */ }
    const claims = token ? payloadOf(token) : {};
    const role = String(user?.role || user?.userRole || claims.role || '').toLowerCase();
    return { isAuthed: Boolean(token) && !expired(token), token, user, role, exp: claims.exp || null };
  }, [snap]);
}

/* ---------- requests ---------- */
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(method, path, { body, query, signal, auth = true } = {}) {
  const url = new URL(API_URL + path, window.location.origin);
  if (query) {
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }

  const token = auth ? read(TOKEN_KEY) : null;
  if (token && expired(token)) {
    logout();
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(url, { method, headers, signal, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch { /* empty or not JSON */ }
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      logout();
      throw new ApiError('Your session has expired. Please sign in again.', 401, data);
    }
    throw new ApiError(data?.message || data?.error || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  put: (path, body, opts) => request('PUT', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  delete: (path, opts) => request('DELETE', path, opts),
};

/** Signs in and saves the session. Expects { token, user } back (accessToken and data.* also work). */
export async function login(email, password) {
  const data = await request('POST', LOGIN_PATH, { body: { email, password }, auth: false });
  const token = data?.token || data?.accessToken || data?.data?.token;
  const user = data?.user || data?.data?.user || null;
  if (!token) throw new ApiError('Signed in, but the server did not send a token.', 500, data);
  setSession(token, user);
  return user;
}

/** Creates a new customer account (POST /auth/signup). Does NOT save a session. */
export async function signup(name, email, password) {
  return request('POST', SIGNUP_PATH, {
    body: { name, email, password },
    auth: false,
  });
}