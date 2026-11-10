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
import { ChatInputProps } from "@/components/types/messageInterface";
import { FileUploadPreview } from "./file-upload-preview";

export function ChatInput(
  { onSend }
    : ChatInputProps) {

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

    const files = attachments.map((a) => a.file);
    if (!text && !record && files.length === 0) return; // only block if everything is empty

    // Build FormData if we have a recording
    const formData = record ?? undefined;

    onSend(text ?? "", files.length ? files : undefined, formData);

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
          bg-white
          transition-all duration-200
          focus-within:border-blue-400
          focus-within:shadow-[0_4px_24px_rgba(59,130,246,0.12)]
          ${dragging
            ? "border-blue-400 bg-blue-50/40 shadow-[0_4px_24px_rgba(59,130,246,0.18)]"
            : "border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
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
              rounded-2xl bg-blue-500/10
            "
          >
            <span
              className="
                rounded-lg bg-white/95 px-3 py-1.5
                text-xs font-medium text-blue-600
                shadow-sm ring-1 ring-blue-100
              "
            >
              Drop files to attach
            </span>
          </div>
        )}

        {/* Textarea */}
        <div className="px-4 pt-4">
          <textarea
            ref={textareaRef}
            value={text ?? ""}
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
              min-h-7 max-h-35
              resize-none overflow-y-auto
              bg-transparent
              text-sm text-gray-800
              placeholder:text-gray-400
              outline-none
              leading-7
            "
          />
        </div>

        {/* Bottom actions, file upload feature */}
        <div className="flex items-center justify-between px-3 pb-3 pt-2">

          {/* Left actions, file upload option appear here */}
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*,application/pdf,.pdf,.doc,.docx"
              multiple
              className="hidden"
              onChange={handleFileUpload}
            />

            {/* Attach button, badge shows how many files are queued */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach image"
              aria-pressed={hasAttachments}
              className={`
                relative flex h-9 w-9 items-center justify-center
                rounded-xl
                transition-all duration-200
                active:scale-95
                focus:outline-none focus:ring-2 focus:ring-blue-500
                ${hasAttachments
                  ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                }
              `}
            >
              <Paperclip size={19} />
              {hasAttachments && (
                <span
                  className="
                    absolute -right-1 -top-1
                    flex h-4 min-w-4 items-center justify-center
                    rounded-full bg-blue-600 px-1
                    text-[10px] font-semibold leading-none text-white
                    ring-2 ring-white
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
          <div>
            {text.trim() || record || hasAttachments ? (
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
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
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

      <p className="mt-2 text-center text-[11px] text-gray-400">
        Press Enter to send · Shift + Enter for a new line
      </p>
    </div>
  );
}
