import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "#13121b",
        "surface-dim": "#13121b",
        "surface-bright": "#393842",
        "surface-container-lowest": "#0e0d16",
        "surface-container-low": "#1b1b24",
        "surface-container": "#1f1f28",
        "surface-container-high": "#2a2933",
        "surface-container-highest": "#35343e",
        "on-surface": "#e4e1ee",
        "on-surface-variant": "#c7c4d8",
        "inverse-surface": "#e4e1ee",
        "inverse-on-surface": "#302f39",
        outline: "#918fa1",
        "outline-variant": "#464555",
        "surface-tint": "#c4c0ff",
        primary: "#c4c0ff",
        "on-primary": "#2000a4",
        "primary-container": "#8781ff",
        "on-primary-container": "#1b0091",
        "inverse-primary": "#4f44e2",
        secondary: "#bdf4ff",
        "on-secondary": "#00363d",
        "secondary-container": "#00e3fd",
        "on-secondary-container": "#00616d",
        tertiary: "#ffb785",
        "on-tertiary": "#502500",
        "tertiary-container": "#db761f",
        "on-tertiary-container": "#461f00",
        error: "#ffb4ab",
        "on-error": "#690005",
        "error-container": "#93000a",
        "on-error-container": "#ffdad6",
        "deep-charcoal": "#0A0C14",
        "soft-gray-blue": "#F0F2F5",
        "glass-border": "rgba(255, 255, 255, 0.12)"
      },
      fontFamily: {
        sans: ["'DM Sans'", "'Plus Jakarta Sans'", "Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        serif: ["'DM Serif Display'", "'Newsreader'", "'Playfair Display'", "Georgia", "serif"],
        display: ["'DM Serif Display'", "'Newsreader'", "'Playfair Display'", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      }
    },
  },
  plugins: [],
};

export default config;
