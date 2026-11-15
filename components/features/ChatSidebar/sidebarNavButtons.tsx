"use client"

import {
  LucideIcon,
  MoreHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import * as React from "react"
import { NavIcons } from "../../types/icons"
import { useUserContactInfo } from "@/app/api/_providers/contact-provider"
import { NavbarContactInfo } from "../../Nav-bar/navbarContactInfo"
import { useIsMobile } from "@/hooks/use-mobile"
import { SidebarGapSpacer } from "@/components/Nav-bar/sidebarGapSpacer"
import { useChat } from "@/app/api/_providers/chat-provider"

export function SidebarNav() {
  const { selectedContact } = useChat()

  return (
    <>
      {selectedContact &&
        <header className="sticky top-0 flex shrink-0 items-center gap-2 border-b bg-background p-4">
          <SidebarGapSpacer />
          <div className="min-w-0 flex-1 px-3">
            <NavActions />
          </div>
        </header>
      }
    </>
  )
}

/**
 * @dev Left side of the navbar: contact presence avatars, connection status
 * and the "more actions" popover.
 */
function NavActions() {
  const [isOpen, setIsOpen] = React.useState(false)
  // One-shot hint: shown for a few seconds once contacts exist, then gone.
  const [hintDismissed, setHintDismissed] = React.useState(false)
  const { userContactInfo } = useUserContactInfo()
  const contacts = userContactInfo ?? []
  const isMobile = useIsMobile();

  // Start the 3s countdown as soon as there is something to click.
  React.useEffect(() => {
    if (contacts.length === 0) return
    const timer = setTimeout(() => setHintDismissed(true), 3000)
    return () => clearTimeout(timer)
  }, [contacts.length])

  const hintVisible = !hintDismissed && contacts.length > 0

  return (
    <div className="flex w-full items-center gap-3 text-sm">
      {/* Contact stack horizontal & overlapping so the header keeps its height */}
      <NavbarContactInfo isMobile={isMobile} />

      {/* Timeout hint: lives IN the navbar row (not absolutely positioned),
          so it can never hang outside the header. Auto-hides after 3s,
          dismissed early on hover. The left arrow points at the avatars. */}
      {hintVisible && (
        <span
          role="status"
          className="relative hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-muted/60 px-2 py-1 text-[11px] font-medium text-muted-foreground shadow-sm before:absolute before:top-1/2 before:-left-[5px] before:size-2 before:-translate-y-1/2 before:rotate-45 before:border-y before:border-l before:border-border before:bg-muted/60 animate-in fade-in slide-in-from-left-1 duration-300 md:inline-flex"
        >
          Click here to get contact info
        </span>
      )}

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label="More actions"
              className="ml-auto h-8 w-8 rounded-lg text-muted-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
            >
              <MoreHorizontal className="size-4" />
            </Button>}
        >
        </PopoverTrigger>

        <PopoverContent
          className="w-56 overflow-hidden rounded-xl p-0"
          align="end"
          sideOffset={8}
        >
          <Sidebar collapsible="none" className="bg-transparent">
            <SidebarContent>
              {NavIcons.map((group) => (
                <SidebarGroup key={group[0].label} className="border-b last:border-none">
                  <SidebarGroupContent className="gap-0">
                    <SidebarMenu>
                      {group.map((item) => (
                        <SidebarMenuItem key={item.label}>
                          <SidebarMenuButton
                            onClick={() => setIsOpen(false)}
                            className="cursor-pointer"
                          >
                            <item.icon className="size-4 text-muted-foreground" />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              ))}
            </SidebarContent>
          </Sidebar>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * 
 * @dev Support and Feedback Icon of the sidebar.
 */
export function NavSecondary({
  items,
  ...props
}: {
  items: {
    title: string
    url: string
    icon: LucideIcon
  }[]
} & React.ComponentPropsWithoutRef<typeof SidebarGroup>) {
  return (
    <SidebarGroup {...props}>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                size="sm"
                tooltip={{ children: item.title, hidden: false }}
                render={<a href={item.url} aria-label={item.title} />}
              >
                <item.icon />
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
