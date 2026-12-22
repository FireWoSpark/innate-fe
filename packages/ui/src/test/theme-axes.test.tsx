import { render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { ThemeProvider } from "../themes/theme-provider"

afterEach(() => {
  const root = document.documentElement
  root.removeAttribute("data-density")
  root.removeAttribute("data-radius")
  root.removeAttribute("data-touch")
  root.removeAttribute("data-theme")
  root.classList.remove("dark")
})

describe("ThemeProvider 受控轴", () => {
  it("不传轴 props 时不写任何轴属性（上游原样）", () => {
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>
    )
    const root = document.documentElement
    expect(root.hasAttribute("data-density")).toBe(false)
    expect(root.hasAttribute("data-radius")).toBe(false)
    expect(root.hasAttribute("data-touch")).toBe(false)
  })

  it("density=compact / radius=pill / touch=comfortable 写到 <html>", () => {
    render(
      <ThemeProvider density="compact" radius="pill" touch="comfortable">
        <div />
      </ThemeProvider>
    )
    const root = document.documentElement
    expect(root.getAttribute("data-density")).toBe("compact")
    expect(root.getAttribute("data-radius")).toBe("pill")
    expect(root.getAttribute("data-touch")).toBe("comfortable")
  })

  it("默认值档位（comfortable/round）不写属性，与 unset 等价", () => {
    render(
      <ThemeProvider density="comfortable" radius="round">
        <div />
      </ThemeProvider>
    )
    const root = document.documentElement
    expect(root.hasAttribute("data-density")).toBe(false)
    expect(root.hasAttribute("data-radius")).toBe(false)
  })

  it("受控切换：props 变化时属性跟随更新", () => {
    const { rerender } = render(
      <ThemeProvider density="compact" radius="sharp">
        <div />
      </ThemeProvider>
    )
    const root = document.documentElement
    expect(root.getAttribute("data-density")).toBe("compact")
    expect(root.getAttribute("data-radius")).toBe("sharp")

    rerender(
      <ThemeProvider density="spacious" radius="pill">
        <div />
      </ThemeProvider>
    )
    expect(root.getAttribute("data-density")).toBe("spacious")
    expect(root.getAttribute("data-radius")).toBe("pill")

    // 切回默认 → 属性移除
    rerender(
      <ThemeProvider>
        <div />
      </ThemeProvider>
    )
    expect(root.hasAttribute("data-density")).toBe(false)
    expect(root.hasAttribute("data-radius")).toBe(false)
  })
})
