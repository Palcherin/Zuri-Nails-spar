import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";

export const STATUS_TONE = {
  Done: "green", Confirmed: "blue", Pending: "amber", Packed: "amber", Shipped: "blue", Delivered: "green",
};

export const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-2xl border border-line/60 bg-white p-5 shadow-sm ${className}`}>
    {(title || action) && (
      <header className="mb-4 flex items-center justify-between gap-3">
        {title && <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>}
        {action}
      </header>
    )}
    {children}
  </section>
);

export const Pill = ({ children, tone = "plum" }) => {
  const tones = {
    plum: "bg-plum-soft text-plum-dark",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-600",
    blue: "bg-sky-50 text-sky-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
};

export const Select = ({ children }) => (
  <button className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink hover:bg-rose/50">
    {children} <ChevronDown size={14} className="text-ink-muted" />
  </button>
);

/** Text link that navigates inside the app */
export const LinkAction = ({ to, children }) => (
  <Link to={to} className="text-sm font-medium text-plum hover:underline">{children}</Link>
);