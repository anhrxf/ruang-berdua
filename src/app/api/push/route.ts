import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const webpush = require("web-push");

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "",
  });
}

export async function POST(req: Request) {
  try {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
    const privateKey = process.env.VAPID_PRIVATE_KEY || "";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      "";

    if (!publicKey || !privateKey || !supabaseUrl || !supabaseKey) {
      return NextResponse.json({ ok: false, reason: "VAPID or Supabase env not configured" }, { status: 200 });
    }

    const { targetRole, title, body, tag } = await req.json();
    if (!targetRole) {
      return NextResponse.json({ ok: false, reason: "Missing targetRole" }, { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("subscription")
      .eq("role", targetRole)
      .maybeSingle();

    if (error || !data?.subscription) {
      return NextResponse.json({ ok: false, reason: "No subscription for targetRole" }, { status: 200 });
    }

    webpush.setVapidDetails("mailto:ruangberdua@example.com", publicKey, privateKey);
    await webpush.sendNotification(
      data.subscription,
      JSON.stringify({ title: title || "Ruang Berdua", body: body || "Ada pesan baru", tag: tag || "chat" })
    );

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Push failed" }, { status: 200 });
  }
}