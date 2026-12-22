import Image from "next/image"
import Link from "next/link"
import {Site} from "@/components/marketing/site"
import "@/components/marketing/about.css"

export const metadata = {
  title:"About Knock",
  description:"Knock is a messaging app for everyday conversations with family and friends.",
}

export default function AboutPage() {
  return <Site page="about">
    <main id="main" tabIndex={-1}>
      <h1>About Knock</h1>
      <p>Knock is a messaging app for friends and family. Plan a weekend hike in a group chat, send the photo that made you laugh, or leave a voice note for someone who&rsquo;s still asleep halfway around the world.</p>
      <Link href="/signup" className="join dark:bg-foreground dark:text-background dark:hover:bg-emerald-100">Start chatting <span aria-hidden="true">↗</span></Link>
      <Image src="/knock/hike.webp" width={1100} height={420} alt="Friends celebrating together on a mountain at sunrise"/>
    </main>
  </Site>
}
