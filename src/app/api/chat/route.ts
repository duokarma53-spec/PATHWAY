import { NextRequest, NextResponse } from "next/server";
import {
  enforceRateLimit,
  extractClientIp,
  getTrustedServerSupabase,
  hasSuspiciousPayload,
  hashIdentifier,
  sanitizePlainText,
} from "@/lib/security/server";
import { generateAiText, type AiChatMessage } from "@/lib/ai/provider";
import {
  PATHWAY_SYSTEM_PROMPT,
  buildWebsiteFallbackReply,
} from "@/lib/ai/pathway-knowledge";

export const dynamic = "force-dynamic";

const MAX_MESSAGE_LEN = 600;
const MAX_HISTORY_ITEMS = 8;

// Lightweight in-memory fallback limiter in case DB RPC is unavailable
const memBuckets = new Map<string, { count: number; start: number }>();

function checkMemoryChatLimit(ipHash: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const max = 20;
  const curr = memBuckets.get(ipHash);
  if (!curr || now - curr.start > windowMs) {
    memBuckets.set(ipHash, { count: 1, start: now });
    return true;
  }
  if (curr.count >= max) return false;
  curr.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, "utf8") > 12288) {
    return NextResponse.json({ error: "Message payload is too large." }, { status: 413 });
  }

  let body: { message?: unknown; history?: unknown };
  try {
    body = JSON.parse(rawText) as { message?: unknown; history?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const userMessage = sanitizePlainText(String(body.message || ""), MAX_MESSAGE_LEN);
  if (userMessage.length < 2) {
    return NextResponse.json(
      { error: "Please enter a short question." },
      { status: 400 }
    );
  }

  if (hasSuspiciousPayload([userMessage])) {
    return NextResponse.json(
      { error: "Please enter a plain education-related question." },
      { status: 400 }
    );
  }

  const ipHash = hashIdentifier(extractClientIp(req));
  if (!checkMemoryChatLimit(ipHash)) {
    return NextResponse.json(
      { error: "Too many messages sent. Please wait a few minutes or contact us on WhatsApp." },
      { status: 429 }
    );
  }

  try {
    const supabase = getTrustedServerSupabase();
    const allowed = await enforceRateLimit(supabase, `chat:${ipHash}`, 20, 600);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many messages sent. Please wait a few minutes or contact us on WhatsApp." },
        { status: 429 }
      );
    }
  } catch {
    // Continue with memory limiter if DB rate limit RPC is unavailable
  }

  const historyMessages: AiChatMessage[] = [];
  if (Array.isArray(body.history)) {
    for (const item of body.history.slice(-MAX_HISTORY_ITEMS)) {
      if (!item || typeof item !== "object") continue;
      const role = (item as { role?: unknown }).role;
      const content = sanitizePlainText(
        String((item as { content?: unknown }).content || ""),
        MAX_MESSAGE_LEN
      );
      if ((role === "user" || role === "assistant") && content) {
        historyMessages.push({ role, content });
      }
    }
  }

  const aiResult = await generateAiText({
    messages: [
      { role: "system", content: PATHWAY_SYSTEM_PROMPT },
      ...historyMessages,
      { role: "user", content: userMessage },
    ],
    temperature: 0.35,
    maxTokens: 320,
    priority: ["groq", "gemini", "openrouter"],
  });

  if (aiResult) {
    return NextResponse.json({
      reply: aiResult.text,
      mode: "ai",
    });
  }

  return NextResponse.json({
    reply: buildWebsiteFallbackReply(userMessage),
    mode: "instant",
  });
}
