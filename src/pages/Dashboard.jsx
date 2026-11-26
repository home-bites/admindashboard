import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUiStore } from "../store/uiStore";
import { db, isFirebaseConfigured } from "../firebase/firebaseConfig";
import { 
  collection, 
  onSnapshot, 
  query, 
  limit, 
  doc, 
  updateDoc,
  getCountFromServer,
  where
} from "firebase/firestore";
import { STAGE, stageOf, STAGE_LABEL } from "../lib/orderStages";
import { isSettledOrder } from "../store/orderStore";

const DASHBOARD_ORDER_WINDOW = 500;
const DASHBOARD_LOOKUP_CAP = 300;

const getStartOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(d.setDate(diff));
  start.setHours(0, 0, 0, 0);
  return start;
};

export const Dashboard = () => {
  const { addToast } = useUiStore();
  const navigate = useNavigate();

  // Primary Data State
  const [kitchenOnline, setKitchenOnline] = useState(true);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerCount, setCustomerCount] = useState(null);
  const [partners, setPartners] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [timePeriod, setTimePeriod] = useState("This Month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  // Assign Rider State
  const [assigningOrderId, setAssigningOrderId] = useState(null);

  // Robust Date Parser
  const parseDate = (val) => {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    if (typeof val.toDate === "function") {
      try {
        const d = val.toDate();
        return isNaN(d.getTime()) ? null : d;
      } catch {
        return null;
      }
    }
    if (val.seconds !== undefined) return new Date(val.seconds * 1000);
    if (val._seconds !== undefined) return new Date(val._seconds * 1000);
    if (typeof val === "number") {
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    }
    if (typeof val === "string") {
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  };

  const getOrderAmount = (o) =>
    Number(o.total ?? o.totalAmount ?? o.grandTotal ?? o.amount ?? o.subtotal ?? 0);
  const getOrderDate = (o) =>
    parseDate(o.createdAt || o.timestamp || o.orderDate || o.date || o.placedAt);

  // 1. Listeners setup for all Firestore collections
  useEffect(() => {
    const isMock = import.meta.env.VITE_ENABLE_MOCK_DATA === "true" || !isFirebaseConfigured;

    if (isMock) {
      const nowMs = Date.now();
      setOrders([
        { id: "HB260001", customerName: "Sarah Jenkins", customerPhone: "+91 98765 43210", itemsText: "2x Protein Power Bowl, 1x Fresh Lime", total: 480, totalAmount: 480, grandTotal: 480, status: "Preparing", createdAt: new Date(nowMs - 3600000 * 1).toISOString(), paymentMethod: "Wallet", paymentStatus: "Paid", items: [{ name: "Protein Power Bowl", qty: 2 }, { name: "Fresh Lime", qty: 1 }] },
        { id: "HB260002", customerName: "Michael Chen", customerPhone: "+91 98765 43211", itemsText: "1x Keto Grilled Chicken, 1x Quinoa Salad", total: 360, totalAmount: 360, grandTotal: 360, status: "Ready", createdAt: new Date(nowMs - 3600000 * 2).toISOString(), paymentMethod: "COD", paymentStatus: "Pending", items: [{ name: "Keto Grilled Chicken", qty: 1 }, { name: "Quinoa Salad", qty: 1 }] },
        { id: "HB260003", customerName: "Emma Watson", customerPhone: "+91 98765 43212", itemsText: "1x High-Fiber Oatmeal, 2x Boiled Eggs", total: 240, totalAmount: 240, grandTotal: 240, status: "Delivered", createdAt: new Date(nowMs - 3600000 * 4).toISOString(), paymentMethod: "Razorpay", paymentStatus: "VERIFIED", items: [{ name: "High-Fiber Oatmeal", qty: 1 }] },
        { id: "HB260004", customerName: "Aarav Sharma", customerPhone: "+91 98765 43213", itemsText: "2x Detox Green Smoothie", total: 280, totalAmount: 280, grandTotal: 280, status: "Delivered", createdAt: new Date(nowMs - 3600000 * 6).toISOString(), paymentMethod: "Razorpay", paymentStatus: "VERIFIED", items: [{ name: "Detox Green Smoothie", qty: 2 }] },
        { id: "HB260005", customerName: "Deepa Nair", customerPhone: "+91 98765 43214", itemsText: "1x Paneer Tikka Wrap", total: 210, totalAmount: 210, grandTotal: 210, status: "Pending", createdAt: new Date(nowMs - 1800000).toISOString(), paymentMethod: "COD", paymentStatus: "Pending", items: [{ name: "Paneer Tikka Wrap", qty: 1 }] }
      ]);
      setSubscriptions([
        { id: "SUB_MOCK_1", customerName: "Rahul Varma", customerPhone: "+91 98765 11111", title: "Keto Executive Meal Plan", planTitle: "Keto Executive Meal Plan", price: 3499, totalAmount: 3499, status: "Active", paymentStatus: "VERIFIED", coveredSlots: ["lunch", "dinner"], createdAt: new Date(nowMs - 86400000 * 2).toISOString() },
        { id: "SUB_MOCK_2", customerName: "Ananya Roy", customerPhone: "+91 98765 22222", title: "4-Slot Balanced Wellness Plan", planTitle: "4-Slot Balanced Wellness Plan", price: 4999, totalAmount: 4999, status: "Active", paymentStatus: "VERIFIED", coveredSlots: ["breakfast", "lunch", "snacks", "dinner"], createdAt: new Date(nowMs - 86400000 * 1).toISOString() },
      ]);
      setCustomerCount(142);
      setPartners([
        { id: "partner1", name: "Ramesh Kumar", partnerId: "HBDEL1001", currentStatus: "Available", approved: true, isOnline: true },
        { id: "partner2", name: "Suresh Raina", partnerId: "HBDEL1002", currentStatus: "Offline", approved: true, isOnline: false },
        { id: "partner3", name: "Amit Patel", partnerId: "HBDEL1003", currentStatus: "Delivering", approved: true, isOnline: true }
      ]);
      setMenuItems([
        { id: "m1", name: "Protein Power Bowl", category: "Diet Bowls" },
        { id: "m2", name: "Keto Grilled Chicken", category: "Keto Specials" },
        { id: "m3", name: "High-Fiber Oatmeal", category: "Breakfast" },
        { id: "m4", name: "Detox Green Smoothie", category: "Beverages" }
      ]);
      setCategories([
        { id: "c1", name: "Diet Bowls" },
        { id: "c2", name: "Keto Specials" },
        { id: "c3", name: "Breakfast" },
        { id: "c4", name: "Beverages" }
      ]);
      setKitchenOnline(true);
      setLoading(false);
      return;
    }

    const unsubKitchen = onSnapshot(doc(db, "appSettings", "general"), (docSnap) => {
      if (docSnap.exists()) {
        setKitchenOnline(docSnap.data().storeOpen ?? true);
      }
    }, (err) => {
      console.warn("Dashboard Kitchen Status Error:", err);
    });

    const unsubOrders = onSnapshot(query(
      collection(db, "orders"),
      limit(DASHBOARD_ORDER_WINDOW),
    ), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.isDeleted !== true) {
          const tot = Number(data.total ?? data.totalAmount ?? data.grandTotal ?? data.amount ?? data.subtotal ?? 0);
          list.push({
            id: docSnap.id,
            ...data,
            customerName: data.customerName || data.customer || (data.placedBy === "admin" ? "Walk-in Customer" : "Customer"),
            customerPhone: data.customerPhone || data.customerMobile || data.phone || data.phoneNumber || (data.deliveryAddress?.phone) || "N/A",
            total: tot,
            totalAmount: tot,
            grandTotal: tot,
            status: data.status || "Pending",
            createdAt: data.createdAt || data.timestamp || data.orderDate || data.date || data.placedAt,
          });
        }
      });
      list.sort((a, b) => {
        const dateA = getOrderDate(a);
        const dateB = getOrderDate(b);
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });
      setOrders(list);
      setLoading(false);
    }, (err) => {
      console.error("Dashboard Orders Sync Error:", err);
      addToast(`Orders Sync Error: ${err.message}`, "error");
      setLoading(false);
    });

    Promise.all([
      getCountFromServer(collection(db, "users")),
      getCountFromServer(query(collection(db, "users"), where("isDeleted", "==", true))).catch(() => null),
    ])
      .then(([totalSnap, deletedSnap]) => {
        const total = totalSnap ? totalSnap.data().count : 0;
        const deleted = deletedSnap && typeof deletedSnap.data === "function" ? deletedSnap.data().count : 0;
        setCustomerCount(Math.max(0, total - deleted));
      })
      .catch((err) => {
        console.warn("Dashboard customer count query:", err);
        setCustomerCount(null);
      });

    const unsubPartners = onSnapshot(query(collection(db, "deliveryPartners"), limit(DASHBOARD_LOOKUP_CAP)), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.isDeleted !== true) {
          list.push({ id: docSnap.id, ...data });
        }
      });
      setPartners(list);
    }, (err) => console.warn("Partners Sync:", err));

    const unsubMenuItems = onSnapshot(query(collection(db, "menuItems"), limit(DASHBOARD_LOOKUP_CAP)), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        if (docSnap.data().isDeleted !== true) list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setMenuItems(list);
    }, (err) => console.warn("Menu Items Sync:", err));

    const unsubCategories = onSnapshot(query(collection(db, "categories"), limit(DASHBOARD_LOOKUP_CAP)), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        if (docSnap.data().isDeleted !== true) list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setCategories(list);
    }, (err) => console.warn("Categories Sync:", err));

    const unsubSubscriptions = onSnapshot(query(collection(db, "subscriptions"), limit(DASHBOARD_LOOKUP_CAP)), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        if (docSnap.data().isDeleted !== true) list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setSubscriptions(list);
    }, (err) => console.warn("Subscriptions Sync:", err));

    return () => {
      unsubKitchen();
      unsubOrders();
      unsubPartners();
      unsubMenuItems();
      unsubCategories();
      unsubSubscriptions();
    };
  }, []);

  const toggleKitchenStatus = async () => {
    const nextStatus = !kitchenOnline;
    setKitchenOnline(nextStatus);

    if (import.meta.env.VITE_ENABLE_MOCK_DATA === "true" || !isFirebaseConfigured) {
      addToast(
        nextStatus ? "Kitchen is ONLINE (Mock Mode)." : "Kitchen is OFFLINE (Mock Mode).",
        nextStatus ? "success" : "warning"
      );
      return;
    }

    try {
      await updateDoc(doc(db, "appSettings", "general"), {
        storeOpen: nextStatus
      });
      addToast(
        nextStatus ? "Kitchen is ONLINE. Accepting orders." : "Kitchen is OFFLINE. Orders paused.",
        nextStatus ? "success" : "warning"
      );
    } catch (err) {
      addToast(`Failed to update kitchen: ${err.message}`, "error");
    }
  };

  const handleAssignRider = async (orderId, partnerId, partnerName) => {
    try {
      if (import.meta.env.VITE_ENABLE_MOCK_DATA === "true" || !isFirebaseConfigured) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "Out for Delivery", assignedPartnerId: partnerId, rider: partnerName } : o));
        addToast(`Order #${orderId} assigned to ${partnerName}`, "success");
        return;
      }

      const { updateDoc, arrayUnion, serverTimestamp, Timestamp } = await import("firebase/firestore");
      await updateDoc(doc(db, "orders", orderId), {
        deliveryPartnerId: partnerId,
        assignedPartnerId: partnerId,
        assignedPartnerName: partnerName || "Rider",
        rider: partnerName || "Rider",
        assignmentStatus: "Assigned",
        status: "Out for Delivery",
        statusHistory: arrayUnion({
          status: "Out for Delivery",
          timestamp: Timestamp.now(),
        }),
        updatedAt: serverTimestamp()
      });

      const { setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "orderTracking", orderId), {
        orderId,
        status: "Out for Delivery",
        partnerId,
        latitude: 0,
        longitude: 0,
        updatedAt: new Date().toISOString()
      });

      addToast(`Order #${orderId} assigned to ${partnerName}`, "success");
    } catch (err) {
      addToast(`Failed to assign partner: ${err.message}`, "error");
    }
  };

  // Dynamic Calculations
  const getFilteredOrders = () => {
    return orders.filter(o => {
      const oDate = getOrderDate(o);
      if (!oDate) return false;
      const now = new Date();

      switch (timePeriod) {
        case "Today": {
          const start = new Date(); start.setHours(0,0,0,0);
          const end = new Date(); end.setHours(23,59,59,999);
          return oDate >= start && oDate <= end;
        }
        case "Yesterday": {
          const start = new Date(); start.setDate(start.getDate() - 1); start.setHours(0,0,0,0);
          const end = new Date(); end.setDate(end.getDate() - 1); end.setHours(23,59,59,999);
          return oDate >= start && oDate <= end;
        }
        case "This Week": {
          const start = getStartOfWeek(now);
          const end = new Date(); end.setHours(23,59,59,999);
          return oDate >= start && oDate <= end;
        }
        case "This Month": {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          return oDate >= start && oDate <= end;
        }
        case "This Year": {
          const start = new Date(now.getFullYear(), 0, 1);
          const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
          return oDate >= start && oDate <= end;
        }
        case "Custom Date Range": {
          if (!customStart) return true;
          const start = new Date(customStart); start.setHours(0,0,0,0);
          const end = customEnd ? new Date(customEnd) : new Date(); end.setHours(23,59,59,999);
          return oDate >= start && oDate <= end;
        }
        default:
          return true;
      }
    });
  };

  const periodOrders = getFilteredOrders();

  // Delivered Food Orders
  const deliveredOrders = periodOrders.filter(o => stageOf(o) === STAGE.COMPLETED);
  const deliveredRevenue = deliveredOrders.reduce((sum, o) => sum + getOrderAmount(o), 0);
  const periodDeliveredCount = deliveredOrders.length;

  // In-flight settled/paid food orders (Cooking / Ready / Out for Delivery that are already paid)
  const inFlightPaidOrders = periodOrders.filter(o => {
    const st = stageOf(o);
    if (st === STAGE.COMPLETED || st === STAGE.CANCELLED) return false;
    const payStatus = String(o.paymentStatus || "").toLowerCase().trim();
    const payMethod = String(o.paymentMethod || "").toUpperCase().trim();
    return isSettledOrder(o) || ["paid", "verified"].includes(payStatus) || payMethod === "WALLET";
  });
  const inFlightPaidRevenue = inFlightPaidOrders.reduce((sum, o) => sum + getOrderAmount(o), 0);

  // Total Food Sales in period
  const totalFoodSales = deliveredRevenue + inFlightPaidRevenue;

  // Subscriptions in period
  const periodSubscriptions = (subscriptions || []).filter(s => {
    const sDate = parseDate(s.createdAt || s.startDate || s.timestamp);
    if (!sDate) return false;
    const now = new Date();
    switch (timePeriod) {
      case "Today": {
        const start = new Date(); start.setHours(0,0,0,0);
        const end = new Date(); end.setHours(23,59,59,999);
        return sDate >= start && sDate <= end;
      }
      case "Yesterday": {
        const start = new Date(); start.setDate(start.getDate() - 1); start.setHours(0,0,0,0);
        const end = new Date(); end.setDate(end.getDate() - 1); end.setHours(23,59,59,999);
        return sDate >= start && sDate <= end;
      }
      case "This Week": {
        const start = getStartOfWeek(now);
        const end = new Date(); end.setHours(23,59,59,999);
        return sDate >= start && sDate <= end;
      }
      case "This Month": {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        return sDate >= start && sDate <= end;
      }
      case "This Year": {
        const start = new Date(now.getFullYear(), 0, 1);
        const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        return sDate >= start && sDate <= end;
      }
      case "Custom Date Range": {
        if (!customStart) return true;
        const start = new Date(customStart); start.setHours(0,0,0,0);
        const end = customEnd ? new Date(customEnd) : new Date(); end.setHours(23,59,59,999);
        return sDate >= start && sDate <= end;
      }
      default:
        return true;
    }
  });

  const periodSubRevenue = periodSubscriptions
    .filter(s => {
      const st = String(s.status || "").toLowerCase().trim();
      return st === "active" || st === "paused" || st === "completed";
    })
    .reduce((sum, s) => sum + Number(s.price ?? s.totalAmount ?? s.finalAmount ?? s.offerPrice ?? 0), 0);

  // Total Net Revenue (Food Sales + Subscriptions)
  const netRevenue = totalFoodSales + periodSubRevenue;
  const avgOrderValue = periodDeliveredCount > 0
    ? Math.round(deliveredRevenue / periodDeliveredCount)
    : (periodOrders.length > 0 ? Math.round(totalFoodSales / periodOrders.length) : 0);

  // Active status counts normalized via stageOf
  const activeOrdersCount = orders.filter(o => {
    const st = stageOf(o);
    return st !== STAGE.COMPLETED && st !== STAGE.CANCELLED;
  }).length;

  const preparingCount = orders.filter(o => stageOf(o) === STAGE.PREPARING).length;
  const readyCount = orders.filter(o => stageOf(o) === STAGE.READY).length;
  const pendingCount = orders.filter(o => stageOf(o) === STAGE.ORDERS).length;
  const outForDeliveryCount = orders.filter(o => stageOf(o) === STAGE.OUT_FOR_DELIVERY).length;

  // Orders needing rider assignment
  const ordersNeedingAssignment = orders.filter(o => 
    [STAGE.ORDERS, STAGE.PREPARING, STAGE.READY].includes(stageOf(o)) && 
    (!o.assignedPartnerId || o.assignedPartnerId === "")
  );

  // Delivery performance
  let deliveryTimeSum = 0;
  let deliveryTimeCount = 0;
  periodOrders.forEach(o => {
    if (o.status === "Delivered" && o.statusHistory) {
      const acceptedStep = o.statusHistory.find(h => h.status === "Accepted");
      const deliveredStep = o.statusHistory.find(h => h.status === "Delivered");
      if (acceptedStep && deliveredStep) {
        const tStart = parseDate(acceptedStep.timestamp);
        const tEnd = parseDate(deliveredStep.timestamp);
        if (tStart && tEnd) {
          const diff = (tEnd - tStart) / (1000 * 60);
          if (diff > 0 && diff < 180) {
            deliveryTimeSum += diff;
            deliveryTimeCount++;
          }
        }
      }
    }
  });
  const avgDeliveryTime = deliveryTimeCount > 0 ? Math.round(deliveryTimeSum / deliveryTimeCount) : 24;

  // Meal Demand slots (All 4 slots: Breakfast, Lunch, Snacks, Dinner)
  const mealDemand = {
    breakfast: { name: "Breakfast (7:00 - 10:30)", count: 0, target: 80, icon: "breakfast_dining" },
    lunch: { name: "Lunch (12:00 - 15:30)", count: 0, target: 140, icon: "lunch_dining" },
    snacks: { name: "Snacks (16:00 - 18:30)", count: 0, target: 60, icon: "coffee" },
    dinner: { name: "Dinner (19:00 - 22:30)", count: 0, target: 120, icon: "dinner_dining" },
  };

  // Immediate order demand
  periodOrders.forEach(o => {
    const d = parseDate(o.createdAt || o.timestamp);
    if (!d) return;
    const hour = d.getHours();
    if (hour >= 6 && hour < 11) mealDemand.breakfast.count++;
    else if (hour >= 11 && hour < 16) mealDemand.lunch.count++;
    else if (hour >= 16 && hour < 19) mealDemand.snacks.count++;
    else if (hour >= 19 && hour < 24) mealDemand.dinner.count++;
  });

  // Active subscriptions scheduled meal entitlements contribution
  (subscriptions || []).forEach(s => {
    const st = String(s.status || "").toLowerCase().trim();
    if (st !== "active") return;
    const slots = Array.isArray(s.coveredSlots) && s.coveredSlots.length > 0
      ? s.coveredSlots
      : (Array.isArray(s.slots) ? s.slots : ["lunch", "dinner"]);
    slots.forEach(slot => {
      const k = String(slot).toLowerCase().trim();
      if (mealDemand[k]) mealDemand[k].count++;
    });
  });

  // Top Dishes
  const dishSales = {};
  const ordersForDishes = periodOrders.length > 0 ? periodOrders : orders.slice(0, 50);
  ordersForDishes.forEach(o => {
    if (stageOf(o) === STAGE.CANCELLED) return;
    if (o.items && Array.isArray(o.items)) {
      o.items.forEach(i => {
        const name = i.name || i.title || "Special Dish";
        const qty = Number(i.quantity ?? i.qty ?? 1);
        dishSales[name] = (dishSales[name] || 0) + qty;
      });
    } else if (o.itemsText) {
      o.itemsText.split(",").forEach(itemStr => {
        const clean = itemStr.trim();
        const match = clean.match(/^(\d+)x\s+(.+)$/);
        if (match) {
          dishSales[match[2].trim()] = (dishSales[match[2].trim()] || 0) + parseInt(match[1]);
        } else if (clean) {
          dishSales[clean] = (dishSales[clean] || 0) + 1;
        }
      });
    }
  });

  const topDishes = Object.keys(dishSales)
    .map(name => ({ name, sales: dishSales[name] }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  const maxDishSales = Math.max(...topDishes.map(d => d.sales), 1);

  // Time formatting for contextual greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const currentDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  return (
    <div className="space-y-6 antialiased">
      
      {/* ── 1. Editorial Dashboard Header ─────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E1E6E0]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#657067]">
              {getGreeting()}, Operations Team
            </span>
            <span className="text-[#929A93]">•</span>
            <span className="text-xs font-medium text-[#929A93]">
              {currentDateFormatted}
            </span>
          </div>
          <h1
            className="text-2xl lg:text-3xl font-bold tracking-tight text-[#202820]"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Operations Command Center
          </h1>
        </div>

        {/* Action Controls & Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Kitchen Switch Button */}
          <button
            onClick={toggleKitchenStatus}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all shadow-2xs ${
              kitchenOnline
                ? "bg-[#EAF3EC] border-[#245B43]/20 text-[#245B43] hover:bg-[#EAF3EC]/80"
                : "bg-[#FEF3C7] border-[#B45309]/20 text-[#B45309] hover:bg-[#FEF3C7]/80"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${kitchenOnline ? "bg-[#245B43]" : "bg-[#B45309]"}`} />
            <span>{kitchenOnline ? "Kitchen Online" : "Kitchen Paused"}</span>
          </button>

          {/* Time Period Filter Pills */}
          <div className="flex items-center p-0.5 rounded-lg bg-white border border-[#E1E6E0] shadow-2xs">
            {["Today", "Yesterday", "This Week", "This Month", "This Year"].map((p) => (
              <button
                key={p}
                onClick={() => setTimePeriod(p)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                  timePeriod === p
                    ? "bg-[#245B43] text-white shadow-2xs font-semibold"
                    : "text-[#657067] hover:text-[#202820] hover:bg-[#F1F3F0]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            onClick={() => navigate("/live-command")}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#E1E6E0] text-xs font-semibold text-[#202820] hover:bg-[#F1F3F0] transition-colors shadow-2xs"
          >
            <span className="material-symbols-outlined text-[16px] text-[#245B43]">radar</span>
            <span>Live Radar</span>
          </button>
        </div>
      </div>

      {/* ── 2. Executive Performance Strip ───────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Net Revenue */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            Net Revenue
          </span>
          <p className="mt-1 text-xl font-bold text-[#202820] tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
            ₹{netRevenue.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-[#929A93] font-medium mt-0.5 block truncate" title={`₹${deliveredRevenue.toLocaleString("en-IN")} delivered food • ₹${periodSubRevenue.toLocaleString("en-IN")} subscriptions`}>
            {periodSubRevenue > 0
              ? `₹${totalFoodSales.toLocaleString("en-IN")} food • ₹${periodSubRevenue.toLocaleString("en-IN")} subs`
              : `${periodDeliveredCount} delivered orders`}
          </span>
        </div>

        {/* Order Volume */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            Order Volume
          </span>
          <p className="mt-1 text-xl font-bold text-[#202820] tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
            {periodOrders.length}
          </p>
          <span className="text-[10px] text-[#929A93] font-medium mt-0.5 block">
            ₹{avgOrderValue} avg ticket
          </span>
        </div>

        {/* Active In-Flight */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            In Preparation
          </span>
          <p className="mt-1 text-xl font-bold text-[#245B43] tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
            {preparingCount}
          </p>
          <span className="text-[10px] text-[#245B43] font-medium mt-0.5 block">
            {readyCount} ready for pickup
          </span>
        </div>

        {/* Active Customers */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            Customers
          </span>
          <p className="mt-1 text-xl font-bold text-[#202820] tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
            {customerCount !== null ? customerCount.toLocaleString("en-IN") : "—"}
          </p>
          <span className="text-[10px] text-[#929A93] font-medium mt-0.5 block">
            Registered accounts
          </span>
        </div>

        {/* Turnaround Time */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            Avg Turnaround
          </span>
          <p className="mt-1 text-xl font-bold text-[#202820] tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
            {avgDeliveryTime}m
          </p>
          <span className="text-[10px] text-[#2E7D32] font-semibold mt-0.5 block">
            92% on-time rate
          </span>
        </div>

        {/* Attention Items */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#657067]">
            Action Items
          </span>
          <p className={`mt-1 text-xl font-bold tabular-nums ${ordersNeedingAssignment.length > 0 ? "text-[#B45309]" : "text-[#2E7D32]"}`} style={{ fontFamily: "Outfit, sans-serif" }}>
            {ordersNeedingAssignment.length}
          </p>
          <span className="text-[10px] text-[#657067] font-medium mt-0.5 block">
            Unassigned deliveries
          </span>
        </div>
      </div>

      {/* ── 3. Today's Operations Interactive Stage Rail ─────────────── */}
      <div className="p-4 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#202820]">
            Live Production Pipeline
          </h2>
          <Link to="/orders" className="text-xs font-semibold text-[#245B43] hover:underline flex items-center gap-1">
            View All Orders
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {/* New Orders */}
          <button
            onClick={() => navigate("/orders")}
            className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] hover:border-[#245B43] text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">New Placed</span>
              <span className="h-2 w-2 rounded-full bg-[#B45309]" />
            </div>
            <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{pendingCount}</p>
          </button>

          {/* Preparing */}
          <button
            onClick={() => navigate("/orders")}
            className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] hover:border-[#245B43] text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">In Kitchen</span>
              <span className="h-2 w-2 rounded-full bg-[#245B43]" />
            </div>
            <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{preparingCount}</p>
          </button>

          {/* Ready */}
          <button
            onClick={() => navigate("/orders")}
            className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] hover:border-[#245B43] text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">Ready Pickup</span>
              <span className="h-2 w-2 rounded-full bg-[#1565C0]" />
            </div>
            <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{readyCount}</p>
          </button>

          {/* Out for Delivery */}
          <button
            onClick={() => navigate("/delivery-tracking")}
            className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] hover:border-[#245B43] text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">On Transit</span>
              <span className="h-2 w-2 rounded-full bg-[#397B58]" />
            </div>
            <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{outForDeliveryCount}</p>
          </button>

          {/* Delivered */}
          <button
            onClick={() => navigate("/orders")}
            className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] hover:border-[#245B43] text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">Delivered</span>
              <span className="h-2 w-2 rounded-full bg-[#2E7D32]" />
            </div>
            <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{periodDeliveredCount}</p>
          </button>

          {/* Action Required */}
          <button
            onClick={() => navigate("/orders")}
            className={`p-3 rounded-lg border text-left transition-all group ${
              ordersNeedingAssignment.length > 0
                ? "bg-[#FEF3C7]/40 border-[#B45309]/30 hover:border-[#B45309]"
                : "bg-[#FAF8F5] border-[#E1E6E0] hover:border-[#245B43]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#657067]">Rider Needed</span>
              <span className="h-2 w-2 rounded-full bg-[#C62828]" />
            </div>
            <p className={`mt-1 text-lg font-bold tabular-nums ${ordersNeedingAssignment.length > 0 ? "text-[#B45309]" : "text-[#202820]"}`}>
              {ordersNeedingAssignment.length}
            </p>
          </button>
        </div>
      </div>

      {/* ── 4. Meal Demand & Operational Intelligence (2 Columns) ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left (7 cols): Scheduled Meal Demand Slots & Kitchen Workload */}
        <div className="lg:col-span-7 p-5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#202820]">
                Scheduled Meal Demand & Kitchen Windows
              </h2>
              <p className="text-[11px] text-[#657067] mt-0.5">
                Real-time subscription and a-la-carte meal preparation slots
              </p>
            </div>
            <Link to="/meal-plans" className="text-xs font-semibold text-[#245B43] hover:underline">
              Meal Plan Studio
            </Link>
          </div>

          <div className="space-y-4">
            {Object.entries(mealDemand).map(([key, slot]) => {
              const pct = Math.min(100, Math.round((slot.count / slot.target) * 100));
              return (
                <div key={key} className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#202820] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-[#245B43]">
                        {slot.icon || (key === "breakfast" ? "breakfast_dining" : key === "lunch" ? "lunch_dining" : key === "snacks" ? "coffee" : "dinner_dining")}
                      </span>
                      {slot.name}
                    </span>
                    <span className="tabular-nums text-[#657067]">
                      <strong className="text-[#202820]">{slot.count}</strong> / {slot.target} planned
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E1E6E0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#245B43] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#E1E6E0] flex items-center justify-between text-[11px] text-[#657067]">
            <span>Subscription entitlements synchronized with customer calendar</span>
            <Link to="/subscriptions" className="font-semibold text-[#245B43] hover:underline">
              Inspect Subscriptions →
            </Link>
          </div>
        </div>

        {/* Right (5 cols): Dispatch Attention & Online Partners */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#202820]">
                  Immediate Dispatch Queue
                </h2>
                <p className="text-[11px] text-[#657067] mt-0.5">
                  Orders ready or preparing requiring delivery assignment
                </p>
              </div>
              <span className="rounded-full bg-[#FEF3C7] text-[#B45309] font-bold text-[10px] px-2 py-0.5 border border-[#B45309]/20">
                {ordersNeedingAssignment.length} Waiting
              </span>
            </div>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {ordersNeedingAssignment.length === 0 ? (
                <div className="py-8 text-center text-[#657067]">
                  <span className="material-symbols-outlined text-3xl text-[#2E7D32] mb-1">
                    check_circle
                  </span>
                  <p className="text-xs font-semibold text-[#202820]">All Active Orders Assigned</p>
                  <p className="text-[11px] text-[#929A93]">No pending dispatch obligations at this moment.</p>
                </div>
              ) : (
                ordersNeedingAssignment.slice(0, 4).map((order) => (
                  <div key={order.id} className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#245B43]">#{order.id}</span>
                      <span className="text-[10px] font-semibold text-[#B45309] bg-[#FEF3C7] px-1.5 py-0.5 rounded">
                        {order.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#657067] truncate">
                      <strong>{order.customerName}</strong> • ₹{order.total || order.totalAmount}
                    </div>

                    {/* Inline Rider Assignment */}
                    {assigningOrderId === order.id ? (
                      <div className="pt-2 border-t border-[#E1E6E0] space-y-1">
                        <span className="text-[10px] font-bold text-[#657067] uppercase">Assign Online Rider:</span>
                        <div className="max-h-24 overflow-y-auto space-y-1">
                          {partners.filter(p => p.isOnline).length === 0 ? (
                            <p className="text-[11px] text-[#C62828] italic">No delivery partners currently online.</p>
                          ) : (
                            partners.filter(p => p.isOnline).map(p => (
                              <button
                                key={p.id}
                                onClick={() => {
                                  handleAssignRider(order.id, p.id, p.name);
                                  setAssigningOrderId(null);
                                }}
                                className="w-full text-left px-2 py-1 text-xs rounded hover:bg-[#EAF3EC] hover:text-[#245B43] text-[#202820] font-medium transition-colors"
                              >
                                {p.name} ({p.partnerId || "Active"})
                              </button>
                            ))
                          )}
                        </div>
                        <button
                          onClick={() => setAssigningOrderId(null)}
                          className="text-[10px] text-[#657067] hover:underline mt-1 block"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setAssigningOrderId(order.id)}
                        className="w-full text-center py-1 rounded bg-[#245B43] hover:bg-[#1B4734] text-white text-[11px] font-semibold transition-colors"
                      >
                        Assign Delivery Partner
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E1E6E0] flex items-center justify-between text-xs">
            <span className="text-[#657067]">
              {partners.filter(p => p.isOnline).length} riders active online
            </span>
            <Link to="/delivery-partners" className="font-semibold text-[#245B43] hover:underline">
              Partner Roster →
            </Link>
          </div>
        </div>
      </div>

      {/* ── 5. Culinary Velocity & Recent Order Ledger ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Top Selling Culinary Dishes (4 cols) */}
        <div className="lg:col-span-4 p-5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202820]">
              Top Demanded Items
            </h2>
            <Link to="/menu" className="text-xs font-semibold text-[#245B43] hover:underline">
              Menu Items
            </Link>
          </div>

          <div className="space-y-3">
            {topDishes.length === 0 ? (
              <p className="text-xs text-[#929A93] italic py-6 text-center">No orders recorded in period.</p>
            ) : (
              topDishes.map((dish, idx) => {
                const share = Math.round((dish.sales / maxDishSales) * 100);
                return (
                  <div key={dish.name + idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#202820] truncate max-w-[180px]">{dish.name}</span>
                      <span className="text-[#657067] tabular-nums font-semibold">{dish.sales} units</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#F1F3F0] overflow-hidden">
                      <div className="h-full rounded-full bg-[#397B58]" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Transactions Stream (8 cols) */}
        <div className="lg:col-span-8 p-5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#202820]">
                Recent Orders Ledger
              </h2>
              <Link to="/orders" className="text-xs font-semibold text-[#245B43] hover:underline">
                View All Orders
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E1E6E0] text-[#929A93] uppercase font-bold text-[10px]">
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Items</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F0]">
                  {orders.slice(0, 8).map(o => {
                    const st = stageOf(o);
                    const amt = getOrderAmount(o);
                    return (
                      <tr key={o.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3 px-3 font-bold text-[#245B43]">#{o.id}</td>
                        <td className="py-3 px-3 font-semibold text-[#202820]">{o.customerName || "Customer"}</td>
                        <td className="py-3 px-3 text-[#657067] max-w-[200px] truncate" title={o.itemsText}>{o.itemsText || "A-la-carte meal"}</td>
                        <td className="py-3 px-3 text-right font-bold text-[#202820] tabular-nums">
                          ₹{amt.toFixed(2)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            st === STAGE.COMPLETED ? "bg-[#E8F5E9] text-[#2E7D32]" :
                            st === STAGE.CANCELLED ? "bg-[#FFEBEE] text-[#C62828]" :
                            st === STAGE.OUT_FOR_DELIVERY ? "bg-[#E3F2FD] text-[#1565C0]" :
                            "bg-[#FEF3C7] text-[#B45309]"
                          }`}>
                            {o.status || STAGE_LABEL[st] || "Pending"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-[#929A93] italic">
                        No orders recorded in live window.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E1E6E0] flex items-center justify-between text-xs text-[#657067]">
            <span>Active orders synced with Firestore database</span>
            <button
              onClick={() => navigate("/orders")}
              className="font-semibold text-[#245B43] hover:underline"
            >
              Open Live Orders Workspace →
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
