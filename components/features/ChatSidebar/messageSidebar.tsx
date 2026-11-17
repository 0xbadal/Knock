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
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { TerminalIcon, UserRoundPen } from "lucide-react"
import Link from 'next/link'
import { sidebarIcons } from "../../types/icons"
import { Spinner } from "../../ui/spinner"
import { MessageSidebarProps } from "@/components/types/props"
import { SidebarUserAvatar } from "./Avatar/sidebarUserAvatar"
import { NavSecondary } from "./sidebarNavButtons"
import { InternetConnectivity } from "./sidbearConnection"
import { cn } from "@/lib/utils"

/**
 * 
 * @dev Main sidebar layout of chat.
 * @dev Handle connnection between different UI components.
 */
export function MessageSidebar({
  selectedContact,
  onSelectContact,
  userData,
  userSidebarData,
  sidebarLoading,
  activeItem,
  setActiveItem,
  setOpen,
  status,
  isConnected,
  ...props
}: MessageSidebarProps) {

  const visible = status === "Online"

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
          {userData ? <SidebarUserAvatar user={userData} /> : <span> <UserRoundPen size={18} /></span>}
        </SidebarFooter>
      </Sidebar>

      <Sidebar collapsible="none" className="hidden flex-1 md:flex">
        {/* This section shows the sidebar navMain icons */}
        <SidebarHeader className="gap-3.5 border-b p-4">
          <div className="flex w-full items-center justify-between">
            <div className="text-base font-medium text-foreground">
              {activeItem?.title}
            </div>
            {/* <Label className="flex items-center gap-2 text-sm">
              <span>Unreads</span>
              <Switch className="shadow-none" />
            </Label> */}
          </div>
          <SidebarInput placeholder="Type to search..." onChange={() => { }} />
        </SidebarHeader>
        {/* This section shows the sidbar users chat history */}
        <SidebarContent>
          <SidebarGroup className="p-0 pt-0.5">
            <SidebarGroupContent className="flex flex-col">
              {/* Connection prop, show when user isn't connected to internet */}
              {<InternetConnectivity isConnected={isConnected} />}
              {/* Spinner animation, show before loading the sidebar user contacts */}
              {sidebarLoading && <Spinner />}
              {/* Use the array via .map */}
              {!sidebarLoading && userSidebarData?.sidebarData.map((contact) => {
                const isSelected = contact.toUserId === selectedContact?.toUserId;

                return (
                  <button
                    key={contact.toUserId}
                    type="button"
                    onClick={() => { onSelectContact(contact) }}
                    aria-current={isSelected ? "true" : undefined}
                    className={cn(
                      "flex w-full items-start gap-3 border-b px-4 py-3 text-left text-sm leading-tight transition-colors last:border-b-0",
                      "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      isSelected && "bg-sidebar-accent text-sidebar-accent-foreground",
                    )}
                  >
                    <Avatar className="size-11 shrink-0">
                      <AvatarImage src={contact.toUserAvatar} alt={contact.toUsername} />
                      <AvatarFallback>
                        {contact.toUsername?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                      <div className="flex w-full items-center gap-2">
                        <span className="truncate font-medium">{contact.toUsername}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {new Date(contact.lastMessageAt).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', year: 'numeric',
                          })}
                        </span>
                      </div>
                      {visible ? (
                        <span className="self-start truncate text-xs text-muted-foreground">{status}</span>
                      ) : (
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {contact.lastMessage}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </Sidebar>
  );
}
