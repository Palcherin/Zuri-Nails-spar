/**
 * Payment: transactions, booking deposits and payouts for the salon and the shop.
 *
 * WHERE IT GOES
 *   src/admin/pages/Payment.jsx   (AdminDashboard plugs it into the "Payments" item automatically)
 *
 * PROPS (from AdminDashboard, all optional)
 *   tab           "transactions" | "deposits" | "payouts"      (URL: #payments/deposits)
 *   setTab(t)     switch tab
 *   importedRows  Dev strip "Import data" (.json / .csv). It fills the dataset of the tab you are on,
 *                 so import transactions on Transactions, deposits on Deposits, payouts on Payouts.
 *                 The data stays until you press "Reset to sample" in the banner.
 *
 * IMPORT COLUMNS (case / spacing ignored)
 *   transactions  reference|id, date, customer, for|description, source (booking|shop|deposit),
 *                 method (card|cash|transfer|voucher), amount, status (paid|pending|failed), refunded
 *   deposits      id, booking, customer, service, appointment date, due date, amount,
 *                 status (requested|paid|refunded|forfeited)
 *   payouts       reference|id, date, gross, fees, refunds, status (paid|in transit|pending|failed)
 *
 * CONNECT YOUR BACKEND
 *   1. loadAll() near the top returns { transactions, deposits, payouts } (return null to keep sample data).
 *   2. Every change goes through the `api` object. Replace each body with a fetch() call.
 *      The screen updates instantly and rolls back by itself if a call throws.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Download, Search, X, Receipt, Undo2, Send, Copy, Check, ChevronLeft, ChevronRight,
  CreditCard, Banknote, Landmark, Ticket, Ban, AlertTriangle, RotateCcw,
} from "lucide-react";
import { api as adminApi } from "../sections/adminApi.jsx";

const CURRENCY = "KES ";
const FEE_RATE = 0.015; // card processing: 1.5% + 20p (change to match your provider)
const FEE_FIXED = 0.2;
const PAGE_SIZE = 10;

/* ---------------------------------------------------------------
   1. BACKEND HOOKS
   --------------------------------------------------------------- */
// GET your payments data. Return null to use the sample data below.
async function loadAll() { return adminApi.get("/admin/payments"); }

const api = {
  async recordPayment(payment) { return adminApi.post("/admin/payments", payment); },
  async markPaid(id, method) { return adminApi.patch(`/admin/payments/${id}`, { method }); },
  async refund(id, amount, reason, note) { return adminApi.post(`/admin/payments/${id}/refund`, { amount, reason, note }); },
  async sendReceipt(id) { return adminApi.post(`/admin/payments/${id}/receipt`); },
  async updateDeposit(id, patch) { return adminApi.patch(`/admin/payments/deposits/${id}`, patch); },
  async remindDeposit(id) { return adminApi.post(`/admin/payments/deposits/${id}/remind`); },
};

/* ---------------------------------------------------------------
   2. SAMPLE DATA (seeded, relative to today)
   --------------------------------------------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SERVICES = [["Gel manicure", 30], ["Acrylic full set", 55], ["Acrylic infill", 38], ["Builder gel extensions", 45], ["Pedicure", 35], ["Nail art", 15]];
const PRODUCTS = [["Cuticle oil", 12], ["Top coat", 14], ["Gel polish set", 28], ["Hand cream", 16]];
const choose = (rand, arr) => arr[Math.floor(rand() * arr.length)];
const cust = (n) => `Customer ${String(n).padStart(2, "0")}`;
const isoAgo = (days, hour = 10, min = 0) => { const d = new Date(Date.now() - days * 86400000); d.setHours(hour, min, 0, 0); return d.toISOString(); };
const plusMin = (iso, m) => new Date(new Date(iso).getTime() + m * 60000).toISOString();

function buildTransactions() {
  const rand = mulberry32(7);
  const out = [];
  for (let i = 0; i < 90; i++) {
    const ago = Math.floor(Math.pow(rand(), 1.3) * 60);
    const date = isoAgo(ago, 9 + Math.floor(rand() * 9), Math.floor(rand() * 60));
    const roll = rand();
    const source = roll < 0.68 ? "booking" : roll < 0.88 ? "shop" : "deposit";
    const [item, price] = choose(rand, source === "shop" ? PRODUCTS : SERVICES);
    const m = rand();
    const method = source === "shop" ? (m < 0.9 ? "card" : "transfer") : m < 0.65 ? "card" : m < 0.8 ? "cash" : m < 0.9 ? "transfer" : "voucher";
    const amount = source === "deposit" ? 10 : price * (source === "shop" ? 1 + Math.floor(rand() * 2) : 1);
    let status = "paid";
    if (ago < 1 && rand() < 0.3) status = "pending";
    else if (method === "card" && rand() < 0.04) status = "failed";
    const refunded = status === "paid" && rand() < 0.06 ? (rand() < 0.5 ? amount : Math.round(amount / 2)) : 0;
    const events = [{ at: date, text: "Payment created" }];
    if (status === "paid") events.push({ at: plusMin(date, 2), text: `Paid by ${method}` });
    if (status === "failed") events.push({ at: plusMin(date, 1), text: "Card declined" });
    if (refunded) events.push({ at: plusMin(date, 1440), text: `Refunded ${CURRENCY}${refunded.toFixed(2)}` });
    out.push({ date, customer: cust(1 + Math.floor(rand() * 30)), item: source === "deposit" ? `Deposit · ${item}` : item, source, method, amount, status, refunded, events });
  }
  return out.sort((a, b) => new Date(b.date) - new Date(a.date)).map((t, i) => ({ ...t, id: `PAY-${1090 - i}` }));
}

function buildDeposits() {
  const rand = mulberry32(11);
  // [status, appointment in N days, due in N days]
  const spec = [["paid", 6, 3], ["paid", 3, 0], ["paid", 1, -2], ["requested", 9, 6], ["requested", 4, 1], ["requested", 2, -1], ["requested", 1, -2], ["forfeited", -3, -6], ["forfeited", -8, -11], ["refunded", -5, -8], ["paid", -2, -5]];
  return spec.map(([status, appt, due], i) => ({
    id: `DEP-${201 + i}`, booking: `BK-${3301 + i}`, customer: cust(1 + Math.floor(rand() * 30)),
    service: choose(rand, SERVICES)[0], apptDate: isoAgo(-appt, 11), dueDate: isoAgo(-due, 18),
    amount: choose(rand, [10, 10, 15, 20]), status, remindedAt: null,
  }));
}

function buildPayouts(txns) {
  const weeks = [];
  for (let w = 0; w < 8; w++) {
    let gross = 0, fees = 0, refunds = 0, count = 0;
    for (const t of txns) {
      if (t.method !== "card" || t.status !== "paid") continue;
      if (Math.floor((Date.now() - new Date(t.date)) / 86400000 / 7) !== w) continue;
      gross += t.amount; fees += feeOf(t); refunds += t.refunded; count++;
    }
    const date = new Date(Date.now() - (w * 7 - 2) * 86400000).toISOString();
    weeks.push({
      id: `PO-${8830 - w}`, date, gross, fees, refunds, count, bank: "••4242",
      status: w === 0 ? "pending" : w === 1 ? "in_transit" : w === 5 ? "failed" : "paid",
      note: w === 5 ? "Bank rejected the transfer. It will be retried automatically." : "",
    });
  }
  return weeks;
}

/* ---------------------------------------------------------------
   3. HELPERS: money, dates, statuses, csv, import cleaners
   --------------------------------------------------------------- */
const money = (v) => `${v < 0 ? "-" : ""}${CURRENCY}${Math.abs(v).toFixed(2)}`;
const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? String(d) : x.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); };
const fmtDateTime = (d) => { const x = new Date(d); return isNaN(x) ? String(d) : x.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };

const feeOf = (t) => (t.method === "card" && t.status === "paid" ? +(t.amount * FEE_RATE + FEE_FIXED).toFixed(2) : 0);
const txnStatus = (t) => (t.status !== "paid" ? t.status : t.refunded >= t.amount ? "refunded" : t.refunded > 0 ? "partial" : "paid");
const depStatus = (d) => (d.status === "requested" && new Date(d.dueDate) < new Date() ? "overdue" : d.status);

const STATUS = {
  paid: ["Paid", "bg-emerald-50 text-emerald-700"],
  pending: ["Pending", "bg-amber-50 text-amber-700"],
  failed: ["Failed", "bg-red-50 text-red-600"],
  refunded: ["Refunded", "bg-pink-100 text-pink-700"],
  partial: ["Part refunded", "bg-sky-50 text-sky-700"],
  requested: ["Requested", "bg-amber-50 text-amber-700"],
  overdue: ["Overdue", "bg-red-50 text-red-600"],
  held: ["Held", "bg-emerald-50 text-emerald-700"],
  forfeited: ["Kept (no-show)", "bg-gray-100 text-gray-600"],
  in_transit: ["In transit", "bg-sky-50 text-sky-700"],
};
const METHODS = { card: ["Card", CreditCard], cash: ["Cash", Banknote], transfer: ["Bank transfer", Landmark], voucher: ["Voucher", Ticket] };
const SOURCES = { booking: "Booking", shop: "Shop order", deposit: "Deposit" };

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (row, ...names) => {
  for (const n of names) {
    const k = Object.keys(row).find((key) => norm(key) === n);
    if (k !== undefined && row[k] !== "" && row[k] != null) return row[k];
  }
  return undefined;
};
const num = (v) => Number(String(v ?? 0).replace(/[^0-9.\-]/g, "")) || 0;
const isoOrNow = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toISOString() : new Date().toISOString(); };

const cleanTxns = (rows) => rows.map((r, i) => {
  const status = String(pick(r, "status", "state") ?? "paid").toLowerCase();
  const method = String(pick(r, "method", "paymentmethod") ?? "card").toLowerCase();
  const source = String(pick(r, "source", "type", "kind") ?? "booking").toLowerCase();
  const date = isoOrNow(pick(r, "date", "createdat", "created"));
  return {
    id: String(pick(r, "reference", "id", "ref") ?? `IMP-${i + 1}`), date,
    customer: String(pick(r, "customer", "client", "customername") ?? "Walk-in"),
    item: String(pick(r, "for", "description", "service", "item") ?? ""),
    source: /shop|product|order/.test(source) ? "shop" : /dep/.test(source) ? "deposit" : "booking",
    method: /cash/.test(method) ? "cash" : /bank|transfer/.test(method) ? "transfer" : /voucher|gift/.test(method) ? "voucher" : "card",
    amount: num(pick(r, "amount", "total", "price")), refunded: num(pick(r, "refunded", "refund")),
    status: /pend/.test(status) ? "pending" : /fail|declin/.test(status) ? "failed" : "paid",
    events: [{ at: date, text: "Imported" }],
  };
});
const cleanDeposits = (rows) => rows.map((r, i) => {
  const s = String(pick(r, "status", "state") ?? "requested").toLowerCase();
  return {
    id: String(pick(r, "id", "reference") ?? `DEP-IMP-${i + 1}`), booking: String(pick(r, "booking", "bookingid") ?? ""),
    customer: String(pick(r, "customer", "client") ?? "Walk-in"), service: String(pick(r, "service", "for") ?? ""),
    apptDate: isoOrNow(pick(r, "appointmentdate", "appointment", "apptdate", "date")), dueDate: isoOrNow(pick(r, "duedate", "due")),
    amount: num(pick(r, "amount", "deposit")), remindedAt: null,
    status: /paid|held/.test(s) ? "paid" : /refund/.test(s) ? "refunded" : /forfeit|kept|no.?show/.test(s) ? "forfeited" : "requested",
  };
});
const cleanPayouts = (rows) => rows.map((r, i) => {
  const s = String(pick(r, "status", "state") ?? "paid").toLowerCase();
  return {
    id: String(pick(r, "reference", "id") ?? `PO-IMP-${i + 1}`), date: isoOrNow(pick(r, "date", "arrival", "paidon")),
    gross: num(pick(r, "gross", "amount")), fees: num(pick(r, "fees", "fee")), refunds: num(pick(r, "refunds", "refunded")),
    count: num(pick(r, "count", "transactions")), bank: String(pick(r, "bank", "account") ?? ""), note: "",
    status: /transit/.test(s) ? "in_transit" : /pend/.test(s) ? "pending" : /fail/.test(s) ? "failed" : "paid",
  };
});

function downloadCsv(name, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

/* ---------------------------------------------------------------
   4. UI PIECES
   --------------------------------------------------------------- */
const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>{children}</section>
);
const Pill = ({ k, label }) => {
  const [text, style] = STATUS[k] || [k, "bg-gray-100 text-gray-600"];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>{label || text}</span>;
};
const Btn = ({ tone = "ghost", icon: Icon, children, ...p }) => {
  const tones = {
    primary: "bg-plum text-white shadow-sm shadow-pink-200 hover:bg-plum-dark",
    good: "bg-emerald-600 text-white hover:bg-emerald-700",
    ghost: "border border-pink-200 bg-white text-ink hover:bg-pink-50",
    danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  };
  return <button {...p} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]}`}>{Icon && <Icon size={14} />}{children}</button>;
};
const Kpi = ({ label, value, sub, tone = "text-ink" }) => (
  <div className="rounded-2xl border border-pink-100 bg-white p-4 shadow-sm shadow-pink-100/40">
    <p className="text-sm text-ink-muted">{label}</p>
    <p className={`mt-2 font-serif text-3xl font-semibold ${tone}`}>{value}</p>
    {sub && <p className="mt-1 text-xs text-ink-muted">{sub}</p>}
  </div>
);
const Method = ({ m }) => { const [label, Icon] = METHODS[m] || [m, CreditCard]; return <span className="inline-flex items-center gap-1.5 text-ink"><Icon size={14} className="text-pink-500" />{label}</span>; };
const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-pink-300";
const selectCls = "rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-pink-300";

const Table = ({ head, children, empty, isEmpty }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[760px] text-left text-sm">
      <thead><tr className="bg-pink-50 text-xs text-ink-muted">{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-pink-100 text-ink">{children}</tbody>
    </table>
    {isEmpty && <p className="py-12 text-center text-sm text-ink-muted">{empty}</p>}
  </div>
);

function Modal({ title, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between"><h2 className="font-serif text-xl font-semibold text-ink">{title}</h2><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="space-y-4">{children}</div>
        <div className="mt-6 flex justify-end gap-2">{footer}</div>
      </div>
    </div>
  );
}
const Field = ({ label, children }) => <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-ink-muted">{label}</span>{children}</label>;

function Drawer({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-40 bg-ink/30" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between"><h2 className="font-serif text-xl font-semibold text-ink">{title}</h2><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </aside>
    </div>
  );
}
const Rows = ({ items }) => (
  <dl className="divide-y divide-pink-100 text-sm">
    {items.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}
  </dl>
);

/* ---------------------------------------------------------------
   5. TABS
   --------------------------------------------------------------- */
function TransactionsView({ txns, onOpen, exportRef }) {
  const [q, setQ] = useState(""), [status, setStatus] = useState("all"), [method, setMethod] = useState("all"),
    [source, setSource] = useState("all"), [range, setRange] = useState("all"), [sort, setSort] = useState("newest"), [page, setPage] = useState(1);
  useEffect(() => setPage(1), [q, status, method, source, range, sort]);

  const list = useMemo(() => {
    const cutoff = range === "all" ? 0 : Date.now() - (range === "today" ? 1 : Number(range)) * 86400000;
    const term = q.trim().toLowerCase();
    const out = txns.filter((t) =>
      new Date(t.date).getTime() >= cutoff && (status === "all" || txnStatus(t) === status) && (method === "all" || t.method === method) && (source === "all" || t.source === source) &&
      (!term || `${t.id} ${t.customer} ${t.item}`.toLowerCase().includes(term)));
    const by = { newest: (a, b) => new Date(b.date) - new Date(a.date), oldest: (a, b) => new Date(a.date) - new Date(b.date), highest: (a, b) => b.amount - a.amount, lowest: (a, b) => a.amount - b.amount };
    return out.sort(by[sort]);
  }, [txns, q, status, method, source, range, sort]);

  const paid = list.filter((t) => t.status === "paid");
  const collected = paid.reduce((s, t) => s + t.amount, 0);
  const refunded = list.reduce((s, t) => s + t.refunded, 0);
  const pending = list.filter((t) => t.status === "pending").reduce((s, t) => s + t.amount, 0);
  const fees = paid.reduce((s, t) => s + feeOf(t), 0);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE)), cur = Math.min(page, pages);

  useEffect(() => { exportRef.current = () => downloadCsv("transactions.csv", [["Reference", "Date", "Customer", "For", "Source", "Method", "Amount", "Refunded", "Fee", "Status"], ...list.map((t) => [t.id, t.date, t.customer, t.item, t.source, t.method, t.amount, t.refunded, feeOf(t), txnStatus(t)])]); });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Collected" value={money(collected)} sub={`${paid.length} paid payments in this view`} />
        <Kpi label="Refunded" value={money(refunded)} sub="Returned to customers" tone={refunded ? "text-pink-600" : "text-ink"} />
        <Kpi label="Pending" value={money(pending)} sub="Waiting to be paid" tone={pending ? "text-amber-600" : "text-ink"} />
        <Kpi label="Net after fees" value={money(collected - refunded - fees)} sub={`Card fees ${money(fees)}`} />
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
            <Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reference, customer, item…" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
          </label>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            {[["all", "All status"], ["paid", "Paid"], ["pending", "Pending"], ["failed", "Failed"], ["partial", "Part refunded"], ["refunded", "Refunded"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value)} className={selectCls}>
            <option value="all">All methods</option>{Object.entries(METHODS).map(([v, [l]]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)} className={selectCls}>
            <option value="all">All sources</option>{Object.entries(SOURCES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value)} className={selectCls}>
            {[["all", "All time"], ["today", "Today"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className={selectCls}>
            {[["newest", "Newest"], ["oldest", "Oldest"], ["highest", "Highest amount"], ["lowest", "Lowest amount"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <Table head={["Reference", "Date", "Customer", "For", "Method", "Amount", "Status"]} isEmpty={!list.length} empty="No payments match these filters.">
          {list.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE).map((t) => (
            <tr key={t.id} onClick={() => onOpen(t.id)} className="cursor-pointer hover:bg-pink-50/60">
              <td className="px-3 py-3 font-medium text-plum">{t.id}</td>
              <td className="px-3 py-3 text-ink-muted">{fmtDateTime(t.date)}</td>
              <td className="px-3 py-3">{t.customer}</td>
              <td className="px-3 py-3"><span className="block max-w-[200px] truncate">{t.item}</span><span className="text-xs text-ink-muted">{SOURCES[t.source]}</span></td>
              <td className="px-3 py-3"><Method m={t.method} /></td>
              <td className="px-3 py-3 font-medium">{money(t.amount)}{t.refunded > 0 && <span className="block text-xs font-normal text-pink-600">-{money(t.refunded)}</span>}</td>
              <td className="px-3 py-3"><Pill k={txnStatus(t)} /></td>
            </tr>
          ))}
        </Table>
        <div className="mt-4 flex items-center justify-between text-xs text-ink-muted">
          <span>{list.length} payment{list.length === 1 ? "" : "s"}</span>
          {pages > 1 && (
            <span className="flex items-center gap-3">
              <button disabled={cur === 1} onClick={() => setPage(cur - 1)} className="rounded-full border border-pink-200 p-1.5 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={14} /></button>
              Page {cur} of {pages}
              <button disabled={cur === pages} onClick={() => setPage(cur + 1)} className="rounded-full border border-pink-200 p-1.5 disabled:opacity-40" aria-label="Next page"><ChevronRight size={14} /></button>
            </span>
          )}
        </div>
      </Panel>
    </div>
  );
}

function DepositsView({ deposits, onAction, exportRef }) {
  const [q, setQ] = useState(""), [status, setStatus] = useState("all");
  const rows = deposits.map((d) => ({ ...d, s: depStatus(d) }));
  const list = rows.filter((d) => (status === "all" || d.s === status) && (!q.trim() || `${d.id} ${d.booking} ${d.customer} ${d.service}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => new Date(a.apptDate) - new Date(b.apptDate));
  const sum = (arr) => arr.reduce((s, d) => s + d.amount, 0);
  const outstanding = rows.filter((d) => d.s === "requested" || d.s === "overdue"), overdue = rows.filter((d) => d.s === "overdue");
  const held = rows.filter((d) => d.s === "paid"), kept = rows.filter((d) => d.s === "forfeited");

  useEffect(() => { exportRef.current = () => downloadCsv("deposits.csv", [["Deposit", "Booking", "Customer", "Service", "Appointment", "Due", "Amount", "Status"], ...list.map((d) => [d.id, d.booking, d.customer, d.service, d.apptDate, d.dueDate, d.amount, d.s])]); });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Outstanding" value={money(sum(outstanding))} sub={`${outstanding.length} deposit${outstanding.length === 1 ? "" : "s"} requested`} tone={outstanding.length ? "text-amber-600" : "text-ink"} />
        <Kpi label="Overdue" value={overdue.length} sub="Past their due date" tone={overdue.length ? "text-red-600" : "text-ink"} />
        <Kpi label="Held" value={money(sum(held))} sub={`${held.length} paid deposits`} />
        <Kpi label="Kept from no-shows" value={money(sum(kept))} sub={`${kept.length} bookings`} />
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
            <Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search booking, customer, service…" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
          </label>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            {[["all", "All status"], ["overdue", "Overdue"], ["requested", "Requested"], ["paid", "Held"], ["forfeited", "Kept (no-show)"], ["refunded", "Refunded"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <Table head={["Booking", "Customer", "Appointment", "Due", "Deposit", "Status", "Actions"]} isEmpty={!list.length} empty="No deposits match these filters.">
          {list.map((d) => (
            <tr key={d.id} className={d.s === "overdue" ? "bg-red-50/40" : ""}>
              <td className="px-3 py-3"><span className="font-medium text-plum">{d.booking}</span><span className="block text-xs text-ink-muted">{d.service}</span></td>
              <td className="px-3 py-3">{d.customer}</td>
              <td className="px-3 py-3 text-ink-muted">{fmtDate(d.apptDate)}</td>
              <td className="px-3 py-3 text-ink-muted">{fmtDate(d.dueDate)}{d.remindedAt && <span className="block text-xs">Reminded {fmtDate(d.remindedAt)}</span>}</td>
              <td className="px-3 py-3 font-medium">{money(d.amount)}</td>
              <td className="px-3 py-3"><Pill k={d.s === "paid" ? "held" : d.s} /></td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {(d.s === "requested" || d.s === "overdue") && <><Btn icon={Send} onClick={() => onAction(d, "remind")}>Remind</Btn><Btn tone="good" icon={Check} onClick={() => onAction(d, "paid")}>Mark paid</Btn></>}
                  {d.s === "paid" && <><Btn icon={Undo2} onClick={() => onAction(d, "refund")}>Refund</Btn>{new Date(d.apptDate) < new Date() && <Btn tone="danger" icon={Ban} onClick={() => onAction(d, "forfeit")}>Keep (no-show)</Btn>}</>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

function PayoutsView({ payouts, onOpen, exportRef }) {
  const net = (p) => p.gross - p.fees - p.refunds;
  const recent = payouts.filter((p) => p.status === "paid" && Date.now() - new Date(p.date) < 30 * 86400000);
  const next = payouts.find((p) => p.status === "pending" || p.status === "in_transit");
  const list = [...payouts].sort((a, b) => new Date(b.date) - new Date(a.date));
  useEffect(() => { exportRef.current = () => downloadCsv("payouts.csv", [["Reference", "Arrival", "Transactions", "Gross", "Fees", "Refunds", "Net", "Status"], ...list.map((p) => [p.id, p.date, p.count, p.gross, p.fees, p.refunds, net(p), p.status])]); });
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Next payout" value={next ? money(net(next)) : "–"} sub={next ? `Expected ${fmtDate(next.date)}` : "Nothing scheduled"} />
        <Kpi label="Paid out (30 days)" value={money(recent.reduce((s, p) => s + net(p), 0))} sub={`${recent.length} payouts`} />
        <Kpi label="Fees (30 days)" value={money(recent.reduce((s, p) => s + p.fees, 0))} sub="Card processing" />
        <Kpi label="Refunds deducted" value={money(recent.reduce((s, p) => s + p.refunds, 0))} sub="Last 30 days" />
      </div>
      <Panel>
        <Table head={["Reference", "Arrival date", "Payments", "Gross", "Fees", "Refunds", "Net", "Status"]} isEmpty={!list.length} empty="No payouts yet.">
          {list.map((p) => (
            <tr key={p.id} onClick={() => onOpen(p.id)} className="cursor-pointer hover:bg-pink-50/60">
              <td className="px-3 py-3 font-medium text-plum">{p.id}</td>
              <td className="px-3 py-3 text-ink-muted">{fmtDate(p.date)}</td>
              <td className="px-3 py-3">{p.count}</td>
              <td className="px-3 py-3">{money(p.gross)}</td>
              <td className="px-3 py-3 text-ink-muted">-{money(p.fees).replace("-", "")}</td>
              <td className="px-3 py-3 text-ink-muted">{p.refunds ? `-${money(p.refunds)}` : money(0)}</td>
              <td className="px-3 py-3 font-medium">{money(net(p))}</td>
              <td className="px-3 py-3"><Pill k={p.status} /></td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

/* ---------------------------------------------------------------
   6. PAGE
   --------------------------------------------------------------- */
const TABS = [["transactions", "Transactions"], ["deposits", "Deposits"], ["payouts", "Payouts"]];
const REFUND_REASONS = ["Customer request", "Service issue", "Duplicate payment", "Other"];

const Payment = ({ tab: tabProp, setTab = () => {}, importedRows }) => {
  const tab = TABS.some(([k]) => k === tabProp) ? tabProp : "transactions";
  const [txns, setTxns] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [imported, setImported] = useState({}); // { transactions: n, deposits: n, payouts: n }
  const [openTxn, setOpenTxn] = useState(null);
  const [openPayout, setOpenPayout] = useState(null);
  const [refunding, setRefunding] = useState(null); // { kind:"txn"|"deposit", id }
  const [recording, setRecording] = useState(false);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const exportRef = useRef(() => {});

  // API data replaces the sample on first load
  useEffect(() => {
    loadAll().then((data) => {
      if (!data) return;
      data.transactions && setTxns(data.transactions);
      data.deposits && setDeposits(data.deposits);
      data.payouts && setPayouts(data.payouts);
    }).catch(() => {});
  }, []);

  // Imported file fills the dataset of the tab it was imported on
  useEffect(() => {
    if (!importedRows?.length) return;
    if (tab === "transactions") setTxns(cleanTxns(importedRows));
    if (tab === "deposits") setDeposits(cleanDeposits(importedRows));
    if (tab === "payouts") setPayouts(cleanPayouts(importedRows));
    setImported((s) => ({ ...s, [tab]: importedRows.length }));
  }, [importedRows]); // eslint-disable-line

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (refunding) setRefunding(null); else if (recording) setRecording(false); else { setOpenTxn(null); setOpenPayout(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [refunding, recording]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const notify = (msg) => { clearTimeout(timer.current); setToast(msg); timer.current = setTimeout(() => setToast(null), 4500); };

  // optimistic update + rollback
  const mutate = async (setter, current, next, call, msg) => {
    setter(next);
    try { await call(); notify(msg); } catch { setter(current); notify("Something went wrong. Nothing was saved."); }
  };
  const patchTxn = (id, fn, call, msg) => mutate(setTxns, txns, txns.map((t) => (t.id === id ? fn(t) : t)), call, msg);
  const patchDep = (id, patch, call, msg) => mutate(setDeposits, deposits, deposits.map((d) => (d.id === id ? { ...d, ...patch } : d)), call, msg);

  const markPaid = (t) => patchTxn(t.id, (x) => ({ ...x, status: "paid", events: [...x.events, { at: new Date().toISOString(), text: `Marked as paid (${x.method})` }] }), () => api.markPaid(t.id, t.method), `${t.id} marked as paid`);
  const sendReceipt = async (t) => { try { await api.sendReceipt(t.id); notify(`Receipt sent to ${t.customer}`); } catch { notify("Could not send the receipt."); } };

  const doRefund = ({ amount, reason, note }) => {
    const { kind, id } = refunding; setRefunding(null);
    if (kind === "deposit") return patchDep(id, { status: "refunded" }, () => api.updateDeposit(id, { status: "refunded" }), "Deposit refunded");
    patchTxn(id, (t) => ({ ...t, refunded: t.refunded + amount, events: [...t.events, { at: new Date().toISOString(), text: `Refunded ${money(amount)} · ${reason}${note ? ` (${note})` : ""}` }] }), () => api.refund(id, amount, reason, note), `${money(amount)} refunded`);
  };

  const onDepositAction = (d, kind) => {
    if (kind === "remind") return patchDep(d.id, { remindedAt: new Date().toISOString() }, () => api.remindDeposit(d.id), `Reminder sent to ${d.customer}`);
    if (kind === "paid") return patchDep(d.id, { status: "paid" }, () => api.updateDeposit(d.id, { status: "paid" }), "Deposit marked as paid");
    if (kind === "forfeit") return patchDep(d.id, { status: "forfeited" }, () => api.updateDeposit(d.id, { status: "forfeited" }), "Deposit kept for the no-show");
    if (kind === "refund") setRefunding({ kind: "deposit", id: d.id });
  };

  const record = async (p) => {
    setRecording(false);
    const now = new Date().toISOString();
    const t = { ...p, id: `PAY-${Date.now().toString().slice(-6)}`, date: now, refunded: 0, events: [{ at: now, text: "Payment recorded manually" }, ...(p.status === "paid" ? [{ at: now, text: `Paid by ${p.method}` }] : [])] };
    await mutate(setTxns, txns, [t, ...txns], () => api.recordPayment(t), `${money(t.amount)} payment recorded`);
  };

  const txn = txns.find((t) => t.id === openTxn);
  const payout = payouts.find((p) => p.id === openPayout);
  const refundTarget = refunding?.kind === "txn" ? txns.find((t) => t.id === refunding.id) : refunding ? deposits.find((d) => d.id === refunding.id) : null;
  const overdueCount = deposits.filter((d) => depStatus(d) === "overdue").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Payments</h1>
          <p className="mt-1 text-sm text-ink-muted">Card, cash and transfer payments, booking deposits and bank payouts.</p>
        </div>
        <div className="flex gap-2">
          <Btn icon={Download} onClick={() => exportRef.current()}>Export CSV</Btn>
          <Btn tone="primary" icon={Plus} onClick={() => setRecording(true)}>Record payment</Btn>
        </div>
      </div>

      {imported[tab] > 0 && (
        <p className="flex flex-wrap items-center gap-3 rounded-xl bg-pink-50 px-3 py-2 text-xs text-plum">
          Using {imported[tab]} imported rows on this tab. Changes stay in memory until you connect the <code>api</code> hooks.
          <button onClick={() => { const fresh = { transactions: buildTransactions, deposits: buildDeposits, payouts: () => buildPayouts(txns) }[tab](); ({ transactions: setTxns, deposits: setDeposits, payouts: setPayouts })[tab](fresh); setImported((s) => ({ ...s, [tab]: 0 })); }} className="inline-flex items-center gap-1 font-semibold hover:underline"><RotateCcw size={12} /> Reset to sample</button>
        </p>
      )}

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${tab === k ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {l}{k === "deposits" && overdueCount > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600"><AlertTriangle size={11} />{overdueCount}</span>}
          </button>
        ))}
      </div>

      {tab === "transactions" && <TransactionsView txns={txns} onOpen={setOpenTxn} exportRef={exportRef} />}
      {tab === "deposits" && <DepositsView deposits={deposits} onAction={onDepositAction} exportRef={exportRef} />}
      {tab === "payouts" && <PayoutsView payouts={payouts} onOpen={setOpenPayout} exportRef={exportRef} />}

      {/* payment detail */}
      {txn && (
        <Drawer title={txn.id} onClose={() => setOpenTxn(null)}>
          <div className="mb-4 flex items-center justify-between"><p className="font-serif text-4xl font-semibold text-ink">{money(txn.amount)}</p><Pill k={txnStatus(txn)} /></div>
          <Rows items={[
            ["Customer", txn.customer], ["For", txn.item || "–"], ["Source", SOURCES[txn.source]], ["Method", <Method key="m" m={txn.method} />], ["Date", fmtDateTime(txn.date)],
            ["Card fee", feeOf(txn) ? money(feeOf(txn)) : "–"], ["Refunded", txn.refunded ? money(txn.refunded) : "–"],
            ["Net received", txn.status === "paid" ? money(txn.amount - txn.refunded - feeOf(txn)) : "–"],
          ]} />
          <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-plum/70">Timeline</h3>
          <ol className="space-y-3 border-l-2 border-pink-200 pl-4">
            {[...txn.events].sort((a, b) => new Date(a.at) - new Date(b.at)).map((e, i) => (
              <li key={i} className="relative text-sm"><span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-pink-400" /><p className="text-ink">{e.text}</p><p className="text-xs text-ink-muted">{fmtDateTime(e.at)}</p></li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2">
            {txn.status === "pending" && <Btn tone="good" icon={Check} onClick={() => markPaid(txn)}>Mark as paid</Btn>}
            {txn.status === "paid" && txn.refunded < txn.amount && <Btn icon={Undo2} onClick={() => setRefunding({ kind: "txn", id: txn.id })}>Refund</Btn>}
            {txn.status === "paid" && <Btn icon={Receipt} onClick={() => sendReceipt(txn)}>Send receipt</Btn>}
            <Btn icon={Copy} onClick={() => { navigator.clipboard?.writeText(txn.id); notify("Reference copied"); }}>Copy reference</Btn>
          </div>
        </Drawer>
      )}

      {/* payout detail */}
      {payout && (
        <Drawer title={payout.id} onClose={() => setOpenPayout(null)}>
          <div className="mb-4 flex items-center justify-between"><p className="font-serif text-4xl font-semibold text-ink">{money(payout.gross - payout.fees - payout.refunds)}</p><Pill k={payout.status} /></div>
          {payout.note && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{payout.note}</p>}
          <Rows items={[["Arrival date", fmtDate(payout.date)], ["Bank account", payout.bank || "–"], ["Payments included", payout.count], ["Gross", money(payout.gross)], ["Processing fees", `-${money(payout.fees)}`], ["Refunds deducted", `-${money(payout.refunds)}`], ["Net payout", money(payout.gross - payout.fees - payout.refunds)]]} />
          <div className="mt-6"><Btn icon={Download} onClick={() => downloadCsv(`${payout.id}-statement.csv`, [["Line", "Amount"], ["Gross", payout.gross], ["Fees", -payout.fees], ["Refunds", -payout.refunds], ["Net", payout.gross - payout.fees - payout.refunds]])}>Download statement</Btn></div>
        </Drawer>
      )}

      {refunding && refundTarget && <RefundModal target={refundTarget} isDeposit={refunding.kind === "deposit"} onClose={() => setRefunding(null)} onConfirm={doRefund} />}
      {recording && <RecordModal onClose={() => setRecording(false)} onSave={record} />}

      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------
   7. MODALS
   --------------------------------------------------------------- */
function RefundModal({ target, isDeposit, onClose, onConfirm }) {
  const max = isDeposit ? target.amount : +(target.amount - target.refunded).toFixed(2);
  const [amount, setAmount] = useState(String(max));
  const [reason, setReason] = useState(REFUND_REASONS[0]);
  const [note, setNote] = useState("");
  const value = Number(amount);
  const valid = value > 0 && value <= max;
  return (
    <Modal title={isDeposit ? "Refund deposit" : "Refund payment"} onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn tone="primary" disabled={!valid} onClick={() => onConfirm({ amount: value, reason, note })}>Refund {valid ? money(value) : ""}</Btn></>}>
      <p className="text-sm text-ink-muted">{target.customer} · {isDeposit ? target.booking : target.id}. Up to {money(max)} can be refunded.</p>
      {!isDeposit && target.method === "card" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">The card processing fee is not returned when you refund a card payment.</p>}
      <Field label="Amount">
        <input type="number" min="0" max={max} step="0.01" value={amount} disabled={isDeposit} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
        {!valid && <span className="mt-1 block text-xs text-red-600">Enter an amount between {money(0.01)} and {money(max)}.</span>}
      </Field>
      <Field label="Reason"><select value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputCls}`}>{REFUND_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
      <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder="Shown in the payment timeline" /></Field>
    </Modal>
  );
}

function RecordModal({ onClose, onSave }) {
  const [f, setF] = useState({ customer: "", item: "", source: "booking", method: "cash", amount: "", paid: true });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const valid = f.customer.trim() && Number(f.amount) > 0;
  return (
    <Modal title="Record a payment" onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn tone="primary" disabled={!valid} onClick={() => onSave({ customer: f.customer.trim(), item: f.item.trim(), source: f.source, method: f.method, amount: Number(f.amount), status: f.paid ? "paid" : "pending" })}>Save payment</Btn></>}>
      <Field label="Customer"><input value={f.customer} onChange={(e) => set("customer", e.target.value)} className={inputCls} placeholder="Name" autoFocus /></Field>
      <Field label="For"><input value={f.item} onChange={(e) => set("item", e.target.value)} className={inputCls} placeholder="e.g. Gel manicure" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Source"><select value={f.source} onChange={(e) => set("source", e.target.value)} className={inputCls}>{Object.entries(SOURCES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Method"><select value={f.method} onChange={(e) => set("method", e.target.value)} className={inputCls}>{Object.entries(METHODS).map(([v, [l]]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      </div>
      <Field label={`Amount (${CURRENCY})`}><input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} className={inputCls} placeholder="0.00" /></Field>
      <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={f.paid} onChange={(e) => set("paid", e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Already paid (untick to record as pending)</label>
    </Modal>
  );
}


export default Payment;