import assert from "node:assert/strict"
import { test } from "node:test"

import { BUBBLE_THEMES, tokensFor } from "./bubble-themes"
import { contrastRatio } from "./contrast"

const AA_NORMAL_TEXT = 4.5

for (const theme of BUBBLE_THEMES) {
  for (const mode of ["light", "dark"] as const) {
    test(`${theme.id}/${mode}: bubble text meets WCAG AA (${AA_NORMAL_TEXT}:1)`, () => {
      const tokens = tokensFor(theme, mode)

      const pairs = [
        ["sent text on sent bg", tokens.sentText, tokens.sentBg],
        ["received text on received bg", tokens.recvText, tokens.recvBg],
      ] as const

      for (const [label, foreground, background] of pairs) {
        const ratio = contrastRatio(foreground, background)
        assert.ok(
          ratio >= AA_NORMAL_TEXT,
          `${theme.id}/${mode} ${label}: ${ratio.toFixed(2)}:1 (${foreground} on ${background})`
        )
      }
    })
  }
}
