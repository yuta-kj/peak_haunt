"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getAccessToken, getApiBaseUrl } from "@/lib/auth"

type Profile = { id: number; name: string }
type History = {
  id: number
  profile_id: number
  recommendation: string
  provider: string
  model: string
  created_at: string
}

export default function RecommendPage() {
  return (
    <AuthGate>
      <RecommendManager />
    </AuthGate>
  )
}

function RecommendManager() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [profileId, setProfileId] = useState("")
  const [history, setHistory] = useState<History[]>([])
  const [recommendation, setRecommendation] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const headers = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getAccessToken()}`,
  })

  const loadProfiles = async () => {
    const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/profiles`, { headers: headers() })
    if (!response.ok) throw new Error("プロフィール一覧の取得に失敗しました")
    const data = await response.json()
    setProfiles(data)
    if (!profileId && data.length > 0) setProfileId(String(data[0].id))
  }

  const loadHistory = async (id: string) => {
    if (!id) {
      setHistory([])
      return
    }
    const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/recommendations/${id}`, {
      headers: headers(),
    })
    if (response.ok) setHistory(await response.json())
  }

  useEffect(() => {
    void loadProfiles().catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    void loadHistory(profileId)
  }, [profileId])

  const generate = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    setRecommendation("")
    setLoading(true)
    try {
      const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/recommend`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ profile_id: Number(profileId) }),
      })
      const body = await response.json()
      if (!response.ok) {
        throw new Error(typeof body.detail === "string" ? body.detail : "推奨生成に失敗しました")
      }
      setRecommendation(body.recommendation)
      await loadHistory(profileId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "推奨生成に失敗しました")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <form onSubmit={generate} className="rounded-xl bg-white p-6 shadow-md">
            <h1 className="mb-5 text-xl font-bold">次回トレーニングの推奨</h1>
            {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <label className="block text-sm">
              プロフィール
              <select value={profileId} onChange={(event) => setProfileId(event.target.value)} className="mt-1 w-full rounded border px-3 py-2">
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </label>
            <button disabled={loading || !profileId} type="submit" className="mt-4 w-full rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {loading ? "生成中..." : "推奨を生成"}
            </button>
          </form>
          {recommendation && (
            <article className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6">
              <h2 className="mb-2 font-bold text-green-800">最新の推奨</h2>
              <p className="text-sm text-green-900">{recommendation}</p>
            </article>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-xl font-bold">推奨履歴</h2>
          {history.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">履歴がありません。</p>
          ) : (
            <div className="space-y-3">
              {history.map((item) => (
                <article key={item.id} className="rounded-xl border bg-white p-4 shadow-sm">
                  <p className="text-xs text-gray-500">{item.provider} / {item.model}</p>
                  <p className="mt-2 text-sm text-gray-800">{item.recommendation}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
