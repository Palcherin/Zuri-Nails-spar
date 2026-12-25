import {
  LayoutGrid, CalendarDays, Users, Sparkles, Image as ImageIcon, ShoppingBag, Package,
  UserCog, Wallet, BarChart3, HelpCircle, Settings,
} from "lucide-react";

/**
 * Single source of truth for the sidebar links AND the routes (see AdminApp.jsx).
 * To add a page: add one item here, then create its file in src/admin/.
 *
 *   label  text in the sidebar
 *   to     full address, always starting with /admin
 *   icon   a lucide-react icon
 *   end    true for the dashboard only, so it is not highlighted on every /admin/... page
 *   file   the page's file name in src/admin (without .jsx, capitals do not matter).
 *          The file needs a default export. Until it exists, the page shows a "coming soon" card.
 *   roles  who may open it and see the link: STAFF = admins and staff, ADMIN = admins only
 *
 * A page can have its own sub-pages (for example /admin/bookings/ZR-ABC123) by using <Routes>
 * inside it, because every route below also matches anything after it.
 */
export const STAFF = ["admin", "staff"];
export const ADMIN = ["admin"];

export const BRAND = { name: "Lumière Nail Spa", initial: "L" };

export const NAV = [
  {
    group: "Overview",
    items: [{ label: "Dashboard", to: "/admin", icon: LayoutGrid, end: true, file: "adminDashboard", roles: STAFF }],
  },
  {
    group: "Salon",
    items: [
      { label: "Bookings", to: "/admin/bookings", icon: CalendarDays, file: "BookingManager", roles: STAFF },
      { label: "Customers", to: "/admin/customers", icon: Users, file: "CustomerManager", roles: STAFF },
      { label: "Services", to: "/admin/services", icon: Sparkles, file: "ServiceManager", roles: ADMIN },
      { label: "Inspo gallery", to: "/admin/inspo", icon: ImageIcon, file: "InspoManager", roles: ADMIN },
    ],
  },
  {
    group: "Shop",
    items: [
      { label: "Products", to: "/admin/products", icon: Package, file: "ShopManager", roles: ADMIN },
      { label: "Orders", to: "/admin/orders", icon: ShoppingBag, file: "OrderManager", roles: STAFF },
    ],
  },
  {
    group: "Business",
    items: [
      { label: "Staff", to: "/admin/staff", icon: UserCog, file: "StaffManager", roles: ADMIN },
      { label: "Payments", to: "/admin/payments", icon: Wallet, file: "PaymentManager", roles: ADMIN },
      { label: "Reports", to: "/admin/reports", icon: BarChart3, file: "ReportManager", roles: ADMIN },
    ],
  },
];

// Sidebar footer links (not part of the main groups)
export const FOOTER_NAV = [
  { label: "Help centre", to: "/admin/help", icon: HelpCircle, file: "HelpCentre", roles: STAFF },
  { label: "Settings", to: "/admin/settings", icon: Settings, file: "SettingsManager", roles: ADMIN },
];

export const ALL_ITEMS = [...NAV.flatMap((g) => g.items), ...FOOTER_NAV];

export const canSee = (item, role) => !item.roles || item.roles.includes(role);