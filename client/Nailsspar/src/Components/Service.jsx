import { useEffect } from "react";

/* ------------------------------------------------------------------
   SERVICE DATA — the single source of truth for the services section.

   `id`, `icon`, `title` and `tagline` match the navbar mega menu, so the
   navbar can build its list from this same array and the two never drift:

     import { SERVICE_GROUPS } from "./Services";
     const SERVICES = SERVICE_GROUPS.map(({ id, icon, title, tagline }) => ({
       icon, title, desc: tagline, href: `/services#${id}`,
     }));

   ⚠️ Prices, durations and notes are placeholders. Edit them here, or load
   the same shape from your API later.
   Item price: `price` (number) -> "KSh 1,000", add `from: true` for "From KSh 800",
   or use `priceLabel` for text such as "On request".
------------------------------------------------------------------ */
export const SERVICE_GROUPS = [
  {
    id: "manicure",
    icon: "💅",
    title: "Manicures",
    tagline: "Classic, gel & Russian",
    intro:
      "Shaping, cuticle care and colour, finished by hand. Pick a polish that lasts a weekend or a gel that lasts weeks.",
    note: "Already wearing gel or acrylics? Ask us to add removal when you book.",
    items: [
      {
        name: "Classic Manicure",
        desc: "Shape, cuticle care, hand massage and your choice of regular polish.",
        duration: "45 min",
        price: 1000,
      },
      {
        name: "Gel Manicure",
        desc: "Long-wear gel colour cured under LED. Glossy, chip-resistant, dry on finish.",
        duration: "60 min",
        price: 1800,
      },
      {
        name: "Russian Manicure",
        desc: "Detailed dry cuticle work with an e-file for a clean, lifted look.",
        duration: "75 min",
        price: 2500,
        popular: true,
      },
    ],
  },
  {
    id: "pedicure",
    icon: "🦶",
    title: "Pedicures",
    tagline: "Spa, gel & deluxe",
    intro:
      "A warm soak, a proper scrub and a massage that lets your feet rest. Choose the finish that suits your week.",
    note: "Closed-toe shoes? Choose gel so your colour survives them.",
    items: [
      {
        name: "Spa Pedicure",
        desc: "Soak, scrub, callus care, foot massage and regular polish.",
        duration: "60 min",
        price: 2000,
      },
      {
        name: "Gel Pedicure",
        desc: "The spa pedicure finished with long-wear gel colour.",
        duration: "75 min",
        price: 2800,
      },
      {
        name: "Deluxe Pedicure",
        desc: "Our full treatment: exfoliating scrub, paraffin wrap, extended massage and gel colour.",
        duration: "90 min",
        price: 3800,
        popular: true,
      },
    ],
  },
  {
    id: "acrylics",
    icon: "✨",
    title: "Acrylics & Extensions",
    tagline: "Full sets, fills, builder gel",
    intro:
      "Length, strength and shape that stays put. Start with a full set, then keep it fresh with fills every few weeks.",
    note: "Fills are best booked 2 to 3 weeks after your last visit.",
    items: [
      {
        name: "Full Set Acrylics",
        desc: "New nails sculpted to your chosen length and shape, with colour.",
        duration: "2 hrs",
        price: 3500,
      },
      {
        name: "Acrylic Fill",
        desc: "Regrowth filled and reshaped, colour refreshed.",
        duration: "90 min",
        price: 2200,
      },
      {
        name: "Builder Gel Overlay",
        desc: "A strong, flexible layer over your natural nails. Good for growing them out.",
        duration: "90 min",
        price: 3000,
        popular: true,
      },
    ],
  },
  {
    id: "nail-art",
    icon: "🎨",
    title: "Nail Art",
    tagline: "Custom designs, chrome, 3D",
    intro:
      "Bring a photo or a mood and we will paint it. Add art to any manicure or full set.",
    note: "Prices are per set and depend on how detailed the design is. We confirm before we start.",
    items: [
      {
        name: "Custom Designs",
        desc: "Hand-painted patterns, florals, lines and French variations.",
        duration: "+20 min",
        price: 500,
        from: true,
      },
      {
        name: "Chrome & Cat-eye",
        desc: "Mirror chrome, aura or magnetic cat-eye finishes in your choice of shade.",
        duration: "+30 min",
        price: 800,
        from: true,
      },
      {
        name: "3D & Embellishments",
        desc: "Charms, crystals, sculpted 3D flowers and textured details.",
        duration: "+30 min",
        price: 1000,
        from: true,
      },
    ],
  },
  {
    id: "spa",
    icon: "🌸",
    title: "Spa Add-ons",
    tagline: "Paraffin, massage, scrubs",
    intro:
      "Small extras that turn a quick appointment into a proper break. Add any of these to a manicure or pedicure.",
    note: "Add-ons are booked together with a manicure, pedicure or set.",
    items: [
      {
        name: "Paraffin Wax Treatment",
        desc: "A warm wax wrap that softens dry hands or feet.",
        duration: "20 min",
        price: 800,
      },
      {
        name: "Hand & Arm Massage",
        desc: "Slow, firm strokes with a nourishing lotion to ease tired hands.",
        duration: "15 min",
        price: 500,
      },
      {
        name: "Exfoliating Scrub",
        desc: "A sugar scrub that clears dead skin and leaves a smooth finish.",
        duration: "15 min",
        price: 400,
      },
    ],
  },
  {
    id: "bridal",
    icon: "👰",
    title: "Bridal & Events",
    tagline: "Parties & group bookings",
    intro:
      "Weddings, birthdays and girls' days. We set up the studio for your group and keep everyone on schedule.",
    note: "For weddings and larger groups, please book at least two weeks ahead.",
    items: [
      {
        name: "Bridal Package",
        desc: "Manicure, pedicure and nail art for the bride, with a trial option on request.",
        duration: "2.5 hrs",
        price: 6500,
        from: true,
      },
      {
        name: "Bridal Party (4 or more)",
        desc: "Gel manicures for the group, booked together side by side.",
        duration: "Per person",
        price: 3500,
      },
      {
        name: "Private Party & Events",
        desc: "Corporate days, baby showers and birthdays. Tell us the date and group size.",
        duration: "Flexible",
        priceLabel: "On request",
      },
    ],
  },
];

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------ */
const formatPrice = (item) => {
  if (item.priceLabel) return item.priceLabel;
  const amount = `KSh ${item.price.toLocaleString()}`;
  return item.from ? `From ${amount}` : amount;
};

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-6 py-3 text-[.92rem] font-semibold tracking-wide text-white shadow-[0_6px_18px_rgba(201,103,126,.38)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(201,103,126,.5)]";

/* ------------------------------------------------------------------
   One treatment row
------------------------------------------------------------------ */
const ServiceItem = ({ item }) => (
  <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[14px] border border-[#3b1f2e]/10 bg-white p-5 transition-shadow duration-200 hover:shadow-[0_10px_40px_rgba(59,31,46,.12)]">
    <div className="min-w-[200px] flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-['Cormorant_Garamond',serif] text-[1.35rem] font-bold leading-tight">
          {item.name}
        </h4>
        {item.popular && (
          <span className="rounded-full bg-[#c8a46a]/15 px-2.5 py-0.5 text-[.68rem] font-semibold uppercase tracking-[.14em] text-[#8a6a2f]">
            Most booked
          </span>
        )}
      </div>
      <p className="mt-1.5 max-w-[52ch] text-[.92rem] leading-relaxed text-[#5a3a4b]">{item.desc}</p>
    </div>

    <div className="flex items-center gap-5">
      <div className="text-right">
        <p className="text-[1.05rem] font-semibold">{formatPrice(item)}</p>
        <p className="mt-0.5 inline-flex items-center gap-1.5 text-[.8rem] text-[#5a3a4b]/80">
          <ClockIcon />
          {item.duration}
        </p>
      </div>
      <a
        href="#booking"
        aria-label={`Book ${item.name}`}
        className="rounded-full border border-[#c9677e] px-4 py-2 text-[.85rem] font-semibold text-[#c9677e] transition-colors hover:bg-[#c9677e] hover:text-white"
      >
        Book
      </a>
    </div>
  </li>
);

/* ------------------------------------------------------------------
   One category (the target of each navbar sub-link)
------------------------------------------------------------------ */
const ServiceGroup = ({ group }) => (
  <article
    id={group.id}
    aria-labelledby={`${group.id}-heading`}
    className="scroll-mt-28 border-t border-[#3b1f2e]/10 py-12 first:border-t-0 lg:grid lg:grid-cols-[320px_1fr] lg:gap-12"
  >
    <header className="mb-6 lg:sticky lg:top-28 lg:mb-0 lg:self-start">
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-[14px] bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-2xl"
      >
        {group.icon}
      </span>
      <h3
        id={`${group.id}-heading`}
        className="mt-4 font-['Cormorant_Garamond',serif] text-[2.1rem] font-bold leading-none"
      >
        {group.title}
      </h3>
      <p className="mt-1.5 text-[.8rem] font-medium uppercase tracking-[.2em] text-[#c9677e]">
        {group.tagline}
      </p>
      <p className="mt-4 text-[.98rem] leading-relaxed text-[#5a3a4b]">{group.intro}</p>
      {group.note && (
        <p className="mt-4 rounded-[10px] bg-[#fbeff0] px-3.5 py-3 text-[.85rem] leading-relaxed text-[#5a3a4b]">
          {group.note}
        </p>
      )}
    </header>

    <ul className="grid gap-3">
      {group.items.map((item) => (
        <ServiceItem key={item.name} item={item} />
      ))}
    </ul>
  </article>
);

/* ------------------------------------------------------------------
   The full section
------------------------------------------------------------------ */
const Services = () => {
  // The navbar links to "/services#manicure" etc. React renders the section after the
  // page loads, so the browser can't jump to the anchor itself. Do it here, on load
  // and whenever the hash changes.
  useEffect(() => {
    const scrollToHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(id)
        ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, []);

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="scroll-mt-24 bg-[#fffafa] font-['Jost',sans-serif] text-[#3b1f2e]"
    >
      <div className="mx-auto w-[min(1240px,100%-40px)] py-16 sm:py-20">
        {/* Heading */}
        <header className="max-w-[60ch]">
          <p className="text-[.78rem] font-semibold uppercase tracking-[.28em] text-[#c9677e]">
            What we do
          </p>
          <h2
            id="services-heading"
            className="mt-3 font-['Cormorant_Garamond',serif] text-[clamp(2.4rem,5.5vw,3.8rem)] font-bold leading-[1.02]"
          >
            Treatments, made beautiful
          </h2>
          <p className="mt-4 text-[1.05rem] leading-relaxed text-[#5a3a4b]">
            From a quick classic manicure to a full bridal morning. Every visit starts with a
            hygienic, freshly prepared station and a chat about what you want.
          </p>
          <p className="mt-5 inline-block rounded-full bg-[#3b1f2e] px-4 py-2 text-[.82rem] font-medium tracking-wide text-[#f6e7ea]">
            ✨ New clients: <span className="text-[#c8a46a]">15% off your first visit</span>
          </p>
        </header>

        {/* Jump links: same six categories as the navbar menu */}
        <nav aria-label="Service categories" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {SERVICE_GROUPS.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[#3b1f2e]/15 bg-white px-4 py-2.5 text-[.9rem] font-medium transition-colors hover:border-[#c9677e] hover:bg-[#fbeff0]"
                >
                  <span aria-hidden="true">{group.icon}</span>
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Categories */}
        <div className="mt-6">
          {SERVICE_GROUPS.map((group) => (
            <ServiceGroup key={group.id} group={group} />
          ))}
        </div>

        {/* Footnote + closing call to action (matches the navbar's "Not sure what to pick?") */}
        <p className="mt-2 max-w-[70ch] text-[.82rem] leading-relaxed text-[#5a3a4b]/80">
          Prices shown are placeholders. The final price depends on nail length, design detail and
          the condition of your nails, and we confirm it with you before we begin.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-[#fbeff0] px-6 py-6">
          <div>
            <p className="font-['Cormorant_Garamond',serif] text-[1.5rem] font-bold leading-tight">
              Not sure what to pick?
            </p>
            <p className="mt-1 text-[.92rem] text-[#5a3a4b]">
              Compare everything side by side, or just book and we will guide you in the chair.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href="#pricing" className="text-[.92rem] font-semibold text-[#c9677e] hover:underline">
              See full price list →
            </a>
            <a href="#booking" className={primaryButton}>
              <CalendarIcon />
              Book Now
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Services;