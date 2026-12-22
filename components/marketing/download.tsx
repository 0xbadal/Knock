"use client"

import {useState} from "react"
import Image from "next/image"
import Link from "next/link"
import {friends} from "./people"

const availability = {
  web:"Web is ready · Mobile apps coming soon",
  android:"Android preview · App coming soon",
  iphone:"iPhone preview · App coming soon",
}
type Platform = keyof typeof availability


export function Download() {
  const [platform,setPlatform] = useState<Platform>("web")
  return (
    <main data-platform={platform} className="get-knock" id="main" tabIndex={-1}>
      <div className="download-copy">
        <h1>Knock on<br/><em>your device.</em></h1>
        <p>Open Knock in your browser to chat, share photos and send voice notes. No download needed.</p>
        <fieldset aria-describedby="availability">
          <legend>Preview a device and check availability</legend>
          <label><input type="radio" name="platform" value="web" checked={platform==="web"} onChange={()=>setPlatform("web")}/>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 6.5h.2"/></svg>Web</label>
          <label><input type="radio" name="platform" value="iphone" checked={platform==="iphone"} onChange={()=>setPlatform("iphone")}/>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 5h2M11 19h2"/></svg>iPhone</label>
          <label><input type="radio" name="platform" value="android" checked={platform==="android"} onChange={()=>setPlatform("android")}/>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16a9 9 0 0 1 18 0ZM6 3l2.5 4.5M18 3l-2.5 4.5M8 12h.2M16 12h.2M5 19h14"/></svg>Android</label>
        </fieldset>
        <div id="availability" className="availability" role="status">{availability[platform]}</div>
        <Link className="join dark:bg-foreground dark:text-background dark:hover:bg-emerald-100" href="/chat">Open Knock on the web <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg></Link>
      </div>
      <div className="device-art" aria-hidden="true">
        <div className="device">
          <div className="device-bar dark:bg-card"><span>9:41</span><i></i><svg viewBox="0 0 48 16"><path d="M2 12v-2m4 2V7m4 5V4m5 2q6-6 12 0m-9 3q3-3 6 0m-3 3h.1"/><rect x="31" y="4" width="13" height="8" rx="2"/><path d="M47 7v2"/></svg></div>
          <div className="chat-screen dark:bg-card">
            <div className="chat-list"><b>Chats</b><div className="current-chat"><Image src="/knock/friend-0.jpg" alt="" width={110} height={110}/>Weekend crew</div>
              {friends.filter(person=>person.name!=="Mia").map(person=>
                <div key={person.name}><Image src={person.image} width={30} height={30} alt=""/>{person.name}</div>)}
            </div>
            <div className="sample-chat">
              <div className="chat-header"><Image src="/knock/friend-0.jpg" alt="" width={110} height={110}/><div>Weekend crew<small>Mia, Finn, Zoe, You</small></div></div>
              <div className="messages">
                <small>Today</small>
                <div className="message dark:bg-secondary dark:text-secondary-foreground"><b>Mia</b>Look what I found 🥹</div>
                <div className="trip"><Image src="/knock/hike.webp" alt="" width={400} height={180}/><span>❤️ 3</span></div>
                <div className="message mine">That sunrise was worth it!</div>
                <div className="message dark:bg-secondary dark:text-secondary-foreground"><b>Finn</b>Round two this weekend?</div>
              </div>
              <div className="composer"><svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></svg><span>Message</span><svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></div>
            </div>
          </div>
        </div>
        <Image className="app-icon" src="/kawaii-cat-logo.png" alt="" width={110} height={110}/>
        <div className="ping dark:bg-secondary dark:text-secondary-foreground"><Image src="/knock/friend-3.jpg" alt="" width={110} height={110}/><div><b>Zoe</b>Count me in! 🙌</div></div>
      </div>
    </main>
  )
}
