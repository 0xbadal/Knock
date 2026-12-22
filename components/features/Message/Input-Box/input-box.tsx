"use client";

import * as React from "react";
import {
  Paperclip,
  SendHorizontal,
} from "lucide-react";
import { EmojiPicker } from "../emoji-picker";
import { VoiceRecorder } from "./voice-recorder";
import { RecordingPreview } from "./voice-record-preview";
import { useInputBox } from "./hooks/useInputBox";
import { useVoiceRecorder } from "./hooks/useVoiceRecorder";
import useFileUpload from "./hooks/useFileUpload";
import { FileUploadPreview } from "./file-upload-preview";
import { ChatInputProps } from "../interfaces";
import { useChat } from "@/app/api/_providers/chat-provider";
import { useUserContactInfo } from "@/app/api/_providers/contact-provider";

export function ChatInput(
  { onSend }
    : ChatInputProps) {
  const { selectedContact } = useChat();
  const { userContactInfo } = useUserContactInfo();
  const activeContactInfo = userContactInfo?.find(
    (contact) => contact.contactId === selectedContact?.toUserId,
  );
  const blockedByMe = activeContactInfo?.blockedByMe === true;

  const { text, setText, textareaRef, fileInputRef } = useInputBox()
  const { recording, setRecording, record, setRecord, recordBlob, setRecordBlob, recorderRef } = useVoiceRecorder()
  const {
    attachments,
    dragging,
    handleFileUpload,
    removeAttachment,
    clearAttachments,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileUpload();

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (blockedByMe) return;

    const files = attachments.map((a) => a.file);
    if (!text && !record && files.length === 0) return; // only block if everything is empty

    // Build FormData if we have a recording
    const formData = record ?? undefined;

    onSend(text ?? "", files.length ? files : undefined, formData ?? undefined);

    setText("");
    setRecord(null);
    setRecordBlob(null);
    clearAttachments();

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }
  };

  const handleRecorded = (blob: Blob) => {
    const form = new FormData();
    form.append("audio", blob, "recording.webm");
    setRecord(form);
    setRecordBlob(blob); // keep blob for the preview
  };

  const handleRemoveRecording = () => {
    setRecord(null);
    setRecordBlob(null);
  };

  const handleTextareaChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setText(e.target.value);

    // Auto resize
    e.target.style.height = "auto";
    e.target.style.height =
      Math.min(e.target.scrollHeight, 140) + "px";
  };

  const handleEmojiSelect = (emoji: string) => {
    const textarea = textareaRef.current;

    if (!textarea) {
      setText((prev) => prev + emoji);
      return;
    }

    // Insert at the caret / replace the selection, so the emoji lands where
    // the user expects and ends up in the same `value` that gets sent.
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const newValue =
      text?.substring(0, start) +
      emoji +
      text?.substring(end);

    setText(newValue);

    requestAnimationFrame(() => {
      textarea.focus();

      // UTF-16 offset, matching setSelectionRange's units.
      const cursorPosition = start + emoji.length;

      textarea.setSelectionRange(cursorPosition, cursorPosition);

      textarea.style.height = "auto";
      textarea.style.height =
        Math.min(textarea.scrollHeight, 140) + "px";
    });
  };

  const hasAttachments = attachments.length > 0;

  return (
    <div className="w-full px-3 py-3 sm:px-5">
      {/* Pending attachments sit above, outside the input box */}
      {(hasAttachments || recordBlob) && (
        <div className="mx-auto mb-2 flex w-full max-w-4xl flex-col gap-2">
          <FileUploadPreview
            attachments={attachments}
            removeAttachment={removeAttachment}
          />
          {recordBlob && (
            <RecordingPreview
              blob={recordBlob}
              onRemove={handleRemoveRecording}
            />
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          group relative mx-auto flex w-full max-w-4xl
          flex-col
          rounded-2xl
          border
          bg-card
          transition-all duration-200
          focus-within:border-ring
          focus-within:shadow-lg focus-within:shadow-primary/10
          ${dragging
            ? "border-ring bg-accent/40 shadow-lg shadow-primary/15"
            : "border-border shadow-sm"
          }
        `}
      >
        {/* Drop overlay, Used to drop files via input box */}
        {dragging && (
          <div
            aria-hidden
            className="
              pointer-events-none absolute inset-0 z-10
              flex items-center justify-center
              rounded-2xl bg-primary/10
            "
          >
            <span
              className="
                rounded-lg bg-card/95 px-3 py-1.5
                text-xs font-medium text-primary
                shadow-sm ring-1 ring-ring/20
              "
            >
              Drop files to attach
            </span>
          </div>
        )}

        {blockedByMe && (
          <p
            role="status"
            className="px-4 pt-3 text-xs font-medium text-muted-foreground"
          >
            You blocked this contact. Unblock to send a message.
          </p>
        )}

        {/* Textarea */}
        <div className="px-4 pt-4">
          <textarea
            ref={textareaRef}
            value={text ?? ""}
            name="input-field"
            rows={1}
            disabled={blockedByMe}
            onChange={handleTextareaChange}
            onKeyDown={(e) => {
              if (blockedByMe) return;
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Write a message..."
            className="
              block w-full
              min-h-7 max-h-35
              resize-none overflow-y-auto
              bg-transparent
              text-sm text-foreground
              placeholder:text-muted-foreground
              outline-none
              leading-7
              disabled:cursor-not-allowed disabled:opacity-60
            "
          />
        </div>

        {/* Bottom actions, file upload feature */}
        <div className="flex items-center justify-between px-3 pb-3 pt-2">

          {/* Left actions, file upload option appear here */}
          <div className={`flex items-center gap-1 ${blockedByMe ? "pointer-events-none opacity-50" : ""}`}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.zip"
              multiple
              disabled={blockedByMe}
              className="hidden"
              onChange={handleFileUpload}
            />

            {/* Attach button, badge shows how many files are queued */}
            <button
              type="button"
              disabled={blockedByMe}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach image"
              aria-pressed={hasAttachments}
              className={`
                relative flex h-9 w-9 items-center justify-center
                rounded-xl
                transition-all duration-200
                active:scale-95
                focus:outline-none focus:ring-2 focus:ring-ring
                ${hasAttachments
                  ? "bg-primary/15 text-primary hover:bg-primary/25"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
            >
              <Paperclip size={19} />
              {hasAttachments && (
                <span
                  className="
                    absolute -right-1 -top-1
                    flex h-4 min-w-4 items-center justify-center
                    rounded-full bg-primary px-1
                    text-[10px] font-semibold leading-none text-primary-foreground
                    ring-2 ring-card
                  "
                >
                  {attachments.length}
                </span>
              )}
            </button>

            <EmojiPicker
              mode="input"
              onEmojiSelect={handleEmojiSelect}
            />
          </div>

          {/* Right action, mic or submit button appear here */}
          <div className={blockedByMe ? "pointer-events-none opacity-50" : ""}>
            {blockedByMe ? (
              <button
                type="button"
                disabled
                aria-label="Send message"
                className="
                  flex h-10 w-10 items-center justify-center
                  rounded-xl
                  bg-primary text-primary-foreground
                  shadow-sm shadow-primary/25
                "
              >
                <SendHorizontal size={19} />
              </button>
            ) : text.trim() || record || hasAttachments ? (
              <button
                type="submit"
                aria-label="Send message"
                className="
                  flex h-10 w-10 items-center justify-center
                  rounded-xl
                  bg-primary text-primary-foreground
                  shadow-sm shadow-primary/25
                  transition-all duration-200
                  hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md
                  active:translate-y-0 active:scale-95
                  focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-card
                "
              >
                <SendHorizontal size={19} />
              </button>
            ) : (
              <VoiceRecorder
                onRecorded={handleRecorded}
                recording={recording}
                setRecording={setRecording}
                recorderRef={recorderRef}
              />
            )}
          </div>
        </div>
      </form>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        Press Enter to send · Shift + Enter for a new line
      </p>
    </div>
  );
}
