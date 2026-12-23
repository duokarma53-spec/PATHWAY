import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans:    ["var(--ds-font-sans)"],
        mono:    ["var(--ds-font-sans)"],
        display: ["var(--ds-font-sans)"],
      },
      fontSize: {
        xs: ["12px", { lineHeight: "16px" }],
        sm: ["14px", { lineHeight: "20px" }],
        base: ["16px", { lineHeight: "24px" }],
        lg: ["20px", { lineHeight: "28px" }],
        xl: ["24px", { lineHeight: "32px" }],
        "2xl": ["24px", { lineHeight: "32px" }],
        "3xl": ["24px", { lineHeight: "32px" }],
      },
      colors: {
        background: "var(--ds-bg)",
        surface:    "var(--ds-surface)",
        foreground: "var(--ds-text)",
        secondary: {
          DEFAULT:    "var(--ds-bg)",
          foreground: "var(--ds-text)",
        },
        card: {
          DEFAULT:    "var(--ds-surface)",
          foreground: "var(--ds-text)",
        },
        popover: {
          DEFAULT:    "var(--ds-surface)",
          foreground: "var(--ds-text)",
        },
        primary: {
          DEFAULT:    "var(--ds-accent)",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT:    "var(--ds-bg)",
          foreground: "var(--ds-text-secondary)",
        },
        accent: {
          DEFAULT:    "var(--ds-accent)",
          foreground: "#FFFFFF",
        },
        destructive: {
          DEFAULT:    "var(--ds-danger)",
          foreground: "#FFFFFF",
        },
        warning: {
          DEFAULT:    "var(--ds-warning)",
          subtle:     "var(--ds-warning-subtle)",
        },
        success: {
          DEFAULT:    "var(--ds-success)",
          subtle:     "var(--ds-success-subtle)",
        },
        border: "var(--ds-border)",
        input:  "var(--ds-border)",
        ring:   "var(--ds-accent)",
        chart: {
          "1": "var(--ds-accent)",
          "2": "var(--ds-success)",
          "3": "var(--ds-warning)",
          "4": "var(--ds-danger)",
          "5": "var(--ds-text-secondary)",
        },
      },
      borderRadius: {
        none: "0px",
        sm:   "var(--ds-radius-control)",
        md:   "var(--ds-radius-control)",
        DEFAULT: "var(--ds-radius-control)",
        lg:   "var(--ds-radius-surface)",
        xl:   "var(--ds-radius-surface)",
        "2xl": "var(--ds-radius-surface)",
        "3xl": "var(--ds-radius-surface)",
        full: "9999px",
      },
      boxShadow: {
        none: "none",
        sm: "none",
        DEFAULT: "none",
        md: "none",
        lg: "var(--ds-shadow-overlay)",
        xl: "var(--ds-shadow-overlay)",
        "2xl": "var(--ds-shadow-overlay)",
        overlay: "var(--ds-shadow-overlay)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
