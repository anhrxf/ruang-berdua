"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  Home,
  Compass,
  Camera,
  Gamepad2,
  Target,
  Heart,
  Sparkles,
  Lock,
  Unlock,
  Plus,
  Check,
  Shuffle,
  MapPin,
  Trash2,
  X,
  SlidersHorizontal,
  Delete,
  Disc3,
  ExternalLink,
  Star,
  ChevronDown,
  ChevronUp,
  LogOut,
  MessageCircle,
  Bell,
  BellOff,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
} from "lucide-react";
import { AppState, ChatMessage, PartnerId } from "@/lib/types";
import { INITIAL_STATE, QUESTION_BANK } from "@/lib/defaultData";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import ScratchCard from "@/components/ScratchCard";
import DrawPad from "@/components/DrawPad";
import ChatView from "@/components/ChatView";
import CallOverlay, { CallType } from "@/components/CallOverlay";

type TabId = "home" | "chat" | "explore" | "memories" | "play" | "goals";

const STORAGE_KEY = "ruang_berdua_state_v2";
const SESSION_KEY = "ruang_berdua_session_v1";
const ROOM_CODE = "ruang-utama";

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + "T00:00:00");
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatRp(n: number): string {
  return "Rp" + Math.round(n).toLocaleString("id-ID");
}

function initials(name: string): string {
  return (name.trim().slice(0, 2) || "RB").toUpperCase();
}


let sharedAudioCtx: AudioContext | null = null;

function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") sharedAudioCtx.resume();
  } catch {}
}

function playChime() {
  try {
    unlockAudio();
    if (!sharedAudioCtx) return;
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.1);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  } catch {}
}


function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function sendRemotePush(targetRole: PartnerId, title: string, body: string, tag = "chat") {
  fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetRole, title, body, tag }),
  }).catch(() => {});
}

export default function RuangBerduaApp() {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [me, setMe] = useState<PartnerId>("p1");
  const [syncStatus, setSyncStatus] = useState<"local" | "connecting" | "connected" | "error">(
    isSupabaseConfigured ? "connecting" : "local"
  );
  const [syncErrorMsg, setSyncErrorMsg] = useState("");
  const [pushDiag, setPushDiag] = useState("");
  const [tab, setTab] = useState<TabId>("home");
  const [toast, setToast] = useState("");
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [incomingBanner, setIncomingBanner] = useState<{ sender: string; text: string } | null>(null);
  const [outgoingCall, setOutgoingCall] = useState<{ id: number; type: CallType } | null>(null);
  const lastMsgIdRef = useRef<string | null>(null);
  const initializedMsgRef = useRef(false);
  const instantChannelRef = useRef<any>(null);
  const lastCloudUpdatedRef = useRef<string>("");
  const saveTimerRef = useRef<any>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Settings form (khusus role yang sedang login)
  const [editMyName, setEditMyName] = useState("");
  const [editMyEmail, setEditMyEmail] = useState("");
  const [editOldPin, setEditOldPin] = useState("");
  const [editNewPin, setEditNewPin] = useState("");
  const [settingsErr, setSettingsErr] = useState("");

  // Sub-tabs & toggles
  const [exploreMode, setExploreMode] = useState<"food" | "movie" | "map">("food");
  const [memMode, setMemMode] = useState<"polaroid" | "mixtape" | "capsule">("polaroid");
  const [playMode, setPlayMode] = useState<"voucher" | "draw" | "quiz">("voucher");
  const [placeFilter, setPlaceFilter] = useState<"all" | "visited" | "wishlist">("all");
  const [showArchiveQ, setShowArchiveQ] = useState(false);
  const [showAddCd, setShowAddCd] = useState(false);
  const [showAddGoal, setShowAddGoal] = useState(false);

  // Inputs
  const [customStatus, setCustomStatus] = useState("");
  const [dqInput, setDqInput] = useState("");
  const [cdTitle, setCdTitle] = useState("");
  const [cdDate, setCdDate] = useState("");
  const [newFood, setNewFood] = useState("");
  const [newMovie, setNewMovie] = useState("");
  const [newMovieGenre, setNewMovieGenre] = useState("Drama");
  const [pickedMovie, setPickedMovie] = useState<string | null>(null);
  const [movieReviewMap, setMovieReviewMap] = useState<Record<string, string>>({});
  const [placeName, setPlaceName] = useState("");
  const [placeCity, setPlaceCity] = useState("");
  const [placeStatus, setPlaceStatus] = useState<"visited" | "wishlist">("wishlist");
  const [placeNote, setPlaceNote] = useState("");
  const [polTitle, setPolTitle] = useState("");
  const [polCaption, setPolCaption] = useState("");
  const [polImg, setPolImg] = useState("");
  const [mxTitle, setMxTitle] = useState("");
  const [mxArtist, setMxArtist] = useState("");
  const [mxUrl, setMxUrl] = useState("");
  const [mxNote, setMxNote] = useState("");
  const [capTitle, setCapTitle] = useState("");
  const [capDate, setCapDate] = useState("2027-01-01");
  const [capMsg, setCapMsg] = useState("");
  const [vTitle, setVTitle] = useState("");
  const [vDetail, setVDetail] = useState("");
  const [qzQ, setQzQ] = useState("");
  const [qzA, setQzA] = useState("");
  const [qzGuessMap, setQzGuessMap] = useState<Record<string, string>>({});
  const [saveAmountMap, setSaveAmountMap] = useState<Record<string, string>>({});
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [newBucket, setNewBucket] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const normalizeState = (raw: any): AppState => ({
    ...INITIAL_STATE,
    ...raw,
    p1Email: raw?.p1Email || INITIAL_STATE.p1Email,
    p2Email: raw?.p2Email || INITIAL_STATE.p2Email,
    p1Pin: raw?.p1Pin || INITIAL_STATE.p1Pin,
    p2Pin: raw?.p2Pin || INITIAL_STATE.p2Pin,
    messages: Array.isArray(raw?.messages) ? raw.messages : [],
    stickers: Array.isArray(raw?.stickers) ? raw.stickers : [],
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setState(normalizeState(JSON.parse(saved)));
      const savedRole = localStorage.getItem(SESSION_KEY) as PartnerId | null;
      if (savedRole === "p1" || savedRole === "p2") {
        setMe(savedRole);
        setUnlocked(true);
      }
    } catch {}
    setHydrated(true);

    if (isSupabaseConfigured && supabase) {
      const persistLocalAsync = (data: AppState) => {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          } catch {}
        }, 120);
      };

      const applyCloudPayload = (cloudRaw: any, updatedAt?: string) => {
        if (!cloudRaw || Object.keys(cloudRaw).length === 0) return;
        if (updatedAt && updatedAt === lastCloudUpdatedRef.current) return;
        if (updatedAt) lastCloudUpdatedRef.current = updatedAt;
        setState((prev) => {
          const merged = normalizeState({ ...prev, ...cloudRaw });
          persistLocalAsync(merged);
          return merged;
        });
      };

      const fetchLatest = async () => {
        try {
          const { data, error } = await supabase!
            .from("couple_rooms")
            .select("payload, updated_at")
            .eq("room_code", ROOM_CODE)
            .maybeSingle();
          if (error) {
            setSyncStatus("error");
            setSyncErrorMsg(error.message);
            return;
          }
          setSyncStatus("connected");
          setSyncErrorMsg("");
          if (data?.payload && Object.keys(data.payload).length > 0) {
            applyCloudPayload(data.payload, data.updated_at);
          }
        } catch (err: any) {
          setSyncStatus("error");
          setSyncErrorMsg(err?.message || "Gagal konek ke Supabase");
        }
      };

      fetchLatest();

      const channel = supabase
        .channel("couple_room_sync", { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "instant_state" }, ({ payload }: any) => {
          setSyncStatus("connected");
          if (payload?.state) applyCloudPayload(payload.state, payload.updatedAt);
        })
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "couple_rooms", filter: `room_code=eq.${ROOM_CODE}` },
          (payload: any) => {
            setSyncStatus("connected");
            if (payload.new?.payload) applyCloudPayload(payload.new.payload, payload.new.updated_at);
          }
        )
        .subscribe();
      instantChannelRef.current = channel;

      // Buka tab Chat langsung jika masuk dari notifikasi chat (/?tab=chat)
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("tab") === "chat") setTab("chat");
      } catch {}

      const forceRefresh = () => {
        lastCloudUpdatedRef.current = "";
        fetchLatest();
        fetchChatMessages();
      };

      const onVisible = () => {
        if (document.visibilityState === "visible") forceRefresh();
      };
      const onSwMessage = (ev: MessageEvent) => {
        if (ev.data?.type === "NOTIF_CLICK") {
          if (ev.data.tag === "chat") setTab("chat");
          forceRefresh();
        }
      };

      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("focus", forceRefresh);
      navigator.serviceWorker?.addEventListener("message", onSwMessage);

      return () => {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("focus", forceRefresh);
        navigator.serviceWorker?.removeEventListener("message", onSwMessage);
        supabase?.removeChannel(channel);
      };
    }
  }, []);

  const updateState = (updater: (prev: AppState) => AppState, onCloudSaved?: () => void) => {
    setState((prev) => {
      const next = updater(prev);
      const nowIso = new Date().toISOString();
      lastCloudUpdatedRef.current = nowIso;

      // Jalankan simpan localStorage & sync di background agar klik tombol 100% instan tanpa lag!
      setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {}

        if (isSupabaseConfigured && supabase) {
          // Broadcast langsung hanya jika ukuran payload ringan (<250KB); kalau besar (banyak foto) biar lewat DB realtime
          try {
            const approxSize = JSON.stringify(next).length;
            if (approxSize < 250000) {
              instantChannelRef.current?.send({
                type: "broadcast",
                event: "instant_state",
                payload: { state: next, updatedAt: nowIso },
              });
            }
          } catch {}

          supabase
            .from("couple_rooms")
            .upsert({
              room_code: ROOM_CODE,
              pin_code: next.p1Pin || "1111",
              payload: { ...next, messages: [] },
              updated_at: nowIso,
            })
            .then(({ error }) => {
              if (error) {
                setSyncStatus("error");
                setSyncErrorMsg(error.message);
              } else {
                setSyncStatus("connected");
                setSyncErrorMsg("");
                onCloudSaved?.();
              }
            });
        }
      }, 0);

      return next;
    });
  };

  const handleEmailLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const email = emailInput.trim().toLowerCase();
    const pass = passInput.trim();
    const p1Email = (state.p1Email || INITIAL_STATE.p1Email).trim().toLowerCase();
    const p2Email = (state.p2Email || INITIAL_STATE.p2Email).trim().toLowerCase();
    const p1Pass = state.p1Pin || INITIAL_STATE.p1Pin;
    const p2Pass = state.p2Pin || INITIAL_STATE.p2Pin;

    if (email === p1Email && pass === p1Pass) {
      setMe("p1");
      setUnlocked(true);
      try { localStorage.setItem(SESSION_KEY, "p1"); } catch {}
      setPassInput("");
      return;
    }
    if (email === p2Email && pass === p2Pass) {
      setMe("p2");
      setUnlocked(true);
      try { localStorage.setItem(SESSION_KEY, "p2"); } catch {}
      setPassInput("");
      return;
    }
    setLoginError("Email atau password belum cocok. Coba cek lagi.");
  };


  // Triple-Layer Live Chat Sync: Instant Broadcast + DB Realtime + Zero-Lag Incremental Poll!
  const chatChannelRef = useRef<any>(null);
  const lastChatCreatedAtRef = useRef<string>("");

  const mapChatRow = (row: any): ChatMessage => ({
    id: row.id,
    sender: row.sender as PartnerId,
    text: row.text || "",
    imageDataUrl: row.image_data_url || undefined,
    mediaType: row.media_type || undefined,
    mediaUrl: row.media_url || undefined,
    isSticker: Boolean(row.is_sticker),
    replyTo: row.reply_to || undefined,
    timeLabel: row.time_label || "",
  });

  const fetchChatMessages = async (onlyNew = false) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      let query = supabase
        .from("chat_messages")
        .select("id, sender, text, image_data_url, media_type, media_url, is_sticker, reply_to, time_label, created_at")
        .eq("room_code", ROOM_CODE)
        .order("created_at", { ascending: true });

      if (onlyNew && lastChatCreatedAtRef.current) {
        query = query.gt("created_at", lastChatCreatedAtRef.current);
      } else {
        query = query.limit(200);
      }

      const { data, error } = await query;
      if (error) {
        console.error("chat_messages fetch error:", error.message);
        return;
      }
      if (!data || data.length === 0) return;

      lastChatCreatedAtRef.current = data[data.length - 1].created_at;
      const mapped = data.map(mapChatRow);

      if (onlyNew) {
        setChatMessages((prev) => {
          const existing = new Set(prev.map((m) => m.id));
          const added = mapped.filter((m) => !existing.has(m.id));
          return added.length > 0 ? [...prev, ...added] : prev;
        });
      } else {
        setChatMessages(mapped);
      }
    } catch {}
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    fetchChatMessages(false);

    const chatChannel = supabase
      .channel("couple_chat_live_v2", { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "new_msg" }, ({ payload }: any) => {
        if (!payload?.msg?.id) return;
        const incoming: ChatMessage = payload.msg;
        setChatMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
      })
      .on("broadcast", { event: "del_msg" }, ({ payload }: any) => {
        if (payload?.id) setChatMessages((prev) => prev.filter((m) => m.id !== payload.id));
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload: any) => {
          const row = payload.new;
          if (!row?.id || row.room_code !== ROOM_CODE) return;
          if (row.created_at) lastChatCreatedAtRef.current = row.created_at;
          const incoming = mapChatRow(row);
          setChatMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_messages" },
        (payload: any) => {
          const oldId = payload.old?.id;
          if (oldId) setChatMessages((prev) => prev.filter((m) => m.id !== oldId));
        }
      )
      .subscribe();

    chatChannelRef.current = chatChannel;

    return () => {
      supabase?.removeChannel(chatChannel);
    };
  }, []);

  // Saat buka tab Chat, langsung tarik pesan terbaru + cek pesan baru tiap 2 detik (0 byte kalau kosong, nol lag!)
  useEffect(() => {
    if (tab !== "chat" || !isSupabaseConfigured || !supabase) return;
    fetchChatMessages(false);
    const id = setInterval(() => {
      if (document.visibilityState === "visible") fetchChatMessages(true);
    }, 2000);
    return () => clearInterval(id);
  }, [tab]);

  const handleSendChat = async (
    msg: ChatMessage,
    sendPush = true,
    rawBlob?: { blob: Blob; ext: string; mediaType: "video" | "audio" }
  ) => {
    // 1. Tampilkan langsung di layar pengirim (0ms)
    setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));

    let finalMediaUrl = msg.mediaUrl || null;

    // 2. Jika video/voice note & Supabase aktif, upload dulu ke Storage bucket "chat-media" (1 GB gratis!)
    if (rawBlob && isSupabaseConfigured && supabase) {
      const filePath = `${ROOM_CODE}/${msg.id}.${rawBlob.ext}`;
      const { error: upErr } = await supabase.storage
        .from("chat-media")
        .upload(filePath, rawBlob.blob, { contentType: rawBlob.blob.type || undefined, upsert: true });

      if (!upErr) {
        const { data: pub } = supabase.storage.from("chat-media").getPublicUrl(filePath);
        finalMediaUrl = pub.publicUrl;
      } else if (rawBlob.mediaType === "video") {
        notify("Upload video butuh bucket 'chat-media' di Supabase (jalankan SQL di Canvas).");
        return;
      }
    }

    const syncedMsg: ChatMessage = { ...msg, mediaUrl: finalMediaUrl || undefined };

    // 3. Broadcast instan ke HP pasangan (<100ms)
    if ((!syncedMsg.imageDataUrl || syncedMsg.imageDataUrl.length < 120000) && (!syncedMsg.mediaUrl || syncedMsg.mediaUrl.startsWith("http"))) {
      chatChannelRef.current?.send({
        type: "broadcast",
        event: "new_msg",
        payload: { msg: syncedMsg },
      });
    }

    const targetRole: PartnerId = me === "p1" ? "p2" : "p1";
    const preview = syncedMsg.isSticker
      ? "Mengirim stiker"
      : syncedMsg.mediaType === "video"
      ? "Mengirim video"
      : syncedMsg.mediaType === "audio"
      ? "Mengirim voice note"
      : syncedMsg.imageDataUrl && !syncedMsg.text
      ? "Mengirim foto"
      : syncedMsg.text || "Pesan baru";

    // 4. Simpan ke tabel chat_messages di Supabase
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({
          id: syncedMsg.id,
          room_code: ROOM_CODE,
          sender: syncedMsg.sender,
          text: syncedMsg.text || "",
          image_data_url: syncedMsg.imageDataUrl || null,
          media_type: syncedMsg.mediaType || null,
          media_url: finalMediaUrl,
          is_sticker: Boolean(syncedMsg.isSticker),
          reply_to: syncedMsg.replyTo || null,
          time_label: syncedMsg.timeLabel,
        })
        .select("created_at")
        .single();

      if (error) {
        console.error("Insert chat error:", error.message);
        notify(`Gagal kirim chat: ${error.message}`);
        return;
      }
      if (data?.created_at) lastChatCreatedAtRef.current = data.created_at;
      if (sendPush) {
        sendRemotePush(targetRole, `Pesan dari ${myName}`, preview, "chat");
      }
    }
  };

  const handleDeleteChat = async (id: string) => {
    setChatMessages((prev) => prev.filter((m) => m.id !== id));
    chatChannelRef.current?.send({ type: "broadcast", event: "del_msg", payload: { id } });
    if (isSupabaseConfigured && supabase) {
      await supabase.from("chat_messages").delete().eq("id", id);
    }
  };

  // Unlock browser audio on first tap so notification sound works on mobile
  useEffect(() => {
    const handleUnlock = () => unlockAudio();
    window.addEventListener("pointerdown", handleUnlock, { once: true });
    return () => window.removeEventListener("pointerdown", handleUnlock);
  }, []);

  // Check saved notification permission on load
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifEnabled(Notification.permission === "granted");
    }
  }, []);

  // Reset unread count when user opens Chat tab
  useEffect(() => {
    if (tab === "chat") {
      setUnreadCount(0);
      setIncomingBanner(null);
      if (typeof document !== "undefined") document.title = "Ruang Berdua";
    }
  }, [tab]);

  // Detect new incoming messages from partner and fire active notifications
  useEffect(() => {
    const msgs = chatMessages;
    if (!initializedMsgRef.current) {
      if (hydrated) {
        lastMsgIdRef.current = msgs.length > 0 ? msgs[msgs.length - 1].id : null;
        initializedMsgRef.current = true;
      }
      return;
    }
    if (msgs.length === 0) return;
    const latest = msgs[msgs.length - 1];
    if (latest.id !== lastMsgIdRef.current) {
      lastMsgIdRef.current = latest.id;
      if (unlocked && latest.sender !== me) {
        const senderLabel = latest.sender === "p1" ? state.profile.p1Name : state.profile.p2Name;
        const preview = latest.isSticker
          ? "Mengirim stiker"
          : latest.imageDataUrl && !latest.text
          ? "Mengirim foto"
          : latest.text || "Pesan baru";

        playChime();
        try { navigator.vibrate?.(120); } catch {}

        if (tab !== "chat") {
          setUnreadCount((c) => {
            const next = c + 1;
            if (typeof document !== "undefined") document.title = `(${next}) Ruang Berdua`;
            return next;
          });
          setIncomingBanner({ sender: senderLabel, text: preview });
          setTimeout(() => setIncomingBanner(null), 5000);
        }

        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          if (document.visibilityState !== "visible" || tab !== "chat") {
            try {
              new Notification(`Pesan dari ${senderLabel}`, { body: preview });
            } catch {}
          }
        }
      }
    }
  }, [chatMessages, hydrated, unlocked, me, tab, state.profile.p1Name, state.profile.p2Name]);

  const subscribeWebPush = async (role: PartnerId): Promise<string> => {
    try {
      if (typeof window === "undefined") return "Bukan di browser";
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return "Browser belum support Push (di iPhone wajib Add to Home Screen dulu)";
      }
      const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
      if (!vapidPublic) return "NEXT_PUBLIC_VAPID_PUBLIC_KEY belum kebaca (Redeploy Vercel)";
      if (!supabase) return "Supabase belum terkonfigurasi";

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublic),
        });
      }

      const { error } = await supabase.from("push_subscriptions").upsert({
        role,
        subscription: sub.toJSON(),
        updated_at: new Date().toISOString(),
      });
      if (error) return `Gagal simpan push ke Supabase: ${error.message}`;
      return "OK";
    } catch (err: any) {
      return `Push error: ${err?.message || String(err)}`;
    }
  };

  useEffect(() => {
    if (unlocked && notifEnabled) {
      subscribeWebPush(me);
    }
  }, [unlocked, notifEnabled, me]);

  const toggleNotifications = async () => {
    unlockAudio();
    if (typeof window === "undefined" || !("Notification" in window)) {
      notify("Browser ini belum mendukung notifikasi sistem.");
      return;
    }
    if (Notification.permission === "granted") {
      const res = await subscribeWebPush(me);
      setNotifEnabled(res === "OK");
      setPushDiag(res === "OK" ? `Push aktif untuk ${myName}` : res);
      playChime();
      try { navigator.vibrate?.(120); } catch {}
      notify(res === "OK" ? `Push aktif & tersimpan untuk ${myName}!` : res);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      const res = await subscribeWebPush(me);
      setNotifEnabled(res === "OK");
      setPushDiag(res === "OK" ? `Push aktif untuk ${myName}` : res);
      playChime();
      try { navigator.vibrate?.(120); } catch {}
      notify(res === "OK" ? `Push aktif untuk ${myName}!` : res);
    } else {
      notify("Izin notifikasi ditolak di pengaturan browser.");
    }
  };

  if (!hydrated) return null;

  // Simple Email + Password Login Screen
  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-8">
        <div className="animate-pop w-full max-w-sm rounded-[32px] border border-stone-200 bg-white p-7 shadow-sm">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
              <Heart className="h-5 w-5 fill-orange-200" />
            </div>
            <h1 className="mt-4 font-serif text-4xl italic tracking-tight text-zinc-900">Ruang Berdua</h1>
            <p className="mt-1 text-xs text-zinc-500">Masuk dengan email &amp; password akun kamu</p>
          </div>

          <form onSubmit={handleEmailLogin} className="mt-6 space-y-3.5 text-xs">
            <div>
              <label className="font-semibold text-zinc-700">Email</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-zinc-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900"
                  aria-label="Lihat password"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="rounded-2xl bg-orange-50 px-3.5 py-2.5 text-xs font-medium text-orange-700">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="mt-2 w-full rounded-full bg-zinc-900 py-3 text-sm font-semibold text-white transition active:scale-95 hover:bg-orange-600"
            >
              Masuk
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
            <span
              className={`h-2 w-2 rounded-full ${
                syncStatus === "connected"
                  ? "bg-emerald-600"
                  : syncStatus === "error"
                  ? "bg-red-600"
                  : "bg-orange-500"
              }`}
            />
            <span>
              {syncStatus === "connected"
                ? "Tersambung Cloud (2 HP)"
                : syncStatus === "connecting"
                ? "Menyambungkan Cloud..."
                : syncStatus === "error"
                ? `Cloud error: ${syncErrorMsg}`
                : "Mode Lokal (Env Supabase belum terpasang)"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const myName = me === "p1" ? state.profile.p1Name : state.profile.p2Name;
  const partnerName = me === "p1" ? state.profile.p2Name : state.profile.p1Name;
  const todayQuestion = state.dailyQuestions[0];
  const matchedFoods = state.foods.filter((f) => f.p1Vote === "yes" && f.p2Vote === "yes");
  const pendingFood = state.foods.find((f) => (me === "p1" ? !f.p1Vote : !f.p2Vote));
  const filteredPlaces = placeFilter === "all" ? state.places : state.places.filter((p) => p.status === placeFilter);

  // Reusable consistent button & input classes
  const btnPrimary = "shrink-0 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition active:scale-95 hover:bg-orange-600";
  const btnAccent = "shrink-0 rounded-full bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition active:scale-95 hover:bg-orange-700";
  const btnSecondary = "shrink-0 rounded-full border border-stone-200 bg-stone-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 transition active:scale-95 hover:bg-stone-200";
  const inputPill = "min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50 px-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-zinc-900 focus:bg-white focus:outline-none";
  const inputBox = "w-full rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-zinc-900 focus:bg-white focus:outline-none";

  return (
    <div className="min-h-screen bg-stone-100 sm:py-6">
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-stone-50 pb-28 sm:min-h-[820px] sm:rounded-[40px] sm:border sm:border-stone-200 sm:shadow-sm overflow-x-hidden">
        {/* Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/95 px-5 pt-4 pb-3 backdrop-blur-md">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl italic leading-none text-zinc-900">Ruang Berdua</h1>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  syncStatus === "connected"
                    ? "bg-emerald-600"
                    : syncStatus === "error"
                    ? "bg-red-600"
                    : "bg-orange-500"
                }`}
              />
              <span className="truncate max-w-[140px]">
                {syncStatus === "connected"
                  ? "Sync 2 HP aktif"
                  : syncStatus === "connecting"
                  ? "Menyambungkan..."
                  : syncStatus === "error"
                  ? "Sync error (cek Pengaturan)"
                  : "Mode lokal (belum sync)"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1.5 rounded-full border border-stone-200 bg-white py-1 pl-1.5 pr-3 text-xs font-semibold text-zinc-900 shadow-sm">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${me === "p1" ? "bg-zinc-900" : "bg-orange-600"}`}>
                {initials(myName)}
              </span>
              <span className="max-w-[76px] truncate">{myName}</span>
            </div>
            <button
              type="button"
              onClick={toggleNotifications}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border shadow-sm transition active:scale-95 ${
                notifEnabled
                  ? "border-orange-600 bg-orange-50 text-orange-600"
                  : "border-stone-200 bg-white text-zinc-500 hover:bg-stone-100 hover:text-zinc-900"
              }`}
              aria-label="Aktifkan notifikasi chat"
              title={notifEnabled ? "Notifikasi aktif" : "Aktifkan notifikasi chat"}
            >
              {notifEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditMyName(myName);
                setEditMyEmail(me === "p1" ? (state.p1Email || INITIAL_STATE.p1Email) : (state.p2Email || INITIAL_STATE.p2Email));
                setEditOldPin("");
                setEditNewPin("");
                setSettingsErr("");
                setSettingsOpen(true);
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-stone-100"
              aria-label="Pengaturan akun"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                try { localStorage.removeItem(SESSION_KEY); } catch {}
                setUnlocked(false);
                setPassInput("");
                setLoginError("");
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-zinc-900 shadow-sm transition active:scale-95 hover:bg-orange-50 hover:text-orange-600"
              aria-label="Keluar / Ganti akun"
              title="Keluar / Ganti Akun"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Incoming Chat Notification Banner */}
        {incomingBanner && (
          <button
            type="button"
            onClick={() => {
              setTab("chat");
              setIncomingBanner(null);
            }}
            className="animate-pop mx-5 mt-3 flex items-center justify-between gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-left text-xs text-white shadow-lg"
          >
            <div className="min-w-0">
              <div className="font-bold text-orange-400">Pesan baru dari {incomingBanner.sender}</div>
              <div className="mt-0.5 truncate text-zinc-200">{incomingBanner.text}</div>
            </div>
            <span className="shrink-0 rounded-full bg-orange-600 px-3 py-1 text-[11px] font-semibold text-white">
              Buka
            </span>
          </button>
        )}

        {/* Main Content */}
        <main className="flex-1 space-y-5 px-5 pt-4">
          {/* ==================== TAB 1: HOME ==================== */}
          {tab === "home" && (
            <div className="animate-pop space-y-5">
              {/* Dual Status Card */}
              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900">Status Sekarang</span>
                  <button
                    type="button"
                    onClick={() => {
                      updateState((s) => ({
                        ...s,
                        profile: {
                          ...s.profile,
                          lastNudge: {
                            from: me,
                            text: `${myName} baru aja nyolek kamu`,
                            at: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
                          },
                        },
                      }));
                      notify(`Berhasil nyolek ${partnerName}!`);
                      sendRemotePush(me === "p1" ? "p2" : "p1", "Colek!", `${myName} baru aja nyolek kamu!`, "nudge");
                    }}
                    className={`inline-flex items-center gap-1.5 ${btnAccent}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Colek {partnerName}
                  </button>
                </div>

                {state.profile.lastNudge && (
                  <div className="mt-3.5 flex items-center justify-between rounded-2xl bg-orange-50 px-3.5 py-2.5 text-xs text-zinc-900">
                    <span className="font-medium">
                      {state.profile.lastNudge.from === me
                        ? `Kamu baru aja nyolek ${partnerName}`
                        : `${state.profile.lastNudge.from === "p1" ? state.profile.p1Name : state.profile.p2Name} baru aja nyolek kamu!`}
                    </span>
                    <span className="shrink-0 font-semibold text-orange-600">{state.profile.lastNudge.at}</span>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-bold text-white">
                        {initials(state.profile.p1Name)}
                      </div>
                      <span className="truncate text-xs font-semibold text-zinc-900">{state.profile.p1Name}</span>
                    </div>
                    <div className="mt-2.5 text-sm font-bold leading-snug text-zinc-900">{state.profile.p1Status}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{state.profile.p1UpdatedAt}</div>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-600 text-[10px] font-bold text-white">
                        {initials(state.profile.p2Name)}
                      </div>
                      <span className="truncate text-xs font-semibold text-zinc-900">{state.profile.p2Name}</span>
                    </div>
                    <div className="mt-2.5 text-sm font-bold leading-snug text-zinc-900">{state.profile.p2Status}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{state.profile.p2UpdatedAt}</div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {["Fokus kerja", "Di jalan", "Pengen jajan", "Lagi kangen", "Gabut nih"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
                        updateState((s) => ({
                          ...s,
                          profile: me === "p1"
                            ? { ...s.profile, p1Status: st, p1UpdatedAt: now }
                            : { ...s.profile, p2Status: st, p2UpdatedAt: now },
                        }));
                        notify("Status diperbarui.");
                      }}
                      className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-zinc-900 transition active:scale-95 hover:border-zinc-900"
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <form
                  className="mt-3 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customStatus.trim()) return;
                    const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
                    updateState((s) => ({
                      ...s,
                      profile: me === "p1"
                        ? { ...s.profile, p1Status: customStatus.trim(), p1UpdatedAt: now }
                        : { ...s.profile, p2Status: customStatus.trim(), p2UpdatedAt: now },
                    }));
                    setCustomStatus("");
                    notify("Status diperbarui.");
                  }}
                >
                  <input
                    value={customStatus}
                    onChange={(e) => setCustomStatus(e.target.value)}
                    placeholder="Tulis status sendiri..."
                    className={inputPill}
                  />
                  <button type="submit" className={btnPrimary}>Simpan</button>
                </form>
              </section>

              {/* 1 Pertanyaan Harian */}
              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-orange-50 px-3 py-1 text-[11px] font-semibold text-orange-600">
                    Pertanyaan Hari Ini
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const others = QUESTION_BANK.filter((q) => q !== todayQuestion?.question);
                      const nextQ = others[Math.floor(Math.random() * others.length)] || QUESTION_BANK[0];
                      updateState((s) => ({
                        ...s,
                        dailyQuestions: [
                          { id: "dq-" + Date.now(), date: new Date().toISOString().slice(0, 10), question: nextQ },
                          ...s.dailyQuestions,
                        ],
                      }));
                    }}
                    className={`inline-flex items-center gap-1 ${btnSecondary}`}
                  >
                    <Shuffle className="h-3.5 w-3.5" /> Acak
                  </button>
                </div>

                <p className="mt-3 font-serif text-2xl leading-snug text-zinc-900">{todayQuestion?.question}</p>

                <form
                  className="mt-4 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!dqInput.trim() || !todayQuestion) return;
                    updateState((s) => ({
                      ...s,
                      dailyQuestions: s.dailyQuestions.map((q, idx) =>
                        idx === 0
                          ? me === "p1" ? { ...q, p1Answer: dqInput.trim() } : { ...q, p2Answer: dqInput.trim() }
                          : q
                      ),
                    }));
                    setDqInput("");
                    notify("Jawaban tersimpan.");
                  }}
                >
                  <input
                    value={dqInput}
                    onChange={(e) => setDqInput(e.target.value)}
                    placeholder={`Jawaban ${myName}...`}
                    className={inputPill}
                  />
                  <button type="submit" className={btnPrimary}>Kirim</button>
                </form>

                <div className="mt-4 space-y-2 text-xs">
                  {[
                    { who: "p1", name: state.profile.p1Name, ans: todayQuestion?.p1Answer, otherAns: todayQuestion?.p2Answer },
                    { who: "p2", name: state.profile.p2Name, ans: todayQuestion?.p2Answer, otherAns: todayQuestion?.p1Answer },
                  ].map((row) => (
                    <div key={row.who} className="rounded-2xl bg-stone-50 px-3.5 py-2.5">
                      <span className="font-bold text-zinc-900">{row.name}: </span>
                      {row.ans ? (
                        me === row.who || row.otherAns ? (
                          <span className="text-zinc-900">{row.ans}</span>
                        ) : (
                          <span className="italic text-zinc-500">Terkunci — jawab dulu biar kebuka!</span>
                        )
                      ) : (
                        <span className="text-zinc-500">Belum menjawab</span>
                      )}
                    </div>
                  ))}
                </div>

                {state.dailyQuestions.length > 1 && (
                  <div className="mt-3 border-t border-stone-200 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowArchiveQ((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
                    >
                      {showArchiveQ ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      {showArchiveQ ? "Tutup Arsip" : `Lihat Arsip (${state.dailyQuestions.length - 1})`}
                    </button>
                    {showArchiveQ && (
                      <div className="mt-2.5 space-y-2">
                        {state.dailyQuestions.slice(1).map((q) => (
                          <div key={q.id} className="rounded-2xl bg-stone-50 p-3 text-xs">
                            <div className="font-semibold text-zinc-900">{q.question}</div>
                            <div className="mt-1 text-zinc-500">
                              {state.profile.p1Name}: {q.p1Answer || "-"} &middot; {state.profile.p2Name}: {q.p2Answer || "-"}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Countdown Momen */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-bold text-zinc-900">Countdown Momen</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddCd((v) => !v)}
                    className={`inline-flex items-center gap-1 ${btnSecondary}`}
                  >
                    <Plus className="h-3.5 w-3.5" /> {showAddCd ? "Tutup" : "Tambah"}
                  </button>
                </div>

                {showAddCd && (
                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!cdTitle.trim() || !cdDate) return;
                      updateState((s) => ({
                        ...s,
                        countdowns: [...s.countdowns, { id: "cd-" + Date.now(), title: cdTitle.trim(), date: cdDate }],
                      }));
                      setCdTitle(""); setCdDate(""); setShowAddCd(false);
                      notify("Countdown ditambahkan.");
                    }}
                  >
                    <input value={cdTitle} onChange={(e) => setCdTitle(e.target.value)} placeholder="Nama momen (misal: Ulang Tahun)" className={inputBox} />
                    <input type="date" value={cdDate} onChange={(e) => setCdDate(e.target.value)} className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Simpan Momen</button>
                  </form>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {state.countdowns.map((cd) => {
                    const d = daysUntil(cd.date);
                    return (
                      <div key={cd.id} className="relative rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                        <button
                          type="button"
                          onClick={() => updateState((s) => ({ ...s, countdowns: s.countdowns.filter((c) => c.id !== cd.id) }))}
                          className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                          aria-label="Hapus countdown"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <div className="font-serif text-3xl italic text-orange-600 tabular">
                          {d >= 0 ? `${d} hari` : `+${Math.abs(d)}h`}
                        </div>
                        <div className="mt-1.5 pr-4 text-xs font-bold text-zinc-900">{cd.title}</div>
                        <div className="mt-0.5 text-[11px] text-zinc-500">{cd.date}</div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB: CHAT ==================== */}
          {tab === "chat" && (
            <div className="animate-pop">
              <ChatView
                me={me}
                p1Name={state.profile.p1Name}
                p2Name={state.profile.p2Name}
                messages={chatMessages}
                stickers={state.stickers || []}
                onSend={(msg, rawBlob) => handleSendChat(msg, true, rawBlob)}
                onDelete={(id) => handleDeleteChat(id)}
                onAddSticker={(st) => {
                  updateState((s) => ({
                    ...s,
                    stickers: [st, ...(s.stickers || [])],
                  }));
                  notify("Stiker baru tersimpan!");
                }}
                onDeleteSticker={(id) =>
                  updateState((s) => ({
                    ...s,
                    stickers: (s.stickers || []).filter((x) => x.id !== id),
                  }))
                }
                onStartCall={(type) => {
                  setOutgoingCall({ id: Date.now(), type });
                  sendRemotePush(
                    me === "p1" ? "p2" : "p1",
                    type === "video" ? "Video Call Masuk" : "Telepon Masuk",
                    `${myName} memanggil kamu...`,
                    "call"
                  );
                }}
              />
            </div>
          )}

          {/* ==================== TAB 2: EXPLORE ==================== */}
          {tab === "explore" && (
            <div className="animate-pop space-y-4">
              <div className="grid grid-cols-3 rounded-full border border-stone-200 bg-white p-1 text-xs font-semibold shadow-sm">
                {[
                  { id: "food", label: "Makan Apa?" },
                  { id: "movie", label: "Nonton" },
                  { id: "map", label: "Peta" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setExploreMode(m.id as any)}
                    className={`rounded-full py-2 transition ${exploreMode === m.id ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900"}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {exploreMode === "food" && (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm">
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold text-zinc-900">
                      Giliran {myName}
                    </span>

                    {pendingFood ? (
                      <>
                        <div className="mt-5 rounded-3xl border border-stone-200 bg-stone-50 px-5 py-10">
                          <div className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                            {pendingFood.category}
                          </div>
                          <h3 className="mt-2 font-serif text-3xl text-zinc-900">{pendingFood.name}</h3>
                        </div>

                        <div className="mt-5 flex items-center justify-center gap-6">
                          <button
                            type="button"
                            onClick={() =>
                              updateState((s) => ({
                                ...s,
                                foods: s.foods.map((f) =>
                                  f.id === pendingFood.id ? (me === "p1" ? { ...f, p1Vote: "no" } : { ...f, p2Vote: "no" }) : f
                                ),
                              }))
                            }
                            className="flex h-14 w-14 items-center justify-center rounded-full border border-stone-200 bg-stone-100 text-zinc-900 shadow-sm transition active:scale-90 hover:bg-stone-200"
                            aria-label="Skip"
                          >
                            <X className="h-6 w-6" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateState((s) => ({
                                ...s,
                                foods: s.foods.map((f) =>
                                  f.id === pendingFood.id ? (me === "p1" ? { ...f, p1Vote: "yes" } : { ...f, p2Vote: "yes" }) : f
                                ),
                              }))
                            }
                            className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-600 text-white shadow-md transition active:scale-90 hover:bg-orange-700"
                            aria-label="Mau ini"
                          >
                            <Heart className="h-7 w-7 fill-white" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="mt-5 space-y-3 py-5">
                        <p className="text-sm text-zinc-500">
                          Semua menu sudah kamu pilih. Keluar dan masuk pakai akun <strong>{partnerName}</strong> buat lihat yang cocok!
                        </p>
                        <button
                          type="button"
                          onClick={() => updateState((s) => ({ ...s, foods: s.foods.map((f) => ({ ...f, p1Vote: undefined, p2Vote: undefined })) }))}
                          className={btnPrimary}
                        >
                          Reset Pilihan
                        </button>
                      </div>
                    )}
                  </div>

                  {matchedFoods.length > 0 && (
                    <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
                      <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Match Berdua!</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {matchedFoods.map((f) => (
                          <span key={f.id} className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-900 shadow-sm">
                            {f.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <form
                    className="flex items-center gap-2 rounded-3xl border border-stone-200 bg-white p-3 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newFood.trim()) return;
                      updateState((s) => ({
                        ...s,
                        foods: [...s.foods, { id: "f-" + Date.now(), name: newFood.trim(), category: "Pilihan Kita" }],
                      }));
                      setNewFood("");
                      notify("Menu ditambahkan.");
                    }}
                  >
                    <input
                      value={newFood}
                      onChange={(e) => setNewFood(e.target.value)}
                      placeholder="Tambah makanan / kafe favorit..."
                      className={inputPill}
                    />
                    <button type="submit" className={btnPrimary}>Tambah</button>
                  </form>
                </div>
              )}

              {exploreMode === "movie" && (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-zinc-900">Watchlist Berdua</h3>
                      <button
                        type="button"
                        onClick={() => {
                          const unwatched = state.movies.filter((m) => !m.watched);
                          if (unwatched.length === 0) { notify("Semua film sudah ditonton!"); return; }
                          setPickedMovie(unwatched[Math.floor(Math.random() * unwatched.length)].title);
                        }}
                        className={`inline-flex items-center gap-1.5 ${btnAccent}`}
                      >
                        <Shuffle className="h-3.5 w-3.5" /> Undi Film
                      </button>
                    </div>

                    {pickedMovie && (
                      <div className="mt-3.5 rounded-2xl bg-orange-50 px-4 py-3 text-xs font-semibold text-zinc-900">
                        Malam ini nonton: <span className="text-orange-600">{pickedMovie}</span>
                      </div>
                    )}

                    <div className="mt-4 space-y-2.5">
                      {state.movies.map((m) => (
                        <div key={m.id} className="rounded-2xl bg-stone-50 p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className={`truncate font-bold ${m.watched ? "line-through text-zinc-500" : "text-zinc-900"}`}>{m.title}</div>
                              <div className="mt-0.5 text-[11px] text-zinc-500">{m.genre}</div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateState((s) => ({
                                    ...s,
                                    movies: s.movies.map((item) => item.id === m.id ? { ...item, watched: !item.watched } : item),
                                  }))
                                }
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                                  m.watched ? "bg-emerald-50 text-emerald-700" : "border border-stone-200 bg-white text-zinc-900 hover:border-zinc-900"
                                }`}
                              >
                                {m.watched ? "Selesai" : "Tandai"}
                              </button>
                              <button
                                type="button"
                                onClick={() => updateState((s) => ({ ...s, movies: s.movies.filter((item) => item.id !== m.id) }))}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                                aria-label="Hapus film"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {m.watched && (
                            <div className="mt-2.5 border-t border-stone-200 pt-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-zinc-500">Rating {myName}:</span>
                                <div className="flex items-center gap-1">
                                  {[6, 7, 8, 9, 10].map((score) => {
                                    const currentScore = me === "p1" ? m.p1Rating : m.p2Rating;
                                    return (
                                      <button
                                        key={score}
                                        type="button"
                                        onClick={() =>
                                          updateState((s) => ({
                                            ...s,
                                            movies: s.movies.map((item) =>
                                              item.id === m.id ? (me === "p1" ? { ...item, p1Rating: score } : { ...item, p2Rating: score }) : item
                                            ),
                                          }))
                                        }
                                        className={`h-6 w-6 rounded-full text-[11px] font-bold transition ${
                                          currentScore === score ? "bg-orange-600 text-white" : "bg-white text-zinc-900 border border-stone-200"
                                        }`}
                                      >
                                        {score}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                              {(m.p1Rating || m.p2Rating) && (
                                <div className="mt-1.5 flex items-center gap-3 text-[11px] font-medium text-zinc-900">
                                  <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-orange-600 text-orange-600" /> {state.profile.p1Name}: {m.p1Rating ?? "-"}/10</span>
                                  <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-orange-600 text-orange-600" /> {state.profile.p2Name}: {m.p2Rating ?? "-"}/10</span>
                                </div>
                              )}
                              {m.note ? (
                                <p className="mt-1.5 italic text-zinc-500">&ldquo;{m.note}&rdquo;</p>
                              ) : (
                                <form
                                  className="mt-2 flex items-center gap-2"
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    const txt = (movieReviewMap[m.id] || "").trim();
                                    if (!txt) return;
                                    updateState((s) => ({
                                      ...s,
                                      movies: s.movies.map((item) => item.id === m.id ? { ...item, note: txt } : item),
                                    }));
                                  }}
                                >
                                  <input
                                    value={movieReviewMap[m.id] || ""}
                                    onChange={(e) => setMovieReviewMap((p) => ({ ...p, [m.id]: e.target.value }))}
                                    placeholder="Review 1 kalimat..."
                                    className="min-w-0 flex-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px]"
                                  />
                                  <button type="submit" className="shrink-0 rounded-full bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white">Simpan</button>
                                </form>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newMovie.trim()) return;
                      updateState((s) => ({
                        ...s,
                        movies: [{ id: "m-" + Date.now(), title: newMovie.trim(), genre: newMovieGenre, watched: false }, ...s.movies],
                      }));
                      setNewMovie("");
                      notify("Film masuk watchlist.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Tambah ke Watchlist</div>
                    <input
                      value={newMovie}
                      onChange={(e) => setNewMovie(e.target.value)}
                      placeholder="Judul film / drakor / anime..."
                      className={inputBox}
                    />
                    <div className="flex items-center gap-2">
                      <select value={newMovieGenre} onChange={(e) => setNewMovieGenre(e.target.value)} className="min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-zinc-900">
                        <option>Drama</option>
                        <option>Komedi</option>
                        <option>Romance</option>
                        <option>Thriller</option>
                        <option>Anime</option>
                      </select>
                      <button type="submit" className={btnPrimary}>Tambah Film</button>
                    </div>
                  </form>
                </div>
              )}

              {exploreMode === "map" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    {[
                      { id: "all", label: "Semua" },
                      { id: "visited", label: "Pernah Ke Sini" },
                      { id: "wishlist", label: "Wishlist" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPlaceFilter(f.id as any)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          placeFilter === f.id ? "bg-zinc-900 text-white" : "border border-stone-200 bg-white text-zinc-500 hover:text-zinc-900"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {filteredPlaces.map((pl) => (
                      <div key={pl.id} className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${pl.status === "visited" ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-600"}`}>
                              {pl.status === "visited" ? "Pernah Ke Sini" : "Wishlist"}
                            </span>
                            <h3 className="mt-1.5 text-sm font-bold text-zinc-900">{pl.name}</h3>
                            <div className="text-xs text-zinc-500">{pl.city} {pl.date ? `· ${pl.date}` : ""}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <a
                              href={pl.mapsUrl || `https://maps.google.com/?q=${encodeURIComponent(pl.name + " " + pl.city)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-900 hover:bg-stone-200"
                            >
                              <MapPin className="h-3.5 w-3.5 text-orange-600" /> Maps
                            </a>
                            <button
                              type="button"
                              onClick={() => updateState((s) => ({ ...s, places: s.places.filter((x) => x.id !== pl.id) }))}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                              aria-label="Hapus lokasi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-zinc-500">{pl.note}</p>
                        {pl.status === "wishlist" && (
                          <button
                            type="button"
                            onClick={() => {
                              updateState((s) => ({
                                ...s,
                                places: s.places.map((x) =>
                                  x.id === pl.id ? { ...x, status: "visited", date: new Date().toISOString().slice(0, 10) } : x
                                ),
                              }));
                              notify(`Yeay! "${pl.name}" pindah ke Pernah Ke Sini.`);
                            }}
                            className="mt-3 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-700 hover:text-white transition"
                          >
                            Tandai Sudah Dikunjungi
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!placeName.trim()) return;
                      updateState((s) => ({
                        ...s,
                        places: [
                          {
                            id: "pl-" + Date.now(),
                            name: placeName.trim(),
                            city: placeCity.trim() || "Indonesia",
                            status: placeStatus,
                            date: placeStatus === "visited" ? new Date().toISOString().slice(0, 10) : undefined,
                            note: placeNote.trim() || "-",
                          },
                          ...s.places,
                        ],
                      }));
                      setPlaceName(""); setPlaceCity(""); setPlaceNote("");
                      notify("Pin lokasi tersimpan.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Simpan Tempat Baru</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="Nama tempat" className={inputBox} />
                      <input value={placeCity} onChange={(e) => setPlaceCity(e.target.value)} placeholder="Kota" className={inputBox} />
                    </div>
                    <select value={placeStatus} onChange={(e) => setPlaceStatus(e.target.value as any)} className={inputBox}>
                      <option value="wishlist">Wishlist Tempat Berikutnya</option>
                      <option value="visited">Sudah Pernah Dikunjungi</option>
                    </select>
                    <input value={placeNote} onChange={(e) => setPlaceNote(e.target.value)} placeholder="Catatan singkat..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Simpan Lokasi</button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 3: MEMORIES ==================== */}
          {tab === "memories" && (
            <div className="animate-pop space-y-4">
              <div className="grid grid-cols-3 rounded-full border border-stone-200 bg-white p-1 text-xs font-semibold shadow-sm">
                {[
                  { id: "polaroid", label: "Polaroid" },
                  { id: "mixtape", label: "Mixtape" },
                  { id: "capsule", label: "Kapsul" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMemMode(m.id as any)}
                    className={`rounded-full py-2 transition ${memMode === m.id ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900"}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {memMode === "polaroid" && (
                <div className="space-y-4">
                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!polTitle.trim() || !polImg) { notify("Pilih foto dan isi judul dulu."); return; }
                      updateState((s) => ({
                        ...s,
                        polaroids: [
                          { id: "pol-" + Date.now(), title: polTitle.trim(), date: new Date().toISOString().slice(0, 10), caption: polCaption.trim(), imageDataUrl: polImg },
                          ...s.polaroids,
                        ],
                      }));
                      setPolTitle(""); setPolCaption(""); setPolImg("");
                      notify("Polaroid ditambahkan.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Tambah Foto Polaroid</div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setPolImg(String(reader.result));
                        reader.readAsDataURL(file);
                      }}
                      className="w-full text-xs text-zinc-500 file:mr-3 file:rounded-full file:border-0 file:bg-stone-100 file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-900"
                    />
                    {polImg && <img src={polImg} alt="Preview" className="h-32 w-full rounded-2xl object-cover border border-stone-200" />}
                    <input value={polTitle} onChange={(e) => setPolTitle(e.target.value)} placeholder="Judul momen..." className={inputBox} />
                    <input value={polCaption} onChange={(e) => setPolCaption(e.target.value)} placeholder="Cerita singkat di balik foto..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Simpan ke Scrapbook</button>
                  </form>

                  {state.polaroids.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-stone-200 bg-white/70 p-8 text-center text-xs text-zinc-500">
                      Belum ada foto di scrapbook. Upload 1 foto momen favorit kalian di atas.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {state.polaroids.map((p, idx) => (
                        <article
                          key={p.id}
                          className={`relative rounded-2xl border border-stone-200 bg-white p-3.5 pb-6 shadow-sm transition hover:rotate-0 ${idx % 2 === 0 ? "-rotate-1" : "rotate-1"}`}
                        >
                          <img src={p.imageDataUrl} alt={p.title} className="aspect-[4/3] w-full rounded-xl object-cover" />
                          <div className="mt-3.5 flex items-center justify-between gap-2 px-1">
                            <div>
                              <h3 className="font-serif text-xl text-zinc-900">{p.title}</h3>
                              <span className="text-[11px] text-zinc-500">{p.date}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateState((s) => ({ ...s, polaroids: s.polaroids.filter((x) => x.id !== p.id) }))}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                              aria-label="Hapus polaroid"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {p.caption && <p className="mt-1.5 px-1 text-xs leading-relaxed text-zinc-500">{p.caption}</p>}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {memMode === "mixtape" && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {state.mixtapes.map((mx) => (
                      <div key={mx.id} className="flex items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white">
                            <Disc3 className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-zinc-900">{mx.title}</div>
                            <div className="text-xs text-zinc-500">{mx.artist} &middot; {mx.addedBy === "p1" ? state.profile.p1Name : state.profile.p2Name}</div>
                            <p className="mt-1 text-xs italic text-zinc-700">&ldquo;{mx.note}&rdquo;</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {mx.url && (
                            <a href={mx.url} target="_blank" rel="noreferrer" className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-orange-600 hover:bg-orange-600 hover:text-white transition" aria-label="Putar lagu">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => updateState((s) => ({ ...s, mixtapes: s.mixtapes.filter((x) => x.id !== mx.id) }))}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                            aria-label="Hapus lagu"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!mxTitle.trim()) return;
                      updateState((s) => ({
                        ...s,
                        mixtapes: [
                          { id: "mx-" + Date.now(), title: mxTitle.trim(), artist: mxArtist.trim() || "-", url: mxUrl.trim(), note: mxNote.trim() || "-", addedBy: me, date: new Date().toISOString().slice(0, 10) },
                          ...s.mixtapes,
                        ],
                      }));
                      setMxTitle(""); setMxArtist(""); setMxUrl(""); setMxNote("");
                      notify("Lagu ditambahkan.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Taruh Lagu Hari Ini</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={mxTitle} onChange={(e) => setMxTitle(e.target.value)} placeholder="Judul lagu" className={inputBox} />
                      <input value={mxArtist} onChange={(e) => setMxArtist(e.target.value)} placeholder="Penyanyi" className={inputBox} />
                    </div>
                    <input value={mxUrl} onChange={(e) => setMxUrl(e.target.value)} placeholder="Link Spotify / YouTube (opsional)" className={inputBox} />
                    <input value={mxNote} onChange={(e) => setMxNote(e.target.value)} placeholder="Catatan 1 baris..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Tambahkan Lagu</button>
                  </form>
                </div>
              )}

              {memMode === "capsule" && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {state.capsules.map((cp) => {
                      const locked = daysUntil(cp.openDate) > 0;
                      return (
                        <div key={cp.id} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif text-xl text-zinc-900">{cp.title}</span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${locked ? "bg-orange-50 text-orange-600" : "bg-emerald-50 text-emerald-700"}`}>
                                {locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateState((s) => ({ ...s, capsules: s.capsules.filter((x) => x.id !== cp.id) }))}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                                aria-label="Hapus kapsul"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 text-[11px] text-zinc-500">Jadwal buka: {cp.openDate}</div>
                          <p className="mt-3 rounded-2xl bg-stone-50 p-3.5 text-xs leading-relaxed text-zinc-900">
                            {locked ? `Terkunci rapat — baru bisa dibaca ${daysUntil(cp.openDate)} hari lagi.` : cp.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!capTitle.trim() || !capMsg.trim()) return;
                      updateState((s) => ({
                        ...s,
                        capsules: [{ id: "cp-" + Date.now(), title: capTitle.trim(), openDate: capDate, message: capMsg.trim(), author: me }, ...s.capsules],
                      }));
                      setCapTitle(""); setCapMsg("");
                      notify("Kapsul waktu dikunci!");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Tulis Kapsul Waktu</div>
                    <input value={capTitle} onChange={(e) => setCapTitle(e.target.value)} placeholder="Judul surat..." className={inputBox} />
                    <input type="date" value={capDate} onChange={(e) => setCapDate(e.target.value)} className={inputBox} />
                    <textarea value={capMsg} onChange={(e) => setCapMsg(e.target.value)} rows={3} placeholder="Tulis pesan untuk dibuka nanti..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Kunci Surat</button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 4: PLAY ==================== */}
          {tab === "play" && (
            <div className="animate-pop space-y-4">
              <div className="grid grid-cols-3 rounded-full border border-stone-200 bg-white p-1 text-xs font-semibold shadow-sm">
                {[
                  { id: "voucher", label: "Kupon" },
                  { id: "draw", label: "Gambar" },
                  { id: "quiz", label: "Kuis" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPlayMode(m.id as any)}
                    className={`rounded-full py-2 transition ${playMode === m.id ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900"}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {playMode === "voucher" && (
                <div className="space-y-4">
                  {state.vouchers.map((v) => (
                    <ScratchCard
                      key={v.id}
                      title={v.title}
                      detail={v.detail}
                      scratched={v.scratched}
                      redeemed={v.redeemed}
                      redeemedAt={v.redeemedAt}
                      onScratchComplete={() =>
                        updateState((s) => ({
                          ...s,
                          vouchers: s.vouchers.map((item) => item.id === v.id ? { ...item, scratched: true } : item),
                        }))
                      }
                      onRedeem={() => {
                        updateState((s) => ({
                          ...s,
                          vouchers: s.vouchers.map((item) =>
                            item.id === v.id ? { ...item, redeemed: true, redeemedAt: new Date().toLocaleDateString("id-ID") } : item
                          ),
                        }));
                        notify(`Kupon "${v.title}" diklaim!`);
                      }}
                      onDelete={() =>
                        updateState((s) => ({
                          ...s,
                          vouchers: s.vouchers.filter((item) => item.id !== v.id),
                        }))
                      }
                    />
                  ))}

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!vTitle.trim()) return;
                      updateState((s) => ({
                        ...s,
                        vouchers: [{ id: "v-" + Date.now(), title: vTitle.trim(), detail: vDetail.trim() || "Berlaku kapan saja.", scratched: false, redeemed: false }, ...s.vouchers],
                      }));
                      setVTitle(""); setVDetail("");
                      notify("Kupon baru dibuat.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Buat Kupon Custom</div>
                    <input value={vTitle} onChange={(e) => setVTitle(e.target.value)} placeholder="Hadiah / misi kupon..." className={inputBox} />
                    <input value={vDetail} onChange={(e) => setVDetail(e.target.value)} placeholder="Syarat singkat..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Tambah Kupon</button>
                  </form>
                </div>
              )}

              {playMode === "draw" && (
                <div className="space-y-3">
                  <p className="px-1 text-xs text-zinc-500">Gambar bebas di kanvas lalu suruh pasangan menebak!</p>
                  <DrawPad />
                </div>
              )}

              {playMode === "quiz" && (
                <div className="space-y-4">
                  {state.quizzes.map((q) => (
                    <div key={q.id} className="rounded-3xl border border-stone-200 bg-white p-5 text-xs shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-medium text-zinc-500">Dari {q.author === "p1" ? state.profile.p1Name : state.profile.p2Name}</div>
                          <div className="mt-1 text-sm font-bold text-zinc-900">{q.question}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateState((s) => ({ ...s, quizzes: s.quizzes.filter((x) => x.id !== q.id) }))}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                          aria-label="Hapus soal"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {q.guess ? (
                        <div className={`mt-3 rounded-2xl px-3.5 py-2.5 font-semibold ${q.isCorrect ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-600"}`}>
                          Tebakan: &ldquo;{q.guess}&rdquo; — {q.isCorrect ? "Bener banget!" : `Jawaban asli: ${q.answer}`}
                        </div>
                      ) : (
                        <form
                          className="mt-3 flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const g = (qzGuessMap[q.id] || "").trim();
                            if (!g) return;
                            const ok = g.toLowerCase() === q.answer.toLowerCase();
                            updateState((s) => ({
                              ...s,
                              quizzes: s.quizzes.map((item) => item.id === q.id ? { ...item, guess: g, isCorrect: ok } : item),
                            }));
                          }}
                        >
                          <input
                            value={qzGuessMap[q.id] || ""}
                            onChange={(e) => setQzGuessMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                            placeholder="Tebak jawabannya..."
                            className={inputPill}
                          />
                          <button type="submit" className={btnPrimary}>Cek</button>
                        </form>
                      )}
                    </div>
                  ))}

                  <form
                    className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!qzQ.trim() || !qzA.trim()) return;
                      updateState((s) => ({
                        ...s,
                        quizzes: [{ id: "qz-" + Date.now(), author: me, question: qzQ.trim(), answer: qzA.trim() }, ...s.quizzes],
                      }));
                      setQzQ(""); setQzA("");
                      notify("Soal kuis ditambahkan.");
                    }}
                  >
                    <div className="text-xs font-bold text-zinc-900">Bikin Soal buat {partnerName}</div>
                    <input value={qzQ} onChange={(e) => setQzQ(e.target.value)} placeholder="Pertanyaan tentang kamu..." className={inputBox} />
                    <input value={qzA} onChange={(e) => setQzA(e.target.value)} placeholder="Jawaban benarnya..." className={inputBox} />
                    <button type="submit" className={`w-full ${btnPrimary}`}>Simpan Soal</button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 5: GOALS ==================== */}
          {tab === "goals" && (
            <div className="animate-pop space-y-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold text-zinc-900">Tabungan Bareng</h2>
                <button
                  type="button"
                  onClick={() => setShowAddGoal((v) => !v)}
                  className={`inline-flex items-center gap-1 ${btnSecondary}`}
                >
                  <Plus className="h-3.5 w-3.5" /> {showAddGoal ? "Tutup" : "Target Baru"}
                </button>
              </div>

              {showAddGoal && (
                <form
                  className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const tgt = parseInt(goalTarget, 10);
                    if (!goalTitle.trim() || !tgt || tgt <= 0) return;
                    updateState((s) => ({
                      ...s,
                      savings: [{ id: "sv-" + Date.now(), title: goalTitle.trim(), target: tgt, current: 0, logs: [] }, ...s.savings],
                    }));
                    setGoalTitle(""); setGoalTarget(""); setShowAddGoal(false);
                    notify("Target tabungan dibuat.");
                  }}
                >
                  <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Nama target (misal: Trip Bali)" className={inputBox} />
                  <input type="number" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="Nominal target (Rp)" className={inputBox} />
                  <button type="submit" className={`w-full ${btnPrimary}`}>Simpan Target</button>
                </form>
              )}

              {state.savings.map((sv) => {
                const pct = Math.min(100, Math.round((sv.current / sv.target) * 100));
                const addSave = (amt: number) => {
                  if (!amt || amt <= 0) return;
                  updateState((s) => ({
                    ...s,
                    savings: s.savings.map((item) =>
                      item.id === sv.id
                        ? { ...item, current: item.current + amt, logs: [{ by: me, amount: amt, date: new Date().toISOString().slice(0, 10) }, ...item.logs] }
                        : item
                    ),
                  }));
                  notify(`Setoran ${formatRp(amt)} tercatat!`);
                };

                return (
                  <section key={sv.id} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-zinc-900">{sv.title}</h3>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600 tabular">{pct}%</span>
                        <button
                          type="button"
                          onClick={() => updateState((s) => ({ ...s, savings: s.savings.filter((x) => x.id !== sv.id) }))}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                          aria-label="Hapus target"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-stone-100">
                      <div className="h-full rounded-full bg-orange-600 transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2.5 flex justify-between text-xs text-zinc-500 tabular">
                      <span className="font-bold text-zinc-900">{formatRp(sv.current)}</span>
                      <span>Target {formatRp(sv.target)}</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {[50000, 100000, 250000].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => addSave(v)}
                          className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition active:scale-95 hover:border-orange-600 hover:text-orange-600"
                        >
                          +{v / 1000}rb
                        </button>
                      ))}
                    </div>

                    <form
                      className="mt-3 flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        addSave(parseInt(saveAmountMap[sv.id] || "", 10));
                        setSaveAmountMap((p) => ({ ...p, [sv.id]: "" }));
                      }}
                    >
                      <input
                        type="number"
                        value={saveAmountMap[sv.id] || ""}
                        onChange={(e) => setSaveAmountMap((p) => ({ ...p, [sv.id]: e.target.value }))}
                        placeholder="Nominal lain (Rp)..."
                        className={`${inputPill} tabular`}
                      />
                      <button type="submit" className={btnPrimary}>Setor</button>
                    </form>

                    {sv.logs.length > 0 && (
                      <div className="mt-4 space-y-1.5 border-t border-stone-200 pt-3 text-[11px] text-zinc-500">
                        <div className="font-semibold text-zinc-900">Riwayat Setoran Terakhir</div>
                        {sv.logs.slice(0, 3).map((lg, i) => (
                          <div key={i} className="flex justify-between tabular">
                            <span>{lg.by === "p1" ? state.profile.p1Name : state.profile.p2Name} &middot; {lg.date}</span>
                            <span className="font-semibold text-emerald-700">+{formatRp(lg.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}

              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-zinc-900">Bucket List Berdua</h2>
                <div className="mt-3.5 space-y-2.5">
                  {state.buckets.map((bk) => (
                    <div key={bk.id} className="flex items-center justify-between gap-2 rounded-2xl bg-stone-50 px-3.5 py-3 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          updateState((s) => ({
                            ...s,
                            buckets: s.buckets.map((item) => item.id === bk.id ? { ...item, done: !item.done } : item),
                          }))
                        }
                        className="flex min-w-0 items-center gap-2.5 text-left"
                      >
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${bk.done ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 bg-white"}`}>
                          {bk.done && <Check className="h-3 w-3" />}
                        </span>
                        <span className={bk.done ? "line-through text-zinc-500" : "font-medium text-zinc-900"}>{bk.text}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateState((s) => ({ ...s, buckets: s.buckets.filter((item) => item.id !== bk.id) }))}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-orange-50 hover:text-orange-600"
                        aria-label="Hapus item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  className="mt-3.5 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newBucket.trim()) return;
                    updateState((s) => ({
                      ...s,
                      buckets: [...s.buckets, { id: "bk-" + Date.now(), text: newBucket.trim(), done: false }],
                    }));
                    setNewBucket("");
                  }}
                >
                  <input
                    value={newBucket}
                    onChange={(e) => setNewBucket(e.target.value)}
                    placeholder="Tambah rencana bareng..."
                    className={inputPill}
                  />
                  <button type="submit" className={btnPrimary}>Tambah</button>
                </form>
              </section>
            </div>
          )}
        </main>

        {/* Floating Pill Bottom Dock */}
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-[400px] -translate-x-1/2">
          <nav className="grid grid-cols-6 rounded-full border border-stone-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-md">
            {[
              { id: "home", label: "Home", Icon: Home },
              { id: "chat", label: "Chat", Icon: MessageCircle },
              { id: "explore", label: "Explore", Icon: Compass },
              { id: "memories", label: "Memori", Icon: Camera },
              { id: "play", label: "Main", Icon: Gamepad2 },
              { id: "goals", label: "Target", Icon: Target },
            ].map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id as TabId)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${
                    active ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  <span className="relative">
                    <Icon className="h-4 w-4" />
                    {id === "chat" && unreadCount > 0 && (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-1 text-[9px] font-bold text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Settings Modal (Khusus Akun yang Sedang Login) */}
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
            <div className="animate-pop w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-zinc-900">Pengaturan Akun {myName}</h2>
                  <p className="text-[11px] text-zinc-500">Ubah nama, email login &amp; password pribadi</p>
                </div>
                <button type="button" onClick={() => setSettingsOpen(false)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-zinc-900 hover:bg-stone-200">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cloud Sync Diagnostic Box */}
              <div className={`mt-3 rounded-2xl px-3.5 py-2.5 text-[11px] ${
                syncStatus === "connected" ? "bg-emerald-50 text-emerald-800" : "bg-orange-50 text-orange-800"
              }`}>
                <div className="font-bold">
                  Status Sync 2 HP:{" "}
                  {syncStatus === "connected"
                    ? "Tersambung (Supabase aktif)"
                    : syncStatus === "error"
                    ? "Gagal Tersambung"
                    : "Mode Lokal (Env Supabase belum terdeteksi)"}
                </div>
                {syncErrorMsg && <div className="mt-1 font-mono text-[10px]">{syncErrorMsg}</div>}
                {syncStatus === "local" && (
                  <div className="mt-1">Tambahkan NEXT_PUBLIC_SUPABASE_URL &amp; NEXT_PUBLIC_SUPABASE_ANON_KEY di Vercel lalu Redeploy.</div>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-black/10 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setPushDiag("Mengirim tes push...");
                      const subRes = await subscribeWebPush(me);
                      if (subRes !== "OK") {
                        setPushDiag(subRes);
                        return;
                      }
                      try {
                        const r = await fetch("/api/push", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            targetRole: me,
                            title: "Tes Notifikasi Ruang Berdua",
                            body: `Push background aktif di HP ${myName}!`,
                            tag: "test-" + Date.now(),
                          }),
                        });
                        const data = await r.json();
                        if (data.ok) {
                          setPushDiag("Berhasil! Notifikasi push terkirim ke HP ini.");
                        } else {
                          setPushDiag(`Gagal kirim push: ${data.reason || data.error || "Unknown error"}`);
                        }
                      } catch (e: any) {
                        setPushDiag(`Gagal panggil /api/push: ${e?.message || e}`);
                      }
                    }}
                    className="rounded-full bg-zinc-900 px-3 py-1 text-[10px] font-semibold text-white hover:bg-orange-600"
                  >
                    Tes Push ke HP Ini
                  </button>
                  {pushDiag && <span className="font-mono text-[10px]">{pushDiag}</span>}
                </div>
              </div>

              <form
                className="mt-4 space-y-3 text-xs"
                onSubmit={(e) => {
                  e.preventDefault();
                  setSettingsErr("");
                  const myCurrentPass = me === "p1" ? (state.p1Pin || "1111") : (state.p2Pin || "2222");
                  let nextPass = myCurrentPass;

                  if (editNewPin.trim().length > 0) {
                    if (editOldPin.trim() !== myCurrentPass) {
                      setSettingsErr("Password lama tidak cocok.");
                      return;
                    }
                    if (editNewPin.trim().length < 4) {
                      setSettingsErr("Password baru minimal 4 karakter.");
                      return;
                    }
                    nextPass = editNewPin.trim();
                  }

                  updateState((s) => ({
                    ...s,
                    p1Email: me === "p1" ? (editMyEmail.trim().toLowerCase() || s.p1Email) : s.p1Email,
                    p2Email: me === "p2" ? (editMyEmail.trim().toLowerCase() || s.p2Email) : s.p2Email,
                    p1Pin: me === "p1" ? nextPass : (s.p1Pin || "1111"),
                    p2Pin: me === "p2" ? nextPass : (s.p2Pin || "2222"),
                    profile: me === "p1"
                      ? { ...s.profile, p1Name: editMyName.trim() || s.profile.p1Name }
                      : { ...s.profile, p2Name: editMyName.trim() || s.profile.p2Name },
                  }));
                  setSettingsOpen(false);
                  notify("Pengaturan akun disimpan.");
                }}
              >
                <div>
                  <label className="font-semibold text-zinc-500">Nama Panggilan Kamu</label>
                  <input value={editMyName} onChange={(e) => setEditMyName(e.target.value)} className={`mt-1 ${inputBox} text-sm`} />
                </div>
                <div>
                  <label className="font-semibold text-zinc-500">Email Login Kamu</label>
                  <input type="email" value={editMyEmail} onChange={(e) => setEditMyEmail(e.target.value)} className={`mt-1 ${inputBox} text-sm`} />
                </div>
                <div className="border-t border-stone-200 pt-3">
                  <label className="font-semibold text-zinc-500">Password Lama (isi jika ingin ganti)</label>
                  <input
                    type="password"
                    value={editOldPin}
                    onChange={(e) => setEditOldPin(e.target.value)}
                    placeholder="Password sekarang"
                    className={`mt-1 ${inputBox} text-sm`}
                  />
                </div>
                <div>
                  <label className="font-semibold text-zinc-500">Password Baru (min. 4 karakter)</label>
                  <input
                    type="password"
                    value={editNewPin}
                    onChange={(e) => setEditNewPin(e.target.value)}
                    placeholder="Kosongkan jika tidak ganti"
                    className={`mt-1 ${inputBox} text-sm`}
                  />
                </div>
                {settingsErr && <p className="text-xs font-medium text-orange-600">{settingsErr}</p>}
                <button type="submit" className={`mt-2 w-full py-2.5 text-sm ${btnPrimary}`}>
                  Simpan Perubahan
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Voice & Video Call Overlay */}
        <CallOverlay
          me={me}
          myName={myName}
          partnerName={partnerName}
          outgoingTrigger={outgoingCall}
          onClearTrigger={() => setOutgoingCall(null)}
          onCallLog={({ callType, answered, durationSec }) => {
            const kind = callType === "video" ? "Video Call" : "Voice Call";
            const mins = String(Math.floor(durationSec / 60)).padStart(2, "0");
            const secs = String(durationSec % 60).padStart(2, "0");
            const summary = answered
              ? `[CALL] ${kind} (${mins}:${secs})`
              : `[CALL] ${kind} tidak terjawab`;
            const now = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
            handleSendChat(
              { id: "call-" + Date.now(), sender: me, text: summary, timeLabel: now },
              false
            );
          }}
        />

        {/* Toast */}
        {toast && (
          <div className="animate-pop fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
