/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#07070d",
          900: "#0b0b14",
          850: "#10101c",
          800: "#161627",
          700: "#1f1f35",
          600: "#2a2a45",
        },
        aurora: {
          violet: "#8b5cf6",
          cyan: "#22d3ee",
          pink: "#f472b6",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      animation: {
        "aurora-shift": "aurora 14s ease-in-out infinite alternate",
        "pulse-soft": "pulseSoft 2.4s ease-in-out infinite",
      },
      keyframes: {
        aurora: {
          "0%": { transform: "translate(-10%, -6%) rotate(0deg) scale(1)", opacity: "0.55" },
          "50%": { transform: "translate(8%, 5%) rotate(12deg) scale(1.15)", opacity: "0.75" },
          "100%": { transform: "translate(-6%, 8%) rotate(-8deg) scale(1.05)", opacity: "0.5" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
      },
      boxShadow: {
        glass: "inset 0 1px 0 rgba(255,255,255,0.06), 0 20px 60px -15px rgba(0,0,0,0.7)",
        glow: "0 0 40px -8px rgba(139,92,246,0.5)",
      },
    },
  },
  plugins: [],
};
