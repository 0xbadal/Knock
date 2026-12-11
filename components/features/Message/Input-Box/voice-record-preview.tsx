import { RecordingPreviewProps } from "@/components/features/Message/Input-Box/interface";
import { Mic, Pause, Play, X } from "lucide-react";
import { useVoicePreview } from "./hooks/useVoicePreview";

const formatTime = (seconds: number) => {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
};

export function RecordingPreview({
  blob,
  onRemove,
}: RecordingPreviewProps) {

    const { playing, progress, duration, toggle, seekTo } = useVoicePreview(blob);

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    seekTo((e.clientX - rect.left) / rect.width);
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const total = duration;
    if (!isFinite(total) || total <= 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      seekTo((progress + 5) / total);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      seekTo((progress - 5) / total);
    } else if (e.key === "Home") {
      e.preventDefault();
      seekTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      seekTo(1);
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      toggle();
    }
  };

  const pct =
    duration > 0 ? Math.min((progress / duration) * 100, 100) : 0;

  return (
    <div
      className="
        mx-auto flex w-full max-w-4xl items-center gap-3
        rounded-2xl border border-border bg-muted/50
        px-3 py-2
      "
    >
      {/* Play / Pause */}
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause recording" : "Play recording"}
        className="
          flex h-9 w-9 shrink-0 items-center justify-center
          rounded-full bg-primary text-primary-foreground
          transition-all duration-200
          hover:bg-primary/90 active:scale-95
          focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-card
        "
      >
        {playing ? (
          <Pause size={15} fill="currentColor" />
        ) : (
          <Play size={15} fill="currentColor" className="ml-0.5" />
        )}
      </button>

      {/* Label + time + seekable progress */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px] leading-none">
          <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
            <Mic size={12} className="text-primary" />
            Voice message
          </span>
          <span className="tabular-nums text-muted-foreground/70">
            {formatTime(progress)} / {formatTime(duration)}
          </span>
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label="Seek recording"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(progress)}
          onClick={handleSeek}
          onKeyDown={handleSeekKeyDown}
          className="
            group/track relative h-1.5 w-full cursor-pointer
            rounded-full bg-border
            focus:outline-none focus:ring-2 focus:ring-ring/40
          "
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary"
            style={{ width: `${pct}%` }}
          />
          <div
            className="
              absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2
              rounded-full bg-primary ring-2 ring-card
              opacity-0 transition-opacity duration-150
              group-hover/track:opacity-100
            "
            style={{ left: `${pct}%` }}
          />
        </div>
      </div>

      {/* Discard */}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Discard recording"
        className="
          flex h-8 w-8 shrink-0 items-center justify-center
          rounded-lg text-muted-foreground
          transition-all duration-200
          hover:bg-destructive/10 hover:text-destructive active:scale-95
          focus:outline-none focus:ring-2 focus:ring-destructive/60
        "
      >
        <X size={16} />
      </button>
    </div>
  );
}
