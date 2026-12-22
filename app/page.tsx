import type {CSSProperties} from "react"
import Image from "next/image"
import Link from "next/link"
import {Mic, Phone, Video} from "lucide-react"
import {Site} from "@/components/marketing/site"
import {friends} from "@/components/marketing/people"
import {MessagePreview} from "@/components/marketing/message-preview"
import {LandingMotion} from "@/components/marketing/landing-motion"
import "@/components/marketing/landing.css"

export const metadata = {
  title:"Knock — All your people",
  description:"Keep in touch with friends and family through messages, photos, group chats and voice notes.",
}

function CallPreview() {
  return (
    <div id="calls" tabIndex={-1} className="calls" role="region" aria-labelledby="calls-title">
      <div className="call-copy">
        <h2 id="calls-title">Never miss <br/>a <mark>moment</mark> with <br/>voice and <br/><span>video calls</span></h2>
        <p>From chaotic group calls with classmates to Sunday check-ins with Mom, every video call feels like sitting in the same room.</p>
        <div className="call-switch dark:border-border dark:bg-secondary" role="group" aria-label="Choose a call preview">
          <label><input type="radio" name="call-mode" value="video" defaultChecked/><Video size={20}/>Video</label>
          <label><input type="radio" name="call-mode" value="voice"/><Phone size={20}/>Voice</label>
        </div>
      </div>
      <div className="call-device" aria-hidden="true">
        <Image src="/knock/family-call.webp" alt="" width={400} height={660}/>
        <Image className="voice-avatar" src="/knock/family-call.webp" alt="" width={400} height={660}/>
        <div className="caller">Mom &amp; Dad<small>04:26</small></div>
        <div className="self-view"><Image src="/knock/leo.jpg" alt="" width={110} height={110}/></div>
        <div className="call-wave">{Array.from({length:27},(_,i) => <i key={i} style={{height:Math.round(6+30*Math.abs(Math.sin(i*2)*Math.cos(i*.25)))}}/>)}</div>
        <div className="call-controls"><span><Mic size={20}/></span><span><Video size={20}/></span><span><Phone size={20}/></span></div>
      </div>
    </div>)
}

function Sharing() {
  return <>
    <div id="groups" tabIndex={-1} className="sharing group-story">
      <div>
        <h2>Keep the whole <br/><em>group close.</em></h2>
        <p>Pick a trail, share the view, and start planning the next trip before everyone’s even home.</p>
        <a href="#preview">Preview messages <span aria-hidden="true">→</span></a>
      </div>
      <div className="group-phone" role="group" aria-label="Example group conversation">
        <div className="group-title dark:bg-card dark:text-card-foreground"><Image src="/knock/friend-0.jpg" alt="" width={110} height={110}/><div>Weekend crew<small>Mia, Finn, Zoe, You</small></div></div>
        <div className="group-photo"><Image loading="lazy" src="/knock/hike.webp" alt="Five friends celebrating at sunrise on a mountain" width={400} height={180}/><span className="dark:bg-card dark:text-card-foreground">❤️ 🙌</span></div>
        <div className="reply dark:bg-secondary dark:text-secondary-foreground"><b>Mia</b>Worth the 5 am start!</div>
        <div className="reply dark:bg-secondary dark:text-secondary-foreground"><b>Finn</b>Same time next Sunday?</div>
        <div className="reply dark:bg-secondary dark:text-secondary-foreground"><b>Zoe</b>Only if you bring coffee ☕</div>
      </div>
    </div>
    <div id="sharing" tabIndex={-1} className="sharing photo-story">
      <div>
        <h2>Say it <br/><em>your way.</em></h2>
        <p>Send the photo that made you both laugh. Add a heart, or tell the whole story in a voice note.</p>
        <Link href="/signup">Start chatting <span aria-hidden="true">→</span></Link>
      </div>
      <div className="story-shot">
        <Image loading="lazy" src="/knock/strawberry.webp" alt="Two friends laughing together in the sunshine" width={400} height={660}/>
        <svg viewBox="0 0 110 110" fill="none" stroke="#ff92cf" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M37 90Q-9 5 31 9Q54 11 57 42Q95 9 102 39Q109 61 37 90Z"/>
          <path stroke="#fc419d" d="M39 98Q-5 97 6 79Q10 72 23 80Q17 60 31 62Q45 64 39 98Z"/>
        </svg>
        <span>🍓 Berry good day</span>
      </div>
    </div></>
}

function Questions() {
  return <div className="faq dark:bg-background dark:text-foreground" role="region" aria-labelledby="faq-title">
    <h2 id="faq-title">Frequently asked questions</h2>
    <p>Find out how to start a chat, share photos, and personalize Knock.</p>
      <details name="knock-faq" open><summary>How do I get started with Knock?</summary><p>Select <Link href="/signup">Start chatting</Link> to create an account. If you already have one, <Link href="/login">log in</Link> to open your conversations.</p></details>
      <details name="knock-faq"><summary>What can I share in a chat?</summary><p>Send a text, attach a photo or file, or record a voice note. You can also react to individual messages.</p></details>
      <details name="knock-faq"><summary>How do I find older messages?</summary><p>Scroll up in a conversation. Knock loads earlier messages as you reach the top.</p></details>
      <details name="knock-faq"><summary>Can I change how my chats look?</summary><p>Open Settings to choose a wallpaper, change your accent color, or pick a different message bubble style.</p></details>
      <details name="knock-faq"><summary>How do I block or report someone?</summary><p>Open the chat and select their name. You can <Link href="/security#features">try these controls in the privacy preview</Link> before using them in a conversation.</p></details>
      <details name="knock-faq"><summary>Where can I download the mobile app?</summary><p>The iPhone and Android apps are coming soon. <Link href='/download'>Check availability</Link> or <Link href='/chat'>open Knock in your browser</Link>.</p></details>
  </div>
}

export default function Home() {
  return <Site page="landing" after={<Questions/>}>
    <main>
    <h1 id="intro" tabIndex={-1}>All your people.<br/>One little <em>knock.</em></h1>
    <p className="hero-caption">Send a photo, leave a voice note, or <span>just say hi{" "}
      <span className="words privacy-words"><span>privately.</span><span aria-hidden="true">securely.</span></span></span></p>
    <Link className="join dark:bg-foreground dark:text-background dark:hover:bg-emerald-100" href="/signup">Start chatting <span aria-hidden="true">↗</span></Link>
    <MessagePreview/>
    <div className="reveal-track">
      <div className="reveal-stage">
        <p>It starts with <em>a message.</em></p>
        <p>Then you hear <em>their laugh.</em></p>
      </div>
    </div>
    <div className="feature-flow">
    <svg className="flow-line" aria-hidden="true"><path pathLength="1"/></svg>
    <CallPreview/>
    <Sharing/>
    <h2 id="people" aria-label="Make plans with your people.">Make plans with <em>your{" "}
      <span className="words" aria-hidden="true"><span>people.</span><span>friends.</span><span>family.</span></span></em>
    </h2>
    <div className="fan">
        {[1,0,2,3,4].map((id,i)=>
          <figure key={id} style={{"--n":i-2} as CSSProperties}>
            <Image alt="" src={friends[id].image} width={250} height={312}/>
            <span className="presence">Online</span>
            <figcaption>{friends[id].name}</figcaption>
          </figure>)}
      </div>
    </div>
    </main>
    <LandingMotion/>
  </Site>
}
