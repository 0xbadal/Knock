"use client"

import {useEffect} from "react"

function connectFeatures(flow: HTMLElement) {
  const path = flow.querySelector<SVGPathElement>(".flow-line path")!
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  function draw() {
    if (motion.matches) return
    const box = flow.getBoundingClientRect()
    const progress = (innerHeight * .74 - box.top) / box.height
    path.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, progress)))
  }
  function layout() {
    const bounds = flow.getBoundingClientRect()
    const cards = [".call-device", ".group-phone", ".story-shot", ".fan"].map(selector => {
      const r = flow.querySelector(selector)!.getBoundingClientRect()
      return {x:r.left + r.width/2 - bounds.left, top:r.top-bounds.top, bottom:r.bottom-bounds.top}
    })
    const width = bounds.width
    const narrow = matchMedia("(max-width:740px)").matches
    const first = cards[0]
    let d = `M${first.x} ${first.top+40}`
    for (let i=0; i<cards.length-1; i++) {
      const from = cards[i], to = cards[i+1]
      const side = i===1 ? -1 : 1
      const x = width*.5, y = (from.bottom + to.top)/2
      const radius = Math.min(58,width*.058)
      d += ` L${from.x} ${from.bottom-48}`
      if (narrow || i===2) {
        const edge = side===1 ? width*1.018 : -width*.018
        const loop = edge - side * radius*2
        d += ` C${from.x} ${from.bottom+62} ${loop} ${from.bottom+78} ${loop} ${from.bottom+40}
               C${loop} ${from.bottom+10} ${edge} ${from.bottom+12} ${edge} ${from.bottom+80}
               L${edge} ${to.top-32}
               C${edge} ${to.top+28} ${to.x} ${to.top-18} ${to.x} ${to.top+42}`
      } else {
        d += ` C${from.x} ${y+80} ${x+side*radius} ${y-15} ${x} ${y-radius}
               C${x-side*radius*1.6} ${y-radius*2} ${x-side*radius} ${y+radius} ${x} ${y}
               S${to.x} ${y-40} ${to.x} ${to.top+45}`
      }
    }
    path.setAttribute("d", d)
    draw()
  }
  const resize = new ResizeObserver(layout)
  resize.observe(flow)
  window.addEventListener("scroll",draw,{passive:true})
  motion.addEventListener("change",draw)

  return () => {
    resize.disconnect()
    window.removeEventListener("scroll",draw)
    motion.removeEventListener("change",draw)
  }
}

export function LandingMotion() {
  useEffect(() => {
    const stage = document.querySelector<HTMLElement>(".knock-landing")!
    const hero = stage.querySelector(".circle")!
    function updateHeadline() {
      if (window.scrollY >= 20) {
        hero.classList.add("has-scrolled")
        hero.classList.remove("at-top")
      } else if (window.scrollY <= 2 && hero.classList.contains("has-scrolled")) {
        hero.classList.add("at-top")
      }
    }
    window.addEventListener("scroll", updateHeadline, {passive:true})
    updateHeadline()
    // Repaint on a fresh visit, without restarting when the heading grazes the viewport.
    const paintObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.6) entry.target.classList.add("painted")
        else if (!entry.isIntersecting) entry.target.classList.remove("painted")
      }
    }, { threshold: [0, 0.6] })

    const copyObserver = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        target.classList.toggle("in-view", isIntersecting)
      }
    }, {rootMargin:"0px 0px -5% 0px"})

    stage.querySelectorAll<HTMLElement>(".feature-flow h2, .call-copy p, .sharing p, .faq h2, .faq > p").forEach(el => {
      el.classList.add("fade-copy")
      copyObserver.observe(el)
    })

    paintObserver.observe(stage.querySelector("#calls-title")!)
    const disconnect = connectFeatures(stage.querySelector<HTMLElement>(".feature-flow")!)
    return () => {
      disconnect()
      window.removeEventListener("scroll",updateHeadline)
      paintObserver.disconnect()
      copyObserver.disconnect()
    }
  },[])
  return null
}
