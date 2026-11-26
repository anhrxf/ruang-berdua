"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Send,
  X,
  Reply,
  Trash2,
  CheckCheck,
  Camera,
  RefreshCw,
  Smile,
  Plus,
  Phone,
  Video,
} from "lucide-react";
import { ChatMessage, PartnerId, StickerItem } from "@/lib/types";

interface Props {
  me: PartnerId;
  p1Name: string;
  p2Name: string;
  messages: ChatMessage[];
  stickers: StickerItem[];
  onSend: (msg: ChatMessage) => void;
  onDelete: (id: string) => void;
  onAddSticker: (sticker: StickerItem) => void;
  onDeleteSticker: (id: string) => void;
  onStartCall: (type: "audio" | "video") => void;
}

function compressImage(file: File, maxW = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject("Canvas error");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ChatView({
  me,
  p1Name,
  p2Name,
  messages,
  stickers,
  onSend,
  onDelete,
  onAddSticker,
  onDeleteSticker,
  onStartCall,
}: Props) {
  const [text, setText] = useState("");
  const [pendingImg, setPendingImg] = useState<string | null>(null);
  const [replying, setReplying] = useState<{ senderName: string; text: string } | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  // Live Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraErr, setCameraErr] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Sticker Picker & Custom Sticker Maker state
  const [stickerDrawerOpen, setStickerDrawerOpen] = useState(false);
  const [makerOpen, setMakerOpen] = useState(false);
  const [makerSrcImg, setMakerSrcImg] = useState<string | null>(null);
  const [makerText, setMakerText] = useState("");
  const [makerShape, setMakerShape] = useState<"rounded" | "circle">("rounded");
  const [makerPreview, setMakerPreview] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Camera stream lifecycle
  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    setCameraErr("");

    const startCamera = async () => {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraErr("Browser tidak mendukung live kamera (pastikan dibuka lewat HTTPS / localhost).");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1080 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraErr("Gagal membuka kamera. Pastikan izin kamera di browser sudah diaktifkan.");
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, facingMode]);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const maxW = 720;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror selfie so captured photo matches live preview
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.74);
    setPendingImg(dataUrl);
    setCameraOpen(false);
  };

  // Render live sticker preview whenever source image, text, or shape changes
  useEffect(() => {
    if (!makerSrcImg) {
      setMakerPreview(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      if (makerShape === "circle") {
        ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      } else {
        const r = 36;
        const pad = 6;
        const w = size - pad * 2;
        ctx.moveTo(pad + r, pad);
        ctx.lineTo(pad + w - r, pad);
        ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
        ctx.lineTo(pad + w, pad + w - r);
        ctx.quadraticCurveTo(pad + w, pad + w, pad + w - r, pad + w);
        ctx.lineTo(pad + r, pad + w);
        ctx.quadraticCurveTo(pad, pad + w, pad, pad + w - r);
        ctx.lineTo(pad, pad + r);
        ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      }
      ctx.closePath();
      ctx.clip();

      // Center-crop square
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      ctx.restore();

      // White sticker border outline
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      ctx.beginPath();
      if (makerShape === "circle") {
        ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      } else {
        const r = 36;
        const pad = 6;
        const w = size - pad * 2;
        ctx.moveTo(pad + r, pad);
        ctx.lineTo(pad + w - r, pad);
        ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
        ctx.lineTo(pad + w, pad + w - r);
        ctx.quadraticCurveTo(pad + w, pad + w, pad + w - r, pad + w);
        ctx.lineTo(pad + r, pad + w);
        ctx.quadraticCurveTo(pad, pad + w, pad, pad + w - r);
        ctx.lineTo(pad, pad + r);
        ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Optional meme caption text at bottom with bold black outline
      if (makerText.trim()) {
        ctx.font = "800 26px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#18181b";
        ctx.fillStyle = "#ffffff";
        const label = makerText.trim().slice(0, 24);
        ctx.strokeText(label, size / 2, size - 18, size - 28);
        ctx.fillText(label, size / 2, size - 18, size - 28);
      }

      setMakerPreview(canvas.toDataURL("image/webp", 0.78));
    };
    img.src = makerSrcImg;
  }, [makerSrcImg, makerText, makerShape]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setPendingImg(compressed);
    } catch {}
    e.target.value = "";
  };

  const handleMakerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setMakerSrcImg(String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !pendingImg) return;
    const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    onSend({
      id: "msg-" + Date.now(),
      sender: me,
      text: text.trim(),
      imageDataUrl: pendingImg || undefined,
      replyTo: replying || undefined,
      timeLabel: now,
    });
    setText("");
    setPendingImg(null);
    setReplying(null);
  };

  const sendSticker = (sticker: StickerItem) => {
    const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    onSend({
      id: "msg-" + Date.now(),
      sender: me,
      text: "",
      imageDataUrl: sticker.imageDataUrl,
      isSticker: true,
      replyTo: replying || undefined,
      timeLabel: now,
    });
    setStickerDrawerOpen(false);
    setReplying(null);
  };

  const partnerName = me === "p1" ? p2Name : p1Name;

  return (
    <div className="flex h-[calc(100vh-195px)] min-h-[470px] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <div className="text-sm font-bold text-zinc-900">Chat Privat &middot; {partnerName}</div>
          <div className="text-[11px] text-zinc-500">Teks, live kamera, foto &amp; stiker custom</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStartCall("audio")}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-emerald-50 hover:text-emerald-700"
            aria-label="Telepon suara"
            title="Telepon Suara"
          >
            <Phone className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall("video")}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-orange-50 hover:text-orange-600"
            aria-label="Video call"
            title="Video Call"
          >
            <Video className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Messages List */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-stone-100/70 p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-zinc-500">
            <p className="font-semibold text-zinc-700">Belum ada obrolan</p>
            <p className="mt-1">Kirim pesan, jepret kamera, atau kirim stiker custom buat {partnerName}.</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.sender === me;
            const senderName = m.sender === "p1" ? p1Name : p2Name;
            if (m.text && m.text.startsWith("[CALL]")) {
              const label = m.text.replace("[CALL]", "").trim();
              const isMissed = label.toLowerCase().includes("tidak terjawab");
              return (
                <div key={m.id} className="flex justify-center my-1">
                  <div className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold shadow-sm ${
                    isMissed
                      ? "border-orange-200 bg-orange-50 text-orange-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}>
                    {label.toLowerCase().includes("video") ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                    <span>{senderName}: {label}</span>
                    <span className="font-normal opacity-75">&middot; {m.timeLabel}</span>
                  </div>
                </div>
              );
            }

            return (
              <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                {m.isSticker && m.imageDataUrl ? (
                  <div className="flex flex-col items-end">
                    {!isMine && (
                      <div className="mb-1 self-start text-[10px] font-bold text-orange-600">{senderName}</div>
                    )}
                    <img
                      src={m.imageDataUrl}
                      alt="Stiker"
                      className="h-32 w-32 object-contain drop-shadow-sm"
                    />
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-zinc-500">
                      <span>{m.timeLabel}</span>
                      {isMine && <CheckCheck className="h-3 w-3 text-orange-600" />}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`relative max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                      isMine
                        ? "rounded-br-sm bg-zinc-900 text-white"
                        : "rounded-bl-sm border border-stone-200 bg-white text-zinc-900"
                    }`}
                  >
                    {!isMine && (
                      <div className="mb-1 text-[10px] font-bold text-orange-600">{senderName}</div>
                    )}

                    {m.replyTo && (
                      <div
                        className={`mb-2 rounded-xl border-l-2 px-2.5 py-1.5 text-[11px] ${
                          isMine
                            ? "border-orange-400 bg-white/10 text-zinc-200"
                            : "border-orange-600 bg-stone-100 text-zinc-600"
                        }`}
                      >
                        <div className="font-semibold">{m.replyTo.senderName}</div>
                        <div className="truncate">{m.replyTo.text}</div>
                      </div>
                    )}

                    {m.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setZoomImg(m.imageDataUrl!)}
                        className="mb-1.5 block overflow-hidden rounded-xl"
                      >
                        <img
                          src={m.imageDataUrl}
                          alt="Foto chat"
                          className="max-h-56 w-full rounded-xl object-cover"
                        />
                      </button>
                    )}

                    {m.text && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>}

                    <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-zinc-400">
                      <span>{m.timeLabel}</span>
                      {isMine && <CheckCheck className="h-3 w-3 text-orange-400" />}
                    </div>
                  </div>
                )}

                <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-zinc-400">
                  <button
                    type="button"
                    onClick={() =>
                      setReplying({
                        senderName,
                        text: m.isSticker ? "[Stiker]" : m.text || "[Foto]",
                      })
                    }
                    className="inline-flex items-center gap-0.5 hover:text-zinc-900"
                  >
                    <Reply className="h-3 w-3" /> Balas
                  </button>
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => onDelete(m.id)}
                      className="inline-flex items-center gap-0.5 hover:text-orange-600"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Sticker Picker Drawer */}
      {stickerDrawerOpen && (
        <div className="border-t border-stone-200 bg-stone-50 p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-900">Stiker Kalian ({stickers.length})</span>
            <button
              type="button"
              onClick={() => {
                setMakerSrcImg(null);
                setMakerText("");
                setMakerPreview(null);
                setMakerOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-white transition active:scale-95 hover:bg-orange-600"
            >
              <Plus className="h-3 w-3" /> Buat Stiker
            </button>
          </div>

          {stickers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-5 text-center text-xs text-zinc-500">
              Belum ada stiker. Klik <strong>Buat Stiker</strong> buat bikin dari foto kalian sendiri!
            </div>
          ) : (
            <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto">
              {stickers.map((st) => (
                <div key={st.id} className="relative rounded-2xl border border-stone-200 bg-white p-1.5">
                  <button
                    type="button"
                    onClick={() => sendSticker(st)}
                    className="block w-full transition active:scale-90"
                    title={st.name}
                  >
                    <img src={st.imageDataUrl} alt={st.name} className="mx-auto h-16 w-16 object-contain" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSticker(st.id)}
                    className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white hover:bg-orange-600"
                    aria-label="Hapus stiker"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reply Preview */}
      {replying && (
        <div className="flex items-center justify-between border-t border-stone-200 bg-orange-50 px-3.5 py-2 text-xs">
          <div className="min-w-0">
            <span className="font-bold text-orange-600">Balas {replying.senderName}: </span>
            <span className="truncate text-zinc-700">{replying.text}</span>
          </div>
          <button type="button" onClick={() => setReplying(null)} className="shrink-0 p-1 text-zinc-500 hover:text-zinc-900">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Pending Image Preview */}
      {pendingImg && (
        <div className="flex items-center gap-3 border-t border-stone-200 bg-stone-50 px-3.5 py-2">
          <img src={pendingImg} alt="Preview kirim" className="h-14 w-14 rounded-xl border border-stone-200 object-cover" />
          <div className="flex-1 text-xs text-zinc-600">Foto siap dikirim</div>
          <button
            type="button"
            onClick={() => setPendingImg(null)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-zinc-700 hover:bg-orange-100 hover:text-orange-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer Bar */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 border-t border-stone-200 bg-white p-2.5">
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />

        <button
          type="button"
          onClick={() => setStickerDrawerOpen((v) => !v)}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
            stickerDrawerOpen
              ? "border-orange-600 bg-orange-600 text-white"
              : "border-stone-200 bg-stone-100 text-zinc-900 hover:bg-stone-200"
          }`}
          aria-label="Buka stiker"
          title="Stiker"
        >
          <Smile className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setStickerDrawerOpen(false);
            setCameraOpen(true);
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-100 text-zinc-900 transition active:scale-95 hover:bg-stone-200"
          aria-label="Live kamera"
          title="Live Kamera Depan / Belakang"
        >
          <Camera className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-100 text-zinc-900 transition active:scale-95 hover:bg-stone-200"
          aria-label="Pilih foto galeri"
          title="Pilih dari Galeri"
        >
          <ImagePlus className="h-4 w-4" />
        </button>

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tulis pesan..."
          className="min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white shadow-sm transition active:scale-95 hover:bg-orange-700"
          aria-label="Kirim pesan"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Live Front/Back Camera Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-4">
          <div className="flex w-full max-w-sm items-center justify-between pb-3 text-white">
            <span className="text-xs font-semibold">
              {facingMode === "user" ? "Kamera Depan" : "Kamera Belakang"}
            </span>
            <button
              type="button"
              onClick={() => setCameraOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative aspect-[3/4] w-full max-w-sm overflow-hidden rounded-3xl bg-zinc-900">
            {cameraErr ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-xs text-zinc-300">
                {cameraErr}
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${facingMode === "user" ? "-scale-x-100" : ""}`}
              />
            )}
          </div>

          <div className="mt-5 flex w-full max-w-sm items-center justify-around">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === "user" ? "environment" : "user"))}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/25"
            >
              <RefreshCw className="h-4 w-4" /> Putar Kamera
            </button>

            <button
              type="button"
              onClick={capturePhoto}
              disabled={Boolean(cameraErr)}
              className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-orange-600 shadow-lg transition active:scale-90 disabled:opacity-40"
              aria-label="Ambil foto"
            >
              <span className="h-11 w-11 rounded-full bg-white/95" />
            </button>

            <div className="w-24" />
          </div>
        </div>
      )}

      {/* Custom Sticker Maker Modal */}
      {makerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900">Buat Stiker Sendiri</h3>
                <p className="text-[11px] text-zinc-500">Upload foto, pilih bentuk &amp; tambah teks stiker</p>
              </div>
              <button
                type="button"
                onClick={() => setMakerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-zinc-900 hover:bg-stone-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-100/80">
                {makerPreview ? (
                  <img src={makerPreview} alt="Preview stiker" className="h-36 w-36 object-contain drop-shadow" />
                ) : (
                  <span className="text-zinc-500">Preview stiker muncul di sini</span>
                )}
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={handleMakerFile}
                className="w-full text-xs text-zinc-500 file:mr-3 file:rounded-full file:border-0 file:bg-stone-200 file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-900"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMakerShape("rounded")}
                  className={`rounded-full py-2 font-semibold transition ${
                    makerShape === "rounded" ? "bg-zinc-900 text-white" : "border border-stone-200 bg-stone-50 text-zinc-600"
                  }`}
                >
                  Kotak Rounded
                </button>
                <button
                  type="button"
                  onClick={() => setMakerShape("circle")}
                  className={`rounded-full py-2 font-semibold transition ${
                    makerShape === "circle" ? "bg-zinc-900 text-white" : "border border-stone-200 bg-stone-50 text-zinc-600"
                  }`}
                >
                  Bulat
                </button>
              </div>

              <input
                value={makerText}
                maxLength={24}
                onChange={(e) => setMakerText(e.target.value)}
                placeholder="Teks stiker opsional (misal: Lagi Kangen)"
                className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none"
              />

              <button
                type="button"
                disabled={!makerPreview}
                onClick={() => {
                  if (!makerPreview) return;
                  onAddSticker({
                    id: "st-" + Date.now(),
                    name: makerText.trim() || "Stiker Custom",
                    imageDataUrl: makerPreview,
                  });
                  setMakerOpen(false);
                }}
                className="w-full rounded-full bg-orange-600 py-2.5 text-xs font-semibold text-white transition active:scale-95 hover:bg-orange-700 disabled:opacity-40"
              >
                Simpan ke Koleksi Stiker
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Zoom Foto */}
      {zoomImg && (
        <div
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setZoomImg(null)}
            className="fixed right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-zinc-900 shadow"
          >
            <X className="h-5 w-5" />
          </button>
          <img src={zoomImg} alt="Foto penuh" className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
}
