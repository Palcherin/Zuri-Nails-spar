/**
 * Nail spa admin: ONE shell file, permanent sidebar, no router needed.
 *
 * FILE LAYOUT (Vite)
 *   src/admin/AdminDashboard.jsx      <- this file
 *   src/admin/pages/Bookings.jsx      <- optional page files (see "PLUG IN A PAGE FILE")
 *
 * NAVIGATION MODEL
 *   URL hash = #section or #section/tab   (e.g. #bookings, #shop/orders)
 *   go("shop", "orders") is the only navigation call used in this file.
 *   Refresh, Back/Forward and bookmarks all work with no <Routes>.
 *
 * PLUG IN A PAGE FILE (two ways, pick either)
 *   A) Automatic: create src/admin/pages/<Name>.jsx with a default export.
 *      The name is matched (case-insensitive) against each item's `names` below,
 *      with optional "Page"/"Manager" suffix: Bookings.jsx, BookingManager.jsx, BookingsPage.jsx ...
 *   B) Manual: add a loader to PAGES:  bookings: () => import("./pages/MyBookings")
 *   Your page receives: { go, role, item, tab, setTab, importedRows }
 *   Until a file exists, a skeleton page is shown. A crashing page file shows an error card
 *   (with the file path) instead of taking the whole admin down.
 *
 * IMPORT A DATA FILE (dev tools strip at the top of every page)
 *   Click "Import data" and choose a .json (array of objects) or .csv to fill that page/tab
 *   with test rows. Skeleton tables show them; your page files get them as `importedRows`.
 *   Held in memory only. Hide the strip in production by setting DEV_TOOLS = false.
 *
 * Needs: react, lucide-react, Vite, Tailwind v3 with tokens blush/rose/plum/ink/line + serif/sans.
 */
import { Component, Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  LayoutGrid, CalendarDays, Users, Sparkles, Image as ImageIcon, ShoppingBag, Star, UserCog,
  Wallet, BarChart3, Settings, HelpCircle, Search, Bell, Plus, ChevronRight, TrendingUp,
  TrendingDown, Pencil, AlertTriangle, LogOut, MoreHorizontal, CalendarPlus, PackagePlus,
  ImagePlus, UserPlus, ArrowUpRight, Upload, X,
} from "lucide-react";
import { api, API_URL, logout as clearSession, useAuth } from "./sections/adminApi.jsx";

const DEV_TOOLS = import.meta.env.DEV; // set to true to keep the dev strip in production

/* =====================================================================
   1. PAGE FILES: auto-discovery + manual overrides
   ===================================================================== */
// Lazy glob: finds every file in ./pages (path is relative to THIS file)
const discovered = import.meta.glob("./pages/*.{jsx,tsx,js}");
const byName = Object.fromEntries(
  Object.entries(discovered).map(([path, loader]) => [
    path.split("/").pop().replace(/\.\w+$/, "").toLowerCase(),
    { path, loader },
  ])
);

// Manual overrides (win over auto-discovery). Example:
//   bookings: () => import("./pages/MyBookingsScreen"),
const PAGES = {};

const lazyCache = {};
function resolvePage(item) {
  const manual = PAGES[item.key];
  const candidates = item.names.flatMap((n) => [n, n + "manager", n + "page"]);
  const auto = candidates.map((c) => byName[c]).find(Boolean);
  const loader = manual || auto?.loader;
  if (!loader) return null;
  lazyCache[item.key] ??= { Comp: lazy(loader), src: manual ? `PAGES.${item.key}` : auto.path };
  return lazyCache[item.key];
}

/** Catches a crash in one page file so the sidebar and every other page keep working. */
class PageBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <Panel title="This page file failed to load">
        <p className="text-sm text-ink-muted">File: <code className="rounded bg-pink-50 px-1.5 py-0.5">{this.props.src}</code></p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">{String(error.message || error)}</pre>
        <p className="mt-3 text-xs text-ink-muted">Check that the file has a default export and that its imports resolve. Fix it and this page reloads automatically.</p>
        <button onClick={() => this.setState({ error: null })} className="mt-4 rounded-full border border-pink-200 px-4 py-2 text-sm hover:bg-pink-50">Try again</button>
      </Panel>
    );
  }
}

/* =====================================================================
   2. IMPORT HELPERS (json / csv -> array of row objects)
   ===================================================================== */
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

function parseCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== "")) rows.push(row);
  const [head = [], ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ""])));
}

async function readImportFile(file) {
  const text = await file.text();
  if (/\.json$/i.test(file.name)) {
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : Object.values(data).find(Array.isArray);
    if (!arr) throw new Error("JSON must be an array of objects");
    return arr;
  }
  if (/\.csv$/i.test(file.name)) return parseCsv(text);
  throw new Error("Use a .json or .csv file");
}

// Match a column label to a row key ("Last visit" ~ last_visit); fall back to position
const cellValue = (row, col, i) => {
  const k = Object.keys(row).find((x) => norm(x) === norm(col));
  const v = k !== undefined ? row[k] : Object.values(row)[i];
  return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "");
};

/* =====================================================================
   3. NAVIGATION + PAGE CONFIG
   ===================================================================== */
const STAFF = ["admin", "staff"];
const ADMIN = ["admin"];
const BRAND = { name: "Lumière Nail Spa", initial: "L" };

const NAV = [
  { group: "Overview", items: [
    { key: "dashboard", label: "Dashboard", icon: LayoutGrid, roles: STAFF, names: ["dashboard", "dashboardhome"] },
  ]},
  { group: "Salon", items: [
    { key: "bookings", label: "Bookings", icon: CalendarDays, roles: STAFF, names: ["bookings", "booking"], keywords: "appointments calendar walk-in waitlist" },
    { key: "customers", label: "Customers", icon: Users, roles: STAFF, names: ["customers", "customer"], keywords: "clients profiles allergies" },
    { key: "services", label: "Services", icon: Sparkles, roles: ADMIN, names: ["services", "service"], keywords: "treatments prices menu add-ons" },
    { key: "inspo", label: "Inspos", icon: ImageIcon, roles: ADMIN, names: ["inspos", "inspo"], keywords: "nail art photos designs gallery" },
    { key: "reviews", label: "Reviews", icon: Star, roles: STAFF, names: ["reviews", "review"], keywords: "ratings feedback testimonials" },
  ]},
  { group: "Shop", items: [
    { key: "shop", label: "Shop", icon: ShoppingBag, roles: STAFF, names: ["shop", "shopmanager"], keywords: "products orders stock inventory categories" },
  ]},
  { group: "Business", items: [
    { key: "staff", label: "Staff", icon: UserCog, roles: ADMIN, names: ["staff"], keywords: "team technicians schedules time off" },
    { key: "payments", label: "Payments", icon: Wallet, roles: ADMIN, names: ["payments", "payment"], keywords: "deposits invoices money payouts" },
    { key: "reports", label: "Reports", icon: BarChart3, roles: ADMIN, names: ["reports", "report"], keywords: "analytics revenue insights" },
  ]},
];
const FOOTER = [
  { key: "settings", label: "Settings", icon: Settings, roles: ADMIN, names: ["settings"], keywords: "opening hours deposits notifications team roles integrations business profile" },
  { key: "help", label: "Help", icon: HelpCircle, roles: STAFF, names: ["help", "helpcentre"] },
];
const ALL = [
  ...NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group }))),
  ...FOOTER.map((i) => ({ ...i, group: "Account" })),
];

/* Skeleton pages. Each section has tabs; each tab is a table / calendar / grid / cards. */
const T = (key, label, extra = {}) => ({ key, label, type: "table", ...extra });
const SECTIONS = {
  bookings: { desc: "Everything about appointments: schedule, walk-ins, waitlist and history.", action: "New booking", icon: CalendarPlus, tabs: [
    T("upcoming", "Upcoming", { columns: ["Time", "Customer", "Service", "Staff", "Status"], filters: ["Today", "All staff", "All status"] }),
    T("calendar", "Calendar", { type: "calendar" }),
    T("waitlist", "Waitlist", { columns: ["Customer", "Service", "Preferred time", "Added", "Status"], filters: ["All services"] }),
    T("past", "Past", { columns: ["Date", "Customer", "Service", "Staff", "Amount"], filters: ["Last 30 days", "All staff"] }),
  ]},
  customers: { desc: "Client profiles, allergy notes and visit history.", action: "Add customer", icon: UserPlus, tabs: [
    T("all", "All customers", { columns: ["Customer", "Phone", "Visits", "Spent", "Last visit"], filters: ["All"] }),
    T("due", "Due back", { columns: ["Customer", "Usual rebook", "Last service", "Due in", "Contact"], filters: ["Next 7 days"] }),
    T("flagged", "Allergy flags", { columns: ["Customer", "Allergy / note", "Added by", "Updated"], filters: [] }),
  ]},
  services: { desc: "Your treatment menu, durations, prices and add-ons.", action: "Add service", icon: Plus, tabs: [
    T("menu", "Services", { columns: ["Service", "Category", "Duration", "Price", "Active"], filters: ["All categories", "Active"] }),
    T("categories", "Categories", { columns: ["Category", "Services", "Order", "Visible"], filters: [] }),
    T("addons", "Add-ons", { columns: ["Add-on", "Extra time", "Price", "Active"], filters: [] }),
  ]},
  inspo: { desc: "Nail art photos shown to clients on your site.", action: "Upload inspo", icon: ImagePlus, tabs: [
    T("all", "All", { type: "grid" }), T("published", "Published", { type: "grid" }), T("drafts", "Drafts", { type: "grid" }),
  ]},
  reviews: { desc: "Moderate, reply to and publish customer reviews.", action: null, tabs: [
    T("pending", "Pending", { columns: ["Customer", "Rating", "Review", "Date", "Action"], filters: ["All ratings"] }),
    T("published", "Published", { columns: ["Customer", "Rating", "Review", "Date", "Reply"], filters: ["All ratings"] }),
    T("flagged", "Flagged", { columns: ["Customer", "Rating", "Reason", "Date", "Action"], filters: [] }),
  ]},
  shop: { desc: "Run your online shop: products, orders, categories and stock.", action: "Add product", icon: PackagePlus, tabs: [
    T("products", "Products", { columns: ["Product", "SKU", "Price", "Stock", "Status"], filters: ["All categories", "In stock"] }),
    T("orders", "Orders", { columns: ["Order", "Customer", "Items", "Total", "Status"], filters: ["All status", "Last 30 days"] }),
    T("categories", "Categories", { columns: ["Category", "Products", "Order", "Visible"], filters: [] }),
    T("stock", "Stock", { columns: ["Product", "In stock", "Reserved", "Reorder at", "Supplier"], filters: ["Low stock"] }),
  ]},
  staff: { desc: "Team members, working hours and time off.", action: "Invite staff", icon: UserPlus, tabs: [
    T("team", "Team", { columns: ["Name", "Role", "Services", "Status"], filters: ["All roles"] }),
    T("schedules", "Schedules", { columns: ["Name", "Mon–Fri hours", "Weekend", "Next change"], filters: [] }),
    T("timeoff", "Time off", { columns: ["Name", "From", "To", "Reason", "Status"], filters: [] }),
  ]},
  payments: { desc: "Card payments, deposits and payouts.", action: null, tabs: [
    T("transactions", "Transactions", { columns: ["Date", "Customer", "For", "Method", "Amount"], filters: ["This month", "All methods"] }),
    T("deposits", "Deposits", { columns: ["Booking", "Customer", "Amount", "Paid", "Status"], filters: ["Outstanding"] }),
    T("payouts", "Payouts", { columns: ["Date", "Reference", "Amount", "Status"], filters: [] }),
  ]},
  reports: { desc: "Revenue, busiest times, best sellers and retention.", action: null, tabs: [
    T("revenue", "Revenue", { type: "cards", cards: [{ title: "Revenue by month" }, { title: "Services vs shop" }] }),
    T("bookings", "Bookings", { type: "cards", cards: [{ title: "Busiest days" }, { title: "No-shows & cancellations" }] }),
    T("customers", "Customers", { type: "cards", cards: [{ title: "New vs returning" }, { title: "Rebooking rate" }] }),
  ]},
  settings: { desc: "Business details, opening hours, booking rules and who can do what.", action: null, tabs: [
    T("general", "Business profile", { type: "cards", cards: [{ title: "Business profile" }, { title: "Address" }] }),
    T("hours", "Opening hours", { type: "cards", cards: [{ title: "Weekly hours" }, { title: "Closures & holidays" }] }),
    T("booking", "Booking & deposits", { type: "cards", cards: [{ title: "Booking rules" }, { title: "Deposits" }] }),
    T("notifications", "Notifications", { type: "cards", cards: [{ title: "Messages to customers" }, { title: "Alerts to you" }] }),
    T("team", "Team & access", { type: "cards", cards: [{ title: "Team members" }, { title: "Roles" }] }),
    T("integrations", "Integrations & data", { type: "cards", cards: [{ title: "Integrations" }, { title: "Your data" }] }),
  ]},
  help: { desc: "How to get around, and how to plug in your own page files.", action: null, tabs: [
    T("guide", "Guide", { type: "cards", cards: [
      { title: "Getting around", lines: [
        "The left sidebar is always visible: click any item to open that area.",
        "Press Ctrl/⌘ + K and type a page or tab name (try “orders” or “allergy”), then Enter.",
        "Inside a page, use the tabs under the title. The address updates (e.g. #shop/orders), so Back works.",
        "Use the breadcrumb to step back up. Dashboard cards and links are shortcuts to the same pages.",
      ]},
      { title: "Plug in your own page", lines: [
        "Create src/admin/pages/Bookings.jsx with a default export; it replaces the skeleton automatically.",
        "Props you receive: go, role, item, tab, setTab, importedRows.",
        "Or register it by hand in PAGES for a custom file name.",
      ]},
      { title: "Import test data", lines: [
        "In development a “Dev” strip sits at the top of every page.",
        "Click Import data and pick a .json array or a .csv with a header row.",
        "Columns are matched by name, so “Last visit” matches last_visit.",
      ]},
    ]}),
  ]},
};

const resolveTab = (key, tab) => {
  const tabs = SECTIONS[key]?.tabs || [];
  return tabs.find((t) => t.key === tab) || tabs[0];
};

/* =====================================================================
   4. UI ATOMS
   ===================================================================== */
const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>
    {(title || action) && (
      <header className="mb-4 flex items-center justify-between gap-3">
        {title && <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>}
        {action}
      </header>
    )}
    {children}
  </section>
);

const Pill = ({ children, tone = "pink" }) => {
  const tones = { pink: "bg-pink-100 text-pink-700", green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-600", blue: "bg-sky-50 text-sky-700", amber: "bg-amber-50 text-amber-700" };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
};
const STATUS_TONE = { Done: "green", Confirmed: "blue", Pending: "amber", Packed: "amber", Shipped: "blue", Delivered: "green", Cancelled: "red", "No-show": "red", Published: "green", Draft: "amber", flagged: "amber", published: "green", pending: "amber" };
const money = (n, currency = "KES") => `${currency} ${Number(n || 0).toLocaleString("en-KE")}`;
const mediaUrl = (src) => {
  if (!src) return "";
  if (/^https?:/i.test(src)) return src;
  return API_URL.replace(/\/api$/, "") + (src.startsWith("/") ? src : `/${src}`);
};
const initials = (name) => String(name || "AD").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "AD";

const TextAction = ({ onClick, children }) => (
  <button onClick={onClick} className="text-sm font-medium text-plum hover:text-pink-600 hover:underline">{children}</button>
);
const PrimaryButton = ({ icon: Icon = Plus, onClick, children }) => (
  <button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark">
    <Icon size={16} /> {children}
  </button>
);
const Bar = ({ w = "w-24" }) => <span className={`block h-3 rounded-full bg-pink-100 ${w}`} />;

/* =====================================================================
   5. DASHBOARD HOME (live data from /api/admin/dashboard)
   ===================================================================== */
const SERVICE_COLORS = ["#A63F5D", "#F472B6", "#FBCFE8", "#F9A8D4"];
const SERVICE_DOTS = ["bg-plum", "bg-pink-400", "bg-pink-200", "bg-pink-300"];
const Empty = ({ children }) => <p className="py-8 text-center text-sm text-ink-muted">{children}</p>;

function Hero({ go, name, summary }) {
  const h = new Date().getHours();
  const greeting = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const actions = [
    { label: "New booking", icon: CalendarPlus, to: ["bookings"] },
    { label: "Walk-in", icon: UserPlus, to: ["bookings"] },
    { label: "Add product", icon: PackagePlus, to: ["shop", "products"] },
    { label: "Upload inspo", icon: ImagePlus, to: ["inspo"] },
  ];
  const line = summary
    ? `${summary.bookingsToday} booking${summary.bookingsToday === 1 ? "" : "s"} today · ${summary.ordersToPack} shop order${summary.ordersToPack === 1 ? "" : "s"} to pack · ${summary.reviewsToApprove} review${summary.reviewsToApprove === 1 ? "" : "s"} to approve`
    : "Loading today’s salon numbers…";
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pink-200/80 via-rose to-pink-50 p-6 lg:p-8">
      <span className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-pink-300/30" />
      <span className="pointer-events-none absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-white/40" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-plum">
          {new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" })}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">{greeting}, {name || "Admin"}</h1>
        <p className="mt-1 text-sm text-ink-muted">{line}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {actions.map(({ label, icon: Icon, to }) => (
            <button key={label} onClick={() => go(...to)} className="inline-flex items-center gap-2 rounded-full border border-pink-200 bg-white/80 px-4 py-2 text-sm font-medium text-ink backdrop-blur hover:bg-white hover:text-plum">
              <Icon size={16} className="text-pink-500" /> {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCards({ go, stats, currency }) {
  const cards = [
    { key: "bookingsToday", label: "Bookings today", go: ["bookings"], icon: CalendarDays, format: (v) => String(v ?? 0) },
    { key: "revenueMonth", label: "Revenue this month", go: ["payments"], icon: Wallet, format: (v) => money(v, currency) },
    { key: "shopOrders", label: "Shop orders", go: ["shop", "orders"], icon: ShoppingBag, format: (v) => String(v ?? 0) },
    { key: "newCustomers", label: "New customers", go: ["customers"], icon: Users, format: (v) => String(v ?? 0) },
  ].filter((c) => stats?.[c.key] !== null);
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {cards.map(({ key, label, go: to, icon: Icon, format }) => {
        const row = stats?.[key];
        const delta = row?.delta;
        const up = (delta ?? 0) >= 0;
        return (
          <button key={key} onClick={() => go(...to)} className="group rounded-2xl border border-pink-100 bg-white p-4 text-left shadow-sm shadow-pink-100/40 transition hover:-translate-y-0.5 hover:border-pink-300">
            <div className="flex items-start justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-pink-100 text-pink-600"><Icon size={18} /></span>
              {delta != null && delta !== 0 && <Pill tone={up ? "green" : "red"}><span className="inline-flex items-center gap-1">{up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(delta)}%</span></Pill>}
            </div>
            <p className="mt-4 font-serif text-3xl font-semibold text-ink">{row ? format(row.value) : "—"}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-muted">{label} <ArrowUpRight size={14} className="opacity-0 transition group-hover:opacity-100" /></p>
          </button>
        );
      })}
    </div>
  );
}

function RevenueChart({ rows, currency }) {
  const months = rows || [];
  const max = Math.max(1, ...months.flatMap((m) => [Number(m.services) || 0, Number(m.shop) || 0]));
  return (
    <Panel title="Revenue" action={<Pill>Last 6 months</Pill>} className="h-full">
      <div className="mb-3 flex gap-4 text-xs text-ink">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-plum" />Services</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pink-300" />Shop</span>
      </div>
      {months.length === 0 ? <Empty>No revenue recorded yet.</Empty> : (
        <>
          <div className="flex h-52 items-end justify-between gap-3 border-b border-pink-100 px-2">
            {months.map((m) => (
              <div key={m.month} className="flex h-full flex-1 items-end justify-center gap-1" title={`${m.label}: ${money(m.services, currency)} services, ${money(m.shop, currency)} shop`}>
                <div style={{ height: `${((Number(m.services) || 0) / max) * 100}%`, background: "#A63F5D" }} className="w-3 rounded-t-full" />
                <div style={{ height: `${((Number(m.shop) || 0) / max) * 100}%`, background: "#F9A8D4" }} className="w-3 rounded-t-full" />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between px-2 text-xs text-ink-muted">{months.map((m) => <span key={m.month} className="flex-1 text-center">{m.label}</span>)}</div>
        </>
      )}
    </Panel>
  );
}

function TodaysBookings({ go, rows }) {
  const list = rows || [];
  return (
    <Panel title="Today’s bookings" action={<TextAction onClick={() => go("bookings", "calendar")}>Calendar</TextAction>} className="h-full">
      {list.length === 0 ? <Empty>No bookings today.</Empty> : (
        <ul className="space-y-2">
          {list.map((b) => (
            <li key={b.id} className={`flex items-start gap-3 rounded-xl border px-3 py-3 ${b.highlight ? "border-pink-300 bg-pink-50" : "border-pink-100 bg-blush/60"}`}>
              <span className="w-11 pt-0.5 text-sm font-semibold text-ink">{b.time}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">{b.customer} <Pill tone={STATUS_TONE[b.statusLabel] || "pink"}>{b.statusLabel}</Pill></p>
                <p className="truncate text-xs text-ink-muted">{b.service}{b.staff ? ` · ${b.staff}` : ""}</p>
                {b.note && <p className="mt-1 inline-flex items-center gap-1 text-xs text-red-700"><AlertTriangle size={12} /> {b.note}</p>}
              </div>
              <button onClick={() => go("bookings")} className="rounded-lg p-1.5 text-ink-muted hover:bg-white" aria-label="Edit booking"><Pencil size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function OrdersTable({ go, rows, currency }) {
  const list = rows || [];
  return (
    <Panel title="Recent shop orders" action={<TextAction onClick={() => go("shop", "orders")}>View all</TextAction>} className="h-full">
      {list.length === 0 ? <Empty>No shop orders yet.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Order", "Customer", "Items", "Total", "Status"].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100 text-ink">
              {list.map((o) => (
                <tr key={o.id} className="hover:bg-pink-50/60">
                  <td className="px-3 py-3 font-medium"><button onClick={() => go("shop", "orders")} className="text-plum hover:underline">#{o.number || o.id}</button></td>
                  <td className="px-3 py-3">{o.customer}</td>
                  <td className="px-3 py-3 text-ink-muted">{o.items} {o.items === 1 ? "item" : "items"}</td>
                  <td className="px-3 py-3">{money(o.total, currency)}</td>
                  <td className="px-3 py-3"><Pill tone={STATUS_TONE[o.statusLabel] || "pink"}>{o.statusLabel}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function LowStock({ go, rows }) {
  const list = rows || [];
  return (
    <Panel title="Low stock" action={<TextAction onClick={() => go("shop", "stock")}>Stock</TextAction>} className="h-full">
      {list.length === 0 ? <Empty>No products are running low.</Empty> : (
        <ul className="divide-y divide-pink-100">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-pink-100 to-pink-200" />
              <button onClick={() => go("shop", "products")} className="flex-1 text-left text-sm text-ink hover:underline">{p.name}</button>
              <Pill tone={p.left <= 2 ? "red" : "amber"}>{p.left} left</Pill>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function TopServices({ go, data }) {
  const items = data?.items || [];
  let cursor = 0;
  const stops = items.map((item, i) => {
    const start = cursor;
    cursor += Number(item.share) || 0;
    return `${SERVICE_COLORS[i % SERVICE_COLORS.length]} ${start}% ${cursor}%`;
  });
  return (
    <Panel title="Top services" action={<TextAction onClick={() => go("services")}>Services</TextAction>} className="h-full">
      {items.length === 0 ? <Empty>No booked services in the last 30 days.</Empty> : (
        <div className="flex flex-col items-center gap-5">
          <div className="grid h-32 w-32 place-items-center rounded-full" style={{ background: `conic-gradient(${stops.join(", ")})` }}>
            <div className="grid h-20 w-20 place-items-center rounded-full bg-white text-center"><div><p className="font-serif text-xl font-semibold text-ink">{data.total}</p><p className="text-[11px] text-ink-muted">Bookings</p></div></div>
          </div>
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink">
            {items.map((item, i) => <li key={item.name} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${SERVICE_DOTS[i % SERVICE_DOTS.length]}`} />{item.name}</li>)}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function LatestReviews({ go, rows }) {
  const list = rows || [];
  return (
    <Panel title="Latest reviews" action={<TextAction onClick={() => go("reviews")}>Moderate</TextAction>} className="h-full">
      {list.length === 0 ? <Empty>No reviews posted yet.</Empty> : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id} className="rounded-xl bg-blush/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">{r.name}</span>
                <span className="flex text-pink-500">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={13} className={i < r.rating ? "fill-current" : "text-pink-200"} />)}</span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">{r.text}</p>
              {r.images?.[0] && <img src={mediaUrl(r.images[0])} alt="" className="mt-2 h-16 w-16 rounded-lg object-cover" />}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function InspoPreview({ go, rows }) {
  const list = rows || [];
  return (
    <Panel title="Inspos" action={<TextAction onClick={() => go("inspo")}>Manage</TextAction>} className="h-full">
      {list.length === 0 ? <Empty>No inspo photos uploaded yet.</Empty> : (
        <div className="grid grid-cols-3 gap-3">
          {list.map((p) => (
            <button key={p.id} onClick={() => go("inspo")} className="relative aspect-square overflow-hidden rounded-xl bg-pink-100" title={p.title}>
              {p.image ? <img src={mediaUrl(p.image)} alt={p.title || "Inspo"} className="h-full w-full object-cover" /> : null}
              {p.status && p.status !== "Published" && <span className="absolute left-1.5 top-1.5"><Pill tone="amber">{p.status}</Pill></span>}
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}

function DashboardHome({ go, data, error, loading, onRetry, name }) {
  const currency = data?.business?.currency || "KES";
  if (error) {
    return (
      <Panel title="Dashboard could not load">
        <p className="text-sm text-ink-muted">{error}</p>
        <button onClick={onRetry} className="mt-4 rounded-full border border-pink-200 px-4 py-2 text-sm hover:bg-pink-50">Try again</button>
      </Panel>
    );
  }
  if (loading && !data) return <div className="h-64 animate-pulse rounded-2xl bg-pink-100/60" />;
  return (
    <div className="space-y-6">
      <Hero go={go} name={name} summary={data?.summary} />
      <StatCards go={go} stats={data?.stats} currency={currency} />
      <div className="grid gap-6 xl:grid-cols-3"><div className="xl:col-span-2">{data?.revenue ? <RevenueChart rows={data.revenue} currency={currency} /> : <Panel title="Revenue"><Empty>Revenue is visible to admins.</Empty></Panel>}</div><TodaysBookings go={go} rows={data?.todaysBookings} /></div>
      <div className="grid gap-6 xl:grid-cols-3"><div className="xl:col-span-2"><OrdersTable go={go} rows={data?.recentOrders} currency={currency} /></div><LowStock go={go} rows={data?.lowStock} /></div>
      <div className="grid gap-6 lg:grid-cols-3"><TopServices go={go} data={data?.topServices} /><LatestReviews go={go} rows={data?.latestReviews} /><InspoPreview go={go} rows={data?.inspos} /></div>
    </div>
  );
}

/* =====================================================================
   6. SKELETON SECTION PAGE (title, tabs, toolbar, table / calendar / grid / cards)
   ===================================================================== */
function CalendarSkeleton() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const slots = ["09:00", "11:00", "13:00", "15:00", "17:00"];
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[720px] grid-cols-[56px_repeat(7,1fr)] text-xs">
        <span />
        {days.map((d) => <span key={d} className="pb-2 text-center font-medium text-ink-muted">{d}</span>)}
        {slots.map((s, r) => (
          <div key={s} className="contents">
            <span className="pr-2 pt-1 text-right text-ink-muted">{s}</span>
            {days.map((d, c) => (
              <div key={d} className="h-16 border-l border-t border-pink-100 p-1">
                {(r + c) % 4 === 0 && <div className="h-full rounded-lg bg-pink-100" />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionPage({ item, tab, go, imported }) {
  const cfg = SECTIONS[item.key];
  const t = resolveTab(item.key, tab);
  const [q, setQ] = useState("");
  useEffect(() => setQ(""), [item.key, t.key]);

  let rows = imported?.rows;
  if (rows && q.trim()) rows = rows.filter((r) => Object.values(r).join(" ").toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">{item.label}</h1>
          <p className="mt-1 text-sm text-ink-muted">{cfg.desc}</p>
        </div>
        {cfg.action && <PrimaryButton icon={cfg.icon}>{cfg.action}</PrimaryButton>}
      </div>

      {cfg.tabs.length > 1 && (
        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
          {cfg.tabs.map((x) => (
            <button key={x.key} role="tab" aria-selected={x.key === t.key} onClick={() => go(item.key, x.key)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${x.key === t.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
              {x.label}
            </button>
          ))}
        </div>
      )}

      {t.type === "cards" ? (
        <div className="grid gap-5 md:grid-cols-2">
          {t.cards.map((c) => (
            <Panel key={c.title} title={c.title}>
              {c.lines ? (
                <ul className="list-disc space-y-2 pl-5 text-sm text-ink">{c.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              ) : (
                <div className="space-y-3"><Bar w="w-2/3" /><Bar w="w-1/2" /><Bar w="w-3/4" /></div>
              )}
            </Panel>
          ))}
        </div>
      ) : t.type === "grid" ? (
        <Panel>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => <div key={i} className="aspect-[4/5] rounded-2xl bg-gradient-to-br from-pink-100 via-rose to-pink-200" />)}
          </div>
        </Panel>
      ) : t.type === "calendar" ? (
        <Panel><CalendarSkeleton /></Panel>
      ) : (
        <Panel>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
              <Search size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" placeholder={`Search ${t.label.toLowerCase()}…`} />
            </label>
            {t.filters.map((f) => <button key={f} className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink hover:bg-pink-50">{f}</button>)}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="bg-pink-50 text-xs text-ink-muted">
                  {t.columns.map((c) => <th key={c} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{c}</th>)}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-100">
                {rows
                  ? rows.slice(0, 50).map((r, ri) => (
                      <tr key={ri} className="hover:bg-pink-50/60">
                        {t.columns.map((c, i) => <td key={c} className="px-3 py-3 text-ink">{cellValue(r, c, i)}</td>)}
                        <td className="px-3 py-3 text-ink-muted"><MoreHorizontal size={16} /></td>
                      </tr>
                    ))
                  : Array.from({ length: 6 }).map((_, r) => (
                      <tr key={r} className="animate-pulse">
                        {t.columns.map((c, i) => <td key={c} className="px-3 py-4"><Bar w={i === 0 ? "w-32" : "w-20"} /></td>)}
                        <td className="px-3 py-4 text-ink-muted"><MoreHorizontal size={16} /></td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-ink-muted">
            {rows ? `Showing ${Math.min(rows.length, 50)} of ${rows.length} imported rows` : "No data yet. Connect your API, or import a file with the Dev strip above."}
          </p>
        </Panel>
      )}
    </div>
  );
}

/* =====================================================================
   7. DEV STRIP: page source status + import a data file
   ===================================================================== */
function DevStrip({ expected, src, imported, onImport, onClear }) {
  const input = useRef(null);
  const [err, setErr] = useState("");
  useEffect(() => setErr(""), [expected]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { onImport({ name: file.name, rows: await readImportFile(file) }); setErr(""); }
    catch (x) { setErr(x.message || "Could not read file"); }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-dashed border-pink-300 bg-pink-50/70 px-3 py-2 text-xs text-ink-muted">
      <span className="font-semibold uppercase tracking-wider text-plum">Dev</span>
      <span className="flex items-center gap-1.5">
        <span className={`h-2 w-2 rounded-full ${src ? "bg-emerald-500" : "bg-pink-300"}`} />
        {src ? <>Page file: <code>{src}</code></> : <>Skeleton page. Add <code>{expected}</code> to replace it</>}
      </span>
      <span className="ml-auto flex flex-wrap items-center gap-2">
        {err && <span className="text-red-600">{err}</span>}
        {imported && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-ink">
            {imported.name} · {imported.rows.length} rows
            <button onClick={onClear} aria-label="Remove imported file"><X size={12} /></button>
          </span>
        )}
        <button onClick={() => input.current?.click()} className="inline-flex items-center gap-1.5 rounded-full border border-pink-300 bg-white px-3 py-1 font-medium text-plum hover:bg-pink-50">
          <Upload size={12} /> Import data
        </button>
        <input ref={input} type="file" accept=".json,.csv" hidden onChange={onFile} />
      </span>
    </div>
  );
}

/* =====================================================================
   8. NAVIGATION UI: permanent sidebar, jump search, topbar, breadcrumb
   ===================================================================== */
/* Always visible. Full width (labels) from lg up, icon rail below lg. Never hides. */
function Sidebar({ active, go, role, onLogout, badges = {} }) {
  const can = (i) => i.roles.includes(role);
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter(can) })).filter((g) => g.items.length);
  const footer = FOOTER.filter(can);

  const Item = ({ i, quiet }) => {
    const on = active === i.key;
    const badge = badges[i.key];
    return (
      <button
        onClick={() => go(i.key)}
        title={i.label}
        aria-label={i.label}
        aria-current={on ? "page" : undefined}
        className={`relative flex w-full items-center justify-center gap-3 rounded-xl py-2.5 text-sm transition lg:justify-start lg:px-3 ${
          on ? "bg-gradient-to-r from-plum to-pink-500 font-medium text-white shadow-sm shadow-pink-300"
             : quiet ? "text-ink-muted hover:bg-white/80 hover:text-ink" : "font-medium text-ink hover:bg-white/80"}`}
      >
        <i.icon size={20} className="shrink-0" />
        <span className="hidden flex-1 text-left lg:inline">{i.label}</span>
        {badge > 0 && (
          <>
            <span className={`hidden rounded-full px-2 py-0.5 text-xs font-semibold lg:inline ${on ? "bg-white/25 text-white" : "bg-pink-200 text-plum-dark"}`}>{badge}</span>
            <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-pink-500 ring-2 ring-pink-100 lg:hidden" />
          </>
        )}
      </button>
    );
  };

  return (
    <aside className="sticky top-0 z-30 flex h-screen w-[68px] shrink-0 flex-col overflow-y-auto border-r border-pink-100 bg-gradient-to-b from-pink-100 via-rose to-pink-50 px-2.5 py-5 lg:w-64 lg:px-4">
      <button onClick={() => go("dashboard")} className="mb-6 flex items-center justify-center gap-2 lg:justify-start lg:px-2" aria-label="Go to dashboard">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-plum to-pink-500 font-serif text-white">{BRAND.initial}</span>
        <span className="hidden text-left font-serif text-lg font-semibold leading-tight text-ink lg:inline">{BRAND.name}</span>
      </button>

      <nav className="flex-1 space-y-4" aria-label="Main">
        {groups.map((g, gi) => (
          <div key={g.group}>
            <p className="mb-1 hidden px-3 text-[11px] font-semibold uppercase tracking-wider text-plum/70 lg:block">{g.group}</p>
            {gi > 0 && <div className="mx-2 mb-2 border-t border-pink-200 lg:hidden" />}
            <div className="space-y-1">{g.items.map((i) => <Item key={i.key} i={i} />)}</div>
          </div>
        ))}
      </nav>

      <div className="mt-6 space-y-1 border-t border-pink-200 pt-4">
        {footer.map((i) => <Item key={i.key} i={i} quiet />)}
        <button onClick={onLogout} title="Log out" aria-label="Log out" className="flex w-full items-center justify-center gap-3 rounded-xl py-2.5 text-sm text-ink-muted hover:bg-white/80 hover:text-ink lg:justify-start lg:px-3">
          <LogOut size={20} className="shrink-0" /><span className="hidden lg:inline">Log out</span>
        </button>
      </div>
    </aside>
  );
}

/** Jump search: finds pages AND tabs ("Shop › Orders"). Ctrl/Cmd+K focuses it, Enter opens the first match. */
function QuickJump({ targets, go }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const term = q.trim().toLowerCase();
  const results = term ? targets.filter((t) => `${t.label} ${t.keywords || ""}`.toLowerCase().includes(term)).slice(0, 8) : [];
  const pick = (t) => { go(t.key, t.tab); setQ(""); setOpen(false); ref.current?.blur(); };

  return (
    <div className="relative max-w-md flex-1">
      <label className="flex items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
        <Search size={16} />
        <input ref={ref} value={q} placeholder="Jump to a page or tab…"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
          onKeyDown={(e) => { if (e.key === "Enter" && results[0]) pick(results[0]); if (e.key === "Escape") ref.current?.blur(); }}
          className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
        <kbd className="hidden rounded border border-pink-200 bg-white px-1.5 text-[10px] sm:block">Ctrl K</kbd>
      </label>
      {open && term && (
        <ul className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-pink-100 bg-white shadow-lg shadow-pink-200/50">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-ink-muted">No matching page</li>}
          {results.map((t) => (
            <li key={t.key + (t.tab || "")}>
              <button onMouseDown={(e) => { e.preventDefault(); pick(t); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-pink-50">
                <t.icon size={16} className="text-pink-500" />
                <span className="flex-1 text-ink">{t.label}</span>
                <span className="text-xs text-ink-muted">{t.group}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Topbar({ targets, go, name, alerts }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-pink-100 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
      <QuickJump targets={targets} go={go} />
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <button onClick={() => go("bookings")} className="hidden rounded-full border border-pink-200 px-4 py-2 text-sm text-ink hover:bg-pink-50 md:inline-flex">Walk-in</button>
        <span className="hidden sm:block"><PrimaryButton icon={Plus} onClick={() => go("bookings")}>New booking</PrimaryButton></span>
        <button onClick={() => go("bookings")} className="relative rounded-full p-2 text-ink hover:bg-pink-50" aria-label="Notifications"><Bell size={18} />{alerts > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-pink-500" />}</button>
        <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-pink-200 to-pink-300 text-sm font-semibold text-plum-dark">{initials(name)}</div>
      </div>
    </header>
  );
}

function Breadcrumb({ item, tab, go }) {
  if (item.key === "dashboard") return null;
  const t = SECTIONS[item.key]?.tabs.length > 1 ? resolveTab(item.key, tab) : null;
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
      <button onClick={() => go("dashboard")} className="hover:text-plum">Dashboard</button>
      <ChevronRight size={12} /><span>{item.group}</span>
      <ChevronRight size={12} />
      {t ? <button onClick={() => go(item.key)} className="hover:text-plum">{item.label}</button> : <span className="font-medium text-ink">{item.label}</span>}
      {t && (<><ChevronRight size={12} /><span className="font-medium text-ink">{t.label}</span></>)}
    </nav>
  );
}

/* =====================================================================
   9. ROOT
   ===================================================================== */
const parseHash = () => {
  const [key = "", tab = ""] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { key, tab };
};

export default function AdminDashboard({ role: roleProp = "admin", onLogout }) {
  const { user, role: authRole } = useAuth();
  const role = String(authRole || roleProp || "admin").toLowerCase();
  const displayName = user?.name || user?.email?.split("@")[0] || "Admin";
  const items = ALL.filter((i) => i.roles.includes(role));
  const [loc, setLoc] = useState(parseHash);
  const [imports, setImports] = useState({}); // { "shop/orders": { name, rows } }
  const [dash, setDash] = useState(null);
  const [dashErr, setDashErr] = useState("");
  const [dashLoading, setDashLoading] = useState(true);

  const loadDash = () => {
    setDashLoading(true);
    setDashErr("");
    api.get("/admin/dashboard")
      .then((data) => { setDash(data); setDashErr(""); })
      .catch((err) => setDashErr(err.message || "Could not load the dashboard."))
      .finally(() => setDashLoading(false));
  };

  const handleLogout = () => {
    clearSession();
    if (onLogout) onLogout();
    else window.location.assign("/admin/login");
  };

  useEffect(() => {
    const onHash = () => setLoc(parseHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const item = items.find((i) => i.key === loc.key) || items[0];
  const tabKey = resolveTab(item.key, loc.tab)?.key || "";
  const importKey = `${item.key}/${tabKey}`;
  const imported = imports[importKey];

  useEffect(() => { window.scrollTo(0, 0); }, [item.key]);
  useEffect(() => { loadDash(); }, [item.key === "dashboard"]);

  // The single navigation function: go("shop", "orders")
  const go = (key, tab) => { window.location.hash = tab ? `${key}/${tab}` : key; };

  // Everything the jump search can open: each page plus each of its tabs
  const targets = items.flatMap((i) => {
    const tabs = SECTIONS[i.key]?.tabs || [];
    return [
      { key: i.key, label: i.label, icon: i.icon, group: i.group, keywords: i.keywords },
      ...(tabs.length > 1 ? tabs.map((t) => ({ key: i.key, tab: t.key, label: `${i.label} › ${t.label}`, icon: i.icon, group: i.group, keywords: i.keywords })) : []),
    ];
  });

  const plug = resolvePage(item);
  const expected = `./pages/${item.names[0][0].toUpperCase()}${item.names[0].slice(1)}.jsx`;
  const pageProps = { go, role, item, tab: tabKey, setTab: (t) => go(item.key, t), importedRows: imported?.rows };

  return (
    <div className="flex min-h-screen bg-gradient-to-b from-pink-50/70 to-blush font-sans text-ink">
      <Sidebar active={item.key} go={go} role={role} onLogout={handleLogout} badges={dash?.badges || {}} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar targets={targets} go={go} name={displayName} alerts={(dash?.badges?.bookings || 0) + (dash?.badges?.reviews || 0) + (dash?.badges?.shop || 0)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">
          <Breadcrumb item={item} tab={loc.tab} go={go} />
          {DEV_TOOLS && (
            <DevStrip expected={expected} src={plug?.src} imported={imported}
              onImport={(data) => setImports((s) => ({ ...s, [importKey]: data }))}
              onClear={() => setImports(({ [importKey]: _drop, ...rest }) => rest)} />
          )}
          {plug ? (
            <PageBoundary resetKey={importKey} src={plug.src}>
              <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-pink-100/60" />}>
                <plug.Comp {...pageProps} />
              </Suspense>
            </PageBoundary>
          ) : item.key === "dashboard" ? (
            <DashboardHome go={go} data={dash} error={dashErr} loading={dashLoading} onRetry={loadDash} name={displayName} />
          ) : (
            <SectionPage item={item} tab={tabKey} go={go} imported={imported} />
          )}
        </main>
      </div>
    </div>
  );
}