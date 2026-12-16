"use client"

import Image from "next/image"
import type { CSSProperties } from "react"
import { useSyncExternalStore } from "react"
import { cn } from "cn"

import chatBackgroundLight from "@/public/light-Mode-cat.jpg"
import chatBackgroundDark from "@/public/dark-Mode-cat.png"

/**
 * How the artwork sits under the messages. `auto` is the "Match theme"
 * wallpaper, which swaps its own artwork with light/dark; everything else
 * declares the tone the veil rules need.
 */
export type WallpaperTone = "auto" | "light" | "dark"

export type Wallpaper = {
  id: string
  label: string
  /** `null` means "follow the theme": the light and dark defaults swap with it. */
  src: string | null
  tone: WallpaperTone
  /** Overrides the default light-mode veil alpha for artwork with a busy centre. */
  veilStrength?: number
  /** Transparent doodle art is inverted in dark mode to stay visible. */
  invertInDark?: boolean
}

export const DEFAULT_WALLPAPER_ID = "default"
/** Default "Wallpaper dimming" preference, in percent of the veil strength. */
export const DEFAULT_WALLPAPER_DIMMING = 100

// Every image here already lives in /public. The `tone` field feeds the veil
// rules in globals.css (mirrored onto <html data-wallpaper-tone>): light
// artwork gets a white wash in light mode and a deep one in dark mode, dark
// artwork gets a soft black wash in both. Unknown artwork must declare itself
// light so it falls back to the safe rules.
export const WALLPAPERS: Wallpaper[] = [
  { id: DEFAULT_WALLPAPER_ID, label: "Match theme", src: null, tone: "auto" },
  { id: "cat-doodles", label: "Cat doodles", src: "/light-Mode-cat.jpg", tone: "light" },
  { id: "night-cats", label: "Night cats", src: "/dark-Mode-cat.png", tone: "dark" },
  { id: "dog-friends", label: "Dog friends", src: "/artist-dog-bg.webp", tone: "light" },
  // The starry/sitting cat doodles have a dark smudge in the middle, so they
  // need a stronger veil than the plain paper artwork.
  { id: "starry-cat", label: "Starry cat", src: "/cute-cat-bg.png", tone: "light", veilStrength: 0.45, invertInDark: true },
  { id: "sitting-cat", label: "Sitting cat", src: "/sit-cat-bg.png", tone: "light", veilStrength: 0.45, invertInDark: true },
]

const STORAGE_KEY = "knock-wallpaper"
const TONE_STORAGE_KEY = "knock-wallpaper-tone"
const CHANGE_EVENT = "knock-wallpaper-change"

const DIMMING_STORAGE_KEY = "knock-wallpaper-dimming"
const DIMMING_EVENT = "knock-wallpaper-dimming-change"
const DIMMING_VAR = "--wallpaper-veil-opacity"

// The <html data-wallpaper> attribute is the source of truth: the inline script
// in the root layout restores it before paint, and these helpers keep it in sync.
function readWallpaper() {
  return document.documentElement.dataset.wallpaper || DEFAULT_WALLPAPER_ID
}

function subscribeToWallpaper(onChange: () => void) {
  // Another tab wrote the choice: mirror it onto this document first, because
  // the attribute (not the storage value) is what renders.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    document.documentElement.dataset.wallpaper = event.newValue
    const tone = window.localStorage.getItem(TONE_STORAGE_KEY)
    if (tone) document.documentElement.dataset.wallpaperTone = tone
    onChange()
  }

  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

export function wallpaperFor(id: string): Wallpaper {
  return WALLPAPERS.find((wallpaper) => wallpaper.id === id) ?? WALLPAPERS[0]
}

export function applyWallpaper(id: string) {
  const wallpaper = wallpaperFor(id)
  // The tone drives the CSS veil; keep it next to the wallpaper choice so both
  // can be restored before paint.
  document.documentElement.dataset.wallpaper = wallpaper.id
  document.documentElement.dataset.wallpaperTone = wallpaper.tone
  try {
    window.localStorage.setItem(STORAGE_KEY, wallpaper.id)
    window.localStorage.setItem(TONE_STORAGE_KEY, wallpaper.tone)
  } catch {
    // Storage can be unavailable (private mode); the attribute still applies.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useWallpaper() {
  return useSyncExternalStore(
    subscribeToWallpaper,
    readWallpaper,
    () => DEFAULT_WALLPAPER_ID
  )
}

// "Wallpaper dimming" is stored as a 0–1 fraction and applied as a CSS variable
// on <html>, so the veil renders at the right strength before hydration too.
function clampDimming(percent: number) {
  return Math.min(100, Math.max(0, percent))
}

function readDimming(): number {
  const raw = document.documentElement.style.getPropertyValue(DIMMING_VAR)
  const fraction = raw ? Number(raw) : 1
  return Number.isFinite(fraction) ? Math.round(clampDimming(fraction * 100)) : 100
}

function subscribeToDimming(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== DIMMING_STORAGE_KEY || event.newValue === null) return
    document.documentElement.style.setProperty(DIMMING_VAR, event.newValue)
    onChange()
  }

  window.addEventListener(DIMMING_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(DIMMING_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

export function applyWallpaperDimming(percent: number) {
  const next = clampDimming(percent)
  const fraction = next / 100
  document.documentElement.style.setProperty(DIMMING_VAR, String(fraction))
  try {
    window.localStorage.setItem(DIMMING_STORAGE_KEY, String(fraction))
  } catch {
    // Storage can be unavailable (private mode); the variable still applies.
  }
  window.dispatchEvent(new Event(DIMMING_EVENT))
}

export function useWallpaperDimming() {
  return useSyncExternalStore(
    subscribeToDimming,
    readDimming,
    () => DEFAULT_WALLPAPER_DIMMING
  )
}

/**
 * The chat backdrop. With no stored choice it renders the theme pair so light
 * and dark keep their own wallpaper; a chosen one covers both modes. The veil
 * sits above the artwork and below the messages.
 */
export function ChatWallpaper({ priority }: { priority?: boolean }) {
  const wallpaper = wallpaperFor(useWallpaper())
  const veilStyle = {
    "--wallpaper-veil-alpha": String(wallpaper.veilStrength ?? 0.35),
  } as CSSProperties

  const veil = <span aria-hidden className="chat-veil" style={veilStyle} />

  if (!wallpaper.src) {
    return (
      <>
        {/* Light wallpaper: white paper with grey cat doodles. */}
        <Image
          src={chatBackgroundLight}
          alt=""
          aria-hidden
          fill
          priority={priority}
          className="z-0 object-cover object-center dark:hidden"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
        {/*
          Dark wallpaper: the matching night version. Its background is
          near-black, so `mix-blend-screen` drops the black out (screen with
          black is a no-op) and only the doodles glow.
        */}
        <Image
          src={chatBackgroundDark}
          alt=""
          aria-hidden
          fill
          priority={priority}
          className="z-0 hidden object-cover object-center opacity-50 mix-blend-screen dark:block"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
        {veil}
      </>
    )
  }

  return (
    <>
      <Image
        src={wallpaper.src}
        alt=""
        aria-hidden
        fill
        priority={priority}
        sizes="(max-width: 768px) 100vw, 50vw"
        className={cn(
          "z-0 object-cover object-center",
          wallpaper.invertInDark && "dark:invert"
        )}
      />
      {veil}
    </>
  )
}
