import type { Metadata } from "next"
import { Commissioner } from "next/font/google"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const commissioner = Commissioner({
  subsets: ["latin"],
  variable: "--font-commissioner",
})

export const metadata: Metadata = {
  title: "Jarvis",
  description: "A voice in the lab. He keeps the time, your notes, your reminders, and a briefing.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${commissioner.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <ThemeProvider attribute="class" forcedTheme="dark" enableSystem={false} disableTransitionOnChange>
          {children}
          <Toaster visibleToasts={1} />
        </ThemeProvider>
      </body>
    </html>
  )
}
