"use client"

import { ReactNode, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { isAccessTokenValid } from "@/lib/auth"

export default function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const update = () => {
      void isAccessTokenValid().then((valid) => {
        if (!valid) {
          router.replace("/login")
          return
        }
        setReady(true)
      })
    }
    update()
    window.addEventListener("peak-haunt-auth-change", update)
    return () => window.removeEventListener("peak-haunt-auth-change", update)
  }, [router])

  if (!ready) {
    return null
  }

  return <>{children}</>
}
