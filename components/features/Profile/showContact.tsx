"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { MessageSquare, Phone, Search } from "lucide-react"
import { formatPhoneNumber } from "react-phone-number-input"

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ContactInfo } from "@/components/types/interfaces"

type ShowAddedContactsProps = {
    contacts: ContactInfo[]
    /** The add-contact drawer trigger, rendered in the header. */
    addContact?: React.ReactNode
}

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?"

// A stable pastel per contact, hue-rotated from the theme's primary so it works
// in light and dark without a hardcoded colour list. The dark tone is set as a
// separate variable because `dark:` can't recompute a relative colour inline.
function tintStyle(name: string): React.CSSProperties {
    const hue =
        Array.from(name).reduce(
            (total, char) => total + char.charCodeAt(0) * 17,
            0
        ) % 360
    return {
        "--contact-tint": `oklch(from var(--primary) 0.93 0.055 ${hue})`,
        "--contact-tint-dark": `oklch(from var(--primary) 0.3 0.045 ${hue})`,
    } as React.CSSProperties
}

function matches(contact: ContactInfo, query: string) {
    const needle = query.trim().toLowerCase()
    if (!needle) return true
    return (
        contact.username.toLowerCase().includes(needle) ||
        contact.number.toLowerCase().includes(needle)
    )
}

/**
 * The contact list for users who already have contacts. Rendered inside the
 * add-contact Drawer so the header's "New contact" trigger can open it.
 */
export function ShowAddedContacts({
    contacts,
    addContact,
}: ShowAddedContactsProps) {
    const router = useRouter()
    const [query, setQuery] = React.useState("")
    const visible = contacts.filter((contact) => matches(contact, query))

    const openConversation = (contact: ContactInfo) => {
        // Same deep link the add-contact flow uses: the chat page resolves the
        // number against the contact list and opens the conversation.
        router.push(`/chat?contact=${encodeURIComponent(contact.number)}`)
    }

    return (
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">
                        Contacts
                    </h1>
                    <Badge
                        variant="secondary"
                        className="h-6 min-w-6 rounded-full px-2 text-sm font-semibold text-primary"
                        aria-label={`${contacts.length} contacts`}
                    >
                        {contacts.length}
                    </Badge>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:w-64">
                        <Search
                            aria-hidden
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search contacts"
                            aria-label="Search contacts"
                            className="h-10 rounded-xl bg-card"
                            // Inline because the base input's `px-2.5` wins
                            // the cascade against an extra `pl-9` utility.
                            style={{ paddingLeft: "2.25rem" }}
                        />
                    </div>
                    {addContact}
                </div>
            </div>

            <div className="rounded-[22px] bg-card p-2 shadow-sm ring-1 ring-border/70">
                <p className="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    Contacts · {visible.length}
                </p>

                {visible.length === 0 ? (
                    <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                        No contacts match “{query}”.
                    </p>
                ) : (
                    <ul role="list" className="flex flex-col">
                        {visible.map((contact) => (
                            <li
                                key={contact.contactId}
                                className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/60"
                            >
                                <Avatar size="lg">
                                    {contact.avatar ? (
                                        <AvatarImage
                                            src={contact.avatar}
                                            alt=""
                                        />
                                    ) : null}
                                    <AvatarFallback
                                        className="bg-[var(--contact-tint)] text-sm font-semibold text-foreground dark:bg-[var(--contact-tint-dark)]"
                                        style={tintStyle(contact.username)}
                                    >
                                        {initials(contact.username)}
                                    </AvatarFallback>
                                </Avatar>

                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-foreground">
                                        {contact.username}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {formatPhoneNumber(contact.number) ??
                                            contact.number}
                                    </p>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon-lg"
                                        aria-label={`Message ${contact.username}`}
                                        title={`Message ${contact.username}`}
                                        onClick={() =>
                                            openConversation(contact)
                                        }
                                    >
                                        <MessageSquare />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon-lg"
                                        aria-label={`Call ${contact.username} (not available yet)`}
                                        title="Voice calls aren't available yet"
                                        disabled
                                    >
                                        <Phone />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    )
}
