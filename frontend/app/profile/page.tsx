"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import ProfileForm from "@/components/ProfileForm"
import { getAccessToken, clearAccessToken } from "@/lib/auth"

export default function ProfilePage() {
  const router = useRouter()

  useEffect(() => {
    if (!getAccessToken()) {
      router.replace("/login")
    }
  }, [router])

  const logout = () => {
    clearAccessToken()
    router.replace("/login")
  }

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-md p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">プロフィール入力</h1>
          <button
            type="button"
            onClick={logout}
            className="text-sm text-gray-600 underline hover:text-gray-800"
          >
            ログアウト
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-6">氏名・性別・年齢を入力してください。</p>
        <ProfileForm />
      </div>
    </main>
  )
}
