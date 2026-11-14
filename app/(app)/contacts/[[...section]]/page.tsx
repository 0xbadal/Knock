import { ContactButoon } from "@/components/features/Profile/addContact";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
}

export default async function page(props: PageProps<"/contacts/[[...section]]">) {  
  const { section } = await props.params
      
    return (
        <>
            <div className="flex flex-col items-center justify-center h-screen">
                <h1 className="text-2xl text-black">Add Contacts</h1>
                <p className="text-gray-600 p-1">
                    You have no contacts on Knock yet.<br />
                </p>
                <span className="text-gray-600">
                    <pre /> How about adding them?
                </span>
                <ContactButoon title={"New Contacts"} context={"New Contact"} slug={section?.[0] ?? null} />
            </div>
        </>
    );
}
