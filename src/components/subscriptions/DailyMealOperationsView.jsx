import React, { useState, useMemo, useEffect } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import {
  SLOT_CONFIG,
  MEAL_STATUS_CONFIG,
} from "./subscriptionConstants";
import {
  istToday,
  formatAllergies,
  resolveTodayMeals,
} from "./subscriptionHelpers";

export const DailyMealOperationsView = ({
  subscriptions = [],
  customerById = {},
  todaySelections = [],
  onUpdateMealStatus,
  onOpenDetails,
}) => {
  const [selectedSlot, setSelectedSlot] = useState("ALL");
  const [demandDate, setDemandDate] = useState(() => istToday());
  const [demandSelections, setDemandSelections] = useState([]);
  const [loadingDemand, setLoadingDemand] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let isMounted = true;
    if (demandDate === istToday()) {
      setDemandSelections(todaySelections);
      return;
    }
    async function loadDemandSelections() {
      setLoadingDemand(true);
      try {
        const q = query(
          collection(db, "subscriptionMealSelections"),
          where("date", "==", demandDate)
        );
        const snap = await getDocs(q);
        if (isMounted) {
          setDemandSelections(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }
      } catch (err) {
        console.warn("Could not load demand selections for date:", demandDate, err);
      } finally {
        if (isMounted) setLoadingDemand(false);
      }
    }
    loadDemandSelections();
    return () => { isMounted = false; };
  }, [demandDate, todaySelections]);

  const effectiveSelections = demandDate === istToday() ? todaySelections : demandSelections;

  // Aggregate all meal requirements for demandDate
  const aggregatedMeals = useMemo(() => {
    const list = [];
    subscriptions
      .filter((s) => s.status?.toLowerCase() === "active" && !s.isDeleted)
      .forEach((sub) => {
        const cust = customerById[sub.userId || sub.customerId];
        const allergies = formatAllergies(cust, sub);
        const resolved = resolveTodayMeals(sub, effectiveSelections, demandDate);

        resolved.forEach((m) => {
          list.push({
            subscriptionId: sub.id,
            customerId: sub.customerId || sub.userId,
            customerName: sub._customerName,
            customerPhone: sub._customerPhone,
            locality: sub.locality || sub.deliveryAddress?.locality || "Local Service Area",
            address: sub.deliveryAddress?.addressLine1 || "Customer Address",
            allergies,
            slotId: m.slotId,
            slotInfo: m.slotInfo,
            dishTitle: m.dishTitle,
            dishes: m.dishes,
            imageUrl: m.imageUrl,
            portion: m.portion || 1,
            isCustomerSelected: m.isCustomerSelected,
            isDefaultAssigned: m.isDefaultAssigned,
            isCustomized: m.isCustomized,
            customizationNote: m.customizationNote,
            isReplacement: m.isReplacement,
            replacedDishName: m.replacedDishName,
            dietaryType: m.dietaryType,
            status: m.status,
            statusLabel: m.statusLabel,
            deliveryTime: m.deliveryTime,
            deliveryStatus: m.deliveryStatus,
            confirmedAt: m.confirmedAt,
            subscription: sub,
          });
        });
      });

    return list;
  }, [subscriptions, customerById, effectiveSelections, demandDate]);

  // Filtered by slot and search
  const filteredMeals = useMemo(() => {
    return aggregatedMeals.filter((m) => {
      if (selectedSlot !== "ALL" && m.slotId !== selectedSlot.toLowerCase()) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        m.customerName.toLowerCase().includes(q) ||
        m.customerPhone.toLowerCase().includes(q) ||
        m.dishTitle.toLowerCase().includes(q) ||
        m.locality.toLowerCase().includes(q)
      );
    });
  }, [aggregatedMeals, selectedSlot, search]);

  // Summary Metrics
  const summary = useMemo(() => {
    const bySlot = { breakfast: 0, lunch: 0, snacks: 0, dinner: 0 };
    let vegCount = 0;
    let nonVegCount = 0;
    let customizedCount = 0;
    let allergyCount = 0;

    aggregatedMeals.forEach((m) => {
      if (bySlot[m.slotId] !== undefined) bySlot[m.slotId]++;
      if (m.dietaryType?.toLowerCase().includes("non")) nonVegCount++;
      else vegCount++;
      if (m.isCustomized || m.isReplacement) customizedCount++;
      if (m.allergies && m.allergies.length > 0) allergyCount++;
    });

    return {
      total: aggregatedMeals.length,
      bySlot,
      vegCount,
      nonVegCount,
      customizedCount,
      allergyCount,
    };
  }, [aggregatedMeals]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ── Kitchen Operations Header ── */}
      <div className="bg-white border border-[#E1E6E0] rounded-3xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F0F2EE]">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#245B43] text-2xl">skillet</span>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Daily Cloud Kitchen Operations Command
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Chef preparation batches, dish tickets, allergies, and delivery dispatch queue.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-500">Service Date:</label>
            <input
              type="date"
              value={demandDate}
              onChange={(e) => setDemandDate(e.target.value)}
              className="px-3 py-1.5 bg-[#FAF8F5] border border-[#E1E6E0] rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#245B43]"
            />
            {loadingDemand && (
              <span className="material-symbols-outlined text-xs text-[#245B43] animate-spin">
                progress_activity
              </span>
            )}
            <button
              onClick={() => setDemandDate(istToday())}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
            >
              Today
            </button>
          </div>
        </div>

        {/* ── Slot Demand Bento Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mt-4">
          {SLOT_CONFIG.map((slot) => {
            const count = summary.bySlot[slot.id] || 0;
            const isSelected = selectedSlot === slot.id.toUpperCase();
            return (
              <button
                key={slot.id}
                onClick={() => setSelectedSlot(isSelected ? "ALL" : slot.id.toUpperCase())}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? "bg-[#E8F3EE] border-[#245B43] ring-1 ring-[#245B43]/20 shadow-xs"
                    : "bg-[#FAF8F5] border-[#E1E6E0] hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{slot.foodIcon}</span>
                  <span className="text-2xl font-black text-slate-900 tabular-nums">{count}</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800 mt-2">{slot.label}</h4>
                <p className="text-[10px] text-slate-400 font-semibold">{slot.time}</p>
                <span className="inline-block mt-2 text-[10px] font-bold text-emerald-700">
                  {isSelected ? "Filter Applied ✓" : "Click to Filter"}
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Summary Counters Strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-[#F0F2EE] text-xs">
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">Pure Veg</span>
            <span className="text-base font-black text-emerald-900">{summary.vegCount} Meals</span>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">Non-Veg</span>
            <span className="text-base font-black text-amber-900">{summary.nonVegCount} Meals</span>
          </div>

          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800 block">Customized</span>
            <span className="text-base font-black text-purple-900">{summary.customizedCount} Orders</span>
          </div>

          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block">Allergy Alerts</span>
            <span className="text-base font-black text-rose-900">{summary.allergyCount} Subscribers</span>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-[#E1E6E0] rounded-2xl p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {["ALL", "BREAKFAST", "LUNCH", "SNACKS", "DINNER"].map((slot) => (
            <button
              key={slot}
              onClick={() => setSelectedSlot(slot)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                selectedSlot === slot
                  ? "bg-[#245B43] text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {slot === "ALL" ? "All Slots" : slot.charAt(0) + slot.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">search</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subscriber, dish, locality..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] text-xs font-semibold text-slate-800 outline-none focus:border-[#245B43]"
          />
        </div>
      </div>

      {/* ── Chef's Preparation Tickets Grid ── */}
      {filteredMeals.length === 0 ? (
        <div className="bg-white border border-[#E1E6E0] rounded-3xl p-16 text-center text-slate-400 space-y-2">
          <span className="material-symbols-outlined text-4xl block text-slate-300">restaurant</span>
          <p className="text-sm font-bold text-slate-700">No Meals Scheduled For This Filter</p>
          <p className="text-xs">Adjust your date or slot filter to view customer preparation tickets.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMeals.map((meal, idx) => {
            const statusCfg = MEAL_STATUS_CONFIG[meal.status] || MEAL_STATUS_CONFIG.scheduled;
            const hasAllergies = meal.allergies && meal.allergies.length > 0;

            return (
              <div
                key={idx}
                className="bg-white border border-[#E1E6E0] rounded-2xl p-4 shadow-xs space-y-3 flex flex-col justify-between hover:border-slate-300 transition"
              >
                <div>
                  {/* Ticket Header */}
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#F0F2EE]">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        {meal.customerName}
                      </h4>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <a href={`tel:${meal.customerPhone}`} className="text-emerald-700 font-bold hover:underline">
                          {meal.customerPhone}
                        </a>
                        <span>•</span>
                        <span className="truncate max-w-[120px]">{meal.locality}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F3EE] text-[#1E4D38] border border-[#A8D5BA]">
                        {meal.slotInfo.foodIcon} {meal.slotInfo.label}
                      </span>
                    </div>
                  </div>

                  {/* Verified Allergy Alert (Prominent) */}
                  {hasAllergies && (
                    <div className="my-2.5 p-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-bold flex items-center gap-2">
                      <span className="material-symbols-outlined text-rose-600 text-base">warning</span>
                      <div className="truncate">
                        <span className="text-[9px] uppercase tracking-wide text-rose-700 block">Allergy Notice</span>
                        <span className="font-extrabold text-rose-900">{meal.allergies.join(", ")}</span>
                      </div>
                    </div>
                  )}

                  {/* Dish Title & Portions */}
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-slate-200 space-y-2 my-2.5">
                    <div className="flex items-start gap-2.5">
                      {meal.imageUrl && (
                        <img
                          src={meal.imageUrl}
                          alt={meal.dishTitle}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-bold text-slate-900 text-xs truncate">
                            {meal.dishTitle}
                          </span>
                          <span className="text-xs font-black text-[#245B43] bg-white border border-slate-200 px-2 py-0.5 rounded-md shrink-0">
                            {meal.portion}x Portion
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          {meal.isCustomerSelected ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.2 rounded">
                              <span className="material-symbols-outlined text-[11px] text-emerald-600">verified</span>
                              Customer Confirmed
                            </span>
                          ) : meal.isDefaultAssigned ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                              <span className="material-symbols-outlined text-[11px]">auto_fix_normal</span>
                              Default Assigned
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                              <span className="material-symbols-outlined text-[11px]">schedule</span>
                              {meal.statusLabel || "Pending Choice"}
                            </span>
                          )}
                          {meal.dietaryType?.toLowerCase().includes("non") ? (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                              Non-Veg
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                              Pure Veg
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Customization Note */}
                    {meal.isCustomized && (
                      <p className="text-[11px] text-purple-800 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200 font-medium flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[13px] text-purple-600">tune</span>
                        <span>Customization: {meal.customizationNote}</span>
                      </p>
                    )}

                    {/* Replacement Note */}
                    {meal.isReplacement && (
                      <p className="text-[11px] text-indigo-800 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 font-medium flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[13px] text-indigo-600">sync_alt</span>
                        <span>Substituted: {meal.replacedDishName}</span>
                      </p>
                    )}
                  </div>

                  {/* Delivery Info */}
                  <div className="text-[11px] text-slate-500 flex items-center justify-between">
                    <span>Window: <strong className="text-slate-800">{meal.deliveryTime}</strong></span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusCfg.badge}`}>
                      {statusCfg.label}
                    </span>
                  </div>
                </div>

                {/* Footer Quick Action */}
                <div className="pt-2.5 border-t border-[#F0F2EE] flex items-center justify-between">
                  <button
                    onClick={() => onOpenDetails(meal.subscription)}
                    className="text-xs font-bold text-[#245B43] hover:underline"
                  >
                    View Subscription
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onUpdateMealStatus(meal, "preparing")}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] border border-blue-200 transition"
                    >
                      Cook
                    </button>
                    <button
                      onClick={() => onUpdateMealStatus(meal, "ready")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-200 transition"
                    >
                      Ready
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DailyMealOperationsView;
