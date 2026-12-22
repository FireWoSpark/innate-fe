import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { Dock } from "./dock"

const items = [
  {
    id: "messages",
    label: "消息",
    icon: <span>▮</span>,
    active: true,
    onSelect: vi.fn(),
  },
  {
    id: "files",
    label: "文件",
    icon: <span>▯</span>,
    badge: true,
    onSelect: vi.fn(),
  },
]

describe("Dock", () => {
  it("默认渲染成导航，激活项带 aria-current", () => {
    const { container } = render(<Dock label="工作区导航" items={items} />)
    const nav = container.querySelector('nav[data-slot="dock"]')
    expect(nav?.getAttribute("aria-label")).toBe("工作区导航")
    expect(
      screen.getByRole("button", { name: "消息" }).getAttribute("aria-current")
    ).toBe("page")
    expect(
      screen.getByRole("button", { name: "文件" }).getAttribute("aria-current")
    ).toBeNull()
  })

  it("as=aside 时是工具栏，激活项带 aria-pressed", () => {
    render(<Dock as="aside" label="工具" items={items} />)
    expect(
      screen.getByRole("button", { name: "消息" }).getAttribute("aria-pressed")
    ).toBe("true")
    expect(
      screen.getByRole("button", { name: "文件" }).getAttribute("aria-pressed")
    ).toBe("false")
  })

  it("ref 指到根元素：调用方能在栏里找按钮", () => {
    const ref = { current: null as HTMLElement | null }
    render(
      <Dock
        as="aside"
        ref={ref}
        label="工具"
        items={[{ ...items[0], active: true }, items[1]]}
      />
    )
    expect(ref.current?.dataset.slot).toBe("dock")
    expect(
      ref.current?.querySelector('[aria-pressed="true"]')?.textContent
    ).toBe("▮")
  })

  it("点击条目触发 onSelect", () => {
    render(<Dock label="工作区导航" items={items} />)
    fireEvent.click(screen.getByRole("button", { name: "文件" }))
    expect(items[1].onSelect).toHaveBeenCalledTimes(1)
    expect(items[0].onSelect).not.toHaveBeenCalled()
  })

  it("badge=true 渲染小红点，字符串渲染成角标", () => {
    const { container } = render(
      <Dock
        label="工作区导航"
        items={[
          { ...items[0], active: false },
          { ...items[1], badge: "新人" },
        ]}
      />
    )
    const badges = container.querySelectorAll('[data-slot="dock-badge"]')
    expect(badges).toHaveLength(1)
    expect(badges[0].textContent).toBe("新人")
  })

  it("groupBefore 在指定项之前画一条分隔线", () => {
    render(<Dock label="工作区导航" items={items} groupBefore={["files"]} />)
    expect(screen.getByRole("separator")).toBeDefined()
  })

  it("有 leading 与 trailing 插槽", () => {
    render(
      <Dock
        label="工作区导航"
        items={[]}
        leading={<span>logo</span>}
        trailing={<span>13</span>}
      />
    )
    expect(screen.getByText("logo")).toBeDefined()
    expect(screen.getByText("13")).toBeDefined()
  })
})
