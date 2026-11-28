/**
 * Subscription Intelligence Helpers & Entitlement Calculations
 * HomeBites Signature Light Edition
 */

import {
  SLOT_BY_ID,
  ALL_SLOTS,
  CUSTOMER_TYPE_CONFIG,
} from "./subscriptionConstants";

export const inr = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  if (typeof v === "string") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof v === "number") return new Date(v);
  if (v.seconds !== undefined) return new Date(v.seconds * 1000);
  if (v._seconds !== undefined) return new Date(v._seconds * 1000);
  return null;
}

export const fmtDate = (v) => {
  const d = toDate(v);
  return d
    ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";
};

export const fmtDateTime = (v) => {
  const d = toDate(v);
  return d
    ? d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
};

export const istToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

/**
 * Returns the immutable authoritative plan snapshot.
 * Commercial plan changes in mealPlanRepository MUST NOT mutate existing customer contracts.
 */
export function getPlanSnapshot(sub) {
  if (!sub) return {};
  return sub.purchasedPlanSnapshot || sub.planSnapshot || {
    title: sub.planTitle || sub.planName || "Custom Meal Plan",
    version: sub.planVersion || "v1.0",
    price: sub.price || sub.totalAmount || 0,
    durationDays: sub.durationDays || 7,
    availableDays: sub.availableDays || "Monday to Sunday",
    coveredSlots: sub.coveredSlots || sub.slots || ["lunch", "dinner"],
    totalEntitlements: sub.totalEntitlements || ((sub.durationDays || 7) * (sub.slots?.length || 2)),
    description: sub.description || "",
  };
}

/**
 * Returns normalized array of meal slots purchased by the customer.
 * Supports all 15 nonempty combinations of the 4 primary slots.
 */
export function getSubscriptionSlots(sub) {
  if (!sub) return ["lunch", "dinner"];
  const snapshot = getPlanSnapshot(sub);
  const raw = sub.coveredSlots || sub.slots || snapshot.coveredSlots || snapshot.slots;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((s) => String(s).toLowerCase().trim()).filter((s) => ALL_SLOTS.includes(s));
  }
  return ["lunch", "dinner"];
}

/**
 * Format plan combination label dynamically (e.g. "Breakfast + Lunch + Dinner (3 meals/day)")
 */
export function getCombinationLabel(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return "Custom Combination";
  const names = slots.map((s) => SLOT_BY_ID[s]?.label || s);
  return `${names.join(" + ")} (${slots.length} ${slots.length === 1 ? "meal" : "meals"}/day)`;
}

/**
 * Computes exact customer type: New, Returning, or Long-term VIP.
 */
export function getCustomerType(sub, customer) {
  const orderCount = Number(customer?.ordersCount || customer?.orderCount || sub?.customerOrderCount || 1);
  const subCount = Number(customer?.subscriptionCount || sub?.customerSubscriptionCount || 1);
  if (orderCount >= 10 || subCount >= 3) {
    return { type: "long_term", ...CUSTOMER_TYPE_CONFIG.long_term };
  }
  if (orderCount > 1 || subCount > 1) {
    return { type: "returning", ...CUSTOMER_TYPE_CONFIG.returning };
  }
  return { type: "new", ...CUSTOMER_TYPE_CONFIG.new };
}

/**
 * Calculates authoritative meal entitlements and progress.
 * Prevents double-counting between delivered, committed, skipped, and remaining.
 */
export function calculateEntitlements(sub, subSelections = []) {
  const snapshot = getPlanSnapshot(sub);
  const slots = getSubscriptionSlots(sub);
  const durationDays = Number(sub.durationDays || snapshot.durationDays || 7);
  const mealsPerDay = slots.length || 2;

  const totalPurchased = Number(
    sub.totalEntitlements ||
    snapshot.totalEntitlements ||
    (durationDays * mealsPerDay)
  );

  // Categorize actual meal selection records
  let delivered = 0;
  let committed = 0;
  let cancelled = 0;
  let customized = 0;

  subSelections.forEach((m) => {
    const st = String(m.status || "").toLowerCase().trim();
    if (st === "delivered" || st === "completed") {
      delivered++;
    } else if (["preparing", "ready", "dispatched", "out_for_delivery"].includes(st)) {
      committed++;
    } else if (st === "cancelled") {
      cancelled++;
    }
    if (m.isCustomized || m.isCustom || m.isReplacement) {
      customized++;
    }
  });

  // Skipped meals derived from skipped dates and slot count
  const skippedDates = sub.skippedDates || [];
  const skippedMeals = skippedDates.length * mealsPerDay;

  // Remaining eligible meals
  const consumed = delivered + committed + skippedMeals;
  const remainingMeals = Math.max(0, totalPurchased - consumed);

  // Completion percentage based strictly on delivered entitlements
  const completionPct = totalPurchased > 0
    ? Math.min(100, Math.round((delivered / totalPurchased) * 100))
    : 0;

  // Calendar days remaining
  const end = toDate(sub.endDate);
  const now = new Date();
  let remainingDays = 0;
  if (end) {
    const diffMs = end.getTime() - now.getTime();
    remainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  return {
    totalPurchased,
    mealsPerDay,
    delivered,
    committed,
    skipped: skippedMeals,
    cancelled,
    customized,
    remaining: remainingMeals,
    completionPct,
    remainingDays,
    bankedDays: Number(sub.pausedDaysTotal || 0),
  };
}

/**
 * Determines next scheduled delivery for this subscription.
 */
export function getNextScheduledDelivery(sub) {
  if (sub.status?.toLowerCase() === "paused") {
    return "Paused • No active deliveries";
  }
  if (sub.status?.toLowerCase() === "cancelled" || sub.status?.toLowerCase() === "expired") {
    return "Terminated";
  }

  const slots = getSubscriptionSlots(sub);
  const currentHour = new Date().getHours();

  if (slots.includes("breakfast") && currentHour < 9) {
    return "Today • Breakfast (7:00 AM – 9:30 AM)";
  }
  if (slots.includes("lunch") && currentHour < 14) {
    return "Today • Lunch (12:00 PM – 2:30 PM)";
  }
  if (slots.includes("snacks") && currentHour < 18) {
    return "Today • Snacks (4:30 PM – 6:30 PM)";
  }
  if (slots.includes("dinner") && currentHour < 21) {
    return "Today • Dinner (7:30 PM – 10:00 PM)";
  }

  const firstSlot = slots[0] || "lunch";
  const slotInfo = SLOT_BY_ID[firstSlot];
  return `Tomorrow • ${slotInfo?.label || "Meal"} (${slotInfo?.time || "Standard"})`;
}

/**
 * Formats verified allergies prominently.
 */
export function formatAllergies(customer, sub) {
  const list = [];
  const add = (v) => {
    if (!v) return;
    if (Array.isArray(v)) v.forEach((x) => add(x));
    else if (typeof v === "string") {
      v.split(/[,;&]/).map((x) => x.trim()).filter(Boolean).forEach((x) => {
        if (!list.includes(x)) list.push(x);
      });
    }
  };

  add(customer?.allergies);
  add(customer?.dietaryPreferences?.allergies);
  add(sub?.allergies);
  add(sub?.specialDietaryNotes);

  return list;
}

/**
 * Generates operational attention indicators for proactive kitchen and admin governance.
 */
export function getAttentionIndicators(sub, todaySelections = [], customer = null) {
  const flags = [];
  const statusKey = String(sub.status || "").toLowerCase();
  const paidKey = String(sub.paymentStatus || "").toLowerCase();
  const isPaid = ["paid", "verified", "success"].includes(paidKey);

  // 1. Payment Pending
  if (!isPaid && statusKey !== "cancelled") {
    flags.push({ id: "payment_pending", label: "Payment Settlement Pending", urgent: true, icon: "payments" });
  }

  // 2. Verified Allergy Notice
  const allergies = formatAllergies(customer, sub);
  if (allergies.length > 0) {
    flags.push({
      id: "allergy_alert",
      label: `Verified Allergy: ${allergies.join(", ")}`,
      urgent: true,
      icon: "warning",
      details: allergies,
    });
  }

  // 3. Paused Subscription
  if (statusKey === "paused") {
    flags.push({ id: "paused", label: "Subscription Paused", urgent: false, icon: "pause_circle" });
  }

  // 4. Refund Processing
  if (statusKey === "cancelled" && sub.refundStatus && sub.refundStatus.toLowerCase() !== "processed") {
    flags.push({ id: "refund_processing", label: `Refund ${sub.refundStatus}: ${inr(sub.refundAmount || sub.price)}`, urgent: true, icon: "currency_rupee" });
  }

  // 5. Expiring Soon (< 3 days)
  const end = toDate(sub.endDate);
  if (end && statusKey === "active") {
    const diffDays = Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0 && diffDays <= 3) {
      flags.push({ id: "expiring_soon", label: `Expiring in ${diffDays === 0 ? "today" : `${diffDays}d`}`, urgent: false, icon: "hourglass_bottom" });
    }
  }

  // 6. Today's Selections & Custom Replacements
  if (statusKey === "active") {
    const purchasedSlots = getSubscriptionSlots(sub);
    const selectedSlotIds = todaySelections.map((s) => s.slot);
    const missingSlots = purchasedSlots.filter((slot) => !selectedSlotIds.includes(slot));

    if (missingSlots.length > 0) {
      flags.push({
        id: "selection_pending",
        label: `Today's Selection Pending: ${missingSlots.join(", ")}`,
        urgent: false,
        icon: "edit_calendar",
      });
    }

    const hasReplacement = todaySelections.some((s) => s.isReplacement || s.replacedDishName);
    if (hasReplacement) {
      flags.push({
        id: "replacement_requested",
        label: "Customer Dish Replacement Active",
        urgent: false,
        icon: "swap_horiz",
      });
    }

    const hasCustomized = todaySelections.some((s) => s.isCustomized || s.customization || s.instructions || s.specialInstructions);
    if (hasCustomized) {
      flags.push({
        id: "customization_requested",
        label: "Customer Meal Instructions Active",
        urgent: false,
        icon: "tune",
      });
    }
  }

  return flags;
}

/**
 * Returns the 7 days of the requested week in Asia/Kolkata timezone.
 * offsetWeeks: 0 = current week, -1 = last week, +1 = next week.
 */
export function getWeekDays(baseDate = new Date(), offsetWeeks = 0) {
  const d = new Date(baseDate);
  // Shift to target week
  d.setDate(d.getDate() + offsetWeeks * 7);

  // JS getDay(): 0=Sun, 1=Mon, ..., 6=Sat
  const day = d.getDay();
  // Monday as start of week:
  const diffToMon = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diffToMon));
  monday.setHours(0, 0, 0, 0);

  const days = [];
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(cur);

    days.push({
      dateStr,
      dayName: dayNames[i],
      dayNumber: cur.getDate(),
      monthName: cur.toLocaleDateString("en-IN", { month: "short" }),
      isToday: dateStr === istToday(),
      dateObj: cur,
    });
  }

  return days;
}

/**
 * Resolves today's meal requirements for each included slot.
 * Distinguishes customer-customized, replacement, default assigned, and pending.
 */
export function resolveTodayMeals(sub, selections = [], todayStr = istToday()) {
  const slots = getSubscriptionSlots(sub);
  const statusKey = String(sub.status || "").toLowerCase();
  const isPaused = statusKey === "paused";
  const isCancelled = statusKey === "cancelled";
  const isSkippedToday = (sub.skippedDates || []).includes(todayStr);

  return slots.map((slotId) => {
    const slotInfo = SLOT_BY_ID[slotId] || { id: slotId, label: slotId, time: "Scheduled" };
    const sel = selections.find((s) => s.slot === slotId && s.date === todayStr);

    if (isCancelled) {
      return {
        slotId,
        slotInfo,
        status: "cancelled",
        statusLabel: "Cancelled",
        dishTitle: "Subscription Terminated",
        isCustomerSelected: false,
        isCustomized: false,
        isReplacement: false,
      };
    }

    if (isPaused) {
      return {
        slotId,
        slotInfo,
        status: "paused",
        statusLabel: "Subscription Paused",
        dishTitle: "Delivery On Hold",
        isCustomerSelected: false,
        isCustomized: false,
        isReplacement: false,
      };
    }

    if (isSkippedToday) {
      return {
        slotId,
        slotInfo,
        status: "skipped",
        statusLabel: "Customer Skipped Date",
        dishTitle: "Delivery Skipped",
        isCustomerSelected: false,
        isCustomized: false,
        isReplacement: false,
      };
    }

    if (sel) {
      const confirmedName =
        sel.mealName ||
        sel.mealNameSnapshot ||
        sel.dishName ||
        sel.selectedDish ||
        sel.itemTitle ||
        sel.name ||
        "";

      const isDefault = Boolean(sel.isDefaultAssigned);
      const isConfirmed = !isDefault && Boolean(confirmedName);

      return {
        slotId,
        slotInfo,
        status: String(sel.status || (isConfirmed ? "confirmed" : "scheduled")).toLowerCase(),
        statusLabel: isConfirmed ? "Customer Confirmed" : (isDefault ? "Default Assigned" : (sel.status || "Scheduled")),
        dishTitle: confirmedName || "Chef's Curated Selection",
        dishes: sel.dishes || (confirmedName ? [confirmedName] : ["Nutritious Balanced Meal"]),
        imageUrl: sel.imageUrl || sel.thumbnail || sel.mealImage || null,
        portion: sel.portion || sel.quantity || 1,
        addOns: sel.addOns || sel.addons || [],
        isCustomerSelected: isConfirmed,
        isDefaultAssigned: isDefault,
        isCustomized: !!(sel.isCustomized || sel.customization || sel.customizationNote || sel.specialInstructions || sel.instructions),
        customizationNote: sel.customization || sel.customizationNote || sel.specialInstructions || sel.instructions || null,
        isReplacement: !!(sel.isReplacement || sel.replacedDishName),
        replacedDishName: sel.replacedDishName || null,
        dietaryType: sel.dietaryType || sub.foodType || "Veg",
        deliveryTime: sel.deliveryTime || slotInfo.time,
        preparationStatus: sel.preparationStatus || sel.status || "Scheduled",
        deliveryStatus: sel.deliveryStatus || "Pending Dispatch",
        confirmedAt: sel.confirmedAt || sel.selectedAt || sel.updatedAt || null,
      };
    }

    // Default scheduled placeholder if customer selection pending
    return {
      slotId,
      slotInfo,
      status: "pending_selection",
      statusLabel: "Selection Pending",
      dishTitle: "Chef's Standard Daily Balanced Platter",
      dishes: ["Chef's Daily Special"],
      portion: 1,
      addOns: [],
      isCustomerSelected: false,
      isCustomized: false,
      isReplacement: false,
      dietaryType: sub.foodType || "Veg",
      deliveryTime: slotInfo.time,
      preparationStatus: "Pending Choice",
      deliveryStatus: "Scheduled",
    };
  });
}
