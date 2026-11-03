"use client";

import * as React from "react";
import {
  Paperclip,
  SendHorizontal,
  Mic,
} from "lucide-react";
import { EmojiPicker } from "./emoji-picker";

export function ChatInput({
  onSend,
  onVoiceStart,
  onFileSelect,
}: {
  onSend: (text: string, files?: File[]) => void;
  onVoiceStart?: () => void;
  onFileSelect?: (files: File[]) => void;
}) {
  const [value, setValue] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [messageReactions, setMessageReactions] =
    React.useState<Record<string, string[]>>({});

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const text = value.trim();
    if (!text) return;

    onSend(text);
    setValue("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }
  };

  // Preserve the reaction so we can add reaction to backend
  const addReaction = (messageId: string, emoji: string) => {
    setMessageReactions((prev) => ({
      ...prev,
      [messageId]: [
        ...(prev[messageId] ?? []),
        emoji,
      ],
    }));
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (e.target.files?.length) {
      onFileSelect?.(Array.from(e.target.files));
      e.target.value = "";
    }
  };

  const handleTextareaChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setValue(e.target.value);

    // Auto resize
    e.target.style.height = "auto";
    e.target.style.height =
      Math.min(e.target.scrollHeight, 140) + "px";
  };

  const handleEmojiSelect = (emoji: string) => {
    const textarea = textareaRef.current;

    if (!textarea) {
      setValue((prev) => prev + emoji);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const newValue =
      value.substring(0, start) +
      emoji +
      value.substring(end);

    setValue(newValue);

    requestAnimationFrame(() => {
      textarea.focus();

      const cursorPosition = start + emoji.length;

      textarea.setSelectionRange(cursorPosition, cursorPosition);
    });
  };

  return (
    <div className="w-full px-3 py-3 sm:px-5">
      <form
        onSubmit={handleSubmit}
        className="
          group mx-auto flex w-full max-w-4xl
          flex-col
          rounded-2xl
          border border-gray-200/80
          bg-white
          shadow-[0_4px_20px_rgba(0,0,0,0.05)]
          transition-all duration-200
          focus-within:border-blue-400
          focus-within:shadow-[0_4px_24px_rgba(59,130,246,0.12)]
        "
      >
        {/* Textarea */}
        <div className="px-4 pt-4">
          <textarea
            ref={textareaRef}
            value={value}
            name="input-field"
            rows={1}
            onChange={handleTextareaChange}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Write a message..."
            className="
              block w-full
              min-h-[28px] max-h-[140px]
              resize-none overflow-y-auto
              bg-transparent
              text-sm text-gray-800
              placeholder:text-gray-400
              outline-none
              leading-7
            "
          />
        </div>

        {/* Bottom actions */}
        <div className="flex items-center justify-between px-3 pb-3 pt-2">

          {/* Left actions */}
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach image"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100"
            >
              <Paperclip size={19} />
            </button>

            <EmojiPicker
              mode="input"
              onEmojiSelect={handleEmojiSelect}
            />

            {/* <EmojiPicker
              mode="reaction"
              reactions={messageReactions[msg.id] ?? []}
              onReactionChange={(newReactions) =>
                setMessageReactions((prev) => ({
                  ...prev,
                  [msg.id]: newReactions,
                }))
              }
            /> */}
          </div>

          {/* Right action */}
          <div>
            {value.trim() ? (
              <button
                type="submit"
                aria-label="Send message"
                className="
                  flex h-10 w-10 items-center justify-center
                  rounded-xl
                  bg-blue-600 text-white
                  shadow-sm
                  transition-all duration-200
                  hover:bg-blue-700 hover:shadow-md
                  active:scale-95
                "
              >
                <SendHorizontal size={19} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onVoiceStart?.()}
                aria-label="Voice input"
                className="
                  flex h-10 w-10 items-center justify-center
                  rounded-xl
                  bg-gray-100 text-gray-600
                  transition-all duration-200
                  hover:bg-gray-200 hover:text-gray-900
                  active:scale-95
                "
              >
                <Mic size={19} />
              </button>
            )}
          </div>
        </div>
      </form>

      <p className="mt-2 text-center text-[11px] text-gray-400">
        Press Enter to send · Shift + Enter for a new line
      </p>
    </div>
  );
}
