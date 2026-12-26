"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getApiBaseUrl } from "@/lib/auth"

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
    <main className="page-shell">
      <header className="mb-12 max-w-3xl fade-in">
        <p className="eyebrow">Training intelligence</p>
        <h1 className="display-title">NEXT MISSION</h1>
        <p className="body-copy mt-6">記録と身体データから、次回のトレーニングを生成します。</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
        <section>
          <form onSubmit={generate} className="panel">
            <div className="panel-label">Generate recommendation</div>
            <h2 className="mb-6 text-xl font-semibold">次回トレーニングの推奨</h2>
            {error && <p className="notice-error mb-5">{error}</p>}
            <label className="field-label">
              プロフィール
              <select value={profileId} onChange={(event) => setProfileId(event.target.value)} className="field-select normal-case tracking-normal">
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </label>
            <button disabled={loading || !profileId} type="submit" className="button-primary mt-5 w-full">
              {loading ? "生成中..." : "推奨を生成"}
            </button>
            {loading && (
              <div className="mt-5 flex items-center gap-3 text-xs uppercase tracking-[0.16em] text-lime-200">
                <span className="h-2 w-2 animate-pulse rounded-full bg-lime-300" />
                Analysis in progress
              </div>
            )}
          </form>
          {recommendation && (
            <article className="mt-6 border border-lime-300/30 bg-lime-300/5 p-6 sm:p-8">
              <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.22em] text-lime-200">Latest output</p>
              <h2 className="mb-4 text-lg font-semibold">最新の推奨</h2>
              <p className="whitespace-pre-wrap text-sm leading-7 text-neutral-200">{recommendation}</p>
            </article>
          )}
        </section>

        <section>
          <div className="mb-5 flex items-end justify-between border-b border-white/15 pb-5">
            <h2 className="section-title">推奨履歴</h2>
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">{history.length} entries</span>
          </div>
          {history.length === 0 ? (
            <p className="empty-state">履歴がありません。</p>
          ) : (
            <div className="space-y-4">
              {history.map((item) => (
                <article key={item.id} className="data-card">
                  <div className="mb-4 flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500">{item.provider} / {item.model}</p>
                    <span className="h-1.5 w-1.5 shrink-0 bg-lime-300" />
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-neutral-200">{item.recommendation}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
