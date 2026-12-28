import webPush, { type PushSubscription } from "web-push";
import { createClient as createSupabaseAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { subscriptionsStore } from "./subscriptions-store";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface StoredPushRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function getServiceRoleSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function normalizeVapidValue(raw?: string): string {
  return (raw || "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s+/g, "");
}

function configureVapid(): boolean {
  const pub = normalizeVapidValue(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  const priv = normalizeVapidValue(process.env.VAPID_PRIVATE_KEY);
  const subject =
    (process.env.VAPID_SUBJECT || "").trim().replace(/^["']+|["']+$/g, "") ||
    "mailto:pathwayeduconsultancy53@gmail.com";

  if (!pub || !priv) return false;
  try {
    webPush.setVapidDetails(subject, pub, priv);
    return true;
  } catch (err) {
    console.error(
      "[push-dispatcher] Invalid VAPID configuration:",
      err instanceof Error ? err.message : "unknown"
    );
    return false;
  }
}

export function isTableMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    String(err.message || "").toLowerCase().includes("push_subscriptions")
  );
}

export async function listActiveSubscriptions(
  supabase: SupabaseClient | null
): Promise<{ subs: PushSubscription[]; persistent: boolean }> {
  const map = new Map<string, PushSubscription>();

  // Start with any warm in-memory subscriptions
  for (const [endpoint, sub] of subscriptionsStore.entries()) {
    map.set(endpoint, sub);
  }

  let persistent = false;
  if (supabase) {
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .limit(200);

    if (!error && Array.isArray(data)) {
      persistent = true;
      for (const row of data as StoredPushRow[]) {
        if (!row.endpoint || !row.p256dh || !row.auth) continue;
        map.set(row.endpoint, {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        });
      }
    }
  }

  return { subs: Array.from(map.values()), persistent };
}

export async function dispatchPushNotification(
  supabase: SupabaseClient | null,
  input: PushNotificationPayload
): Promise<{
  configured: boolean;
  delivered: number;
  failed: number;
  removedExpired: number;
  totalSubscribers: number;
  persistent: boolean;
  failureCodes: string[];
}> {
  if (!configureVapid()) {
    console.error("[push-dispatcher] Missing VAPID keys on server.");
    return {
      configured: false,
      delivered: 0,
      failed: 0,
      removedExpired: 0,
      totalSubscribers: 0,
      persistent: false,
      failureCodes: ["missing_vapid"],
    };
  }

  const { subs, persistent } = await listActiveSubscriptions(supabase);
  if (subs.length === 0) {
    console.warn(
      "[push-dispatcher] 0 active push subscriptions found (persistent=" +
        persistent +
        ", dbClient=" +
        Boolean(supabase) +
        ")."
    );
  }
  const payload = JSON.stringify({
    title: input.title,
    body: input.body,
    url: input.url || "/leads",
    tag: input.tag || `pathway-${Date.now()}`,
  });

  const deadEndpoints: string[] = [];
  const failureCodes: string[] = [];
  let delivered = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webPush.sendNotification(sub, payload, {
          TTL: 86400,
          urgency: "high",
        });
        delivered += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        const bodyText =
          typeof err === "object" && err !== null && "body" in err
            ? String((err as { body?: unknown }).body || "").slice(0, 120)
            : err instanceof Error
              ? err.message.slice(0, 120)
              : "unknown";
        const codeTag = `${statusCode || "err"}:${bodyText.replace(/\s+/g, " ").trim()}`;
        failureCodes.push(codeTag);
        console.error("[push-dispatcher] Delivery failed:", codeTag);

        if (
          statusCode === 410 ||
          statusCode === 404 ||
          (statusCode === 403 && /vapid|mismatch|badjwt/i.test(bodyText))
        ) {
          deadEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (deadEndpoints.length > 0) {
    for (const ep of deadEndpoints) {
      subscriptionsStore.delete(ep);
    }
    if (supabase && persistent) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("endpoint", deadEndpoints);
    }
  }

  return {
    configured: true,
    delivered,
    failed,
    removedExpired: deadEndpoints.length,
    totalSubscribers: Math.max(0, subs.length - deadEndpoints.length),
    persistent,
    failureCodes: failureCodes.slice(0, 5),
  };
}
