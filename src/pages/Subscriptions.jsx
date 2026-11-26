import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getFunctions, httpsCallable } from "firebase/functions";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { app, db } from "../firebase/firebaseConfig";
import { useLiveCollection } from "../hooks/useLiveCollection";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import * as repos from "../repositories";
import { SubscriptionCard } from "../components/subscriptions/SubscriptionCard";
import { SubscriptionDetailDrawer } from "../components/subscriptions/SubscriptionDetailDrawer";
import { DailyMealOperationsView } from "../components/subscriptions/DailyMealOperationsView";
import { SubscriptionTableView } from "../components/subscriptions/SubscriptionTableView";
import { SubscriptionKpiOverview } from "../components/subscriptions/SubscriptionKpiOverview";
import { getSubscriptionSlots } from "../components/subscriptions/subscriptionHelpers";

const functions = getFunctions(app, "asia-south1");

const SLOT_CONFIG = [
  { id: "breakfast", label: "Morning Breakfast", icon: "wb_twilight", time: "7:00 AM - 9:30 AM" },
  { id: "lunch", label: "Afternoon Lunch", icon: "sunny", time: "12:00 PM - 2:30 PM" },
  { id: "snacks", label: "Evening Snacks", icon: "coffee", time: "4:30 PM - 6:30 PM" },
  { id: "dinner", label: "Night Dinner", icon: "dark_mode", time: "7:30 PM - 10:00 PM" },
];

const STATUS_CONFIG = {
  active: {
    label: "Active",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
    dot: "bg-emerald-500 animate-pulse",
  },
  paused: {
    label: "Paused",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
    dot: "bg-amber-500",
  },
  pending: {
    label: "Pending",
    badge: "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
    dot: "bg-sky-400",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
    dot: "bg-slate-400",
  },
  switched: {
    label: "Switched",
    badge: "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
    dot: "bg-purple-500",
  },
  failed: {
    label: "Failed",
    badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
  },
};

const inr = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  if (typeof v === "string") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof v === "number") return new Date(v);
  if (v.seconds !== undefined) return new Date(v.seconds * 1000);
  return null;
}

const fmtDate = (v) => {
  const d = toDate(v);
  return d
    ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";
};

const istToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

function StatusBadge({ status }) {
  const key = String(status || "pending").toLowerCase();
  const cfg = STATUS_CONFIG[key] || STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold tracking-wide ${cfg.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function SubscriptionTimelineModal({ subscription, selections, onClose }) {
  if (!subscription) return null;

  const start = toDate(subscription.startDate);
  const end = toDate(subscription.endDate);
  const skippedDates = subscription.skippedDates || [];
  const pausedDates = subscription.pausedDates || [];
  const pausedAt = subscription.pausedAt ? toDate(subscription.pausedAt) : null;
  const resumedAt = subscription.resumedAt ? toDate(subscription.resumedAt) : null;

  const dates = [];
  if (start && end) {
    let current = new Date(start);
    let limit = 0;
    while (current <= end && limit < 180) {
      const dStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(current);
      dates.push(dStr);
      current.setDate(current.getDate() + 1);
      limit++;
    }
  }

  const activeMeals = new Set();
  if (selections) {
    selections.forEach((sel) => {
      const st = String(sel.status || "").toLowerCase();
      if (st !== "skipped" && st !== "cancelled") {
        activeMeals.add(sel.date);
      }
    });
  }

  const todayStr = istToday();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-5 overflow-hidden">
        <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-600 text-xl">event_available</span>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Subscription Calendar & History
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subscription._customerName} • {subscription._planTitle} ({subscription.id.slice(0, 8)})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {dates.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-sm">
            No start or end dates configured for this subscription.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-7 sm:grid-cols-10 gap-2 max-h-56 overflow-y-auto p-1">
              {dates.map((d) => {
                const isToday = d === todayStr;
                const isSkipped = skippedDates.includes(d);
                const isPaused = pausedDates.includes(d);
                const hasMeal = activeMeals.has(d);

                let bg = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400";
                if (isSkipped) bg = "bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 font-bold border border-amber-300";
                else if (isPaused) bg = "bg-amber-400 text-amber-950 font-black";
                else if (hasMeal) bg = "bg-emerald-500 text-white font-black shadow-xs shadow-emerald-500/20";

                const dayNum = parseInt(d.split("-")[2], 10);
                const monthShort = new Date(d).toLocaleDateString("en-IN", { month: "short" });

                return (
                  <div
                    key={d}
                    title={`${d} ${hasMeal ? "• Meal Booked" : isSkipped ? "• Skipped" : isPaused ? "• Paused" : ""}`}
                    className={`h-11 rounded-xl flex flex-col items-center justify-center text-center transition ${bg} ${
                      isToday ? "ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-slate-900" : ""
                    }`}
                  >
                    <span className="text-[9px] uppercase leading-none opacity-70">{monthShort}</span>
                    <span className="text-xs font-black leading-tight mt-0.5">{dayNum}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 rounded-md bg-emerald-500" />
                <span className="font-semibold text-slate-600 dark:text-slate-300">Active Meals</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 rounded-md bg-amber-400" />
                <span className="font-semibold text-slate-600 dark:text-slate-300">Paused</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 rounded-md bg-amber-100 border border-amber-300" />
                <span className="font-semibold text-slate-600 dark:text-slate-300">Skipped</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 rounded-md bg-slate-100 border border-slate-200 dark:bg-slate-800" />
                <span className="font-semibold text-slate-500 dark:text-slate-400">Rest / No Meal</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Total Banked Days</p>
                <p className="font-black text-slate-900 dark:text-white mt-0.5">{subscription.pausedDaysTotal || 0} day(s)</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Skipped Days</p>
                <p className="font-black text-slate-900 dark:text-white mt-0.5">{skippedDates.length} day(s)</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Last Paused</p>
                <p className="font-black text-slate-900 dark:text-white mt-0.5">{pausedAt ? fmtDate(pausedAt) : "—"}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Last Resumed</p>
                <p className="font-black text-slate-900 dark:text-white mt-0.5">{resumedAt ? fmtDate(resumedAt) : "—"}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-bold transition"
          >
            Close Calendar
          </button>
        </div>
      </div>
    </div>
  );
}

export const Subscriptions = () => {
  const { addToast } = useUiStore();
  const { user } = useAuthStore();

  const { data: subscriptions, loading, error } = useLiveCollection("subscriptionRepository");
  const { data: plans } = useLiveCollection("mealPlanRepository");
  const { data: appSettings } = useLiveCollection("appSettingsRepository");

  const [customerById, setCustomerById] = useState({});
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [slotFilter, setSlotFilter] = useState("ALL");
  const [localityFilter, setLocalityFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("URGENCY");
  const [kpiFilter, setKpiFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selections, setSelections] = useState({});
  const [todaySelectionsBySub, setTodaySelectionsBySub] = useState({});
  const [selectedDrawerSub, setSelectedDrawerSub] = useState(null);
  const [drawerAuditLogs, setDrawerAuditLogs] = useState([]);
  const [calendarSub, setCalendarSub] = useState(null);
  const [actingId, setActingId] = useState(null);

  // Bulk actions
  const [checked, setChecked] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  // Edit subscription modal
  const [editingSub, setEditingSub] = useState(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    planId: "",
    planTitle: "",
    subscriptionType: "weekly",
    endDate: "",
    durationDays: 7,
    coveredSlots: ["lunch", "dinner"],
    mealsPerDay: 2,
    specialInstructions: "",
    reason: "",
  });

  // View mode & Kitchen Demand
  const [viewMode, setViewMode] = useState("cards"); // "cards" | "table" | "daily" | "kitchenDemand"
  const [demandDate, setDemandDate] = useState(() => istToday());

  // Admin Switch Plan Modal
  const [adminSwitchSub, setAdminSwitchSub] = useState(null);
  const [targetPlanId, setTargetPlanId] = useState("");
  const [switchReason, setSwitchReason] = useState("");
  const [isSwitching, setIsSwitching] = useState(false);

  // Admin Cancel Modal
  const [adminCancelSub, setAdminCancelSub] = useState(null);
  const [creditWallet, setCreditWallet] = useState(true);
  const [customRefundAmount, setCustomRefundAmount] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  // Audit Logs Modal
  const [auditSub, setAuditSub] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Assign Customer Subscription Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [customersList, setCustomersList] = useState([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [assignForm, setAssignForm] = useState({
    customerId: "",
    planId: "",
    startDate: istToday(),
    slots: ["lunch", "dinner"],
    paymentMode: "MANUAL_VERIFIED",
    reason: "",
    customPrice: "",
  });
  const [isAssigning, setIsAssigning] = useState(false);

  // Diagnostic & Repair Modal
  const [showDiagnosticModal, setShowDiagnosticModal] = useState(false);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState(null);
  const [isRepairing, setIsRepairing] = useState(false);

  const openAssignModal = async () => {
    setShowAssignModal(true);
    if (customersList.length === 0) {
      setIsLoadingCustomers(true);
      try {
        const uSnap = await getDocs(collection(db, "users"));
        const list = [];
        uSnap.forEach((d) => {
          const u = d.data();
          list.push({
            id: d.id,
            name: `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.name || u.displayName || "Customer",
            phone: u.phone || "",
            email: u.email || "",
            wallet: Number(u.walletBalance || u.wallet || 0),
          });
        });
        setCustomersList(list);
      } catch (e) {
        console.warn("Failed to load users for assignment:", e);
      } finally {
        setIsLoadingCustomers(false);
      }
    }
  };

  const handleExecuteAssign = async (e) => {
    e.preventDefault();
    if (!assignForm.customerId) {
      addToast("Please select a customer.", "error");
      return;
    }
    if (!assignForm.planId) {
      addToast("Please select a subscription plan.", "error");
      return;
    }
    if (assignForm.slots.length === 0) {
      addToast("Select at least one meal slot.", "error");
      return;
    }
    if ((assignForm.paymentMode === "COMPLIMENTARY" || assignForm.paymentMode === "MANUAL_VERIFIED") && !assignForm.reason.trim()) {
      addToast("Administrative reason is required for manual / complimentary settlement.", "error");
      return;
    }

    setIsAssigning(true);
    try {
      const fn = httpsCallable(functions, "adminCreateCustomerSubscription");
      await fn({
        customerId: assignForm.customerId,
        planId: assignForm.planId,
        startDate: assignForm.startDate,
        slots: assignForm.slots,
        paymentMode: assignForm.paymentMode,
        reason: assignForm.reason.trim(),
        customPrice: assignForm.customPrice ? Number(assignForm.customPrice) : undefined,
      });
      addToast("Customer subscription assigned and activated successfully!", "success");
      setShowAssignModal(false);
      setAssignForm({
        customerId: "",
        planId: "",
        startDate: istToday(),
        slots: ["lunch", "dinner"],
        paymentMode: "MANUAL_VERIFIED",
        reason: "",
        customPrice: "",
      });
    } catch (err) {
      addToast(`Assignment failed: ${err.message}`, "error");
    } finally {
      setIsAssigning(false);
    }
  };

  const runDiagnostic = async (dryRun = true) => {
    if (dryRun) {
      setIsDiagnosing(true);
      setShowDiagnosticModal(true);
      setDiagnosticResult(null);
    } else {
      setIsRepairing(true);
    }

    try {
      const fn = httpsCallable(functions, "diagnoseAndRepairSubscriptions");
      const res = await fn({ dryRun });
      setDiagnosticResult(res.data);
      if (!dryRun) {
        addToast(`Successfully repaired ${res.data?.repairedCount || 0} subscription records!`, "success");
      }
    } catch (err) {
      addToast(`Diagnostic error: ${err.message}`, "error");
    } finally {
      setIsDiagnosing(false);
      setIsRepairing(false);
    }
  };

  const dailyOrderingStatus = useMemo(() => {
    return appSettings.find((s) => s.id === "dailyOrderingStatus") || {};
  }, [appSettings]);

  const toggleSlotStatus = async (slotId) => {
    try {
      const current = dailyOrderingStatus[slotId] !== false;
      await repos.appSettingsRepository.update("dailyOrderingStatus", {
        [slotId]: !current,
        updatedAt: new Date().toISOString(),
      });
      addToast(`Updated ordering status for ${slotId}`, "success");
    } catch (e) {
      if (e.message?.includes("No document to update")) {
        await repos.appSettingsRepository.set("dailyOrderingStatus", {
          id: "dailyOrderingStatus",
          [slotId]: false,
          updatedAt: new Date().toISOString(),
        });
        addToast(`Updated ordering status for ${slotId}`, "success");
      } else {
        addToast(`Failed to update status: ${e.message}`, "error");
      }
    }
  };

  useEffect(() => {
    if (error) addToast(`Live subscription sync paused: ${error}`, "error");
  }, [error, addToast]);

  useEffect(() => {
    let isMounted = true;
    async function loadTodaySelections() {
      try {
        const q = query(
          collection(db, "subscriptionMealSelections"),
          where("date", "==", istToday())
        );
        const snap = await getDocs(q);
        if (isMounted) {
          const map = {};
          snap.docs.forEach((doc) => {
            const data = { id: doc.id, ...doc.data() };
            if (!map[data.subscriptionId]) map[data.subscriptionId] = [];
            map[data.subscriptionId].push(data);
          });
          setTodaySelectionsBySub(map);
        }
      } catch (e) {
        console.warn("Could not load today meal selections:", e);
      }
    }
    loadTodaySelections();
    return () => { isMounted = false; };
  }, []);

  const openDetailDrawer = async (s) => {
    setSelectedDrawerSub(s);
    if (!selections[s.id]) {
      try {
        const rows = await repos.subscriptionMealSelectionRepository.getByField("subscriptionId", s.id);
        setSelections((prev) => ({ ...prev, [s.id]: rows || [] }));
      } catch (e) {
        console.warn("Could not load meal selections for drawer:", e);
      }
    }
    try {
      const q = query(
        collection(db, "subscriptionAuditLogs"),
        where("subscriptionId", "==", s.id),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      setDrawerAuditLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      try {
        const q2 = query(
          collection(db, "subscriptionAuditLogs"),
          where("subscriptionId", "==", s.id)
        );
        const snap2 = await getDocs(q2);
        setDrawerAuditLogs(snap2.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (e2) {
        setDrawerAuditLogs([]);
      }
    }
  };

  const handleUpdateMealStatus = async (meal, newStatus) => {
    try {
      const docId = `${meal.subscriptionId}_${demandDate}_${meal.slotId}`;
      await repos.subscriptionMealSelectionRepository.set(docId, {
        subscriptionId: meal.subscriptionId,
        customerId: meal.customerId,
        date: demandDate,
        slot: meal.slotId,
        status: newStatus,
        updatedAt: new Date().toISOString(),
      });
      addToast(`Marked ${meal.customerName}'s ${meal.slotId} as ${newStatus}`, "success");
      setTodaySelectionsBySub((prev) => {
        const current = prev[meal.subscriptionId] || [];
        const updated = current.filter((s) => s.slot !== meal.slotId);
        updated.push({ ...meal, status: newStatus });
        return { ...prev, [meal.subscriptionId]: updated };
      });
    } catch (e) {
      addToast(`Failed to update status: ${e.message}`, "error");
    }
  };

  const planById = useMemo(
    () => Object.fromEntries(plans.map((p) => [p.id, p])),
    [plans]
  );

  useEffect(() => {
    const wanted = [
      ...new Set(
        subscriptions
          .map((s) => s.userId || s.customerId)
          .filter(Boolean)
      ),
    ].filter((id) => !customerById[id]);

    if (wanted.length === 0) return;

    let cancelled = false;
    (async () => {
      const fetched = await Promise.all(
        wanted.map((id) => repos.userRepository.getById(id).catch(() => null))
      );
      if (cancelled) return;
      setCustomerById((prev) => {
        const next = { ...prev };
        wanted.forEach((id, i) => {
          next[id] = fetched[i] || { id, _missing: true };
        });
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [subscriptions, customerById]);

  const enriched = useMemo(() => {
    return subscriptions
      .filter((s) => s.isDeleted !== true)
      .map((s) => {
        const custId = s.userId || s.customerId;
        const cust = customerById[custId];
        const plan = planById[s.planId];

        const rawCustomerName =
          s.customerName ||
          s.userName ||
          cust?.displayName ||
          [cust?.firstName, cust?.lastName].filter(Boolean).join(" ") ||
          "";

        const cleanCustomerName =
          rawCustomerName.toLowerCase().includes("gourmet") || !rawCustomerName.trim()
            ? (cust?.phone ? `Subscriber (${cust.phone.slice(-4)})` : `Subscriber #${(custId || s.id).slice(0, 6)}`)
            : rawCustomerName;

        const customerPhone = s.customerPhone || s.phone || cust?.phone || cust?.phoneNumber || "No phone";
        const planTitle = s.planTitle || s.planName || plan?.title || plan?.name || "Custom Meal Plan";
        const planPrice = s.price || s.totalAmount || s.planPrice || plan?.price || 0;

        const statusKey = String(s.status || "pending").toLowerCase();
        const paidKey = String(s.paymentStatus || "").toLowerCase();

        return {
          ...s,
          _customerName: cleanCustomerName,
          _customerPhone: customerPhone,
          _planTitle: planTitle,
          _planPrice: planPrice,
          _statusKey: statusKey,
          _paidKey: paidKey,
        };
      });
  }, [subscriptions, customerById, planById]);

  const uniqueLocalities = useMemo(() => {
    const set = new Set();
    enriched.forEach((s) => {
      const loc = s.locality || s.deliveryAddress?.locality || customerById[s.userId || s.customerId]?.defaultAddress?.locality;
      if (loc && typeof loc === "string" && loc.trim()) {
        set.add(loc.trim());
      }
    });
    return Array.from(set);
  }, [enriched, customerById]);

  // Operational KPI metrics across all subscriptions
  const kpiMetrics = useMemo(() => {
    const activeSubs = enriched.filter((s) => s._statusKey === "active");
    const pausedSubs = enriched.filter((s) => s._statusKey === "paused");

    let breakfastCount = 0;
    let lunchCount = 0;
    let snacksCount = 0;
    let dinnerCount = 0;
    let customizedCount = 0;
    let pendingSelectionCount = 0;
    let expiringSoonCount = 0;
    let pendingRefundCount = 0;

    activeSubs.forEach((s) => {
      const slots = getSubscriptionSlots(s);
      if (slots.includes("breakfast")) breakfastCount++;
      if (slots.includes("lunch")) lunchCount++;
      if (slots.includes("snacks")) snacksCount++;
      if (slots.includes("dinner")) dinnerCount++;

      const todaySels = todaySelectionsBySub[s.id] || [];
      const selectedSlotIds = todaySels.map((x) => x.slot);
      if (slots.some((slot) => !selectedSlotIds.includes(slot))) {
        pendingSelectionCount++;
      }
      if (todaySels.some((x) => x.isCustomized || x.isReplacement)) {
        customizedCount++;
      }

      const end = toDate(s.endDate);
      if (end) {
        const diffDays = Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays <= 7) expiringSoonCount++;
      }
    });

    enriched.forEach((s) => {
      if (s._statusKey === "cancelled" && s.refundStatus && s.refundStatus.toLowerCase() !== "processed") {
        pendingRefundCount++;
      }
    });

    const todayTotalMeals = breakfastCount + lunchCount + snacksCount + dinnerCount;

    return {
      activeCount: activeSubs.length,
      todayScheduledMeals: todayTotalMeals,
      breakfastDemand: breakfastCount,
      lunchDemand: lunchCount,
      snacksDemand: snacksCount,
      dinnerDemand: dinnerCount,
      customizedTodayCount: customizedCount,
      pendingSelectionCount,
      pausedCount: pausedSubs.length,
      expiringSoonCount,
      pendingRefundCount,
    };
  }, [enriched, todaySelectionsBySub]);

  const filtered = useMemo(() => {
    return enriched.filter((s) => {
      const cust = customerById[s.userId || s.customerId];
      const slots = getSubscriptionSlots(s);
      const todaySels = todaySelectionsBySub[s.id] || [];
      const end = toDate(s.endDate);
      const diffDays = end ? Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 999;

      // 1. KPI quick filter
      if (kpiFilter === "ACTIVE" && s._statusKey !== "active") return false;
      if (kpiFilter === "PAUSED" && s._statusKey !== "paused") return false;
      if (kpiFilter === "SLOT_BREAKFAST" && !slots.includes("breakfast")) return false;
      if (kpiFilter === "SLOT_LUNCH" && !slots.includes("lunch")) return false;
      if (kpiFilter === "SLOT_SNACKS" && !slots.includes("snacks")) return false;
      if (kpiFilter === "SLOT_DINNER" && !slots.includes("dinner")) return false;
      if (kpiFilter === "CUSTOMIZED_TODAY" && !todaySels.some((x) => x.isCustomized || x.isReplacement)) return false;
      if (kpiFilter === "PENDING_SELECTION") {
        if (s._statusKey !== "active") return false;
        const selectedSlotIds = todaySels.map((x) => x.slot);
        if (!slots.some((slot) => !selectedSlotIds.includes(slot))) return false;
      }
      if (kpiFilter === "EXPIRING_SOON" && !(s._statusKey === "active" && diffDays >= 0 && diffDays <= 7)) return false;
      if (kpiFilter === "PENDING_REFUNDS" && !(s._statusKey === "cancelled" && s.refundStatus && s.refundStatus.toLowerCase() !== "processed")) return false;

      // 2. Status filter
      if (statusFilter !== "ALL") {
        if (statusFilter === "EXPIRING_SOON") {
          if (!(s._statusKey === "active" && diffDays >= 0 && diffDays <= 7)) return false;
        } else if (statusFilter === "PAYMENT_PENDING") {
          if (["paid", "verified"].includes(s._paidKey)) return false;
        } else if (s._statusKey !== statusFilter.toLowerCase()) {
          return false;
        }
      }

      // 3. Payment filter
      if (paymentFilter === "PAID" && !["paid", "verified"].includes(s._paidKey)) return false;
      if (paymentFilter === "UNPAID" && ["paid", "verified"].includes(s._paidKey)) return false;

      // 4. Meal slot filter
      if (slotFilter !== "ALL" && !slots.includes(slotFilter.toLowerCase())) return false;

      // 5. Locality filter
      if (localityFilter !== "ALL") {
        const loc = (s.locality || s.deliveryAddress?.locality || cust?.defaultAddress?.locality || "").toLowerCase();
        if (!loc.includes(localityFilter.toLowerCase())) return false;
      }

      // 6. Search query
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchName = s._customerName.toLowerCase().includes(q);
        const matchPhone = s._customerPhone.toLowerCase().includes(q);
        const matchPlan = s._planTitle.toLowerCase().includes(q);
        const matchId = s.id.toLowerCase().includes(q);
        const matchCustId = String(s.customerId || s.userId || "").toLowerCase().includes(q);
        const matchTxn = String(s.paymentReference || s.razorpayPaymentId || "").toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchPlan && !matchId && !matchCustId && !matchTxn) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === "URGENCY") {
        const aActive = a._statusKey === "active" ? 1 : 0;
        const bActive = b._statusKey === "active" ? 1 : 0;
        return bActive - aActive;
      }
      if (sortBy === "NAME_ASC") {
        return a._customerName.localeCompare(b._customerName);
      }
      if (sortBy === "DATE_DESC") {
        const ad = toDate(a.startDate)?.getTime() || 0;
        const bd = toDate(b.startDate)?.getTime() || 0;
        return bd - ad;
      }
      if (sortBy === "EXPIRY_ASC") {
        const ae = toDate(a.endDate)?.getTime() || 9999999999999;
        const be = toDate(b.endDate)?.getTime() || 9999999999999;
        return ae - be;
      }
      return 0;
    });
  }, [enriched, customerById, todaySelectionsBySub, kpiFilter, statusFilter, paymentFilter, slotFilter, localityFilter, search, sortBy]);

  // Legacy stats fallback
  const stats = useMemo(() => {
    const active = enriched.filter((s) => s._statusKey === "active");
    const paused = enriched.filter((s) => s._statusKey === "paused");
    const totalRev = enriched.reduce((sum, s) => sum + Number(s._planPrice || 0), 0);
    return {
      total: enriched.length,
      active: active.length,
      paused: paused.length,
      revenue: totalRev,
    };
  }, [enriched]);

  const toggleChecked = (id) => {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const allVisibleChecked = filtered.length > 0 && filtered.every((s) => checked.has(s.id));

  const toggleAllVisible = () => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (allVisibleChecked) filtered.forEach((s) => next.delete(s.id));
      else filtered.forEach((s) => next.add(s.id));
      return next;
    });
  };

  const adminSetStatus = async (s, targetStatus) => {
    setActingId(s.id);
    try {
      const isPausing = targetStatus.toLowerCase() === "paused";
      const isResuming = targetStatus.toLowerCase() === "active";
      const now = new Date().toISOString();

      const payload = {
        status: targetStatus,
        updatedAt: now,
        updatedBy: user?.uid || "admin",
      };

      if (isPausing) {
        payload.pausedAt = now;
      } else if (isResuming) {
        payload.resumedAt = now;
      }

      await repos.subscriptionRepository.update(s.id, payload);
      addToast(`Subscription marked as ${targetStatus}`, "success");
    } catch (e) {
      addToast(`Status update failed: ${e.message}`, "error");
    } finally {
      setActingId(null);
    }
  };

  const openCalendarModal = async (s) => {
    setCalendarSub(s);
    if (!selections[s.id]) {
      try {
        const rows = await repos.subscriptionMealSelectionRepository.getByField("subscriptionId", s.id);
        setSelections((prev) => ({ ...prev, [s.id]: rows || [] }));
      } catch (e) {
        console.warn("Could not fetch meal selections:", e);
      }
    }
  };

  const openEditModal = (s) => {
    setEditingSub(s);
    setEditForm({
      planId: s.planId || "",
      planTitle: s._planTitle || "",
      subscriptionType: s.subscriptionType || "weekly",
      endDate: s.endDate ? fmtDate(s.endDate) : "",
      durationDays: s.durationDays || 7,
      coveredSlots: s.coveredSlots || ["lunch", "dinner"],
      mealsPerDay: s.mealsPerDay || 2,
      specialInstructions: s.specialInstructions || "",
      reason: "",
    });
  };

  const saveEditModal = async (e) => {
    e.preventDefault();
    if (!editForm.reason.trim()) {
      addToast("Please provide an administrative reason for updating this subscription.", "error");
      return;
    }
    setIsSavingEdit(true);
    try {
      await repos.subscriptionRepository.update(editingSub.id, {
        planTitle: editForm.planTitle,
        subscriptionType: editForm.subscriptionType,
        durationDays: Number(editForm.durationDays),
        coveredSlots: editForm.coveredSlots,
        mealsPerDay: Number(editForm.mealsPerDay),
        specialInstructions: editForm.specialInstructions,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.uid || "admin",
      });
      addToast("Subscription details updated successfully", "success");
      setEditingSub(null);
    } catch (err) {
      addToast(`Update failed: ${err.message}`, "error");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Admin Plan Migration
  const openAdminSwitchModal = (s) => {
    setAdminSwitchSub(s);
    setTargetPlanId("");
    setSwitchReason("");
  };

  const executeAdminSwitch = async (e) => {
    e.preventDefault();
    if (!targetPlanId) {
      addToast("Please select a target meal plan.", "error");
      return;
    }
    if (!switchReason.trim()) {
      addToast("Please provide an administrative reason for switching.", "error");
      return;
    }
    setIsSwitching(true);
    try {
      const fn = httpsCallable(functions, "adminSwitchSubscription");
      await fn({
        subscriptionId: adminSwitchSub.id,
        newPlanId: targetPlanId,
        reason: switchReason.trim(),
      });
      addToast("Subscription successfully migrated to new plan!", "success");
      setAdminSwitchSub(null);
    } catch (err) {
      addToast(`Plan switch failed: ${err.message}`, "error");
    } finally {
      setIsSwitching(false);
    }
  };

  // Admin Cancellation
  const openAdminCancelModal = (s) => {
    setAdminCancelSub(s);
    setCreditWallet(true);
    setCustomRefundAmount(s.price || s.offerPrice || 0);
    setCancelReason("");
  };

  const executeAdminCancel = async (e) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      addToast("Please provide an administrative reason for cancellation.", "error");
      return;
    }
    setIsCancelling(true);
    try {
      const fn = httpsCallable(functions, "adminCancelSubscription");
      await fn({
        subscriptionId: adminCancelSub.id,
        reason: cancelReason.trim(),
        creditWallet: creditWallet,
        customRefundAmount: Number(customRefundAmount) || 0,
      });
      addToast("Subscription cancelled successfully!", "success");
      setAdminCancelSub(null);
    } catch (err) {
      addToast(`Cancellation failed: ${err.message}`, "error");
    } finally {
      setIsCancelling(false);
    }
  };

  // Audit Logs
  const openAuditModal = async (s) => {
    setAuditSub(s);
    setIsLoadingAudit(true);
    try {
      const q = query(
        collection(db, "subscriptionAuditLogs"),
        where("subscriptionId", "==", s.id),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      setAuditLogs(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      try {
        const q2 = query(
          collection(db, "subscriptionAuditLogs"),
          where("subscriptionId", "==", s.id)
        );
        const snap2 = await getDocs(q2);
        setAuditLogs(snap2.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      } catch (e2) {
        console.error("Audit log error:", e2);
        setAuditLogs([]);
      }
    } finally {
      setIsLoadingAudit(false);
    }
  };

  // Kitchen Demand Aggregation for demandDate
  const kitchenDemand = useMemo(() => {
    const targetDate = demandDate;
    const activeSubs = enriched.filter((s) => {
      if (s._statusKey !== "active") return false;
      const start = toDate(s.startDate);
      const end = toDate(s.endDate);
      if (!start || !end) return false;
      const targetTime = new Date(targetDate).getTime();
      const startTime = new Date(start.toISOString().split("T")[0]).getTime();
      const endTime = new Date(end.toISOString().split("T")[0]).getTime();
      if (targetTime < startTime || targetTime > endTime) return false;
      const skipped = s.skippedDates || [];
      if (skipped.includes(targetDate)) return false;
      return true;
    });

    const breakdown = {
      breakfast: { total: 0, veg: 0, nonVeg: 0, items: [] },
      lunch: { total: 0, veg: 0, nonVeg: 0, items: [] },
      snacks: { total: 0, veg: 0, nonVeg: 0, items: [] },
      dinner: { total: 0, veg: 0, nonVeg: 0, items: [] },
      totalMeals: 0,
      subscribersCount: activeSubs.length,
    };

    activeSubs.forEach((s) => {
      const slots = s.coveredSlots || s.slots || ["lunch", "dinner"];
      const isVeg = String(s.foodType || "").toLowerCase().includes("veg") && !String(s.foodType || "").toLowerCase().includes("non");
      slots.forEach((slot) => {
        const slotKey = slot.toLowerCase().trim();
        if (breakdown[slotKey]) {
          breakdown[slotKey].total++;
          if (isVeg) breakdown[slotKey].veg++;
          else breakdown[slotKey].nonVeg++;
          breakdown[slotKey].items.push({
            subscriptionId: s.id,
            customerName: s._customerName,
            customerPhone: s.customerPhone,
            planTitle: s._planTitle,
            foodType: s.foodType || "Veg",
            deliveryTiming: s.deliverySlot || s.deliveryTiming || "Standard",
          });
          breakdown.totalMeals++;
        }
      });
    });

    return breakdown;
  }, [enriched, demandDate]);

  const deleteSelected = async () => {
    const ids = Array.from(checked);
    if (ids.length === 0) return;
    if (!window.confirm(`Are you sure you want to remove ${ids.length} selected subscriptions from the active view? This will safely archive them, cancel pending uncommitted meals, and release customer purchase locks.`)) return;

    setBulkBusy(true);
    let done = 0;
    const fn = httpsCallable(functions, "adminArchiveCustomerSubscription");
    for (const id of ids) {
      try {
        await fn({ subscriptionId: id, reason: "Archived from Subscriptions management view" });
        done++;
      } catch (e) {
        try {
          await repos.subscriptionRepository.delete(id);
          done++;
        } catch (repErr) {
          console.error("Archive error:", repErr);
        }
      }
    }
    setChecked(new Set());
    setBulkBusy(false);
    addToast(`Archived and released ${done} subscriptions`, "success");
  };

  return (
    <div className="space-y-6">
      {/* ── Top Navigation & View Mode ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Subscriptions Governance</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Lifecycle tracking, financial proration, audit history &amp; kitchen demand breakdown.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/subscription-plans"
            className="px-3.5 py-2 text-xs font-semibold text-[#202820] bg-white border border-[#E1E6E0] rounded-xl hover:bg-[#FAF8F5] transition flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px] text-[#245B43]">card_membership</span>
            Commercial Plans
          </Link>
          <button
            onClick={() => runDiagnostic(true)}
            disabled={isDiagnosing}
            className="px-3.5 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">health_and_safety</span>
            {isDiagnosing ? "Scanning..." : "Diagnostics & Repair"}
          </button>
          <button
            onClick={openAssignModal}
            className="px-4 py-2 text-xs font-bold text-white bg-[#245B43] hover:bg-[#1E4D38] rounded-xl transition flex items-center gap-1.5 shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            Assign Subscription
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl self-start">
        <button
          onClick={() => setViewMode("subscriptions")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            viewMode === "subscriptions"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">subscriptions</span>
          Subscriptions ({enriched.length})
        </button>
        <button
          onClick={() => setViewMode("kitchenDemand")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            viewMode === "kitchenDemand"
              ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">soup_kitchen</span>
          Kitchen Meal Demand ({kitchenDemand.totalMeals} meals)
        </button>
      </div>

      {viewMode === "kitchenDemand" ? (
        /* ── Kitchen Meal Demand Workspace ── */
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-600 text-xl">restaurant</span>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                    Kitchen Daily Preparation Demand
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Meal preparation demand aggregated across active subscriptions for the selected delivery date.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-500">Delivery Date:</label>
                <input
                  type="date"
                  value={demandDate}
                  onChange={(e) => setDemandDate(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-emerald-500"
                />
                <button
                  onClick={() => setDemandDate(istToday())}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Demand Bento Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
              {[
                { slot: "breakfast", label: "Morning Breakfast", icon: "🍳", time: "7:00 – 9:30 AM" },
                { slot: "lunch", label: "Afternoon Lunch", icon: "🥗", time: "12:00 – 2:30 PM" },
                { slot: "snacks", label: "Evening Snacks", icon: "🍇", time: "4:30 – 6:30 PM" },
                { slot: "dinner", label: "Night Dinner", icon: "🍗", time: "7:30 – 9:30 PM" },
              ].map((s) => {
                const data = kitchenDemand[s.slot] || { total: 0, veg: 0, nonVeg: 0, items: [] };
                return (
                  <div key={s.slot} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{s.icon}</span>
                      <span className="text-2xl font-black text-slate-900 dark:text-white">{data.total}</span>
                    </div>
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 mt-2">{s.label}</h4>
                    <p className="text-[10px] text-slate-400 font-semibold">{s.time}</p>

                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700 text-[11px] font-bold">
                      <span className="text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                        🌱 {data.veg} Veg
                      </span>
                      <span className="text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md">
                        🍗 {data.nonVeg} Non-Veg
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Kitchen Picking List */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">
                Scheduled Kitchen Recipients ({kitchenDemand.subscribersCount} subscribers)
              </h3>
              {kitchenDemand.totalMeals === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No active subscription meals scheduled for delivery on {demandDate}.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {enriched
                    .filter((s) => s._statusKey === "active")
                    .map((s) => (
                      <div key={s.id} className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
                        <div>
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white">{s._customerName}</h5>
                          <p className="text-[11px] text-emerald-600 font-semibold">{s._planTitle}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{s.customerPhone}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {(s.coveredSlots || s.slots || []).map(x => x[0].toUpperCase() + x.substring(1)).join("+")}
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-1">{s.deliverySlot || "Standard"}</span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ── Subscriptions Governance Workspace ── */
        <>
      {/* ── Meal Slots Dispatch Control Tower ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Daily Meal Slots Control
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instantly open or suspend live subscription dispatching per meal window.
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
            IST Service Timezone
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
          {SLOT_CONFIG.map((slot) => {
            const isOpen = dailyOrderingStatus[slot.id] !== false;
            return (
              <div
                key={slot.id}
                className={`p-4 rounded-2xl border transition-all duration-200 flex items-center justify-between ${
                  isOpen
                    ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800"
                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800 opacity-75"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    isOpen ? "bg-emerald-500 text-white shadow-xs shadow-emerald-500/20" : "bg-slate-200 dark:bg-slate-700 text-slate-500"
                  }`}>
                    <span className="material-symbols-outlined text-[20px]">{slot.icon}</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">{slot.label}</h4>
                    <p className="text-[10px] text-slate-400 font-semibold">{slot.time}</p>
                  </div>
                </div>

                <button
                  onClick={() => toggleSlotStatus(slot.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                    isOpen
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                      : "bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? "bg-white" : "bg-slate-500"}`} />
                  {isOpen ? "Open" : "Paused"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── KPI Bento Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Plans</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">event_repeat</span>
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3">{stats.total}</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">Active customer subscriptions</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Service</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">local_dining</span>
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-3">{stats.active}</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">Currently receiving daily meals</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Paused / Banked</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">pause_circle</span>
            </div>
          </div>
          <p className="text-2xl font-black text-amber-600 mt-3">{stats.paused}</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">On hold or banking days</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Monthly Run-Rate</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">payments</span>
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3">{inr(stats.revenue)}</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">Total active plan commitment</p>
        </div>
      </div>

      {/* ── Filter & Search Toolbar ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-2xl">
          {["ALL", "ACTIVE", "PAUSED", "PENDING", "SWITCHED", "CANCELLED"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                statusFilter === st
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {st === "ALL" ? "All Status" : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Search & Payment Filter */}
        <div className="flex items-center gap-3">
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">All Payments</option>
            <option value="PAID">Paid Only</option>
            <option value="UNPAID">Payment Pending</option>
          </select>

          <div className="relative flex-1 sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">search</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subscriber, phone, plan..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Bulk Actions Floating Strip ── */}
      {checked.size > 0 && (
        <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 px-5 py-3 rounded-2xl animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 text-lg">check_box</span>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {checked.size} subscription{checked.size > 1 ? "s" : ""} selected
            </span>
          </div>
          <button
            onClick={deleteSelected}
            disabled={bulkBusy}
            className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-sm">archive</span>
            {bulkBusy ? "Archiving..." : "Archive Selected"}
          </button>
        </div>
      )}

      {/* ── Main Subscriptions Table ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-bold text-slate-400">Loading subscriptions...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
              <span className="material-symbols-outlined text-2xl">event_busy</span>
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Subscriptions Found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {search || statusFilter !== "ALL"
                ? "No subscriptions match your current search or filter criteria."
                : "Active meal plans will appear here as soon as orders are booked."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] uppercase tracking-wider font-bold text-slate-400">
                  <th className="pl-6 pr-2 py-4 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleChecked}
                      onChange={toggleAllVisible}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-4">Subscriber</th>
                  <th className="px-4 py-4">Meal Plan</th>
                  <th className="px-4 py-4">Validity & Banking</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Payment</th>
                  <th className="px-4 py-4 text-right">Price</th>
                  <th className="pr-6 pl-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {filtered.map((s) => {
                  const paid = ["paid", "verified"].includes(s._paidKey);
                  const isChecked = checked.has(s.id);
                  const initial = s._customerName.charAt(0).toUpperCase() || "S";

                  return (
                    <tr
                      key={s.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors ${
                        isChecked ? "bg-emerald-50/40 dark:bg-emerald-950/10" : ""
                      }`}
                    >
                      <td className="pl-6 pr-2 py-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleChecked(s.id)}
                          className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                        />
                      </td>

                      {/* Subscriber Info */}
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-black text-xs shadow-xs">
                            {initial}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              {s._customerName}
                            </div>
                            <div className="text-[11px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                              <span className="material-symbols-outlined text-[13px] text-emerald-600">call</span>
                              {s._customerPhone}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Plan Info */}
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-200">{s._planTitle}</p>
                          <p className="text-[10px] font-mono text-slate-400 mt-0.5">ID: {s.id.slice(0, 10)}</p>
                        </div>
                      </td>

                      {/* Period & Banking */}
                      <td className="px-4 py-4">
                        <div className="space-y-1">
                          <div className="text-slate-600 dark:text-slate-300 font-semibold">
                            {fmtDate(s.startDate)} → {fmtDate(s.endDate)}
                          </div>
                          {Number(s.pausedDaysTotal) > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/80">
                              <span className="material-symbols-outlined text-[12px]">hourglass_top</span>
                              +{s.pausedDaysTotal} banked days
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        <StatusBadge status={s.status} />
                      </td>

                      {/* Payment */}
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            paid
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                              : "bg-rose-50 text-rose-700 border border-rose-200/80"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${paid ? "bg-emerald-500" : "bg-rose-500"}`} />
                          {paid ? "Paid" : s.paymentStatus || "Unpaid"}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-4 py-4 text-right">
                        <span className="font-black text-slate-900 dark:text-white text-sm">
                          {inr(s._planPrice)}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td className="pr-6 pl-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openAuditModal(s)}
                            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            title="View audit logs"
                          >
                            <span className="material-symbols-outlined text-[18px]">history</span>
                          </button>

                          <button
                            onClick={() => openCalendarModal(s)}
                            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            title="View meal calendar & history"
                          >
                            <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                          </button>

                          <button
                            onClick={() => openEditModal(s)}
                            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            title="Edit subscription details"
                          >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>

                          {["active", "paused"].includes(s._statusKey) && (
                            <button
                              onClick={() => openAdminSwitchModal(s)}
                              className="p-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                              title="Migrate/Switch Plan"
                            >
                              <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
                            </button>
                          )}

                          {["active", "paused", "pending"].includes(s._statusKey) && (
                            <button
                              onClick={() => openAdminCancelModal(s)}
                              className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                              title="Cancel & Refund"
                            >
                              <span className="material-symbols-outlined text-[18px]">cancel</span>
                            </button>
                          )}

                          {s._statusKey === "active" && (
                            <button
                              disabled={actingId === s.id}
                              onClick={() => adminSetStatus(s, "Paused")}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition disabled:opacity-50"
                              title="Pause subscription deliveries"
                            >
                              Pause
                            </button>
                          )}

                          {s._statusKey === "paused" && (
                            <button
                              disabled={actingId === s.id}
                              onClick={() => adminSetStatus(s, "Active")}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition disabled:opacity-50"
                              title="Resume subscription deliveries"
                            >
                              Resume
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Calendar Modal ── */}
      {calendarSub && (
        <SubscriptionTimelineModal
          subscription={calendarSub}
          selections={selections[calendarSub.id]}
          onClose={() => setCalendarSub(null)}
        />
      )}

      {/* ── Edit Subscription Modal ── */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Edit Subscription</h3>
                <p className="text-xs text-slate-400 mt-0.5">{editingSub._customerName} • {editingSub.id.slice(0, 8)}</p>
              </div>
              <button
                onClick={() => setEditingSub(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <form onSubmit={saveEditModal} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Plan Title</label>
                <input
                  type="text"
                  value={editForm.planTitle}
                  onChange={(e) => setEditForm({ ...editForm, planTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    value={editForm.durationDays}
                    onChange={(e) => setEditForm({ ...editForm, durationDays: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Meals Per Day</label>
                  <input
                    type="number"
                    value={editForm.mealsPerDay}
                    onChange={(e) => setEditForm({ ...editForm, mealsPerDay: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Special Instructions</label>
                <textarea
                  rows={2}
                  value={editForm.specialInstructions}
                  onChange={(e) => setEditForm({ ...editForm, specialInstructions: e.target.value })}
                  placeholder="Diet preferences, spice level, delivery notes..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Reason for Edit <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                  placeholder="e.g. Customer requested upgrade via WhatsApp"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingSub(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition disabled:opacity-50"
                >
                  {isSavingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Admin Plan Switch Modal ── */}
      {adminSwitchSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Admin Plan Migration</h3>
                <p className="text-xs text-slate-400 mt-0.5">{adminSwitchSub._customerName} • Current: {adminSwitchSub._planTitle}</p>
              </div>
              <button
                onClick={() => setAdminSwitchSub(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <form onSubmit={executeAdminSwitch} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Target Plan *</label>
                <select
                  required
                  value={targetPlanId}
                  onChange={(e) => setTargetPlanId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                >
                  <option value="">Select Target Plan...</option>
                  {plans.filter(p => p.id !== adminSwitchSub.planId && p.isActive !== false).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title} (₹{p.discountedPrice > 0 ? p.discountedPrice : p.price} • {p.planType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Administrative Reason *
                </label>
                <input
                  type="text"
                  required
                  value={switchReason}
                  onChange={(e) => setSwitchReason(e.target.value)}
                  placeholder="e.g. Customer requested upgrade to monthly keto plan via call"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setAdminSwitchSub(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSwitching}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition disabled:opacity-50"
                >
                  {isSwitching ? "Migrating Plan..." : "Confirm Migration"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Admin Cancel & Refund Modal ── */}
      {adminCancelSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black text-rose-600 dark:text-rose-400">Cancel Subscription &amp; Refund</h3>
                <p className="text-xs text-slate-400 mt-0.5">{adminCancelSub._customerName} • {adminCancelSub.id.slice(0, 8)}</p>
              </div>
              <button
                onClick={() => setAdminCancelSub(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <form onSubmit={executeAdminCancel} className="space-y-4 text-xs">
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 rounded-xl">
                <p className="text-slate-700 dark:text-slate-300 font-medium">
                  Cancelling will terminate future delivery scheduling for this subscription immediately.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Refund Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={customRefundAmount}
                  onChange={(e) => setCustomRefundAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-rose-500"
                />
              </div>

              <label className="flex items-center gap-2 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={creditWallet}
                  onChange={(e) => setCreditWallet(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Credit refund amount immediately to customer's HomeBites Wallet
                </span>
              </label>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Reason for Cancellation *
                </label>
                <input
                  type="text"
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Customer relocating out of serviceable area"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setAdminCancelSub(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold"
                >
                  Keep Subscription
                </button>
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition disabled:opacity-50"
                >
                  {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Audit Logs Drawer / Modal ── */}
      {auditSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-600 text-xl">history</span>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">Subscription Governance Audit Log</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{auditSub._customerName} • {auditSub.id.slice(0, 10)}</p>
                </div>
              </div>
              <button
                onClick={() => setAuditSub(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-3 pr-1 text-xs">
              {isLoadingAudit ? (
                <div className="py-12 text-center text-slate-400">Loading audit history...</div>
              ) : auditLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-400">No lifecycle audit records logged yet for this subscription.</div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-[11px] bg-slate-200/70 dark:bg-slate-700 px-2 py-0.5 rounded-md">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">
                        {fmtDate(log.timestamp)}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 font-medium">
                      {log.reason || "Action executed"}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700">
                      <span>Actor: {log.actorRole} ({log.actorUid ? log.actorUid.slice(0, 6) : "system"})</span>
                      {log.refundAmountRupees > 0 && (
                        <span className="text-rose-600 font-bold">Refund: ₹{log.refundAmountRupees}</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── Assign Customer Subscription Modal ── */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-[#E1E6E0] shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#E1E6E0] flex items-center justify-between bg-[#FAF8F5]">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign Subscription to Customer</h3>
                <p className="text-xs text-slate-500 mt-0.5">Admin-initiated verified subscription enrollment.</p>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <form onSubmit={handleExecuteAssign} className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
              {/* Customer Selection */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Select Customer *</label>
                {isLoadingCustomers ? (
                  <div className="py-2 text-slate-400 text-xs">Loading customer directory...</div>
                ) : (
                  <select
                    required
                    value={assignForm.customerId}
                    onChange={(e) => setAssignForm({ ...assignForm, customerId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                  >
                    <option value="">-- Choose a customer --</option>
                    {customersList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone || c.email || c.id.slice(0, 8)}) • Wallet: ₹{c.wallet}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Plan Selection */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Select Commercial Plan *</label>
                <select
                  required
                  value={assignForm.planId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const p = plans.find((item) => item.id === pid);
                    const slots = p && (p.coveredSlots || p.slots) ? (p.coveredSlots || p.slots) : ["lunch", "dinner"];
                    setAssignForm({
                      ...assignForm,
                      planId: pid,
                      slots,
                      customPrice: p ? (p.discountedPrice || p.offerPrice || p.price || "") : "",
                    });
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                >
                  <option value="">-- Choose a plan --</option>
                  {plans.filter((p) => !p.isDeleted && p.isActive !== false).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} • {p.durationDays || 7} Days • ₹{p.discountedPrice || p.offerPrice || p.price}
                    </option>
                  ))}
                </select>
              </div>

              {/* Start Date & Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={assignForm.startDate}
                    onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Custom Price (₹)</label>
                  <input
                    type="number"
                    value={assignForm.customPrice}
                    onChange={(e) => setAssignForm({ ...assignForm, customPrice: e.target.value })}
                    placeholder="Plan default"
                    className="w-full px-3 py-2 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-bold"
                  />
                </div>
              </div>

              {/* Meal Slots */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Covered Meal Slots</label>
                <div className="grid grid-cols-2 gap-2">
                  {SLOT_CONFIG.map((s) => {
                    const active = assignForm.slots.includes(s.id);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => {
                          const set = new Set(assignForm.slots);
                          if (set.has(s.id)) {
                            if (set.size > 1) set.delete(s.id);
                          } else {
                            set.add(s.id);
                          }
                          setAssignForm({ ...assignForm, slots: Array.from(set) });
                        }}
                        className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                          active
                            ? "bg-emerald-50/60 border-[#245B43] text-[#245B43]"
                            : "bg-white border-slate-200 text-slate-500"
                        }`}
                      >
                        <span className="font-bold">{s.label}</span>
                        <span className="material-symbols-outlined text-base">
                          {active ? "check_circle" : "radio_button_unchecked"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Settlement Mode */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Settlement Method *</label>
                <select
                  value={assignForm.paymentMode}
                  onChange={(e) => setAssignForm({ ...assignForm, paymentMode: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                >
                  <option value="MANUAL_VERIFIED">Manual / Bank Transfer (Verified by Admin)</option>
                  <option value="WALLET">Debit from Customer Wallet Balance</option>
                  <option value="COMPLIMENTARY">Complimentary / Promotional (Zero Charge)</option>
                  <option value="PAYMENT_PENDING">Payment Pending (Customer must pay online)</option>
                </select>
              </div>

              {/* Mandatory Reason */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Administrative Reason / Notes *</label>
                <input
                  type="text"
                  required
                  value={assignForm.reason}
                  onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })}
                  placeholder="e.g. VIP onboarding / Corporate trial / Verified UPI transaction #12345"
                  className="w-full px-3 py-2 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#E1E6E0] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E1E6E0] text-slate-600 font-bold hover:bg-[#FAF8F5] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigning}
                  className="px-5 py-2.5 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white font-bold transition shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isAssigning ? "Assigning..." : "Assign & Activate Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Diagnostic & Repair Modal ── */}
      {showDiagnosticModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-[#E1E6E0] shadow-2xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E1E6E0]">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-600 text-2xl">health_and_safety</span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Subscription Lifecycle Diagnostic &amp; Safe Repair</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Scans for orphaned active locks, expired running plans, or stale entitlements.</p>
                </div>
              </div>
              <button
                onClick={() => setShowDiagnosticModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-3 pr-1 text-xs">
              {isDiagnosing ? (
                <div className="py-12 text-center text-slate-400">
                  <div className="w-7 h-7 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Running deep lifecycle diagnostic scan...
                </div>
              ) : !diagnosticResult ? (
                <div className="py-8 text-center text-slate-400">Click below to begin diagnostic scan.</div>
              ) : diagnosticResult.issuesCount === 0 ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center font-medium">
                  <span className="material-symbols-outlined text-3xl block text-emerald-600 mb-1">verified</span>
                  Zero Lifecycle Anomalies Detected! All {diagnosticResult.scannedCount} subscription records and customer purchase locks are 100% healthy.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold flex items-center justify-between">
                    <span>Found {diagnosticResult.issuesCount} anomalies out of {diagnosticResult.scannedCount} records</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider">{diagnosticResult.dryRun ? "Dry-Run Audit" : "Repaired"}</span>
                  </div>

                  {diagnosticResult.issues.map((issue, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0] space-y-1">
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span className="text-amber-800">{issue.type}</span>
                        <span className="text-slate-400 font-mono text-[10px]">{issue.subscriptionId}</span>
                      </div>
                      <p className="text-slate-600 text-[11px]">{issue.reason}</p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200">
                        <span>Proposed Correction: <strong className="text-slate-700">{issue.proposedAction}</strong></span>
                        <span>Customer: {issue.customerId.slice(0, 8)}...</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Diagnostic Footer */}
            <div className="pt-3 border-t border-[#E1E6E0] flex items-center justify-between">
              <button
                type="button"
                onClick={() => runDiagnostic(true)}
                disabled={isDiagnosing || isRepairing}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 transition text-xs"
              >
                Re-scan (Dry-Run)
              </button>

              {diagnosticResult && diagnosticResult.issuesCount > 0 && diagnosticResult.dryRun && (
                <button
                  type="button"
                  onClick={() => runDiagnostic(false)}
                  disabled={isRepairing}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition text-xs shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isRepairing ? "Repairing..." : "Execute Safe Repairs"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default Subscriptions;
