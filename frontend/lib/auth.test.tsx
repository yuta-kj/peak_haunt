import { describe, expect, it, vi, beforeEach } from "vitest"
import { authenticatedFetch, isAccessTokenValid } from "./auth"

describe("authentication helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("returns false when /auth/me is unauthorized", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    await expect(isAccessTokenValid()).resolves.toBe(false)
  })

  it("refreshes once after a 401 and retries the original request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))

    vi.stubGlobal("fetch", fetchMock)

    const response = await authenticatedFetch("http://test/api/v1/profiles")

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("returns the 401 without retrying when refresh fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 401 }))
        .mockResolvedValueOnce(new Response(null, { status: 401 })),
    )

    const response = await authenticatedFetch("http://test/api/v1/profiles")

    expect(response.status).toBe(401)
  })
})
