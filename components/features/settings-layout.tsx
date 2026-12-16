"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { AppearanceSettings } from "@/components/features/theme/appearance-settings"
import { WallpaperSettings } from "@/components/features/theme/wallpaper-settings"
import {
  BellIcon,
  ImageIcon,
  MenuIcon,
  HomeIcon,
  PaintbrushIcon,
  MessageCircleIcon,
  GlobeIcon,
  KeyboardIcon,
  CheckIcon,
  VideoIcon,
  LinkIcon,
  LockIcon,
  SettingsIcon,
  LayoutGridIcon,
} from "lucide-react"

export interface SettingsSection {
  slug: string
  name: string
  icon: React.ReactNode
  /** Optional one-liner under the section title. */
  description?: string
}

export const settingsSections: SettingsSection[] = [
  {
    slug: "notifications",
    name: "Notifications",
    icon: <BellIcon className="size-4 shrink-0" />,
  },
  {
    slug: "navigation",
    name: "Navigation",
    icon: <MenuIcon className="size-4 shrink-0" />,
  },
  {
    slug: "home",
    name: "Home",
    icon: <HomeIcon className="size-4 shrink-0" />,
  },
  {
    slug: "appearance",
    name: "Appearance",
    icon: <PaintbrushIcon className="size-4 shrink-0" />,
    description: "Pick a theme and the accent that colours the app.",
  },
  {
    slug: "wallpaper",
    name: "Wallpaper",
    icon: <ImageIcon className="size-4 shrink-0" />,
    description: "Choose the backdrop behind your conversations.",
  },
  {
    slug: "messages-media",
    name: "Messages & media",
    icon: <MessageCircleIcon className="size-4 shrink-0" />,
  },
  {
    slug: "language-region",
    name: "Language & region",
    icon: <GlobeIcon className="size-4 shrink-0" />,
  },
  {
    slug: "accessibility",
    name: "Accessibility",
    icon: <KeyboardIcon className="size-4 shrink-0" />,
  },
  {
    slug: "mark-as-read",
    name: "Mark as read",
    icon: <CheckIcon className="size-4 shrink-0" />,
  },
  {
    slug: "audio-video",
    name: "Audio & video",
    icon: <VideoIcon className="size-4 shrink-0" />,
  },
  {
    slug: "connected-accounts",
    name: "Connected accounts",
    icon: <LinkIcon className="size-4 shrink-0" />,
  },
  {
    slug: "privacy-visibility",
    name: "Privacy & visibility",
    icon: <LockIcon className="size-4 shrink-0" />,
  },
  {
    slug: "advanced",
    name: "Advanced",
    icon: <SettingsIcon className="size-4 shrink-0" />,
  },
]

export function findSection(slug: string | null): SettingsSection | null {
  if (!slug) return null
  return settingsSections.find((section) => section.slug === slug) ?? null
}

const navItems = [
  { href: "/settings", slug: null, name: "Overview", icon: <LayoutGridIcon className="size-4 shrink-0" /> },
  ...settingsSections.map((section) => ({
    href: `/settings/${section.slug}`,
    slug: section.slug,
    name: section.name,
    icon: section.icon,
  })),
]

function SettingsNav({ active }: { active: SettingsSection | null }) {
  return (
    <>
      <nav
        aria-label="Settings sections"
        className="hidden w-56 shrink-0 flex-col gap-0.5 border-r p-4 md:flex"
      >
        {navItems.map((item) => {
          const isActive =
            item.slug === null ? active === null : active?.slug === item.slug
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isActive && "bg-accent font-medium text-accent-foreground"
              )}
            >
              {item.icon}
              <span className="truncate">{item.name}</span>
            </Link>
          )
        })}
      </nav>

      <nav
        aria-label="Settings sections"
        className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:hidden"
      >
        {navItems.map((item) => {
          const isActive =
            item.slug === null ? active === null : active?.slug === item.slug
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isActive && "bg-accent font-medium text-accent-foreground"
              )}
            >
              {item.icon}
              <span>{item.name}</span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}

export function SettingsShell({
  active,
  children,
}: {
  active: SettingsSection | null
  children: React.ReactNode
}) {
  return (
    <>
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-[orientation=vertical]:h-4"
        />
        <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/chat" />}>
                  Chats
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {active ? (
                  <BreadcrumbLink render={<Link href="/settings" />}>
                    Settings
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>Settings</BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {active && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{active.name}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <SettingsNav active={active} />
          <section className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            {children}
          </section>
        </div>
    </>
  )
}

function PlaceholderBlocks({ count = 6 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="aspect-video max-w-3xl rounded-xl bg-muted/50"
        />
      ))}
    </div>
  )
}

export function SettingsView({ slug }: { slug: string | null }) {
  const active = findSection(slug)

  if (slug && !active) {
    return (
      <SettingsShell active={null}>
        <div className="flex flex-col items-start gap-3 py-6">
          <h1 className="text-lg font-semibold">Section not found</h1>
          <p className="text-sm text-muted-foreground">
            No settings section matches “{slug}”.
          </p>
          <Link
            href="/settings"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to settings
          </Link>
        </div>
      </SettingsShell>
    )
  }

  if (!active) {
    return (
      <SettingsShell active={null}>
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-lg font-semibold">Settings</h1>
            <p className="text-sm text-muted-foreground">
              Pick a category to manage your account.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {settingsSections.map((section) => (
              <Link
                key={section.slug}
                href={`/settings/${section.slug}`}
                className="flex items-start gap-3 rounded-xl border p-4 outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  {section.icon}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{section.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Manage {section.name.toLowerCase()} options.
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </SettingsShell>
    )
  }

  return (
    <SettingsShell active={active}>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-lg font-semibold">{active.name}</h1>
          <p className="text-sm text-muted-foreground">
            {active.description ??
              `Customize how ${active.name.toLowerCase()} behaves for you.`}
          </p>
        </div>
        {active.slug === "appearance" ? (
          <AppearanceSettings />
        ) : active.slug === "wallpaper" ? (
          <WallpaperSettings />
        ) : (
          <PlaceholderBlocks />
        )}
      </div>
    </SettingsShell>
  )
}
