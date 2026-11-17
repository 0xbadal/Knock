import Picker, { EmojiClickData } from "emoji-picker-react";
import { SmileIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { EmojiPickerProps } from "./interfaces";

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

  // Each picker owns its open state unless a caller explicitly controls it.
  // A shared flag would open every picker on the page at once.
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const changeOpen = setOpen ?? setInternalOpen;

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    const emoji = emojiData.emoji;

    if (isReaction) {
      // One reaction per person: picking a different emoji replaces the
      // current one, picking the same emoji again removes it.
      onReactionChange?.(reactions.includes(emoji) ? [] : [emoji]);
    } else {
      onEmojiSelect?.(emoji);
    }

    changeOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={changeOpen}>
      <div className={cn("flex min-w-0 items-center gap-1", isReaction && "px-1 pt-1 pb-1")}>
        {/* Current reactions */}
        {isReaction && reactions.length > 0 && (
          <div className="flex max-w-44 flex-wrap items-center gap-1">
            {reactions.map((reaction, index) => (
              <span
                key={`${reaction}-${index}`}
                className="rounded-full bg-muted px-1.5 py-0.5 text-xs leading-none text-foreground ring-1 ring-border"
              >
                {reaction}
              </span>
            ))}
          </div>
        )}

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
        className="w-auto overflow-hidden p-0 shadow-lg ring-0"
      >
        <Picker
          onEmojiClick={handleEmojiClick}
          width="min(320px, calc(100vw - 2rem))"
          height={380}
          lazyLoadEmojis
        />
      </PopoverContent>
    </Popover>
  );
};
