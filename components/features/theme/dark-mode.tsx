"use client"

import * as React from "react"
import { Check, Moon, Palette, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export const ACCENTS = [
  { id: "mint", label: "Mint", swatch: "#AEE6D9" },
  { id: "sage", label: "Sage", swatch: "#C4E3C9" },
  { id: "sky", label: "Sky", swatch: "#BBD9EE" },
  { id: "green", label: "Green", swatch: "#B7E8CB" },
  { id: "blue", label: "Blue", swatch: "#BCD4F7" },
] as const

const ACCENT_STORAGE_KEY = "knock-accent"
const ACCENT_EVENT = "knock-accent-change"

// The <html data-accent> attribute is the source of truth: the inline script in
// the root layout restores it before paint, and these helpers keep it in sync.
function readAccent() {
  return document.documentElement.dataset.accent || "mint"
}

function subscribeToAccent(onChange: () => void) {
  window.addEventListener(ACCENT_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(ACCENT_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function applyAccent(id: string) {
  document.documentElement.dataset.accent = id
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, id)
  } catch {
    // Storage can be unavailable (private mode); the attribute still applies.
  }
  window.dispatchEvent(new Event(ACCENT_EVENT))
}

// Shared by the header dropdown and the settings Appearance panel so both stay
// in sync when the accent changes in either place.
export function useAccent() {
  return React.useSyncExternalStore(subscribeToAccent, readAccent, () => "mint")
}

export function ThemeChanger() {
  const { theme, setTheme } = useTheme()
  const accent = useAccent()

  const activeTheme =
    theme === "dark" ? "dark" : theme === "light" ? "light" : undefined

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Change theme"
            className="relative overflow-hidden"
          >
            <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all duration-300 dark:scale-0 dark:-rotate-90" />
            <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all duration-300 dark:scale-100 dark:rotate-0" />
            <span className="sr-only">Toggle theme</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" style={{ width: 176 }}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            Appearance
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={() => setTheme("light")}>
            <Sun />
            Light
            {activeTheme === "light" && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>
            <Moon />
            Dark
            {activeTheme === "dark" && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Palette className="size-3" />
            Accent
          </DropdownMenuLabel>
          <div className="flex items-center gap-1.5 px-2 pt-1 pb-2">
            {ACCENTS.map((item) => {
              const selected = accent === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={selected}
                  title={item.label}
                  onClick={() => applyAccent(item.id)}
                  className={`relative flex size-6 items-center justify-center rounded-full ring-offset-2 transition-transform duration-200 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? "ring-2 ring-foreground/60" : "ring-1 ring-border"
                  }`}
                  style={{ backgroundColor: item.swatch }}
                >
                  {selected && (
                    <Check className="size-3.5 text-[#10241e]" strokeWidth={3} />
                  )}
                </button>
              )
            })}
          </div>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
