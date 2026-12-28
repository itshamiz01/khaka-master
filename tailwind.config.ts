import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#14110E",
        graphite: "#3A342C",
        muted: "#7A7165",
        line: "#E6DED2",
        ivory: "#FBF8F3",
        pearl: "#FFFFFF",
        sand: "#F2EBE0",
        gold: {
          DEFAULT: "#B08D57",
          light: "#D8BE95",
          dark: "#8A6C3E",
          wash: "#F4EBDD",
        },
        emerald: { DEFAULT: "#12513C", light: "#E7F0EB" },
        wine: "#6B2233",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(20,17,14,0.04), 0 8px 24px -12px rgba(20,17,14,0.12)",
        lift: "0 2px 4px rgba(20,17,14,0.04), 0 18px 40px -16px rgba(20,17,14,0.22)",
      },
      borderRadius: { xl2: "1.25rem" },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "gold-sweep": {
          "0%": { backgroundPosition: "0% 50%" },
          "100%": { backgroundPosition: "100% 50%" },
        },
      },
      animation: {
        "fade-up": "fade-up .6s cubic-bezier(.22,1,.36,1) both",
        shimmer: "shimmer 1.6s infinite",
        "gold-sweep": "gold-sweep 8s ease-in-out infinite alternate",
      },
      transitionTimingFunction: { out: "cubic-bezier(.22,1,.36,1)" },
    },
  },
  plugins: [],
};

export default config;
