import { useEffect, useMemo, useRef, useState } from "react";

/*
  PricingPage.jsx
  React 18 + Tailwind CSS v3 (uses arbitrary values, so no config changes needed).

  Setup:
  1. Add the Inter font to your index.html <head>:
     <link rel="preconnect" href="https://fonts.googleapis.com" />
     <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
     <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  2. Make sure your viewport meta includes viewport-fit=cover so the safe-area padding works on phones:
     <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  3. Dark mode follows the system setting (Tailwind's default "media" strategy).
  4. Use it: import PricingPage from "./PricingPage"; <PricingPage />
*/

const CATEGORIES = [
  { id: "all", label: "All prices" },
  { id: "nails", label: "Nails" },
  { id: "lashes", label: "Lashes" },
  { id: "makeup", label: "Makeup" },
  { id: "brows", label: "Brows" },
  { id: "packages", label: "Packages and bridal" },
];

// Each item: id, name, description, price (KES), duration (minutes)
const GROUPS = [
  {
    cat: "nails",
    title: "Manicures",
    sub: "Classic, gel and Russian.",
    items: [
      { id: "classic-mani", name: "Classic manicure", desc: "Shape, cuticle care, hand massage and polish.", price: 1200, mins: 45 },
      { id: "gel-mani", name: "Gel manicure", desc: "Classic prep with long-wear gel colour, cured under LED.", price: 1800, mins: 60 },
      { id: "russian-mani", name: "Russian manicure", desc: "Precise dry cuticle work with gel polish. Neat for weeks.", price: 2200, mins: 75 },
      { id: "gel-removal", name: "Gel removal", desc: "Gentle soak-off with a nourishing cuticle oil.", price: 500, mins: 20 },
    ],
  },
  {
    cat: "nails",
    title: "Pedicures",
    sub: "Warm soak, callus care and a long massage.",
    items: [
      { id: "spa-pedi", name: "Spa pedicure", desc: "Soak, scrub, callus care, massage and polish.", price: 1800, mins: 60 },
      { id: "gel-pedi", name: "Gel pedicure", desc: "Spa pedicure finished with chip-resistant gel colour.", price: 2400, mins: 75 },
      { id: "deluxe-pedi", name: "Deluxe pedicure", desc: "Gel pedicure with a mask, hot towels and an extended massage.", price: 3200, mins: 90 },
    ],
  },
  {
    cat: "nails",
    title: "Extensions and art",
    sub: "Length, shape and detail.",
    items: [
      { id: "acrylic-set", name: "Acrylic full set", desc: "Sculpted extensions in your choice of shape and gel colour.", price: 3500, mins: 120 },
      { id: "infill", name: "Infill", desc: "Fills the regrowth and refreshes the colour on an existing set.", price: 2500, mins: 90 },
      { id: "nail-art", name: "Nail art, per hand", desc: "Hand-painted designs, chrome, foils or small crystals.", price: 600, mins: 30 },
    ],
  },
  {
    cat: "nails",
    title: "Nail extras",
    sub: "Add to any manicure or pedicure.",
    items: [
      { id: "paraffin", name: "Paraffin treatment", desc: "A warm wax dip for soft hands or feet.", price: 700, mins: 20 },
      { id: "french", name: "French tips", desc: "Clean white or soft nude tips on natural nails or gel.", price: 400, mins: 15 },
      { id: "repair", name: "Nail repair, per nail", desc: "Fixes a split or broken nail with gel.", price: 300, mins: 10 },
    ],
  },
  {
    cat: "lashes",
    title: "Lash extensions",
    sub: "Full sets, built to suit your eye shape.",
    items: [
      { id: "lash-classic", name: "Classic set", desc: "One extension on each natural lash for a neat, defined look.", price: 3500, mins: 120 },
      { id: "lash-hybrid", name: "Hybrid set", desc: "A mix of classic and volume fans for soft texture.", price: 4200, mins: 135 },
      { id: "lash-volume", name: "Volume set", desc: "Handmade fans for a full, fluffy finish.", price: 5000, mins: 150 },
    ],
  },
  {
    cat: "lashes",
    title: "Lash care",
    sub: "Lifts, fills and removal.",
    items: [
      { id: "lash-lift", name: "Lash lift and tint", desc: "Curls and darkens your own lashes. Lasts about six weeks.", price: 2800, mins: 60 },
      { id: "lash-fill", name: "Lash infill", desc: "Replaces lost extensions, within three weeks of your set.", price: 2000, mins: 75 },
      { id: "lash-remove", name: "Lash removal", desc: "Safe removal of extensions with a gentle remover.", price: 800, mins: 30 },
    ],
  },
  {
    cat: "makeup",
    title: "Makeup",
    sub: "For the day, the evening and the lesson.",
    items: [
      { id: "mu-day", name: "Day makeup", desc: "Fresh, even skin with soft colour. Lashes not included.", price: 2500, mins: 45 },
      { id: "mu-eve", name: "Evening makeup", desc: "Defined eyes, contour and a longer-wear finish.", price: 3500, mins: 60 },
      { id: "mu-lesson", name: "Makeup lesson", desc: "A one-to-one lesson on your own products and face shape.", price: 5000, mins: 90 },
    ],
  },
  {
    cat: "makeup",
    title: "Makeup extras",
    sub: "Finishing touches.",
    items: [
      { id: "mu-lashes", name: "Strip lashes", desc: "Applied with your makeup, lashes supplied.", price: 400, mins: 10 },
      { id: "mu-skin", name: "Skin prep facial", desc: "A quick cleanse, mask and massage before makeup.", price: 1200, mins: 25 },
    ],
  },
  {
    cat: "brows",
    title: "Brows",
    sub: "Shape, colour and set.",
    items: [
      { id: "brow-shape", name: "Brow shaping", desc: "Threading or wax, shaped to your face.", price: 800, mins: 20 },
      { id: "brow-tint", name: "Brow tint", desc: "A tint matched to your hair, with a tidy-up.", price: 1000, mins: 20 },
      { id: "brow-lam", name: "Brow lamination", desc: "Brushed up and set for a fuller look. Lasts about six weeks.", price: 2800, mins: 45 },
      { id: "brow-henna", name: "Henna brows", desc: "Henna stain on skin and hair for a lasting, filled-in shape.", price: 1800, mins: 40 },
    ],
  },
  {
    cat: "brows",
    title: "Threading",
    sub: "Quick and precise.",
    items: [
      { id: "thread-lip", name: "Upper lip", desc: "Clean, fine threading.", price: 400, mins: 10 },
      { id: "thread-chin", name: "Chin", desc: "Clean, fine threading.", price: 400, mins: 10 },
      { id: "thread-face", name: "Full face", desc: "Brows, lip, chin, cheeks and sides.", price: 1500, mins: 30 },
    ],
  },
  {
    cat: "packages",
    title: "Packages",
    sub: "Two services booked together.",
    items: [
      { id: "pkg-duo", name: "Gel manicure and spa pedicure", desc: "Our most booked pair, back to back in one visit.", price: 3400, mins: 120 },
      { id: "pkg-lash-brow", name: "Lash lift and brow lamination", desc: "Open eyes, set brows, one appointment.", price: 5000, mins: 100 },
      { id: "pkg-glow", name: "Deluxe pedicure and gel manicure", desc: "The long pamper, with a mask and hot towels.", price: 4600, mins: 150 },
    ],
  },
  {
    cat: "packages",
    title: "Bridal",
    sub: "Trials and wedding-day bookings.",
    items: [
      { id: "bridal-trial", name: "Bridal makeup trial", desc: "Plan your look in advance. Photos kept for the day.", price: 4500, mins: 90 },
      { id: "bridal-day", name: "Bridal makeup", desc: "Wedding-day makeup with lashes, at the salon.", price: 9000, mins: 120 },
      { id: "bridal-nails", name: "Bridal nails", desc: "Gel manicure and pedicure with a simple design.", price: 5500, mins: 150 },
    ],
  },
];

const DEPOSIT_RATE = 0.3; // 30% of the total
const DEPOSIT_STEP = 100; // rounded to the nearest KES 100
const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

function catalogFromGroups(groups) {
  return Object.fromEntries(groups.flatMap((g) => g.items).map((it) => [it.id, it]));
}

function groupsFromApi(services, categories) {
  const cats = (categories || []).length
    ? categories
    : [...new Set(services.map((s) => s.cat))].map((id) => ({ slug: id, title: id, desc: "" }));
  return cats
    .map((c) => ({
      cat: c.slug,
      title: c.title,
      sub: c.desc || "",
      items: services
        .filter((s) => s.cat === c.slug)
        .map((s) => ({
          id: s.slug || s.id,
          name: s.name,
          desc: s.note || s.description || "",
          price: Number(s.price) || 0,
          mins: Number(s.min || s.duration_minutes) || 0,
        })),
    }))
    .filter((g) => g.items.length);
}

const kes = (n) => `KES ${n.toLocaleString("en-KE")}`;

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// Shared class strings
const gutter =
  "pl-[max(20px,env(safe-area-inset-left,0px))] pr-[max(20px,env(safe-area-inset-right,0px))]";
const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8426a] dark:focus-visible:outline-[#f08aa9]";

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex-none whitespace-nowrap rounded-full border px-4 py-[9px] text-[15px] font-medium transition-colors ${focusRing} ${
        active
          ? "border-[#3a1d2c] bg-[#3a1d2c] text-white dark:border-[#f7e9ee] dark:bg-[#f7e9ee] dark:text-[#1a1015]"
          : "border-[#efe4e8] bg-white text-[#3a1d2c] hover:border-[#3a1d2c] dark:border-[#382530] dark:bg-[#1f131a] dark:text-[#f7e9ee] dark:hover:border-[#f7e9ee]"
      }`}
    >
      {children}
    </button>
  );
}

function ServiceRow({ item, added, onToggle }) {
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 border-t border-[#efe4e8] py-4 transition-colors dark:border-[#382530] ${
        added ? "bg-[#fff1f4] dark:bg-[#331a25]" : ""
      }`}
    >
      <div className="min-w-0">
        <p className="mb-[3px] text-base font-semibold">{item.name}</p>
        <p className="mb-[3px] max-w-[30em] text-[15px] leading-[1.45] text-[#6b4f5d] dark:text-[#cfb5c1]">
          {item.desc}
        </p>
        <span className="text-[13px] text-[#8a7380] dark:text-[#a58c99]">{formatDuration(item.mins)}</span>
      </div>
      <div className="flex flex-col items-end gap-2.5">
        <span className="whitespace-nowrap text-base font-bold tabular-nums text-[#a8426a] dark:text-[#f08aa9]">
          {kes(item.price)}
        </span>
        <button
          type="button"
          aria-pressed={added}
          aria-label={`${added ? "Remove" : "Add"} ${item.name}`}
          onClick={() => onToggle(item.id)}
          className={`min-w-[68px] rounded-full border px-4 py-[7px] text-sm font-semibold transition-colors ${focusRing} ${
            added
              ? "border-[#3a1d2c] bg-[#3a1d2c] text-white dark:border-[#f7e9ee] dark:bg-[#f7e9ee] dark:text-[#1a1015]"
              : "border-[#efe4e8] bg-white text-[#3a1d2c] hover:border-[#3a1d2c] dark:border-[#382530] dark:bg-[#1f131a] dark:text-[#f7e9ee] dark:hover:border-[#f7e9ee]"
          }`}
        >
          {added ? "Added" : "Add"}
        </button>
      </div>
    </div>
  );
}

function ServiceCard({ group, selected, onToggle, onBook }) {
  return (
    <section className="min-w-0 rounded-[20px] border border-[#efe4e8] bg-white px-[18px] pb-2 pt-5 dark:border-[#382530] dark:bg-[#1f131a] md:rounded-[22px] md:px-6 md:pt-6 md:pb-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="mb-1.5 text-[26px] font-bold leading-[1.15] tracking-[-0.02em] md:text-[28px]">
            {group.title}
          </h2>
          <p className="mb-4 text-[15px] leading-[1.45] text-[#6b4f5d] dark:text-[#cfb5c1]">{group.sub}</p>
        </div>
        <button
          type="button"
          onClick={onBook}
          className={`flex-none rounded-full border border-[#a8426a] px-[18px] py-[7px] text-sm font-semibold text-[#a8426a] transition-colors hover:bg-[#fff1f4] dark:border-[#f08aa9] dark:text-[#f08aa9] dark:hover:bg-[#331a25] ${focusRing}`}
        >
          Book
        </button>
      </div>
      {group.items.map((item) => (
        <ServiceRow key={item.id} item={item} added={selected.has(item.id)} onToggle={onToggle} />
      ))}
    </section>
  );
}

function BookingBar({ totals, onClear, onBook }) {
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-20 border-t border-[#efe4e8] bg-white pt-3.5 pb-[max(14px,calc(14px+env(safe-area-inset-bottom,0px)))] dark:border-[#382530] dark:bg-[#1f131a] ${gutter}`}
    >
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4">
        <div className="min-w-0 text-sm leading-normal tabular-nums sm:text-[15px]" aria-live="polite">
          <strong className="block font-semibold">
            {totals.count} {totals.count === 1 ? "service" : "services"}, {kes(totals.price)}
          </strong>
          <span className="text-[#6b4f5d] dark:text-[#cfb5c1]">
            {formatDuration(totals.mins)}. Deposit {kes(totals.deposit)}
          </span>
        </div>
        <div className="flex flex-none items-center gap-3.5 md:gap-[22px]">
          <button
            type="button"
            onClick={onClear}
            className={`hidden py-2 text-[15px] font-medium sm:block ${focusRing}`}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onBook}
            className={`rounded-full bg-gradient-to-b from-[#d4607f] to-[#a8426a] px-6 py-3.5 text-base font-semibold text-white shadow-[0_6px_18px_rgba(168,66,106,0.14)] transition hover:brightness-105 md:px-7 ${focusRing}`}
          >
            Book these
          </button>
        </div>
      </div>
    </div>
  );
}

function BookingDialog({ open, totals, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(30,12,22,0.5)] p-4 pb-[max(16px,calc(16px+env(safe-area-inset-bottom,0px)))]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        className="max-h-[80vh] w-full max-w-[460px] overflow-auto rounded-[22px] border border-[#efe4e8] bg-white p-6 text-[#3a1d2c] dark:border-[#382530] dark:bg-[#1f131a] dark:text-[#f7e9ee]"
      >
        <h3 id="booking-title" className="mb-1 text-[22px] font-bold tracking-[-0.015em]">
          {totals.count ? "Your booking" : "Nothing added yet"}
        </h3>
        {totals.count === 0 ? (
          <p className="mb-3.5 text-[15px] text-[#6b4f5d] dark:text-[#cfb5c1]">
            Tap Add on any service to build your visit, then choose Book these.
          </p>
        ) : (
          <>
            <p className="mb-3.5 text-[15px] text-[#6b4f5d] dark:text-[#cfb5c1]">
              Check your services, time and deposit.
            </p>
            <ul className="mb-3.5">
              {totals.items.map((it) => (
                <li
                  key={it.id}
                  className="flex justify-between gap-3 border-t border-[#efe4e8] py-2.5 text-[15px] dark:border-[#382530]"
                >
                  <span>
                    {it.name} · {formatDuration(it.mins)}
                  </span>
                  <b className="whitespace-nowrap tabular-nums text-[#a8426a] dark:text-[#f08aa9]">{kes(it.price)}</b>
                </li>
              ))}
            </ul>
            {[
              ["Total", kes(totals.price)],
              ["Time", formatDuration(totals.mins)],
              ["Deposit due", kes(totals.deposit)],
            ].map(([label, value], i) => (
              <div
                key={label}
                className={`flex justify-between py-2.5 font-semibold tabular-nums ${
                  i === 0 ? "border-t border-[#3a1d2c] dark:border-[#f7e9ee]" : ""
                }`}
              >
                <span>{label}</span>
                <span>{value}</span>
              </div>
            ))}
            <p className="mt-3 text-[15px] text-[#6b4f5d] dark:text-[#cfb5c1]">
              Prices start from the amounts shown. The 15% new client discount is applied when you confirm.
            </p>
          </>
        )}
        <div className="mt-4 flex justify-end">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`rounded-full bg-gradient-to-b from-[#d4607f] to-[#a8426a] px-6 py-3.5 text-base font-semibold text-white shadow-[0_6px_18px_rgba(168,66,106,0.14)] transition hover:brightness-105 ${focusRing}`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PricingPage() {
  const [activeCat, setActiveCat] = useState("all");
  const [groups, setGroups] = useState(GROUPS);
  const [categories, setCategories] = useState(CATEGORIES);
  const [selected, setSelected] = useState(() => new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const catalog = useMemo(() => catalogFromGroups(groups), [groups]);

  useEffect(() => {
    let live = true;
    fetch(`${API}/services`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!live || !data?.services?.length) return;
        const nextGroups = groupsFromApi(data.services, data.categories);
        if (!nextGroups.length) return;
        setGroups(nextGroups);
        setCategories([{ id: "all", label: "All prices" }, ...nextGroups.map((g) => ({ id: g.cat, label: g.title }))]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const totals = useMemo(() => {
    const items = [...selected].map((id) => catalog[id]).filter(Boolean);
    const price = items.reduce((sum, it) => sum + it.price, 0);
    const mins = items.reduce((sum, it) => sum + it.mins, 0);
    const deposit = Math.round((price * DEPOSIT_RATE) / DEPOSIT_STEP) * DEPOSIT_STEP;
    return { items, count: items.length, price, mins, deposit };
  }, [selected, catalog]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const visibleGroups = groups.filter((g) => activeCat === "all" || g.cat === activeCat);

  return (
    <div
      className={`min-h-screen bg-white font-['Inter',system-ui,-apple-system,'Segoe_UI',Roboto,sans-serif] text-base leading-normal text-[#3a1d2c] antialiased dark:bg-[#1a1015] dark:text-[#f7e9ee] ${
        totals.count ? "pb-[110px]" : "pb-10"
      }`}
    >
      {/* Hero */}
      <header className={`bg-[#fcf0f2] py-11 dark:bg-[#26151d] md:pt-16 md:pb-14 ${gutter}`}>
        <div className="mx-auto max-w-[1240px]">
          <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#a8426a] dark:text-[#f08aa9]">
            Prices
          </p>
          <h1 className="mb-[22px] max-w-[12em] text-balance text-[clamp(2.5rem,6.2vw,3.6rem)] font-bold leading-[1.06] tracking-[-0.025em]">
            What every service costs
          </h1>
          <p className="mb-[26px] max-w-[33.5em] text-pretty text-[17px] leading-[1.62] text-[#6b4f5d] dark:text-[#cfb5c1]">
            Prices are in Kenyan shillings and start from the amounts shown. Tap Add on any service to see your
            total, your time and your deposit before you book.
          </p>
          <span className="inline-block rounded-full bg-white px-4 py-2.5 text-[15px] font-semibold text-[#a8426a] shadow-[0_2px_10px_rgba(168,66,106,0.12)] dark:bg-[#1f131a] dark:text-[#f08aa9]">
            New clients get 15% off their first visit
          </span>
        </div>
      </header>

      {/* Filters and price cards */}
      <main className={`pt-8 md:pt-12 ${gutter}`}>
        <div className="mx-auto max-w-[1240px]">
          <div
            className="mb-[18px] flex gap-2 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Filter prices by category"
          >
            {categories.map((c) => (
              <Chip key={c.id} active={activeCat === c.id} onClick={() => setActiveCat(c.id)}>
                {c.label}
              </Chip>
            ))}
          </div>

          <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
            {visibleGroups.map((group) => (
              <ServiceCard
                key={group.title}
                group={group}
                selected={selected}
                onToggle={toggle}
                onBook={() => setDialogOpen(true)}
              />
            ))}
          </div>
        </div>
      </main>

      {totals.count > 0 && (
        <BookingBar totals={totals} onClear={() => setSelected(new Set())} onBook={() => setDialogOpen(true)} />
      )}

      <BookingDialog open={dialogOpen} totals={totals} onClose={() => setDialogOpen(false)} />
    </div>
  );
}