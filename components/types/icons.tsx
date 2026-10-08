import { Copy, CornerUpRight, FileText, InboxIcon, LifeBuoy, Link, MessageCircleOff, MessagesCircle, PhoneIncoming, Send, Settings2, Trash2 } from "lucide-react";

/**
 * @dev Navbar Icons.
 */
export const NavIcons = [
  [
    {
      label: "Customize Page",
      icon: Settings2,
    },
    {
      label: "Turn into wiki",
      icon: FileText,
    },
  ],
  [
    {
      label: "Copy Link",
      icon: Link,
    },
    {
      label: "Duplicate",
      icon: Copy,
    },
    {
      label: "Move to",
      icon: CornerUpRight,
    },
    {
      label: "Move to Trash",
      icon: Trash2,
    },
  ],
]

export const NavComponents: { title: string; href: string; description: string }[] = [
  {
    title: "Login",
    href: "/login",
    description: "Sign in to your Knock account.",
  },
  {
    title: "Sign up",
    href: "/signup",
    description: "Create a new account and start knocking.",
  },
  {
    title: "Forgot password",
    href: "/forget-password",
    description: "Reset the password on your account.",
  },
]

/**
 * @dev sidebar Icons.
 */

export const sidebarIcons = {
  navMain: [
    {
      title: "Chats",
      url: "#",
      icon: (
        <InboxIcon
        />
      ),
      isActive: true,
    },
    // users status videos section
    {
      title: "Updates", 
      url: "#",
      icon: (
        <MessageCircleOff
        />
      ),
      isActive: false,
    },
    {
      title: "Communities",
      url: "#",
      icon: (
        <MessagesCircle
        />
      ),
      isActive: false,
    },
    {
      title: "Calls",
      url: "#",
      icon: (
        <PhoneIncoming
        />
      ),
      isActive: false,
    },
  ],
  navSecondary: [
    {
      title: "Support",
      url: "#",
      icon: LifeBuoy,
    },
    {
      title: "Feedback",
      url: "#",
      icon: Send,
    },
  ],
}
