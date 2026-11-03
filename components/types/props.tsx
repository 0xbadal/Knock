import { MessageContext, UserSidebarData } from "./interfaces";
import { NavItem, SidebarPage, UserInfo } from "./interfaces"
import { Sidebar } from "../ui/sidebar";

export type MessageSidebarProps = React.ComponentProps<typeof Sidebar> & {
  selectedContact: UserSidebarData | null;
  onSelectContact: React.Dispatch<React.SetStateAction<UserSidebarData | null>>;
  userData: UserInfo | undefined;
  userSidebarData: SidebarPage | undefined;
  sidebarLoading: boolean;
  activeItem: NavItem;
  setActiveItem: React.Dispatch<React.SetStateAction<NavItem>>;
  setOpen: (open: boolean) => void;
};

export type MessageLayoutProps = { 
    userData: UserInfo | undefined,
    messages: MessageContext[],
    sendMessage: (text: string) => void,
    toUserId: string | null,
}

export type MessageHistoryProps = {
    user: UserInfo | undefined;
    contactId: string | null;
    mine?: (msg: MessageContext) => boolean;
}
