import React from "react";
import { Outlet } from "react-router-dom";
import { useUiStore } from "../store/uiStore";
import { SideNavBar } from "../components/SideNavBar";
import { TopNavBar } from "../components/TopNavBar";
import { ToastContainer } from "../components/ToastContainer";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { GlobalSearchModal } from "../components/GlobalSearchModal";
import { useOrderNotification } from "../hooks/useOrderNotification";
import { useSupportNotification } from "../hooks/useSupportNotification";

export const AdminLayout = () => {
  const { sidebarCollapsed } = useUiStore();
  
  // Attach global order & support ticket listeners
  useOrderNotification();
  useSupportNotification();

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#202820] flex antialiased">
      {/* Sidebar Navigation (Signature Light Edition) */}
      <SideNavBar />

      {/* Main Content Area */}
      <div
        className={`flex h-screen min-w-0 flex-1 flex-col overflow-hidden transition-[padding] duration-200 ${
          sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[248px]"
        }`}
      >
        {/* Top Navbar */}
        <TopNavBar />

        {/* Page Content */}
        <main className="mt-16 min-w-0 flex-1 overflow-y-auto bg-[#F7F8F6] p-4 sm:p-6 lg:p-8">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      {/* Global Modals & Toasts */}
      <GlobalSearchModal />
      <ToastContainer />
    </div>
  );
};

export default AdminLayout;
