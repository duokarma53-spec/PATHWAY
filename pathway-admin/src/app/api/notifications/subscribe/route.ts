import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { subscriptionsStore } from "@/lib/notifications/subscriptions-store";
import { requireCrmOwner } from "@/lib/auth/verify-owner";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  expirationTime: z.number().nullable().optional(),
  keys: z
    .object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = subscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subscription data" }, { status: 400 });
    }

    subscriptionsStore.set(parsed.data.endpoint, parsed.data);
    return NextResponse.json({ success: true, total: subscriptionsStore.size });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return NextResponse.json({ error: "VAPID public key is not configured" }, { status: 500 });
  }

  return NextResponse.json({
    total: subscriptionsStore.size,
    vapidPublicKey,
  });
}
