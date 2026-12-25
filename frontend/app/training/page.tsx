"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getAccessToken, getApiBaseUrl } from "@/lib/auth"

type Profile = { id: number; name: string }
type TrainingLog = {
  id: number
  profile_id: number
  exercise: string
  sets: number
  reps: number
  weight_kg: number
  memo: string | null
  logged_at: string
}

export default function TrainingPage() {
  return (
    <AuthGate>
      <TrainingManager />
    </AuthGate>
  )
}

function TrainingManager() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [profileId, setProfileId] = useState("")
  const [logs, setLogs] = useState<TrainingLog[]>([])
  const [editing, setEditing] = useState<TrainingLog | null>(null)
  const [exercise, setExercise] = useState("")
  const [sets, setSets] = useState("")
  const [reps, setReps] = useState("")
  const [weight, setWeight] = useState("")
  const [memo, setMemo] = useState("")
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

  const loadLogs = async (id: string) => {
    if (!id) {
      setLogs([])
      return
    }
    setLoading(true)
    try {
      const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/training-logs/${id}`, {
        headers: headers(),
      })
      if (!response.ok) throw new Error("トレーニング記録の取得に失敗しました")
      setLogs(await response.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProfiles().catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    void loadLogs(profileId)
  }, [profileId])

  const resetForm = () => {
    setEditing(null)
    setExercise("")
    setSets("")
    setReps("")
    setWeight("")
    setMemo("")
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    const payload = editing
      ? {
          exercise,
          sets: Number(sets),
          reps: Number(reps),
          weight_kg: Number(weight),
          memo: memo || null,
        }
      : {
          profile_id: Number(profileId),
          exercise,
          sets: Number(sets),
          reps: Number(reps),
          weight_kg: Number(weight),
          memo: memo || null,
        }

    try {
      const response = await authenticatedFetch(
        editing
          ? `${getApiBaseUrl()}/api/v1/training-logs/${editing.id}`
          : `${getApiBaseUrl()}/api/v1/training-logs`,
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
      await loadLogs(profileId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存に失敗しました")
    }
  }

  const editLog = (log: TrainingLog) => {
    setEditing(log)
    setExercise(log.exercise)
    setSets(String(log.sets))
    setReps(String(log.reps))
    setWeight(String(log.weight_kg))
    setMemo(log.memo ?? "")
  }

  const deleteLog = async (log: TrainingLog) => {
    if (!window.confirm(`${log.exercise} の記録を削除しますか？`)) return
    const response = await authenticatedFetch(`${getApiBaseUrl()}/api/v1/training-logs/${log.id}`, {
      method: "DELETE",
      headers: headers(),
    })
    if (!response.ok) {
      setError("トレーニング記録の削除に失敗しました")
      return
    }
    await loadLogs(profileId)
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <form onSubmit={handleSubmit} className="h-fit rounded-xl bg-white p-6 shadow-md">
          <h1 className="mb-5 text-xl font-bold">{editing ? "記録を編集" : "記録を登録"}</h1>
          {error && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="space-y-4">
            <label className="block text-sm">
              プロフィール
              <select disabled={Boolean(editing)} value={profileId} onChange={(event) => setProfileId(event.target.value)} className="mt-1 w-full rounded border px-3 py-2">
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              種目
              <input required value={exercise} onChange={(event) => setExercise(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                セット
                <input required type="number" min="1" value={sets} onChange={(event) => setSets(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
              </label>
              <label className="block text-sm">
                レップ
                <input required type="number" min="1" value={reps} onChange={(event) => setReps(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
              </label>
            </div>
            <label className="block text-sm">
              重量 (kg)
              <input required type="number" min="0" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              メモ
              <textarea value={memo} onChange={(event) => setMemo(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
              {editing ? "更新する" : "記録する"}
            </button>
            {editing && (
              <button type="button" onClick={resetForm} className="w-full text-sm text-gray-600 underline">キャンセル</button>
            )}
          </div>
        </form>

        <section>
          <h1 className="mb-4 text-xl font-bold">トレーニング記録</h1>
          {loading ? (
            <p className="text-sm text-gray-500">読み込み中...</p>
          ) : logs.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">記録がありません。</p>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <article key={log.id} className="rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex justify-between">
                    <div>
                      <h2 className="font-semibold">{log.exercise}</h2>
                      <p className="text-sm text-gray-600">{log.sets}セット × {log.reps}回 / {log.weight_kg}kg</p>
                      {log.memo && <p className="mt-1 text-sm text-gray-500">{log.memo}</p>}
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button type="button" onClick={() => editLog(log)} className="text-blue-600 underline">編集</button>
                      <button type="button" onClick={() => deleteLog(log)} className="text-red-600 underline">削除</button>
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
