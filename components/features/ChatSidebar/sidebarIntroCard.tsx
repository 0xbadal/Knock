"use client"

import { Mail } from "lucide-react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { useState, useSyncExternalStore } from "react"

import { GlassIconReveal } from "@/components/ui/liquid-glass-logo-reveal"
import { ShareDialog } from "./buttons/shareLink"
import { SidebarIntroCardProps } from "./interfaces"
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button"

// The reveal shader paints its own backdrop, so it has to be handed the exact
// card surface colour instead of a CSS class. Keep these in sync with the
// `--card` token in app/globals.css.
const CARD_SURFACE = {
  light: "#ffffff",
  dark: "#191b24",
} as const

// Hydration gate: the reveal canvas paints an opaque backdrop, so the card
// colour must be resolved on the client before the first frame.
const subscribeToHydration = () => () => { }
const readHydrated = () => true
const readHydratedOnServer = () => false

/**
 * @dev This component is used when user hasn't clicked on any user, it shows the component
 * That will user see before starting chat and clicking a specific user.
 */
export function SidebarIntroCard({ user, isMobile, shareOpen, inviteUrl, setShareOpen, openShare }: SidebarIntroCardProps) {
  const { resolvedTheme } = useTheme()
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    readHydrated,
    readHydratedOnServer
  )
  const surface = hydrated && resolvedTheme === "dark" ? CARD_SURFACE.dark : CARD_SURFACE.light

  // Keep the glass clear of the heading until the renderer dissolves it.
  const [logoLifted, setLogoLifted] = useState(true)

  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col py-3 pr-3">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto rounded-[22px] bg-card px-6 py-12 text-center shadow-sm ring-1 ring-border/70">
          {/* Logo intro: the cat badge is revealed through a droplet of glass. */}
          {hydrated ? (
            <div
              className="shrink-0 will-change-transform motion-reduce:!transition-none"
              style={{
                // Offset the heading’s -mt-32 minus gap-6, plus 0.75rem of clearance.
                // Scale from the bottom so the top stays inside the card.
                transformOrigin: "center bottom",
                transform: logoLifted ? "translateY(-7.25rem) scale(0.875)" : "translateY(0) scale(1)",
                // The descent is compositor-driven so it keeps gliding smoothly
                // while the WebGL reveal is still painting; slow at both ends so
                // the small badge eases home instead of dropping.
                transition: logoLifted
                  ? "transform 460ms cubic-bezier(0.22, 1, 0.36, 1)"
                  : "transform 900ms cubic-bezier(0.45, 0, 0.25, 1)",
              }}
            >
              {/* liquid logo */}
              <GlassIconReveal
                logo="/kawaii-cat-logo.png"
                label="Knock logo"
                background={surface}
                originalColors
                logoScale={1}
                finalScale={0.7}
                tileSize={320}
                hold={1.4}
                loop={false}
                style={{ backgroundColor: "transparent" }}
                className="h-[380px] w-[380px] max-h-[52vh] max-w-[80vw] shrink-0 rounded-full"
                onGlassChange={setLogoLifted}
              />
            </div>
          ) : (
            <div className="h-[380px] w-[380px] max-h-[52vh] max-w-[80vw] shrink-0 rounded-full bg-card" aria-hidden />
          )}

          {/* The reveal canvas keeps its full square so the glass stays big, but
              its bottom half is empty air — pull the copy up into it. */}
          <div className="relative z-10 -mt-32 flex max-w-md flex-col items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Pick a chat, or start one
            </h1>
            <p className="text-base text-muted-foreground sm:text-lg">
              Welcome to knock, {user?.username}
            </p>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-6">
            {/* Invite link button */}
            <InteractiveHoverButton onClick={openShare}>
              <Mail className="size-4" aria-hidden />
              Invite a friend
            </InteractiveHoverButton>

            <nav className="flex items-center gap-7 text-sm font-semibold">
              <Link
                href="/contacts"
                className="text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline"
              >
                Contacts
              </Link>
              <Link
                href="/settings"
                className="text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline"
              >
                Settings
              </Link>
              <Link
                href="/docs"
                className="text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline"
              >
                Docs
              </Link>
            </nav>
          </div>
        </div>
      </div>

      {/* Rendered outside the dropdown: closing the menu would unmount it. */}
      <ShareDialog
        url={inviteUrl}
        title="Invite"
        shareOpen={shareOpen}
        onOpenChange={setShareOpen}
        showTrigger={false}
        isMobile={isMobile}
      />
    </>
  )
}
