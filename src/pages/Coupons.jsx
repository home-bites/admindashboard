import React, { useState, useEffect, useMemo } from "react";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import { useCouponStore } from "../store/couponStore";
import { notificationRepository } from "../repositories";
import EmptyState from "../components/EmptyState";
import * as LoadingComponents from "../components/LoadingComponents";

const SLOT_CONFIG = [
  { id: "breakfast", label: "Breakfast", icon: "wb_twilight" },
  { id: "lunch", label: "Lunch", icon: "sunny" },
  { id: "snacks", label: "Snacks", icon: "coffee" },
  { id: "dinner", label: "Dinner", icon: "dark_mode" },
];

export const Coupons = () => {
  const { addToast } = useUiStore();
  const { user } = useAuthStore();
  const {
    coupons,
    loading,
    subscribeCoupons,
    disconnectCoupons,
    addCoupon,
    updateCoupon,
    deleteCoupon,
  } = useCouponStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editCouponId, setEditCouponId] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [historyDrawerCoupon, setHistoryDrawerCoupon] = useState(null);

  // Form Fields
  const [couponName, setCouponName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [category, setCategory] = useState("BOTH"); // FOOD_ORDER | SUBSCRIPTION | BOTH
  const [discountType, setDiscountType] = useState("Percentage"); // Percentage | Flat Discount
  const [discountValue, setDiscountValue] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [minOrder, setMinOrder] = useState("0");
  const [validFrom, setValidFrom] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [totalLimit, setTotalLimit] = useState("1000");
  const [userLimit, setUserLimit] = useState("1");
  const [campaignBudget, setCampaignBudget] = useState("");
  const [userEligibility, setUserEligibility] = useState("ALL"); // ALL | NEW_CUSTOMERS | FIRST_SUBSCRIPTION | RETURNING_SUBSCRIPTION

  // Subscription Specific Rules
  const [appliesRegular, setAppliesRegular] = useState(true);
  const [appliesSubscription, setAppliesSubscription] = useState(true);
  const [subWeekly, setSubWeekly] = useState(true);
  const [subMonthly, setSubMonthly] = useState(true);
  const [subQuarterly, setSubQuarterly] = useState(true);
  const [allowedSlots, setAllowedSlots] = useState(["breakfast", "lunch", "snacks", "dinner"]);
  const [appliesRenewal, setAppliesRenewal] = useState(true);
  const [appliesSwitching, setAppliesSwitching] = useState(false);

  // Control States
  const [status, setStatus] = useState("Active"); // Active | Inactive | Expired
  const [showToCustomer, setShowToCustomer] = useState(true); // Customer Visibility: ON/OFF
  const [autoApply, setAutoApply] = useState(false);

  useEffect(() => {
    subscribeCoupons();
    return () => disconnectCoupons();
  }, [subscribeCoupons, disconnectCoupons]);

  // Handle Category Sync
  const handleCategoryChange = (cat) => {
    setCategory(cat);
    if (cat === "FOOD_ORDER") {
      setAppliesRegular(true);
      setAppliesSubscription(false);
    } else if (cat === "SUBSCRIPTION") {
      setAppliesRegular(false);
      setAppliesSubscription(true);
    } else {
      setAppliesRegular(true);
      setAppliesSubscription(true);
    }
  };

  const handleOpenAddModal = (cat = "BOTH") => {
    setEditCouponId(null);
    setCouponName("");
    setCode("");
    setDescription("");
    setTerms("Valid on select meal plans and orders. Cannot be combined with other promotional offers.");
    setCategory(cat);
    if (cat === "FOOD_ORDER") {
      setAppliesRegular(true);
      setAppliesSubscription(false);
    } else if (cat === "SUBSCRIPTION") {
      setAppliesRegular(false);
      setAppliesSubscription(true);
    } else {
      setAppliesRegular(true);
      setAppliesSubscription(true);
    }
    setDiscountType("Percentage");
    setDiscountValue("15");
    setMaxDiscount("250");
    setMinOrder("500");
    setValidFrom(new Date().toISOString().split("T")[0]);
    setExpiryDate(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
    setTotalLimit("1000");
    setUserLimit("1");
    setCampaignBudget("50000");
    setUserEligibility("ALL");
    setSubWeekly(true);
    setSubMonthly(true);
    setSubQuarterly(true);
    setAllowedSlots(["breakfast", "lunch", "snacks", "dinner"]);
    setAppliesRenewal(true);
    setAppliesSwitching(true);
    setStatus("Active");
    setShowToCustomer(true);
    setAutoApply(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (coupon) => {
    setEditCouponId(coupon.id);
    setCouponName(coupon.name || coupon.couponName || coupon.title || "");
    setCode(coupon.code || "");
    setDescription(coupon.description || "");
    setTerms(coupon.terms || "Standard terms apply.");

    const cat = coupon.category || (coupon.appliesSubscription && !coupon.appliesRegular ? "SUBSCRIPTION" : (!coupon.appliesSubscription && coupon.appliesRegular ? "FOOD_ORDER" : "BOTH"));
    setCategory(cat);

    const dbType = coupon.discountType || "percentage";
    setDiscountType(dbType === "flat" ? "Flat Discount" : "Percentage");
    setDiscountValue(coupon.discountValue?.toString() || "");
    setMaxDiscount((coupon.maxDiscount || coupon.maxDiscountAmount || "").toString());
    setMinOrder((coupon.minimumOrderValue !== undefined ? coupon.minimumOrderValue : coupon.minOrder || 0).toString());
    setValidFrom(coupon.validFrom || coupon.startDate || new Date().toISOString().split("T")[0]);
    const exp = coupon.expiryDate || coupon.expiresAt || coupon.expiry || "";
    setExpiryDate(exp === "No Expiry" ? "" : exp);
    setTotalLimit((coupon.totalLimit || 1000).toString());
    setUserLimit((coupon.userLimit || coupon.perCustomerLimit || 1).toString());
    setCampaignBudget((coupon.campaignBudget || "").toString());
    setUserEligibility(coupon.userEligibility || (coupon.isFirstSubscriptionOnly ? "FIRST_SUBSCRIPTION" : "ALL"));

    setAppliesRegular(coupon.appliesRegular !== false);
    setAppliesSubscription(coupon.appliesSubscription !== false);
    setSubWeekly(coupon.subWeekly !== false);
    setSubMonthly(coupon.subMonthly !== false);
    setSubQuarterly(coupon.subQuarterly !== false);
    setAllowedSlots(coupon.allowedSlots && coupon.allowedSlots.length > 0 ? coupon.allowedSlots : ["breakfast", "lunch", "snacks", "dinner"]);
    setAppliesRenewal(coupon.appliesRenewal !== false);
    setAppliesSwitching(coupon.appliesSwitching === true);

    setStatus(coupon.status || (coupon.isActive !== false ? "Active" : "Inactive"));
    setShowToCustomer(coupon.showToCustomer !== undefined ? coupon.showToCustomer : !coupon.isHidden);
    setAutoApply(coupon.autoApply || false);

    setIsModalOpen(true);
  };

  const handleSlotToggle = (slotId) => {
    if (allowedSlots.includes(slotId)) {
      if (allowedSlots.length === 1) {
        addToast("At least one meal slot must be selected", "warning");
        return;
      }
      setAllowedSlots(allowedSlots.filter((s) => s !== slotId));
    } else {
      setAllowedSlots([...allowedSlots, slotId]);
    }
  };

  const handleCopyCode = (codeText) => {
    navigator.clipboard?.writeText(codeText);
    setCopiedCode(codeText);
    addToast(`Coupon "${codeText}" copied to clipboard`, "info");
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      addToast("Please provide a valid coupon code", "error");
      return;
    }

    const minOrderVal = parseFloat(minOrder) || 0;
    const discountValNum = parseFloat(discountValue) || 0;
    const maxDiscountNum = parseFloat(maxDiscount) || (discountType === "Percentage" ? discountValNum * 2 : discountValNum);

    if (minOrderVal < 0) return addToast("Minimum order value cannot be negative", "error");
    if (discountValNum < 0 || maxDiscountNum < 0) return addToast("Discount cannot be negative", "error");
    if (discountType === "Percentage" && discountValNum > 100) return addToast("Percentage cannot exceed 100%", "error");
    if (parseInt(totalLimit) <= 0 || parseInt(userLimit) <= 0) return addToast("Limits must be greater than zero", "error");

    let displayType = "";
    if (discountType === "Percentage") {
      displayType = `${discountValNum}% Off`;
    } else {
      displayType = `₹${discountValNum}.00 Flat Off`;
    }

    const descText = description.trim() || `Get ${displayType} on orders above ₹${minOrderVal}`;

    const couponPayload = {
      name: couponName.trim() || code.toUpperCase(),
      code: code.toUpperCase().trim(),
      description: descText,
      terms: terms.trim(),
      category: category,
      discountType: discountType === "Percentage" ? "percentage" : "flat",
      discountValue: discountValNum,
      minOrderValue: minOrderVal,
      minOrder: minOrderVal,
      maxDiscount: maxDiscountNum,
      maxDiscountAmount: maxDiscountNum,
      validFrom: validFrom,
      expiresAt: expiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      totalLimit: parseInt(totalLimit) || 1000,
      userLimit: parseInt(userLimit) || 1,
      campaignBudget: parseFloat(campaignBudget) || null,
      userEligibility: userEligibility,
      isFirstSubscriptionOnly: userEligibility === "FIRST_SUBSCRIPTION",

      appliesRegular: appliesRegular,
      appliesSubscription: appliesSubscription,
      subWeekly: subWeekly,
      subMonthly: subMonthly,
      subQuarterly: subQuarterly,
      allowedSlots: allowedSlots,
      appliesRenewal: appliesRenewal,
      appliesSwitching: appliesSwitching,

      status: status,
      isActive: status === "Active",
      showToCustomer: showToCustomer,
      isHidden: !showToCustomer,
      isVisible: showToCustomer,
      autoApply: autoApply,

      type: displayType,
      expiry: expiryDate || null,
      hasExpiry: Boolean(expiryDate),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (editCouponId) {
        await updateCoupon(editCouponId, couponPayload, user);
        addToast(`Coupon "${code.toUpperCase()}" updated successfully`, "success");
      } else {
        await addCoupon(couponPayload, user);
        addToast(`New coupon "${code.toUpperCase()}" created`, "success");

        // Send marketing push notification if public and active
        if (showToCustomer === true && status === "Active") {
          try {
            await notificationRepository.create({
              userId: "all",
              type: "marketing",
              title: "New Offer Available!",
              message: `Use code ${code.toUpperCase()} to save ${displayType} on your next meal or subscription!`,
              isRead: false,
            });
          } catch (notifyErr) {
            console.warn("Notification non-fatal broadcast notice:", notifyErr);
          }
        }
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      addToast(`Failed to save coupon: ${err.message}`, "error");
    }
  };

  const handleDeleteCoupon = async (id, couponCode) => {
    if (window.confirm(`Are you sure you want to permanently delete coupon "${couponCode}"?`)) {
      try {
        await deleteCoupon(id, user);
        addToast(`Coupon "${couponCode}" deleted`, "success");
      } catch (err) {
        console.error(err);
        addToast("Failed to delete coupon", "error");
      }
    }
  };

  // ── Metrics Calculation (7 KPIs) ──
  const metrics = useMemo(() => {
    const total = coupons.length;
    const publicCoupons = coupons.filter((c) => (c.showToCustomer !== false && !c.isHidden) && (c.status === "Active" || c.isActive)).length;
    const hiddenCoupons = coupons.filter((c) => c.showToCustomer === false || c.isHidden || c.status === "Hidden").length;
    const subscriptionCoupons = coupons.filter((c) => c.category === "SUBSCRIPTION" || (c.appliesSubscription && !c.appliesRegular)).length;
    const foodCoupons = coupons.filter((c) => c.category === "FOOD_ORDER" || (c.appliesRegular && !c.appliesSubscription)).length;
    const totalRedemptions = coupons.reduce((acc, c) => acc + (c.redemptionCount || c.usageCount || 0), 0);
    const totalDiscountRupees = coupons.reduce((acc, c) => acc + (c.totalDiscountGivenRupees || (c.redemptionCount || 0) * (c.discountValue || 0)), 0);

    return {
      total,
      publicCoupons,
      hiddenCoupons,
      subscriptionCoupons,
      foodCoupons,
      totalRedemptions,
      totalDiscountRupees,
    };
  }, [coupons]);

  // ── Filter & Search Logic ──
  const filteredCoupons = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return coupons.filter((c) => {
      const matchesSearch =
        !q ||
        c.code?.toLowerCase().includes(q) ||
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      const isAct = c.status === "Active" || c.isActive;
      const isPub = c.showToCustomer !== false && !c.isHidden;
      const isExp = c.status === "Expired" || (c.expiresAt && new Date(c.expiresAt) < new Date());

      if (filterTab === "ALL") return true;
      if (filterTab === "FOOD_ORDER") return c.category === "FOOD_ORDER" || (c.appliesRegular && !c.appliesSubscription);
      if (filterTab === "SUBSCRIPTION") return c.category === "SUBSCRIPTION" || (c.appliesSubscription && !c.appliesRegular);
      if (filterTab === "UNIVERSAL") return c.category === "BOTH" || (c.appliesRegular && c.appliesSubscription);
      if (filterTab === "SCHEDULED") return c.validFrom && new Date(c.validFrom) > new Date();
      if (filterTab === "EXPIRED") return isExp;
      return true;
    });
  }, [coupons, searchQuery, filterTab]);

  if (loading && coupons.length === 0) {
    return <LoadingComponents.LoadingPage />;
  }

  return (
    <div className="p-8 space-y-6 bg-[#FBFBFA] min-h-screen">
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#245B43] text-2xl">confirmation_number</span>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight" style={{ fontFamily: "Outfit, sans-serif" }}>
              Unified Coupon &amp; Promotional Governance
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Authoritative rules for food orders, diet subscriptions, renewals, plan switching, and zero-payable vouchers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleOpenAddModal("FOOD_ORDER")}
            className="bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 transition-all flex items-center gap-1.5 shadow-3xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-blue-600">lunch_dining</span>
            Create Food Coupon
          </button>

          <button
            onClick={() => handleOpenAddModal("SUBSCRIPTION")}
            className="bg-[#245B43] hover:bg-[#1B4533] text-white font-bold text-xs px-4 py-2.5 rounded-xl border-t border-white/20 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">confirmation_number</span>
            Create Subscription Ticket
          </button>

          <button
            onClick={() => handleOpenAddModal("BOTH")}
            className="bg-emerald-50 hover:bg-emerald-100/80 text-emerald-900 font-bold text-xs px-3.5 py-2.5 rounded-xl border border-emerald-200 transition-all flex items-center gap-1.5 shadow-3xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-700">all_inclusive</span>
            Create Universal
          </button>
        </div>
      </div>

      {/* ── 7 KPI Metrics Row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Coupons</div>
          <div className="text-xl font-black text-slate-900 mt-1">{metrics.total}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Public (App)</div>
          <div className="text-xl font-black text-emerald-600 mt-1">{metrics.publicCoupons}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hidden (VIP)</div>
          <div className="text-xl font-black text-amber-600 mt-1">{metrics.hiddenCoupons}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subscription Plans</div>
          <div className="text-xl font-black text-purple-600 mt-1">{metrics.subscriptionCoupons}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Food Orders</div>
          <div className="text-xl font-black text-blue-600 mt-1">{metrics.foodCoupons}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Redemptions</div>
          <div className="text-xl font-black text-[#245B43] mt-1">{metrics.totalRedemptions}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-3xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Savings Created</div>
          <div className="text-xl font-black text-slate-800 mt-1">₹{metrics.totalDiscountRupees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</div>
        </div>
      </div>

      {/* ── Filter Toolbar ── */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs">
        <div className="relative w-full md:w-80">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-sm">search</span>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-[#245B43]"
            placeholder="Search coupon code, campaign, rules..."
            type="text"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {[
            { id: "ALL", label: "All Coupons" },
            { id: "FOOD_ORDER", label: "Food Orders" },
            { id: "SUBSCRIPTION", label: "Subscriptions" },
            { id: "UNIVERSAL", label: "Universal" },
            { id: "SCHEDULED", label: "Scheduled" },
            { id: "EXPIRED", label: "Expired" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                filterTab === tab.id
                  ? "bg-slate-900 text-white shadow-3xs"
                  : "bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Coupons Table List ── */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-3xs overflow-hidden">
        {filteredCoupons.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon="confirmation_number"
              title="No Coupons Found"
              description="No promotional coupons match your current filter settings."
              actionText="Create Coupon"
              onActionClick={handleOpenAddModal}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#FAF8F5] border-b border-slate-200/80 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Code &amp; Name</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Discount Engine</th>
                  <th className="px-5 py-3.5">Min Order</th>
                  <th className="px-5 py-3.5">Subscription Rules</th>
                  <th className="px-5 py-3.5">Redemptions</th>
                  <th className="px-5 py-3.5">App Visibility</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredCoupons.map((coupon) => {
                  const isHidden = coupon.showToCustomer === false || coupon.isHidden;
                  const isExpired = coupon.status === "Expired" || (coupon.expiresAt && new Date(coupon.expiresAt) < new Date());
                  const cCategory = coupon.category || (coupon.appliesSubscription && !coupon.appliesRegular ? "SUBSCRIPTION" : (!coupon.appliesSubscription && coupon.appliesRegular ? "FOOD_ORDER" : "BOTH"));

                  return (
                    <tr key={coupon.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Code & Name */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopyCode(coupon.code)}
                            title="Click to copy code"
                            className="font-black text-[#245B43] font-mono text-sm tracking-wide hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            {coupon.code}
                            <span className="material-symbols-outlined text-[13px] text-slate-400">
                              {copiedCode === coupon.code ? "check" : "content_copy"}
                            </span>
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-600 font-semibold mt-0.5 truncate max-w-[180px]">
                          {coupon.name || coupon.title || coupon.description}
                        </div>
                      </td>

                      {/* Category Badge */}
                      <td className="px-5 py-3.5">
                        {cCategory === "SUBSCRIPTION" && (
                          <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 text-[10px] font-bold px-2 py-0.5 rounded-md border border-purple-200">
                            <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                            Subscription
                          </span>
                        )}
                        {cCategory === "FOOD_ORDER" && (
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-md border border-blue-200">
                            <span className="material-symbols-outlined text-[12px]">lunch_dining</span>
                            Food Orders
                          </span>
                        )}
                        {cCategory === "BOTH" && (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md border border-emerald-200">
                            <span className="material-symbols-outlined text-[12px]">all_inclusive</span>
                            Unified Both
                          </span>
                        )}
                      </td>

                      {/* Discount Engine */}
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">
                          {coupon.discountType === "flat" ? `₹${coupon.discountValue} Flat Off` : `${coupon.discountValue}% Off`}
                        </div>
                        {coupon.maxDiscount && Number(coupon.maxDiscount) > 0 && (
                          <div className="text-[10px] text-slate-500 font-medium">
                            Max Cap: ₹{coupon.maxDiscount}
                          </div>
                        )}
                      </td>

                      {/* Min Order */}
                      <td className="px-5 py-3.5 font-mono text-slate-800 font-semibold">
                        ₹{(coupon.minimumOrderValue !== undefined ? coupon.minimumOrderValue : coupon.minOrder || 0).toFixed(0)}
                      </td>

                      {/* Subscription Rules */}
                      <td className="px-5 py-3.5">
                        {coupon.appliesSubscription !== false ? (
                          <div className="space-y-1">
                            <div className="flex gap-1 text-[9px] font-bold">
                              <span className={`px-1.5 py-0.5 rounded ${coupon.subWeekly !== false ? "bg-slate-200 text-slate-800" : "opacity-30 line-through text-slate-400"}`}>W</span>
                              <span className={`px-1.5 py-0.5 rounded ${coupon.subMonthly !== false ? "bg-slate-200 text-slate-800" : "opacity-30 line-through text-slate-400"}`}>M</span>
                              <span className={`px-1.5 py-0.5 rounded ${coupon.subQuarterly !== false ? "bg-slate-200 text-slate-800" : "opacity-30 line-through text-slate-400"}`}>Q</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                              {coupon.appliesRenewal && <span className="text-emerald-700 font-semibold" title="Valid on plan renewals">✓ Renewals</span>}
                              {coupon.appliesSwitching && <span className="text-purple-700 font-semibold" title="Valid on plan switches">✓ Switch</span>}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Not applicable</span>
                        )}
                      </td>

                      {/* Redemptions & Budget */}
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-slate-900">
                          {coupon.redemptionCount || coupon.usageCount || 0} / {coupon.totalLimit || "∞"}
                        </div>
                        {coupon.campaignBudget && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            Budget: ₹{coupon.campaignBudget}
                          </div>
                        )}
                      </td>

                      {/* App Visibility */}
                      <td className="px-5 py-3.5">
                        {isHidden ? (
                          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 font-bold text-[10px] px-2 py-0.5 rounded-full border border-amber-200">
                            <span className="material-symbols-outlined text-[12px]">visibility_off</span>
                            HIDDEN (Code)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] px-2 py-0.5 rounded-full border border-emerald-200">
                            <span className="material-symbols-outlined text-[12px]">visibility</span>
                            SHOW IN APP
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                            isExpired
                              ? "bg-slate-100 text-slate-600 border-slate-300"
                              : coupon.status === "Active" || coupon.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {isExpired ? "Expired" : coupon.status || (coupon.isActive ? "Active" : "Inactive")}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 text-right space-x-1">
                        <button
                          onClick={() => setHistoryDrawerCoupon(coupon)}
                          className="p-1.5 text-slate-400 hover:text-[#245B43] transition-colors rounded-lg hover:bg-slate-100 cursor-pointer"
                          title="View Coupon Redemptions & Audit Ledger"
                        >
                          <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(coupon)}
                          className="p-1.5 text-slate-400 hover:text-[#245B43] transition-colors rounded-lg hover:bg-slate-100 cursor-pointer"
                          title="Edit Coupon Configuration"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteCoupon(coupon.id, coupon.code)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-slate-100 cursor-pointer"
                          title="Delete Coupon"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Coupon Builder Modal / Drawer ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setIsModalOpen(false)}></div>
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl relative z-10 flex flex-col overflow-hidden max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-[#FAF8F5] flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900 flex items-center gap-2" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <span className="material-symbols-outlined text-[#245B43]">local_offer</span>
                  {editCouponId ? `Edit Coupon: ${code}` : "Coupon Campaign Builder"}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Configure financial discount, target category, meal slot restrictions, and user eligibility.
                </p>
              </div>
              <button
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer"
                onClick={() => setIsModalOpen(false)}
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Modal Body & Live Preview Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
              {/* Left Column: Form Settings (7 cols) */}
              <form onSubmit={handleSaveCoupon} className="lg:col-span-7 p-6 space-y-5 text-xs border-r border-slate-100">
                {/* Category Selector */}
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">Target Business Scope</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "BOTH", label: "Unified Both", icon: "all_inclusive" },
                      { id: "SUBSCRIPTION", label: "Subscriptions", icon: "calendar_today" },
                      { id: "FOOD_ORDER", label: "Food Orders", icon: "lunch_dining" },
                    ].map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => handleCategoryChange(c.id)}
                        className={`p-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          category === c.id
                            ? "bg-[#245B43]/10 border-[#245B43] text-[#245B43]"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <span className="material-symbols-outlined text-lg">{c.icon}</span>
                        <span className="text-[11px]">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Code & Campaign Name */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Coupon Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#245B43] font-mono font-black uppercase text-slate-900 tracking-wider"
                      placeholder="e.g. FITMEAL30"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Campaign Title</label>
                    <input
                      value={couponName}
                      onChange={(e) => setCouponName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#245B43] font-medium text-slate-900"
                      placeholder="e.g. 30% Off Subscriptions"
                      type="text"
                    />
                  </div>
                </div>

                {/* Description & Terms */}
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Customer Description</label>
                    <input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#245B43] font-medium text-slate-700"
                      placeholder="Short marketing hook shown in customer app offers"
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Terms &amp; Conditions</label>
                    <input
                      value={terms}
                      onChange={(e) => setTerms(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#245B43] font-medium text-slate-700"
                      placeholder="e.g. Applicable once per customer on monthly plans"
                      type="text"
                    />
                  </div>
                </div>

                {/* Discount Engine */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <span className="font-bold text-slate-900 block text-xs">Financial Discount Engine</span>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Type</label>
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                      >
                        <option value="Percentage">Percentage (%)</option>
                        <option value="Flat Discount">Flat (₹)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Value ({discountType === "Percentage" ? "%" : "₹"})</label>
                      <input
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-900"
                        placeholder="e.g. 20"
                        type="number"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Max Cap (₹)</label>
                      <input
                        value={maxDiscount}
                        onChange={(e) => setMaxDiscount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-900"
                        placeholder="e.g. 300"
                        type="number"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Min. Order Value (₹)</label>
                      <input
                        value={minOrder}
                        onChange={(e) => setMinOrder(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-900"
                        placeholder="0"
                        type="number"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Campaign Budget Cap (₹)</label>
                      <input
                        value={campaignBudget}
                        onChange={(e) => setCampaignBudget(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-900"
                        placeholder="e.g. 50000"
                        type="number"
                      />
                    </div>
                  </div>
                </div>

                {/* Subscription Specific Controls */}
                {appliesSubscription && (
                  <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-200 space-y-3">
                    <span className="font-bold text-purple-900 block text-xs">Diet Subscription Restrictions</span>

                    {/* Durations */}
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <span className="text-slate-600">Durations:</span>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={subWeekly} onChange={(e) => setSubWeekly(e.target.checked)} className="accent-[#245B43]" />
                        Weekly
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={subMonthly} onChange={(e) => setSubMonthly(e.target.checked)} className="accent-[#245B43]" />
                        Monthly
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={subQuarterly} onChange={(e) => setSubQuarterly(e.target.checked)} className="accent-[#245B43]" />
                        Quarterly
                      </label>
                    </div>

                    {/* Slots */}
                    <div>
                      <span className="text-slate-600 font-semibold block mb-1.5">Eligible Meal Slots:</span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {SLOT_CONFIG.map((slot) => {
                          const isSel = allowedSlots.includes(slot.id);
                          return (
                            <button
                              type="button"
                              key={slot.id}
                              onClick={() => handleSlotToggle(slot.id)}
                              className={`py-1 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                isSel
                                  ? "bg-purple-600 text-white border-purple-700"
                                  : "bg-white text-slate-500 border-slate-200"
                              }`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Renewal & Switching Toggles */}
                    <div className="flex items-center gap-6 pt-1 text-xs">
                      <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-800">
                        <input type="checkbox" checked={appliesRenewal} onChange={(e) => setAppliesRenewal(e.target.checked)} className="accent-[#245B43]" />
                        Allow on Renewals
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-800">
                        <input type="checkbox" checked={appliesSwitching} onChange={(e) => setAppliesSwitching(e.target.checked)} className="accent-[#245B43]" />
                        Allow on Plan Switching
                      </label>
                    </div>
                  </div>
                )}

                {/* ── Live Customer App Preview (BurgerMovieTicketCoupon Design) ── */}
                <div className="p-4 bg-slate-100 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[11px] text-slate-500 uppercase tracking-wider block">
                      Customer App Live Preview
                    </span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                      HOMBITES SPECIAL TICKET
                    </span>
                  </div>
                  <div className="relative flex rounded-2xl overflow-hidden border border-[#A8D5BA] shadow-xs bg-white">
                    {/* Left Burger Stub */}
                    <div className="w-24 bg-[#0B4D3B] text-white p-3 flex flex-col items-center justify-center text-center shrink-0 border-r-2 border-dashed border-[#A8D5BA]">
                      <span className="text-2xl mb-1">🍔</span>
                      <span className="text-[8px] font-black tracking-widest text-[#B7D52D] uppercase leading-tight">
                        HOMBITES SPECIAL TICKET
                      </span>
                    </div>
                    {/* Right Ticket Body */}
                    <div className="flex-1 p-3.5 bg-[#F8F5EE] flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-sm font-black text-[#0B4D3B]">
                            {discountType === "Percentage" ? `${discountValue || 0}% OFF` : `₹${discountValue || 0} FLAT OFF`}
                          </div>
                          <div className="text-[10px] text-slate-600 font-semibold line-clamp-1">
                            {couponName || description || "Special offer on your delicious meals"}
                          </div>
                        </div>
                        <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-white border border-[#0B4D3B]/20 text-[#0B4D3B]">
                          {code || "CODE"}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400 font-medium mt-2 flex justify-between">
                        <span>Min: ₹{minOrder || 0}</span>
                        <span>Expires: {expiryDate || "Never"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Eligibility & Limits */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">User Eligibility</label>
                    <select
                      value={userEligibility}
                      onChange={(e) => setUserEligibility(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                    >
                      <option value="ALL">All Users</option>
                      <option value="NEW_CUSTOMERS">New Customers Only</option>
                      <option value="FIRST_SUBSCRIPTION">1st Subscription Only</option>
                      <option value="RETURNING_SUBSCRIPTION">Returning Subscribers</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Total Limit</label>
                    <input
                      value={totalLimit}
                      onChange={(e) => setTotalLimit(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                      type="number"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Per User Limit</label>
                    <input
                      value={userLimit}
                      onChange={(e) => setUserLimit(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                      type="number"
                      required
                    />
                  </div>
                </div>

                {/* Dates & Status */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Valid From</label>
                    <input
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
                      type="date"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Expiry Date</label>
                    <input
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
                      type="date"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Expired">Expired</option>
                    </select>
                  </div>
                </div>

                {/* App Visibility Toggle */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block">Customer App Visibility</span>
                    <span className="text-[11px] text-slate-500">Public offers sheet vs private code-only voucher</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowToCustomer(true)}
                      className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        showToCustomer ? "bg-[#245B43] text-white" : "bg-white text-slate-600 border border-slate-200"
                      }`}
                    >
                      PUBLIC
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowToCustomer(false)}
                      className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        !showToCustomer ? "bg-amber-600 text-white" : "bg-white text-slate-600 border border-slate-200"
                      }`}
                    >
                      HIDDEN (CODE)
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold bg-white border border-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-white bg-[#245B43] hover:bg-[#1B4533] rounded-xl font-bold shadow-xs border-t border-white/20 cursor-pointer"
                  >
                    Save Coupon
                  </button>
                </div>
              </form>

              {/* Right Column: Live Customer App Preview (5 cols) */}
              <div className="lg:col-span-5 p-6 bg-[#F8F9F7] flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase text-[10px] tracking-wider mb-3">
                    <span className="material-symbols-outlined text-sm">phone_iphone</span>
                    Customer App Live Preview
                  </div>

                  {/* Customer App Card Mockup */}
                  <div className="bg-white rounded-2xl border border-emerald-500/30 p-4 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-[#245B43] text-white text-[9px] font-black uppercase px-2.5 py-0.5 rounded-bl-lg">
                      {showToCustomer ? "Public Offer" : "Code Only"}
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-[#245B43]/10 text-[#245B43] shrink-0">
                        <span className="material-symbols-outlined text-xl">local_offer</span>
                      </div>
                      <div className="space-y-1 pr-12">
                        <div className="font-black text-[#245B43] text-sm tracking-wide font-mono">
                          {code.trim().toUpperCase() || "COUPONCODE"}
                        </div>
                        <div className="font-extrabold text-slate-900 text-xs">
                          {discountType === "Percentage" ? `${discountValue || 0}% OFF` : `₹${discountValue || 0} FLAT OFF`}
                        </div>
                        <div className="text-[11px] text-slate-600 font-medium">
                          {description || `Save on orders above ₹${minOrder || 0}`}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 font-medium">
                        Min. Order ₹{minOrder || 0}
                      </span>
                      <span className="font-bold text-[#245B43] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        TAP TO APPLY
                      </span>
                    </div>

                    {terms && (
                      <div className="mt-2 text-[9px] text-slate-400 font-medium leading-tight">
                        * {terms}
                      </div>
                    )}
                  </div>

                  {/* Preview Breakdown Simulation */}
                  <div className="mt-6 p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2 text-xs">
                    <span className="font-bold text-slate-900 block text-[11px]">Checkout Calculation Sample</span>
                    <div className="flex justify-between text-slate-600">
                      <span>Sample Subscription (Monthly)</span>
                      <span className="font-mono font-medium">₹3,000.00</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Promo Discount ({code.trim().toUpperCase() || "CODE"})</span>
                      {(() => {
                        const val = parseFloat(discountValue) || 0;
                        const maxC = parseFloat(maxDiscount) || 9999;
                        let disc = discountType === "Percentage" ? (3000 * val) / 100 : val;
                        if (maxC > 0 && disc > maxC) disc = maxC;
                        return <span className="font-mono">- ₹{disc.toFixed(2)}</span>;
                      })()}
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex justify-between font-black text-slate-900 text-sm">
                      <span>Net Payable</span>
                      {(() => {
                        const val = parseFloat(discountValue) || 0;
                        const maxC = parseFloat(maxDiscount) || 9999;
                        let disc = discountType === "Percentage" ? (3000 * val) / 100 : val;
                        if (maxC > 0 && disc > maxC) disc = maxC;
                        const net = Math.max(0, 3000 - disc);
                        return <span className="text-[#245B43] font-mono">₹{net.toFixed(2)}</span>;
                      })()}
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-3 bg-slate-100/80 rounded-xl text-[10px] text-slate-500 font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-slate-400 text-sm">verified_user</span>
                  Server validates all calculations authoritatively in Cloud Functions before charge creation.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Coupon Redemption History Ledger Drawer ── */}
      {historyDrawerCoupon && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setHistoryDrawerCoupon(null)}></div>
          <div className="bg-white w-full max-w-md h-full relative z-10 flex flex-col shadow-2xl border-l border-slate-200">
            <div className="p-5 border-b border-slate-200 bg-[#FAF8F5] flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#245B43]">receipt_long</span>
                  Redemption Ledger: {historyDrawerCoupon.code}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Authoritative immutable purchase snapshots &amp; redemptions.
                </p>
              </div>
              <button
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer"
                onClick={() => setHistoryDrawerCoupon(null)}
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Summary Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Total Usage Count</span>
                  <span className="font-mono font-bold text-slate-900">{historyDrawerCoupon.redemptionCount || 0} times</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">User Limit</span>
                  <span className="font-mono font-bold text-slate-900">{historyDrawerCoupon.userLimit || 1} per customer</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Campaign Budget Cap</span>
                  <span className="font-mono font-bold text-slate-900">
                    {historyDrawerCoupon.campaignBudget ? `₹${historyDrawerCoupon.campaignBudget}` : "Unlimited"}
                  </span>
                </div>
              </div>

              {/* Redemptions List */}
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-2">
                  Recorded Redemptions
                </h4>
                {historyDrawerCoupon.redemptionCount === 0 || !historyDrawerCoupon.redemptions || historyDrawerCoupon.redemptions.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                    <span className="material-symbols-outlined text-3xl text-slate-300 block mb-1">history_toggle_off</span>
                    No redemptions recorded yet for coupon {historyDrawerCoupon.code}.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {historyDrawerCoupon.redemptions.map((red, idx) => (
                      <div key={idx} className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                        <div className="flex justify-between font-bold text-slate-900">
                          <span>{red.customerName || `Customer ${red.customerId?.slice(-5) || idx + 1}`}</span>
                          <span className="text-emerald-700 font-mono">- ₹{red.discountRupees}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono flex justify-between">
                          <span>Ref: {red.referenceId || red.subscriptionId || "N/A"}</span>
                          <span>{red.redeemedAt ? new Date(red.redeemedAt).toLocaleDateString("en-IN") : "Recent"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Coupons;
