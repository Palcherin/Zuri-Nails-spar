/**
 * Artist (nail tech) manager: add, edit, deactivate, expertise, schedules, leave, performance.
 *
 * PUT THIS FILE AT: src/admin/pages/ArtistManager.jsx
 * It is picked up automatically by the "artists" item in AdminDashboard.jsx
 * (names: ["artists", "artist", "staff"] -> "artist" + "manager" = ArtistManager).
 *
 * Props from the shell: { go, role, item, tab, setTab, importedRows }
 *
 * TABS (keys must match SECTIONS.artists in AdminDashboard.jsx)
 *   team         cards, filters, add/edit drawer (profile, expertise, pricing, availability, notes)
 *   schedules    weekly hours for every artist in one grid
 *   timeoff      leave requests, approval with booking-conflict check, 14-day team leave calendar
 *   performance  bookings, rating, rebooking and revenue per artist
 *
 * RULES BAKED IN
 *   - Status is derived: "On leave" appears automatically when today is inside an approved leave.
 *   - Deactivate is the default way to remove someone. It keeps booking history, reviews and reports.
 *   - Deactivating or approving leave with future bookings forces a reassign / notify decision.
 *   - Real delete is only allowed for artists with zero history, and needs the name typed in.
 *   - Commission, certificates, contract and notes are admin-only (role === "admin").
 *
 * DEV IMPORT (Dev strip in the shell)
 *   Team tab:     CSV/JSON with Name, Role, Expertise ("Gel; Nail art"), Status, Years, Phone ...
 *   Time off tab: CSV/JSON with Artist (name), Type, From, To, Reason, Status (YYYY-MM-DD dates)
 *
 * TODO for production: replace the SEED_* data and the setX calls with your API.
 */
import { useEffect, useState } from "react";
import { api } from "../sections/adminApi.jsx";
import { Plus, Search, X, Pencil, UserX, UserCheck, Trash2, CalendarOff, Check, AlertTriangle, Star, Camera } from "lucide-react";

/* =====================================================================
   1. CONSTANTS (swap SERVICES for the list from your Services page / API)
   ===================================================================== */
const SERVICES = [
  { id: "gel", name: "Gel manicure" },
  { id: "acrylic", name: "Acrylic" },
  { id: "builder", name: "Builder gel" },
  { id: "art", name: "Nail art" },
  { id: "pedi", name: "Pedicure" },
  { id: "bridal", name: "Bridal" },
];
const LEVELS = ["Junior", "Senior", "Specialist"];
const ROLES = ["Nail technician", "Senior artist", "Nail artist", "Salon manager"];
const LEAVE_TYPES = ["Annual", "Sick", "Training", "Other"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TABS = [
  { key: "team", label: "Team" },
  { key: "schedules", label: "Schedules" },
  { key: "timeoff", label: "Time off" },
  { key: "performance", label: "Performance" },
];

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";

/* =====================================================================
   2. HELPERS
   ===================================================================== */
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = (x) => JSON.parse(JSON.stringify(x));
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return toISO(d); };
const fmt = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");
const svcName = (id) => SERVICES.find((s) => s.id === id)?.name || id;
const initials = (name) => name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};

const defaultHours = () => DAYS.map((_, i) => ({ on: i < 6, start: i < 5 ? "09:00" : "10:00", end: i < 5 ? "17:30" : "16:00" }));
const blankArtist = () => ({
  id: uid(), name: "", role: ROLES[0], bio: "", years: 0, languages: "English", handle: "", photo: "",
  showPublic: true, active: true, expertise: [], priceOverrides: {}, hours: defaultHours(),
  maxPerDay: 8, breakMins: 30, commission: 40, certs: "", contractEnd: "", notes: "",
  changedBy: "", changedAt: "", stats: { bookings: 0, rating: 0, rebook: 0, revenue: 0 },
});
const mk = (p) => ({ ...blankArtist(), ...p });

/* Seed data so the page works before an API exists */
const SEED_ARTISTS = [
  mk({ id: "a1", name: "Amara Okafor", role: "Senior artist", years: 8, languages: "English, Igbo", handle: "@amara.nails",
    bio: "Hand-painted detail and bridal sets.", expertise: [{ service: "gel", level: "Specialist" }, { service: "art", level: "Specialist" }, { service: "bridal", level: "Senior" }],
    stats: { bookings: 46, rating: 4.9, rebook: 72, revenue: 3120 } }),
  mk({ id: "a2", name: "Lena Fischer", role: "Nail technician", years: 5, languages: "English, German",
    expertise: [{ service: "acrylic", level: "Specialist" }, { service: "builder", level: "Senior" }, { service: "gel", level: "Senior" }],
    stats: { bookings: 41, rating: 4.7, rebook: 64, revenue: 2780 } }),
  mk({ id: "a3", name: "Priya Nair", role: "Nail technician", years: 4,
    expertise: [{ service: "pedi", level: "Specialist" }, { service: "gel", level: "Senior" }],
    stats: { bookings: 33, rating: 4.8, rebook: 69, revenue: 1960 } }),
  mk({ id: "a4", name: "Jo Whitfield", role: "Nail artist", years: 1,
    expertise: [{ service: "gel", level: "Junior" }, { service: "art", level: "Junior" }, { service: "pedi", level: "Junior" }],
    stats: { bookings: 18, rating: 4.5, rebook: 51, revenue: 840 } }),
];
const SEED_LEAVES = [
  { id: "l1", artistId: "a3", type: "Annual", from: addDays(4), to: addDays(8), reason: "Family trip", status: "Approved" },
  { id: "l2", artistId: "a4", type: "Training", from: addDays(10), to: addDays(11), reason: "Colour theory course", status: "Pending" },
  { id: "l3", artistId: "a2", type: "Sick", from: addDays(-1), to: addDays(1), reason: "", status: "Approved" },
];
const SEED_BOOKINGS = [
  { id: "b1", artistId: "a1", date: addDays(2), time: "10:00", customer: "Customer A", service: "gel" },
  { id: "b2", artistId: "a1", date: addDays(3), time: "13:00", customer: "Customer B", service: "bridal" },
  { id: "b3", artistId: "a1", date: addDays(6), time: "11:30", customer: "Customer C", service: "art" },
  { id: "b4", artistId: "a2", date: addDays(3), time: "09:30", customer: "Customer D", service: "acrylic" },
  { id: "b5", artistId: "a2", date: addDays(9), time: "14:00", customer: "Customer E", service: "builder" },
  { id: "b6", artistId: "a3", date: addDays(12), time: "10:00", customer: "Customer F", service: "pedi" },
  { id: "b7", artistId: "a3", date: addDays(13), time: "15:00", customer: "Customer G", service: "gel" },
  { id: "b8", artistId: "a4", date: addDays(10), time: "12:00", customer: "Customer H", service: "gel" },
];

/* Import row -> artist / leave (columns matched by name, case and punctuation ignored) */
function artistFromRow(r) {
  const exp = pick(r, "expertise", "skills", "services").split(/[;,|]/).map((x) => x.trim()).filter(Boolean)
    .map((label) => SERVICES.find((s) => norm(s.name) === norm(label) || s.id === norm(label)))
    .filter(Boolean).map((s) => ({ service: s.id, level: "Senior" }));
  return mk({
    name: pick(r, "name", "artist", "fullname") || "Unnamed",
    role: pick(r, "role", "title") || ROLES[0],
    years: Number(pick(r, "years", "experience")) || 0,
    handle: pick(r, "handle", "instagram"),
    languages: pick(r, "languages") || "English",
    active: norm(pick(r, "status")) !== "inactive",
    expertise: exp,
  });
}
function leaveFromRow(r, artists) {
  const name = norm(pick(r, "artist", "name"));
  const a = artists.find((x) => norm(x.name) === name);
  if (!a) return null;
  return { id: uid(), artistId: a.id, type: pick(r, "type") || "Other", from: pick(r, "from", "start"), to: pick(r, "to", "end"), reason: pick(r, "reason"), status: pick(r, "status") || "Approved" };
}

/* =====================================================================
   3. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700", red: "bg-red-50 text-red-600" };
const Pill = ({ tone = "pink", children }) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
const STATUS_TONE = { Active: "green", "On leave": "amber", Inactive: "grey", Approved: "green", Pending: "amber", Declined: "red" };

const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);

function Avatar({ a, size = "h-12 w-12" }) {
  return a.photo
    ? <img src={a.photo} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
    : <span className={`${size} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink-200 to-pink-300 text-sm font-semibold text-plum-dark`}>{initials(a.name)}</span>;
}

const Field = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink">{label}</span>
    {children}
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
      <div role="dialog" aria-modal="true" aria-label={title}
        className={side ? "flex h-full w-full max-w-xl flex-col bg-white shadow-xl" : "max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"}>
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

/** One day of working hours. Used by the drawer and the Schedules grid. */
function DayCell({ h, onChange }) {
  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={() => onChange({ ...h, on: !h.on })}
        className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ${h.on ? "bg-emerald-50 text-emerald-700" : "bg-pink-50 text-ink-muted"}`}>
        {h.on ? "Working" : "Off"}
      </button>
      {h.on && (
        <div className="flex flex-col gap-1">
          <input type="time" aria-label="Start" value={h.start} onChange={(e) => onChange({ ...h, start: e.target.value })} className="rounded-md border border-pink-200 px-1.5 py-1 text-xs text-ink" />
          <input type="time" aria-label="End" value={h.end} onChange={(e) => onChange({ ...h, end: e.target.value })} className="rounded-md border border-pink-200 px-1.5 py-1 text-xs text-ink" />
        </div>
      )}
    </div>
  );
}

/** Asks what to do with each affected booking. Used by deactivate AND leave approval. */
function ConflictModal({ title, intro, conflicts, candidatesFor, confirmLabel, onConfirm, onCancel, artistNameOf }) {
  const [choices, setChoices] = useState(() => Object.fromEntries(conflicts.map((b) => [b.id, candidatesFor(b)[0]?.id || "notify"])));
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="flex items-start gap-2 text-sm text-ink-muted"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />{intro}</p>
      <ul className="mt-4 space-y-2">
        {conflicts.map((b) => (
          <li key={b.id} className="rounded-xl border border-pink-100 bg-blush/60 p-3">
            <p className="text-sm font-medium text-ink">{fmt(b.date)} · {b.time} · {svcName(b.service)}</p>
            <p className="text-xs text-ink-muted">{b.customer} · currently with {artistNameOf(b.artistId)}</p>
            <select value={choices[b.id]} onChange={(e) => setChoices((c) => ({ ...c, [b.id]: e.target.value }))} className={`${inputCls} mt-2`} aria-label={`Resolution for ${b.customer}`}>
              {candidatesFor(b).map((c) => <option key={c.id} value={c.id}>Reassign to {c.name}</option>)}
              <option value="notify">No qualified artist free: notify customer to reschedule</option>
            </select>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onCancel} className={ghostBtn}>Cancel</button>
        <button onClick={() => onConfirm(choices)} className={solidBtn}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   4. ARTIST DRAWER (add / edit)
   ===================================================================== */
const DRAWER_SECTIONS = [
  { key: "profile", label: "Profile" },
  { key: "expertise", label: "Expertise" },
  { key: "pricing", label: "Pricing" },
  { key: "availability", label: "Availability" },
  { key: "admin", label: "Admin notes", adminOnly: true },
];

function ArtistDrawer({ initial, isNew, isAdmin, hasHistory, onSave, onClose, onDeactivate, onReactivate, onDelete }) {
  const [d, setD] = useState(() => clone(initial));
  const [section, setSection] = useState("profile");
  const [err, setErr] = useState("");
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const sections = DRAWER_SECTIONS.filter((s) => !s.adminOnly || isAdmin);

  const has = (id) => d.expertise.find((e) => e.service === id);
  const toggleSkill = (id) => set({ expertise: has(id) ? d.expertise.filter((e) => e.service !== id) : [...d.expertise, { service: id, level: "Senior" }] });
  const setLevel = (id, level) => set({ expertise: d.expertise.map((e) => (e.service === id ? { ...e, level } : e)) });
  const setOverride = (id, key, val) => set({ priceOverrides: { ...d.priceOverrides, [id]: { ...d.priceOverrides[id], [key]: val } } });
  const setDay = (i, h) => set({ hours: d.hours.map((x, j) => (j === i ? h : x)) });

  const onPhoto = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => set({ photo: String(r.result) });
    r.readAsDataURL(f);
  };
  const save = () => {
    if (!d.name.trim()) { setErr("Enter the artist’s name."); setSection("profile"); return; }
    onSave({ ...d, name: d.name.trim() });
  };

  return (
    <Modal title={isNew ? "Add artist" : d.name} onClose={onClose} side>
      <header className="flex items-start gap-3 border-b border-pink-100 p-5">
        <Avatar a={d} size="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-serif text-xl font-semibold text-ink">{isNew ? "Add artist" : d.name}</h2>
          <p className="text-xs text-ink-muted">{isNew ? "Fill in the details, then save." : d.changedAt ? `Last changed by ${d.changedBy} on ${fmt(d.changedAt)}` : "No changes recorded yet"}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>

      <nav role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-100 px-3">
        {sections.map((s) => (
          <button key={s.key} role="tab" aria-selected={section === s.key} onClick={() => setSection(s.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${section === s.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{s.label}</button>
        ))}
      </nav>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {section === "profile" && (
          <>
            <div className="flex items-center gap-3">
              <Avatar a={d} size="h-16 w-16" />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-pink-200 px-3 py-1.5 text-sm text-ink hover:bg-pink-50">
                <Camera size={14} /> {d.photo ? "Change photo" : "Upload photo"}
                <input type="file" accept="image/*" hidden onChange={onPhoto} />
              </label>
            </div>
            <Field label="Full name"><input value={d.name} onChange={(e) => { set({ name: e.target.value }); setErr(""); }} className={inputCls} placeholder="e.g. Amara Okafor" />{err && <span className="mt-1 block text-xs text-red-600">{err}</span>}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role"><select value={d.role} onChange={(e) => set({ role: e.target.value })} className={inputCls}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
              <Field label="Years of experience"><input type="number" min="0" value={d.years} onChange={(e) => set({ years: Number(e.target.value) })} className={inputCls} /></Field>
              <Field label="Languages"><input value={d.languages} onChange={(e) => set({ languages: e.target.value })} className={inputCls} /></Field>
              <Field label="Social handle"><input value={d.handle} onChange={(e) => set({ handle: e.target.value })} className={inputCls} placeholder="@name" /></Field>
            </div>
            <Field label="Bio" hint="Shown on the public site if the profile is visible."><textarea rows={3} value={d.bio} onChange={(e) => set({ bio: e.target.value })} className={inputCls} /></Field>
            <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
              <div><p className="text-sm font-medium text-ink">Show on public site</p><p className="text-xs text-ink-muted">Customers can see and pick this artist.</p></div>
              <Toggle on={d.showPublic} onChange={(v) => set({ showPublic: v })} label="Show on public site" />
            </div>
          </>
        )}

        {section === "expertise" && (
          <>
            <p className="text-sm text-ink-muted">Tick the services this artist performs. The booking form only offers them for these services.</p>
            <ul className="space-y-2">
              {SERVICES.map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-xl border border-pink-100 px-3 py-2.5">
                  <input type="checkbox" id={`sk-${s.id}`} checked={!!has(s.id)} onChange={() => toggleSkill(s.id)} className="h-4 w-4 accent-[#A63F5D]" />
                  <label htmlFor={`sk-${s.id}`} className="flex-1 text-sm text-ink">{s.name}</label>
                  {has(s.id) && (
                    <select value={has(s.id).level} onChange={(e) => setLevel(s.id, e.target.value)} aria-label={`${s.name} level`} className="rounded-lg border border-pink-200 px-2 py-1 text-xs text-ink">
                      {LEVELS.map((l) => <option key={l}>{l}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {section === "pricing" && (
          <>
            <p className="text-sm text-ink-muted">Optional. Leave blank to use the standard price and duration from Services.</p>
            {d.expertise.length === 0 && <p className="rounded-xl bg-pink-50 p-4 text-sm text-ink-muted">Add expertise first, then set overrides here.</p>}
            <ul className="space-y-2">
              {d.expertise.map((e) => (
                <li key={e.service} className="grid grid-cols-[1fr_88px_88px] items-end gap-2 rounded-xl border border-pink-100 p-3">
                  <span className="text-sm font-medium text-ink">{svcName(e.service)}</span>
                  <Field label="Price (£)"><input type="number" min="0" value={d.priceOverrides[e.service]?.price ?? ""} onChange={(ev) => setOverride(e.service, "price", ev.target.value)} placeholder="Default" className={inputCls} /></Field>
                  <Field label="Minutes"><input type="number" min="0" step="5" value={d.priceOverrides[e.service]?.minutes ?? ""} onChange={(ev) => setOverride(e.service, "minutes", ev.target.value)} placeholder="Default" className={inputCls} /></Field>
                </li>
              ))}
            </ul>
          </>
        )}

        {section === "availability" && (
          <>
            <ul className="space-y-2">
              {DAYS.map((day, i) => (
                <li key={day} className="flex items-start gap-4 rounded-xl border border-pink-100 px-3 py-2.5">
                  <span className="w-10 pt-0.5 text-sm font-medium text-ink">{day}</span>
                  <DayCell h={d.hours[i]} onChange={(h) => setDay(i, h)} />
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Max bookings per day"><input type="number" min="1" value={d.maxPerDay} onChange={(e) => set({ maxPerDay: Number(e.target.value) })} className={inputCls} /></Field>
              <Field label="Break (minutes)"><input type="number" min="0" step="5" value={d.breakMins} onChange={(e) => set({ breakMins: Number(e.target.value) })} className={inputCls} /></Field>
            </div>
          </>
        )}

        {section === "admin" && isAdmin && (
          <>
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">Only admins can see this section.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Commission (%)" hint="Feeds Payments and Reports."><input type="number" min="0" max="100" value={d.commission} onChange={(e) => set({ commission: Number(e.target.value) })} className={inputCls} /></Field>
              <Field label="Contract ends"><input type="date" value={d.contractEnd} onChange={(e) => set({ contractEnd: e.target.value })} className={inputCls} /></Field>
            </div>
            <Field label="Certificates and insurance"><textarea rows={2} value={d.certs} onChange={(e) => set({ certs: e.target.value })} className={inputCls} placeholder="e.g. Level 3 Nail Technology, insurance renews 01 Mar" /></Field>
            <Field label="Internal notes"><textarea rows={3} value={d.notes} onChange={(e) => set({ notes: e.target.value })} className={inputCls} /></Field>
          </>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-pink-100 p-4">
        {!isNew && (d.active
          ? <button onClick={() => onDeactivate(initial)} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50"><UserX size={14} /> Deactivate</button>
          : <button onClick={() => onReactivate(initial)} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"><UserCheck size={14} /> Reactivate</button>)}
        {!isNew && isAdmin && (
          <button onClick={() => onDelete(initial)} disabled={hasHistory} title={hasHistory ? "This artist has booking history. Deactivate instead." : "Delete permanently"}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={14} /> Delete</button>
        )}
        <span className="ml-auto flex gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          <button onClick={save} className={solidBtn}>{isNew ? "Add artist" : "Save changes"}</button>
        </span>
      </footer>
    </Modal>
  );
}

/* =====================================================================
   5. TABS
   ===================================================================== */
function TeamTab({ artists, statusOf, nextChange, onEdit, onToggleActive, imported }) {
  const [q, setQ] = useState("");
  const [exp, setExp] = useState("all");
  const [st, setSt] = useState("working");
  const list = artists.filter((a) => {
    const s = statusOf(a);
    if (st === "working" && s === "Inactive") return false;
    if (["Active", "On leave", "Inactive"].includes(st) && s !== st) return false;
    if (exp !== "all" && !a.expertise.some((e) => e.service === exp)) return false;
    return `${a.name} ${a.role}`.toLowerCase().includes(q.trim().toLowerCase());
  });
  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search artists…" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
          </label>
          <select value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Filter by expertise" className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink">
            <option value="all">All expertise</option>
            {SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="Filter by status" className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink">
            <option value="working">Active and on leave</option>
            <option value="Active">Active only</option>
            <option value="On leave">On leave</option>
            <option value="Inactive">Inactive</option>
            <option value="everyone">Everyone</option>
          </select>
        </div>
        {imported && <p className="mt-3 text-xs text-ink-muted">Showing {imported} artists from your imported file. Edits stay in memory only.</p>}
      </Panel>

      {list.length === 0 ? (
        <Panel><p className="py-8 text-center text-sm text-ink-muted">No artists match these filters. Clear the search or choose “Everyone”.</p></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => {
            const s = statusOf(a);
            return (
              <Panel key={a.id} className={s === "Inactive" ? "opacity-70" : ""}>
                <div className="flex items-start gap-3">
                  <Avatar a={a} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-lg font-semibold text-ink">{a.name}</p>
                    <p className="text-xs text-ink-muted">{a.role} · {a.years} yr{a.years === 1 ? "" : "s"}</p>
                  </div>
                  <Pill tone={STATUS_TONE[s]}>{s}</Pill>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {a.expertise.length === 0 && <span className="text-xs text-ink-muted">No expertise set</span>}
                  {a.expertise.map((e) => <Pill key={e.service}>{svcName(e.service)}{e.level === "Specialist" ? " ★" : ""}</Pill>)}
                </div>
                <p className="mt-3 text-xs text-ink-muted">{nextChange(a) || "No upcoming changes"}{!a.showPublic && " · Hidden from public site"}</p>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => onEdit(a)} className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 px-3 py-1.5 text-sm font-medium text-plum hover:bg-pink-50"><Pencil size={13} /> Edit</button>
                  <button onClick={() => onToggleActive(a)} className="rounded-full px-3 py-1.5 text-sm text-ink-muted hover:bg-pink-50 hover:text-ink">{a.active ? "Deactivate" : "Reactivate"}</button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SchedulesTab({ artists, onChangeHours }) {
  const list = artists.filter((a) => a.active);
  return (
    <Panel>
      <p className="mb-4 text-sm text-ink-muted">Weekly working hours. Changes save as you edit. Approved leave overrides these hours.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="bg-pink-50 text-xs text-ink-muted">
              <th className="px-3 py-2 font-medium first:rounded-l-lg">Artist</th>
              {DAYS.map((d) => <th key={d} className="px-3 py-2 font-medium">{d}</th>)}
              <th className="px-3 py-2 font-medium last:rounded-r-lg">Max / day</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pink-100">
            {list.map((a) => (
              <tr key={a.id} className="align-top">
                <td className="px-3 py-3"><div className="flex items-center gap-2"><Avatar a={a} size="h-8 w-8" /><span className="font-medium text-ink">{a.name}</span></div></td>
                {a.hours.map((h, i) => <td key={i} className="px-3 py-3"><DayCell h={h} onChange={(nh) => onChangeHours(a.id, i, nh)} /></td>)}
                <td className="px-3 py-3 text-ink">{a.maxPerDay}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function TimeOffTab({ artists, leaves, onApprove, onDecline, onRemove }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(i));
  const active = artists.filter((a) => a.active);
  const status = (id, date) => {
    const l = leaves.find((x) => x.artistId === id && x.status !== "Declined" && x.from <= date && date <= x.to);
    return l ? l.status : null;
  };
  const dow = (date) => (new Date(`${date}T00:00`).getDay() + 6) % 7;
  const sorted = [...leaves].sort((a, b) => a.from.localeCompare(b.from));
  const nameOf = (id) => artists.find((a) => a.id === id)?.name || "Unknown";

  return (
    <div className="space-y-5">
      <Panel>
        <h2 className="mb-1 font-serif text-lg font-semibold text-ink">Next 14 days</h2>
        <p className="mb-4 text-xs text-ink-muted">Amber is approved leave, outlined is pending. A red date means half the team or more is away.</p>
        <div className="overflow-x-auto">
          <div className="grid min-w-[760px] text-xs" style={{ gridTemplateColumns: `130px repeat(${days.length}, 1fr)` }}>
            <span />
            {days.map((d) => {
              const away = active.filter((a) => status(a.id, d) === "Approved").length;
              return <span key={d} className={`pb-2 text-center ${away >= active.length / 2 && away > 0 ? "font-semibold text-red-600" : "text-ink-muted"}`}>{fmt(d)}</span>;
            })}
            {active.map((a) => (
              <div key={a.id} className="contents">
                <span className="truncate py-1 pr-2 text-sm text-ink">{a.name}</span>
                {days.map((d) => {
                  const s = status(a.id, d);
                  const off = !a.hours[dow(d)].on;
                  return <span key={d} title={s || (off ? "Day off" : "Working")} className={`m-0.5 h-7 rounded-md ${s === "Approved" ? "bg-amber-300" : s === "Pending" ? "border border-dashed border-amber-400 bg-amber-50" : off ? "bg-gray-100" : "bg-pink-50"}`} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-4 font-serif text-lg font-semibold text-ink">Leave requests</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Artist", "Type", "Dates", "Reason", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {sorted.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">No leave recorded. Use “Add leave” to start.</td></tr>}
              {sorted.map((l) => (
                <tr key={l.id} className="hover:bg-pink-50/60">
                  <td className="px-3 py-3 font-medium text-ink">{nameOf(l.artistId)}</td>
                  <td className="px-3 py-3 text-ink">{l.type}</td>
                  <td className="px-3 py-3 text-ink">{fmt(l.from)}{l.to !== l.from && ` – ${fmt(l.to)}`}</td>
                  <td className="px-3 py-3 text-ink-muted">{l.reason || "—"}</td>
                  <td className="px-3 py-3"><Pill tone={STATUS_TONE[l.status] || "pink"}>{l.status}</Pill></td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-2">
                      {l.status === "Pending" && (<>
                        <button onClick={() => onApprove(l)} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"><Check size={12} /> Approve</button>
                        <button onClick={() => onDecline(l)} className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100">Decline</button>
                      </>)}
                      {l.status !== "Pending" && <button onClick={() => onRemove(l)} className="rounded-full px-2.5 py-1 text-xs text-ink-muted hover:bg-pink-50 hover:text-ink">Remove</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function PerformanceTab({ artists }) {
  const list = artists.filter((a) => a.active);
  const max = Math.max(1, ...list.map((a) => a.stats.revenue));
  return (
    <Panel>
      <p className="mb-4 text-sm text-ink-muted">Last 30 days. Sample figures until your API is connected.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Artist", "Bookings", "Rating", "Rebooking", "Revenue"].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-pink-100">
            {list.map((a) => (
              <tr key={a.id} className="hover:bg-pink-50/60">
                <td className="px-3 py-3"><div className="flex items-center gap-2"><Avatar a={a} size="h-8 w-8" /><span className="font-medium text-ink">{a.name}</span></div></td>
                <td className="px-3 py-3 text-ink">{a.stats.bookings}</td>
                <td className="px-3 py-3 text-ink"><span className="inline-flex items-center gap-1"><Star size={13} className="fill-current text-pink-500" />{a.stats.rating.toFixed(1)}</span></td>
                <td className="px-3 py-3 text-ink">{a.stats.rebook}%</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2"><span className="w-16 text-ink">£{a.stats.revenue.toLocaleString()}</span>
                    <span className="h-2 flex-1 rounded-full bg-pink-100"><span className="block h-2 rounded-full bg-plum" style={{ width: `${(a.stats.revenue / max) * 100}%` }} /></span></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* =====================================================================
   6. ADD LEAVE DIALOG
   ===================================================================== */
function LeaveModal({ artists, onSubmit, onClose }) {
  const first = artists.find((a) => a.active)?.id || "";
  const [f, setF] = useState({ artistId: first, type: LEAVE_TYPES[0], from: addDays(0), to: addDays(0), reason: "" });
  const bad = !f.artistId || !f.from || !f.to || f.to < f.from;
  return (
    <Modal title="Add leave" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Artist"><select value={f.artistId} onChange={(e) => setF({ ...f, artistId: e.target.value })} className={inputCls}>{artists.filter((a) => a.active).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Type"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className={inputCls}>{LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From"><input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to })} className={inputCls} /></Field>
          <Field label="To"><input type="date" min={f.from} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={inputCls} /></Field>
        </div>
        <Field label="Reason (optional)"><input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className={inputCls} /></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Cancel</button>
        <button disabled={bad} onClick={() => onSubmit({ ...f, id: uid(), status: "Approved" })} className={solidBtn}>Add leave</button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   7. ROOT
   ===================================================================== */
const Staff = ({ role = "admin", tab = "team", setTab = () => {}, importedRows }) => {
  const isAdmin = role === "admin";
  const today = toISO(new Date());

  const [artists, setArtists] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [drawer, setDrawer] = useState(null);       // { artist, isNew }
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [flow, setFlow] = useState(null);           // conflict dialog: deactivate or approve
  const [del, setDel] = useState(null);             // delete confirmation
  const [typed, setTyped] = useState("");
  const [toast, setToast] = useState("");

  const current = TABS.some((t) => t.key === tab) ? tab : "team";
  const stamp = { changedBy: isAdmin ? "Admin" : "Staff", changedAt: today };

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  const reload = () => api.get("/admin/artists").then((d) => {
    setArtists(Array.isArray(d.artists) ? d.artists : []);
    setLeaves(Array.isArray(d.leaves) ? d.leaves : []);
    setBookings(Array.isArray(d.bookings) ? d.bookings : []);
  }).catch(() => { setArtists([]); setLeaves([]); setBookings([]); });

  useEffect(() => { reload(); }, []);

  /* Dev import: Team tab fills artists, Time off tab fills leave (held in memory only) */
  useEffect(() => {
    if (!importedRows?.length) return;
    if (current === "team") setArtists(importedRows.map(artistFromRow));
    if (current === "timeoff") {
      setLeaves(importedRows.map((r) => leaveFromRow(r, artists)).filter(Boolean));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  /* Derived state */
  const nameOf = (id) => artists.find((a) => a.id === id)?.name || "Unknown";
  const onLeave = (id, date) => leaves.some((l) => l.artistId === id && l.status === "Approved" && l.from <= date && date <= l.to);
  const statusOf = (a) => (!a.active ? "Inactive" : onLeave(a.id, today) ? "On leave" : "Active");
  const nextChange = (a) => {
    const mine = leaves.filter((l) => l.artistId === a.id && l.status === "Approved").sort((x, y) => x.from.localeCompare(y.from));
    const now = mine.find((l) => l.from <= today && today <= l.to);
    if (now) return `Back ${fmt(addDays(1, new Date(`${now.to}T00:00`)))}`;
    const next = mine.find((l) => l.from > today);
    return next ? `Leave from ${fmt(next.from)}` : "";
  };
  const hasHistory = (a) => bookings.some((b) => b.artistId === a.id) || a.stats.bookings > 0;
  const candidatesFor = (b, excludeId) => artists.filter((a) => a.id !== excludeId && a.active && a.expertise.some((e) => e.service === b.service) && !onLeave(a.id, b.date));

  const applyChoices = (choices) => {
    setBookings((bs) => bs.map((b) => (choices[b.id] === undefined ? b : choices[b.id] === "notify" ? { ...b, flagged: true } : { ...b, artistId: choices[b.id] })));
    const moved = Object.values(choices).filter((v) => v !== "notify").length;
    const flagged = Object.values(choices).length - moved;
    return `${moved} reassigned${flagged ? `, ${flagged} to notify` : ""}`;
  };

  /* Actions */
  const saveArtist = async (a) => {
    const rec = { ...a, ...stamp };
    try {
      if (drawer?.isNew) await api.post("/admin/artists", rec);
      else await api.put(`/admin/artists/${rec.id}`, rec);
      await reload();
      setDrawer(null);
      setToast(drawer?.isNew ? `${rec.name} added` : "Changes saved");
    } catch (err) { setToast(err.message || "Could not save that artist."); }
  };
  const changeHours = async (id, i, h) => {
    const artist = artists.find((a) => a.id === id);
    if (!artist) return;
    const hours = artist.hours.map((x, j) => (j === i ? h : x));
    setArtists((list) => list.map((a) => (a.id === id ? { ...a, ...stamp, hours } : a)));
    try { await api.put(`/admin/artists/${id}`, { ...artist, hours }); } catch { reload(); }
  };

  const commitDeactivate = async (a, choices) => {
    const msg = applyChoices(choices);
    try { await api.patch(`/admin/artists/${a.id}/active`, { active: false }); await reload(); } catch { /* keep current */ }
    setFlow(null); setDrawer(null);
    setToast(`${a.name} deactivated${Object.keys(choices).length ? ` (${msg})` : ""}`);
  };
  const startDeactivate = (a) => {
    const conflicts = bookings.filter((b) => b.artistId === a.id && b.date >= today);
    setDrawer(null);
    if (!conflicts.length) return commitDeactivate(a, {});
    setFlow({ type: "deactivate", artist: a, conflicts, excludeId: a.id });
  };
  const reactivate = async (a) => {
    try { await api.patch(`/admin/artists/${a.id}/active`, { active: true }); await reload(); } catch { /* keep current */ }
    setDrawer(null); setToast(`${a.name} reactivated`);
  };
  const toggleActive = (a) => (a.active ? startDeactivate(a) : reactivate(a));

  const commitLeave = async (leave, isNew, choices) => {
    const msg = applyChoices(choices);
    try { await api.post("/admin/artists/leaves", { ...leave, status: "Approved" }); await reload(); } catch { /* keep current */ }
    setFlow(null); setLeaveOpen(false);
    setToast(`Leave ${isNew ? "added" : "approved"}${Object.keys(choices).length ? ` (${msg})` : ""}`);
  };
  const startLeave = (leave, isNew) => {
    const conflicts = bookings.filter((b) => b.artistId === leave.artistId && b.date >= leave.from && b.date <= leave.to);
    if (!conflicts.length) return commitLeave(leave, isNew, {});
    setFlow({ type: "leave", leave, isNew, conflicts, excludeId: leave.artistId });
  };

  const confirmDelete = async () => {
    try { await api.delete(`/admin/artists/${del.id}`); await reload(); setToast(`${del.name} deleted`); }
    catch (err) { setToast(err.message || "Could not delete that artist."); }
    setDel(null); setTyped(""); setDrawer(null);
  };

  const importedCount = importedRows?.length && current === "team" ? importedRows.length : 0;
  const hasLeaveTab = current === "timeoff";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Artists</h1>
          <p className="mt-1 text-sm text-ink-muted">Manage your nail technicians: expertise, hours, leave and performance.</p>
        </div>
        {current === "team" && <button onClick={() => setDrawer({ artist: blankArtist(), isNew: true })} className={solidBtn}><Plus size={16} /> Add artist</button>}
        {hasLeaveTab && <button onClick={() => setLeaveOpen(true)} className={solidBtn}><CalendarOff size={16} /> Add leave</button>}
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => setTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>

      {current === "team" && <TeamTab artists={artists} statusOf={statusOf} nextChange={nextChange} onEdit={(a) => setDrawer({ artist: a, isNew: false })} onToggleActive={toggleActive} imported={importedCount} />}
      {current === "schedules" && <SchedulesTab artists={artists} onChangeHours={changeHours} />}
      {current === "timeoff" && (
        <TimeOffTab artists={artists} leaves={leaves}
          onApprove={(l) => startLeave(l, false)}
          onDecline={async (l) => { try { await api.post("/admin/artists/leaves", { ...l, status: "Declined" }); await reload(); } catch { /* keep */ } }}
          onRemove={async (l) => { try { await api.delete(`/admin/artists/leaves/${l.id}`); await reload(); setToast("Leave removed"); } catch { /* keep */ } }} />
      )}
      {current === "performance" && <PerformanceTab artists={artists} />}

      {drawer && (
        <ArtistDrawer key={drawer.artist.id} initial={drawer.artist} isNew={drawer.isNew} isAdmin={isAdmin} hasHistory={hasHistory(drawer.artist)}
          onSave={saveArtist} onClose={() => setDrawer(null)} onDeactivate={startDeactivate} onReactivate={reactivate} onDelete={(a) => { setDel(a); setTyped(""); }} />
      )}

      {leaveOpen && <LeaveModal artists={artists} onSubmit={(l) => startLeave(l, true)} onClose={() => setLeaveOpen(false)} />}

      {flow && (
        <ConflictModal key={flow.type + (flow.artist?.id || flow.leave?.id)}
          title={flow.type === "deactivate" ? `Deactivate ${flow.artist.name}?` : "Bookings fall inside this leave"}
          intro={flow.type === "deactivate"
            ? `${flow.conflicts.length} upcoming booking${flow.conflicts.length > 1 ? "s" : ""} must be moved first. History, reviews and reports are kept.`
            : `${flow.conflicts.length} booking${flow.conflicts.length > 1 ? "s" : ""} for ${nameOf(flow.leave.artistId)} overlap ${fmt(flow.leave.from)} to ${fmt(flow.leave.to)}. Choose what happens to each.`}
          conflicts={flow.conflicts} candidatesFor={(b) => candidatesFor(b, flow.excludeId)} artistNameOf={nameOf}
          confirmLabel={flow.type === "deactivate" ? "Move bookings and deactivate" : "Apply and save leave"}
          onCancel={() => setFlow(null)}
          onConfirm={(choices) => (flow.type === "deactivate" ? commitDeactivate(flow.artist, choices) : commitLeave(flow.leave, flow.isNew, choices))} />
      )}

      {del && (
        <Modal title={`Delete ${del.name}?`} onClose={() => setDel(null)}>
          <p className="text-sm text-ink-muted">This permanently removes the artist and their leave. It cannot be undone. Type <strong className="text-ink">{del.name}</strong> to confirm.</p>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inputCls} mt-3`} aria-label="Type the artist name to confirm" />
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDel(null)} className={ghostBtn}>Cancel</button>
            <button disabled={typed !== del.name} onClick={confirmDelete} className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"><Trash2 size={14} /> Delete permanently</button>
          </div>
        </Modal>
      )}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default Staff;