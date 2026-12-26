import { test, expect } from "@playwright/test"

test("shows login and registration links", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Peak Haunt" })).toBeVisible()
  await expect(page.getByRole("link", { name: "ログイン" })).toBeVisible()
  await expect(page.getByRole("link", { name: "新規登録" })).toBeVisible()
})

test("redirects unauthenticated profile access to login", async ({ page }) => {
  await page.goto("/profile")
  await expect(page).toHaveURL(/\/login/)
})

test("registers and creates a profile", async ({ page }) => {
  let profiles: Array<Record<string, unknown>> = []
  let loggedIn = false

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request()
    const url = request.url()

    if (url.endsWith("/auth/me")) {
      if (!loggedIn) {
        await route.fulfill({ status: 401, contentType: "application/json", body: "{}" })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: 1, email: "e2e@example.com" }),
      })
      return
    }

    if (url.endsWith("/auth/register") && request.method() === "POST") {
      loggedIn = true
      await route.fulfill({
        status: 201,
        headers: {
          "content-type": "application/json",
          "set-cookie": "access_token=test-access; Path=/; HttpOnly; SameSite=Lax",
        },
        body: JSON.stringify({ access_token: "test-access", token_type: "bearer" }),
      })
      return
    }

    if (url.endsWith("/profiles") && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(profiles),
      })
      return
    }

    if (url.endsWith("/profiles") && request.method() === "POST") {
      profiles = [{
        id: 1,
        name: "E2E太郎",
        gender: "male",
        age: 30,
        height: 175,
        weight: 70,
        created_at: "2026-12-26T00:00:00Z",
      }]
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(profiles[0]),
      })
      return
    }

    await route.fulfill({ status: 404, contentType: "application/json", body: "{}" })
  })

  await page.goto("/register")
  await page.getByLabel("メールアドレス").fill("e2e@example.com")
  await page.getByLabel(/パスワード/).fill("secure-password")
  await page.getByRole("button", { name: "登録する" }).click()

  await expect(page).toHaveURL(/\/profile/)
  await expect(page.getByRole("heading", { name: "プロフィールを登録" })).toBeVisible()

  await page.getByLabel("氏名").fill("E2E太郎")
  await page.getByLabel("性別").selectOption("male")
  await page.getByLabel("年齢").fill("30")
  await page.getByLabel(/身長/).fill("175")
  await page.getByLabel(/体重/).fill("70")
  await page.getByRole("button", { name: "登録する" }).click()

  await expect(page.getByText("E2E太郎")).toBeVisible()
})

test("logs in and creates a training record", async ({ page }) => {
  let trainingLogs: Array<Record<string, unknown>> = []
  let loggedIn = false

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request()
    const url = request.url()

    if (url.endsWith("/auth/me")) {
      if (!loggedIn) {
        await route.fulfill({ status: 401, contentType: "application/json", body: "{}" })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: 1, email: "e2e@example.com" }),
      })
      return
    }

    if (url.endsWith("/auth/login") && request.method() === "POST") {
      loggedIn = true
      await route.fulfill({
        status: 200,
        headers: {
          "content-type": "application/json",
          "set-cookie": "access_token=test-access; Path=/; HttpOnly; SameSite=Lax",
        },
        body: JSON.stringify({ access_token: "test-access", token_type: "bearer" }),
      })
      return
    }

    if (url.endsWith("/profiles") && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ id: 1, name: "E2E太郎" }]),
      })
      return
    }

    if (url.endsWith("/training-logs/1") && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(trainingLogs),
      })
      return
    }

    if (url.endsWith("/training-logs") && request.method() === "POST") {
      trainingLogs = [{
        id: 1,
        profile_id: 1,
        exercise: "スクワット",
        sets: 3,
        reps: 8,
        weight_kg: 80,
        memo: null,
        logged_at: "2026-12-26T00:00:00Z",
      }]
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(trainingLogs[0]),
      })
      return
    }

    if (url.endsWith("/training-logs/import") && request.method() === "POST") {
      trainingLogs = [
        {
          id: 2,
          profile_id: 1,
          exercise: "デッドリフト",
          sets: 4,
          reps: 5,
          weight_kg: 100,
          memo: null,
          logged_at: "2026-12-26T00:01:00Z",
        },
        ...trainingLogs,
      ]
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ imported: 1, logs: [trainingLogs[0]] }),
      })
      return
    }

    await route.fulfill({ status: 404, contentType: "application/json", body: "{}" })
  })

  await page.goto("/login")
  await page.getByLabel("メールアドレス").fill("e2e@example.com")
  await page.getByLabel("パスワード").fill("secure-password")
  await page.getByRole("button", { name: "ログイン" }).click()

  await page.goto("/training")
  await expect(page.getByRole("heading", { name: "トレーニング記録" })).toBeVisible()
  await page.getByLabel("種目").fill("スクワット")
  await page.getByLabel("セット").fill("3")
  await page.getByLabel("レップ").fill("8")
  await page.getByLabel(/重量/).fill("80")
  await page.getByRole("button", { name: "記録する" }).click()

  await expect(page.getByText("スクワット")).toBeVisible()

  await page.getByLabel("CSVファイル").setInputFiles({
    name: "training.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("exercise,sets,reps,weight_kg,memo\nデッドリフト,4,5,100,\n"),
  })
  await page.getByRole("button", { name: "CSVを取り込む" }).click()

  await expect(page.getByText("1件のトレーニング記録を取り込みました")).toBeVisible()
  await expect(page.getByText("デッドリフト")).toBeVisible()
})

test("logs out from the navigation", async ({ page }) => {
  let loggedIn = true

  await page.route("**/api/v1/auth/me", async (route) => {
    if (!loggedIn) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: 1, email: "e2e@example.com" }),
    })
  })
  await page.route("**/api/v1/auth/logout", async (route) => {
    loggedIn = false
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ message: "ログアウトしました" }),
    })
  })

  await page.goto("/profile")
  await page.getByRole("button", { name: "ログアウト" }).click()
  await expect(page).toHaveURL(/\/login/)
})
