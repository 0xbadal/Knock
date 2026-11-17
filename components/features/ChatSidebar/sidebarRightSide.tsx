import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ShareDialog } from "./Avatar/shareLink"
import { CreditCardIcon, LibraryBig, Settings, UserRoundPlus } from "lucide-react"
import Link from "next/link"
import { SidebarRightSideProps } from "./interfaces"

/**
 * @dev This component is used when user hasn't clicked on any user, it shows the component 
 * That will user see before starting chat and clicking a specific user.
 */
export function SidebarRightSide({ user, isMobile, shareOpen, inviteUrl, copied, setShareOpen, setCopied, openShare }: SidebarRightSideProps) {

  return (
    <>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="default">
            <Avatar className="size-22">
              <AvatarImage
                src={user?.avatar}
                className="grayscale"
              />
              <AvatarFallback>LR</AvatarFallback>
            </Avatar>
          </EmptyMedia>
          <EmptyTitle className="text-black text-xl font-medium">{user?.username}</EmptyTitle>
          <EmptyDescription>
            Welcome to Knock, {user?.username}!  🎉 We're thrilled to have you. Let's get you started. Try below features to see how it works.
          </EmptyDescription>
        </EmptyHeader>
        <div className="flex justify-between group-hover:bg-gray-200 px-4">
          {/* Invite link button */}
          <button className="text-black hover:bg-gray-200 rounded px-4"
            onClick={openShare}>
            <CreditCardIcon /> Invite
          </button>
          {/* User contact list button */}
          <button className="text-black hover:bg-gray-200 rounded p-4">
            <UserRoundPlus />
            <Link href={"/contacts"}>Contacts</Link>
          </button>
          {/* Settings button */}
          <button className="text-black hover:bg-gray-200 rounded p-4">
            <Settings />
            <Link href={"/settings"}>Settings</Link>
          </button>
          {/* Documentation button */}
          <button className="text-black hover:bg-gray-200 rounded p-4">
            <LibraryBig />
            <Link href={"/docs"}>Docs</Link>
          </button>
        </div>
      </Empty>

      {/* Rendered outside the dropdown: closing the menu would unmount it. */}
      <ShareDialog
        url={inviteUrl}
        title="Invite"
        shareOpen={shareOpen}
        onOpenChange={setShareOpen}
        showTrigger={false}
        isMobile={isMobile}
        copied={copied}
        setCopied={setCopied}
      />
    </>
  );
}
