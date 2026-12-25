import pool from '../db/db.js'

/* Live salon menu. The public site, booking catalogue and admin Services page all read
   the `services` table (slug, name, category, duration_minutes, price, note, active, sort_order).
   Categories and add-ons live in service_categories and service_addons, created on first use. */

export const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const DEFAULTS = {
  nails: { icon: '💅', desc: 'Manicures, pedicures and extensions' },
  lashes: { icon: '✨', desc: 'Classic, hybrid and lash lifts' },
  makeup: { icon: '💄', desc: 'Soft glam and bridal makeup' },
  brows: { icon: '🪞', desc: 'Shape, tint and brow care' },
}

const moneyLabel = (n) => `KES ${Number(n || 0).toLocaleString('en-KE')}`

let schemaReady = null

export async function ensureSchema() {
  if (schemaReady) return schemaReady
  schemaReady = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_categories (
        slug TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '💅',
        description TEXT NOT NULL DEFAULT '',
        visible BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INT NOT NULL DEFAULT 0
      )`)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_addons (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        duration_minutes INT NOT NULL DEFAULT 0,
        price NUMERIC NOT NULL DEFAULT 0,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        applies_to TEXT[] NOT NULL DEFAULT '{}'
      )`)
    await pool.query(`ALTER TABLE services ADD COLUMN IF NOT EXISTS deposit NUMERIC NOT NULL DEFAULT 0`)
    await pool.query(`ALTER TABLE services ADD COLUMN IF NOT EXISTS price_from BOOLEAN NOT NULL DEFAULT FALSE`)
    await pool.query(`ALTER TABLE services ADD COLUMN IF NOT EXISTS online BOOLEAN NOT NULL DEFAULT TRUE`)

    const existing = await pool.query(`SELECT COUNT(*)::int AS n FROM service_categories`)
    if (existing.rows[0].n === 0) {
      const cats = await pool.query(`
        SELECT TRIM(category) AS title, MIN(sort_order) AS first_seen
          FROM services
         WHERE COALESCE(TRIM(category), '') <> ''
         GROUP BY TRIM(category)
         ORDER BY MIN(sort_order), TRIM(category)`)
      let order = 0
      for (const row of cats.rows) {
        const slug = slugify(row.title) || `category-${order + 1}`
        const meta = DEFAULTS[slug] || { icon: '💅', desc: '' }
        await pool.query(
          `INSERT INTO service_categories (slug, title, icon, description, visible, sort_order)
           VALUES ($1, $2, $3, $4, TRUE, $5)
           ON CONFLICT (slug) DO NOTHING`,
          [slug, row.title, meta.icon, meta.desc, order]
        )
        order += 1
      }
    }
  })().catch((err) => {
    schemaReady = null
    throw err
  })
  return schemaReady
}

const categorySlugSql = `LOWER(REGEXP_REPLACE(TRIM(s.category), '[^a-zA-Z0-9]+', '-', 'g'))`

const SERVICE_SELECT = `
  SELECT s.id AS "dbId", s.slug, s.name, s.category, s.note,
         s.duration_minutes, s.price::float8 AS price, s.active, s.sort_order,
         COALESCE(s.deposit, 0)::float8 AS deposit,
         COALESCE(s.price_from, FALSE) AS "priceFrom",
         COALESCE(s.online, TRUE) AS online,
         ${categorySlugSql} AS cat,
         COALESCE((
           SELECT COUNT(*)::int FROM booking_services bs WHERE bs.service_id = s.id
         ), 0) AS "bookedCount"
    FROM services s`

export function mapPublicService(row) {
  return {
    id: row.slug,
    slug: row.slug,
    dbId: Number(row.dbId),
    name: row.name,
    note: row.note || '',
    description: row.note || '',
    category: row.category,
    cat: row.cat,
    duration_minutes: row.duration_minutes,
    min: row.duration_minutes,
    price: Number(row.price) || 0,
    priceLabel: moneyLabel(row.price),
    active: row.active,
    online: row.online,
    sort_order: row.sort_order,
  }
}

export function mapAdminService(row) {
  return {
    id: row.slug,
    dbId: Number(row.dbId),
    slug: row.slug,
    categoryId: row.cat,
    name: row.name,
    desc: row.note || '',
    mins: row.duration_minutes,
    price: Number(row.price) || 0,
    priceFrom: Boolean(row.priceFrom),
    deposit: Number(row.deposit) || 0,
    online: Boolean(row.online),
    active: Boolean(row.active),
    bookedCount: Number(row.bookedCount) || 0,
  }
}

export function mapCategory(row) {
  return {
    id: row.slug,
    slug: row.slug,
    icon: row.icon || '💅',
    title: row.title,
    desc: row.description || '',
    visible: Boolean(row.visible),
    sort_order: row.sort_order,
  }
}

export function mapAddon(row) {
  return {
    id: row.id,
    name: row.name,
    mins: row.duration_minutes,
    price: Number(row.price) || 0,
    active: Boolean(row.active),
    appliesTo: row.applies_to || [],
  }
}

async function categoryBySlug(slug) {
  const { rows } = await pool.query(`SELECT * FROM service_categories WHERE slug = $1`, [slug])
  return rows[0] || null
}

async function uniqueSlug(base, ignoreSlug = null) {
  const root = slugify(base) || 'service'
  let slug = root
  let n = 2
  while (true) {
    const { rows } = await pool.query(
      `SELECT 1 FROM services WHERE slug = $1 AND ($2::text IS NULL OR slug <> $2) LIMIT 1`,
      [slug, ignoreSlug]
    )
    if (!rows.length) return slug
    slug = `${root}-${n}`
    n += 1
  }
}

async function syncBookingService(row) {
  if (!row?.slug) return
  try {
    await pool.query(
      `INSERT INTO bk_services (id, name, mins, price)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, mins = EXCLUDED.mins, price = EXCLUDED.price`,
      [row.slug, row.name, row.duration_minutes, row.price]
    )
  } catch {
    // bk_services is the admin booking manager's own list; skip if that table is missing.
  }
}

async function removeBookingService(slug) {
  try {
    await pool.query(`DELETE FROM bk_services WHERE id = $1`, [slug])
  } catch {
    /* optional table */
  }
}

/* Booking helpers: shape matches BookingFlow { id, cat, name, min, price }. */
export async function findAll() {
  await ensureSchema()
  const { rows } = await pool.query(`${SERVICE_SELECT}
    WHERE s.active AND COALESCE(s.online, TRUE)
    ORDER BY s.sort_order, s.id`)
  return rows.map((row) => ({
    id: row.slug,
    cat: row.cat,
    name: row.name,
    description: row.note || '',
    min: row.duration_minutes,
    price: Number(row.price) || 0,
  }))
}

export async function findByIds(ids) {
  await ensureSchema()
  if (!ids?.length) return []
  const { rows } = await pool.query(
    `${SERVICE_SELECT} WHERE s.slug = ANY($1::text[]) AND s.active`,
    [ids]
  )
  return rows.map((row) => ({
    id: row.slug,
    cat: row.cat,
    name: row.name,
    description: row.note || '',
    min: row.duration_minutes,
    price: Number(row.price) || 0,
  }))
}

export async function listServices({ category, includeInactive = false } = {}) {
  await ensureSchema()
  const params = []
  const where = []
  if (!includeInactive) where.push('s.active')
  if (category) {
    params.push(slugify(category))
    where.push(`${categorySlugSql} = $${params.length}`)
  }
  const { rows } = await pool.query(
    `${SERVICE_SELECT}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY s.sort_order, s.id`,
    params
  )
  return rows.map(mapPublicService)
}

export async function getService(id) {
  await ensureSchema()
  const { rows } = await pool.query(
    `${SERVICE_SELECT} WHERE s.slug = $1 OR s.id::text = $1 LIMIT 1`,
    [String(id)]
  )
  return rows[0] ? mapPublicService(rows[0]) : null
}

export async function listCategories({ includeHidden = false } = {}) {
  await ensureSchema()
  const { rows } = await pool.query(
    `SELECT * FROM service_categories
      ${includeHidden ? '' : 'WHERE visible'}
      ORDER BY sort_order, title`
  )
  return rows.map(mapCategory)
}

export async function listMenu({ includeHidden = false, includeInactive = false } = {}) {
  await ensureSchema()
  const categories = await listCategories({ includeHidden })
  const services = await listServices({ includeInactive })
  return categories.map((cat) => {
    const items = services.filter((s) => s.cat === cat.slug)
    const prices = items.map((s) => s.price)
    return {
      ...cat,
      services: items,
      fromPrice: prices.length ? Math.min(...prices) : 0,
    }
  }).filter((cat) => includeHidden || cat.services.length || cat.visible)
}

export async function getMenuCategory(slug) {
  const menu = await listMenu({ includeHidden: true, includeInactive: false })
  return menu.find((c) => c.slug === slugify(slug)) || null
}

export async function listAddons({ includeInactive = false } = {}) {
  await ensureSchema()
  const { rows } = await pool.query(
    `SELECT * FROM service_addons
      ${includeInactive ? '' : 'WHERE active'}
      ORDER BY name`
  )
  return rows.map(mapAddon)
}

export async function getAdminBundle() {
  await ensureSchema()
  const [categories, serviceRows, addons] = await Promise.all([
    listCategories({ includeHidden: true }),
    pool.query(`${SERVICE_SELECT} ORDER BY s.sort_order, s.id`),
    listAddons({ includeInactive: true }),
  ])
  for (const row of serviceRows.rows) await syncBookingService(row)
  return {
    categories,
    services: serviceRows.rows.map(mapAdminService),
    addons,
  }
}

function readServiceBody(body = {}, { partial = false } = {}) {
  const name = body.name != null ? String(body.name).trim() : undefined
  const category = body.category ?? body.categoryId ?? body.cat
  const note = body.note ?? body.desc ?? body.description
  const mins = body.duration_minutes ?? body.duration_min ?? body.mins ?? body.min
  const price = body.price_amount ?? body.price
  const out = {}
  if (name !== undefined) out.name = name
  if (category !== undefined) out.category = String(category).trim()
  if (note !== undefined) out.note = String(note)
  if (mins !== undefined) out.duration_minutes = Number(mins)
  if (price !== undefined) out.price = Number(price)
  if (body.active !== undefined) out.active = Boolean(body.active)
  if (body.online !== undefined) out.online = Boolean(body.online)
  if (body.priceFrom !== undefined || body.price_from !== undefined) out.price_from = Boolean(body.priceFrom ?? body.price_from)
  if (body.deposit !== undefined) out.deposit = Number(body.deposit) || 0
  if (body.sort_order !== undefined) out.sort_order = Number(body.sort_order) || 0
  if (body.slug) out.slug = slugify(body.slug)

  if (!partial) {
    if (!out.name) return { error: 'Enter the service name.' }
    if (!out.category) return { error: 'Choose a category.' }
    if (!(out.duration_minutes > 0)) return { error: 'Duration must be more than 0 minutes.' }
    if (!(out.price >= 0)) return { error: 'Enter a price.' }
  }
  if (out.name !== undefined && !out.name) return { error: 'Enter the service name.' }
  if (out.duration_minutes !== undefined && !(out.duration_minutes > 0)) return { error: 'Duration must be more than 0 minutes.' }
  if (out.price !== undefined && !(out.price >= 0)) return { error: 'Enter a price.' }
  return { data: out }
}

async function resolveCategoryTitle(category) {
  const slug = slugify(category)
  const bySlug = await categoryBySlug(slug)
  if (bySlug) return bySlug
  const { rows } = await pool.query(
    `SELECT * FROM service_categories WHERE LOWER(title) = LOWER($1) LIMIT 1`,
    [category]
  )
  if (rows[0]) return rows[0]
  const title = String(category).trim()
  const meta = DEFAULTS[slug] || { icon: '💅', desc: '' }
  const { rows: max } = await pool.query(`SELECT COALESCE(MAX(sort_order), -1)::int AS n FROM service_categories`)
  const inserted = await pool.query(
    `INSERT INTO service_categories (slug, title, icon, description, visible, sort_order)
     VALUES ($1, $2, $3, $4, TRUE, $5)
     RETURNING *`,
    [slug || slugify(title), title, meta.icon, meta.desc, max[0].n + 1]
  )
  return inserted.rows[0]
}

export async function createService(body) {
  await ensureSchema()
  const parsed = readServiceBody(body)
  if (parsed.error) return parsed
  const cat = await resolveCategoryTitle(parsed.data.category)
  const slug = await uniqueSlug(parsed.data.slug || parsed.data.name)
  const { rows: max } = await pool.query(`SELECT COALESCE(MAX(sort_order), 0)::int AS n FROM services`)
  const { rows } = await pool.query(
    `INSERT INTO services (slug, name, category, duration_minutes, price, active, note, sort_order, deposit, price_from, online)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      slug,
      parsed.data.name,
      cat.title,
      parsed.data.duration_minutes,
      parsed.data.price,
      parsed.data.active !== false,
      parsed.data.note || '',
      parsed.data.sort_order ?? max[0].n + 1,
      parsed.data.deposit || 0,
      Boolean(parsed.data.price_from),
      parsed.data.online !== false,
    ]
  )
  const created = await pool.query(`${SERVICE_SELECT} WHERE s.id = $1`, [rows[0].id])
  await syncBookingService(created.rows[0] && { ...created.rows[0], slug, name: parsed.data.name, duration_minutes: parsed.data.duration_minutes, price: parsed.data.price })
  return { service: mapAdminService(created.rows[0]) }
}

export async function updateService(id, body) {
  await ensureSchema()
  const current = await pool.query(`${SERVICE_SELECT} WHERE s.slug = $1 OR s.id::text = $1 LIMIT 1`, [String(id)])
  if (!current.rows[0]) return { notFound: true }
  const parsed = readServiceBody(body, { partial: true })
  if (parsed.error) return parsed
  const next = { ...parsed.data }
  if (next.category) {
    const cat = await resolveCategoryTitle(next.category)
    next.category = cat.title
  }
  const fields = []
  const values = []
  for (const [col, val] of Object.entries(next)) {
    if (col === 'slug') continue
    values.push(val)
    fields.push(`${col} = $${values.length}`)
  }
  if (!fields.length) return { service: mapAdminService(current.rows[0]) }
  values.push(current.rows[0].dbId)
  await pool.query(`UPDATE services SET ${fields.join(', ')} WHERE id = $${values.length}`, values)
  const updated = await pool.query(`${SERVICE_SELECT} WHERE s.id = $1`, [current.rows[0].dbId])
  await syncBookingService(updated.rows[0])
  return { service: mapAdminService(updated.rows[0]) }
}

export async function reorderServices(ids) {
  await ensureSchema()
  if (!Array.isArray(ids) || !ids.length) return { error: 'Send the service ids in the new order.' }
  for (let i = 0; i < ids.length; i += 1) {
    await pool.query(
      `UPDATE services SET sort_order = $1 WHERE slug = $2 OR id::text = $2`,
      [i, String(ids[i])]
    )
  }
  return { services: (await getAdminBundle()).services }
}

export async function deleteService(id) {
  await ensureSchema()
  const current = await pool.query(`${SERVICE_SELECT} WHERE s.slug = $1 OR s.id::text = $1 LIMIT 1`, [String(id)])
  if (!current.rows[0]) return { notFound: true }
  if (current.rows[0].bookedCount > 0) {
    return { error: `${current.rows[0].name} has been booked. Turn Active off instead of deleting it.` }
  }
  await pool.query(`DELETE FROM services WHERE id = $1`, [current.rows[0].dbId])
  await removeBookingService(current.rows[0].slug)
  return { ok: true }
}

export async function createCategory(body = {}) {
  await ensureSchema()
  const title = String(body.title || '').trim()
  const slug = slugify(body.slug || title)
  if (!title) return { error: 'Enter a title.' }
  if (!slug) return { error: 'Enter a web address (slug) using letters and numbers.' }
  if (await categoryBySlug(slug)) return { error: `Another category already uses “${slug}”.` }
  const { rows: max } = await pool.query(`SELECT COALESCE(MAX(sort_order), -1)::int AS n FROM service_categories`)
  const { rows } = await pool.query(
    `INSERT INTO service_categories (slug, title, icon, description, visible, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [slug, title, body.icon || '💅', String(body.desc || body.description || ''), body.visible !== false, max[0].n + 1]
  )
  return { category: mapCategory(rows[0]) }
}

export async function updateCategory(id, body = {}) {
  await ensureSchema()
  const current = await categoryBySlug(slugify(id))
  if (!current) return { notFound: true }
  const title = body.title != null ? String(body.title).trim() : current.title
  const slug = body.slug != null ? slugify(body.slug) : current.slug
  if (!title) return { error: 'Enter a title.' }
  if (!slug) return { error: 'Enter a web address (slug) using letters and numbers.' }
  if (slug !== current.slug && (await categoryBySlug(slug))) {
    return { error: `Another category already uses “${slug}”.` }
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (slug !== current.slug) {
      await client.query(`UPDATE service_categories SET slug = $1 WHERE slug = $2`, [slug, current.slug])
      await client.query(
        `UPDATE service_addons SET applies_to = array_replace(applies_to, $1, $2)`,
        [current.slug, slug]
      )
    }
    await client.query(
      `UPDATE service_categories
          SET title = $1, icon = $2, description = $3, visible = $4
        WHERE slug = $5`,
      [
        title,
        body.icon != null ? body.icon : current.icon,
        body.desc != null || body.description != null ? String(body.desc ?? body.description) : current.description,
        body.visible != null ? Boolean(body.visible) : current.visible,
        slug,
      ]
    )
    if (title !== current.title) {
      await client.query(`UPDATE services SET category = $1 WHERE LOWER(TRIM(category)) = LOWER($2)`, [title, current.title])
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  return { category: mapCategory(await categoryBySlug(slug)) }
}

export async function reorderCategories(ids) {
  await ensureSchema()
  if (!Array.isArray(ids) || !ids.length) return { error: 'Send the category ids in the new order.' }
  for (let i = 0; i < ids.length; i += 1) {
    await pool.query(`UPDATE service_categories SET sort_order = $1 WHERE slug = $2`, [i, slugify(ids[i])])
  }
  return { categories: await listCategories({ includeHidden: true }) }
}

export async function deleteCategory(id, moveTo) {
  await ensureSchema()
  const current = await categoryBySlug(slugify(id))
  if (!current) return { notFound: true }
  const used = await pool.query(
    `SELECT COUNT(*)::int AS n FROM services WHERE LOWER(TRIM(category)) = LOWER($1)`,
    [current.title]
  )
  if (used.rows[0].n > 0) {
    if (!moveTo) return { error: 'Move these services to another category first.' }
    const target = await categoryBySlug(slugify(moveTo))
    if (!target) return { error: 'Choose a category to move these services into.' }
    await pool.query(`UPDATE services SET category = $1 WHERE LOWER(TRIM(category)) = LOWER($2)`, [target.title, current.title])
  }
  await pool.query(
    `UPDATE service_addons SET applies_to = array_remove(applies_to, $1)`,
    [current.slug]
  )
  await pool.query(`DELETE FROM service_categories WHERE slug = $1`, [current.slug])
  return { ok: true }
}

function newAddonId() {
  return `addon-${Date.now().toString(36)}`
}

export async function createAddon(body = {}) {
  await ensureSchema()
  const name = String(body.name || '').trim()
  if (!name) return { error: 'Enter a name.' }
  const id = String(body.id || newAddonId())
  const { rows } = await pool.query(
    `INSERT INTO service_addons (id, name, duration_minutes, price, active, applies_to)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [id, name, Number(body.mins ?? body.duration_minutes) || 0, Number(body.price) || 0, body.active !== false, body.appliesTo || []]
  )
  return { addon: mapAddon(rows[0]) }
}

export async function updateAddon(id, body = {}) {
  await ensureSchema()
  const current = await pool.query(`SELECT * FROM service_addons WHERE id = $1`, [id])
  if (!current.rows[0]) return { notFound: true }
  const row = current.rows[0]
  const { rows } = await pool.query(
    `UPDATE service_addons
        SET name = $1, duration_minutes = $2, price = $3, active = $4, applies_to = $5
      WHERE id = $6
      RETURNING *`,
    [
      body.name != null ? String(body.name).trim() : row.name,
      body.mins != null || body.duration_minutes != null ? Number(body.mins ?? body.duration_minutes) || 0 : row.duration_minutes,
      body.price != null ? Number(body.price) || 0 : row.price,
      body.active != null ? Boolean(body.active) : row.active,
      body.appliesTo != null ? body.appliesTo : row.applies_to,
      id,
    ]
  )
  if (!rows[0].name) return { error: 'Enter a name.' }
  return { addon: mapAddon(rows[0]) }
}

export async function deleteAddon(id) {
  await ensureSchema()
  const { rowCount } = await pool.query(`DELETE FROM service_addons WHERE id = $1`, [id])
  return rowCount ? { ok: true } : { notFound: true }
}

export default { findAll, findByIds, listServices, getService }
