import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import ProfileForm from "./ProfileForm"

vi.mock("@/actions/submitProfile", () => ({
  submitProfile: vi.fn(),
}))

import { submitProfile } from "@/actions/submitProfile"

describe("ProfileForm", () => {
  beforeEach(() => {
    vi.mocked(submitProfile).mockReset()
  })

  it("shows validation errors for required fields", () => {
    render(<ProfileForm />)

    fireEvent.submit(screen.getByRole("button", { name: "送信する" }).closest("form")!)

    expect(screen.getByText("氏名を入力してください")).toBeInTheDocument()
    expect(screen.getByText("性別を選択してください")).toBeInTheDocument()
  })

  it("shows an API error result", async () => {
    vi.mocked(submitProfile).mockResolvedValue({
      success: false,
      error: "送信に失敗しました",
    })

    render(<ProfileForm />)
    fireEvent.change(screen.getByLabelText(/氏名/), { target: { value: "山田太郎" } })
    fireEvent.change(screen.getByLabelText(/性別/), { target: { value: "male" } })
    fireEvent.change(screen.getByLabelText(/年齢/), { target: { value: "30" } })
    fireEvent.change(screen.getByLabelText(/身長/), { target: { value: "170" } })
    fireEvent.change(screen.getByLabelText(/体重/), { target: { value: "65" } })

    fireEvent.click(screen.getByRole("button", { name: "送信する" }))

    await waitFor(() => {
      expect(screen.getByText("送信に失敗しました")).toBeInTheDocument()
    })
  })

  it("shows success state after submission", async () => {
    vi.mocked(submitProfile).mockResolvedValue({
      success: true,
      id: 1,
    })

    render(<ProfileForm />)
    fireEvent.change(screen.getByLabelText(/氏名/), { target: { value: "山田太郎" } })
    fireEvent.change(screen.getByLabelText(/性別/), { target: { value: "male" } })
    fireEvent.change(screen.getByLabelText(/年齢/), { target: { value: "30" } })
    fireEvent.change(screen.getByLabelText(/身長/), { target: { value: "170" } })
    fireEvent.change(screen.getByLabelText(/体重/), { target: { value: "65" } })

    fireEvent.click(screen.getByRole("button", { name: "送信する" }))

    await waitFor(() => {
      expect(screen.getByText("送信が完了しました！")).toBeInTheDocument()
    })
  })
})
