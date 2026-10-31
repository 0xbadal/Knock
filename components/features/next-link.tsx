"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { withNext } from "@/app/api/_handlers/auth-handlers"

// Link that carries the current `?next=` return path across the
// login <-> signup switch, so an invite survives either auth route.
export function NextLink({
  href,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { href: string }) {
  const router = useRouter()
  const target = withNext(href)

  return (
    <Link
      href={href}
      {...props}
      onClick={(e) => {
        props.onClick?.(e)
        if (!e.defaultPrevented && target !== href) {
          e.preventDefault()
          router.push(target)
        }
      }}
    />
  );
}
