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
  text: string;
  seq: number;
  timestamp: number;
}

export interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password?: string;
}

export interface UserMessage {
    id: string;
    roomId: string;
    fromId: string;
    text: string;
    seq: number;
    createdAt: string;
}

export interface UserInfo {
    username: string,
    userId: string,
    email: string,
    avatar: string,
    room: string | null,
    messages: UserMessage[]
}

export type FieldErrors = Record<string, string>;

export interface ApiResult<T> {
    status: number;
    ok: boolean;
    data?: T;
    error?: string;
    fieldErrors?: FieldErrors;
}

export interface NavUserProps {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
}

export type Contacts = {
    firstName: string,
    lastName?: string,
    number: string,
}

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
};

export interface InviteLinkResult {
    token: string;
    invitedId?: string;
}

export interface joinRoomList {
    token: string,
    alreadyJoined: boolean,
}
