import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const THEME_FILES = [
  "tokens.css",
  "themes/webshell.css",
  "themes/linear.css",
  "themes/notion.css",
  "themes/edu.css",
  "themes/aihot.css",
]

// 仓库扩展 token（tokens.css 注释口径）：每档主题 light/dark 都必须显式定义，
// 防止新增主题时漏 token 静默回落 default——语义状态色（success/warning/info）
// 回落会让该主题下状态徽章全用中性色，视觉回归只有肉眼能发现。
const EXTENSION_TOKENS = [
  "--spacing-page",
  "--spacing-section",
  "--spacing-block",
  "--surface",
  "--surface-foreground",
  "--code",
  "--code-foreground",
  "--selection",
  "--selection-foreground",
  "--success",
  "--success-foreground",
  "--warning",
  "--warning-foreground",
  "--info",
  "--info-foreground",
  "--agent-blue",
  "--agent-blue-foreground",
  "--agent-orange",
  "--agent-orange-foreground",
  "--agent-yellow",
  "--agent-yellow-foreground",
  "--agent-cyan",
  "--agent-cyan-foreground",
  "--agent-pink",
  "--agent-pink-foreground",
  "--duration-fast",
  "--duration-base",
  "--duration-slow",
  "--ease-out-soft",
]

describe("theme tokens", () => {
  it("does not use violet or lavender hues in owned theme tokens", () => {
    const offenders = THEME_FILES.flatMap((file) => {
      const css = readFileSync(resolve("src", file), "utf8")
      return [...css.matchAll(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)\)/g)]
        .map((match) => Number(match[1]))
        .filter((hue) => hue >= 270 && hue <= 330)
        .map((hue) => `${file}:${hue}`)
    })

    expect(offenders).toEqual([])
  })

  it.each(THEME_FILES.filter((file) => file !== "tokens.css"))(
    "defines every extension token in both light and dark (%s)",
    (file) => {
      const css = readFileSync(resolve("src", file), "utf8")
      const split = css.indexOf(".dark[data-theme")
      const light = css.slice(0, split)
      const dark = css.slice(split)
      const missing = EXTENSION_TOKENS.filter(
        (token) => !light.includes(`${token}:`) || !dark.includes(`${token}:`)
      )
      expect(missing).toEqual([])
    }
  )
})

describe("主题正交轴（density / radius / touch）", () => {
  const css = readFileSync(resolve("src", "tokens.css"), "utf8")

  it("三轴规则齐备且档位值正确", () => {
    expect(css).toContain(':root[data-density="compact"]')
    expect(css).toContain(':root[data-density="spacious"]')
    expect(css).toContain(':root[data-radius="sharp"]')
    expect(css).toContain(':root[data-radius="pill"]')
    expect(css).toContain(':root[data-touch="comfortable"]')
    // 触摸档 = 44px 最小目标，移动断点内生效
    expect(css).toContain("min-height: 2.75rem")
    expect(css).toContain("@media (max-width: 767px)")
  })

  it("默认零回归：:root 基线不覆写 --spacing 基准", () => {
    // 轴只在 data-density 档位块里覆写 --spacing；:root 基线块不得出现
    // （--spacing-page 等是独立版式 token，不匹配 --spacing: 精确名）
    const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf(".dark"))
    expect(/^(\s*)--spacing:/m.test(rootBlock)).toBe(false)
  })
})
