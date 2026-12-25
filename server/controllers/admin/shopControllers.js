import * as Shop from "../../models/admin/shopModels.js";

/* Request handling for the shop. Save as server/controllers/shopControllers.js.
   Every value from the browser is cleaned and checked here before it reaches the database.
   Prices and stock for orders are always read from the database, never from the request. */

/* ---------------- small helpers ---------------- */
const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOf = (v) => { const x = Number(v); return Number.isInteger(x) && x > 0 ? x : null; };
const money = (v) => { const x = Number(v); return Number.isFinite(x) && x >= 0 && x <= 100000000 ? Math.round(x * 100) / 100 : null; };
const whole = (v) => { const x = Number(v); return Number.isInteger(x) && x >= 0 && x <= 1000000 ? x : null; };
const SKU_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/;
const PHONE_OK = /^(\+?254|0)[17]\d{8}$/;
const normalisePhone = (p) => p.replace(/[\s-]/g, "").replace(/^\+/, "").replace(/^0/, "254");
const isAdmin = (req) => req.user?.role === "admin";

/** Staff see everything except what a product costs the studio. */
const forRole = (req, product) => (isAdmin(req) || !product ? product : { ...product, cost: 0 });

const fail = (res, err, label) => {
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.code === "23505") return res.status(409).json({ message: "That name or SKU is already in use." });
  if (err.code === "23503") return res.status(409).json({ message: "That item is still used elsewhere, or something it points to does not exist." });
  console.error(`${label}:`, err);
  return res.status(500).json({ message: "Server error. Please try again." });
};

/* ---------------- input checking ---------------- */
function parseCategory(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  if (!partial || body.name !== undefined) {
    data.name = clean(body.name, 100);
    if (!data.name) errors.name = "Enter a category name.";
  }
  if (!partial || body.icon !== undefined) data.icon = clean(body.icon, 16) || "🛍️";
  if (!partial || body.attrs !== undefined) {
    const list = Array.isArray(body.attrs) ? body.attrs : [];
    data.attrs = [...new Set(list.map((a) => clean(a, 40)).filter(Boolean))].slice(0, 12);
  }
  if (!partial || body.visible !== undefined) data.visible = body.visible === undefined ? true : Boolean(body.visible);
  return { data, errors };
}

function parseProduct(body, { isAdminUser }) {
  const errors = {};
  const d = {};

  d.name = clean(body.name, 150);
  if (!d.name) errors.name = "Enter the product name.";
  d.categoryId = idOf(body.categoryId);
  if (!d.categoryId) errors.categoryId = "Choose a category.";
  d.brand = clean(body.brand, 100);
  d.desc = clean(body.desc, 5000);
  d.supplier = clean(body.supplier, 100);
  d.optionName = clean(body.optionName, 40) || "Shade";

  const sku = clean(body.sku, 60);
  if (sku && !SKU_OK.test(sku)) errors.sku = "A SKU uses letters, numbers, dots and dashes only.";
  d.sku = sku || null;

  // Options (shades, sizes, lengths). Each has its own SKU, price and stock.
  const rawVariants = Array.isArray(body.variants) ? body.variants : [];
  if (rawVariants.length > 50) errors.variants = "A product can have up to 50 options.";
  d.variants = rawVariants.slice(0, 50).map((v) => {
    const vs = clean(v?.sku, 60);
    return { id: idOf(v?.id), label: clean(v?.label, 60), sku: vs || null, price: money(v?.price), stock: v?.stock === undefined ? 0 : whole(v.stock), badSku: Boolean(vs) && !SKU_OK.test(vs) };
  });
  if (d.variants.some((v) => !v.label)) errors.variants = "Give every option a name, such as a shade or length.";
  else if (d.variants.some((v) => v.price === null)) errors.variants = "Every option needs a valid price.";
  else if (d.variants.some((v) => v.stock === null)) errors.variants = "Option stock must be a whole number, zero or more.";
  else if (d.variants.some((v) => v.badSku)) errors.variants = "An option SKU uses letters, numbers, dots and dashes only.";

  d.price = body.price === undefined ? 0 : money(body.price);
  if (d.price === null) errors.price = "Enter a valid price.";
  d.compareAt = body.compareAt === undefined ? 0 : money(body.compareAt);
  if (d.compareAt === null) errors.compareAt = "Enter a valid compare-at price.";
  d.cost = body.cost === undefined ? 0 : money(body.cost);
  if (d.cost === null) errors.cost = "Enter a valid cost price.";
  d.stock = body.stock === undefined ? 0 : whole(body.stock);
  if (d.stock === null) errors.stock = "Stock must be a whole number, zero or more.";
  d.reorderAt = body.reorderAt === undefined ? 5 : whole(body.reorderAt);
  if (d.reorderAt === null) errors.reorderAt = "Reorder level must be a whole number, zero or more.";

  // Extra details the category asks for (hair type, length...), kept as text.
  d.attrs = {};
  if (body.attrs && typeof body.attrs === "object" && !Array.isArray(body.attrs)) {
    for (const [k, v] of Object.entries(body.attrs).slice(0, 20)) {
      const key = clean(k, 40);
      const val = clean(v, 100);
      if (key && val) d.attrs[key] = val;
    }
  }
  d.tags = [...new Set((Array.isArray(body.tags) ? body.tags : []).map((t) => clean(t, 40)).filter(Boolean))].slice(0, 20);

  // Images are links to uploaded files (see the upload route), never image data.
  const images = Array.isArray(body.images) ? body.images : [];
  d.images = images.slice(0, 12).map((u) => clean(u, 500));
  if (images.length > 12) errors.images = "A product can have up to 12 images.";
  else if (d.images.some((u) => !(/^\/uploads\/[\w./-]+$/.test(u) || /^https?:\/\/\S+$/.test(u)) || u.includes(".."))) {
    errors.images = "Images must be uploaded first, then saved as links.";
  }

  d.status = Shop.PRODUCT_STATUSES.includes(body.status) ? body.status : "Draft";
  d.featured = Boolean(body.featured);

  // Staff cannot set what a product costs: only admins can.
  if (!isAdminUser) d.cost = 0;
  if (!d.variants.length && d.price === null) errors.price = "Enter a valid price.";
  return { data: d, errors };
}

function parseOrder(body) {
  const errors = {};
  const d = {};
  d.customerName = clean(body.customerName, 100);
  if (d.customerName.length < 2) errors.customerName = "Enter the customer’s name.";
  const phone = clean(body.phone, 30);
  if (phone && !PHONE_OK.test(phone.replace(/[\s-]/g, ""))) errors.phone = "Enter a Kenyan number such as 0712 345 678.";
  d.phone = phone ? normalisePhone(phone) : "";
  const email = clean(body.email, 255);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "That email address does not look right.";
  d.email = email.toLowerCase();
  d.delivery = Shop.DELIVERY_TYPES.includes(body.delivery) ? body.delivery : "Delivery";
  d.address = clean(body.address, 500);
  if (d.delivery === "Delivery" && d.address.length < 3) errors.address = "Enter the delivery address.";
  d.note = clean(body.note, 500);
  d.shippingFee = body.shippingFee === undefined ? 0 : money(body.shippingFee);
  if (d.shippingFee === null) errors.shippingFee = "Enter a valid delivery fee.";

  const items = Array.isArray(body.items) ? body.items : [];
  d.items = items.slice(0, 50).map((i) => ({ productId: idOf(i?.productId), variantId: idOf(i?.variantId), quantity: Number(i?.quantity ?? i?.qty) }));
  if (!d.items.length) errors.items = "Add at least one item.";
  else if (items.length > 50) errors.items = "An order can have up to 50 lines.";
  else if (d.items.some((i) => !i.productId || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 1000)) errors.items = "Each item needs a product and a quantity from 1 to 1000.";
  return { data: d, errors };
}

const invalid = (res, message, errors) => res.status(400).json({ message, errors });

/* =====================================================================
   SUMMARY
   ===================================================================== */
export const summary = async (req, res) => {
  try {
    const s = await Shop.summary();
    if (!isAdmin(req)) { delete s.products.stockValue; delete s.orders.sales30Days; }
    res.json(s);
  } catch (err) { fail(res, err, "shop summary"); }
};

/* =====================================================================
   CATEGORIES
   ===================================================================== */
export const listCategories = async (_req, res) => {
  try { res.json({ items: await Shop.listCategories() }); } catch (err) { fail(res, err, "listCategories"); }
};

export const createCategory = async (req, res) => {
  try {
    const { data, errors } = parseCategory(req.body);
    if (Object.keys(errors).length) return invalid(res, "Please check the category.", errors);
    res.status(201).json(await Shop.createCategory(data));
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ message: "That category already exists." });
    fail(res, err, "createCategory");
  }
};

export const updateCategory = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid category." });
    const { data, errors } = parseCategory(req.body, { partial: true });
    if (Object.keys(errors).length) return invalid(res, "Please check the category.", errors);
    const cat = await Shop.updateCategory(id, data);
    if (!cat) return res.status(404).json({ message: "Category not found." });
    res.json(cat);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ message: "That category already exists." });
    fail(res, err, "updateCategory");
  }
};

// POST /categories/:id/move  { direction: "up" | "down" }
export const moveCategory = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id || !["up", "down"].includes(req.body.direction)) return res.status(400).json({ message: "Send direction as up or down." });
    res.json({ items: await Shop.moveCategory(id, req.body.direction === "up" ? -1 : 1) });
  } catch (err) { fail(res, err, "moveCategory"); }
};

// DELETE /categories/:id?moveTo=3   (moveTo is needed when the category still has products)
export const deleteCategory = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid category." });
    await Shop.deleteCategory(id, idOf(req.query.moveTo));
    res.status(204).end();
  } catch (err) { fail(res, err, "deleteCategory"); }
};

/* =====================================================================
   PRODUCTS
   ===================================================================== */
// GET /products?status=live|Active|Draft|Archived&category=3&stock=low|out&search=wig&page=1&limit=200
export const listProducts = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 200, 500);
    const { items, total } = await Shop.listProducts({
      status: req.query.status, categoryId: idOf(req.query.category), stock: req.query.stock,
      search: clean(req.query.search, 100) || undefined, page, limit,
    });
    res.json({ items: items.map((p) => forRole(req, p)), total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) { fail(res, err, "listProducts"); }
};

export const getProduct = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    const product = id && (await Shop.getProduct(id));
    if (!product) return res.status(404).json({ message: "Product not found." });
    res.json(forRole(req, product));
  } catch (err) { fail(res, err, "getProduct"); }
};

export const createProduct = async (req, res) => {
  try {
    const { data, errors } = parseProduct(req.body, { isAdminUser: isAdmin(req) });
    if (Object.keys(errors).length) return invalid(res, "Please check the product details.", errors);
    res.status(201).json(forRole(req, await Shop.createProduct(data, req.user.id)));
  } catch (err) {
    if (err.code === "23503") return res.status(400).json({ message: "Choose a valid category." });
    if (err.code === "23505") return res.status(409).json({ message: "A product or option with that SKU already exists." });
    fail(res, err, "createProduct");
  }
};

// PUT /products/:id  (send the whole product, as the product form holds it)
export const updateProduct = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid product." });
    const { data, errors } = parseProduct(req.body, { isAdminUser: isAdmin(req) });
    if (Object.keys(errors).length) return invalid(res, "Please check the product details.", errors);
    res.json(forRole(req, await Shop.updateProduct(id, data, req.user.id)));
  } catch (err) {
    if (err.code === "23503") return res.status(400).json({ message: "Choose a valid category." });
    if (err.code === "23505") return res.status(409).json({ message: "A product or option with that SKU already exists." });
    fail(res, err, "updateProduct");
  }
};

// PATCH /products/:id/status  { status: "Active" | "Draft" | "Archived" }
export const setProductStatus = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id || !Shop.PRODUCT_STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Status must be Active, Draft or Archived." });
    const product = await Shop.setProductStatus(id, req.body.status);
    if (!product) return res.status(404).json({ message: "Product not found." });
    res.json(forRole(req, product));
  } catch (err) { fail(res, err, "setProductStatus"); }
};

export const deleteProduct = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid product." });
    await Shop.deleteProduct(id);
    res.status(204).end();
  } catch (err) { fail(res, err, "deleteProduct"); }
};

/* =====================================================================
   STOCK
   ===================================================================== */
// GET /stock?search=gel&low=1
export const listStock = async (req, res) => {
  try {
    res.json({ items: await Shop.listStockUnits({ search: clean(req.query.search, 100) || undefined, lowOnly: req.query.low === "1" }) });
  } catch (err) { fail(res, err, "listStock"); }
};

export const listStockLog = async (req, res) => {
  try { res.json({ items: await Shop.listStockLog(Math.min(parseInt(req.query.limit) || 50, 200)) }); } catch (err) { fail(res, err, "listStockLog"); }
};

// POST /stock/adjust  { productId, variantId?, mode: "add" | "remove" | "set", quantity, reason, note? }
export const adjustStock = async (req, res) => {
  try {
    const productId = idOf(req.body.productId);
    const variantId = req.body.variantId == null ? null : idOf(req.body.variantId);
    const qty = whole(req.body.quantity);
    const reason = clean(req.body.reason, 60);
    if (!productId || (req.body.variantId != null && !variantId)) return res.status(400).json({ message: "Choose the product to adjust." });
    if (!Shop.STOCK_MODES.includes(req.body.mode)) return res.status(400).json({ message: "Mode must be add, remove or set." });
    if (qty === null) return res.status(400).json({ message: "Quantity must be a whole number, zero or more." });
    if (!Shop.STOCK_REASONS.includes(reason)) return res.status(400).json({ message: "Choose a reason for the change." });
    res.json(await Shop.adjustStock({ productId, variantId, mode: req.body.mode, qty, reason, note: clean(req.body.note, 200), userId: req.user.id }));
  } catch (err) { fail(res, err, "adjustStock"); }
};

/* =====================================================================
   ORDERS
   ===================================================================== */
// GET /orders?status=Pending&delivery=Delivery&search=1042&page=1&limit=50
export const listOrders = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const { items, total } = await Shop.listOrders({
      status: req.query.status, delivery: req.query.delivery, search: clean(req.query.search, 100) || undefined, page, limit,
    });
    res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) { fail(res, err, "listOrders"); }
};

export const getOrder = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    const order = id && (await Shop.getOrder(id));
    if (!order) return res.status(404).json({ message: "Order not found." });
    res.json(order);
  } catch (err) { fail(res, err, "getOrder"); }
};

// POST /orders  { customerName, phone?, email?, delivery, address?, note?, shippingFee?, items: [{ productId, variantId?, quantity }] }
export const createOrder = async (req, res) => {
  try {
    const { data, errors } = parseOrder(req.body);
    if (Object.keys(errors).length) return invalid(res, "Please check the order.", errors);
    res.status(201).json(await Shop.createOrder(data, req.user.id));
  } catch (err) { fail(res, err, "createOrder"); }
};

export const advanceOrder = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid order." });
    res.json(await Shop.advanceOrder(id));
  } catch (err) { fail(res, err, "advanceOrder"); }
};

// POST /orders/:id/cancel  { restock: true }
export const cancelOrder = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid order." });
    res.json(await Shop.cancelOrder(id, req.body.restock !== false, req.user.id));
  } catch (err) { fail(res, err, "cancelOrder"); }
};

/* =====================================================================
   PUBLIC SHOP (what the website shows; no login). No cost, supplier or exact stock levels.
   ===================================================================== */
const toPublic = (p) => ({
  id: p.id,
  name: p.name,
  brand: p.brand,
  desc: p.desc,
  category: { id: p.categoryId, name: p.categoryName, icon: p.categoryIcon },
  price: p.price,
  compareAt: p.compareAt,
  fromPrice: p.price,
  optionName: p.optionName,
  options: p.variants.map((v) => ({ id: v.id, label: v.label, price: v.price, inStock: v.stock > 0 })),
  attrs: p.attrs,
  tags: p.tags,
  images: p.images,
  featured: p.featured,
  inStock: p.totalStock > 0,
});

export const publicCategories = async (_req, res) => {
  try { res.json({ items: (await Shop.listCategories({ visibleOnly: true })).map(({ id, name, icon, productCount }) => ({ id, name, icon, productCount })) }); } catch (err) { fail(res, err, "publicCategories"); }
};

// GET /api/shop/products?category=3&search=wig&featured=1&page=1&limit=24
export const publicProducts = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 24, 60);
    const { items, total } = await Shop.listProducts({
      publicOnly: true, categoryId: idOf(req.query.category), search: clean(req.query.search, 100) || undefined,
      featured: req.query.featured === "1", page, limit,
    });
    res.json({ items: items.map(toPublic), total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) { fail(res, err, "publicProducts"); }
};

export const publicProduct = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    const p = id && (await Shop.getProduct(id));
    if (!p || p.status !== "Active" || !p.categoryVisible) return res.status(404).json({ message: "Product not found." });
    res.json(toPublic(p));
  } catch (err) { fail(res, err, "publicProduct"); }
};