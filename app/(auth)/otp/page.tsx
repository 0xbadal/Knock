"use client"

import Image from "next/image"
import { PhoneVerification } from "@/components/features/Auth/phone-verification"

export default function OtpPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <a href="#" className="flex items-center gap-2 self-center font-medium">
          <Image
            src="/kawaii-cat-logo.png"
            alt="Knock"
            width={28}
            height={28}
            priority
            className="size-7 rounded-full"
          />
          <span>Knock</span>
        </a>
        <PhoneVerification />
      </div>
    </div>
  )
}
