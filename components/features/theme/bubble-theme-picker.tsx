"use client"

import { Check } from "lucide-react"

import { cn } from "cn"

import { BUBBLE_THEMES } from "./bubble-themes"
import { applyBubbleTheme, useBubbleTheme } from "./bubble-theme-store"

/**
 * Appearance → Bubble theme. Native radio inputs keep it keyboard accessible
 * (arrow keys move the selection); the cards are labels for those inputs.
 *
 * Each swatch carries its theme's `data-bubble-theme`, so the tokens generated
 * for that theme cascade into the mini bubbles. It inherits `data-mode` from
 * <html> (written before paint), so no colour values or mode logic live here.
 */
export function BubbleThemePicker() {
  const active = useBubbleTheme()

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">Bubble theme</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {BUBBLE_THEMES.map((theme) => {
          const selected = active === theme.id
          return (
            <label
              key={theme.id}
              data-bubble-theme={theme.id}
              className={cn(
                "group flex cursor-pointer flex-col gap-2 rounded-xl border p-2.5 transition-all duration-200 hover:-translate-y-0.5 focus-within:ring-[3px] focus-within:ring-ring/50 motion-reduce:transform-none",
                selected
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border hover:border-ring/60"
              )}
            >
              <input
                type="radio"
                name="bubble-theme"
                value={theme.id}
                checked={selected}
                onChange={() => applyBubbleTheme(theme.id)}
                className="sr-only"
              />

              {/* Mini conversation using this theme's tokens. */}
              <span aria-hidden className="flex flex-col gap-1">
                <span className="mr-auto max-w-[85%] rounded-lg rounded-bl-sm bg-[var(--bubble-recv-bg)] px-1.5 py-1 text-[10px] leading-tight text-[var(--bubble-recv-text)] [border:var(--bubble-recv-border)]">
                  Hi there
                </span>
                <span className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-[var(--bubble-sent-bg)] px-1.5 py-1 text-[10px] leading-tight text-[var(--bubble-sent-text)] [box-shadow:var(--bubble-sent-shadow)]">
                  Hey!
                </span>
              </span>

              <span className="flex items-center justify-between gap-1 text-xs font-medium text-foreground">
                {theme.label}
                {selected && (
                  <Check
                    className="size-3.5 shrink-0 text-primary"
                    strokeWidth={3}
                  />
                )}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
