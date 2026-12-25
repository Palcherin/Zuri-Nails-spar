import { useState } from "react";
import { useServiceMenu } from "../services/useServices.jsx";

/* ------------------------------------------------------------------
   Lumière Nail Spa – Footer (React + Tailwind CSS)

   Uses the same fonts and palette as Navbar.jsx, so no extra setup.
   Drop <Footer /> at the bottom of your App.
   Using React Router? Replace the <a href> tags with <Link to>.
------------------------------------------------------------------- */

const PHONE = "+254 700 000 000";
const PHONE_HREF = "tel:+254700000000";
const EMAIL = "hello@lumierenailspa.co.ke";

const FALLBACK_SERVICES = [
  { label: "Nails", href: "/services/nails" },
  { label: "Lashes", href: "/services/lashes" },
  { label: "Makeup", href: "/services/makeup" },
  { label: "Brows", href: "/services/brows" },
];

const EXPLORE = [
  { label: "Inspo Gallery", href: "#inspo" },
  { label: "Meet the Team", href: "#team" },
  { label: "Pricing", href: "#pricing" },
  { label: "Reviews", href: "#reviews" },
  { label: "Gift Cards", href: "#gift-cards" },
  { label: "Memberships", href: "#memberships" },
  { label: "FAQ & Policies", href: "#faq" },
];

const HOURS = [
  { day: "Monday – Saturday", time: "9:00am – 6:00pm" },
  { day: "Sunday", time: "Closed" },
];

const SOCIALS = [
  {
    label: "Instagram",
    href: "https://instagram.com/",
    path: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r=".6" fill="currentColor" />
      </>
    ),
  },
  {
    label: "TikTok",
    href: "https://tiktok.com/",
    path: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.3 2.6 2 4.4 5 4.6" />,
  },
  {
    label: "Facebook",
    href: "https://facebook.com/",
    path: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />,
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/254700000000",
    path: (
      <>
        <path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.5L3 21z" />
        <path d="M9 9.5c.2 2.5 2.5 4.8 5 5l1.2-1.3-2-1-.8.7c-.8-.4-1.6-1.2-2-2l.7-.8-1-2L9 9.5z" />
      </>
    ),
  },
];

const FooterHeading = ({ children }) => (
  <h3 className="mb-5 font-['Cormorant_Garamond',serif] text-[1.35rem] font-bold tracking-wide text-white">
    {children}
    <span className="mt-2 block h-[2px] w-8 rounded bg-[#c9677e]" />
  </h3>
);

const FooterLink = ({ href, children }) => (
  <a
    href={href}
    className="group inline-flex items-center gap-0 text-[.93rem] text-[#e6d3d9]/80 transition-all duration-200 hover:gap-2 hover:text-white"
  >
    <span className="h-px w-0 bg-[#e8a9b5] transition-all duration-200 group-hover:w-3" />
    {children}
  </a>
);

export default function Footer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const { pages } = useServiceMenu();
  const SERVICES = pages.length
    ? pages.map((s) => ({ label: s.title, href: `/services/${s.slug}` }))
    : FALLBACK_SERVICES;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      // TODO: replace with your real newsletter endpoint
      await new Promise((r) => setTimeout(r, 800));
      setStatus("success");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <footer className="relative overflow-hidden bg-[#2a1521] font-['Jost',sans-serif] text-[#e6d3d9]">
      {/* decorative glows */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-[#c9677e]/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-[#c8a46a]/10 blur-3xl" />

      <div className="relative mx-auto w-[min(1240px,100%-40px)]">
        {/* ---------- CTA / Newsletter ---------- */}
        <div className="py-14">
          <div className="grid items-center gap-6 rounded-3xl bg-gradient-to-br from-[#c9677e] to-[#a94560] p-7 shadow-[0_20px_50px_rgba(169,69,96,.45)] sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
            <div>
              <p className="mb-2 text-[.72rem] font-medium uppercase tracking-[.3em] text-white/80">
                Stay glossy
              </p>
              <h2 className="font-['Cormorant_Garamond',serif] text-[1.9rem] font-bold leading-tight text-white sm:text-[2.3rem]">
                Fresh designs, offers &amp; nail care tips
              </h2>
              <p className="mt-2 text-[.95rem] text-white/85">
                Join our list and get 15% off your first visit.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate aria-label="Newsletter signup">
              <div className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="footer-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="footer-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status !== "idle") setStatus("idle");
                  }}
                  placeholder="Your email address"
                  autoComplete="email"
                  aria-invalid={status === "error"}
                  aria-describedby="footer-email-msg"
                  className="min-w-0 flex-1 rounded-full border border-white/30 bg-white/15 px-5 py-3.5 text-[.95rem] text-white outline-none placeholder:text-white/60 transition focus:border-white focus:bg-white/25"
                />
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="rounded-full bg-white px-7 py-3.5 text-[.92rem] font-semibold tracking-wide text-[#a94560] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#fbeff0] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {status === "loading" ? "Joining…" : "Subscribe"}
                </button>
              </div>
              <p
                id="footer-email-msg"
                role="status"
                aria-live="polite"
                className="mt-2.5 min-h-[1.25rem] pl-2 text-[.82rem] text-white"
              >
                {status === "success" && "🎉 You're in! Check your inbox for your 15% code."}
                {status === "error" && "Please enter a valid email address."}
              </p>
            </form>
          </div>
        </div>

        {/* ---------- Main columns ---------- */}
        <div className="grid gap-12 pb-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <a href="#home" aria-label="Lumière Nail Spa – home" className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-[#e8a9b5] to-[#c9677e] text-white shadow-[0_4px_12px_rgba(201,103,126,.35)]"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
                  <path d="M12 2c1.5 3.2 3.8 4.6 6 5.2-2.2.6-4.5 2-6 5.2-1.5-3.2-3.8-4.6-6-5.2 2.2-.6 4.5-2 6-5.2zM18 13c.8 1.7 2 2.5 3.3 2.9-1.3.4-2.5 1.2-3.3 2.9-.8-1.7-2-2.5-3.3-2.9 1.3-.4 2.5-1.2 3.3-2.9zM7 15c.6 1.4 1.6 2 2.7 2.4-1.1.4-2.1 1-2.7 2.4-.6-1.4-1.6-2-2.7-2.4 1.1-.4 2.1-1 2.7-2.4z" />
                </svg>
              </span>
              <span className="font-['Cormorant_Garamond',serif] text-[1.75rem] font-bold leading-none text-white">
                Lumière
                <small className="mt-[3px] block font-['Jost',sans-serif] text-[.6rem] font-medium uppercase tracking-[.32em] text-[#e8a9b5]">
                  Nail Spa
                </small>
              </span>
            </a>

            <p className="mt-5 max-w-sm text-[.95rem] leading-relaxed text-[#e6d3d9]/75">
              A calm, hygienic space where every set is crafted with care. Premium products,
              skilled hands and designs made just for you.
            </p>

            <ul className="mt-6 flex gap-2.5" aria-label="Social media">
              {SOCIALS.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#e6d3d9] transition-all duration-200 hover:-translate-y-1 hover:border-transparent hover:bg-gradient-to-br hover:from-[#e8a9b5] hover:to-[#c9677e] hover:text-white"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-[18px] w-[18px]"
                    >
                      {s.path}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <nav aria-label="Services">
            <FooterHeading>Services</FooterHeading>
            <ul className="space-y-3">
              {SERVICES.map((l) => (
                <li key={l.href}>
                  <FooterLink href={l.href}>{l.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Explore */}
          <nav aria-label="Explore">
            <FooterHeading>Explore</FooterHeading>
            <ul className="space-y-3">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <FooterLink href={l.href}>{l.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Visit us */}
          <div>
            <FooterHeading>Visit Us</FooterHeading>
            <address className="space-y-4 text-[.93rem] not-italic text-[#e6d3d9]/80">
              <a
                href="#contact"
                className="flex items-start gap-3 transition-colors hover:text-white"
              >
                <span aria-hidden="true">📍</span>
                <span>
                  Lumière Nail Spa
                  <br />
                  Nairobi, Kenya
                </span>
              </a>
              <a href={PHONE_HREF} className="flex items-center gap-3 transition-colors hover:text-white">
                <span aria-hidden="true">📞</span>
                {PHONE}
              </a>
              <a href={`mailto:${EMAIL}`} className="flex items-center gap-3 break-all transition-colors hover:text-white">
                <span aria-hidden="true">✉️</span>
                {EMAIL}
              </a>
            </address>

            <dl className="mt-6 space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-[.86rem]">
              {HOURS.map((h) => (
                <div key={h.day} className="flex justify-between gap-3">
                  <dt className="text-[#e6d3d9]/70">{h.day}</dt>
                  <dd className="font-medium text-white">{h.time}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* ---------- Bottom bar ---------- */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 py-6 text-[.82rem] text-[#e6d3d9]/60 md:flex-row">
          <p>© {new Date().getFullYear()} Lumière Nail Spa. All rights reserved.</p>

          <p className="order-3 md:order-none">We accept M-Pesa, cards &amp; cash</p>

          <div className="flex items-center gap-5">
            <a href="#privacy" className="transition-colors hover:text-white">
              Privacy
            </a>
            <a href="#terms" className="transition-colors hover:text-white">
              Terms
            </a>
            <button
              type="button"
              onClick={scrollTop}
              aria-label="Back to top"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-white transition-all duration-200 hover:-translate-y-1 hover:border-transparent hover:bg-[#c9677e]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4" aria-hidden="true">
                <path d="m6 15 6-6 6 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* keeps room for the floating mobile "Book Now" button from the Navbar */}
      <div className="h-20 lg:hidden" aria-hidden="true" />
    </footer>
  );
}