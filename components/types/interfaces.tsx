import { UseFormRegister, FieldError } from "react-hook-form";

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

export interface MessageContext {
  id: string;
  from: string;
  text?: string;
  file?: File;
  record?: FormData;
  seq: number;
  createdAt: string;
}

export interface MessagePage {
  messages: MessageContext[];
  nextCursor: number | null;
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
  lastMessageAt: string;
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
  avatar: string;      // other user's User.avatar ("" when null)
  number: string;      // other user's number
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
}

export type PhoneInputButtonProps = {
  submited: boolean | null;
  register: UseFormRegister<ContactFormValues>;
  name: "phone";
  error?: FieldError;
  defaultValue?: string; // E.164 number to pre-fill the field with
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
