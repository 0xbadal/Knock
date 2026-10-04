"use client"

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"

import * as React from "react"
import { EllipsisVertical, CircleAlertIcon, CircleCheckIcon, CircleDashedIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

export default function Navbar() {
  const pathname = usePathname()

  if (pathname === "/chat") {
    return (
      <div>
        <nav className="nav-bar">
          <ul>
            <EllipsisVertical />
          </ul>
        </nav>
      </div>
    )
  }

  return <NavigationMenuDemo />
}

export function SiteNavbar() {
  const pathname = usePathname()

  if (pathname === "/chat") return null

  return <NavigationMenuDemo />
}

const components: { title: string; href: string; description: string }[] = [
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

export function NavigationMenuDemo() {
  return (
    <NavigationMenu>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Navigate</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="w-96">
              <ListItem href="/" title="Home">
                Welcome page of Knock.
              </ListItem>
              <ListItem href="/dashboard" title="Dashboard">
                Overview of your chats and activity.
              </ListItem>
              <ListItem href="/chat" title="Chat">
                Open a conversation and start messaging.
              </ListItem>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem className="hidden md:flex">
          <NavigationMenuTrigger>Account</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid w-[400px] gap-2 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
              {components.map((component) => (
                <ListItem
                  key={component.title}
                  title={component.title}
                  href={component.href}
                >
                  {component.description}
                </ListItem>
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuTrigger>With Icon</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid w-[200px]">
              <li>
                <NavigationMenuLink render={<Link href="/dashboard" className="flex-row items-center gap-2"><CircleAlertIcon />Dashboard</Link>} />
                <NavigationMenuLink render={<Link href="/chat" className="flex-row items-center gap-2"><CircleDashedIcon />Chat</Link>} />
                <NavigationMenuLink render={<Link href="/login" className="flex-row items-center gap-2"><CircleCheckIcon />Login</Link>} />
              </li>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

function ListItem({
  title,
  children,
  href,
  ...props
}: React.ComponentPropsWithoutRef<"li"> & { href: string }) {
  return (
    <li {...props}>
      <NavigationMenuLink render={<Link href={href}><div className="flex flex-col gap-1 text-sm">
          <div className="leading-none font-medium">{title}</div>
          <div className="line-clamp-2 text-muted-foreground">{children}</div>
        </div></Link>} />
    </li>
  )
}
