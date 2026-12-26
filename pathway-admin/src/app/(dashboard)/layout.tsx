import { Sidebar } from "@/components/layout/sidebar"
import { Topbar } from "@/components/layout/topbar"
import { DashboardThemeShell } from "@/components/layout/dashboard-theme-shell"
import { PwaRegister } from "@/components/pwa/pwa-register"
import { LeadNotificationListener } from "@/components/realtime/lead-notification-listener"
import { SidebarProvider } from "@/contexts/sidebar-context"
import { LocalVaultProvider } from "@/lib/local-vault/vault-context"

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SidebarProvider>
      <LocalVaultProvider>
        <DashboardThemeShell>
          <Topbar />

          <div className="flex flex-1 min-h-0 overflow-hidden">
            <Sidebar />

            <main className="flex-1 overflow-y-auto px-4 md:px-6 pt-4 pb-10 min-w-0 custom-scrollbar">
              <PwaRegister />
              {children}
            </main>
          </div>
        </DashboardThemeShell>

        {/* Real-time Lead Listener with Audio & Toast Alerts */}
        <LeadNotificationListener />
      </LocalVaultProvider>
    </SidebarProvider>
  )
}
