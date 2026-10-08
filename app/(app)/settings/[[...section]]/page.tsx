import type { Metadata } from "next"
import { SettingsView } from "@/components/layout/settings-layout"

export const metadata: Metadata = {
  title: "Settings",
}

export default async function Page(props: PageProps<"/settings/[[...section]]">) {
  const { section } = await props.params
  return <SettingsView slug={section?.[0] ?? null} />
}
