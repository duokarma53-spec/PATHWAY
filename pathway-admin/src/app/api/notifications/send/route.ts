import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { createClient } from "@/lib/supabase/server";
import { dispatchPushNotification } from "@/lib/notifications/push-dispatcher";
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error";

const sendPayloadSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  body: z.string().min(1).max(500).optional(),
  url: z.string().min(1).max(300).optional(),
  tag: z.string().min(1).max(100).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  try {
    const raw = await req.json();
    const parsed = sendPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification payload" }, { status: 400 });
    }

    const supabase = await createClient();
    const result = await dispatchPushNotification(supabase, {
      title: parsed.data.title || "New Pathway Inquiry",
      body: parsed.data.body || "A student submitted an inquiry to Pathway CRM.",
      url: parsed.data.url || "/leads",
      tag: parsed.data.tag || `pathway-${Date.now()}`,
    });

    if (!result.configured) {
      return NextResponse.json(
        { error: "Push alerts are temporarily unavailable. Please verify notification settings on the server." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      delivered: result.delivered,
      failed: result.failed,
      totalSubscribers: result.totalSubscribers,
      persistent: result.persistent,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: toFriendlyErrorMessage(err, "Failed to send notification.") },
      { status: 500 }
    );
  }
}
