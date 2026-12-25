/**
 * Settings: business profile, opening hours, booking rules & deposits, notifications,
 * team & access, integrations & data.
 *
 * WHERE IT GOES
 *   src/admin/pages/Settings.jsx   (AdminDashboard plugs it into the "Settings" item automatically)
 *
 * SECTIONS = TABS, so every section has its own address and shows in the jump search:
 *   #settings/general | hours | booking | notifications | team | integrations
 *   (AdminDashboard.jsx lists these tabs in SECTIONS.settings; the attached version already does.)
 *
 * HOW SAVING WORKS
 *   Business, Hours, Booking and Notifications are edited as a draft. Changes are kept when you
 *   switch sections (a pink dot marks sections with unsaved changes). A save bar appears with
 *   Save / Discard (Ctrl/Cmd+S also saves). The browser warns if you leave with unsaved changes.
 *   Team and Integrations act immediately.
 *
 * PROPS (from AdminDashboard, all optional)
 *   tab, setTab, role, importedRows
 *
 * IMPORT (Dev strip -> "Import data", .json array or .csv) to fill settings while developing:
 *   rows like {key: "general.name", value: "My Spa"}  or one flat object per row
 *   {"general.name": "My Spa", "booking.depositAmount": 15}. Keys that do not exist are ignored.
 *   Imported values land in the draft, so you can review them and then Save.
 *
 * CONNECT YOUR BACKEND: load() once on mount, then every save / team / integration change goes
 * through the `api` object. Replace each body with a fetch() call.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Store, Clock, CalendarCheck, Bell, ShieldCheck, Plug, Upload, Trash2, Plus, X, Check, Download, RotateCcw, AlertTriangle } from "lucide-react";

/* ---------------------------------------------------------------
   1. BACKEND HOOKS
   --------------------------------------------------------------- */
const api = {
  // GET /api/settings -> { general, hours, booking, notifications, team?, integrations? } or null for defaults
  async load() { return null; },
  // PUT /api/settings/:section
  async save(section, values) { return values; },
  async inviteUser(email, role) { return { id: Date.now() }; },   // POST /api/team
  async updateUser(id, patch) { return true; },                   // PATCH /api/team/:id
  async removeUser(id) { return true; },                          // DELETE /api/team/:id
  async toggleIntegration(key, connected) { return true; },       // POST /api/integrations/:key
  async resetAll() { return true; },                              // POST /api/settings/reset
};

/* ---------------------------------------------------------------
   2. DEFAULTS
   --------------------------------------------------------------- */
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DEFAULTS = {
  general: {
    name: "Lumière Nail Spa", tagline: "", email: "", phone: "", website: "",
    address: "", city: "", postcode: "", country: "United Kingdom",
    currency: "GBP", timezone: "Europe/London", instagram: "", facebook: "", tiktok: "", logo: "",
  },
  hours: {
    week: DAYS.map((day, i) => ({ day, open: i < 6, from: "09:00", to: i === 5 ? "17:00" : "18:00" })),
    closures: [],
  },
  booking: {
    slotMinutes: 15, bufferMinutes: 10, minNoticeHours: 4, maxAdvanceDays: 60, cancelWindowHours: 24,
    autoConfirm: true, allowWalkIns: true, waitlist: true,
    depositRequired: true, depositType: "fixed", depositAmount: 10, depositApplies: "new", depositMinService: 50,
    noShowPolicy: "Deposits are non-refundable if you cancel within the cancellation window or do not attend.",
  },
  notifications: {
    customer: { confirmation: { email: true, sms: false, whatsapp: false }, reminder: { email: true, sms: true, whatsapp: false }, followup: { email: true, sms: false, whatsapp: false } },
    admin: { newBooking: { email: true, push: true }, cancellation: { email: true, push: true }, newOrder: { email: true, push: false }, newReview: { email: false, push: true }, lowStock: { email: true, push: false } },
    reminderHours: 24, reviewDelayHours: 24, lowStockThreshold: 5,
    template: "Hi {name}, your {service} at {salon} is booked for {date} at {time}. See you soon!",
  },
};
const SAMPLE_TEAM = [
  { id: 1, name: "Salon owner", email: "owner@example.com", role: "admin", status: "active", last: "Today" },
  { id: 2, name: "Front desk", email: "desk@example.com", role: "staff", status: "active", last: "Yesterday" },
  { id: 3, name: "", email: "newtech@example.com", role: "staff", status: "invited", last: "Invite sent" },
];
const INTEGRATIONS = [
  { key: "stripe", name: "Card payments", desc: "Take card payments and deposits online and in the salon.", on: true },
  { key: "gcal", name: "Google Calendar", desc: "Sync bookings to each technician’s calendar.", on: false },
  { key: "whatsapp", name: "WhatsApp Business", desc: "Send confirmations and reminders over WhatsApp.", on: false },
  { key: "mailchimp", name: "Mailchimp", desc: "Add new customers to your mailing list.", on: false },
  { key: "instagram", name: "Instagram", desc: "Import nail art posts into your Inspo gallery.", on: false },
];

const SECTIONS = [
  { key: "general", label: "Business profile", icon: Store },
  { key: "hours", label: "Opening hours", icon: Clock },
  { key: "booking", label: "Booking & deposits", icon: CalendarCheck },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "team", label: "Team & access", icon: ShieldCheck },
  { key: "integrations", label: "Integrations & data", icon: Plug },
];
const DRAFT_KEYS = ["general", "hours", "booking", "notifications"];
const CURRENCY_SYMBOL = { GBP: "£", USD: "$", EUR: "€", KES: "KSh " };

/* ---------------------------------------------------------------
   3. HELPERS
   --------------------------------------------------------------- */
const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const getPath = (o, p) => p.reduce((a, k) => (a == null ? undefined : a[k]), o);
const setPath = (o, [k, ...rest], v) => ({ ...o, [k]: rest.length ? setPath(o[k] ?? {}, rest, v) : v });
const coerce = (cur, raw) => (typeof cur === "boolean" ? /^(true|yes|1|on)$/i.test(String(raw)) : typeof cur === "number" ? Number(raw) : String(raw));
const emailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function validate(section, v) {
  const e = {};
  if (section === "general") {
    if (!v.name.trim()) e.name = "Your business needs a name.";
    if (v.email && !emailOk(v.email)) e.email = "Enter a valid email address.";
    if (v.phone && v.phone.replace(/\D/g, "").length < 7) e.phone = "Phone number looks too short.";
    if (v.website && !/^https?:\/\/.+\..+/.test(v.website)) e.website = "Start with http:// or https://";
  }
  if (section === "hours") {
    v.week.forEach((d, i) => { if (d.open && d.from >= d.to) e[`day${i}`] = "Closing time must be after opening time."; });
  }
  if (section === "booking") {
    if (v.maxAdvanceDays < 1 || v.maxAdvanceDays > 365) e.maxAdvanceDays = "Between 1 and 365 days.";
    if (v.minNoticeHours < 0 || v.minNoticeHours > 168) e.minNoticeHours = "Between 0 and 168 hours.";
    if (v.cancelWindowHours < 0 || v.cancelWindowHours > 168) e.cancelWindowHours = "Between 0 and 168 hours.";
    if (v.depositRequired) {
      if (!(v.depositAmount > 0)) e.depositAmount = "Enter an amount above 0.";
      if (v.depositType === "percent" && v.depositAmount > 100) e.depositAmount = "A percentage cannot exceed 100.";
    }
  }
  if (section === "notifications") {
    if (!v.template.trim()) e.template = "The message cannot be empty.";
    if (v.lowStockThreshold < 0) e.lowStockThreshold = "Cannot be negative.";
  }
  return e;
}

const downloadFile = (name, text, type = "application/json") => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
};

/* ---------------------------------------------------------------
   4. UI PIECES
   --------------------------------------------------------------- */
const Card = ({ title, desc, action, children }) => (
  <section className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>{desc && <p className="mt-0.5 text-sm text-ink-muted">{desc}</p>}</div>
      {action}
    </header>
    <div className="mt-2 divide-y divide-pink-100">{children}</div>
  </section>
);
const Row = ({ label, hint, error, children }) => (
  <div className="grid gap-2 py-4 sm:grid-cols-[1fr_minmax(0,340px)] sm:gap-8">
    <div><p className="text-sm font-medium text-ink">{label}</p>{hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}</div>
    <div className="min-w-0">{children}{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div>
  </div>
);
const cls = (err) => `w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 ${err ? "border-red-300 focus:ring-red-200" : "border-pink-200 focus:ring-pink-300"}`;
const Text = ({ value, onChange, error, ...p }) => <input {...p} value={value} onChange={(e) => onChange(e.target.value)} className={cls(error)} />;
const Num = ({ value, onChange, error, suffix, ...p }) => (
  <div className="flex items-center gap-2">
    <input type="number" {...p} value={value} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} className={`${cls(error)} max-w-[120px]`} />
    {suffix && <span className="text-sm text-ink-muted">{suffix}</span>}
  </div>
);
const Select = ({ value, onChange, options }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={cls(false)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);
const Toggle = ({ checked, onChange, label }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-plum" : "bg-pink-200"}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
  </button>
);
const ToggleRow = ({ label, hint, checked, onChange }) => (
  <Row label={label} hint={hint}><Toggle checked={checked} onChange={onChange} label={label} /></Row>
);
const Btn = ({ tone = "ghost", icon: Icon, children, ...p }) => {
  const tones = { primary: "bg-plum text-white shadow-sm shadow-pink-200 hover:bg-plum-dark", ghost: "border border-pink-200 bg-white text-ink hover:bg-pink-50", danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50" };
  return <button {...p} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]}`}>{Icon && <Icon size={15} />}{children}</button>;
};
const Pill = ({ children, tone = "pink" }) => {
  const t = { pink: "bg-pink-100 text-pink-700", green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", gray: "bg-gray-100 text-gray-600" };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${t[tone]}`}>{children}</span>;
};

function Confirm({ title, body, label, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
        <p className="mt-2 text-sm text-ink-muted">{body}</p>
        <div className="mt-5 flex justify-end gap-2"><Btn onClick={onCancel}>Cancel</Btn><button onClick={onConfirm} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">{label}</button></div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   5. SECTION FORMS (draft sections receive { v, up, errors })
   --------------------------------------------------------------- */
function GeneralForm({ v, up, errors }) {
  const f = (k) => ({ value: v[k], onChange: (x) => up((s) => ({ ...s, [k]: x })) });
  const fileRef = useRef(null);
  const onLogo = (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) return alert("Choose an image under 2 MB.");
    const r = new FileReader(); r.onload = () => up((s) => ({ ...s, logo: r.result })); r.readAsDataURL(file);
  };
  return (
    <>
      <Card title="Business profile" desc="Shown on your website, receipts and emails.">
        <Row label="Logo" hint="Square image, up to 2 MB.">
          <div className="flex items-center gap-3">
            {v.logo ? <img src={v.logo} alt="Logo preview" className="h-14 w-14 rounded-xl object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-xl bg-gradient-to-br from-plum to-pink-500 font-serif text-xl text-white">{(v.name || "?")[0]}</span>}
            <Btn icon={Upload} onClick={() => fileRef.current?.click()}>Upload</Btn>
            {v.logo && <Btn onClick={() => up((s) => ({ ...s, logo: "" }))}>Remove</Btn>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
          </div>
        </Row>
        <Row label="Business name" error={errors.name}><Text {...f("name")} error={errors.name} /></Row>
        <Row label="Tagline" hint="One short line under your name."><Text {...f("tagline")} placeholder="Nails, done beautifully" /></Row>
        <Row label="Contact email" error={errors.email}><Text {...f("email")} type="email" error={errors.email} placeholder="hello@yourspa.com" /></Row>
        <Row label="Phone" error={errors.phone}><Text {...f("phone")} type="tel" error={errors.phone} placeholder="+44 7700 900000" /></Row>
        <Row label="Website" error={errors.website}><Text {...f("website")} error={errors.website} placeholder="https://" /></Row>
      </Card>
      <Card title="Address">
        <Row label="Street address"><Text {...f("address")} /></Row>
        <Row label="City"><Text {...f("city")} /></Row>
        <Row label="Postcode"><Text {...f("postcode")} /></Row>
        <Row label="Country"><Text {...f("country")} /></Row>
      </Card>
      <Card title="Region">
        <Row label="Currency" hint="Used on receipts and emails."><Select {...f("currency")} options={[["GBP", "£ British pound"], ["USD", "$ US dollar"], ["EUR", "€ Euro"], ["KES", "KSh Kenyan shilling"]]} /></Row>
        <Row label="Time zone" hint="Booking times are shown in this zone."><Select {...f("timezone")} options={[["Europe/London", "London"], ["Europe/Paris", "Paris"], ["America/New_York", "New York"], ["Africa/Nairobi", "Nairobi"], ["Asia/Dubai", "Dubai"]]} /></Row>
      </Card>
      <Card title="Social links" desc="Handles only, without the @.">
        <Row label="Instagram"><Text {...f("instagram")} /></Row>
        <Row label="Facebook"><Text {...f("facebook")} /></Row>
        <Row label="TikTok"><Text {...f("tiktok")} /></Row>
      </Card>
    </>
  );
}

function HoursForm({ v, up, errors }) {
  const [c, setC] = useState({ from: "", to: "", reason: "" });
  const setDay = (i, patch) => up((s) => ({ ...s, week: s.week.map((d, k) => (k === i ? { ...d, ...patch } : d)) }));
  const openDays = v.week.filter((d) => d.open);
  const copyMonday = () => up((s) => ({ ...s, week: s.week.map((d) => (d.open ? { ...d, from: s.week[0].from, to: s.week[0].to } : d)) }));
  const addClosure = () => { up((s) => ({ ...s, closures: [...s.closures, { id: Date.now(), from: c.from, to: c.to || c.from, reason: c.reason.trim() }].sort((a, b) => a.from.localeCompare(b.from)) })); setC({ from: "", to: "", reason: "" }); };
  const bad = c.to && c.from && c.to < c.from;
  return (
    <>
      <Card title="Weekly hours" desc={openDays.length ? `Open ${openDays.length} day${openDays.length > 1 ? "s" : ""} a week. Customers can only book inside these times.` : "You are closed every day, so nobody can book."}
        action={<Btn onClick={copyMonday}>Copy Monday’s times to open days</Btn>}>
        {v.week.map((d, i) => (
          <div key={d.day} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="w-28 text-sm font-medium text-ink">{d.day}</span>
            <Toggle checked={d.open} onChange={(x) => setDay(i, { open: x })} label={`${d.day} open`} />
            {d.open ? (
              <div className="flex items-center gap-2 text-sm text-ink-muted">
                <input type="time" aria-label={`${d.day} opens`} value={d.from} onChange={(e) => setDay(i, { from: e.target.value })} className={`${cls(errors[`day${i}`])} w-[120px]`} /> to
                <input type="time" aria-label={`${d.day} closes`} value={d.to} onChange={(e) => setDay(i, { to: e.target.value })} className={`${cls(errors[`day${i}`])} w-[120px]`} />
              </div>
            ) : <span className="text-sm text-ink-muted">Closed</span>}
            {errors[`day${i}`] && <span className="w-full text-xs text-red-600 sm:w-auto">{errors[`day${i}`]}</span>}
          </div>
        ))}
      </Card>
      <Card title="Closures & holidays" desc="Dates when the salon is closed. These override the weekly hours.">
        {v.closures.length === 0 && <p className="py-4 text-sm text-ink-muted">No closures added.</p>}
        {v.closures.map((x) => (
          <div key={x.id} className="flex items-center gap-3 py-3 text-sm">
            <span className="font-medium text-ink">{x.from === x.to ? x.from : `${x.from} to ${x.to}`}</span>
            <span className="flex-1 text-ink-muted">{x.reason}</span>
            <button onClick={() => up((s) => ({ ...s, closures: s.closures.filter((k) => k.id !== x.id) }))} aria-label="Remove closure" className="rounded-lg p-1.5 text-ink-muted hover:bg-pink-50 hover:text-red-600"><Trash2 size={16} /></button>
          </div>
        ))}
        <div className="flex flex-wrap items-end gap-3 py-4">
          <label className="text-xs text-ink-muted">From<input type="date" value={c.from} onChange={(e) => setC({ ...c, from: e.target.value })} className={`${cls(false)} mt-1`} /></label>
          <label className="text-xs text-ink-muted">To (optional)<input type="date" value={c.to} min={c.from} onChange={(e) => setC({ ...c, to: e.target.value })} className={`${cls(bad)} mt-1`} /></label>
          <label className="min-w-[160px] flex-1 text-xs text-ink-muted">Reason<input value={c.reason} onChange={(e) => setC({ ...c, reason: e.target.value })} placeholder="e.g. Christmas break" className={`${cls(false)} mt-1`} /></label>
          <Btn icon={Plus} disabled={!c.from || !c.reason.trim() || bad} onClick={addClosure}>Add</Btn>
        </div>
      </Card>
    </>
  );
}

function BookingForm({ v, up, errors, currency }) {
  const f = (k) => ({ value: v[k], onChange: (x) => up((s) => ({ ...s, [k]: x })) });
  const sym = CURRENCY_SYMBOL[currency] || "";
  const depositText = !v.depositRequired ? "No deposit is taken." : `Customers pay ${v.depositType === "percent" ? `${v.depositAmount}%` : `${sym}${v.depositAmount}`} when they book${v.depositApplies === "new" ? " (new customers only)" : v.depositApplies === "over" ? ` (services over ${sym}${v.depositMinService})` : ""}.`;
  return (
    <>
      <Card title="Booking rules" desc="Control how and when customers can book online.">
        <Row label="Time slot interval"><Select value={v.slotMinutes} onChange={(x) => up((s) => ({ ...s, slotMinutes: Number(x) }))} options={[[10, "Every 10 minutes"], [15, "Every 15 minutes"], [30, "Every 30 minutes"], [60, "Every hour"]]} /></Row>
        <Row label="Buffer between appointments" hint="Cleaning and set-up time."><Select value={v.bufferMinutes} onChange={(x) => up((s) => ({ ...s, bufferMinutes: Number(x) }))} options={[[0, "None"], [5, "5 minutes"], [10, "10 minutes"], [15, "15 minutes"]]} /></Row>
        <Row label="Minimum notice" hint="How far ahead customers must book." error={errors.minNoticeHours}><Num {...f("minNoticeHours")} suffix="hours" min={0} max={168} error={errors.minNoticeHours} /></Row>
        <Row label="Book up to" hint="How far into the future they can book." error={errors.maxAdvanceDays}><Num {...f("maxAdvanceDays")} suffix="days ahead" min={1} max={365} error={errors.maxAdvanceDays} /></Row>
        <Row label="Free cancellation until" hint="Before this, cancelling is free." error={errors.cancelWindowHours}><Num {...f("cancelWindowHours")} suffix="hours before" min={0} max={168} error={errors.cancelWindowHours} /></Row>
        <ToggleRow label="Confirm bookings automatically" hint="Off means you approve each booking first." checked={v.autoConfirm} onChange={(x) => up((s) => ({ ...s, autoConfirm: x }))} />
        <ToggleRow label="Accept walk-ins" checked={v.allowWalkIns} onChange={(x) => up((s) => ({ ...s, allowWalkIns: x }))} />
        <ToggleRow label="Waitlist" hint="Let customers join a waitlist for full days." checked={v.waitlist} onChange={(x) => up((s) => ({ ...s, waitlist: x }))} />
      </Card>
      <Card title="Deposits" desc={depositText}>
        <ToggleRow label="Require a deposit" checked={v.depositRequired} onChange={(x) => up((s) => ({ ...s, depositRequired: x }))} />
        {v.depositRequired && (
          <>
            <Row label="Deposit type"><Select {...f("depositType")} options={[["fixed", "Fixed amount"], ["percent", "Percentage of the price"]]} /></Row>
            <Row label="Deposit amount" error={errors.depositAmount}><Num {...f("depositAmount")} suffix={v.depositType === "percent" ? "%" : currency} min={0} step="0.5" error={errors.depositAmount} /></Row>
            <Row label="Applies to"><Select {...f("depositApplies")} options={[["all", "All bookings"], ["new", "New customers only"], ["over", "Services over a set price"]]} /></Row>
            {v.depositApplies === "over" && <Row label="Minimum service price"><Num {...f("depositMinService")} suffix={currency} min={0} /></Row>}
          </>
        )}
        <Row label="No-show & cancellation policy" hint="Shown to customers at checkout."><textarea rows={3} value={v.noShowPolicy} onChange={(e) => up((s) => ({ ...s, noShowPolicy: e.target.value }))} className={cls(false)} /></Row>
      </Card>
    </>
  );
}

function NotificationsForm({ v, up, errors, salon }) {
  const taRef = useRef(null);
  const setCh = (group, event, ch, val) => up((s) => ({ ...s, [group]: { ...s[group], [event]: { ...s[group][event], [ch]: val } } }));
  const matrix = (group, events, channels) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead><tr className="text-xs text-ink-muted"><th className="py-2 text-left font-medium">Event</th>{channels.map(([, l]) => <th key={l} className="w-24 py-2 text-center font-medium">{l}</th>)}</tr></thead>
        <tbody className="divide-y divide-pink-100">
          {events.map(([k, l]) => (
            <tr key={k}><td className="py-3 text-ink">{l}</td>{channels.map(([ch, cl]) => <td key={ch} className="py-3 text-center"><div className="inline-block"><Toggle checked={!!v[group][k][ch]} onChange={(x) => setCh(group, k, ch, x)} label={`${l} by ${cl}`} /></div></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const insert = (token) => {
    const el = taRef.current; const a = el?.selectionStart ?? v.template.length, b = el?.selectionEnd ?? a;
    up((s) => ({ ...s, template: s.template.slice(0, a) + token + s.template.slice(b) }));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + token.length, a + token.length); });
  };
  const vars = { name: "Amelia", service: "Gel manicure", date: "Fri 25 Sept", time: "11:00", salon };
  const preview = v.template.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  return (
    <>
      <Card title="Messages to customers">{matrix("customer", [["confirmation", "Booking confirmation"], ["reminder", "Appointment reminder"], ["followup", "Thank-you & review request"]], [["email", "Email"], ["sms", "SMS"], ["whatsapp", "WhatsApp"]])}</Card>
      <Card title="Alerts to you">{matrix("admin", [["newBooking", "New booking"], ["cancellation", "Cancellation"], ["newOrder", "New shop order"], ["newReview", "New review to approve"], ["lowStock", "Low stock"]], [["email", "Email"], ["push", "Push"]])}</Card>
      <Card title="Timing">
        <Row label="Send reminder"><Select value={v.reminderHours} onChange={(x) => up((s) => ({ ...s, reminderHours: Number(x) }))} options={[[2, "2 hours before"], [6, "6 hours before"], [12, "12 hours before"], [24, "1 day before"], [48, "2 days before"]]} /></Row>
        <Row label="Ask for a review"><Select value={v.reviewDelayHours} onChange={(x) => up((s) => ({ ...s, reviewDelayHours: Number(x) }))} options={[[2, "2 hours after"], [24, "1 day after"], [48, "2 days after"], [72, "3 days after"]]} /></Row>
        <Row label="Low stock alert at" error={errors.lowStockThreshold}><Num value={v.lowStockThreshold} onChange={(x) => up((s) => ({ ...s, lowStockThreshold: x }))} suffix="units or fewer" min={0} error={errors.lowStockThreshold} /></Row>
      </Card>
      <Card title="Confirmation message" desc="Click a field to drop it into the message.">
        <div className="space-y-3 py-4">
          <div className="flex flex-wrap gap-2">{["name", "service", "date", "time", "salon"].map((k) => <button key={k} onClick={() => insert(`{${k}}`)} className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-medium text-plum hover:bg-pink-100">{`{${k}}`}</button>)}</div>
          <textarea ref={taRef} rows={3} value={v.template} onChange={(e) => up((s) => ({ ...s, template: e.target.value }))} className={cls(errors.template)} aria-label="Message template" />
          {errors.template && <p className="text-xs text-red-600">{errors.template}</p>}
          <div className="rounded-xl bg-blush p-3 text-sm text-ink"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-plum/70">Preview</p>{preview}</div>
        </div>
      </Card>
    </>
  );
}

function TeamPanel({ team, onInvite, onRole, onRemove, onResend }) {
  const [email, setEmail] = useState(""); const [role, setRole] = useState("staff");
  const valid = emailOk(email) && !team.some((u) => u.email.toLowerCase() === email.toLowerCase());
  const admins = team.filter((u) => u.role === "admin" && u.status === "active").length;
  const MATRIX = [["Dashboard, bookings, customers, reviews, shop orders", true, true], ["Services, inspo gallery, products", true, false], ["Payments, refunds and deposits", true, false], ["Reports", true, false], ["Staff & settings", true, false]];
  return (
    <>
      <Card title="Team members" desc="Admins can do everything. Staff can run the day-to-day but not change money or settings.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="text-xs text-ink-muted"><th className="py-2 font-medium">Person</th><th className="py-2 font-medium">Role</th><th className="py-2 font-medium">Status</th><th /></tr></thead>
            <tbody className="divide-y divide-pink-100">
              {team.map((u) => {
                const lastAdmin = u.role === "admin" && admins <= 1;
                return (
                  <tr key={u.id}>
                    <td className="py-3"><p className="font-medium text-ink">{u.name || "Invited user"}</p><p className="text-xs text-ink-muted">{u.email}</p></td>
                    <td className="py-3"><select aria-label={`Role for ${u.email}`} value={u.role} disabled={lastAdmin} title={lastAdmin ? "Keep at least one admin" : ""} onChange={(e) => onRole(u, e.target.value)} className={`${cls(false)} max-w-[120px] disabled:opacity-60`}><option value="admin">Admin</option><option value="staff">Staff</option></select></td>
                    <td className="py-3"><Pill tone={u.status === "active" ? "green" : "amber"}>{u.status === "active" ? "Active" : "Invited"}</Pill><span className="ml-2 text-xs text-ink-muted">{u.last}</span></td>
                    <td className="py-3 text-right">
                      {u.status === "invited" && <button onClick={() => onResend(u)} className="mr-3 text-xs font-medium text-plum hover:underline">Resend</button>}
                      <button onClick={() => onRemove(u)} disabled={lastAdmin} aria-label={`Remove ${u.email}`} className="rounded-lg p-1.5 text-ink-muted hover:bg-pink-50 hover:text-red-600 disabled:opacity-30"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-end gap-3 py-4">
          <label className="min-w-[200px] flex-1 text-xs text-ink-muted">Invite by email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={`${cls(false)} mt-1`} /></label>
          <label className="text-xs text-ink-muted">Role<select value={role} onChange={(e) => setRole(e.target.value)} className={`${cls(false)} mt-1`}><option value="staff">Staff</option><option value="admin">Admin</option></select></label>
          <Btn tone="primary" icon={Plus} disabled={!valid} onClick={() => { onInvite(email.trim(), role); setEmail(""); }}>Send invite</Btn>
        </div>
      </Card>
      <Card title="What each role can access">
        <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
          <thead><tr className="text-xs text-ink-muted"><th className="py-2 text-left font-medium">Area</th><th className="w-20 py-2 font-medium">Admin</th><th className="w-20 py-2 font-medium">Staff</th></tr></thead>
          <tbody className="divide-y divide-pink-100">{MATRIX.map(([l, a, s]) => <tr key={l}><td className="py-3 text-ink">{l}</td>{[a, s].map((x, i) => <td key={i} className="py-3 text-center">{x ? <Check size={16} className="mx-auto text-emerald-600" /> : <X size={16} className="mx-auto text-pink-300" />}</td>)}</tr>)}</tbody>
        </table></div>
      </Card>
    </>
  );
}

function IntegrationsPanel({ on, onToggle, onExport, onReset }) {
  return (
    <>
      <Card title="Integrations" desc="Connect the tools you already use.">
        {INTEGRATIONS.map((i) => (
          <div key={i.key} className="flex flex-wrap items-center gap-3 py-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-pink-100 text-pink-600"><Plug size={18} /></span>
            <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{i.name} {on[i.key] && <Pill tone="green">Connected</Pill>}</p><p className="text-xs text-ink-muted">{i.desc}</p></div>
            <Btn tone={on[i.key] ? "ghost" : "primary"} onClick={() => onToggle(i)}>{on[i.key] ? "Disconnect" : "Connect"}</Btn>
          </div>
        ))}
      </Card>
      <Card title="Your data">
        <Row label="Export settings" hint="Download everything on the settings pages as a JSON file."><Btn icon={Download} onClick={onExport}>Export JSON</Btn></Row>
        <Row label="Reset all settings" hint="Puts every settings page back to its defaults. Team and integrations are not affected."><Btn tone="danger" icon={RotateCcw} onClick={onReset}>Reset settings</Btn></Row>
      </Card>
    </>
  );
}

/* ---------------------------------------------------------------
   6. PAGE
   --------------------------------------------------------------- */
const Settings = ({ tab: tabProp, setTab = () => {}, importedRows }) => {
  const tab = SECTIONS.some((s) => s.key === tabProp) ? tabProp : "general";
  const [saved, setSaved] = useState(() => clone(DEFAULTS));
  const [draft, setDraft] = useState(() => clone(DEFAULTS));
  const [team, setTeam] = useState(SAMPLE_TEAM);
  const [integ, setInteg] = useState(() => Object.fromEntries(INTEGRATIONS.map((i) => [i.key, i.on])));
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState(null);
  const [importInfo, setImportInfo] = useState(null);
  const timer = useRef(null);

  const notify = (msg) => { clearTimeout(timer.current); setToast(msg); timer.current = setTimeout(() => setToast(null), 4000); };
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    api.load().then((data) => {
      if (!data) return;
      const merged = Object.fromEntries(DRAFT_KEYS.map((k) => [k, { ...DEFAULTS[k], ...(data[k] || {}) }]));
      setSaved(clone(merged)); setDraft(clone(merged));
      data.team && setTeam(data.team);
      data.integrations && setInteg(data.integrations);
    }).catch(() => {});
  }, []);

  // Import: rows of {key, value} or flat objects with dotted keys -> draft
  useEffect(() => {
    if (!importedRows?.length) return;
    const entries = importedRows.flatMap((r) => ("key" in r && "value" in r ? [[String(r.key), r.value]] : Object.entries(r)));
    let applied = 0, ignored = 0;
    setDraft((d) => {
      let next = d;
      for (const [key, raw] of entries) {
        const path = key.trim().split(".");
        const cur = getPath(next, path);
        if (!DRAFT_KEYS.includes(path[0]) || cur === undefined || typeof cur === "object") { ignored++; continue; }
        next = setPath(next, path, coerce(cur, raw)); applied++;
      }
      return next;
    });
    setImportInfo({ applied, ignored: entries.length - applied === 0 ? 0 : entries.length - applied });
  }, [importedRows]);

  const dirty = (k) => !same(saved[k], draft[k]);
  const anyDirty = DRAFT_KEYS.some(dirty);
  const errors = useMemo(() => (DRAFT_KEYS.includes(tab) ? validate(tab, draft[tab]) : {}), [tab, draft]);
  const hasErrors = Object.keys(errors).length > 0;

  const up = (section) => (fn) => setDraft((d) => ({ ...d, [section]: fn(d[section]) }));

  const save = async () => {
    if (!DRAFT_KEYS.includes(tab) || !dirty(tab) || hasErrors || saving) return;
    setSaving(true);
    try { await api.save(tab, draft[tab]); setSaved((s) => ({ ...s, [tab]: clone(draft[tab]) })); notify("Settings saved"); }
    catch { notify("Could not save. Your changes are still here."); }
    setSaving(false);
  };
  const discard = () => setDraft((d) => ({ ...d, [tab]: clone(saved[tab]) }));

  // Ctrl/Cmd+S and leave-page warning
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveRef.current(); } };
    const onLeave = (e) => { if (anyDirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("keydown", onKey); window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", onLeave); };
  }, [anyDirty]);

  /* team + integrations act immediately, with rollback on error */
  const mutate = async (setter, current, next, call, msg) => { setter(next); try { await call(); notify(msg); } catch { setter(current); notify("Something went wrong. Nothing was saved."); } };
  const invite = async (email, role) => {
    const user = { id: Date.now(), name: "", email, role, status: "invited", last: "Invite sent" };
    await mutate(setTeam, team, [...team, user], () => api.inviteUser(email, role), `Invite sent to ${email}`);
  };
  const changeRole = (u, role) => mutate(setTeam, team, team.map((x) => (x.id === u.id ? { ...x, role } : x)), () => api.updateUser(u.id, { role }), `${u.email} is now ${role}`);
  const removeUser = (u) => setConfirm({ title: "Remove this person?", body: `${u.email} will lose access straight away.`, label: "Remove", run: () => mutate(setTeam, team, team.filter((x) => x.id !== u.id), () => api.removeUser(u.id), "Team member removed") });
  const toggleInteg = (i) => mutate(setInteg, integ, { ...integ, [i.key]: !integ[i.key] }, () => api.toggleIntegration(i.key, !integ[i.key]), integ[i.key] ? `${i.name} disconnected` : `${i.name} connected`);
  const resetAll = () => setConfirm({ title: "Reset all settings?", body: "Business, hours, booking and notification settings go back to defaults.", label: "Reset", run: async () => { try { await api.resetAll(); setSaved(clone(DEFAULTS)); setDraft(clone(DEFAULTS)); notify("Settings reset to defaults"); } catch { notify("Could not reset."); } } });

  const meta = SECTIONS.find((s) => s.key === tab);
  const form = { v: draft[tab], up: up(tab), errors };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">Business details, opening hours, booking rules and who can do what.</p>
      </div>

      {importInfo && (
        <p className="flex flex-wrap items-center gap-3 rounded-xl bg-pink-50 px-3 py-2 text-xs text-plum">
          Imported {importInfo.applied} value{importInfo.applied === 1 ? "" : "s"} into the drafts{importInfo.ignored > 0 && ` (${importInfo.ignored} ignored: unknown key)`}. Review them, then save each section.
          <button onClick={() => setImportInfo(null)} className="font-semibold hover:underline">Dismiss</button>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto lg:sticky lg:top-24 lg:flex-col lg:self-start">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setTab(key)} aria-current={tab === key ? "page" : undefined}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-left text-sm transition ${tab === key ? "bg-gradient-to-r from-plum to-pink-500 font-medium text-white shadow-sm shadow-pink-300" : "text-ink hover:bg-pink-50"}`}>
              <Icon size={17} className="shrink-0" />{label}
              {DRAFT_KEYS.includes(key) && dirty(key) && <span title="Unsaved changes" className={`ml-auto h-2 w-2 rounded-full ${tab === key ? "bg-white" : "bg-pink-500"}`} />}
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-5">
          <h2 className="sr-only">{meta.label}</h2>
          {tab === "general" && <GeneralForm {...form} />}
          {tab === "hours" && <HoursForm {...form} />}
          {tab === "booking" && <BookingForm {...form} currency={draft.general.currency} />}
          {tab === "notifications" && <NotificationsForm {...form} salon={draft.general.name} />}
          {tab === "team" && <TeamPanel team={team} onInvite={invite} onRole={changeRole} onRemove={removeUser} onResend={(u) => notify(`Invite re-sent to ${u.email}`)} />}
          {tab === "integrations" && <IntegrationsPanel on={integ} onToggle={toggleInteg} onReset={resetAll} onExport={() => downloadFile("settings.json", JSON.stringify(Object.fromEntries(DRAFT_KEYS.map((k) => [k, draft[k]])), null, 2))} />}

          {DRAFT_KEYS.includes(tab) && dirty(tab) && (
            <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-pink-300 bg-white p-3 pl-5 shadow-lg shadow-pink-200/60">
              <span className="flex items-center gap-2 text-sm text-ink">
                {hasErrors ? <><AlertTriangle size={16} className="text-red-500" /> Fix the highlighted fields to save</> : <><span className="h-2 w-2 rounded-full bg-pink-500" /> You have unsaved changes</>}
              </span>
              <span className="ml-auto flex gap-2"><Btn onClick={discard}>Discard</Btn><Btn tone="primary" icon={Check} disabled={hasErrors || saving} onClick={save}>{saving ? "Saving…" : "Save changes"}</Btn></span>
            </div>
          )}
        </div>
      </div>

      {confirm && <Confirm {...confirm} onCancel={() => setConfirm(null)} onConfirm={() => { const run = confirm.run; setConfirm(null); run(); }} />}
      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

export default Settings;