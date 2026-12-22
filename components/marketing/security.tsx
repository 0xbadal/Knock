"use client"

import {useState} from "react"
import Image from "next/image"
import {SecurityMotion} from "./security-motion"

export function Security() {
  const [action,setAction] = useState("clear")
  return (
    <main id="main" tabIndex={-1}>
      <div className="intro">
        <div>
          <h1>Privacy &amp;<br/><em>security.</em></h1>
          <p>Decide who can reach you and what stays in your chat history. Try the controls here before you use them in a real conversation.</p>
          <a className="guide-link dark:bg-foreground dark:text-background dark:hover:bg-emerald-100" href="#features">Try the chat preview
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16m-7-7 7 7 7-7"/></svg>
          </a>
        </div>
        <svg className="art" viewBox="0 0 480 400" aria-hidden="true">
          <g className="ripples" transform="translate(240 268) scale(1 .51)">
            <circle r="215"/><circle r="176"/><circle r="137"/>
            <path d="M-215 0a215 215 0 0 1 117-191M176 0a176 176 0 0 1-129 170" stroke="#44735e"/>
            <circle cx="-176" r="5" fill="#44735e"/><circle cx="215" r="5" fill="#44735e"/>
          </g>
          <g className="padlock">
            <path fill="#fffef7" d="m118 137 82-47 163 93-82 48Z"/>
            <path fill="#fafaf0" d="M118 137v135l163 94V231Z"/>
            <path fill="#dcebe0" d="M281 231v135l82-48V183Z"/>
            <g fill="#cbded1">
              <ellipse cx="189" cy="137" rx="17" ry="9"/>
              <ellipse cx="292" cy="196" rx="17" ry="9"/>
            </g>
            <path fill="#fffef7" d="M177 138V99C177-13 304 57 304 174v22q-12 9-24 0v-22c0-90-79-137-79-75v39q-12 9-24 0Z"/>
            <path fill="#d6eddb" d="M192 279c-16-17-9-42 7-32 16 8 20 33 7 39l5 28-25-14Z"/>
          </g>
        </svg>
      </div>
      <div className="stories" id="features" tabIndex={-1}>
        <svg className="stitch" aria-hidden="true"><path className="rail"/><path className="trail"/><circle r="5"/></svg>
        <div className="story">
          <div>
            <h2>What happens when I <em>tap it?</em></h2>
            <p>In Knock, tap a person’s name in a chat to see your options. Try one with Mia here. This preview won’t change your chats or send a report.</p>
          </div>
          <div className="demo dark:bg-card dark:text-card-foreground">
            <div className="friend"><Image src="/knock/friend-0.jpg" alt="" width={110} height={110}/><b>Mia</b><span>Chat preview</span></div>
            <fieldset>
              <legend>Choose an option to preview</legend>
              <label><input type="radio" name="action" value="clear" checked={action==="clear"} onChange={()=>setAction("clear")}/>Clear chat</label>
              <label><input type="radio" name="action" value="block" checked={action==="block"} onChange={()=>setAction("block")}/>Block</label>
              <label><input type="radio" name="action" value="report" checked={action==="report"} onChange={()=>setAction("report")}/>Report</label>
            </fieldset>
            <div className="example dark:bg-secondary" aria-live="polite" aria-atomic="true">
              <div hidden={action!=="clear"}><b>Your chat looks empty.</b><p>Earlier messages disappear from your view. Mia still has her copy, and Knock still stores the messages.</p></div>
              <div hidden={action!=="block"}><b>Messages stop both ways.</b><p>You and Mia can’t send each other direct messages while she’s blocked. You can unblock her later.</p></div>
              <div hidden={action!=="report"}><b>Knock gets your report.</b><p>Reporting flags Mia’s account for review. If you also want to stop her messages, choose Block separately.</p></div>
            </div>
          </div>
        </div>
        <div className="story">
          <div>
            <h2>Just <em>between you.</em></h2>
            <p><span className="soon">End-to-end encryption is coming soon.</span> We’re building it so only you and the person you message can read your conversation.</p>
          </div>
          <div className="scene cipher" aria-hidden="true">
            <div className="phone"><b><Image src="/knock/leo.jpg" alt="" width={110} height={110}/>Leo</b>
              <span>Made it home?</span>
              <div className="secret">Just walked in<i> ✓✓</i></div>
              <small>End-to-end encryption preview</small>
            </div>
          </div>
        </div>
        <div className="story">
          <div>
            <h2>Let’s make sure <em>it’s you.</em></h2>
            <p>When you sign up, we text you a one-time code. It helps stop someone else from using your number to pretend they’re you on Knock.</p>
          </div>
          <div className="scene memory" aria-hidden="true">
            <Image src="/knock/family-call.webp" alt="" loading="lazy" width={400} height={660}/>
            <span>I’m on Knock now! <i>✓✓</i></span><span>There you are ❤️</span>
          </div>
        </div>
        <div className="story">
          <div>
            <h2><em>Report</em> spam or harassment.</h2>
            <p>Open the person’s contact info and choose <b>Report</b>. Knock saves the report for review. To stop their messages too, choose <b>Block</b>.</p>
          </div>
          <div className="scene report" aria-hidden="true">
            <div className="phone"><b>Contact info</b><Image src="/knock/1506794778202-cad84cf45f1d.jpg" alt="" width={110} height={110}/>Finn<div>Clear chat</div><div>Block Finn</div><div>Report Finn</div></div>
            <div className="notice"><span>✓</span><div><b>User reported</b>Thanks for letting us know.</div></div>
          </div>
        </div>
        <div className="story">
          <div>
            <h2><em>Block</em> unwanted messages.</h2>
            <p>Blocking pauses direct messages in both directions. If you change your mind, you can unblock the person from the same menu.</p>
            <a href="#unblock">What happens when I unblock someone?</a>
          </div>
          <div className="scene block-preview" aria-hidden="true">
            <div className="phone"><Image src="/knock/1531123897727-8f129e1688ce.jpg" alt="" width={110} height={110}/><b>Noor</b>
              <small>Contact info</small><div>Block Noor</div>
            </div>
          </div>
        </div>
        <div className="story">
          <div>
            <h2>Forgot your <em>password?</em></h2>
            <p><span className="soon">Account recovery is coming soon.</span> You’ll be able to confirm it’s you and choose a new password without creating a new account.</p>
          </div>
          <div className="scene recovery" aria-hidden="true">
            <div className="phone"><Image src="/kawaii-cat-logo.png" alt="" width={110} height={110}/><b>Recover your account</b><small>Enter your verification code</small>
              <div className="digits"><span>3</span><span>8</span><span>4</span><span></span><span></span><span></span></div>
              <div>Continue</div>
            </div>
          </div>
        </div>
      </div>
      <div id="guide" tabIndex={-1}>
        <div className="topic dark:bg-card dark:text-card-foreground">
          <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13 8L3 21l1.5-5A9 9 0 1 1 21 11.5Z"/><path d="M9 12h.1M12 12h.1M15 12h.1"/></svg>Your chats</h2>
          <details open>
            <summary>How do I block someone?</summary>
            <p>Open the chat, select the person’s name and choose <b>Block</b>. While the block is in place, Knock stops delivering direct messages between you.</p>
          </details>
          <details id="unblock">
            <summary>Will they know if I unblock them?</summary>
            <p>Knock doesn’t send them a notification. To unblock someone, open their contact info and choose <b>Unblock</b>. If they’ve also blocked you, their block stays in place.</p>
          </details>
          <details>
            <summary>Does clearing a chat erase it for everyone?</summary>
            <p>No. Choose <b>Clear chat</b> in the person’s contact info to hide earlier messages from your view. Knock still stores those messages, and the other person keeps their chat history.</p>
          </details>
        </div>
        <div className="topic dark:bg-card dark:text-card-foreground">
          <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>Your account</h2>
          <details open>
            <summary>Why do I get a text when I sign up?</summary>
            <p>Knock sends a one-time code by text to check that you have access to the phone number you entered. Enter the code on the verification screen to finish signing up.</p>
          </details>
          <details>
            <summary>How does Knock store my password?</summary>
            <p>If you sign up with a password, Knock converts it into a value called a hash and saves that value. When you log in, Knock checks the password you enter against that stored hash.</p>
          </details>
          <details>
            <summary>How do I log out on a shared computer?</summary>
            <p>Select your profile picture in the chat sidebar, choose <b>Log out</b> and confirm. This ends your session in that browser.</p>
          </details>
        </div>
      </div>
    <SecurityMotion/>
    </main>
  )
}
