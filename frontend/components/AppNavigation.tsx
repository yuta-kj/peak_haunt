"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { isAccessTokenValid, logout as logoutSession } from "@/lib/auth"
import { useEffect, useState } from "react"

const LINKS = [
  { href: "/profile", label: "プロフィール" },
  { href: "/training", label: "トレーニング" },
  { href: "/recommend", label: "推奨" },
  { href: "/account", label: "アカウント" },
]

export default function AppNavigation() {
  const router = useRouter()
  const pathname = usePathname()
  const [authenticated, setAuthenticated] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const update = () => {
      void isAccessTokenValid().then(setAuthenticated)
    }
    update()
    window.addEventListener("peak-haunt-auth-change", update)
    return () => window.removeEventListener("peak-haunt-auth-change", update)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  if (!authenticated) {
    return null
  }

  const logout = async () => {
    await logoutSession()
    router.replace("/login")
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/15 bg-black/80 backdrop-blur-md">
      <nav aria-label="メインナビゲーション" className="mx-auto flex min-h-20 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link href="/profile" className="text-sm font-bold tracking-[0.3em] text-white">
          PEAK HAUNT
        </Link>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"}
          onClick={() => setMenuOpen((open) => !open)}
          className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 border border-white/25 md:hidden"
        >
          <span className={`h-px w-5 bg-white transition ${menuOpen ? "translate-y-2 rotate-45" : ""}`} />
          <span className={`h-px w-5 bg-white transition ${menuOpen ? "opacity-0" : ""}`} />
          <span className={`h-px w-5 bg-white transition ${menuOpen ? "-translate-y-2 -rotate-45" : ""}`} />
        </button>
        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`text-xs font-semibold uppercase tracking-[0.13em] transition ${
                pathname === link.href ? "text-lime-300" : "text-neutral-400 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          ))}
          <button type="button" onClick={logout} className="button-text">
            ログアウト
          </button>
        </div>
      </nav>
      {menuOpen && (
        <div id="mobile-navigation" className="border-t border-white/15 bg-black px-5 pb-8 pt-6 md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? "page" : undefined}
                className={`border-b border-white/10 py-4 text-sm uppercase tracking-[0.14em] ${
                  pathname === link.href ? "text-lime-300" : "text-neutral-300"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <button type="button" onClick={logout} className="mt-5 text-left text-sm uppercase tracking-[0.14em] text-neutral-300">
              ログアウト
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
