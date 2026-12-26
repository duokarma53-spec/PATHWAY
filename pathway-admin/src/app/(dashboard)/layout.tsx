import { Sidebar } from "@/components/layout/sidebar"
import { Topbar } from "@/components/layout/topbar"
import { DashboardThemeShell } from "@/components/layout/dashboard-theme-shell"
import { RightSummarySidebar } from "@/components/layout/right-summary-sidebar"
import { PwaRegister } from "@/components/pwa/pwa-register"
import { LeadNotificationListener } from "@/components/realtime/lead-notification-listener"
import { SidebarProvider } from "@/contexts/sidebar-context"
import { RightSidebarProvider } from "@/contexts/right-sidebar-context"
import { LocalVaultProvider } from "@/lib/local-vault/vault-context"

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SidebarProvider>
      <RightSidebarProvider>
        <LocalVaultProvider>
          <DashboardThemeShell>
            <div className="flex flex-1 flex-col items-center min-h-0 w-full px-2 sm:px-3 lg:px-5 pt-2 pb-2.5 sm:pt-2.5 sm:pb-3 gap-2 sm:gap-2.5 overflow-hidden">
              {/* Centered Floating Top Capsule Toolbar */}
              <Topbar />

              {/* Centered Floating Horizontal Body: Left Capsule + Main Glass Shell */}
              <div className="flex flex-1 items-stretch min-h-0 w-full max-w-[1540px] gap-3.5 overflow-hidden">
                <Sidebar />

                <div className="glass-shell flex flex-1 min-w-0 min-h-0 overflow-hidden">
                  {/* Subtle internal radial ambient light wash for real glass refraction */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0"
                    style={{
                      background:
                        "radial-gradient(ellipse at 18% 6%, rgba(255, 250, 238, 0.38), transparent 54%), radial-gradient(ellipse at 76% 92%, rgba(193, 181, 166, 0.22), transparent 58%)",
                    }}
                  />

                  <main className="relative z-[2] flex-1 overflow-y-auto px-3.5 py-4 sm:px-5 sm:py-5 lg:px-7 lg:py-6 min-w-0 custom-scrollbar">
                    <PwaRegister />
                    {children}
                  </main>

                  <RightSummarySidebar />
                </div>
              </div>
            </div>
          </DashboardThemeShell>

          {/* Real-time Lead Listener with Audio & Toast Alerts */}
          <LeadNotificationListener />
        </LocalVaultProvider>
      </RightSidebarProvider>
    </SidebarProvider>
  )
}
