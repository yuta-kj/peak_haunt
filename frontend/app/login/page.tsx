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
    <main className="hero-grid relative grid min-h-screen items-center overflow-hidden px-5 py-24 sm:px-8 lg:px-12">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.68)_55%,rgba(0,0,0,0.18)_100%)]" />
      <div className="relative mx-auto grid w-full max-w-7xl gap-16 lg:grid-cols-[1fr_28rem] lg:items-center">
        <div className="fade-in hidden lg:block">
          <p className="eyebrow">Return to your training</p>
          <h1 className="display-title max-w-3xl">
            CONTINUE THE
            <span className="block text-lime-300">MISSION</span>
          </h1>
          <p className="body-copy mt-8 max-w-lg">
            記録と次の推奨へ戻り、積み上げたトレーニングを継続します。
          </p>
        </div>
        <section className="panel fade-in w-full">
          <div className="panel-label">Access account</div>
          <h1 className="mb-8 text-3xl font-semibold uppercase tracking-[-0.03em] lg:text-2xl">ログイン</h1>
          <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="notice-error">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="email" className="field-label">
              メールアドレス
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              パスワード
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field-input"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="button-primary w-full"
          >
            {submitting ? "ログイン中..." : "ログイン"}
          </button>
        </form>
        {resetMode ? (
          <div className="mt-6 space-y-4 border-t border-white/15 pt-6">
            <button type="button" onClick={requestReset} className="button-text">
              リセットトークンを取得
            </button>
            {resetMessage && <p className="notice-success">{resetMessage}</p>}
            <form onSubmit={confirmReset} className="space-y-3">
              <input
                required
                value={resetToken}
                onChange={(event) => setResetToken(event.target.value)}
                placeholder="リセットトークン"
                className="field-input"
              />
              <input
                required
                minLength={8}
                type="password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
                placeholder="新しいパスワード"
                className="field-input"
              />
              <button type="submit" className="button-outline w-full">
                パスワードをリセット
              </button>
            </form>
          </div>
        ) : (
          <button type="button" onClick={() => setResetMode(true)} className="button-text mt-6">
            パスワードを忘れた場合
          </button>
        )}
        <p className="mt-7 text-center text-sm text-neutral-400">
          アカウントをお持ちでない方は{" "}
          <Link href="/register" className="text-white underline underline-offset-4 hover:text-lime-300">
            新規登録
          </Link>
        </p>
        </section>
      </div>
    </main>
  )
}
