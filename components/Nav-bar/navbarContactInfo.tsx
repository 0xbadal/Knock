"use client"

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ChevronRight,
  CircleAlert,
  CircleMinus,
  CircleOff,
  ImageIcon,
  Images,
  Trash2,
  X,
} from "lucide-react";

import { useUserContactInfo } from "@/app/api/_providers/contact-provider";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { ContactInfo } from "@/components/types/interfaces";
import {
  AvatarComponetProps,
  NavbarContactInfoProps,
} from "@/components/Nav-bar/interfaces";
import { EditContact } from "../features/Profile/editContact";
import ImageModal from "../features/Profile/imageViewer";
import { MediaViewer } from "../features/Profile/media/mediaViewer";
import { blockUser, clearUserChat, deleteUserChat, reportUser } from "@/app/api/_lib/navbar";
import { AlertButton } from "./alertButtons";
import { EventMessage } from "./eventMessage";

const MAX_AVATARS = 4;

const initials = (name: string | undefined) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

export function NavbarContactInfo({ isMobile }: NavbarContactInfoProps) {
  const { userContactInfo } = useUserContactInfo();
  const contacts = userContactInfo ?? [];

  const [open, setOpen] = useState(false);
  // Which contact in the stack the drawer is showing.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Full-screen photo is separate from the selection: closing the photo must
  // not wipe the details the drawer is displaying.
  const [photo, setPhoto] = useState<ContactInfo | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const selected =
    contacts.find((contact) => contact.contactId === selectedId) ?? contacts[0];

  const displayName = selected?.username?.trim() || "Unknown contact";
  const displayNumber = selected?.number?.trim() || "No phone number";

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);

    if (!nextOpen) {
      setPhoto(null);
      setSelectedId(null);
    }
  };

  // Every contact action reports its outcome through this one slot, so only
  // the latest result is on screen and the message disappears on its own.
  // `id` remounts the toast when a new result arrives, restarting its timer.
  const [feedback, setFeedback] = useState<{
    id: number;
    title: string;
    description?: string;
    tone: "success" | "error";
  } | null>(null);
  const feedbackId = useRef(0);

  const notify = (
    title: string,
    tone: "success" | "error" = "success",
    description?: string,
  ) => setFeedback({ id: ++feedbackId.current, title, tone, description });

  // Clear contact user chat from user side, this action will not delete chat from other user side.
  const [clearChat, setClearChat] = useState(false);
  const handleClearChat = async () => {
    setClearChat(false); // close the confirmation first, the toast reports the result
    const result = await clearUserChat(displayNumber);
    if (!result.ok) {
      notify("Couldn't clear this chat", "error", result.error);
      return;
    }
    notify("Chat cleared", "success", "Messages were removed from your side.");
  };

  // Block contact user from user list
  const [blockedUser, setBlockedUser] = useState(false);
  const handleBlockUser = async () => {
    setBlockedUser(false);
    const result = await blockUser(displayNumber);
    if (!result.ok) {
      notify(`Couldn't block ${displayName}`, "error", result.error);
      return;
    }
    notify(`${displayName} blocked`, "success", "You won't see messages from this contact anymore.");
  };

  // Delete chat, removes the contact user chat and contact user from user contact list as well.
  const [deleteChat, setDeletedChat] = useState(false);
  const handleDeleteChat = async () => {
    setDeletedChat(false);
    const result = await deleteUserChat(displayNumber);
    if (!result.ok) {
      notify("Couldn't delete this chat", "error", result.error);
      return;
    }
    notify("Chat deleted", "success", "The chat was removed from your contact list.");
  };

  // Report the user for their misbehaviour or inappropriate language
  const handleReportUser = async () => {
    const result = await reportUser(displayNumber);
    if (!result.ok) {
      notify(`Couldn't report ${displayName}`, "error", result.error);
      return;
    }
    notify("User reported", "success", "Thanks for letting us know — we'll review this conversation.");
  };

  // Nothing to show: the avatars (and the trigger) only exist with contacts.
  if (contacts.length === 0) return null;

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="right">
      <DrawerTrigger
        render={
          <Button
            variant="ghost"
            aria-label="Open contact info"
            className="-ml-6 size-auto gap-0 rounded-full bg-transparent p-0 hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent"
          >
            <AvatarComponet size="size-11" hoverContext="Contact info" />
            <p className="p-2 text-black">{displayName}</p>
          </Button>
        }
      />

      <DrawerContent className="max-md:w-full max-md:max-w-full">
        {/* Header: close on the left, edit on the right */}
        <DrawerHeader className="flex flex-row items-center justify-between gap-1 px-3 py-2">
          <DrawerClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close contact info"
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <X />
              </Button>
            }
          />

          <EditContact
            isMobile={isMobile}
            swipeDirection="right"
            username={selected?.username}
            number={selected?.number}
          />
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-3">
          {/* Identity: the whole stack, so every contact stays reachable.
              Clicking an avatar selects that contact; "View photo" opens it. */}
          <div className="flex flex-col items-center gap-3 px-4 pt-2 pb-5">
            <AvatarComponet
              size="size-26"
              hoverContext="Select contact"
              onAvatarClick={(contact) => setSelectedId(contact.contactId)}
            />

            <div className="flex w-full flex-col items-center gap-0.5 text-center">
              <DrawerTitle className="max-w-full truncate text-lg font-semibold">
                {displayName}
              </DrawerTitle>
              <p className="text-sm text-muted-foreground tabular-nums">
                {displayNumber}
              </p>
            </div>
          </div>

          {/* Primary actions */}
          <ActionRow
            icon={<ImageIcon />}
            label="View photo"
            onClick={() => selected && setPhoto(selected)}
          />
          <ActionRow
            icon={<Images />}
            label="Media, links, and docs"
            trailing={<ChevronRight className="size-4 text-muted-foreground" />}
            onClick={() => { setMediaOpen(true) }}
          />

          {mediaOpen && <MediaViewer
            open={mediaOpen}
            onOpenChange={setMediaOpen}
            isMobile={isMobile}
            swipeDirection="right"
          />}

          <Separator className="my-2" />

          {/* Destructive / safety actions */}
          <ActionRow
            tone="danger"
            icon={<CircleMinus />}
            label="Clear chat"
            hint="Removes the messages but keeps the chat"
            onClick={() => { setClearChat(true); }}
          />
          {clearChat &&
            <AlertButton
              title={"Clear chat"}
              open={clearChat}
              onOpenChange={setClearChat}
              onConfirm={handleClearChat}
            />
          }

          <ActionRow
            tone="danger"
            icon={<CircleOff />}
            label={`Block ${displayName}`}
            onClick={() => { setBlockedUser(true) }}
          />
          {blockedUser &&
            <AlertButton
              title={"Block user"}
              open={blockedUser}
              onOpenChange={setBlockedUser}
              onConfirm={handleBlockUser}
            />}

          <ActionRow
            tone="danger"
            icon={<CircleAlert />}
            label={`Report ${displayName}`}
            onClick={handleReportUser}
          />

          {feedback && (
            <EventMessage
              key={feedback.id}
              title={feedback.title}
              description={feedback.description}
              tone={feedback.tone}
              onClose={() => setFeedback(null)}
            />
          )}

          <ActionRow
            tone="danger"
            icon={<Trash2 />}
            label="Delete chat"
            hint="Removes the chat from your chat list"
            onClick={() => { setDeletedChat(true) }}
          />
          {deleteChat &&
            <AlertButton
              title={"Delete chat"}
              description={"This will also remove the user from chat list"}
              open={deleteChat}
              onOpenChange={setDeletedChat}
              onConfirm={handleDeleteChat}
            />}

        </div>

        {/* Full-screen photo or big initials when the contact has no photo.
            Portaled to <body>: this component lives inside the sticky header */}
        {photo &&
          createPortal(
            <ImageModal
              src={photo.avatar || undefined}
              alt={photo.username}
              fallbackInitials={initials(photo.username)}
              onClose={() => setPhoto(null)}
            />,
            document.body,
          )}
      </DrawerContent>
    </Drawer>
  );
}

/**
 * @dev One row in the contact-info action list. Rows are full-width and
 * share the same height/spacing so the drawer reads as a single list.
 */
function ActionRow({
  icon,
  label,
  hint,
  trailing,
  tone = "default",
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  trailing?: ReactNode;
  tone?: "default" | "danger";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        tone === "danger"
          ? "text-destructive hover:bg-destructive/10"
          : "text-foreground hover:bg-muted",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center [&>svg]:size-4",
          tone === "danger" ? "text-destructive" : "text-muted-foreground",
        )}
        aria-hidden="true"
      >
        {icon}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{label}</span>
        {hint && (
          <span className="block truncate text-xs text-muted-foreground">
            {hint}
          </span>
        )}
      </span>

      {trailing && <span className="shrink-0">{trailing}</span>}
    </button>
  );
}

function AvatarComponet({ size, hoverContext, onAvatarClick }: AvatarComponetProps) {
  const { userContactInfo } = useUserContactInfo();
  const contacts = userContactInfo ?? [];

  return (
    <>
      {contacts.length > 0 && (
        <div className="group/contacts relative">
          <AvatarGroup className="transition-transform duration-200 hover:-translate-y-0.5">
            {contacts.slice(0, MAX_AVATARS).map((contact) => (
              <Avatar
                className={cn(size, onAvatarClick && "cursor-pointer")}
                key={contact.contactId}
                onClick={
                  onAvatarClick
                    ? (e) => {
                      e.stopPropagation(); // don't also fire the wrapper button
                      onAvatarClick(contact);
                    }
                    : undefined
                }
              >
                {contact.avatar ? (
                  <AvatarImage src={contact.avatar} alt={contact.username} />
                ) : null}
                <AvatarFallback className="text-[11px] font-semibold">
                  {initials(contact.username)}
                </AvatarFallback>
              </Avatar>
            ))}
            {contacts.length > MAX_AVATARS && (
              <span
                aria-label={`${contacts.length - MAX_AVATARS} more contacts`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground ring-2 ring-background"
              >
                +{contacts.length - MAX_AVATARS}
              </span>
            )}
          </AvatarGroup>

          {/* Hover caption absolutely positioned so it never shifts layout */}
          <span className="pointer-events-none absolute top-full left-0 z-50 mt-1.5 max-w-[260px] truncate rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background opacity-0 shadow-md transition-opacity duration-150 group-hover/contacts:opacity-100">
            {hoverContext}
          </span>
        </div>
      )}
    </>
  );
}
