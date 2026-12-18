import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Move, Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { Btn } from "@/components/ui";

export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FRAME = 280; // crop frame size in CSS px
const OUTPUT = 640; // exported square size in px
const MAX_ZOOM = 4;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("We couldn't read this image. Choose another file."));
    image.src = src;
  });
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Keeps the image fully covering the frame. `offset` = image centre relative to frame centre (px). */
function clampOffset(offset, nat, zoom) {
  const scale = (FRAME / Math.min(nat.w, nat.h)) * zoom;
  const maxX = Math.max(0, (nat.w * scale - FRAME) / 2);
  const maxY = Math.max(0, (nat.h * scale - FRAME) / 2);
  return { x: clamp(offset.x, -maxX, maxX), y: clamp(offset.y, -maxY, maxY) };
}

export async function createCroppedLogo(file, sourceUrl, nat, zoom, offset) {
  const image = await loadImage(sourceUrl);
  const scale = (FRAME / Math.min(nat.w, nat.h)) * zoom;
  const sx = (nat.w * scale / 2 - FRAME / 2 - offset.x) / scale;
  const sy = (nat.h * scale / 2 - FRAME / 2 - offset.y) / scale;
  const side = FRAME / scale;
  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT;
  canvas.height = OUTPUT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not prepare the cropped logo.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, clamp(sx, 0, nat.w - side), clamp(sy, 0, nat.h - side), side, side, 0, 0, OUTPUT, OUTPUT);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("We couldn't create the cropped logo. Please try again.");
  if (blob.size > MAX_LOGO_BYTES) throw new Error("The cropped logo is larger than 5 MB. Try a smaller image.");
  const baseName = file.name.replace(/\.[^.]+$/, "") || "business-logo";
  return new File([blob], `${baseName}-cropped.png`, { type: "image/png", lastModified: Date.now() });
}

/**
 * Real image cropper: drag to pan, wheel / slider / buttons to zoom, square or round guide.
 * `onApply(croppedFile)` receives a 640×640 PNG File of exactly what sits inside the frame.
 */
export default function LogoCropperModal({ file, url, onApply, onCancel, title = "Crop your logo", round = false }) {
  const [nat, setNat] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    setZoom(1); setOffset({ x: 0, y: 0 }); setError(""); setNat(null);
    if (!url) return undefined;
    let live = true;
    loadImage(url).then((img) => live && setNat({ w: img.naturalWidth, h: img.naturalHeight })).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [url]);

  const applyZoom = useCallback((next) => {
    if (!nat) return;
    const z = clamp(next, 1, MAX_ZOOM);
    setZoom(z);
    setOffset((o) => clampOffset(o, nat, z));
  }, [nat]);

  function onPointerDown(e) {
    if (!nat) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d || !nat) return;
    setOffset(clampOffset({ x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy }, nat, zoom));
  }
  function endDrag() { drag.current = null; setDragging(false); }
  function onKeyDown(e) {
    const step = e.shiftKey ? 20 : 6;
    const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (map[e.key] && nat) { e.preventDefault(); setOffset((o) => clampOffset({ x: o.x + map[e.key][0], y: o.y + map[e.key][1] }, nat, zoom)); }
    if (e.key === "+" || e.key === "=") applyZoom(zoom + 0.1);
    if (e.key === "-") applyZoom(zoom - 0.1);
  }

  async function apply() {
    if (!file || !url || !nat || saving) return;
    setSaving(true); setError("");
    try { onApply(await createCroppedLogo(file, url, nat, zoom, offset)); }
    catch (e) { setError(e?.message || "Unable to crop this image."); }
    finally { setSaving(false); }
  }

  const scale = nat ? (FRAME / Math.min(nat.w, nat.h)) * zoom : 1;

  return (
    <Modal
      isOpen={Boolean(url)}
      onClose={() => !saving && onCancel?.()}
      title={title}
      subtitle="Drag the image to position it, then zoom. Only what is inside the frame is saved."
      size="md"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Btn variant="ghost" disabled={saving} onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>Reset</Btn>
          <div className="flex gap-2">
            <Btn variant="secondary" disabled={saving} onClick={onCancel}>Cancel</Btn>
            <Btn loading={saving} disabled={!nat} onClick={apply}>{saving ? "Preparing…" : "Crop & use"}</Btn>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center">
        <div
          role="application"
          tabIndex={0}
          aria-label="Crop area. Drag or use arrow keys to move, plus and minus to zoom."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
          onWheel={(e) => { e.preventDefault?.(); applyZoom(zoom - e.deltaY * 0.002); }}
          className={`relative touch-none select-none overflow-hidden rounded-2xl border border-line bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-[var(--erander-brand)] ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={{ width: FRAME, height: FRAME, maxWidth: "100%" }}
        >
          {url && nat ? (
            <img
              src={url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{
                width: nat.w * scale,
                height: nat.h * scale,
                left: FRAME / 2 - (nat.w * scale) / 2 + offset.x,
                top: FRAME / 2 - (nat.h * scale) / 2 + offset.y,
              }}
            />
          ) : <div className="absolute inset-0 animate-pulse bg-surface-muted" />}
          {/* guides */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-60">
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="border border-[var(--erander-inverse-70)]/40" style={{ borderWidth: 0.5 }} />)}
          </div>
          {round ? <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_color-mix(in_srgb,var(--erander-text,var(--erander-shadow-ink))_45%,transparent)]" /> : null}
          <div className={`pointer-events-none absolute inset-0 ring-2 ring-inset ring-[var(--erander-inverse-70)] ${round ? "rounded-full" : "rounded-2xl"}`} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-content-subtle"><Move size={12} aria-hidden="true" />Drag to reposition · scroll to zoom</p>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="button" onClick={() => applyZoom(zoom - 0.25)} aria-label="Zoom out" className="grid h-8 w-8 place-items-center rounded-full border border-line text-content hover:bg-surface-muted"><Minus size={14} /></button>
        <input
          type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="w-full accent-[var(--erander-brand)]"
        />
        <button type="button" onClick={() => applyZoom(zoom + 0.25)} aria-label="Zoom in" className="grid h-8 w-8 place-items-center rounded-full border border-line text-content hover:bg-surface-muted"><Plus size={14} /></button>
        <span className="w-10 text-right text-xs font-bold tabular-nums text-content-muted">{zoom.toFixed(1)}×</span>
      </div>
      {error ? <p role="alert" className="mt-3 text-xs font-semibold text-danger-text">{error}</p> : null}
    </Modal>
  );
}
