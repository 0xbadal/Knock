import * as React from "react"
import { AppSidebar } from "@/components/layout/sidebar-layout"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

// One shell for the signed-in routes (/chat, /settings, …): app sidebar +
// inset frame. Each page renders its own header and content inside it.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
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
  )
}
