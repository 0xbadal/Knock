import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import AuthProvider from "./api/_providers/auth-provider";
import { ThemeProvider } from "@/components/ui/theme-provider";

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
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/*
          Restore the accent before first paint. next-themes already restores
          light/dark with its own script; this keeps a chosen accent from
          flashing back to mint on every navigation.
        */}
        <Script id="accent-bootstrap" strategy="beforeInteractive">
          {`try{var a=localStorage.getItem('knock-accent');if(a)document.documentElement.dataset.accent=a;}catch(e){}`}
        </Script>
         <ThemeProvider
            attribute="class"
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
