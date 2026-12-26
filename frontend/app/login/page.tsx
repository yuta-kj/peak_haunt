"use client"

import { FormEvent, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { isAccessTokenValid, getApiBaseUrl } from "@/lib/auth"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetToken, setResetToken] = useState("")
  const [resetPassword, setResetPassword] = useState("")
  const [resetMessage, setResetMessage] = useState("")

  useEffect(() => {
    void isAccessTokenValid().then((valid) => {
      if (valid) router.replace("/profile")
    })
  }, [router])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    setSubmitting(true)

    try {
      const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      })
      const body = await response.json()
      if (!response.ok) {
        setError(body.detail ?? "ログインに失敗しました")
        return
      }
      router.push("/profile")
    } catch {
      setError("サーバーへの接続に失敗しました")
    } finally {
      setSubmitting(false)
    }
  }

  const requestReset = async () => {
    setError("")
    setResetMessage("")
    const response = await fetch(
      `${getApiBaseUrl()}/api/v1/auth/password/reset/request`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      },
    )
    const body = await response.json()
    if (!response.ok) {
      setError(typeof body.detail === "string" ? body.detail : "リセット要求に失敗しました")
      return
    }
    setResetMessage(body.reset_token ? "開発用トークンを取得しました" : body.message)
    if (body.reset_token) setResetToken(body.reset_token)
  }

  const confirmReset = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    setResetMessage("")
    const response = await fetch(
      `${getApiBaseUrl()}/api/v1/auth/password/reset/confirm`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetToken,
          new_password: resetPassword,
        }),
      },
    )
    const body = await response.json()
    if (!response.ok) {
      setError(typeof body.detail === "string" ? body.detail : "リセットに失敗しました")
      return
    }
    setResetMessage(body.message)
    setResetMode(false)
    setResetToken("")
    setResetPassword("")
  }

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-md p-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">ログイン</h1>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-700">
              メールアドレス
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-gray-700">
              パスワード
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting ? "ログイン中..." : "ログイン"}
          </button>
        </form>
        {resetMode ? (
          <div className="mt-5 space-y-3 border-t pt-5">
            <button type="button" onClick={requestReset} className="text-sm text-blue-600 underline">
              リセットトークンを取得
            </button>
            {resetMessage && <p className="text-sm text-green-700">{resetMessage}</p>}
            <form onSubmit={confirmReset} className="space-y-3">
              <input
                required
                value={resetToken}
                onChange={(event) => setResetToken(event.target.value)}
                placeholder="リセットトークン"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                required
                minLength={8}
                type="password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
                placeholder="新しいパスワード"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="w-full rounded-md bg-gray-800 px-4 py-2 text-sm font-semibold text-white">
                パスワードをリセット
              </button>
            </form>
          </div>
        ) : (
          <button type="button" onClick={() => setResetMode(true)} className="mt-5 text-sm text-gray-600 underline">
            パスワードを忘れた場合
          </button>
        )}
        <p className="mt-5 text-center text-sm text-gray-600">
          アカウントをお持ちでない方は{" "}
          <Link href="/register" className="text-blue-600 underline">
            新規登録
          </Link>
        </p>
      </div>
    </main>
  )
}
