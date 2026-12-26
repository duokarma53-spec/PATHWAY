"use client";

import { useEffect, useRef, useState } from "react";
import { Download, X, BellRing } from "lucide-react";
import { PwButton } from "@/components/design-system";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

const INSTALL_DISMISSED_KEY = "pathway_pwa_install_dismissed_v1";
const NOTIF_DISMISSED_KEY = "pathway_pwa_notif_dismissed_v1";

export function PwaRegister() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showNotifBanner, setShowNotifBanner] = useState(false);
  const [installed, setInstalled] = useState(false);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const installDismissed = localStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
    const notifDismissed = localStorage.getItem(NOTIF_DISMISSED_KEY) === "1";

    if ("serviceWorker" in navigator) {
      if ("caches" in window) {
        caches.keys().then((keys) => {
          keys.forEach((key) => {
            if (!key.includes("v2026-12-23-pass-through-auth-fix")) caches.delete(key);
          });
        });
      }

      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          reg.update();
          reg.addEventListener("updatefound", () => {
            const w = reg.installing;
            if (w) {
              w.addEventListener("statechange", () => {
                if (w.state === "installed" && navigator.serviceWorker.controller) {
                  w.postMessage({ type: "SKIP_WAITING" });
                }
              });
            }
          });

          if (
            !notifDismissed &&
            "Notification" in window &&
            Notification.permission === "default"
          ) {
            setShowNotifBanner(true);
          }
        })
        .catch((err) => console.debug("SW registration failed:", err));

      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && (navigator as { standalone?: boolean }).standalone === true);

    if (isStandalone) {
      setInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      deferredPrompt.current = e;
      setInstallPrompt(e);
      if (!installDismissed) {
        setShowInstallBanner(true);
      }
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setShowInstallBanner(false);
      deferredPrompt.current = null;
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    const prompt = deferredPrompt.current || installPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      setInstalled(true);
      setShowInstallBanner(false);
    } else {
      handleDismissInstall();
    }
    deferredPrompt.current = null;
    setInstallPrompt(null);
  };

  const handleDismissInstall = () => {
    setShowInstallBanner(false);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleDismissNotif = () => {
    setShowNotifBanner(false);
    try {
      localStorage.setItem(NOTIF_DISMISSED_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleRequestNotifications = async () => {
    handleDismissNotif();
    if (!("Notification" in window)) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.showNotification("Pathway CRM Notifications Enabled", {
          body: "You'll receive alerts for new student inquiries and updates.",
          icon: "/images/logo.png",
          badge: "/images/logo.png",
          tag: "pathway-notif-welcome",
        });
      }
    } catch (err) {
      console.debug("Notification permission error:", err);
    }
  };

  const showInstall = showInstallBanner && !installed;
  if (!showInstall && !showNotifBanner) return null;

  return (
    <div className="space-y-3 mb-4 max-w-7xl mx-auto w-full">
      {showInstall && (
        <div
          role="region"
          aria-label="Install Pathway CRM"
          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] px-4 py-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] flex items-center justify-center shrink-0 overflow-hidden">
              <img src="/images/logo.png" alt="Pathway CRM" className="h-7 w-7 object-contain" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[var(--pw-ink)] leading-tight">
                Install Pathway CRM
              </p>
              <p className="text-[12px] text-[var(--pw-ink-secondary)] leading-snug mt-0.5">
                Install on this device for quicker desktop and offline access.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <PwButton type="button" variant="primary" size="sm" onClick={handleInstall}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Install</span>
            </PwButton>
            <button
              type="button"
              onClick={handleDismissInstall}
              aria-label="Dismiss install prompt"
              className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {showNotifBanner && (
        <div
          role="region"
          aria-label="Enable notifications"
          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] px-4 py-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-[12px] bg-[var(--pw-orange-soft)] border border-[var(--pw-border)] flex items-center justify-center shrink-0">
              <BellRing className="h-4 w-4 text-[var(--pw-orange)]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[var(--pw-ink)] leading-tight">
                Enable Desktop Notifications
              </p>
              <p className="text-[12px] text-[var(--pw-ink-secondary)] leading-snug mt-0.5">
                Receive alerts when new student enquiries arrive.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <PwButton type="button" variant="dark" size="sm" onClick={handleRequestNotifications}>
              Allow
            </PwButton>
            <button
              type="button"
              onClick={handleDismissNotif}
              aria-label="Dismiss notification prompt"
              className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
