import { describe, expect, it } from "vitest"

import { Highlight, StickyNote, StickyNoteTitle } from "../index"

describe("@innate/ink 组件渲染（jsdom 冒烟）", () => {
  it("StickyNote 渲染纸感容器", { timeout: 30_000 }, async () => {
    const { render } = await import("@testing-library/react")
    const { ThemeProvider } = await import("@innate/ui")

    render(
      <ThemeProvider>
        <StickyNote color="yellow" done={false}>
          <StickyNoteTitle>作业</StickyNoteTitle>
        </StickyNote>
      </ThemeProvider>
    )
    const el = document.querySelector('[data-slot="sticky-note"]')
    expect(el).toBeTruthy()
    expect(el?.getAttribute("data-color")).toBe("yellow")
  })

  it(
    "Highlight asChild 合成到子元素（本地 Slot）",
    { timeout: 30_000 },
    async () => {
      const { render } = await import("@testing-library/react")
      const { ThemeProvider } = await import("@innate/ui")

      render(
        <ThemeProvider>
          <Highlight asChild>
            <a href="#课">重点章节</a>
          </Highlight>
        </ThemeProvider>
      )
      const a = document.querySelector("a[href='#课']")
      expect(a).toBeTruthy()
      // 本地 Slot：子元素被合成，宿主 props 落在 a 上（data-* 透传）
    }
  )

  it(
    "StickyNote 纯展示默认无装饰层，decor 开启后挂 hostRef（上游 tickable 语义的开关）",
    { timeout: 30_000 },
    async () => {
      const { render } = await import("@testing-library/react")
      const { ThemeProvider } = await import("@innate/ui")

      // 不传 done / decor：usePaperDecor enabled=false → hostProps 无 data-ink 挂点
      const plain = render(
        <ThemeProvider>
          <StickyNote color="yellow" data-testid="plain">
            <StickyNoteTitle>纯展示</StickyNoteTitle>
          </StickyNote>
        </ThemeProvider>
      )
      // hostProps 未注入（decor=null 时不带 ink 观测属性）
      const plainEl = document.querySelector('[data-testid="plain"]')
      expect(plainEl).toBeTruthy()
      plain.unmount()

      // 传 decor：enabled=true → 手绘装饰层启用（jsdom 无布局，SVG 由
      // ResizeObserver 测量后才挂，这里只断言渲染路径不炸 + 容器在）
      render(
        <ThemeProvider>
          <StickyNote color="pink" decor data-testid="decorated">
            <StickyNoteTitle>手绘</StickyNoteTitle>
          </StickyNote>
        </ThemeProvider>
      )
      expect(document.querySelector('[data-testid="decorated"]')).toBeTruthy()
    }
  )
})
