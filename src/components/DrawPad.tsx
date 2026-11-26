"use client";
import React, { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

export default function DrawPad() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [color, setColor] = useState("#1E1D1B");
  const [size, setSize] = useState(5);

  const getPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const start = (x: number, y: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawing.current = true;
    const p = getPos(x, y);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const move = (x: number, y: number) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = getPos(x, y);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          {["#1E1D1B", "#D95D43", "#3B7A57", "#2563EB", "#D97706"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`h-6 w-6 rounded-full transition ${color === c ? "ring-2 ring-zinc-900 ring-offset-2 scale-110" : "opacity-80 hover:opacity-100"}`}
              aria-label={`Warna ${c}`}
            />
          ))}
          <input
            type="range"
            min={2}
            max={14}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="ml-1 w-16 accent-orange-600"
          />
        </div>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-stone-200 transition"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Ulang
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={420}
        height={260}
        onMouseDown={(e) => start(e.clientX, e.clientY)}
        onMouseMove={(e) => move(e.clientX, e.clientY)}
        onMouseUp={() => { drawing.current = false; }}
        onMouseLeave={() => { drawing.current = false; }}
        onTouchStart={(e) => { const t = e.touches[0]; start(t.clientX, t.clientY); }}
        onTouchMove={(e) => { const t = e.touches[0]; move(t.clientX, t.clientY); }}
        onTouchEnd={() => { drawing.current = false; }}
        className="w-full cursor-crosshair touch-none rounded-2xl border border-stone-200 bg-stone-50"
      />
    </div>
  );
}