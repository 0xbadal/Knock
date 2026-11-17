"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { CheckCircle2Icon, CircleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

type EventMessageProps = {
  title: string;
  description?: string;
  /** How long the message stays on screen, in ms. */
  duration?: number;
  tone?: "success" | "error";
  /** Fired when the timer expires; the parent is what unmounts the message. */
  onClose: () => void;
}

/**
 * @dev Floating confirmation/error message. Portaled to <body> so it is never
 * clipped by the sticky header or hidden behind a modal drawer, and unmounted
 * by its parent (`onClose`) so there is exactly one owner of its lifetime.
 */
export function EventMessage({
  title,
  description,
  duration = 3000,
  tone = "success",
  onClose,
}: EventMessageProps) {
  // Keep the newest callback without restarting the timer on every render.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const id = setTimeout(() => onCloseRef.current(), duration)
    return () => clearTimeout(id)
  }, [duration])

  // Portals need a DOM; the message only appears after a user interaction.
  if (typeof document === "undefined") return null

  const Icon = tone === "error" ? CircleAlertIcon : CheckCircle2Icon

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4"
    >
      <Alert
        variant={tone === "error" ? "destructive" : "default"}
        className="pointer-events-auto w-full max-w-md bg-popover shadow-lg"
      >
        <Icon />
        <AlertTitle>{title}</AlertTitle>
        {description && <AlertDescription>{description}</AlertDescription>}
      </Alert>
    </div>,
    document.body,
  )
}
