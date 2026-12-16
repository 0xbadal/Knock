/**
 * WCAG 2.1 relative-luminance helpers, used by the bubble-theme contrast
 * test. Kept dependency-free so it can run under `node --test`.
 */

function channel(hex: string, offset: number): number {
  return parseInt(hex.slice(offset, offset + 2), 16) / 255
}

function linearize(value: number): number {
  return value <= 0.03928
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4)
}

/** Accepts `#rgb` or `#rrggbb`; assumes an opaque colour. */
export function relativeLuminance(color: string): number {
  let hex = color.trim().replace(/^#/, "")
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("")
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`Unsupported colour: ${color}`)
  }

  const [r, g, b] = [0, 2, 4].map((offset) =>
    linearize(channel(hex, offset))
  )

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}
