/**
 * Shop manager: products in categories, orders, stock and categories for everything the salon sells.
 *
 * PUT THIS FILE AT: src/admin/pages/ShopManager.jsx
 * Picked up automatically by the "shop" item in AdminDashboard.jsx
 * (names: ["shop", "shopmanager"] -> ShopManager).
 *
 * Props from the shell: { go, role, item, tab, setTab, importedRows }
 *
 * TABS (keys match SECTIONS.shop in AdminDashboard.jsx): products, orders, categories, stock
 *
 * CATEGORIES (editable, add your own): Nail products, Acrylics, Nail tools, Hair products, Wigs,
 *   Lashes & brows, Skincare & hand care, Accessories & gifts.
 *   Each category lists the "details to collect" for its products. Wigs ask for hair type, length,
 *   lace type and colour; Hair products ask for hair type and size; and so on. The product form
 *   shows those fields automatically for the chosen category.
 *
 * PRODUCTS
 *   Add / edit in a drawer: Details, Pricing and stock, Options, Images.
 *   Options (variants) cover shades, sizes and lengths. Each option has its own SKU, price and stock.
 *   Sale price = fill "Compare-at price" with the higher original price.
 *   Status: Active (on the shop), Draft (hidden), Archived (hidden, kept for order history).
 *   Delete is only allowed for products that appear in no order. Otherwise archive.
 *   Cost price and margin are admin-only (role === "admin").
 *
 * ORDERS
 *   Pending -> Packed -> Shipped -> Delivered (collect-in-salon orders go Packed -> Collected).
 *   Cancelling can put the items back in stock. Pending and Packed orders count as "reserved".
 *
 * STOCK
 *   Every product or option on one list. Receive, remove or set stock with a reason, all logged.
 *   Low stock = at or below the product's reorder level.
 *
 * DEV IMPORT (Dev strip in the shell, held in memory only)
 *   Products: Product, Category, SKU, Price, Stock, Status, Brand
 *   Orders:   Order, Customer, Items (a number), Total, Status
 *   Categories: Category, Icon, Visible
 *   Stock:    Product (or SKU), In stock, Reorder at, Supplier   (updates matching products)
 *
 * TODO for production: upload product images to storage and save URLs (images are in-memory data URLs
 * here), and replace SEED_* and the setX calls with your API.
 */
import { useEffect, useRef, useState } from "react";
import { Plus, Search, X, Pencil, Trash2, ArrowUp, ArrowDown, ImagePlus, AlertTriangle, Archive, RotateCcw } from "lucide-react";
import { api, API_URL } from "../sections/adminApi.jsx";

/* =====================================================================
   1. CONSTANTS + HELPERS
   ===================================================================== */
const TABS = [
  { key: "products", label: "Products" },
  { key: "orders", label: "Orders" },
  { key: "categories", label: "Categories" },
  { key: "stock", label: "Stock" },
];
const EMOJI = ["💅", "💎", "✂️", "🧴", "👩‍🦰", "👁️", "🧼", "🎁", "✨", "🌸", "💄", "🪮", "🛍️", "💖", "🌿", "👑"];
const OPTION_TYPES = ["Shade", "Size", "Length", "Colour", "Type", "Pack"];
const STOCK_REASONS = ["Received delivery", "Sold in salon", "Damaged or expired", "Stock count correction", "Returned by customer"];
const MAX_BYTES = 5 * 1024 * 1024;

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300 disabled:bg-gray-50 disabled:text-ink-muted";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";
const iconBtn = "rounded-lg p-1.5 text-ink-muted hover:bg-pink-50 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30";
const smallBtn = "rounded-full px-2.5 py-1 text-xs font-medium";

const uid = () => Math.random().toString(36).slice(2, 9);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const money = (n) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;
const imgSrc = (p) => (p && String(p).startsWith("/uploads/") ? API_ORIGIN + p : p);
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISO(d); };
const fmtDate = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");
const parseNum = (v) => Number(String(v).replace(/[^0-9.]/g, "")) || 0;
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};
const readAsDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error(`Could not read ${file.name}`)); r.readAsDataURL(file); });

/* ---- product helpers ---- */
const totalStock = (p) => (p.variants.length ? p.variants.reduce((n, v) => n + Number(v.stock || 0), 0) : Number(p.stock || 0));
const stockState = (p) => { const s = totalStock(p); return s <= 0 ? "out" : s <= p.reorderAt ? "low" : "ok"; };
const lowestPrice = (p) => (p.variants.length ? Math.min(...p.variants.map((v) => Number(v.price) || 0)) : Number(p.price) || 0);
const unitsOf = (p) => (p.variants.length
  ? p.variants.map((v) => ({ key: `${p.id}:${v.id}`, pid: p.id, vid: v.id, label: `${p.name} · ${v.label || "Option"}`, sku: v.sku, stock: Number(v.stock) || 0 }))
  : [{ key: p.id, pid: p.id, vid: null, label: p.name, sku: p.sku, stock: Number(p.stock) || 0 }]);
const reservedOf = (orders, pid, vid) => orders.filter((o) => ["Pending", "Packed"].includes(o.status)).flatMap((o) => o.items)
  .filter((it) => it.productId === pid && (vid ? it.variantId === vid : true)).reduce((n, it) => n + it.qty, 0);
const inAnyOrder = (orders, pid) => orders.some((o) => o.items.some((it) => it.productId === pid));
const applyStock = (p, vid, fn) => (vid ? { ...p, variants: p.variants.map((v) => (v.id === vid ? { ...v, stock: Math.max(0, fn(Number(v.stock) || 0)) } : v)) } : { ...p, stock: Math.max(0, fn(Number(p.stock) || 0)) });

const blankProduct = (categoryId = "") => ({
  id: uid(), name: "", categoryId, brand: "", desc: "", sku: "", price: 0, compareAt: 0, cost: 0, stock: 0, reorderAt: 5, supplier: "",
  optionName: "Shade", variants: [], attrs: {}, tags: [], images: [], status: "Draft", featured: false, createdAt: toISO(new Date()),
});
const nextAction = (o) => (o.status === "Pending" ? { to: "Packed", label: "Mark packed" } : o.status === "Packed"
  ? (o.delivery === "Delivery" ? { to: "Shipped", label: "Mark shipped" } : { to: "Delivered", label: "Mark collected" })
  : o.status === "Shipped" ? { to: "Delivered", label: "Mark delivered" } : null);

/* ---- seed data (replace with API) ---- */
const SEED_CATS = [
  { id: "c1", icon: "💅", name: "Nail products", visible: true, attrs: ["Finish", "Size"] },
  { id: "c2", icon: "💎", name: "Acrylics", visible: true, attrs: ["Type", "Size"] },
  { id: "c3", icon: "✂️", name: "Nail tools", visible: true, attrs: ["Material"] },
  { id: "c4", icon: "🧴", name: "Hair products", visible: true, attrs: ["Hair type", "Size"] },
  { id: "c5", icon: "👩‍🦰", name: "Wigs", visible: true, attrs: ["Hair type", "Length", "Lace type", "Colour"] },
  { id: "c6", icon: "👁️", name: "Lashes & brows", visible: true, attrs: ["Style"] },
  { id: "c7", icon: "🧼", name: "Skincare & hand care", visible: true, attrs: ["Size", "Skin type"] },
  { id: "c8", icon: "🎁", name: "Accessories & gifts", visible: true, attrs: [] },
];
const V = (label, sku, price, stock) => ({ id: uid(), label, sku, price, stock });
const P = (id, categoryId, name, price, stock, o = {}) => ({ ...blankProduct(categoryId), id, name, price, stock, status: "Active", createdAt: addDays(-20), ...o });
const SEED_PRODUCTS = [
  P("p1", "c1", "Gel polish", 12, 0, { brand: "Lumière", sku: "GEL", desc: "Salon-grade soft gel colour. Cure under LED for 30 seconds.", optionName: "Shade", featured: true, supplier: "NailPro Supply", reorderAt: 8, attrs: { Finish: "Gloss", Size: "10ml" },
    variants: [V("Ballet pink", "GEL-001", 12, 14), V("Cherry red", "GEL-002", 12, 3), V("Nude beige", "GEL-003", 12, 22)] }),
  P("p2", "c1", "Builder gel in a bottle", 18, 9, { brand: "Lumière", sku: "BIAB-15", desc: "Strong, self-levelling builder gel.", supplier: "NailPro Supply", attrs: { Finish: "Sheer", Size: "15ml" }, cost: 7 }),
  P("p3", "c2", "Acrylic powder", 22, 0, { brand: "SculptPro", sku: "ACP", optionName: "Shade", supplier: "SculptPro UK", reorderAt: 6, attrs: { Type: "Powder", Size: "30g" },
    variants: [V("Clear", "ACP-CL", 22, 12), V("Soft pink", "ACP-PK", 22, 2), V("Brilliant white", "ACP-WH", 22, 7)] }),
  P("p4", "c2", "Acrylic liquid monomer", 16, 11, { brand: "SculptPro", sku: "ACL-100", supplier: "SculptPro UK", attrs: { Type: "Liquid", Size: "100ml" }, cost: 6 }),
  P("p5", "c3", "Cuticle nippers", 14, 6, { brand: "Lumière", sku: "TL-NIP", attrs: { Material: "Stainless steel" }, supplier: "NailPro Supply" }),
  P("p6", "c4", "Argan oil shampoo", 14, 18, { brand: "Silk & Co", sku: "HR-SH250", compareAt: 16, desc: "Gentle daily cleanse for dry hair.", attrs: { "Hair type": "Dry", Size: "250ml" }, supplier: "Silk & Co", cost: 5 }),
  P("p7", "c4", "Leave-in conditioner", 13, 4, { brand: "Silk & Co", sku: "HR-LC200", attrs: { "Hair type": "All", Size: "200ml" }, supplier: "Silk & Co", reorderAt: 6 }),
  P("p8", "c5", "Body wave lace front wig", 120, 0, { brand: "Crown & Co", sku: "WG-BW", optionName: "Length", featured: true, desc: "100% human hair, pre-plucked hairline, 13x4 lace.", supplier: "Crown & Co", reorderAt: 2, cost: 70,
    attrs: { "Hair type": "Human hair", "Lace type": "13x4 HD lace", Colour: "Natural black" }, variants: [V('14"', "WG-BW-14", 120, 3), V('18"', "WG-BW-18", 150, 2), V('22"', "WG-BW-22", 185, 0)] }),
  P("p9", "c5", "Sleek bob wig", 45, 5, { brand: "Crown & Co", sku: "WG-BOB", attrs: { "Hair type": "Synthetic", Length: '10"', "Lace type": "Glueless cap", Colour: "Dark brown" }, supplier: "Crown & Co", reorderAt: 2 }),
  P("p10", "c6", "Individual lashes (C curl)", 9, 25, { brand: "Lumière", sku: "LS-C", attrs: { Style: "Natural" } }),
  P("p11", "c7", "Cuticle oil pen", 8, 30, { brand: "Lumière", sku: "SK-CO", attrs: { Size: "4ml", "Skin type": "All" }, tags: ["bestseller"] }),
  P("p12", "c8", "Hand care gift set", 25, 7, { brand: "Lumière", sku: "GF-HC", desc: "Hand cream, cuticle oil and file in a gift box.", status: "Draft" }),
];
const I = (productId, name, qty, price, variantId) => ({ productId, variantId, name, qty, price });
const SEED_ORDERS = [
  { id: "1042", date: addDays(0), customer: "Customer A", delivery: "Delivery", address: "12 Example Street, London", status: "Pending", shipping: 3.5, note: "", items: [I("p1", "Gel polish · Cherry red", 2, 12, SEED_PRODUCTS[0].variants[1].id), I("p11", "Cuticle oil pen", 1, 8)] },
  { id: "1041", date: addDays(-1), customer: "Customer B", delivery: "Collect in salon", address: "", status: "Packed", shipping: 0, note: "Collect Saturday", items: [I("p9", "Sleek bob wig", 1, 45)] },
  { id: "1040", date: addDays(-3), customer: "Customer C", delivery: "Delivery", address: "4 Sample Road, Leeds", status: "Shipped", shipping: 3.5, note: "", items: [I("p6", "Argan oil shampoo", 2, 14), I("p7", "Leave-in conditioner", 1, 13)] },
  { id: "1039", date: addDays(-6), customer: "Customer D", delivery: "Delivery", address: "9 Test Lane, Bristol", status: "Delivered", shipping: 3.5, note: "", items: [I("p8", 'Body wave lace front wig · 18"', 1, 150, SEED_PRODUCTS[7].variants[1].id)] },
  { id: "1038", date: addDays(-8), customer: "Customer E", delivery: "Collect in salon", address: "", status: "Cancelled", shipping: 0, note: "", items: [I("p4", "Acrylic liquid monomer", 1, 16)] },
].map((o) => ({ ...o, total: o.items.reduce((n, it) => n + it.qty * it.price, 0) + o.shipping }));
const SEED_LOG = [
  { id: "g1", date: addDays(-2), label: "Gel polish · Cherry red", delta: -2, reason: "Sold in salon", note: "" },
  { id: "g2", date: addDays(-5), label: "Argan oil shampoo", delta: 12, reason: "Received delivery", note: "Delivery from Silk & Co" },
];

/* ---- import rows ---- */
const productFromRow = (r, catIdFor) => P(uid(), catIdFor(pick(r, "category", "type", "department")), pick(r, "product", "name", "title") || "Unnamed", parseNum(pick(r, "price", "cost")),
  parseNum(pick(r, "stock", "instock", "qty", "quantity")), { sku: pick(r, "sku", "code"), brand: pick(r, "brand"), status: /^(draft|archived)/i.test(pick(r, "status")) ? (/^draft/i.test(pick(r, "status")) ? "Draft" : "Archived") : "Active" });
const orderFromRow = (r) => {
  const n = Math.max(1, parseNum(pick(r, "items", "qty")) || 1), total = parseNum(pick(r, "total", "amount"));
  const st = pick(r, "status");
  return { id: pick(r, "order", "id", "ordernumber").replace("#", "") || String(1000 + Math.floor(Math.random() * 900)), date: pick(r, "date") || toISO(new Date()), customer: pick(r, "customer", "name") || "Customer",
    delivery: "Delivery", address: "", note: "", shipping: 0, total, status: ["Pending", "Packed", "Shipped", "Delivered", "Cancelled"].find((s) => s.toLowerCase() === st.toLowerCase()) || "Pending",
    items: [{ productId: "", variantId: undefined, name: `${n} imported ${n === 1 ? "item" : "items"}`, qty: 1, price: total }] };
};

/* =====================================================================
   2. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700", red: "bg-red-50 text-red-600", blue: "bg-sky-50 text-sky-700" };
const Pill = ({ tone = "pink", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
const STATUS_TONE = { Active: "green", Draft: "amber", Archived: "grey", Pending: "amber", Packed: "amber", Shipped: "blue", Delivered: "green", Cancelled: "grey" };
const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);
const Field = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink">{label}</span>{children}
    {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
  </label>
);
function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-plum" : "bg-pink-200"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}
function Modal({ title, onClose, children, side = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className={`fixed inset-0 z-50 flex bg-ink/40 ${side ? "justify-end" : "items-center justify-center p-4"}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={side ? "flex h-full w-full max-w-xl flex-col bg-white shadow-xl" : "max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"}>
        {!side && (
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
const SearchBox = ({ value, onChange, placeholder }) => (
  <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
    <Search size={16} />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
  </label>
);
const Select = ({ value, onChange, label, children }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink">{children}</select>
);
const StatCard = ({ label, value }) => <div className="rounded-2xl border border-pink-100 bg-white p-4"><p className="font-serif text-2xl font-semibold text-ink">{value}</p><p className="text-xs text-ink-muted">{label}</p></div>;
const StockPill = ({ p }) => { const s = stockState(p); return s === "out" ? <Pill tone="red">Out of stock</Pill> : s === "low" ? <Pill tone="amber">{totalStock(p)} left</Pill> : <span className="text-ink">{totalStock(p)}</span>; };

function Thumb({ p, cat, size = "h-11 w-11" }) {
  return p.images[0]
    ? <img src={imgSrc(p.images[0])} alt="" className={`${size} shrink-0 rounded-lg object-cover`} />
    : <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-lg`}>{cat?.icon || "🛍️"}</span>;
}

/* =====================================================================
   3. PRODUCT DRAWER
   ===================================================================== */
const SECTIONS = [{ key: "details", label: "Details" }, { key: "pricing", label: "Pricing & stock" }, { key: "options", label: "Options" }, { key: "images", label: "Images" }];

function ProductDrawer({ initial, isNew, cats, products, isAdmin, usedInOrders, onSave, onArchive, onDelete, onClose }) {
  const [d, setD] = useState(initial);
  const [section, setSection] = useState("details");
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const fileRef = useRef(null);
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const cat = cats.find((c) => c.id === d.categoryId);
  const hasOptions = d.variants.length > 0;
  const setVariant = (id, p) => set({ variants: d.variants.map((v) => (v.id === id ? { ...v, ...p } : v)) });
  const margin = isAdmin && d.cost > 0 && lowestPrice(d) > 0 ? Math.round(((lowestPrice(d) - d.cost) / lowestPrice(d)) * 100) : null;

  const makeSku = () => {
    const base = (cat?.name || "SKU").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    set({ sku: `${base}-${String(products.length + 1).padStart(3, "0")}` });
  };
  const addOptions = () => set({ variants: [{ id: uid(), label: "", sku: d.sku ? `${d.sku}-1` : "", price: d.price, stock: d.stock }] });
  const addVariant = () => set({ variants: [...d.variants, { id: uid(), label: "", sku: d.sku ? `${d.sku}-${d.variants.length + 1}` : "", price: d.variants[0]?.price ?? d.price, stock: 0 }] });
  const removeOptions = () => set({ price: d.variants[0]?.price ?? d.price, stock: d.variants[0]?.stock ?? d.stock, variants: [] });

  const addImages = async (files) => {
    const good = [];
    for (const f of files) {
      if (!f.type.startsWith("image/") || f.size > MAX_BYTES) { setErr(`${f.name} was skipped (images only, up to 5 MB).`); continue; }
      good.push(await readAsDataURL(f));
    }
    if (good.length) setD((x) => ({ ...x, images: [...x.images, ...good] }));
  };

  const save = () => {
    if (!d.name.trim()) { setSection("details"); return setErr("Enter the product name."); }
    if (!d.categoryId) { setSection("details"); return setErr("Choose a category."); }
    if (hasOptions && d.variants.some((v) => !v.label.trim())) { setSection("options"); return setErr("Give every option a name, e.g. a shade or length."); }
    const skus = [...(hasOptions ? d.variants.map((v) => v.sku) : [d.sku])].map((s) => s.trim().toLowerCase()).filter(Boolean);
    const taken = new Set(products.filter((p) => p.id !== d.id).flatMap((p) => [p.sku, ...p.variants.map((v) => v.sku)]).map((s) => String(s).trim().toLowerCase()).filter(Boolean));
    const dupe = skus.find((s, i) => taken.has(s) || skus.indexOf(s) !== i);
    if (dupe) { setSection(hasOptions ? "options" : "pricing"); return setErr(`SKU “${dupe}” is already used by another product or option.`); }
    onSave({ ...d, name: d.name.trim(), price: hasOptions ? lowestPrice(d) : Number(d.price) || 0, compareAt: Number(d.compareAt) || 0, cost: Number(d.cost) || 0, stock: Number(d.stock) || 0, reorderAt: Number(d.reorderAt) || 0,
      variants: d.variants.map((v) => ({ ...v, label: v.label.trim(), price: Number(v.price) || 0, stock: Number(v.stock) || 0 })) });
  };

  return (
    <Modal title={isNew ? "Add product" : d.name} onClose={onClose} side>
      <header className="flex items-center gap-3 border-b border-pink-100 p-4">
        <Thumb p={d} cat={cat} size="h-12 w-12" />
        <div className="min-w-0 flex-1"><h2 className="truncate font-serif text-xl font-semibold text-ink">{isNew ? "Add product" : d.name || "Product"}</h2><Pill tone={STATUS_TONE[d.status]}>{d.status}</Pill></div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>
      <nav role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-100 px-3">
        {SECTIONS.map((s) => <button key={s.key} role="tab" aria-selected={section === s.key} onClick={() => setSection(s.key)} className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${section === s.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{s.label}{s.key === "options" && hasOptions ? ` (${d.variants.length})` : ""}</button>)}
      </nav>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {section === "details" && (<>
          <Field label="Product name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. Body wave lace front wig" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category"><select value={d.categoryId} onChange={(e) => set({ categoryId: e.target.value })} className={inputCls}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></Field>
            <Field label="Brand"><input value={d.brand} onChange={(e) => set({ brand: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Description" hint="Shown on the product page."><textarea rows={3} value={d.desc} onChange={(e) => set({ desc: e.target.value })} className={inputCls} /></Field>
          {cat?.attrs.length > 0 && (
            <fieldset className="rounded-xl border border-pink-100 p-3">
              <legend className="px-1 text-xs font-medium text-ink">{cat.name} details</legend>
              <div className="grid gap-3 sm:grid-cols-2">{cat.attrs.map((a) => <Field key={a} label={a}><input value={d.attrs[a] || ""} onChange={(e) => set({ attrs: { ...d.attrs, [a]: e.target.value } })} className={inputCls} /></Field>)}</div>
            </fieldset>
          )}
          <Field label="Tags" hint="Separate with commas."><input value={d.tags.join(", ")} onChange={(e) => set({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })} className={inputCls} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Status"><select value={d.status} onChange={(e) => set({ status: e.target.value })} className={inputCls}><option>Active</option><option>Draft</option><option>Archived</option></select></Field>
            <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3 sm:mt-5"><span className="text-sm font-medium text-ink">Featured</span><Toggle on={d.featured} onChange={(v) => set({ featured: v })} label="Featured" /></div>
          </div>
        </>)}

        {section === "pricing" && (<>
          {hasOptions && <p className="rounded-xl bg-pink-50 px-4 py-3 text-xs text-ink-muted">This product has options, so price, SKU and stock are set per option on the Options tab. The shop shows “from {money(lowestPrice(d))}”.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Price (KES)"><input type="number" min="0" step="0.01" value={d.price} disabled={hasOptions} onChange={(e) => set({ price: e.target.value })} className={inputCls} /></Field>
            <Field label="Compare-at price (KES)" hint="Higher original price. Shows as a sale."><input type="number" min="0" step="0.01" value={d.compareAt} onChange={(e) => set({ compareAt: e.target.value })} className={inputCls} /></Field>
            {isAdmin && <Field label="Cost price (KES)" hint={margin !== null ? `Margin about ${margin}%` : "Only admins see this."}><input type="number" min="0" step="0.01" value={d.cost} onChange={(e) => set({ cost: e.target.value })} className={inputCls} /></Field>}
            <Field label="SKU"><span className="flex gap-2"><input value={d.sku} disabled={hasOptions} onChange={(e) => set({ sku: e.target.value })} className={inputCls} /><button type="button" onClick={makeSku} disabled={hasOptions} className="rounded-lg border border-pink-200 px-3 text-xs text-ink hover:bg-pink-50 disabled:opacity-40">Generate</button></span></Field>
            <Field label="In stock"><input type="number" min="0" value={hasOptions ? totalStock(d) : d.stock} disabled={hasOptions} onChange={(e) => set({ stock: e.target.value })} className={inputCls} /></Field>
            <Field label="Reorder at" hint="Flagged as low at or below this."><input type="number" min="0" value={d.reorderAt} onChange={(e) => set({ reorderAt: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Supplier"><input value={d.supplier} onChange={(e) => set({ supplier: e.target.value })} className={inputCls} /></Field>
          {Number(d.compareAt) > 0 && Number(d.compareAt) <= lowestPrice(d) && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Compare-at should be higher than the price to show as a sale.</p>}
        </>)}

        {section === "options" && (<>
          {!hasOptions ? (
            <div className="rounded-xl border border-dashed border-pink-300 p-6 text-center">
              <p className="text-sm text-ink">Does this come in different shades, sizes or lengths?</p>
              <p className="mt-1 text-xs text-ink-muted">Wigs by length, polish by shade, powder by colour. Each option gets its own price, SKU and stock.</p>
              <button onClick={addOptions} className={`${solidBtn} mt-3`}><Plus size={15} /> Add options</button>
            </div>
          ) : (<>
            <Field label="Option type"><input list="option-types" value={d.optionName} onChange={(e) => set({ optionName: e.target.value })} className={inputCls} /></Field>
            <datalist id="option-types">{OPTION_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead><tr className="text-xs text-ink-muted"><th className="pb-1 font-medium">{d.optionName || "Option"}</th><th className="pb-1 font-medium">SKU</th><th className="pb-1 font-medium">Price KES</th><th className="pb-1 font-medium">Stock</th><th /></tr></thead>
                <tbody>
                  {d.variants.map((v) => (
                    <tr key={v.id}>
                      <td className="py-1 pr-2"><input value={v.label} onChange={(e) => setVariant(v.id, { label: e.target.value })} aria-label="Option name" className={inputCls} /></td>
                      <td className="py-1 pr-2"><input value={v.sku} onChange={(e) => setVariant(v.id, { sku: e.target.value })} aria-label="Option SKU" className={inputCls} /></td>
                      <td className="w-24 py-1 pr-2"><input type="number" min="0" step="0.01" value={v.price} onChange={(e) => setVariant(v.id, { price: e.target.value })} aria-label="Option price" className={inputCls} /></td>
                      <td className="w-20 py-1 pr-2"><input type="number" min="0" value={v.stock} onChange={(e) => setVariant(v.id, { stock: e.target.value })} aria-label="Option stock" className={inputCls} /></td>
                      <td className="py-1"><button onClick={() => (d.variants.length > 1 ? set({ variants: d.variants.filter((x) => x.id !== v.id) }) : removeOptions())} aria-label="Remove option" className={iconBtn}><X size={15} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-2"><button onClick={addVariant} className={ghostBtn}><Plus size={14} className="mr-1 inline" />Add option</button><button onClick={removeOptions} className="rounded-full px-4 py-2 text-sm text-ink-muted hover:bg-pink-50">Remove all options</button></div>
          </>)}
        </>)}

        {section === "images" && (<>
          <p className="text-sm text-ink-muted">The first image is the main photo. JPG, PNG or WebP up to 5 MB.</p>
          <div className="grid grid-cols-3 gap-3">
            {d.images.map((src, i) => (
              <div key={i} className="group relative overflow-hidden rounded-xl border border-pink-100">
                <img src={imgSrc(src)} alt={`${d.name || "Product"} ${i + 1}`} className="aspect-square w-full object-cover" />
                {i === 0 && <span className="absolute left-1.5 top-1.5"><Pill tone="green">Main</Pill></span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 p-1 opacity-0 focus-within:opacity-100 group-hover:opacity-100">
                  <button disabled={i === 0} onClick={() => set({ images: [src, ...d.images.filter((_, j) => j !== i)] })} className="rounded px-1.5 py-0.5 text-xs text-ink hover:bg-pink-50 disabled:opacity-40">Make main</button>
                  <button onClick={() => set({ images: d.images.filter((_, j) => j !== i) })} aria-label="Remove image" className="rounded px-1.5 text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
            <button onClick={() => fileRef.current?.click()} className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-pink-200 text-sm text-ink-muted hover:bg-pink-50"><span className="text-center"><ImagePlus size={20} className="mx-auto mb-1" />Add images</span></button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addImages([...e.target.files]); e.target.value = ""; }} />
        </>)}

        {err && <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{err}</p>}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-pink-100 p-4">
        {!isNew && <button onClick={() => onArchive(initial)} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50">{initial.status === "Archived" ? <><RotateCcw size={14} /> Restore</> : <><Archive size={14} /> Archive</>}</button>}
        {!isNew && isAdmin && (confirmDel
          ? <span className="flex items-center gap-2 text-sm text-red-700">Delete?<button onClick={() => onDelete(initial)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white">Yes</button><button onClick={() => setConfirmDel(false)} className="px-2 text-xs text-ink-muted">No</button></span>
          : <button onClick={() => setConfirmDel(true)} disabled={usedInOrders} title={usedInOrders ? "This product is in past orders. Archive it instead." : "Delete permanently"} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={14} /> Delete</button>)}
        <span className="ml-auto flex gap-2"><button onClick={onClose} className={ghostBtn}>Cancel</button><button onClick={save} className={solidBtn}>{isNew ? "Add product" : "Save changes"}</button></span>
      </footer>
    </Modal>
  );
}

/* =====================================================================
   4. OTHER DIALOGS
   ===================================================================== */
function CategoryForm({ initial, isNew, cats, onSave, onClose }) {
  const [d, setD] = useState({ ...initial, attrsText: initial.attrs.join(", ") });
  const [err, setErr] = useState("");
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const save = () => {
    const name = d.name.trim();
    if (!name) return setErr("Enter a category name.");
    if (cats.some((c) => c.id !== d.id && norm(c.name) === norm(name))) return setErr("That category already exists.");
    const { attrsText, ...rest } = d;
    onSave({ ...rest, name, attrs: attrsText.split(",").map((a) => a.trim()).filter(Boolean) });
  };
  return (
    <Modal title={isNew ? "Add category" : "Edit category"} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium text-ink">Icon</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {EMOJI.map((e) => <button key={e} type="button" onClick={() => set({ icon: e })} aria-label={`Use ${e}`} className={`grid h-9 w-9 place-items-center rounded-lg border text-lg ${d.icon === e ? "border-plum bg-pink-50" : "border-pink-100 hover:bg-pink-50"}`}>{e}</button>)}
          </div>
        </div>
        <Field label="Name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. Hair extensions" /></Field>
        <Field label="Details to collect for products" hint="Comma separated. Products in this category will show these fields, e.g. Hair type, Length, Colour."><input value={d.attrsText} onChange={(e) => set({ attrsText: e.target.value })} className={inputCls} /></Field>
        <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3"><div><p className="text-sm font-medium text-ink">Show in shop</p><p className="text-xs text-ink-muted">Off hides the category and its products.</p></div><Toggle on={d.visible} onChange={(v) => set({ visible: v })} label="Show in shop" /></div>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Cancel</button><button onClick={save} className={solidBtn}>{isNew ? "Add category" : "Save changes"}</button></div>
    </Modal>
  );
}

function DeleteCategoryModal({ cat, count, others, onConfirm, onClose }) {
  const [target, setTarget] = useState(others[0]?.id || "");
  return (
    <Modal title={`Delete ${cat.name}?`} onClose={onClose}>
      {count > 0 ? (<><p className="text-sm text-ink-muted">{count} {count === 1 ? "product is" : "products are"} in this category. Choose where to move {count === 1 ? "it" : "them"}.</p>
        <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${inputCls} mt-3`} aria-label="Move products to">{others.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></>)
        : <p className="text-sm text-ink-muted">This category has no products. It will be removed from the shop.</p>}
      <div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Keep it</button><button disabled={count > 0 && !target} onClick={() => onConfirm(target)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">{count > 0 ? "Move and delete" : "Delete category"}</button></div>
    </Modal>
  );
}

function StockModal({ unit, onApply, onClose }) {
  const [mode, setMode] = useState("add");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState(STOCK_REASONS[0]);
  const [note, setNote] = useState("");
  const n = Number(qty) || 0;
  const after = mode === "add" ? unit.stock + n : mode === "remove" ? Math.max(0, unit.stock - n) : n;
  return (
    <Modal title="Adjust stock" onClose={onClose}>
      <p className="text-sm text-ink">{unit.label}</p>
      <p className="text-xs text-ink-muted">Currently {unit.stock} in stock</p>
      <div role="tablist" className="mt-3 flex rounded-full bg-pink-50 p-0.5 text-sm">
        {[["add", "Add"], ["remove", "Remove"], ["set", "Set to"]].map(([k, l]) => <button key={k} role="tab" aria-selected={mode === k} onClick={() => { setMode(k); if (k === "add") setReason(STOCK_REASONS[0]); if (k === "remove") setReason(STOCK_REASONS[1]); if (k === "set") setReason(STOCK_REASONS[3]); }} className={`flex-1 rounded-full py-1.5 font-medium ${mode === k ? "bg-white text-plum shadow-sm" : "text-ink-muted"}`}>{l}</button>)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Quantity"><input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} /></Field>
        <Field label="Reason"><select value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>{STOCK_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
      </div>
      <Field label="Note (optional)" className="mt-3"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} /></Field>
      <p className="mt-3 text-sm text-ink">New stock level: <strong>{after}</strong></p>
      <div className="mt-4 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Cancel</button><button onClick={() => onApply(unit, after, reason, note)} className={solidBtn}>Save adjustment</button></div>
    </Modal>
  );
}

function OrderDrawer({ o, onAdvance, onCancel, onClose }) {
  const sub = o.items.reduce((n, it) => n + it.qty * it.price, 0);
  const act = nextAction(o);
  return (
    <Modal title={`Order #${o.id}`} onClose={onClose} side>
      <header className="flex items-start justify-between gap-3 border-b border-pink-100 p-5">
        <div><h2 className="font-serif text-xl font-semibold text-ink">Order #{o.id}</h2><p className="mt-1 text-xs text-ink-muted">{fmtDate(o.date)} · {o.customer}</p></div>
        <div className="flex items-center gap-2"><Pill tone={STATUS_TONE[o.status]}>{o.status === "Delivered" && o.delivery !== "Delivery" ? "Collected" : o.status}</Pill><button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button></div>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
        <ul className="divide-y divide-pink-100">{o.items.map((it, i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="text-ink">{it.qty} × {it.name}</span><span className="text-ink">{money(it.qty * it.price)}</span></li>)}</ul>
        <dl className="space-y-1 border-t border-pink-100 pt-3">
          <div className="flex justify-between"><dt className="text-ink-muted">Items</dt><dd>{money(sub)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd>{o.shipping ? money(o.shipping) : "Free"}</dd></div>
          <div className="flex justify-between font-semibold text-ink"><dt>Total</dt><dd>{money(o.total)}</dd></div>
        </dl>
        <div className="rounded-xl bg-pink-50 p-3"><p className="text-xs font-medium text-ink">{o.delivery}</p><p className="text-ink-muted">{o.address || "Customer collects from the salon."}</p></div>
        {o.note && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{o.note}</p>}
      </div>
      {(act || ["Pending", "Packed"].includes(o.status)) && (
        <footer className="flex flex-wrap gap-2 border-t border-pink-100 p-4">
          {act && <button onClick={() => onAdvance(o)} className={solidBtn}>{act.label}</button>}
          {["Pending", "Packed"].includes(o.status) && <button onClick={() => onCancel(o)} className="rounded-full border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Cancel order</button>}
        </footer>
      )}
    </Modal>
  );
}

function CancelOrderModal({ o, onConfirm, onClose }) {
  const [restock, setRestock] = useState(o.items.some((it) => it.productId));
  return (
    <Modal title={`Cancel order #${o.id}?`} onClose={onClose}>
      <p className="text-sm text-ink-muted">{o.customer}’s order of {money(o.total)} will be marked cancelled. Remember to refund any payment through your payment provider.</p>
      {o.items.some((it) => it.productId) && <label className="mt-3 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Put the items back in stock</label>}
      <div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Keep order</button><button onClick={() => onConfirm(o, restock)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Cancel order</button></div>
    </Modal>
  );
}

/* =====================================================================
   5. TABS
   ===================================================================== */
function ProductsTab({ products, cats, orders, isAdmin, onEdit, onToggleStatus, onNew }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [st, setSt] = useState("live");
  const [stock, setStock] = useState("all");
  const catOf = (id) => cats.find((c) => c.id === id);
  const rows = products.filter((p) => {
    if (cat !== "all" && p.categoryId !== cat) return false;
    if (st === "live" && p.status === "Archived") return false;
    if (["Active", "Draft", "Archived"].includes(st) && p.status !== st) return false;
    if (stock === "low" && stockState(p) !== "low") return false;
    if (stock === "out" && stockState(p) !== "out") return false;
    return `${p.name} ${p.brand} ${p.sku} ${p.tags.join(" ")} ${p.variants.map((v) => `${v.label} ${v.sku}`).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase());
  });
  const live = products.filter((p) => p.status === "Active");
  const stats = [
    { label: "Active products", value: live.length },
    { label: "Low stock", value: live.filter((p) => stockState(p) === "low").length },
    { label: "Out of stock", value: live.filter((p) => stockState(p) === "out").length },
    ...(isAdmin ? [{ label: "Stock value at cost", value: money(products.filter((p) => p.status !== "Archived").reduce((n, p) => n + (p.variants.length ? p.variants.reduce((m, v) => m + v.stock, 0) : p.stock) * (p.cost || 0), 0)) }] : [{ label: "Categories", value: cats.length }]),
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, brand, SKU or tag…" />
          <Select value={cat} onChange={setCat} label="Category"><option value="all">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</Select>
          <Select value={st} onChange={setSt} label="Status"><option value="live">Active and draft</option><option value="Active">Active only</option><option value="Draft">Drafts</option><option value="Archived">Archived</option></Select>
          <Select value={stock} onChange={setStock} label="Stock"><option value="all">Any stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Product", "Category", "Price", "Stock", "Active", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No products match. <button onClick={onNew} className="font-medium text-plum hover:underline">Add a product</button></td></tr>}
              {rows.map((p) => {
                const c = catOf(p.categoryId);
                return (
                  <tr key={p.id} className={`hover:bg-pink-50/60 ${p.status === "Archived" ? "opacity-60" : ""}`}>
                    <td className="px-3 py-3"><div className="flex items-center gap-3"><Thumb p={p} cat={c} />
                      <div className="min-w-0"><p className="truncate font-medium text-ink">{p.name}{p.featured && <span className="ml-1.5 text-pink-500" title="Featured">★</span>}</p>
                        <p className="truncate text-xs text-ink-muted">{[p.brand, p.variants.length ? `${p.variants.length} ${(p.optionName || "option").toLowerCase()}s` : p.sku].filter(Boolean).join(" · ")}</p></div></div></td>
                    <td className="px-3 py-3 text-ink">{c ? `${c.icon} ${c.name}` : <span className="text-ink-muted">Uncategorised</span>}</td>
                    <td className="px-3 py-3 text-ink">{p.variants.length > 0 && <span className="text-xs text-ink-muted">from </span>}{money(lowestPrice(p))}{p.compareAt > lowestPrice(p) && <span className="ml-1.5 text-xs text-ink-muted line-through">{money(p.compareAt)}</span>}</td>
                    <td className="px-3 py-3"><StockPill p={p} /></td>
                    <td className="px-3 py-3">{p.status === "Archived" ? <Pill tone="grey">Archived</Pill> : <Toggle on={p.status === "Active"} onChange={() => onToggleStatus(p)} label={`${p.name} active`} />}</td>
                    <td className="px-3 py-3"><div className="flex justify-end"><button onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`} className={iconBtn}><Pencil size={15} /></button></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function OrdersTab({ orders, isAdmin, onOpen, onAdvance }) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const [dl, setDl] = useState("all");
  const rows = orders.filter((o) => (st === "all" || o.status === st) && (dl === "all" || o.delivery === dl)
    && `${o.id} ${o.customer}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const cutoff = addDays(-30);
  const stats = [
    { label: "To pack", value: orders.filter((o) => o.status === "Pending").length },
    { label: "To ship or collect", value: orders.filter((o) => o.status === "Packed").length },
    { label: "In transit", value: orders.filter((o) => o.status === "Shipped").length },
    ...(isAdmin ? [{ label: "Sales, last 30 days", value: money(orders.filter((o) => o.status !== "Cancelled" && o.date >= cutoff).reduce((n, o) => n + o.total, 0)) }] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search order number or customer…" />
          <Select value={st} onChange={setSt} label="Status"><option value="all">All status</option>{["Pending", "Packed", "Shipped", "Delivered", "Cancelled"].map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={dl} onChange={setDl} label="Delivery"><option value="all">Delivery and collection</option><option>Delivery</option><option>Collect in salon</option></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Order", "Customer", "Items", "Total", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No orders match these filters.</td></tr>}
              {rows.map((o) => { const a = nextAction(o); return (
                <tr key={o.id} onClick={() => onOpen(o)} className="cursor-pointer hover:bg-pink-50/60">
                  <td className="px-3 py-3 font-medium text-plum">#{o.id}<span className="ml-2 text-xs font-normal text-ink-muted">{fmtDate(o.date)}</span></td>
                  <td className="px-3 py-3 text-ink">{o.customer}<span className="block text-xs text-ink-muted">{o.delivery}</span></td>
                  <td className="px-3 py-3 text-ink-muted">{o.items.reduce((n, it) => n + it.qty, 0)} {o.items.reduce((n, it) => n + it.qty, 0) === 1 ? "item" : "items"}</td>
                  <td className="px-3 py-3 text-ink">{money(o.total)}</td>
                  <td className="px-3 py-3"><Pill tone={STATUS_TONE[o.status]}>{o.status === "Delivered" && o.delivery !== "Delivery" ? "Collected" : o.status}</Pill></td>
                  <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>{a && <button onClick={() => onAdvance(o)} className={`${smallBtn} bg-pink-100 text-pink-700 hover:bg-pink-200`}>{a.label}</button>}</td>
                </tr>); })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function CategoriesTab({ cats, products, onEdit, onMove, onToggle, onDelete }) {
  const count = (id) => products.filter((p) => p.categoryId === id).length;
  return (
    <Panel>
      <p className="mb-4 text-sm text-ink-muted">Group what you sell. Each category can ask for its own product details, such as length and lace type for wigs.</p>
      <ul className="space-y-2">
        {cats.length === 0 && <li className="py-8 text-center text-sm text-ink-muted">No categories yet. Add one before adding products.</li>}
        {cats.map((c, i) => (
          <li key={c.id} className={`flex items-center gap-3 rounded-xl border border-pink-100 px-3 py-2.5 ${c.visible ? "" : "bg-gray-50"}`}>
            <div className="flex flex-col"><button onClick={() => onMove(c.id, -1)} disabled={i === 0} aria-label={`Move ${c.name} up`} className={iconBtn}><ArrowUp size={14} /></button><button onClick={() => onMove(c.id, 1)} disabled={i === cats.length - 1} aria-label={`Move ${c.name} down`} className={iconBtn}><ArrowDown size={14} /></button></div>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-lg">{c.icon}</span>
            <div className="min-w-0 flex-1"><p className="truncate font-medium text-ink">{c.name}</p><p className="truncate text-xs text-ink-muted">{count(c.id)} {count(c.id) === 1 ? "product" : "products"} · {c.attrs.length ? `Asks for: ${c.attrs.join(", ")}` : "No extra details"}</p></div>
            <Toggle on={c.visible} onChange={() => onToggle(c)} label={`Show ${c.name} in shop`} />
            <button onClick={() => onEdit(c)} aria-label={`Edit ${c.name}`} className={iconBtn}><Pencil size={15} /></button>
            <button onClick={() => onDelete(c)} aria-label={`Delete ${c.name}`} className={iconBtn}><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function StockTab({ products, orders, log, onAdjust }) {
  const [q, setQ] = useState("");
  const [low, setLow] = useState(false);
  const rows = products.filter((p) => p.status !== "Archived").flatMap((p) => unitsOf(p).map((u) => ({ ...u, p, reserved: reservedOf(orders, p.id, u.vid) })))
    .filter((u) => (!low || u.stock <= u.p.reorderAt) && `${u.label} ${u.sku}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.stock <= a.p.reorderAt ? 0 : 1) - (b.stock <= b.p.reorderAt ? 0 : 1) || a.label.localeCompare(b.label));
  return (
    <div className="space-y-5">
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search product or SKU…" />
          <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Low stock only</label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Product", "SKU", "In stock", "Reserved", "Reorder at", "Supplier", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-ink-muted">Nothing to show.</td></tr>}
              {rows.map((u) => (
                <tr key={u.key} className="hover:bg-pink-50/60">
                  <td className="px-3 py-3 font-medium text-ink">{u.label}</td>
                  <td className="px-3 py-3 text-ink-muted">{u.sku || "—"}</td>
                  <td className="px-3 py-3">{u.stock <= 0 ? <Pill tone="red">0</Pill> : u.stock <= u.p.reorderAt ? <Pill tone="amber">{u.stock}</Pill> : <span className="text-ink">{u.stock}</span>}</td>
                  <td className="px-3 py-3 text-ink-muted">{u.reserved}</td>
                  <td className="px-3 py-3 text-ink-muted">{u.p.reorderAt}</td>
                  <td className="px-3 py-3 text-ink-muted">{u.p.supplier || "—"}</td>
                  <td className="px-3 py-3 text-right"><button onClick={() => onAdjust(u)} className={`${smallBtn} bg-pink-100 text-pink-700 hover:bg-pink-200`}>Adjust</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel>
        <h2 className="mb-3 font-serif text-lg font-semibold text-ink">Recent adjustments</h2>
        {log.length === 0 ? <p className="text-sm text-ink-muted">No adjustments yet.</p> : (
          <ul className="divide-y divide-pink-100 text-sm">{log.slice(0, 8).map((g) => <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-ink">{g.label} <span className="text-xs text-ink-muted">· {g.reason}{g.note ? `, ${g.note}` : ""}</span></span><span className="flex items-center gap-3"><Pill tone={g.delta >= 0 ? "green" : "amber"}>{g.delta >= 0 ? "+" : ""}{g.delta}</Pill><span className="text-xs text-ink-muted">{fmtDate(g.date)}</span></span></li>)}</ul>
        )}
      </Panel>
    </div>
  );
}

/* =====================================================================
   6. ROOT
   ===================================================================== */
const ShopManager = ({ role = "admin", tab = "products", setTab = () => {}, importedRows }) => {
  const isAdmin = role === "admin";
  const [cats, setCats] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [log, setLog] = useState([]);
  const [drawer, setDrawer] = useState(null);       // { draft, isNew }
  const [catForm, setCatForm] = useState(null);
  const [catDelete, setCatDelete] = useState(null);
  const [stockUnit, setStockUnit] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [toast, setToast] = useState("");

  const current = TABS.some((t) => t.key === tab) ? tab : "products";
  const openOrder = orders.find((o) => o.id === orderId);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  const reload = async () => {
    const [c, p, o, l] = await Promise.all([
      api.get("/admin/shop/categories"),
      api.get("/admin/shop/products", { query: { limit: 200 } }),
      api.get("/admin/shop/orders", { query: { limit: 200 } }),
      api.get("/admin/shop/stock/log"),
    ]);
    setCats(c.items || []);
    setProducts(p.items || []);
    setOrders(o.items || []);
    setLog(l.items || []);
  };

  useEffect(() => { reload().catch((err) => setToast(err.message || "Could not load the shop.")); }, []);

  /* Dev import: affects the tab you are on (memory only) */
  useEffect(() => {
    if (!importedRows?.length) return;
    if (current === "products") {
      const next = [...cats];
      const idFor = (label) => {
        const hit = next.find((c) => norm(c.name) === norm(label));
        if (hit) return hit.id;
        if (!label) return next[0]?.id || "";
        const c = { id: uid(), icon: "🛍️", name: label, visible: true, attrs: [] };
        next.push(c); return c.id;
      };
      const rows = importedRows.map((r) => productFromRow(r, idFor));
      setCats(next); setProducts(rows);
    } else if (current === "orders") setOrders(importedRows.map(orderFromRow));
    else if (current === "categories") {
      const next = importedRows.map((r) => ({ id: uid(), icon: pick(r, "icon", "emoji") || "🛍️", name: pick(r, "category", "name", "title") || "Unnamed", visible: !/^(no|false|0|hidden)$/i.test(pick(r, "visible")), attrs: [] }));
      setProducts((ps) => ps.map((p) => ({ ...p, categoryId: next.find((c) => norm(c.name) === norm(cats.find((o) => o.id === p.categoryId)?.name || ""))?.id || next[0]?.id || "" })));
      setCats(next);
    } else {
      let hits = 0;
      setProducts((ps) => ps.map((p) => {
        const r = importedRows.find((x) => { const k = norm(pick(x, "product", "name", "sku")); return k && (k === norm(p.name) || k === norm(p.sku)); });
        if (!r) return p;
        hits++;
        const inStock = pick(r, "instock", "stock", "qty");
        return { ...p, ...(inStock !== "" && !p.variants.length ? { stock: parseNum(inStock) } : {}), ...(pick(r, "reorderat", "reorder") !== "" ? { reorderAt: parseNum(pick(r, "reorderat", "reorder")) } : {}), ...(pick(r, "supplier") ? { supplier: pick(r, "supplier") } : {}) };
      }));
      setToast(`Stock import matched ${hits} of ${importedRows.length} rows`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  /* Products */
  const uploadImages = async (images) => {
    const kept = [];
    const fresh = [];
    for (const src of images || []) {
      if (String(src).startsWith("data:")) fresh.push(src);
      else kept.push(src);
    }
    if (fresh.length) {
      const fd = new FormData();
      for (const [i, src] of fresh.entries()) {
        const blob = await (await fetch(src)).blob();
        fd.append("images", blob, `photo-${i}.jpg`);
      }
      const up = await api.post("/admin/shop/uploads", fd);
      kept.push(...(up.urls || []));
    }
    return kept;
  };

  const saveProduct = async (rec) => {
    try {
      const images = await uploadImages(rec.images);
      const payload = { ...rec, images, categoryId: Number(rec.categoryId) };
      if (drawer.isNew) await api.post("/admin/shop/products", payload);
      else await api.put(`/admin/shop/products/${rec.id}`, payload);
      await reload();
      setToast(drawer.isNew ? `${rec.name} added${rec.status === "Draft" ? " as a draft" : ""}` : "Product saved"); setDrawer(null);
    } catch (err) { setToast(err.message || "Could not save that product."); }
  };
  const toggleStatus = async (p) => {
    try { await api.patch(`/admin/shop/products/${p.id}/status`, { status: p.status === "Active" ? "Draft" : "Active" }); await reload(); setToast(`${p.name} ${p.status === "Active" ? "hidden from shop" : "is now live"}`); }
    catch (err) { setToast(err.message || "Could not update that product."); }
  };
  const archive = async (p) => {
    const to = p.status === "Archived" ? "Draft" : "Archived";
    try { await api.patch(`/admin/shop/products/${p.id}/status`, { status: to }); await reload(); setToast(to === "Archived" ? `${p.name} archived` : `${p.name} restored as a draft`); setDrawer(null); }
    catch (err) { setToast(err.message || "Could not archive that product."); }
  };
  const deleteProduct = async (p) => {
    try { await api.delete(`/admin/shop/products/${p.id}`); await reload(); setToast(`${p.name} deleted`); setDrawer(null); }
    catch (err) { setToast(err.message || "Could not delete that product."); }
  };

  /* Categories */
  const saveCategory = async (rec) => {
    try {
      if (catForm.isNew) await api.post("/admin/shop/categories", rec);
      else await api.put(`/admin/shop/categories/${rec.id}`, rec);
      await reload();
      setToast(catForm.isNew ? `${rec.name} added` : "Category saved"); setCatForm(null);
    } catch (err) { setToast(err.message || "Could not save that category."); }
  };
  const moveCat = async (id, dir) => {
    try { await api.post(`/admin/shop/categories/${id}/move`, { direction: dir < 0 ? "up" : "down" }); await reload(); }
    catch (err) { setToast(err.message || "Could not move that category."); }
  };
  const confirmDeleteCat = async (target) => {
    try {
      await api.delete(`/admin/shop/categories/${catDelete.id}`, { query: target ? { moveTo: target } : undefined });
      await reload();
      setToast(`${catDelete.name} deleted`); setCatDelete(null);
    } catch (err) { setToast(err.message || "Could not delete that category."); }
  };

  /* Stock */
  const adjust = async (unit, after, reason, note) => {
    try {
      await api.post("/admin/shop/stock/adjust", { productId: unit.pid, variantId: unit.vid, mode: "set", quantity: after, reason, note });
      await reload();
      setStockUnit(null); setToast(`${unit.label}: ${after} in stock`);
    } catch (err) { setToast(err.message || "Could not update stock."); }
  };

  /* Orders */
  const advance = async (o) => {
    const a = nextAction(o); if (!a) return;
    try { await api.post(`/admin/shop/orders/${o.id}/advance`); await reload(); setToast(`Order #${o.number || o.id} ${a.to === "Delivered" && o.delivery !== "Delivery" ? "collected" : a.to.toLowerCase()}`); }
    catch (err) { setToast(err.message || "Could not update that order."); }
  };
  const cancelOrder = async (o, restock) => {
    try { await api.post(`/admin/shop/orders/${o.id}/cancel`, { restock }); await reload(); setCancelling(null); setOrderId(null); setToast(`Order #${o.number || o.id} cancelled${restock ? ", stock restored" : ""}`); }
    catch (err) { setToast(err.message || "Could not cancel that order."); }
  };

  const action = current === "products" ? <button onClick={() => setDrawer({ draft: blankProduct(cats[0]?.id), isNew: true })} className={solidBtn}><Plus size={16} /> Add product</button>
    : current === "categories" ? <button onClick={() => setCatForm({ draft: { id: uid(), icon: "🛍️", name: "", visible: true, attrs: [] }, isNew: true })} className={solidBtn}><Plus size={16} /> Add category</button> : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-serif text-3xl font-semibold text-ink">Shop</h1><p className="mt-1 text-sm text-ink-muted">Products, orders, categories and stock for everything you sell.</p></div>
        {action}
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => setTab(t.key)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label}{t.key === "orders" && orders.filter((o) => o.status === "Pending").length > 0 && <span className="ml-1.5 rounded-full bg-pink-200 px-1.5 text-xs text-plum-dark">{orders.filter((o) => o.status === "Pending").length}</span>}
          </button>
        ))}
      </div>

      {current === "products" && <ProductsTab products={products} cats={cats} orders={orders} isAdmin={isAdmin} onEdit={(p) => setDrawer({ draft: JSON.parse(JSON.stringify(p)), isNew: false })} onToggleStatus={toggleStatus} onNew={() => setDrawer({ draft: blankProduct(cats[0]?.id), isNew: true })} />}
      {current === "orders" && <OrdersTab orders={orders} isAdmin={isAdmin} onOpen={(o) => setOrderId(o.id)} onAdvance={advance} />}
      {current === "categories" && <CategoriesTab cats={cats} products={products} onEdit={(c) => setCatForm({ draft: { ...c }, isNew: false })} onMove={moveCat} onToggle={(c) => setCats((cs) => cs.map((x) => (x.id === c.id ? { ...x, visible: !x.visible } : x)))}
        onDelete={(c) => (cats.length > 1 || !products.some((p) => p.categoryId === c.id) ? setCatDelete(c) : setToast("Add another category first, then move these products."))} />}
      {current === "stock" && <StockTab products={products} orders={orders} log={log} onAdjust={setStockUnit} />}

      {drawer && <ProductDrawer key={drawer.draft.id} initial={drawer.draft} isNew={drawer.isNew} cats={cats} products={products} isAdmin={isAdmin} usedInOrders={inAnyOrder(orders, drawer.draft.id)} onSave={saveProduct} onArchive={archive} onDelete={deleteProduct} onClose={() => setDrawer(null)} />}
      {catForm && <CategoryForm key={catForm.draft.id} initial={catForm.draft} isNew={catForm.isNew} cats={cats} onSave={saveCategory} onClose={() => setCatForm(null)} />}
      {catDelete && <DeleteCategoryModal cat={catDelete} count={products.filter((p) => p.categoryId === catDelete.id).length} others={cats.filter((c) => c.id !== catDelete.id)} onConfirm={confirmDeleteCat} onClose={() => setCatDelete(null)} />}
      {stockUnit && <StockModal unit={stockUnit} onApply={adjust} onClose={() => setStockUnit(null)} />}
      {openOrder && !cancelling && <OrderDrawer o={openOrder} onAdvance={advance} onCancel={setCancelling} onClose={() => setOrderId(null)} />}
      {cancelling && <CancelOrderModal o={cancelling} onConfirm={cancelOrder} onClose={() => setCancelling(null)} />}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default ShopManager;