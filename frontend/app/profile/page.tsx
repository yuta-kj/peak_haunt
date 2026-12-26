"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getApiBaseUrl } from "@/lib/auth"

type Profile = {
  id: number
  name: string
  gender: "male" | "female" | "other"
  age: number
  height: number
  weight: number
}

const GENDER_LABELS = {
  male: "男性",
  female: "女性",
  other: "その他",
}

export default function ProfilePage() {
  return (
    <AuthGate>
      <ProfileManager />
    </AuthGate>
  )
}

function ProfileManager() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [editing, setEditing] = useState<Profile | null>(null)
  const [name, setName] = useState("")
  const [gender, setGender] = useState<Profile["gender"]>("other")
  const [age, setAge] = useState("")
  const [height, setHeight] = useState("")
  const [weight, setWeight] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  const headers = () => ({
    "Content-Type": "application/json",
  })

  const resetForm = () => {
    setEditing(null)
    setName("")
    setGender("other")
    setAge("")
    setHeight("")
    setWeight("")
  }

  const loadProfiles = async () => {
    setLoading(true)
    setError("")
    try {
      const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/profiles`, {
        headers: headers(),
      })
      if (!response.ok) throw new Error("プロフィール一覧の取得に失敗しました")
      setProfiles(await response.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProfiles()
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    const payload = {
      name,
      gender,
      age: Number(age),
      height: Number(height),
      weight: Number(weight),
    }
    try {
      const response = await authenticatedFetch(
        editing
          ? `${getApiBaseUrl()}/api/v1/profiles/${editing.id}`
          : `${getApiBaseUrl()}/api/v1/profiles`,
        {
          method: editing ? "PUT" : "POST",
          headers: headers(),
          body: JSON.stringify(payload),
        },
      )
      if (!response.ok) {
        const body = await response.json()
        throw new Error(typeof body.detail === "string" ? body.detail : "保存に失敗しました")
      }
      resetForm()
      await loadProfiles()
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存に失敗しました")
    }
  }

  const editProfile = (profile: Profile) => {
    setEditing(profile)
    setName(profile.name)
    setGender(profile.gender)
    setAge(String(profile.age))
    setHeight(String(profile.height))
    setWeight(String(profile.weight))
  }

  const deleteProfile = async (profile: Profile) => {
    if (!window.confirm(`${profile.name} を削除しますか？`)) return
    try {
      const response = await authenticatedFetch(
        `${getApiBaseUrl()}/api/v1/profiles/${profile.id}`,
        { method: "DELETE", headers: headers() },
      )
      if (!response.ok) throw new Error("プロフィールの削除に失敗しました")
      await loadProfiles()
      resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : "削除に失敗しました")
    }
  }

  return (
    <main className="page-shell">
      <header className="mb-12 max-w-3xl fade-in">
        <p className="eyebrow">Profile control</p>
        <h1 className="display-title">YOUR BASELINE</h1>
        <p className="body-copy mt-6">身体データを管理し、トレーニングと推奨の基準を整えます。</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start">
        <form onSubmit={handleSubmit} className="panel">
          <div className="panel-label">Profile data</div>
          <h2 className="mb-6 text-xl font-semibold">
            {editing ? "プロフィールを編集" : "プロフィールを登録"}
          </h2>
          {error && <p className="notice-error mb-5">{error}</p>}
          <div className="space-y-4">
            <label className="field-label">
              氏名
              <input required value={name} onChange={(event) => setName(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <label className="field-label">
              性別
              <select value={gender} onChange={(event) => setGender(event.target.value as Profile["gender"])} className="field-select normal-case tracking-normal">
                <option value="male">男性</option>
                <option value="female">女性</option>
                <option value="other">その他</option>
              </select>
            </label>
            <label className="field-label">
              年齢
              <input required type="number" min="0" max="150" value={age} onChange={(event) => setAge(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <label className="field-label">
              身長 (cm)
              <input required type="number" min="0" max="300" value={height} onChange={(event) => setHeight(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <label className="field-label">
              体重 (kg)
              <input required type="number" min="0" max="500" value={weight} onChange={(event) => setWeight(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <button type="submit" className="button-primary w-full">
              {editing ? "更新する" : "登録する"}
            </button>
            {editing && (
              <button type="button" onClick={resetForm} className="button-text w-full">
                キャンセル
              </button>
            )}
          </div>
        </form>

        <section>
          <div className="mb-5 flex items-end justify-between border-b border-white/15 pb-5">
            <h2 className="section-title">プロフィール一覧</h2>
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">{profiles.length} profiles</span>
          </div>
          {loading ? (
            <p className="text-sm uppercase tracking-[0.16em] text-neutral-500">読み込み中...</p>
          ) : profiles.length === 0 ? (
            <p className="empty-state">プロフィールがありません。</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {profiles.map((profile) => (
                <article key={profile.id} className="data-card min-h-56">
                  <div className="flex h-full flex-col justify-between">
                    <div>
                      <p className="mb-5 text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                        {GENDER_LABELS[profile.gender]}
                      </p>
                      <h3 className="text-2xl font-semibold tracking-[-0.03em]">{profile.name}</h3>
                      <div className="mt-8 grid grid-cols-3 gap-3">
                        <div><span className="text-xl">{profile.age}</span><span className="mt-1 block text-[10px] uppercase tracking-[0.18em] text-neutral-500">Age</span></div>
                        <div><span className="text-xl">{profile.height}</span><span className="mt-1 block text-[10px] uppercase tracking-[0.18em] text-neutral-500">CM</span></div>
                        <div><span className="text-xl">{profile.weight}</span><span className="mt-1 block text-[10px] uppercase tracking-[0.18em] text-neutral-500">KG</span></div>
                      </div>
                    </div>
                    <div className="mt-8 flex gap-5 border-t border-white/10 pt-4">
                      <button type="button" onClick={() => editProfile(profile)} className="button-text">編集</button>
                      <button type="button" onClick={() => deleteProfile(profile)} className="button-text text-red-300 hover:text-red-200">削除</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
