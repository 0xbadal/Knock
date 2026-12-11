"use client"

import { useUserContactInfo } from "@/app/api/_providers/contact-provider";
import { AvatarComponetProps } from "./interfaces";
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from "../ui/avatar";
import { cn } from "cn";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";

type TooltipPosition = { top: number; left: number };

export function UserAvatar({ size, hoverContext, onAvatarClick }: AvatarComponetProps) {
    const { userContactInfo } = useUserContactInfo();
    const contacts = userContactInfo ?? [];
    const MAX_AVATARS = 4;

    const anchorRef = useRef<HTMLDivElement>(null);
    const [tooltip, setTooltip] = useState<TooltipPosition | null>(null);

    const showTooltip = useCallback(() => {
        if (!hoverContext) return;
        const rect = anchorRef.current?.getBoundingClientRect();
        if (!rect) return;

        // Center under the avatar stack, but keep the box on screen. 130 is
        // half of the tooltip's 260px max-width.
        const half = 130;
        const left = Math.min(
            Math.max(rect.left + rect.width / 2, half + 8),
            window.innerWidth - half - 8,
        );
        setTooltip({ top: rect.bottom + 6, left });
    }, [hoverContext]);

    const hideTooltip = useCallback(() => setTooltip(null), []);

    const initials = (name: string | undefined) =>
        (name ?? "")
            .trim()
            .split(/\s+/)
            .map((part) => part.charAt(0))
            .slice(0, 2)
            .join("")
            .toUpperCase() || "?";

    return (
        <>
            {contacts.length > 0 && (
                <div
                    ref={anchorRef}
                    className="group/contacts relative"
                    onMouseEnter={showTooltip}
                    onMouseLeave={hideTooltip}
                    onFocusCapture={showTooltip}
                    onBlurCapture={hideTooltip}
                >
                    <AvatarGroup>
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
                </div>
            )}

            {tooltip && typeof document !== "undefined" && createPortal(
                <span
                    role="tooltip"
                    style={{ top: tooltip.top, left: tooltip.left }}
                    className="pointer-events-none fixed z-100 -translate-x-1/2 max-w-65 truncate rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background shadow-md animate-in fade-in duration-150"
                >
                    {hoverContext}
                </span>,
                document.body,
            )}
        </>
    );
}
