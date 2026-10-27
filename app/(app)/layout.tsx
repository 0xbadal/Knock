import * as React from "react"
import { AppSidebar } from "@/components/layout/sidebar-layout"
import { UserProvider } from "@/app/api/_providers/user-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ContactProvider } from "@/app/api/_providers/contact-provider"

// One shell for the signed-in routes (/chat, /settings, …): app sidebar +
// inset frame. Each page renders its own header and content inside it.
// UserProvider fetches `/userdata` once and feeds the sidebar + pages.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <ContactProvider>
        <SidebarProvider
          style={
            {
              "--sidebar-width": "350px",
            } as React.CSSProperties
          }
        >
          <AppSidebar />
          <SidebarInset>{children}</SidebarInset>
        </SidebarProvider>
      </ContactProvider>
    </UserProvider>
  );
}
