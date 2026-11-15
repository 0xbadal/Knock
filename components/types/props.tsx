import { MessageContext, MessagePage, UserSidebarData } from "./interfaces";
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
  status: "Online" | "Offline"
  isConnected: boolean
};

export type MessageLayoutProps = { 
    userData: UserInfo | undefined,
    messages: MessageContext[],
    sendMessage: (text: string, file: File, record: FormData) => void,
    toUserId: string | null,
    reactions: Record<string, string[]>,
    setReactions: React.Dispatch<React.SetStateAction<Record<string, string[]>>>,
    loadMore: () => void,
    loadingMore: boolean | null,
}

export type MessageHistoryProps = {
    // fromUsername: string | undefined;
    // mine?: (msg: MessageContext) => boolean;
    // prevMessages: MessagePage | undefined,
    // loadMore: () => void,
    loading: boolean | null,
}
