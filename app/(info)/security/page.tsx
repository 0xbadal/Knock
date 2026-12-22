import {Site} from "@/components/marketing/site"
import {Security} from "@/components/marketing/security"
import "@/components/marketing/security.css"

export const metadata = {
  title:"Privacy & security · Knock",
  description:"Learn how to block a contact, report unwanted messages and protect your Knock account.",
}

export default function SecurityPage() {
  return <Site page="security"><Security/></Site>
}
