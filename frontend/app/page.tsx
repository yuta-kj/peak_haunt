import Link from "next/link"

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="rounded-xl bg-white p-8 text-center shadow-md">
        <h1 className="text-3xl font-bold text-gray-800">Peak Haunt</h1>
        <p className="mt-2 text-gray-600">筋トレ記録と次のトレーニング提案</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700"
          >
            ログイン
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            新規登録
          </Link>
        </div>
      </div>
    </main>
  )
}
