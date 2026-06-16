/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        neon: "var(--color-neon)",
        "neon-blue": "var(--color-neon-blue)",
        danger: "var(--color-danger)",
        warning: "var(--color-warning)",
        surface: "var(--color-surface)",
        "surface-input": "var(--color-surface-input)",
        "border-custom": "var(--color-border)",
        "text-primary": "var(--color-text-primary)",
        "text-secondary": "var(--color-text-secondary)",
        bg: "var(--color-bg)",
      },
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      keyframes: {
        "neon-glow": {
          "0%, 100%": { boxShadow: "0 0 5px var(--color-neon), 0 0 10px var(--color-neon)" },
          "50%": { boxShadow: "0 0 10px var(--color-neon), 0 0 20px var(--color-neon), 0 0 30px var(--color-neon)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
        "matrix-rain": {
          "0%": { transform: "translateY(-100%)", opacity: "1" },
          "100%": { transform: "translateY(100vh)", opacity: "0" },
        },
        "progress-fill": {
          "0%": { width: "0%" },
        },
        "fade-slide-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "border-glow": {
          "0%, 100%": { borderColor: "rgba(0, 255, 136, 0.15)" },
          "50%": { borderColor: "rgba(0, 255, 136, 0.35)" },
        },
      },
      animation: {
        "neon-glow": "neon-glow 2s ease-in-out infinite",
        "pulse-dot": "pulse-dot 2s ease-in-out infinite",
        "matrix-rain": "matrix-rain 8s linear infinite",
        "progress-fill": "progress-fill 0.5s ease-out",
        "fade-slide-up": "fade-slide-up 0.4s ease-out both",
        shimmer: "shimmer 2s linear infinite",
        "border-glow": "border-glow 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
