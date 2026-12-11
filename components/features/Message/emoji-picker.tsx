import Picker, { EmojiClickData, Theme } from "emoji-picker-react";
import { PlusIcon, SmileIcon } from "lucide-react";
import { useState } from "react";
import { useTheme } from "next-themes";
import { cn } from "cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { EmojiPickerProps } from "./interfaces";

// The handful of reactions that cover most chat replies. The bar is kept
// deliberately short — anything else is one click away behind the "+" button.
const QUICK_REACTIONS = ["😂", "🎉", "🤔", "👀", "🔥"];

/**
 *
 * @dev This function shows emoji for likes in messages
 */
export const EmojiPicker = ({
  mode = "reaction",
  align,
  onEmojiSelect,
  reactions = [],
  onReactionChange,
  open,
  setOpen
}: EmojiPickerProps) => {
  const isReaction = mode === "reaction";
  const popoverAlign = align ?? (isReaction ? "end" : "start");
  const { resolvedTheme } = useTheme();

  // Each picker owns its open state unless a caller explicitly controls it.
  // A shared flag would open every picker on the page at once.
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const changeOpen = setOpen ?? setInternalOpen;

  // Reaction mode opens on the compact bar first; the full picker only shows
  // once the user asks for more emojis.
  const [showFullPicker, setShowFullPicker] = useState(false);
  const showQuickBar = isReaction && !showFullPicker;

  const handleOpenChange = (next: boolean) => {
    // Every fresh open starts on the quick bar again.
    if (!next) setShowFullPicker(false);
    changeOpen(next);
  };

  const applyEmoji = (emoji: string) => {
    if (isReaction) {
      // One reaction per person: picking a different emoji replaces the
      // current one, picking the same emoji again removes it.
      onReactionChange?.(reactions.includes(emoji) ? [] : [emoji]);
    } else {
      onEmojiSelect?.(emoji);
    }

    setShowFullPicker(false);
    changeOpen(false);
  };

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    applyEmoji(emojiData.emoji);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <div className={cn("flex min-w-0 items-center gap-1", isReaction && "px-1 pt-1 pb-1")}>
        {/* Trigger */}
        <PopoverTrigger
          type="button"
          aria-label={isReaction ? "Add emoji reaction" : "Insert emoji"}
          className={cn(
            "flex shrink-0 items-center justify-center outline-none transition-all focus-visible:ring-2 focus-visible:ring-ring/50",
            isReaction
              ? "size-6 rounded-full border border-border bg-background text-muted-foreground opacity-0 shadow-sm hover:text-foreground focus-visible:opacity-100 group-hover/bubble:opacity-100 group-hover/message:opacity-100 data-[popup-open]:opacity-100 max-sm:opacity-100"
              : "size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <SmileIcon size={isReaction ? 14 : 19} />
        </PopoverTrigger>
      </div>

      {/* Portaled so the scroller's overflow-hidden can't clip it */}
      <PopoverContent
        side="bottom"
        align={popoverAlign}
        sideOffset={8}
        // In input mode the caret must go back to the textarea, not the trigger.
        finalFocus={isReaction ? undefined : false}
        className={cn(
          "w-auto overflow-hidden p-0 shadow-lg ring-0",
          showQuickBar && "rounded-full"
        )}
      >
        {showQuickBar ? (
          <div className="flex items-center gap-0.5 px-1.5 py-1">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`React with ${emoji}`}
                onClick={() => applyEmoji(emoji)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-lg leading-none transition-colors hover:bg-muted",
                  reactions.includes(emoji) && "bg-muted"
                )}
              >
                {emoji}
              </button>
            ))}

            <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />

            <button
              type="button"
              aria-label="Show all emojis"
              onClick={() => setShowFullPicker(true)}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <PlusIcon size={16} />
            </button>
          </div>
        ) : (
          <Picker
            onEmojiClick={handleEmojiClick}
            theme={resolvedTheme === "dark" ? Theme.DARK : Theme.LIGHT}
            width="min(320px, calc(100vw - 2rem))"
            height={380}
            lazyLoadEmojis
          />
        )}
      </PopoverContent>
    </Popover>
  );
};
