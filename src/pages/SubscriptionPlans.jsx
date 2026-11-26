import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveCollection } from "../hooks/useLiveCollection";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import * as repos from "../repositories";
import PageHeader from "../components/PageHeader";
import KPICard from "../components/KPICard";

const ALL_MEAL_SLOTS = [
  { id: "breakfast", label: "Morning Breakfast", time: "7:00 AM - 9:30 AM", icon: "🍳" },
  { id: "lunch", label: "Afternoon Lunch", time: "12:00 PM - 2:30 PM", icon: "🥗" },
  { id: "snacks", label: "Evening Snacks", time: "4:30 PM - 6:30 PM", icon: "🍇" },
  { id: "dinner", label: "Night Dinner", time: "7:30 PM - 10:00 PM", icon: "🍗" },
];

const DIET_CATEGORIES = [
  "All",
  "Weight Loss",
  "High Protein",
  "Balanced Diet",
  "Keto & Low Carb",
  "Diabetic Friendly",
  "Traditional Homestyle",
];

export const SubscriptionPlans = () => {
  const { addToast } = useUiStore();
  const { user } = useAuthStore();
  const { data: plans = [], loading, error } = useLiveCollection("mealPlanRepository");

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedDuration, setSelectedDuration] = useState("All");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initial Form State supporting all 7 meal slot combinations
  const defaultFormState = {
    title: "",
    subtitle: "",
    description: "",
    category: "Weight Loss",
    foodType: "Veg",
    planType: "WEEKLY", // DAILY, WEEKLY, MONTHLY, CUSTOM
    durationType: "weekly",
    durationDays: 7,
    availableDays: "Monday to Sunday",
    coveredSlots: ["lunch", "dinner"],
    price: "",
    discountedPrice: "",
    calories: "",
    protein: "",
    carbs: "",
    fats: "",
    fiber: "",
    imageUrl: "",
    isPopular: false,
    isActive: true,
  };

  const [formData, setFormData] = useState(defaultFormState);

  // Filtered plans
  const filteredPlans = useMemo(() => {
    return (plans || []).filter((p) => {
      if (p.isDeleted === true) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = (p.title || "").toLowerCase().includes(q);
        const matchCat = (p.category || "").toLowerCase().includes(q);
        if (!matchTitle && !matchCat) return false;
      }
      if (selectedCategory !== "All" && p.category !== selectedCategory) {
        return false;
      }
      if (selectedDuration !== "All") {
        if (selectedDuration === "Weekly" && p.durationDays !== 7) return false;
        if (selectedDuration === "Monthly" && p.durationDays !== 30) return false;
        if (selectedDuration === "Daily" && p.durationDays !== 1) return false;
      }
      return true;
    });
  }, [plans, search, selectedCategory, selectedDuration]);

  // Executive Metric Strip
  const stats = useMemo(() => {
    const total = plans.filter((p) => !p.isDeleted).length;
    const active = plans.filter((p) => !p.isDeleted && p.isActive !== false).length;
    const totalSubs = plans.reduce((acc, p) => acc + Number(p.activeSubscribers || 0), 0);
    const avgPrice = total > 0
      ? Math.round(plans.reduce((acc, p) => acc + Number(p.discountedPrice || p.price || 0), 0) / total)
      : 0;

    return { total, active, totalSubs, avgPrice };
  }, [plans]);

  const openCreateModal = () => {
    setEditingPlan(null);
    setFormData(defaultFormState);
    setIsModalOpen(true);
  };

  const openEditModal = (plan) => {
    setEditingPlan(plan);
    setFormData({
      title: plan.title || "",
      subtitle: plan.subtitle || "",
      description: plan.description || "",
      category: plan.category || "Weight Loss",
      foodType: plan.foodType || "Veg",
      planType: plan.planType || "WEEKLY",
      durationType: plan.durationType || "weekly",
      durationDays: Number(plan.durationDays || 7),
      availableDays: plan.availableDays || "Monday to Sunday",
      coveredSlots: Array.isArray(plan.coveredSlots) && plan.coveredSlots.length > 0
        ? plan.coveredSlots
        : (Array.isArray(plan.slots) ? plan.slots : ["lunch", "dinner"]),
      price: plan.price || "",
      discountedPrice: plan.discountedPrice || plan.offerPrice || "",
      calories: plan.calories || "",
      protein: plan.protein || "",
      carbs: plan.carbs || "",
      fats: plan.fats || "",
      fiber: plan.fiber || "",
      imageUrl: plan.imageUrl || "",
      isPopular: Boolean(plan.isPopular),
      isActive: plan.isActive !== false,
    });
    setIsModalOpen(true);
  };

  const handleDuplicate = async (plan) => {
    try {
      const duplicateData = {
        ...plan,
        title: `${plan.title} (Copy)`,
        activeSubscribers: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      delete duplicateData.id;
      await repos.mealPlanRepository.create(duplicateData);
      addToast("Plan duplicated successfully!", "success");
    } catch (e) {
      addToast(`Duplicate failed: ${e.message}`, "error");
    }
  };

  const handleTogglePublish = async (plan) => {
    try {
      await repos.mealPlanRepository.update(plan.id, {
        isActive: !plan.isActive,
      });
      addToast(
        plan.isActive ? "Plan unpublished from customer catalog" : "Plan published to customer catalog",
        "success"
      );
    } catch (e) {
      addToast(`Update failed: ${e.message}`, "error");
    }
  };

  const handleArchiveOrDelete = async (plan) => {
    const activeSubs = Number(plan.activeSubscribers || 0);
    if (activeSubs > 0) {
      if (!window.confirm(`This plan has ${activeSubs} active subscribers. Archiving it will prevent new sign-ups while maintaining existing customer deliveries. Proceed?`)) {
        return;
      }
      try {
        await repos.mealPlanRepository.update(plan.id, {
          isActive: false,
          isArchived: true,
        });
        addToast("Plan archived safely without affecting existing subscribers", "success");
      } catch (e) {
        addToast(`Archive failed: ${e.message}`, "error");
      }
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete unused plan "${plan.title}"?`)) {
      return;
    }
    try {
      await repos.mealPlanRepository.delete(plan.id);
      addToast("Unused plan draft removed successfully", "success");
    } catch (e) {
      addToast(`Delete failed: ${e.message}`, "error");
    }
  };

  const handleSlotToggle = (slotId) => {
    setFormData((prev) => {
      const current = new Set(prev.coveredSlots);
      if (current.has(slotId)) {
        if (current.size === 1) {
          addToast("At least one meal slot must be included.", "warning");
          return prev;
        }
        current.delete(slotId);
      } else {
        current.add(slotId);
      }
      return { ...prev, coveredSlots: Array.from(current) };
    });
  };

  const handleDurationChange = (type) => {
    let days = 7;
    let pType = "WEEKLY";
    if (type === "daily") { days = 1; pType = "DAILY"; }
    else if (type === "monthly") { days = 30; pType = "MONTHLY"; }
    else if (type === "custom") { days = formData.durationDays || 14; pType = "CUSTOM"; }

    setFormData((prev) => ({
      ...prev,
      durationType: type,
      planType: pType,
      durationDays: days,
    }));
  };

  // Live calculation of delivery days & total meal entitlements
  const liveCalculation = useMemo(() => {
    const days = Number(formData.durationDays || 7);
    const slotsCount = (formData.coveredSlots || []).length;
    let deliveryDays = days;
    if (formData.availableDays === "Monday to Friday") {
      deliveryDays = Math.round((days / 7) * 5);
    }
    const totalEntitlements = deliveryDays * slotsCount;
    const effPrice = Number(formData.discountedPrice || formData.price || 0);
    const avgPerMeal = totalEntitlements > 0 && effPrice > 0 ? Math.round(effPrice / totalEntitlements) : 0;

    return { deliveryDays, totalEntitlements, avgPerMeal };
  }, [formData.durationDays, formData.coveredSlots, formData.availableDays, formData.discountedPrice, formData.price]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      addToast("Plan Title is required.", "error");
      return;
    }
    if (!formData.price || Number(formData.price) <= 0) {
      addToast("Please enter a valid regular price.", "error");
      return;
    }
    if ((formData.coveredSlots || []).length === 0) {
      addToast("Select at least one meal slot.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: formData.title.trim(),
        subtitle: formData.subtitle.trim(),
        description: formData.description.trim(),
        category: formData.category,
        foodType: formData.foodType,
        planType: formData.planType,
        subscriptionType: "diet",
        durationType: formData.durationType,
        durationDays: Number(formData.durationDays),
        availableDays: formData.availableDays,
        slots: formData.coveredSlots,
        coveredSlots: formData.coveredSlots,
        mealsPerDay: formData.coveredSlots.length,
        price: Number(formData.price),
        regularPrice: Number(formData.price),
        discountedPrice: formData.discountedPrice ? Number(formData.discountedPrice) : Number(formData.price),
        offerPrice: formData.discountedPrice ? Number(formData.discountedPrice) : Number(formData.price),
        calories: formData.calories ? Number(formData.calories) : null,
        protein: formData.protein ? Number(formData.protein) : null,
        carbs: formData.carbs ? Number(formData.carbs) : null,
        fats: formData.fats ? Number(formData.fats) : null,
        fiber: formData.fiber ? Number(formData.fiber) : null,
        imageUrl: formData.imageUrl || "",
        isPopular: Boolean(formData.isPopular),
        isActive: Boolean(formData.isActive),
        version: editingPlan ? (editingPlan.version || 1) + 1 : 1,
        totalEntitlements: liveCalculation.totalEntitlements,
        deliveryDaysCount: liveCalculation.deliveryDays,
        averageMealPrice: liveCalculation.avgPerMeal,
      };

      if (editingPlan) {
        await repos.mealPlanRepository.update(editingPlan.id, payload);
        addToast(`Subscription plan "${formData.title}" updated!`, "success");
      } else {
        await repos.mealPlanRepository.create(payload);
        addToast(`New subscription plan "${formData.title}" created successfully!`, "success");
      }

      setIsModalOpen(false);
      setEditingPlan(null);
    } catch (err) {
      addToast(`Save failed: ${err.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <PageHeader
        title="Subscription Commercial Plans"
        subtitle="Manage customer subscription packages, commercial pricing, durations, and multi-slot meal entitlements."
        breadcrumbs={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Food & Subscriptions", to: "/subscriptions" },
          { label: "Subscription Plans" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/subscriptions"
              className="px-3.5 py-2 text-xs font-semibold text-[#202820] bg-white border border-[#E1E6E0] rounded-xl hover:bg-[#FAF8F5] transition flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px] text-[#657067]">event_repeat</span>
              Active Subscriptions
            </Link>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 text-xs font-bold text-white bg-[#245B43] hover:bg-[#1E4D38] rounded-xl transition flex items-center gap-1.5 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              Create Commercial Plan
            </button>
          </div>
        }
      />

      {/* ── Metric Strip ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Commercial Plans"
          value={stats.total}
          subtitle={`${stats.active} Published & Active`}
          icon="card_membership"
        />
        <KPICard
          title="Active Subscribers"
          value={stats.totalSubs}
          subtitle="Currently enrolled customers"
          icon="group"
          variant="success"
        />
        <KPICard
          title="Average Plan Price"
          value={`₹${stats.avgPrice.toLocaleString("en-IN")}`}
          subtitle="Across all packages"
          icon="payments"
        />
        <KPICard
          title="Meal Combinations"
          value="All 7 Supported"
          subtitle="Breakfast, Lunch, Snacks, Dinner"
          icon="restaurant"
        />
      </div>

      {/* ── Filters & Search ── */}
      <div className="bg-white rounded-2xl border border-[#E1E6E0] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">search</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plan title, diet category..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#FAF8F5] border border-[#E1E6E0] focus:outline-none focus:border-[#245B43] focus:bg-white transition"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs bg-[#FAF8F5] border border-[#E1E6E0] rounded-xl px-3 py-2 text-slate-700 font-medium focus:outline-none focus:border-[#245B43]"
          >
            {DIET_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Duration Filter */}
          <select
            value={selectedDuration}
            onChange={(e) => setSelectedDuration(e.target.value)}
            className="text-xs bg-[#FAF8F5] border border-[#E1E6E0] rounded-xl px-3 py-2 text-slate-700 font-medium focus:outline-none focus:border-[#245B43]"
          >
            <option value="All">All Durations</option>
            <option value="Daily">Daily (1 Day)</option>
            <option value="Weekly">Weekly (7 Days)</option>
            <option value="Monthly">Monthly (30 Days)</option>
          </select>
        </div>
      </div>

      {/* ── Plans Data Grid ── */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-3 border-[#245B43] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500 font-medium">Loading subscription plans...</p>
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E1E6E0] p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">inventory_2</span>
          <h3 className="text-base font-bold text-slate-800">No Subscription Plans Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            {search ? "No plans match your current search and filters." : "Create your first commercial subscription package to start enrolling subscribers."}
          </p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 text-xs font-bold text-white bg-[#245B43] rounded-xl hover:bg-[#1E4D38] transition inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Create Commercial Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPlans.map((plan) => {
            const slots = Array.isArray(plan.coveredSlots) && plan.coveredSlots.length > 0
              ? plan.coveredSlots
              : (Array.isArray(plan.slots) ? plan.slots : ["lunch", "dinner"]);
            const effPrice = Number(plan.discountedPrice || plan.offerPrice || plan.price || 0);
            const regPrice = Number(plan.regularPrice || plan.price || 0);
            const hasDiscount = regPrice > effPrice;
            const totalEntitlements = Number(plan.totalEntitlements || ((plan.durationDays || 7) * slots.length));
            const avgPerMeal = totalEntitlements > 0 ? Math.round(effPrice / totalEntitlements) : 0;

            return (
              <div
                key={plan.id}
                className="bg-white rounded-2xl border border-[#E1E6E0] p-5 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        plan.foodType === "Non-Veg"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}>
                        {plan.foodType || "Veg"}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#FAF8F5] text-[#657067] border border-[#E1E6E0]">
                        {plan.category || "Diet Plan"}
                      </span>
                      {plan.isPopular && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">star</span> Popular
                        </span>
                      )}
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      plan.isActive !== false
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}>
                      {plan.isActive !== false ? "Published" : "Draft"}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#245B43] transition-colors leading-snug">
                    {plan.title}
                  </h3>
                  {plan.subtitle && (
                    <p className="text-xs text-slate-500 mt-0.5 font-medium line-clamp-1">{plan.subtitle}</p>
                  )}

                  {/* Meal Slots Rail */}
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Included Meals ({slots.length} Slots)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_MEAL_SLOTS.map((s) => {
                        const included = slots.includes(s.id);
                        if (!included) return null;
                        return (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] text-xs font-semibold text-slate-700"
                          >
                            <span>{s.icon}</span>
                            {s.label.split(" ")[1] || s.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Entitlement & Calendar Info */}
                  <div className="mt-3 p-2.5 rounded-xl bg-[#F7F8F6] border border-[#E1E6E0] text-xs flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Duration</div>
                      <div className="font-bold text-slate-800">{plan.durationDays || 7} Days</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Total Meals</div>
                      <div className="font-bold text-[#245B43]">{totalEntitlements} Meals</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Avg / Meal</div>
                      <div className="font-bold text-slate-800">₹{avgPerMeal}</div>
                    </div>
                  </div>
                </div>

                {/* Pricing & Footer Actions */}
                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-slate-900 tabular-nums">
                        ₹{effPrice.toLocaleString("en-IN")}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs text-slate-400 line-through tabular-nums">
                          ₹{regPrice.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      {plan.activeSubscribers || 0} active subscribers
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleTogglePublish(plan)}
                      title={plan.isActive ? "Unpublish Plan" : "Publish Plan"}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {plan.isActive ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                    <button
                      onClick={() => handleDuplicate(plan)}
                      title="Duplicate Plan"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    >
                      <span className="material-symbols-outlined text-[18px]">content_copy</span>
                    </button>
                    <button
                      onClick={() => openEditModal(plan)}
                      title="Edit Plan"
                      className="p-1.5 rounded-lg text-slate-600 hover:text-[#245B43] hover:bg-emerald-50 transition"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button
                      onClick={() => handleArchiveOrDelete(plan)}
                      title="Archive / Delete Plan"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create / Edit Commercial Plan Modal ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-[#E1E6E0] shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#E1E6E0] flex items-center justify-between bg-[#FAF8F5]">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingPlan ? "Edit Subscription Plan" : "Create Commercial Subscription Plan"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure packages, prices, delivery schedules &amp; multi-slot entitlements.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Plan Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. 7-Day Lean Protein & Weight Loss Plan"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Subtitle / Tagline</label>
                  <input
                    type="text"
                    value={formData.subtitle}
                    onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                    placeholder="e.g. High-fiber balanced meals for sustained energy"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Diet Classification</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                  >
                    {DIET_CATEGORIES.filter((c) => c !== "All").map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Food Type</label>
                  <select
                    value={formData.foodType}
                    onChange={(e) => setFormData({ ...formData, foodType: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                  >
                    <option value="Veg">Vegetarian Only (Pure Veg)</option>
                    <option value="Non-Veg">Non-Vegetarian &amp; Poultry</option>
                    <option value="Both">Both Veg &amp; Non-Veg Options</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Available Delivery Days</label>
                  <select
                    value={formData.availableDays}
                    onChange={(e) => setFormData({ ...formData, availableDays: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-medium"
                  >
                    <option value="Monday to Sunday">Everyday (Monday to Sunday, 7 days/wk)</option>
                    <option value="Monday to Friday">Weekdays Only (Monday to Friday, 5 days/wk)</option>
                    <option value="Monday, Wednesday, Friday">Alternate Days (Mon, Wed, Fri)</option>
                  </select>
                </div>
              </div>

              {/* ── Meal Slot Selection (All 7 Combinations) ── */}
              <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E1E6E0] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">
                      Included Meal Slots (All 15 Nonempty Combinations Supported)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Independent selection: {formData.coveredSlots.map(s => s[0].toUpperCase() + s.slice(1)).join(" + ") || "None selected"}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF3EC] text-[#245B43] border border-emerald-200">
                    {formData.coveredSlots.length} Slots Selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {ALL_MEAL_SLOTS.map((s) => {
                    const active = formData.coveredSlots.includes(s.id);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => handleSlotToggle(s.id)}
                        className={`p-3 rounded-xl border text-left transition flex items-center justify-between ${
                          active
                            ? "bg-white border-[#245B43] shadow-xs"
                            : "bg-white/60 border-slate-200 text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{s.icon}</span>
                          <div>
                            <div className={`font-bold ${active ? "text-slate-900" : "text-slate-500"}`}>{s.label}</div>
                            <div className="text-[10px] text-slate-400 font-medium">{s.time}</div>
                          </div>
                        </div>
                        <span className={`material-symbols-outlined text-lg ${active ? "text-[#245B43]" : "text-slate-300"}`}>
                          {active ? "check_circle" : "radio_button_unchecked"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration & Live Calculation */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Duration Type</label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0]">
                    {[
                      { id: "daily", label: "Daily" },
                      { id: "weekly", label: "Weekly" },
                      { id: "monthly", label: "Monthly" },
                    ].map((d) => (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => handleDurationChange(d.id)}
                        className={`py-1.5 rounded-lg text-center font-bold text-xs transition ${
                          formData.durationType === d.id
                            ? "bg-white text-[#245B43] shadow-xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Duration Days</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={formData.durationDays}
                    onChange={(e) => setFormData({ ...formData, durationDays: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-bold"
                  />
                </div>

                {/* Calculation Summary Pill */}
                <div className="p-3 rounded-xl bg-[#EAF3EC] border border-emerald-200/80 flex flex-col justify-center">
                  <div className="text-[10px] font-bold text-[#245B43] uppercase tracking-wider">Entitlements Generated</div>
                  <div className="text-sm font-black text-slate-900 mt-0.5">
                    {liveCalculation.totalEntitlements} Meals ({liveCalculation.deliveryDays} Delivery Days)
                  </div>
                  <div className="text-[10px] text-[#657067] mt-0.5 font-medium">
                    Average: ₹{liveCalculation.avgPerMeal} / meal
                  </div>
                </div>
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Regular Package Price (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="e.g. 2499"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Discounted Offer Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.discountedPrice}
                    onChange={(e) => setFormData({ ...formData, discountedPrice: e.target.value })}
                    placeholder="Leave empty if no discount"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:border-[#245B43] focus:outline-none font-bold text-sm"
                  />
                </div>
              </div>

              {/* Nutrition Macros */}
              <div className="p-4 rounded-2xl bg-white border border-[#E1E6E0] space-y-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Nutrition Macros (Per Day Target)</span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold block mb-1">Calories (kcal)</label>
                    <input
                      type="number"
                      value={formData.calories}
                      onChange={(e) => setFormData({ ...formData, calories: e.target.value })}
                      placeholder="e.g. 1650"
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold block mb-1">Protein (g)</label>
                    <input
                      type="number"
                      value={formData.protein}
                      onChange={(e) => setFormData({ ...formData, protein: e.target.value })}
                      placeholder="e.g. 85"
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold block mb-1">Carbs (g)</label>
                    <input
                      type="number"
                      value={formData.carbs}
                      onChange={(e) => setFormData({ ...formData, carbs: e.target.value })}
                      placeholder="e.g. 140"
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold block mb-1">Fats (g)</label>
                    <input
                      type="number"
                      value={formData.fats}
                      onChange={(e) => setFormData({ ...formData, fats: e.target.value })}
                      placeholder="e.g. 45"
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold block mb-1">Fiber (g)</label>
                    <input
                      type="number"
                      value={formData.fiber}
                      onChange={(e) => setFormData({ ...formData, fiber: e.target.value })}
                      placeholder="e.g. 28"
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E1E6E0] bg-[#FAF8F5] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Status & Featured */}
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-[#245B43] focus:ring-[#245B43]"
                  />
                  <span className="font-bold text-slate-800">Publish immediately to customer application</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isPopular}
                    onChange={(e) => setFormData({ ...formData, isPopular: e.target.checked })}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-bold text-slate-800">Feature as "Popular / Recommended"</span>
                </label>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-[#E1E6E0] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E1E6E0] text-slate-600 hover:bg-[#FAF8F5] font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#245B43] hover:bg-[#1E4D38] text-white font-bold transition shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmitting ? "Saving Plan..." : editingPlan ? "Save Plan Changes" : "Publish Commercial Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionPlans;
