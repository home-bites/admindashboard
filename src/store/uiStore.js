import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useUiStore = create(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      theme: "light",
      lastVisitedPage: "/dashboard",
      toasts: [],
      isSearchOpen: false,

      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      
      toggleSearch: () => set((state) => ({ isSearchOpen: !state.isSearchOpen })),
      setSearchOpen: (open) => set({ isSearchOpen: open }),
      
      // Signature Light Edition: Always light mode
      setTheme: () => {
        if (typeof document !== "undefined") {
          document.documentElement.classList.remove("dark");
          document.documentElement.classList.add("light");
        }
        set({ theme: "light" });
      },

      setLastVisitedPage: (page) => set({ lastVisitedPage: page }),

      // Toast Notification System
      addToast: (messageOrObj, type = "info", duration = 4000) => {
        const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
        let msg = messageOrObj;
        let toastType = type;
        let toastTitle = "";

        if (messageOrObj && typeof messageOrObj === "object") {
          msg = messageOrObj.message || messageOrObj.title || JSON.stringify(messageOrObj);
          toastType = messageOrObj.type || type;
          toastTitle = messageOrObj.title && messageOrObj.message ? messageOrObj.title : "";
        }

        const toast = { id, title: toastTitle, message: String(msg || ""), type: toastType };
        
        set((state) => ({ toasts: [...state.toasts, toast] }));

        if (duration > 0) {
          setTimeout(() => {
            set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
          }, duration);
        }
        return id;
      },

      removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
      clearToasts: () => set({ toasts: [] })
    }),
    {
      name: "homebites_ui_v2", // LocalStorage key
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        lastVisitedPage: state.lastVisitedPage
      })
    }
  )
);
