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
import { cn } from "@/lib/utils"
import { AnimatedThemeToggle } from "@/components/ui/animated-theme-toggle"

export function SidebarNav() {
  const { selectedContact } = useChat()

  return (
    <>
      {selectedContact &&
        <header className="sticky top-0 flex shrink-0 items-center gap-2 bg-chat/95 px-4 pt-3 backdrop-blur supports-[backdrop-filter]:bg-chat/80">
          <SidebarGapSpacer />
          <div className="min-w-0 flex-1">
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
    // One long capsule spans the header, from the contact chip to the ⋯ menu.
    <div className="-mr-1 -ml-4 flex h-[52px] items-center gap-3 rounded-xl bg-card py-1 pr-2 pl-1.5 text-sm shadow-sm ring-1 ring-border/70 md:-ml-6">
      {/* Contact stack horizontal & overlapping so the header keeps its height */}
      <NavbarContactInfo isMobile={isMobile} />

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
              className="ml-auto h-8 w-8 rounded-lg text-muted-foreground transition-colors duration-200 hover:translate-y-0 hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent dark:hover:text-accent-foreground hover:brightness-100 hover:shadow-none data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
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
    <SidebarGroup {...props} className={cn("items-center p-0", props.className)}>
      <SidebarGroupContent>
        <SidebarMenu className="items-center gap-1.5">
          {items.map((item) => (
            <SidebarMenuItem key={item.title} className="flex justify-center">
              <SidebarMenuButton
                size="sm"
                tooltip={{ children: item.title, hidden: false }}
                render={<a href={item.url} aria-label={item.title} />}
                // Match the nav rail's tiles so the rail reads as one column.
                className="size-11 justify-center rounded-2xl p-0 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&>svg]:size-5"
              >
                <item.icon />
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          {/* Theme toggle lives with the rail icons now; the footer is the
              profile's capsule dock. */}
          <SidebarMenuItem className="flex justify-center">
            <AnimatedThemeToggle className="size-11 rounded-2xl border-transparent bg-transparent text-muted-foreground shadow-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-none dark:border-transparent dark:bg-transparent" />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
