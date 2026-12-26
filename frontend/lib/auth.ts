export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
}

export async function isAccessTokenValid(): Promise<boolean> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/me`, {
      credentials: "include",
    })
    return response.ok
  } catch {
    return false
  }
}

export async function authenticatedFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  let response = await fetch(input, { ...init, credentials: "include" })
  if (response.status !== 401) return response

  const refresh = await fetch(
    `${getApiBaseUrl()}/api/v1/auth/refresh`,
    { method: "POST", credentials: "include" },
  )
  if (!refresh.ok) return response

  response = await fetch(input, { ...init, credentials: "include" })
  return response
}

export async function logout(): Promise<void> {
  await fetch(`${getApiBaseUrl()}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  }).catch(() => undefined)
  window.dispatchEvent(new Event("peak-haunt-auth-change"))
}
