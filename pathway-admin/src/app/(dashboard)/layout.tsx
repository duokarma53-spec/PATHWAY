import { Sidebar } from "@/components/layout/sidebar"
import { Topbar } from "@/components/layout/topbar"
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav"
import { MobileInstallGate } from "@/components/pwa/install-prompt"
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
      <div className="relative flex h-screen overflow-hidden bg-[var(--ds-bg)] text-[var(--ds-text)]">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden min-w-0">
          <Topbar />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6 min-w-0 custom-scrollbar">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Service worker & PWA install prompts (dashboard only) */}
      <PwaRegister />
      <MobileInstallGate />

      {/* Real-time Lead Listener with Audio & Toast Alerts */}
      <LeadNotificationListener />
      </LocalVaultProvider>
    </SidebarProvider>
  )
}
