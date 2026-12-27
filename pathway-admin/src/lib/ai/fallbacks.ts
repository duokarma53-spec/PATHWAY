export interface DraftFallbackInput {
  studentFirstName: string;
  destination: string;
  course: string;
  intake: string;
  tone: string;
  intent: string;
  customPrompt?: string;
}

export function buildFallbackMessageDraft(input: DraftFallbackInput): string {
  const name = input.studentFirstName || "there";
  const dest = input.destination || "your preferred destination";
  const course = input.course || "your chosen program";
  const intake = input.intake || "the upcoming intake";
  const tone = input.tone.toLowerCase();
  const intent = input.intent.toLowerCase();

  if (tone.includes("hinglish")) {
    if (intent.includes("document")) {
      return `Hi ${name}, Pathway Education Consultancy se update. ${dest} (${course}, ${intake}) application ke liye pending documents ready hote hi share kar dijiye. Koi doubt ho to hum call par discuss kar sakte hain.`;
    }
    if (intent.includes("offer")) {
      return `Hi ${name}, ummeed hai sab achha hai. ${dest} ke ${course} offer letter ke next step (deposit aur timeline) par ek quick update chahiye tha. Aap free hon to bataiye, call schedule karte hain.`;
    }
    if (intent.includes("fee") || intent.includes("payment")) {
      return `Hi ${name}, ek gentle reminder hai regarding your ${course} (${dest}) consultancy fee instalment. Payment ya receipt ke baare mein koi help chahiye to please reply kijiye.`;
    }
    return `Hi ${name}, Pathway Education Consultancy se connect kar rahe hain. ${dest} mein ${course} (${intake}) ke liye hum aapke next steps share karne ke liye ready hain. Call ke liye kaunsa time suitable rahega?`;
  }

  if (tone.includes("formal")) {
    if (intent.includes("document")) {
      return `Dear ${name},\n\nI hope this message finds you well. To keep your ${course} application for ${dest} (${intake}) on schedule, please share your pending documents at your earliest convenience.\n\nWarm regards,\nPathway Education Consultancy`;
    }
    if (intent.includes("offer")) {
      return `Dear ${name},\n\nWe are following up regarding your ${course} offer for ${dest} (${intake}). Please let us know a convenient time to review the conditions and deposit timeline together.\n\nWarm regards,\nPathway Education Consultancy`;
    }
    if (intent.includes("fee") || intent.includes("payment")) {
      return `Dear ${name},\n\nThis is a polite reminder regarding the pending consultancy fee for your ${dest} (${course}) process. Please reach out if you need the invoice details or have any questions.\n\nWarm regards,\nPathway Education Consultancy`;
    }
    return `Dear ${name},\n\nThank you for connecting with Pathway Education Consultancy regarding ${course} in ${dest} (${intake}). We would be glad to walk you through university options and next steps. Please share a suitable time for a call.\n\nWarm regards,\nPathway Education Consultancy`;
  }

  if (intent.includes("document")) {
    return `Hi ${name}, quick reminder from Pathway — please send over your pending documents for your ${course} (${dest}, ${intake}) application so we stay ahead of deadlines. Let us know if you need help with any file!`;
  }
  if (intent.includes("offer")) {
    return `Hi ${name}, checking in on your ${course} offer for ${dest} (${intake}). Happy to review conditions and deposit dates together — what time works for a quick call?`;
  }
  if (intent.includes("fee") || intent.includes("payment")) {
    return `Hi ${name}, gentle reminder regarding the pending consultancy fee for your ${course} (${dest}) application. Let us know if you need any invoice details.`;
  }
  if (input.customPrompt?.trim()) {
    return `Hi ${name}, reaching out from Pathway Education Consultancy regarding ${course} in ${dest} (${intake}). ${input.customPrompt.trim()} Please let us know what works best for you.`;
  }
  return `Hi ${name}, thanks for your interest in ${course} in ${dest} (${intake}). Our Pathway team would love to share tailored options and next steps — what time works best for a quick call?`;
}

export interface DashboardMetricsSnapshot {
  totalLeads: number;
  uncontactedLeads: number;
  leadsLast7Days: number;
  staleUncontactedLeads48h: number;
  totalStudents: number;
  activeStudents: number;
  totalApplications: number;
  openApplications: number;
  conditionalOffers: number;
  unconditionalOffers: number;
  visaInProcess: number;
  visaApproved: number;
  overdueTasks: number;
  dueTodayTasks: number;
  todayAppointments: number;
  pendingDocs: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  overdueInvoicesCount: number;
  topDestinations: { country: string; count: number }[];
  topSources: { source: string; count: number }[];
}

export function buildFallbackDashboardInsight(
  mode: "summary" | "detailed" | "suggestions" | "ask",
  metrics: DashboardMetricsSnapshot,
  question?: string
): string {
  const conversionRate =
    metrics.totalLeads > 0
      ? Math.round((metrics.totalStudents / metrics.totalLeads) * 100)
      : 0;
  const collectionRate =
    metrics.totalBilled > 0
      ? Math.round((metrics.totalCollected / metrics.totalBilled) * 100)
      : 0;
  const topDest = metrics.topDestinations[0];
  const topSource = metrics.topSources[0];

  const fmtInr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

  if (mode === "summary") {
    const lines = [
      `Today's Snapshot`,
      `• Enquiries: ${metrics.totalLeads} total (${metrics.uncontactedLeads} uncontacted, ${metrics.leadsLast7Days} in last 7 days).`,
      `• Tasks & Sessions: ${metrics.overdueTasks} overdue, ${metrics.dueTodayTasks} due today, ${metrics.todayAppointments} session(s) today.`,
      `• Applications: ${metrics.openApplications} active (${metrics.conditionalOffers} conditional offers, ${metrics.visaInProcess} in visa process).`,
      `• Payments: ${fmtInr(metrics.totalCollected)} collected, ${fmtInr(metrics.totalOutstanding)} outstanding (${metrics.overdueInvoicesCount} overdue invoice(s)).`,
    ];
    if (metrics.staleUncontactedLeads48h > 0) {
      lines.push(
        `Priority: ${metrics.staleUncontactedLeads48h} enquiry/enquiries have been waiting over 48 hours without contact.`
      );
    }
    return lines.join("\n");
  }

  if (mode === "detailed") {
    const lines = [
      `Pipeline & Financial Breakdown`,
      `• Lead → Student Ratio: ${conversionRate}% (${metrics.totalStudents} students from ${metrics.totalLeads} total leads).`,
      `• Application Outcomes: ${metrics.conditionalOffers} conditional offer(s), ${metrics.unconditionalOffers} unconditional offer(s), ${metrics.visaApproved} visa approval(s).`,
      `• Document Queue: ${metrics.pendingDocs} document(s) currently awaiting upload or review.`,
      `• Revenue Health: ${collectionRate}% collected (${fmtInr(metrics.totalCollected)} of ${fmtInr(metrics.totalBilled)} billed).`,
      topDest
        ? `• Top Demand Destination: ${topDest.country} (${topDest.count} enquiries/applications).`
        : `• Top Demand Destination: Not enough records yet.`,
      topSource
        ? `• Strongest Enquiry Channel: ${topSource.source} (${topSource.count} leads).`
        : `• Strongest Enquiry Channel: Not enough records yet.`,
    ];
    return lines.join("\n");
  }

  // suggestions / forecast / fallback for ask
  const actions: string[] = [];
  if (metrics.staleUncontactedLeads48h > 0) {
    actions.push(
      `Contact the ${metrics.staleUncontactedLeads48h} lead(s) waiting over 48 hours first — faster first contact directly improves conversions.`
    );
  }
  if (metrics.overdueTasks > 0) {
    actions.push(
      `Clear ${metrics.overdueTasks} overdue follow-up task(s) before taking on new calls to keep pipeline momentum.`
    );
  }
  if (metrics.conditionalOffers > 0 && metrics.pendingDocs > 0) {
    actions.push(
      `You have ${metrics.conditionalOffers} conditional offer(s) and ${metrics.pendingDocs} pending document(s) — prioritize clearing conditions to unlock deposits.`
    );
  }
  if (metrics.overdueInvoicesCount > 0) {
    actions.push(
      `Follow up on ${metrics.overdueInvoicesCount} overdue invoice(s) to recover part of your ${fmtInr(metrics.totalOutstanding)} outstanding balance.`
    );
  }
  if (topDest) {
    actions.push(
      `Demand signal: ${topDest.country} leads your pipeline (${topDest.count}). Keep updated intakes and shortlists ready for ${topDest.country}.`
    );
  }
  if (actions.length === 0) {
    actions.push(
      `Operations look clean right now. Keep checking incoming enquiries daily and maintain follow-ups on active applications.`
    );
  }

  const heading =
    mode === "ask" && question?.trim()
      ? `Instant Data Answer (for "${question.trim().slice(0, 60)}")`
      : `Next-Step Suggestions & Forecast`;

  return [heading, ...actions.map((a, i) => `${i + 1}. ${a}`)].join("\n");
}
