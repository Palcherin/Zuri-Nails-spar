import pool from "../config/db.js";
import { httpError } from "./Giftcards.js";

export const FIELDS = [
  ["nails", "Nails"],
  ["lashes", "Lashes"],
  ["makeup", "Makeup"],
  ["brows", "Brows"],
];

// Aliased so the JSON matches the TEAM objects in TeamPage.jsx exactly (id = slug, from = starting_price).
const PUBLIC_COLS = `slug AS id, name, role, fields, image, years, bio, specialties, languages, days,
                     starting_price AS "from"`;
const ADMIN_COLS = `${PUBLIC_COLS}, is_active AS "isActive", sort_order AS "sortOrder", created_at, updated_at`;

export const Artist = {
  /** Active artists, optionally filtered by field (the chips on the Team page). */
  async listPublic({ field } = {}) {
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_COLS} FROM artists
        WHERE is_active AND ($1::text IS NULL OR $1 = ANY(fields))
        ORDER BY sort_order, name`,
      [field || null]
    );
    return rows;
  },

  async findBySlug(slug, { includeInactive = false } = {}) {
    const { rows } = await pool.query(
      `SELECT ${includeInactive ? ADMIN_COLS : PUBLIC_COLS} FROM artists
        WHERE slug = $1 AND ($2 OR is_active)`,
      [slug, includeInactive]
    );
    return rows[0] || null;
  },

  async listAll() {
    const { rows } = await pool.query(`SELECT ${ADMIN_COLS} FROM artists ORDER BY sort_order, name`);
    return rows;
  },

  async create(a) {
    try {
      const { rows } = await pool.query(
        `INSERT INTO artists
           (slug, name, role, fields, image, years, bio, specialties, languages, days, starting_price, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING ${ADMIN_COLS}`,
        [a.slug, a.name, a.role, a.fields, a.image, a.years, a.bio, a.specialties, a.languages,
         a.days, a.from, a.sortOrder]
      );
      return rows[0];
    } catch (err) {
      if (err.code === "23505") throw httpError(409, "An artist with this id already exists");
      throw err;
    }
  },

  /** Partial update: only fields that are not undefined change. */
  async update(slug, a) {
    const { rows } = await pool.query(
      `UPDATE artists SET
          name           = COALESCE($2, name),
          role           = COALESCE($3, role),
          fields         = COALESCE($4, fields),
          image          = COALESCE($5, image),
          years          = COALESCE($6, years),
          bio            = COALESCE($7, bio),
          specialties    = COALESCE($8, specialties),
          languages      = COALESCE($9, languages),
          days           = COALESCE($10, days),
          starting_price = COALESCE($11, starting_price),
          is_active      = COALESCE($12, is_active),
          sort_order     = COALESCE($13, sort_order),
          updated_at     = NOW()
        WHERE slug = $1
        RETURNING ${ADMIN_COLS}`,
      [slug, a.name ?? null, a.role ?? null, a.fields ?? null, a.image ?? null, a.years ?? null,
       a.bio ?? null, a.specialties ?? null, a.languages ?? null, a.days ?? null, a.from ?? null,
       a.isActive ?? null, a.sortOrder ?? null]
    );
    return rows[0] || null;
  },

  /** Soft delete: hides the artist from the site but keeps history for existing bookings. */
  async deactivate(slug) {
    const { rowCount } = await pool.query(
      "UPDATE artists SET is_active = FALSE, updated_at = NOW() WHERE slug = $1",
      [slug]
    );
    return rowCount > 0;
  },
};