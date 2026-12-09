import { Eraser, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { cn } from "@/lib/utils";

/** Segment in normalised coordinates (0..1 of the board's width/height). */
type Seg = [number, number, number, number];
export interface Stroke {
  segs: Seg[];
  color: string;
  size: number; // relative to a 1000px-wide board
}

export interface WhiteboardHandle {
  applyRemote: (stroke: Stroke) => void;
  clear: () => void;
  /** Everything drawn so far, merged into a few batches, so it can be replayed to a peer who just joined. */
  snapshot: () => Stroke[];
}

const COLORS = ["#0f172a", "#4f46e5", "#e11d48", "#059669", "#d97706"];
const ERASER = "#ffffff";

/**
 * Shared whiteboard. Fixed 4:3 aspect so both participants see strokes in the
 * same place regardless of screen size. Local strokes are batched every ~40ms.
 */
export function Whiteboard({ onStroke, onClear, ref }: { onStroke: (s: Stroke) => void; onClear: () => void; ref?: Ref<WhiteboardHandle> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const [color, setColor] = useState(COLORS[0]!);
  const [eraser, setEraser] = useState(false);
  const drawing = useRef<{ last: [number, number] | null; pending: Seg[] }>({ last: null, pending: [] });

  const drawStroke = useCallback((stroke: Stroke) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width: w, height: h } = canvas;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = (stroke.size * w) / 1000;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of stroke.segs) {
      ctx.moveTo(x1 * w, y1 * h);
      ctx.lineTo(x2 * w, y2 * h);
    }
    ctx.stroke();
  }, []);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    strokes.current.forEach(drawStroke);
  }, [drawStroke]);

  // Keep the backing store matched to the element's size (and device pixel ratio).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      redraw();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  const clearLocal = useCallback(() => {
    strokes.current = [];
    redraw();
  }, [redraw]);

  useImperativeHandle(
    ref,
    () => ({
      applyRemote: (stroke) => {
        strokes.current.push(stroke);
        drawStroke(stroke);
      },
      clear: clearLocal,
      snapshot: () => {
        const out: Stroke[] = [];
        for (const s of strokes.current) {
          const last = out[out.length - 1];
          if (last && last.color === s.color && last.size === s.size && last.segs.length < 200) last.segs.push(...s.segs);
          else out.push({ segs: [...s.segs], color: s.color, size: s.size });
        }
        return out;
      },
    }),
    [drawStroke, clearLocal],
  );

  const current = () => ({ color: eraser ? ERASER : color, size: eraser ? 28 : 4 });

  // Flush batched segments to the peer.
  useEffect(() => {
    const timer = setInterval(() => {
      const pending = drawing.current.pending;
      if (!pending.length) return;
      drawing.current.pending = [];
      onStroke({ segs: pending, ...current() });
    }, 40);
    return () => clearInterval(timer);
  });

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current.last = point(e);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const last = drawing.current.last;
    if (!last) return;
    const next = point(e);
    const seg: Seg = [last[0], last[1], next[0], next[1]];
    const stroke = { segs: [seg], ...current() };
    strokes.current.push(stroke);
    drawStroke(stroke);
    drawing.current.pending.push(seg);
    drawing.current.last = next;
  };
  const onPointerUp = () => {
    drawing.current.last = null;
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => {
              setColor(c);
              setEraser(false);
            }}
            className={cn("size-7 rounded-full ring-2 ring-offset-2 transition", !eraser && color === c ? "ring-brand-500" : "ring-transparent")}
            style={{ backgroundColor: c }}
            aria-label={`Colour ${c}`}
          />
        ))}
        <span className="mx-1 h-6 w-px bg-slate-200" />
        <button
          onClick={() => setEraser(false)}
          className={cn("rounded-lg p-1.5", !eraser ? "bg-brand-100 text-brand-700" : "text-slate-500 hover:bg-slate-100")}
          aria-label="Pen"
        >
          <Pencil className="size-4" />
        </button>
        <button
          onClick={() => setEraser(true)}
          className={cn("rounded-lg p-1.5", eraser ? "bg-brand-100 text-brand-700" : "text-slate-500 hover:bg-slate-100")}
          aria-label="Eraser"
        >
          <Eraser className="size-4" />
        </button>
        <button
          onClick={() => {
            clearLocal();
            onClear();
          }}
          className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
        >
          <Trash2 className="size-4" /> Clear
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="aspect-[4/3] w-full touch-none rounded-xl bg-white shadow-inner ring-1 ring-slate-200"
        style={{ cursor: eraser ? "cell" : "crosshair" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </div>
  );
}
