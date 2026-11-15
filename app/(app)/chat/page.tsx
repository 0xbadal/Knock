"use client"

import { ChatShell } from "@/components/features/Message/chat-shell"
import { ChatProvider } from "@/app/api/_providers/chat-provider"
import { SidebarNav } from "@/components/features/ChatSidebar/sidebarNavButtons";

export default function Chat() {  
  return (
    <>
      <ChatProvider>
        <SidebarNav />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
          <ChatShell />
        </div>
      </ChatProvider>
    </>
  );
}
