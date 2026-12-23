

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
          50: "var(--erander-slate-50)",
          100: "var(--erander-slate-100)",
          200: "var(--erander-border)",
          300: "var(--erander-border-strong)",
          400: "var(--erander-text-subtle)",
          500: "var(--erander-text-muted)",
          600: "var(--erander-slate-600)",
          700: "var(--erander-slate-700)",
          800: "var(--erander-slate-800)",
          900: "var(--erander-text)",
          950: "var(--erander-slate-950)",
        },

        // Backward-compat: old emerald-* now maps to the new action scale
        emerald: {
          50: "var(--erander-action-soft)",
          100: "var(--erander-emerald-100)",
          200: "var(--erander-action-ring)",
          300: "var(--erander-emerald-300)",
          400: "var(--erander-action)",
          500: "var(--erander-action)",
          600: "var(--erander-action-hover)",
          700: "var(--erander-success-dark)",
          800: "var(--erander-emerald-800)",
          900: "var(--erander-emerald-900)",
          950: "var(--erander-emerald-950)",
        },

        // Backward-compat: old amber-* now maps to the new warning scale
        amber: {
          50: "var(--erander-warning-soft)",
          100: "var(--erander-amber-100)",
          200: "var(--erander-warning-border)",
          300: "var(--erander-amber-300)",
          400: "var(--erander-amber-400)",
          500: "var(--erander-warning)",
          600: "var(--erander-amber-600)",
          700: "var(--erander-amber-700)",
          800: "var(--erander-warning-text)",
          900: "var(--erander-amber-900)",
          950: "var(--erander-amber-950)",
        },

        // Backward-compat: old rose-* now maps to the new danger scale
        rose: {
          50: "var(--erander-danger-soft)",
          100: "var(--erander-rose-100)",
          200: "var(--erander-danger-border)",
          300: "var(--erander-rose-300)",
          400: "var(--erander-rose-400)",
          500: "var(--erander-danger)",
          600: "var(--erander-rose-600)",
          700: "var(--erander-danger-text)",
          800: "var(--erander-rose-800)",
          900: "var(--erander-rose-900)",
          950: "var(--erander-rose-950)",
        },

        // Backward-compat: old sky-* now maps to the new info scale
        sky: {
          50: "var(--erander-info-soft)",
          100: "var(--erander-sky-100)",
          200: "var(--erander-info-border)",
          300: "var(--erander-sky-300)",
          400: "var(--erander-sky-400)",
          500: "var(--erander-info)",
          600: "var(--erander-sky-600)",
          700: "var(--erander-info-text)",
          800: "var(--erander-sky-800)",
          900: "var(--erander-sky-900)",
          950: "var(--erander-sky-950)",
        },
      },

      fontFamily: {
        sans: ['"Nunito"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        nunito: ['"Nunito"', 'sans-serif'],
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