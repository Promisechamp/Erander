import { forwardRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/* ============================================================
   ARTWORK
============================================================ */

const MARK_PATH =
  "M306 89 299 84 283 76 271 72h-3l-1-1h-4l-6-2h-6l-1-1h-11l-1-1-25 1-1 1h-7l-1 1h-5l-1 1h-4l-1 1-7 1-4 2h-3l-9 3-10 5h-2l-19 10-15 10-11 9-16 16-8 10-8 12-9 19-3 9v3l-1 1-1 11-1 1v16l1 1v7l1 1v3l1 1v3l2 6h1l1-5 8-14 19-20 20-13 15-7 7-2 3-8 8-12 13-13 8-6 15-8 15-5h4l1-1h9l1-1h13l1 1 8 1 11 5 6 4 5 5 2 4-7 4h-2l-5 3h-2l-13 6-16 5-3 2-16 5-3 2-11 3-2 2-13 4-3 2-12 4-5 3h-2l-5 3h-2l-19 10-13 9-6 5-9 10-4 6-5 12v13l1 1v3l8 14 11 11 4 2 6 5 11 6h2l10 5 9 3 7 1 1 1h4l6 2h6l1 1h9l1 1h26l1-1h8l1-1h6l1-1 9-1 1-1 11-2 12-4 3-2 5-1 17-8 2-2 12-6 20-15 16-16 9-12 9-16H283l-8 12-9 9-11 8-17 8h-3l-5 2h-4l-1 1h-8l-1 1-20-2-16-6-12-8-7-7-7-11 1-3 10-5 5-1 3-2 5-1 11-5 15-5h3l42-14 3-2 14-4 3-2 15-5 5-3 6-2 14-9 10-10 6-10 1-6 1-1V121l-1-1-1-7-4-8Zm-52-58h-23l-1 1h-11l-1 1h-8l-1 1h-5l-1 1h-5l-1 1-9 1-1 1-15 3-7 3h-3l-15 5-3 2-5 1-10 5h-2l-28 14-24 15-19 15-26 27-13 19-10 21-3 9-1 7-1 1v5l-1 1v7l-1 1v16l1 1v6l1 1v4l1 1 2 10 10 21 15 19 12 11 22 15 20 10h2l8 4 15 5h3l8 3 19 3 1 1h6l1 1h38l1-1h14l1-1h7l1-1h6l1-1 9-1 1-1 11-2 4-2h3l3-2 11-3 27-13 17-11 10-8-10 7-22 11h-2l-3 2-5 1-3 2-12 4-3 2-12 4h-4l-1 1h-6l-6 2h-7l-1 1h-9l-1 1H173l-1-1h-7l-1-1h-11l-1-1-15-3-12-4-3-2h-3l-23-12-19-14-13-13-13-18-6-12-5-15v-4l-2-6v-8l-1-1v-13l1-1 1-15 1-1 1-7 4-12 9-19 4-5 5-9 8-10 23-23 17-13 14-9 29-15h2l15-7 18-6 7-1 4-2 13-2 1-1h4l1-1h4l1-1h12l1-1h8l1-1Z";

const DOT_PATH =
  "M306 0l-10 4-11 10-5 11-1 14 5 13 3 4 8 7 12 5h13l11-4 11-10 6-12V26l-2-6-4-7-10-9-10-4Z";

const WORDMARK_PATH =
  "M803 39h-13l-1 1h-4l-6 2-7 4-6 7-2-1V42h-33v114h33V95l1-1v-4l3-6 8-8 15-5h12ZM642 41l-12 5-9 6-10 11-7 13-2 6v4l-1 1v5l-1 1v12l1 1v6l1 1 1 7 2 3 1 4 8 12 10 9 13 7 10 2 1 1h6l1 1 19-1 1-1 10-2 16-9 7-7 5-7 4-10-32-4-1 2-9 8h-3l-3 2h-4l-1 1h-7l-1-1h-4l-6-2-6-4-6-7-2-7 1-1h86V89l-1-1v-4l-2-4v-3l-6-12-7-9-7-6-10-6h-2l-6-3-8-1-1-1h-19l-1 1Zm-9 44 4-8 5-5 7-4 6-1 1-1h9l13 5 6 6 3 6v3l-1 1h-52ZM442 48l-4-3-12-5h-4l-1-1h-18l-14 5-10 8-1-1v-9h-33v114h33V89l3-9 8-8 7-3h11l6 2 6 5 3 5 2 6v69h32l1-1V81l-1-1v-8l-1-1-1-6-4-8Zm-225 11-7 11v2l-2 3-3 9v4l-1 1v19l1 1v4l1 1 1 7 3 5 1 4 6 9 8 8 13 8 6 2h3l1 1h6l1 1h9l1-1h5l1-1 6-1 8-4 4-3 4-5 2 1v11h32v-11l1-1-1-1v-23l1-1v-8l-1-1V42h-32v10l-2 1-4-5-10-6-6-2h-4l-1-1h-17l-1 1-7 1-13 6Zm45 9 12 1 10 5 8 9 3 8v5l1 1-1 9-2 6-4 6-10 8-6 2h-6l-3 1-1-1h-5l-9-4-9-9-4-9V92l4-10 6-7Zm-59-29h-12l-1 1h-4l-6 2-7 4-6 6-2-1v-9h-33v114h32l1-1V93l3-8 3-4 7-6 8-3h17ZM34 44l-11 7-10 10-3 4-8 18-1 13-1 1 1 14 1 1 1 7 5 11 4 6 11 11 12 7 9 3 11 1 1 1h10l1-1h7l1-1 8-1 11-5 6-4 11-11 7-14-32-4-6 7-7 4-7 1-1 1h-7l-1-1h-7l-7-4-6-6-3-5-1-4 1-1h83l1-1h3V93l-1-1v-6l-2-4-1-6-5-10-5-7-7-7-7-5-14-6-8-1-1-1H51l-1 1h-4Zm0 39 5-8 6-5 7-3h13l12 4 8 8 3 8-1 1H35l-1-1ZM589 0h-32v15l-1 1v4l1 1v25l-2 5-6-5-13-6h-4l-1-1h-17l-18 6-12 9-8 10-5 10-3 9v5l-1 1v21l1 1v4l3 9 8 14 10 10 12 7 6 2h3l1 1 15 1 1-1h6l9-3 7-4 6-6 2 1v10h32ZM520 69h11l1 1h7l6 3 7 7 5 10 1 12-1 1-1 7-3 6-8 8-9 4h-6l-3 1-1-1h-5l-9-4-9-9-4-9V92l4-10 6-7Z";

/* ============================================================
   SHARED SVG DIMENSIONS

   size controls rendered height.
   Width preserves each artwork's aspect ratio.
============================================================ */

function getSvgSize(size, aspectWidth, aspectHeight) {
  const height = Number(size);
  const width = (height * aspectWidth) / aspectHeight;

  return {
    width: `${width}px`,
    height: `${height}px`,
    minWidth: `${width}px`,
    minHeight: `${height}px`,
    maxWidth: "none",
    maxHeight: "none",
    flexShrink: 0,
    boxSizing: "content-box",
  };
}

/* ============================================================
   ICON COMPONENTS
============================================================ */

export const EranderIcon = forwardRef(function EranderIcon(
  {
    size = 24,
    color = "currentColor",
    dotColor = "var(--erander-action)",
    className,
    title,
    style,
    ...props
  },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 353 334"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
      style={{
        ...style,
        ...getSvgSize(size, 353, 334),
      }}
    >
      {title ? <title>{title}</title> : null}
      <path fill={color} fillRule="evenodd" d={MARK_PATH} />
      <path fill={dotColor} fillRule="evenodd" d={DOT_PATH} />
    </svg>
  );
});

export const EranderWordmark = forwardRef(function EranderWordmark(
  {
    size = 24,
    color = "currentColor",
    dotColor = "var(--erander-action)",
    className,
    title,
    style,
    ...props
  },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 804 160"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
      style={{
        "--erander-dot-color": dotColor,
        ...style,
        ...getSvgSize(size, 804, 160),
      }}
    >
      {title ? <title>{title}</title> : null}
      <path fill={color} fillRule="evenodd" d={WORDMARK_PATH} />
    </svg>
  );
});

export const EranderLogoHorizontal = forwardRef(
  function EranderLogoHorizontal(
    {
      size = 32,
      color = "currentColor",
      dotColor = "var(--erander-action)",
      className,
      title,
      style,
      ...props
    },
    ref
  ) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1180 334"
        fill="none"
        className={className}
        role={title ? "img" : undefined}
        aria-hidden={title ? undefined : true}
        focusable="false"
        {...props}
        style={{
          ...style,
          ...getSvgSize(size, 1180, 334),
        }}
      >
        {title ? <title>{title}</title> : null}
        <path fill={color} fillRule="evenodd" d={MARK_PATH} />
        <path fill={dotColor} fillRule="evenodd" d={DOT_PATH} />

        <g transform="translate(376 92)">
          <path fill={color} fillRule="evenodd" d={WORDMARK_PATH} />
        </g>
      </svg>
    );
  }
);

export const EranderLogoStacked = forwardRef(function EranderLogoStacked(
  {
    size = 120,
    color = "currentColor",
    dotColor = "var(--erander-action)",
    className,
    title,
    style,
    ...props
  },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 340 330"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
      style={{
        ...style,
        ...getSvgSize(size, 340, 330),
      }}
    >
      {title ? <title>{title}</title> : null}

      <g transform={`translate(40 0) scale(${260 / 353})`}>
        <path fill={color} fillRule="evenodd" d={MARK_PATH} />
        <path fill={dotColor} fillRule="evenodd" d={DOT_PATH} />
      </g>

      <g transform={`translate(20 270) scale(${300 / 804})`}>
        <path fill={color} fillRule="evenodd" d={WORDMARK_PATH} />
      </g>
    </svg>
  );
});

export const EranderIconMono = forwardRef(function EranderIconMono(
  {
    size = 24,
    color = "currentColor",
    dotColor = "var(--erander-action)",
    className,
    title,
    style,
    ...props
  },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 353 334"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
      style={{
        ...style,
        ...getSvgSize(size, 353, 334),
      }}
    >
      {title ? <title>{title}</title> : null}
      <path fill={color} fillRule="evenodd" d={MARK_PATH} />
      <path fill={dotColor} fillRule="evenodd" d={DOT_PATH} />
    </svg>
  );
});

/* ============================================================
   ICONS PAGE
============================================================ */

const ICONS = [
  {
    name: "EranderIcon",
    label: "Logo mark",
    description: "353 × 334, favicon, avatars, tabs",
    component: EranderIcon,
    preview: 40,
    sizes: [16, 20, 24, 32, 48, 64],
  },
  {
    name: "EranderWordmark",
    label: "Wordmark",
    description: "804 × 160, text only",
    component: EranderWordmark,
    preview: 28,
    sizes: [16, 20, 24, 32],
    wide: true,
  },
  {
    name: "EranderLogoHorizontal",
    label: "Horizontal logo",
    description: "1180 × 334, headers, nav",
    component: EranderLogoHorizontal,
    preview: 36,
    sizes: [20, 24, 32, 40],
    wide: true,
  },
  {
    name: "EranderLogoStacked",
    label: "Stacked logo",
    description: "340 × 330, splash, auth, empty states",
    component: EranderLogoStacked,
    preview: 72,
    sizes: [48, 72, 96, 120],
  },
  {
    name: "EranderIconMono",
    label: "Logo mark, mono",
    description: "353 × 334, independently coloured dot",
    component: EranderIconMono,
    preview: 40,
    sizes: [16, 20, 24, 32, 48, 64],
  },
];

/* ============================================================
   PREVIEW SURFACES
============================================================ */

const SURFACES = [
  {
    label: "Light",
    className:
      "bg-[var(--erander-white)] text-[var(--erander-brand-text)]",
  },
  {
    label: "Muted",
    className:
      "bg-[var(--erander-surface-muted)] text-[var(--erander-brand-text)]",
  },
  {
    label: "Brand",
    className:
      "bg-[var(--erander-brand)] text-[var(--erander-text-inverse)]",
  },
  {
    label: "Action",
    className: "bg-[var(--erander-action)] text-[#062b21]",
  },
];

/* ============================================================
   ICON CARD
============================================================ */

function IconCard({
  name,
  label,
  description,
  component: Icon,
  preview,
  sizes,
  wide,
}) {
  const [copied, setCopied] = useState(false);

  const copyImport = async () => {
    try {
      await navigator.clipboard.writeText(
        `import { ${name} } from "@/pages/Icons";`
      );

      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error("Unable to copy import:", error);
    }
  };

  return (
    <article className="erander-card overflow-hidden">
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-extrabold text-[var(--erander-text)]">
            {name}
          </h3>

          <p className="mt-0.5 text-xs text-[var(--erander-text-muted)]">
            {label} · {description}
          </p>
        </div>

        <button
          type="button"
          onClick={copyImport}
          aria-label={`Copy import for ${name}`}
          className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs"
        >
          {copied ? (
            <Check size={13} aria-hidden="true" />
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}

          {copied ? "Copied" : "Import"}
        </button>
      </div>

      {/* Colour previews */}

      <div className={`mt-4 grid ${wide ? "grid-cols-2" : "grid-cols-4"}`}>
        {SURFACES.map((surface) => (
          <div
            key={surface.label}
            className={`flex flex-col items-center justify-center gap-2 overflow-hidden px-2 py-5 ${surface.className}`}
          >
            <Icon size={preview} />

            <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-70">
              {surface.label}
            </span>
          </div>
        ))}
      </div>

      {/* Size previews */}

      <div className="flex flex-wrap items-end gap-5 border-t border-[var(--erander-border-soft)] px-5 py-4 text-[var(--erander-brand-text)]">
        {sizes.map((size) => (
          <div
            key={size}
            className="flex flex-col items-center gap-1.5"
          >
            <Icon size={size} />

            <span className="text-[10px] font-bold tabular-nums text-[var(--erander-text-subtle)]">
              {size}
            </span>
          </div>
        ))}
      </div>
    </article>
  );
}

/* ============================================================
   ICONS PAGE
============================================================ */

export default function Icons() {
  return (
    <main className="font-['Nunito'] mx-auto w-full max-w-5xl px-4 py-4 text-[var(--erander-text)] sm:px-6 sm:py-10">
      <header className="erander-card px-6 py-7 sm:px-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-[var(--erander-action-soft)] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erander-success-dark)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--erander-action)]"
          />
          Design system
        </p>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--erander-text)]">
          Icons
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--erander-text-muted)]">
          {ICONS.length} versions. Import any of them from this file.
        </p>
      </header>

      <section
        aria-label="Icon library"
        className="mt-6 grid gap-4 lg:grid-cols-2"
      >
        {ICONS.map((icon) => (
          <IconCard key={icon.name} {...icon} />
        ))}
      </section>
    </main>
  );
}

/* ============================================================
   USAGE

   import {
     EranderIcon,
     EranderLogoHorizontal,
     EranderLogoStacked,
     EranderWordmark,
     EranderIconMono
   } from "@/pages/Icons";

   <EranderIcon
     size={48}
     color="#0b3d2e"
     dotColor="#f5a623"
   />

   <EranderWordmark
     size={32}
     color="#0b3d2e"
     dotColor="#f5a623"
   />

   <EranderLogoHorizontal
     size={100}
     color="#0b3d2e"
     dotColor="#f5a623"
   />

   <EranderLogoStacked
     size={120}
     color="#0b3d2e"
     dotColor="#f5a623"
   />

   <EranderIconMono
     size={24}
     color="#0b3d2e"
     dotColor="#f5a623"
   />

============================================================ */