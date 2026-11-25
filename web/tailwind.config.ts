import type { Config } from "tailwindcss";

/**
 * Darwin design tokens. Colour carries meaning, so each accent has one job:
 *   gold    = the bred champion and its lineage (nothing else)
 *   emerald = held-out / live data the strategy never saw (nothing else)
 *   loss    = losses and sell signals
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        basalt: { DEFAULT: "#16181D", raised: "#1E2128", sunk: "#121418" },
        rule: "#2C303A",
        bone: "#ECE8E1",
        mist: "#8C93A0",
        gold: { DEFAULT: "#F0B90B", soft: "#F6CF55" },
        emerald: { DEFAULT: "#10B981", soft: "#34D399" },
        loss: "#E5484D",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      maxWidth: { page: "74rem" },
    },
  },
  plugins: [],
};
export default config;
