"use client"

import * as React from "react"
import { Label } from "@/components/ui/label"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { TerminalIcon, UserRoundPen } from "lucide-react"
import Link from 'next/link'
import { useUser } from "@/app/api/_providers/user-provider"
import { NavSecondary } from "../../Nav-bar/navbar-layout"
import { sidebarIcons } from "../../types/icons"
import { NavUserWrapper } from "../../Nav-bar/navWrapper"
import { useSidebarDataProvider } from "@/app/api/_providers/sidebar-provider"
import { Spinner } from "../../ui/spinner"
import { UserSidebarData } from "../../types/interfaces"

type MessageSidebarProps = React.ComponentProps<typeof Sidebar> & {
  selectedContact: UserSidebarData | null;
  onSelectContact: React.Dispatch<React.SetStateAction<UserSidebarData | null>>;
};

/**
 * 
 * @dev Main sidebar layout of chat.
 * @dev Handle connnection between different UI components.
 */
export function MessageSidebar({
  selectedContact,
  onSelectContact,
  ...props
}: MessageSidebarProps) {
  const [activeItem, setActiveItem] = React.useState(sidebarIcons.navMain[0]);
  const { data: user } = useUser();
  const { setOpen } = useSidebar();
  const { loading, error, data, refresh } = useSidebarDataProvider();
  
  return (
    <Sidebar
    collapsible="icon"
    className="overflow-hidden *:data-[sidebar=sidebar]:flex-row"
    {...props}
    >
      <Sidebar
        collapsible="none"
        className="w-[calc(var(--sidebar-width-icon)+1px)]! border-r"
      >
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                className="md:h-8 md:p-0"
                render={<Link href="/" />}
              >
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <TerminalIcon className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">Knock</span>
                  <span className="truncate text-xs">Enterprise</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent className="px-1.5 md:px-0">
              <SidebarMenu>
                {sidebarIcons.navMain.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={{
                        children: item.title,
                        hidden: false,
                      }}
                      onClick={async () => {
                        setActiveItem(item);
                        setOpen(true);
                      }}
                      isActive={activeItem?.title === item.title}
                      className="px-2.5 md:px-2"
                    >
                      {item.icon}
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <NavSecondary items={sidebarIcons.navSecondary} className="mt-auto" />
        </SidebarContent>
        <SidebarFooter>
          {user ? <NavUserWrapper user={user} /> : <span> <UserRoundPen size={18} /></span>}
        </SidebarFooter>
      </Sidebar>

      <Sidebar collapsible="none" className="hidden flex-1 md:flex">
        {/* This section shows the sidebar navMain icons */}
        <SidebarHeader className="gap-3.5 border-b p-4">
          <div className="flex w-full items-center justify-between">
            <div className="text-base font-medium text-foreground">
              {activeItem?.title}
            </div>
            <Label className="flex items-center gap-2 text-sm">
              <span>Unreads</span>
              <Switch className="shadow-none" />
            </Label>
          </div>
          <SidebarInput placeholder="Type to search..." onChange={() => { }} />
        </SidebarHeader>
        {/* This section shows the sidbar users chat history */}
        <SidebarContent>
          <SidebarGroup className="px-2">
            <SidebarGroupContent>
              {loading && <Spinner />}
              {/* Use the array via .map */}
              {!loading && !error && data?.sidebarData.map((contact, index) => (
                <button
                key={index}
                onClick={ () => {onSelectContact(contact)} }
                className={`flex flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground 
                  ${contact.toUsername === selectedContact?.toUsername ? "bg-sidebar-accent" : ""}`}
                >
                  <div className="flex w-full items-center gap-2">
                      <Avatar>
                        <AvatarImage src={contact.toUserAvatar} alt={contact.toUsername} />
                        <AvatarFallback>
                          {contact.toUsername?.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                  <span className="font-medium">{contact.toUsername}</span>
                    <span className="ml-auto text-xs">
                      {new Date(contact.lastMessageAt).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })}
                    </span>
                  </div>
                  <span className="line-clamp-2 w-65 text-xs whitespace-break-spaces">
                    {contact.lastMessage}
                  </span>
                </button>
              ))}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </Sidebar>
  );
}
