import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { NAV_SERVICES, PHONE, PHONE_HREF } from "../data/Services";
import { useServiceMenu } from "../services/useServices.jsx";

const BOOKING = "/booking";

const MORE = [
  { icon: "🏡", title: "Our Story", desc: "Who we are & our studio", href: "/more" },
  { icon: "⭐", title: "Reviews", desc: "What clients say", href: "/more/#reviews" },
  { icon: "🎁", title: "Gift Cards", desc: "Treat someone special", href: "/more/#gift-cards" },
  { icon: "💎", title: "Memberships", desc: "Monthly perks & savings", href: "/more/#memberships" },
  { icon: "❓", title: "FAQ & Policies", desc: "Hygiene, cancellations", href: "/more/#faq" },
  { icon: "📍", title: "Contact & Location", desc: "Hours, map, directions", href: "/more/#contact" },
];

const NAV_BASE = [
  { type: "link", label: "Home", href: "/home" },
  { type: "menu", key: "services", label: "/services", items: NAV_SERVICES, mega: true, allHref: "/services", base: "/services" },
  { type: "link", label: "Inspo", href: "/inspo" },
  { type: "link", label: "Shop", href: "/shop" },
  { type: "link", label: "Team", href: "/team" },
  { type: "link", label: "Pricing", href: "/pricing" },
  { type: "link", label: "Contact", href: "/contact" },
  { type: "menu", key: "more", label: "/more", items: MORE, base: "/more" },
];

// Internal routes (start with "/") use the router; anything else is a plain anchor.
const A = ({ href, ...props }) =>
  href.startsWith("/") ? <Link to={href} {...props} /> : <a href={href} {...props} />;

const Chevron = ({ open, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    className={`h-3 w-3 transition-transform duration-300 ${open ? "rotate-180" : ""} ${className}`}
    aria-hidden="true"
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const Logo = ({ light = false }) => (
  <span className="flex items-center gap-2.5">
    <span
      aria-hidden="true"
      className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#e8a9b5] to-[#c9677e] text-white shadow-[0_4px_12px_rgba(201,103,126,.35)]"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M12 2c1.5 3.2 3.8 4.6 6 5.2-2.2.6-4.5 2-6 5.2-1.5-3.2-3.8-4.6-6-5.2 2.2-.6 4.5-2 6-5.2zM18 13c.8 1.7 2 2.5 3.3 2.9-1.3.4-2.5 1.2-3.3 2.9-.8-1.7-2-2.5-3.3-2.9 1.3-.4 2.5-1.2 3.3-2.9zM7 15c.6 1.4 1.6 2 2.7 2.4-1.1.4-2.1 1-2.7 2.4-.6-1.4-1.6-2-2.7-2.4 1.1-.4 2.1-1 2.7-2.4z" />
      </svg>
    </span>
    <span className={`font-['Cormorant_Garamond',serif] text-[1.45rem] font-bold leading-none sm:text-[1.65rem] ${light ? "text-[#3b1f2e]" : ""}`}>
      Lumière
      <small className="mt-[3px] block font-['Jost',sans-serif] text-[.58rem] font-medium uppercase tracking-[.32em] text-[#c9677e]">
        Nail Spa
      </small>
    </span>
  </span>
);

export default function Navbar() {
  const { pathname } = useLocation();
  const { nav } = useServiceMenu();
  const NAV = NAV_BASE.map((item) => (item.key === "services" ? { ...item, items: nav } : item));
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accOpen, setAccOpen] = useState({});

  const lastY = useRef(0);
  const burgerRef = useRef(null);
  const closeRef = useRef(null);
  const drawerRef = useRef(null);
  const navRef = useRef(null);

  // Active state now comes from the route instead of scroll position.
  const isActive = (href) => pathname === href || (href === "/home" && pathname === "/");
  const isSection = (base) => !!base && (pathname === base || pathname.startsWith(base + "/"));

  // Close menus whenever the page changes.
  useEffect(() => {
    setOpenMenu(null);
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    lastY.current = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 20);
        setHidden(y > lastY.current && y > 240);
        lastY.current = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setDrawerOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    if (drawerOpen) closeRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e) => e.matches && setDrawerOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const closeDrawer = () => {
    setDrawerOpen(false);
    burgerRef.current?.focus();
  };

  const trapFocus = (e) => {
    if (e.key !== "Tab" || !drawerRef.current) return;
    const f = drawerRef.current.querySelectorAll("a, button");
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const linkBase =
    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[.95rem] font-medium transition-colors duration-200";

  return (
    <>
      <a
        href="#main"
        className="absolute left-4 top-[-60px] z-[300] rounded-lg bg-[#3b1f2e] px-4 py-2.5 text-white transition-[top] focus:top-3"
      >
        Skip to content
      </a>

      <div className="bg-[#3b1f2e] font-['Jost',sans-serif] text-[.8rem] tracking-wide text-[#f6e7ea]">
        <div className="mx-auto flex w-[min(1240px,100%-40px)] items-center justify-center gap-4 py-2 sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <a href={PHONE_HREF} className="transition-colors hover:text-[#e8a9b5]">
              📞 {PHONE}
            </a>
            <span className="hidden lg:inline">🕘 Mon–Sat · 9am – 6pm</span>
          </div>
          <p className="hidden font-medium text-[#c8a46a] sm:block">
            ✨ New clients: 15% off your first visit
          </p>
        </div>
      </div>

      <header
        className={`sticky top-0 z-[100] border-b border-[#3b1f2e]/10 font-['Jost',sans-serif] text-[#3b1f2e] backdrop-blur-xl transition-all duration-300 ${
          scrolled ? "bg-white/95 shadow-[0_10px_40px_rgba(59,31,46,.12)]" : "bg-white/85"
        } ${hidden && !drawerOpen ? "-translate-y-full" : "translate-y-0"}`}
      >
        <div
          className={`mx-auto flex w-[min(1240px,100%-40px)] items-center justify-between gap-6 transition-[height] duration-300 ${
            scrolled ? "h-[62px]" : "h-[76px]"
          }`}
        >
          <Link to="/" aria-label="Lumière Nail Spa – home" className="shrink-0">
            <Logo />
          </Link>

          <nav aria-label="Primary" ref={navRef} className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV.map((item) =>
                item.type === "link" ? (
                  <li key={item.href}>
                    <Link
                      to={item.href}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      className={`${linkBase} hover:bg-[#fbeff0] hover:text-[#3b1f2e] ${
                        isActive(item.href) ? "text-[#c9677e]" : "text-[#5a3a4b]"
                      }`}
                    >
                      {item.label}
                      {isActive(item.href) && (
                        <span className="ml-0.5 h-[5px] w-[5px] rounded-full bg-[#c9677e]" />
                      )}
                    </Link>
                  </li>
                ) : (
                  <li
                    key={item.key}
                    className="relative"
                    onMouseEnter={() => setOpenMenu(item.key)}
                    onMouseLeave={() => setOpenMenu(null)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) setOpenMenu(null);
                    }}
                  >
                    <button
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={openMenu === item.key}
                      aria-controls={`dd-${item.key}`}
                      onClick={(e) => setOpenMenu(e.detail === 0 && openMenu === item.key ? null : item.key)}
                      className={`${linkBase} ${
                        openMenu === item.key
                          ? "bg-[#fbeff0] text-[#3b1f2e]"
                          : isSection(item.base)
                          ? "text-[#c9677e] hover:bg-[#fbeff0]"
                          : "text-[#5a3a4b] hover:bg-[#fbeff0] hover:text-[#3b1f2e]"
                      }`}
                    >
                      {item.label}
                      <Chevron open={openMenu === item.key} />
                    </button>

                    <div
                      id={`dd-${item.key}`}
                      className={`absolute left-1/2 top-full -translate-x-1/2 pt-3 transition-all duration-200 ${
                        openMenu === item.key
                          ? "visible translate-y-0 opacity-100"
                          : "invisible translate-y-2 opacity-0"
                      }`}
                    >
                      <div
                        className={`rounded-[14px] border border-[#3b1f2e]/10 bg-white p-2.5 shadow-[0_10px_40px_rgba(59,31,46,.12)] ${
                          item.mega ? "grid w-[560px] grid-cols-2 gap-x-2 gap-y-0.5" : "w-[270px]"
                        }`}
                      >
                        {item.items.map((sub) => (
                          <A
                            key={sub.href}
                            href={sub.href}
                            onClick={() => setOpenMenu(null)}
                            aria-current={pathname === sub.href ? "page" : undefined}
                            className={`flex items-start gap-3 rounded-[10px] p-3 transition-colors hover:bg-[#fbeff0] ${
                              pathname === sub.href ? "bg-[#fbeff0]" : ""
                            }`}
                          >
                            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-base">
                              {sub.icon}
                            </span>
                            <span>
                              <strong className="block text-[.92rem] font-semibold leading-snug">
                                {sub.title}
                              </strong>
                              <span className="text-[.78rem] text-[#5a3a4b]/80">{sub.desc}</span>
                            </span>
                          </A>
                        ))}
                        {item.mega && (
                          <div className="col-span-2 mt-1.5 flex items-center justify-between rounded-[10px] bg-[#fbeff0] px-3.5 py-3 text-[.85rem]">
                            <span>Not sure what to pick?</span>
                            <Link
                              to={item.allHref}
                              onClick={() => setOpenMenu(null)}
                              className="font-semibold text-[#c9677e] hover:underline"
                            >
                              See all services →
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                )
              )}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <A
              href="/more/#contact"
              aria-label="Find us"
              className="hidden h-[42px] w-[42px] place-items-center rounded-full transition-colors hover:bg-[#fbeff0] lg:grid"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </A>

            <Link
              to={BOOKING}
              className="hidden items-center gap-2 rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-[22px] py-3 text-[.92rem] font-semibold tracking-wide text-white shadow-[0_6px_18px_rgba(201,103,126,.38)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(201,103,126,.5)] lg:inline-flex"
            >
              <CalendarIcon />
              Book Now
            </Link>

            <button
              ref={burgerRef}
              type="button"
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              aria-expanded={drawerOpen}
              aria-controls="mobile-drawer"
              onClick={() => (drawerOpen ? closeDrawer() : setDrawerOpen(true))}
              className="relative h-11 w-11 rounded-full transition-colors hover:bg-[#fbeff0] lg:hidden"
            >
              <span
                className={`absolute left-3 right-3 h-0.5 rounded bg-[#3b1f2e] transition-all duration-300 ${
                  drawerOpen ? "top-[21px] rotate-45" : "top-[15px]"
                }`}
              />
              <span
                className={`absolute left-3 right-3 top-[21px] h-0.5 rounded bg-[#3b1f2e] transition-opacity duration-200 ${
                  drawerOpen ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-3 right-3 h-0.5 rounded bg-[#3b1f2e] transition-all duration-300 ${
                  drawerOpen ? "top-[21px] -rotate-45" : "top-[27px]"
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      <div
        onClick={closeDrawer}
        className={`fixed inset-0 z-[140] bg-[#3b1f2e]/45 transition-all duration-300 lg:hidden ${
          drawerOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      <aside
        id="mobile-drawer"
        ref={drawerRef}
        onKeyDown={trapFocus}
        aria-label="Mobile menu"
        className={`fixed bottom-0 right-0 top-0 z-[150] flex w-[min(88vw,400px)] flex-col bg-white font-['Jost',sans-serif] text-[#3b1f2e] shadow-[-20px_0_50px_rgba(0,0,0,.15)] transition-[transform,visibility] duration-[400ms] ease-[cubic-bezier(.22,.8,.3,1)] lg:hidden ${
          drawerOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#3b1f2e]/10 px-5 py-4">
          <Logo />
          <button
            ref={closeRef}
            type="button"
            onClick={closeDrawer}
            aria-label="Close menu"
            className="grid h-[42px] w-[42px] place-items-center rounded-full transition-colors hover:bg-[#fbeff0]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-5 w-5">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3">
          {NAV.map((item) =>
            item.type === "link" ? (
              <li key={item.href}>
                <Link
                  to={item.href}
                  onClick={closeDrawer}
                  className={`block rounded-xl px-3 py-3.5 font-['Cormorant_Garamond',serif] text-[1.45rem] font-semibold transition-colors hover:bg-[#fbeff0] ${
                    isActive(item.href) ? "text-[#c9677e]" : ""
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ) : (
              <li key={item.key}>
                <button
                  type="button"
                  aria-expanded={!!accOpen[item.key]}
                  onClick={() => setAccOpen((s) => ({ ...s, [item.key]: !s[item.key] }))}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-3.5 text-left font-['Cormorant_Garamond',serif] text-[1.45rem] font-semibold transition-colors hover:bg-[#fbeff0] ${
                    isSection(item.base) ? "text-[#c9677e]" : ""
                  }`}
                >
                  {item.label}
                  <Chevron open={!!accOpen[item.key]} className="!h-3.5 !w-3.5" />
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    accOpen[item.key] ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="mb-2 ml-3.5">
                      {item.allHref && (
                        <Link
                          to={item.allHref}
                          onClick={closeDrawer}
                          tabIndex={accOpen[item.key] ? 0 : -1}
                          className="block rounded-r-lg border-l-2 border-[#c9677e] py-2.5 pl-6 pr-3 text-base font-semibold text-[#c9677e] transition-colors hover:bg-[#fbeff0]"
                        >
                          All services
                        </Link>
                      )}
                      {item.items.map((sub) => (
                        <A
                          key={sub.href}
                          href={sub.href}
                          onClick={closeDrawer}
                          tabIndex={accOpen[item.key] ? 0 : -1}
                          className="block rounded-r-lg border-l-2 border-[#e8a9b5] py-2.5 pl-6 pr-3 text-base text-[#5a3a4b] transition-colors hover:bg-[#fbeff0] hover:text-[#3b1f2e]"
                        >
                          {sub.title}
                        </A>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            )
          )}
        </ul>

        <div className="grid gap-3 border-t border-[#3b1f2e]/10 px-5 pb-[22px] pt-4">
          <Link
            to={BOOKING}
            onClick={closeDrawer}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] p-4 text-base font-semibold tracking-wide text-white shadow-[0_6px_18px_rgba(201,103,126,.38)]"
          >
            <CalendarIcon />
            Book Your Appointment
          </Link>
          <div className="flex justify-between text-[.85rem] text-[#5a3a4b]">
            <a href={PHONE_HREF}>📞 {PHONE}</a>
            <span>Mon–Sat · 9am – 6pm</span>
          </div>
        </div>
      </aside>

      <Link
        to={BOOKING}
        className={`fixed bottom-3.5 left-3.5 right-3.5 z-[90] inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] p-4 font-['Jost',sans-serif] text-base font-semibold tracking-wide text-white shadow-[0_8px_24px_rgba(201,103,126,.5)] transition-transform duration-300 lg:hidden ${
          drawerOpen ? "translate-y-[140%]" : "translate-y-0"
        }`}
      >
        <CalendarIcon />
        Book Now
      </Link>
    </>
  );
}