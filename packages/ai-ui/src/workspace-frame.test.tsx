import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { WorkspaceFrame } from "./workspace-frame"

describe("WorkspaceFrame", () => {
  it("左栏、内容区、面板、右栏四件齐", () => {
    const { container } = render(
      <WorkspaceFrame
        left={<span>左栏</span>}
        panel={<div>工具面板</div>}
        right={<span>右栏</span>}
      >
        <p>视图内容</p>
      </WorkspaceFrame>
    )
    expect(screen.getByText("左栏")).toBeDefined()
    expect(screen.getByText("右栏")).toBeDefined()
    const content = container.querySelector('main[data-slot="workspace-content"]')
    expect(content?.textContent).toContain("视图内容")
    const slot = container.querySelector('[data-slot="workspace-panel-slot"]')
    expect(slot?.textContent).toBe("工具面板")
  })

  it("没传面板就不渲染面板槽", () => {
    const { container } = render(
      <WorkspaceFrame left={<span>左栏</span>}>
        <p>视图内容</p>
      </WorkspaceFrame>
    )
    expect(
      container.querySelector('[data-slot="workspace-panel-slot"]')
    ).toBeNull()
  })

  it("内容区可以带语义属性", () => {
    const { container } = render(
      <WorkspaceFrame aria-label="工作台">
        <p>视图内容</p>
      </WorkspaceFrame>
    )
    expect(
      container
        .querySelector('main[data-slot="workspace-content"]')
        ?.getAttribute("aria-label")
    ).toBe("工作台")
  })
})
