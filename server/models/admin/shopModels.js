import pool from "../../config/db.js";

/* Everything the shop needs from PostgreSQL. Tables are created by shop.sql.
   Save as server/models/shopModel.js. Functions throw httpError(status, message) for problems the
   admin can fix (not found, out of stock, duplicate SKU); the controller turns those into replies. */

export const PRODUCT_STATUSES = ["Active", "Draft", "Archived"];
export const ORDER_STATUSES = ["Pending", "Packed", "Shipped", "Delivered", "Cancelled"];
export const DELIVERY_TYPES = ["Delivery", "Collect in salon"];
export const STOCK_MODES = ["add", "remove", "set"];
export const STOCK_REASONS = ["Received delivery", "Sold in salon", "Damaged or expired", "Stock count correction", "Returned by customer"];

export const httpError = (status, message) => Object.assign(new Error(message), { status });

/** Runs fn(client) in one transaction, so a half-finished change is never saved. */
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

const n = (v) => (v == null ? 0 : Number(v)); // NUMERIC columns arrive as text

/* =====================================================================
   CATEGORIES
   ===================================================================== */
const toCategory = (r) =>
  r && {
    id: r.id,
    name: r.name,
    icon: r.icon,
    attrs: r.attrs,
    visible: r.visible,
    sortOrder: r.sort_order,
    ...(r.product_count !== undefined && { productCount: r.product_count }),
  };

export async function listCategories({ visibleOnly = false } = {}) {
  const { rows } = await pool.query(
    `SELECT c.*,
            (SELECT COUNT(*)::int FROM shop_products p
              WHERE p.category_id = c.id AND ($1::boolean IS NOT TRUE OR p.status = 'Active')) AS product_count
       FROM shop_categories c
      WHERE ($1::boolean IS NOT TRUE OR c.visible)
      ORDER BY c.sort_order, c.id`,
    [visibleOnly]
  );
  return rows.map(toCategory);
}

export async function createCategory({ name, icon, attrs, visible }) {
  const { rows } = await pool.query(
    `INSERT INTO shop_categories (name, icon, attrs, visible, sort_order)
     VALUES ($1, $2, $3, $4, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM shop_categories))
     RETURNING *`,
    [name, icon, attrs, visible]
  );
  return toCategory(rows[0]);
}

export async function updateCategory(id, { name, icon, attrs, visible }) {
  const { rows } = await pool.query(
    `UPDATE shop_categories
        SET name = COALESCE($2, name), icon = COALESCE($3, icon), attrs = COALESCE($4::text[], attrs),
            visible = COALESCE($5, visible), updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
    [id, name ?? null, icon ?? null, attrs ?? null, visible ?? null]
  );
  return toCategory(rows[0]) || null;
}

/** direction: -1 moves it up the list, 1 moves it down. */
export function moveCategory(id, direction) {
  return tx(async (c) => {
    const { rows } = await c.query("SELECT id FROM shop_categories ORDER BY sort_order, id FOR UPDATE");
    const ids = rows.map((r) => r.id);
    const from = ids.indexOf(id);
    if (from === -1) throw httpError(404, "Category not found.");
    const to = from + (direction < 0 ? -1 : 1);
    if (to >= 0 && to < ids.length) {
      [ids[from], ids[to]] = [ids[to], ids[from]];
      await c.query(
        `UPDATE shop_categories c SET sort_order = t.ord
           FROM unnest($1::int[]) WITH ORDINALITY AS t(id, ord)
          WHERE c.id = t.id`,
        [ids]
      );
    }
  }).then(() => listCategories());
}

/** Products in the category move to `moveTo` first, so none are left without a category. */
export function deleteCategory(id, moveTo = null) {
  return tx(async (c) => {
    const { rows: found } = await c.query("SELECT id FROM shop_categories WHERE id = $1 FOR UPDATE", [id]);
    if (!found[0]) throw httpError(404, "Category not found.");
    const { rows: count } = await c.query("SELECT COUNT(*)::int AS n FROM shop_products WHERE category_id = $1", [id]);
    if (count[0].n > 0) {
      if (!moveTo || moveTo === id) throw httpError(400, `${count[0].n} products are in this category. Choose another category to move them to.`);
      const { rows: target } = await c.query("SELECT id FROM shop_categories WHERE id = $1", [moveTo]);
      if (!target[0]) throw httpError(400, "The category to move the products to does not exist.");
      await c.query("UPDATE shop_products SET category_id = $2, updated_at = NOW() WHERE category_id = $1", [id, moveTo]);
    }
    await c.query("DELETE FROM shop_categories WHERE id = $1", [id]);
  });
}

/* =====================================================================
   PRODUCTS
   ===================================================================== */
const PRODUCT_FROM = `
  FROM shop_products p
  JOIN shop_categories c ON c.id = p.category_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS n, COALESCE(SUM(sv.stock), 0)::int AS stock
      FROM shop_variants sv WHERE sv.product_id = p.id
  ) v ON TRUE`;
const TOTAL_STOCK = "(CASE WHEN v.n > 0 THEN v.stock ELSE p.stock END)";
const PRODUCT_COLS = `p.*, c.name AS category_name, c.icon AS category_icon, c.visible AS category_visible, ${TOTAL_STOCK} AS total_stock`;

const toVariant = (v) => ({ id: v.id, label: v.label, sku: v.sku || "", price: n(v.price), stock: v.stock });
const toProduct = (r, variants) => ({
  id: r.id,
  categoryId: r.category_id,
  categoryName: r.category_name,
  categoryIcon: r.category_icon,
  categoryVisible: r.category_visible,
  name: r.name,
  brand: r.brand,
  desc: r.description,
  sku: r.sku || "",
  price: n(r.price),
  compareAt: n(r.compare_at),
  cost: n(r.cost),
  stock: r.stock,
  reorderAt: r.reorder_at,
  supplier: r.supplier,
  optionName: r.option_name,
  variants,
  attrs: r.attrs || {},
  tags: r.tags,
  images: r.images,
  status: r.status,
  featured: r.featured,
  totalStock: r.total_stock,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

async function withVariants(rows, db = pool) {
  if (!rows.length) return [];
  const { rows: vs } = await db.query(
    "SELECT * FROM shop_variants WHERE product_id = ANY($1::int[]) ORDER BY sort_order, id",
    [rows.map((r) => r.id)]
  );
  const byProduct = new Map();
  for (const v of vs) {
    if (!byProduct.has(v.product_id)) byProduct.set(v.product_id, []);
    byProduct.get(v.product_id).push(toVariant(v));
  }
  return rows.map((r) => toProduct(r, byProduct.get(r.id) || []));
}

export async function getProduct(id, db = pool) {
  const { rows } = await db.query(`SELECT ${PRODUCT_COLS} ${PRODUCT_FROM} WHERE p.id = $1`, [id]);
  return (await withVariants(rows, db))[0] || null;
}

/** status: "live" (not archived) or one status. stock: "low" or "out". publicOnly: what the shop front shows. */
export async function listProducts({ status, categoryId, stock, search, featured, publicOnly = false, page = 1, limit = 200 } = {}) {
  const where = [];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace("?", () => `$${params.length}`)); };

  if (publicOnly) where.push("p.status = 'Active' AND c.visible");
  else if (status === "live") where.push("p.status <> 'Archived'");
  else if (PRODUCT_STATUSES.includes(status)) add("p.status = ?", status);
  if (categoryId) add("p.category_id = ?", categoryId);
  if (featured) where.push("p.featured");
  if (stock === "low") where.push(`${TOTAL_STOCK} BETWEEN 1 AND p.reorder_at`);
  if (stock === "out") where.push(`${TOTAL_STOCK} <= 0`);
  if (search) {
    params.push(`%${search}%`);
    const i = `$${params.length}`;
    where.push(`(p.name ILIKE ${i} OR p.brand ILIKE ${i} OR p.sku ILIKE ${i}
      OR EXISTS (SELECT 1 FROM unnest(p.tags) t WHERE t ILIKE ${i})
      OR EXISTS (SELECT 1 FROM shop_variants s WHERE s.product_id = p.id AND (s.label ILIKE ${i} OR s.sku ILIKE ${i})))`);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const { rows: count } = await pool.query(`SELECT COUNT(*)::int AS n ${PRODUCT_FROM} ${clause}`, params);
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_COLS} ${PRODUCT_FROM} ${clause}
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: await withVariants(rows), total: count[0].n };
}

/** A SKU must be unique across all products and all options. */
async function assertSkusFree(db, skus, productId = null) {
  const wanted = skus.filter(Boolean).map((s) => s.toLowerCase());
  if (new Set(wanted).size !== wanted.length) throw httpError(409, "Two options on this product use the same SKU.");
  if (!wanted.length) return;
  const { rows } = await db.query(
    `SELECT sku FROM shop_products WHERE LOWER(sku) = ANY($1::text[]) AND ($2::int IS NULL OR id <> $2)
     UNION ALL
     SELECT sku FROM shop_variants WHERE LOWER(sku) = ANY($1::text[]) AND ($2::int IS NULL OR product_id <> $2)`,
    [wanted, productId]
  );
  if (rows[0]) throw httpError(409, `The SKU "${rows[0].sku}" is already used by another product or option.`);
}

async function logStock(db, { productId, variantId = null, label, delta, after, reason, note = "", userId = null }) {
  if (!delta) return;
  await db.query(
    `INSERT INTO shop_stock_log (product_id, variant_id, label, delta, stock_after, reason, note, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [productId, variantId, label, delta, after, reason, note, userId]
  );
}

const lowestPrice = (input) => (input.variants.length ? Math.min(...input.variants.map((v) => v.price)) : input.price);

export function createProduct(input, userId = null) {
  return tx(async (c) => {
    await assertSkusFree(c, [input.sku, ...input.variants.map((v) => v.sku)]);
    const hasOptions = input.variants.length > 0;
    const stock = hasOptions ? 0 : input.stock; // with options, stock lives on each option
    const { rows } = await c.query(
      `INSERT INTO shop_products
         (category_id, name, brand, description, sku, price, compare_at, cost, stock, reorder_at, supplier, option_name, attrs, tags, images, status, featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16,$17)
       RETURNING id`,
      [input.categoryId, input.name, input.brand, input.desc, input.sku, lowestPrice(input), input.compareAt, input.cost, stock, input.reorderAt,
        input.supplier, input.optionName, JSON.stringify(input.attrs), input.tags, input.images, input.status, input.featured]
    );
    const id = rows[0].id;
    await logStock(c, { productId: id, label: input.name, delta: stock, after: stock, reason: "Opening stock", userId });

    for (const [i, v] of input.variants.entries()) {
      const { rows: vr } = await c.query(
        "INSERT INTO shop_variants (product_id, label, sku, price, stock, sort_order) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
        [id, v.label, v.sku, v.price, v.stock, i]
      );
      await logStock(c, { productId: id, variantId: vr[0].id, label: `${input.name} · ${v.label}`, delta: v.stock, after: v.stock, reason: "Opening stock", userId });
    }
    return getProduct(id, c);
  });
}

/** Replaces the product with the submitted version. Options with a known id are updated, new ones are added,
    and options left out are removed. Changes to stock are written to the stock log. */
export function updateProduct(id, input, userId = null) {
  return tx(async (c) => {
    const { rows: cur } = await c.query("SELECT id, stock FROM shop_products WHERE id = $1 FOR UPDATE", [id]);
    if (!cur[0]) throw httpError(404, "Product not found.");
    const { rows: oldVars } = await c.query("SELECT id, label, stock FROM shop_variants WHERE product_id = $1 FOR UPDATE", [id]);
    await assertSkusFree(c, [input.sku, ...input.variants.map((v) => v.sku)], id);

    const hasOptions = input.variants.length > 0;
    const stock = hasOptions ? 0 : input.stock;
    await c.query(
      `UPDATE shop_products SET
          category_id = $2, name = $3, brand = $4, description = $5, sku = $6, price = $7, compare_at = $8, cost = $9,
          stock = $10, reorder_at = $11, supplier = $12, option_name = $13, attrs = $14::jsonb, tags = $15, images = $16,
          status = $17, featured = $18, updated_at = NOW()
        WHERE id = $1`,
      [id, input.categoryId, input.name, input.brand, input.desc, input.sku, lowestPrice(input), input.compareAt, input.cost, stock, input.reorderAt,
        input.supplier, input.optionName, JSON.stringify(input.attrs), input.tags, input.images, input.status, input.featured]
    );
    if (!hasOptions && !oldVars.length) {
      await logStock(c, { productId: id, label: input.name, delta: stock - cur[0].stock, after: stock, reason: "Edited on product page", userId });
    }

    const oldById = new Map(oldVars.map((v) => [v.id, v]));
    const kept = new Set();
    for (const [i, v] of input.variants.entries()) {
      const old = v.id ? oldById.get(v.id) : null;
      if (old) {
        await c.query("UPDATE shop_variants SET label = $2, sku = $3, price = $4, stock = $5, sort_order = $6 WHERE id = $1", [old.id, v.label, v.sku, v.price, v.stock, i]);
        kept.add(old.id);
        await logStock(c, { productId: id, variantId: old.id, label: `${input.name} · ${v.label}`, delta: v.stock - old.stock, after: v.stock, reason: "Edited on product page", userId });
      } else {
        const { rows: vr } = await c.query(
          "INSERT INTO shop_variants (product_id, label, sku, price, stock, sort_order) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
          [id, v.label, v.sku, v.price, v.stock, i]
        );
        kept.add(vr[0].id);
        await logStock(c, { productId: id, variantId: vr[0].id, label: `${input.name} · ${v.label}`, delta: v.stock, after: v.stock, reason: "Opening stock", userId });
      }
    }
    const drop = oldVars.filter((v) => !kept.has(v.id)).map((v) => v.id);
    if (drop.length) await c.query("DELETE FROM shop_variants WHERE id = ANY($1::int[])", [drop]);
    return getProduct(id, c);
  });
}

export async function setProductStatus(id, status) {
  const { rowCount } = await pool.query("UPDATE shop_products SET status = $2, updated_at = NOW() WHERE id = $1", [id, status]);
  return rowCount ? getProduct(id) : null;
}

/** Only products that appear in no order can be deleted. Otherwise archive them. */
export function deleteProduct(id) {
  return tx(async (c) => {
    const { rows } = await c.query("SELECT id FROM shop_products WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0]) throw httpError(404, "Product not found.");
    const { rows: used } = await c.query("SELECT 1 FROM shop_order_items WHERE product_id = $1 LIMIT 1", [id]);
    if (used[0]) throw httpError(409, "This product is in past orders, so it cannot be deleted. Archive it instead.");
    await c.query("DELETE FROM shop_products WHERE id = $1", [id]);
  });
}

/* =====================================================================
   STOCK
   ===================================================================== */
/** mode "add" or "remove" changes stock by qty; "set" makes it exactly qty. Removing never goes below zero. */
export function adjustStock({ productId, variantId = null, mode, qty, reason, note = "", userId = null }) {
  return tx(async (c) => {
    let label;
    let before;
    if (variantId) {
      const { rows } = await c.query(
        `SELECT v.stock, v.label, p.name FROM shop_variants v JOIN shop_products p ON p.id = v.product_id
          WHERE v.id = $1 AND v.product_id = $2 FOR UPDATE OF v`,
        [variantId, productId]
      );
      if (!rows[0]) throw httpError(404, "Option not found.");
      before = rows[0].stock;
      label = `${rows[0].name} · ${rows[0].label}`;
    } else {
      const { rows } = await c.query("SELECT stock, name FROM shop_products WHERE id = $1 FOR UPDATE", [productId]);
      if (!rows[0]) throw httpError(404, "Product not found.");
      const { rows: opts } = await c.query("SELECT 1 FROM shop_variants WHERE product_id = $1 LIMIT 1", [productId]);
      if (opts[0]) throw httpError(400, "This product has options. Choose which option to adjust.");
      before = rows[0].stock;
      label = rows[0].name;
    }
    const after = mode === "add" ? before + qty : mode === "remove" ? Math.max(0, before - qty) : qty;
    if (variantId) await c.query("UPDATE shop_variants SET stock = $2 WHERE id = $1", [variantId, after]);
    else await c.query("UPDATE shop_products SET stock = $2, updated_at = NOW() WHERE id = $1", [productId, after]);
    await logStock(c, { productId, variantId, label, delta: after - before, after, reason, note, userId });
    return { productId, variantId, label, before, stock: after, delta: after - before };
  });
}

/** One row per product, or per option when a product has options. Reserved = units in Pending and Packed orders. */
export async function listStockUnits({ search, lowOnly = false } = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT u.*,
              (SELECT COALESCE(SUM(oi.quantity), 0)::int
                 FROM shop_order_items oi JOIN shop_orders o ON o.id = oi.order_id
                WHERE o.status IN ('Pending', 'Packed') AND oi.product_id = u.product_id
                  AND (u.variant_id IS NULL OR oi.variant_id = u.variant_id)) AS reserved
         FROM (
           SELECT p.id AS product_id, NULL::int AS variant_id, p.name AS label, p.sku, p.stock, p.reorder_at, p.supplier, p.status
             FROM shop_products p
            WHERE NOT EXISTS (SELECT 1 FROM shop_variants sv WHERE sv.product_id = p.id)
           UNION ALL
           SELECT p.id, v.id, p.name || ' · ' || v.label, v.sku, v.stock, p.reorder_at, p.supplier, p.status
             FROM shop_products p JOIN shop_variants v ON v.product_id = p.id
         ) u
     ) s
      WHERE s.status <> 'Archived'
        AND ($1::text IS NULL OR s.label ILIKE $1 OR s.sku ILIKE $1)
        AND ($2::boolean IS NOT TRUE OR s.stock <= s.reorder_at)
      ORDER BY (s.stock <= s.reorder_at) DESC, s.label`,
    [search ? `%${search}%` : null, lowOnly]
  );
  return rows.map((r) => ({
    productId: r.product_id, variantId: r.variant_id, label: r.label, sku: r.sku || "", stock: r.stock,
    reserved: r.reserved, reorderAt: r.reorder_at, supplier: r.supplier,
  }));
}

export async function listStockLog(limit = 50) {
  const { rows } = await pool.query(
    `SELECT id, label, delta, stock_after, reason, note, created_at,
            to_char(created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS date
       FROM shop_stock_log ORDER BY created_at DESC, id DESC LIMIT $1`,
    [limit]
  );
  return rows.map((r) => ({ id: r.id, date: r.date, createdAt: r.created_at, label: r.label, delta: r.delta, after: r.stock_after, reason: r.reason, note: r.note }));
}

/* =====================================================================
   ORDERS
   ===================================================================== */
const ORDER_COLS = "o.*, to_char(o.created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS local_date";

const toItem = (i) => ({ productId: i.product_id, variantId: i.variant_id, name: i.name, qty: i.quantity, price: n(i.unit_price) });
const toOrder = (o, items) => ({
  id: o.id,
  number: o.order_number,
  date: o.local_date,
  createdAt: o.created_at,
  customer: o.customer_name,
  phone: o.customer_phone,
  email: o.customer_email,
  delivery: o.delivery,
  address: o.address,
  status: o.status,
  shipping: n(o.shipping_fee),
  total: n(o.total),
  note: o.note,
  items,
});

async function withItems(rows, db = pool) {
  if (!rows.length) return [];
  const { rows: items } = await db.query(
    "SELECT * FROM shop_order_items WHERE order_id = ANY($1::int[]) ORDER BY id",
    [rows.map((r) => r.id)]
  );
  const byOrder = new Map();
  for (const i of items) {
    if (!byOrder.has(i.order_id)) byOrder.set(i.order_id, []);
    byOrder.get(i.order_id).push(toItem(i));
  }
  return rows.map((r) => toOrder(r, byOrder.get(r.id) || []));
}

export async function getOrder(id, db = pool) {
  const { rows } = await db.query(`SELECT ${ORDER_COLS} FROM shop_orders o WHERE o.id = $1`, [id]);
  return (await withItems(rows, db))[0] || null;
}

export async function listOrders({ status, delivery, search, page = 1, limit = 50 } = {}) {
  const where = [];
  const params = [];
  if (ORDER_STATUSES.includes(status)) { params.push(status); where.push(`o.status = $${params.length}`); }
  if (DELIVERY_TYPES.includes(delivery)) { params.push(delivery); where.push(`o.delivery = $${params.length}`); }
  if (search) {
    params.push(`%${search}%`);
    where.push(`(o.order_number ILIKE $${params.length} OR o.customer_name ILIKE $${params.length} OR o.customer_phone ILIKE $${params.length})`);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const { rows: count } = await pool.query(`SELECT COUNT(*)::int AS n FROM shop_orders o ${clause}`, params);
  const { rows } = await pool.query(
    `SELECT ${ORDER_COLS} FROM shop_orders o ${clause} ORDER BY o.created_at DESC, o.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: await withItems(rows), total: count[0].n };
}

/** Prices and stock always come from the database, never from the request. Stock is taken off straight away,
    so "Pending" and "Packed" orders are already reserved. Any problem rolls the whole order back. */
export function createOrder(input, userId = null) {
  return tx(async (c) => {
    const merged = new Map();
    for (const it of input.items) {
      const key = `${it.productId}:${it.variantId || 0}`;
      merged.set(key, { productId: it.productId, variantId: it.variantId || null, quantity: (merged.get(key)?.quantity || 0) + it.quantity });
    }
    const lines = [...merged.values()].sort((a, b) => a.productId - b.productId || (a.variantId || 0) - (b.variantId || 0));

    const shipping = input.delivery === "Delivery" ? input.shippingFee : 0;
    const { rows: created } = await c.query(
      `INSERT INTO shop_orders (order_number, user_id, customer_name, customer_phone, customer_email, delivery, address, shipping_fee, note)
       VALUES (nextval('shop_order_seq')::text, $1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, order_number`,
      [userId, input.customerName, input.phone, input.email, input.delivery, input.delivery === "Delivery" ? input.address : "", shipping, input.note]
    );
    const orderId = created[0].id;
    const number = created[0].order_number;

    let subtotal = 0;
    for (const line of lines) {
      const { rows: pr } = await c.query(
        `SELECT p.id, p.name, p.price, p.stock, p.status, p.option_name
           FROM shop_products p JOIN shop_categories cat ON cat.id = p.category_id
          WHERE p.id = $1 AND cat.visible FOR UPDATE OF p`,
        [line.productId]
      );
      const p = pr[0];
      if (!p || p.status !== "Active") throw httpError(409, "One of the products is no longer available.");

      const { rows: options } = await c.query("SELECT id, label, price, stock FROM shop_variants WHERE product_id = $1 FOR UPDATE", [p.id]);
      let name = p.name;
      let price = n(p.price);
      let available = p.stock;
      let variantId = null;
      if (options.length) {
        const opt = options.find((o) => o.id === line.variantId);
        if (!opt) throw httpError(400, `Choose a ${p.option_name.toLowerCase()} for "${p.name}".`);
        name = `${p.name} · ${opt.label}`;
        price = n(opt.price);
        available = opt.stock;
        variantId = opt.id;
      } else if (line.variantId) {
        throw httpError(400, `"${p.name}" has no options.`);
      }
      if (available < line.quantity) throw httpError(409, available > 0 ? `Only ${available} of "${name}" left.` : `"${name}" is out of stock.`);

      if (variantId) await c.query("UPDATE shop_variants SET stock = stock - $2 WHERE id = $1", [variantId, line.quantity]);
      else await c.query("UPDATE shop_products SET stock = stock - $2, updated_at = NOW() WHERE id = $1", [p.id, line.quantity]);

      await c.query(
        "INSERT INTO shop_order_items (order_id, product_id, variant_id, name, quantity, unit_price) VALUES ($1,$2,$3,$4,$5,$6)",
        [orderId, p.id, variantId, name, line.quantity, price]
      );
      await logStock(c, { productId: p.id, variantId, label: name, delta: -line.quantity, after: available - line.quantity, reason: "Order placed", note: `#${number}`, userId });
      subtotal += price * line.quantity;
    }
    await c.query("UPDATE shop_orders SET total = $2 WHERE id = $1", [orderId, subtotal + shipping]);
    return getOrder(orderId, c);
  });
}

const nextStatus = (o) =>
  o.status === "Pending" ? "Packed"
  : o.status === "Packed" ? (o.delivery === "Delivery" ? "Shipped" : "Delivered")
  : o.status === "Shipped" ? "Delivered"
  : null;

/** Pending -> Packed -> Shipped -> Delivered. Orders collected in the salon go Packed -> Delivered (shown as Collected). */
export function advanceOrder(id) {
  return tx(async (c) => {
    const { rows } = await c.query("SELECT id, status, delivery FROM shop_orders WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0]) throw httpError(404, "Order not found.");
    const to = nextStatus(rows[0]);
    if (!to) throw httpError(409, `A ${rows[0].status.toLowerCase()} order cannot move on.`);
    await c.query("UPDATE shop_orders SET status = $2, updated_at = NOW() WHERE id = $1", [id, to]);
    return getOrder(id, c);
  });
}

/** Only Pending and Packed orders can be cancelled. With restock, the items go back on the shelf. */
export function cancelOrder(id, restock = true, userId = null) {
  return tx(async (c) => {
    const { rows } = await c.query("SELECT id, status, order_number FROM shop_orders WHERE id = $1 FOR UPDATE", [id]);
    const o = rows[0];
    if (!o) throw httpError(404, "Order not found.");
    if (!["Pending", "Packed"].includes(o.status)) throw httpError(409, `A ${o.status.toLowerCase()} order cannot be cancelled.`);

    await c.query("UPDATE shop_orders SET status = 'Cancelled', cancelled_at = NOW(), updated_at = NOW() WHERE id = $1", [id]);
    if (restock) {
      const { rows: items } = await c.query("SELECT product_id, variant_id, name, quantity FROM shop_order_items WHERE order_id = $1 AND product_id IS NOT NULL", [id]);
      for (const it of items) {
        let after = null;
        if (it.variant_id) {
          const r = await c.query("UPDATE shop_variants SET stock = stock + $2 WHERE id = $1 RETURNING stock", [it.variant_id, it.quantity]);
          after = r.rows[0]?.stock ?? null;
        } else {
          // A line whose option was later deleted is skipped when the product now has options.
          const r = await c.query(
            `UPDATE shop_products SET stock = stock + $2, updated_at = NOW()
              WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM shop_variants WHERE product_id = $1) RETURNING stock`,
            [it.product_id, it.quantity]
          );
          after = r.rows[0]?.stock ?? null;
        }
        if (after !== null) {
          await logStock(c, { productId: it.product_id, variantId: it.variant_id, label: it.name, delta: it.quantity, after, reason: "Order cancelled", note: `#${o.order_number}`, userId });
        }
      }
    }
    return getOrder(id, c);
  });
}

/* =====================================================================
   SUMMARY (numbers for the top of each tab)
   ===================================================================== */
export async function summary() {
  const { rows: prod } = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE p.status = 'Active')::int AS active,
            COUNT(*) FILTER (WHERE p.status = 'Draft')::int AS drafts,
            COUNT(*) FILTER (WHERE p.status = 'Active' AND ${TOTAL_STOCK} BETWEEN 1 AND p.reorder_at)::int AS low,
            COUNT(*) FILTER (WHERE p.status = 'Active' AND ${TOTAL_STOCK} <= 0)::int AS out,
            COALESCE(SUM(${TOTAL_STOCK} * p.cost) FILTER (WHERE p.status <> 'Archived'), 0) AS stock_value
       ${PRODUCT_FROM}`
  );
  const { rows: ord } = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE status = 'Pending')::int AS to_pack,
            COUNT(*) FILTER (WHERE status = 'Packed')::int AS to_ship,
            COUNT(*) FILTER (WHERE status = 'Shipped')::int AS in_transit,
            COALESCE(SUM(total) FILTER (WHERE status <> 'Cancelled' AND created_at >= NOW() - INTERVAL '30 days'), 0) AS sales_30_days
       FROM shop_orders`
  );
  const { rows: cats } = await pool.query("SELECT COUNT(*)::int AS n FROM shop_categories");
  const p = prod[0];
  const o = ord[0];
  return {
    products: { active: p.active, drafts: p.drafts, low: p.low, out: p.out, categories: cats[0].n, stockValue: n(p.stock_value) },
    orders: { toPack: o.to_pack, toShip: o.to_ship, inTransit: o.in_transit, sales30Days: n(o.sales_30_days) },
  };
}