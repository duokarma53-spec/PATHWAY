"use client";

// Declaration merging for standard W3C Web Notification specification properties
// supported by modern Service Workers but omitted in standard lib.dom.d.ts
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

/**
 * Request native notification permission and subscribe device to PushManager
 */
export async function requestPushPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return false;
    }

    // Register with PushManager if service worker is active
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready;
      
      try {
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription && VAPID_PUBLIC_KEY) {
          const convertedVapidKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: convertedVapidKey,
          });
        }

        // Send subscription to server
        if (subscription) {
          await fetch("/api/notifications/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(subscription),
          }).catch(() => {});
        }
      } catch (pushErr) {
        console.debug("PushManager subscription note:", pushErr);
      }

      // Show immediate welcome notification on the phone
      await showLocalNativeNotification({
        title: "🔔 Pathway Mobile Alerts Activated!",
        body: "You will now receive instant push alerts on this phone whenever a new inquiry or student activity arrives.",
        url: "/inquiries",
      });
    }

    return true;
  } catch (err) {
    console.error("Error requesting notification permission:", err);
    return false;
  }
}

/**
 * Trigger an immediate native phone notification (appears in phone's lock screen & notification shade)
 */
export async function showLocalNativeNotification({
  title,
  body,
  url = "/inquiries",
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
          icon: "/icon.svg",
          badge: "/icon.svg",
          tag,
          renotify: true,
          vibrate: [250, 100, 250, 100, 250],
          data: { url },
        });
        return;
      }
    }

    // Fallback for regular desktop browser tabs
    new Notification(title, {
      body,
      icon: "/icon.svg",
      tag,
    });
  } catch (err) {
    console.error("Failed to show native notification:", err);
  }
}

/**
 * Trigger a simulated sample inquiry notification for testing on mobile
 */
export async function sendTestPhoneNotification(): Promise<void> {
  await showLocalNativeNotification({
    title: "⚡ New Website Inquiry Received!",
    body: "Harpreet Kaur (+91 98140...) inquired about UK Master's in Artificial Intelligence.",
    url: "/inquiries",
    tag: `test-inquiry-${Date.now()}`,
  });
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
      if (ctx && ctx.state === "suspended") {
        void ctx.resume();
      }
    } catch {
      // Ignore unlock errors
    }
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    audioUnlockAttached = false;
  };

  window.addEventListener("pointerdown", unlock, { passive: true, once: true });
  window.addEventListener("keydown", unlock, { passive: true, once: true });

  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    audioUnlockAttached = false;
  };
}

/**
 * Play a crisp 2-tone notification chime for incoming alerts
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
      gain1.gain.setValueAtTime(0.14, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880, now + 0.14); // A5
      gain2.gain.setValueAtTime(0.16, now + 0.14);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.14);
      osc2.stop(now + 0.55);
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(triggerChime).catch(() => {});
    } else {
      triggerChime();
    }
  } catch {
    // AudioContext might be blocked by autoplay policies until user interacts
  }
}
