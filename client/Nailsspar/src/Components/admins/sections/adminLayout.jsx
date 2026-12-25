import { useEffect, useState } from "react";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import { Search, Bell, Plus, Menu, X, LogOut } from "lucide-react";
import { NAV, FOOTER_NAV, BRAND, canSee } from "../../config/navigation.jsx";

// NavLink passes isActive; use it to style the current page
const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive ? "bg-plum text-white" : "text-ink hover:bg-white/70"
  }`;

const footerLinkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
    isActive ? "bg-white text-ink" : "text-ink-muted hover:bg-white/70 hover:text-ink"
  }`;

function Sidebar({ open, onClose, onLogout, role }) {
  // Keep only the links this role may open, and drop groups left empty
  const groups = NAV
    .map((g) => ({ ...g, items: g.items.filter((item) => canSee(item, role)) }))
    .filter((g) => g.items.length > 0);
  const footer = FOOTER_NAV.filter((item) => canSee(item, role));

  return (
    <>
      <div onClick={onClose} className={`fixed inset-0 z-30 bg-ink/30 lg:hidden ${open ? "block" : "hidden"}`} />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-rose px-4 py-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <Link to="/admin" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-plum font-serif text-white">{BRAND.initial}</span>
            <span className="font-serif text-lg font-semibold leading-tight text-ink">{BRAND.name}</span>
          </Link>
          <button onClick={onClose} className="lg:hidden" aria-label="Close menu"><X size={20} /></button>
        </div>

        <nav className="flex-1 space-y-5" aria-label="Main">
          {groups.map(({ group, items }) => (
            <div key={group}>
              <p className="mb-1 px-3 text-xs font-medium text-ink-muted">{group}</p>
              <div className="space-y-1">
                {items.map(({ label, to, icon: Icon, end }) => (
                  <NavLink key={to} to={to} end={end} className={linkClass}>
                    <Icon size={18} /> {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-6 space-y-1 border-t border-line pt-4">
          {/* icon now comes from the nav item itself (the old footerIcons lookup used "/help" keys, which no longer matched "/admin/help") */}
          {footer.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} className={footerLinkClass}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
          <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-muted hover:bg-white/70 hover:text-ink">
            <LogOut size={18} /> Log out
          </button>
        </div>
      </aside>
    </>
  );
}

function Topbar({ onMenu }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line/60 bg-white px-4 py-3 lg:px-8">
      <button onClick={onMenu} className="lg:hidden" aria-label="Open menu"><Menu size={22} /></button>

      <label className="flex max-w-md flex-1 items-center gap-2 rounded-xl bg-blush px-3 py-2 text-ink-muted focus-within:ring-2 focus-within:ring-plum/40">
        <Search size={16} />
        <input className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" placeholder="Search customers, bookings, products…" />
      </label>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {/* these were /bookings/new, which is outside /admin */}
        <Link to="/admin/bookings/new?type=walk-in" className="hidden rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-rose/50 sm:inline-flex">
          Walk-in
        </Link>
        <Link to="/admin/bookings/new" className="inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-sm font-medium text-white hover:bg-plum-dark">
          <Plus size={16} /> New booking
        </Link>
        <button className="relative rounded-full p-2 text-ink hover:bg-rose/60" aria-label="Notifications">
          <Bell size={18} />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-plum" />
        </button>
        <div className="grid h-9 w-9 place-items-center rounded-full bg-plum-soft text-sm font-semibold text-plum-dark">AD</div>
      </div>
    </header>
  );
}

/**
 * role: "admin" | "staff". Pass it from wherever RequireAuth reads the user,
 * e.g. <AdminLayout role={user.role} />. Defaults to the least-privileged role.
 * Hiding links is only cosmetic: also guard the routes (and your API) by role.
 */
export default function AdminLayout({ role = "staff" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile drawer and reset scroll whenever the route changes
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleLogout = () => {
    // TODO: clear auth state, then navigate("/admin/login")
  };

  return (
    <div className="flex min-h-screen bg-blush font-sans text-ink">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} onLogout={handleLogout} role={role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 space-y-6 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}