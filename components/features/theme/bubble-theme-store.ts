"use client"

import { useSyncExternalStore } from "react"

import { DEFAULT_BUBBLE_THEME_ID, bubbleThemeFor } from "./bubble-themes"

// The <html data-bubble-theme> attribute is the source of truth: the inline
// script in the root layout restores it before paint, and these helpers keep
// it in sync with the picker.
const STORAGE_KEY = "knock-bubble-theme"
const CHANGE_EVENT = "knock-bubble-theme-change"

function readBubbleTheme() {
  return (
    document.documentElement.dataset.bubbleTheme ?? DEFAULT_BUBBLE_THEME_ID
  )
}

function subscribeToBubbleTheme(onChange: () => void) {
  // Another tab wrote the choice: mirror it onto this document first, because
  // the attribute (not the storage value) is what renders.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    document.documentElement.dataset.bubbleTheme = event.newValue
    onChange()
  }

  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

export function applyBubbleTheme(id: string) {
  const { id: next } = bubbleThemeFor(id)
  document.documentElement.dataset.bubbleTheme = next
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Storage can be unavailable (private mode); the attribute still applies.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useBubbleTheme() {
  return useSyncExternalStore(
    subscribeToBubbleTheme,
    readBubbleTheme,
    () => DEFAULT_BUBBLE_THEME_ID
  )
}
