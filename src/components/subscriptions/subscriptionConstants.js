/**
 * Operational Configuration & Constants for HomeBites Subscription Management
 * Signature Light Edition Tokens & Configurations
 */

export const SLOT_CONFIG = [
  { id: "breakfast", label: "Breakfast", fullLabel: "Morning Breakfast", icon: "wb_twilight", foodIcon: "🍳", time: "7:00 AM – 9:30 AM" },
  { id: "lunch", label: "Lunch", fullLabel: "Afternoon Lunch", icon: "sunny", foodIcon: "🥗", time: "12:00 PM – 2:30 PM" },
  { id: "snacks", label: "Snacks", fullLabel: "Evening Snacks", icon: "coffee", foodIcon: "🍇", time: "4:30 PM – 6:30 PM" },
  { id: "dinner", label: "Dinner", fullLabel: "Night Dinner", icon: "dark_mode", foodIcon: "🍗", time: "7:30 PM – 10:00 PM" },
];

export const SLOT_BY_ID = Object.fromEntries(SLOT_CONFIG.map((s) => [s.id, s]));

export const ALL_SLOTS = ["breakfast", "lunch", "snacks", "dinner"];

/**
 * Generates all 15 nonempty combinations of the 4 slots:
 * 4 single-slot, 6 two-slot, 4 three-slot, 1 four-slot.
 */
export function getAllCombinations() {
  const result = [];
  const n = ALL_SLOTS.length;
  for (let i = 1; i < (1 << n); i++) {
    const combo = [];
    for (let j = 0; j < n; j++) {
      if ((i & (1 << j)) !== 0) {
        combo.push(ALL_SLOTS[j]);
      }
    }
    result.push(combo);
  }
  return result;
}

export const ALL_15_COMBINATIONS = getAllCombinations();

export const STATUS_CONFIG = {
  active: {
    label: "Active",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
    dot: "bg-emerald-500 animate-pulse",
    color: "#245B43",
  },
  paused: {
    label: "Paused",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
    dot: "bg-amber-500",
    color: "#D97706",
  },
  pending: {
    label: "Pending",
    badge: "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
    dot: "bg-sky-400",
    color: "#0284C7",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
    dot: "bg-slate-400",
    color: "#64748B",
  },
  switched: {
    label: "Switched",
    badge: "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
    dot: "bg-purple-500",
    color: "#7C3AED",
  },
  expired: {
    label: "Expired",
    badge: "bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    dot: "bg-rose-400",
    color: "#E11D48",
  },
  failed: {
    label: "Payment Failed",
    badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
    color: "#EF4444",
  },
};

export const CUSTOMER_TYPE_CONFIG = {
  new: { label: "New Subscriber", badge: "bg-blue-50 text-blue-700 border-blue-200/80", icon: "sparkles" },
  returning: { label: "Returning Client", badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", icon: "repeat" },
  long_term: { label: "Long-term VIP", badge: "bg-amber-50 text-amber-800 border-amber-300/80", icon: "verified" },
};

export const MEAL_STATUS_CONFIG = {
  confirmed: { label: "Customer Confirmed", badge: "bg-emerald-50 text-emerald-800 border-emerald-300", icon: "verified" },
  upcoming: { label: "Scheduled", badge: "bg-slate-100 text-slate-700 border-slate-200", icon: "schedule" },
  scheduled: { label: "Scheduled", badge: "bg-slate-100 text-slate-700 border-slate-200", icon: "schedule" },
  pending_selection: { label: "Selection Pending", badge: "bg-amber-50 text-amber-700 border-amber-300", icon: "edit_calendar" },
  customized: { label: "Customized", badge: "bg-purple-50 text-purple-700 border-purple-200", icon: "tune" },
  replacement: { label: "Replaced", badge: "bg-indigo-50 text-indigo-700 border-indigo-200", icon: "sync_alt" },
  preparing: { label: "Preparing", badge: "bg-blue-50 text-blue-700 border-blue-200 animate-pulse", icon: "skillet" },
  ready: { label: "Ready for Pickup", badge: "bg-teal-50 text-teal-700 border-teal-200", icon: "check_circle" },
  out_for_delivery: { label: "Out for Delivery", badge: "bg-amber-50 text-amber-800 border-amber-300", icon: "two_wheeler" },
  delivered: { label: "Delivered", badge: "bg-emerald-50 text-emerald-800 border-emerald-200", icon: "task_alt" },
  skipped: { label: "Skipped", badge: "bg-stone-100 text-stone-600 border-stone-200", icon: "skip_next" },
  paused: { label: "Paused", badge: "bg-amber-50 text-amber-600 border-amber-200", icon: "pause" },
  cancelled: { label: "Cancelled", badge: "bg-rose-50 text-rose-600 border-rose-200", icon: "cancel" },
};

export const ATTENTION_FLAG_CONFIG = {
  selection_pending: {
    label: "Today's Selection Pending",
    tone: "bg-amber-50 text-amber-800 border-amber-200",
    icon: "edit_calendar",
    urgent: true,
  },
  replacement_requested: {
    label: "Dish Replacement Requested",
    tone: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: "swap_horiz",
    urgent: false,
  },
  deadline_approaching: {
    label: "Prep Deadline in <2 hrs",
    tone: "bg-rose-50 text-rose-800 border-rose-200 animate-pulse",
    icon: "alarm",
    urgent: true,
  },
  expiring_soon: {
    label: "Expiring within 3 Days",
    tone: "bg-amber-50 text-amber-900 border-amber-300",
    icon: "hourglass_bottom",
    urgent: false,
  },
  paused: {
    label: "Subscription Paused",
    tone: "bg-slate-100 text-slate-700 border-slate-200",
    icon: "pause_circle",
    urgent: false,
  },
  payment_pending: {
    label: "Payment Settlement Pending",
    tone: "bg-rose-50 text-rose-800 border-rose-200",
    icon: "pending",
    urgent: true,
  },
  refund_processing: {
    label: "Refund Processing",
    tone: "bg-sky-50 text-sky-800 border-sky-200",
    icon: "currency_rupee",
    urgent: false,
  },
  allergy_alert: {
    label: "Verified Allergy Notice",
    tone: "bg-rose-50 text-rose-900 border-rose-300 font-bold",
    icon: "warning",
    urgent: true,
  },
};
