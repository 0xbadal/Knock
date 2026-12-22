"use client"

import {useEffect, useRef, useState, type ReactNode} from "react"
import Link from "next/link"
import Image from "next/image"
import {ChevronDown, Image as Photo, MessageCircle, ShieldCheck, Users, Video} from "lucide-react"
import { AnimatedThemeToggle } from "@/components/ui/animated-theme-toggle"
import {friends} from "./people"
import "./site.css"

const features = [
  {title:"Messaging", description:"Send a photo or a quick hello.", href:"/#preview", Icon:MessageCircle},
  {title:"Voice & video calls", description:"Hear their voice. See their smile.", href:"/#calls", Icon:Video},
  {title:"Group chats", description:"Make plans with the whole crew.", href:"/#groups", Icon:Users},
  {title:"Media sharing", description:"Share photos, videos and voice notes.", href:"/#sharing", Icon:Photo},
  {title:"Privacy & security", description:"Choose who can reach you.", href:"/security", Icon:ShieldCheck},
]

const footerGroups = [
  {title:"Explore", links:[["Features","/#preview"],["Privacy & security","/security"],["About us","/about"]]},
  {title:"Account", links:[["Sign up","/signup"],["Log in","/login"],["Open Knock","/chat"]]},
]

function Logo() {
  return <Image className="cat-logo" src="/kawaii-cat-logo.png" alt="" width={38} height={38}/>
}

function Features() {
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const element = menu.current!
    const trigger = element.querySelector("summary")!
    let closeTimer: number | undefined
    let openedByHover = false

    function enter(event: PointerEvent) {
      if (event.pointerType !== "mouse") return
      window.clearTimeout(closeTimer)
      if (!element.open) {
        openedByHover = true
        element.open = true
      }
    }
    function leave(event: PointerEvent) {
      if (event.pointerType !== "mouse") return
      closeTimer = window.setTimeout(() => {
        if (!element.querySelector(":focus-visible")) element.open = false
      }, 160)
    }
    function toggle(event: MouseEvent) {
      // The first mouse click can follow a hover by just a few milliseconds.
      if (openedByHover && element.open && event.detail > 0) event.preventDefault()
      openedByHover = false
      window.clearTimeout(closeTimer)
    }
    function dismiss(event: Event) {
      if (!element.contains(event.target as Node)) element.open = false
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && element.open) {
        element.open = false
        element.querySelector("summary")?.focus()
      }
    }
    element.addEventListener("pointerenter", enter)
    element.addEventListener("pointerleave", leave)
    trigger.addEventListener("click", toggle)
    document.addEventListener("keydown", escape)
    document.addEventListener("focusin", dismiss)
    document.addEventListener("click", dismiss)
    return () => {
      window.clearTimeout(closeTimer)
      element.removeEventListener("pointerenter", enter)
      element.removeEventListener("pointerleave", leave)
      trigger.removeEventListener("click", toggle)
      document.removeEventListener("keydown", escape)
      document.removeEventListener("focusin", dismiss)
      document.removeEventListener("click", dismiss)
    }
  }, [])

  return <details className="feature-menu group" ref={menu}>
    <summary className="dark:hover:bg-accent dark:focus-visible:bg-accent dark:group-open:bg-accent">Features <ChevronDown aria-hidden="true" className="dark:text-emerald-200"/></summary>
    <div className="feature-panel absolute max-h-[calc(100dvh-7.5rem)] overflow-auto overscroll-contain rounded-[26px] border border-black/10 bg-popover p-2 text-popover-foreground dark:border-border" onClick={event => {
      if ((event.target as Element).closest("a")) menu.current!.open = false
    }}>
      {features.map(({title, description, href, Icon}) =>
        <Link key={href} href={href} className="feature-link flex items-center justify-start gap-3.5 rounded-[18px] px-3.5 py-[13px] text-base leading-snug font-semibold max-sm:gap-2.5 max-sm:px-2.5 max-sm:py-[11px] dark:hover:bg-accent dark:focus-visible:bg-accent">
          <Icon aria-hidden="true" className="dark:text-emerald-200"/><span>{title}<small className="mt-0.5 block text-sm font-normal text-[#485d53] dark:text-muted-foreground">{description}</small></span>
        </Link>)}
      <div className="compact-links dark:border-border"><MoreLinks/></div>
    </div>
  </details>
}

function MoreLinks() {
  return <>
    <Link className="nav-download dark:hover:bg-accent dark:focus-visible:bg-accent" href="/download">Download</Link>
    <Link className="nav-about dark:hover:bg-accent dark:focus-visible:bg-accent" href="/about">About us</Link>
  </>
}

function Footer({home}: {home:boolean}) {
  return <footer className="knock-footer dark:bg-card dark:text-card-foreground">
    <div className="footer-inner mx-auto grid gap-2.5 md:grid-cols-2 md:gap-3">
      <div>
        <Link className="footer-name dark:text-foreground" href="/" aria-label="Knock home"><Logo/>Knock</Link>
        <p>Keep in touch with your people through messages, photos, and voice notes.</p>
        <Link className="download-preview" href={home ? "/download" : "/"}>
          <span>{home ? "Download" : "Back to Knock"}</span><i aria-hidden="true"/>
        </Link>
      </div>
      <nav aria-label="Footer">
        {footerGroups.map(({title,links}) => {
          const items = links.map(([label,href]) => <Link key={href} href={href}>{label}</Link>)
          return <div key={title}>
            <div className="footer-column"><h2>{title}</h2>{items}</div>
            <details><summary>{title}</summary>{items}</details>
          </div>
        })}
      </nav>
      <div className="footer-meta col-span-full flex flex-wrap items-center justify-between text-sm">
        <span>© {new Date().getFullYear()} Knock</span><a href="#stage">Back to top ↑</a>
      </div>
    </div>
    <div className="footer-scene pointer-events-none relative mx-auto max-w-[1600px] pt-6 select-none" aria-hidden="true">
      <div className="footer-word">Knock</div>
      {friends.map(({message}) => <span key={message} className="dark:bg-secondary dark:text-secondary-foreground">{message}</span>)}
    </div>
  </footer>
}

type Page = "landing" | "download" | "security" | "about"

export function Site({page, children, after}: {page:Page; children:ReactNode; after?:ReactNode}) {
  const home = page === "landing"
  const [paused,setPaused] = useState(false)
  const action = paused ? "Resume autoplay" : "Pause autoplay"
  return <div className={`knock-site min-h-svh bg-white dark:bg-background dark:text-foreground knock-${page}${paused ? " motion-paused" : ""}`}>
    <a className="sr-only focus:not-sr-only focus:fixed focus:start-[5%] focus:top-3 focus:z-20 focus:rounded-xl focus:bg-popover focus:px-5 focus:py-3 focus:text-popover-foreground" href={home ? "#intro" : "#main"}>Skip to content</a>
    <div id="stage" className={home ? "circle" : undefined}>
      <nav className="knock-nav sticky top-3.5 z-10 flex flex-wrap items-center border border-white bg-card/85 text-card-foreground backdrop-blur-xl dark:border-border dark:bg-card/95" aria-label="Main">
        <Link href={home ? "#stage" : "/"} className="brand me-auto" aria-label="Knock home"><strong><Logo/>Knock</strong></Link>
        <Features/><MoreLinks/>
        <AnimatedThemeToggle className="size-11 shrink-0 rounded-full border-transparent bg-transparent text-current shadow-none hover:bg-emerald-50 max-[360px]:w-9 dark:border-transparent dark:bg-transparent dark:hover:bg-accent" />
        <Link className="sign-in dark:bg-emerald-200 dark:text-emerald-950 dark:hover:bg-emerald-100" href="/login">Log in <span aria-hidden="true">↗</span></Link>
        {home && <button type="button" className="motion-control grid size-11 shrink-0 place-items-center rounded-full text-emerald-950 hover:bg-emerald-50 motion-reduce:hidden max-[540px]:w-10 max-[360px]:w-8 dark:text-foreground dark:hover:bg-accent" aria-label={action} title={action} onClick={()=>setPaused(!paused)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className="pause-icon" d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
            <path className="play-icon" d="M6 4v16l14-8Z" fill="currentColor"/>
          </svg>
        </button>}
      </nav>
      {children}
    </div>
    {after}
    <Footer home={home}/>
  </div>
}
