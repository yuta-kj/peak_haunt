"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getAccessToken, getApiBaseUrl } from "@/lib/auth"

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
    Authorization: `Bearer ${getAccessToken()}`,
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
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <form onSubmit={handleSubmit} className="rounded-xl bg-white p-6 shadow-md">
          <h1 className="mb-5 text-xl font-bold">
            {editing ? "プロフィールを編集" : "プロフィールを登録"}
          </h1>
          {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="space-y-4">
            <label className="block text-sm">
              氏名
              <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              性別
              <select value={gender} onChange={(event) => setGender(event.target.value as Profile["gender"])} className="mt-1 w-full rounded border px-3 py-2">
                <option value="male">男性</option>
                <option value="female">女性</option>
                <option value="other">その他</option>
              </select>
            </label>
            <label className="block text-sm">
              年齢
              <input required type="number" min="0" max="150" value={age} onChange={(event) => setAge(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              身長 (cm)
              <input required type="number" min="0" max="300" value={height} onChange={(event) => setHeight(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              体重 (kg)
              <input required type="number" min="0" max="500" value={weight} onChange={(event) => setWeight(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
              {editing ? "更新する" : "登録する"}
            </button>
            {editing && (
              <button type="button" onClick={resetForm} className="w-full text-sm text-gray-600 underline">
                キャンセル
              </button>
            )}
          </div>
        </form>

        <section>
          <h2 className="mb-4 text-xl font-bold">プロフィール一覧</h2>
          {loading ? (
            <p className="text-sm text-gray-500">読み込み中...</p>
          ) : profiles.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">プロフィールがありません。</p>
          ) : (
            <div className="space-y-3">
              {profiles.map((profile) => (
                <article key={profile.id} className="rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{profile.name}</h3>
                      <p className="mt-1 text-sm text-gray-600">
                        {GENDER_LABELS[profile.gender]} / {profile.age}歳 / {profile.height}cm / {profile.weight}kg
                      </p>
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button type="button" onClick={() => editProfile(profile)} className="text-blue-600 underline">編集</button>
                      <button type="button" onClick={() => deleteProfile(profile)} className="text-red-600 underline">削除</button>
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
