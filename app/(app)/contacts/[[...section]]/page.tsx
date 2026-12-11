import { ContactButoon } from "@/components/features/Profile/addContact";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contacts",
}

export default async function page(props: PageProps<"/contacts/[[...section]]">) {
  const { section } = await props.params
  const crumb = section?.[0]

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-[orientation=vertical]:h-4"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/chat" />}>
                Chats
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {crumb ? (
                <BreadcrumbLink render={<Link href="/contacts" />}>
                  Contacts
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>Contacts</BreadcrumbPage>
              )}
            </BreadcrumbItem>
            {crumb && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{crumb}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-1 p-6 text-center">
        <h1 className="text-2xl text-foreground">Add Contacts</h1>
        <p className="text-muted-foreground p-1">
          You have no contacts on Knock yet.<br />
        </p>
        <span className="text-muted-foreground">
          <pre /> How about adding them?
        </span>
        <ContactButoon title={"New Contact"} context={"New Contact"} slug={section?.[0] ?? null} />
      </div>
    </div>
  );
}
