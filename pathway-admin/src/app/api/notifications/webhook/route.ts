import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  dispatchPushNotification,
  getServiceRoleSupabase,
  type PushNotificationPayload,
} from "@/lib/notifications/push-dispatcher";

export const dynamic = "force-dynamic";

function verifySecret(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function mapSupabaseWebhookPayload(body: Record<string, unknown>): PushNotificationPayload | null {
  const table = String(body.table || "").toLowerCase();
  const type = String(body.type || "").toUpperCase();
  const record =
    body.record && typeof body.record === "object"
      ? (body.record as Record<string, unknown>)
      : null;

  if (!record || type !== "INSERT") return null;

  if (table === "leads") {
    const name = String(record.full_name || "New Student").trim();
    const dest = String(record.destination || record.course || "Counselling").trim();
    return {
      title: `New Inquiry: ${name}`,
      body: `Interested in ${dest}. Tap to open and respond.`,
      url: "/leads",
      tag: `lead-${String(record.id || Date.now())}`,
    };
  }

  if (table === "appointments") {
    const mode = String(record.mode || "Counselling").trim();
    return {
      title: "New Session Scheduled",
      body: `A ${mode} appointment was just added to Pathway CRM.`,
      url: "/appointments",
      tag: `appt-${String(record.id || Date.now())}`,
    };
  }

  if (table === "tasks") {
    const title = String(record.title || "New follow-up task").trim();
    return {
      title: "New Task Added",
      body: title,
      url: "/tasks",
      tag: `task-${String(record.id || Date.now())}`,
    };
  }

  if (table === "payments") {
    const amount = Number(record.paid_amount || record.total_amount || 0);
    return {
      title: "Payment Updated",
      body:
        amount > 0
          ? `Payment record of ₹${Math.round(amount).toLocaleString("en-IN")} added.`
          : "A new payment record was added in Pathway CRM.",
      url: "/payments",
      tag: `pay-${String(record.id || Date.now())}`,
    };
  }

  return null;
}

export async function POST(req: NextRequest) {
  const configuredSecret = process.env.INTERNAL_PUSH_SECRET?.trim();
  if (!configuredSecret) {
    return NextResponse.json(
      { error: "INTERNAL_PUSH_SECRET is not configured" },
      { status: 503 }
    );
  }

  const provided = req.headers.get("x-pathway-push-secret");
  if (!verifySecret(provided, configuredSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const mapped =
    typeof body.table === "string"
      ? mapSupabaseWebhookPayload(body)
      : {
          title: String(body.title || "New Pathway Inquiry").slice(0, 140),
          body: String(body.body || "New activity arrived in Pathway CRM.").slice(0, 320),
          url: String(body.url || "/leads").slice(0, 200),
          tag: String(body.tag || `pathway-${Date.now()}`).slice(0, 100),
        };

  if (!mapped) {
    return NextResponse.json({ ignored: true });
  }

  const adminSupabase = getServiceRoleSupabase();
  if (!adminSupabase) {
    console.error(
      "[push/webhook] SUPABASE_SERVICE_ROLE_KEY is missing — cannot read public.push_subscriptions in background."
    );
  }
  const result = await dispatchPushNotification(adminSupabase, mapped);

  if (!result.configured) {
    return NextResponse.json(
      { error: "VAPID push keys are not configured" },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    ...result,
  });
}
