"use client"

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react"

import { animate, motion, useMotionValue, useTransform } from "framer-motion"
import { useTheme } from "next-themes"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const MORPH_DURATION = 0.45 // seconds — sun <-> moon morph
const REVEAL_DURATION = 450 // ms — circular page wipe

// The <html class="dark"> attribute is the source of truth once mounted; the
// MutationObserver keeps the icon in sync when the theme changes anywhere in
// the app (e.g. Settings → Appearance).
function subscribeToThemeClass(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })
  return () => observer.disconnect()
}

function readIsDark() {
  return document.documentElement.classList.contains("dark")
}

const subscribeToHydration = () => () => {}
const readHydrated = () => true
const readHydratedOnServer = () => false

type AnimatedThemeToggleProps = {
  className?: string
}

/**
 * Theme toggle that combines two animations:
 *
 * 1. The SolarSwitch icon — the sun's rays retract while the moon draws itself
 *    in, driven by framer-motion motion values.
 * 2. The circular reveal from the View Transitions API — the new theme spreads
 *    outwards from the button with a growing clip-path circle.
 *
 * The actual theme comes from `next-themes`, so the rest of the app (settings,
 * persisted preference) stays in sync.
 */
export function AnimatedThemeToggle({ className }: AnimatedThemeToggleProps) {
  const { setTheme } = useTheme()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Theme-dependent markup waits for hydration so the server HTML and the
  // first client render agree (next-themes reads localStorage client-side).
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    readHydrated,
    readHydratedOnServer
  )
  const isDark = useSyncExternalStore(
    subscribeToThemeClass,
    readIsDark,
    readHydratedOnServer
  )

  const toggleTheme = useCallback(() => {
    const next = isDark ? "light" : "dark"

    // Only touch the DOM here — no React work inside the transition callback.
    // Keeping this synchronous and cheap lets the browser capture the "new"
    // snapshot immediately instead of waiting on a full React render (which is
    // what made the click feel laggy).
    const applyThemeClass = () => {
      const root = document.documentElement
      root.classList.remove("light", "dark")
      root.classList.add(next)
      root.style.colorScheme = next
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (
      typeof document.startViewTransition !== "function" ||
      prefersReducedMotion
    ) {
      applyThemeClass()
      setTheme(next)
      return
    }

    // Measure before the snapshots so the reveal can start without forcing a
    // layout right after the new snapshot is taken.
    const rect = buttonRef.current?.getBoundingClientRect()
    const centerX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2
    const centerY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2
    const maxDistance = Math.hypot(
      Math.max(centerX, window.innerWidth - centerX),
      Math.max(centerY, window.innerHeight - centerY)
    )

    const transition = document.startViewTransition(applyThemeClass)

    // next-themes is synced after the snapshots exist, so its class write can't
    // race the "old" snapshot. The DOM already shows the new theme either way.
    const syncThemeState = () => setTheme(next)

    void transition.ready
      .then(() => {
        syncThemeState()

        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${centerX}px ${centerY}px)`,
              `circle(${maxDistance}px at ${centerX}px ${centerY}px)`,
            ],
          },
          {
            duration: REVEAL_DURATION,
            easing: "ease-in-out",
            pseudoElement: "::view-transition-new(root)",
          }
        )
      })
      .catch(syncThemeState)
  }, [isDark, setTheme])

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggleTheme}
      aria-label={
        hydrated
          ? isDark
            ? "Switch to light theme"
            : "Switch to dark theme"
          : "Switch theme"
      }
      aria-pressed={hydrated ? isDark : undefined}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon" }),
        // Keep the toggle visually still on hover: no lift, shadow or bloom.
        "relative overflow-hidden p-0 hover:translate-y-0 hover:shadow-none hover:brightness-100",
        className
      )}
    >
      {hydrated ? (
        <SolarSwitch isDark={isDark} />
      ) : (
        <span className="size-5" aria-hidden="true" />
      )}
    </button>
  )
}

const SUN_CIRCLE =
  "M12.4058 17.7625C15.1672 17.7625 17.4058 15.5239 17.4058 12.7625C17.4058 10.0011 15.1672 7.76251 12.4058 7.76251C9.64434 7.76251 7.40576 10.0011 7.40576 12.7625C7.40576 15.5239 9.64434 17.7625 12.4058 17.7625Z"

const SUN_RAYS = [
  "M12.4058 1.76251V3.76251",
  "M12.4058 21.7625V23.7625",
  "M4.62598 4.98248L6.04598 6.40248",
  "M18.7656 19.1225L20.1856 20.5425",
  "M1.40576 12.7625H3.40576",
  "M21.4058 12.7625H23.4058",
  "M4.62598 20.5425L6.04598 19.1225",
  "M18.7656 6.40248L20.1856 4.98248",
]

const MOON =
  "M21.1918 13.2013C21.0345 14.9035 20.3957 16.5257 19.35 17.8781C18.3044 19.2305 16.8953 20.2571 15.2875 20.8379C13.6797 21.4186 11.9398 21.5294 10.2713 21.1574C8.60281 20.7854 7.07479 19.9459 5.86602 18.7371C4.65725 17.5283 3.81774 16.0003 3.4457 14.3318C3.07367 12.6633 3.18451 10.9234 3.76526 9.31561C4.346 7.70783 5.37263 6.29868 6.72501 5.25307C8.07739 4.20746 9.69959 3.56862 11.4018 3.41132C10.4052 4.75958 9.92564 6.42077 10.0503 8.09273C10.175 9.76469 10.8957 11.3364 12.0812 12.5219C13.2667 13.7075 14.8384 14.4281 16.5104 14.5528C18.1823 14.6775 19.8435 14.1979 21.1918 13.2013Z"

function SolarSwitch({ isDark }: { isDark: boolean }) {
  const scaleMoon = useMotionValue(isDark ? 1 : 0)
  const scaleSun = useMotionValue(isDark ? 0 : 1)
  const pathLengthMoon = useTransform(scaleMoon, [0.6, 1], [0, 1])
  const pathLengthSun = useTransform(scaleSun, [0.6, 1], [0, 1])

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    const moonTarget = isDark ? 1 : 0
    const sunTarget = isDark ? 0 : 1

    if (reduceMotion) {
      scaleMoon.set(moonTarget)
      scaleSun.set(sunTarget)
      return
    }

    const moon = animate(scaleMoon, moonTarget, {
      duration: MORPH_DURATION,
      ease: "easeInOut",
    })
    const sun = animate(scaleSun, sunTarget, {
      duration: MORPH_DURATION,
      ease: "easeInOut",
    })

    return () => {
      moon.stop()
      sun.stop()
    }
  }, [isDark, scaleMoon, scaleSun])

  return (
    <motion.svg
      width="20"
      height="20"
      viewBox="0 0 25 25"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="size-5"
      aria-hidden="true"
    >
      <motion.path
        d={SUN_CIRCLE}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: pathLengthSun, scale: scaleSun }}
      />
      {SUN_RAYS.map((d) => (
        <motion.path
          key={d}
          d={d}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pathLength: pathLengthSun, scale: scaleSun }}
        />
      ))}
      <motion.path
        d={MOON}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: pathLengthMoon, scale: scaleMoon }}
      />
    </motion.svg>
  )
}
