"use client"

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { ChevronsUpDownIcon, BadgeCheckIcon, CreditCardIcon, LogOutIcon, Settings2, UserRoundPlus } from "lucide-react"
import { Dispatch, SetStateAction, useState } from "react"
import Link from "next/link"
import { ShareDialog } from "@/components/features/ChatSidebar/Avatar/shareLink"
import { useUserLink } from "@/app/api/_handlers/data-handlers"
import { useLogout } from "@/app/api/_handlers/auth-handlers"
import { LogoutAskButton } from "./Avatar/logoutButton"

export interface NavUserProps {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
  // isMobile: boolean
  // logoutOpen: boolean
  // setLogoutOpen: boolean
  // shareOpen: boolean
  // setShareOpen
}

/**
 * 
 * @dev User profile icon
 * @returns Sidebar icons
 */
export function SidebarUserAvatar({ user }: NavUserProps) {
  const { isMobile } = useSidebar();
  const [logoutOpen, setLogoutOpen] = useState<Dispatch<SetStateAction<boolean>> | boolean>(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const { handleUserLink } = useUserLink();
  const { handleLogoutSubmit } = useLogout();

  const openLogout = async () => {
    await handleLogoutSubmit("/login");
    setLogoutOpen(true);
  }

  const openShare = async () => {
    const link = await handleUserLink();
    setInviteUrl(link ?? "");
    setShareOpen(true);
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground md:h-8 md:p-0"
                />
              }
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={user.avatar} alt={user.username} />
                <AvatarFallback className="rounded-lg">
                  {user.username.slice(0, 2).toUpperCase()}
                </AvatarFallback>
                <AvatarBadge className="bg-green-600 dark:bg-green-800" />
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.username}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </DropdownMenuTrigger>

            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage src={user.avatar} alt={user.username} />
                      <AvatarFallback className="rounded-lg">
                        {user.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                      <AvatarBadge className="bg-green-600 dark:bg-green-800" />
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{user.username}</span>
                      <span className="truncate text-xs">{user.email}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem render={<Link href="/settings" />}>
                  <Settings2 />
                  Settings
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem render={<Link href="/profile" />}>
                  <BadgeCheckIcon />
                  Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={openShare}>
                  <CreditCardIcon />
                  Invite
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href={"/contacts"} />}>
                  <UserRoundPlus />
                  Contacts
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={openLogout}>
                <LogOutIcon />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      {/* Rendered outside the dropdown: closing the menu would unmount it. */}
      <ShareDialog
        url={inviteUrl}
        title="Invite"
        shareOpen={shareOpen}
        onOpenChange={setShareOpen}
        showTrigger={false}
        isMobile={isMobile}
        copied={copied}
        setCopied={setCopied}
      />

      {/* Logout pop up, render when user click on logout button */}
      <LogoutAskButton
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        openLogout={openLogout}
      />
    </>
  );
}
