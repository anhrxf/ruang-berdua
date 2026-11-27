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
  Mic,
  Square,
  ZoomIn,
} from "lucide-react";
import { ChatMessage, PartnerId, StickerItem } from "@/lib/types";

interface Props {
  me: PartnerId;
  p1Name: string;
  p2Name: string;
  messages: ChatMessage[];
  stickers: StickerItem[];
  onSend: (msg: ChatMessage, rawBlob?: { blob: Blob; ext: string; mediaType: "video" | "audio" }) => void;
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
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
  const [pendingVideo, setPendingVideo] = useState<{ url: string; blob: Blob; ext: string } | null>(null);
  const [replying, setReplying] = useState<{ senderName: string; text: string } | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  // Live Camera state (Photo + Video + Zoom + Right-side Switch Camera)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<"photo" | "video">("photo");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isRecordingVid, setIsRecordingVid] = useState(false);
  const [vidSec, setVidSec] = useState(0);
  const [cameraErr, setCameraErr] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const vidRecorderRef = useRef<MediaRecorder | null>(null);
  const vidChunksRef = useRef<Blob[]>([]);

  // Voice Note state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceCancelledRef = useRef(false);

  // Sticker Picker & Maker state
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

  // Timers for voice & video recording
  useEffect(() => {
    if (!isRecordingVoice) { setVoiceSec(0); return; }
    const id = setInterval(() => setVoiceSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecordingVoice]);

  useEffect(() => {
    if (!isRecordingVid) { setVidSec(0); return; }
    const id = setInterval(() => {
      setVidSec((s) => {
        if (s >= 19) {
          stopVideoRecording();
          return 20;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRecordingVid]);

  const stopCameraStream = () => {
    if (vidRecorderRef.current && vidRecorderRef.current.state !== "inactive") {
      try { vidRecorderRef.current.stop(); } catch {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecordingVid(false);
  };

  // Start / switch live camera
  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      setZoomLevel(1);
      return;
    }
    let cancelled = false;
    setCameraErr("");
    setZoomLevel(1);

    const startCamera = async () => {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraErr("Browser tidak mendukung live kamera (pastikan dibuka lewat HTTPS / localhost).");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 960 }, height: { ideal: 1280 } },
          audio: cameraMode === "video",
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
        setCameraErr("Gagal membuka kamera. Pastikan izin kamera & mikrofon diaktifkan.");
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, facingMode, cameraMode]);

  // Apply hardware zoom if supported (otherwise digital CSS + canvas zoom handles it cleanly on iPhone too!)
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const caps: any = track.getCapabilities ? track.getCapabilities() : null;
      if (caps && caps.zoom) {
        const clamped = Math.min(caps.zoom.max, Math.max(caps.zoom.min, zoomLevel));
        track.applyConstraints({ advanced: [{ zoom: clamped } as any] }).catch(() => {});
      }
    } catch {}
  }, [zoomLevel]);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;

    // Digital zoom crop (works reliably on iPhone Safari & Android)
    const cropW = vw / zoomLevel;
    const cropH = vh / zoomLevel;
    const sx = (vw - cropW) / 2;
    const sy = (vh - cropH) / 2;

    const maxW = 720;
    const scale = cropW > maxW ? maxW / cropW : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(cropW * scale);
    canvas.height = Math.round(cropH * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
    setPendingImg(canvas.toDataURL("image/jpeg", 0.75));
    setPendingVideo(null);
    setCameraOpen(false);
  };

  const startVideoRecording = () => {
    if (!streamRef.current) return;
    vidChunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported("video/mp4")
      ? "video/mp4"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
      ? "video/webm;codecs=vp8,opus"
      : "video/webm";
    try {
      const rec = new MediaRecorder(streamRef.current, { mimeType: mime, videoBitsPerSecond: 650000 });
      vidRecorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) vidChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(vidChunksRef.current, { type: mime });
        if (blob.size > 0) {
          const ext = mime.includes("mp4") ? "mp4" : "webm";
          setPendingVideo({ url: URL.createObjectURL(blob), blob, ext });
          setPendingImg(null);
        }
        setCameraOpen(false);
      };
      rec.start();
      setIsRecordingVid(true);
    } catch {
      setCameraErr("Rekam video langsung tidak didukung browser ini—coba pilih video dari galeri.");
    }
  };

  const stopVideoRecording = () => {
    if (vidRecorderRef.current && vidRecorderRef.current.state !== "inactive") {
      vidRecorderRef.current.stop();
    }
    setIsRecordingVid(false);
  };

  // Voice Note recording (iPhone Safari + Android Chrome compatible)
  const startVoiceNote = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      voiceCancelledRef.current = false;

      const mime = MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceRecorderRef.current = rec;

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) voiceChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
        voiceStreamRef.current = null;
        if (voiceCancelledRef.current) return;
        const type = rec.mimeType || mime || "audio/webm";
        const blob = new Blob(voiceChunksRef.current, { type });
        if (blob.size < 200) return;
        const dataUrl = await blobToDataUrl(blob);
        const ext = type.includes("mp4") ? "m4a" : "webm";
        const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        onSend(
          {
            id: "vn-" + Date.now(),
            sender: me,
            text: "",
            mediaType: "audio",
            mediaUrl: dataUrl,
            replyTo: replying || undefined,
            timeLabel: now,
          },
          { blob, ext, mediaType: "audio" }
        );
        setReplying(null);
      };

      rec.start();
      setIsRecordingVoice(true);
    } catch {
      alert("Izin mikrofon diperlukan untuk merekam voice note.");
    }
  };

  const stopVoiceNote = (cancel: boolean) => {
    voiceCancelledRef.current = cancel;
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== "inactive") {
      voiceRecorderRef.current.stop();
    }
    setIsRecordingVoice(false);
  };

  // Custom Sticker preview renderer
  useEffect(() => {
    if (!makerSrcImg) { setMakerPreview(null); return; }
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const drawShape = () => {
        ctx.beginPath();
        if (makerShape === "circle") {
          ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
        } else {
          const r = 36, pad = 6, w = size - pad * 2;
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
      };

      ctx.clearRect(0, 0, size, size);
      ctx.save();
      drawShape();
      ctx.clip();
      const minSide = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, size, size);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      drawShape();
      ctx.stroke();
      ctx.restore();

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

  // Gallery picker supports BOTH photos AND videos!
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith("video/")) {
      if (file.size > 12 * 1024 * 1024) {
        alert("Ukuran video maksimal 12 MB biar cepat terkirim & hemat kuota gratis.");
      } else {
        const ext = file.name.split(".").pop() || "mp4";
        setPendingVideo({ url: URL.createObjectURL(file), blob: file, ext });
        setPendingImg(null);
      }
    } else if (file.type.startsWith("image/")) {
      try {
        const compressed = await compressImage(file);
        setPendingImg(compressed);
        setPendingVideo(null);
      } catch {}
    }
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !pendingImg && !pendingVideo) return;
    const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    if (pendingVideo) {
      const localPreview = pendingVideo.url;
      const vidObj = pendingVideo;
      setPendingVideo(null);
      const caption = text.trim();
      setText("");
      setReplying(null);
      onSend(
        {
          id: "vid-" + Date.now(),
          sender: me,
          text: caption,
          mediaType: "video",
          mediaUrl: localPreview,
          replyTo: replying || undefined,
          timeLabel: now,
        },
        { blob: vidObj.blob, ext: vidObj.ext, mediaType: "video" }
      );
      return;
    }

    onSend({
      id: "msg-" + Date.now(),
      sender: me,
      text: text.trim(),
      imageDataUrl: pendingImg || undefined,
      mediaType: pendingImg ? "image" : undefined,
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

  const fmtSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const partnerName = me === "p1" ? p2Name : p1Name;

  return (
    <div className="flex h-[calc(100vh-195px)] min-h-[470px] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <div className="text-sm font-bold text-zinc-900">Chat Privat &middot; {partnerName}</div>
          <div className="text-[11px] text-zinc-500">Teks, foto, video, voice note &amp; stiker</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStartCall("audio")}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-emerald-50 hover:text-emerald-700"
            aria-label="Telepon suara"
          >
            <Phone className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall("video")}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-orange-50 hover:text-orange-600"
            aria-label="Video call"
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
            <p className="mt-1">Kirim pesan, foto, video, atau voice note buat {partnerName}.</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.sender === me;
            const senderName = m.sender === "p1" ? p1Name : p2Name;

            if (m.text && m.text.startsWith("[CALL]")) {
              const label = m.text.replace("[CALL]", "").trim();
              const isMissed = label.toLowerCase().includes("tidak terjawab");
              return (
                <div key={m.id} className="my-1 flex justify-center">
                  <div className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold shadow-sm ${
                    isMissed ? "border-orange-200 bg-orange-50 text-orange-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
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
                    {!isMine && <div className="mb-1 self-start text-[10px] font-bold text-orange-600">{senderName}</div>}
                    <img src={m.imageDataUrl} alt="Stiker" className="h-32 w-32 object-contain drop-shadow-sm" />
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-zinc-500">
                      <span>{m.timeLabel}</span>
                      {isMine && <CheckCheck className="h-3 w-3 text-orange-600" />}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`relative max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                      isMine
                        ? "rounded-br-sm bg-zinc-900 text-white"
                        : "rounded-bl-sm border border-stone-200 bg-white text-zinc-900"
                    }`}
                  >
                    {!isMine && <div className="mb-1 text-[10px] font-bold text-orange-600">{senderName}</div>}

                    {m.replyTo && (
                      <div className={`mb-2 rounded-xl border-l-2 px-2.5 py-1.5 text-[11px] ${
                        isMine ? "border-orange-400 bg-white/10 text-zinc-200" : "border-orange-600 bg-stone-100 text-zinc-600"
                      }`}>
                        <div className="font-semibold">{m.replyTo.senderName}</div>
                        <div className="truncate">{m.replyTo.text}</div>
                      </div>
                    )}

                    {/* Video Bubble */}
                    {m.mediaType === "video" && m.mediaUrl && (
                      <video
                        src={m.mediaUrl}
                        controls
                        playsInline
                        className="mb-1.5 max-h-60 w-full rounded-xl bg-black"
                      />
                    )}

                    {/* Voice Note Bubble */}
                    {m.mediaType === "audio" && m.mediaUrl && (
                      <div className="mb-1 flex items-center gap-2">
                        <audio src={m.mediaUrl} controls playsInline className="h-9 w-52 max-w-full" />
                      </div>
                    )}

                    {/* Photo Bubble */}
                    {m.imageDataUrl && !m.isSticker && (
                      <button type="button" onClick={() => setZoomImg(m.imageDataUrl!)} className="mb-1.5 block overflow-hidden rounded-xl">
                        <img src={m.imageDataUrl} alt="Foto chat" className="max-h-56 w-full rounded-xl object-cover" />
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
                        text: m.isSticker
                          ? "[Stiker]"
                          : m.mediaType === "video"
                          ? "[Video]"
                          : m.mediaType === "audio"
                          ? "[Voice Note]"
                          : m.text || "[Foto]",
                      })
                    }
                    className="inline-flex items-center gap-0.5 hover:text-zinc-900"
                  >
                    <Reply className="h-3 w-3" /> Balas
                  </button>
                  {isMine && (
                    <button type="button" onClick={() => onDelete(m.id)} className="inline-flex items-center gap-0.5 hover:text-orange-600">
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

      {/* Sticker Drawer */}
      {stickerDrawerOpen && (
        <div className="border-t border-stone-200 bg-stone-50 p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-900">Stiker Kalian ({stickers.length})</span>
            <button
              type="button"
              onClick={() => { setMakerSrcImg(null); setMakerText(""); setMakerPreview(null); setMakerOpen(true); }}
              className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-white transition active:scale-95 hover:bg-orange-600"
            >
              <Plus className="h-3 w-3" /> Buat Stiker
            </button>
          </div>
          {stickers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-5 text-center text-xs text-zinc-500">
              Belum ada stiker. Klik <strong>Buat Stiker</strong> buat bikin dari foto kalian!
            </div>
          ) : (
            <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto">
              {stickers.map((st) => (
                <div key={st.id} className="relative rounded-2xl border border-stone-200 bg-white p-1.5">
                  <button type="button" onClick={() => sendSticker(st)} className="block w-full transition active:scale-90">
                    <img src={st.imageDataUrl} alt={st.name} className="mx-auto h-16 w-16 object-contain" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSticker(st.id)}
                    className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white hover:bg-orange-600"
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

      {/* Pending Photo or Video Preview */}
      {(pendingImg || pendingVideo) && (
        <div className="flex items-center gap-3 border-t border-stone-200 bg-stone-50 px-3.5 py-2">
          {pendingImg ? (
            <img src={pendingImg} alt="Preview" className="h-14 w-14 rounded-xl border border-stone-200 object-cover" />
          ) : (
            <video src={pendingVideo?.url} className="h-14 w-14 rounded-xl border border-stone-200 bg-black object-cover" muted />
          )}
          <div className="flex-1 text-xs text-zinc-600">{pendingVideo ? "Video siap dikirim" : "Foto siap dikirim"}</div>
          <button
            type="button"
            onClick={() => { setPendingImg(null); setPendingVideo(null); }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-zinc-700 hover:bg-orange-100 hover:text-orange-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer Bar (or Voice Note Recording Bar) */}
      {isRecordingVoice ? (
        <div className="flex items-center justify-between gap-2 border-t border-stone-200 bg-orange-50 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => stopVoiceNote(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-zinc-700 shadow-sm hover:text-red-600"
            aria-label="Batal voice note"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 text-xs font-bold text-orange-700 tabular">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            <span>Merekam suara... {fmtSec(voiceSec)}</span>
          </div>
          <button
            type="button"
            onClick={() => stopVoiceNote(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white shadow-sm transition active:scale-95 hover:bg-orange-700"
            aria-label="Kirim voice note"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 border-t border-stone-200 bg-white p-2.5">
          <input ref={fileRef} type="file" accept="image/*,video/*" onChange={handleFile} className="hidden" />

          <button
            type="button"
            onClick={() => setStickerDrawerOpen((v) => !v)}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
              stickerDrawerOpen ? "border-orange-600 bg-orange-600 text-white" : "border-stone-200 bg-stone-100 text-zinc-900 hover:bg-stone-200"
            }`}
            aria-label="Stiker"
          >
            <Smile className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => { setStickerDrawerOpen(false); setCameraMode("photo"); setCameraOpen(true); }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-100 text-zinc-900 transition active:scale-95 hover:bg-stone-200"
            aria-label="Live kamera"
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-100 text-zinc-900 transition active:scale-95 hover:bg-stone-200"
            aria-label="Pilih foto atau video"
            title="Pilih Foto / Video"
          >
            <ImagePlus className="h-4 w-4" />
          </button>

          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tulis pesan..."
            className="min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
          />

          {text.trim() || pendingImg || pendingVideo ? (
            <button
              type="submit"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white shadow-sm transition active:scale-95 hover:bg-orange-700"
              aria-label="Kirim pesan"
            >
              <Send className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startVoiceNote}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white shadow-sm transition active:scale-95 hover:bg-orange-600"
              aria-label="Rekam voice note"
              title="Rekam Voice Note"
            >
              <Mic className="h-4 w-4" />
            </button>
          )}
        </form>
      )}

      {/* Live Camera Modal (Photo + Video + Zoom 1x-3x + Switch Camera on the RIGHT!) */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-4">
          <div className="flex w-full max-w-sm items-center justify-between pb-3 text-white">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">
                {facingMode === "user" ? "Kamera Depan" : "Kamera Belakang"}
              </span>
              {isRecordingVid && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold tabular">
                  REC {fmtSec(vidSec)}
                </span>
              )}
            </div>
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
              <div className="flex h-full items-center justify-center p-6 text-center text-xs text-zinc-300">{cameraErr}</div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  transform: `${facingMode === "user" ? "scaleX(-1) " : ""}scale(${zoomLevel})`,
                }}
                className="h-full w-full object-cover transition-transform duration-150"
              />
            )}

            {/* Zoom Controls Overlay */}
            {!cameraErr && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1.5 backdrop-blur-sm">
                <ZoomIn className="h-3.5 w-3.5 text-zinc-300" />
                {[1, 1.5, 2, 3].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoomLevel(z)}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                      zoomLevel === z ? "bg-orange-600 text-white" : "text-zinc-200 hover:bg-white/15"
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Photo / Video Mode Switcher */}
          <div className="mt-3 flex items-center gap-2 rounded-full bg-white/10 p-1 text-xs font-semibold text-white">
            <button
              type="button"
              disabled={isRecordingVid}
              onClick={() => setCameraMode("photo")}
              className={`rounded-full px-4 py-1 transition ${cameraMode === "photo" ? "bg-white text-zinc-900" : "text-zinc-300"}`}
            >
              Foto
            </button>
            <button
              type="button"
              disabled={isRecordingVid}
              onClick={() => setCameraMode("video")}
              className={`rounded-full px-4 py-1 transition ${cameraMode === "video" ? "bg-white text-zinc-900" : "text-zinc-300"}`}
            >
              Video (maks 20d)
            </button>
          </div>

          {/* Bottom Controls: Left spacer | Center Shutter | RIGHT Switch Camera! */}
          <div className="mt-4 flex w-full max-w-sm items-center justify-between px-4">
            <div className="w-24" />

            {cameraMode === "photo" ? (
              <button
                type="button"
                onClick={capturePhoto}
                disabled={Boolean(cameraErr)}
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-orange-600 shadow-lg transition active:scale-90 disabled:opacity-40"
                aria-label="Jepret foto"
              >
                <span className="h-11 w-11 rounded-full bg-white/95" />
              </button>
            ) : (
              <button
                type="button"
                onClick={isRecordingVid ? stopVideoRecording : startVideoRecording}
                disabled={Boolean(cameraErr)}
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-red-600 shadow-lg transition active:scale-90 disabled:opacity-40"
                aria-label={isRecordingVid ? "Stop rekam video" : "Mulai rekam video"}
              >
                {isRecordingVid ? <Square className="h-6 w-6 fill-white text-white" /> : <span className="h-10 w-10 rounded-full bg-red-500" />}
              </button>
            )}

            {/* Switch Camera on the RIGHT */}
            <button
              type="button"
              disabled={isRecordingVid}
              onClick={() => setFacingMode((m) => (m === "user" ? "environment" : "user"))}
              className="inline-flex h-11 w-24 items-center justify-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-40"
              aria-label="Putar kamera"
            >
              <RefreshCw className="h-4 w-4" /> Putar
            </button>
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
              <button type="button" onClick={() => setMakerOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-zinc-900 hover:bg-stone-200">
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
              <input type="file" accept="image/*" onChange={handleMakerFile} className="w-full text-xs text-zinc-500 file:mr-3 file:rounded-full file:border-0 file:bg-stone-200 file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-900" />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setMakerShape("rounded")} className={`rounded-full py-2 font-semibold ${makerShape === "rounded" ? "bg-zinc-900 text-white" : "border border-stone-200 bg-stone-50 text-zinc-600"}`}>Kotak Rounded</button>
                <button type="button" onClick={() => setMakerShape("circle")} className={`rounded-full py-2 font-semibold ${makerShape === "circle" ? "bg-zinc-900 text-white" : "border border-stone-200 bg-stone-50 text-zinc-600"}`}>Bulat</button>
              </div>
              <input value={makerText} maxLength={24} onChange={(e) => setMakerText(e.target.value)} placeholder="Teks stiker opsional (misal: Lagi Kangen)" className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none" />
              <button
                type="button"
                disabled={!makerPreview}
                onClick={() => {
                  if (!makerPreview) return;
                  onAddSticker({ id: "st-" + Date.now(), name: makerText.trim() || "Stiker Custom", imageDataUrl: makerPreview });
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
        <div onClick={() => setZoomImg(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <button type="button" onClick={() => setZoomImg(null)} className="fixed right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-zinc-900 shadow">
            <X className="h-5 w-5" />
          </button>
          <img src={zoomImg} alt="Foto penuh" className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
}