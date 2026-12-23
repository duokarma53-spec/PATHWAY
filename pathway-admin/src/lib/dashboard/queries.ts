import { createClient } from "@/lib/supabase/server";

export async function getDashboardData() {
  const supabase = await createClient();

  const [leadsRes, consultationsRes, appsRes, offersRes, recentLeadsRes, recentAuditRes, overdueTasksRes] =
    await Promise.all([
      supabase.from("leads").select("*", { count: "exact", head: true }),
      supabase
        .from("consultations")
        .select("*")
        .in("status", ["pending", "confirmed"])
        .order("preferred_date", { ascending: true })
        .limit(5),
      supabase.from("applications").select("*", { count: "exact", head: true }),
      supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .in("offer_status", ["conditional", "unconditional"]),
      supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(5),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(5),
      supabase
        .from("tasks")
        .select("*")
        .neq("status", "completed")
        .lt("due_date", new Date().toISOString())
        .order("due_date", { ascending: true })
        .limit(5),
    ]);

  return {
    kpis: {
      newLeads: leadsRes.count || 0,
      upcomingConsultations: consultationsRes.data?.length || 0,
      activeApplications: appsRes.count || 0,
      offers: offersRes.count || 0,
    },
    recentLeads: recentLeadsRes.data || [],
    upcomingConsultations: consultationsRes.data || [],
    recentActivity: recentAuditRes.data || [],
    priorities: {
      overdueTasks: overdueTasksRes.data || [],
    },
  };
}
