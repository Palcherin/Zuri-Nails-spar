/**
 * Promotion manager: discounts and offers, the campaigns that announce them, and who used them.
 *
 * PUT THIS FILE AT: next to ShopManager.jsx (same folder).
 * Picked up automatically if your dashboard shell uses the name list ["promotions", "promotionmanager"].
 *
 * Props from the shell: { role, tab, setTab, importedRows }
 * It also works on its own: without a setTab prop it keeps its own tab state.
 *
 * NOT CONNECTED TO THE BACKEND YET. All data below is sample data held in memory, so changes
 * reset when the page reloads. Replace SEED_OFFERS / SEED_CAMPAIGNS / SEED_REDEMPTIONS and the
 * setOffers / setCampaigns / setRedemptions calls with your API later. Campaign "sending" is
 * pretend: nothing is delivered until you connect WhatsApp, SMS or email sending.
 *
 * TABS (keys match SECTIONS.promotions in AdminDashboard.jsx): offers, campaigns, redemptions
 *
 * OFFERS
 *   Four kinds: Percentage off, Amount off (KES), Bundle price (e.g. manicure + pedicure for one price)
 *   and Free add-on (e.g. free nail art with an acrylic set).
 *   Each offer sets what it applies to (all services, whole categories or chosen services), who can use
 *   it (everyone, new clients, returning clients, win-back, VIP, birthday month), an optional promo code,
 *   dates, days of the week and a time window (e.g. weekday mornings), and limits (total uses, uses per
 *   customer, minimum spend, can it be combined with other offers).
 *   Status is worked out from the dates and the switch:
 *     Draft (not published), Scheduled (starts later), Active, Paused (switched off) and Ended.
 *   Delete is only allowed for offers nobody has used (admins). Otherwise end the offer.
 *
 * CAMPAIGNS
 *   A message about an offer to a group of customers by WhatsApp, SMS or email. Save as a draft, send now
 *   or schedule it. "Share on WhatsApp" opens WhatsApp with the message ready to send.
 *
 * REDEMPTIONS
 *   Every time an offer was used. Staff can record an in-salon use by hand; limits are checked.
 *   Money totals and deleting offers are admin-only (role === "admin").
 *
 * DEV IMPORT (Dev strip in the shell, held in memory only)
 *   Offers: Name, Type (percent or amount), Value, Code, Start, End   (added as drafts)
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Search, X, Trash2, Copy, MessageCircle, AlertTriangle } from "lucide-react";

/* =====================================================================
   1. CONSTANTS + HELPERS
   ===================================================================== */
const STUDIO = "Lumière Nail Spa";
const TABS = [
  { key: "offers", label: "Offers" },
  { key: "campaigns", label: "Campaigns" },
  { key: "redemptions", label: "Redemptions" },
];
const CATEGORIES = ["Nails", "Lashes", "Makeup", "Brows"];
const SERVICES = [
  { name: "Gel manicure", price: 1500, cat: "Nails" },
  { name: "Gel pedicure", price: 2500, cat: "Nails" },
  { name: "Builder gel extensions", price: 3000, cat: "Nails" },
  { name: "Acrylic full set", price: 3500, cat: "Nails" },
  { name: "Nail art, per set", price: 800, cat: "Nails" },
  { name: "Classic lash set", price: 3500, cat: "Lashes" },
  { name: "Hybrid lash set", price: 4500, cat: "Lashes" },
  { name: "Lash lift and tint", price: 3000, cat: "Lashes" },
  { name: "Soft glam makeup", price: 3500, cat: "Makeup" },
  { name: "Bridal day makeup", price: 12000, cat: "Makeup" },
  { name: "Brow shape and tint", price: 1500, cat: "Brows" },
];
const OFFER_TYPES = {
  percent: "Percentage off",
  amount: "Amount off (KES)",
  bundle: "Bundle price",
  addon: "Free add-on",
};
const RULE_AUDIENCES = [
  { id: "everyone", label: "Everyone" },
  { id: "new", label: "New clients (first visit)" },
  { id: "returning", label: "Returning clients" },
  { id: "winback", label: "Clients not seen in 60+ days" },
  { id: "vip", label: "VIP clients" },
  { id: "birthday", label: "Birthday month" },
];
// Sample group sizes. In the real version these come from the Customers data.
const CAMPAIGN_AUDIENCES = [
  { id: "all", label: "All customers", count: 186 },
  { id: "clients", label: "Clients who have visited", count: 121 },
  { id: "new", label: "New customers this month", count: 18 },
  { id: "winback", label: "Not seen in 60+ days", count: 34 },
  { id: "vip", label: "VIP clients", count: 12 },
  { id: "enquiries", label: "Enquiries not yet booked", count: 27 },
];
const CHANNELS = ["WhatsApp", "SMS", "Email"];
const USE_CHANNELS = ["Online booking", "In salon", "Shop"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300 disabled:bg-gray-50 disabled:text-ink-muted";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";
const iconBtn = "rounded-lg p-1.5 text-ink-muted hover:bg-pink-50 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30";
const smallBtn = "rounded-full px-2.5 py-1 text-xs font-medium";
const linkBtn = "inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-pink-50";

const uid = () => Math.random().toString(36).slice(2, 9);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const kes = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => toISO(new Date());
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISO(d); };
const fmtDate = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const clock = (t) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`; };
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};
const priceOf = (name) => SERVICES.find((s) => s.name === name)?.price || 0;
const labelOf = (list, id) => list.find((x) => x.id === id)?.label || id;

/* ---- offer helpers ---- */
const blankOffer = () => ({
  id: uid(), name: "", desc: "", type: "percent", value: 10, addon: "Nail art, per set", scope: "all", categories: [], services: [], audience: "everyone",
  code: "", minSpend: 0, maxUses: 0, perCustomer: 1, stackable: false, start: today(), end: "", days: [], from: "", to: "", state: "Draft", onSite: false, banner: "", createdAt: today(),
});
const statusOf = (o) => (o.state === "Draft" ? "Draft" : o.state === "Paused" ? "Paused" : o.state === "Ended" || (o.end && o.end < today()) ? "Ended" : o.start > today() ? "Scheduled" : "Active");
const STATUS_TONE = { Active: "green", Scheduled: "blue", Paused: "amber", Draft: "grey", Ended: "grey", Sent: "green" };
const badgeText = (o) => (o.type === "percent" ? `${o.value}% off` : o.type === "amount" ? `${kes(o.value)} off` : o.type === "bundle" ? `Bundle ${kes(o.value)}` : `Free ${o.addon.toLowerCase()}`);
const scopeText = (o) => (o.type === "bundle" ? o.services.join(" + ") || "No services chosen" : o.scope === "all" ? "All services" : o.scope === "category" ? o.categories.join(", ") || "No category chosen" : o.services.length === 1 ? o.services[0] : `${o.services.length} services`);
const daysText = (days) => {
  if (!days.length || days.length === 7) return "Every day";
  const on = DAY_ORDER.filter((d) => days.includes(d));
  const runs = [];
  let run = [];
  on.forEach((d) => {
    if (run.length && DAY_ORDER.indexOf(d) === DAY_ORDER.indexOf(run[run.length - 1]) + 1) run.push(d);
    else { if (run.length) runs.push(run); run = [d]; }
  });
  if (run.length) runs.push(run);
  return runs.map((r) => (r.length > 2 ? `${DAY_NAMES[r[0]]} to ${DAY_NAMES[r[r.length - 1]]}` : r.map((d) => DAY_NAMES[d]).join(", "))).join(", ");
};
const whenText = (o) => `${daysText(o.days)}${o.from && o.to ? `, ${clock(o.from)} to ${clock(o.to)}` : ""}`;
const datesText = (o) => `${fmtDate(o.start)} to ${o.end ? fmtDate(o.end) : "no end date"}`;
const discountFor = (o, amount) => {
  const a = Number(amount) || 0;
  if (o.type === "percent") return Math.round((a * Number(o.value)) / 100);
  if (o.type === "amount") return Math.min(Number(o.value) || 0, a);
  if (o.type === "bundle") return Math.max(0, a - (Number(o.value) || 0));
  return priceOf(o.addon);
};
const bundleSum = (o) => o.services.reduce((n, s) => n + priceOf(s), 0);
const exampleText = (o) => {
  if (o.type === "bundle") return o.services.length < 2 ? "Choose at least two services for the bundle." : `${o.services.join(" + ")} normally ${kes(bundleSum(o))}. Bundle price ${kes(o.value)}, saving ${kes(Math.max(0, bundleSum(o) - o.value))}.`;
  if (o.type === "addon") return `${o.addon} (${kes(priceOf(o.addon))}) is free with the chosen services.`;
  const svc = o.scope === "services" && o.services.length ? o.services[0] : "Acrylic full set";
  const p = priceOf(svc);
  const dis = discountFor(o, p);
  return `${svc} is ${kes(p)}. The customer pays ${kes(p - dis)} and saves ${kes(dis)}.`;
};
const usesOf = (reds, offerId) => reds.filter((r) => r.offerId === offerId).length;
const makeCode = (o, offers) => {
  const base = (o.name.replace(/[^a-z0-9 ]/gi, "").trim().split(/\s+/)[0] || "OFFER").toUpperCase().slice(0, 8);
  let code = `${base}${o.type === "percent" ? o.value : ""}`;
  const taken = new Set(offers.filter((x) => x.id !== o.id).map((x) => x.code));
  while (taken.has(code)) code = `${base}${Math.floor(10 + Math.random() * 90)}`;
  return code;
};

/* ---- sample data (replace with API) ---- */
const O = (id, name, o = {}) => ({ ...blankOffer(), id, name, state: "Live", createdAt: addDays(-40), ...o });
const SEED_OFFERS = [
  O("o1", "First visit welcome", { desc: "A thank-you for trying us for the first time.", type: "percent", value: 15, audience: "new", code: "WELCOME15", start: addDays(-60), perCustomer: 1, onSite: true, banner: "15% off your first visit" }),
  O("o2", "Mani and pedi combo", { desc: "Gel manicure and gel pedicure together for one price.", type: "bundle", value: 3500, scope: "services", services: ["Gel manicure", "Gel pedicure"], start: addDays(-30), end: addDays(30), perCustomer: 0, onSite: true, banner: "Mani + pedi for KES 3,500" }),
  O("o3", "Weekday morning treat", { desc: "Quieter mornings, a little cheaper.", type: "amount", value: 300, scope: "category", categories: ["Nails"], days: [1, 2, 3, 4], from: "09:00", to: "12:00", start: addDays(-20), perCustomer: 0, stackable: false }),
  O("o4", "Free nail art with acrylics", { desc: "Add a set of nail art on us.", type: "addon", addon: "Nail art, per set", scope: "services", services: ["Acrylic full set"], code: "ART4FREE", start: addDays(5), end: addDays(20), maxUses: 30, perCustomer: 1, onSite: true, banner: "Free nail art with any acrylic set" }),
  O("o5", "Festive lash offer", { desc: "10% off all lash sets over the festive season.", type: "percent", value: 10, scope: "category", categories: ["Lashes"], start: addDays(-70), end: addDays(-10), code: "LASH10", perCustomer: 0 }),
  O("o6", "Refer a friend", { desc: "KES 500 off for you and your friend.", type: "amount", value: 500, audience: "returning", code: "FRIEND500", start: addDays(-45), perCustomer: 3, minSpend: 2000, state: "Paused" }),
  O("o7", "Valentine glam", { desc: "Makeup and lashes for the big night.", type: "percent", value: 20, scope: "category", categories: ["Makeup", "Lashes"], start: addDays(40), end: addDays(46), state: "Draft", code: "LOVE20" }),
];
const R = (id, days, offerId, customer, amount, discount, channel, ref) => ({ id, date: addDays(days), offerId, customer, amount, discount, channel, ref });
const SEED_REDEMPTIONS = [
  R("r1", -2, "o1", "Grace Mwende", 1500, 225, "Online booking", "ZR-4K7P2M"),
  R("r2", -3, "o2", "Amina Hassan", 4000, 500, "In salon", "ZR-8H2Q5N"),
  R("r3", -5, "o3", "Zawadi Kahindi", 1500, 300, "Online booking", "ZR-3T9W6B"),
  R("r4", -6, "o1", "Joy Chebet", 2500, 375, "Online booking", "ZR-7C4D8F"),
  R("r5", -8, "o2", "Mercy Wanjiku", 4000, 500, "In salon", ""),
  R("r6", -9, "o3", "Esther Mutua", 3000, 300, "In salon", ""),
  R("r7", -12, "o6", "Naomi Barasa", 3500, 500, "Online booking", "ZR-2M5R9V"),
  R("r8", -14, "o1", "Halima Juma", 2500, 375, "Online booking", "ZR-6J3L7X"),
  R("r9", -22, "o3", "Faith Achieng", 3500, 300, "In salon", ""),
  R("r10", -35, "o5", "Wambui Njoroge", 4500, 450, "Online booking", "ZR-9P8S4C"),
  R("r11", -41, "o5", "Amina Hassan", 3500, 350, "In salon", ""),
  R("r12", -50, "o6", "Zawadi Kahindi", 3000, 500, "Online booking", "ZR-5Y2K6D"),
];
const C = (id, name, o = {}) => ({ id, name, offerId: "", channel: "WhatsApp", audience: "all", message: "", status: "Draft", sendAt: "", sentCount: 0, createdAt: addDays(-10), ...o });
const SEED_CAMPAIGNS = [
  C("m1", "Welcome offer announcement", { offerId: "o1", channel: "WhatsApp", audience: "all", status: "Sent", sendAt: addDays(-20), sentCount: 128, message: `Hi {name}! Welcome to ${STUDIO}. Enjoy 15% off your first visit with code WELCOME15. Book now!` }),
  C("m2", "We miss you", { offerId: "o2", channel: "WhatsApp", audience: "winback", status: "Scheduled", sendAt: addDays(3), message: `Hi {name}, it has been a while! Our mani + pedi combo is KES 3,500 until ${fmtDate(addDays(30))}. Book your next visit at ${STUDIO}.` }),
  C("m3", "Valentine glam teaser", { offerId: "o7", channel: "SMS", audience: "clients", status: "Draft", message: `Hi {name}, 20% off makeup and lashes is coming soon at ${STUDIO}. Reply to book early.` }),
];

const defaultMessage = (o) => `Hi {name}! ${o.name}: ${badgeText(o).toLowerCase()}${o.scope !== "all" || o.type === "bundle" ? ` on ${scopeText(o).toLowerCase()}` : ""}${o.code ? ` with code ${o.code}` : ""}${o.end ? `, until ${fmtDate(o.end)}` : ""}. Book your visit at ${STUDIO}!`;
const renderMessage = (m, name = "Amina") => m.replace(/\{name\}/g, name);

/* ---- import rows ---- */
const offerFromRow = (r) => {
  const type = /^amount|^kes|^fixed/i.test(pick(r, "type")) ? "amount" : "percent";
  const toDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  return { ...blankOffer(), name: pick(r, "name", "offer", "title") || "Imported offer", type, value: Number(pick(r, "value", "amount", "discount").replace(/[^0-9.]/g, "")) || 10,
    code: pick(r, "code").toUpperCase().replace(/[^A-Z0-9]/g, ""), start: toDate(pick(r, "start", "from")) || today(), end: toDate(pick(r, "end", "to")) };
};

/* =====================================================================
   2. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700", red: "bg-red-50 text-red-600", blue: "bg-sky-50 text-sky-700" };
const Pill = ({ tone = "pink", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);
const Field = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink">{label}</span>{children}
    {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
  </label>
);
function Toggle({ on, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-plum" : "bg-pink-200"}`}>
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
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
  </label>
);
const Select = ({ value, onChange, label, children }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink">{children}</select>
);
const StatCard = ({ label, value }) => <div className="rounded-2xl border border-pink-100 bg-white p-4"><p className="font-serif text-2xl font-semibold text-ink">{value}</p><p className="text-xs text-ink-muted">{label}</p></div>;
const Chip = ({ on, onClick, children }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`${smallBtn} border ${on ? "border-plum bg-pink-100 text-plum-dark" : "border-pink-200 bg-white text-ink-muted hover:bg-pink-50"}`}>{children}</button>
);
const Empty = ({ children }) => <p className="rounded-xl border border-dashed border-pink-200 px-3 py-6 text-center text-sm text-ink-muted">{children}</p>;
const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/* =====================================================================
   3. OFFER DRAWER
   ===================================================================== */
const SECTIONS = [{ key: "offer", label: "Offer" }, { key: "rules", label: "Rules" }, { key: "schedule", label: "Schedule" }, { key: "website", label: "Website" }];

function OfferDrawer({ initial, isNew, offers, uses, isAdmin, onSave, onEnd, onDelete, onDuplicate, onClose }) {
  const [d, setD] = useState(initial);
  const [section, setSection] = useState("offer");
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const status = statusOf(d);
  const isBundle = d.type === "bundle";
  const needsServices = isBundle || d.scope === "services";

  const check = () => {
    const fail = (s, m) => ({ s, m });
    if (!d.name.trim()) return fail("offer", "Give the offer a name.");
    const v = Number(d.value);
    if (d.type === "percent" && !(v >= 1 && v <= 100)) return fail("offer", "A percentage must be between 1 and 100.");
    if (d.type === "amount" && !(v > 0)) return fail("offer", "Enter the amount to take off, in KES.");
    if (isBundle) {
      if (d.services.length < 2) return fail("rules", "Choose at least two services for the bundle.");
      if (!(v > 0) || v >= bundleSum(d)) return fail("offer", `The bundle price must be lower than ${kes(bundleSum(d))}, the price of the services separately.`);
    }
    if (d.type === "addon" && !d.addon) return fail("offer", "Choose the free add-on.");
    if (d.code) {
      if (!/^[A-Z0-9]{3,20}$/.test(d.code)) return fail("offer", "A code uses 3 to 20 letters or numbers.");
      if (offers.some((o) => o.id !== d.id && o.code === d.code)) return fail("offer", `The code ${d.code} is already used by another offer.`);
    }
    if (!isBundle && d.scope === "category" && !d.categories.length) return fail("rules", "Choose at least one category.");
    if (!isBundle && d.scope === "services" && !d.services.length) return fail("rules", "Choose at least one service.");
    if (!d.start) return fail("schedule", "Choose a start date.");
    if (d.end && d.end < d.start) return fail("schedule", "The end date must be on or after the start date.");
    if ((d.from || d.to) && !(d.from && d.to && d.from < d.to)) return fail("schedule", "Set both times, with the start before the end.");
    if ([d.minSpend, d.maxUses, d.perCustomer].some((n) => Number(n) < 0)) return fail("rules", "Limits cannot be negative.");
    return null;
  };

  const save = (publish) => {
    const bad = check();
    if (bad) { setSection(bad.s); return setErr(bad.m); }
    onSave({ ...d, name: d.name.trim(), value: Number(d.value) || 0, minSpend: Number(d.minSpend) || 0, maxUses: Math.floor(Number(d.maxUses)) || 0, perCustomer: Math.floor(Number(d.perCustomer)) || 0,
      scope: isBundle ? "services" : d.scope, state: publish ? "Live" : d.state }, publish);
  };

  return (
    <Modal title={isNew ? "Add offer" : d.name} onClose={onClose} side>
      <header className="flex items-center gap-3 border-b border-pink-100 p-4">
        <span className="rounded-full bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] px-3 py-1.5 text-sm font-semibold text-plum-dark">{badgeText(d)}</span>
        <div className="min-w-0 flex-1"><h2 className="truncate font-serif text-xl font-semibold text-ink">{isNew ? "Add offer" : d.name || "Offer"}</h2><Pill tone={STATUS_TONE[status]}>{status}</Pill></div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>
      <nav role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-100 px-3">
        {SECTIONS.map((s) => <button key={s.key} role="tab" aria-selected={section === s.key} onClick={() => setSection(s.key)} className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${section === s.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{s.label}</button>)}
      </nav>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {section === "offer" && (<>
          <Field label="Offer name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. Mani and pedi combo" /></Field>
          <Field label="Description" hint="For your own reference and the website."><textarea rows={2} value={d.desc} onChange={(e) => set({ desc: e.target.value })} className={inputCls} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type"><select value={d.type} onChange={(e) => set({ type: e.target.value, scope: e.target.value === "bundle" ? "services" : d.scope })} className={inputCls}>{Object.entries(OFFER_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            {d.type === "addon"
              ? <Field label="Free add-on"><select value={d.addon} onChange={(e) => set({ addon: e.target.value })} className={inputCls}>{SERVICES.map((s) => <option key={s.name} value={s.name}>{s.name} ({kes(s.price)})</option>)}</select></Field>
              : <Field label={d.type === "percent" ? "Percent off" : d.type === "amount" ? "Amount off (KES)" : "Bundle price (KES)"}><input type="number" min="0" step={d.type === "percent" ? 1 : 50} value={d.value} onChange={(e) => set({ value: e.target.value })} className={inputCls} /></Field>}
          </div>
          <Field label="Promo code (optional)" hint="Customers type this when booking. Leave empty for an offer that applies automatically.">
            <span className="flex gap-2"><input value={d.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} maxLength={20} className={inputCls} placeholder="e.g. WELCOME15" />
              <button type="button" onClick={() => set({ code: makeCode(d, offers) })} className="shrink-0 rounded-lg border border-pink-200 px-3 text-xs text-ink hover:bg-pink-50">Generate</button></span>
          </Field>
          <p className="rounded-xl bg-pink-50 px-4 py-3 text-sm text-ink"><span className="font-medium">Example:</span> {exampleText(d)}</p>
        </>)}

        {section === "rules" && (<>
          {isBundle ? <p className="rounded-xl bg-pink-50 px-4 py-3 text-xs text-ink-muted">A bundle applies when the customer books all the services you choose below.</p> : (
            <Field label="Applies to"><select value={d.scope} onChange={(e) => set({ scope: e.target.value })} className={inputCls}><option value="all">All services</option><option value="category">Whole categories</option><option value="services">Chosen services</option></select></Field>
          )}
          {!isBundle && d.scope === "category" && <div><p className="mb-1 text-xs font-medium text-ink">Categories</p><div className="flex flex-wrap gap-1.5">{CATEGORIES.map((c) => <Chip key={c} on={d.categories.includes(c)} onClick={() => set({ categories: toggleIn(d.categories, c) })}>{c}</Chip>)}</div></div>}
          {needsServices && (
            <fieldset className="rounded-xl border border-pink-100 p-3">
              <legend className="px-1 text-xs font-medium text-ink">{isBundle ? "Services in the bundle" : "Services"}</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {SERVICES.map((s) => (
                  <label key={s.name} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={d.services.includes(s.name)} onChange={() => set({ services: toggleIn(d.services, s.name) })} className="h-4 w-4 accent-[#A63F5D]" /><span className="min-w-0 flex-1 truncate">{s.name}</span><span className="text-xs text-ink-muted">{kes(s.price)}</span></label>
                ))}
              </div>
            </fieldset>
          )}
          <Field label="Who can use it"><select value={d.audience} onChange={(e) => set({ audience: e.target.value })} className={inputCls}>{RULE_AUDIENCES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Minimum spend (KES)" hint="0 for none."><input type="number" min="0" step="100" value={d.minSpend} onChange={(e) => set({ minSpend: e.target.value })} className={inputCls} /></Field>
            <Field label="Total uses" hint="0 for unlimited."><input type="number" min="0" value={d.maxUses} onChange={(e) => set({ maxUses: e.target.value })} className={inputCls} /></Field>
            <Field label="Uses per customer" hint="0 for unlimited."><input type="number" min="0" value={d.perCustomer} onChange={(e) => set({ perCustomer: e.target.value })} className={inputCls} /></Field>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3"><div><p className="text-sm font-medium text-ink">Can be combined</p><p className="text-xs text-ink-muted">Allow this with another offer on the same booking.</p></div><Toggle on={d.stackable} onChange={(v) => set({ stackable: v })} label="Can be combined with other offers" /></div>
        </>)}

        {section === "schedule" && (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Starts"><input type="date" value={d.start} onChange={(e) => set({ start: e.target.value })} className={inputCls} /></Field>
            <Field label="Ends (optional)" hint="Leave empty to run until you end it."><input type="date" value={d.end} min={d.start} onChange={(e) => set({ end: e.target.value })} className={inputCls} /></Field>
          </div>
          <div><p className="mb-1 text-xs font-medium text-ink">Days it applies <span className="font-normal text-ink-muted">(none selected means every day)</span></p>
            <div className="flex flex-wrap gap-1.5">{DAY_ORDER.map((n) => <Chip key={n} on={d.days.includes(n)} onClick={() => set({ days: toggleIn(d.days, n) })}>{DAY_NAMES[n]}</Chip>)}</div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From time (optional)"><input type="time" value={d.from} onChange={(e) => set({ from: e.target.value })} className={inputCls} /></Field>
            <Field label="Until time"><input type="time" value={d.to} onChange={(e) => set({ to: e.target.value })} className={inputCls} /></Field>
          </div>
          <p className="rounded-xl bg-pink-50 px-4 py-3 text-sm text-ink">{datesText(d)}. {whenText(d)}.</p>
          {!isNew && d.state !== "Draft" && <p className="text-xs text-ink-muted">Current status: <strong>{status}</strong>. Use the switch on the offer card to pause or resume it.</p>}
        </>)}

        {section === "website" && (<>
          <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3"><div><p className="text-sm font-medium text-ink">Show on the website</p><p className="text-xs text-ink-muted">Displays a banner while the offer is active.</p></div><Toggle on={d.onSite} onChange={(v) => set({ onSite: v })} label="Show on the website" /></div>
          <Field label="Banner text" hint="Keep it short."><input value={d.banner} maxLength={80} disabled={!d.onSite} onChange={(e) => set({ banner: e.target.value })} className={inputCls} placeholder={badgeText(d)} /></Field>
          {d.onSite && (
            <div><p className="mb-1 text-xs font-medium text-ink">Preview</p>
              <div className="rounded-xl bg-plum px-4 py-3 text-center text-sm font-medium text-white">{d.banner || badgeText(d)}{d.code ? ` · use code ${d.code}` : ""}</div></div>
          )}
        </>)}

        {err && <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{err}</p>}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-pink-100 p-4">
        {!isNew && <button onClick={() => onDuplicate(d)} className={ghostBtn}>Duplicate</button>}
        {!isNew && !["Draft", "Ended"].includes(status) && <button onClick={() => onEnd(initial)} className="rounded-full border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50">End offer</button>}
        {!isNew && isAdmin && (confirmDel
          ? <span className="flex items-center gap-2 text-sm text-red-700">Delete?<button onClick={() => onDelete(initial)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white">Yes</button><button onClick={() => setConfirmDel(false)} className="px-2 text-xs text-ink-muted">No</button></span>
          : <button onClick={() => setConfirmDel(true)} disabled={uses > 0} title={uses > 0 ? "This offer has been used. End it instead." : "Delete permanently"} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={14} /> Delete</button>)}
        <span className="ml-auto flex flex-wrap gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          {d.state === "Draft" ? <><button onClick={() => save(false)} className={ghostBtn}>Save draft</button><button onClick={() => save(true)} className={solidBtn}>Publish</button></> : <button onClick={() => save(false)} className={solidBtn}>{isNew ? "Add offer" : "Save changes"}</button>}
        </span>
      </footer>
    </Modal>
  );
}

/* =====================================================================
   4. OTHER DIALOGS
   ===================================================================== */
function CampaignModal({ initial, offers, onSave, onClose }) {
  const [d, setD] = useState(initial);
  const [mode, setMode] = useState(initial.status === "Scheduled" ? "later" : "now");
  const [err, setErr] = useState("");
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const sent = initial.status === "Sent";
  const audience = CAMPAIGN_AUDIENCES.find((a) => a.id === d.audience);
  const offer = offers.find((o) => o.id === d.offerId);
  const usable = offers.filter((o) => ["Active", "Scheduled"].includes(statusOf(o)) || o.id === d.offerId);
  const segments = Math.max(1, Math.ceil(d.message.length / 160));
  const chooseOffer = (id) => { const o = offers.find((x) => x.id === id); set({ offerId: id, ...(o && !d.message.trim() ? { message: defaultMessage(o) } : {}) }); };
  const check = (send) => {
    if (!d.name.trim()) return "Give the campaign a name.";
    if (!d.message.trim()) return "Write the message.";
    if (send && mode === "later" && (!d.sendAt || d.sendAt < today())) return "Choose a date from today onwards.";
    return null;
  };
  const submit = (kind) => {
    const bad = check(kind !== "draft");
    if (bad) return setErr(bad);
    const base = { ...d, name: d.name.trim() };
    if (kind === "draft") onSave({ ...base, status: "Draft" }, "Draft saved");
    else if (mode === "later") onSave({ ...base, status: "Scheduled" }, `Scheduled for ${fmtDate(d.sendAt)}. Sample only: nothing will be sent.`);
    else onSave({ ...base, status: "Sent", sendAt: today(), sentCount: audience?.count || 0 }, `Marked as sent to ${audience?.count || 0} people. Sample only: no messages were delivered.`);
  };
  return (
    <Modal title={initial.name ? (sent ? "Campaign" : "Edit campaign") : "New campaign"} onClose={onClose}>
      <fieldset disabled={sent} className="space-y-3">
        <Field label="Campaign name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. We miss you" /></Field>
        <Field label="Offer to promote"><select value={d.offerId} onChange={(e) => chooseOffer(e.target.value)} className={inputCls}><option value="">No specific offer</option>{usable.map((o) => <option key={o.id} value={o.id}>{o.name} ({badgeText(o)})</option>)}</select></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Send by"><select value={d.channel} onChange={(e) => set({ channel: e.target.value })} className={inputCls}>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Send to" hint={audience ? `About ${audience.count} people (sample figure)` : ""}><select value={d.audience} onChange={(e) => set({ audience: e.target.value })} className={inputCls}>{CAMPAIGN_AUDIENCES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
        </div>
        <Field label="Message" hint={d.channel === "SMS" ? `${d.message.length} characters, ${segments} ${segments === 1 ? "SMS" : "SMS messages"} per person` : "{name} is replaced with each customer’s first name."}>
          <textarea rows={4} value={d.message} onChange={(e) => set({ message: e.target.value })} className={inputCls} />
        </Field>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => set({ message: `${d.message}{name}` })} className={linkBtn}>Insert {"{name}"}</button>{offer && <button type="button" onClick={() => set({ message: defaultMessage(offer) })} className={linkBtn}>Use suggested message</button>}</div>
        <div className="rounded-xl bg-pink-50 p-3"><p className="mb-1 text-xs font-medium text-ink">Preview</p><p className="whitespace-pre-wrap break-words text-sm text-ink">{renderMessage(d.message) || "Your message appears here."}</p></div>
        {!sent && (
          <div role="group" aria-label="When to send" className="flex flex-wrap items-center gap-3 text-sm text-ink">
            <label className="flex items-center gap-1.5"><input type="radio" name="when" checked={mode === "now"} onChange={() => setMode("now")} className="accent-[#A63F5D]" /> Send now</label>
            <label className="flex items-center gap-1.5"><input type="radio" name="when" checked={mode === "later"} onChange={() => setMode("later")} className="accent-[#A63F5D]" /> Schedule</label>
            {mode === "later" && <input type="date" min={today()} value={d.sendAt} onChange={(e) => set({ sendAt: e.target.value })} aria-label="Send date" className="rounded-lg border border-pink-200 px-3 py-1.5 text-sm" />}
          </div>
        )}
      </fieldset>
      {sent && <p className="mt-3 text-sm text-ink-muted">Sent on {fmtDate(d.sendAt)} to {d.sentCount} people.</p>}
      {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(renderMessage(d.message))}`} target="_blank" rel="noreferrer" className={`${linkBtn} ${d.message.trim() ? "" : "pointer-events-none opacity-40"}`}><MessageCircle size={13} /> Share on WhatsApp</a>
        <span className="flex gap-2">
          <button onClick={onClose} className={ghostBtn}>{sent ? "Close" : "Cancel"}</button>
          {!sent && <><button onClick={() => submit("draft")} className={ghostBtn}>Save draft</button><button onClick={() => submit("send")} className={solidBtn}>{mode === "later" ? "Schedule" : "Send now"}</button></>}
        </span>
      </div>
    </Modal>
  );
}

function RecordModal({ offers, redemptions, onSave, onClose }) {
  const live = offers.filter((o) => statusOf(o) === "Active");
  const [d, setD] = useState({ offerId: live[0]?.id || "", customer: "", amount: live[0] ? (live[0].type === "bundle" ? bundleSum(live[0]) : 3500) : 0, channel: "In salon", ref: "" });
  const [err, setErr] = useState("");
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const offer = live.find((o) => o.id === d.offerId);
  const discount = offer ? discountFor(offer, d.amount) : 0;
  const choose = (id) => { const o = live.find((x) => x.id === id); set({ offerId: id, amount: o?.type === "bundle" ? bundleSum(o) : d.amount }); };
  const save = () => {
    if (!offer) return setErr("Choose an active offer.");
    if (!d.customer.trim()) return setErr("Enter the customer’s name.");
    const amount = Number(d.amount) || 0;
    if (amount <= 0) return setErr("Enter the amount before the discount.");
    if (offer.minSpend && amount < offer.minSpend) return setErr(`This offer needs a spend of at least ${kes(offer.minSpend)}.`);
    if (offer.maxUses && usesOf(redemptions, offer.id) >= offer.maxUses) return setErr("This offer has reached its limit of uses.");
    if (offer.perCustomer && redemptions.filter((r) => r.offerId === offer.id && norm(r.customer) === norm(d.customer)).length >= offer.perCustomer) return setErr(`${d.customer.trim()} has already used this offer the maximum number of times.`);
    onSave({ id: uid(), date: today(), offerId: offer.id, customer: d.customer.trim(), amount, discount, channel: d.channel, ref: d.ref.trim() });
  };
  return (
    <Modal title="Record a redemption" onClose={onClose}>
      {live.length === 0 ? <Empty>There are no active offers to record against.</Empty> : (
        <div className="space-y-3">
          <Field label="Offer"><select value={d.offerId} onChange={(e) => choose(e.target.value)} className={inputCls}>{live.map((o) => <option key={o.id} value={o.id}>{o.name} ({badgeText(o)})</option>)}</select></Field>
          <Field label="Customer name"><input value={d.customer} onChange={(e) => set({ customer: e.target.value })} className={inputCls} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Price before discount (KES)"><input type="number" min="0" step="50" value={d.amount} onChange={(e) => set({ amount: e.target.value })} className={inputCls} /></Field>
            <Field label="Where"><select value={d.channel} onChange={(e) => set({ channel: e.target.value })} className={inputCls}>{USE_CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
          <Field label="Booking reference (optional)"><input value={d.ref} onChange={(e) => set({ ref: e.target.value.toUpperCase() })} className={inputCls} placeholder="e.g. ZR-4K7P2M" /></Field>
          <p className="rounded-xl bg-pink-50 px-4 py-3 text-sm text-ink">Discount <strong>{kes(discount)}</strong>. The customer pays <strong>{kes(Math.max(0, (Number(d.amount) || 0) - discount))}</strong>.</p>
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Cancel</button>{live.length > 0 && <button onClick={save} className={solidBtn}>Record</button>}</div>
    </Modal>
  );
}

/* =====================================================================
   5. TABS
   ===================================================================== */
function OffersTab({ offers, redemptions, isAdmin, onOpen, onToggle, onCopy, onNew }) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const [type, setType] = useState("all");
  const rows = offers.filter((o) => (st === "all" || statusOf(o) === st) && (type === "all" || o.type === type)
    && `${o.name} ${o.code} ${o.desc}`.toLowerCase().includes(q.trim().toLowerCase()));
  const month = addDays(-30);
  const recent = redemptions.filter((r) => r.date >= month);
  const stats = [
    { label: "Active offers", value: offers.filter((o) => statusOf(o) === "Active").length },
    { label: "Starting soon", value: offers.filter((o) => statusOf(o) === "Scheduled").length },
    { label: "Redemptions, last 30 days", value: recent.length },
    ...(isAdmin ? [{ label: "Discount given, last 30 days", value: kes(recent.reduce((n, r) => n + r.discount, 0)) }] : [{ label: "Drafts", value: offers.filter((o) => statusOf(o) === "Draft").length }]),
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search name or code…" />
          <Select value={st} onChange={setSt} label="Status"><option value="all">All status</option>{["Active", "Scheduled", "Paused", "Draft", "Ended"].map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={type} onChange={setType} label="Type"><option value="all">All types</option>{Object.entries(OFFER_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        </div>
      </Panel>
      {rows.length === 0 ? <Panel><p className="px-3 py-8 text-center text-sm text-ink-muted">No offers match. <button onClick={onNew} className="font-medium text-plum hover:underline">Add an offer</button></p></Panel> : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((o) => {
            const status = statusOf(o);
            const uses = usesOf(redemptions, o.id);
            const switchable = ["Active", "Scheduled", "Paused"].includes(status);
            return (
              <li key={o.id} className={`flex flex-col rounded-2xl border border-pink-100 bg-white p-4 shadow-sm shadow-pink-100/40 ${status === "Ended" ? "opacity-70" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] px-3 py-1 text-sm font-semibold text-plum-dark">{badgeText(o)}</span>
                  <Pill tone={STATUS_TONE[status]}>{status}</Pill>
                </div>
                <button onClick={() => onOpen(o)} className="mt-3 text-left" aria-label={`Edit ${o.name}`}>
                  <h3 className="font-serif text-lg font-semibold text-ink">{o.name}</h3>
                  {o.desc && <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{o.desc}</p>}
                </button>
                <dl className="mt-3 space-y-1 text-xs">
                  <div className="flex gap-2"><dt className="w-12 shrink-0 text-ink-muted">For</dt><dd className="text-ink">{labelOf(RULE_AUDIENCES, o.audience)}</dd></div>
                  <div className="flex gap-2"><dt className="w-12 shrink-0 text-ink-muted">On</dt><dd className="min-w-0 text-ink">{scopeText(o)}</dd></div>
                  <div className="flex gap-2"><dt className="w-12 shrink-0 text-ink-muted">When</dt><dd className="text-ink">{datesText(o)}<br />{whenText(o)}</dd></div>
                </dl>
                <div className="mt-3">
                  {o.maxUses > 0 ? (<><div className="h-1.5 overflow-hidden rounded-full bg-pink-100"><div className="h-full rounded-full bg-plum" style={{ width: `${Math.min(100, (uses / o.maxUses) * 100)}%` }} /></div><p className="mt-1 text-xs text-ink-muted">{uses} of {o.maxUses} used</p></>)
                    : <p className="text-xs text-ink-muted">{uses} {uses === 1 ? "redemption" : "redemptions"}</p>}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  {o.code ? <button onClick={() => onCopy(o.code)} className={`${linkBtn} font-mono`} aria-label={`Copy code ${o.code}`}><Copy size={12} /> {o.code}</button> : <span className="text-xs text-ink-muted">Applies automatically</span>}
                  {switchable && <span className="flex items-center gap-2 text-xs text-ink-muted">{status === "Paused" ? "Paused" : "Live"}<Toggle on={status !== "Paused"} onChange={() => onToggle(o)} label={`${o.name} live`} /></span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CampaignsTab({ campaigns, offers, onOpen, onDelete }) {
  const offerName = (id) => offers.find((o) => o.id === id)?.name || "No offer";
  const aud = (id) => labelOf(CAMPAIGN_AUDIENCES, id);
  const result = (c) => (c.status === "Sent" ? `Sent ${fmtDate(c.sendAt)} to ${c.sentCount}` : c.status === "Scheduled" ? `Sends ${fmtDate(c.sendAt)}` : "Not sent");
  const stats = [
    { label: "Campaigns", value: campaigns.length },
    { label: "Sent", value: campaigns.filter((c) => c.status === "Sent").length },
    { label: "Scheduled", value: campaigns.filter((c) => c.status === "Scheduled").length },
    { label: "Messages sent", value: campaigns.reduce((n, c) => n + c.sentCount, 0).toLocaleString("en-US") },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        {campaigns.length === 0 && <p className="px-3 py-8 text-center text-sm text-ink-muted">No campaigns yet. Create one to tell customers about an offer.</p>}
        {campaigns.length > 0 && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Campaign", "Offer", "Sent to", "Status", "Result", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-pink-100">
                {campaigns.map((c) => (
                  <tr key={c.id} onClick={() => onOpen(c)} className="cursor-pointer hover:bg-pink-50/60">
                    <td className="px-3 py-3"><p className="font-medium text-ink">{c.name}</p><p className="text-xs text-ink-muted">{c.channel}</p></td>
                    <td className="px-3 py-3 text-ink">{offerName(c.offerId)}</td>
                    <td className="px-3 py-3 text-ink-muted">{aud(c.audience)}</td>
                    <td className="px-3 py-3"><Pill tone={STATUS_TONE[c.status]}>{c.status}</Pill></td>
                    <td className="px-3 py-3 text-xs text-ink-muted">{result(c)}</td>
                    <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>{c.status !== "Sent" && <button onClick={() => onDelete(c)} aria-label={`Delete ${c.name}`} className={iconBtn}><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {campaigns.length > 0 && (
          <ul className="grid gap-3 md:hidden">
            {campaigns.map((c) => (
              <li key={c.id} className="rounded-xl border border-pink-100 p-3">
                <button onClick={() => onOpen(c)} className="block w-full text-left">
                  <span className="flex items-start justify-between gap-2"><span className="font-medium text-ink">{c.name}</span><Pill tone={STATUS_TONE[c.status]}>{c.status}</Pill></span>
                  <span className="mt-0.5 block text-sm text-ink-muted">{offerName(c.offerId)} · {c.channel}</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{aud(c.audience)} · {result(c)}</span>
                </button>
                {c.status !== "Sent" && <button onClick={() => onDelete(c)} className={`${smallBtn} mt-2 text-red-600 hover:bg-red-50`}>Delete</button>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function RedemptionsTab({ redemptions, offers, isAdmin }) {
  const [q, setQ] = useState("");
  const [of, setOf] = useState("all");
  const [ch, setCh] = useState("all");
  const nameOf = (id) => offers.find((o) => o.id === id)?.name || "Deleted offer";
  const rows = redemptions.filter((r) => (of === "all" || r.offerId === of) && (ch === "all" || r.channel === ch)
    && `${r.customer} ${r.ref} ${nameOf(r.offerId)}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  const recent = redemptions.filter((r) => r.date >= addDays(-30));
  const top = Object.entries(recent.reduce((m, r) => ({ ...m, [r.offerId]: (m[r.offerId] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const stats = [
    { label: "Redemptions, last 30 days", value: recent.length },
    { label: "Most used offer", value: top ? nameOf(top[0]) : "None yet" },
    ...(isAdmin ? [{ label: "Discount given, last 30 days", value: kes(recent.reduce((n, r) => n + r.discount, 0)) }, { label: "Sales with offers, last 30 days", value: kes(recent.reduce((n, r) => n + r.amount - r.discount, 0)) }] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search customer, offer or reference…" />
          <Select value={of} onChange={setOf} label="Offer"><option value="all">All offers</option>{offers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
          <Select value={ch} onChange={setCh} label="Where"><option value="all">Anywhere</option>{USE_CHANNELS.map((c) => <option key={c}>{c}</option>)}</Select>
        </div>
        {rows.length === 0 && <p className="px-3 py-10 text-center text-sm text-ink-muted">No redemptions match.</p>}
        {rows.length > 0 && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Date", "Customer", "Offer", "Where", "Price", "Discount"].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-pink-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-pink-50/60">
                    <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{fmtDate(r.date)}</td>
                    <td className="px-3 py-3 font-medium text-ink">{r.customer}{r.ref && <span className="block text-xs font-normal text-ink-muted">{r.ref}</span>}</td>
                    <td className="px-3 py-3 text-ink">{nameOf(r.offerId)}</td>
                    <td className="px-3 py-3 text-ink-muted">{r.channel}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink">{kes(r.amount)}</td>
                    <td className="whitespace-nowrap px-3 py-3"><Pill tone="pink">{kes(r.discount)} off</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <ul className="grid gap-3 md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl border border-pink-100 p-3">
                <div className="flex items-start justify-between gap-2"><span className="font-medium text-ink">{r.customer}</span><Pill tone="pink">{kes(r.discount)} off</Pill></div>
                <p className="mt-0.5 text-sm text-ink">{nameOf(r.offerId)}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{fmtDate(r.date)} · {r.channel} · {kes(r.amount)}{r.ref ? ` · ${r.ref}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* =====================================================================
   6. ROOT
   ===================================================================== */
const Promotions = ({ role = "admin", tab, setTab, importedRows }) => {
  const isAdmin = role === "admin";
  const [offers, setOffers] = useState(SEED_OFFERS);
  const [campaigns, setCampaigns] = useState(SEED_CAMPAIGNS);
  const [redemptions, setRedemptions] = useState(SEED_REDEMPTIONS);
  const [innerTab, setInnerTab] = useState("offers");
  const [drawer, setDrawer] = useState(null);       // { draft, isNew }
  const [campaign, setCampaign] = useState(null);
  const [recording, setRecording] = useState(false);
  const [toast, setToast] = useState("");

  const controlled = typeof setTab === "function";
  const requested = controlled ? tab : innerTab;
  const current = TABS.some((t) => t.key === requested) ? requested : "offers";
  const changeTab = controlled ? setTab : setInnerTab;
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4500); return () => clearTimeout(t); }, [toast]);

  /* Dev import: adds drafts on the Offers tab (memory only) */
  useEffect(() => {
    if (!importedRows?.length || current !== "offers") return;
    setOffers((os) => [...importedRows.map(offerFromRow), ...os]);
    setToast(`Imported ${importedRows.length} offers as drafts`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  /* Offers */
  const saveOffer = (rec, publish) => {
    const isNew = drawer.isNew;
    setOffers((os) => (os.some((o) => o.id === rec.id) ? os.map((o) => (o.id === rec.id ? rec : o)) : [rec, ...os]));
    setToast(publish ? `${rec.name} published` : isNew ? `${rec.name} added${rec.state === "Draft" ? " as a draft" : ""}` : "Offer saved"); setDrawer(null);
  };
  const toggleOffer = (o) => { const to = statusOf(o) === "Paused" ? "Live" : "Paused"; setOffers((os) => os.map((x) => (x.id === o.id ? { ...x, state: to } : x))); setToast(to === "Paused" ? `${o.name} paused` : `${o.name} is live again`); };
  const endOffer = (o) => { setOffers((os) => os.map((x) => (x.id === o.id ? { ...x, state: "Ended" } : x))); setToast(`${o.name} ended`); setDrawer(null); };
  const deleteOffer = (o) => { setOffers((os) => os.filter((x) => x.id !== o.id)); setToast(`${o.name} deleted`); setDrawer(null); };
  const duplicateOffer = (o) => { setDrawer({ draft: { ...JSON.parse(JSON.stringify(o)), id: uid(), name: `${o.name} (copy)`, code: "", state: "Draft", start: today(), end: "", createdAt: today() }, isNew: true }); };
  const copyCode = async (code) => { try { await navigator.clipboard.writeText(code); setToast(`Code ${code} copied`); } catch { setToast(`Code: ${code}`); } };

  /* Campaigns */
  const saveCampaign = (rec, message) => { setCampaigns((cs) => (cs.some((c) => c.id === rec.id) ? cs.map((c) => (c.id === rec.id ? rec : c)) : [rec, ...cs])); setCampaign(null); setToast(message); };
  const deleteCampaign = (c) => { setCampaigns((cs) => cs.filter((x) => x.id !== c.id)); setToast(`${c.name} deleted`); };

  /* Redemptions */
  const recordRedemption = (rec) => { setRedemptions((rs) => [rec, ...rs]); setRecording(false); setToast(`Recorded: ${rec.customer} saved ${kes(rec.discount)}`); };

  const action = current === "offers" ? <button onClick={() => setDrawer({ draft: blankOffer(), isNew: true })} className={solidBtn}><Plus size={16} /> Add offer</button>
    : current === "campaigns" ? <button onClick={() => setCampaign({ ...C(uid(), ""), createdAt: today() })} className={solidBtn}><Plus size={16} /> New campaign</button>
    : <button onClick={() => setRecording(true)} className={solidBtn}><Plus size={16} /> Record redemption</button>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-serif text-3xl font-semibold text-ink">Promotions</h1><p className="mt-1 text-sm text-ink-muted">Offers and promo codes, the messages that announce them, and who used them.</p></div>
        {action}
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => changeTab(t.key)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label}{t.key === "offers" && offers.some((o) => statusOf(o) === "Active") && <span className="ml-1.5 rounded-full bg-pink-200 px-1.5 text-xs text-plum-dark">{offers.filter((o) => statusOf(o) === "Active").length}</span>}
          </button>
        ))}
      </div>

      {current === "offers" && <OffersTab offers={offers} redemptions={redemptions} isAdmin={isAdmin} onOpen={(o) => setDrawer({ draft: JSON.parse(JSON.stringify(o)), isNew: false })} onToggle={toggleOffer} onCopy={copyCode} onNew={() => setDrawer({ draft: blankOffer(), isNew: true })} />}
      {current === "campaigns" && <CampaignsTab campaigns={campaigns} offers={offers} onOpen={setCampaign} onDelete={deleteCampaign} />}
      {current === "redemptions" && <RedemptionsTab redemptions={redemptions} offers={offers} isAdmin={isAdmin} />}

      {drawer && <OfferDrawer key={drawer.draft.id} initial={drawer.draft} isNew={drawer.isNew} offers={offers} uses={usesOf(redemptions, drawer.draft.id)} isAdmin={isAdmin}
        onSave={saveOffer} onEnd={endOffer} onDelete={deleteOffer} onDuplicate={duplicateOffer} onClose={() => setDrawer(null)} />}
      {campaign && <CampaignModal key={campaign.id} initial={campaign} offers={offers} onSave={saveCampaign} onClose={() => setCampaign(null)} />}
      {recording && <RecordModal offers={offers} redemptions={redemptions} onSave={recordRedemption} onClose={() => setRecording(false)} />}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default Promotions;