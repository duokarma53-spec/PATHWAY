"use client";

import { useState, useEffect, useCallback } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __pathwayDeferredPrompt?: BeforeInstallPromptEvent | null;
    __pathwayAppInstalled?: boolean;
  }
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
  interface Navigator {
    getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform: string; url?: string }>>;
  }
}

type PwaSnapshot = {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstallable: boolean;
  isInstalled: boolean;
};

let snapshot: PwaSnapshot = {
  deferredPrompt: null,
  isInstallable: false,
  isInstalled: false,
};

let listenersInitialized = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

function checkIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.__pathwayAppInstalled === true ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    ("standalone" in window.navigator &&
      (window.navigator as { standalone?: boolean }).standalone === true) ||
    document.referrer.includes("android-app://")
  );
}

function syncFromEarlyCapture() {
  if (typeof window === "undefined") return;
  if (window.__pathwayAppInstalled) {
    snapshot = {
      deferredPrompt: null,
      isInstallable: false,
      isInstalled: true,
    };
    return;
  }
  if (window.__pathwayDeferredPrompt) {
    snapshot = {
      ...snapshot,
      deferredPrompt: window.__pathwayDeferredPrompt,
      isInstallable: true,
      isInstalled: false,
    };
  }
}

async function checkInstalledRelatedApps() {
  if (typeof window === "undefined" || typeof navigator.getInstalledRelatedApps !== "function") {
    return;
  }
  try {
    const apps = await navigator.getInstalledRelatedApps();
    const isInstalledHere = apps.some(
      (app) =>
        app.platform === "webapp" &&
        (!app.url || app.url.startsWith(window.location.origin))
    );
    if (isInstalledHere && !snapshot.isInstalled) {
      snapshot = {
        deferredPrompt: null,
        isInstallable: false,
        isInstalled: true,
      };
      notifySubscribers();
    } else if (!isInstalledHere && !checkIsStandalone() && snapshot.isInstalled) {
      snapshot = {
        ...snapshot,
        isInstalled: false,
      };
      notifySubscribers();
    }
  } catch {
    // Ignore unsupported browsers / permission restrictions
  }
}

function ensureGlobalListeners() {
  if (typeof window === "undefined" || listenersInitialized) return;
  listenersInitialized = true;

  snapshot = {
    ...snapshot,
    isInstalled: checkIsStandalone(),
  };
  syncFromEarlyCapture();
  void checkInstalledRelatedApps();

  const onPromptCaptured = () => {
    syncFromEarlyCapture();
    notifySubscribers();
  };

  window.addEventListener("pathway:installprompt", onPromptCaptured);
  window.addEventListener("pathway:appinstalled", () => {
    window.__pathwayDeferredPrompt = null;
    window.__pathwayAppInstalled = true;
    snapshot = {
      deferredPrompt: null,
      isInstallable: false,
      isInstalled: true,
    };
    notifySubscribers();
  });

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    // Fallback capture if the event fires after React mounts
    e.preventDefault();
    const event = e as BeforeInstallPromptEvent;
    window.__pathwayDeferredPrompt = event;
    snapshot = {
      ...snapshot,
      deferredPrompt: event,
      isInstallable: true,
      isInstalled: false,
    };
    notifySubscribers();
  });

  window.addEventListener("appinstalled", () => {
    window.__pathwayDeferredPrompt = null;
    window.__pathwayAppInstalled = true;
    snapshot = {
      deferredPrompt: null,
      isInstallable: false,
      isInstalled: true,
    };
    notifySubscribers();
  });

  try {
    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    standaloneQuery.addEventListener("change", (ev) => {
      snapshot = {
        ...snapshot,
        isInstalled: ev.matches || checkIsStandalone(),
      };
      notifySubscribers();
    });
  } catch {
    // Older browsers without MediaQueryList.addEventListener
  }
}

export function usePWAInstall() {
  const [state, setState] = useState<PwaSnapshot>({
    deferredPrompt: null,
    isInstallable: false,
    isInstalled: false,
  });
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    ensureGlobalListeners();
    syncFromEarlyCapture();

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice =
      /iphone|ipad|ipod/.test(userAgent) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    const isAndroidDevice = /android/.test(userAgent);
    const isMobileDevice =
      /iphone|ipad|ipod|android|mobile/.test(userAgent) || window.innerWidth < 768;

    setIsIOS(isIosDevice);
    setIsAndroid(isAndroidDevice);
    setIsMobile(isMobileDevice);
    setState({ ...snapshot, isInstalled: snapshot.isInstalled || checkIsStandalone() });
    setIsHydrated(true);

    const handleUpdate = () => setState({ ...snapshot });
    subscribers.add(handleUpdate);

    return () => {
      subscribers.delete(handleUpdate);
    };
  }, []);

  const installApp = useCallback(async (): Promise<boolean> => {
    const prompt = snapshot.deferredPrompt || (typeof window !== "undefined" ? window.__pathwayDeferredPrompt : null);
    if (!prompt) {
      return false;
    }
    try {
      await prompt.prompt();
      const choiceResult = await prompt.userChoice;
      // Chromium consumes a BeforeInstallPromptEvent once used, whether accepted or dismissed
      if (typeof window !== "undefined") {
        window.__pathwayDeferredPrompt = null;
      }
      if (choiceResult.outcome === "accepted") {
        if (typeof window !== "undefined") {
          window.__pathwayAppInstalled = true;
        }
        snapshot = {
          deferredPrompt: null,
          isInstallable: false,
          isInstalled: true,
        };
        notifySubscribers();
        return true;
      }
      snapshot = {
        ...snapshot,
        deferredPrompt: null,
        isInstallable: false,
      };
      notifySubscribers();
      return false;
    } catch (err) {
      console.debug("Installation prompt unavailable:", err);
      if (typeof window !== "undefined") {
        window.__pathwayDeferredPrompt = null;
      }
      snapshot = {
        ...snapshot,
        deferredPrompt: null,
        isInstallable: false,
      };
      notifySubscribers();
      return false;
    }
  }, []);

  return {
    isHydrated,
    isInstallable: state.isInstallable,
    isInstalled: state.isInstalled,
    isIOS,
    isAndroid,
    isMobile,
    installApp,
  };
}
