import bcrypt from "bcryptjs";
import * as User from "../models/userModel.js";
import { signToken } from "../services/token.js";

const COST = 12;
// Compared against when the email is unknown, so a wrong email and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);

const clean = (v) => (typeof v === "string" ? v.trim() : "");
const normaliseEmail = (v) => clean(v).toLowerCase();
const emailOk = (e) => e.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const passwordProblem = (p) => {
  if (typeof p !== "string" || p.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(p) > 72) return "Password is too long (72 bytes at most).";
  return null;
};

const fail = (res, err, label) => {
  if (err.code === "NO_SECRET") {
    console.error(label + ":", err.message);
    return res.status(500).json({ message: "The server is not set up for sign-in yet." });
  }
  console.error(label + ":", err);
  return res.status(500).json({ message: "Server error. Please try again." });
};

const session = (user) => ({ token: signToken(user), user: User.publicUser(user) });

/* ---------------- Public ---------------- */

// POST /api/auth/signup  { name, email, password }
// Always creates a "customer". Staff and admin accounts are made by an admin (POST /api/auth/users).
export const signup = async (req, res) => {
  try {
    const name = clean(req.body.name);
    const email = normaliseEmail(req.body.email);
    const password = req.body.password;

    const errors = {};
    if (name.length < 2 || name.length > 100) errors.name = "Enter your name.";
    if (!emailOk(email)) errors.email = "Enter a valid email address.";
    const pw = passwordProblem(password);
    if (pw) errors.password = pw;
    if (Object.keys(errors).length) return res.status(400).json({ message: "Please check your details.", errors });

    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, COST), role: "customer" });
    res.status(201).json(session(user));
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ message: "An account with this email already exists." });
    fail(res, err, "signup");
  }
};

// POST /api/auth/login  { email, password }  ->  { token, user }
export const login = async (req, res) => {
  try {
    const email = normaliseEmail(req.body.email);
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) return res.status(400).json({ message: "Enter your email and password." });

    const user = await User.findByEmail(email);

    if (user?.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      return res.status(429).json({ message: `Too many wrong passwords. Please try again in ${User.LOCK_MINUTES} minutes.` });
    }

    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      if (user) await User.recordFailure(user.id);
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    if (!user.isActive) return res.status(403).json({ message: "This account has been deactivated. Please contact an administrator." });

    await User.recordSuccess(user.id);
    res.json(session(user));
  } catch (err) {
    fail(res, err, "login");
  }
};

/* ---------------- Signed in ---------------- */

// GET /api/auth/me
export const me = (req, res) => res.json({ user: req.user });

// POST /api/auth/change-password  { currentPassword, newPassword }  ->  { token, user } (a fresh sign-in)
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const pw = passwordProblem(newPassword);
    if (pw) return res.status(400).json({ message: pw });

    const user = await User.findAuthById(req.user.id);
    if (!user || !(await bcrypt.compare(typeof currentPassword === "string" ? currentPassword : "", user.passwordHash))) {
      return res.status(400).json({ message: "Your current password is not correct." });
    }
    if (currentPassword === newPassword) return res.status(400).json({ message: "Choose a password you have not used just now." });

    await User.setPassword(user.id, await bcrypt.hash(newPassword, COST));
    // Every older token stops working, so hand back a new one to keep this device signed in.
    res.json(session(await User.findById(user.id)));
  } catch (err) {
    fail(res, err, "changePassword");
  }
};

/* ---------------- Admin only ---------------- */

// POST /api/auth/users  { name, email, password, role }   (create a staff or admin account)
export const createUser = async (req, res) => {
  try {
    const name = clean(req.body.name);
    const email = normaliseEmail(req.body.email);
    const role = clean(req.body.role) || "staff";

    const errors = {};
    if (name.length < 2 || name.length > 100) errors.name = "Enter a name.";
    if (!emailOk(email)) errors.email = "Enter a valid email address.";
    const pw = passwordProblem(req.body.password);
    if (pw) errors.password = pw;
    if (!User.ROLES.includes(role)) errors.role = `Role must be one of: ${User.ROLES.join(", ")}.`;
    if (Object.keys(errors).length) return res.status(400).json({ message: "Please check the details.", errors });

    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(req.body.password, COST), role });
    res.status(201).json(User.publicUser(user));
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ message: "An account with this email already exists." });
    fail(res, err, "createUser");
  }
};

// GET /api/auth/users?role=staff&search=amina&page=1&limit=20
export const listUsers = async (req, res) => {
  try {
    const { role } = req.query;
    if (role && !User.ROLES.includes(role)) return res.status(400).json({ message: "Unknown role." });
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const { items, total } = await User.list({ role, search: req.query.search, page, limit });
    res.json({ items: items.map(User.publicUser), total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    fail(res, err, "listUsers");
  }
};

// PATCH /api/auth/users/:id  { name?, role?, isActive?, password? }
// "password" is an admin reset: it also signs that person out everywhere.
export const updateUser = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ message: "Invalid user id." });

    const { name, role, isActive, password } = req.body;
    if (name !== undefined && (clean(name).length < 2 || clean(name).length > 100)) return res.status(400).json({ message: "Enter a name." });
    if (role !== undefined && !User.ROLES.includes(role)) return res.status(400).json({ message: `Role must be one of: ${User.ROLES.join(", ")}.` });
    if (isActive !== undefined && typeof isActive !== "boolean") return res.status(400).json({ message: "isActive must be true or false." });
    if (password !== undefined) {
      const pw = passwordProblem(password);
      if (pw) return res.status(400).json({ message: pw });
    }
    // Stops an admin locking themselves (and possibly everyone) out.
    if (id === req.user.id && ((role !== undefined && role !== "admin") || isActive === false)) {
      return res.status(400).json({ message: "You cannot remove your own admin access or deactivate yourself." });
    }

    const user = await User.update(id, {
      name: name === undefined ? undefined : clean(name),
      role,
      isActive,
      passwordHash: password === undefined ? undefined : await bcrypt.hash(password, COST),
    });
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(User.publicUser(user));
  } catch (err) {
    fail(res, err, "updateUser");
  }
};