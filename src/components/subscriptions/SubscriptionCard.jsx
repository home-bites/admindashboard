import React, { useState } from "react";
import {
  SLOT_CONFIG,
  STATUS_CONFIG,
  MEAL_STATUS_CONFIG,
} from "./subscriptionConstants";
import {
  inr,
  fmtDate,
  fmtDateTime,
  getPlanSnapshot,
  getSubscriptionSlots,
  calculateEntitlements,
  getCustomerType,
  getAttentionIndicators,
  formatAllergies,
  getNextScheduledDelivery,
  resolveTodayMeals,
} from "./subscriptionHelpers";

export const SubscriptionCard = ({
  subscription,
  customer,
  todaySelections = [],
  allSelections = [],
  onOpenDetails,
  onOpenCalendar,
  onOpenEdit,
  onOpenSwitch,
  onOpenCancel,
  onOpenAudit,
  onTogglePause,
  isActing = false,
}) => {
  const [showTodaySchedule, setShowTodaySchedule] = useState(true);
  const [copiedId, setCopiedId] = useState(false);

  const sub = subscription;
  const snapshot = getPlanSnapshot(sub);
  const purchasedSlots = getSubscriptionSlots(sub);
  const entitlements = calculateEntitlements(sub, allSelections);
  const custType = getCustomerType(sub, customer);
  const attentionFlags = getAttentionIndicators(sub, todaySelections, customer);
  const verifiedAllergies = formatAllergies(customer, sub);
  const nextDelivery = getNextScheduledDelivery(sub);
  const todayMeals = resolveTodayMeals(sub, todaySelections);

  const statusKey = String(sub.status || "pending").toLowerCase();
  const statusCfg = STATUS_CONFIG[statusKey] || STATUS_CONFIG.pending;
  const paidKey = String(sub.paymentStatus || "").toLowerCase();
  const isPaid = ["paid", "verified", "success"].includes(paidKey);

  const initials = (sub._customerName || "Customer")
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleCopyId = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(sub.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E1E6E0] shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between">
      {/* ── Card Top Header & Customer Identity ── */}
      <div className="p-5 border-b border-[#F0F2EE]">
        {/* Top Status & Flags Bar */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Subscription Lifecycle Status */}
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${statusCfg.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
              {statusCfg.label}
            </span>

            {/* Financial Settlement Status */}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                isPaid
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isPaid ? "bg-emerald-500" : "bg-rose-500"}`} />
              {isPaid ? "Payment Verified" : "Payment Pending"}
            </span>

            {/* Customer VIP / Loyalty Tier */}
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${custType.badge}`}>
              <span className="material-symbols-outlined text-[13px]">{custType.icon}</span>
              {custType.label}
            </span>
          </div>

          {/* Quick Copy / Subscription ID */}
          <button
            onClick={handleCopyId}
            title="Click to copy Subscription ID"
            className="text-[10px] font-mono text-slate-400 hover:text-slate-700 bg-[#FAF8F5] border border-[#E1E6E0] px-2 py-1 rounded-lg transition flex items-center gap-1"
          >
            <span>{copiedId ? "Copied!" : sub.id.slice(0, 8)}</span>
            <span className="material-symbols-outlined text-[12px]">
              {copiedId ? "done" : "content_copy"}
            </span>
          </button>
        </div>

        {/* Customer Profile Block */}
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#245B43] to-[#3B7A5C] text-white flex items-center justify-center font-black text-sm shadow-sm shrink-0">
            {customer?.photoUrl ? (
              <img
                src={customer.photoUrl}
                alt={sub._customerName}
                className="w-full h-full rounded-2xl object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm truncate flex items-center gap-1.5">
                {sub._customerName}
                {customer?.isVip && (
                  <span className="material-symbols-outlined text-amber-500 text-sm" title="VIP Subscriber">star</span>
                )}
              </h3>
              <span className="text-xs font-mono font-semibold text-slate-400 shrink-0">
                {sub.customerId ? `cust_${sub.customerId.slice(-5)}` : `cust_${sub.userId?.slice(-5) || "001"}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500">
              <a
                href={`tel:${sub._customerPhone}`}
                className="font-medium text-slate-600 hover:text-[#245B43] flex items-center gap-1 transition"
              >
                <span className="material-symbols-outlined text-[14px] text-emerald-600">call</span>
                {sub._customerPhone}
              </a>

              <span className="text-slate-300">•</span>

              {(() => {
                const addr = sub.deliveryAddress || sub.deliveryAddressSnapshot || customer?.defaultAddress || null;
                const addrText = addr?.addressLine || addr?.addressLine1 || sub.locality || "Local Service Area";
                const door = addr?.houseNumber ? `Door ${addr.houseNumber}, ` : "";
                return (
                  <span className="flex items-center gap-1 text-slate-500 truncate max-w-[280px]" title={`${door}${addrText}`}>
                    <span className="material-symbols-outlined text-[14px] text-emerald-600 shrink-0">location_on</span>
                    <span className="truncate">{door}{addrText}</span>
                  </span>
                );
              })()}
            </div>
          </div>
        </div>

        {/* ── Operational Attention Banners ── */}
        {attentionFlags.length > 0 && (
          <div className="mt-3.5 space-y-1.5">
            {attentionFlags.map((flag, idx) => (
              <div
                key={idx}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${
                  flag.urgent
                    ? "bg-rose-50 text-rose-900 border-rose-200"
                    : "bg-amber-50 text-amber-900 border-amber-200"
                }`}
              >
                <span className="material-symbols-outlined text-[15px] shrink-0">{flag.icon}</span>
                <span className="truncate">{flag.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Verified Allergy Banner (Prominent Warning) ── */}
        {verifiedAllergies.length > 0 && (
          <div className="mt-2.5 px-3 py-2 rounded-xl bg-rose-100/70 border border-rose-300 text-rose-950 text-xs font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-600 text-base">warning</span>
            <div className="truncate">
              <span className="uppercase text-[10px] tracking-wide text-rose-700 block">Verified Kitchen Allergy Notice</span>
              <span className="font-extrabold text-rose-900">{verifiedAllergies.join(", ")}</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Purchased Plan Snapshot & Timing Strip ── */}
      <div className="px-5 py-3.5 bg-[#FAF8F5] border-b border-[#E1E6E0] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 text-xs">{sub._planTitle}</span>
              <span className="text-[10px] font-mono font-bold bg-white text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                {snapshot.version || "v1.0"} Snapshot
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 font-medium">
              Duration: {sub.durationDays || snapshot.durationDays || 7} Days • {sub.availableDays || snapshot.availableDays || "Monday to Sunday"}
            </p>
          </div>

          <div className="text-right">
            {(() => {
              const appliedCpn = sub.appliedCoupon || (sub.couponCode ? { code: sub.couponCode } : null);
              const discountVal = sub.couponDiscountAmount || sub.discountAmount || (appliedCpn?.discountRupees) || 0;
              const hasCoupon = Boolean(appliedCpn && (discountVal > 0 || sub.actualAmountPaidPaise != null));
              const actualPaid = sub.actualAmountPaidPaise != null 
                ? sub.actualAmountPaidPaise / 100 
                : (sub.finalPricePaise != null ? sub.finalPricePaise / 100 : (hasCoupon ? Math.max(0, sub._planPrice - discountVal) : sub._planPrice));
              
              return (
                <div>
                  <div className="flex items-center justify-end gap-1.5">
                    {hasCoupon && discountVal > 0 && (
                      <span className="text-[11px] text-slate-400 line-through tabular-nums font-semibold">
                        {inr(sub._planPrice)}
                      </span>
                    )}
                    <span className="text-sm font-black text-slate-900 block tabular-nums">
                      {inr(actualPaid)}
                    </span>
                  </div>
                  {hasCoupon && (
                    <div className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded mt-0.5">
                      <span className="material-symbols-outlined text-[10px]">local_offer</span>
                      {appliedCpn?.code || "COUPON"}: -{inr(discountVal)}
                    </div>
                  )}
                </div>
              );
            })()}
            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded mt-1 block">
              {entitlements.totalPurchased} total meals
            </span>
          </div>
        </div>

        {/* Validity & Next Scheduled Delivery */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E1E6E0]/60 text-[11px]">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Validity Period</span>
            <span className="font-semibold text-slate-700">{fmtDate(sub.startDate)} → {fmtDate(sub.endDate)}</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Next Delivery</span>
            <span className="font-bold text-[#245B43] truncate block" title={nextDelivery}>
              {nextDelivery}
            </span>
          </div>
        </div>
      </div>

      {/* ── Customer-Selected Meal Combinations (Dynamic 15-Combinations) ── */}
      <div className="p-5 border-b border-[#F0F2EE] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-[#245B43]">restaurant</span>
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Selected Meal Slots
            </h4>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            {purchasedSlots.length} of 4 slots included
          </span>
        </div>

        {/* All 4 Slots Visual Matrix (Included vs Not Included) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SLOT_CONFIG.map((slot) => {
            const isIncluded = purchasedSlots.includes(slot.id);
            return (
              <div
                key={slot.id}
                className={`p-2 rounded-xl border transition-all text-center ${
                  isIncluded
                    ? "bg-[#E8F3EE] border-[#A8D5BA] text-[#1E4D38] shadow-2xs"
                    : "bg-[#F7F8F6] border-slate-200 text-slate-400 opacity-60"
                }`}
              >
                <div className="flex items-center justify-center gap-1 mb-0.5">
                  <span className="text-sm">{slot.foodIcon}</span>
                  <span className={`text-[11px] font-bold ${isIncluded ? "text-[#1E4D38]" : "line-through text-slate-400"}`}>
                    {slot.label}
                  </span>
                </div>
                <span className={`block text-[9px] font-bold uppercase tracking-wider ${
                  isIncluded ? "text-[#245B43]" : "text-slate-400"
                }`}>
                  {isIncluded ? "Included" : "Not Included"}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Segmented Entitlement Progress Intelligence ── */}
        <div className="pt-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-500">Entitlement Progress</span>
            <span className="text-slate-900 font-bold tabular-nums">
              {entitlements.delivered} of {entitlements.totalPurchased} meals ({entitlements.completionPct}%)
            </span>
          </div>

          {/* Segmented Bar */}
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
            {/* Delivered (Emerald) */}
            <div
              style={{ width: `${(entitlements.delivered / entitlements.totalPurchased) * 100}%` }}
              className="bg-[#245B43] h-full"
              title={`Delivered: ${entitlements.delivered}`}
            />
            {/* Committed / Preparing (Blue) */}
            <div
              style={{ width: `${(entitlements.committed / entitlements.totalPurchased) * 100}%` }}
              className="bg-sky-500 h-full"
              title={`In Kitchen: ${entitlements.committed}`}
            />
            {/* Skipped (Amber) */}
            <div
              style={{ width: `${(entitlements.skipped / entitlements.totalPurchased) * 100}%` }}
              className="bg-amber-400 h-full"
              title={`Skipped: ${entitlements.skipped}`}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#245B43]" /> Delivered ({entitlements.delivered})
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Skipped ({entitlements.skipped})
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" /> Remaining ({entitlements.remaining})
            </span>
            <span>{entitlements.remainingDays} days left</span>
          </div>
        </div>
      </div>

      {/* ── Today's Customer Meal Schedule ── */}
      <div className="p-5 border-b border-[#F0F2EE] space-y-3 bg-[#FCFDFB]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-emerald-600">today</span>
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Today's Meals
            </h4>
            <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              IST Service
            </span>
          </div>

          <button
            onClick={() => setShowTodaySchedule(!showTodaySchedule)}
            className="text-[11px] font-bold text-[#245B43] hover:underline flex items-center gap-0.5"
          >
            {showTodaySchedule ? "Collapse" : "Expand"}
            <span className="material-symbols-outlined text-[14px]">
              {showTodaySchedule ? "expand_less" : "expand_more"}
            </span>
          </button>
        </div>

        {showTodaySchedule && (
          <div className="space-y-2 animate-in fade-in duration-150">
            {todayMeals.map((meal) => {
              const statusCfg = MEAL_STATUS_CONFIG[meal.status] || MEAL_STATUS_CONFIG.scheduled;
              return (
                <div
                  key={meal.slotId}
                  className="p-3 rounded-2xl border border-[#E1E6E0] bg-white space-y-2 hover:border-[#245B43]/30 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{meal.slotInfo.foodIcon || "🍲"}</span>
                      <div>
                        <span className="text-xs font-black text-slate-900 block">
                          {meal.slotInfo.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          {meal.deliveryTime || meal.slotInfo.time}
                        </span>
                      </div>
                    </div>

                    {meal.isCustomerSelected ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-50 text-emerald-800 border-emerald-300">
                        <span className="material-symbols-outlined text-[12px] text-emerald-600">verified</span>
                        Customer Confirmed
                      </span>
                    ) : meal.isDefaultAssigned ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-slate-50 text-slate-600 border-slate-200">
                        <span className="material-symbols-outlined text-[12px]">auto_fix_normal</span>
                        Default Assigned
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusCfg.badge}`}>
                        <span className="material-symbols-outlined text-[11px]">{statusCfg.icon}</span>
                        {statusCfg.label}
                      </span>
                    )}
                  </div>

                  {/* Meal Item Content */}
                  <div className="pl-6 text-xs space-y-1.5">
                    <div className="flex items-start gap-2.5">
                      {meal.imageUrl && (
                        <img
                          src={meal.imageUrl}
                          alt={meal.dishTitle}
                          className="w-10 h-10 rounded-xl object-cover border border-[#E1E6E0] shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{meal.dishTitle}</span>
                          {meal.portion > 1 && (
                            <span className="text-[9px] font-black text-[#245B43] bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                              {meal.portion}x Portion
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
                        {meal.confirmedAt && (
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            Confirmed at: {fmtDateTime(meal.confirmedAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Customer-Customized Notice */}
                    {meal.isCustomized && (
                      <p className="text-[11px] text-purple-800 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200 font-medium flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[13px] text-purple-600">tune</span>
                        <span>Customization: {meal.customizationNote || "Customer preferences applied"}</span>
                      </p>
                    )}

                    {/* Customer-Selected Replacement Notice */}
                    {meal.isReplacement && (
                      <p className="text-[11px] text-indigo-800 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 font-medium flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[13px] text-indigo-600">sync_alt</span>
                        <span>Replaced: {meal.replacedDishName || "Substituted dish choice"}</span>
                      </p>
                    )}

                    {/* Selection Pending Notice */}
                    {meal.status === "pending_selection" && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px] text-amber-600">info</span>
                        Customer selection pending. Chef standard menu will be prepared.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Footer & Contextual Quick Actions ── */}
      <div className="p-4 bg-white border-t border-[#F0F2EE] flex items-center justify-between gap-2">
        <button
          onClick={() => onOpenDetails(sub)}
          className="px-3.5 py-2 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
        >
          <span className="material-symbols-outlined text-[16px]">visibility</span>
          View Details
        </button>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onOpenCalendar(sub)}
            className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
            title="Open Meal Calendar"
          >
            <span className="material-symbols-outlined text-[18px]">calendar_month</span>
          </button>

          <button
            onClick={() => onOpenAudit(sub)}
            className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
            title="View Audit Logs"
          >
            <span className="material-symbols-outlined text-[18px]">history</span>
          </button>

          <button
            onClick={() => onOpenEdit(sub)}
            className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
            title="Edit Subscription"
          >
            <span className="material-symbols-outlined text-[18px]">edit</span>
          </button>

          {["active", "paused"].includes(statusKey) && (
            <button
              onClick={() => onOpenSwitch(sub)}
              className="p-2 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition"
              title="Switch Plan"
            >
              <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
            </button>
          )}

          {statusKey === "active" && (
            <button
              disabled={isActing}
              onClick={() => onTogglePause(sub, "Paused")}
              className="px-2.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold transition disabled:opacity-50"
              title="Pause Deliveries"
            >
              Pause
            </button>
          )}

          {statusKey === "paused" && (
            <button
              disabled={isActing}
              onClick={() => onTogglePause(sub, "Active")}
              className="px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-xs font-bold transition disabled:opacity-50"
              title="Resume Deliveries"
            >
              Resume
            </button>
          )}

          {["active", "paused", "pending"].includes(statusKey) && (
            <button
              onClick={() => onOpenCancel(sub)}
              className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
              title="Cancel & Refund"
            >
              <span className="material-symbols-outlined text-[18px]">cancel</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SubscriptionCard;
