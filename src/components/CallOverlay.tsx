"use client";
import React, { useEffect, useRef, useState } from "react";
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff } from "lucide-react";
import { PartnerId } from "@/lib/types";
import { supabase } from "@/lib/supabase";

export type CallType = "audio" | "video";

interface Props {
  me: PartnerId;
  myName: string;
  partnerName: string;
  outgoingTrigger: { id: number; type: CallType } | null;
  onClearTrigger: () => void;
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

function playRingTone() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  } catch {}
}

export default function CallOverlay({ me, myName, partnerName, outgoingTrigger, onClearTrigger }: Props) {
  const [status, setStatus] = useState<"idle" | "calling" | "incoming" | "connected">("idle");
  const [callType, setCallType] = useState<CallType>("audio");
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [callErr, setCallErr] = useState("");

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const channelRef = useRef<any>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const statusRef = useRef(status);
  statusRef.current = status;

  const cleanupMedia = () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setMuted(false);
    setCamOff(false);
    setSeconds(0);
    setCallErr("");
  };

  const sendSignal = (event: string, payload: any = {}) => {
    channelRef.current?.send({
      type: "broadcast",
      event,
      payload: { ...payload, from: me },
    });
  };

  const setupPeerConnection = (stream: MediaStream, type: CallType) => {
    const pc = new RTCPeerConnection(ICE_CONFIG);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal("ice", { candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      const [remoteStream] = e.streams;
      if (!remoteStream) return;
      if (type === "video" && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
        remoteVideoRef.current.play().catch(() => {});
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        remoteAudioRef.current.play().catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setStatus("connected");
      } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        cleanupMedia();
        setStatus("idle");
      }
    };

    return pc;
  };

  // Subscribe to Supabase Realtime Broadcast signaling channel
  useEffect(() => {
    if (!supabase) return;
    const ch = supabase.channel("couple_call_signaling", {
      config: { broadcast: { self: false } },
    });

    ch.on("broadcast", { event: "call-invite" }, ({ payload }: any) => {
      if (payload?.from === me) return;
      if (statusRef.current !== "idle") return;
      setCallType(payload.callType || "audio");
      setStatus("incoming");
      playRingTone();
      try { navigator.vibrate?.([250, 150, 250]); } catch {}
    })
      .on("broadcast", { event: "call-accept" }, async ({ payload }: any) => {
        if (payload?.from === me) return;
        if (!pcRef.current) return;
        try {
          const offer = await pcRef.current.createOffer();
          await pcRef.current.setLocalDescription(offer);
          sendSignal("offer", { sdp: offer });
        } catch {
          setCallErr("Gagal menyambungkan panggilan.");
        }
      })
      .on("broadcast", { event: "offer" }, async ({ payload }: any) => {
        if (payload?.from === me || !pcRef.current) return;
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          for (const c of pendingCandidatesRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
          }
          pendingCandidatesRef.current = [];
          const answer = await pcRef.current.createAnswer();
          await pcRef.current.setLocalDescription(answer);
          sendSignal("answer", { sdp: answer });
          setStatus("connected");
        } catch {
          setCallErr("Gagal menerima sinyal suara.");
        }
      })
      .on("broadcast", { event: "answer" }, async ({ payload }: any) => {
        if (payload?.from === me || !pcRef.current) return;
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          for (const c of pendingCandidatesRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
          }
          pendingCandidatesRef.current = [];
          setStatus("connected");
        } catch {}
      })
      .on("broadcast", { event: "ice" }, async ({ payload }: any) => {
        if (payload?.from === me || !payload?.candidate) return;
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {}
        } else {
          pendingCandidatesRef.current.push(payload.candidate);
        }
      })
      .on("broadcast", { event: "call-end" }, ({ payload }: any) => {
        if (payload?.from === me) return;
        cleanupMedia();
        setStatus("idle");
      })
      .subscribe();

    channelRef.current = ch;
    return () => {
      cleanupMedia();
      supabase?.removeChannel(ch);
    };
  }, [me]);

  // Trigger outgoing call from Chat header buttons
  useEffect(() => {
    if (!outgoingTrigger) return;
    const startOutgoing = async () => {
      const type = outgoingTrigger.type;
      onClearTrigger();
      if (!supabase) {
        setCallErr("Sambungkan Supabase dulu untuk menggunakan fitur telepon.");
        return;
      }
      setCallType(type);
      setStatus("calling");
      setCallErr("");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: type === "video" ? { facingMode: "user" } : false,
        });
        localStreamRef.current = stream;
        if (type === "video" && localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setupPeerConnection(stream, type);
        sendSignal("call-invite", { callType: type, callerName: myName });
      } catch {
        setCallErr("Izin mikrofon/kamera ditolak browser.");
        setTimeout(() => {
          cleanupMedia();
          setStatus("idle");
        }, 2500);
      }
    };
    startOutgoing();
  }, [outgoingTrigger]);

  // Ringtone interval while calling/incoming
  useEffect(() => {
    if (status !== "incoming" && status !== "calling") return;
    const id = setInterval(() => {
      playRingTone();
      if (status === "incoming") {
        try { navigator.vibrate?.([220, 140, 220]); } catch {}
      }
    }, 2400);
    return () => clearInterval(id);
  }, [status]);

  // Call duration timer
  useEffect(() => {
    if (status !== "connected") return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  // Bind local video ref when connected
  useEffect(() => {
    if (callType === "video" && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [status, callType]);

  const acceptCall = async () => {
    setCallErr("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video" ? { facingMode: "user" } : false,
      });
      localStreamRef.current = stream;
      if (callType === "video" && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setupPeerConnection(stream, callType);
      sendSignal("call-accept", {});
      setStatus("connected");
    } catch {
      setCallErr("Aktifkan izin mikrofon/kamera untuk mengangkat.");
    }
  };

  const endCall = () => {
    sendSignal("call-end", {});
    cleanupMedia();
    setStatus("idle");
  };

  const toggleMute = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCamOff(!track.enabled);
  };

  const fmtTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  if (status === "idle") return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-zinc-950/95 p-6 text-white backdrop-blur-md">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top Info */}
      <div className="mt-6 text-center">
        <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-orange-400">
          {callType === "video" ? "Video Call" : "Voice Call"}
        </span>
        <h2 className="mt-3 font-serif text-3xl italic">{partnerName}</h2>
        <p className="mt-1 text-xs text-zinc-400">
          {status === "calling" && "Memanggil..."}
          {status === "incoming" && `${partnerName} memanggil kamu...`}
          {status === "connected" && fmtTime(seconds)}
        </p>
        {callErr && <p className="mt-2 text-xs text-orange-400">{callErr}</p>}
      </div>

      {/* Video Stage or Voice Avatar */}
      {callType === "video" ? (
        <div className="relative my-4 h-[52vh] w-full max-w-sm overflow-hidden rounded-3xl bg-zinc-900">
          <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute bottom-3 right-3 h-32 w-24 -scale-x-100 rounded-2xl border-2 border-white/30 bg-black object-cover shadow-lg"
          />
        </div>
      ) : (
        <div className="flex h-32 w-32 items-center justify-center rounded-full border-4 border-orange-500/40 bg-orange-600 text-3xl font-bold shadow-lg">
          {(partnerName.slice(0, 2) || "RB").toUpperCase()}
        </div>
      )}

      {/* Controls */}
      <div className="mb-6 flex items-center gap-5">
        {status === "incoming" ? (
          <>
            <button
              type="button"
              onClick={endCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition active:scale-90 hover:bg-red-700"
              aria-label="Tolak panggilan"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={acceptCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition active:scale-90 hover:bg-emerald-700"
              aria-label="Angkat panggilan"
            >
              <Phone className="h-6 w-6" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMute}
              className={`flex h-14 w-14 items-center justify-center rounded-full transition active:scale-90 ${
                muted ? "bg-white text-zinc-900" : "bg-white/15 text-white hover:bg-white/25"
              }`}
              aria-label="Mute mikrofon"
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            {callType === "video" && (
              <button
                type="button"
                onClick={toggleCam}
                className={`flex h-14 w-14 items-center justify-center rounded-full transition active:scale-90 ${
                  camOff ? "bg-white text-zinc-900" : "bg-white/15 text-white hover:bg-white/25"
                }`}
                aria-label="Matikan kamera"
              >
                {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={endCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition active:scale-90 hover:bg-red-700"
              aria-label="Tutup panggilan"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}