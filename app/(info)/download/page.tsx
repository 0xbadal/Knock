import {Site} from "@/components/marketing/site"
import {Download} from "@/components/marketing/download"
import "@/components/marketing/download.css"

export const metadata = {
  title:"Download Knock · Knock",
  description:"Use Knock in your browser and check availability for iPhone and Android.",
}

export default function DownloadPage() {
  return <Site page="download"><Download/></Site>
}
