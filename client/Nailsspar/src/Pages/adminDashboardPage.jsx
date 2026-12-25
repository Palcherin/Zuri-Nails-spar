import { Plus, TrendingUp, TrendingDown, Pencil, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { Panel, Pill, Select, LinkAction, STATUS_TONE } from "../Components/ui/ui.jsx";

/* ---------- placeholder data: replace with your API ---------- */
const STATS = [
  { label: "Bookings today", value: "12", delta: 8.2, to: "admin/bookings" },
  { label: "Revenue this month", value: "£4,820", delta: 12.5, to: "admin/payments" },
  { label: "Shop orders", value: "38", delta: -3.1, to: "admin/orders" },
  { label: "New customers", value: "21", delta: 25.5, to: "admin/customers" },
];

const BOOKINGS = [
  { id: 1, time: "09:30", customer: "Customer name", service: "Gel manicure · 1h", staff: "Staff", status: "Done" },
  { id: 2, time: "11:00", customer: "Customer name", service: "Acrylic infill · 1h 15m", staff: "Staff", status: "Confirmed", highlight: true, note: "Allergy note shows here" },
  { id: 3, time: "13:00", customer: "Customer name", service: "Builder gel extensions · 2h", staff: "Staff", status: "Confirmed" },
  { id: 4, time: "15:30", customer: "Customer name", service: "Pedicure · 1h", staff: "Staff", status: "Pending" },
];

const ORDERS = [
  { id: "1042", customer: "Customer name", items: "2 items", total: "£34.00", status: "Packed" },
  { id: "1041", customer: "Customer name", items: "1 item", total: "£12.00", status: "Shipped" },
  { id: "1040", customer: "Customer name", items: "3 items", total: "£58.00", status: "Delivered" },
];

const LOW_STOCK = [
  { id: 1, name: "Product name", left: 2 },
  { id: 2, name: "Product name", left: 4 },
  { id: 3, name: "Product name", left: 5 },
];

const INSPO_COUNT = 8;

/* ---------- sections ---------- */
function StatCards() {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {STATS.map(({ label, value, delta, to }) => {
        const up = delta >= 0;
        return (
          // Whole card is a link to the matching module
          <Link key={label} to={to} className="rounded-2xl border border-line/60 bg-white p-4 shadow-sm transition-colors hover:border-plum/40">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-ink-muted">{label}</p>
              <Pill tone={up ? "green" : "red"}>
                <span className="inline-flex items-center gap-1">
                  {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {Math.abs(delta)}%
                </span>
              </Pill>
            </div>
            <p className="mt-3 font-serif text-3xl font-semibold text-ink">{value}</p>
          </Link>
        );
      })}
    </div>
  );
}

function RevenueChart() {
  const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const services = [55, 80, 60, 90, 70, 85];
  const shop = [20, 30, 25, 40, 35, 45];
  return (
    <Panel title="Revenue" action={<Select>Last 6 months</Select>} className="h-full">
      <div className="mb-3 flex gap-4 text-xs text-ink">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-plum" />Services</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-plum/35" />Shop</span>
      </div>
      <div className="flex h-52 items-end justify-between gap-3 border-b border-line/60 px-2">
        {months.map((m, i) => (
          <div key={m} className="flex flex-1 items-end justify-center gap-1">
            <div style={{ height: `${services[i]}%` }} className="w-3 rounded-t-full bg-plum" />
            <div style={{ height: `${shop[i]}%` }} className="w-3 rounded-t-full bg-plum/35" />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between px-2 text-xs text-ink-muted">
        {months.map((m) => <span key={m} className="flex-1 text-center">{m}</span>)}
      </div>
    </Panel>
  );
}

function TodaysBookings() {
  return (
    <Panel title="Today’s bookings" action={<LinkAction to="admin/bookings">Calendar</LinkAction>} className="h-full">
      <ul className="space-y-2">
        {BOOKINGS.map((b) => (
          <li
            key={b.id}
            className={`flex items-start gap-3 rounded-xl border px-3 py-3 ${
              b.highlight ? "border-plum/40 bg-plum-soft/50" : "border-line/60 bg-blush/60"
            }`}
          >
            <span className="w-11 pt-0.5 text-sm font-semibold text-ink">{b.time}</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                {b.customer} <Pill tone={STATUS_TONE[b.status]}>{b.status}</Pill>
              </p>
              <p className="truncate text-xs text-ink-muted">{b.service} · {b.staff}</p>
              {b.note && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-red-700">
                  <AlertTriangle size={12} /> {b.note}
                </p>
              )}
            </div>
            <Link to={`/bookings/${b.id}`} className="rounded-lg p-1.5 text-ink-muted hover:bg-white" aria-label="Edit booking">
              <Pencil size={14} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function OrdersTable() {
  return (
    <Panel title="Recent shop orders" action={<LinkAction to="admin/orders">View all</LinkAction>} className="h-full">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="bg-blush text-xs text-ink-muted">
              {["Order", "Customer", "Items", "Total", "Status"].map((h) => (
                <th key={h} className="px-3 py-2 font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/50 text-ink">
            {ORDERS.map((o) => (
              <tr key={o.id} className="hover:bg-blush/60">
                <td className="px-3 py-3 font-medium">
                  <Link to={`/orders/${o.id}`} className="text-plum hover:underline">#{o.id}</Link>
                </td>
                <td className="px-3 py-3">{o.customer}</td>
                <td className="px-3 py-3 text-ink-muted">{o.items}</td>
                <td className="px-3 py-3">{o.total}</td>
                <td className="px-3 py-3"><Pill tone={STATUS_TONE[o.status]}>{o.status}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function LowStock() {
  return (
    <Panel title="Low stock" action={<LinkAction to="admin/products">Products</LinkAction>} className="h-full">
      <ul className="divide-y divide-line/50">
        {LOW_STOCK.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <div className="h-10 w-10 rounded-lg bg-rose" />
            <Link to={`admin/products/${p.id}`} className="flex-1 text-sm text-ink hover:underline">{p.name}</Link>
            <Pill tone={p.left <= 2 ? "red" : "amber"}>{p.left} left</Pill>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function TopServices() {
  const legend = [["Gel", "bg-plum"], ["Acrylic", "bg-plum/60"], ["Pedicure", "bg-plum/25"]];
  return (
    <Panel title="Top services" action={<LinkAction to="admin/services">Services</LinkAction>} className="h-full">
      <div className="flex flex-col items-center gap-5">
        <div
          className="grid h-36 w-36 place-items-center rounded-full"
          style={{ background: "conic-gradient(#A63F5D 0 50%, rgba(166,63,93,.6) 50% 82%, rgba(166,63,93,.25) 82% 100%)" }}
        >
          <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center">
            <div>
              <p className="font-serif text-2xl font-semibold text-ink">145</p>
              <p className="text-xs text-ink-muted">Bookings</p>
            </div>
          </div>
        </div>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink">
          {legend.map(([l, c]) => (
            <li key={l} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${c}`} />{l}</li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

function InspoGallery() {
  return (
    <Panel
      title="Inspo gallery"
      action={
        <Link to="/inspo" className="inline-flex items-center gap-1 text-sm font-medium text-plum hover:underline">
          <Plus size={14} /> Add inspo
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {Array.from({ length: INSPO_COUNT }).map((_, i) => (
          <div key={i} className="aspect-square rounded-xl bg-gradient-to-br from-rose to-plum-soft" />
        ))}
      </div>
    </Panel>
  );
}

/* ---------- page ---------- */
export default function adminDashboardPage() {
  return (
    <>
      <div>
        <h1 className="font-serif text-3xl font-semibold">Good morning, Admin</h1>
        <p className="mt-1 text-sm text-ink-muted">12 bookings today · 3 shop orders to pack</p>
      </div>

      <StatCards />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><RevenueChart /></div>
        <TodaysBookings />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><OrdersTable /></div>
        <LowStock />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <TopServices />
        <div className="xl:col-span-2"><InspoGallery /></div>
      </div>
    </>
  );
}