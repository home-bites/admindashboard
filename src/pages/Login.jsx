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
      addToast("Signed in to HomBites Operations", "success");
      navigate("/dashboard");
    } catch (err) {
      addToast(err.message || "Authentication failed", "error");
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      addToast("Please enter your admin email address first.", "warning");
      return;
    }
    setResetLoading(true);
    try {
      if (isFirebaseConfigured) {
        await sendPasswordResetEmail(auth, email.trim());
      }
      setResetSent(true);
      addToast("Password recovery email sent. Please check your inbox.", "success");
    } catch (err) {
      addToast(err.message || "Failed to send reset email.", "error");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#202820] flex items-center justify-center p-4 md:p-8 font-sans antialiased">
      <main className="w-full max-w-5xl flex flex-col md:flex-row bg-white rounded-2xl shadow-[0_8px_30px_rgba(32,40,32,0.06)] overflow-hidden border border-[#E1E6E0] min-h-[620px] max-h-[92vh] animate-fade-in">
        
        {/* Left Side: Hospitality-Inspired Brand & Editorial Composition */}
        <div className="w-full md:w-5/12 bg-[#FAF8F5] border-r border-[#E1E6E0] p-8 md:p-12 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle warm accent watermark */}
          <div className="space-y-6 relative z-10">
            {/* Brand Logo & Title */}
            <div className="flex items-center gap-3">
              <img
                src={logoImg}
                alt="HomBites"
                className="h-10 w-10 rounded-xl object-cover ring-1 ring-[#245B43]/20 shadow-xs"
              />
              <div>
                <span
                  className="text-lg font-bold tracking-tight text-[#202820]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  HomBites
                </span>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#657067]">
                  Operations Command
                </p>
              </div>
            </div>

            {/* Editorial Statement */}
            <div className="pt-8 space-y-3">
              <span className="inline-block px-2.5 py-1 rounded-full bg-[#EAF3EC] border border-[#245B43]/20 text-[10px] font-bold uppercase tracking-wider text-[#245B43]">
                Admin V2 • Signature Light
              </span>
              <h2
                className="text-2xl lg:text-3xl font-bold text-[#202820] leading-tight"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Culinary excellence meets operational precision.
              </h2>
              <p className="text-xs text-[#657067] leading-relaxed">
                Centralized cloud kitchen command, intelligent subscription schedules, dynamic meal plans, and real-time order governance.
              </p>
            </div>
          </div>

          {/* Editorial Visual Composition */}
          <div className="relative mt-8 pt-6 border-t border-[#E1E6E0] z-10">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-[#EAF3EC] flex items-center justify-center text-[#245B43]">
                <span className="material-symbols-outlined text-[20px]">security</span>
              </div>
              <div>
                <p className="text-xs font-bold text-[#202820]">Secure Enterprise Core</p>
                <p className="text-[11px] text-[#657067]">Role-based access & financial proration safeguards</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-[#929A93] font-medium">
              <span>© {new Date().getFullYear()} HomBites Platform</span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2E7D32]" />
                System Active
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Clean Authentication Form */}
        <div className="w-full md:w-7/12 p-8 md:p-12 lg:p-16 flex flex-col justify-center bg-white relative overflow-y-auto">
          <div className="max-w-md w-full mx-auto space-y-6">
            
            {/* Header */}
            <div>
              <h3
                className="text-2xl font-bold text-[#202820] tracking-tight"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {forgotMode ? "Reset Credentials" : "Admin Sign In"}
              </h3>
              <p className="text-xs text-[#657067] mt-1">
                {forgotMode
                  ? "Enter your authorized admin email to receive recovery instructions."
                  : "Welcome back. Please sign in with your enterprise credentials."}
              </p>
            </div>

            {authError && (
              <div className="p-3 bg-[#FFEBEE] border border-[#C62828]/20 text-[#C62828] text-xs rounded-xl font-medium flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">error</span>
                <span>{authError}</span>
              </div>
            )}

            {resetSent && (
              <div className="p-3 bg-[#E8F5E9] border border-[#2E7D32]/20 text-[#2E7D32] text-xs rounded-xl font-medium flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>Recovery email dispatched. Check your inbox for instructions.</span>
              </div>
            )}

            {forgotMode ? (
              /* Forgot Password Form */
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#657067] uppercase tracking-wider" htmlFor="reset-email">
                    Enterprise Email
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#929A93] pointer-events-none">
                      <span className="material-symbols-outlined text-[18px]">mail</span>
                    </span>
                    <input
                      className="block w-full pl-9 pr-3 py-2.5 border border-[#E1E6E0] rounded-xl bg-white placeholder-[#929A93] focus:outline-none focus:ring-1 focus:ring-[#245B43] focus:border-[#245B43] text-xs text-[#202820] font-medium shadow-2xs"
                      id="reset-email"
                      placeholder="admin@hombites.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      type="email"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    disabled={resetLoading}
                    className="w-full flex justify-center py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-[#245B43] hover:bg-[#1B4734] transition-colors disabled:opacity-50 shadow-xs"
                    type="submit"
                  >
                    {resetLoading ? "Sending Recovery Link..." : "Send Recovery Instructions"}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setForgotMode(false); setResetSent(false); }}
                    className="w-full text-center text-xs font-semibold text-[#657067] hover:text-[#202820] py-2 transition-colors"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              </form>
            ) : (
              /* Standard Email / Password Form */
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#657067] uppercase tracking-wider" htmlFor="email">
                    Admin Email Address
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#929A93] pointer-events-none">
                      <span className="material-symbols-outlined text-[18px]">mail</span>
                    </span>
                    <input
                      className="block w-full pl-9 pr-3 py-2.5 border border-[#E1E6E0] rounded-xl bg-white placeholder-[#929A93] focus:outline-none focus:ring-1 focus:ring-[#245B43] focus:border-[#245B43] text-xs text-[#202820] font-medium shadow-2xs"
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
                    <label className="block text-xs font-bold text-[#657067] uppercase tracking-wider" htmlFor="password">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotMode(true)}
                      className="text-[11px] font-semibold text-[#245B43] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#929A93] pointer-events-none">
                      <span className="material-symbols-outlined text-[18px]">lock</span>
                    </span>
                    <input
                      className="block w-full pl-9 pr-10 py-2.5 border border-[#E1E6E0] rounded-xl bg-white placeholder-[#929A93] focus:outline-none focus:ring-1 focus:ring-[#245B43] focus:border-[#245B43] text-xs text-[#202820] font-medium shadow-2xs"
                      id="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      type={showPassword ? "text" : "password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#929A93] hover:text-[#202820]"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    disabled={loading}
                    className="w-full flex justify-center py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-[#245B43] hover:bg-[#1B4734] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#245B43] transition-colors disabled:opacity-50 shadow-xs"
                    type="submit"
                  >
                    {loading ? "Authenticating Session..." : "Sign In to Operations"}
                  </button>
                </div>
              </form>
            )}

            <div className="pt-4 border-t border-[#E1E6E0] flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#929A93]">
              <span className="material-symbols-outlined text-[15px] text-[#245B43]">shield</span>
              <span>Encrypted Session • Authorized Staff Only</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
