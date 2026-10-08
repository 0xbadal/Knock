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
import { Switch } from "@/components/ui/switch"
import { TerminalIcon, UserRoundPen } from "lucide-react"
import Link from 'next/link'
import { useUserData } from "@/app/apis/handlers"
import { NavSecondary } from "../Nav-bar/navbar-layout"
import * as types from "@/components/types/interfaces"
import { sidebarIcons } from "../types/icons"
import { NavUserWrapper } from "../Nav-bar/navWrapper"

const data2 = {
 Chats: [
    {
      username: "Bob", // from
      email: "Bob@example.com",
      To: "Alice", // to
      date: new Date,
      active: true, // active account
      message:[
        "Hi team, just a reminder about our meeting tomorrow at 10 AM.\nPlease come prepared with your project updates.",
        "good morning", "Hello Alice"
      ]
      },
    {
      username: "Alice",
      email: "Alice@example.com",
      To: "Bob",
      date: new Date,
      active: true,
      message:[
        "Hi team, just a reminder about our meeting tomorrow at 10 AM",
      ]
      },
  ],
} 

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const [activeItem, setActiveItem] = React.useState(sidebarIcons.navMain[0])
  const [messages, setMessages] = React.useState<types.MessageStructure[]>(data2.Chats);
  const [user, setUser] = React.useState<types.UserInfo>();
  const { setOpen } = useSidebar()
  const { handleUserData } = useUserData();

  React.useEffect(() => {
    handleUserData().then((data) => {
      if (data) setUser(data);
    }).catch(console.error);
  }, []);

  React.useEffect(() => {
    handleUserData().then((data) => {
      if (data) setMessages(data.messages)
      console.log(data?.messages)
    }).catch(console.error);
  }, []);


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
          <SidebarInput placeholder="Type to search..." />
        </SidebarHeader>
        {/* This section shows the sidbar users chat history */}
        <SidebarContent>
          <SidebarGroup className="px-2">
            <SidebarGroupContent>
              {messages.map((msg) => (
                <Link
                  href="#"
                  key={msg.email}
                  className="flex flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  <div className="flex w-full items-center gap-2">
                    <span>{msg.To}</span>{" "}
                    <span className="ml-auto text-xs">
                      {msg.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                  <span className="font-medium">{msg.active}</span>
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
