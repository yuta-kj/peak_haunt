import type { Metadata } from "next"
import "./globals.css"
import AppNavigation from "@/components/AppNavigation"

export const metadata: Metadata = {
  title: "Peak Haunt",
  description: "筋トレ記録と次のトレーニング提案を行うPeak Haunt",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body className="site-shell">
        <AppNavigation />
        {children}
      </body>
    </html>
  )
}
