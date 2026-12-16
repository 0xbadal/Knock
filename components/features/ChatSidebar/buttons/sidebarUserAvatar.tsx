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
import { useEffect, useState } from "react"
import Link from "next/link"
import { ShareDialog } from "@/components/features/ChatSidebar/buttons/shareLink"
import { useUserLink } from "@/app/api/_handlers/data-handlers"
import { useLogout } from "@/app/api/_handlers/auth-handlers"
import { LogoutAskButton } from "./logoutButton"
import { NavUserProps } from "../interfaces"
import { auth } from "@/config/firebase"
import { signOut } from "firebase/auth"
import { cn } from "@/lib/utils"

/**
 * 
 * @dev User profile icon
 * @returns Sidebar icons
 */
export function SidebarUserAvatar({ user }: NavUserProps) {
  const { isMobile } = useSidebar();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const { handleUserLink } = useUserLink();
  const { handleLogoutSubmit } = useLogout();
  const [logout, setlogout] = useState(false);

  // The menu item only asks for confirmation; the dialog performs the logout.
  const requestLogout = () => setLogoutOpen(true);

  useEffect(() => {
    if (!logout) return
    signOut(auth).then(() => {
      // Sign-out successful.
    }).catch((error) => {
      if (process.env.NODE_ENV !== "production") {
        console.error("Failed to signout from phone verification", error);
      }
    });
  }, [logout]);

  const confirmLogout = async () => {
    setlogout(false);
    setLogoutOpen(false);
    const result = await handleLogoutSubmit("/login");
    setlogout(result ?? false);
  };

  const openShare = async () => {
    const link = await handleUserLink();
    setInviteUrl(link ?? "");
    setShareOpen(true);
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem className="flex justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className={cn(
                    "justify-center rounded-full p-0 transition-[width,background-color] duration-300 ease-out",
                    "hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground",
                    // Mobile keeps the full-width profile row from the sheet.
                    isMobile ? "w-full" : "w-10 h-10 hover:w-10"
                  )}
                />
              }
            >
              <Avatar className="h-9 w-9 rounded-full">
                <AvatarImage src={user.avatar} alt={user.username} className="rounded-full object-cover" />
                <AvatarFallback className="rounded-full">
                  {user.username.slice(0, 2).toUpperCase()}
                </AvatarFallback>
                <AvatarBadge className="bg-green-600 dark:bg-green-800" />
              </Avatar>
              <div className={cn("grid flex-1 text-left text-sm leading-tight", !isMobile && "hidden")}>
                <span className="truncate font-medium">{user.username}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDownIcon className={cn("ml-auto size-4", !isMobile && "hidden")} />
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

              <DropdownMenuItem onClick={requestLogout}>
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
      />

      {/* Logout pop up, render when user click on logout button */}
      <LogoutAskButton
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        onConfirmLogout={confirmLogout}
      />
    </>
  );
}
