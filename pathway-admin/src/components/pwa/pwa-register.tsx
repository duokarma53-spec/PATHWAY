"use client";

import { useEffect, useState } from "react";
import { Download, X, BellRing } from "lucide-react";
import { PwButton } from "@/components/design-system";
import { usePWAInstall } from "@/hooks/use-pwa-install";

const INSTALL_DISMISSED_KEY = "pathway_pwa_install_dismissed_v1";
const NOTIF_DISMISSED_KEY = "pathway_pwa_notif_dismissed_v1";

export function PwaRegister() {
  const { isInstallable, isInstalled, installApp } = usePWAInstall();
  const [installDismissed, setInstallDismissed] = useState(true);
  const [showNotifBanner, setShowNotifBanner] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setInstallDismissed(localStorage.getItem(INSTALL_DISMISSED_KEY) === "1");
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
  }, []);

  const handleInstall = async () => {
    const accepted = await installApp();
    if (!accepted) {
      handleDismissInstall();
    }
  };

  const handleDismissInstall = () => {
    setInstallDismissed(true);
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

  const showInstall = isInstallable && !installDismissed && !isInstalled;
  if (!showInstall && !showNotifBanner) return null;

  return (
    <div className="space-y-2 mb-4 max-w-[1440px] mx-auto w-full">
      {showInstall && (
        <div
          role="region"
          aria-label="Install Pathway CRM"
          className="glass-pill flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[16px] px-3.5 py-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-[10px] bg-white/75 border border-white/80 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
              <img src="/images/logo.png" alt="Pathway CRM" className="h-5 w-5 object-contain" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#33312E] leading-tight truncate">
                Install Pathway CRM
              </p>
              <p className="text-[11.5px] text-[#77736C] leading-snug truncate">
                Faster access and offline functionality.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <PwButton type="button" variant="primary" size="sm" onClick={handleInstall} className="h-8 rounded-full px-3.5 text-[12px]">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Install</span>
            </PwButton>
            <button
              type="button"
              onClick={handleDismissInstall}
              aria-label="Dismiss install prompt"
              className="h-7 w-7 rounded-full border border-[#8F8270]/25 bg-white/60 text-[#77736C] hover:text-[#33312E] hover:bg-white/85 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {showNotifBanner && (
        <div
          role="region"
          aria-label="Enable notifications"
          className="glass-pill flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[16px] px-3.5 py-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-[10px] bg-[#E99445]/15 border border-[#E99445]/30 flex items-center justify-center shrink-0">
              <BellRing className="h-4 w-4 text-[#B45D14]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#33312E] leading-tight truncate">
                Enable Desktop Notifications
              </p>
              <p className="text-[11.5px] text-[#77736C] leading-snug truncate">
                Receive instant alerts when new student enquiries arrive.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <PwButton type="button" variant="secondary" size="sm" onClick={handleRequestNotifications} className="h-8 rounded-full px-3.5 text-[12px]">
              Allow
            </PwButton>
            <button
              type="button"
              onClick={handleDismissNotif}
              aria-label="Dismiss notification prompt"
              className="h-7 w-7 rounded-full border border-[#8F8270]/25 bg-white/60 text-[#77736C] hover:text-[#33312E] hover:bg-white/85 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
