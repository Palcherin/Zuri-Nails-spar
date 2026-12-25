import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { PHONE, PHONE_HREF } from "../Components/data/Services";

/*
  MoreSections.jsx
  The six sections behind the Navbar's /more menu, shown together on the /more page.
  Each section has the id the menu links to:
    /more (Our Story, top of the page)  /more/#reviews  /more/#gift-cards
    /more/#memberships  /more/#faq  /more/#contact

  Setup:
  1. Put this file next to Navbar.jsx (components/MoreSections.jsx).
  2. Add the page in pages/More.jsx and a <Route path="/more" element={<More />} />.
  3. Render <ScrollToHash /> once inside your <BrowserRouter>, for example in App.jsx.
     React Router does not scroll to #hash links on its own, so without it the menu links
     change the URL but the page stays where it is.
  4. All text below is sample copy. Edit the constants at the top of the file.
*/

// ---------- Edit these ----------
const HOURS = "Monday to Saturday, 9am – 6pm. Closed Sundays.";
const ADDRESS = "Nairobi, Kenya";
const MAP_EMBED_URL = ""; // paste a Google Maps embed URL here to show a live map
const MAP_LINK = "https://maps.google.com/"; // link for the Get directions button

const HIGHLIGHTS = [
  { title: "Clean by default", text: "Tools are sterilised between clients and files are used once." },
  { title: "Trained hands", text: "Every technician is trained in-house before taking clients." },
  { title: "No rush", text: "Appointments are timed so nobody is hurried out of the chair." },
];

const REVIEWS = [
  { name: "Amina K.", service: "Gel manicure", text: "My gel set lasted three weeks and the studio was spotless." },
  { name: "Grace W.", service: "Spa pedicure", text: "Calm, on time and very careful with my cuticles." },
  { name: "Linet O.", service: "Pedicure and manicure", text: "Booked with a friend. We are already planning the next visit." },
];

const GIFT_AMOUNTS = [2000, 5000, 10000];

const PLANS = [
  { name: "Glow", price: 4500, perks: ["2 gel manicures a month", "10% off extras"] },
  { name: "Radiance", price: 7500, perks: ["2 gel manicures", "1 spa pedicure", "Priority booking"], featured: true },
  { name: "Signature", price: 12000, perks: ["4 visits a month", "Free nail art", "Bring a friend, 20% off"] },
];

const FAQS = [
  { q: "How do you keep tools clean?", a: "Metal tools are sterilised between clients. Files and buffers are used once and then thrown away." },
  { q: "What is your cancellation policy?", a: "You can change or cancel up to 24 hours before your visit. After that the deposit is kept." },
  { q: "Do you take a deposit?", a: "Yes. It is 30% of your total and it is shown before you book." },
  { q: "What if I am late?", a: "Up to 15 minutes late we shorten the service. After that we may need to rebook you." },
  { q: "How can I pay?", a: "M-Pesa, card or cash at the studio." },
];
// --------------------------------

const kes = (n) => `KES ${n.toLocaleString("en-KE")}`;

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9677e]";

/**
 * Scrolls after every navigation. With a #hash it goes to that element, without one it goes to the
 * top of the page. Render once inside the Router. `key` changes on every click, so choosing the
 * same menu item twice scrolls both times.
 */
export function ScrollToHash() {
  const { key, hash } = useLocation();

  useEffect(() => {
    // Wait a frame so the target section has been rendered.
    const frame = requestAnimationFrame(() => {
      if (!hash) {
        window.scrollTo({ top: 0, left: 0 });
        return;
      }
      const id = decodeURIComponent(hash.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [key, hash]);

  return null;
}

function Section({ id, eyebrow, icon, title, intro, tinted = false, children }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-24 font-['Jost',sans-serif] text-[#3b1f2e] ${tinted ? "bg-[#fdf4f6]" : "bg-white"}`}
    >
      <div className="mx-auto w-[min(1240px,100%-40px)] py-14 sm:py-20">
        <p className="mb-2 flex items-center gap-2 text-[.7rem] font-medium uppercase tracking-[.22em] text-[#c9677e]">
          <span aria-hidden="true">{icon}</span>
          {eyebrow}
        </p>
        <h2
          id={`${id}-title`}
          className="mb-3 max-w-[18em] text-balance font-['Cormorant_Garamond',serif] text-[2rem] font-bold leading-[1.1] sm:text-[2.5rem]"
        >
          {title}
        </h2>
        {intro && (
          <p className="mb-8 max-w-[40em] text-pretty text-base leading-[1.65] text-[#5a3a4b]">{intro}</p>
        )}
        {children}
      </div>
    </section>
  );
}

const cardBase = "rounded-2xl border border-[#e6d9de] bg-white p-5";

/* ---------- Our Story ---------- */
export function OurStory() {
  return (
    <Section
      id="about"
      icon="🏡"
      eyebrow="Our Story"
      title="A calm studio, built around careful work"
      intro="Lumière is a small nail studio where every visit starts with a proper consultation and ends with a finish that lasts. We take our time, we keep the room quiet, and we only use products we would use ourselves."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {HIGHLIGHTS.map((h) => (
          <div key={h.title} className={cardBase}>
            <p className="mb-1 text-base font-semibold">{h.title}</p>
            <p className="text-[.9rem] leading-[1.55] text-[#5a3a4b]">{h.text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Reviews ---------- */
export function Reviews() {
  return (
    <Section id="reviews" icon="⭐" eyebrow="Reviews" title="What clients say" tinted>
      <div className="grid gap-4 sm:grid-cols-3">
        {REVIEWS.map((r) => (
          <figure key={r.name} className={`m-0 ${cardBase}`}>
            <p className="mb-2 text-[1.05rem] tracking-[.12em] text-[#c8a46a]" role="img" aria-label="5 out of 5 stars">
              ★★★★★
            </p>
            <blockquote className="m-0 mb-3 text-[.95rem] leading-[1.6]">{r.text}</blockquote>
            <figcaption className="text-[.82rem] text-[#8a7380]">
              <strong className="font-semibold text-[#3b1f2e]">{r.name}</strong> · {r.service}
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Gift Cards ---------- */
export function GiftCards({ onBuy }) {
  const [amount, setAmount] = useState(GIFT_AMOUNTS[1]);
  const [message, setMessage] = useState("");

  const handleBuy = () => {
    if (onBuy) onBuy(amount);
    else setMessage("Checkout is not connected yet. Pass an onBuy prop to handle this.");
  };

  return (
    <Section
      id="gift-cards"
      icon="🎁"
      eyebrow="Gift Cards"
      title="Treat someone special"
      intro="Give a gift card for any service in the studio. Choose an amount and we will prepare it for you."
    >
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Gift card amount">
        {GIFT_AMOUNTS.map((a) => {
          const on = a === amount;
          return (
            <button
              key={a}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setAmount(a);
                setMessage("");
              }}
              className={`rounded-full border px-5 py-2.5 text-[.95rem] font-medium transition-colors ${focusRing} ${
                on
                  ? "border-[#3b1f2e] bg-[#3b1f2e] text-white"
                  : "border-[#e6d9de] bg-white text-[#3b1f2e] hover:border-[#3b1f2e]"
              }`}
            >
              {kes(a)}
            </button>
          );
        })}
      </div>

      <div className="mb-5 max-w-[420px] rounded-2xl bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] p-6">
        <p className="mb-6 font-['Cormorant_Garamond',serif] text-[1.4rem] font-bold">Lumière Nail Spa</p>
        <p className="text-[.75rem] uppercase tracking-[.2em] text-[#a94560]">Gift card</p>
        <p className="text-[1.9rem] font-semibold tabular-nums" aria-live="polite">
          {kes(amount)}
        </p>
      </div>

      <button
        type="button"
        onClick={handleBuy}
        className={`rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-6 py-3 text-[.95rem] font-semibold text-white shadow-[0_6px_18px_rgba(201,103,126,.38)] transition-all duration-200 hover:-translate-y-0.5 ${focusRing}`}
      >
        Buy this gift card
      </button>
      <p className="mt-3 min-h-[1.5em] text-[.85rem] text-[#8a7380]" role="status">
        {message}
      </p>
    </Section>
  );
}

/* ---------- Memberships ---------- */
export function Memberships() {
  return (
    <Section
      id="memberships"
      icon="💎"
      eyebrow="Memberships"
      title="Monthly perks and savings"
      intro="Pay once a month and keep your nails looking fresh."
      tinted
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={`rounded-2xl border p-5 ${
              p.featured ? "border-[#c9677e] bg-[#fff6f8]" : "border-[#e6d9de] bg-white"
            }`}
          >
            {p.featured && (
              <p className="mb-2 inline-block rounded-full bg-[#c9677e] px-2.5 py-0.5 text-[.65rem] font-semibold uppercase tracking-[.14em] text-white">
                Most chosen
              </p>
            )}
            <p className="font-['Cormorant_Garamond',serif] text-[1.5rem] font-bold">{p.name}</p>
            <p className="mb-3 tabular-nums">
              <span className="text-[1.5rem] font-semibold text-[#a94560]">{kes(p.price)}</span>
              <span className="text-[.85rem] text-[#8a7380]"> / month</span>
            </p>
            <ul className="m-0 list-none p-0">
              {p.perks.map((perk) => (
                <li key={perk} className="border-t border-[#efe4e8] py-2 text-[.9rem] text-[#5a3a4b]">
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- FAQ & Policies ---------- */
export function Faq() {
  return (
    <Section id="faq" icon="❓" eyebrow="FAQ & Policies" title="FAQ and policies">
      <div className="max-w-[760px]">
        {FAQS.map((f) => (
          <details key={f.q} className="group border-t border-[#e6d9de] py-1 last:border-b">
            <summary
              className={`flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold [&::-webkit-details-marker]:hidden ${focusRing}`}
            >
              {f.q}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="h-3 w-3 shrink-0 transition-transform duration-300 group-open:rotate-180"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <p className="pb-3 pr-6 text-[.95rem] leading-[1.6] text-[#5a3a4b]">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Contact & Location ---------- */
function InfoRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-3 border-t border-[#efe4e8] py-3 first:border-t-0 first:pt-0 last:pb-0">
      <span
        aria-hidden="true"
        className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6]"
      >
        {icon}
      </span>
      <span>
        <strong className="block text-[.92rem] font-semibold">{label}</strong>
        <span className="text-[.92rem] text-[#5a3a4b]">{children}</span>
      </span>
    </div>
  );
}

export function Contact() {
  return (
    <Section id="contact" icon="📍" eyebrow="Contact & Location" title="Contact and location" tinted>
      <div className="grid gap-5 md:grid-cols-2">
        <div className={cardBase}>
          <InfoRow icon="🕘" label="Hours">
            {HOURS}
          </InfoRow>
          <InfoRow icon="📞" label="Phone">
            <a href={PHONE_HREF} className="hover:text-[#c9677e] hover:underline">
              {PHONE}
            </a>
          </InfoRow>
          <InfoRow icon="📍" label="Address">
            {ADDRESS}
          </InfoRow>
          <a
            href={MAP_LINK}
            target="_blank"
            rel="noreferrer"
            className={`mt-4 inline-flex rounded-full border border-[#c9677e] px-5 py-2.5 text-[.9rem] font-semibold text-[#c9677e] transition-colors hover:bg-[#fbeff0] ${focusRing}`}
          >
            Get directions →
          </a>
        </div>

        <div className="min-h-[240px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6]">
          {MAP_EMBED_URL ? (
            <iframe
              title="Map to Lumière Nail Spa"
              src={MAP_EMBED_URL}
              loading="lazy"
              className="h-full min-h-[240px] w-full border-0"
            />
          ) : (
            <div className="grid h-full min-h-[240px] place-items-center p-5 text-center">
              <div>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#a94560"
                  strokeWidth="2"
                  className="mx-auto mb-2 h-9 w-9"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <p className="text-[.9rem] font-semibold text-[#a94560]">Add MAP_EMBED_URL to show your map</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

/** All six sections in the order of the /more menu. */
export default function MoreSections() {
  return (
    <>
      <OurStory />
      <Reviews />
      <GiftCards />
      <Memberships />
      <Faq />
      <Contact />
    </>
  );
}