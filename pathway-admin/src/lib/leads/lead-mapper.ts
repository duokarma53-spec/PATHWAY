import type { Lead } from "@/lib/crm-types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error";
import { toIstDateKey } from "@/lib/date-time";

export const LEAD_STATUS_DB_TO_UI: Record<string, Lead["status"]> = {
  new: "New",
  contacted: "Contacted",
  counselling_scheduled: "Counselling Scheduled",
  counselling_done: "Counselling Completed",
  counselling_completed: "Counselling Completed",
  interested: "Interested",
  application_started: "Application Started",
  converted: "Converted to Student",
  enrolled: "Converted to Student",
  not_interested: "Not Interested",
  lost: "Lost",
};

export const LEAD_STATUS_UI_TO_DB: Record<Lead["status"], string> = {
  New: "new",
  Contacted: "contacted",
  "Counselling Scheduled": "counselling_scheduled",
  "Counselling Completed": "counselling_done",
  Interested: "interested",
  "Application Started": "application_started",
  "Converted to Student": "converted",
  "Not Interested": "not_interested",
  Lost: "lost",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDbLeadToLead(row: any, codePrefix: "LD" | "WEB" = "LD"): Lead {
  const codeNum = row.id
    ? String(row.id).replace(/-/g, "").substring(0, 4).toUpperCase()
    : row.phone
    ? String(row.phone).slice(-4)
    : "1001";
  const nameParts = (row.full_name || "Prospective Student").trim().split(/\s+/);
  const firstName = nameParts[0] || "Prospective";
  const lastName = nameParts.slice(1).join(" ") || "Student";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let meta: Record<string, any> = {};
  if (row.notes && typeof row.notes === "string" && row.notes.trim().startsWith("{")) {
    try {
      meta = JSON.parse(row.notes);
    } catch {
      // not JSON metadata
    }
  }

  let sourceUI: Lead["leadSource"] = "Other";
  const rawSource = (row.lead_source || "").toLowerCase();
  if (rawSource.includes("whatsapp")) sourceUI = "WhatsApp";
  else if (rawSource.includes("instagram") || rawSource.includes("social")) sourceUI = "Instagram";
  else if (rawSource.includes("referral")) sourceUI = "Referral";
  else if (rawSource.includes("walk")) sourceUI = "Walk-in";
  else if (rawSource.includes("phone") || rawSource.includes("call")) sourceUI = "Phone";
  else if (rawSource.includes("website") || rawSource.includes("google") || rawSource.includes("fair") || rawSource.includes("seo")) {
    sourceUI = "Website";
  }

  const rawStatus = (row.status || "new").toLowerCase().trim();
  const statusUI = LEAD_STATUS_DB_TO_UI[rawStatus] || "New";

  const rawPriority = (row.priority || "medium").toLowerCase().trim();
  const priorityUI: Lead["priority"] =
    rawPriority === "urgent"
      ? "Urgent"
      : rawPriority === "high"
      ? "High"
      : rawPriority === "low"
      ? "Low"
      : "Medium";

  const destMap: Record<string, string> = {
    UK: "United Kingdom",
    USA: "United States",
    CA: "Canada",
    AUS: "Australia",
    Canada: "Canada",
    Australia: "Australia",
    Germany: "Germany",
    Ireland: "Ireland",
    "New Zealand": "New Zealand",
    "Dubai/UAE": "Dubai / UAE",
  };
  const destination = destMap[row.destination] || row.destination || "United Kingdom";

  return {
    id: row.id,
    leadCode: `${codePrefix}-${codeNum}`,
    firstName,
    lastName,
    name: row.full_name || `${firstName} ${lastName}`,
    email: row.email || "",
    phone: row.phone || "",
    dob: meta.dob || row.dob || "",
    city: row.city || meta.city || "",
    country: row.country || "India",
    preferredDestination: destination,
    course: row.course || meta.course || "Higher Education",
    intake: row.intake || meta.intake || "Upcoming Intake",
    qualification: row.qualification || meta.qualification || "Graduate",
    institution: meta.institution || "",
    gpaOrScore: row.grade || meta.grade || "",
    englishTest: meta.english_test || "",
    englishScore: meta.english_score || "",
    studyLevel: meta.study_level || "",
    budget: meta.budget || "",
    status: statusUI,
    priority: priorityUI,
    leadSource: sourceUI,
    assignedCounsellor: row.profiles?.full_name || "Owner",
    createdDate: row.created_at
      ? toIstDateKey(row.created_at)
      : toIstDateKey(new Date()),
    lastContacted: row.last_contacted_at
      ? toIstDateKey(row.last_contacted_at)
      : "Pending first contact",
    nextFollowUp: row.next_followup_at
      ? toIstDateKey(row.next_followup_at)
      : "To be scheduled",
    notesCount: row.message ? 1 : 0,
    message: row.message || "",
    notes: row.notes || row.message || "",
  };
}

export async function convertLeadToStudentRecord(
  supabase: SupabaseClient,
  lead: Lead,
  overrideEmail?: string
): Promise<{ studentId: string; alreadyExisted: boolean }> {
  const cleanEmail = (overrideEmail ?? lead.email ?? "").trim();
  if (!cleanEmail || cleanEmail === "Not specified" || !cleanEmail.includes("@")) {
    throw new Error("A valid email address is required to convert a lead to a student record.");
  }

  // Check if a student is already linked to this lead or uses the same email
  const { data: existingByLead } = await supabase
    .from("students")
    .select("id")
    .eq("lead_id", lead.id)
    .maybeSingle();

  let studentId = existingByLead?.id as string | undefined;
  let alreadyExisted = Boolean(studentId);

  if (!studentId) {
    const { data: existingByEmail } = await supabase
      .from("students")
      .select("id, lead_id, first_name, last_name")
      .eq("email", cleanEmail)
      .maybeSingle();
    if (existingByEmail?.id) {
      if (existingByEmail.lead_id && existingByEmail.lead_id !== lead.id) {
        const existingName = `${existingByEmail.first_name || ""} ${
          existingByEmail.last_name || ""
        }`.trim() || "another student";
        throw new Error(
          `Email "${cleanEmail}" is already used by ${existingName}. Update this lead's email before converting.`
        );
      }
      studentId = existingByEmail.id;
      alreadyExisted = true;
    }
  }

  if (!studentId) {
    const { data: insertedStudent, error: insertError } = await supabase
      .from("students")
      .insert([
        {
          lead_id: lead.id,
          first_name: lead.firstName || lead.name.split(" ")[0] || "Student",
          last_name: lead.lastName || lead.name.split(" ").slice(1).join(" ") || "-",
          email: cleanEmail,
          phone: lead.phone && lead.phone !== "Not specified" ? lead.phone : null,
          city: lead.city || null,
          country: lead.country || "India",
          grade_level: lead.qualification && lead.qualification !== "Not specified" ? lead.qualification : null,
          current_institution: lead.institution || null,
          academic_score: lead.gpaOrScore || null,
          english_test_score: lead.englishScore || lead.englishTest || null,
          career_goals: lead.course || null,
          target_country: lead.preferredDestination || null,
          target_intake: lead.intake || null,
          status: "active",
          notes: lead.message || null,
        },
      ])
      .select("id")
      .single();

    if (insertError || !insertedStudent) {
      throw new Error(toFriendlyErrorMessage(insertError, "Failed to create student record."));
    }
    studentId = insertedStudent.id;
  }

  const { error: leadUpdateError } = await supabase
    .from("leads")
    .update({
      status: "converted",
      email: cleanEmail,
      last_contacted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", lead.id);

  if (leadUpdateError) {
    throw new Error(
      toFriendlyErrorMessage(
        leadUpdateError,
        "Student created, but failed to update lead status."
      )
    );
  }

  // Record conversion milestone on timeline (best-effort after conversion)
  await supabase.from("lead_timeline").insert([
    {
      lead_id: lead.id,
      stage: "Converted",
      title: "Converted to Enrolled Student Profile",
      description: `Student profile created in CRM directory (${cleanEmail}).`,
      actor_name: "Owner",
      completed: true,
    },
  ]);

  return { studentId: studentId!, alreadyExisted };
}

/**
 * Keeps public.tasks and the CRM Calendar in sync whenever a lead's
 * next_followup_at date is set, changed, or cleared.
 */
export async function syncLeadFollowupTask(
  supabase: SupabaseClient,
  input: {
    leadId: string;
    leadName: string;
    dueDateIso: string | null;
    priority?: string | null;
  }
): Promise<void> {
  const { leadId, leadName, dueDateIso, priority } = input;
  if (!leadId) return;

  const { data: existingTasks } = await supabase
    .from("tasks")
    .select("id, status, category")
    .eq("lead_id", leadId)
    .eq("category", "follow_up")
    .neq("status", "completed")
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(5);

  const primaryTask = existingTasks?.[0];

  if (!dueDateIso) {
    if (primaryTask?.id) {
      await supabase
        .from("tasks")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", primaryTask.id);
    }
    return;
  }

  const normalizedPriority = ["low", "medium", "high", "urgent"].includes(
    String(priority || "").toLowerCase()
  )
    ? String(priority).toLowerCase()
    : "medium";

  if (primaryTask?.id) {
    await supabase
      .from("tasks")
      .update({
        title: `Follow up with ${leadName}`,
        due_date: dueDateIso,
        priority: normalizedPriority,
        status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", primaryTask.id);
  } else {
    await supabase.from("tasks").insert([
      {
        lead_id: leadId,
        title: `Follow up with ${leadName}`,
        description: "Scheduled next follow-up from lead profile.",
        category: "follow_up",
        priority: normalizedPriority,
        due_date: dueDateIso,
        status: "pending",
      },
    ]);
  }
}
