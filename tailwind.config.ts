import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        action: "rgb(var(--color-action) / <alpha-value>)",
        danger: "rgb(var(--color-danger) / <alpha-value>)",
        info: "rgb(var(--color-info) / <alpha-value>)",
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",
        muted: "rgb(var(--color-muted) / <alpha-value>)",
        panel: "rgb(var(--color-panel) / <alpha-value>)",
        success: "rgb(var(--color-success) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        warning: "rgb(var(--color-warning) / <alpha-value>)"
      },
      borderRadius: {
        lgx: "var(--radius-lg)",
        mdx: "var(--radius-md)",
        pill: "var(--radius-pill)",
        glass: "var(--radius-glass)",
        panel: "var(--radius-panel)",
        smx: "var(--radius-sm)",
        xlx: "var(--radius-xl)"
      },
      boxShadow: {
        elevated: "var(--shadow-elevated)",
        floating: "var(--shadow-floating)",
        glow: "var(--shadow-glow)",
        glass: "var(--shadow-glass)",
        soft: "var(--shadow-soft)"
      },
      transitionTimingFunction: {
        fluid: "cubic-bezier(0.22, 1, 0.36, 1)"
      }
    }
  },
  plugins: []
};

export default config;
