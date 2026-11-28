import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { useUiStore } from "../store/uiStore";
import logoImg from "../assets/logo.jpg";
import { auth, isFirebaseConfigured } from "../firebase/firebaseConfig";
import { sendPasswordResetEmail } from "firebase/auth";

export const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const { login, isAuthenticated, error: authError, clearError, loading } = useAuthStore();
  const { addToast } = useUiStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    clearError();
    try {
      await login(email, password);
      addToast("Authenticated to HomBites Operations Hub", "success");
      navigate("/dashboard");
    } catch (err) {
      addToast(err.message || "Authentication failed", "error");
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      addToast("Please provide your registered admin email.", "warning");
      return;
    }
    setResetLoading(true);
    try {
      if (isFirebaseConfigured) {
        await sendPasswordResetEmail(auth, email.trim());
      }
      setResetSent(true);
      addToast("Password recovery link dispatched to your inbox.", "success");
    } catch (err) {
      addToast(err.message || "Failed to dispatch recovery email.", "error");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center p-4 sm:p-6 lg:p-10 font-sans antialiased relative overflow-hidden">
      {/* High-Contrast Light Architectural Subtle Background Grid */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: "radial-gradient(#94A3B8 1px, transparent 1px)",
          backgroundSize: "24px 24px"
        }}
      />
      
      {/* Subtle Warm/Emerald Ambient Glow in Upper Corners (Preserving Light Theme) */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#DCFCE7]/60 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-[#FEF3C7]/40 rounded-full blur-3xl pointer-events-none" />

      <main className="w-full max-w-5xl bg-white rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.08)] border border-[#CBD5E1] overflow-hidden flex flex-col md:flex-row relative z-10 animate-fade-in">
        
        {/* Left Column: Command Hub Brand Identity & Operational Telemetry */}
        <div className="w-full md:w-5/12 bg-[#F1F5F9] border-b md:border-b-0 md:border-r border-[#CBD5E1] p-8 md:p-10 lg:p-12 flex flex-col justify-between relative">
          
          {/* Top Brand Identity */}
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <div className="relative">
                <img
                  src={logoImg}
                  alt="HomBites"
                  className="h-12 w-12 rounded-xl object-cover ring-2 ring-[#14532D]/30 shadow-sm"
                />
                <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-[#15803D] border-2 border-white" title="Online" />
              </div>
              <div>
                <span
                  className="text-xl font-extrabold tracking-tight text-[#0F172A]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  HomBites
                </span>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#14532D] flex items-center gap-1">
                  <span>Operations Command</span>
                  <span className="text-[8px] bg-[#DCFCE7] text-[#14532D] font-extrabold px-1.5 py-0.5 rounded">v2.1.1</span>
                </p>
              </div>
            </div>

            {/* Editorial Statement */}
            <div className="pt-4 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#CBD5E1] shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-[#15803D] animate-pulse" />
                <span className="text-[11px] font-bold text-[#0F172A] uppercase tracking-wider">
                  Signature Light Edition
                </span>
              </div>
              <h2
                className="text-2xl lg:text-3xl font-extrabold text-[#0F172A] leading-tight"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Culinary precision. Operational integrity.
              </h2>
              <p className="text-xs font-medium text-[#334155] leading-relaxed">
                Centralized cloud kitchen orchestration, verified customer meal synchronization, and strict financial proration governance.
              </p>
            </div>

            {/* Live Operational Telemetry Cards */}
            <div className="space-y-2.5 pt-2">
              <div className="bg-white p-3 rounded-xl border border-[#CBD5E1] shadow-2xs flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-[#DCFCE7] text-[#14532D] flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[18px]">soup_kitchen</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Cloud Kitchen Engine</p>
                    <p className="text-[10px] font-semibold text-[#475569]">Synchronized meal demand active</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#DCFCE7] text-[#14532D]">LIVE</span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-[#CBD5E1] shadow-2xs flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-[18px]">verified_user</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Settlement Integrity</p>
                    <p className="text-[10px] font-semibold text-[#475569]">Strict gateway audit verified</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#E0F2FE] text-[#0369A1]">PROTECTED</span>
              </div>
            </div>
          </div>

          {/* Bottom Security Assurance */}
          <div className="pt-6 mt-6 border-t border-[#CBD5E1] flex items-center justify-between text-[11px] font-semibold text-[#475569]">
            <span className="flex items-center gap-1.5 text-[#0F172A]">
              <span className="material-symbols-outlined text-[16px] text-[#14532D]">lock</span>
              TLS 1.3 256-Bit Channel
            </span>
            <span>© {new Date().getFullYear()} HomBites</span>
          </div>
        </div>

        {/* Right Column: High-Contrast Authentication Console */}
        <div className="w-full md:w-7/12 p-8 md:p-12 lg:p-14 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto space-y-6">
            
            {/* Console Header */}
            <div>
              <div className="flex items-center justify-between">
                <h3
                  className="text-2xl lg:text-3xl font-extrabold text-[#0F172A] tracking-tight"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {forgotMode ? "Reset Credentials" : "Admin Sign In"}
                </h3>
                <span className="text-[10px] font-extrabold uppercase px-2 py-1 rounded bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]">
                  Authorized Only
                </span>
              </div>
              <p className="text-xs font-medium text-[#475569] mt-1.5">
                {forgotMode
                  ? "Enter your authorized admin email to receive secure recovery instructions."
                  : "Welcome back. Authenticate with your enterprise administrator credentials."}
              </p>
            </div>

            {/* Error Message */}
            {authError && (
              <div className="p-3.5 bg-[#FEE2E2] border border-[#B91C1C]/30 text-[#991B1B] text-xs rounded-xl font-bold flex items-center gap-2.5 shadow-2xs">
                <span className="material-symbols-outlined text-[20px] text-[#B91C1C] shrink-0">error</span>
                <span>{authError}</span>
              </div>
            )}

            {/* Reset Dispatched Notice */}
            {resetSent && (
              <div className="p-3.5 bg-[#DCFCE7] border border-[#15803D]/30 text-[#14532D] text-xs rounded-xl font-bold flex items-center gap-2.5 shadow-2xs">
                <span className="material-symbols-outlined text-[20px] text-[#15803D] shrink-0">check_circle</span>
                <span>Recovery instructions dispatched. Please check your inbox.</span>
              </div>
            )}

            {forgotMode ? (
              /* Forgot Password Form */
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#0F172A] uppercase tracking-wider" htmlFor="reset-email">
                    Authorized Admin Email
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#475569] pointer-events-none">
                      <span className="material-symbols-outlined text-[20px]">mail</span>
                    </span>
                    <input
                      className="block w-full pl-10 pr-3.5 py-3 border border-[#CBD5E1] rounded-xl bg-white text-xs text-[#0F172A] font-semibold placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D] shadow-2xs transition-all"
                      id="reset-email"
                      placeholder="admin@hombites.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      type="email"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2.5">
                  <button
                    disabled={resetLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs text-white bg-[#14532D] hover:bg-[#166534] transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                    type="submit"
                  >
                    {resetLoading ? (
                      <>
                        <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Sending Instructions...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[18px]">send</span>
                        <span>Send Recovery Instructions</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setForgotMode(false); setResetSent(false); }}
                    className="w-full text-center text-xs font-bold text-[#334155] hover:text-[#0F172A] py-2 transition-colors flex items-center justify-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                    <span>Back to Sign In</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Standard High-Contrast Sign In Form */
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-[#0F172A] uppercase tracking-wider" htmlFor="email">
                    Admin Email Address
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#475569] pointer-events-none">
                      <span className="material-symbols-outlined text-[20px]">mail</span>
                    </span>
                    <input
                      className="block w-full pl-10 pr-3.5 py-3 border border-[#CBD5E1] rounded-xl bg-white text-xs text-[#0F172A] font-semibold placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D] shadow-2xs transition-all"
                      id="email"
                      placeholder="admin@hombites.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      type="email"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-extrabold text-[#0F172A] uppercase tracking-wider" htmlFor="password">
                      Security Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotMode(true)}
                      className="text-xs font-bold text-[#14532D] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#475569] pointer-events-none">
                      <span className="material-symbols-outlined text-[20px]">lock</span>
                    </span>
                    <input
                      className="block w-full pl-10 pr-11 py-3 border border-[#CBD5E1] rounded-xl bg-white text-xs text-[#0F172A] font-semibold placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D] shadow-2xs transition-all"
                      id="password"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      type={showPassword ? "text" : "password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs text-white bg-[#14532D] hover:bg-[#166534] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#14532D] transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                    type="submit"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Verifying Credentials...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[18px]">login</span>
                        <span>Sign In to Operations Console</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Bottom Security Footer */}
            <div className="pt-4 border-t border-[#CBD5E1] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-semibold text-[#475569]">
              <span className="flex items-center gap-1.5 text-[#14532D]">
                <span className="material-symbols-outlined text-[16px]">shield</span>
                Role-Based Access Governance
              </span>
              <span className="text-[#64748B]">Node: Asia-South1</span>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
};

export default Login;
