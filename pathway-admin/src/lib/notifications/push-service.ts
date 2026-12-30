"use client";

declare global {
  interface NotificationOptions {
    renotify?: boolean;
    vibrate?: number | number[];
  }
}

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type PushPermissionState = "granted" | "denied" | "default" | "unsupported";

export function getPushPermissionState(): PushPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission as PushPermissionState;
}

export function isIosNonStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

function getDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Browser Device";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/iphone/.test(ua)) return "iPhone";
  if (/ipad/.test(ua)) return "iPad";
  if (/android/.test(ua)) return "Android Phone";
  if (/mac os x|macintosh/.test(ua)) return "Mac Laptop";
  if (/windows/.test(ua)) return "Windows Laptop";
  if (/linux/.test(ua)) return "Linux Device";
  return "Browser Device";
}

async function resolvePublicVapidKey(): Promise<string> {
  if (VAPID_PUBLIC_KEY) return VAPID_PUBLIC_KEY;
  try {
    const res = await fetch("/api/notifications/subscribe", { method: "GET" });
    if (!res.ok) return "";
    const data = (await res.json()) as { vapidPublicKey?: string };
    return data.vapidPublicKey || "";
  } catch {
    return "";
  }
}

async function saveSubscriptionToServer(
  sub: PushSubscription
): Promise<{ total: number | null; persistent: boolean | null }> {
  const json = sub.toJSON();
  const res = await fetch("/api/notifications/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      expirationTime: json.expirationTime ?? null,
      keys: json.keys,
      deviceLabel: getDeviceLabel(),
    }),
  });
  if (!res.ok) return { total: null, persistent: null };
  const data = (await res.json()) as { total?: number; persistent?: boolean };
  return {
    total: typeof data.total === "number" ? data.total : null,
    persistent: typeof data.persistent === "boolean" ? data.persistent : null,
  };
}

const PUSH_OPT_OUT_KEY = "pathway_push_opted_out";

export function isPushOptedOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(PUSH_OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

export async function isCurrentDevicePushSubscribed(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted" || isPushOptedOut()) return false;
  if (!("serviceWorker" in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const sub = await registration.pushManager?.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

/**
 * Ensures an already-granted device is actively subscribed and stored in DB.
 * Safe to call silently on mount after login or deploy.
 */
export async function syncExistingPushSubscription(options?: {
  force?: boolean;
}): Promise<{
  subscribed: boolean;
  total: number | null;
  persistent: boolean | null;
}> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { subscribed: false, total: null, persistent: null };
  }
  if (!options?.force && isPushOptedOut()) {
    return { subscribed: false, total: null, persistent: null };
  }
  if (Notification.permission !== "granted" || !("serviceWorker" in navigator)) {
    return { subscribed: false, total: null, persistent: null };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (!("pushManager" in registration)) {
      return { subscribed: false, total: null, persistent: null };
    }

    const vapidKey = await resolvePublicVapidKey();
    let subscription = await registration.pushManager.getSubscription();

    // Auto-heal stale subscription if VAPID key changed on server
    if (subscription && vapidKey && subscription.options?.applicationServerKey) {
      const existingBytes = new Uint8Array(subscription.options.applicationServerKey);
      const expectedBytes = urlBase64ToUint8Array(vapidKey);
      const keyMismatch =
        existingBytes.length !== expectedBytes.length ||
        existingBytes.some((b, i) => b !== expectedBytes[i]);
      if (keyMismatch) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }

    if (!subscription) {
      if (!vapidKey) return { subscribed: false, total: null, persistent: null };
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const saved = await saveSubscriptionToServer(subscription);
    return { subscribed: true, total: saved.total, persistent: saved.persistent };
  } catch {
    return { subscribed: false, total: null, persistent: null };
  }
}

export interface RemotePushResult {
  ok: boolean;
  delivered: number;
  failed: number;
  totalSubscribers: number;
  persistent?: boolean;
  error?: string;
}

/**
 * Send a real Web Push notification to all subscribed laptops & phones
 * (delivers outside the app / on lock screen even when CRM is closed).
 */
export async function triggerRemotePush(input: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<RemotePushResult> {
  if (typeof window === "undefined") {
    return { ok: false, delivered: 0, failed: 0, totalSubscribers: 0 };
  }
  try {
    const res = await fetch("/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      delivered?: number;
      failed?: number;
      totalSubscribers?: number;
      persistent?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        delivered: 0,
        failed: 0,
        totalSubscribers: 0,
        error: data.error || "Could not send alert.",
      };
    }
    return {
      ok: true,
      delivered: data.delivered ?? 0,
      failed: data.failed ?? 0,
      totalSubscribers: data.totalSubscribers ?? 0,
      persistent: data.persistent,
    };
  } catch {
    return {
      ok: false,
      delivered: 0,
      failed: 0,
      totalSubscribers: 0,
      error: "Network error sending alert.",
    };
  }
}

/**
 * Request native notification permission and subscribe this laptop/phone to Web Push.
 */
export async function requestPushPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }

  try {
    try {
      localStorage.removeItem(PUSH_OPT_OUT_KEY);
    } catch {}
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return false;
    }

    if ("serviceWorker" in navigator) {
      await syncExistingPushSubscription({ force: true });
      await showLocalNativeNotification({
        title: "Pathway Alerts Turned ON",
        body: "This device will now receive real-time alerts with sound.",
        url: "/leads",
        tag: "pathway-welcome",
      });
    }

    playNotificationSound();
    return true;
  } catch (err) {
    console.error("Error requesting notification permission:", err);
    return false;
  }
}

/**
 * Unsubscribe this device from receiving background push alerts.
 */
export async function disablePushNotifications(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(PUSH_OPT_OUT_KEY, "1");
  } catch {}
  if (!("serviceWorker" in navigator)) return true;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager?.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => {});
      await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Trigger an immediate native OS/device notification (Windows, Mac, Android, iOS PWA).
 */
export async function showLocalNativeNotification({
  title,
  body,
  url = "/leads",
  tag = "pathway-alert",
}: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return;
  }
  if (Notification.permission !== "granted") {
    return;
  }

  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(title, {
          body,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag,
          silent: false,
          renotify: true,
          vibrate: [250, 100, 250, 100, 250],
          data: { url },
        });
        return;
      }
    }

    new Notification(title, {
      body,
      icon: "/icons/icon-192.png",
      tag,
      silent: false,
    });
  } catch (err) {
    console.error("Failed to show native notification:", err);
  }
}

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockAttached = false;
let lastSoundPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const WebkitAudioCtx = (
    window as Window & { webkitAudioContext?: typeof AudioContext }
  ).webkitAudioContext;
  const AudioCtx = window.AudioContext || WebkitAudioCtx;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio on the first user click/tap/keypress so incoming
 * notifications can play sound reliably without browser autoplay blocks.
 */
export function initNotificationAudioUnlock(): () => void {
  if (typeof window === "undefined" || audioUnlockAttached) return () => {};
  audioUnlockAttached = true;

  const unlock = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state !== "running") {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore unlock errors
    }
  };

  // Keep unlock attached so iOS Safari / backgrounded tabs re-arm audio after suspension
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("touchend", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });

  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("touchend", unlock);
    window.removeEventListener("keydown", unlock);
    audioUnlockAttached = false;
  };
}

/**
 * Play a crisp 2-tone notification chime for incoming alerts.
 */
export function playNotificationSound(): void {
  if (typeof window === "undefined") return;
  const nowMs = Date.now();
  if (nowMs - lastSoundPlayedAt < 1200) return;
  lastSoundPlayedAt = nowMs;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerChime = () => {
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(659.25, now); // E5
      gain1.gain.setValueAtTime(0.16, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880, now + 0.14); // A5
      gain2.gain.setValueAtTime(0.18, now + 0.14);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.14);
      osc2.stop(now + 0.55);
    };

    if (ctx.state !== "running") {
      void ctx.resume().then(triggerChime).catch(() => {});
    } else {
      triggerChime();
    }
  } catch {
    // AudioContext may be blocked until first user interaction
  }
}
