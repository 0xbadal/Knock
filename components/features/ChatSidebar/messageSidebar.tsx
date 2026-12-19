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
import { UserRoundPen } from "lucide-react"
import Image from "next/image"
import Link from 'next/link'
import { sidebarIcons } from "../../types/icons"
import { Spinner } from "../../ui/spinner"
import { MessageSidebarProps } from "@/components/types/props"
import { SidebarUserAvatar } from "./buttons/sidebarUserAvatar"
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
  isConnected,
  ...props
}: MessageSidebarProps) {

  return (
    <Sidebar
      collapsible="icon"
      className="overflow-hidden *:data-[sidebar=sidebar]:flex-row *:data-[sidebar=sidebar]:gap-3 *:data-[sidebar=sidebar]:bg-transparent *:data-[sidebar=sidebar]:p-3 group-data-[side=left]:border-r-0"
      {...props}
    >
      {/* Icon rail — its own floating card */}
      <Sidebar
        collapsible="none"
        className="w-[68px]! shrink-0 overflow-hidden rounded-[22px] bg-card shadow-sm ring-1 ring-border/70"
      >
        <SidebarHeader className="items-center p-0 pt-3">
          <SidebarMenu>
            <SidebarMenuItem className="flex justify-center">
              <SidebarMenuButton
                size="lg"
                className="size-12 justify-center rounded-full p-0 hover:bg-transparent active:bg-transparent"
                render={<Link href="/" aria-label="Knock home" />}
              >
                <Image
                  src="/kawaii-cat-logo.png"
                  alt="Knock"
                  width={48}
                  height={48}
                  priority
                  className="size-12 rounded-full"
                />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="items-center px-0 pt-4 pb-2">
          <SidebarMenu className="items-center gap-1.5">
            {sidebarIcons.navMain.map((item) => (
              <SidebarMenuItem key={item.title} className="flex justify-center">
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
                  className="size-11 justify-center rounded-2xl p-0 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-primary [&>svg]:size-5"
                >
                  {item.icon}
                  <span className="sr-only">{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
          <NavSecondary items={sidebarIcons.navSecondary} className="mt-auto px-0" />
        </SidebarContent>

        <SidebarFooter className="items-center gap-2 p-0 pb-3">
          {userData ? <SidebarUserAvatar user={userData} /> : <span className="flex size-9 items-center justify-center text-muted-foreground"><UserRoundPen size={18} /></span>}
        </SidebarFooter>
      </Sidebar>

      {/* Conversation list — its own floating card */}
      <Sidebar collapsible="none" className="hidden min-w-0 flex-1 flex-col overflow-hidden rounded-[22px] bg-card shadow-sm ring-1 ring-border/70 md:flex">
        {/* This section shows the sidebar navMain icons */}
        <SidebarHeader className="gap-4 px-5 pt-5 pb-2">
          <div className="flex w-full items-center justify-between">
            <div className="text-xl font-semibold tracking-tight text-foreground">
              {activeItem?.title}
            </div>
          </div>
          <SidebarInput
            placeholder="Search and connect..."
            className="h-11 rounded-full border-0 bg-muted px-4 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/30"
            onChange={() => { }}
          />
        </SidebarHeader>
        {/* This section shows the sidbar users chat history */}
        <SidebarContent>
          <SidebarGroup className="p-0">
            <SidebarGroupContent className="flex flex-col gap-1 px-3 pb-3">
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
                      "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm leading-tight transition-colors",
                      "hover:bg-sidebar-accent/70",
                      isSelected && "bg-sidebar-accent hover:bg-sidebar-accent",
                    )}
                  >
                    <Avatar className="size-11 shrink-0 rounded-2xl">
                      <AvatarImage
                        src={contact.toUserAvatar}
                        alt={contact.toUsername}
                        className="rounded-2xl object-cover"
                      />
                      <AvatarFallback className="rounded-2xl bg-primary text-sm font-semibold text-primary-foreground">
                        {contact.toUsername?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                      <div className="flex w-full items-center gap-2">
                        <span className="truncate font-semibold text-foreground">{contact.toUsername}</span>
                        {contact.lastMessageAt && (
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                            {new Date(contact.lastMessageAt).toLocaleDateString('en-US', {
                              month: 'short', day: 'numeric', year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                      <div className="flex w-full items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                          {contact.lastMessage || "No messages yet"}
                        </span>
                        {contact.unreadCount > 0 && (
                          <span
                            className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-none text-primary-foreground"
                            aria-label={`${contact.unreadCount} unread ${contact.unreadCount === 1 ? 'message' : 'messages'}`}
                          >
                            {contact.unreadCount > 99 ? "99+" : contact.unreadCount}
                          </span>
                        )}
                      </div>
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
