/**
 * Inspo manager: choose which nail-art photos appear on the site, and describe, edit or remove them.
 *
 * PUT THIS FILE AT: src/admin/InspoManager.jsx (next to adminApi.js). If you keep it in
 * src/admin/pages/, change the adminApi import below to "../adminApi".
 * Picked up automatically by the "inspo" item in the admin menu.
 *
 * Props from the shell: { role, tab, setTab, importedRows }
 * It also works on its own: without a setTab prop it keeps its own tab state.
 *
 * CONNECTED TO THE DATABASE. Photos, descriptions, tags, order and publish state are all loaded from and
 * saved to /api/admin/inspo (see adminInspoRoutes.js). Photo files are uploaded to the server and the page
 * shows them from /uploads/inspo/. Services and artists are loaded from the server too, so they are the same
 * ones the booking form uses.
 *
 * TABS (keys match SECTIONS.inspo in AdminDashboard.jsx): all, published, drafts
 *
 * HOW IT WORKS
 *   Upload     drag photos onto the drop area or click Upload. New photos land in Drafts, so nothing
 *              reaches the site until you publish it. JPG, PNG, WebP or GIF, up to 5 MB each.
 *   Choose     publish or unpublish from the card, from the editor, or in bulk. Star a photo to feature it.
 *   Describe   title, description (shown under the photo), alt text (for screen readers), tags,
 *              the service it links to ("Book this look") and the artist who did it.
 *   Edit       click a card. "Save and next" walks through the current list so a batch of uploads can
 *              be described quickly. Replace image keeps the details.
 *   Delete     one at a time or in bulk, always with a confirmation. The photo file is deleted too.
 *   Order      Sort by newest, oldest or manual. In manual order every card gets left/right arrows,
 *              and the order is saved. Featured photos come first in the other sorts.
 *   Bulk       tick cards to publish, move to drafts, feature, add a tag or delete together.
 *
 * DEV IMPORT (Dev strip in the shell)
 *   CSV or JSON with: Title, Description, Image (a web link), Tags ("French; Short"), Status, Service, Featured.
 *   Rows are ADDED to the gallery (nothing is replaced). A missing status means Draft.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Upload, Search, X, Star, Trash2, ChevronLeft, ChevronRight, ImagePlus, Tag, Check, Eye, EyeOff, RefreshCw } from "lucide-react";
import { api, API_URL } from "../sections/adminApi.jsx";

/* =====================================================================
   1. CONSTANTS + HELPERS
   ===================================================================== */
const TABS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "drafts", label: "Drafts" },
];
const SUGGESTED_TAGS = ["French", "Chrome", "Floral", "Glitter", "Minimal", "Ombre", "Bridal", "Almond", "Square", "Short", "Long", "Pastel", "Dark", "Seasonal"];
const MAX_BYTES = 5 * 1024 * 1024;
const DESC_MAX = 200;
const BATCH = 10; // photos sent to the server per request

// Saved photo links look like /uploads/inspo/abc.jpg and are served by the API's own address.
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;
const imgSrc = (p) => (p && p.startsWith("/uploads/") ? API_ORIGIN + p : p);

// Soft colours for a photo that has no picture (for example one added by import without a link).
const PALETTE = [["#fde3e8", "#f7cdd6"], ["#fff5f8", "#f6d9e0"], ["#e3d4f5", "#b9a2e0"], ["#fbeff0", "#e9dcc9"], ["#cfe8d5", "#fde3e8"]];
const swatchFor = (id) => PALETTE[Number(id) % PALETTE.length];

const inputCls = "w-full rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-pink-300";
const ghostBtn = "rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-50";
const solidBtn = "inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white shadow-sm shadow-pink-200 hover:bg-plum-dark disabled:cursor-not-allowed disabled:opacity-50";
const overlayBtn = "grid h-8 w-8 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white disabled:opacity-40";

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)));
  return k === undefined ? "" : String(row[k] ?? "").trim();
};
const checkFile = (f) => (!f.type.startsWith("image/") ? "not an image" : f.size > MAX_BYTES ? "over 5 MB" : "");

function inspoFromRow(r, services) {
  const label = pick(r, "service", "treatment");
  const s = services.find((x) => label && (norm(label).includes(norm(x.name)) || x.id === norm(label)));
  return {
    title: pick(r, "title", "name") || "Untitled",
    description: pick(r, "description", "desc", "caption"),
    image: pick(r, "image", "url", "src", "photo"),
    tags: pick(r, "tags", "tag").split(/[;,|]/).map((t) => t.trim()).filter(Boolean),
    serviceId: s?.id || "",
    status: /^publish/i.test(pick(r, "status")) ? "Published" : "Draft",
    featured: /^(yes|true|1)$/i.test(pick(r, "featured")),
  };
}

/* =====================================================================
   2. SMALL UI PIECES
   ===================================================================== */
const TONES = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", pink: "bg-pink-100 text-pink-700" };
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
function Modal({ title, onClose, children, side = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className={`fixed inset-0 z-50 flex bg-ink/40 ${side ? "justify-end" : "items-center justify-center p-4"}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={side ? "flex h-full w-full max-w-lg flex-col bg-white shadow-xl" : "max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"}>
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

/** Real photo when there is one, otherwise a soft gradient placeholder. */
function Photo({ i, className = "" }) {
  const [a, b] = swatchFor(i.id);
  return i.image
    ? <img src={imgSrc(i.image)} alt={i.alt || i.title} loading="lazy" className={`${className} object-cover`} />
    : <div role="img" aria-label={i.alt || i.title} className={`${className} grid place-items-center text-4xl`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>💅</div>;
}

function TagInput({ tags, onChange }) {
  const [v, setV] = useState("");
  const add = (raw) => {
    const t = raw.trim().replace(/^#/, "");
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...tags, t]);
    setV("");
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-pink-200 bg-white p-2 focus-within:ring-2 focus-within:ring-pink-300">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-medium text-pink-700">{t}
            <button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X size={11} /></button>
          </span>
        ))}
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={tags.length ? "" : "Type a tag, press Enter"} aria-label="Add tag"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(v); } if (e.key === "Backspace" && !v && tags.length) onChange(tags.slice(0, -1)); }}
          onBlur={() => v && add(v)} className="min-w-[100px] flex-1 bg-transparent px-1 py-0.5 text-sm text-ink outline-none" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SUGGESTED_TAGS.filter((s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase())).slice(0, 8).map((s) => (
          <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-pink-200 px-2 py-0.5 text-xs text-ink-muted hover:bg-pink-50 hover:text-ink">+ {s}</button>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
   3. EDITOR DRAWER
   onSave and onSaveNext return an error message when the server refuses the change, or nothing when it worked.
   ===================================================================== */
function InspoDrawer({ initial, services, artists, hasNext, onSave, onSaveNext, onReplaceImage, onDelete, onClose }) {
  const [d, setD] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const set = (p) => { setD((x) => ({ ...x, ...p })); setErr(""); };

  const replace = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const bad = checkFile(f);
    if (bad) return setErr(`${f.name}: ${bad}.`);
    setBusy(true);
    try {
      const updated = await onReplaceImage(initial.id, f);
      set({ image: updated.image });
    } catch (er) {
      setErr(er.message);
    }
    setBusy(false);
  };
  const submit = async (fn) => {
    if (!d.title.trim()) return setErr("Add a title.");
    setBusy(true);
    const message = await fn({ ...d, title: d.title.trim(), description: d.description.trim(), alt: d.alt.trim() });
    if (message) { setErr(message); setBusy(false); }
  };

  return (
    <Modal title={d.title || "Edit inspo"} onClose={onClose} side>
      <header className="flex items-center justify-between gap-3 border-b border-pink-100 p-4">
        <div className="flex items-center gap-2"><h2 className="font-serif text-xl font-semibold text-ink">Edit inspo</h2><Pill tone={d.status === "Published" ? "green" : "amber"}>{d.status}</Pill></div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-muted hover:bg-pink-50"><X size={18} /></button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="relative overflow-hidden rounded-2xl bg-pink-50">
          <Photo i={d} className="mx-auto aspect-[4/5] max-h-80 w-full" />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-ink shadow hover:bg-white disabled:opacity-50"><ImagePlus size={13} /> Replace image</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={replace} />
        </div>

        <Field label="Title"><input value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} className={inputCls} placeholder="e.g. Soft French tips" /></Field>
        <Field label="Description" hint={`Shown under the photo on the site. ${d.description.length}/${DESC_MAX}`}>
          <textarea rows={3} maxLength={DESC_MAX} value={d.description} onChange={(e) => set({ description: e.target.value })} className={inputCls} placeholder="Colours, shape, finish and who it suits." />
        </Field>
        {d.status === "Published" && !d.description.trim() && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">This photo is published without a description. Visitors will only see the title.</p>}
        <Field label="Alt text" hint="Describes the photo for screen readers. Leave blank to use the title."><input value={d.alt} onChange={(e) => set({ alt: e.target.value })} maxLength={200} className={inputCls} placeholder="e.g. Short nails with white French tips" /></Field>
        <div><p className="mb-1 text-xs font-medium text-ink">Tags</p><TagInput tags={d.tags} onChange={(tags) => set({ tags })} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Linked service" hint="Adds a “Book this look” button.">
            <select value={d.serviceId} onChange={(e) => set({ serviceId: e.target.value })} className={inputCls}><option value="">None</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </Field>
          <Field label="Done by"><select value={d.artistId} onChange={(e) => set({ artistId: e.target.value })} className={inputCls}><option value="">Not shown</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
          <div><p className="text-sm font-medium text-ink">Featured</p><p className="text-xs text-ink-muted">Shown first and on the homepage.</p></div>
          <Toggle on={d.featured} onChange={(v) => set({ featured: v })} label="Featured" />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-pink-50 px-4 py-3">
          <div><p className="text-sm font-medium text-ink">Published</p><p className="text-xs text-ink-muted">Off keeps it as a draft, hidden from the site.</p></div>
          <Toggle on={d.status === "Published"} onChange={(v) => set({ status: v ? "Published" : "Draft" })} label="Published" />
        </div>
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-pink-100 p-4">
        <button onClick={() => onDelete(initial)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={14} /> Delete</button>
        <span className="ml-auto flex gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          {hasNext && <button disabled={busy} onClick={() => submit(onSaveNext)} className={ghostBtn}>Save and next</button>}
          <button disabled={busy} onClick={() => submit(onSave)} className={solidBtn}>{busy ? "Saving..." : "Save changes"}</button>
        </span>
      </footer>
    </Modal>
  );
}

/* =====================================================================
   4. GRID PIECES
   ===================================================================== */
function UploadZone({ onFiles, busy }) {
  const [over, setOver] = useState(false);
  const ref = useRef(null);
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) onFiles([...e.dataTransfer.files]); }}
      className={`flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed px-5 py-4 transition ${over ? "border-plum bg-pink-50" : "border-pink-200 bg-white"}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink-100 text-pink-600"><Upload size={20} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{busy ? "Uploading your photos..." : "Drag photos here to add them"}</p>
        <p className="text-xs text-ink-muted">JPG, PNG, WebP or GIF up to 5 MB. New photos are saved as drafts until you publish them.</p>
      </div>
      <button disabled={busy} onClick={() => ref.current?.click()} className={solidBtn}><ImagePlus size={15} /> {busy ? "Uploading..." : "Upload photos"}</button>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
    </div>
  );
}

function Card({ i, selected, manual, isFirst, isLast, onSelect, onOpen, onTogglePublish, onFeature, onMove }) {
  const pub = i.status === "Published";
  return (
    <li className={`group relative overflow-hidden rounded-2xl border bg-white shadow-sm shadow-pink-100/40 ${selected ? "border-plum ring-2 ring-plum/30" : "border-pink-100"}`}>
      <button onClick={() => onOpen(i)} className="block w-full text-left" aria-label={`Edit ${i.title}`}>
        <Photo i={i} className="aspect-[4/5] w-full" />
        <div className="p-3">
          <p className="truncate text-sm font-medium text-ink">{i.title}</p>
          <p className="mt-0.5 truncate text-xs text-ink-muted">{i.description || <span className="text-amber-700">No description yet</span>}</p>
          <div className="mt-2 flex flex-wrap gap-1">{i.tags.slice(0, 2).map((t) => <Pill key={t}>{t}</Pill>)}{i.tags.length > 2 && <span className="text-xs text-ink-muted">+{i.tags.length - 2}</span>}</div>
        </div>
      </button>
      <label className={`absolute left-2 top-2 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-white/90 shadow ${selected ? "" : "opacity-0 focus-within:opacity-100 group-hover:opacity-100"}`}>
        <input type="checkbox" checked={selected} onChange={() => onSelect(i.id)} aria-label={`Select ${i.title}`} className="h-4 w-4 accent-[#A63F5D]" />
      </label>
      <button onClick={() => onTogglePublish(i)} title={pub ? "Unpublish" : "Publish"} className={`absolute right-2 top-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium shadow ${pub ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
        {pub ? <Eye size={12} /> : <EyeOff size={12} />}{pub ? "Published" : "Draft"}
      </button>
      <button onClick={() => onFeature(i)} aria-pressed={i.featured} aria-label={i.featured ? "Remove from featured" : "Feature"} className={`absolute right-2 ${overlayBtn} ${i.featured ? "text-pink-500" : "opacity-0 focus:opacity-100 group-hover:opacity-100"}`} style={{ top: 44 }}>
        <Star size={15} className={i.featured ? "fill-current" : ""} />
      </button>
      {manual && (
        <div className="absolute bottom-[4.9rem] left-2 flex gap-1 opacity-0 focus-within:opacity-100 group-hover:opacity-100">
          <button onClick={() => onMove(i.id, -1)} disabled={isFirst} aria-label="Move earlier" className={overlayBtn}><ChevronLeft size={15} /></button>
          <button onClick={() => onMove(i.id, 1)} disabled={isLast} aria-label="Move later" className={overlayBtn}><ChevronRight size={15} /></button>
        </div>
      )}
    </li>
  );
}

/* =====================================================================
   5. ROOT
   ===================================================================== */
const InspoManager = ({ tab, setTab, importedRows }) => {
  const [inspos, setInspos] = useState([]);
  const [services, setServices] = useState([]);
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [uploading, setUploading] = useState(false);
  const [innerTab, setInnerTab] = useState("all");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState("newest");
  const [sel, setSel] = useState([]);
  const [editId, setEditId] = useState(null);
  const [confirm, setConfirm] = useState(null);   // array of ids to delete
  const [tagModal, setTagModal] = useState(false);
  const [bulkTag, setBulkTag] = useState("");
  const [toast, setToast] = useState("");

  const controlled = typeof setTab === "function";
  const requested = controlled ? tab : innerTab;
  const current = TABS.some((t) => t.key === requested) ? requested : "all";
  const changeTab = controlled ? setTab : setInnerTab;
  const say = (e) => setToast(typeof e === "string" ? e : e?.message || "Something went wrong. Please try again.");

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 5000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { setSel([]); }, [current]);

  /* Load the photos, and the services and artists the editor offers */
  const load = useCallback(async () => {
    try {
      const data = await api.get("/admin/inspo");
      setInspos(data.items);
      setLoadErr("");
    } catch (e) {
      setLoadErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    api.get("/admin/inspo/options").then((o) => { setServices(o.services); setArtists(o.artists); }).catch(() => {});
  }, [load]);

  /* Dev import: adds the rows as photos (nothing is replaced) */
  useEffect(() => {
    if (!importedRows?.length) return;
    (async () => {
      try {
        const r = await api.post("/admin/inspo/import", { rows: importedRows.map((row) => inspoFromRow(row, services)) });
        await load();
        setToast(`Imported ${r.count} photos`);
      } catch (e) { say(e); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedRows]);

  const counts = { all: inspos.length, published: inspos.filter((i) => i.status === "Published").length, drafts: inspos.filter((i) => i.status === "Draft").length };
  const tagCounts = inspos.reduce((m, i) => { i.tags.forEach((t) => { m[t] = (m[t] || 0) + 1; }); return m; }, {});
  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);

  const visible = inspos.filter((i) => {
    if (current === "published" && i.status !== "Published") return false;
    if (current === "drafts" && i.status !== "Draft") return false;
    if (tag && !i.tags.includes(tag)) return false;
    return `${i.title} ${i.description} ${i.tags.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase());
  });
  const ordered = sort === "manual" ? visible
    : [...visible].sort((a, b) => Number(b.featured) - Number(a.featured) || (sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
  const editing = inspos.find((i) => i.id === editId);
  const nextOf = (id) => ordered[ordered.findIndex((i) => i.id === id) + 1];

  /* Actions: each one asks the server first, then updates the page with what the server saved */
  const replaceOne = (u) => setInspos((l) => l.map((i) => (i.id === u.id ? u : i)));
  const toggleSelect = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectAll = () => setSel(sel.length === ordered.length ? [] : ordered.map((i) => i.id));

  const patchOne = async (i, fields, message) => {
    try { replaceOne(await api.patch(`/admin/inspo/${i.id}`, fields)); if (message) setToast(message); } catch (e) { say(e); }
  };
  const togglePublish = (i) => patchOne(i, { status: i.status === "Published" ? "Draft" : "Published" }, i.status === "Published" ? `${i.title} moved to drafts` : `${i.title} published`);
  const toggleFeature = (i) => patchOne(i, { featured: !i.featured });

  const bulkRun = async (action, ids, message, extra = {}) => {
    try {
      await api.post("/admin/inspo/bulk", { action, ids, ...extra });
      await load();
      setSel([]);
      setToast(message);
      return true;
    } catch (e) { say(e); return false; }
  };

  const move = async (id, dir) => {
    const other = ordered[ordered.findIndex((i) => i.id === id) + dir];
    if (!other) return;
    setInspos((l) => { // show the move straight away, then save it
      const a = l.findIndex((i) => i.id === id), b = l.findIndex((i) => i.id === other.id);
      const n = [...l]; [n[a], n[b]] = [n[b], n[a]]; return n;
    });
    try { await api.post("/admin/inspo/swap", { a: id, b: other.id }); } catch (e) { say(e); load(); }
  };

  const addFiles = async (files) => {
    const good = [], bad = [];
    files.forEach((f) => { const why = checkFile(f); why ? bad.push(`${f.name} (${why})`) : good.push(f); });
    if (!good.length) return setToast(`Nothing was added.${bad.length ? ` Skipped: ${bad.join(", ")}.` : ""}`);
    setUploading(true);
    const made = [];
    try {
      for (let n = 0; n < good.length; n += BATCH) {
        const form = new FormData();
        good.slice(n, n + BATCH).forEach((f) => form.append("images", f));
        const r = await api.post("/admin/inspo/upload", form);
        made.push(...r.items);
        bad.push(...(r.skipped || []));
      }
    } catch (e) { say(e); }
    setUploading(false);
    if (made.length) { await load(); changeTab("drafts"); }
    if (made.length) setToast(`${made.length} added as drafts. Add descriptions, then publish.${bad.length ? ` Skipped: ${bad.join(", ")}.` : ""}`);
  };

  const replaceImage = async (id, file) => {
    const form = new FormData();
    form.append("image", file);
    const updated = await api.put(`/admin/inspo/${id}/image`, form);
    replaceOne(updated);
    return updated;
  };

  const saveOne = async (rec, andNext) => {
    const nxt = andNext ? nextOf(rec.id) : null;
    try {
      const u = await api.patch(`/admin/inspo/${rec.id}`, {
        title: rec.title, description: rec.description, alt: rec.alt, tags: rec.tags,
        serviceId: rec.serviceId, artistId: rec.artistId, featured: rec.featured, status: rec.status,
      });
      replaceOne(u);
      setToast(`${u.title} saved`);
      setEditId(nxt ? nxt.id : null);
      return undefined;
    } catch (e) { return e.message; }
  };

  const doDelete = async () => {
    const ids = confirm;
    if (await bulkRun("delete", ids, `${ids.length} ${ids.length === 1 ? "photo" : "photos"} deleted`)) { setConfirm(null); setEditId(null); }
  };
  const applyTag = async () => {
    const t = bulkTag.trim().replace(/^#/, "");
    if (!t) return;
    if (await bulkRun("tag", sel, `Tagged ${sel.length} with “${t}”`, { tag: t })) { setTagModal(false); setBulkTag(""); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Inspos</h1>
          <p className="mt-1 text-sm text-ink-muted">Choose which nail-art photos appear on your site, and describe each one.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Pill tone="green">{counts.published} published</Pill><Pill tone="amber">{counts.drafts} drafts</Pill><Pill>{inspos.filter((i) => i.featured).length} featured</Pill>
          <button onClick={load} aria-label="Refresh" title="Refresh" className="rounded-lg p-1.5 text-ink-muted hover:bg-pink-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button>
        </div>
      </div>

      <UploadZone onFiles={addFiles} busy={uploading} />

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-pink-200">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === current} onClick={() => changeTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${t.key === current ? "border-plum text-plum" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {t.label} <span className="ml-1 text-xs text-ink-muted">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-pink-300">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, description or tag…" aria-label="Search photos" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm text-ink">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="manual">Manual order</option>
          </select>
          <button onClick={selectAll} className="rounded-lg border border-pink-200 px-3 py-2 text-sm text-ink hover:bg-pink-50">{sel.length && sel.length === ordered.length ? "Clear selection" : "Select all"}</button>
        </div>
        {topTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag size={13} className="text-ink-muted" />
            <button onClick={() => setTag("")} className={`rounded-full border px-2.5 py-0.5 text-xs ${!tag ? "border-plum bg-plum text-white" : "border-pink-200 text-ink hover:bg-pink-50"}`}>All tags</button>
            {topTags.map((t) => <button key={t} onClick={() => setTag(tag === t ? "" : t)} className={`rounded-full border px-2.5 py-0.5 text-xs ${tag === t ? "border-plum bg-plum text-white" : "border-pink-200 text-ink hover:bg-pink-50"}`}>{t} <span className="opacity-60">{tagCounts[t]}</span></button>)}
          </div>
        )}
        {sort === "manual" && <p className="text-xs text-ink-muted">Manual order: hover a photo and use the arrows to move it. The order is saved.</p>}
      </Panel>

      {sel.length > 0 && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-plum/30 bg-white px-4 py-3 shadow-lg shadow-pink-200/50" role="toolbar" aria-label="Bulk actions">
          <span className="text-sm font-medium text-ink">{sel.length} selected</span>
          <span className="ml-auto flex flex-wrap gap-2">
            <button onClick={() => bulkRun("publish", sel, `${sel.length} published`)} className={ghostBtn}><Check size={13} className="mr-1 inline" />Publish</button>
            <button onClick={() => bulkRun("draft", sel, `${sel.length} moved to drafts`)} className={ghostBtn}>Move to drafts</button>
            <button onClick={() => bulkRun("feature", sel, `${sel.length} featured`)} className={ghostBtn}><Star size={13} className="mr-1 inline" />Feature</button>
            <button onClick={() => setTagModal(true)} className={ghostBtn}>Add tag</button>
            <button onClick={() => setConfirm(sel)} className="rounded-full border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Delete</button>
            <button onClick={() => setSel([])} aria-label="Clear selection" className="rounded-lg p-2 text-ink-muted hover:bg-pink-50"><X size={16} /></button>
          </span>
        </div>
      )}

      {loadErr && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">
          <span>{loadErr}</span><button onClick={load} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && inspos.length === 0 && !loadErr ? (
        <Panel><p role="status" className="py-10 text-center text-sm text-ink-muted">Loading photos...</p></Panel>
      ) : ordered.length === 0 && !loadErr ? (
        <Panel><p className="py-10 text-center text-sm text-ink-muted">{inspos.length === 0 ? "No photos yet. Drag some into the box above to start your gallery." : "No photos match. Clear the search or tag filter."}</p></Panel>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {ordered.map((i, idx) => (
            <Card key={i.id} i={i} selected={sel.includes(i.id)} manual={sort === "manual"} isFirst={idx === 0} isLast={idx === ordered.length - 1}
              onSelect={toggleSelect} onOpen={(x) => setEditId(x.id)} onTogglePublish={togglePublish}
              onFeature={toggleFeature} onMove={move} />
          ))}
        </ul>
      )}

      {editing && <InspoDrawer key={editing.id} initial={editing} services={services} artists={artists} hasNext={!!nextOf(editing.id)}
        onSave={(r) => saveOne(r, false)} onSaveNext={(r) => saveOne(r, true)} onReplaceImage={replaceImage} onDelete={(i) => setConfirm([i.id])} onClose={() => setEditId(null)} />}

      {confirm && (
        <Modal title={`Delete ${confirm.length === 1 ? "this photo" : `${confirm.length} photos`}?`} onClose={() => setConfirm(null)}>
          <p className="text-sm text-ink-muted">{confirm.length === 1 ? "It will be removed from the site and the gallery." : "They will be removed from the site and the gallery."} The photo {confirm.length === 1 ? "file" : "files"} will be deleted too. This cannot be undone. To hide a photo and keep it, move it to drafts instead.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setConfirm(null)} className={ghostBtn}>Keep</button>
            <button onClick={doDelete} className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"><Trash2 size={14} /> Delete permanently</button>
          </div>
        </Modal>
      )}

      {tagModal && (
        <Modal title={`Add a tag to ${sel.length} photos`} onClose={() => setTagModal(false)}>
          <Field label="Tag"><input autoFocus value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyTag()} className={inputCls} placeholder="e.g. Summer" list="tag-suggestions" /></Field>
          <datalist id="tag-suggestions">{SUGGESTED_TAGS.map((t) => <option key={t} value={t} />)}</datalist>
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setTagModal(false)} className={ghostBtn}>Cancel</button><button onClick={applyTag} disabled={!bulkTag.trim()} className={solidBtn}>Add tag</button></div>
        </Modal>
      )}

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
};

export default InspoManager;