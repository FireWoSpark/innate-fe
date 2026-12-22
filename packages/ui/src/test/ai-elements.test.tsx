import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "../components/ai-elements/reasoning"
import { Suggestion, Suggestions } from "../components/ai-elements/suggestion"
import { Fieldset, FieldsetLegend } from "../components/ui/fieldset"
import { Meter, MeterLabel, MeterTrack } from "../components/ui/meter"

describe("Reasoning（AI Elements 组合件）", () => {
  it("渲染 Trace 折叠结构与推理内容", () => {
    render(
      <Reasoning defaultOpen>
        <ReasoningTrigger />
        <ReasoningContent>推理内容</ReasoningContent>
      </Reasoning>
    )
    expect(screen.getByText("推理内容")).toBeDefined()
    expect(screen.getByText("Thought")).toBeDefined()
  })
})

describe("Suggestions", () => {
  it("点击建议触发回调", () => {
    const onClick = vi.fn()
    render(
      <Suggestions>
        <Suggestion suggestion="重试" onClick={onClick}>
          重试
        </Suggestion>
      </Suggestions>
    )
    const btn = screen.getByRole("button", { name: "重试" })
    btn.click()
    expect(onClick).toHaveBeenCalledWith("重试")
  })
})

describe("Base UI wraps", () => {
  it("Meter 渲染轨道与标签", () => {
    render(
      <Meter value={40}>
        <MeterLabel>用量</MeterLabel>
        <MeterTrack />
      </Meter>
    )
    expect(screen.getByText("用量")).toBeDefined()
  })

  it("Fieldset 渲染 legend 包装（Base UI Legend 元素为 div）", () => {
    render(
      <Fieldset>
        <FieldsetLegend>筛选条件</FieldsetLegend>
      </Fieldset>
    )
    const legend = screen.getByText("筛选条件")
    expect(legend.getAttribute("data-slot")).toBe("fieldset-legend")
  })
})
