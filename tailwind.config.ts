import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark premium palette — deliberately no purple.
        ink: {
          950: "#080a0c",
          900: "#0c0f13",
          800: "#12161b",
          700: "#1a1f26",
          600: "#252c35",
        },
        accent: {
          // teal/emerald "money" accent
          DEFAULT: "#2dd4a7",
          soft: "#14b88a",
          glow: "rgba(45,212,167,0.15)",
        },
        warn: "#f5a524",
        danger: "#f43f5e",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
