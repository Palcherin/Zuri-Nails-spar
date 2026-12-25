import pool from "../config/db.js";

export const ROLES = ["admin", "staff", "customer"];
export const MAX_FAILED = 5;       // wrong passwords in a row before sign-in is paused
export const LOCK_MINUTES = 15;

const SAFE = "id, name, email, role, is_active, last_login_at, password_changed_at, created_at, updated_at";
const WITH_AUTH = `${SAFE}, password_hash, failed_attempts, locked_until`;

const toUser = (r) =>
  r && {
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    isActive: r.is_active,
    lastLoginAt: r.last_login_at,
    passwordChangedAt: r.password_changed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    // only present when loaded with the auth columns
    ...(r.password_hash !== undefined && {
      passwordHash: r.password_hash,
      failedAttempts: r.failed_attempts,
      lockedUntil: r.locked_until,
    }),
  };

/** What may be sent to the browser. */
export const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, role: u.role, isActive: u.isActive, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt };

export const findById = async (id) => {
  const { rows } = await pool.query(`SELECT ${SAFE} FROM users WHERE id = $1`, [id]);
  return toUser(rows[0]);
};

export const findAuthById = async (id) => {
  const { rows } = await pool.query(`SELECT ${WITH_AUTH} FROM users WHERE id = $1`, [id]);
  return toUser(rows[0]);
};

export const findByEmail = async (email) => {
  const { rows } = await pool.query(`SELECT ${WITH_AUTH} FROM users WHERE email = $1`, [email]);
  return toUser(rows[0]);
};

/** Throws a Postgres 23505 error if the email is already taken. */
export const create = async ({ name, email, passwordHash, role = "customer" }) => {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING ${SAFE}`,
    [name, email, passwordHash, role]
  );
  return toUser(rows[0]);
};

export const list = async ({ role, search, page, limit }) => {
  const where = [];
  const params = [];
  if (role) { params.push(role); where.push(`role = $${params.length}`); }
  if (search) { params.push(`%${search}%`); where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`); }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = await pool.query(`SELECT COUNT(*)::int AS n FROM users ${clause}`, params);
  const rows = await pool.query(
    `SELECT ${SAFE} FROM users ${clause} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(toUser), total: total.rows[0].n };
};

/** Admin edit. Any field left undefined stays as it is. A new passwordHash also signs everyone out. */
export const update = async (id, { name, role, isActive, passwordHash }) => {
  const { rows } = await pool.query(
    `UPDATE users
        SET name                = COALESCE($2, name),
            role                = COALESCE($3, role),
            is_active           = COALESCE($4, is_active),
            password_hash       = COALESCE($5, password_hash),
            password_changed_at = CASE WHEN $5::text IS NULL THEN password_changed_at ELSE now() END,
            failed_attempts     = CASE WHEN $5::text IS NULL AND $4::boolean IS NOT TRUE THEN failed_attempts ELSE 0 END,
            locked_until        = CASE WHEN $5::text IS NULL AND $4::boolean IS NOT TRUE THEN locked_until ELSE NULL END,
            updated_at          = now()
      WHERE id = $1
      RETURNING ${SAFE}`,
    [id, name ?? null, role ?? null, isActive ?? null, passwordHash ?? null]
  );
  return toUser(rows[0]);
};

export const setPassword = async (id, passwordHash) => {
  await pool.query(
    `UPDATE users SET password_hash = $2, password_changed_at = now(), failed_attempts = 0, locked_until = NULL, updated_at = now()
      WHERE id = $1`,
    [id, passwordHash]
  );
};

export const recordSuccess = async (id) => {
  await pool.query("UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1", [id]);
};

/** Counts a wrong password. After MAX_FAILED in a row, sign-in is paused for LOCK_MINUTES. */
export const recordFailure = async (id) => {
  await pool.query(
    `UPDATE users
        SET failed_attempts = CASE WHEN failed_attempts + 1 >= $2 THEN 0 ELSE failed_attempts + 1 END,
            locked_until    = CASE WHEN failed_attempts + 1 >= $2 THEN now() + ($3 || ' minutes')::interval ELSE locked_until END
      WHERE id = $1`,
    [id, MAX_FAILED, String(LOCK_MINUTES)]
  );
};