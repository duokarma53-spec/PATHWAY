import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { subscriptionsStore } from "@/lib/notifications/subscriptions-store";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { createClient } from "@/lib/supabase/server";
import {
  isTableMissingError,
  listActiveSubscriptions,
} from "@/lib/notifications/push-dispatcher";
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  deviceLabel: z.string().max(120).optional(),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(256),
  }),
});

const deleteSchema = z.object({
  endpoint: z.string().url().max(2048),
});

function detectDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (/iphone/.test(ua)) return "iPhone";
  if (/ipad/.test(ua)) return "iPad";
  if (/android/.test(ua)) return "Android Phone";
  if (/mac os x|macintosh/.test(ua)) return "Mac Laptop";
  if (/windows/.test(ua)) return "Windows Laptop";
  if (/linux/.test(ua)) return "Linux Device";
  return "Browser Device";
}

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = subscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subscription data" }, { status: 400 });
    }

    const { endpoint, keys, expirationTime } = parsed.data;
    const userAgent = (req.headers.get("user-agent") || "").slice(0, 300);
    const deviceLabel = parsed.data.deviceLabel || detectDeviceLabel(userAgent);

    subscriptionsStore.set(endpoint, { endpoint, expirationTime, keys });

    const supabase = await createClient();
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: auth.user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        device_label: deviceLabel,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    const persistent = !error;
    if (error && !isTableMissingError(error)) {
      console.error("[push/subscribe] DB upsert error:", error.code, error.message);
    }

    const { subs } = await listActiveSubscriptions(persistent ? supabase : null);

    return NextResponse.json({
      success: true,
      persistent,
      deviceLabel,
      total: subs.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: toFriendlyErrorMessage(err, "Failed to save notification subscription.") },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
    }

    subscriptionsStore.delete(parsed.data.endpoint);

    const supabase = await createClient();
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", parsed.data.endpoint);

    if (error && !isTableMissingError(error)) {
      console.error("[push/subscribe] DB delete error:", error.code, error.message);
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: toFriendlyErrorMessage(err, "Failed to remove notification subscription.") },
      { status: 500 }
    );
  }
}

export async function GET() {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return NextResponse.json({ error: "VAPID public key is not configured" }, { status: 500 });
  }

  const supabase = await createClient();
  const { subs, persistent } = await listActiveSubscriptions(supabase);

  return NextResponse.json({
    total: subs.length,
    persistent,
    vapidPublicKey,
  });
}
