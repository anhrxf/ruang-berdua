"use client";
import React, { useEffect, useRef, useState } from "react";
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, RefreshCw, Volume2, Volume1, Moon } from "lucide-react";
import { PartnerId } from "@/lib/types";
import { supabase } from "@/lib/supabase";

export type CallType = "audio" | "video";

interface Props {
  me: PartnerId;
  myName: string;
  partnerName: string;
  outgoingTrigger: { id: number; type: CallType } | null;
  onClearTrigger: () => void;
  onCallLog: (info: { callType: CallType; answered: boolean; durationSec: number }) => void;
}

// STUN Google + OpenRelay TURN gratis agar video/suara tetap tembus di 4G/5G seluler
const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    {
      urls: "turn:openrelay.metered.ca:80",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
    {
      urls: "turn:openrelay.metered.ca:443",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
  ],
};

function playRingTone() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [0, 0.28].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(580, now + offset);
      osc.frequency.setValueAtTime(740, now + offset + 0.12);
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.25);
    });
  } catch {}
}

export default function CallOverlay({ me, myName, partnerName, outgoingTrigger, onClearTrigger, onCallLog }: Props) {
  const [status, setStatus] = useState<"idle" | "calling" | "incoming" | "connecting" | "connected">("idle");
  const [callType, setCallType] = useState<CallType>("audio");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [loudSpeaker, setLoudSpeaker] = useState(false);
  const [earBlackout, setEarBlackout] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [callErr, setCallErr] = useState("");
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const channelRef = useRef<any>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const statusRef = useRef(status);
  statusRef.current = status;
  const callTypeRef = useRef(callType);
  callTypeRef.current = callType;
  const isCallerRef = useRef(false);
  const wasConnectedRef = useRef(false);
  const secondsRef = useRef(0);
  secondsRef.current = seconds;

  const attachStreamsToElements = () => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteStreamRef.current) {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        remoteVideoRef.current.play().catch(() => {});
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
        remoteAudioRef.current.play().catch(() => {});
      }
    }
  };

  const cleanupMedia = () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    setMuted(false);
    setCamOff(false);
    setLoudSpeaker(false);
    setEarBlackout(false);
    setFacingMode("user");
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

  const setupPeerConnection = (stream: MediaStream) => {
    const pc = new RTCPeerConnection(ICE_CONFIG);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal("ice", { candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      if (e.streams && e.streams[0]) {
        remoteStreamRef.current = e.streams[0];
      } else {
        remoteStream.addTrack(e.track);
        remoteStreamRef.current = remoteStream;
      }
      setHasRemoteStream(true);
      setTimeout(attachStreamsToElements, 60);
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        wasConnectedRef.current = true;
        setStatus("connected");
        attachStreamsToElements();
      } else if (pc.iceConnectionState === "failed") {
        setCallErr("Koneksi suara/video terputus. Coba panggil ulang.");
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
      isCallerRef.current = false;
      wasConnectedRef.current = false;
      setCallType(payload.callType || "audio");
      setStatus("incoming");
      playRingTone();
      try { navigator.vibrate?.([400, 200, 400]); } catch {}
    })
      .on("broadcast", { event: "call-ping" }, ({ payload }: any) => {
        // Jika penerima baru saja buka app dari notifikasi, langsung kirim ulang call-invite!
        if (payload?.from === me) return;
        if (statusRef.current === "calling") {
          sendSignal("call-invite", { callType: callTypeRef.current, callerName: myName });
        }
      })
      .on("broadcast", { event: "call-accept" }, async ({ payload }: any) => {
        if (payload?.from === me) return;
        if (!pcRef.current) return;
        setStatus("connecting");
        try {
          const offer = await pcRef.current.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: callTypeRef.current === "video",
          });
          await pcRef.current.setLocalDescription(offer);
          sendSignal("offer", { sdp: offer });
        } catch {
          setCallErr("Gagal membuat koneksi panggilan.");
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
        } catch {
          setCallErr("Gagal menerima sinyal panggilan.");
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
        if (isCallerRef.current && statusRef.current !== "idle") {
          onCallLog({
            callType: callTypeRef.current,
            answered: wasConnectedRef.current,
            durationSec: secondsRef.current,
          });
          isCallerRef.current = false;
        }
        cleanupMedia();
        setStatus("idle");
      })
      .subscribe((subStatus: string) => {
        if (subStatus === "SUBSCRIBED") {
          // Tanya apakah pasangan sedang menelepon saat app baru dibuka dari notifikasi
          ch.send({ type: "broadcast", event: "call-ping", payload: { from: me } });
        }
      });

    channelRef.current = ch;

    const onVis = () => {
      if (document.visibilityState === "visible" && statusRef.current === "idle") {
        ch.send({ type: "broadcast", event: "call-ping", payload: { from: me } });
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      cleanupMedia();
      supabase?.removeChannel(ch);
    };
  }, [me, myName]);

  // Atur volume Speaker (100%) vs Mode Pelan dekat kuping (28%)
  useEffect(() => {
    const vol = loudSpeaker ? 1.0 : 0.28;
    if (remoteAudioRef.current) remoteAudioRef.current.volume = vol;
    if (remoteVideoRef.current) remoteVideoRef.current.volume = vol;
  }, [loudSpeaker, status, hasRemoteStream]);

  // Re-attach streams whenever UI renders or remote stream arrives
  useEffect(() => {
    attachStreamsToElements();
  }, [status, callType, hasRemoteStream, facingMode]);

  // Caller heartbeat: kirim ulang call-invite tiap 2 detik selama masih memanggil
  // supaya HP pasangan yang baru dibuka dari notifikasi langsung dapat layar panggilan masuk!
  useEffect(() => {
    if (status !== "calling") return;
    const id = setInterval(() => {
      sendSignal("call-invite", { callType: callTypeRef.current, callerName: myName });
    }, 2000);
    return () => clearInterval(id);
  }, [status, myName]);

  // Trigger outgoing call from Chat header
  useEffect(() => {
    if (!outgoingTrigger) return;
    const startOutgoing = async () => {
      const type = outgoingTrigger.type;
      onClearTrigger();
      if (!supabase) {
        setCallErr("Sambungkan Supabase dulu untuk menggunakan telepon.");
        return;
      }
      isCallerRef.current = true;
      wasConnectedRef.current = false;
      setCallType(type);
      setFacingMode("user");
      setStatus("calling");
      setCallErr("");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: type === "video" ? { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } : false,
        });
        localStreamRef.current = stream;
        setupPeerConnection(stream);
        attachStreamsToElements();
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

  // Ringtone + vibration loop while calling/incoming
  useEffect(() => {
    if (status !== "incoming" && status !== "calling") return;
    const id = setInterval(() => {
      playRingTone();
      if (status === "incoming") {
        try { navigator.vibrate?.([400, 200, 400]); } catch {}
      }
    }, 2200);
    return () => clearInterval(id);
  }, [status]);

  // Call duration timer
  useEffect(() => {
    if (status !== "connected") return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const acceptCall = async () => {
    setCallErr("");
    setStatus("connecting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: callType === "video" ? { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });
      localStreamRef.current = stream;
      setupPeerConnection(stream);
      attachStreamsToElements();
      sendSignal("call-accept", {});
    } catch {
      setCallErr("Aktifkan izin mikrofon/kamera untuk mengangkat.");
      setStatus("incoming");
    }
  };

  const switchCamera = async () => {
    if (callType !== "video" || !localStreamRef.current) return;
    const nextMode = facingMode === "user" ? "environment" : "user";
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextMode }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldVideoTrack) {
        localStreamRef.current.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      localStreamRef.current.addTrack(newVideoTrack);

      // Ganti video track secara live di WebRTC tanpa memutus panggilan
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newVideoTrack);

      setFacingMode(nextMode);
      setCamOff(false);
      attachStreamsToElements();
    } catch {
      setCallErr("Kamera belakang/depan tidak tersedia di perangkat ini.");
    }
  };

  const endCall = () => {
    if (isCallerRef.current && statusRef.current !== "idle") {
      onCallLog({
        callType: callTypeRef.current,
        answered: wasConnectedRef.current,
        durationSec: secondsRef.current,
      });
      isCallerRef.current = false;
    }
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

      <div className="mt-4 text-center">
        <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-orange-400">
          {callType === "video" ? "Video Call" : "Voice Call"}
        </span>
        <h2 className="mt-2 font-serif text-3xl italic">{partnerName}</h2>
        <p className="mt-1 text-xs text-zinc-400">
          {status === "calling" && "Memanggil..."}
          {status === "incoming" && `${partnerName} memanggil kamu...`}
          {status === "connecting" && "Menyambungkan suara & video..."}
          {status === "connected" && fmtTime(seconds)}
        </p>
        {callErr && <p className="mt-2 text-xs text-orange-400">{callErr}</p>}
      </div>

      {callType === "video" ? (
        <div className="relative my-3 h-[56vh] w-full max-w-sm overflow-hidden rounded-3xl bg-zinc-900">
          <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
          {!hasRemoteStream && (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
              Menunggu video {partnerName}...
            </div>
          )}
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`absolute bottom-3 right-3 h-32 w-24 rounded-2xl border-2 border-white/30 bg-black object-cover shadow-lg ${
              facingMode === "user" ? "-scale-x-100" : ""
            }`}
          />
        </div>
      ) : (
        <div className="flex h-32 w-32 items-center justify-center rounded-full border-4 border-orange-500/40 bg-orange-600 text-3xl font-bold shadow-lg">
          {(partnerName.slice(0, 2) || "RB").toUpperCase()}
        </div>
      )}

      <div className="mb-5 flex items-center gap-4">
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
              className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
                muted ? "bg-white text-zinc-900" : "bg-white/15 text-white hover:bg-white/25"
              }`}
              aria-label="Mute mikrofon"
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => setLoudSpeaker((v) => !v)}
              className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
                loudSpeaker ? "bg-white text-zinc-900" : "bg-white/15 text-white hover:bg-white/25"
              }`}
              aria-label="Mode Speaker"
              title={loudSpeaker ? "Loud Speaker (Aktif)" : "Mode Pelan (Dekat Kuping)"}
            >
              {loudSpeaker ? <Volume2 className="h-5 w-5" /> : <Volume1 className="h-5 w-5" />}
            </button>

            {callType === "audio" && (
              <button
                type="button"
                onClick={() => setEarBlackout(true)}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition active:scale-90 hover:bg-white/25"
                aria-label="Gelapkan layar saat dekat kuping"
                title="Mode Kuping (Gelapkan Layar)"
              >
                <Moon className="h-5 w-5" />
              </button>
            )}

            {callType === "video" && (
              <>
                <button
                  type="button"
                  onClick={toggleCam}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 ${
                    camOff ? "bg-white text-zinc-900" : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                  aria-label="Matikan kamera"
                >
                  {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={switchCamera}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition active:scale-90 hover:bg-white/25"
                  aria-label="Putar kamera depan/belakang"
                  title="Putar Kamera"
                >
                  <RefreshCw className="h-5 w-5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={endCall}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition active:scale-90 hover:bg-red-700"
              aria-label="Tutup panggilan"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Mode Layar Gelap Anti-Kepencet Pipi (ketuk 2x untuk nyalakan layar lagi) */}
      {earBlackout && (
        <div
          onDoubleClick={() => setEarBlackout(false)}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black text-center text-zinc-600 select-none"
        >
          <p className="text-xs">Layar terkunci (mode dekat kuping)</p>
          <p className="mt-1 text-[11px] text-zinc-700">Ketuk 2 kali untuk menyalakan layar</p>
        </div>
      )}
    </div>
  );
}