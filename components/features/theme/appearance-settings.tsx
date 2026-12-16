"use client"

import * as React from "react"
import { Check, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { cn } from "@/lib/utils"
import { ACCENTS, applyAccent, useAccent } from "./dark-mode"
import { BubbleThemePicker } from "./bubble-theme-picker"

const THEMES = [
  {
    id: "light",
    label: "Light",
    description: "Bright surfaces for daylight.",
    icon: Sun,
  },
  {
    id: "dark",
    label: "Dark",
    description: "Layered charcoal, easy on the eyes.",
    icon: Moon,
  },
] as const

// Full-page version of the header theme dropdown, used by /settings/appearance.
export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()
  const accent = useAccent()

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-medium">Theme</h2>
          <p className="text-xs text-muted-foreground">
            Choose the surface you work on.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {THEMES.map((item) => {
            const active = theme === item.id
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                aria-pressed={active}
                className={cn(
                  "group flex items-start gap-3 rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                  active
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border"
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                    active
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    {item.label}
                    {active && <Check className="size-3.5 text-primary" />}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-medium">Accent color</h2>
          <p className="text-xs text-muted-foreground">
            Applies to buttons, links and highlights.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {ACCENTS.map((item) => {
            const active = accent === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyAccent(item.id)}
                aria-pressed={active}
                aria-label={item.label}
                className={cn(
                  "group flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-1.5 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                  active
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-border hover:bg-muted"
                )}
              >
                <span
                  className="relative flex size-6 items-center justify-center rounded-full ring-1 ring-border"
                  style={{ backgroundColor: item.swatch }}
                >
                  {active && (
                    <Check
                      className="size-3.5 text-[#10241e]"
                      strokeWidth={3}
                    />
                  )}
                </span>
                {item.label}
              </button>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-medium">Bubble theme</h2>
          <p className="text-xs text-muted-foreground">
            Colours for your message bubbles. Independent of the theme and
            wallpaper.
          </p>
        </div>
        <BubbleThemePicker />
      </section>

      <p className="text-xs text-muted-foreground">
        Your choice is saved in this browser.
      </p>
    </div>
  )
}
