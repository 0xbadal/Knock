import { ContactInfo } from "../types/interfaces";

export type EditContactInfoProps = {
  isMobile: boolean;
  swipeDirection: SwipeDirection;
  username: string | undefined;
  number: string | undefined;
  errors?: string; // Errors from server zod checks
  contactError?: string; // Api errors
}

type SwipeDirection = "left" | "right" | "up" | "down";

export type EditContactInfo = {
    firstName: string;
    lastName: string;
    username: string;
    phoneNumber: string;
}

export type NavbarContactInfoProps = {
  isMobile: boolean;
}

export type AvatarComponetProps = {
  size: string; // minimize or maximize avatar size
  hoverContext: string; // text to show when hover on avatar
  onAvatarClick?: (contact: ContactInfo) => void; // open one specific contact's photo
}
