import { readFileSync, existsSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

// src/test → src
const PKG_SRC = resolve(import.meta.dirname, "..")

describe("@innate/ink 包结构", () => {
  it("ink.css 括号平衡且包含引擎关键段", () => {
    const css = readFileSync(resolve(PKG_SRC, "ink.css"), "utf8")
    let depth = 0
    for (const ch of css) {
      if (ch === "{") depth++
      if (ch === "}") depth--
      expect(depth).toBeGreaterThanOrEqual(0)
    }
    expect(depth).toBe(0)
    for (const token of [
      "--ll-desk",
      "--ll-stamp-fill",
      "@utility ll-paper",
      "@keyframes ll-draw",
      "svg[data-ink]",
    ]) {
      expect(css).toContain(token)
    }
  })

  it("ink.css 定义了引擎消费的全部 --ll-* 变量（--ll-face-path 除外，运行时内联）", () => {
    const css = readFileSync(resolve(PKG_SRC, "ink.css"), "utf8")
    const uses = new Set(
      [...css.matchAll(/var\((--ll-[a-z0-9-]+)/g)].map((m) => m[1])
    )
    const defs = new Set(
      [...css.matchAll(/(^|[\s;])(--ll-[a-z0-9-]+):/g)].map((m) => m[2])
    )
    const missing = [...uses].filter(
      (u) => !defs.has(u) && u !== "--ll-face-path"
    )
    expect(missing).toEqual([])
  })

  it("本地字体文件与 fonts.css 就位（不再走远程 CDN）", () => {
    expect(existsSync(resolve(PKG_SRC, "fonts/KevinSans-Regular.woff2"))).toBe(
      true
    )
    expect(existsSync(resolve(PKG_SRC, "fonts/KevinSans-Bold.woff2"))).toBe(
      true
    )
    const fontsCss = readFileSync(resolve(PKG_SRC, "fonts.css"), "utf8")
    expect(fontsCss).toContain("Kevin Sans Hand")
    expect(fontsCss).not.toContain("kevintngo.github.io")
  })

  it("组件不再引用 radix-ui 与 @/ 别名", () => {
    const dir = resolve(PKG_SRC, "components")
    for (const f of readdirSync(dir)) {
      const s = readFileSync(resolve(dir, f), "utf8")
      expect(s, f).not.toMatch(/from "radix-ui"/)
      expect(s, f).not.toMatch(/from "@\//)
    }
  })
})
