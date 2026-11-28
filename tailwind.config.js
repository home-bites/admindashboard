import tailwindForms from "@tailwindcss/forms";
import containerQueries from "@tailwindcss/container-queries";

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // HomBites Admin V2 — Signature Light High-Contrast Edition Palette
        canvas: "#F8FAFC",
        surface: {
          DEFAULT: "#FFFFFF",
          secondary: "#F1F5F9",
          tertiary: "#E2E8F0",
        },
        "primary-text": "#0F172A",
        "secondary-text": "#334155",
        "muted-text": "#64748B",
        "border-subtle": "#CBD5E1",
        "border-strong": "#94A3B8",
        brand: {
          forest: "#14532D",
          accent: "#166534",
          soft: "#DCFCE7",
          hover: "#052E16",
        },
        warm: {
          ivory: "#F7F3E9",
          cream: "#FAF8F2",
          gold: "#B45309",
          goldsoft: "#FEF3C7",
        },
        semantic: {
          success: "#15803D",
          "success-soft": "#DCFCE7",
          warning: "#B45309",
          "warning-soft": "#FEF3C7",
          error: "#B91C1C",
          "error-soft": "#FEE2E2",
          info: "#0369A1",
          "info-soft": "#E0F2FE",
        },

        // Legacy compatibility mappings ensuring zero breakages across older modules
        "on-secondary-fixed-variant": "#1E293B",
        "on-tertiary-container": "#14532D",
        "on-secondary-fixed": "#0F172A",
        "surface-variant": "#F1F5F9",
        "tertiary": "#14532D",
        "secondary": "#334155",
        "surface-tint": "#14532D",
        "primary": "#14532D",
        "primary-container": "#166534",
        "surface-container": "#F1F5F9",
        "background": "#F8FAFC",
        "on-background": "#0F172A",
        "on-surface": "#0F172A",
        "on-surface-variant": "#334155",
        "error": "#B91C1C",
        "error-container": "#FEE2E2",
      },
      borderRadius: {
        "DEFAULT": "0.25rem",
        "sm": "0.375rem",
        "md": "0.5rem",
        "lg": "0.75rem",
        "xl": "1rem",
        "2xl": "1.25rem",
        "full": "9999px"
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Outfit", "Inter", "sans-serif"],
        mono: ["SF Mono", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      boxShadow: {
        "subtle": "0 1px 2px 0 rgba(32, 40, 32, 0.04)",
        "card": "0 1px 3px 0 rgba(32, 40, 32, 0.05), 0 1px 2px -1px rgba(32, 40, 32, 0.05)",
        "elevated": "0 4px 6px -1px rgba(32, 40, 32, 0.05), 0 2px 4px -2px rgba(32, 40, 32, 0.05)",
        "dropdown": "0 10px 15px -3px rgba(32, 40, 32, 0.08), 0 4px 6px -4px rgba(32, 40, 32, 0.04)",
      }
    },
  },
  plugins: [
    tailwindForms,
    containerQueries,
  ],
};
