/**
 * ReviewManager: moderate customer reviews (approve, reject, flag, reply, feature, delete, export).
 *
 * WHERE IT GOES
 *   src/admin/pages/ReviewManager.jsx
 *   AdminDashboard picks it up automatically for the "Reviews" item (no other change needed).
 *
 * PROPS (all supplied by AdminDashboard; every one is optional)
 *   tab           "pending" | "published" | "flagged" | "rejected" | "all"
 *   setTab(t)     switch tab (keeps the URL hash in sync: #reviews/flagged)
 *   role          "admin" | "staff"   (only admins can delete)
 *   importedRows  rows from the Dev strip's "Import data" (.json / .csv) replace the sample data.
 *                 Accepted columns (case/spacing ignored): id, customer|name, rating|stars,
 *                 review|text|comment, title, date, status, type, service|product|item,
 *                 verified, reply, photos, flag reason.
 *
 * CONNECT YOUR BACKEND
 *   Every change goes through the `api` object below. Replace each body with a fetch() call.
 *   The UI updates instantly and rolls back automatically if a call throws.
 *
 * STATUS FLOW
 *   pending   -> approve = published | reject = rejected | flag = flagged
 *   published -> unpublish = pending | flag = flagged
 *   flagged   -> approve (keep) = published | reject = rejected
 *   rejected  -> restore = pending
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { api as adminApi } from "../sections/adminApi.jsx";
import {
  Star, Search, Check, X, Flag, Trash2, Reply, Download, BadgeCheck, Pin, RotateCcw,
  EyeOff, ChevronLeft, ChevronRight, MessageSquare,
} from "lucide-react";

/* ---------------------------------------------------------------
   1. BACKEND HOOKS: swap these for real requests
   --------------------------------------------------------------- */
const api = {
  async update(id, patch) { return adminApi.patch(`/admin/reviews/${id}`, patch); },
  async remove(ids) { return adminApi.delete("/admin/reviews", { body: { ids } }); },
  async restore(reviews) { return adminApi.post("/admin/reviews/restore", { reviews }); },
};

/* ---------------------------------------------------------------
   2. DATA: sample reviews + import normaliser
   --------------------------------------------------------------- */
const PAGE_SIZE = 8;
const STATUSES = ["pending", "published", "flagged", "rejected"];
const STATUS_ALIAS = { approved: "published", live: "published", hidden: "rejected", declined: "rejected", reported: "flagged" };

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const mk = (id, customer, rating, status, type, item, days, text, extra = {}) => ({
  id, customer, rating, status, type, item, date: daysAgo(days), text, title: "",
  verified: true, featured: false, reply: null, flagReason: "", photos: 0, ...extra,
});

const SAMPLE = [
  mk("r1", "Customer one", 5, "pending", "service", "Gel manicure", 0, "Sample review text. Replace this with real submissions from your API.", { title: "Lovely finish" }),
  mk("r2", "Customer two", 4, "pending", "service", "Acrylic infill", 1, "Sample review text. Great result, though the appointment ran a little late.", { photos: 2 }),
  mk("r3", "Customer three", 2, "pending", "product", "Cuticle oil", 1, "Sample review text. Arrived later than expected and the cap was loose.", { verified: false }),
  mk("r4", "Customer four", 5, "pending", "service", "Builder gel extensions", 2, "Sample review text. Exactly the shape I asked for and they have lasted weeks."),
  mk("r5", "Customer five", 5, "published", "service", "Pedicure", 4, "Sample review text. Relaxing, clean and thorough.", { featured: true, reply: { text: "Thank you, we loved having you in!", date: daysAgo(3) } }),
  mk("r6", "Customer six", 4, "published", "product", "Top coat", 6, "Sample review text. Shiny and no chipping after ten days."),
  mk("r7", "Customer seven", 5, "published", "service", "Nail art", 7, "Sample review text. The design was even better than the inspo photo.", { photos: 3, reply: { text: "That design was so fun to do. See you soon!", date: daysAgo(6) } }),
  mk("r8", "Customer eight", 3, "published", "service", "Gel manicure", 9, "Sample review text. Good work, but a bit pricey for the length of appointment."),
  mk("r9", "Customer nine", 5, "published", "service", "Acrylic full set", 12, "Sample review text. Super careful with my sensitive nails."),
  mk("r10", "Customer ten", 1, "flagged", "service", "Gel manicure", 3, "Sample review text containing a complaint that mentions another customer.", { flagReason: "Mentions another person", verified: false }),
  mk("r11", "Customer eleven", 1, "flagged", "product", "Nail file set", 5, "Sample review text with a link to another website.", { flagReason: "Contains a link (possible spam)", verified: false }),
  mk("r12", "Customer twelve", 2, "rejected", "service", "Pedicure", 15, "Sample review text that was hidden from the public site.", { verified: false }),
  mk("r13", "Customer thirteen", 4, "published", "product", "Gel polish set", 18, "Sample review text. Lovely colours."),
  mk("r14", "Customer fourteen", 5, "published", "service", "Gel removal & manicure", 21, "Sample review text. In and out on time, and my nails feel healthy."),
];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (row, ...names) => {
  for (const n of names) {
    const k = Object.keys(row).find((key) => norm(key) === n);
    if (k !== undefined && row[k] !== "" && row[k] != null) return row[k];
  }
  return undefined;
};

function normalize(row, i) {
  const rawStatus = String(pick(row, "status", "state") ?? "pending").toLowerCase();
  const status = STATUSES.includes(rawStatus) ? rawStatus : STATUS_ALIAS[rawStatus] || "pending";
  const replyText = pick(row, "reply", "response", "ownerreply");
  return {
    id: String(pick(row, "id", "reviewid") ?? `imp-${i}`),
    customer: String(pick(row, "customer", "name", "customername", "author", "user") ?? "Anonymous"),
    rating: Math.min(5, Math.max(1, Math.round(Number(pick(row, "rating", "stars", "score")) || 5))),
    title: String(pick(row, "title", "headline") ?? ""),
    text: String(pick(row, "review", "text", "comment", "body", "message") ?? ""),
    date: pick(row, "date", "createdat", "created", "submitted") ?? new Date().toISOString(),
    type: String(pick(row, "type", "kind") ?? "service").toLowerCase() === "product" ? "product" : "service",
    item: String(pick(row, "service", "product", "item", "for") ?? ""),
    status,
    verified: ["true", "yes", "1"].includes(String(pick(row, "verified") ?? "").toLowerCase()),
    featured: false,
    reply: replyText ? { text: String(replyText), date: new Date().toISOString() } : null,
    flagReason: String(pick(row, "flagreason", "reason") ?? ""),
    photos: Number(pick(row, "photos")) || 0,
  };
}

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "published", label: "Published" },
  { key: "flagged", label: "Flagged" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];
const EMPTY_TEXT = {
  pending: "Nothing waiting for moderation. Nice work.",
  published: "No published reviews match these filters.",
  flagged: "No flagged reviews.",
  rejected: "No rejected reviews.",
  all: "No reviews match these filters.",
};
const QUICK_REPLIES = [
  "Thank you so much for your kind words! We can’t wait to see you again.",
  "We’re sorry to hear this. Please contact us so we can put it right.",
];

/* ---------------------------------------------------------------
   3. SMALL PIECES
   --------------------------------------------------------------- */
const fmtDate = (d) => {
  const x = new Date(d);
  return isNaN(x) ? String(d) : x.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
const initials = (name) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";

const Stars = ({ value, size = 14 }) => (
  <span className="inline-flex text-pink-500" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= value ? "fill-current" : "text-pink-200"} />)}
  </span>
);

const STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-700",
  published: "bg-emerald-50 text-emerald-700",
  flagged: "bg-red-50 text-red-600",
  rejected: "bg-gray-100 text-gray-600",
};

const Btn = ({ tone = "ghost", icon: Icon, children, ...p }) => {
  const tones = {
    good: "bg-emerald-600 text-white hover:bg-emerald-700",
    primary: "bg-plum text-white hover:bg-plum-dark",
    ghost: "border border-pink-200 bg-white text-ink hover:bg-pink-50",
    danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  };
  return (
    <button {...p} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${tones[tone]}`}>
      {Icon && <Icon size={14} />}{children}
    </button>
  );
};

function ReplyEditor({ initial, onSave, onCancel }) {
  const [text, setText] = useState(initial || "");
  return (
    <div className="mt-3 rounded-xl border border-pink-200 bg-pink-50/60 p-3">
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} rows={3} autoFocus
        placeholder="Write a public reply…"
        className="w-full resize-y rounded-lg border border-pink-200 bg-white p-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-pink-300" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {QUICK_REPLIES.map((q, i) => (
          <button key={i} onClick={() => setText(q)} className="rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink">
            {i === 0 ? "Thank you template" : "Apology template"}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-ink-muted">{text.length}/500</span>
        <Btn onClick={onCancel}>Cancel</Btn>
        <Btn tone="primary" disabled={!text.trim()} onClick={() => onSave(text.trim())}>Save reply</Btn>
      </div>
    </div>
  );
}

function ReviewCard({ r, selected, onSelect, onAction, canDelete, replying, setReplying, onSaveReply, onDeleteReply, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const long = r.text.length > 180;
  const body = long && !expanded ? r.text.slice(0, 180).trimEnd() + "…" : r.text;

  return (
    <li className={`rounded-2xl border bg-white p-4 shadow-sm shadow-pink-100/40 transition ${selected ? "border-pink-400 ring-2 ring-pink-200" : "border-pink-100"}`}>
      <div className="flex gap-3">
        <input type="checkbox" checked={selected} onChange={() => onSelect(r.id)} aria-label={`Select review by ${r.customer}`} className="mt-1.5 h-4 w-4 accent-[#A63F5D]" />
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink-200 to-pink-300 text-sm font-semibold text-plum-dark">{initials(r.customer)}</span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-ink">{r.customer}</span>
            {r.verified && <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><BadgeCheck size={14} /> Verified {r.type === "product" ? "purchase" : "visit"}</span>}
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[r.status]}`}>{r.status}</span>
            {r.featured && <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-medium text-pink-700"><Pin size={11} /> Featured</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <Stars value={r.rating} />
            <span>{fmtDate(r.date)}</span>
            {r.item && <span className="rounded-full bg-blush px-2 py-0.5 capitalize">{r.type}: {r.item}</span>}
          </div>

          {r.title && <p className="mt-2 text-sm font-semibold text-ink">{r.title}</p>}
          <p className="mt-1 text-sm leading-relaxed text-ink">
            {body}{" "}
            {long && <button onClick={() => setExpanded(!expanded)} className="text-xs font-medium text-plum hover:underline">{expanded ? "Show less" : "Read more"}</button>}
          </p>

          {r.photos > 0 && (
            <div className="mt-2 flex gap-2">
              {Array.from({ length: r.photos }).map((_, i) => <span key={i} className="h-14 w-14 rounded-lg bg-gradient-to-br from-pink-100 to-pink-200" title="Customer photo" />)}
            </div>
          )}

          {r.status === "flagged" && r.flagReason && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-xs text-red-700"><Flag size={12} /> {r.flagReason}</p>
          )}

          {r.reply && replying !== r.id && (
            <div className="mt-3 rounded-xl border-l-4 border-pink-400 bg-pink-50 px-3 py-2">
              <p className="text-xs font-semibold text-plum">Your reply · {fmtDate(r.reply.date)}</p>
              <p className="mt-0.5 text-sm text-ink">{r.reply.text}</p>
              <div className="mt-1 flex gap-3 text-xs">
                <button onClick={() => setReplying(r.id)} className="font-medium text-plum hover:underline">Edit</button>
                <button onClick={() => onDeleteReply(r.id)} className="font-medium text-red-600 hover:underline">Remove</button>
              </div>
            </div>
          )}
          {replying === r.id && <ReplyEditor initial={r.reply?.text} onCancel={() => setReplying(null)} onSave={(t) => onSaveReply(r.id, t)} />}

          <div className="mt-3 flex flex-wrap gap-2">
            {(r.status === "pending" || r.status === "flagged") && <Btn tone="good" icon={Check} onClick={() => onAction(r, "approve")}>{r.status === "flagged" ? "Keep & publish" : "Approve"}</Btn>}
            {(r.status === "pending" || r.status === "flagged") && <Btn icon={X} onClick={() => onAction(r, "reject")}>Reject</Btn>}
            {r.status === "published" && <Btn icon={EyeOff} onClick={() => onAction(r, "unpublish")}>Unpublish</Btn>}
            {r.status === "rejected" && <Btn icon={RotateCcw} onClick={() => onAction(r, "restore")}>Restore</Btn>}
            {(r.status === "pending" || r.status === "published") && <Btn icon={Flag} onClick={() => onAction(r, "flag")}>Flag</Btn>}
            {!r.reply && replying !== r.id && <Btn icon={Reply} onClick={() => setReplying(r.id)}>Reply</Btn>}
            {r.status === "published" && <Btn icon={Pin} onClick={() => onAction(r, "pin")}>{r.featured ? "Unfeature" : "Feature"}</Btn>}
            {canDelete && <Btn tone="danger" icon={Trash2} onClick={() => onDelete([r.id])}>Delete</Btn>}
          </div>
        </div>
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------
   4. MAIN COMPONENT
   --------------------------------------------------------------- */
const Review = ({ tab: tabProp, setTab = () => {}, role = "admin", importedRows }) => {
  const tab = TABS.some((t) => t.key === tabProp) ? tabProp : "pending";
  const canDelete = role === "admin";
  const seed = () => (importedRows?.length ? importedRows.map(normalize) : []);

  const [reviews, setReviews] = useState(seed);
  const [q, setQ] = useState("");
  const [rating, setRating] = useState("all");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [replying, setReplying] = useState(null);
  const [confirm, setConfirm] = useState(null); // ids waiting for delete confirmation
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    if (importedRows?.length) { setReviews(seed()); setSelected(new Set()); return; }
    adminApi.get("/admin/reviews")
      .then((d) => setReviews(Array.isArray(d.reviews) ? d.reviews : []))
      .catch(() => setReviews([]));
  }, [importedRows]); // eslint-disable-line
  useEffect(() => setPage(1), [tab, q, rating, type, sort]);
  useEffect(() => { setSelected(new Set()); setReplying(null); }, [tab]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setConfirm(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  /* ---- derived data ---- */
  const counts = useMemo(() => {
    const c = { all: reviews.length, pending: 0, published: 0, flagged: 0, rejected: 0 };
    reviews.forEach((r) => { c[r.status]++; });
    return c;
  }, [reviews]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = reviews.filter((r) =>
      (tab === "all" || r.status === tab) &&
      (rating === "all" || r.rating === Number(rating)) &&
      (type === "all" || r.type === type) &&
      (!term || `${r.customer} ${r.item} ${r.title} ${r.text}`.toLowerCase().includes(term)));
    const by = {
      newest: (a, b) => new Date(b.date) - new Date(a.date),
      oldest: (a, b) => new Date(a.date) - new Date(b.date),
      highest: (a, b) => b.rating - a.rating,
      lowest: (a, b) => a.rating - b.rating,
    };
    return out.sort(by[sort]);
  }, [reviews, tab, rating, type, sort, q]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const published = reviews.filter((r) => r.status === "published");
  const avg = published.length ? published.reduce((s, r) => s + r.rating, 0) / published.length : 0;
  const replyRate = published.length ? Math.round((100 * published.filter((r) => r.reply).length) / published.length) : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: published.filter((r) => r.rating === n).length }));

  /* ---- actions ---- */
  const notify = (msg, undo) => {
    clearTimeout(timer.current);
    setToast({ msg, undo });
    timer.current = setTimeout(() => setToast(null), 5000);
  };

  const update = async (ids, patch, msg) => {
    const prev = reviews;
    setReviews((rs) => rs.map((r) => (ids.includes(r.id) ? { ...r, ...patch } : r)));
    try { await Promise.all(ids.map((id) => api.update(id, patch))); notify(msg); }
    catch { setReviews(prev); notify("Something went wrong. The change was not saved."); }
  };

  const onAction = (r, kind) => {
    const map = {
      approve: [{ status: "published", flagReason: "" }, "Review published"],
      reject: [{ status: "rejected" }, "Review rejected and hidden"],
      unpublish: [{ status: "pending" }, "Review moved back to pending"],
      restore: [{ status: "pending", flagReason: "" }, "Review restored to pending"],
      flag: [{ status: "flagged", flagReason: "Flagged by admin" }, "Review flagged"],
      pin: [{ featured: !r.featured }, r.featured ? "Removed from featured" : "Featured on your site"],
    };
    update([r.id], ...map[kind]);
  };

  const saveReply = async (id, text) => { await update([id], { reply: { text, date: new Date().toISOString() } }, "Reply saved"); setReplying(null); };
  const deleteReply = (id) => update([id], { reply: null }, "Reply removed");

  const removeConfirmed = async () => {
    const ids = confirm; setConfirm(null);
    const prev = reviews;
    const removed = reviews.filter((r) => ids.includes(r.id));
    setReviews((rs) => rs.filter((r) => !ids.includes(r.id)));
    setSelected(new Set());
    try {
      await api.remove(ids);
      notify(`${removed.length} review${removed.length > 1 ? "s" : ""} deleted`, async () => {
        await api.restore(removed);
        setReviews((rs) => [...removed, ...rs]);
        setToast(null);
      });
    } catch { setReviews(prev); notify("Could not delete. Nothing was changed."); }
  };

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOnPage = visible.length > 0 && visible.every((r) => selected.has(r.id));
  const togglePage = () => setSelected((s) => { const n = new Set(s); visible.forEach((r) => (allOnPage ? n.delete(r.id) : n.add(r.id))); return n; });
  const ids = [...selected];

  const exportCsv = () => {
    const cols = ["id", "customer", "rating", "status", "type", "item", "date", "text", "reply"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = list.map((r) => cols.map((c) => esc(c === "reply" ? r.reply?.text : r[c])).join(","));
    const url = URL.createObjectURL(new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `reviews-${tab}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ---- render ---- */
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Reviews</h1>
          <p className="mt-1 text-sm text-ink-muted">Moderate, reply to and feature what customers say about your services and shop.</p>
        </div>
        <Btn icon={Download} onClick={exportCsv}>Export {list.length} to CSV</Btn>
      </div>

      {importedRows?.length > 0 && (
        <p className="rounded-xl bg-pink-50 px-3 py-2 text-xs text-plum">Showing {importedRows.length} imported rows. Changes stay in memory until you connect the <code>api</code> hooks.</p>
      )}

      {/* stats */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          ["Average rating", avg ? avg.toFixed(1) : "–", <Stars key="s" value={Math.round(avg)} size={13} />],
          ["Published reviews", published.length, null],
          ["Awaiting moderation", counts.pending, null],
          ["Reply rate", `${replyRate}%`, null],
        ].map(([label, value, extra]) => (
          <div key={label} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-sm shadow-pink-100/40">
            <p className="text-sm text-ink-muted">{label}</p>
            <div className="mt-2 flex items-center gap-2"><p className="font-serif text-3xl font-semibold text-ink">{value}</p>{extra}</div>
          </div>
        ))}
      </div>

      {/* tabs */}
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${tab === t.key ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label}
            <span className={`rounded-full px-2 py-0.5 text-xs ${tab === t.key ? "bg-pink-200 text-plum-dark" : "bg-pink-50 text-ink-muted"}`}>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          {/* toolbar */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-pink-100 bg-white p-3">
            <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
              <Search size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, service, text…" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
            </label>
            {[
              [rating, setRating, [["all", "All ratings"], ["5", "5 stars"], ["4", "4 stars"], ["3", "3 stars"], ["2", "2 stars"], ["1", "1 star"]], "Filter by rating"],
              [type, setType, [["all", "Services & shop"], ["service", "Services"], ["product", "Products"]], "Filter by type"],
              [sort, setSort, [["newest", "Newest"], ["oldest", "Oldest"], ["highest", "Highest rated"], ["lowest", "Lowest rated"]], "Sort"],
            ].map(([val, set, opts, label]) => (
              <select key={label} aria-label={label} value={val} onChange={(e) => set(e.target.value)} className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-pink-300">
                {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ))}
          </div>

          {/* bulk bar */}
          <div className="flex min-h-[40px] flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <input type="checkbox" checked={allOnPage} onChange={togglePage} className="h-4 w-4 accent-[#A63F5D]" /> Select page
            </label>
            {ids.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-full bg-pink-100 px-3 py-1.5">
                <span className="text-xs font-semibold text-plum-dark">{ids.length} selected</span>
                <Btn tone="good" icon={Check} onClick={() => update(ids, { status: "published", flagReason: "" }, `${ids.length} published`)}>Approve</Btn>
                <Btn icon={X} onClick={() => update(ids, { status: "rejected" }, `${ids.length} rejected`)}>Reject</Btn>
                {canDelete && <Btn tone="danger" icon={Trash2} onClick={() => setConfirm(ids)}>Delete</Btn>}
                <button onClick={() => setSelected(new Set())} className="text-xs text-ink-muted hover:text-ink">Clear</button>
              </div>
            )}
            <span className="ml-auto text-xs text-ink-muted">{list.length} review{list.length === 1 ? "" : "s"}</span>
          </div>

          {/* list */}
          {visible.length === 0 ? (
            <div className="grid place-items-center rounded-2xl border border-dashed border-pink-200 bg-white/60 py-16 text-center">
              <MessageSquare size={28} className="text-pink-300" />
              <p className="mt-3 text-sm text-ink-muted">{EMPTY_TEXT[tab]}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visible.map((r) => (
                <ReviewCard key={r.id} r={r} selected={selected.has(r.id)} onSelect={toggle} onAction={onAction}
                  canDelete={canDelete} replying={replying} setReplying={setReplying}
                  onSaveReply={saveReply} onDeleteReply={deleteReply} onDelete={setConfirm} />
              ))}
            </ul>
          )}

          {/* pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <button disabled={current === 1} onClick={() => setPage(current - 1)} className="rounded-full border border-pink-200 bg-white p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
              <span className="text-ink-muted">Page {current} of {pages}</span>
              <button disabled={current === pages} onClick={() => setPage(current + 1)} className="rounded-full border border-pink-200 bg-white p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
            </div>
          )}
        </div>

        {/* side rail */}
        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <section className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm shadow-pink-100/40">
            <h2 className="font-serif text-lg font-semibold text-ink">Rating breakdown</h2>
            <p className="text-xs text-ink-muted">Published reviews only</p>
            <ul className="mt-4 space-y-2">
              {dist.map(({ n, c }) => (
                <li key={n} className="flex items-center gap-2 text-xs">
                  <button onClick={() => setRating(rating === String(n) ? "all" : String(n))} className={`flex w-10 items-center gap-1 ${rating === String(n) ? "font-semibold text-plum" : "text-ink"}`}>{n}<Star size={11} className="fill-current text-pink-500" /></button>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-pink-100"><span className="block h-full rounded-full bg-gradient-to-r from-plum to-pink-400" style={{ width: `${published.length ? (100 * c) / published.length : 0}%` }} /></span>
                  <span className="w-5 text-right text-ink-muted">{c}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border border-pink-100 bg-pink-50/60 p-5 text-xs leading-relaxed text-ink-muted">
            <p className="font-semibold text-plum">Moderation tips</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4">
              <li>Reply to low ratings within a day; it shows on your site.</li>
              <li>Flag instead of rejecting when you are unsure, so a colleague can check.</li>
              <li>Feature a few five-star reviews to show on the homepage.</li>
            </ul>
          </section>
        </aside>
      </div>

      {/* delete confirmation */}
      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={() => setConfirm(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="del-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 id="del-title" className="font-serif text-xl font-semibold text-ink">Delete {confirm.length} review{confirm.length > 1 ? "s" : ""}?</h2>
            <p className="mt-2 text-sm text-ink-muted">This removes {confirm.length > 1 ? "them" : "it"} from your admin and your site. You can undo straight after.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Btn onClick={() => setConfirm(null)}>Cancel</Btn>
              <button onClick={removeConfirmed} className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-700">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* toast */}
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-lg">
          {toast.msg}
          {toast.undo && <button onClick={toast.undo} className="font-semibold text-pink-300 hover:text-pink-200">Undo</button>}
        </div>
      )}
    </div>
  );
}

export default Review;