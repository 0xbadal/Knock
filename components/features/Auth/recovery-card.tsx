import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const inputStyle =
  "h-11 md:h-9 border-foreground/30 shadow-xs text-base md:text-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-foreground focus-visible:border-foreground focus-visible:ring-foreground/20";
export const actionStyle =
  "min-h-11 md:min-h-9 h-auto w-full whitespace-normal py-2 md:py-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100";

interface RecoveryCardProps {
  title: string;
  description: ReactNode;
  children: ReactNode;
  complete?: boolean;
  focusTitle?: boolean;
}

export function RecoveryCard({
  title,
  description,
  children,
  complete,
  focusTitle,
}: RecoveryCardProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8 [overflow-wrap:anywhere]">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="flex items-center gap-2 font-medium">
          <Image
            src="/kawaii-cat-logo.png"
            alt=""
            width={28}
            height={28}
            className="rounded-full"
          />
          Knock
        </div>
        <Card className="w-full [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
          <CardHeader className="gap-2 text-center">
            <h1
              tabIndex={-1}
              ref={
                focusTitle
                  ? (node) => {
                      node?.focus();
                    }
                  : undefined
              }
              className="font-heading text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance"
            >
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-pretty text-foreground/70">
              {description}
            </p>
          </CardHeader>
          <CardContent className="grid gap-3">
            {children}
            {!complete && (
              <Link
                href="/login"
                className="-mb-1 inline-flex justify-self-center text-foreground/70 hover:text-foreground min-h-11 items-center gap-2 rounded-md px-2 text-sm underline-offset-4 hover:underline focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <ArrowLeft
                  aria-hidden="true"
                  className="size-4 rtl:rotate-180"
                />
                Back to sign in
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
