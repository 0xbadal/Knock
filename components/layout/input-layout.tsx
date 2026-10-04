"use client";

import * as React from "react";
import { Mic, Paperclip, SendHorizontal } from "lucide-react";
import {
  InputGroup,
  InputGroupTextarea,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import { Button } from "@/components/ui/button";

export function ChatInput({
  onSend,
  onVoiceStart,
  onFileSelect,
}: {
  onSend: (text: string, files?: File[]) => void;
  onVoiceStart: () => void;
  onFileSelect: (files: File[]) => void;
}) {
  const [value, setValue] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSend(value);
    setValue("");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      onFileSelect(Array.from(e.target.files));
      e.target.value = ""; // reset so re-selecting same file works
    }
  };

  return (
    <form onSubmit={handleSubmit} className="shrink-0">
      <InputGroup>
        <InputGroupTextarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Type your message…"
          className="min-h-20 resize-none"
        />
        <InputGroupAddon align="block-end">
          {/* Hidden file input for image upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <InputGroupButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Attach image"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={16} />
          </InputGroupButton>

          <InputGroupButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Voice input"
            onClick={onVoiceStart}
          >
            <Mic size={16} />
          </InputGroupButton>

          <InputGroupButton
            type="submit"
            variant="default"
            size="icon"
            aria-label="Send message"
            disabled={!value.trim()}
          >
            <SendHorizontal size={16} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
