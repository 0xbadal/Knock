import Link from "next/link"

export default function Page() {
  return (
    <div className="flex h-svh flex-col items-center justify-center gap-3">
      <h1 className="text-lg font-semibold">Dashboard</h1>
      <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      <Link
        href="/settings"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Open settings
      </Link>
    </div>
  )
}
