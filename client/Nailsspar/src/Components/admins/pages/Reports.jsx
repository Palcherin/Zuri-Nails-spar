/**
 * Reports: revenue, bookings and customer insights with date ranges and period comparison.
 *
 * WHERE IT GOES
 *   src/admin/pages/Reports.jsx   (AdminDashboard plugs it into the "Reports" item automatically)
 *
 * PROPS (from AdminDashboard, all optional)
 *   tab           "revenue" | "bookings" | "customers"   (URL: #reports/bookings)
 *   setTab(t)     switch tab
 *   importedRows  Dev strip "Import data" (.json / .csv). Import ONCE on any report tab: the data
 *                 is kept for all three tabs until you press "Reset to sample" in the banner.
 *
 * ONE DATASET DRIVES EVERYTHING: a flat list of records (one per booking or shop order).
 *   date      2026-12-04  (or any date string; a time such as 2026-12-04 14:30 sets the hour)
 *   amount    35 | "£35.00"                 revenue (cancelled / no-show bookings earn nothing)
 *   kind      service | shop                (words like product/order/retail also mean shop)
 *   item      "Gel manicure" | "Top coat"   service or product name
 *   customer  "Jane Doe" | id | email       (blank = walk-in, left out of customer reports)
 *   staff     "Mia"                         bookings only
 *   status    completed | cancelled | no-show
 *   hour      0-23 (optional, if the date has no time)
 * Columns are matched by name ignoring case/spaces, so "Customer Name" works.
 *
 * CONNECT YOUR BACKEND: fill in fetchRecords() below. Return an array of rows shaped as above
 * (it goes through the same cleaner as imports). Until then, deterministic sample data is shown.
 */
import { useEffect, useMemo, useState } from "react";
import { Download, TrendingUp, TrendingDown, Minus, RotateCcw } from "lucide-react";
import { api as adminApi } from "../sections/adminApi.jsx";

const CURRENCY = "KES ";
const PLUM = "#A63F5D";
const PINK = "#F472B6";
const PINK_SOFT = "#F9A8D4";

/* ---------------------------------------------------------------
   1. DATA SOURCE
   --------------------------------------------------------------- */
// Replace with e.g.  const res = await fetch("/api/reports/records"); return res.json();
async function fetchRecords() { return adminApi.get("/admin/reports/records"); }

/* ---------------------------------------------------------------
   2. DAY MATH (days are whole numbers since 1970, so ranges are fast and timezone-safe)
   --------------------------------------------------------------- */
const dn = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
const toIso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TODAY = () => dn(localIso(new Date()));
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekday = (n) => (n + 3) % 7; // Mon = 0
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const dayLabel = (n) => new Date(n * 86400000).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/* ---------------------------------------------------------------
   3. SAMPLE DATA (seeded, so it is the same every time)
   --------------------------------------------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SERVICES = [["Gel manicure", 30, 5], ["Acrylic full set", 55, 3], ["Acrylic infill", 38, 4], ["Builder gel extensions", 45, 3], ["Pedicure", 35, 3], ["Nail art", 15, 2], ["Gel removal", 12, 1]];
const PRODUCTS = [["Cuticle oil", 12, 4], ["Top coat", 14, 3], ["Gel polish set", 28, 2], ["Nail file set", 9, 3], ["Hand cream", 16, 2]];
const STAFF = [["Mia", 4], ["Zara", 3], ["Leah", 2]];
const DAY_WEIGHT = [0.8, 0.9, 1, 1.1, 1.3, 1.5, 0.3];
const HOUR_WEIGHT = [2, 3, 4, 3, 2, 3, 4, 3, 2, 1];

const weighted = (rand, list) => {
  const total = list.reduce((s, x) => s + x[list === STAFF ? 1 : 2], 0);
  let r = rand() * total;
  for (const x of list) { r -= x[list === STAFF ? 1 : 2]; if (r <= 0) return x; }
  return list[0];
};

function buildSample() {
  const rand = mulberry32(42);
  const today = TODAY();
  const records = [];
  const pool = [];
  let nextId = 1;
  const customer = () => {
    if (!pool.length || rand() < 0.3) { const c = `Customer ${String(nextId++).padStart(3, "0")}`; pool.push(c); return c; }
    return pool[Math.floor(rand() * pool.length)];
  };
  const hourPick = () => {
    let r = rand() * HOUR_WEIGHT.reduce((a, b) => a + b, 0);
    for (let i = 0; i < HOURS.length; i++) { r -= HOUR_WEIGHT[i]; if (r <= 0) return HOURS[i]; }
    return 12;
  };
  const start = today - 760;
  for (let day = start; day <= today; day++) {
    const w = weekday(day);
    const growth = 1 + (day - start) / 900;
    const bookings = Math.round(9 * DAY_WEIGHT[w] * growth * (0.8 + rand() * 0.4));
    for (let i = 0; i < bookings; i++) {
      const [item, price] = weighted(rand, SERVICES);
      const roll = rand();
      records.push({
        day, hour: hourPick(), kind: "service", item, customer: customer(),
        staff: weighted(rand, STAFF)[0],
        status: roll < 0.07 ? "cancelled" : roll < 0.1 ? "no-show" : "completed",
        amount: Math.round(price * (0.95 + rand() * 0.15) + (rand() < 0.25 ? 8 : 0)),
      });
    }
    const orders = Math.round(2 * DAY_WEIGHT[w] * growth * (0.5 + rand()));
    for (let i = 0; i < orders; i++) {
      const [item, price] = weighted(rand, PRODUCTS);
      records.push({ day, hour: 8 + Math.floor(rand() * 14), kind: "shop", item, customer: customer(), staff: "", status: "completed", amount: price * (1 + Math.floor(rand() * 3)) });
    }
  }
  return records;
}
let sampleCache;
const getSample = () => (sampleCache ??= buildSample());

/* ---------------------------------------------------------------
   4. CLEAN IMPORTED / API ROWS -> records
   --------------------------------------------------------------- */
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (row, ...names) => {
  for (const n of names) {
    const k = Object.keys(row).find((key) => norm(key) === n);
    if (k !== undefined && row[k] !== "" && row[k] != null) return row[k];
  }
  return undefined;
};

function normalizeRows(rows) {
  const records = []; let skipped = 0;
  for (const row of rows) {
    const rawDate = pick(row, "date", "day", "datetime", "createdat", "created", "bookingdate");
    const d = rawDate ? new Date(rawDate) : null;
    if (!d || isNaN(d)) { skipped++; continue; }
    const hasTime = /\d{1,2}:\d{2}/.test(String(rawDate));
    const hourCol = Number(pick(row, "hour"));
    const status = String(pick(row, "status", "state") ?? "completed").toLowerCase();
    const kind = String(pick(row, "kind", "type", "category") ?? "service").toLowerCase();
    records.push({
      day: dn(localIso(d)),
      hour: hasTime ? d.getHours() : Number.isFinite(hourCol) && pick(row, "hour") !== undefined ? hourCol : 12,
      kind: /shop|product|order|retail|store/.test(kind) ? "shop" : "service",
      item: String(pick(row, "service", "product", "item", "description") ?? "Unnamed"),
      customer: String(pick(row, "customer", "client", "customername", "clientname", "email") ?? "Walk-in"),
      staff: String(pick(row, "staff", "technician", "tech", "employee") ?? ""),
      status: /cancel/.test(status) ? "cancelled" : /no.?show/.test(status) ? "no-show" : "completed",
      amount: Number(String(pick(row, "amount", "revenue", "total", "price", "value") ?? 0).replace(/[^0-9.\-]/g, "")) || 0,
    });
  }
  return { records, skipped };
}

/* ---------------------------------------------------------------
   5. NUMBERS
   --------------------------------------------------------------- */
const money = (v) => CURRENCY + Math.round(v).toLocaleString();
const money2 = (v) => CURRENCY + v.toFixed(2);
const pctText = (v) => `${Math.round(v * 100)}%`;
const axis = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : String(Math.round(v)));
const niceMax = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };

function summarise(recs) {
  const s = { svc: 0, shop: 0, bookings: 0, completed: 0, cancelled: 0, noShow: 0, orders: 0 };
  for (const r of recs) {
    if (r.kind === "shop") { if (r.status === "completed") { s.shop += r.amount; s.orders++; } }
    else {
      s.bookings++;
      if (r.status === "completed") { s.completed++; s.svc += r.amount; }
      else if (r.status === "cancelled") s.cancelled++;
      else s.noShow++;
    }
  }
  s.revenue = s.svc + s.shop;
  s.avg = s.completed ? s.svc / s.completed : 0;
  s.completion = s.bookings ? s.completed / s.bookings : 0;
  return s;
}

function bucketReduce(recs, range, step, init, fn) {
  const n = Math.ceil((range.to - range.from + 1) / step);
  const out = Array.from({ length: n }, init);
  for (const r of recs) {
    const i = Math.floor((r.day - range.from) / step);
    if (i >= 0 && i < n) fn(out[i], r, i);
  }
  return out;
}

function customerSummary(recs, range, ctx) {
  const map = new Map();
  for (const r of recs) {
    if (r.status !== "completed" || r.customer === "Walk-in") continue;
    const a = map.get(r.customer) || { name: r.customer, visits: 0, spend: 0, last: 0 };
    a.visits++; a.spend += r.amount; a.last = Math.max(a.last, r.day);
    map.set(r.customer, a);
  }
  let fresh = 0, repeat = 0;
  for (const c of map.keys()) {
    const f = ctx.first.get(c);
    if (f >= range.from && f <= range.to) fresh++;
    if ((ctx.visits.get(c) || 0) >= 2) repeat++;
  }
  const active = map.size;
  return { list: [...map.values()], active, fresh, returning: active - fresh, repeat: active ? repeat / active : 0 };
}

const topBy = (recs, kind, metric) => {
  const m = new Map();
  for (const r of recs) {
    if (r.kind !== kind) continue;
    if (metric === "revenue" && r.status !== "completed") continue;
    if (metric === "count" && r.status === "cancelled") continue;
    const a = m.get(r.item) || { label: r.item, count: 0, revenue: 0 };
    a.count++; if (r.status === "completed") a.revenue += r.amount;
    m.set(r.item, a);
  }
  return [...m.values()].sort((a, b) => b[metric] - a[metric]).slice(0, 6);
};

function downloadCsv(name, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

/* ---------------------------------------------------------------
   6. SMALL VISUAL PIECES
   --------------------------------------------------------------- */
const Panel = ({ title, sub, children, className = "" }) => (
  <section className={`rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40 ${className}`}>
    {title && (
      <header className="mb-4">
        <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
        {sub && <p className="text-xs text-ink-muted">{sub}</p>}
      </header>
    )}
    {children}
  </section>
);

function Kpi({ label, value, cur, prev, compare, fmt, lowerIsBetter }) {
  const d = compare && prev ? (cur - prev) / prev : null;
  const flat = d !== null && Math.abs(d) < 0.0005;
  const good = d === null ? null : lowerIsBetter ? d <= 0 : d >= 0;
  const tone = d === null || flat ? "bg-gray-100 text-gray-600" : good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600";
  const Icon = d === null || flat ? Minus : d > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="rounded-2xl border border-pink-100 bg-white p-4 shadow-sm shadow-pink-100/40">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-2 font-serif text-3xl font-semibold text-ink">{value}</p>
      {compare && (
        <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${tone}`}>
            <Icon size={12} />{d === null ? "n/a" : `${Math.abs(d * 100).toFixed(1)}%`}
          </span>
          vs {fmt(prev)}
        </p>
      )}
    </div>
  );
};

function StackedBars({ data, colors, names, fmt = money, showPrev }) {
  const [hover, setHover] = useState(null);
  const W = 720, H = 260, L = 46, R = 8, T = 10, B = 26;
  const iw = W - L - R, ih = H - T - B;
  const peak = Math.max(1, ...data.map((d) => Math.max(d.parts.reduce((a, b) => a + b, 0), showPrev ? d.prev : 0)));
  const maxV = niceMax(peak);
  const slot = iw / Math.max(1, data.length);
  const bw = Math.min(30, slot * 0.62);
  const y = (v) => T + ih - (v / maxV) * ih;
  const every = Math.ceil(data.length / 8);
  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-2 min-h-[20px] text-xs text-ink-muted">
        {h ? (<span><b className="text-ink">{h.label}</b> · {names.map((n, i) => `${n} ${fmt(h.parts[i])}`).join(" · ")}{showPrev && <> · Previous {fmt(h.prev)}</>}</span>) : "Hover or tap a bar for details"}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Chart of ${names.join(" and ")}`}>
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (maxV * i) / 4;
          return (<g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#F3D3D9" /><text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#8C6F7A">{axis(v)}</text></g>);
        })}
        {data.map((d, i) => {
          const x = L + i * slot + (slot - bw) / 2;
          let acc = 0;
          return (
            <g key={i}>
              {hover === i && <rect x={L + i * slot} y={T} width={slot} height={ih} fill="#FDF2F8" />}
              {d.parts.map((p, k) => {
                const y0 = y(acc + p), hgt = y(acc) - y0; acc += p;
                return hgt > 0 ? <rect key={k} x={x} y={y0} width={bw} height={hgt} fill={colors[k]} rx={k === d.parts.length - 1 ? 3 : 0} /> : null;
              })}
              {i % every === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#8C6F7A">{d.label}</text>}
              <rect x={L + i * slot} y={T} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)} />
            </g>
          );
        })}
        {showPrev && <polyline fill="none" stroke="#3A1F2B" strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="4 3" points={data.map((d, i) => `${L + i * slot + slot / 2},${y(d.prev)}`).join(" ")} />}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink">
        {names.map((n, i) => <li key={n} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors[i] }} />{n}</li>)}
        {showPrev && <li className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-ink/50" />Previous period</li>}
      </ul>
    </div>
  );
}

function Donut({ parts, center, sub }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let acc = 0;
  const stops = parts.map((p) => { const a = (acc / total) * 100; acc += p.value; return `${p.color} ${a}% ${(acc / total) * 100}%`; }).join(", ");
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="grid h-36 w-36 place-items-center rounded-full" style={{ background: `conic-gradient(${stops})` }}>
        <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center"><div><p className="font-serif text-xl font-semibold text-ink">{center}</p><p className="text-[11px] text-ink-muted">{sub}</p></div></div>
      </div>
      <ul className="w-full space-y-1.5 text-xs text-ink">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} /><span className="flex-1">{p.label}</span><span className="text-ink-muted">{p.display}</span></li>
        ))}
      </ul>
    </div>
  );
}

function BarList({ items, empty = "No data in this period" }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-ink">{i.label}</span><span className="shrink-0 text-ink-muted">{i.display}</span></div>
          <span className="block h-2 overflow-hidden rounded-full bg-pink-100"><span className="block h-full rounded-full bg-gradient-to-r from-plum to-pink-400" style={{ width: `${(100 * i.value) / max}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

function Heatmap({ grid }) {
  const max = Math.max(1, ...grid.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-1 text-center text-[11px]">
        <thead><tr><th />{HOURS.map((h) => <th key={h} className="font-medium text-ink-muted">{h}:00</th>)}</tr></thead>
        <tbody>
          {grid.map((row, w) => (
            <tr key={w}>
              <th className="pr-1 text-right font-medium text-ink-muted">{WEEKDAYS[w]}</th>
              {row.map((v, h) => (
                <td key={h} title={`${WEEKDAYS[w]} ${HOURS[h]}:00 · ${v} bookings`} className="h-8 rounded-md"
                  style={{ background: `rgba(166,63,93,${v ? 0.1 + 0.85 * (v / max) : 0.04})`, color: v / max > 0.55 ? "#fff" : "#3A1F2B" }}>{v || ""}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-ink-muted">Darker = busier. Counts exclude cancellations.</p>
    </div>
  );
}

const Table = ({ head, rows, empty = "No data in this period" }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[420px] text-left text-sm">
      <thead><tr className="bg-pink-50 text-xs text-ink-muted">{head.map((h) => <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-pink-100 text-ink">
        {rows.map((r, i) => <tr key={i} className="hover:bg-pink-50/60">{r.map((c, k) => <td key={k} className={`px-3 py-2.5 ${k === 0 ? "font-medium" : ""}`}>{c}</td>)}</tr>)}
        {!rows.length && <tr><td colSpan={head.length} className="px-3 py-6 text-center text-ink-muted">{empty}</td></tr>}
      </tbody>
    </table>
  </div>
);

/* ---------------------------------------------------------------
   7. THE THREE TABS
   --------------------------------------------------------------- */
function RevenueView({ d, compare }) {
  const { sum, psum } = d;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Total revenue" value={money(sum.revenue)} cur={sum.revenue} prev={psum.revenue} compare={compare} fmt={money} />
        <Kpi label="Services" value={money(sum.svc)} cur={sum.svc} prev={psum.svc} compare={compare} fmt={money} />
        <Kpi label="Shop" value={money(sum.shop)} cur={sum.shop} prev={psum.shop} compare={compare} fmt={money} />
        <Kpi label="Average booking value" value={money2(sum.avg)} cur={sum.avg} prev={psum.avg} compare={compare} fmt={money2} />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Revenue over time" sub={`Per ${d.step === 1 ? "day" : d.step === 7 ? "week" : "30 days"}, completed bookings and orders only`} className="xl:col-span-2">
          <StackedBars data={d.revChart} colors={[PLUM, PINK]} names={["Services", "Shop"]} showPrev={compare} />
        </Panel>
        <Panel title="Services vs shop">
          <Donut center={money(sum.revenue)} sub="Total"
            parts={[{ label: "Services", value: sum.svc, color: PLUM, display: `${money(sum.svc)} · ${sum.revenue ? pctText(sum.svc / sum.revenue) : "0%"}` }, { label: "Shop", value: sum.shop, color: PINK, display: `${money(sum.shop)} · ${sum.revenue ? pctText(sum.shop / sum.revenue) : "0%"}` }]} />
        </Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Top services by revenue"><BarList items={d.topSvcRev.map((x) => ({ label: x.label, value: x.revenue, display: `${money(x.revenue)} · ${x.count} bookings` }))} /></Panel>
        <Panel title="Top products by revenue"><BarList items={d.topProdRev.map((x) => ({ label: x.label, value: x.revenue, display: `${money(x.revenue)} · ${x.count} orders` }))} /></Panel>
      </div>
    </div>
  );
}

function BookingsView({ d, compare }) {
  const { sum, psum } = d;
  const total = sum.bookings || 1;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Bookings" value={sum.bookings.toLocaleString()} cur={sum.bookings} prev={psum.bookings} compare={compare} fmt={(v) => v.toLocaleString()} />
        <Kpi label="Completion rate" value={pctText(sum.completion)} cur={sum.completion} prev={psum.completion} compare={compare} fmt={pctText} />
        <Kpi label="Cancellations" value={sum.cancelled} cur={sum.cancelled} prev={psum.cancelled} compare={compare} fmt={(v) => v} lowerIsBetter />
        <Kpi label="No-shows" value={sum.noShow} cur={sum.noShow} prev={psum.noShow} compare={compare} fmt={(v) => v} lowerIsBetter />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Busiest times" sub="Bookings by weekday and hour" className="xl:col-span-2"><Heatmap grid={d.heat} /></Panel>
        <Panel title="Outcomes">
          <Donut center={sum.bookings.toLocaleString()} sub="Bookings"
            parts={[
              { label: "Completed", value: sum.completed, color: PLUM, display: `${sum.completed} · ${pctText(sum.completed / total)}` },
              { label: "Cancelled", value: sum.cancelled, color: PINK_SOFT, display: `${sum.cancelled} · ${pctText(sum.cancelled / total)}` },
              { label: "No-show", value: sum.noShow, color: "#FBCFE8", display: `${sum.noShow} · ${pctText(sum.noShow / total)}` },
            ]} />
        </Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Team performance" sub="Completed bookings in this period">
          <Table head={["Staff", "Bookings", "Revenue", "Avg value"]} rows={d.staff.map((s) => [s.name, s.bookings, money(s.revenue), money2(s.bookings ? s.revenue / s.bookings : 0)])} />
        </Panel>
        <Panel title="Most booked services"><BarList items={d.topSvcCount.map((x) => ({ label: x.label, value: x.count, display: `${x.count} bookings` }))} /></Panel>
      </div>
    </div>
  );
}

function CustomersView({ d, compare }) {
  const { cs, pcs } = d;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Active customers" value={cs.active.toLocaleString()} cur={cs.active} prev={pcs.active} compare={compare} fmt={(v) => v.toLocaleString()} />
        <Kpi label="New customers" value={cs.fresh.toLocaleString()} cur={cs.fresh} prev={pcs.fresh} compare={compare} fmt={(v) => v.toLocaleString()} />
        <Kpi label="Returning" value={cs.returning.toLocaleString()} cur={cs.returning} prev={pcs.returning} compare={compare} fmt={(v) => v.toLocaleString()} />
        <Kpi label="Repeat rate" value={pctText(cs.repeat)} cur={cs.repeat} prev={pcs.repeat} compare={compare} fmt={pctText} />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="New vs returning customers" sub="Distinct customers per interval" className="xl:col-span-2">
          <StackedBars data={d.custChart} colors={[PLUM, PINK_SOFT]} names={["New", "Returning"]} fmt={(v) => String(v)} showPrev={compare} />
        </Panel>
        <Panel title="Visit frequency" sub="Visits per customer in this period"><BarList items={d.freq.map((f) => ({ label: f.label, value: f.count, display: `${f.count} customers` }))} /></Panel>
      </div>
      <Panel title="Top customers" sub="By spend in this period (bookings and shop)">
        <Table head={["Customer", "Visits", "Spend", "Last visit"]} rows={d.topCust.map((c) => [c.name, c.visits, money(c.spend), dayLabel(c.last)])} />
      </Panel>
    </div>
  );
}

/* ---------------------------------------------------------------
   8. PAGE
   --------------------------------------------------------------- */
const TABS = [{ key: "revenue", label: "Revenue" }, { key: "bookings", label: "Bookings" }, { key: "customers", label: "Customers" }];
const PRESETS = [[7, "7 days"], [30, "30 days"], [90, "3 months"], [180, "6 months"], [365, "12 months"]];

const Reports = ({ tab: tabProp, setTab = () => {}, importedRows }) => {
  const tab = TABS.some((t) => t.key === tabProp) ? tabProp : "revenue";
  const [preset, setPreset] = useState(30);
  const [custom, setCustom] = useState({ from: toIso(TODAY() - 29), to: toIso(TODAY()) });
  const [compare, setCompare] = useState(true);
  const [apiRows, setApiRows] = useState(null);
  const [imported, setImported] = useState(null); // { records, skipped, count }

  // Data priority: imported file > API > sample
  useEffect(() => { fetchRecords().then((rows) => setApiRows(normalizeRows(Array.isArray(rows) ? rows : rows?.records || []).records)).catch(() => setApiRows([])); }, []);
  useEffect(() => {
    if (importedRows?.length) { const { records, skipped } = normalizeRows(importedRows); setImported({ records, skipped, count: importedRows.length }); }
  }, [importedRows]);

  const source = imported ? "imported" : apiRows ? "api" : "sample";
  const records = imported?.records || apiRows || getSample();

  const range = useMemo(() => {
    if (preset === "custom") {
      const a = dn(custom.from || toIso(TODAY())), b = dn(custom.to || toIso(TODAY()));
      return { from: Math.min(a, b), to: Math.max(a, b) };
    }
    return { from: TODAY() - (preset - 1), to: TODAY() };
  }, [preset, custom]);

  // everything below is derived from (records, range)
  const d = useMemo(() => {
    const days = range.to - range.from + 1;
    const prevRange = { from: range.from - days, to: range.from - 1 };
    const inR = (r, g) => r.day >= g.from && r.day <= g.to;
    const cur = records.filter((r) => inR(r, range));
    const prev = records.filter((r) => inR(r, prevRange));
    const step = days <= 31 ? 1 : days <= 120 ? 7 : 30;

    const first = new Map(), visits = new Map();
    for (const r of records) {
      if (r.status !== "completed" || r.customer === "Walk-in") continue;
      if (!first.has(r.customer) || r.day < first.get(r.customer)) first.set(r.customer, r.day);
      visits.set(r.customer, (visits.get(r.customer) || 0) + 1);
    }
    const ctx = { first, visits };

    const revInit = () => ({ svc: 0, shop: 0 });
    const revFn = (b, r) => { if (r.status !== "completed") return; r.kind === "shop" ? (b.shop += r.amount) : (b.svc += r.amount); };
    const rc = bucketReduce(cur, range, step, revInit, revFn);
    const rp = bucketReduce(prev, prevRange, step, revInit, revFn);
    const revChart = rc.map((b, i) => ({ label: dayLabel(range.from + i * step), parts: [b.svc, b.shop], prev: rp[i] ? rp[i].svc + rp[i].shop : 0 }));

    const custInit = () => ({ n: new Set(), r: new Set() });
    const custFn = (g) => (b, r, i) => {
      if (r.status !== "completed" || r.customer === "Walk-in") return;
      Math.floor((first.get(r.customer) - g.from) / step) === i ? b.n.add(r.customer) : b.r.add(r.customer);
    };
    const cc = bucketReduce(cur, range, step, custInit, custFn(range));
    const cp = bucketReduce(prev, prevRange, step, custInit, custFn(prevRange));
    const custChart = cc.map((b, i) => ({ label: dayLabel(range.from + i * step), parts: [b.n.size, b.r.size], prev: cp[i] ? cp[i].n.size + cp[i].r.size : 0 }));

    const heat = Array.from({ length: 7 }, () => Array(HOURS.length).fill(0));
    const staffMap = new Map();
    for (const r of cur) {
      if (r.kind !== "service") continue;
      const h = HOURS.indexOf(Math.min(18, Math.max(9, r.hour)));
      if (r.status !== "cancelled") heat[weekday(r.day)][h]++;
      if (r.status === "completed") {
        const s = staffMap.get(r.staff || "Unassigned") || { name: r.staff || "Unassigned", bookings: 0, revenue: 0 };
        s.bookings++; s.revenue += r.amount; staffMap.set(s.name, s);
      }
    }

    const cs = customerSummary(cur, range, ctx);
    const pcs = customerSummary(prev, prevRange, ctx);
    const buckets = { "1 visit": 0, "2 visits": 0, "3–4 visits": 0, "5+ visits": 0 };
    cs.list.forEach((c) => { buckets[c.visits === 1 ? "1 visit" : c.visits === 2 ? "2 visits" : c.visits <= 4 ? "3–4 visits" : "5+ visits"]++; });

    return {
      range, days, step, sum: summarise(cur), psum: summarise(prev), revChart, custChart, heat, cs, pcs,
      staff: [...staffMap.values()].sort((a, b) => b.revenue - a.revenue),
      topSvcRev: topBy(cur, "service", "revenue"), topProdRev: topBy(cur, "shop", "revenue"), topSvcCount: topBy(cur, "service", "count"),
      topCust: [...cs.list].sort((a, b) => b.spend - a.spend).slice(0, 8),
      freq: Object.entries(buckets).map(([label, count]) => ({ label, count })),
    };
  }, [records, range]);

  const exportCsv = () => {
    if (tab === "revenue") downloadCsv("revenue.csv", [["Interval start", "Services", "Shop", "Total", "Previous period total"], ...d.revChart.map((r, i) => [toIso(range.from + i * d.step), r.parts[0], r.parts[1], r.parts[0] + r.parts[1], r.prev])]);
    if (tab === "bookings") downloadCsv("team-performance.csv", [["Staff", "Completed bookings", "Revenue"], ...d.staff.map((s) => [s.name, s.bookings, s.revenue])]);
    if (tab === "customers") downloadCsv("top-customers.csv", [["Customer", "Visits", "Spend", "Last visit"], ...d.topCust.map((c) => [c.name, c.visits, c.spend, toIso(c.last)])]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Reports</h1>
          <p className="mt-1 text-sm text-ink-muted">Revenue, busiest times and customer behaviour for {dayLabel(range.from)} – {dayLabel(range.to)}.</p>
        </div>
        <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50"><Download size={15} /> Export {TABS.find((t) => t.key === tab).label.toLowerCase()} CSV</button>
      </div>

      {source === "imported" ? (
        <p className="flex flex-wrap items-center gap-3 rounded-xl bg-pink-50 px-3 py-2 text-xs text-plum">
          Using imported data: {imported.records.length.toLocaleString()} records{imported.skipped > 0 && ` (${imported.skipped} rows skipped: no valid date)`}. Applies to every report tab.
          <button onClick={() => setImported(null)} className="inline-flex items-center gap-1 font-semibold hover:underline"><RotateCcw size={12} /> Reset to sample</button>
        </p>
      ) : (
        <p className="rounded-xl bg-pink-50 px-3 py-2 text-xs text-ink-muted">{source === "api" ? "Live data from your API." : <>Showing <b>sample data</b>. Connect <code>fetchRecords()</code> or import a file with the Dev strip.</>}</p>
      )}

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${tab === t.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-pink-100 bg-white p-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Date range">
          {[...PRESETS, ["custom", "Custom"]].map(([v, l]) => (
            <button key={v} aria-pressed={preset === v} onClick={() => setPreset(v)}
              className={`rounded-full px-3.5 py-1.5 text-sm transition ${preset === v ? "bg-plum font-medium text-white shadow-sm shadow-pink-200" : "text-ink hover:bg-pink-50"}`}>{l}</button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <input type="date" aria-label="From" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="rounded-lg border border-pink-200 px-2 py-1.5 text-ink outline-none focus:ring-2 focus:ring-pink-300" />
            to
            <input type="date" aria-label="To" value={custom.to} min={custom.from} max={toIso(TODAY())} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="rounded-lg border border-pink-200 px-2 py-1.5 text-ink outline-none focus:ring-2 focus:ring-pink-300" />
          </div>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="h-4 w-4 accent-[#A63F5D]" /> Compare with previous {d.days} days
        </label>
      </div>

      {tab === "revenue" && <RevenueView d={d} compare={compare} />}
      {tab === "bookings" && <BookingsView d={d} compare={compare} />}
      {tab === "customers" && <CustomersView d={d} compare={compare} />}
    </div>
  );
}

export default Reports;