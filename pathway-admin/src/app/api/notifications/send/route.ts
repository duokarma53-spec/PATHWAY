import { NextRequest, NextResponse } from "next/server";
import webPush from "web-push";
import { z } from "zod";
import { subscriptionsStore } from "@/lib/notifications/subscriptions-store";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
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

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || "mailto:admin@pathwayeducation.com";

  if (!vapidPublicKey || !vapidPrivateKey) {
    return NextResponse.json(
      { error: "Server push configuration missing (VAPID keys)" },
      { status: 500 }
    );
  }

  webPush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  try {
    const raw = await req.json();
    const parsed = sendPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification payload" }, { status: 400 });
    }

    const { title, body, url, tag } = parsed.data;
    const payload = JSON.stringify({
      title: title || "New Pathway Inquiry",
      body: body || "A student submitted an inquiry to Pathway CRM.",
      url: url || "/inquiries",
      tag: tag || `pathway-${Date.now()}`,
    });

    const results: { endpoint: string; status: "sent" | "failed"; error?: string }[] = [];
    const deadEndpoints: string[] = [];

    for (const [endpoint, sub] of subscriptionsStore.entries()) {
      try {
        await webPush.sendNotification(sub, payload);
        results.push({ endpoint, status: "sent" });
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 410 || statusCode === 404) {
          deadEndpoints.push(endpoint);
        }
        results.push({
          endpoint,
          status: "failed",
          error: err instanceof Error ? err.message : "Delivery failed",
        });
      }
    }

    deadEndpoints.forEach((ep) => subscriptionsStore.delete(ep));

    return NextResponse.json({
      success: true,
      delivered: results.filter((r) => r.status === "sent").length,
      failed: results.filter((r) => r.status === "failed").length,
      totalSubscribers: subscriptionsStore.size,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: toFriendlyErrorMessage(err, "Failed to send notification.") },
      { status: 500 }
    );
  }
}
