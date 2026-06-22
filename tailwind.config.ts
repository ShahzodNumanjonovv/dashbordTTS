import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dispatch console palette
        bg: "#0A0E14",
        panel: "#111722",
        "panel-2": "#0E141E",
        border: "#222D3D",
        "border-strong": "#2E3B4E",
        text: "#E7EDF4",
        muted: "#8595A8",
        "muted-2": "#5A6678",
        accent: "#F97316",
        "accent-soft": "#FB923C",
        success: "#34D399",
        danger: "#F87171",
        warning: "#FBBF24",
        info: "#60A5FA",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "16px",
        panel: "20px",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(249,115,22,0.25), 0 0 24px -4px rgba(249,115,22,0.45)",
        "glow-success": "0 0 0 1px rgba(52,211,153,0.25), 0 0 20px -4px rgba(52,211,153,0.45)",
        panel: "0 1px 0 rgba(255,255,255,0.02) inset, 0 24px 48px -24px rgba(0,0,0,0.6)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(0.8)", opacity: "0.7" },
          "70%": { transform: "scale(2.2)", opacity: "0" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(0.4,0,0.6,1) infinite",
        "fade-in": "fade-in 0.35s ease-out both",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
