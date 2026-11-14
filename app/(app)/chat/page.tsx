import { ChatShell } from "@/components/features/Message/chat-shell"
import { ChatProvider } from "@/app/api/_providers/chat-provider"
import { SidebarGapSpacer } from "@/components/Nav-bar/sidebarGapSpacer";
import { NavActions } from "@/components/features/ChatSidebar/sidebarNavButtons";

export default function Chat() {

  return (
    <>
      <ChatProvider>
        <header className="sticky top-0 flex shrink-0 items-center gap-2 border-b bg-background p-4">
          <SidebarGapSpacer />
          <div className="min-w-0 flex-1 px-3">
            <NavActions />
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
          <ChatShell />
        </div>
      </ChatProvider>
    </>
  );
}
