import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { NavActions } from "@/components/Nav-bar/navActions"
import { ChatShell } from "@/components/features/Message/chat-shell"
import { ChatProvider } from "@/app/api/_providers/chat-provider"

export default function Chat() {

  return (
    <>
      <ChatProvider>
        <header className="sticky top-0 flex shrink-0 items-center gap-2 border-b bg-background p-4">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>Chats</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto px-3">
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
