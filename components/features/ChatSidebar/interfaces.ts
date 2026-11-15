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
  copied: boolean,
  setCopied: Dispatch<SetStateAction<boolean>>,
};

export type ShareDialogComponentProps = {
  url: string,
  title: string,
  copied: boolean,
  setCopied: Dispatch<SetStateAction<boolean>>,
}
