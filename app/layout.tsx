import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import AuthProvider from "./api/_providers/auth-provider";
import { ThemeProvider } from "@/components/ui/theme-provider";
import {
  DEFAULT_BUBBLE_THEME_ID,
  bubbleThemeCss,
} from "@/components/features/theme/bubble-themes";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Knock",
  description: "Client node that works on top of mqtt and websocket",
  icons: {
    icon: "/kawaii-cat-logo.png",
    apple: "/kawaii-cat-logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Server-rendered defaults so the bubble tokens and the wallpaper veil
      // resolve before any script runs; next-themes overwrites `data-mode`.
      data-mode="light"
      data-bubble-theme={DEFAULT_BUBBLE_THEME_ID}
      data-wallpaper-tone="auto"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/*
          Restore the accent, wallpaper, bubble theme and veil strength before
          first paint. next-themes already restores light/dark (and data-mode)
          with its own script; this keeps a chosen accent from flashing back to
          mint, and the chat from flashing the default look, on every
          navigation.
        */}
        <Script id="appearance-bootstrap" strategy="beforeInteractive">
          {`try{var d=document.documentElement,a=localStorage.getItem('knock-accent');if(a)d.dataset.accent=a;var w=localStorage.getItem('knock-wallpaper');if(w)d.dataset.wallpaper=w;var t=localStorage.getItem('knock-wallpaper-tone');if(t)d.dataset.wallpaperTone=t;var b=localStorage.getItem('knock-bubble-theme');if(b)d.dataset.bubbleTheme=b;var v=localStorage.getItem('knock-wallpaper-dimming');if(v!==null)d.style.setProperty('--wallpaper-veil-opacity',v);}catch(e){}`}
        </Script>
        {/*
          Bubble-theme tokens, generated from the single config in
          features/theme/bubble-themes.ts. React hoists the style tag into
          <head> before paint, so no bubble is ever unstyled.
        */}
        <style
          href="knock-bubble-themes"
          precedence="default"
          dangerouslySetInnerHTML={{ __html: bubbleThemeCss() }}
        />
         <ThemeProvider
            attribute={["class", "data-mode"]}
            defaultTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
        <AuthProvider>
          {children}
        </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
