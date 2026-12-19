import * as React from "react"
import { UserProvider } from "@/app/api/_providers/user-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ContactProvider } from "@/app/api/_providers/contact-provider"
import { SidebarDataProvider } from "@/app/api/_providers/sidebar-provider"

// One shell for the signed-in routes (/chat, /settings, …): app sidebar +
// inset frame. Each page renders its own header and content inside it.
// UserProvider fetches `/userdata` once and feeds the sidebar + pages.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <ContactProvider>
        <SidebarDataProvider>
          <SidebarProvider
            style={
              {
                "--sidebar-width": "430px",
                "--sidebar-width-icon": "72px",
              } as React.CSSProperties
            }
          >
            <SidebarInset className="h-svh min-h-0 overflow-y-auto scrollbar-gutter-stable">{children}</SidebarInset>
          </SidebarProvider>
        </SidebarDataProvider>
      </ContactProvider>
    </UserProvider>
  );
}
