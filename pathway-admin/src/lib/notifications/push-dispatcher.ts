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

function configureVapid(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:pathwayeduconsultancy53@gmail.com";

  if (!pub || !priv) return false;
  webPush.setVapidDetails(subject, pub, priv);
  return true;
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
}> {
  if (!configureVapid()) {
    return {
      configured: false,
      delivered: 0,
      failed: 0,
      removedExpired: 0,
      totalSubscribers: 0,
      persistent: false,
    };
  }

  const { subs, persistent } = await listActiveSubscriptions(supabase);
  const payload = JSON.stringify({
    title: input.title,
    body: input.body,
    url: input.url || "/leads",
    tag: input.tag || `pathway-${Date.now()}`,
  });

  const deadEndpoints: string[] = [];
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
        if (statusCode === 410 || statusCode === 404) {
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
  };
}
