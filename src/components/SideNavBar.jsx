import React, { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import { useOrderStore } from "../store/orderStore";
import { stageOf, STAGE } from "../lib/orderStages";
import logoImg from "../assets/logo.jpg";

/**
 * HomBites Admin V2 — Signature Light Edition Sidebar
 * 
 * Elegant, light-themed, information-rich navigation.
 * No dark panels, no heavy shadows. Crisp 1px borders, forest green brand accents,
 * and clear operational badge counts.
 */

export const NAV_GROUPS = [
  {
    id: "overview",
    title: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: "space_dashboard" },
      { to: "/live-command", label: "Live Command Center", icon: "radar" },
    ],
  },
  {
    id: "operations",
    title: "Operations",
    items: [
      { to: "/orders", label: "Orders", icon: "receipt_long", badge: "activeOrders" },
      { to: "/delivery-tracking", label: "Delivery Tracking", icon: "share_location" },
      { to: "/delivery-partners", label: "Delivery Partners", icon: "two_wheeler" },
    ],
  },
  {
    id: "food-subscriptions",
    title: "Food & Subscriptions",
    items: [
      { to: "/menu", label: "Menu", icon: "restaurant_menu" },
      { to: "/categories", label: "Categories", icon: "category" },
      { to: "/diet-foods", label: "Diet Foods", icon: "nutrition" },
      { to: "/diet-categories", label: "Diet Categories", icon: "eco" },
      { to: "/subscription-plans", label: "Subscription Plans", icon: "card_membership" },
      { to: "/subscriptions", label: "Subscriptions", icon: "event_repeat" },
      { to: "/meal-plans", label: "Meal Menus", icon: "calendar_month" },
      { to: "/nutrition", label: "Nutrition", icon: "monitor_heart" },
    ],
  },
  {
    id: "customers-growth",
    title: "Customers & Growth",
    items: [
      { to: "/customers", label: "Customers", icon: "group" },
      { to: "/coupons", label: "Coupons", icon: "confirmation_number" },
      { to: "/deals", label: "Deals", icon: "sell" },
      { to: "/reviews", label: "Reviews", icon: "reviews" },
      { to: "/theme-studio", label: "Creative Studio", icon: "palette" },
      { to: "/push-campaigns", label: "Push Campaigns", icon: "campaign" },
      { to: "/banners", label: "Banners", icon: "view_carousel" },
      { to: "/diet-offers-banners", label: "Diet Offers", icon: "local_offer" },
      { to: "/promo-cards", label: "Promo Cards", icon: "style" },
      { to: "/media-library", label: "Media Library", icon: "perm_media" },
    ],
  },
  {
    id: "finance",
    title: "Finance & Analytics",
    items: [
      { to: "/wallet", label: "Wallet & Payments", icon: "account_balance_wallet" },
      { to: "/reports", label: "Reports", icon: "summarize" },
      { to: "/analytics", label: "Analytics", icon: "monitoring" },
    ],
  },
  {
    id: "business-mgmt",
    title: "Business Management",
    items: [
      { to: "/support", label: "Support", icon: "support_agent" },
      { to: "/service-areas", label: "Service Areas", icon: "pin_drop" },
      { to: "/security", label: "Security & Staff", icon: "shield" },
      { to: "/security-settings", label: "Security Settings", icon: "admin_panel_settings" },
      { to: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

const COLLAPSED_KEY = "hombites.nav.collapsedGroups.v2";

export const SideNavBar = () => {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();
  const { user, logout } = useAuthStore();
  const { orders } = useOrderStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);

  const [folded, setFolded] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "[]"));
    } catch {
      return new Set();
    }
  });

  const toggleGroup = (id) => {
    setFolded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      } catch { /* ignore storage errors */ }
      return next;
    });
  };

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // Derived live active orders count
  const badges = useMemo(() => {
    const waiting = (orders || []).filter((o) => {
      const st = stageOf(o);
      return st === STAGE.ORDERS || st === STAGE.PREPARING || st === STAGE.READY;
    }).length;
    return { activeOrders: waiting };
  }, [orders]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const railWidth = sidebarCollapsed ? "w-[72px]" : "w-[248px]";

  const nav = (
    <nav
      aria-label="Primary"
      className={`flex h-full flex-col border-r border-[#E1E6E0] bg-[#FFFFFF] ${railWidth} transition-[width] duration-200 select-none shadow-[1px_0_3px_rgba(32,40,32,0.02)]`}
    >
      {/* ── Brand Header ─────────────────────────────────────────────── */}
      <div className={`flex h-16 shrink-0 items-center gap-2.5 border-b border-[#E1E6E0] px-4 ${sidebarCollapsed ? "justify-center px-0" : ""}`}>
        <img
          src={logoImg}
          alt="HomBites"
          className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-[#245B43]/20 shadow-xs"
        />
        {!sidebarCollapsed && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p
                className="truncate text-[15px] font-bold tracking-tight text-[#202820]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                HomBites
              </p>
              <span className="rounded bg-[#EAF3EC] px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider text-[#245B43]">
                Admin
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${orders?.length ? "bg-[#2E7D32]" : "bg-[#929A93]"}`} />
              <span className="text-[10px] font-medium text-[#657067]">
                {orders?.length ? "Live Operations" : "Ready"}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Navigation Groups ────────────────────────────────────────── */}
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {NAV_GROUPS.map((group) => {
          const isFolded = folded.has(group.id) && !sidebarCollapsed;
          return (
            <div key={group.id} className="mb-2">
              {!sidebarCollapsed ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isFolded}
                  className="flex w-full items-center justify-between px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#929A93] outline-none transition-colors hover:text-[#202820]"
                >
                  <span>{group.title}</span>
                  <span className={`material-symbols-outlined text-[14px] transition-transform duration-150 ${isFolded ? "-rotate-90" : ""}`}>
                    expand_more
                  </span>
                </button>
              ) : (
                <div className="mx-2 my-2 border-t border-[#E1E6E0]" aria-hidden="true" />
              )}

              {!isFolded && (
                <ul className="mt-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    const count = item.badge ? badges[item.badge] : 0;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          title={sidebarCollapsed ? item.label : undefined}
                          aria-label={sidebarCollapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            [
                              "group relative flex items-center gap-2.5 text-[13px] rounded-lg outline-none transition-all duration-150",
                              sidebarCollapsed ? "justify-center py-2" : "py-1.5 pl-3 pr-2.5",
                              isActive
                                ? "bg-[#EAF3EC] font-semibold text-[#245B43] shadow-2xs"
                                : "font-medium text-[#657067] hover:bg-[#F1F3F0] hover:text-[#202820]",
                              "focus-visible:ring-1 focus-visible:ring-[#245B43]",
                            ].join(" ")
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && !sidebarCollapsed && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#245B43]"
                                />
                              )}
                              <span
                                className="material-symbols-outlined shrink-0 transition-colors"
                                style={{
                                  fontSize: "19px",
                                  color: isActive ? "#245B43" : undefined,
                                  fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                                }}
                              >
                                {item.icon}
                              </span>

                              {!sidebarCollapsed && (
                                <span className="flex-1 truncate">{item.label}</span>
                              )}

                              {count > 0 && (
                                sidebarCollapsed ? (
                                  <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[#245B43] ring-2 ring-white" />
                                ) : (
                                  <span className="rounded-full bg-[#EAF3EC] border border-[#245B43]/20 px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-[#245B43]">
                                    {count}
                                  </span>
                                )
                              )}
                            </>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* ── User Session Footer ──────────────────────────────────────── */}
      <div className="shrink-0 border-t border-[#E1E6E0] p-2 bg-[#FAF8F5]">
        {!sidebarCollapsed ? (
          <div className="flex items-center gap-2 rounded-lg bg-white p-2 border border-[#E1E6E0] shadow-2xs">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#EAF3EC] text-[11px] font-bold text-[#245B43] border border-[#245B43]/20"
              aria-hidden="true"
            >
              {(user?.displayName || user?.email || "A").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-[#202820]">
                {user?.displayName || "Admin User"}
              </p>
              <p className="truncate text-[10px] font-medium text-[#657067]">
                {user?.role || "Operations"}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out of HomBites"
              aria-label="Sign out"
              className="shrink-0 rounded-md p-1.5 text-[#657067] outline-none transition-colors hover:bg-[#FFEBEE] hover:text-[#C62828] focus-visible:ring-1 focus-visible:ring-[#C62828]"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
            </button>
          </div>
        ) : (
          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex w-full items-center justify-center rounded-lg p-2 text-[#657067] outline-none transition-colors hover:bg-[#FFEBEE] hover:text-[#C62828]"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        )}

        <button
          onClick={toggleSidebar}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          className="mt-1.5 flex w-full items-center justify-center rounded-md p-1.5 text-[#929A93] outline-none transition-colors hover:bg-[#F1F3F0] hover:text-[#202820]"
        >
          <span className="material-symbols-outlined text-[18px]">
            {sidebarCollapsed ? "chevron_right" : "chevron_left"}
          </span>
        </button>
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar rail */}
      <div className="fixed left-0 top-0 z-50 hidden h-screen lg:block">{nav}</div>

      {/* Mobile trigger */}
      <button
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
        className="fixed left-3 top-3 z-40 rounded-lg border border-[#E1E6E0] bg-white p-2 text-[#202820] shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-[#245B43] lg:hidden"
      >
        <span className="material-symbols-outlined text-[20px]">menu</span>
      </button>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden animate-fade-in">
          <button
            aria-label="Close navigation"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 cursor-default bg-[#202820]/30 backdrop-blur-2xs"
          />
          <div className="relative h-full w-[248px] shadow-xl animate-slide-up">{nav}</div>
        </div>
      )}
    </>
  );
};

export default SideNavBar;
