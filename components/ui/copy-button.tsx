"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"
import type { VariantProps } from "class-variance-authority"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const COPIED_RESET_MS = 1500

type CopyButtonProps = {
  /** Text placed on the clipboard when the button is pressed. */
  value: string
  /** Tooltip text while idle. */
  label?: string
  /** Tooltip text right after a successful copy. */
  copiedLabel?: string
  variant?: VariantProps<typeof buttonVariants>["variant"]
  size?: VariantProps<typeof buttonVariants>["size"]
  className?: string
  /** Called after the value was copied successfully. */
  onCopied?: () => void
}

/**
 * Reusable clipboard button used across the app.
 *
 * The icon cross-fades from a copy glyph to a green check, and the tooltip
 * confirms the copy. The text comes from the required `value` prop, so callers
 * never need their own `copied` state or clipboard boilerplate.
 *
 * <CopyButton value={inviteUrl} />
 */
export function CopyButton({
  value,
  label = "click to copy",
  copiedLabel = "Copied!",
  variant = "ghost",
  size = "icon",
  className,
  onCopied,
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false)
  const resetTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
    }
  }, [])

  const handleCopy = React.useCallback(async () => {
    try {
      await writeToClipboard(value)
      setCopied(true)
      onCopied?.()

      if (resetTimer.current) clearTimeout(resetTimer.current)
      resetTimer.current = setTimeout(() => setCopied(false), COPIED_RESET_MS)
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.error("Failed to copy text:", error)
      }
    }
  }, [value, onCopied])

  return (
    <TooltipProvider delay={0}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={variant}
              size={size}
              onClick={handleCopy}
              aria-label={copied ? copiedLabel : label}
              className={cn(
                // Opt out of the shared Button's hover lift/bloom: copy buttons
                // should only shade on hover. `className` can re-enable them.
                "relative hover:translate-y-0 hover:brightness-100",
                className
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex items-center justify-center transition-all duration-200",
                  copied ? "scale-100 opacity-100" : "scale-0 opacity-0"
                )}
              >
                <Check className="text-emerald-500" />
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-0 flex items-center justify-center transition-all duration-200",
                  copied ? "scale-0 opacity-0" : "scale-100 opacity-100"
                )}
              >
                <Copy />
              </span>
            </Button>
          }
        />
        <TooltipContent
          side="top"
          align="end"
          sideOffset={8}
          className="whitespace-nowrap px-3 py-1.5 text-xs leading-normal"
        >
          {copied ? copiedLabel : label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

async function writeToClipboard(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  // Fallback for non-secure contexts and older browsers.
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  textarea.style.pointerEvents = "none"
  document.body.appendChild(textarea)
  textarea.select()

  const succeeded = document.execCommand("copy")
  document.body.removeChild(textarea)

  if (!succeeded) throw new Error("Clipboard copy was rejected")
}
