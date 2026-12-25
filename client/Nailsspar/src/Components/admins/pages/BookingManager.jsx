/**
 * Booking manager: everything about appointments from the admin side.
 *
 * PUT THIS FILE AT: src/admin/pages/BookingManager.jsx
 * Picked up automatically by the "bookings" item in AdminDashboard.jsx
 * (names: ["bookings", "booking"] -> "booking" + "manager" = BookingManager).
 *
 * Props from the shell: { go, role, item, tab, setTab, importedRows }
 *
 * DATA: loaded from the backend (server/routes/admin/bookingRoutes.js, reached at /api/admin/bookings)
 *   GET    /bookings/meta            services, artists (expertise + hours), approved leave
 *   GET    /bookings                 all bookings
 *   POST   /bookings                 create (server auto-assigns, checks leave + double-booking)
 *   PUT    /bookings/:id             edit / reschedule
 *   PATCH  /bookings/:id/status      Confirmed | Arrived | No-show
 *   POST   /bookings/:id/complete    { amount, method }
 *   POST   /bookings/:id/cancel      { reason, deposit, offer }
 *   GET/POST /bookings/waitlist, PATCH/DELETE /bookings/waitlist/:id
 *
 * API base: <VITE_API_URL or "/api">/admin, e.g. http://localhost:5000/api/admin/bookings/meta. If you use Create React App, change the
 * line marked API_BASE to process.env.REACT_APP_API_URL. If your auth uses cookies, set
 * USE_COOKIES = true; if it uses a bearer token, set TOKEN_KEY to where you store it.
 *
 * TABS: upcoming | calendar | waitlist | past
 * BOOKING LIFECYCLE: Pending -> Confirmed -> Arrived -> Completed (or Cancelled / No-show)
 *
 * AVAILABILITY CHECKS
 *   Errors (server blocks saving): artist on approved leave, or double-booked.
 *   Warnings (need "Book anyway"): outside hours, over daily cap, service not in expertise.
 *
 * DEV IMPORT (Dev strip in the shell): rows are held in memory only and are NOT saved to the
 * database. Editing or changing the status of an imported row will fail with "not found".
 */
import { useEffect, useState } from "react";
import { Plus, Search, X, AlertTriangle, ChevronLeft, ChevronRight, UserPlus, Clock, Check } from "lucide-react";

/* =====================================================================
   0. API
   ===================================================================== */
const API_BASE = `${(import.meta.env && import.meta.env.VITE_API_URL) || "/api"}/admin`; // API_BASE (admin API)
const TOKEN_KEY = "zuri-admin-token"; // same key admin login writes in adminApi.jsx
const USE_COOKIES = false; // set true only if your login uses cookies (the server then needs cors({ credentials: true }))

async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  try { const t = localStorage.getItem(TOKEN_KEY); if (t) headers.Authorization = `Bearer ${t}`; } catch { /* no storage */ }
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, credentials: USE_COOKIES ? "include" : "same-origin", body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

/* =====================================================================
   1. CONSTANTS
   ===================================================================== */
// Filled from /bookings/meta once loaded (the root renders nothing until then).
let SERVICES = [];
const SOURCES = ["Online", "Phone", "Walk-in", "Instagram"];
const PAY_METHODS = ["Card", "Cash", "Bank transfer"];
const CANCEL_REASONS = ["Customer request", "Artist unavailable", "Salon closure", "Other"];
const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "calendar", label: "Calendar" },
  { key: "waitlist", label: "Waitlist" },
  { key: "past", label: "Past" },
];
const FINISHED = ["Completed", "No-show", "Cancelled"];

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";
const smallBtn = "rounded-full px-2.5 py-1 text-xs font-medium";

/* =====================================================================
   2. HELPERS
   ===================================================================== */
const uid = () => Math.random().toString(36).slice(2, 9);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return toISO(d); };
const shiftDate = (date, n) => addDays(n, new Date(`${date}T00:00`));
const fmtDay = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "");
const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dow = (date) => (new Date(`${date}T00:00`).getDay() + 6) % 7;
const money = (n) => `£${Number(n || 0).toLocaleString()}`;
const svc = (id) => SERVICES.find((s) => s.id === id);
const svcName = (id) => svc(id)?.name || id;
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};
const normTime = (t) => { const m = String(t).match(/(\d{1,2})[:.](\d{2})/); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "09:00"; };

const isPast = (b, today) => b.date < today || FINISHED.includes(b.status);
const blocksSlot = (b) => !["Cancelled", "No-show"].includes(b.status);
const totalOf = (b) => (b.paid ? b.paid.amount + (b.depositPaid ? b.deposit : 0) : b.price);

const blankBooking = (today, over = {}) => {
  const s = svc(over.service) || SERVICES[0] || { id: "", mins: 60, price: 0 };
  return {
    id: uid(), customer: "", phone: "", service: s.id, artistId: "", date: today, time: "10:00",
    mins: s.mins, price: s.price, deposit: 0, depositPaid: false, status: "Confirmed", source: "Phone",
    allergy: "", note: "", ...over,
  };
};

/* ---- availability (pure functions: take the data they need). The server re-checks errors. ---- */
const hasLeave = (leaves, id, date) => leaves.some((l) => l.artistId === id && l.status === "Approved" && l.from <= date && date <= l.to);
const clashes = (bookings, artistId, date, start, end, excludeId) =>
  bookings.filter((b) => b.id !== excludeId && b.artistId === artistId && b.date === date && blocksSlot(b) && toMin(b.time) < end && start < toMin(b.time) + b.mins);
const qualified = (a, serviceId) => a.active && a.expertise.includes(serviceId);

function slotsFor(a, date, mins, ctx, excludeId) {
  const h = a.hours[dow(date)];
  if (!h.on || hasLeave(ctx.leaves, a.id, date)) return [];
  const out = [];
  for (let t = toMin(h.start); t + mins <= toMin(h.end); t += 30) {
    if (date === ctx.today && t < ctx.nowMin) continue;
    if (!clashes(ctx.bookings, a.id, date, t, t + mins, excludeId).length) out.push(toHHMM(t));
  }
  return out;
}

function checkIssues(d, ctx) {
  const errors = [], warnings = [];
  if (!d.artistId) return { errors, warnings };
  const a = ctx.artists.find((x) => x.id === d.artistId);
  if (!a) return { errors, warnings };
  const start = toMin(d.time), end = start + Number(d.mins || 0);
  const h = a.hours[dow(d.date)];
  if (hasLeave(ctx.leaves, a.id, d.date)) errors.push(`${a.name} is on approved leave on this date.`);
  const clash = clashes(ctx.bookings, a.id, d.date, start, end, d.id);
  if (clash.length) errors.push(`${a.name} already has ${clash.map((c) => `${c.time} ${c.customer}`).join(", ")}.`);
  if (!h.on) warnings.push(`${a.name} is not scheduled to work on ${fmtDay(d.date)}.`);
  else if (start < toMin(h.start) || end > toMin(h.end)) warnings.push(`This is outside ${a.name}'s hours (${h.start} to ${h.end}).`);
  const count = ctx.bookings.filter((b) => b.id !== d.id && b.artistId === a.id && b.date === d.date && blocksSlot(b)).length;
  if (count >= a.maxPerDay) warnings.push(`${a.name} already has ${count} bookings, the daily cap.`);
  if (!a.expertise.includes(d.service)) warnings.push(`${a.name} does not list ${svcName(d.service)} in their expertise.`);
  return { errors, warnings };
}

/* ---- import rows (dev only, memory only) ---- */
function bookingFromRow(r, artists, today, defaultStatus) {
  const label = pick(r, "service", "treatment");
  const s = SERVICES.find((x) => norm(label).includes(norm(x.name)) || x.id === norm(label)) || SERVICES[0];
  const who = norm(pick(r, "staff", "artist", "technician"));
  const a = artists.find((x) => norm(x.name) === who);
  const amount = Number(pick(r, "amount", "total", "price").replace(/[^0-9.]/g, ""));
  return blankBooking(today, {
    date: pick(r, "date") || today, time: normTime(pick(r, "time")), customer: pick(r, "customer", "client", "name") || "Customer",
    service: s.id, mins: s.mins, price: amount || s.price, artistId: a?.id || "", status: pick(r, "status") || defaultStatus, source: "Phone",
  });
}
function waitFromRow(r, artists, today) {
  const label = pick(r, "service");
  const s = SERVICES.find((x) => norm(label).includes(norm(x.name)) || x.id === norm(label)) || SERVICES[0];
  return { id: uid(), customer: pick(r, "customer", "client", "name") || "Customer", phone: "", service: s.id, artistId: "", date: pick(r, "preferreddate", "date"), window: pick(r, "preferredtime", "window") || "Any time", added: pick(r, "added") || today, status: pick(r, "status") || "Waiting" };
}

/* =====================================================================
   3. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700", red: "bg-red-50 text-red-600", blue: "bg-sky-50 text-sky-700" };
const Pill = ({ tone = "pink", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
const STATUS_TONE = { Pending: "amber", Confirmed: "blue", Arrived: "pink", Completed: "green", Cancelled: "grey", "No-show": "red", Waiting: "amber", Offered: "blue", Booked: "green" };
const BLOCK_CLS = {
  Pending: "border-amber-300 bg-amber-100 text-amber-900", Confirmed: "border-sky-300 bg-sky-100 text-sky-900",
  Arrived: "border-pink-400 bg-pink-200 text-pink-900", Completed: "border-emerald-300 bg-emerald-100 text-emerald-900", "No-show": "border-red-300 bg-red-100 text-red-900",
};

const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);
const Field = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink">{label}</span>{children}
    {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
  </label>
);

function Modal({ title, onClose, children, side = false, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className={`fixed inset-0 z-50 flex bg-ink/40 ${side ? "justify-end" : "items-center justify-center p-4"}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={side ? "flex h-full w-full max-w-md flex-col bg-white shadow-xl" : `max-h-[92vh] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-y-auto rounded-2xl bg-white p-6 shadow-xl`}>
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

/* =====================================================================
   4. BOOKING FORM (new, walk-in, reschedule)
   ===================================================================== */
function BookingForm({ initial, isNew, ctx, onSave, onClose }) {
  const [d, setD] = useState(initial);
  const [ack, setAck] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (patch) => { setD((x) => ({ ...x, ...patch })); setAck(false); setErr(""); };
  const onService = (id) => { const s = svc(id); set({ service: id, mins: s.mins, price: s.price }); };

  const { errors, warnings } = checkIssues(d, ctx);
  const pool = d.artistId ? ctx.artists.filter((a) => a.id === d.artistId) : ctx.artists.filter((a) => qualified(a, d.service));
  const slots = [...new Set(pool.flatMap((a) => slotsFor(a, d.date, Number(d.mins) || 30, ctx, d.id)))].sort();

  const save = async () => {
    if (!d.customer.trim()) return setErr("Enter the customer’s name.");
    if (!d.date || !d.time) return setErr("Choose a date and time.");
    const rec = { ...d, customer: d.customer.trim(), mins: Number(d.mins), price: Number(d.price), deposit: Number(d.deposit) || 0 };
    setSaving(true);
    try {
      await onSave(rec); // closes the form on success
    } catch (e) {
      setErr(e.message); // e.g. server-side clash or "no qualified artist is free"
      setSaving(false);
    }
  };
  const blocked = saving || errors.length > 0 || (warnings.length > 0 && !ack);

  return (
    <Modal title={isNew ? "New booking" : "Edit or reschedule"} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Customer"><input value={d.customer} onChange={(e) => set({ customer: e.target.value })} className={inputCls} placeholder="Full name" /></Field>
          <Field label="Phone"><input value={d.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} /></Field>
          <Field label="Service">
            <select value={d.service} onChange={(e) => onService(e.target.value)} className={inputCls}>
              {SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.mins} min · {money(s.price)}</option>)}
            </select>
          </Field>
          <Field label="Artist">
            <select value={d.artistId} onChange={(e) => set({ artistId: e.target.value })} className={inputCls}>
              <option value="">Any available (auto-assign)</option>
              {ctx.artists.filter((a) => a.active).map((a) => <option key={a.id} value={a.id}>{a.name}{a.expertise.includes(d.service) ? "" : " (not listed for this service)"}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} className={inputCls} /></Field>
          <Field label="Start time"><input type="time" step="900" value={d.time} onChange={(e) => set({ time: e.target.value })} className={inputCls} /></Field>
        </div>

        <div>
          <p className="mb-1 flex items-center gap-1 text-xs font-medium text-ink"><Clock size={12} /> Free start times</p>
          {slots.length === 0
            ? <p className="text-xs text-ink-muted">No free times for this date. Try another day or artist.</p>
            : <div className="flex flex-wrap gap-1.5">{slots.slice(0, 16).map((t) => (
                <button key={t} type="button" onClick={() => set({ time: t })} className={`rounded-full border px-2.5 py-1 text-xs ${d.time === t ? "border-plum bg-plum text-white" : "border-pink-200 text-ink hover:bg-pink-50"}`}>{t}</button>
              ))}</div>}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Minutes"><input type="number" min="15" step="5" value={d.mins} onChange={(e) => set({ mins: e.target.value })} className={inputCls} /></Field>
          <Field label="Price (£)"><input type="number" min="0" value={d.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} /></Field>
          <Field label="Deposit (£)"><input type="number" min="0" value={d.deposit} onChange={(e) => set({ deposit: e.target.value })} className={inputCls} /></Field>
          <Field label="Source"><select value={d.source} onChange={(e) => set({ source: e.target.value })} className={inputCls}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={d.depositPaid} onChange={(e) => set({ depositPaid: e.target.checked })} className="h-4 w-4 accent-[#A63F5D]" /> Deposit has been paid</label>

        <Field label="Allergy or health note" hint="Shown in red on the booking so the artist sees it first."><input value={d.allergy} onChange={(e) => set({ allergy: e.target.value })} className={inputCls} placeholder="e.g. Latex allergy" /></Field>
        <Field label="Notes"><textarea rows={2} value={d.note} onChange={(e) => set({ note: e.target.value })} className={inputCls} /></Field>
      </div>

      {errors.map((m) => <p key={m} className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{m}</p>)}
      {warnings.length > 0 && errors.length === 0 && (
        <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {warnings.map((m) => <p key={m} className="flex items-start gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{m}</p>)}
          <label className="mt-2 flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Book anyway</label>
        </div>
      )}
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}

      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Cancel</button>
        <button onClick={save} disabled={blocked} className={solidBtn}>{saving ? "Saving…" : isNew ? "Create booking" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   5. DETAIL DRAWER + ACTION DIALOGS
   ===================================================================== */
function BookingDrawer({ b, artistName, onClose, onStatus, onComplete, onCancel, onEdit }) {
  const rows = [
    ["When", `${fmtDay(b.date)} · ${b.time} to ${toHHMM(toMin(b.time) + b.mins)}`],
    ["Service", `${svcName(b.service)} · ${b.mins} min`],
    ["Artist", artistName(b.artistId)],
    ["Phone", b.phone || "—"],
    ["Price", money(b.price)],
    ["Deposit", b.deposit ? `${money(b.deposit)} (${b.depositPaid ? "paid" : "not paid"})` : "None"],
    ["Source", b.source],
  ];
  if (b.paid) rows.push(["Paid", `${money(b.paid.amount)} by ${b.paid.method}`]);
  if (b.cancelReason) rows.push(["Cancelled", b.cancelReason]);
  const open = !FINISHED.includes(b.status);
  return (
    <Modal title="Booking" onClose={onClose} side>
      <header className="flex items-start justify-between gap-3 border-b border-pink-100 p-5">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">{b.customer}</h2>
          <div className="mt-1"><Pill tone={STATUS_TONE[b.status]}>{b.status}</Pill></div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {b.allergy && <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{b.allergy}</p>}
        <dl className="divide-y divide-pink-100 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-ink-muted">{k}</dt><dd className="text-right text-ink">{v}</dd></div>)}
        </dl>
        {b.note && <p className="rounded-xl bg-pink-50 p-3 text-sm text-ink">{b.note}</p>}
      </div>
      {open && (
        <footer className="flex flex-wrap gap-2 border-t border-pink-100 p-4">
          {b.status === "Pending" && <button onClick={() => onStatus(b, "Confirmed")} className={solidBtn}>Confirm</button>}
          {b.status === "Confirmed" && <button onClick={() => onStatus(b, "Arrived")} className={solidBtn}>Mark arrived</button>}
          {b.status === "Arrived" && <button onClick={() => onComplete(b)} className={solidBtn}><Check size={14} /> Complete</button>}
          <button onClick={() => onEdit(b)} className={ghostBtn}>Reschedule or edit</button>
          {b.status === "Confirmed" && <button onClick={() => onStatus(b, "No-show")} className="rounded-full border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">No-show</button>}
          <button onClick={() => onCancel(b)} className="rounded-full border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Cancel booking</button>
        </footer>
      )}
    </Modal>
  );
}

function CompleteModal({ b, onConfirm, onClose }) {
  const due = Math.max(b.price - (b.depositPaid ? b.deposit : 0), 0);
  const [amount, setAmount] = useState(due);
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={`Complete ${b.customer}’s booking`} onClose={onClose}>
      <p className="text-sm text-ink-muted">{svcName(b.service)} · price {money(b.price)}{b.depositPaid ? ` · deposit ${money(b.deposit)} already paid` : ""}.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Amount taken now (£)" hint="Include any tip."><input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} /></Field>
        <Field label="Payment method"><select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</select></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Back</button>
        <button disabled={busy} onClick={async () => { setBusy(true); await onConfirm(b, { amount: Number(amount) || 0, method }); setBusy(false); }} className={solidBtn}>Mark completed</button>
      </div>
    </Modal>
  );
}

function CancelModal({ b, waitMatches, onConfirm, onClose }) {
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [deposit, setDeposit] = useState("refund");
  const [offer, setOffer] = useState(waitMatches > 0);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={`Cancel ${b.customer}’s booking?`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Reason"><select value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>{CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        {b.depositPaid && (
          <fieldset className="space-y-1 text-sm text-ink">
            <legend className="mb-1 text-xs font-medium">Deposit of {money(b.deposit)}</legend>
            <label className="flex items-center gap-2"><input type="radio" checked={deposit === "refund"} onChange={() => setDeposit("refund")} className="accent-[#A63F5D]" /> Refund it</label>
            <label className="flex items-center gap-2"><input type="radio" checked={deposit === "keep"} onChange={() => setDeposit("keep")} className="accent-[#A63F5D]" /> Keep it (late cancellation)</label>
          </fieldset>
        )}
        {waitMatches > 0 && (
          <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Offer this slot to {waitMatches} waiting {waitMatches === 1 ? "customer" : "customers"}</label>
        )}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Keep booking</button>
        <button disabled={busy} onClick={async () => { setBusy(true); await onConfirm(b, { reason, deposit, offer }); setBusy(false); }} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">Cancel booking</button>
      </div>
    </Modal>
  );
}

function WaitModal({ onSave, onClose, today }) {
  const [w, setW] = useState({ customer: "", phone: "", service: SERVICES[0]?.id || "", artistId: "", date: "", window: "Any time", added: today });
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Add to waitlist" onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Customer"><input value={w.customer} onChange={(e) => setW({ ...w, customer: e.target.value })} className={inputCls} /></Field>
        <Field label="Phone"><input value={w.phone} onChange={(e) => setW({ ...w, phone: e.target.value })} className={inputCls} /></Field>
        <Field label="Service"><select value={w.service} onChange={(e) => setW({ ...w, service: e.target.value })} className={inputCls}>{SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Preferred date (optional)"><input type="date" value={w.date} onChange={(e) => setW({ ...w, date: e.target.value })} className={inputCls} /></Field>
        <Field label="Preferred time"><select value={w.window} onChange={(e) => setW({ ...w, window: e.target.value })} className={inputCls}>{["Any time", "Morning", "Afternoon", "Evening"].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className={ghostBtn}>Cancel</button>
        <button disabled={!w.customer.trim() || busy} onClick={async () => { setBusy(true); await onSave({ ...w, customer: w.customer.trim() }); setBusy(false); }} className={solidBtn}>Add to waitlist</button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   6. TABS
   ===================================================================== */
function UpcomingTab({ list, artists, today, artistName, onOpen, onStatus, onNew }) {
  const [q, setQ] = useState("");
  const [range, setRange] = useState("all");
  const [who, setWho] = useState("all");
  const [st, setSt] = useState("all");

  const todays = list.filter((b) => b.date === today);
  const stats = [
    { label: "Today", value: todays.length },
    { label: "Awaiting confirmation", value: list.filter((b) => b.status === "Pending").length },
    { label: "In the salon now", value: list.filter((b) => b.status === "Arrived").length },
    { label: "Deposits outstanding", value: list.filter((b) => b.deposit > 0 && !b.depositPaid).length },
  ];
  const rows = list.filter((b) => {
    if (range === "today" && b.date !== today) return false;
    if (range === "week" && b.date > shiftDate(today, 7)) return false;
    if (who !== "all" && b.artistId !== who) return false;
    if (st !== "all" && b.status !== st) return false;
    return `${b.customer} ${svcName(b.service)}`.toLowerCase().includes(q.trim().toLowerCase());
  }).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="rounded-2xl border border-pink-100 bg-white p-4"><p className="font-serif text-2xl font-semibold text-ink">{s.value}</p><p className="text-xs text-ink-muted">{s.label}</p></div>)}
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search customer or service…" />
          <Select value={range} onChange={setRange} label="Date range"><option value="all">All upcoming</option><option value="today">Today</option><option value="week">Next 7 days</option></Select>
          <Select value={who} onChange={setWho} label="Artist"><option value="all">All artists</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <Select value={st} onChange={setSt} label="Status"><option value="all">All status</option>{["Pending", "Confirmed", "Arrived"].map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["When", "Customer", "Service", "Artist", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No bookings match. <button onClick={onNew} className="font-medium text-plum hover:underline">Create a booking</button></td></tr>}
              {rows.map((b) => (
                <tr key={b.id} onClick={() => onOpen(b)} className="cursor-pointer hover:bg-pink-50/60">
                  <td className="px-3 py-3 text-ink"><span className="font-medium">{b.time}</span><span className="ml-2 text-xs text-ink-muted">{b.date === today ? "Today" : fmtDay(b.date)}</span></td>
                  <td className="px-3 py-3 text-ink"><span className="flex items-center gap-1.5">{b.customer}{b.allergy && <AlertTriangle size={13} className="text-red-600" aria-label="Allergy note" />}</span></td>
                  <td className="px-3 py-3 text-ink-muted">{svcName(b.service)} · {b.mins}m</td>
                  <td className="px-3 py-3 text-ink-muted">{artistName(b.artistId)}</td>
                  <td className="px-3 py-3"><Pill tone={STATUS_TONE[b.status]}>{b.status}</Pill></td>
                  <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    {b.status === "Pending" && <button onClick={() => onStatus(b, "Confirmed")} className={`${smallBtn} bg-sky-50 text-sky-700 hover:bg-sky-100`}>Confirm</button>}
                    {b.status === "Confirmed" && <button onClick={() => onStatus(b, "Arrived")} className={`${smallBtn} bg-pink-100 text-pink-700 hover:bg-pink-200`}>Arrived</button>}
                    {b.status === "Arrived" && <button onClick={() => onOpen(b)} className={`${smallBtn} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>Complete</button>}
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

const PX = 64; // pixels per hour in the day view
function CalendarTab({ date, setDate, artists, bookings, leaves, today, nowMin, onOpen, onCreate }) {
  const weekStart = shiftDate(date, -dow(date));
  const week = Array.from({ length: 7 }, (_, i) => shiftDate(weekStart, i));
  const count = (d) => bookings.filter((b) => b.date === d && blocksSlot(b)).length;

  const active = artists.filter((a) => a.active);
  const working = active.map((a) => a.hours[dow(date)]).filter((h) => h.on);
  const startMin = Math.max(Math.min(540, ...working.map((h) => toMin(h.start))), 360);
  const endMin = Math.min(Math.max(1020, ...working.map((h) => toMin(h.end))), 1260);
  const gridStart = Math.floor(startMin / 60) * 60, gridEnd = Math.ceil(endMin / 60) * 60;
  const height = ((gridEnd - gridStart) / 60) * PX;
  const hours = Array.from({ length: (gridEnd - gridStart) / 60 }, (_, i) => gridStart + i * 60);
  const dayBookings = bookings.filter((b) => b.date === date && blocksSlot(b));
  const cols = [...active, ...(dayBookings.some((b) => !b.artistId) ? [{ id: "", name: "Unassigned", hours: null }] : [])];
  const y = (m) => ((m - gridStart) / 60) * PX;

  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setDate(shiftDate(date, -1))} aria-label="Previous day" className="rounded-lg border border-pink-200 p-1.5 hover:bg-pink-50"><ChevronLeft size={16} /></button>
          <button onClick={() => setDate(today)} className="rounded-lg border border-pink-200 px-3 py-1.5 text-sm hover:bg-pink-50">Today</button>
          <button onClick={() => setDate(shiftDate(date, 1))} aria-label="Next day" className="rounded-lg border border-pink-200 p-1.5 hover:bg-pink-50"><ChevronRight size={16} /></button>
        </div>
        <h2 className="font-serif text-lg font-semibold text-ink">{fmtDay(date)}</h2>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Jump to date" className="ml-auto rounded-lg border border-pink-200 px-2 py-1.5 text-sm text-ink" />
      </div>

      <div className="mb-4 grid grid-cols-7 gap-1.5">
        {week.map((d) => (
          <button key={d} onClick={() => setDate(d)} className={`rounded-xl border px-1 py-2 text-center text-xs ${d === date ? "border-plum bg-plum text-white" : "border-pink-100 text-ink hover:bg-pink-50"}`}>
            <span className="block">{new Date(`${d}T00:00`).toLocaleDateString(undefined, { weekday: "short" })}</span>
            <span className="block font-semibold">{new Date(`${d}T00:00`).getDate()}</span>
            <span className={`block ${d === date ? "text-white/80" : "text-ink-muted"}`}>{count(d)} booked</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="flex min-w-[640px]">
          <div className="w-12 shrink-0 pt-10">
            {hours.map((h) => <div key={h} style={{ height: PX }} className="-mt-2 pr-2 text-right text-[11px] text-ink-muted">{toHHMM(h)}</div>)}
          </div>
          {cols.map((c) => {
            const h = c.hours ? c.hours[dow(date)] : null;
            const leave = c.id && hasLeave(leaves, c.id, date);
            const off = c.hours && (!h.on || leave);
            return (
              <div key={c.id || "none"} className="min-w-[150px] flex-1 border-l border-pink-100">
                <div className="flex h-10 items-center justify-center truncate px-1 text-sm font-medium text-ink">{c.name}</div>
                <div className="relative cursor-pointer" style={{ height }}
                  onClick={(e) => {
                    if (!c.id || off) return;
                    const top = e.currentTarget.getBoundingClientRect().top;
                    const m = gridStart + Math.floor(((e.clientY - top) / PX) * 4) * 15;
                    onCreate(c.id, toHHMM(Math.min(Math.max(m, gridStart), gridEnd - 15)));
                  }}>
                  {hours.map((m) => <div key={m} style={{ top: y(m) }} className="pointer-events-none absolute left-0 right-0 border-t border-pink-100" />)}
                  {off && <div className={`pointer-events-none absolute inset-0 grid place-items-center text-xs ${leave ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-500"}`}>{leave ? "On leave" : "Day off"}</div>}
                  {h?.on && !leave && (<>
                    <div className="pointer-events-none absolute left-0 right-0 top-0 bg-gray-100/70" style={{ height: Math.max(y(toMin(h.start)), 0) }} />
                    <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gray-100/70" style={{ height: Math.max(height - y(toMin(h.end)), 0) }} />
                  </>)}
                  {date === today && nowMin >= gridStart && nowMin <= gridEnd && <div style={{ top: y(nowMin) }} className="pointer-events-none absolute left-0 right-0 z-10 border-t-2 border-red-500" />}
                  {dayBookings.filter((b) => b.artistId === c.id).map((b) => (
                    <button key={b.id} onClick={(e) => { e.stopPropagation(); onOpen(b); }}
                      style={{ top: y(toMin(b.time)), height: Math.max((b.mins / 60) * PX - 2, 22) }}
                      className={`absolute left-1 right-1 overflow-hidden rounded-lg border px-2 py-1 text-left text-xs ${BLOCK_CLS[b.status] || BLOCK_CLS.Confirmed}`}>
                      <span className="block truncate font-semibold">{b.time} {b.customer}</span>
                      <span className="block truncate opacity-80">{svcName(b.service)}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-muted">Click an empty slot to create a booking. Grey areas are outside the artist’s hours.</p>
    </Panel>
  );
}

function WaitlistTab({ list, artistName, onBook, onOffer, onRemove, onAdd }) {
  return (
    <Panel>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Customer", "Service", "Preferred", "Artist", "Added", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-pink-100">
            {list.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-ink-muted">Nobody is waiting. <button onClick={onAdd} className="font-medium text-plum hover:underline">Add to waitlist</button></td></tr>}
            {list.map((w) => (
              <tr key={w.id} className="hover:bg-pink-50/60">
                <td className="px-3 py-3 font-medium text-ink">{w.customer}</td>
                <td className="px-3 py-3 text-ink">{svcName(w.service)}</td>
                <td className="px-3 py-3 text-ink-muted">{w.date ? fmtDay(w.date) : "Any day"} · {w.window}</td>
                <td className="px-3 py-3 text-ink-muted">{w.artistId ? artistName(w.artistId) : "Any"}</td>
                <td className="px-3 py-3 text-ink-muted">{fmtDay(w.added)}</td>
                <td className="px-3 py-3"><Pill tone={STATUS_TONE[w.status] || "pink"}>{w.status}</Pill></td>
                <td className="px-3 py-3">
                  <div className="flex justify-end gap-1.5">
                    {w.status !== "Booked" && <button onClick={() => onBook(w)} className={`${smallBtn} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>Book</button>}
                    {w.status === "Waiting" && <button onClick={() => onOffer(w)} className={`${smallBtn} bg-sky-50 text-sky-700 hover:bg-sky-100`}>Mark offered</button>}
                    <button onClick={() => onRemove(w)} className={`${smallBtn} text-ink-muted hover:bg-pink-50 hover:text-ink`}>Remove</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function PastTab({ list, artists, artistName, onOpen, isAdmin }) {
  const [q, setQ] = useState("");
  const [range, setRange] = useState("30");
  const [who, setWho] = useState("all");
  const [out, setOut] = useState("all");
  const today = toISO(new Date());
  const rows = list.filter((b) => {
    if (range !== "all" && b.date < shiftDate(today, -Number(range))) return false;
    if (who !== "all" && b.artistId !== who) return false;
    if (out !== "all" && b.status !== out) return false;
    return `${b.customer} ${svcName(b.service)}`.toLowerCase().includes(q.trim().toLowerCase());
  }).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const done = rows.filter((b) => b.status === "Completed");
  const noShows = rows.filter((b) => b.status === "No-show").length;
  const finished = done.length + noShows;
  const stats = [
    { label: "Completed", value: done.length },
    { label: "No-show rate", value: finished ? `${Math.round((noShows / finished) * 100)}%` : "0%" },
    { label: "Cancelled", value: rows.filter((b) => b.status === "Cancelled").length },
    ...(isAdmin ? [{ label: "Revenue", value: money(done.reduce((n, b) => n + totalOf(b), 0)) }] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="rounded-2xl border border-pink-100 bg-white p-4"><p className="font-serif text-2xl font-semibold text-ink">{s.value}</p><p className="text-xs text-ink-muted">{s.label}</p></div>)}
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search past bookings…" />
          <Select value={range} onChange={setRange} label="Date range"><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></Select>
          <Select value={who} onChange={setWho} label="Artist"><option value="all">All artists</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <Select value={out} onChange={setOut} label="Outcome"><option value="all">All outcomes</option>{FINISHED.map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Date", "Customer", "Service", "Artist", "Outcome", "Amount"].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-pink-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-ink-muted">No past bookings match these filters.</td></tr>}
              {rows.map((b) => (
                <tr key={b.id} onClick={() => onOpen(b)} className="cursor-pointer hover:bg-pink-50/60">
                  <td className="px-3 py-3 text-ink">{fmtDay(b.date)} <span className="text-xs text-ink-muted">{b.time}</span></td>
                  <td className="px-3 py-3 font-medium text-ink">{b.customer}</td>
                  <td className="px-3 py-3 text-ink-muted">{svcName(b.service)}</td>
                  <td className="px-3 py-3 text-ink-muted">{artistName(b.artistId)}</td>
                  <td className="px-3 py-3"><Pill tone={STATUS_TONE[b.status] || "grey"}>{b.status}</Pill></td>
                  <td className="px-3 py-3 text-ink">{b.status === "Completed" ? money(totalOf(b)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

/* =====================================================================
   7. ROOT
   ===================================================================== */
const BookingManager = ({ role = "admin", tab = "upcoming", setTab = () => {}, importedRows }) => {
  const isAdmin = role === "admin";
  const now = new Date();
  const today = toISO(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nextQuarter = toHHMM(Math.min(Math.ceil(nowMin / 15) * 15, 23 * 60 + 45));

  const [status, setStatusLoad] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [artists, setArtists] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [calDate, setCalDate] = useState(today);
  const [sel, setSel] = useState(null);       // booking id in the drawer
  const [form, setForm] = useState(null);     // { draft, isNew, waitId }
  const [completing, setCompleting] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [waitOpen, setWaitOpen] = useState(false);
  const [toast, setToast] = useState("");

  const current = TABS.some((t) => t.key === tab) ? tab : "upcoming";
  const ctx = { artists, bookings, leaves, today, nowMin };
  const artistName = (id) => artists.find((a) => a.id === id)?.name || "Unassigned";
  const selected = bookings.find((b) => b.id === sel);

  /* Load everything from the database */
  const load = async () => {
    setStatusLoad("loading");
    try {
      const [meta, bs, ws] = await Promise.all([api("/bookings/meta"), api("/bookings"), api("/bookings/waitlist")]);
      SERVICES = meta.services;
      setArtists(meta.artists); setLeaves(meta.leaves); setBookings(bs); setWaitlist(ws);
      setStatusLoad("ready");
    } catch (e) {
      setLoadError(e.message); setStatusLoad("error");
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  /* Dev import: replaces the rows behind the tab you are on (memory only, not saved) */
  useEffect(() => {
    if (status !== "ready" || !importedRows?.length) return;
    if (current === "waitlist") setWaitlist(importedRows.map((r) => waitFromRow(r, artists, today)));
    else if (current === "past") setBookings((bs) => [...bs.filter((b) => !isPast(b, today)), ...importedRows.map((r) => bookingFromRow(r, artists, today, "Completed"))]);
    else setBookings((bs) => [...bs.filter((b) => isPast(b, today)), ...importedRows.map((r) => bookingFromRow(r, artists, today, "Confirmed"))]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows, status]);

  const upcoming = bookings.filter((b) => !isPast(b, today));
  const past = bookings.filter((b) => isPast(b, today));
  const replace = (rec) => setBookings((bs) => bs.map((x) => (x.id === rec.id ? rec : x)));

  /* Actions: call the API, then update local state from the server's response */
  const run = async (fn) => { try { await fn(); } catch (e) { setToast(e.message); } };

  const setStatus = (b, next) => run(async () => {
    const rec = await api(`/bookings/${b.id}/status`, { method: "PATCH", body: { status: next } });
    replace(rec);
    setToast(`${b.customer} marked ${next.toLowerCase()}`);
    if (next === "No-show") setSel(null);
  });

  const complete = (b, paid) => run(async () => {
    const rec = await api(`/bookings/${b.id}/complete`, { method: "POST", body: paid });
    replace(rec);
    setCompleting(null); setSel(null); setToast(`${b.customer}’s booking completed`);
  });

  const cancel = (b, { reason, deposit, offer }) => run(async () => {
    const { booking, offered } = await api(`/bookings/${b.id}/cancel`, { method: "POST", body: { reason, deposit, offer } });
    replace(booking);
    if (offered) setWaitlist(await api("/bookings/waitlist"));
    setCancelling(null); setSel(null);
    setToast(`Booking cancelled${offer ? `, slot offered to ${offered}` : ""}`);
  });

  // Throws on failure so the form can show the server's message (clash, leave, no free artist).
  const saveBooking = async (rec) => {
    const isNew = form.isNew;
    const saved = isNew
      ? await api("/bookings", { method: "POST", body: { ...rec, waitId: form.waitId } })
      : await api(`/bookings/${rec.id}`, { method: "PUT", body: rec });
    setBookings((bs) => (bs.some((x) => x.id === saved.id) ? bs.map((x) => (x.id === saved.id ? saved : x)) : [...bs, saved]));
    if (form.waitId) setWaitlist((ws) => ws.map((w) => (w.id === form.waitId ? { ...w, status: "Booked" } : w)));
    setToast(isNew ? `Booked ${saved.customer} with ${artistName(saved.artistId)}` : "Booking updated");
    setForm(null); setSel(null);
  };

  const addWait = (w) => run(async () => {
    const saved = await api("/bookings/waitlist", { method: "POST", body: w });
    setWaitlist((ws) => [...ws, saved]); setWaitOpen(false); setToast(`${saved.customer} added to waitlist`);
  });
  const offerWait = (w) => run(async () => {
    const saved = await api(`/bookings/waitlist/${w.id}`, { method: "PATCH", body: { status: "Offered" } });
    setWaitlist((ws) => ws.map((x) => (x.id === saved.id ? saved : x))); setToast(`${w.customer} marked offered`);
  });
  const removeWait = (w) => run(async () => {
    await api(`/bookings/waitlist/${w.id}`, { method: "DELETE" });
    setWaitlist((ws) => ws.filter((x) => x.id !== w.id)); setToast("Removed from waitlist");
  });

  const newBooking = (over = {}) => setForm({ draft: blankBooking(today, over), isNew: true });
  const walkIn = () => newBooking({ source: "Walk-in", status: "Arrived", time: nextQuarter });
  const bookFromWait = (w) => setForm({ draft: blankBooking(today, { customer: w.customer, phone: w.phone, service: w.service, artistId: w.artistId, date: w.date || today }), isNew: true, waitId: w.id });

  if (status === "loading") return <p role="status" className="py-20 text-center text-sm text-ink-muted">Loading bookings…</p>;
  if (status === "error") {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-sm text-red-600">{loadError}</p>
        <button onClick={load} className={`${solidBtn} mt-4`}>Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Bookings</h1>
          <p className="mt-1 text-sm text-ink-muted">Schedule, walk-ins, waitlist and history.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {current === "waitlist"
            ? <button onClick={() => setWaitOpen(true)} className={solidBtn}><Plus size={16} /> Add to waitlist</button>
            : (<>
                <button onClick={walkIn} className={ghostBtn}><UserPlus size={15} className="mr-1 inline" />Walk-in</button>
                <button onClick={() => newBooking()} className={solidBtn}><Plus size={16} /> New booking</button>
              </>)}
        </div>
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => setTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label}{t.key === "waitlist" && waitlist.filter((w) => w.status === "Waiting").length > 0 && <span className="ml-1.5 rounded-full bg-pink-200 px-1.5 text-xs text-plum-dark">{waitlist.filter((w) => w.status === "Waiting").length}</span>}
          </button>
        ))}
      </div>

      {current === "upcoming" && <UpcomingTab list={upcoming} artists={artists.filter((a) => a.active)} today={today} artistName={artistName} onOpen={(b) => setSel(b.id)} onStatus={setStatus} onNew={() => newBooking()} />}
      {current === "calendar" && <CalendarTab date={calDate} setDate={setCalDate} artists={artists} bookings={bookings} leaves={leaves} today={today} nowMin={nowMin} onOpen={(b) => setSel(b.id)} onCreate={(artistId, time) => newBooking({ artistId, time, date: calDate })} />}
      {current === "waitlist" && <WaitlistTab list={waitlist} artistName={artistName} onBook={bookFromWait} onAdd={() => setWaitOpen(true)} onOffer={offerWait} onRemove={removeWait} />}
      {current === "past" && <PastTab list={past} artists={artists} artistName={artistName} onOpen={(b) => setSel(b.id)} isAdmin={isAdmin} />}

      {selected && !form && !completing && !cancelling && (
        <BookingDrawer b={selected} artistName={artistName} onClose={() => setSel(null)} onStatus={setStatus}
          onComplete={setCompleting} onCancel={setCancelling} onEdit={(b) => setForm({ draft: { ...b }, isNew: false })} />
      )}
      {form && <BookingForm key={form.draft.id} initial={form.draft} isNew={form.isNew} ctx={ctx} onSave={saveBooking} onClose={() => setForm(null)} />}
      {completing && <CompleteModal b={completing} onConfirm={complete} onClose={() => setCompleting(null)} />}
      {cancelling && <CancelModal b={cancelling} waitMatches={waitlist.filter((w) => w.status === "Waiting" && w.service === cancelling.service).length} onConfirm={cancel} onClose={() => setCancelling(null)} />}
      {waitOpen && <WaitModal today={today} onClose={() => setWaitOpen(false)} onSave={addWait} />}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
};

export default BookingManager;