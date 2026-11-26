"use client";
import React, { useEffect, useRef } from "react";
import { Gift, CheckCircle2, Trash2 } from "lucide-react";

interface Props {
  title: string;
  detail: string;
  scratched: boolean;
  redeemed: boolean;
  redeemedAt?: string;
  onScratchComplete: () => void;
  onRedeem: () => void;
  onDelete: () => void;
}

export default function ScratchCard({
  title,
  detail,
  scratched,
  redeemed,
  redeemedAt,
  onScratchComplete,
  onRedeem,
  onDelete,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const strokes = useRef(0);

  useEffect(() => {
    if (scratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.globalCompositeOperation = "source-over";
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "#E2D5C3");
    grad.addColorStop(1, "#CFC0AB");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#5C5245";
    ctx.font = "600 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Gosok pakai jari untuk buka kupon", canvas.width / 2, canvas.height / 2 + 5);
  }, [scratched]);

  const scratch = (clientX: number, clientY: number) => {
    if (scratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    strokes.current += 1;
    if (strokes.current > 16) onScratchComplete();
  };

  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="relative overflow-hidden rounded-2xl border border-dashed border-orange-300 bg-orange-50 p-5 text-center">
        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm">
          <Gift className="h-4 w-4" />
        </div>
        <div className="mt-2.5 text-base font-bold text-zinc-900">{title}</div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">{detail}</p>

        {!scratched && (
          <canvas
            ref={canvasRef}
            width={340}
            height={130}
            onMouseDown={(e) => { drawing.current = true; scratch(e.clientX, e.clientY); }}
            onMouseMove={(e) => { if (drawing.current) scratch(e.clientX, e.clientY); }}
            onMouseUp={() => { drawing.current = false; }}
            onMouseLeave={() => { drawing.current = false; }}
            onTouchStart={(e) => { drawing.current = true; const t = e.touches[0]; scratch(t.clientX, t.clientY); }}
            onTouchMove={(e) => { const t = e.touches[0]; scratch(t.clientX, t.clientY); }}
            onTouchEnd={() => { drawing.current = false; }}
            className="absolute inset-0 h-full w-full cursor-pointer touch-none rounded-2xl"
          />
        )}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2 px-1 text-xs">
        {!scratched ? (
          <>
            <span className="text-zinc-500">Gesek area kupon di atas</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onScratchComplete}
                className="rounded-full bg-stone-100 px-3 py-1.5 font-semibold text-zinc-900 transition active:scale-95 hover:bg-stone-200"
              >
                Buka
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                aria-label="Hapus kupon"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : redeemed ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Diklaim ({redeemedAt})
            </span>
            <button
              type="button"
              onClick={onDelete}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
              aria-label="Hapus kupon"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <>
            <span className="text-zinc-500">Siap dipakai kapan saja</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRedeem}
                className="rounded-full bg-zinc-900 px-4 py-1.5 font-semibold text-white transition active:scale-95 hover:bg-orange-600"
              >
                Klaim
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                aria-label="Hapus kupon"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
