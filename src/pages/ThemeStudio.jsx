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
  const [previewZoom, setPreviewZoom] = useState(100);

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

  const categories = useMemo(() => {
    const set = new Set(themes.map((t) => t.category).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [themes]);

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

  return (
    <div className="space-y-5 antialiased">
      
      {/* ── 1. Top Studio Toolbar ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white border border-[#E1E6E0] shadow-subtle">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#EAF3EC] border border-[#245B43]/20 flex items-center justify-center text-[#245B43]">
            <span className="material-symbols-outlined text-[22px]">palette</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#202820]" style={{ fontFamily: "Outfit, sans-serif" }}>
                HomBites Creative Studio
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
              title="Mobile Device Preview"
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
                className={`px-2 py-1 rounded-md capitalize font-medium transition-all ${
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
              Theme updates save to <code className="font-mono bg-white px-1 py-0.5 rounded border border-[#E1E6E0]">/appSettings/seasonalTheme</code>. Applications immediately consume approved assets without binary updates.
            </p>
          </div>
        </div>

        {/* Central Live Preview Canvas (5 cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-[#FAF8F5] border border-[#E1E6E0] rounded-2xl p-6 flex flex-col items-center justify-center min-h-[580px] shadow-subtle relative overflow-hidden">
            {/* Top Frame Status Indicator */}
            <div className="w-full flex items-center justify-between pb-4 mb-4 border-b border-[#E1E6E0] text-xs">
              <span className="text-[#657067] font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-[#245B43]">visibility</span>
                {deviceFrame === "mobile" ? "Physical Device Viewport (390×844)" : "Web Desktop Canvas"}
              </span>
              <span className="text-[10px] font-mono text-[#929A93] uppercase font-bold">
                {previewScreen.toUpperCase()} SIMULATION
              </span>
            </div>

            {/* Mobile Smartphone Frame Simulation */}
            {deviceFrame === "mobile" ? (
              <div className="w-[300px] h-[520px] rounded-[36px] bg-[#FFFFFF] border-[8px] border-[#202820] shadow-2xl overflow-hidden flex flex-col relative">
                {/* Smartphone Dynamic Island / Speaker Notch */}
                <div className="h-5 bg-[#202820] flex justify-center items-center">
                  <div className="w-20 h-3 rounded-full bg-[#353D35]" />
                </div>

                {/* Mobile Screen Contents by Preview Mode */}
                <div className="flex-1 overflow-y-auto bg-white flex flex-col justify-between" style={{ backgroundColor: selectedTheme.backgroundColor || "#FFFFFF" }}>
                  {previewScreen === "splash" ? (
                    /* Splash Screen Preview */
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center" style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}>
                      <img src={logoImg} alt="HomBites" className="w-16 h-16 rounded-2xl shadow-lg border-2 border-white/40 mb-3" />
                      <h3 className="text-white font-bold text-lg" style={{ fontFamily: "Outfit, sans-serif" }}>HomBites</h3>
                      <p className="text-white/80 text-[10px] mt-1">Homestyle Meals Daily</p>
                    </div>
                  ) : previewScreen === "login" ? (
                    /* Customer App Login Preview */
                    <div className="p-4 space-y-4 pt-6">
                      <div className="text-center space-y-1">
                        <img src={logoImg} alt="HomBites" className="w-12 h-12 rounded-xl mx-auto shadow-xs" />
                        <h4 className="text-sm font-bold text-[#202820]">Welcome to HomBites</h4>
                        <p className="text-[10px] text-[#657067]">Enter your mobile number to get OTP</p>
                      </div>
                      <div className="space-y-2 pt-2">
                        <div className="h-8 rounded-lg bg-[#F1F3F0] border border-[#E1E6E0] px-2 flex items-center text-xs text-[#929A93]">
                          +91 ••••• •••••
                        </div>
                        <button
                          className="w-full py-2 rounded-lg text-white font-bold text-xs"
                          style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}
                        >
                          Continue with OTP
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Customer App Home Screen Preview */
                    <div className="flex-1 flex flex-col justify-between">
                      {/* Top App Bar */}
                      <div className="p-3 flex items-center justify-between border-b border-[#E1E6E0] bg-white">
                        <div className="flex items-center gap-1.5">
                          <img src={logoImg} alt="" className="w-6 h-6 rounded-md object-cover" />
                          <span className="text-xs font-bold text-[#202820]">HomBites</span>
                        </div>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: selectedTheme.accentColor || "#EAF3EC", color: selectedTheme.primaryColor || "#245B43" }}>
                          {selectedTheme.seasonalTag || "Fresh"}
                        </span>
                      </div>

                      {/* Hero / Banner Simulator */}
                      <div className="p-3">
                        <div
                          className="p-3 rounded-xl text-white space-y-1 relative overflow-hidden shadow-xs"
                          style={{
                            background: `linear-gradient(135deg, ${selectedTheme.primaryColor || "#245B43"}, ${selectedTheme.secondaryColor || "#1B4734"})`
                          }}
                        >
                          <span className="text-[9px] font-bold uppercase tracking-wider text-white/80">
                            {selectedTheme.seasonalTag || "Daily Special"}
                          </span>
                          <h4 className="text-xs font-bold leading-tight text-white">
                            {selectedTheme.greetingText || "Delicious Feasts Prepared with Care"}
                          </h4>
                          <button className="mt-2 px-2 py-0.5 rounded text-[10px] font-bold bg-white text-[#202820] shadow-2xs">
                            Order Now
                          </button>
                        </div>

                        {/* Dish Item Mockup */}
                        <div className="mt-3 p-2.5 rounded-lg bg-[#FAF8F5] border border-[#E1E6E0] flex items-center justify-between">
                          <div>
                            <span className="text-[11px] font-bold text-[#202820] block">Special Diet Bowl</span>
                            <span className="text-[10px] text-[#657067]">₹180 • High Protein</span>
                          </div>
                          <button
                            className="px-2 py-1 rounded text-[10px] font-bold text-white"
                            style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}
                          >
                            + ADD
                          </button>
                        </div>
                      </div>

                      {/* Bottom Tab Bar Mockup */}
                      <div className="h-10 border-t border-[#E1E6E0] bg-white flex items-center justify-around text-[10px] text-[#657067]">
                        <span className="font-bold" style={{ color: selectedTheme.primaryColor || "#245B43" }}>Home</span>
                        <span>Meal Plans</span>
                        <span>Wallet</span>
                        <span>Profile</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Desktop Web Canvas Preview */
              <div className="w-full h-[400px] rounded-xl bg-white border border-[#E1E6E0] shadow-lg flex flex-col overflow-hidden">
                <div className="h-7 bg-[#FAF8F5] border-b border-[#E1E6E0] px-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#C62828]" />
                  <span className="w-2 h-2 rounded-full bg-[#B45309]" />
                  <span className="w-2 h-2 rounded-full bg-[#2E7D32]" />
                  <span className="ml-2 text-[10px] font-mono text-[#929A93]">hombites.com</span>
                </div>
                <div className="flex-1 p-6 flex flex-col justify-center items-center text-center space-y-3" style={{ background: `linear-gradient(135deg, ${selectedTheme.backgroundColor || "#FAF8F5"}, #FFFFFF)` }}>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: selectedTheme.accentColor || "#EAF3EC", color: selectedTheme.primaryColor || "#245B43" }}>
                    {selectedTheme.seasonalTag || "Welcome"}
                  </span>
                  <h3 className="text-xl font-bold text-[#202820]" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {selectedTheme.greetingText || "Wholesome Meals Delivered to Your Door"}
                  </h3>
                  <button className="px-4 py-1.5 rounded-lg text-white font-bold text-xs" style={{ backgroundColor: selectedTheme.primaryColor || "#245B43" }}>
                    Explore Subscription Plans
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Preview Footnote */}
            <p className="mt-4 text-[11px] text-[#929A93] text-center">
              Dynamic live simulation reflecting current draft color tokens and typography.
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
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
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
                    <p className="mt-1 text-[10px] text-[#2E7D32] truncate">✓ Asset bound: {selectedTheme.heroBannerUrl}</p>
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
              <div className="space-y-3 text-xs">
                <span className="text-[11px] font-bold text-[#657067] uppercase block">
                  Select App Launcher Icon
                </span>
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {LAUNCHER_ICONS.map((icon) => (
                    <div
                      key={icon.key}
                      onClick={() => setSelectedTheme((prev) => ({ ...prev, launcherIconKey: icon.key }))}
                      className={`p-2.5 rounded-lg border cursor-pointer flex items-center gap-3 transition-all ${
                        selectedTheme.launcherIconKey === icon.key
                          ? "bg-[#EAF3EC] border-[#245B43]"
                          : "bg-[#FAF8F5] border-[#E1E6E0] hover:border-[#CDD4CB]"
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: icon.color }}>
                        <span className="material-symbols-outlined text-[18px]">{icon.icon}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold text-[#202820] block">{icon.name}</span>
                        <span className="text-[10px] text-[#657067] block truncate">{icon.desc}</span>
                      </div>
                    </div>
                  ))}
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
