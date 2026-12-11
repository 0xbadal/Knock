import { UserInfo } from "@/components/types/interfaces";
import { Dispatch, SetStateAction } from "react";

/**
 * @Note ShareLink interfaces
 */
export type ShareDialogProps = {
  url: string;
  title: string;
  shareOpen: boolean;
  onOpenChange: (open: boolean) => void;
  showTrigger: boolean;
  isMobile: boolean
};

export type ShareDialogComponentProps = {
  url: string,
  title: string,
}

/**
 * @Note SidebarUserAvatar interface
 */
export interface NavUserProps {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
}

/**
 * @Note Logout button interface
 */
export type LogoutAskButtonProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmLogout: () => void;
}

/**
 * @Note chat page right side copoenent interface
 */
export type SidebarIntroCardProps = {
  user: UserInfo,
  isMobile: boolean,
  shareOpen: boolean,
  setShareOpen: Dispatch<SetStateAction<boolean>>,
  inviteUrl: string,
  openShare: () => void,
}
