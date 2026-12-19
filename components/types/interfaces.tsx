import { MessageContext } from "@/app/api/_lib/interfaces";
import type { ReactElement, Ref } from "react";
import { FieldError } from "react-hook-form";

// Re-exported so `providerTypes` and `_lib/nodejs/data` can import the chat
// message shape from this module (they only reference the type).
export type { MessageContext };

export interface MessageStructure {
  username: string;
  email: string;
  To: string;
  date: Date;
  active: boolean;
  message: string[];
}

export interface User {
    username: string;
    date: Date;
    status: boolean;
    avatar?: string;
}

export interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password?: string;
}

export interface UserSidebarData {
  toUserId: string;
  toUsername: string;
  toUserAvatar: string;
  lastMessage: string;
  lastMessageAt: string | null;
  // Number of messages/media from the other participant newer than this
  // user's read cursor (and clear cursor) in the conversation room.
  unreadCount: number;
}

export interface SidebarPage {
  fromUsername: string;
  sidebarData: UserSidebarData[];
}

export interface UserInfo {
    username: string,
    userId: string,
    email: string,
    avatar: string,
    createdAt: boolean,
    hasConversations: boolean,
}

export type FieldErrors = Record<string, string>;

export interface ApiResult<T> {
    status: number;
    ok: boolean;
    data?: T;
    error?: string;
    fieldErrors?: FieldErrors;
    // Machine-readable reason for a rejected request, e.g. PHONE_UNVERIFIED.
    code?: string;
}

export interface NavUserProps {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
}

export type Contacts = {
    firstName: string;
    lastName?: string;
    number: string;
}

export type ContactInfo = {
  contactId: string;   // the other user's id
  username: string;    // contactName ?? username
  avatar: string;      // other user's User.avatar ("" when null or hidden)
  number: string;      // other user's number
  // True only when the signed-in user blocked this contact. The reverse
  // (whether this contact blocked the signed-in user) is never exposed.
  blockedByMe?: boolean;
};

export interface ProfileInfo {
  profile: {
    name: string,
    roomId: string,
    createdAt: string,
    number: string,
    avatar: string,
  }
}

export type ContactFormValues = {
  firstName: string;
  lastName: string;
  phone: string;
};

export type ContactButtonSubmit = {
  title: string;
  context: string;
  slug?: string | null;
  refresh?: () => void;
  /**
   * Replaces the default drawer trigger. The contact-list header uses this to
   * render its own "New contact" button.
   */
  trigger?: ReactElement;
};

export type PhoneInputButtonProps = {
  submited: boolean | null;
  /** E.164 value owned by react-hook-form (wired through a `Controller`). */
  value: string;
  /** Receives the E.164 number, or "" when the field is cleared. */
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Forwarded to the visible input so `setFocus("phone")` can focus it. */
  inputRef?: Ref<HTMLInputElement>;
  error?: FieldError;
};

export interface InviteLinkResult {
    token: string;
    invitedId?: string;
}

export interface joinRoomList {
    joined: boolean,
    alreadyJoined: boolean,
}

export type NavItem = {
  title: string;
  url: string;
  icon: React.JSX.Element;
  isActive: boolean;
};
