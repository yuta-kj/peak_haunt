"use client"

import { FormEvent, useEffect, useState } from "react"
import AuthGate from "@/components/AuthGate"
import { authenticatedFetch, getApiBaseUrl } from "@/lib/auth"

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
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [csvInputVersion, setCsvInputVersion] = useState(0)
  const [csvMessage, setCsvMessage] = useState("")
  const [importing, setImporting] = useState(false)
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

  const handleImport = async (event: FormEvent) => {
    event.preventDefault()
    if (!csvFile || !profileId) return

    setError("")
    setCsvMessage("")
    setImporting(true)
    const formData = new FormData()
    formData.append("profile_id", profileId)
    formData.append("file", csvFile)

    try {
      const response = await authenticatedFetch(
        `${getApiBaseUrl()}/api/v1/training-logs/import`,
        {
          method: "POST",
          body: formData,
        },
      )
      const body = await response.json()
      if (!response.ok) {
        throw new Error(typeof body.detail === "string" ? body.detail : "CSVの取り込みに失敗しました")
      }
      setCsvMessage(`${body.imported}件のトレーニング記録を取り込みました`)
      setCsvFile(null)
      setCsvInputVersion((version) => version + 1)
      await loadLogs(profileId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSVの取り込みに失敗しました")
    } finally {
      setImporting(false)
    }
  }

  return (
    <main className="page-shell">
      <header className="mb-12 max-w-3xl fade-in">
        <p className="eyebrow">Training log</p>
        <h1 className="display-title">LOG EVERY REP</h1>
        <p className="body-copy mt-6">日々の記録を蓄積し、次回トレーニングの判断材料へ変えます。</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start">
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="panel h-fit">
            <div className="panel-label">Training entry</div>
            <h2 className="mb-6 text-xl font-semibold">{editing ? "記録を編集" : "記録を登録"}</h2>
            {error && <p className="notice-error mb-5">{error}</p>}
            <div className="space-y-4">
            <label className="field-label">
              プロフィール
              <select disabled={Boolean(editing)} value={profileId} onChange={(event) => setProfileId(event.target.value)} className="field-select normal-case tracking-normal disabled:opacity-50">
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              種目
              <input required value={exercise} onChange={(event) => setExercise(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="field-label">
                セット
                <input required type="number" min="1" value={sets} onChange={(event) => setSets(event.target.value)} className="field-input normal-case tracking-normal" />
              </label>
              <label className="field-label">
                レップ
                <input required type="number" min="1" value={reps} onChange={(event) => setReps(event.target.value)} className="field-input normal-case tracking-normal" />
              </label>
            </div>
            <label className="field-label">
              重量 (kg)
              <input required type="number" min="0" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} className="field-input normal-case tracking-normal" />
            </label>
            <label className="field-label">
              メモ
              <textarea value={memo} onChange={(event) => setMemo(event.target.value)} className="field-input min-h-24 resize-y normal-case tracking-normal" />
            </label>
            <button type="submit" className="button-primary w-full">
              {editing ? "更新する" : "記録する"}
            </button>
            {editing && (
              <button type="button" onClick={resetForm} className="button-text w-full">キャンセル</button>
            )}
            </div>
          </form>

          <form onSubmit={handleImport} className="panel">
            <div className="panel-label">Bulk import</div>
            <h2 className="text-xl font-semibold">CSVから取り込む</h2>
            <p className="body-copy mt-4">
              選択中のプロフィールへ記録を一括登録します。1行でも不正がある場合は、すべて取り込みません。
            </p>
            <p className="mt-5 break-all border border-white/10 bg-white/5 p-4 font-mono text-xs text-neutral-400">
              exercise,sets,reps,weight_kg,memo
            </p>
            <label className="field-label mt-6">
              CSVファイル
              <input
                key={csvInputVersion}
                required
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setCsvFile(event.target.files?.[0] ?? null)}
                className="mt-3 block w-full border border-dashed border-white/25 bg-black/50 px-4 py-10 text-sm text-neutral-400 file:mr-4 file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:tracking-[0.1em] file:text-black hover:border-white/50"
              />
            </label>
            <p className="mt-3 text-xs leading-5 text-neutral-500">
              UTF-8、2MB以下、1000件以内。記録日時は取り込み日時になります。
            </p>
            {csvMessage && <p className="notice-success mt-4">{csvMessage}</p>}
            <button
              type="submit"
              disabled={importing || !csvFile || !profileId}
              className="button-outline mt-5 w-full"
            >
              {importing ? "取り込み中..." : "CSVを取り込む"}
            </button>
          </form>
        </div>

        <section>
          <div className="mb-5 flex items-end justify-between border-b border-white/15 pb-5">
            <h2 className="section-title">トレーニング記録</h2>
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">{logs.length} entries</span>
          </div>
          {loading ? (
            <p className="text-sm uppercase tracking-[0.16em] text-neutral-500">読み込み中...</p>
          ) : logs.length === 0 ? (
            <p className="empty-state">記録がありません。</p>
          ) : (
            <div className="space-y-4">
              {logs.map((log) => (
                <article key={log.id} className="data-card">
                  <div className="flex flex-col justify-between gap-6 sm:flex-row">
                    <div>
                      <p className="mb-3 text-[10px] uppercase tracking-[0.2em] text-neutral-500">Training entry #{String(log.id).padStart(3, "0")}</p>
                      <h3 className="text-2xl font-semibold tracking-[-0.03em]">{log.exercise}</h3>
                      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
                        <p><span className="text-2xl text-lime-200">{log.sets}</span><span className="ml-2 text-xs uppercase tracking-[0.14em] text-neutral-500">sets</span></p>
                        <p><span className="text-2xl text-lime-200">{log.reps}</span><span className="ml-2 text-xs uppercase tracking-[0.14em] text-neutral-500">reps</span></p>
                        <p><span className="text-2xl text-lime-200">{log.weight_kg}</span><span className="ml-2 text-xs uppercase tracking-[0.14em] text-neutral-500">kg</span></p>
                      </div>
                      {log.memo && <p className="mt-5 text-sm leading-6 text-neutral-400">{log.memo}</p>}
                    </div>
                    <div className="flex shrink-0 items-start gap-5">
                      <button type="button" onClick={() => editLog(log)} className="button-text">編集</button>
                      <button type="button" onClick={() => deleteLog(log)} className="button-text text-red-300 hover:text-red-200">削除</button>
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
