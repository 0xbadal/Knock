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

export type MessageHistoryProps = {
    // fromUsername: string | undefined;
    // mine?: (msg: MessageContext) => boolean;
    // prevMessages: MessagePage | undefined,
    // loadMore: () => void,
    loading: boolean | null,
}
