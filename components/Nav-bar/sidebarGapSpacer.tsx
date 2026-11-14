"use client"

import { useSidebar } from "@/components/ui/sidebar"

/**
 * Reserves the horizontal space the desktop sidebar currently occupies.
 *
 * The built-in `sidebar-gap` inside <Sidebar> only sits next to the page
 * *content* (it's rendered inside the page body), so a <header> rendered
 * inside <SidebarInset> slides underneath the `fixed … z-10` sidebar and its
 * items become invisible. Putting this spacer first in the header shifts the
 * whole header clear of the sidebar, and it tracks open/collapsed state.
 */
export function SidebarGapSpacer() {
  const { state, isMobile } = useSidebar()

  // On mobile the sidebar is an overlay Sheet — reserve nothing.
  if (isMobile) return null

  return (
    <div
      aria-hidden
      className="hidden shrink-0 md:block"
      style={{
        width:
          state === "expanded"
            ? "var(--sidebar-width)"
            : "var(--sidebar-width-icon)",
      }}
    />
  )
}
