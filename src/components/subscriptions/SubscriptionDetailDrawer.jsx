import React, { useState, useEffect, useRef } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../../firebase/firebaseConfig";
import {
  SLOT_CONFIG,
  STATUS_CONFIG,
  MEAL_STATUS_CONFIG,
} from "./subscriptionConstants";
import {
  inr,
  fmtDate,
  fmtDateTime,
  istToday,
  getPlanSnapshot,
  getSubscriptionSlots,
  calculateEntitlements,
  getCustomerType,
  getAttentionIndicators,
  formatAllergies,
  getWeekDays,
  resolveTodayMeals,
} from "./subscriptionHelpers";

export const SubscriptionDetailDrawer = ({
  subscription,
  customer,
  allSelections = [],
  todaySelections = [],
  auditLogs = [],
  open = false,
  onClose,
  onOpenSwitch,
  onOpenCancel,
  onOpenEdit,
  onTogglePause,
  isActing = false,
}) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [calendarWeekOffset, setCalendarWeekOffset] = useState(0);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResult, setDiagResult] = useState(null);
  const [diagError, setDiagError] = useState("");
  const [reconcileCategory, setReconcileCategory] = useState("AUTO_LEDGER");
  const [reconcileRef, setReconcileRef] = useState("");
  const [reconcileAmount, setReconcileAmount] = useState("");
  const [reconcileReason, setReconcileReason] = useState("");
  const [reconcileBusy, setReconcileBusy] = useState(false);
  const [reconcileStatus, setReconcileStatus] = useState("");
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !subscription) return null;

  const sub = subscription;
  const snapshot = getPlanSnapshot(sub);
  const purchasedSlots = getSubscriptionSlots(sub);
  const entitlements = calculateEntitlements(sub, allSelections);
  const custType = getCustomerType(sub, customer);
  const attentionFlags = getAttentionIndicators(sub, todaySelections, customer);
  const verifiedAllergies = formatAllergies(customer, sub);
  const todayMeals = resolveTodayMeals(sub, todaySelections);
  const weekDays = getWeekDays(new Date(), calendarWeekOffset);

  const statusKey = String(sub.status || "pending").toLowerCase();
  const statusCfg = STATUS_CONFIG[statusKey] || STATUS_CONFIG.pending;
  const paidKey = String(sub.paymentStatus || "").toLowerCase();
  const isPaid = ["paid", "verified", "success"].includes(paidKey);

  const tabs = [
    { id: "overview", label: "Overview", icon: "dashboard" },
    { id: "today", label: "Today's Meals", icon: "today", badge: todayMeals.length },
    { id: "calendar", label: "Meal Calendar", icon: "calendar_month" },
    { id: "preferences", label: "Preferences", icon: "person", badge: verifiedAllergies.length ? "⚠️" : null },
    { id: "delivery", label: "Delivery", icon: "local_shipping" },
    { id: "progress", label: "Progress", icon: "donut_large" },
    { id: "financials", label: "Payments & Refunds", icon: "payments" },
    { id: "audit", label: "Activity History", icon: "history", badge: auditLogs.length || null },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <aside
        ref={panelRef}
        className="fixed inset-y-0 right-0 z-50 w-full sm:w-[640px] md:w-[760px] bg-white border-l border-[#E1E6E0] shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
      >
        {/* ── Drawer Header ── */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#E1E6E0] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#245B43] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              {(sub._customerName || "C").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-slate-900 truncate">
                  {sub._customerName}
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusCfg.badge}`}>
                  {statusCfg.label}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isPaid ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`}>
                  {isPaid ? "Paid" : "Unpaid"}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${custType.badge}`}>
                  {custType.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Sub ID: {sub.id} • {sub._planTitle} ({snapshot.version || "v1.0"})
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white border border-transparent hover:border-[#E1E6E0] transition"
            title="Close (Esc)"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* ── Tab Navigation Strip ── */}
        <div className="px-6 bg-white border-b border-[#E1E6E0] flex items-center gap-1 overflow-x-auto shrink-0 scrollbar-none">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 text-xs font-bold whitespace-nowrap border-b-2 flex items-center gap-1.5 transition-colors ${
                  active
                    ? "border-[#245B43] text-[#245B43]"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge !== undefined && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold ${
                    active ? "bg-[#245B43] text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Scrollable Tab Body ── */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Attention Alerts */}
              {attentionFlags.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                    Operational Attention Items
                  </h4>
                  {attentionFlags.map((flag, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 ${
                        flag.urgent
                          ? "bg-rose-50 border-rose-200 text-rose-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <span className="material-symbols-outlined text-lg">{flag.icon}</span>
                      <div className="flex-1">
                        <p className="font-bold">{flag.label}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Verified Allergy Notice */}
              {verifiedAllergies.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-100 border border-rose-300 text-rose-950 font-bold flex items-start gap-3">
                  <span className="material-symbols-outlined text-rose-600 text-xl shrink-0">medical_services</span>
                  <div>
                    <h5 className="uppercase text-[10px] tracking-wider text-rose-800">
                      Verified Allergy & Dietary Warning
                    </h5>
                    <p className="text-sm font-extrabold text-rose-950 mt-0.5">
                      {verifiedAllergies.join(", ")}
                    </p>
                    <p className="text-[11px] text-rose-800 font-medium mt-1">
                      Kitchen chefs must prepare meals using dedicated sterile cookware and avoid cross-contamination.
                    </p>
                  </div>
                </div>
              )}

              {/* Subscription Overview Card */}
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-[#FAF8F5] space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Authoritative Plan Snapshot Terms
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Commercial Plan</span>
                    <span className="font-bold text-slate-900 text-xs">{sub._planTitle}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Plan Snapshot Version</span>
                    <span className="font-semibold text-slate-700 font-mono">{snapshot.version || "v1.0"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Price</span>
                    <span className="font-bold text-slate-900">{inr(sub._planPrice)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Start Date</span>
                    <span className="font-semibold text-slate-700">{fmtDate(sub.startDate)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">End / Expiry Date</span>
                    <span className="font-semibold text-slate-700">{fmtDate(sub.endDate)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Service Days</span>
                    <span className="font-semibold text-slate-700">{sub.availableDays || snapshot.availableDays || "Monday to Sunday"}</span>
                  </div>
                </div>
              </div>

              {/* Meal Slots Matrix */}
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                    Customer's Selected Meal Slots
                  </h4>
                  <span className="text-emerald-700 font-bold text-[11px]">
                    {purchasedSlots.length} of 4 slots active
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SLOT_CONFIG.map((slot) => {
                    const included = purchasedSlots.includes(slot.id);
                    return (
                      <div
                        key={slot.id}
                        className={`p-3 rounded-xl border text-center ${
                          included
                            ? "bg-[#E8F3EE] border-[#A8D5BA] text-[#1E4D38]"
                            : "bg-[#F7F8F6] border-slate-200 text-slate-400 opacity-60"
                        }`}
                      >
                        <div className="text-xl mb-1">{slot.foodIcon}</div>
                        <span className={`block font-bold text-xs ${included ? "text-[#1E4D38]" : "line-through text-slate-400"}`}>
                          {slot.label}
                        </span>
                        <span className="text-[10px] block text-slate-500 font-medium">{slot.time}</span>
                        <span className={`inline-block mt-1.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                          included ? "bg-[#245B43] text-white" : "bg-slate-200 text-slate-500"
                        }`}>
                          {included ? "Included" : "Not Included"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Customer Profile */}
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Customer Profile & Contact
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer Name</span>
                    <span className="font-bold text-slate-900">{sub._customerName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Mobile Phone</span>
                    <a href={`tel:${sub._customerPhone}`} className="font-bold text-[#245B43] hover:underline">
                      {sub._customerPhone}
                    </a>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer ID</span>
                    <span className="font-mono text-slate-600">{sub.customerId || sub.userId}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Locality</span>
                    <span className="font-semibold text-slate-700">{sub.locality || sub.deliveryAddress?.locality || "Not Specified"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Dietary Preference</span>
                    <span className="font-bold text-emerald-700">{sub.foodType || customer?.foodType || "Pure Veg"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Wallet Balance</span>
                    <span className="font-bold text-slate-900">{inr(customer?.walletBalance || customer?.wallet || 0)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TODAY'S MEALS */}
          {activeTab === "today" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#E1E6E0]">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Today's Meal Preparation & Dispatch Schedule</h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">Date: {istToday()} (Asia/Kolkata Service Window)</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {todayMeals.length} Scheduled Slots
                </span>
              </div>

              {todayMeals.map((meal) => {
                const statusCfg = MEAL_STATUS_CONFIG[meal.status] || MEAL_STATUS_CONFIG.scheduled;
                return (
                  <div
                    key={meal.slotId}
                    className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{meal.slotInfo.foodIcon || "🍲"}</span>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">{meal.slotInfo.label}</h4>
                          <span className="text-[10px] text-slate-400 font-semibold">{meal.deliveryTime || meal.slotInfo.time}</span>
                        </div>
                      </div>

                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusCfg.badge}`}>
                        <span className="material-symbols-outlined text-[13px]">{statusCfg.icon}</span>
                        {statusCfg.label}
                      </span>
                    </div>

                    {/* Dish & Items */}
                    <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">{meal.dishTitle}</span>
                        <span className="font-bold text-slate-500">Portion: {meal.portion}x</span>
                      </div>

                      {/* Items List */}
                      {Array.isArray(meal.dishes) && meal.dishes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {meal.dishes.map((d, i) => (
                            <span key={i} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                              • {d}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Customization Details */}
                    {meal.isCustomized && (
                      <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 flex items-center gap-2">
                        <span className="material-symbols-outlined text-purple-700 text-base">tune</span>
                        <div>
                          <span className="font-bold text-[10px] uppercase tracking-wider block">Customer Customization</span>
                          <span className="font-medium text-xs">{meal.customizationNote}</span>
                        </div>
                      </div>
                    )}

                    {/* Replacement Details */}
                    {meal.isReplacement && (
                      <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 flex items-center gap-2">
                        <span className="material-symbols-outlined text-indigo-700 text-base">sync_alt</span>
                        <div>
                          <span className="font-bold text-[10px] uppercase tracking-wider block">Customer Replaced Dish</span>
                          <span className="font-medium text-xs">Replaced with: {meal.replacedDishName}</span>
                        </div>
                      </div>
                    )}

                    {/* Status & Timing Footer */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                      <span>Prep Status: <strong className="text-slate-800">{meal.preparationStatus}</strong></span>
                      <span>Delivery Status: <strong className="text-slate-800">{meal.deliveryStatus}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: MEAL CALENDAR */}
          {activeTab === "calendar" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#E1E6E0]">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Weekly Customer Meal Calendar</h3>
                  <p className="text-[11px] text-slate-500">Review selected dishes, skips, and fulfillment across days.</p>
                </div>

                {/* Week Navigation */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCalendarWeekOffset(calendarWeekOffset - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
                    title="Previous Week"
                  >
                    <span className="material-symbols-outlined text-base">chevron_left</span>
                  </button>
                  <button
                    onClick={() => setCalendarWeekOffset(0)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      calendarWeekOffset === 0
                        ? "bg-[#245B43] text-white border-[#245B43]"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Current Week
                  </button>
                  <button
                    onClick={() => setCalendarWeekOffset(calendarWeekOffset + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
                    title="Next Week"
                  >
                    <span className="material-symbols-outlined text-base">chevron_right</span>
                  </button>
                </div>
              </div>

              {/* 7 Days Grid */}
              <div className="space-y-3">
                {weekDays.map((day) => {
                  const isSkipped = (sub.skippedDates || []).includes(day.dateStr);
                  const isPaused =
                    sub.status?.toLowerCase() === "paused" ||
                    (sub.pausedDates || []).includes(day.dateStr);

                  return (
                    <div
                      key={day.dateStr}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        day.isToday
                          ? "bg-[#E8F3EE]/50 border-[#245B43] ring-1 ring-[#245B43]/20"
                          : "bg-white border-[#E1E6E0]"
                      }`}
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                            day.isToday ? "bg-[#245B43] text-white" : "bg-slate-100 text-slate-700"
                          }`}>
                            {day.dayNumber}
                          </span>
                          <span className="font-bold text-slate-900 text-xs">
                            {day.dayName}, {day.dayNumber} {day.monthName}
                          </span>
                          {day.isToday && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider bg-[#245B43] text-white">
                              Today
                            </span>
                          )}
                        </div>

                        {isSkipped && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Skipped by Customer
                          </span>
                        )}
                        {isPaused && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            Service Paused
                          </span>
                        )}
                      </div>

                      {/* Day's Slots */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5">
                        {purchasedSlots.map((slotId) => {
                          const slotInfo = SLOT_CONFIG.find((s) => s.id === slotId);
                          const sel = allSelections.find((s) => s.date === day.dateStr && s.slot === slotId);
                          const confirmedDishName = sel?.mealName || sel?.mealNameSnapshot || sel?.dishName || sel?.name || "";
                          const isConfirmed = Boolean(confirmedDishName && !sel?.isDefaultAssigned);
                          const isDefault = Boolean(sel?.isDefaultAssigned);

                          return (
                            <div
                              key={slotId}
                              className="p-2.5 rounded-xl bg-[#FAF8F5] border border-slate-200/80 flex items-center justify-between text-[11px] gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="text-base">{slotInfo?.foodIcon || "🍲"}</span>
                                <div className="min-w-0 flex-1">
                                  <span className="font-bold text-slate-800 block text-[11px]">{slotInfo?.label}</span>
                                  <span className="text-[11px] font-semibold text-slate-900 truncate block">
                                    {confirmedDishName || "Chef's Standard Platter"}
                                  </span>
                                  {(sel?.customization || sel?.instructions || sel?.specialInstructions) && (
                                    <span className="text-[10px] text-purple-700 block truncate font-medium">
                                      Note: {sel.customization || sel.instructions || sel.specialInstructions}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${
                                isSkipped
                                  ? "bg-stone-100 text-stone-600 border-stone-200"
                                  : sel?.status === "delivered"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : isConfirmed
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                  : isDefault
                                  ? "bg-slate-100 text-slate-600 border-slate-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}>
                                {isSkipped
                                  ? "Skipped"
                                  : sel?.status === "delivered"
                                  ? "Delivered"
                                  : isConfirmed
                                  ? "Confirmed"
                                  : isDefault
                                  ? "Default Menu"
                                  : "Pending"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: PREFERENCES & ALLERGIES */}
          {activeTab === "preferences" && (
            <div className="space-y-4">
              {/* Allergy Warning */}
              {verifiedAllergies.length > 0 ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-rose-600 text-xl">warning</span>
                    <h4 className="font-black text-rose-900 text-sm">Active Allergy Notice</h4>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {verifiedAllergies.map((allergy, i) => (
                      <span key={i} className="px-3 py-1 rounded-xl bg-rose-600 text-white font-extrabold text-xs shadow-xs">
                        ⚠️ {allergy}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-rose-800 font-medium pt-1">
                    This notice is pulled directly from verified customer profile records and subscription medical entries.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-emerald-600 text-xl">check_circle</span>
                  <span>No verified medical allergies recorded for this customer.</span>
                </div>
              )}

              {/* Dietary Preferences Card */}
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  General Dietary Preferences
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Diet Preference</span>
                    <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                      {sub.foodType || customer?.foodType || "Pure Vegetarian"}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Spice Level</span>
                    <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                      {sub.spiceLevel || customer?.spiceLevel || "Medium"}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200 col-span-2">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer Special Instructions</span>
                    <p className="font-semibold text-slate-800 mt-1">
                      {sub.specialInstructions || customer?.specialInstructions || "No special instructions recorded."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: DELIVERY DETAILS */}
          {activeTab === "delivery" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Delivery Address & Locality
                </h4>
                <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-slate-200 space-y-2">
                  {(() => {
                    const addr = sub.deliveryAddress || sub.deliveryAddressSnapshot || customer?.defaultAddress || null;
                    const addressLine = addr?.addressLine || addr?.addressLine1 || addr?.street || "Registered Service Address";
                    const door = addr?.houseNumber ? `Door / Flat: ${addr.houseNumber}` : null;
                    const landmark = addr?.landmark ? `Landmark: ${addr.landmark}` : null;
                    const contact = addr?.contactName ? `${addr.contactName} (${addr.contactPhone || sub._customerPhone})` : null;
                    const instructions = addr?.deliveryInstructions || sub.deliveryInstructions || null;

                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2 font-bold text-slate-900 text-sm">
                          <span className="material-symbols-outlined text-emerald-600 text-lg shrink-0 mt-0.5">location_on</span>
                          <div>
                            <div className="flex items-center gap-2">
                              {addr?.label && (
                                <span className="text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  {addr.label}
                                </span>
                              )}
                              <span>{addressLine}</span>
                            </div>
                            {(door || landmark) && (
                              <p className="text-xs text-slate-600 font-medium mt-0.5">
                                {[door, landmark].filter(Boolean).join(" • ")}
                              </p>
                            )}
                          </div>
                        </div>

                        {contact && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-600 pl-6 font-semibold">
                            <span className="material-symbols-outlined text-slate-400 text-sm">person</span>
                            <span>Recipient: {contact}</span>
                          </div>
                        )}

                        {instructions && (
                          <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-1.5 mt-2">
                            <span className="material-symbols-outlined text-amber-700 text-sm shrink-0">info</span>
                            <span>Instructions: {instructions}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Delivery Partner Assignment */}
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Delivery Partner & Logistics
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Assigned Rider</span>
                    <span className="font-bold text-slate-900 mt-0.5 block">
                      {sub.deliveryPartnerName || sub.riderName || "Kitchen Route Rider"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Preferred Window</span>
                    <span className="font-bold text-[#245B43] mt-0.5 block">
                      {sub.deliverySlot || "Standard Window"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SUBSCRIPTION PROGRESS */}
          {activeTab === "progress" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Authoritative Entitlement Ledger
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200 text-center">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Purchased</span>
                    <span className="text-xl font-black text-slate-900 mt-1 block">{entitlements.totalPurchased}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Meals</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#E8F3EE] border border-[#A8D5BA] text-center">
                    <span className="text-[10px] text-[#1E4D38] font-bold uppercase block">Delivered</span>
                    <span className="text-xl font-black text-[#245B43] mt-1 block">{entitlements.delivered}</span>
                    <span className="text-[10px] text-[#1E4D38] font-semibold">{entitlements.completionPct}% Fulfilled</span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
                    <span className="text-[10px] text-amber-800 font-bold uppercase block">Skipped</span>
                    <span className="text-xl font-black text-amber-700 mt-1 block">{entitlements.skipped}</span>
                    <span className="text-[10px] text-amber-800 font-medium">Banked</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Remaining</span>
                    <span className="text-xl font-black text-slate-800 mt-1 block">{entitlements.remaining}</span>
                    <span className="text-[10px] text-slate-500 font-medium">{entitlements.remainingDays} days left</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: PAYMENTS & FINANCIALS */}
          {activeTab === "financials" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-[#E1E6E0] bg-white space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                  Financial Settlement Breakdown
                </h4>
                <div className="divide-y divide-slate-100 text-xs">
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-600 font-medium">Plan MRP / Base Price</span>
                    <span className="font-bold text-slate-900">{inr(sub.originalPrice || sub._planPrice)}</span>
                  </div>
                  {(sub.appliedCoupon || sub.couponCode || Number(sub.discountAmount || 0) > 0) && (
                    <div className="py-2.5 flex items-center justify-between text-emerald-700 bg-emerald-50/60 px-2 rounded-lg my-1">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm">local_offer</span>
                        <span className="font-bold uppercase font-mono">
                          {sub.appliedCoupon?.code || sub.couponCode || "PROMO"}
                        </span>
                        {sub.appliedCoupon?.discountType && (
                          <span className="text-[10px] text-emerald-600 font-medium">
                            ({sub.appliedCoupon.discountType === "percentage" ? `${sub.appliedCoupon.discountValue}% Off` : `Flat ₹${sub.appliedCoupon.discountValue}`})
                          </span>
                        )}
                      </div>
                      <span className="font-bold">
                        - {inr(sub.appliedCoupon?.discountRupees || sub.couponDiscountAmount || sub.discountAmount || 0)}
                      </span>
                    </div>
                  )}
                  <div className="py-2.5 flex items-center justify-between font-black text-sm">
                    <span className="text-slate-900">Total Net Amount Paid</span>
                    <span className="text-[#245B43]">
                      {inr(
                        sub.actualAmountPaidPaise != null
                          ? sub.actualAmountPaidPaise / 100
                          : (sub.finalPricePaise != null
                              ? sub.finalPricePaise / 100
                              : Math.max(0, sub._planPrice - (sub.discountAmount || sub.appliedCoupon?.discountRupees || 0)))
                      )}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-600 font-medium">Payment Mode</span>
                    <span className="font-bold uppercase text-slate-800">{sub.paymentMode || sub.paymentMethod || (sub.actualAmountPaidPaise === 0 ? "Promotional (Zero-Payable)" : "Razorpay Online")}</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-600 font-medium">Transaction Reference</span>
                    <span className="font-mono text-slate-600">{sub.paymentReference || sub.razorpayPaymentId || (sub.actualAmountPaidPaise === 0 ? "ZERO_PAYABLE_PROMO" : "TXN_VERIFIED")}</span>
                  </div>
                  {sub.refundStatus && (
                    <div className="py-2.5 flex items-center justify-between bg-sky-50 px-2 rounded-lg font-bold">
                      <span className="text-sky-900">Refund Status: {sub.refundStatus}</span>
                      <span className="text-sky-900">{inr(sub.refundAmount || sub.price)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Evidence & Administrative Reconciliation */}
              <div className="rounded-2xl border border-[#E1E6E0] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">
                      Payment Evidence & Snapshot Integrity
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {sub.purchaseSnapshot || typeof sub.actualAmountPaidPaise === "number"
                        ? "Authoritative payment snapshot present."
                        : "Missing authoritative payment snapshot — requires diagnosis or reconciliation."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={diagLoading}
                    onClick={async () => {
                      setDiagLoading(true);
                      setDiagError("");
                      setReconcileStatus("");
                      try {
                        const fn = httpsCallable(getFunctions(app), "adminDiagnoseSubscriptionPayment");
                        const res = await fn({ subscriptionId: sub.id });
                        setDiagResult(res.data);
                      } catch (err) {
                        setDiagError(err.message || "Diagnostic failed.");
                      } finally {
                        setDiagLoading(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    {diagLoading ? "Diagnosing..." : "Diagnose Evidence"}
                  </button>
                </div>

                {diagError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {diagError}
                  </div>
                )}

                {diagResult && (
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Resolution Status:</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${diagResult.resolveResult?.success ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {diagResult.resolveResult?.success
                          ? `Verified (${diagResult.resolveResult.source})`
                          : (diagResult.resolveResult?.reason || "RECONCILIATION_REQUIRED")}
                      </span>
                    </div>
                    {diagResult.missingFields?.length > 0 && (
                      <div className="text-[11px] text-rose-700">
                        Missing Fields: <span className="font-mono">{diagResult.missingFields.join(", ")}</span>
                      </div>
                    )}
                    {diagResult.recoveryPreview?.recovered && (
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        Recoverable Evidence Found: {inr(diagResult.recoveryPreview.paidPaise / 100)} via {diagResult.recoveryPreview.source}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <div className="font-bold text-slate-800 text-[11px]">Authorized Reconciliation</div>
                      <select
                        value={reconcileCategory}
                        onChange={(e) => setReconcileCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="AUTO_LEDGER">Auto-Recover from Backend Ledger / Gateway</option>
                        <option value="RAZORPAY_VERIFIED">Verify via Razorpay Payment ID</option>
                        <option value="MANUAL_VERIFIED">Verified Manual Payment (UTR / Receipt)</option>
                        <option value="COMPLIMENTARY_VERIFIED">Complimentary Assignment (₹0 Paid)</option>
                        <option value="PROMOTIONAL_ZERO">Promotional Zero-Payable (₹0 Paid)</option>
                      </select>

                      {(reconcileCategory === "RAZORPAY_VERIFIED" || reconcileCategory === "MANUAL_VERIFIED") && (
                        <input
                          type="text"
                          value={reconcileRef}
                          onChange={(e) => setReconcileRef(e.target.value)}
                          placeholder={reconcileCategory === "RAZORPAY_VERIFIED" ? "Razorpay Payment ID (pay_...)" : "Bank UTR / Receipt Reference (>= 6 chars)"}
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      )}

                      {reconcileCategory === "MANUAL_VERIFIED" && (
                        <input
                          type="number"
                          value={reconcileAmount}
                          onChange={(e) => setReconcileAmount(e.target.value)}
                          placeholder="Verified Paid Amount (INR)"
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      )}

                      <input
                        type="text"
                        value={reconcileReason}
                        onChange={(e) => setReconcileReason(e.target.value)}
                        placeholder="Mandatory admin reason (>= 10 characters)"
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />

                      <button
                        type="button"
                        disabled={reconcileBusy || reconcileReason.trim().length < 10}
                        onClick={async () => {
                          setReconcileBusy(true);
                          setReconcileStatus("");
                          setDiagError("");
                          try {
                            const fn = httpsCallable(getFunctions(app), "adminReconcileSubscriptionPayment");
                            const res = await fn({
                              subscriptionId: sub.id,
                              reconciliationCategory: reconcileCategory,
                              transactionReference: reconcileRef.trim(),
                              verifiedPaidRupees: reconcileAmount ? Number(reconcileAmount) : undefined,
                              reason: reconcileReason.trim(),
                            });
                            setReconcileStatus(`Reconciled (${inr((res.data?.actualAmountPaidPaise || 0) / 100)}) via ${res.data?.source}`);
                          } catch (err) {
                            setDiagError(err.message || "Reconciliation failed.");
                          } finally {
                            setReconcileBusy(false);
                          }
                        }}
                        className="w-full py-2 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white font-bold text-xs transition disabled:opacity-50"
                      >
                        {reconcileBusy ? "Reconciling..." : "Confirm Authorized Reconciliation"}
                      </button>

                      {reconcileStatus && (
                        <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                          {reconcileStatus}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: ACTIVITY HISTORY (AUDIT LOGS) */}
          {activeTab === "audit" && (
            <div className="space-y-3">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                Subscription Governance & Audit Trail
              </h4>
              {auditLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <span className="material-symbols-outlined text-3xl block text-slate-300 mb-1">history_toggle_off</span>
                  No administrative events recorded for this subscription.
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200 text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-slate-900">{log.action || log.event || "Audit Event"}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{fmtDateTime(log.timestamp)}</span>
                      </div>
                      <p className="text-slate-600 font-medium">{log.reason || log.description || "Administrative change"}</p>
                      <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-200">
                        Actor: {log.actor || log.updatedBy || "System Admin"}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Drawer Sticky Footer Actions ── */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-t border-[#E1E6E0] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {["active", "paused"].includes(statusKey) && (
              <button
                onClick={() => { onClose(); onOpenSwitch(sub); }}
                className="px-3.5 py-2 rounded-xl border border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-bold transition flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">swap_horiz</span>
                Switch Plan
              </button>
            )}

            <button
              onClick={() => { onClose(); onOpenEdit(sub); }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold transition flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">edit</span>
              Edit Plan
            </button>

            {statusKey === "active" && (
              <button
                disabled={isActing}
                onClick={() => onTogglePause(sub, "Paused")}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition disabled:opacity-50"
              >
                Pause Deliveries
              </button>
            )}

            {statusKey === "paused" && (
              <button
                disabled={isActing}
                onClick={() => onTogglePause(sub, "Active")}
                className="px-3.5 py-2 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white font-bold transition disabled:opacity-50"
              >
                Resume Deliveries
              </button>
            )}

            {["active", "paused", "pending"].includes(statusKey) && (
              <button
                onClick={() => { onClose(); onOpenCancel(sub); }}
                className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold transition"
              >
                Cancel & Refund
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 transition"
          >
            Close Panel
          </button>
        </div>
      </aside>
    </div>
  );
};

export default SubscriptionDetailDrawer;
