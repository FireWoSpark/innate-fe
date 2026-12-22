import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { Composer } from "./composer"

const models = [
  { value: "model-a", label: "模型 A" },
  { value: "model-b", label: "模型 B" },
]

describe("Composer", () => {
  it("提交时把文本交给 onSubmit，受控模式下再清空", () => {
    const onSubmit = vi.fn()
    const onValueChange = vi.fn()
    render(
      <Composer
        value="你好"
        onValueChange={onValueChange}
        onSubmit={onSubmit}
        target="发送给 Mira"
        models={models}
        model="model-a"
        onModelChange={() => {}}
      />
    )
    expect(screen.getByText("发送给 Mira")).toBeDefined()
    fireEvent.click(screen.getByRole("button", { name: "发送" }))
    expect(onSubmit).toHaveBeenCalledWith({ text: "你好", files: [] })
    expect(onValueChange).toHaveBeenLastCalledWith("")
  })

  it("Enter 发送，Shift+Enter 只换行", () => {
    const onSubmit = vi.fn()
    render(<Composer defaultValue="第一轮" onSubmit={onSubmit} />)
    const textarea = screen.getByRole("textbox")
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true })
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.keyDown(textarea, { key: "Enter" })
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it("切换模型会通知调用方", () => {
    const onModelChange = vi.fn()
    render(
      <Composer onSubmit={() => {}} models={models} model="model-a" onModelChange={onModelChange} />
    )
    fireEvent.change(screen.getByRole("combobox", { name: "模型" }), {
      target: { value: "model-b" },
    })
    expect(onModelChange).toHaveBeenCalledWith("model-b")
  })

  it("不传 models 就没有模型下拉", () => {
    render(<Composer onSubmit={() => {}} />)
    expect(screen.queryByRole("combobox", { name: "模型" })).toBeNull()
  })

  it("streaming 时点发送不会提交", () => {
    const onSubmit = vi.fn()
    render(
      <Composer defaultValue="还在生成" onSubmit={onSubmit} status="streaming" />
    )
    fireEvent.click(screen.getByRole("button", { name: "发送" }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("header 渲染在输入框上方", () => {
    render(
      <Composer onSubmit={() => {}} header={<div>网页标注 · 商品页</div>} />
    )
    expect(screen.getByText("网页标注 · 商品页")).toBeDefined()
  })

  it("输入框有可访问名称：默认用 placeholder，也可显式指定", () => {
    const { rerender } = render(
      <Composer onSubmit={() => {}} placeholder="帮我安排一件工作：" />
    )
    expect(
      screen.getByRole("textbox", { name: "帮我安排一件工作：" })
    ).toBeDefined()

    rerender(
      <Composer
        onSubmit={() => {}}
        placeholder="继续这项工作"
        textareaLabel="工作消息"
      />
    )
    expect(screen.getByRole("textbox", { name: "工作消息" })).toBeDefined()
  })
})
