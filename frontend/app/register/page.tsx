"use client"

import { FormEvent, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { isAccessTokenValid, getApiBaseUrl } from "@/lib/auth"

export default function RegisterPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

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
      const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      })
      const body = await response.json()
      if (!response.ok) {
        setError(typeof body.detail === "string" ? body.detail : "登録に失敗しました")
        return
      }
      router.push("/profile")
    } catch {
      setError("サーバーへの接続に失敗しました")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="hero-grid relative grid min-h-screen items-center overflow-hidden px-5 py-24 sm:px-8 lg:px-12">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.68)_55%,rgba(0,0,0,0.18)_100%)]" />
      <div className="relative mx-auto grid w-full max-w-7xl gap-16 lg:grid-cols-[1fr_28rem] lg:items-center">
        <div className="fade-in hidden lg:block">
          <p className="eyebrow">Create your profile</p>
          <h2 className="display-title max-w-3xl">
            START THE
            <span className="block text-lime-300">NEXT ASCENT</span>
          </h2>
          <p className="body-copy mt-8 max-w-lg">
            トレーニングの記録から、継続に必要な次の提案まで。一つのアカウントで管理します。
          </p>
        </div>
        <section className="panel fade-in w-full">
          <div className="panel-label">New account</div>
          <h1 className="mb-8 text-3xl font-semibold uppercase tracking-[-0.03em] lg:text-2xl">新規登録</h1>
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
              パスワード（8文字以上）
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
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
            {submitting ? "登録中..." : "登録する"}
          </button>
        </form>
        <p className="mt-7 text-center text-sm text-neutral-400">
          アカウントをお持ちの方は{" "}
          <Link href="/login" className="text-white underline underline-offset-4 hover:text-lime-300">
            ログイン
          </Link>
        </p>
        </section>
      </div>
    </main>
  )
}
