import React, { useState, useEffect, useMemo } from "react";
import { useUiStore } from "../store/uiStore";
import { useAuthStore } from "../store/authStore";
import { useSeasonalThemeStore, BUILT_IN_THEMES } from "../store/seasonalThemeStore";
import { uploadFile } from "../firebase/storage";
import { optimizeImage } from "../utils/imageOptimizer";
import { AssetOptimizationModal } from "../components/AssetOptimizationModal";
import logoImg from "../assets/logo.jpg";

export const LAUNCHER_ICONS = [
  { key: "homebites_default", legacyKey: "default", name: "Classic HomBites", color: "#245B43", icon: "restaurant", img: "/app_icons/homebites_default.png", desc: "Core forest green with golden spoon mark" },
  { key: "homebites_diwali", legacyKey: "diwali", name: "Diwali Sparkle", color: "#8B1E0F", icon: "flare", img: "/app_icons/homebites_diwali.png", desc: "Festive diya with golden celebration halo" },
  { key: "homebites_sankranthi", legacyKey: "sankranthi", name: "Sankranthi Sun", color: "#9A3412", icon: "wb_sunny", img: "/app_icons/homebites_sankranthi.png", desc: "Harvest sugarcane and auspicious earthen pot" },
  { key: "homebites_ugadi", legacyKey: "ugadi", name: "Ugadi Blossom", color: "#15803D", icon: "eco", img: "/app_icons/homebites_ugadi.png", desc: "Mango leaf toran and traditional neem blossom" },
  { key: "homebites_christmas", legacyKey: "christmas", name: "Holiday Pine", color: "#1E3A1E", icon: "celebration", img: "/app_icons/homebites_christmas.png", desc: "Evergreen spruce and crimson holiday accent" },
  { key: "homebites_summer", legacyKey: "summer", name: "Summer Breeze", color: "#EA580C", icon: "sunny", img: "/app_icons/homebites_summer.png", desc: "Citrus warmth and refreshing coolers" },
  { key: "homebites_winter", legacyKey: "winter", name: "Winter Hearth", color: "#7C2D12", icon: "fireplace", img: "/app_icons/homebites_winter.png", desc: "Cozy warm spice and comforting soups" },
];

export const ThemeStudio = () => {
  const { addToast } = useUiStore();
  const { user } = useAuthStore();
  const {
    themes,
    activeTheme,
    subscribeThemes,
    disconnectThemes,
    publishTheme,
    restoreStandardTheme,
    saveCustomTheme,
  } = useSeasonalThemeStore();

  // Creative Studio Workspace Navigation
  const [activeSection, setActiveSection] = useState("library"); // 'library', 'palette', 'splash', 'hero', 'icons', 'calendar'

  // Device & Preview Mode
  const [deviceFrame, setDeviceFrame] = useState("mobile"); // 'mobile', 'desktop'
  const [previewScreen, setPreviewScreen] = useState("home"); // 'home', 'splash', 'login'
  const [iconShape, setIconShape] = useState("squircle"); // 'squircle', 'circle', 'rounded', 'teardrop'
  const [selectedMobileTab, setSelectedMobileTab] = useState(0); // 0: Home, 1: Cart, 2: Diet, 3: Orders, 4: Profile

  // Selected Theme in Workspace
  const [selectedTheme, setSelectedTheme] = useState(() => BUILT_IN_THEMES[0]);

  // Asset upload & optimization state
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingField, setUploadingField] = useState(null);
  const [optimizationData, setOptimizationData] = useState(null);
  const [showOptimizationModal, setShowOptimizationModal] = useState(false);
  const [pendingUploadField, setPendingUploadField] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Action Modals
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showRollbackModal, setShowRollbackModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRollbackRunning, setIsRollbackRunning] = useState(false);

  // Library Filtering
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    subscribeThemes();
    return () => disconnectThemes();
  }, [subscribeThemes, disconnectThemes]);

  useEffect(() => {
    if (activeTheme?.themeId) {
      const found = themes.find((t) => t.id === activeTheme.themeId);
      if (found) setSelectedTheme(found);
    }
  }, [activeTheme, themes]);

  const filteredThemes = useMemo(() => {
    return themes.filter((t) => {
      const matchesCat = categoryFilter === "all" || t.category === categoryFilter;
      const matchesSearch =
        t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.seasonalTag?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [themes, categoryFilter, searchQuery]);

  const handleColorChange = (key, value) => {
    setSelectedTheme((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleAssetUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (uploadingField || isOptimizing) {
      addToast({ type: "info", message: "Another asset operation is in progress." });
      return;
    }

    if (!user) {
      addToast({ type: "error", message: "Sign in as an administrator to upload creative assets." });
      return;
    }

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "video/mp4"];
    if (!allowedTypes.includes(file.type?.toLowerCase()) && !file.type?.startsWith("video/")) {
      addToast({ type: "error", message: "Only PNG, JPEG, WebP, GIF, and MP4 files are permitted." });
      return;
    }

    setIsOptimizing(true);
    addToast({ type: "info", message: "Analyzing and optimizing asset resolution..." });

    try {
      const result = await optimizeImage(file, field);
      setOptimizationData(result);
      setPendingUploadField(field);
      setShowOptimizationModal(true);
    } catch (optErr) {
      addToast({ type: "error", message: `Optimization failed: ${optErr.message}` });
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleConfirmOptimizedUpload = async () => {
    if (!optimizationData || !pendingUploadField) return;

    const fileToUpload = optimizationData.optimizedFile || optimizationData.optimizedBlob;
    setUploadingField(pendingUploadField);
    setUploadProgress(10);

    try {
      const sanitizedName = fileToUpload.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const path = `theme-assets/${pendingUploadField}_${Date.now()}_${sanitizedName}`;
      const url = await uploadFile(fileToUpload, path, (pct) => setUploadProgress(pct));

      setSelectedTheme((prev) => ({
        ...prev,
        [pendingUploadField]: url,
      }));

      addToast({
        type: "success",
        message: `Asset optimized (-${optimizationData.savingsPercent}%) and bound to theme!`,
      });
      setShowOptimizationModal(false);
      setOptimizationData(null);
      setPendingUploadField(null);
    } catch (err) {
      addToast({ type: "error", message: `Upload failed: ${err.message}` });
    } finally {
      setUploadingField(null);
      setUploadProgress(0);
    }
  };

  const handleConfirmPublish = async () => {
    setIsPublishing(true);
    try {
      await publishTheme(selectedTheme, user);
      addToast({
        type: "success",
        message: `Theme "${selectedTheme.name}" published! Customer app will seamlessly adapt on next launch.`,
      });
      setShowPublishModal(false);
    } catch (err) {
      addToast({ type: "error", message: `Publishing failed: ${err.message}` });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleConfirmRollback = async () => {
    setIsRollbackRunning(true);
    try {
      await restoreStandardTheme(user);
      addToast({
        type: "success",
        message: "Emergency Rollback executed: Standard HomBites brand identity restored.",
      });
      setShowRollbackModal(false);
    } catch (err) {
      addToast({ type: "error", message: `Rollback failed: ${err.message}` });
    } finally {
      setIsRollbackRunning(false);
    }
  };

  const handleSaveTheme = async () => {
    try {
      await saveCustomTheme(selectedTheme, user);
      addToast({ type: "success", message: `Theme "${selectedTheme.name}" saved to library.` });
    } catch (err) {
      addToast({ type: "error", message: `Save failed: ${err.message}` });
    }
  };

  const isCurrentActive = (themeId) => {
    return activeTheme?.isActive && activeTheme?.themeId === themeId;
  };

  const currentIcon = useMemo(() => {
    return LAUNCHER_ICONS.find(i => i.key === selectedTheme.launcherIconKey) || LAUNCHER_ICONS[0];
  }, [selectedTheme.launcherIconKey]);

  return (
    <div className="space-y-5 antialiased text-[#202820]">
      
      {/* ── 1. Top Studio Toolbar ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#EAF3EC] border border-[#245B43]/20 flex items-center justify-center text-[#245B43]">
            <span className="material-symbols-outlined text-[22px]">palette</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#202820]" style={{ fontFamily: "Outfit, sans-serif" }}>
                HomBites Creative Studio V2.1
              </h1>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                isCurrentActive(selectedTheme.id)
                  ? "bg-[#E8F5E9] text-[#2E7D32] border border-[#2E7D32]/20"
                  : "bg-[#FEF3C7] text-[#B45309] border border-[#B45309]/20"
              }`}>
                {isCurrentActive(selectedTheme.id) ? "Live Published" : "Draft Session"}
              </span>
            </div>
            <p className="text-xs text-[#657067]">
              Current Canvas: <strong className="text-[#202820]">{selectedTheme.name}</strong> • {selectedTheme.category || "Seasonal"}
            </p>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Device Frame Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#F1F3F0] border border-[#E1E6E0]">
            <button
              onClick={() => setDeviceFrame("mobile")}
              className={`p-1.5 rounded-md transition-all ${
                deviceFrame === "mobile" ? "bg-white text-[#245B43] shadow-2xs font-bold" : "text-[#657067] hover:text-[#202820]"
              }`}
              title="Customer Mobile App Simulation"
            >
              <span className="material-symbols-outlined text-[16px]">smartphone</span>
            </button>
            <button
              onClick={() => setDeviceFrame("desktop")}
              className={`p-1.5 rounded-md transition-all ${
                deviceFrame === "desktop" ? "bg-white text-[#245B43] shadow-2xs font-bold" : "text-[#657067] hover:text-[#202820]"
              }`}
              title="Web Desktop Preview"
            >
              <span className="material-symbols-outlined text-[16px]">laptop</span>
            </button>
          </div>

          {/* Screen Stage Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#F1F3F0] border border-[#E1E6E0] text-xs">
            {["home", "splash", "login"].map((screen) => (
              <button
                key={screen}
                onClick={() => setPreviewScreen(screen)}
                className={`px-2.5 py-1 rounded-md capitalize font-medium transition-all ${
                  previewScreen === screen
                    ? "bg-white text-[#202820] shadow-2xs font-semibold"
                    : "text-[#657067] hover:text-[#202820]"
                }`}
              >
                {screen}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-[#E1E6E0] mx-1" />

          {/* Emergency Rollback */}
          <button
            onClick={() => setShowRollbackModal(true)}
            className="px-2.5 py-1.5 rounded-lg border border-[#C62828]/25 bg-[#FFEBEE] hover:bg-[#FFEBEE]/80 text-[#C62828] text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Immediately clear overrides and restore default brand"
          >
            <span className="material-symbols-outlined text-[15px]">restore</span>
            <span className="hidden md:inline">Restore Default</span>
          </button>

          {/* Save Draft */}
          <button
            onClick={handleSaveTheme}
            className="px-3 py-1.5 rounded-lg border border-[#E1E6E0] bg-white hover:bg-[#F1F3F0] text-[#202820] text-xs font-semibold flex items-center gap-1 transition-colors shadow-2xs"
          >
            <span className="material-symbols-outlined text-[15px]">save</span>
            <span>Save Draft</span>
          </button>

          {/* Publish Button */}
          <button
            onClick={() => setShowPublishModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[#245B43] hover:bg-[#1B4734] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <span className="material-symbols-outlined text-[15px]">cloud_upload</span>
            <span>Publish Theme</span>
          </button>
        </div>
      </div>

      {/* ── 2. Studio Layout (Left Navigator + Center Canvas + Right Inspector) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* Left Studio Navigator (3 cols) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="p-3 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle space-y-1">
            <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#929A93] block">
              Creative Navigator
            </span>
            {[
              { id: "library", label: "Seasonal Themes", icon: "collections" },
              { id: "palette", label: "Brand Colors & Tokens", icon: "palette" },
              { id: "splash", label: "Splash Screen Studio", icon: "branding_watermark" },
              { id: "hero", label: "Hero & Promotional Banners", icon: "view_carousel" },
              { id: "icons", label: "Launcher Icons Suite", icon: "apps" },
              { id: "calendar", label: "Campaign Calendar", icon: "calendar_month" },
            ].map((nav) => (
              <button
                key={nav.id}
                onClick={() => setActiveSection(nav.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  activeSection === nav.id
                    ? "bg-[#EAF3EC] text-[#245B43] font-semibold shadow-2xs"
                    : "text-[#657067] hover:bg-[#F1F3F0] hover:text-[#202820]"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {nav.icon}
                </span>
                <span>{nav.label}</span>
              </button>
            ))}
          </div>

          {/* Quick Info Box */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E1E6E0] text-xs space-y-2">
            <span className="font-bold text-[#202820] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#245B43]">bolt</span>
              Dynamic Client Dispatch
            </span>
            <p className="text-[11px] text-[#657067] leading-relaxed">
              Theme updates save to <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#E1E6E0]">/appSettings/seasonalTheme</code>. The customer app dynamically adapts without requiring app store updates.
            </p>
          </div>

          {/* Active Asset Info */}
          <div className="p-4 rounded-xl bg-white border border-[#E1E6E0] text-xs space-y-2 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#929A93] block">
              Active Icon Asset
            </span>
            <div className="flex items-center gap-3">
              <img
                src={currentIcon.img}
                alt={currentIcon.name}
                className="w-10 h-10 rounded-xl border border-[#E1E6E0] object-cover shadow-2xs"
                onError={(e) => { e.target.src = "/icon.jpg"; }}
              />
              <div>
                <span className="font-bold text-xs text-[#202820] block">{currentIcon.name}</span>
                <span className="text-[10px] text-[#657067] block">{currentIcon.desc}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Central Live Preview Canvas (5 cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-[#FAF8F5] border border-[#E1E6E0] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center min-h-[640px] shadow-subtle relative overflow-hidden">
            {/* Top Frame Status Indicator */}
            <div className="w-full flex items-center justify-between pb-3 mb-3 border-b border-[#E1E6E0] text-xs">
              <span className="text-[#657067] font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-[#245B43]">visibility</span>
                {deviceFrame === "mobile" ? "Customer Mobile Viewport (Flutter Shell)" : "Web Desktop Canvas"}
              </span>
              <span className="text-[10px] font-mono text-[#929A93] uppercase font-bold tracking-wider">
                {previewScreen.toUpperCase()} SIMULATION
              </span>
            </div>

            {/* Mobile Smartphone Frame Simulation */}
            {deviceFrame === "mobile" ? (
              <div className="w-[320px] h-[580px] rounded-[38px] bg-[#FFFFFF] border-[8px] border-[#202820] shadow-2xl overflow-hidden flex flex-col relative select-none">
                
                {/* Smartphone Dynamic Island / Speaker Notch */}
                <div className="h-6 bg-[#202820] flex justify-center items-center shrink-0">
                  <div className="w-24 h-3.5 rounded-full bg-[#353D35] flex items-center justify-end px-2">
                    <div className="w-2 h-2 rounded-full bg-[#1A1A1A] mr-1" />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#0D2419]" />
                  </div>
                </div>

                {/* Mobile Screen Contents by Preview Mode */}
                <div className="flex-1 overflow-y-auto bg-white flex flex-col justify-between" style={{ backgroundColor: selectedTheme.backgroundColor || "#FFFFFF" }}>
                  
                  {previewScreen === "splash" ? (
                    /* Splash Screen Preview */
                    <div
                      className="flex-1 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden"
                      style={{
                        backgroundColor: selectedTheme.primaryColor || "#245B43",
                        backgroundImage: selectedTheme.splashImageUrl ? `url(${selectedTheme.splashImageUrl})` : "none",
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }}
                    >
                      <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" />
                      <div className="relative z-10 flex flex-col items-center">
                        <img
                          src="/customer_assets/auth_logo.png"
                          alt="HomBites"
                          className="w-20 h-20 rounded-2xl shadow-xl mb-3 object-contain"
                          onError={(e) => { e.target.src = "/customer_assets/app_icon.png"; }}
                        />
                        <h3 className="text-white font-bold text-xl tracking-wide" style={{ fontFamily: "Outfit, sans-serif" }}>
                          HomBites
                        </h3>
                        <p className="text-white/80 text-xs mt-1 font-medium">
                          Homestyle Meals & Meal Plans
                        </p>
                        <div className="mt-8 flex gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-white/60 animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-white/80 animate-bounce [animation-delay:0.2s]" />
                          <span className="w-2 h-2 rounded-full bg-white animate-bounce [animation-delay:0.4s]" />
                        </div>
                      </div>
                    </div>
                  ) : previewScreen === "login" ? (
                    /* Customer App Login Preview */
                    <div className="flex-1 flex flex-col bg-[#F7F8F6]">
                      <div
                        className="h-44 p-4 flex flex-col justify-end text-white relative overflow-hidden"
                        style={{
                          backgroundColor: selectedTheme.primaryColor || "#245B43",
                          backgroundImage: "url(/customer_assets/login_hero_bg.jpg)",
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                        <div className="relative z-10">
                          <img src="/customer_assets/auth_logo.png" alt="HomBites" className="w-10 h-10 object-contain mb-1" />
                          <h4 className="text-base font-bold">Welcome to HomBites</h4>
                          <p className="text-[11px] text-white/90">Fresh daily food from local kitchens</p>
                        </div>
                      </div>
                      
                      <div className="p-4 space-y-3.5 -mt-2 bg-[#F7F8F6] rounded-t-2xl flex-1">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-[#657067] uppercase">Enter Mobile Number</label>
                          <div className="h-9 rounded-lg bg-white border border-[#E1E6E0] px-3 flex items-center gap-2 text-xs text-[#202820] shadow-2xs">
                            <span className="font-bold text-[#657067]">+91</span>
                            <span className="text-[#929A93]">98765 43210</span>
                          </div>
                        </div>
                        <button
                          className="w-full py-2.5 rounded-lg text-white font-bold text-xs shadow-xs"
                          style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}
                        >
                          Send OTP
                        </button>
                        <p className="text-[9px] text-[#929A93] text-center">
                          By continuing, you agree to our Terms & Privacy Policy
                        </p>
                      </div>
                    </div>
                  ) : (
                    /* Customer App Home Screen Preview (Exact Flutter Shell Replica) */
                    <div className="flex-1 flex flex-col justify-between overflow-hidden">
                      <div className="overflow-y-auto flex-1 pb-16">
                        
                        {/* 1. Location & Search Header */}
                        <div
                          className="p-3 bg-white border-b border-[#E1E6E0] sticky top-0 z-10 cursor-pointer"
                          onClick={() => setActiveSection("palette")}
                          title="Click to customize palette"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px] text-[#245B43]">location_on</span>
                              <div className="leading-tight">
                                <span className="text-[10px] font-bold text-[#202820] block">Deliver to • Current Location</span>
                                <span className="text-[9px] text-[#657067] block truncate max-w-[170px]">Select delivery address or saved location</span>
                              </div>
                            </div>
                            <div className="w-7 h-7 rounded-full bg-[#F1F3F0] flex items-center justify-center text-[#202820] text-xs font-bold">
                              <span className="material-symbols-outlined text-[15px]">notifications</span>
                            </div>
                          </div>

                          {/* Search Input Box */}
                          <div className="mt-2 h-7.5 px-2.5 rounded-lg bg-[#F7F8F6] border border-[#E1E6E0] flex items-center gap-2 text-[11px] text-[#929A93]">
                            <span className="material-symbols-outlined text-[14px]">search</span>
                            <span>Search meals, thalis, diet bowls...</span>
                          </div>

                          {/* Dietary Filter Chips */}
                          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-[9px] font-semibold text-[#657067]">
                            <span className="px-2 py-0.5 rounded-full bg-[#EAF3EC] text-[#245B43] border border-[#245B43]/20 shrink-0">Pure Veg</span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-[#E1E6E0] shrink-0">Diet Plans</span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-[#E1E6E0] shrink-0">High Protein</span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-[#E1E6E0] shrink-0">Under 30m</span>
                          </div>
                        </div>

                        {/* 2. Hero Promotional Banner */}
                        <div
                          className="p-3 cursor-pointer group"
                          onClick={() => setActiveSection("hero")}
                          title="Click to edit Hero Banner & Taglines"
                        >
                          <div
                            className="p-3.5 rounded-xl text-white space-y-1 relative overflow-hidden shadow-xs border border-black/5"
                            style={{
                              background: selectedTheme.heroBannerUrl
                                ? `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.6)), url(${selectedTheme.heroBannerUrl}) center/cover`
                                : `linear-gradient(135deg, ${selectedTheme.primaryColor || "#245B43"}, ${selectedTheme.secondaryColor || "#1B4734"})`,
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-white uppercase tracking-wider">
                                {selectedTheme.seasonalTag || "Festive Specials"}
                              </span>
                              <span className="material-symbols-outlined text-sm text-white/70 group-hover:text-white transition-colors">edit</span>
                            </div>
                            <h4 className="text-xs font-bold leading-snug text-white pt-1 max-w-[200px]" style={{ fontFamily: "Outfit, sans-serif" }}>
                              {selectedTheme.greetingText || "Wholesome Feasts Prepared Daily with Care"}
                            </h4>
                            <button
                              className="mt-2 px-2.5 py-1 rounded text-[10px] font-bold bg-white text-[#202820] shadow-2xs hover:bg-[#F1F3F0]"
                            >
                              Order Now
                            </button>
                          </div>
                        </div>

                        {/* 3. Category Carousel */}
                        <div className="px-3 pb-2">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold text-[#202820]">Categories</span>
                            <span className="text-[9px] font-semibold text-[#245B43]">See All</span>
                          </div>
                          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                            {[
                              { name: "All", img: "/customer_assets/category_all.jpg" },
                              { name: "Thalis", icon: "🍛" },
                              { name: "Diet Meals", icon: "🥗" },
                              { name: "Biryani", icon: "🍚" },
                              { name: "Curries", icon: "🥘" },
                            ].map((cat, i) => (
                              <div key={i} className="flex flex-col items-center gap-1 shrink-0">
                                <div className="w-11 h-11 rounded-full bg-[#F1F3F0] border border-[#E1E6E0] flex items-center justify-center text-sm shadow-2xs overflow-hidden">
                                  {cat.img ? (
                                    <img src={cat.img} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <span>{cat.icon}</span>
                                  )}
                                </div>
                                <span className="text-[9px] font-semibold text-[#657067]">{cat.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 4. Meal Subscriptions Card (4 Slots) */}
                        <div
                          className="px-3 pb-2 cursor-pointer"
                          onClick={() => setActiveSection("hero")}
                          title="Click to configure subscription banner"
                        >
                          <div
                            className="p-3 rounded-xl bg-gradient-to-r from-[#EAF3EC] to-[#F3F8F4] border border-[#245B43]/20 flex items-center justify-between"
                          >
                            <div className="space-y-0.5">
                              <span className="text-[9px] font-bold text-[#245B43] uppercase tracking-wider block">
                                4-Slot Meal Plans
                              </span>
                              <span className="text-[11px] font-bold text-[#202820] block">
                                Breakfast • Lunch • Snacks • Dinner
                              </span>
                              <span className="text-[9px] text-[#657067] block">
                                Save up to 30% • Custom Daily Nutrition
                              </span>
                            </div>
                            <button
                              className="px-2 py-1 rounded-md text-[9px] font-bold text-white shadow-2xs shrink-0"
                              style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}
                            >
                              Explore
                            </button>
                          </div>
                        </div>

                        {/* 5. Food Menu Mockup */}
                        <div className="px-3 space-y-2">
                          <span className="text-[11px] font-bold text-[#202820] block">Daily Kitchen Specials</span>
                          <div className="p-2.5 rounded-lg bg-white border border-[#E1E6E0] flex items-center justify-between shadow-2xs">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-sm border border-emerald-600 p-0.5 flex items-center justify-center">
                                  <span className="w-1 h-1 rounded-full bg-emerald-600" />
                                </span>
                                <span className="text-[11px] font-bold text-[#202820]">Nutri Balanced Thali</span>
                              </div>
                              <span className="text-[10px] font-bold text-[#245B43]">₹160</span>
                              <span className="text-[9px] text-[#929A93] block">Dal Tadka, Paneer, 3 Phulkas, Rice, Salad</span>
                            </div>
                            <button
                              className="px-2.5 py-1 rounded-md text-[10px] font-bold text-white shadow-2xs"
                              style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}
                            >
                              ADD +
                            </button>
                          </div>
                        </div>

                      </div>

                      {/* 6. Exact Customer App Bottom Navigation Shell with Floating Center Diet Button */}
                      <div className="relative h-13 border-t border-[#E1E6E0] bg-white flex items-center justify-around px-2 shrink-0">
                        
                        {/* Tab 0: Home */}
                        <button
                          onClick={() => setSelectedMobileTab(0)}
                          className="flex flex-col items-center justify-center flex-1 py-1"
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={{ color: selectedMobileTab === 0 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            home
                          </span>
                          <span
                            className="text-[9px] font-bold mt-0.5"
                            style={{ color: selectedMobileTab === 0 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            Home
                          </span>
                        </button>

                        {/* Tab 1: Cart */}
                        <button
                          onClick={() => setSelectedMobileTab(1)}
                          className="flex flex-col items-center justify-center flex-1 py-1 relative"
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={{ color: selectedMobileTab === 1 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            shopping_bag
                          </span>
                          <span
                            className="text-[9px] font-bold mt-0.5"
                            style={{ color: selectedMobileTab === 1 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            Cart
                          </span>
                          <span className="absolute top-1 right-3 w-3 h-3 rounded-full bg-[#C62828] text-white text-[8px] font-bold flex items-center justify-center">
                            1
                          </span>
                        </button>

                        {/* Center Elevated Diet Button (Exact Match to Flutter Shell) */}
                        <div className="flex-1 flex flex-col items-center justify-center relative -top-3">
                          <button
                            onClick={() => {
                              setSelectedMobileTab(2);
                              setActiveSection("palette");
                            }}
                            className="w-11 h-11 rounded-full shadow-md flex items-center justify-center border-2 border-white text-white transition-transform active:scale-95"
                            style={{
                              backgroundColor: selectedTheme.primaryColor || "#245B43",
                              boxShadow: `0 4px 14px ${selectedTheme.primaryColor || "#245B43"}55`,
                            }}
                            title="Center Floating Meal Plans & Subscriptions Button"
                          >
                            <span className="material-symbols-outlined text-[22px]">eco</span>
                          </button>
                          <span
                            className="text-[8px] font-bold mt-0.5"
                            style={{ color: selectedMobileTab === 2 ? (selectedTheme.primaryColor || "#245B43") : "#657067" }}
                          >
                            Diet
                          </span>
                        </div>

                        {/* Tab 3: Orders */}
                        <button
                          onClick={() => setSelectedMobileTab(3)}
                          className="flex flex-col items-center justify-center flex-1 py-1"
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={{ color: selectedMobileTab === 3 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            receipt_long
                          </span>
                          <span
                            className="text-[9px] font-bold mt-0.5"
                            style={{ color: selectedMobileTab === 3 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            Orders
                          </span>
                        </button>

                        {/* Tab 4: Profile */}
                        <button
                          onClick={() => setSelectedMobileTab(4)}
                          className="flex flex-col items-center justify-center flex-1 py-1"
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={{ color: selectedMobileTab === 4 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            person
                          </span>
                          <span
                            className="text-[9px] font-bold mt-0.5"
                            style={{ color: selectedMobileTab === 4 ? (selectedTheme.primaryColor || "#245B43") : "#929A93" }}
                          >
                            Profile
                          </span>
                        </button>

                      </div>

                    </div>
                  )}

                </div>
              </div>
            ) : (
              /* Desktop Web Canvas Preview */
              <div className="w-full h-[460px] rounded-xl bg-white border border-[#E1E6E0] shadow-lg flex flex-col overflow-hidden">
                <div className="h-8 bg-[#FAF8F5] border-b border-[#E1E6E0] px-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C62828]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2E7D32]" />
                    <span className="ml-3 text-[11px] font-mono text-[#657067]">hombites.com</span>
                  </div>
                  <span className="text-[10px] font-bold text-[#929A93]">DESKTOP EXPERIENCE</span>
                </div>
                <div className="flex-1 p-8 flex flex-col justify-center items-center text-center space-y-4" style={{ background: `linear-gradient(135deg, ${selectedTheme.backgroundColor || "#FAF8F5"}, #FFFFFF)` }}>
                  <span className="px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase" style={{ backgroundColor: selectedTheme.accentColor || "#EAF3EC", color: selectedTheme.primaryColor || "#245B43" }}>
                    {selectedTheme.seasonalTag || "Welcome"}
                  </span>
                  <h3 className="text-2xl font-bold text-[#202820] max-w-md" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {selectedTheme.greetingText || "Wholesome Homestyle Meals Delivered Daily"}
                  </h3>
                  <p className="text-xs text-[#657067] max-w-sm">
                    Enjoy healthy nutritious daily meal plans across Breakfast, Lunch, Snacks and Dinner crafted with pure ingredients.
                  </p>
                  <button className="px-5 py-2 rounded-lg text-white font-bold text-xs shadow-xs" style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}>
                    Explore Subscription Plans
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Preview Footnote */}
            <p className="mt-4 text-[11px] text-[#929A93] text-center">
              Real-time interactive mobile preview mimicking customer Flutter app navigation shell and branding.
            </p>
          </div>
        </div>

        {/* Right Properties Inspector (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E1E6E0]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#202820]">
                Properties Inspector
              </h2>
              <span className="text-[10px] font-semibold text-[#657067] capitalize">
                {activeSection} Mode
              </span>
            </div>

            {/* Section-Specific Properties */}
            {activeSection === "library" && (
              <div className="space-y-3">
                <span className="text-xs font-semibold text-[#657067] block">Select Preset Theme:</span>
                <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                  {filteredThemes.map((t) => {
                    const isSelected = selectedTheme.id === t.id;
                    const isLive = isCurrentActive(t.id);
                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedTheme(t)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          isSelected
                            ? "bg-[#EAF3EC] border-[#245B43] shadow-2xs"
                            : "bg-[#FAF8F5] border-[#E1E6E0] hover:border-[#CDD4CB]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#202820]">{t.name}</span>
                          {isLive && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#E8F5E9] text-[#2E7D32]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#657067] mt-0.5 line-clamp-1">{t.description}</p>
                        <div className="mt-2 flex items-center gap-1.5">
                          <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: t.primaryColor }} />
                          <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: t.accentColor || "#FF7A00" }} />
                          <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: t.backgroundColor || "#FFFFFF" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSection === "palette" && (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Primary Brand Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedTheme.primaryColor || "#245B43"}
                      onChange={(e) => handleColorChange("primaryColor", e.target.value)}
                      className="h-8 w-10 rounded border border-[#E1E6E0] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={selectedTheme.primaryColor || "#245B43"}
                      onChange={(e) => handleColorChange("primaryColor", e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E1E6E0] font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Secondary Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedTheme.accentColor || "#397B58"}
                      onChange={(e) => handleColorChange("accentColor", e.target.value)}
                      className="h-8 w-10 rounded border border-[#E1E6E0] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={selectedTheme.accentColor || "#397B58"}
                      onChange={(e) => handleColorChange("accentColor", e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E1E6E0] font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Canvas Background Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedTheme.backgroundColor || "#F8F5EE"}
                      onChange={(e) => handleColorChange("backgroundColor", e.target.value)}
                      className="h-8 w-10 rounded border border-[#E1E6E0] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={selectedTheme.backgroundColor || "#F8F5EE"}
                      onChange={(e) => handleColorChange("backgroundColor", e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E1E6E0] font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === "hero" && (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Seasonal Headline
                  </label>
                  <input
                    type="text"
                    value={selectedTheme.greetingText || ""}
                    onChange={(e) => setSelectedTheme((prev) => ({ ...prev, greetingText: e.target.value }))}
                    placeholder="e.g. Hearty Winter Feasts"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E1E6E0] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Campaign Tag / Badge
                  </label>
                  <input
                    type="text"
                    value={selectedTheme.seasonalTag || ""}
                    onChange={(e) => setSelectedTheme((prev) => ({ ...prev, seasonalTag: e.target.value }))}
                    placeholder="e.g. Winter Special"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E1E6E0] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#657067] uppercase mb-1">
                    Hero Banner Media
                  </label>
                  <label className="flex items-center justify-center p-4 border border-dashed border-[#E1E6E0] rounded-xl hover:bg-[#F1F3F0] cursor-pointer transition-colors text-center">
                    <input
                      type="file"
                      accept="image/*,video/mp4"
                      onChange={(e) => handleAssetUpload(e, "heroBannerUrl")}
                      className="hidden"
                    />
                    <span className="material-symbols-outlined text-2xl text-[#657067] mr-2">upload_file</span>
                    <span className="text-xs font-semibold text-[#202820]">Upload & Optimize Banner</span>
                  </label>
                  {selectedTheme.heroBannerUrl && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] text-[#2E7D32] truncate">✓ Asset bound: {selectedTheme.heroBannerUrl}</p>
                      <button
                        onClick={() => setSelectedTheme(prev => ({ ...prev, heroBannerUrl: "" }))}
                        className="text-[10px] text-[#C62828] hover:underline"
                      >
                        Reset to default banner
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeSection === "splash" && (
              <div className="space-y-4 text-xs">
                <p className="text-[11px] text-[#657067] leading-relaxed">
                  Upload customer mobile splash artwork. Assets are analyzed for aspect ratio and automatically compressed to WebP format.
                </p>
                <label className="flex items-center justify-center p-6 border border-dashed border-[#E1E6E0] rounded-xl hover:bg-[#F1F3F0] cursor-pointer transition-colors text-center">
                  <input
                    type="file"
                    accept="image/*,video/mp4"
                    onChange={(e) => handleAssetUpload(e, "splashImageUrl")}
                    className="hidden"
                  />
                  <div className="space-y-1">
                    <span className="material-symbols-outlined text-3xl text-[#245B43] block">cloud_upload</span>
                    <span className="text-xs font-semibold text-[#202820] block">Upload Mobile Splash Image</span>
                    <span className="text-[10px] text-[#929A93] block">Portrait 9:16 recommended (JPEG/PNG/WebP/MP4)</span>
                  </div>
                </label>
              </div>
            )}

            {activeSection === "icons" && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#657067] uppercase block">
                    Select App Launcher Icon
                  </span>
                  <span className="text-[10px] font-mono text-[#929A93]">7 Official Assets</span>
                </div>

                {/* Adaptive Icon Shape Previewer */}
                <div className="p-3 bg-[#FAF8F5] border border-[#E1E6E0] rounded-xl space-y-2">
                  <span className="text-[10px] font-bold text-[#657067] uppercase block">
                    Device Launcher Silhouette:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: "squircle", label: "Squircle", radius: "rounded-2xl" },
                      { id: "circle", label: "Circle", radius: "rounded-full" },
                      { id: "rounded", label: "iOS Rect", radius: "rounded-xl" },
                      { id: "teardrop", label: "Teardrop", radius: "rounded-t-full rounded-br-full" },
                    ].map((shape) => (
                      <button
                        key={shape.id}
                        onClick={() => setIconShape(shape.id)}
                        className={`px-2 py-1 rounded text-[10px] font-semibold transition-all ${
                          iconShape === shape.id
                            ? "bg-[#245B43] text-white shadow-2xs"
                            : "bg-white text-[#657067] border border-[#E1E6E0]"
                        }`}
                      >
                        {shape.label}
                      </button>
                    ))}
                  </div>

                  {/* Silhouette Visual */}
                  <div className="pt-2 flex items-center justify-center">
                    <div className="text-center space-y-1">
                      <div className={`w-16 h-16 mx-auto overflow-hidden shadow-md border-2 border-white transition-all ${
                        iconShape === "circle" ? "rounded-full" :
                        iconShape === "squircle" ? "rounded-2xl" :
                        iconShape === "rounded" ? "rounded-xl" : "rounded-t-full rounded-br-full"
                      }`}>
                        <img
                          src={currentIcon.img}
                          alt={currentIcon.name}
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.src = "/icon.jpg"; }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#202820] block">HomeBites</span>
                    </div>
                  </div>
                </div>

                {/* Icons Grid with Real Images */}
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {LAUNCHER_ICONS.map((icon) => (
                    <div
                      key={icon.key}
                      onClick={() => setSelectedTheme((prev) => ({ ...prev, launcherIconKey: icon.key }))}
                      className={`p-2.5 rounded-lg border cursor-pointer flex items-center gap-3 transition-all ${
                        selectedTheme.launcherIconKey === icon.key
                          ? "bg-[#EAF3EC] border-[#245B43] shadow-2xs"
                          : "bg-[#FAF8F5] border-[#E1E6E0] hover:border-[#CDD4CB]"
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl overflow-hidden shadow-2xs border border-[#E1E6E0] bg-white flex items-center justify-center shrink-0">
                        <img
                          src={icon.img}
                          alt={icon.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.style.display = "none";
                            if (e.target.nextSibling) e.target.nextSibling.style.display = "flex";
                          }}
                        />
                        <div className="w-full h-full hidden items-center justify-center text-white font-bold" style={{ backgroundColor: icon.color }}>
                          <span className="material-symbols-outlined text-[18px]">{icon.icon}</span>
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold text-[#202820] block">{icon.name}</span>
                        <span className="text-[10px] text-[#657067] block truncate">{icon.desc}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 bg-[#FAF8F5] border border-[#E1E6E0] rounded-lg text-[10px] text-[#657067] space-y-1">
                  <span className="font-bold text-[#202820] block">Note on Mobile Launchers:</span>
                  <p>In-app branding updates immediately upon publishing. Changing the native home screen app icon requires an APK/IPA release build.</p>
                </div>
              </div>
            )}

            {activeSection === "calendar" && (
              <div className="space-y-3 text-xs">
                <span className="text-[11px] font-bold text-[#657067] uppercase block">
                  Campaign Schedule (Asia/Kolkata)
                </span>
                <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#202820]">Active Status</span>
                    <span className="text-[10px] font-bold text-[#2E7D32] bg-[#E8F5E9] px-2 py-0.5 rounded">Scheduled</span>
                  </div>
                  <p className="text-[11px] text-[#657067]">
                    Campaign activations automatically synchronize with the customer app without requiring app rebuilds.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ── Asset Optimization Modal ── */}
      {showOptimizationModal && (
        <AssetOptimizationModal
          data={optimizationData}
          onConfirm={handleConfirmOptimizedUpload}
          onCancel={() => {
            setShowOptimizationModal(false);
            setOptimizationData(null);
            setPendingUploadField(null);
          }}
          isUploading={Boolean(uploadingField)}
          uploadProgress={uploadProgress}
        />
      )}

      {/* ── Publish Confirmation Modal ── */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202820]/30 backdrop-blur-2xs animate-fade-in">
          <div className="bg-white rounded-2xl border border-[#E1E6E0] shadow-elevated max-w-md w-full p-6 space-y-4 animate-slide-up">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF3EC] text-[#245B43] flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">rocket_launch</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-[#202820]" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Publish Seasonal Theme?
                </h3>
                <p className="text-xs text-[#657067]">
                  Theme "{selectedTheme.name}" will become the authoritative active design across all customer devices.
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#FAF8F5] border border-[#E1E6E0] rounded-xl text-xs space-y-1.5 text-[#657067]">
              <p>• Updates Firestore <code className="font-mono text-[#202820]">/appSettings/seasonalTheme</code></p>
              <p>• Verified assets compressed to WebP standard</p>
              <p>• Zero disruption to customer ordering or payment sessions</p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowPublishModal(false)}
                disabled={isPublishing}
                className="px-4 py-2 rounded-lg border border-[#E1E6E0] text-xs font-semibold text-[#657067] hover:bg-[#F1F3F0]"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPublish}
                disabled={isPublishing}
                className="px-4 py-2 rounded-lg bg-[#245B43] hover:bg-[#1B4734] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {isPublishing ? "Publishing Live..." : "Confirm & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Emergency Rollback Modal ── */}
      {showRollbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202820]/30 backdrop-blur-2xs animate-fade-in">
          <div className="bg-white rounded-2xl border border-[#E1E6E0] shadow-elevated max-w-md w-full p-6 space-y-4 animate-slide-up">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFEBEE] text-[#C62828] flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">emergency</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-[#202820]" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Emergency Brand Rollback
                </h3>
                <p className="text-xs text-[#657067]">
                  Immediately clear all active festive overrides and restore the core HomBites brand identity.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowRollbackModal(false)}
                disabled={isRollbackRunning}
                className="px-4 py-2 rounded-lg border border-[#E1E6E0] text-xs font-semibold text-[#657067] hover:bg-[#F1F3F0]"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRollback}
                disabled={isRollbackRunning}
                className="px-4 py-2 rounded-lg bg-[#C62828] hover:bg-[#B71C1C] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {isRollbackRunning ? "Restoring Standard..." : "Execute Rollback"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ThemeStudio;
