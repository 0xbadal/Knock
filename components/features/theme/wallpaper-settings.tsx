"use client"

import Image from "next/image"
import { Check } from "lucide-react"
import { cn } from "cn"

import chatBackgroundLight from "@/public/light-Mode-cat.jpg"
import chatBackgroundDark from "@/public/dark-Mode-cat.png"
import {
  ChatWallpaper,
  DEFAULT_WALLPAPER_DIMMING,
  WALLPAPERS,
  applyWallpaper,
  applyWallpaperDimming,
  useWallpaper,
  useWallpaperDimming,
} from "./wallpaper"

/**
 * Settings → Wallpaper. The preview and the tiles read the same store as the
 * chat itself, so picking one repaints this page before anything else.
 */
// Tiles lift and their artwork zooms a hair; both rest under reduced motion.
const TILE_IMAGE =
  "object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"

export function WallpaperSettings() {
  const active = useWallpaper()
  const dimming = useWallpaperDimming()

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-medium">Preview</h2>
          <p className="text-xs text-muted-foreground">
            How a conversation looks with this wallpaper.
          </p>
        </div>

        <div className="relative h-52 overflow-hidden rounded-[22px] border border-border shadow-sm sm:h-60">
          <ChatWallpaper />
          <div className="relative z-10 flex h-full flex-col justify-center gap-3 px-4 sm:px-6">
            <div className="flex items-end gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-1 ring-border">
                B
              </span>
              <p className="max-w-[75%] rounded-xl rounded-bl-md bg-[var(--bubble-recv-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--bubble-recv-text)] [border:var(--bubble-recv-border)]">
                Hello, gods. How are you
              </p>
            </div>
            <div className="flex justify-end">
              <p className="max-w-[75%] rounded-xl rounded-br-md bg-[var(--bubble-sent-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--bubble-sent-text)] [box-shadow:var(--bubble-sent-shadow)]">
                Counting stars tonight
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-medium">Wallpapers</h2>
          <p className="text-xs text-muted-foreground">
            One backdrop behind every conversation.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {WALLPAPERS.map((wallpaper) => {
            const selected = active === wallpaper.id
            return (
              <button
                key={wallpaper.id}
                type="button"
                aria-pressed={selected}
                aria-label={wallpaper.label}
                title={wallpaper.label}
                onClick={() => applyWallpaper(wallpaper.id)}
                className={cn(
                  "group relative aspect-[4/3] overflow-hidden rounded-xl border text-left outline-none transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transform-none",
                  selected
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border hover:border-ring/60"
                )}
              >
                {wallpaper.src ? (
                  <Image
                    src={wallpaper.src}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, 240px"
                    className={cn(
                      TILE_IMAGE,
                      wallpaper.invertInDark && "dark:invert"
                    )}
                  />
                ) : (
                  // "Match theme": the light artwork with the night artwork
                  // cutting in from the bottom-right corner.
                  <>
                    <Image
                      src={chatBackgroundLight}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 50vw, 240px"
                      className={TILE_IMAGE}
                    />
                    <Image
                      src={chatBackgroundDark}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 50vw, 240px"
                      className={cn(
                        TILE_IMAGE,
                        "[clip-path:polygon(100%_0,100%_100%,0_100%)]"
                      )}
                    />
                  </>
                )}

                <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                  {wallpaper.label}
                </span>

                {selected && (
                  <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium">Wallpaper dimming</h2>
            <p className="text-xs text-muted-foreground">
              How strongly the veil softens the artwork. Lower it on calm
              wallpapers, raise it when the pattern is busy.
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
            {dimming}%
          </span>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={dimming}
            onChange={(event) =>
              applyWallpaperDimming(Number(event.target.value))
            }
            aria-label="Wallpaper dimming"
            className="w-full cursor-pointer accent-primary"
          />
          <button
            type="button"
            onClick={() => applyWallpaperDimming(DEFAULT_WALLPAPER_DIMMING)}
            disabled={dimming === DEFAULT_WALLPAPER_DIMMING}
            className="shrink-0 rounded-md border border-border px-2 py-1 text-xs font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </section>

      <p className="text-xs text-muted-foreground">
        Saved in this browser. Wallpaper applies to the chat background on this
        device.
      </p>
    </div>
  )
}
