import Link from "next/link"

export default function Home() {
  return (
    <main className="hero-grid relative flex min-h-screen items-end overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_30%,rgba(215,255,67,0.12),transparent_35%),linear-gradient(90deg,rgba(0,0,0,0.92),rgba(0,0,0,0.2))]" />
      <div className="absolute -right-28 top-20 h-[34rem] w-[34rem] rounded-full border border-white/10 sm:right-5 lg:h-[48rem] lg:w-[48rem]">
        <div className="absolute inset-16 rounded-full border border-white/10" />
        <div className="absolute inset-32 rounded-full border border-lime-300/20" />
      </div>
      <div className="relative mx-auto w-full max-w-7xl px-5 pb-20 pt-32 sm:px-8 sm:pb-24 lg:px-12 lg:pb-28">
        <div className="fade-in max-w-3xl">
          <p className="eyebrow">Training intelligence platform</p>
          <h1 className="display-title" aria-label="Peak Haunt">
            BUILD YOUR
            <span className="block text-lime-300">NEXT PEAK</span>
          </h1>
          <p className="body-copy mt-8 max-w-xl">
            記録を積み重ね、次の一歩を導く。Peak Hauntはトレーニング履歴から、
            あなたの次の挑戦を明確にします。
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/login" className="button-primary min-w-44">
              ログイン
            </Link>
            <Link href="/register" className="button-outline min-w-44">
              新規登録
            </Link>
          </div>
        </div>
        <div className="mt-16 flex items-center gap-4 text-[10px] font-semibold uppercase tracking-[0.28em] text-neutral-500 sm:mt-24">
          <span className="h-px w-12 bg-neutral-600" />
          Scroll to explore
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black to-transparent" />
    </main>
  )
}
