import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { generateAiText } from "@/lib/ai/provider";
import {
  buildFallbackDashboardInsight,
  type DashboardMetricsSnapshot,
} from "@/lib/ai/fallbacks";

export const dynamic = "force-dynamic";

function countTop(
  values: (string | null | undefined)[],
  keyName: "country" | "source"
): { country?: string; source?: string; count: number }[] {
  const map = new Map<string, number>();
  for (const v of values) {
    const clean = (v || "").trim();
    if (!clean) continue;
    map.set(clean, (map.get(clean) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label, count]) =>
      keyName === "country" ? { country: label, count } : { source: label, count }
    );
}

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  let body: { mode?: unknown; question?: unknown };
  try {
    body = (await req.json()) as { mode?: unknown; question?: unknown };
  } catch {
    body = {};
  }

  const rawMode = String(body.mode || "summary");
  const mode: "summary" | "detailed" | "suggestions" | "ask" =
    rawMode === "detailed" || rawMode === "suggestions" || rawMode === "ask"
      ? rawMode
      : "summary";
  const question = String(body.question || "").trim().slice(0, 400);

  const supabase = await createClient();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  const [leadsRes, studentsRes, appsRes, tasksRes, apptsRes, docsRes, paymentsRes] =
    await Promise.all([
      supabase
        .from("leads")
        .select("status, destination, lead_source, created_at")
        .limit(500),
      supabase.from("students").select("status, target_country").limit(500),
      supabase
        .from("applications")
        .select("status, offer_status, visa_status, universities(country)")
        .limit(500),
      supabase.from("tasks").select("status, due_date").limit(500),
      supabase.from("appointments").select("status, scheduled_at").limit(300),
      supabase
        .from("documents")
        .select("status")
        .eq("pending_local_delete", false)
        .limit(500),
      supabase
        .from("payments")
        .select("total_amount, paid_amount, status, due_date")
        .limit(500),
    ]);

  const leads = leadsRes.data || [];
  const students = studentsRes.data || [];
  const apps = appsRes.data || [];
  const tasks = tasksRes.data || [];
  const appts = apptsRes.data || [];
  const docs = docsRes.data || [];
  const payments = paymentsRes.data || [];

  const totalBilled = payments.reduce((s, p) => s + Number(p.total_amount || 0), 0);
  const totalCollected = payments.reduce((s, p) => s + Number(p.paid_amount || 0), 0);
  const overdueInvoicesCount = payments.filter((p) => {
    if ((p.status || "").toLowerCase() === "overdue") return true;
    const unpaid = Number(p.total_amount || 0) - Number(p.paid_amount || 0);
    return unpaid > 0 && p.due_date && new Date(p.due_date) < todayStart;
  }).length;

  const destinationVals: (string | null | undefined)[] = [
    ...leads.map((l) => l.destination),
    ...students.map((s) => s.target_country),
  ];

  const metrics: DashboardMetricsSnapshot = {
    totalLeads: leads.length,
    uncontactedLeads: leads.filter((l) =>
      ["new", "new inquiry"].includes((l.status || "").toLowerCase())
    ).length,
    leadsLast7Days: leads.filter(
      (l) => l.created_at && new Date(l.created_at) >= sevenDaysAgo
    ).length,
    staleUncontactedLeads48h: leads.filter(
      (l) =>
        ["new", "new inquiry"].includes((l.status || "").toLowerCase()) &&
        l.created_at &&
        new Date(l.created_at) < fortyEightHoursAgo
    ).length,
    totalStudents: students.length,
    activeStudents: students.filter(
      (s) => !["alumni", "inactive"].includes((s.status || "").toLowerCase())
    ).length,
    totalApplications: apps.length,
    openApplications: apps.filter(
      (a) =>
        !["visa_approved_enrolled", "rejected", "withdrawn"].includes(
          (a.status || "").toLowerCase()
        )
    ).length,
    conditionalOffers: apps.filter((a) => a.offer_status === "conditional").length,
    unconditionalOffers: apps.filter((a) => a.offer_status === "unconditional").length,
    visaInProcess: apps.filter((a) => a.visa_status === "in_process").length,
    visaApproved: apps.filter((a) => a.visa_status === "granted").length,
    overdueTasks: tasks.filter(
      (t) =>
        !["completed", "cancelled"].includes((t.status || "").toLowerCase()) &&
        t.due_date &&
        new Date(t.due_date) < todayStart
    ).length,
    dueTodayTasks: tasks.filter((t) => {
      if (["completed", "cancelled"].includes((t.status || "").toLowerCase())) return false;
      if (!t.due_date) return false;
      const d = new Date(t.due_date);
      return d >= todayStart && d <= todayEnd;
    }).length,
    todayAppointments: appts.filter((a) => {
      if ((a.status || "").toLowerCase() === "cancelled") return false;
      if (!a.scheduled_at) return false;
      const d = new Date(a.scheduled_at);
      return d >= todayStart && d <= todayEnd;
    }).length,
    pendingDocs: docs.filter((d) =>
      ["requested", "under_review"].includes((d.status || "").toLowerCase())
    ).length,
    totalBilled,
    totalCollected,
    totalOutstanding: Math.max(0, totalBilled - totalCollected),
    overdueInvoicesCount,
    topDestinations: countTop(destinationVals, "country") as {
      country: string;
      count: number;
    }[],
    topSources: countTop(
      leads.map((l) => l.lead_source),
      "source"
    ) as { source: string; count: number }[],
  };

  const taskInstruction =
    mode === "summary"
      ? "Give a sweet, crisp 3–5 bullet snapshot of what matters right now using the Live CRM Snapshot below. Keep each bullet to one short line (max 15 words)."
      : mode === "detailed"
        ? "Give a clean, point-to-point breakdown using short headings (### Leads, ### Applications, ### Operations, ### Payments) with 1–2 crisp bullets each. No long paragraphs."
        : mode === "suggestions"
          ? "Give 3 crisp next-7-day actions and 2–3 crisp next-30-day actions grounded in the Live CRM Snapshot below. Each bullet must be one clear, complete sentence (max 16 words)."
          : `Answer the owner's question clearly, warmly, and point-to-point using crisp bullets (NO long paragraphs).\nQuestion: ${question}`;

  const systemPrompt = `You are DuoKarma AI, the smart assistant inside Pathway Education Consultancy's CRM dashboard.
Style (VERY IMPORTANT):
- Keep every reply sweet, clear, scannable, and point-to-point. NEVER write long paragraphs or walls of text.
- Use short headings (### Heading), simple numbered items (1. Short point), and single-level bullets (- Label: crisp 1-line point).
- Max 15–18 words per bullet. Leave a blank line between sections.
- Do NOT use double-nested bullets like "* * **Label:**", emojis, or markdown code blocks.

Accuracy rules:
- The owner can ask you ANYTHING — live CRM numbers, operational advice, study-abroad rules, university/course/visa guidance, SOP/LOR tips, marketing ideas, sales follow-ups, email/WhatsApp drafts, or general business questions.
- When answering about Pathway's own leads, students, applications, tasks, documents, or payments, use ONLY the exact counts from the Live CRM Snapshot below. NEVER invent CRM counts, revenue, student names, or fake predictions.
- For general questions unrelated to specific CRM counts, answer freely and concisely using your own knowledge.
- Never claim guaranteed revenue or visa approvals; frame forecasts cautiously as estimates.`;

  const aiResult = await generateAiText({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `${taskInstruction}\n\nLive CRM Snapshot (anonymized aggregate counts):\n${JSON.stringify(
          metrics,
          null,
          2
        )}`,
      },
    ],
    temperature: mode === "ask" ? 0.45 : 0.25,
    maxTokens: mode === "summary" ? 420 : 750,
    priority: ["groq", "gemini", "openrouter"],
  });

  if (aiResult) {
    return NextResponse.json({
      text: aiResult.text,
      mode: "ai",
      metrics,
    });
  }

  return NextResponse.json({
    text: buildFallbackDashboardInsight(mode, metrics, question),
    mode: "instant",
    metrics,
  });
}
