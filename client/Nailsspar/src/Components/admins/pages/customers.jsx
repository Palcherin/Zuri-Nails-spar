/**
 * Customer manager: everyone who has booked, visited, asked a question or signed up.
 *
 * PUT THIS FILE AT: next to ShopManager.jsx (same folder). It imports `api` from "./adminApi":
 * change that path if adminApi.js lives somewhere else.
 * Picked up automatically if your dashboard shell uses the name list ["customers", "customermanager"].
 *
 * Props from the shell: { role, tab, setTab, importedRows }
 * It also works on its own: without a setTab prop it keeps its own tab state.
 *
 * CONNECTED TO THE BACKEND (server/routes/customerRoutes.js, mounted by routes/index.js):
 *   GET    /admin/customers                       everything the page shows (people, visits, enquiries, done follow-ups)
 *   POST   /admin/customers                       add a customer            PUT    /admin/customers/:id   save changes
 *   PATCH  /admin/customers/:id/archive           archive or restore        DELETE /admin/customers/:id   delete (admin)
 *   POST   /admin/customers/:id/visits            log a visit               PATCH  /admin/customers/:id/visits/:visitId
 *   POST   /admin/customers/enquiries             log a message / enquiry   PATCH  /admin/customers/enquiries/:id
 *   POST   /admin/customers/followups/done        mark a follow-up done
 *   POST   /admin/customers/import                Dev strip import (admin)
 * The service and artist lists come from the public GET /catalog, so they always match the booking page.
 * If your VITE_API_URL already ends in /admin, change BASE below to "/customers".
 *
 * TABS (keys match SECTIONS.customers in AdminDashboard.jsx): people, enquiries, followups
 *
 * PEOPLE
 *   Everyone in one list. Each person gets a type worked out from their history:
 *     Client   has had a completed visit
 *     Booked   has a confirmed or pending booking coming up
 *     Enquiry  asked a question, or only has cancelled bookings
 *     Visitor  signed up or was added, with no visits or questions yet
 *   Open a person to edit their details, log visits (completed, booked, cancelled, no-show),
 *   log messages they sent, and keep notes such as allergies. Admins also see spend and can delete.
 *   Delete is only allowed for people with no completed visits. Otherwise archive.
 *   A visit logged here has a date but no time, so it never blocks a booking slot. Marking a visit
 *   Completed records the unpaid balance as a cash payment, so revenue reports include it.
 *
 * ENQUIRIES
 *   Questions from the website, WhatsApp, Instagram, calls and walk-ins.
 *   New -> Replied -> Booked, or Closed. Log one by hand with "Log enquiry".
 *
 * FOLLOW-UPS (worked out automatically; "Done" is saved on the server)
 *   Unanswered enquiries, bookings waiting for a deposit, appointments in the next 2 days,
 *   and clients not seen for 60+ days. Each has WhatsApp and call buttons and a Done button.
 *
 * DEV IMPORT (Dev strip in the shell; sent to the server, so it is saved)
 *   People:    Name, Phone, Email, Area, Source, Tags   (skips phone numbers already saved)
 *   Enquiries: Name, Phone, Message, Channel, Status, Date   (creates the person if needed)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, X, Pencil, Trash2, Phone, MessageCircle, Mail, Archive, RotateCcw, AlertTriangle } from "lucide-react";
import { api } from "../sections/adminApi.jsx";

/* =====================================================================
   1. CONSTANTS + HELPERS
   ===================================================================== */
const BASE = "/admin/customers";
const STUDIO = "Lumière Nail Spa";
const TABS = [
  { key: "people", label: "People" },
  { key: "enquiries", label: "Enquiries" },
  { key: "followups", label: "Follow-ups" },
];
const SOURCES = ["Website", "WhatsApp", "Instagram", "Facebook", "Walk-in", "Phone call", "Referral"];
const CHANNELS = ["Website form", "WhatsApp", "Instagram", "Facebook", "Phone call", "Walk-in"];
// Used only until GET /catalog answers (or if it fails). Same ids as the booking page.
const FALLBACK_SERVICES = [
  { id: "gmani", name: "Gel manicure", price: 1500 }, { id: "gpedi", name: "Gel pedicure", price: 2500 },
  { id: "build", name: "Builder gel extensions", price: 3000 }, { id: "acryl", name: "Acrylic full set", price: 3500 },
  { id: "art", name: "Nail art, per set", price: 800 }, { id: "lclass", name: "Classic lash set", price: 3500 },
  { id: "lhyb", name: "Hybrid lash set", price: 4500 }, { id: "llift", name: "Lash lift and tint", price: 3000 },
  { id: "msoft", name: "Soft glam makeup", price: 3500 }, { id: "mbride", name: "Bridal day makeup", price: 12000 },
  { id: "bshape", name: "Brow shape and tint", price: 1500 },
];
const FALLBACK_ARTISTS = [{ id: "amani", name: "Amani" }, { id: "njeri", name: "Njeri" }, { id: "wanjiru", name: "Wanjiru" }, { id: "faith", name: "Faith" }];
const TAG_IDEAS = ["VIP", "Regular", "Bride", "Student", "Allergy", "Home visits"];
const VISIT_STATUSES = ["Completed", "Confirmed", "Pending", "Cancelled", "No-show"];
const ENQ_STATUSES = ["New", "Replied", "Booked", "Closed"];
const WIN_BACK_DAYS = 60;
const REMIND_DAYS = 2;
const DEPOSIT_RATE = 0.3; // only used to show the deposit amount in follow-up messages

const TYPES = {
  client: { label: "Client", tone: "green" },
  booked: { label: "Booked", tone: "blue" },
  enquiry: { label: "Enquiry", tone: "amber" },
  visitor: { label: "Visitor", tone: "grey" },
};
const VISIT_TONE = { Completed: "green", Confirmed: "blue", Pending: "amber", Cancelled: "grey", "No-show": "red" };
const ENQ_TONE = { New: "amber", Replied: "blue", Booked: "green", Closed: "grey" };

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300 disabled:bg-gray-50 disabled:text-ink-muted";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-50";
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
const fmtDate = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "None");
const daysSince = (s) => Math.round((new Date(`${today()}T00:00`) - new Date(`${s}T00:00`)) / 86400000);
const ago = (s) => { const n = daysSince(s); return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 45 ? `${n} days ago` : `${Math.round(n / 30)} months ago`; };
const firstName = (p) => (p.name || "there").trim().split(/\s+/)[0];
const initials = (n) => (n || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

const normPhone = (p) => {
  const d = String(p || "").replace(/\D/g, "");
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^0[17]\d{8}$/.test(d)) return `254${d.slice(1)}`;
  if (/^[17]\d{8}$/.test(d)) return `254${d}`;
  return d;
};
const phoneOk = (p) => /^254[17]\d{8}$/.test(p);
const showPhone = (p) => (p ? p.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, "+$1 $2 $3 $4") : "No phone");
const waLink = (phone, text) => (phone ? `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null);
const depositFor = (total) => Math.max(500, Math.round((total * DEPOSIT_RATE) / 50) * 50);
const upsert = (list, item) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]);

/* ---- what we know about a person ---- */
const doneVisits = (p) => p.visits.filter((v) => v.status === "Completed");
const spentOf = (p) => doneVisits(p).reduce((n, v) => n + Number(v.total || 0), 0);
const lastVisitOf = (p) => doneVisits(p).map((v) => v.date).sort().pop() || "";
const nextVisitOf = (p) => p.visits.filter((v) => ["Confirmed", "Pending"].includes(v.status) && v.date >= today()).map((v) => v.date).sort()[0] || "";
const typeOf = (p, enquiries) => (doneVisits(p).length ? "client" : nextVisitOf(p) ? "booked" : p.visits.length || enquiries.some((e) => e.personId === p.id) ? "enquiry" : "visitor");

const blankPerson = () => ({ id: uid(), name: "", phone: "", email: "", area: "", source: "Walk-in", artist: "", tags: [], notes: "", status: "Active", createdAt: today(), visits: [] });

/* ---- follow-ups worked out from the data ---- */
const FOLLOW_UP_GROUPS = [
  { kind: "enquiry", title: "Unanswered enquiries", hint: "Reply while they are still interested." },
  { kind: "pay", title: "Waiting for a deposit", hint: "Booked but not paid yet, so the time is not reserved." },
  { kind: "reminder", title: `Appointments in the next ${REMIND_DAYS} days`, hint: "A reminder cuts no-shows." },
  { kind: "winback", title: `Not seen in ${WIN_BACK_DAYS}+ days`, hint: "Invite them back with a message." },
];
function buildFollowUps(people, enquiries) {
  const live = people.filter((p) => p.status !== "Archived");
  const byId = new Map(live.map((p) => [p.id, p]));
  const out = [];
  enquiries.filter((e) => e.status === "New" && byId.has(e.personId)).sort((a, b) => a.date.localeCompare(b.date)).forEach((e) => {
    const p = byId.get(e.personId);
    out.push({ key: `enq:${e.id}`, kind: "enquiry", person: p, reason: `${e.channel}, ${ago(e.date)}`, detail: e.message,
      wa: `Hi ${firstName(p)}, thank you for contacting ${STUDIO}! ${e.interest ? `About your question on ${e.interest.toLowerCase()}: ` : ""}We would love to help. When would suit you to come in?` });
  });
  live.forEach((p) => {
    p.visits.filter((v) => v.status === "Pending" && v.date >= today()).forEach((v) => out.push({ key: `pay:${v.id}`, kind: "pay", person: p, reason: `${v.service} on ${fmtDate(v.date)}`, detail: `Deposit ${kes(depositFor(v.total))} of ${kes(v.total)}`,
      wa: `Hi ${firstName(p)}, we are holding your ${v.service.toLowerCase()} on ${fmtDate(v.date)}. A deposit of ${kes(depositFor(v.total))} reserves your time. Please let us know once paid. Thank you! ${STUDIO}` }));
    p.visits.filter((v) => v.status === "Confirmed" && v.date >= today() && v.date <= addDays(REMIND_DAYS)).forEach((v) => out.push({ key: `rem:${v.id}`, kind: "reminder", person: p, reason: `${v.service} on ${fmtDate(v.date)} with ${v.artist}`, detail: p.area ? `Area: ${p.area}` : "",
      wa: `Hi ${firstName(p)}, a reminder of your ${v.service.toLowerCase()} with ${v.artist} on ${fmtDate(v.date)}. See you then! ${STUDIO}` }));
    // the last visit date is part of the key, so a client who comes back and lapses again shows up again
    if (doneVisits(p).length && !nextVisitOf(p) && lastVisitOf(p) < addDays(-WIN_BACK_DAYS)) out.push({ key: `win:${p.id}:${lastVisitOf(p)}`, kind: "winback", person: p, reason: `Last visit ${ago(lastVisitOf(p))}`, detail: `${doneVisits(p).length} ${doneVisits(p).length === 1 ? "visit" : "visits"} so far`,
      wa: `Hi ${firstName(p)}, it has been a while since your last visit to ${STUDIO}. We would love to see you again. Book your next set whenever you are ready!` });
  });
  return out;
}

/* =====================================================================
   2. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", grey: "bg-gray-100 text-gray-600", pink: "bg-pink-100 text-pink-700", red: "bg-red-50 text-red-600", blue: "bg-sky-50 text-sky-700" };
const Pill = ({ tone = "pink", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
const TypePill = ({ type }) => <Pill tone={TYPES[type].tone}>{TYPES[type].label}</Pill>;
const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);
const Field = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink">{label}</span>{children}
    {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
  </label>
);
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
const Avatar = ({ name, size = "h-10 w-10" }) => <span className={`${size} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-sm font-semibold text-plum-dark`} aria-hidden="true">{initials(name)}</span>;
const Empty = ({ children }) => <p className="rounded-xl border border-dashed border-pink-200 px-3 py-4 text-center text-sm text-ink-muted">{children}</p>;
const ErrorLine = ({ children }) => <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{children}</p>;

function ContactButtons({ person, text }) {
  const wa = waLink(person.phone, text);
  return (
    <div className="flex flex-wrap gap-2">
      {person.phone ? (<>
        <a href={`tel:+${person.phone}`} className={linkBtn}><Phone size={13} /> Call</a>
        <a href={wa} target="_blank" rel="noreferrer" className={linkBtn}><MessageCircle size={13} /> WhatsApp</a>
      </>) : <span className="text-xs text-ink-muted">No phone number saved</span>}
      {person.email && <a href={`mailto:${person.email}`} className={linkBtn}><Mail size={13} /> Email</a>}
    </div>
  );
}

/* =====================================================================
   3. PERSON DRAWER
   Every action here is async: the server answers, or the error shows in the drawer.
   ===================================================================== */
const SECTIONS = [{ key: "profile", label: "Profile" }, { key: "visits", label: "Visits" }, { key: "messages", label: "Messages" }];

function PersonDrawer({ person, isNew, people, enquiries, isAdmin, services, artists, onSave, onArchive, onDelete, onAddVisit, onVisitStatus, onAddEnquiry, onClose }) {
  const [d, setD] = useState(() => ({ ...person, tagsText: person.tags.join(", ") }));
  const [section, setSection] = useState("profile");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [vf, setVf] = useState({ date: today(), service: services[0]?.id || "", artist: person.artist || artists[0]?.id || "", status: "Completed", total: services[0]?.price ?? 0 });
  const [ef, setEf] = useState({ channel: "WhatsApp", message: "" });
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const tags = d.tagsText.split(",").map((t) => t.trim()).filter(Boolean);
  const toggleTag = (t) => set({ tagsText: (tags.some((x) => norm(x) === norm(t)) ? tags.filter((x) => norm(x) !== norm(t)) : [...tags, t]).join(", ") });
  const mine = enquiries.filter((e) => e.personId === person.id).sort((a, b) => b.date.localeCompare(a.date));
  const visits = [...person.visits].sort((a, b) => b.date.localeCompare(a.date));
  const hasDone = doneVisits(person).length > 0;

  // runs a server call; any error is shown in the drawer instead of being lost
  const go = async (fn) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e.message || "Something went wrong. Please try again."); } finally { setBusy(false); }
  };

  const save = () => {
    const name = d.name.trim();
    const phone = normPhone(d.phone);
    if (!name) { setSection("profile"); return setErr("Enter the customer’s name."); }
    if (d.phone.trim() && !phoneOk(phone)) { setSection("profile"); return setErr("Enter a Kenyan number such as 0712 345 678."); }
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) { setSection("profile"); return setErr("That email address does not look right."); }
    if (!phone && !d.email.trim() && isNew) { setSection("profile"); return setErr("Add a phone number or an email so you can reach them."); }
    const clash = phone && people.find((p) => p.id !== d.id && p.phone === phone);
    if (clash) { setSection("profile"); return setErr(`${showPhone(phone)} is already saved for ${clash.name}.`); }
    go(() => onSave({ name, phone, email: d.email.trim(), area: d.area.trim(), source: d.source, artist: d.artist, tags, notes: d.notes }));
  };

  const addVisit = () => {
    if (!vf.date) return setErr("Choose the visit date.");
    if (!vf.service || !vf.artist) return setErr("Choose a service and an artist.");
    go(() => onAddVisit(person.id, { date: vf.date, service: vf.service, artist: vf.artist, status: vf.status, total: Number(vf.total) || 0 }));
  };
  const addEnquiry = () => {
    if (!ef.message.trim()) return setErr("Type what the customer asked.");
    go(async () => { await onAddEnquiry({ personId: person.id, channel: ef.channel, message: ef.message.trim() }); setEf({ ...ef, message: "" }); });
  };

  return (
    <Modal title={isNew ? "Add customer" : d.name} onClose={onClose} side>
      <header className="flex items-start gap-3 border-b border-pink-100 p-4">
        <Avatar name={d.name} size="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-serif text-xl font-semibold text-ink">{isNew ? "Add customer" : d.name || "Customer"}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5"><TypePill type={person.type} />{person.status === "Archived" && <Pill tone="grey">Archived</Pill>}{tags.slice(0, 3).map((t) => <Pill key={t} tone="pink">{t}</Pill>)}</div>
          {!isNew && <div className="mt-2"><ContactButtons person={person} /></div>}
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>
      <nav role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-100 px-3">
        {SECTIONS.map((s) => (
          <button key={s.key} role="tab" aria-selected={section === s.key} onClick={() => { setSection(s.key); setErr(""); }} className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${section === s.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {s.label}{s.key === "visits" && !isNew ? ` (${visits.length})` : s.key === "messages" && !isNew ? ` (${mine.length})` : ""}
          </button>
        ))}
      </nav>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {section === "profile" && (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} placeholder="e.g. Amina Hassan" /></Field>
            <Field label="Phone (WhatsApp)"><input type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} placeholder="0712 345 678" /></Field>
            <Field label="Email"><input type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} className={inputCls} /></Field>
            <Field label="Area"><input value={d.area} onChange={(e) => set({ area: e.target.value })} className={inputCls} placeholder="e.g. Westlands" /></Field>
            <Field label="How they found us"><select value={d.source} onChange={(e) => set({ source: e.target.value })} className={inputCls}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Preferred artist"><select value={d.artist} onChange={(e) => set({ artist: e.target.value })} className={inputCls}><option value="">No preference</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          </div>
          <Field label="Tags" hint="Separate with commas, or tap a suggestion.">
            <input value={d.tagsText} onChange={(e) => set({ tagsText: e.target.value })} className={inputCls} />
            <span className="mt-2 flex flex-wrap gap-1.5">{TAG_IDEAS.map((t) => { const on = tags.some((x) => norm(x) === norm(t)); return <button key={t} type="button" aria-pressed={on} onClick={() => toggleTag(t)} className={`${smallBtn} border ${on ? "border-plum bg-pink-100 text-plum-dark" : "border-pink-200 bg-white text-ink-muted hover:bg-pink-50"}`}>{t}</button>; })}</span>
          </Field>
          <Field label="Notes" hint="Allergies, preferences, anything the next artist should know."><textarea rows={4} maxLength={2000} value={d.notes} onChange={(e) => set({ notes: e.target.value })} className={inputCls} /></Field>
          {!isNew && (
            <dl className="grid grid-cols-2 gap-3">
              {[["Visits", person.done], ["Next visit", fmtDate(person.next)], ["Last visit", fmtDate(person.last)], ["Customer since", fmtDate(person.createdAt)], ...(isAdmin ? [["Total spent", kes(person.spent)]] : [])].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-pink-50 px-3 py-2.5"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{v}</dd></div>
              ))}
            </dl>
          )}
        </>)}

        {section === "visits" && (isNew ? <Empty>Save the customer first, then log their visits here.</Empty> : (<>
          {visits.length === 0 ? <Empty>No visits yet. Log one below.</Empty> : (
            <ul className="divide-y divide-pink-100 rounded-xl border border-pink-100">
              {visits.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="block truncate font-medium text-ink">{v.service}</span><span className="block text-xs text-ink-muted">{fmtDate(v.date)} with {v.artist}{isAdmin || v.status !== "Completed" ? ` · ${kes(v.total)}` : ""}</span></span>
                  <span className="flex items-center gap-2"><Pill tone={VISIT_TONE[v.status]}>{v.status}</Pill>
                    <select value={v.status} disabled={busy} onChange={(e) => go(() => onVisitStatus(person.id, v.id, e.target.value))} aria-label={`Change status of ${v.service}`} className="rounded-lg border border-pink-200 bg-white px-2 py-1 text-xs text-ink disabled:opacity-50">{VISIT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></span>
                </li>
              ))}
            </ul>
          )}
          <fieldset className="rounded-xl border border-pink-100 p-3">
            <legend className="px-1 text-xs font-medium text-ink">Log a visit</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Date"><input type="date" value={vf.date} onChange={(e) => setVf({ ...vf, date: e.target.value })} className={inputCls} /></Field>
              <Field label="Service"><select value={vf.service} onChange={(e) => setVf({ ...vf, service: e.target.value, total: services.find((s) => s.id === e.target.value)?.price ?? 0 })} className={inputCls}>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
              <Field label="Artist"><select value={vf.artist} onChange={(e) => setVf({ ...vf, artist: e.target.value })} className={inputCls}>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
              <Field label="Status"><select value={vf.status} onChange={(e) => setVf({ ...vf, status: e.target.value })} className={inputCls}>{VISIT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Amount (KES)"><input type="number" min="0" step="50" value={vf.total} onChange={(e) => setVf({ ...vf, total: e.target.value })} className={inputCls} /></Field>
            </div>
            <button type="button" onClick={addVisit} disabled={busy} className={`${solidBtn} mt-3`}><Plus size={15} /> {busy ? "Saving…" : "Add visit"}</button>
          </fieldset>
        </>))}

        {section === "messages" && (isNew ? <Empty>Save the customer first, then log their messages here.</Empty> : (<>
          {mine.length === 0 ? <Empty>No messages logged from this customer.</Empty> : (
            <ul className="space-y-2">
              {mine.map((e) => (
                <li key={e.id} className="rounded-xl border border-pink-100 px-3 py-2.5">
                  <p className="whitespace-pre-wrap break-words text-sm text-ink">{e.message}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">{e.channel} · {fmtDate(e.date)} <Pill tone={ENQ_TONE[e.status]}>{e.status}</Pill></p>
                </li>
              ))}
            </ul>
          )}
          <fieldset className="rounded-xl border border-pink-100 p-3">
            <legend className="px-1 text-xs font-medium text-ink">Log a message</legend>
            <Field label="Came in through"><select value={ef.channel} onChange={(e) => setEf({ ...ef, channel: e.target.value })} className={inputCls}>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="What they asked" className="mt-3"><textarea rows={3} value={ef.message} onChange={(e) => setEf({ ...ef, message: e.target.value })} className={inputCls} /></Field>
            <button type="button" onClick={addEnquiry} disabled={busy} className={`${solidBtn} mt-3`}><Plus size={15} /> {busy ? "Saving…" : "Log message"}</button>
          </fieldset>
        </>))}

        {err && <ErrorLine>{err}</ErrorLine>}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-pink-100 p-4">
        {!isNew && <button disabled={busy} onClick={() => go(() => onArchive(person))} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50">{person.status === "Archived" ? <><RotateCcw size={14} /> Restore</> : <><Archive size={14} /> Archive</>}</button>}
        {!isNew && isAdmin && (confirmDel
          ? <span className="flex items-center gap-2 text-sm text-red-700">Delete?<button disabled={busy} onClick={() => go(() => onDelete(person))} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">Yes</button><button onClick={() => setConfirmDel(false)} className="px-2 text-xs text-ink-muted">No</button></span>
          : <button onClick={() => setConfirmDel(true)} disabled={hasDone || busy} title={hasDone ? "This customer has completed visits. Archive them instead." : "Delete permanently"} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={14} /> Delete</button>)}
        <span className="ml-auto flex gap-2"><button onClick={onClose} className={ghostBtn}>{section === "profile" ? "Cancel" : "Close"}</button><button onClick={save} disabled={busy} className={solidBtn}>{busy ? "Saving…" : isNew ? "Add customer" : "Save changes"}</button></span>
      </footer>
    </Modal>
  );
}

/* =====================================================================
   4. ENQUIRY DIALOGS
   ===================================================================== */
function EnquiryDrawer({ enq, person, onStatus, onOpenPerson, onClose }) {
  return (
    <Modal title="Enquiry" onClose={onClose} side>
      <header className="flex items-start justify-between gap-3 border-b border-pink-100 p-5">
        <div className="flex min-w-0 items-center gap-3"><Avatar name={person.name} />
          <div className="min-w-0"><h2 className="truncate font-serif text-xl font-semibold text-ink">{person.name}</h2><p className="text-xs text-ink-muted">{enq.channel} · {fmtDate(enq.date)} ({ago(enq.date)})</p></div></div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
        <div className="rounded-xl bg-pink-50 p-4"><p className="whitespace-pre-wrap break-words text-ink">{enq.message}</p>{enq.interest && <p className="mt-2 text-xs text-ink-muted">Interested in: {enq.interest}</p>}</div>
        <div><p className="mb-2 text-xs font-medium text-ink">Reply</p>
          <ContactButtons person={person} text={`Hi ${firstName(person)}, thank you for contacting ${STUDIO}! ${enq.interest ? `About ${enq.interest.toLowerCase()}: ` : ""}`} /></div>
        <div><p className="mb-2 text-xs font-medium text-ink">Status</p>
          <div role="group" aria-label="Enquiry status" className="flex flex-wrap gap-2">
            {ENQ_STATUSES.map((s) => <button key={s} aria-pressed={enq.status === s} onClick={() => onStatus(enq.id, s)} className={`${smallBtn} border ${enq.status === s ? "border-plum bg-plum text-white" : "border-pink-200 bg-white text-ink hover:bg-pink-50"}`}>{s}</button>)}
          </div></div>
      </div>
      <footer className="flex justify-between gap-2 border-t border-pink-100 p-4">
        <button onClick={() => onOpenPerson(person.id)} className={ghostBtn}>Open customer</button>
        <button onClick={onClose} className={solidBtn}>Done</button>
      </footer>
    </Modal>
  );
}

function LogEnquiryModal({ people, services, onSave, onClose }) {
  const [d, setD] = useState({ personId: people[0]?.id ?? "new", name: "", phone: "", channel: "WhatsApp", interest: "", message: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const isNew = d.personId === "new";
  const save = async () => {
    const phone = normPhone(d.phone);
    if (isNew && !d.name.trim()) return setErr("Enter the customer’s name.");
    if (isNew && d.phone.trim() && !phoneOk(phone)) return setErr("Enter a Kenyan number such as 0712 345 678.");
    if (isNew && !phone) return setErr("Add a phone number so you can reply.");
    if (!d.message.trim()) return setErr("Type what the customer asked.");
    setBusy(true);
    try { await onSave(d, phone); } catch (e) { setErr(e.message || "Something went wrong. Please try again."); setBusy(false); }
  };
  return (
    <Modal title="Log enquiry" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Customer"><select value={d.personId} onChange={(e) => set({ personId: e.target.value === "new" ? "new" : Number(e.target.value) })} className={inputCls}><option value="new">New customer…</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        {isNew && <div className="grid gap-3 sm:grid-cols-2"><Field label="Name"><input value={d.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} /></Field><Field label="Phone (WhatsApp)"><input type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} placeholder="0712 345 678" /></Field></div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Came in through"><select value={d.channel} onChange={(e) => set({ channel: e.target.value })} className={inputCls}>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Interested in"><select value={d.interest} onChange={(e) => set({ interest: e.target.value })} className={inputCls}><option value="">Not sure</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        </div>
        <Field label="What they asked"><textarea rows={3} value={d.message} onChange={(e) => set({ message: e.target.value })} className={inputCls} /></Field>
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={ghostBtn}>Cancel</button><button onClick={save} disabled={busy} className={solidBtn}>{busy ? "Saving…" : "Log enquiry"}</button></div>
    </Modal>
  );
}

/* =====================================================================
   5. TABS
   ===================================================================== */
function PeopleTab({ rows, enquiries, isAdmin, onOpen, onNew }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [source, setSource] = useState("all");
  const [show, setShow] = useState("Active");
  const [sort, setSort] = useState("recent");
  const active = rows.filter((r) => r.status !== "Archived");
  const list = rows
    .filter((r) => r.status === show && (type === "all" || r.type === type) && (source === "all" || r.source === source)
      && `${r.name} ${r.phone} ${r.email} ${r.area} ${r.tags.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase().replace(/^0/, "")))
    .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "visits" ? b.done - a.done || a.name.localeCompare(b.name) : sort === "spent" ? b.spent - a.spent : b.activity.localeCompare(a.activity));
  const stats = [
    { label: "People", value: active.length },
    { label: "Clients", value: active.filter((r) => r.type === "client").length },
    { label: "New in the last 30 days", value: active.filter((r) => r.createdAt >= addDays(-30)).length },
    { label: "Open enquiries", value: enquiries.filter((e) => e.status === "New").length },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, phone, email, area or tag…" />
          <Select value={type} onChange={setType} label="Type"><option value="all">Everyone</option>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}s</option>)}</Select>
          <Select value={source} onChange={setSource} label="Source"><option value="all">Any source</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={show} onChange={setShow} label="Show"><option value="Active">Active</option><option value="Archived">Archived</option></Select>
          <Select value={sort} onChange={setSort} label="Sort"><option value="recent">Most recent</option><option value="name">Name A to Z</option><option value="visits">Most visits</option>{isAdmin && <option value="spent">Highest spend</option>}</Select>
        </div>

        {list.length === 0 && <p className="px-3 py-10 text-center text-sm text-ink-muted">No customers match. <button onClick={onNew} className="font-medium text-plum hover:underline">Add a customer</button></p>}

        {/* Tablets and larger: table */}
        {list.length > 0 && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Customer", "Phone", "Type", "Visits", "Last / next visit", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-pink-100">
                {list.map((r) => (
                  <tr key={r.id} onClick={() => onOpen(r.id)} className={`cursor-pointer hover:bg-pink-50/60 ${r.status === "Archived" ? "opacity-60" : ""}`}>
                    <td className="px-3 py-3"><div className="flex items-center gap-3"><Avatar name={r.name} /><div className="min-w-0"><p className="truncate font-medium text-ink">{r.name}</p><p className="truncate text-xs text-ink-muted">{[r.area, r.email].filter(Boolean).join(" · ") || r.source}</p></div></div></td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink">{showPhone(r.phone)}</td>
                    <td className="px-3 py-3"><div className="flex flex-wrap items-center gap-1"><TypePill type={r.type} />{r.tags[0] && <Pill tone="pink">{r.tags[0]}</Pill>}</div></td>
                    <td className="px-3 py-3 text-ink">{r.done}{isAdmin && r.spent > 0 && <span className="ml-1.5 text-xs text-ink-muted">{kes(r.spent)}</span>}</td>
                    <td className="px-3 py-3 text-xs text-ink-muted">{r.next ? `Next ${fmtDate(r.next)}` : r.last ? `Last ${fmtDate(r.last)}` : "No visits yet"}</td>
                    <td className="px-3 py-3"><div className="flex justify-end"><button onClick={(e) => { e.stopPropagation(); onOpen(r.id); }} aria-label={`Edit ${r.name}`} className={iconBtn}><Pencil size={15} /></button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Phones: cards */}
        {list.length > 0 && (
          <ul className="grid gap-3 md:hidden">
            {list.map((r) => (
              <li key={r.id}>
                <button onClick={() => onOpen(r.id)} className={`flex w-full items-start gap-3 rounded-xl border border-pink-100 p-3 text-left hover:bg-pink-50/60 ${r.status === "Archived" ? "opacity-60" : ""}`}>
                  <Avatar name={r.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2"><span className="truncate font-medium text-ink">{r.name}</span><TypePill type={r.type} /></span>
                    <span className="block text-sm text-ink-muted">{showPhone(r.phone)}</span>
                    <span className="mt-0.5 block text-xs text-ink-muted">{r.done} {r.done === 1 ? "visit" : "visits"}{isAdmin && r.spent > 0 ? ` · ${kes(r.spent)}` : ""} · {r.next ? `Next ${fmtDate(r.next)}` : r.last ? `Last ${fmtDate(r.last)}` : "No visits yet"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function EnquiriesTab({ enquiries, byId, onOpen, onStatus }) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const [ch, setCh] = useState("all");
  const rows = enquiries.filter((e) => byId.has(e.personId) && (st === "all" || e.status === st) && (ch === "all" || e.channel === ch)
    && `${byId.get(e.personId).name} ${e.message}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  const count = (s) => enquiries.filter((e) => e.status === s).length;
  const next = (s) => (s === "New" ? { to: "Replied", label: "Mark replied" } : s === "Replied" ? { to: "Booked", label: "Mark booked" } : null);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{ENQ_STATUSES.map((s) => <StatCard key={s} label={s === "New" ? "New, need a reply" : s} value={count(s)} />)}</div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search name or message…" />
          <Select value={st} onChange={setSt} label="Status"><option value="all">All status</option>{ENQ_STATUSES.map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={ch} onChange={setCh} label="Channel"><option value="all">Any channel</option>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</Select>
        </div>
        {rows.length === 0 && <p className="px-3 py-10 text-center text-sm text-ink-muted">No enquiries match these filters.</p>}

        {rows.length > 0 && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="bg-pink-50 text-xs text-ink-muted">{["Customer", "Message", "Channel", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-pink-100">
                {rows.map((e) => { const p = byId.get(e.personId); const a = next(e.status); return (
                  <tr key={e.id} onClick={() => onOpen(e.id)} className="cursor-pointer hover:bg-pink-50/60">
                    <td className="px-3 py-3"><p className="font-medium text-ink">{p.name}</p><p className="text-xs text-ink-muted">{showPhone(p.phone)}</p></td>
                    <td className="max-w-[320px] px-3 py-3 text-ink"><p className="truncate">{e.message}</p><p className="text-xs text-ink-muted">{ago(e.date)}</p></td>
                    <td className="px-3 py-3 text-ink-muted">{e.channel}</td>
                    <td className="px-3 py-3"><Pill tone={ENQ_TONE[e.status]}>{e.status}</Pill></td>
                    <td className="px-3 py-3 text-right" onClick={(ev) => ev.stopPropagation()}>{a && <button onClick={() => onStatus(e.id, a.to)} className={`${smallBtn} bg-pink-100 text-pink-700 hover:bg-pink-200`}>{a.label}</button>}</td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 && (
          <ul className="grid gap-3 md:hidden">
            {rows.map((e) => { const p = byId.get(e.personId); const a = next(e.status); return (
              <li key={e.id} className="rounded-xl border border-pink-100 p-3">
                <button onClick={() => onOpen(e.id)} className="block w-full text-left">
                  <span className="flex items-start justify-between gap-2"><span className="font-medium text-ink">{p.name}</span><Pill tone={ENQ_TONE[e.status]}>{e.status}</Pill></span>
                  <span className="mt-1 line-clamp-2 block text-sm text-ink">{e.message}</span>
                  <span className="mt-1 block text-xs text-ink-muted">{e.channel} · {ago(e.date)}</span>
                </button>
                {a && <button onClick={() => onStatus(e.id, a.to)} className={`${smallBtn} mt-2 bg-pink-100 text-pink-700 hover:bg-pink-200`}>{a.label}</button>}
              </li>); })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function FollowUpsTab({ items, onDone, onOpen }) {
  if (items.length === 0) return <Panel><p className="py-10 text-center text-sm text-ink-muted">Nothing to follow up right now. Well done!</p></Panel>;
  return (
    <div className="space-y-4">
      {FOLLOW_UP_GROUPS.map((g) => {
        const list = items.filter((i) => i.kind === g.kind);
        if (!list.length) return null;
        return (
          <Panel key={g.kind}>
            <div className="mb-3"><h2 className="font-serif text-lg font-semibold text-ink">{g.title} <span className="ml-1 text-sm font-normal text-ink-muted">({list.length})</span></h2><p className="text-xs text-ink-muted">{g.hint}</p></div>
            <ul className="divide-y divide-pink-100">
              {list.map((i) => (
                <li key={i.key} className="flex flex-wrap items-center gap-3 py-3">
                  <Avatar name={i.person.name} />
                  <div className="min-w-0 flex-1 basis-48"><p className="truncate font-medium text-ink">{i.person.name}</p><p className="text-sm text-ink">{i.reason}</p>{i.detail && <p className="line-clamp-2 text-xs text-ink-muted">{i.detail}</p>}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {i.person.phone
                      ? <><a href={waLink(i.person.phone, i.wa)} target="_blank" rel="noreferrer" className={linkBtn}><MessageCircle size={13} /> WhatsApp</a><a href={`tel:+${i.person.phone}`} className={linkBtn}><Phone size={13} /> Call</a></>
                      : <span className="text-xs text-ink-muted">No phone</span>}
                    <button onClick={() => onOpen(i.person.id)} className={linkBtn}>Open</button>
                    <button onClick={() => onDone(i.key)} className={`${smallBtn} bg-pink-100 text-pink-700 hover:bg-pink-200`}>Done</button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        );
      })}
    </div>
  );
}

/* =====================================================================
   6. ROOT
   ===================================================================== */
const Customers = ({ role = "admin", tab, setTab, importedRows }) => {
  const isAdmin = role === "admin";
  const [people, setPeople] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [doneKeys, setDoneKeys] = useState([]);
  const [catalog, setCatalog] = useState({ services: FALLBACK_SERVICES, artists: FALLBACK_ARTISTS });
  const [load, setLoad] = useState({ loading: true, error: "" });
  const [innerTab, setInnerTab] = useState("people");
  const [drawer, setDrawer] = useState(null);        // { id, isNew, draft? }
  const [enqId, setEnqId] = useState(null);
  const [logging, setLogging] = useState(false);
  const [toast, setToast] = useState("");
  const lastImport = useRef(null);

  const controlled = typeof setTab === "function";
  const requested = controlled ? tab : innerTab;
  const current = TABS.some((t) => t.key === requested) ? requested : "people";
  const changeTab = controlled ? setTab : setInnerTab;
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  /* ---- load everything from the server ---- */
  const reload = useCallback(async () => {
    setLoad((s) => ({ ...s, loading: true, error: "" }));
    try {
      const [data, cat] = await Promise.all([api.get(BASE), api.get("/catalog").catch(() => null)]);
      setPeople(data.people); setEnquiries(data.enquiries); setDoneKeys(data.doneKeys);
      if (cat?.services?.length && cat?.artists?.length) {
        setCatalog({ services: cat.services.map(({ id, name, price }) => ({ id, name, price })), artists: cat.artists.map(({ id, name }) => ({ id, name })) });
      }
      setLoad({ loading: false, error: "" });
    } catch (e) {
      setLoad({ loading: false, error: e.message || "Could not load customers." });
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const rows = useMemo(() => people.map((p) => {
    const last = lastVisitOf(p);
    return { ...p, type: typeOf(p, enquiries), spent: spentOf(p), done: doneVisits(p).length, last, next: nextVisitOf(p),
      activity: [p.createdAt, last, ...enquiries.filter((e) => e.personId === p.id).map((e) => e.date)].sort().pop() };
  }), [people, enquiries]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const followUps = useMemo(() => buildFollowUps(people, enquiries).filter((i) => !doneKeys.includes(i.key)), [people, enquiries, doneKeys]);
  const openEnq = enquiries.find((e) => e.id === enqId);
  const drawerPerson = drawer ? (drawer.isNew ? { ...drawer.draft, type: "visitor", spent: 0, done: 0, last: "", next: "" } : byId.get(drawer.id)) : null;

  /* ---- Dev import: sent to the server (so it is saved), then the page reloads ---- */
  useEffect(() => {
    if (!importedRows?.length || lastImport.current === importedRows) return;
    lastImport.current = importedRows;
    if (current !== "people" && current !== "enquiries") { setToast("Open People or Enquiries, then import."); return; }
    api.post(`${BASE}/import`, { type: current, rows: importedRows })
      .then(async (r) => { await reload(); setToast(`Imported ${r.imported} of ${importedRows.length} ${current === "people" ? "people" : "enquiries"}`); })
      .catch((e) => setToast(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  /* ---- People (each throws on failure, so the drawer can show the message) ---- */
  const savePerson = async (data) => {
    const isNew = drawer.isNew;
    const p = isNew ? await api.post(BASE, data) : await api.put(`${BASE}/${drawer.id}`, data);
    setPeople((ps) => upsert(ps, p));
    setToast(isNew ? `${p.name} added` : "Customer saved");
    setDrawer(null);
  };
  const archivePerson = async (p) => {
    const archive = p.status !== "Archived";
    const updated = await api.patch(`${BASE}/${p.id}/archive`, { archived: archive });
    setPeople((ps) => upsert(ps, updated));
    setToast(archive ? `${p.name} archived` : `${p.name} restored`);
    setDrawer(null);
  };
  const deletePerson = async (p) => {
    await api.delete(`${BASE}/${p.id}`);
    setPeople((ps) => ps.filter((x) => x.id !== p.id));
    setEnquiries((es) => es.filter((e) => e.personId !== p.id));
    setToast(`${p.name} deleted`);
    setDrawer(null);
  };
  const addVisit = async (pid, visit) => {
    const p = await api.post(`${BASE}/${pid}/visits`, visit);
    setPeople((ps) => upsert(ps, p));
    setToast("Visit logged");
  };
  const visitStatus = async (pid, vid, status) => {
    const p = await api.patch(`${BASE}/${pid}/visits/${vid}`, { status });
    setPeople((ps) => upsert(ps, p));
  };

  /* ---- Enquiries ---- */
  const addEnquiry = async (payload) => {
    const { enquiry, person } = await api.post(`${BASE}/enquiries`, payload);
    setEnquiries((es) => upsert(es, enquiry));
    setPeople((ps) => upsert(ps, person));
    setToast("Message logged");
  };
  const setEnqStatus = async (id, status) => {
    try {
      const e = await api.patch(`${BASE}/enquiries/${id}`, { status });
      setEnquiries((es) => es.map((x) => (x.id === id ? e : x)));
      setToast(`Marked ${status.toLowerCase()}`);
    } catch (err) { setToast(err.message); }
  };
  const logEnquiry = async (d) => {
    const payload = { channel: d.channel, message: d.message.trim(), interest: d.interest };
    if (d.personId === "new") { payload.name = d.name.trim(); payload.phone = d.phone; } else payload.personId = d.personId;
    await addEnquiry(payload);
    setLogging(false);
  };

  /* ---- Follow-ups: hide straight away, put it back if the server says no ---- */
  const followUpDone = async (key) => {
    setDoneKeys((d) => [...d, key]);
    try { await api.post(`${BASE}/followups/done`, { key }); }
    catch (err) { setDoneKeys((d) => d.filter((k) => k !== key)); setToast(err.message); }
  };

  const openPerson = (id) => { setEnqId(null); changeTab("people"); setDrawer({ id, isNew: false }); };
  const newPerson = () => setDrawer({ id: null, isNew: true, draft: blankPerson() });

  const ready = !load.loading && !load.error;
  const action = !ready ? null
    : current === "people" ? <button onClick={newPerson} className={solidBtn}><Plus size={16} /> Add customer</button>
    : current === "enquiries" ? <button onClick={() => setLogging(true)} className={solidBtn}><Plus size={16} /> Log enquiry</button> : null;
  const badge = (key) => (key === "enquiries" ? enquiries.filter((e) => e.status === "New").length : key === "followups" ? followUps.length : 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-serif text-3xl font-semibold text-ink">Customers</h1><p className="mt-1 text-sm text-ink-muted">Everyone who has booked, visited, asked a question or signed up.</p></div>
        {action}
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => changeTab(t.key)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label}{badge(t.key) > 0 && <span className="ml-1.5 rounded-full bg-pink-200 px-1.5 text-xs text-plum-dark">{badge(t.key)}</span>}
          </button>
        ))}
      </div>

      {load.loading && (
        <Panel><div role="status" aria-label="Loading customers" className="space-y-3 py-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-pink-50" />)}</div></Panel>
      )}
      {load.error && (
        <Panel>
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm text-ink">{load.error}</p>
            <button onClick={reload} className={solidBtn}>Try again</button>
          </div>
        </Panel>
      )}

      {ready && current === "people" && <PeopleTab rows={rows} enquiries={enquiries} isAdmin={isAdmin} onOpen={(id) => setDrawer({ id, isNew: false })} onNew={newPerson} />}
      {ready && current === "enquiries" && <EnquiriesTab enquiries={enquiries} byId={byId} onOpen={setEnqId} onStatus={setEnqStatus} />}
      {ready && current === "followups" && <FollowUpsTab items={followUps} onDone={followUpDone} onOpen={openPerson} />}

      {drawer && drawerPerson && <PersonDrawer key={drawer.id || drawer.draft.id} person={drawerPerson} isNew={drawer.isNew} people={people} enquiries={enquiries} isAdmin={isAdmin}
        services={catalog.services} artists={catalog.artists}
        onSave={savePerson} onArchive={archivePerson} onDelete={deletePerson} onAddVisit={addVisit} onVisitStatus={visitStatus} onAddEnquiry={addEnquiry} onClose={() => setDrawer(null)} />}
      {openEnq && byId.get(openEnq.personId) && <EnquiryDrawer enq={openEnq} person={byId.get(openEnq.personId)} onStatus={setEnqStatus} onOpenPerson={openPerson} onClose={() => setEnqId(null)} />}
      {logging && <LogEnquiryModal people={people.filter((p) => p.status !== "Archived")} services={catalog.services} onSave={logEnquiry} onClose={() => setLogging(false)} />}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default Customers;