export const ACCESS_TOKEN_KEY = "peak_haunt_access_token"

export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
}

export function getAccessToken(): string | null {
  return window.localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function isAccessTokenValid(): boolean {
  const token = getAccessToken()
  if (!token) return false

  try {
    const payloadPart = token.split(".")[1]
    const payload = JSON.parse(
      decodeURIComponent(
        atob(payloadPart.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map((character) => `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`)
          .join(""),
      ),
    )
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

export function saveAccessToken(token: string): void {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, token)
  window.dispatchEvent(new Event("peak-haunt-auth-change"))
}

export function clearAccessToken(): void {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.dispatchEvent(new Event("peak-haunt-auth-change"))
}

export async function authenticatedFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = getAccessToken()
  const headers = new Headers(init.headers)
  if (token) headers.set("Authorization", `Bearer ${token}`)

  const response = await fetch(input, { ...init, headers })
  if (response.status === 401) {
    clearAccessToken()
  }
  return response
}
