import pool from "../../config/db.js";

/* Database work for the inspo photos (table inspo_photos, see inspo.sql).
   Save as server/models/adminInspoModel.js. */

export const STATUSES = ["Published", "Draft"];

export const httpError = (status, message) => Object.assign(new Error(message), { status });

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

const toPhoto = (r) =>
  r && {
    id: r.id,
    title: r.title,
    description: r.description,
    alt: r.alt,
    image: r.image,
    tags: r.tags,
    serviceId: r.service_id,
    artistId: r.artist_id,
    featured: r.featured,
    status: r.status,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };

/** Admin: everything, in the saved order. Public: only published photos, featured first. */
export async function list({ publishedOnly = false } = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM inspo_photos
      WHERE ($1::boolean IS NOT TRUE OR status = 'Published')
      ORDER BY ${publishedOnly ? "featured DESC, " : ""}sort_order, id`,
    [publishedOnly]
  );
  return rows.map(toPhoto);
}

export async function get(id) {
  const { rows } = await pool.query("SELECT * FROM inspo_photos WHERE id = $1", [id]);
  return toPhoto(rows[0]) || null;
}

/** Adds photos at the top of the list. The first item given ends up first. */
export function createMany(items, userId = null) {
  return tx(async (c) => {
    const made = [];
    for (const it of [...items].reverse()) {
      const { rows } = await c.query(
        `INSERT INTO inspo_photos (title, description, alt, image, tags, service_id, artist_id, featured, status, sort_order, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, (SELECT COALESCE(MIN(sort_order), 0) - 1 FROM inspo_photos), $10)
         RETURNING *`,
        [it.title, it.description || "", it.alt || "", it.image || "", it.tags || [], it.serviceId || "", it.artistId || "", Boolean(it.featured), it.status || "Draft", userId]
      );
      made.push(toPhoto(rows[0]));
    }
    return made.reverse();
  });
}

/** Only the fields you send are changed ("" is a real value, for clearing a description). */
export async function update(id, f) {
  const { rows } = await pool.query(
    `UPDATE inspo_photos SET
        title       = COALESCE($2, title),
        description = COALESCE($3, description),
        alt         = COALESCE($4, alt),
        tags        = COALESCE($5::text[], tags),
        service_id  = COALESCE($6, service_id),
        artist_id   = COALESCE($7, artist_id),
        featured    = COALESCE($8, featured),
        status      = COALESCE($9, status),
        updated_at  = NOW()
      WHERE id = $1
      RETURNING *`,
    [id, f.title ?? null, f.description ?? null, f.alt ?? null, f.tags ?? null, f.serviceId ?? null, f.artistId ?? null, f.featured ?? null, f.status ?? null]
  );
  return toPhoto(rows[0]) || null;
}

/** Swaps the file. Returns the updated photo and the old file link so the old file can be deleted. */
export function setImage(id, image) {
  return tx(async (c) => {
    const { rows: cur } = await c.query("SELECT image FROM inspo_photos WHERE id = $1 FOR UPDATE", [id]);
    if (!cur[0]) throw httpError(404, "Photo not found.");
    const { rows } = await c.query("UPDATE inspo_photos SET image = $2, updated_at = NOW() WHERE id = $1 RETURNING *", [id, image]);
    return { photo: toPhoto(rows[0]), oldImage: cur[0].image };
  });
}

/** Returns the file links of the deleted photos, so their files can be removed too. */
export async function remove(ids) {
  const { rows } = await pool.query("DELETE FROM inspo_photos WHERE id = ANY($1::int[]) RETURNING image", [ids]);
  return rows.map((r) => r.image).filter(Boolean);
}

/** action: publish, draft, feature, unfeature or tag (with tag). Returns how many photos changed. */
export async function bulk(action, ids, tag = "") {
  const sql = {
    publish: "UPDATE inspo_photos SET status = 'Published', updated_at = NOW() WHERE id = ANY($1::int[])",
    draft: "UPDATE inspo_photos SET status = 'Draft', updated_at = NOW() WHERE id = ANY($1::int[])",
    feature: "UPDATE inspo_photos SET featured = TRUE, updated_at = NOW() WHERE id = ANY($1::int[])",
    unfeature: "UPDATE inspo_photos SET featured = FALSE, updated_at = NOW() WHERE id = ANY($1::int[])",
  }[action];
  if (sql) return (await pool.query(sql, [ids])).rowCount;
  if (action === "tag") {
    const { rowCount } = await pool.query(
      `UPDATE inspo_photos SET tags = array_append(tags, $2), updated_at = NOW()
        WHERE id = ANY($1::int[]) AND NOT EXISTS (SELECT 1 FROM unnest(tags) t WHERE LOWER(t) = LOWER($2))`,
      [ids, tag]
    );
    return rowCount;
  }
  throw httpError(400, "Unknown action.");
}

/** Manual order: two photos trade places. The whole list is renumbered, so equal positions cannot cause trouble. */
export function swap(a, b) {
  return tx(async (c) => {
    const { rows } = await c.query("SELECT id FROM inspo_photos ORDER BY sort_order, id FOR UPDATE");
    const ids = rows.map((r) => r.id);
    const i = ids.indexOf(a);
    const j = ids.indexOf(b);
    if (i === -1 || j === -1) throw httpError(404, "Photo not found.");
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await c.query(
      `UPDATE inspo_photos p SET sort_order = t.ord
         FROM unnest($1::int[]) WITH ORDINALITY AS t(id, ord)
        WHERE p.id = t.id`,
      [ids]
    );
  });
}