"use client"

import {useEffect} from "react"

export function SecurityMotion() {
  useEffect(() => {
    const stories = document.querySelector<HTMLElement>(".knock-security .stories")!
    const rail = stories.querySelector<SVGPathElement>(".rail")!
    const trail = stories.querySelector<SVGPathElement>(".trail")!
    const marker = stories.querySelector("circle")!
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    let length = 0
    let frame = 0

    function drawThread() {
      frame = 0
      const box = stories.getBoundingClientRect()
      if (!box.height || box.top > innerHeight || box.bottom < 0) return
      const progress = Math.max(0, Math.min(1, (innerHeight * .58 - box.top) / box.height))
      const distance = length * progress
      trail.style.strokeDashoffset = String(length - distance)
      const point = trail.getPointAtLength(distance)
      marker.setAttribute("cx", String(point.x))
      marker.setAttribute("cy", String(point.y))
    }

    function layoutThread() {
      const compact = matchMedia("(max-width:48rem)").matches
      const x = compact ? 6 : stories.clientWidth / 2
      const bend = compact ? 5 : Math.min(x * .09, 45)
      let d = 'M ' + x + ' 0'
      for (const [index, row] of stories.querySelectorAll<HTMLElement>(".story").entries()) {
        const y = row.offsetTop + row.offsetHeight / 2
        const dx = index % 2 ? -bend : bend
        d += ' Q ' + (x + dx) + ' ' + (y - 65) + ' ' + x + ' ' + y
        if (!compact) d += ' c ' + (-dx) + ' 42 ' + (-dx) + ' -42 0 0'
      }
      d += ' L ' + x + ' ' + stories.clientHeight
      rail.setAttribute("d", d)
      trail.setAttribute("d", d)
      length = trail.getTotalLength()
      trail.style.strokeDasharray = String(length)
      trail.style.display = marker.style.display = reduced.matches ? "none" : ""
      drawThread()
    }

    const resize = new ResizeObserver(layoutThread)
    resize.observe(stories)
    reduced.addEventListener("change", layoutThread)
    function scroll() {
      if (!frame && !reduced.matches) frame = requestAnimationFrame(drawThread)
    }
    window.addEventListener("scroll", scroll, {passive:true})

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add("shown")
        observer.unobserve(entry.target)
      }
    })
    stories.querySelectorAll<HTMLElement>(".story").forEach(row => observer.observe(row))

    const unblock = document.querySelector<HTMLDetailsElement>(".knock-security #unblock")!
    function showAnswer() {
      if (location.hash === "#unblock") unblock.open = true
    }
    window.addEventListener("hashchange", showAnswer)
    const link = stories.querySelector('a[href="#unblock"]')!
    function openAnswer() { unblock.open = true }
    link.addEventListener("click", openAnswer)
    showAnswer()

    return () => {
      resize.disconnect()
      observer.disconnect()
      reduced.removeEventListener("change",layoutThread)
      link.removeEventListener("click",openAnswer)
      window.removeEventListener("hashchange",showAnswer)
      window.removeEventListener("scroll",scroll)
      cancelAnimationFrame(frame)
    }
  },[])
  return null
}
