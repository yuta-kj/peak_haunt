"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { isAccessTokenValid, logout as logoutSession } from "@/lib/auth"
import { useEffect, useState } from "react"

export default function AppNavigation() {
  const router = useRouter()
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    const update = () => {
      void isAccessTokenValid().then(setAuthenticated)
    }
    update()
    window.addEventListener("peak-haunt-auth-change", update)
    return () => window.removeEventListener("peak-haunt-auth-change", update)
  }, [])

  if (!authenticated) {
    return null
  }

  const logout = async () => {
    await logoutSession()
    router.replace("/login")
  }

  return (
    <nav className="border-b border-gray-200 bg-white px-6 py-3">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/profile" className="font-bold text-gray-800">
          Peak Haunt
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/profile" className="text-gray-600 hover:text-gray-900">
            プロフィール
          </Link>
          <Link href="/training" className="text-gray-600 hover:text-gray-900">
            トレーニング
          </Link>
          <Link href="/recommend" className="text-gray-600 hover:text-gray-900">
            推奨
          </Link>
          <Link href="/account" className="text-gray-600 hover:text-gray-900">
            アカウント
          </Link>
          <button type="button" onClick={logout} className="text-gray-600 underline">
            ログアウト
          </button>
        </div>
      </div>
    </nav>
  )
}
