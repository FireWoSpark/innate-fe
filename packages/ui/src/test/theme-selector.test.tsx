import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { LocaleProvider } from "../components/ui/locale-provider"
import { ThemeProvider } from "../themes/theme-provider"
import { ThemeSelector } from "../themes/theme-selector"
import type { Locale } from "../components/ui/locale-provider"

function renderSelector(locale: Locale) {
  window.localStorage.setItem("innate-locale", locale)
  return render(
    <ThemeProvider>
      <LocaleProvider messages={{ "zh-CN": {}, en: {} }}>
        <ThemeSelector />
      </LocaleProvider>
    </ThemeProvider>
  )
}

describe("ThemeSelector locale", () => {
  it("shows Chinese control and option labels in zh-CN", async () => {
    renderSelector("zh-CN")

    fireEvent.click(screen.getByRole("button", { name: "选择主题" }))
    expect(await screen.findByText("默认（中性）")).toBeTruthy()
    expect(screen.getByText("浅色")).toBeTruthy()
    expect(screen.getByText("深色")).toBeTruthy()
    expect(screen.getByText("跟随系统")).toBeTruthy()
  })

  it("keeps English labels in en", async () => {
    renderSelector("en")

    fireEvent.click(screen.getByRole("button", { name: "Select theme" }))
    expect(await screen.findByText("Default")).toBeTruthy()
    expect(screen.getByText("Light")).toBeTruthy()
    expect(screen.getByText("Dark")).toBeTruthy()
    expect(screen.getByText("System")).toBeTruthy()
  })

  it("keeps English labels without a LocaleProvider", async () => {
    render(
      <ThemeProvider>
        <ThemeSelector />
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: "Select theme" }))
    expect(await screen.findByText("Light")).toBeTruthy()
    expect(screen.getByText("Dark")).toBeTruthy()
    expect(screen.getByText("System")).toBeTruthy()
  })
})
