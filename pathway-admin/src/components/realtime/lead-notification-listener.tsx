"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  initNotificationAudioUnlock,
  playNotificationSound,
  showLocalNativeNotification,
  syncExistingPushSubscription,
} from "@/lib/notifications/push-service";

const globalNotifiedSet = new Set<string>();

interface AlertPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  type: "inquiry" | "lead" | "followup" | "document" | "deadline" | "payment";
  createdAt: string;
}

function hasAlreadyNotified(key: string): boolean {
  if (globalNotifiedSet.has(key)) return true;
  if (typeof window !== "undefined") {
    try {
      const stored = JSON.parse(
        sessionStorage.getItem("pathway_notified_events") || "[]"
      );
      if (Array.isArray(stored) && stored.includes(key)) {
        globalNotifiedSet.add(key);
        return true;
      }
      const next = Array.isArray(stored) ? [...stored.slice(-120), key] : [key];
      sessionStorage.setItem("pathway_notified_events", JSON.stringify(next));
    } catch {}
  }
  globalNotifiedSet.add(key);
  return false;
}

export function LeadNotificationListener() {
  const router = useRouter();
  const isInitialized = useRef(false);

  const emitAlert = (alert: AlertPayload, leadDetail?: Record<string, unknown>) => {
    if (hasAlreadyNotified(alert.id)) return;

    // 1. Play crisp chime in browser tab
    playNotificationSound();

    // 2. In-app toast notification
    toast.success(alert.title, {
      description: alert.body,
      action: {
        label: "Open",
        onClick: () => router.push(alert.url),
      },
      duration: 7000,
    });

    // 3. Native OS / phone notification (with OS sound + vibration)
    void showLocalNativeNotification({
      title: alert.title,
      body: alert.body,
      tag: alert.id,
      url: alert.url,
    });

    // 4. Broadcast to bell dropdown and open tables
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("pathway_new_notification", { detail: alert })
      );
      if (leadDetail) {
        window.dispatchEvent(
          new CustomEvent("pathway_new_lead", { detail: leadDetail })
        );
      }
    }
  };

  useEffect(() => {
    const cleanupAudio = initNotificationAudioUnlock();
    void syncExistingPushSubscription();
    const mountStartedAt = new Date().toISOString();
    let seeded = false;

    const supabase = createClient();

    const seedExisting = async () => {
      try {
        const [leadsRes, apptsRes, tasksRes, paysRes] = await Promise.all([
          supabase
            .from("leads")
            .select("id")
            .order("created_at", { ascending: false })
            .limit(40),
          supabase
            .from("appointments")
            .select("id")
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("tasks")
            .select("id")
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("payments")
            .select("id")
            .order("created_at", { ascending: false })
            .limit(20),
        ]);
        leadsRes.data?.forEach((r) => globalNotifiedSet.add(`lead-${r.id}`));
        apptsRes.data?.forEach((r) => globalNotifiedSet.add(`appt-${r.id}`));
        tasksRes.data?.forEach((r) => globalNotifiedSet.add(`task-${r.id}`));
        paysRes.data?.forEach((r) => globalNotifiedSet.add(`pay-${r.id}`));
      } catch {
        // Ignore transient startup glitches
      } finally {
        seeded = true;
      }
    };

    // Reliable polling safety net: catches new website enquiries & CRM rows even if
    // Supabase Realtime WebSocket sleeps/drops on mobile or publication is disabled.
    const pollForNewEvents = async () => {
      if (!seeded) return;
      try {
        const { data: newLeads } = await supabase
          .from("leads")
          .select("id, full_name, destination, course, created_at")
          .gte("created_at", mountStartedAt)
          .order("created_at", { ascending: false })
          .limit(10);

        if (newLeads && newLeads.length > 0) {
          for (const row of newLeads) {
            const name = String(row.full_name || "New Student");
            const dest = String(row.destination || row.course || "Counselling");
            emitAlert(
              {
                id: `lead-${String(row.id)}`,
                title: `New Inquiry: ${name}`,
                body: `Interested in ${dest}. Tap to open and reply.`,
                url: "/leads",
                type: "inquiry",
                createdAt: String(row.created_at || new Date().toISOString()),
              },
              row as Record<string, unknown>
            );
          }
        }
      } catch {
        // Non-blocking fallback poll
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncExistingPushSubscription();
        void pollForNewEvents();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Seed existing row IDs on mount so historical rows never trigger alerts
    if (!isInitialized.current) {
      isInitialized.current = true;
      void seedExisting();
    } else {
      seeded = true;
    }

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void pollForNewEvents();
      }
    }, 12000);

    // Listen to real-time INSERTs across core CRM tables
    const channel = supabase
      .channel("crm_realtime_alerts_stream")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const name = String(row.full_name || "New Student");
          const dest = String(row.destination || row.course || "Counselling");
          emitAlert(
            {
              id: `lead-${String(row.id || Date.now())}`,
              title: `New Inquiry: ${name}`,
              body: `Interested in ${dest}. Tap to open and reply.`,
              url: "/leads",
              type: "inquiry",
              createdAt: String(row.created_at || new Date().toISOString()),
            },
            row
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const mode = String(row.mode || "Counselling");
          emitAlert({
            id: `appt-${String(row.id || Date.now())}`,
            title: "New Session Scheduled",
            body: `A ${mode} session was just added.`,
            url: "/appointments",
            type: "deadline",
            createdAt: String(row.created_at || new Date().toISOString()),
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "tasks" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const title = String(row.title || "Follow-up task added");
          emitAlert({
            id: `task-${String(row.id || Date.now())}`,
            title: "New Task Added",
            body: title,
            url: "/tasks",
            type: "followup",
            createdAt: String(row.created_at || new Date().toISOString()),
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "payments" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const amount = Number(row.paid_amount || row.total_amount || 0);
          emitAlert({
            id: `pay-${String(row.id || Date.now())}`,
            title: "Payment Recorded",
            body:
              amount > 0
                ? `₹${Math.round(amount).toLocaleString("en-IN")} payment entry added.`
                : "A new payment record was added.",
            url: "/payments",
            type: "payment",
            createdAt: String(row.created_at || new Date().toISOString()),
          });
        }
      )
      .subscribe();

    // Play chime immediately if a background push lands while this tab is open
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_RECEIVED") {
        playNotificationSound();
      }
    };
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
    }

    // Same-browser instant tab sync
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("pathway_leads_channel");
        bc.onmessage = (event) => {
          if (event.data?.type === "NEW_LEAD" && event.data.lead) {
            const lead = event.data.lead as Record<string, unknown>;
            const name = String(lead.full_name || "New Student");
            const dest = String(lead.destination || lead.course || "Counselling");
            emitAlert(
              {
                id: `lead-${String(lead.id || Date.now())}`,
                title: `New Inquiry: ${name}`,
                body: `Interested in ${dest}. Tap to open and reply.`,
                url: "/leads",
                type: "inquiry",
                createdAt: String(lead.created_at || new Date().toISOString()),
              },
              lead
            );
          }
        };
      }
    } catch {}

    return () => {
      cleanupAudio();
      window.clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      supabase.removeChannel(channel);
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
      if (bc) bc.close();
    };
  }, []);

  return null;
}
