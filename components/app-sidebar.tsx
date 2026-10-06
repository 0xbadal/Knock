"use client"

import * as React from "react"

import { NavUser } from "@/components/nav-user"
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
import { Switch } from "@/components/ui/switch"
import { InboxIcon, FileIcon, SendIcon, ArchiveXIcon, Trash2Icon, TerminalIcon, RefreshCwOff, UserRound, UserRoundPen } from "lucide-react"
import { UserInfo } from "../app/apis/users"
import Link from 'next/link'
import { useUserData } from "@/app/apis/handlers"

interface MessageStructure {
  username: string;
  email: string;
  To: string;
  date: Date;
  active: boolean;
  message: string;
}

const data = {
  navMain: [
    {
      title: "Inbox",
      url: "#",
      icon: (
        <InboxIcon
        />
      ),
      isActive: true,
    },
    {
      title: "Drafts",
      url: "#",
      icon: (
        <FileIcon
        />
      ),
      isActive: false,
    },
    {
      title: "Sent",
      url: "#",
      icon: (
        <SendIcon
        />
      ),
      isActive: false,
    },
    {
      title: "Junk",
      url: "#",
      icon: (
        <ArchiveXIcon
        />
      ),
      isActive: false,
    },
    {
      title: "Trash",
      url: "#",
      icon: (
        <Trash2Icon
        />
      ),
      isActive: false,
    },
  ],
}

export function AppSidebar({ ...props }) {
  const [activeItem, setActiveItem] = React.useState(data.navMain[0])
  const [messages, setMessages] = React.useState<MessageStructure[]>([]);
  const { setOpen } = useSidebar()
  const [user, setUser] = React.useState<UserInfo>();

  const { handleUserData } = useUserData();

  React.useEffect(() => {
    handleUserData().then((data) => {
      console.log("hello")
      if (data) setUser(data);
    }).catch(console.error);
  }, []);

  React.useEffect(() => {
    handleUserData().then((data) => {
      if (data) setMessages(data.messages)
    }).catch(console.error)
  }, []);

  return (
    <Sidebar
      collapsible="icon"
      className="overflow-hidden *:data-[sidebar=sidebar]:flex-row"
      {...props}
    >
      {/* This is the first sidebar */}
      {/* We disable collapsible and adjust width to icon. */}
      {/* This will make the sidebar appear as icons. */}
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
                render={<Link href="#" />}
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
                {data.navMain.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={{
                        children: item.title,
                        hidden: false,
                      }}
                      onClick={async () => {
                        setActiveItem(item);
                        messages.slice(0, Math.max(5, Math.floor(Math.random() * 10) + 1));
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
        </SidebarContent>
        <SidebarFooter>
          {user ? <NavUser user={user} /> : <span> <UserRoundPen size={18} /></span>}
        </SidebarFooter>
      </Sidebar>

      {/* This is the second sidebar */}
      {/* We disable collapsible and let it fill remaining space */}
      <Sidebar collapsible="none" className="hidden flex-1 md:flex">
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
          <SidebarInput placeholder="Type to search..." />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-0">
            <SidebarGroupContent>
                {messages?.map((msg) => (
                <Link href="#" key={msg.email} className="...">
                  <div className="flex w-full items-center gap-2">
                    <span>{msg.username}</span>
                    <span className="ml-auto text-xs">
                      {msg.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>                     </div>
                  <span className="font-medium">{msg.To}</span>
                  <span className="line-clamp-2 w-65 text-xs whitespace-break-spaces">
                    {msg.message}
                  </span>
                </Link>
              ))}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </Sidebar>
  )
}
