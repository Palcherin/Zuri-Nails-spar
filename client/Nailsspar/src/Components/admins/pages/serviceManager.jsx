/**
 * Service manager: the treatment menu, the categories shown in the website navbar, and add-ons.
 *
 * PUT THIS FILE AT: src/admin/pages/ServiceManager.jsx
 * Picked up automatically by the "services" item in AdminDashboard.jsx
 * (names: ["services", "service"] -> "service" + "manager" = ServiceManager).
 *
 * Props from the shell: { go, role, item, tab, setTab, importedRows }
 *
 * HOW IT MATCHES THE WEBSITE NAVBAR
 *   The navbar's "/services" mega menu is built from NAV_SERVICES (src/data/Services.js), where each
 *   entry is { icon, title, desc, href }. Every CATEGORY here is one of those entries:
 *   icon + title + desc + href ("/services/<slug>"). Show in navbar, order and wording are edited on the
 *   Categories tab, which has a live preview of the desktop dropdown and the mobile drawer.
 *   "Export for website" outputs the NAV_SERVICES code, so the site and admin stay in step until
 *   you load it from your API.
 *
 * TABS (keys match SECTIONS.services in AdminDashboard.jsx)
 *   menu         services: name, category, duration, price, deposit, online booking, active
 *   categories   navbar categories: icon, title, description, slug, visibility, order, live preview
 *   addons       extras added to a booking (French tips, paraffin ...), optionally limited to categories
 *
 * RULES BAKED IN
 *   - Deactivate is the normal way to retire a service (hidden from booking and site, history kept).
 *   - Delete is only allowed for a service that has never been booked (bookedCount === 0).
 *   - A category with services can only be deleted after moving its services to another category.
 *   - Changing a category slug warns that the old URL will stop working.
 *
 * DEV IMPORT (Dev strip in the shell, held in memory only)
 *   Services tab:   Service, Category, Duration ("60", "1h 15m"), Price ("£35"), Active (yes/no)
 *   Categories tab: Category, Icon, Description, Slug, Order, Visible (yes/no)
 *   Add-ons tab:    Add-on, Extra time, Price, Active
 *   Unknown categories in a services file are created automatically.
 *
 * TODO for production: replace SEED_* and the setX calls with your API. Keep service ids in step with
 * the SERVICES lists in ArtistManager and BookingManager (or have all three read from one source).
 */
import { useEffect, useRef, useState } from "react";
import { Plus, Search, X, Pencil, Copy, Trash2, ArrowUp, ArrowDown, Code2, AlertTriangle } from "lucide-react";

/* =====================================================================
   1. CONSTANTS + HELPERS
   ===================================================================== */
const TABS = [
  { key: "menu", label: "Services" },
  { key: "categories", label: "Categories" },
  { key: "addons", label: "Add-ons" },
];
const EMOJI = ["💅", "💎", "🎨", "🦶", "👰", "✨", "🌸", "🧴", "💆", "🎁", "👑", "🌿", "🪞", "🧼", "💖", "🌙"];
const MAX_NAV = 8; // the mega menu reads best with this many or fewer

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";
const iconBtn = "rounded-lg p-1.5 text-ink-muted hover:bg-pink-50 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30";

const uid = () => Math.random().toString(36).slice(2, 9);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const money = (n) => `£${Number(n || 0).toLocaleString()}`;
const toSlug = (s) => s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fmtDur = (m) => { m = Number(m) || 0; const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
const parseDur = (v) => {
  const s = String(v).toLowerCase();
  const h = s.match(/(\d+(?:\.\d+)?)\s*h/), m = s.match(/(\d+)\s*m/);
  if (h || m) return Math.round((h ? parseFloat(h[1]) * 60 : 0) + (m ? parseInt(m[1], 10) : 0));
  const n = parseInt(s, 10);
  return Number.isNaN(n) ? 60 : n;
};
const parsePrice = (v) => Number(String(v).replace(/[^0-9.]/g, "")) || 0;
const parseBool = (v) => !/^(no|false|0|inactive|hidden|off)$/i.test(String(v).trim());
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};

/* ---- seed data (replace with API). Service ids match the Artist and Booking managers. ---- */
const SEED_CATS = [
  { id: "c1", icon: "💅", title: "Manicures", desc: "Classic, gel and shellac", slug: "manicures", visible: true },
  { id: "c2", icon: "💎", title: "Nail Extensions", desc: "Acrylic, builder gel & sculpted sets", slug: "extensions", visible: true },
  { id: "c3", icon: "🎨", title: "Nail Art", desc: "Hand-painted designs and chrome", slug: "nail-art", visible: true },
  { id: "c4", icon: "🦶", title: "Pedicures", desc: "Spa pedicures and foot care", slug: "pedicures", visible: true },
  { id: "c5", icon: "👰", title: "Bridal & Events", desc: "Sets for your big day", slug: "bridal", visible: true },
  { id: "c6", icon: "🧴", title: "Care & Repair", desc: "Removals, repairs and treatments", slug: "care-repair", visible: true },
  { id: "c7", icon: "🎄", title: "Seasonal", desc: "Limited-time sets", slug: "seasonal", visible: false },
];
const S = (id, categoryId, name, mins, price, o = {}) => ({ id, categoryId, name, desc: "", mins, price, priceFrom: false, deposit: 0, online: true, active: true, bookedCount: 0, ...o });
const SEED_SERVICES = [
  S("classic", "c1", "Classic manicure", 45, 25, { desc: "Shape, cuticle care and polish.", bookedCount: 212 }),
  S("gel", "c1", "Gel manicure", 60, 35, { desc: "Long-lasting gel colour with a glossy finish.", bookedCount: 640 }),
  S("acrylic", "c2", "Acrylic full set", 75, 55, { desc: "Sculpted acrylic extensions in your chosen shape.", priceFrom: true, bookedCount: 380 }),
  S("infill", "c2", "Acrylic infill", 60, 40, { bookedCount: 295 }),
  S("builder", "c2", "Builder gel extensions", 120, 70, { desc: "Strong, flexible overlay or extensions.", bookedCount: 150 }),
  S("art", "c3", "Nail art (full set)", 90, 55, { desc: "Hand-painted design, priced by complexity.", priceFrom: true, bookedCount: 205 }),
  S("chrome", "c3", "Chrome finish", 30, 15, { bookedCount: 0 }),
  S("pedi", "c4", "Spa pedicure", 60, 40, { desc: "Soak, scrub, massage and polish.", bookedCount: 330 }),
  S("gelpedi", "c4", "Gel pedicure", 75, 50, { bookedCount: 120 }),
  S("bridal", "c5", "Bridal nails", 180, 120, { desc: "Trial and wedding-day set.", deposit: 30, bookedCount: 38 }),
  S("removal", "c6", "Gel removal", 30, 10, { bookedCount: 410 }),
  S("repair", "c6", "Nail repair", 15, 5, { priceFrom: true, online: false, bookedCount: 96 }),
];
const SEED_ADDONS = [
  { id: "x1", name: "Nail art per nail", mins: 10, price: 3, active: true, appliesTo: [] },
  { id: "x2", name: "French tips", mins: 15, price: 8, active: true, appliesTo: ["c1", "c2"] },
  { id: "x3", name: "Paraffin treatment", mins: 15, price: 10, active: true, appliesTo: ["c4"] },
  { id: "x4", name: "Gel removal", mins: 20, price: 8, active: false, appliesTo: [] },
];

const exportText = (cats) =>
  `export const NAV_SERVICES = [\n${cats.filter((c) => c.visible)
    .map((c) => `  { icon: ${JSON.stringify(c.icon)}, title: ${JSON.stringify(c.title)}, desc: ${JSON.stringify(c.desc)}, href: ${JSON.stringify(`/services/${c.slug}`)} },`)
    .join("\n")}\n];\n`;

/* =====================================================================
   2. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700" };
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
function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-plum" : "bg-pink-200"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}
function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-y-auto rounded-2xl bg-white p-6 shadow-xl`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
        </div>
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
/** The pink emoji tile used by the website navbar. */
const IconTile = ({ icon, size = "h-[34px] w-[34px] text-base" }) => (
  <span className={`${size} grid shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6]`}>{icon}</span>
);

/* =====================================================================
   3. NAVBAR PREVIEW (mirrors the website's desktop dropdown and mobile drawer)
   ===================================================================== */
function NavPreview({ cats }) {
  const [view, setView] = useState("desktop");
  const shown = cats.filter((c) => c.visible);
  return (
    <Panel className="lg:sticky lg:top-24">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">Navbar preview</h2>
        <div role="tablist" className="flex rounded-full bg-pink-50 p-0.5 text-xs">
          {["desktop", "mobile"].map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-full px-3 py-1 font-medium capitalize ${view === v ? "bg-white text-plum shadow-sm" : "text-ink-muted"}`}>{v}</button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-blush/60 p-3">
        {shown.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">No categories are shown. Turn one on to see the menu.</p>}
        {shown.length > 0 && view === "desktop" && (
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-[14px] border border-[#3b1f2e]/10 bg-white p-2.5 shadow-[0_10px_40px_rgba(59,31,46,.12)]">
            {shown.map((c) => (
              <div key={c.id} className="flex items-start gap-3 rounded-[10px] p-3">
                <IconTile icon={c.icon} />
                <span className="min-w-0">
                  <strong className="block truncate text-[.92rem] font-semibold leading-snug text-[#3b1f2e]">{c.title}</strong>
                  <span className="block text-[.78rem] leading-snug text-[#5a3a4b]/80">{c.desc}</span>
                </span>
              </div>
            ))}
            <div className="col-span-2 mt-1.5 flex items-center justify-between rounded-[10px] bg-[#fbeff0] px-3.5 py-3 text-[.85rem] text-[#3b1f2e]">
              <span>Not sure what to pick?</span><span className="font-semibold text-[#c9677e]">See all services →</span>
            </div>
          </div>
        )}
        {shown.length > 0 && view === "mobile" && (
          <div className="rounded-xl bg-white p-3">
            <p className="px-2 pb-1 font-['Cormorant_Garamond',serif] text-[1.35rem] font-semibold text-[#3b1f2e]">/services</p>
            <div className="ml-3.5">
              <p className="rounded-r-lg border-l-2 border-[#c9677e] py-2 pl-5 text-base font-semibold text-[#c9677e]">All services</p>
              {shown.map((c) => <p key={c.id} className="rounded-r-lg border-l-2 border-[#e8a9b5] py-2 pl-5 text-base text-[#5a3a4b]">{c.title}</p>)}
            </div>
          </div>
        )}
      </div>
      {shown.length > MAX_NAV && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{shown.length} categories are shown. The dropdown reads best with {MAX_NAV} or fewer.</p>
      )}
    </Panel>
  );
}

/* =====================================================================
   4. FORMS
   ===================================================================== */
function ServiceForm({ initial, isNew, cats, onSave, onDelete, onClose }) {
  const [d, setD] = useState(initial);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const save = () => {
    if (!d.name.trim()) return setErr("Enter the service name.");
    if (!d.categoryId) return setErr("Choose a category.");
    if (!(Number(d.mins) > 0)) return setErr("Duration must be more than 0 minutes.");
    onSave({ ...d, name: d.name.trim(), mins: Number(d.mins), price: Number(d.price) || 0, deposit: Number(d.deposit) || 0 });
  };
  return (
    <Modal title={isNew ? "Add service" : "Edit service"} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Service name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. Gel manicure" /></Field>
          <Field label="Category">
            <select value={d.categoryId} onChange={(e) => set({ categoryId: e.target.value })} className={inputCls}>
              <option value="">Choose…</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.title}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Description" hint="Shown on the services page and booking form."><textarea rows={2} value={d.desc} onChange={(e) => set({ desc: e.target.value })} className={inputCls} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Duration (minutes)" hint={fmtDur(d.mins)}><input type="number" min="5" step="5" value={d.mins} onChange={(e) => set({ mins: e.target.value })} className={inputCls} /></Field>
          <Field label="Price (£)"><input type="number" min="0" value={d.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} /></Field>
          <Field label="Deposit (£)" hint="0 for none."><input type="number" min="0" value={d.deposit} onChange={(e) => set({ deposit: e.target.value })} className={inputCls} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={d.priceFrom} onChange={(e) => set({ priceFrom: e.target.checked })} className="h-4 w-4 accent-[#A63F5D]" /> Show price as “from {money(d.price)}”</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
            <div><p className="text-sm font-medium text-ink">Bookable online</p><p className="text-xs text-ink-muted">Off means phone or in-salon only.</p></div>
            <Toggle on={d.online} onChange={(v) => set({ online: v })} label="Bookable online" />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
            <div><p className="text-sm font-medium text-ink">Active</p><p className="text-xs text-ink-muted">Off hides it from the site and booking form.</p></div>
            <Toggle on={d.active} onChange={(v) => set({ active: v })} label="Active" />
          </div>
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!isNew && (confirmDel
          ? <span className="flex items-center gap-2 text-sm text-red-700">Delete permanently?
              <button onClick={() => onDelete(initial)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700">Yes, delete</button>
              <button onClick={() => setConfirmDel(false)} className="rounded-full px-3 py-1.5 text-xs text-ink-muted hover:bg-pink-50">No</button></span>
          : <button onClick={() => setConfirmDel(true)} disabled={initial.bookedCount > 0}
              title={initial.bookedCount > 0 ? `Booked ${initial.bookedCount} times. Turn Active off instead.` : "Delete permanently"}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={14} /> Delete</button>)}
        <span className="ml-auto flex gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          <button onClick={save} className={solidBtn}>{isNew ? "Add service" : "Save changes"}</button>
        </span>
      </div>
    </Modal>
  );
}

function CategoryForm({ initial, isNew, cats, onSave, onClose }) {
  const [d, setD] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [err, setErr] = useState("");
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const slugChanged = !isNew && d.slug !== initial.slug;
  const save = () => {
    const slug = toSlug(d.slug || d.title);
    if (!d.title.trim()) return setErr("Enter a title.");
    if (!slug) return setErr("Enter a web address (slug) using letters and numbers.");
    if (cats.some((c) => c.id !== d.id && c.slug === slug)) return setErr(`Another category already uses “${slug}”.`);
    onSave({ ...d, title: d.title.trim(), desc: d.desc.trim(), slug });
  };
  return (
    <Modal title={isNew ? "Add category" : "Edit category"} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium text-ink">Icon</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {EMOJI.map((e) => <button key={e} type="button" onClick={() => set({ icon: e })} aria-label={`Use ${e}`} className={`grid h-9 w-9 place-items-center rounded-lg border text-lg ${d.icon === e ? "border-plum bg-pink-50" : "border-pink-100 hover:bg-pink-50"}`}>{e}</button>)}
            <input value={d.icon} maxLength={4} onChange={(e) => set({ icon: e.target.value })} aria-label="Custom emoji" className="h-9 w-16 rounded-lg border border-pink-200 text-center text-lg" />
          </div>
        </div>
        <Field label="Title"><input value={d.title} onChange={(e) => { set({ title: e.target.value, ...(slugTouched ? {} : { slug: toSlug(e.target.value) }) }); }} className={inputCls} placeholder="e.g. Nail Extensions" /></Field>
        <Field label="Short description" hint="One line shown under the title in the navbar."><input value={d.desc} onChange={(e) => set({ desc: e.target.value })} className={inputCls} maxLength={60} /></Field>
        <Field label="Web address" hint={`Link: /services/${toSlug(d.slug) || "…"}`}>
          <input value={d.slug} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} className={inputCls} />
        </Field>
        {slugChanged && <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" />The old link /services/{initial.slug} will stop working. Update any links to it.</p>}
        <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
          <div><p className="text-sm font-medium text-ink">Show in navbar</p><p className="text-xs text-ink-muted">Adds it to the Services dropdown.</p></div>
          <Toggle on={d.visible} onChange={(v) => set({ visible: v })} label="Show in navbar" />
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Cancel</button>
        <button onClick={save} className={solidBtn}>{isNew ? "Add category" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

function AddonForm({ initial, isNew, cats, onSave, onClose }) {
  const [d, setD] = useState(initial);
  const [err, setErr] = useState("");
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const toggleCat = (id) => set({ appliesTo: d.appliesTo.includes(id) ? d.appliesTo.filter((x) => x !== id) : [...d.appliesTo, id] });
  return (
    <Modal title={isNew ? "Add add-on" : "Edit add-on"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. French tips" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Extra time (minutes)"><input type="number" min="0" step="5" value={d.mins} onChange={(e) => set({ mins: e.target.value })} className={inputCls} /></Field>
          <Field label="Price (£)"><input type="number" min="0" value={d.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} /></Field>
        </div>
        <fieldset>
          <legend className="mb-1 text-xs font-medium text-ink">Offered with</legend>
          <p className="mb-2 text-xs text-ink-muted">{d.appliesTo.length === 0 ? "All categories. Tick some to limit it." : "Only the ticked categories."}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {cats.map((c) => <label key={c.id} className="flex items-center gap-2 rounded-lg border border-pink-100 px-2.5 py-1.5 text-sm text-ink"><input type="checkbox" checked={d.appliesTo.includes(c.id)} onChange={() => toggleCat(c.id)} className="accent-[#A63F5D]" />{c.icon} {c.title}</label>)}
          </div>
        </fieldset>
        <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
          <p className="text-sm font-medium text-ink">Active</p><Toggle on={d.active} onChange={(v) => set({ active: v })} label="Active" />
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Cancel</button>
        <button onClick={() => (d.name.trim() ? onSave({ ...d, name: d.name.trim(), mins: Number(d.mins) || 0, price: Number(d.price) || 0 }) : setErr("Enter a name."))} className={solidBtn}>{isNew ? "Add add-on" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

function DeleteCategoryModal({ cat, count, others, onConfirm, onClose }) {
  const [target, setTarget] = useState(others[0]?.id || "");
  return (
    <Modal title={`Delete ${cat.title}?`} onClose={onClose}>
      {count > 0 ? (
        <>
          <p className="text-sm text-ink-muted">{count} {count === 1 ? "service uses" : "services use"} this category. Choose where to move {count === 1 ? "it" : "them"} first.</p>
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${inputCls} mt-3`} aria-label="Move services to">
            {others.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.title}</option>)}
          </select>
        </>
      ) : <p className="text-sm text-ink-muted">This removes the category from the website. It has no services.</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Keep it</button>
        <button disabled={count > 0 && !target} onClick={() => onConfirm(target)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">{count > 0 ? "Move and delete" : "Delete category"}</button>
      </div>
    </Modal>
  );
}

function ExportModal({ cats, onClose, onToast }) {
  const ref = useRef(null);
  const text = exportText(cats);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); onToast("Copied to clipboard"); }
    catch { ref.current?.select(); onToast("Press Ctrl+C to copy"); }
  };
  return (
    <Modal title="Export for website" onClose={onClose} wide>
      <p className="text-sm text-ink-muted">Paste this into <code className="rounded bg-pink-50 px-1">src/data/Services.js</code> to update the navbar dropdown. Only categories that are shown in the navbar are included, in this order.</p>
      <textarea ref={ref} readOnly value={text} rows={Math.min(14, text.split("\n").length + 1)} className="mt-3 w-full rounded-xl border border-pink-200 bg-pink-50/60 p-3 font-mono text-xs text-ink" />
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Close</button>
        <button onClick={copy} className={solidBtn}><Copy size={14} /> Copy code</button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   5. TABS
   ===================================================================== */
function MenuTab({ services, cats, onEdit, onDuplicate, onToggle, onNew }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [st, setSt] = useState("all");
  const catOf = (id) => cats.find((c) => c.id === id);
  const order = (id) => cats.findIndex((c) => c.id === id);
  const rows = services.filter((s) => {
    if (cat !== "all" && s.categoryId !== cat) return false;
    if (st === "active" && !s.active) return false;
    if (st === "inactive" && s.active) return false;
    return `${s.name} ${s.desc}`.toLowerCase().includes(q.trim().toLowerCase());
  }).sort((a, b) => order(a.categoryId) - order(b.categoryId) || a.name.localeCompare(b.name));
  const active = services.filter((s) => s.active);
  const stats = [
    { label: "Active services", value: active.length },
    { label: "Categories in navbar", value: cats.filter((c) => c.visible).length },
    { label: "Average price", value: money(active.length ? Math.round(active.reduce((n, s) => n + s.price, 0) / active.length) : 0) },
    { label: "Phone or in-salon only", value: active.filter((s) => !s.online).length },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="rounded-2xl border border-pink-100 bg-white p-4"><p className="font-serif text-2xl font-semibold text-ink">{s.value}</p><p className="text-xs text-ink-muted">{s.label}</p></div>)}
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search services…" />
          <Select value={cat} onChange={setCat} label="Category"><option value="all">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
          <Select value={st} onChange={setSt} label="Status"><option value="all">All status</option><option value="active">Active</option><option value="inactive">Inactive</option></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Service", "Category", "Duration", "Price", "Active", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No services match. <button onClick={onNew} className="font-medium text-plum hover:underline">Add a service</button></td></tr>}
              {rows.map((s) => {
                const c = catOf(s.categoryId);
                return (
                  <tr key={s.id} className={`hover:bg-pink-50/60 ${s.active ? "" : "opacity-60"}`}>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">{s.name}</p>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                        <span className="max-w-[260px] truncate">{s.desc || "No description"}</span>
                        {!s.online && <Pill tone="amber">Phone only</Pill>}
                        {s.deposit > 0 && <Pill>{money(s.deposit)} deposit</Pill>}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-ink">{c ? <span className="flex items-center gap-1.5"><span>{c.icon}</span>{c.title}</span> : <span className="text-ink-muted">Uncategorised</span>}</td>
                    <td className="px-3 py-3 text-ink">{fmtDur(s.mins)}</td>
                    <td className="px-3 py-3 text-ink">{s.priceFrom && <span className="text-xs text-ink-muted">from </span>}{money(s.price)}</td>
                    <td className="px-3 py-3"><Toggle on={s.active} onChange={() => onToggle(s)} label={`${s.name} active`} /></td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end">
                        <button onClick={() => onEdit(s)} aria-label={`Edit ${s.name}`} className={iconBtn}><Pencil size={15} /></button>
                        <button onClick={() => onDuplicate(s)} aria-label={`Duplicate ${s.name}`} className={iconBtn}><Copy size={15} /></button>
                      </div>
                    </td>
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

function CategoriesTab({ cats, services, onEdit, onMove, onToggle, onDelete }) {
  const count = (id) => services.filter((s) => s.categoryId === id).length;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <Panel>
        <p className="mb-4 text-sm text-ink-muted">Each category is one entry in the website’s Services dropdown. Use the arrows to set the order.</p>
        <ul className="space-y-2">
          {cats.length === 0 && <li className="py-8 text-center text-sm text-ink-muted">No categories yet. Add one to build the menu.</li>}
          {cats.map((c, i) => (
            <li key={c.id} className={`flex items-center gap-3 rounded-xl border border-pink-100 px-3 py-2.5 ${c.visible ? "" : "bg-gray-50"}`}>
              <div className="flex flex-col">
                <button onClick={() => onMove(c.id, -1)} disabled={i === 0} aria-label={`Move ${c.title} up`} className={iconBtn}><ArrowUp size={14} /></button>
                <button onClick={() => onMove(c.id, 1)} disabled={i === cats.length - 1} aria-label={`Move ${c.title} down`} className={iconBtn}><ArrowDown size={14} /></button>
              </div>
              <IconTile icon={c.icon} size="h-10 w-10 text-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{c.title}</p>
                <p className="truncate text-xs text-ink-muted">{c.desc || "No description"} · /services/{c.slug} · {count(c.id)} {count(c.id) === 1 ? "service" : "services"}</p>
              </div>
              <Toggle on={c.visible} onChange={() => onToggle(c)} label={`Show ${c.title} in navbar`} />
              <button onClick={() => onEdit(c)} aria-label={`Edit ${c.title}`} className={iconBtn}><Pencil size={15} /></button>
              <button onClick={() => onDelete(c)} aria-label={`Delete ${c.title}`} className={iconBtn}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      </Panel>
      <NavPreview cats={cats} />
    </div>
  );
}

function AddonsTab({ addons, cats, onEdit, onToggle, onRemove, onNew }) {
  const label = (a) => (a.appliesTo.length === 0 ? "All categories" : a.appliesTo.map((id) => cats.find((c) => c.id === id)?.title).filter(Boolean).join(", "));
  return (
    <Panel>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Add-on", "Offered with", "Extra time", "Price", "Active", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-pink-100">
            {addons.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No add-ons yet. <button onClick={onNew} className="font-medium text-plum hover:underline">Add an add-on</button></td></tr>}
            {addons.map((a) => (
              <tr key={a.id} className={`hover:bg-pink-50/60 ${a.active ? "" : "opacity-60"}`}>
                <td className="px-3 py-3 font-medium text-ink">{a.name}</td>
                <td className="max-w-[240px] truncate px-3 py-3 text-ink-muted">{label(a)}</td>
                <td className="px-3 py-3 text-ink">+{fmtDur(a.mins)}</td>
                <td className="px-3 py-3 text-ink">+{money(a.price)}</td>
                <td className="px-3 py-3"><Toggle on={a.active} onChange={() => onToggle(a)} label={`${a.name} active`} /></td>
                <td className="px-3 py-3"><div className="flex justify-end"><button onClick={() => onEdit(a)} aria-label={`Edit ${a.name}`} className={iconBtn}><Pencil size={15} /></button><button onClick={() => onRemove(a)} aria-label={`Delete ${a.name}`} className={iconBtn}><Trash2 size={15} /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* =====================================================================
   6. ROOT
   ===================================================================== */
const ServiceManager = ({ tab = "menu", setTab = () => {}, importedRows }) => {
  const [cats, setCats] = useState(SEED_CATS);
  const [services, setServices] = useState(SEED_SERVICES);
  const [addons, setAddons] = useState(SEED_ADDONS);
  const [svcForm, setSvcForm] = useState(null);
  const [catForm, setCatForm] = useState(null);
  const [addonForm, setAddonForm] = useState(null);
  const [catDelete, setCatDelete] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState("");

  const current = TABS.some((t) => t.key === tab) ? tab : "menu";
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  /* Dev import: replaces the rows behind the tab you are on (memory only) */
  useEffect(() => {
    if (!importedRows?.length) return;
    if (current === "menu") {
      const nextCats = [...cats];
      const idFor = (label) => {
        const hit = nextCats.find((c) => norm(c.title) === norm(label) || c.slug === toSlug(label));
        if (hit) return hit.id;
        const c = { id: uid(), icon: "💅", title: label || "Uncategorised", desc: "", slug: toSlug(label) || uid(), visible: true };
        nextCats.push(c);
        return c.id;
      };
      const rows = importedRows.map((r) => S(uid(), idFor(pick(r, "category", "group")), pick(r, "service", "name", "treatment") || "Unnamed", parseDur(pick(r, "duration", "time", "minutes") || 60), parsePrice(pick(r, "price", "cost")), { active: parseBool(pick(r, "active", "status")) }));
      setCats(nextCats); setServices(rows);
    } else if (current === "categories") {
      const next = importedRows
        .map((r, i) => ({ id: uid(), icon: pick(r, "icon", "emoji") || "💅", title: pick(r, "category", "title", "name") || "Unnamed", desc: pick(r, "description", "desc"), slug: toSlug(pick(r, "slug") || pick(r, "category", "title", "name")) || uid(), visible: parseBool(pick(r, "visible", "shown", "navbar")), order: Number(pick(r, "order")) || i }))
        .sort((a, b) => a.order - b.order).map(({ order, ...c }) => c);
      setServices((ss) => ss.map((s) => ({ ...s, categoryId: next.find((c) => norm(c.title) === norm(cats.find((o) => o.id === s.categoryId)?.title || ""))?.id || next[0]?.id || "" })));
      setCats(next);
    } else {
      setAddons(importedRows.map((r) => ({ id: uid(), name: pick(r, "addon", "name") || "Unnamed", mins: parseDur(pick(r, "extratime", "duration", "minutes") || 0), price: parsePrice(pick(r, "price", "cost")), active: parseBool(pick(r, "active", "status")), appliesTo: [] })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  /* Services */
  const blankService = () => S(uid(), cats[0]?.id || "", "", 60, 0);
  const saveService = (rec) => {
    setServices((ss) => (ss.some((s) => s.id === rec.id) ? ss.map((s) => (s.id === rec.id ? rec : s)) : [...ss, rec]));
    setToast(svcForm.isNew ? `${rec.name} added` : "Service saved"); setSvcForm(null);
  };
  const deleteService = (s) => { setServices((ss) => ss.filter((x) => x.id !== s.id)); setToast(`${s.name} deleted`); setSvcForm(null); };
  const duplicate = (s) => setSvcForm({ draft: { ...s, id: uid(), name: `${s.name} (copy)`, bookedCount: 0 }, isNew: true });
  const toggleService = (s) => { setServices((ss) => ss.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x))); setToast(`${s.name} ${s.active ? "deactivated" : "activated"}`); };

  /* Categories */
  const saveCategory = (rec) => {
    setCats((cs) => (cs.some((c) => c.id === rec.id) ? cs.map((c) => (c.id === rec.id ? rec : c)) : [...cs, rec]));
    setToast(catForm.isNew ? `${rec.title} added` : "Category saved"); setCatForm(null);
  };
  const moveCat = (id, dir) => setCats((cs) => {
    const i = cs.findIndex((c) => c.id === id), j = i + dir;
    if (j < 0 || j >= cs.length) return cs;
    const n = [...cs]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  const confirmDeleteCategory = (targetId) => {
    if (targetId) setServices((ss) => ss.map((s) => (s.categoryId === catDelete.id ? { ...s, categoryId: targetId } : s)));
    setAddons((as) => as.map((a) => ({ ...a, appliesTo: a.appliesTo.filter((id) => id !== catDelete.id) })));
    setCats((cs) => cs.filter((c) => c.id !== catDelete.id));
    setToast(`${catDelete.title} deleted`); setCatDelete(null);
  };

  /* Add-ons */
  const saveAddon = (rec) => {
    setAddons((as) => (as.some((a) => a.id === rec.id) ? as.map((a) => (a.id === rec.id ? rec : a)) : [...as, rec]));
    setToast(addonForm.isNew ? `${rec.name} added` : "Add-on saved"); setAddonForm(null);
  };

  const action =
    current === "menu" ? <button onClick={() => setSvcForm({ draft: blankService(), isNew: true })} className={solidBtn}><Plus size={16} /> Add service</button>
    : current === "categories" ? (<>
        <button onClick={() => setExportOpen(true)} className={ghostBtn}><Code2 size={14} className="mr-1 inline" />Export for website</button>
        <button onClick={() => setCatForm({ draft: { id: uid(), icon: "💅", title: "", desc: "", slug: "", visible: true }, isNew: true })} className={solidBtn}><Plus size={16} /> Add category</button>
      </>)
    : <button onClick={() => setAddonForm({ draft: { id: uid(), name: "", mins: 10, price: 0, active: true, appliesTo: [] }, isNew: true })} className={solidBtn}><Plus size={16} /> Add add-on</button>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Services</h1>
          <p className="mt-1 text-sm text-ink-muted">Your treatment menu, the categories in the website navbar, and add-ons.</p>
        </div>
        <div className="flex flex-wrap gap-2">{action}</div>
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => setTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>

      {current === "menu" && <MenuTab services={services} cats={cats} onEdit={(s) => setSvcForm({ draft: { ...s }, isNew: false })} onDuplicate={duplicate} onToggle={toggleService} onNew={() => setSvcForm({ draft: blankService(), isNew: true })} />}
      {current === "categories" && <CategoriesTab cats={cats} services={services} onEdit={(c) => setCatForm({ draft: { ...c }, isNew: false })} onMove={moveCat}
        onToggle={(c) => setCats((cs) => cs.map((x) => (x.id === c.id ? { ...x, visible: !x.visible } : x)))}
        onDelete={(c) => (cats.length > 1 || !services.some((s) => s.categoryId === c.id) ? setCatDelete(c) : setToast("Add another category first, then move these services."))} />}
      {current === "addons" && <AddonsTab addons={addons} cats={cats} onEdit={(a) => setAddonForm({ draft: { ...a }, isNew: false })}
        onToggle={(a) => setAddons((as) => as.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x)))}
        onRemove={(a) => { setAddons((as) => as.filter((x) => x.id !== a.id)); setToast(`${a.name} deleted`); }}
        onNew={() => setAddonForm({ draft: { id: uid(), name: "", mins: 10, price: 0, active: true, appliesTo: [] }, isNew: true })} />}

      {svcForm && <ServiceForm key={svcForm.draft.id} initial={svcForm.draft} isNew={svcForm.isNew} cats={cats} onSave={saveService} onDelete={deleteService} onClose={() => setSvcForm(null)} />}
      {catForm && <CategoryForm key={catForm.draft.id} initial={catForm.draft} isNew={catForm.isNew} cats={cats} onSave={saveCategory} onClose={() => setCatForm(null)} />}
      {addonForm && <AddonForm key={addonForm.draft.id} initial={addonForm.draft} isNew={addonForm.isNew} cats={cats} onSave={saveAddon} onClose={() => setAddonForm(null)} />}
      {catDelete && <DeleteCategoryModal cat={catDelete} count={services.filter((s) => s.categoryId === catDelete.id).length} others={cats.filter((c) => c.id !== catDelete.id)} onConfirm={confirmDeleteCategory} onClose={() => setCatDelete(null)} />}
      {exportOpen && <ExportModal cats={cats} onClose={() => setExportOpen(false)} onToast={setToast} />}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default ServiceManager;