"use client"

import { FormEvent, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getApiBaseUrl, logout } from "@/lib/auth"

export default function AccountPage() {
  return (
    <AuthGate>
      <AccountManager />
    </AuthGate>
  )
}

function AccountManager() {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    setMessage("")
    setError("")
    const response = await authenticatedFetch(
      `${getApiBaseUrl()}/api/v1/auth/password`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      },
    )
    const body = await response.json()
    if (!response.ok) {
      setError(typeof body.detail === "string" ? body.detail : "変更に失敗しました")
      return
    }
    setMessage(body.message)
    setCurrentPassword("")
    setNewPassword("")
  }

  const deleteAccount = async () => {
    if (!window.confirm("アカウントを削除しますか？この操作は元に戻せません。")) return
    const response = await authenticatedFetch(
      `${getApiBaseUrl()}/api/v1/auth/me`,
      { method: "DELETE" },
    )
    if (!response.ok) {
      setError("アカウントの削除に失敗しました")
      return
    }
    await logout()
    window.location.href = "/login"
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <div className="rounded-xl bg-white p-6 shadow-md">
        <h1 className="mb-5 text-xl font-bold">アカウント設定</h1>
        {message && <p className="mb-4 rounded bg-green-50 p-3 text-sm text-green-700">{message}</p>}
        {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={changePassword} className="space-y-4">
          <label className="block text-sm">
            現在のパスワード
            <input required type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            新しいパスワード（8文字以上）
            <input required minLength={8} type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
          </label>
          <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
            パスワードを変更
          </button>
        </form>
        <hr className="my-6" />
        <button type="button" onClick={deleteAccount} className="w-full rounded border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">
          アカウントを削除
        </button>
      </div>
    </main>
  )
}
