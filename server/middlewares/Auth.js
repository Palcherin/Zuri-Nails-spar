import crypto from "crypto";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { httpError } from "../models/Giftcards.js";

/*
  server/middlewares/Auth.js

  Needs:  npm i jsonwebtoken
  Env:    JWT_SECRET (long random string), JWT_EXPIRES_IN (optional, default "7d"), ADMIN_API_KEY (optional)
  Table:  users (see users.sql)

  Exports
    signToken(user)            create a JWT for a user row
    setAuthCookie / clearAuthCookie   optional httpOnly cookie helpers for login / logout
    protect                    requires a valid login; sets req.user
    optionalAuth               sets req.user if a valid token is sent, otherwise continues as guest
    restrictTo(...roles)       requires one of the given roles (use after protect)
    adminOnly                  admin role only
    staffOrAdmin               staff or admin
    ownerOrAdmin(getOwnerId)   the resource owner, or an admin
    requireAdminKey            legacy x-admin-key header guard (for scripts / webhooks)

  FIX: the login route signs tokens with the standard "sub" claim (the user id), while this file only
  read "id". Every real token therefore failed with "Account not found or disabled". authenticate() now
  accepts either claim, and signToken writes both, so old and new tokens both work.
*/

export const ROLES = { CUSTOMER: "customer", STAFF: "staff", ADMIN: "admin" };

const COOKIE_NAME = "token";
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return process.env.JWT_SECRET;
};

/* ---------------- token helpers ---------------- */

export const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, secret(), {
    algorithm: "HS256",
    expiresIn: EXPIRES_IN,
    subject: String(user.id), // standard "sub" claim, so tokens match what the login route issues
  });

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

/** Optional: store the token in an httpOnly cookie as well as returning it in the JSON body. */
export const setAuthCookie = (res, token) =>
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });

export const clearAuthCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions());

/** Reads "Authorization: Bearer <token>" first, then the "token" cookie (parsed by hand, no cookie-parser needed). */
const extractToken = (req) => {
  const header = req.get("authorization") || "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim() || null;

  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE_NAME) return decodeURIComponent(v.join("=")) || null;
  }
  return null;
};

/** Verifies the token and loads the current user. Throws 401 errors for every failure. */
async function authenticate(token) {
  let decoded;
  try {
    decoded = jwt.verify(token, secret(), { algorithms: ["HS256"] });
  } catch (err) {
    throw httpError(401, err.name === "TokenExpiredError" ? "Session expired, please log in again" : "Invalid token");
  }

  // The user id is in "sub" (what the login route issues) or "id" (older tokens).
  const userId = Number(decoded.id ?? decoded.sub);
  if (!Number.isInteger(userId) || userId <= 0) throw httpError(401, "Invalid token");

  const { rows } = await pool.query(
    "SELECT id, name, email, role, is_active, password_changed_at FROM users WHERE id = $1",
    [userId]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw httpError(401, "Account not found or disabled");

  // Tokens issued before the last password change are no longer valid.
  if (user.password_changed_at && decoded.iat < Math.floor(new Date(user.password_changed_at).getTime() / 1000)) {
    throw httpError(401, "Password was changed, please log in again");
  }
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/* ---------------- middleware ---------------- */

/** Requires a logged-in user. */
export const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) throw httpError(401, "Please log in to continue");
    req.user = await authenticate(token);
    next();
  } catch (err) {
    next(err);
  }
};

/** Continues as a guest when there is no token; rejects only if a token is sent but is invalid. */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) req.user = await authenticate(token);
    next();
  } catch (err) {
    next(err);
  }
};

/** Use after protect: restrictTo("admin", "staff") */
export const restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(httpError(401, "Please log in to continue"));
    if (!roles.includes(req.user.role)) return next(httpError(403, "You do not have permission to do this"));
    next();
  };

export const adminOnly = restrictTo(ROLES.ADMIN);
export const staffOrAdmin = restrictTo(ROLES.STAFF, ROLES.ADMIN);

/** Use after protect: allows the owner of a resource or an admin.
    getOwnerId may be sync or async: ownerOrAdmin((req) => req.params.userId) */
export const ownerOrAdmin = (getOwnerId) => async (req, res, next) => {
  try {
    if (!req.user) throw httpError(401, "Please log in to continue");
    if (req.user.role === ROLES.ADMIN) return next();
    const ownerId = await getOwnerId(req);
    if (ownerId === undefined || ownerId === null || Number(ownerId) !== req.user.id) {
      throw httpError(403, "You do not have permission to do this");
    }
    next();
  } catch (err) {
    next(err);
  }
};

/** Legacy guard: x-admin-key header. Useful for payment webhooks or internal scripts, not for people. */
export const requireAdminKey = (req, res, next) => {
  const key = process.env.ADMIN_API_KEY || "";
  const sent = String(req.get("x-admin-key") || "");
  const valid =
    key.length > 0 && sent.length === key.length &&
    crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(key));
  if (!valid) return next(httpError(401, "Unauthorized"));
  next();
};