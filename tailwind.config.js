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
        // HomBites Admin V2 — Signature Light Edition Palette
        canvas: "#F7F8F6",
        surface: {
          DEFAULT: "#FFFFFF",
          secondary: "#F1F3F0",
          tertiary: "#E8ECE6",
        },
        "primary-text": "#202820",
        "secondary-text": "#657067",
        "muted-text": "#929A93",
        "border-subtle": "#E1E6E0",
        "border-strong": "#CDD4CB",
        brand: {
          forest: "#245B43",
          accent: "#397B58",
          soft: "#EAF3EC",
          hover: "#1B4734",
        },
        warm: {
          ivory: "#F7F3E9",
          cream: "#FAF8F2",
          gold: "#B38A48",
          goldsoft: "#F9F4EB",
        },
        semantic: {
          success: "#2E7D32",
          "success-soft": "#E8F5E9",
          warning: "#B45309",
          "warning-soft": "#FEF3C7",
          error: "#C62828",
          "error-soft": "#FFEBEE",
          info: "#1565C0",
          "info-soft": "#E3F2FD",
        },

        // Legacy compatibility mappings ensuring zero breakages across older modules
        "on-secondary-fixed-variant": "#3d4756",
        "on-tertiary-container": "#245B43",
        "on-secondary-fixed": "#121c2a",
        "surface-variant": "#F1F3F0",
        "tertiary": "#245B43",
        "secondary": "#657067",
        "surface-tint": "#245B43",
        "primary": "#245B43",
        "primary-container": "#397B58",
        "surface-container": "#F1F3F0",
        "background": "#F7F8F6",
        "on-background": "#202820",
        "on-surface": "#202820",
        "on-surface-variant": "#657067",
        "error": "#C62828",
        "error-container": "#FFEBEE",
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
