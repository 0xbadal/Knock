/**
 * Single source of truth for the message-bubble colours.
 *
 * A theme is one object with a light and a dark token set. The CSS variables
 * (`bubbleThemeCss`), the swatch picker and the contrast test all read from
 * this list, so adding a variation is a one-object change — no CSS edits.
 *
 * The variables are scoped by the two attributes the chat container inherits
 * from <html>: `data-mode="light|dark"` (written by next-themes) and
 * `data-bubble-theme="<id>"` (written by the picker).
 */

export type BubbleMode = "light" | "dark"

/** The colour contract every bubble reads. */
export type BubbleTokens = {
  sentBg: string
  sentText: string
  recvBg: string
  recvText: string
  /** Full border shorthand so a theme can also choose no border. */
  recvBorder: string
  sentShadow: string
}

export type BubbleTheme = {
  id: string
  label: string
  light: BubbleTokens
  dark: BubbleTokens
}

export const DEFAULT_BUBBLE_THEME_ID = "indigo"

export const BUBBLE_THEMES: BubbleTheme[] = [
  {
    id: "indigo",
    label: "Indigo",
    light: {
      sentBg: "#4F46E5",
      sentText: "#FFFFFF",
      recvBg: "#E6E8FF",
      recvText: "#1B2030",
      recvBorder: "1px solid #C9CEFF",
      sentShadow: "0 1px 3px rgba(20,20,60,.3)",
    },
    dark: {
      sentBg: "#5A52E6",
      sentText: "#FFFFFF",
      recvBg: "#232838",
      recvText: "#E8EAF2",
      recvBorder: "1px solid #323A4E",
      sentShadow: "0 1px 3px rgba(0,0,0,.5)",
    },
  },
  {
    id: "lime",
    label: "Lime",
    light: {
      sentBg: "#C8F169",
      sentText: "#1B2030",
      recvBg: "#FFFFFF",
      recvText: "#1B2030",
      recvBorder: "1px solid #D9DEC9",
      sentShadow: "0 1px 3px rgba(20,20,60,.18)",
    },
    dark: {
      sentBg: "#C8F169",
      sentText: "#1B2030",
      recvBg: "#232838",
      recvText: "#E8EAF2",
      recvBorder: "1px solid #323A4E",
      sentShadow: "0 1px 3px rgba(0,0,0,.45)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    light: {
      sentBg: "#0F766E",
      sentText: "#FFFFFF",
      recvBg: "#E6F4F1",
      recvText: "#1B2030",
      recvBorder: "1px solid #B7DDD6",
      sentShadow: "0 1px 3px rgba(4,47,44,.28)",
    },
    dark: {
      sentBg: "#0F766E",
      sentText: "#FFFFFF",
      recvBg: "#12302D",
      recvText: "#E6F4F1",
      recvBorder: "1px solid #1E4A45",
      sentShadow: "0 1px 3px rgba(0,0,0,.5)",
    },
  },
  {
    id: "graphite",
    label: "Graphite",
    light: {
      sentBg: "#1B2030",
      sentText: "#FFFFFF",
      recvBg: "#FFFFFF",
      recvText: "#1B2030",
      recvBorder: "1px solid #D5D9E3",
      sentShadow: "0 1px 3px rgba(20,20,60,.35)",
    },
    dark: {
      sentBg: "#E8EAF2",
      sentText: "#0B0D14",
      recvBg: "#232838",
      recvText: "#E8EAF2",
      recvBorder: "1px solid #323A4E",
      sentShadow: "0 1px 3px rgba(0,0,0,.5)",
    },
  },
]

export function bubbleThemeFor(id: string): BubbleTheme {
  return (
    BUBBLE_THEMES.find((theme) => theme.id === id) ??
    BUBBLE_THEMES.find((theme) => theme.id === DEFAULT_BUBBLE_THEME_ID) ??
    BUBBLE_THEMES[0]
  )
}

export function tokensFor(theme: BubbleTheme, mode: BubbleMode): BubbleTokens {
  return mode === "dark" ? theme.dark : theme.light
}

/**
 * Builds the `[data-mode][data-bubble-theme]` blocks. Rendered once from the
 * root layout, so the variables exist before first paint.
 */
export function bubbleThemeCss(themes: BubbleTheme[] = BUBBLE_THEMES): string {
  return themes
    .flatMap((theme) =>
      (["light", "dark"] as const).map((mode) => {
        const tokens = tokensFor(theme, mode)
        // `[data-mode][data-bubble-theme]` covers <html>; the descendant form
        // lets the picker's swatch cards scope a theme without knowing (or
        // flashing) the current mode — they inherit data-mode from <html>.
        return [
          `[data-mode="${mode}"][data-bubble-theme="${theme.id}"],`,
          `[data-mode="${mode}"] [data-bubble-theme="${theme.id}"]{`,
          `--bubble-sent-bg:${tokens.sentBg};`,
          `--bubble-sent-text:${tokens.sentText};`,
          `--bubble-recv-bg:${tokens.recvBg};`,
          `--bubble-recv-text:${tokens.recvText};`,
          `--bubble-recv-border:${tokens.recvBorder};`,
          `--bubble-sent-shadow:${tokens.sentShadow};`,
          `}`,
        ].join("")
      })
    )
    .join("\n")
}
