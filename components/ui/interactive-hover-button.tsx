import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"

export function InteractiveHoverButton({
  children,
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "group bg-background relative inline-flex h-12 w-auto cursor-pointer items-center justify-center overflow-hidden rounded-full border px-6 text-sm font-semibold",
        className
      )}
      {...props}
    >
      <span className="flex items-center justify-center gap-2">
        <span className="bg-foreground block h-2 w-2 shrink-0 rounded-full transition-all duration-300 group-hover:scale-[100.8] group-hover:bg-[#15171f] dark:group-hover:bg-[#f2f3f5]" />
        <span className="inline-flex items-center gap-2 whitespace-nowrap transition-all duration-300 group-hover:translate-x-6 group-hover:opacity-0">
          {children}
        </span>
      </span>
      {/* Visual duplicate of the label; the first copy is what gets announced.
          `px-4` keeps the icon off the rounded edge instead of centring a
          shifted box past it, and it settles at translate-x-0 on hover. */}
      <span
        aria-hidden
        className="absolute inset-0 z-10 flex translate-x-3 items-center justify-center gap-2 px-4 text-white dark:group-hover:text-black opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
      >
        <span className="inline-flex items-center gap-2 whitespace-nowrap">{children}</span>
        <ArrowRight className="size-4 shrink-0" />
      </span>
    </button>
  )
}
