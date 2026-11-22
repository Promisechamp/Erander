/**
 * ERANDER Tailwind Design System
 * Source of truth: src/index.css
 * Use semantic tokens: brand, action, signal, surface, content, line, success
 *
 * Brand system: Deep Teal + Signal Lime
 *   brand     → deep forest teal   (surfaces, header, primary buttons)
 *   action    → rich teal-green    (links, focus rings, "you can tap this")
 *   signal    → lime               (sparingly: hero CTA, unread dots)
 */

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "var(--erander-brand)",
          navy: "var(--erander-brand)",
          deep: "var(--erander-brand-deep)",
          soft: "var(--erander-brand-soft)",
          green: "var(--erander-action)",
          greenHover: "var(--erander-action-hover)",
          mint: "var(--erander-success)",
          pale: "var(--erander-action-soft)",
        },

        /* NEW: dedicated action scale — use for buttons/links */
        action: {
          DEFAULT: "var(--erander-action)",
          hover: "var(--erander-action-hover)",
          soft: "var(--erander-action-soft)",
          ring: "var(--erander-action-ring)",
        },

        /* NEW: signal accent — use sparingly */
        signal: {
          DEFAULT: "var(--erander-signal)",
          hover: "var(--erander-signal-hover)",
        },

        surface: {
          DEFAULT: "var(--erander-white)",
          white: "var(--erander-white)",
          muted: "var(--erander-surface-muted)",
          soft: "var(--erander-surface-muted)",
          offwhite: "var(--erander-off-white)",
          dark: "var(--erander-surface-dark)",
          deepest: "var(--erander-dark)",
        },

        content: {
          DEFAULT: "var(--erander-text)",
          muted: "var(--erander-text-muted)",
          subtle: "var(--erander-text-subtle)",
          inverse: "var(--erander-text-inverse)",
        },

        line: {
          DEFAULT: "var(--erander-border)",
          soft: "var(--erander-border-soft)",
          strong: "var(--erander-border-strong)",
          surface: "var(--erander-border-surface)",
        },

        success: {
          DEFAULT: "var(--erander-success)",
          dark: "var(--erander-success-dark)",
          soft: "var(--erander-success-soft)",
        },

        warning: {
          DEFAULT: "var(--erander-warning)",
          text: "var(--erander-warning-text)",
          soft: "var(--erander-warning-soft)",
          border: "var(--erander-warning-border)",
        },

        danger: {
          DEFAULT: "var(--erander-danger)",
          text: "var(--erander-danger-text)",
          soft: "var(--erander-danger-soft)",
          border: "var(--erander-danger-border)",
        },

        info: {
          DEFAULT: "var(--erander-info)",
          text: "var(--erander-info-text)",
          soft: "var(--erander-info-soft)",
          border: "var(--erander-info-border)",
        },

        // Backward-compat: old slate-* now maps to warm-teal ERANDER tokens
        slate: {
          50: "#f8faf9",
          100: "#f1f5f3",
          200: "var(--erander-border)",
          300: "var(--erander-border-strong)",
          400: "var(--erander-text-subtle)",
          500: "var(--erander-text-muted)",
          600: "#4a5b53",
          700: "var(--erander-brand)",
          800: "#0f3a2c",
          900: "var(--erander-text)",
          950: "#04120b",
        },

        // Backward-compat: old emerald-* now maps to the new action scale
        emerald: {
          50: "var(--erander-action-soft)",
          100: "#c9f3e3",
          200: "var(--erander-action-ring)",
          300: "#7de8c4",
          400: "var(--erander-action)",
          500: "var(--erander-action)",
          600: "var(--erander-action-hover)",
          700: "var(--erander-success-dark)",
          800: "#085a43",
          900: "#063f2f",
          950: "#031f17",
        },

        // Backward-compat: old amber-* now maps to the new warning scale
        amber: {
          50: "var(--erander-warning-soft)",
          100: "#fce7c2",
          200: "var(--erander-warning-border)",
          300: "#f7cf8a",
          400: "#f0b455",
          500: "var(--erander-warning)",
          600: "#a34708",
          700: "#8a3a06",
          800: "var(--erander-warning-text)",
          900: "#5c2807",
          950: "#321503",
        },

        // Backward-compat: old rose-* now maps to the new danger scale
        rose: {
          50: "var(--erander-danger-soft)",
          100: "#fdd9e0",
          200: "var(--erander-danger-border)",
          300: "#f8a8b7",
          400: "#f2688a",
          500: "var(--erander-danger)",
          600: "#c4143a",
          700: "var(--erander-danger-text)",
          800: "#841033",
          900: "#630c27",
          950: "#380514",
        },

        // Backward-compat: old sky-* now maps to the new info scale
        sky: {
          50: "var(--erander-info-soft)",
          100: "#d8e8fb",
          200: "var(--erander-info-border)",
          300: "#a5c9f4",
          400: "#6ba4ec",
          500: "var(--erander-info)",
          600: "#1a4f8c",
          700: "var(--erander-info-text)",
          800: "#163e6d",
          900: "#122f52",
          950: "#0a1c33",
        },
      },

      fontFamily: {
        sans: ["Manrope", "sans-serif"],
        manrope: ["Manrope", "sans-serif"],
      },

      maxWidth: {
        erander: "var(--container-erander)",
        page: "1440px",
      },

      borderRadius: {
        card: "var(--radius-card)",
        block: "var(--radius-block)",
        pill: "var(--radius-pill)",
      },

      boxShadow: {
        "erander-card": "var(--shadow-erander-card)",
        "erander-card-hover": "var(--shadow-erander-card-hover)",
        "erander-pop": "var(--shadow-erander-pop)",
      },

      transitionTimingFunction: {
        erander: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  plugins: [],
};