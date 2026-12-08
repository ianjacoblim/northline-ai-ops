import { NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { runAgentTurn } from "@/lib/agent/run";
import type { Attribution } from "@/lib/agent/tools";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_MESSAGE_CHARS = 2000;
const MAX_TURNS_PER_CONVERSATION = 30;
const RATE_LIMIT = { windowMs: 60_000, max: 15 };

// Best-effort per-instance rate limit; enough to stop casual abuse of a demo.
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT.max;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanAttribution(raw: unknown): Attribution {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (k: string) => (typeof a[k] === "string" ? (a[k] as string).slice(0, 200) : undefined);
  return {
    utm_source: pick("utm_source"),
    utm_medium: pick("utm_medium"),
    utm_campaign: pick("utm_campaign"),
    gclid: pick("gclid"),
  };
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many messages. Please wait a minute." }, { status: 429 });
  }
  if (!env.anthropicKey()) {
    return NextResponse.json(
      { error: "The assistant isn't configured yet (missing ANTHROPIC_API_KEY)." },
      { status: 503 },
    );
  }

  let body: { conversationId?: string; message?: string; attribution?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const message = (body.message ?? "").toString().trim();
  if (!message) return NextResponse.json({ error: "Message is empty." }, { status: 400 });
  if (message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json({ error: "Message is too long." }, { status: 400 });
  }

  const db = createSupabaseAdminClient();

  // Load or start the conversation. The transcript lives server-side, so the
  // browser can never inject fake assistant or tool messages.
  let conversationId = body.conversationId && UUID.test(body.conversationId) ? body.conversationId : null;
  let transcript: Anthropic.Messages.MessageParam[] = [];
  let attribution: Attribution = cleanAttribution(body.attribution);
  let messageCount = 0;

  if (conversationId) {
    const { data } = await db
      .from("conversations")
      .select("transcript, attribution, message_count")
      .eq("id", conversationId)
      .maybeSingle();
    if (data) {
      transcript = data.transcript ?? [];
      attribution = { ...attribution, ...(data.attribution ?? {}) };
      messageCount = data.message_count ?? 0;
    } else {
      conversationId = null;
    }
  }

  if (!conversationId) {
    const { data, error } = await db.from("conversations").insert({ attribution }).select("id").single();
    if (error || !data) {
      return NextResponse.json({ error: "Could not start a conversation." }, { status: 500 });
    }
    conversationId = data.id as string;
  }

  if (messageCount >= MAX_TURNS_PER_CONVERSATION) {
    return NextResponse.json(
      { error: "This chat has reached its limit. Please start a new one.", conversationId },
      { status: 429 },
    );
  }

  try {
    const result = await runAgentTurn({ db, conversationId, attribution, transcript, userMessage: message });

    await db
      .from("conversations")
      .update({
        transcript: result.transcript,
        message_count: messageCount + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);

    return NextResponse.json({
      conversationId,
      reply: result.reply,
      createdJob: result.createdJob ?? null,
      toolsUsed: result.toolsUsed,
    });
  } catch (err) {
    console.error("Agent error", err);
    return NextResponse.json({ error: describeAgentError(err), conversationId }, { status: 502 });
  }
}

// Turns provider errors into a clear, non-secret message so setup problems are easy to spot.
function describeAgentError(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const text = err instanceof Error ? err.message : String(err);
  if (status === 401) return "The assistant's AI key was rejected (401). Check ANTHROPIC_API_KEY in Vercel.";
  if (status === 403) return "The AI key isn't allowed to use this API (403). Check ANTHROPIC_API_KEY.";
  if (status === 404) return "The AI model wasn't found (404). Check ANTHROPIC_MODEL in Vercel.";
  if (status === 429) return "The AI service is rate-limiting requests (429). Please wait a minute.";
  if (/credit balance/i.test(text)) return "The AI account has no credit. Add credit in the Claude Console.";
  if (status === 400) return "The AI service rejected the request (400). See the server logs for details.";
  if (status && status >= 500) return "The AI service is having trouble right now. Please try again shortly.";
  return "The assistant hit an error. Please try again.";
}
