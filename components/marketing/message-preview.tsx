"use client"

import Image from "next/image"
import Link from "next/link"
import {useState, type CSSProperties} from "react"
import {friends} from "./people"

const reactions = [["❤️","Love"],["😂","Laugh"],["🙌","Celebrate"]]
const contacts = [
  [8,28,58,4], [22,8,45,3], [15,75,44,0],
  [84,10,54,1], [94,54,44,2], [79,83,56,3],
]

export function MessagePreview() {
  const [selected,setSelected] = useState(2)
  const [choices,setChoices] = useState<Record<number,string>>({})
  const friend = friends[selected]
  const current = choices[selected]
  return <div id="preview" className="showcase" role="region" aria-label="Message preview" tabIndex={-1}>
    <div className="contact-cloud" aria-hidden="true">
      {contacts.map(([x,y,size,id],index) =>
        <span key={x} style={{left:x+"%",top:y+"%","--size":size+"px","--delay":-index*.71+"s"} as CSSProperties}>
          <Image alt="" src={friends[id].image} width={size} height={size}/>
        </span>)}
    </div>
    <div className="showcase-art">
      <div className="showcase-phone">
        <div className="mobile-brand"><strong><Image className="cat-logo" src="/kawaii-cat-logo.png" alt="" width={24} height={24}/>Knock</strong></div>
        <div className="mobile-photo" role="status" aria-atomic="true">
          <Image src={friend.image} alt="" width={290} height={386} loading="eager"/>
          <b>{friend.name}</b><span>{friend.message}</span>
          {current && <i key={current} className="reaction-stamp">{current}</i>}
        </div>
        <div className="reactions dark:bg-card" role="group" aria-label={`Try a reaction to ${friend.name}’s message`}>
          {reactions.map(([emoji,label]) =>
            <button key={label} type="button" aria-pressed={current===emoji} aria-label={label}
              onClick={()=>setChoices({...choices,[selected]:current===emoji?"":emoji})}>{emoji}</button>)}
        </div>
        <div className="mobile-contacts" role="group" aria-label="Preview a message">
          {[2,0,1,3,4].map(id =>
            <button key={id} type="button" aria-label={`Show message from ${friends[id].name}`} aria-pressed={selected===id} onClick={()=>setSelected(id)}>
              <Image src={friends[id].image} alt="" width={40} height={40}/>
            </button>)}
        </div>
      </div>
      <div className="float-snap dark:bg-card dark:text-card-foreground"><Image alt="Friends laughing in the sunshine" src="/knock/strawberry.webp" width={160} height={160}/><b>Best day 🍓</b></div>
      <div className="float-message dark:bg-card dark:text-card-foreground"><Image src={friends[0].image} width={40} height={40} alt=""/><div><b>Leo</b>Coffee at 4?</div></div>
    </div>
    <Link className="download-preview" href="/download"><span>Download</span><i aria-hidden="true"/></Link>
  </div>
}
