import { fireEvent, render, renderHook, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { AgentPicker } from "./agent-picker"
import { ModuleHeader, ModulePage } from "./module-page"
import { PromptLauncher, PromptLink } from "./prompt-launcher"
import { StatusBadge, statusToneClass } from "./status-badge"
import { useEscape } from "./use-escape"
import { WorkBrief } from "./work-brief"

describe("ModulePage / ModuleHeader", () => {
  it("页头带标题、说明和操作，内容在可滚动区里", () => {
    render(
      <ModulePage
        title="事项"
        description="从目标进入真实执行状态"
        icon={<span>▣</span>}
        action={<button>新建事项</button>}
      >
        <p>工作清单</p>
      </ModulePage>
    )
    expect(
      screen.getByRole("heading", { name: "事项", level: 2 })
    ).toBeDefined()
    expect(screen.getByText("从目标进入真实执行状态")).toBeDefined()
    expect(screen.getByRole("button", { name: "新建事项" })).toBeDefined()
    expect(screen.getByText("工作清单")).toBeDefined()
  })

  it("页头可以单独使用", () => {
    render(<ModuleHeader title="成员" action={<span>尾部</span>} />)
    expect(screen.getByRole("heading", { name: "成员" })).toBeDefined()
    expect(screen.getByText("尾部")).toBeDefined()
  })
})

describe("StatusBadge", () => {
  it("每种色调都落在语义 token 上", () => {
    const tones = [
      "neutral",
      "accent",
      "success",
      "warning",
      "danger",
      "info",
    ] as const
    for (const tone of tones) {
      const { unmount } = render(<StatusBadge tone={tone}>状态</StatusBadge>)
      const badge = screen.getByText("状态")
      expect(badge.className).toContain(
        statusToneClass(tone).split(" ")[0]
      )
      expect(badge.className).not.toMatch(/oklch|#[0-9a-f]{3,8}/i)
      unmount()
    }
  })
})

describe("AgentPicker", () => {
  it("列出目标，切换时回传 id", () => {
    const onChange = vi.fn()
    render(
      <AgentPicker
        label="事项执行目标"
        agents={[
          { id: "mira", name: "Mira Bot", hint: "协调者" },
          { id: "research", name: "选品调研", hint: "助手" },
        ]}
        value="mira"
        onChange={onChange}
      />
    )
    const select = screen.getByRole("combobox", { name: "事项执行目标" })
    expect(select.querySelectorAll("option")).toHaveLength(2)
    fireEvent.change(select, { target: { value: "research" } })
    expect(onChange).toHaveBeenCalledWith("research")
  })
})

describe("WorkBrief", () => {
  it("点建议把文字交回去", () => {
    const onSelect = vi.fn()
    render(
      <WorkBrief
        badge={<span>待你选择</span>}
        question="这项工作要在哪个平台使用？"
        suggestions={["亚马逊", "独立站"]}
        onSelectSuggestion={onSelect}
      />
    )
    expect(screen.getByText("待你选择")).toBeDefined()
    fireEvent.click(screen.getByRole("button", { name: "独立站" }))
    expect(onSelect).toHaveBeenCalledWith("独立站")
  })
})

describe("PromptLauncher", () => {
  it("点提示卡把 prompt 交给输入框", () => {
    const onSelectPrompt = vi.fn()
    render(
      <PromptLauncher
        title="你说一件事，我来安排"
        description="我把活分给合适的助手。"
        caption="试试这样交给我"
        prompts={[
          { id: "a", title: "修一个报错", description: "描述", prompt: "帮我修" },
        ]}
        onSelectPrompt={onSelectPrompt}
      >
        <PromptLink>事项</PromptLink>
      </PromptLauncher>
    )
    expect(
      screen.getByRole("heading", { name: "你说一件事，我来安排" })
    ).toBeDefined()
    fireEvent.click(screen.getByRole("button", { name: /修一个报错/ }))
    expect(onSelectPrompt).toHaveBeenCalledWith("帮我修")
    expect(screen.getByRole("button", { name: "事项" })).toBeDefined()
  })
})

describe("useEscape", () => {
  it("按 Esc 触发回调并把焦点还给触发按钮", () => {
    const onEscape = vi.fn()
    const trigger = document.createElement("button")
    document.body.append(trigger)
    const ref = { current: trigger }
    renderHook(() => useEscape(true, onEscape, ref))
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onEscape).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(trigger)
  })

  it("未激活、或 Esc 已被处理过时不接", () => {
    const onEscape = vi.fn()
    const { rerender } = renderHook(({ active }) => useEscape(active, onEscape), {
      initialProps: { active: false },
    })
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onEscape).not.toHaveBeenCalled()
    rerender({ active: true })
    const handled = new KeyboardEvent("keydown", {
      key: "Escape",
      cancelable: true,
      bubbles: true,
    })
    handled.preventDefault()
    document.dispatchEvent(handled)
    expect(onEscape).not.toHaveBeenCalled()
  })
})
