import React from "react";
import { inr } from "./subscriptionHelpers";

export const SubscriptionKpiOverview = ({
  metrics = {},
  activeFilter = "ALL",
  onSelectFilter,
}) => {
  const cards = [
    {
      id: "ACTIVE",
      title: "Active Subscriptions",
      value: metrics.activeCount ?? 0,
      sub: "Receiving daily meals",
      icon: "local_dining",
      tone: "text-emerald-700 bg-emerald-500/10",
      borderTone: "hover:border-emerald-500",
    },
    {
      id: "TODAY_MEALS",
      title: "Today's Meals",
      value: metrics.todayScheduledMeals ?? 0,
      sub: "Total dishes today",
      icon: "restaurant",
      tone: "text-[#245B43] bg-[#245B43]/10",
      borderTone: "hover:border-[#245B43]",
    },
    {
      id: "SLOT_BREAKFAST",
      title: "Breakfast Demand",
      value: metrics.breakfastDemand ?? 0,
      sub: "7:00 – 9:30 AM",
      icon: "wb_twilight",
      tone: "text-amber-700 bg-amber-500/10",
      borderTone: "hover:border-amber-500",
    },
    {
      id: "SLOT_LUNCH",
      title: "Lunch Demand",
      value: metrics.lunchDemand ?? 0,
      sub: "12:00 – 2:30 PM",
      icon: "sunny",
      tone: "text-amber-800 bg-amber-600/10",
      borderTone: "hover:border-amber-600",
    },
    {
      id: "SLOT_SNACKS",
      title: "Snacks Demand",
      value: metrics.snacksDemand ?? 0,
      sub: "4:30 – 6:30 PM",
      icon: "coffee",
      tone: "text-indigo-700 bg-indigo-500/10",
      borderTone: "hover:border-indigo-500",
    },
    {
      id: "SLOT_DINNER",
      title: "Dinner Demand",
      value: metrics.dinnerDemand ?? 0,
      sub: "7:30 – 10:00 PM",
      icon: "dark_mode",
      tone: "text-purple-700 bg-purple-500/10",
      borderTone: "hover:border-purple-500",
    },
    {
      id: "CUSTOMIZED_TODAY",
      title: "Customized Today",
      value: metrics.customizedTodayCount ?? 0,
      sub: "Substitutions & notes",
      icon: "tune",
      tone: "text-purple-800 bg-purple-600/10",
      borderTone: "hover:border-purple-600",
    },
    {
      id: "PENDING_SELECTION",
      title: "Pending Selection",
      value: metrics.pendingSelectionCount ?? 0,
      sub: "Awaiting customer choice",
      icon: "edit_calendar",
      tone: "text-amber-700 bg-amber-500/10",
      borderTone: "hover:border-amber-500",
    },
    {
      id: "PAUSED",
      title: "Paused / Banked",
      value: metrics.pausedCount ?? 0,
      sub: "Deliveries on hold",
      icon: "pause_circle",
      tone: "text-slate-700 bg-slate-500/10",
      borderTone: "hover:border-slate-500",
    },
    {
      id: "EXPIRING_SOON",
      title: "Expiring in ≤7 Days",
      value: metrics.expiringSoonCount ?? 0,
      sub: "Approaching renewal",
      icon: "hourglass_bottom",
      tone: "text-rose-700 bg-rose-500/10",
      borderTone: "hover:border-rose-500",
    },
    {
      id: "PENDING_REFUNDS",
      title: "Pending Refunds",
      value: metrics.pendingRefundCount ?? 0,
      sub: "Prorated settlements",
      icon: "currency_rupee",
      tone: "text-sky-700 bg-sky-500/10",
      borderTone: "hover:border-sky-500",
    },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
          Operational Command Metrics (Click any metric to filter)
        </h3>
        {activeFilter !== "ALL" && (
          <button
            onClick={() => onSelectFilter("ALL")}
            className="text-xs font-bold text-[#245B43] hover:underline flex items-center gap-1"
          >
            <span>Reset Active Filter</span>
            <span className="material-symbols-outlined text-sm">filter_alt_off</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {cards.map((card) => {
          const isSelected = activeFilter === card.id;
          return (
            <button
              key={card.id}
              onClick={() => onSelectFilter(isSelected ? "ALL" : card.id)}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-150 flex flex-col justify-between ${
                isSelected
                  ? "bg-[#E8F3EE] border-[#245B43] ring-2 ring-[#245B43]/20 shadow-xs"
                  : `bg-white border-[#E1E6E0] ${card.borderTone} shadow-2xs hover:shadow-xs`
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate max-w-[100px]">
                  {card.title}
                </span>
                <div className={`w-6 h-6 rounded-lg ${card.tone} flex items-center justify-center shrink-0`}>
                  <span className="material-symbols-outlined text-sm">{card.icon}</span>
                </div>
              </div>

              <div className="mt-2">
                <p className="text-xl font-black text-slate-900 tracking-tight tabular-nums">
                  {card.value}
                </p>
                <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                  {card.sub}
                </p>
              </div>

              {isSelected && (
                <span className="mt-2 text-[9px] font-black text-[#245B43] uppercase tracking-wider block">
                  Active Filter ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SubscriptionKpiOverview;
