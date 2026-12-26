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
    <main className="page-shell">
      <header className="mb-12 fade-in">
        <p className="eyebrow">Account control</p>
        <h1 className="display-title">SECURE ACCESS</h1>
        <p className="body-copy mt-6 max-w-2xl">パスワードとアカウントデータを管理します。</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,36rem)_1fr] lg:items-start">
      <section className="panel">
        <div className="panel-label">Password</div>
        <h2 className="mb-6 text-xl font-semibold">アカウント設定</h2>
        {message && <p className="notice-success mb-4">{message}</p>}
        {error && <p className="notice-error mb-4">{error}</p>}
        <form onSubmit={changePassword} className="space-y-4">
          <label className="field-label">
            現在のパスワード
            <input required type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="field-input normal-case tracking-normal" />
          </label>
          <label className="field-label">
            新しいパスワード（8文字以上）
            <input required minLength={8} type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="field-input normal-case tracking-normal" />
          </label>
          <button type="submit" className="button-primary w-full">
            パスワードを変更
          </button>
        </form>
      </section>
      <section className="border border-red-400/30 bg-red-400/5 p-6 sm:p-8">
        <div className="panel-label before:bg-red-300">Danger zone</div>
        <h2 className="text-xl font-semibold">アカウントを削除</h2>
        <p className="body-copy mt-4">
          削除後はプロフィール、トレーニング履歴、推薦履歴を復元できません。
        </p>
        <button type="button" onClick={deleteAccount} className="mt-8 inline-flex min-h-12 w-full items-center justify-center border border-red-300/60 px-6 text-sm font-semibold uppercase tracking-[0.14em] text-red-200 transition hover:bg-red-300 hover:text-black">
          アカウントを削除
        </button>
      </section>
      </div>
    </main>
  )
}
