import React, { useEffect, useState, useMemo } from "react";
import { useLocation, Link } from "react-router-dom";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import { db, isFirebaseConfigured } from "../firebase/firebaseConfig";
import { doc, onSnapshot, updateDoc, serverTimestamp } from "firebase/firestore";
import { NAV_GROUPS } from "./SideNavBar";

export const TopNavBar = ({ searchPlaceholder = "Search orders, customers, meal plans... (Ctrl + K)" }) => {
  const { sidebarCollapsed, toggleSearch, addToast } = useUiStore();
  const { user } = useAuthStore();
  const location = useLocation();

  // 1. Live Asia/Kolkata Clock (IST)
  const [istTime, setIstTime] = useState("");
  useEffect(() => {
    const updateTime = () => {
      try {
        const now = new Date();
        const formatter = new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        });
        setIstTime(formatter.format(now));
      } catch (err) {
        setIstTime(new Date().toLocaleTimeString());
      }
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Kitchen Operating Status (Firestore appSettings/general.storeOpen)
  const [kitchenOnline, setKitchenOnline] = useState(true);
  const [updatingKitchen, setUpdatingKitchen] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || import.meta.env.VITE_ENABLE_MOCK_DATA === "true") {
      return;
    }
    const unsub = onSnapshot(
      doc(db, "appSettings", "general"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setKitchenOnline(data.storeOpen ?? true);
        }
      },
      (err) => {
        console.warn("TopNavBar: kitchen status listener error:", err.message);
      }
    );
    return () => unsub();
  }, []);

  const handleToggleKitchen = async () => {
    if (updatingKitchen) return;
    const nextState = !kitchenOnline;
    setUpdatingKitchen(true);

    if (import.meta.env.VITE_ENABLE_MOCK_DATA === "true" || !isFirebaseConfigured) {
      setKitchenOnline(nextState);
      setUpdatingKitchen(false);
      addToast?.(
        nextState ? "Kitchen is now ONLINE (accepting orders)." : "Kitchen is now OFFLINE (paused).",
        nextState ? "success" : "warning"
      );
      return;
    }

    try {
      await updateDoc(doc(db, "appSettings", "general"), {
        storeOpen: nextState,
        updatedAt: serverTimestamp(),
      });
      setKitchenOnline(nextState);
      addToast?.(
        nextState ? "Kitchen is ONLINE. Accepting customer orders." : "Kitchen is OFFLINE. Store paused.",
        nextState ? "success" : "warning"
      );
    } catch (err) {
      console.error("TopNavBar: failed to toggle kitchen status:", err);
      addToast?.("Failed to update kitchen status: " + err.message, "error");
    } finally {
      setUpdatingKitchen(false);
    }
  };

  // 3. Dynamic Breadcrumbs Resolution
  const breadcrumbs = useMemo(() => {
    const currentPath = location.pathname;
    if (currentPath === "/" || currentPath === "/dashboard") {
      return [{ label: "Overview", to: "/dashboard" }, { label: "Dashboard", to: "/dashboard" }];
    }

    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) => item.to === currentPath);
      if (match) {
        return [
          { label: group.title, to: group.items[0]?.to || currentPath },
          { label: match.label, to: match.to },
        ];
      }
    }

    const segments = currentPath.split("/").filter(Boolean);
    return segments.map((seg, idx) => {
      const formatted = seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const to = "/" + segments.slice(0, idx + 1).join("/");
      return { label: formatted, to };
    });
  }, [location.pathname]);

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 flex h-16 items-center justify-between border-b border-[#E1E6E0] bg-white/95 pl-16 pr-4 backdrop-blur-md transition-[padding,left] duration-200 sm:pr-6 lg:pl-6 ${
        sidebarCollapsed ? "lg:left-[72px]" : "lg:left-[248px]"
      }`}
    >
      {/* Left: Breadcrumbs & Quick Search Trigger */}
      <div className="flex items-center gap-4 flex-1 min-w-0 mr-4">
        {/* Breadcrumb Path */}
        <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 text-xs text-[#657067] shrink-0">
          <Link to="/dashboard" className="hover:text-[#245B43] transition-colors flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px] text-[#929A93]">home</span>
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.to + idx}>
              <span className="material-symbols-outlined text-[13px] text-[#929A93]">chevron_right</span>
              {idx === breadcrumbs.length - 1 ? (
                <span className="font-semibold text-[#202820] truncate max-w-[150px]">
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.to} className="hover:text-[#245B43] transition-colors truncate max-w-[130px]">
                  {crumb.label}
                </Link>
              )}
            </React.Fragment>
          ))}
        </nav>

        {/* Global Search Bar */}
        <div
          onClick={toggleSearch}
          className="flex-grow max-w-md relative flex items-center cursor-pointer group"
        >
          <span className="material-symbols-outlined absolute left-3.5 text-[#929A93] group-hover:text-[#245B43] transition-colors" style={{ fontSize: "18px" }}>
            search
          </span>
          <div className="w-full bg-[#F1F3F0] hover:bg-[#E8ECE6] border border-[#E1E6E0] rounded-xl pl-9 pr-10 py-1.5 text-xs text-[#657067] font-medium transition-all flex items-center justify-between shadow-2xs">
            <span className="truncate">{searchPlaceholder}</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white text-[#657067] border border-[#E1E6E0] rounded shadow-2xs font-semibold">
              ⌘K
            </kbd>
          </div>
        </div>
      </div>

      {/* Right: Operational Controls & Admin Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Asia/Kolkata Live Clock */}
        <div
          title="Indian Standard Time (Asia/Kolkata)"
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F3F0] border border-[#E1E6E0] text-[11px] font-mono font-medium text-[#202820]"
        >
          <span className="material-symbols-outlined text-[15px] text-[#245B43]">schedule</span>
          <span>{istTime || "--:--:--"}</span>
          <span className="text-[9px] text-[#929A93] font-sans uppercase font-bold tracking-wider">IST</span>
        </div>

        {/* Kitchen Status Toggle */}
        <button
          onClick={handleToggleKitchen}
          disabled={updatingKitchen}
          title={kitchenOnline ? "Kitchen is Online: Click to pause incoming orders" : "Kitchen is Offline: Click to resume operations"}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all shadow-2xs ${
            kitchenOnline
              ? "bg-[#EAF3EC] border-[#245B43]/20 text-[#245B43] hover:bg-[#EAF3EC]/80"
              : "bg-[#FEF3C7] border-[#B45309]/20 text-[#B45309] hover:bg-[#FEF3C7]/80 animate-pulse"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              kitchenOnline ? "bg-[#245B43]" : "bg-[#B45309]"
            }`}
          />
          <span className="material-symbols-outlined text-[14px]">
            {kitchenOnline ? "storefront" : "door_front"}
          </span>
          <span className="hidden sm:inline">
            {updatingKitchen ? "Updating..." : kitchenOnline ? "Kitchen Online" : "Kitchen Paused"}
          </span>
        </button>

        {/* Command Search Shortcut Button */}
        <button
          onClick={toggleSearch}
          className="p-1.5 rounded-xl text-[#657067] hover:text-[#245B43] hover:bg-[#F1F3F0] transition-all"
          title="Open Command Palette (Ctrl+K)"
        >
          <span className="material-symbols-outlined text-[18px]">terminal</span>
        </button>

        <div className="h-6 w-px bg-[#E1E6E0] mx-0.5"></div>

        {/* User Profile Info */}
        <div className="flex items-center gap-2 py-1 px-2 rounded-xl bg-[#F1F3F0] border border-[#E1E6E0]">
          <div className="w-7 h-7 rounded-lg bg-[#245B43] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
            {user?.displayName ? user.displayName.charAt(0) : "A"}
          </div>
          <div className="hidden lg:flex flex-col items-start text-left">
            <span className="text-xs font-bold text-[#202820] leading-tight">
              {user?.displayName || "Admin User"}
            </span>
            <span className="text-[9px] text-[#245B43] font-bold tracking-wide uppercase">
              {user?.role || "Super Admin"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopNavBar;
