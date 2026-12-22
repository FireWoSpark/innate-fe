import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ToolPanel } from "./tool-panel"

describe("ToolPanel", () => {
  it("是带名称的 complementary 区，标题与说明都在", () => {
    render(
      <ToolPanel title="使用帮助" description="从第一件事开始" onClose={() => {}}>
        <p>面板内容</p>
      </ToolPanel>
    )
    const panel = screen.getByRole("complementary", { name: "使用帮助" })
    expect(panel).toBeDefined()
    expect(screen.getByText("从第一件事开始")).toBeDefined()
    expect(screen.getByText("面板内容")).toBeDefined()
  })

  it("点关闭触发 onClose", () => {
    const onClose = vi.fn()
    render(
      <ToolPanel title="通知" onClose={onClose}>
        <p>内容</p>
      </ToolPanel>
    )
    fireEvent.click(screen.getByRole("button", { name: "关闭面板" }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("不传 onToggleExpanded 就没有展开按钮", () => {
    render(
      <ToolPanel title="通知" onClose={() => {}}>
        <p>内容</p>
      </ToolPanel>
    )
    expect(screen.queryByRole("button", { name: "展开面板" })).toBeNull()
  })

  it("展开状态切换按钮的可访问名称", () => {
    const { rerender } = render(
      <ToolPanel title="通知" onClose={() => {}} onToggleExpanded={() => {}}>
        <p>内容</p>
      </ToolPanel>
    )
    expect(screen.getByRole("button", { name: "展开面板" })).toBeDefined()
    rerender(
      <ToolPanel
        title="通知"
        description="说明"
        onClose={() => {}}
        onToggleExpanded={() => {}}
        expanded
      >
        <p>内容</p>
      </ToolPanel>
    )
    expect(screen.getByRole("button", { name: "收起面板" })).toBeDefined()
  })

  it("scroll=false 时内容区不包 ScrollArea", () => {
    const { container } = render(
      <ToolPanel title="产物" onClose={() => {}} scroll={false}>
        <p>内容</p>
      </ToolPanel>
    )
    expect(container.querySelector('[data-slot="scroll-area"]')).toBeNull()
    expect(screen.getByText("内容")).toBeDefined()
  })
})
