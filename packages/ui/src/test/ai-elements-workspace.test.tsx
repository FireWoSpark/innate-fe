import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import {
  Artifact,
  ArtifactContent,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "../components/ai-elements/artifact"
import {
  Persona,
  personaToneClass,
  personaToneFor,
} from "../components/ai-elements/persona"
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
} from "../components/ai-elements/prompt-input"

describe("PromptInput 受控文本", () => {
  it("value / onValueChange 下由调用方持有输入状态", () => {
    const onValueChange = vi.fn()
    render(
      <PromptInput value="你好" onValueChange={onValueChange}>
        <PromptInputTextarea />
        <PromptInputSubmit aria-label="发送" />
      </PromptInput>
    )
    const textarea = screen.getByRole("textbox")
    expect((textarea as HTMLTextAreaElement).value).toBe("你好")

    fireEvent.change(textarea, { target: { value: "继续" } })
    expect(onValueChange).toHaveBeenLastCalledWith("继续")
  })

  it("受控模式下提交后用空串通知调用方清空", () => {
    const onSubmit = vi.fn()
    const onValueChange = vi.fn()
    render(
      <PromptInput
        value="第一轮"
        onValueChange={onValueChange}
        onSubmit={onSubmit}
      >
        <PromptInputTextarea />
        <PromptInputSubmit aria-label="发送" />
      </PromptInput>
    )
    fireEvent.click(screen.getByRole("button", { name: "发送" }))
    expect(onSubmit).toHaveBeenCalledWith({
      text: "第一轮",
      files: [],
    })
    expect(onValueChange).toHaveBeenLastCalledWith("")
  })

  it("不传 value 时保持原来的非受控行为", () => {
    const onSubmit = vi.fn()
    render(
      <PromptInput defaultValue="默认内容" onSubmit={onSubmit}>
        <PromptInputTextarea />
        <PromptInputSubmit aria-label="发送" />
      </PromptInput>
    )
    fireEvent.click(screen.getByRole("button", { name: "发送" }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(
      (screen.getByRole("textbox") as HTMLTextAreaElement).value
    ).toBe("")
  })
})

describe("Persona（Agent 身份）", () => {
  it("默认取名字首字，并带上色调的配色类", () => {
    render(<Persona name="选品调研" tone="blue" />)
    const fallback = document.querySelector('[data-slot="persona-fallback"]')
    expect(fallback?.textContent).toBe("选")
    expect(fallback?.className).toContain("bg-agent-blue")
    expect(fallback?.className).toContain("text-agent-blue-foreground")
  })

  it("自定义图形优先于首字；brand 色调用主色", () => {
    render(<Persona name="Mira" icon={<span>◆</span>} />)
    expect(screen.getByText("◆")).toBeDefined()
    expect(personaToneClass("brand")).toContain("bg-primary")
  })

  it("由 id 取色调是稳定的，且不会落到 brand", () => {
    expect(personaToneFor("research")).toBe(personaToneFor("research"))
    for (const id of ["mira", "research", "product", "commerce", "team"]) {
      expect(personaToneFor(id)).not.toBe("brand")
    }
  })
})

describe("Artifact（产物卡）", () => {
  it("渲染产物卡的头、标题与内容", () => {
    render(
      <Artifact>
        <ArtifactHeader>
          <ArtifactIcon>📄</ArtifactIcon>
          <ArtifactTitle>选品调研报告</ArtifactTitle>
        </ArtifactHeader>
        <ArtifactContent>结论正文</ArtifactContent>
      </Artifact>
    )
    expect(screen.getByText("选品调研报告")).toBeDefined()
    expect(screen.getByText("结论正文")).toBeDefined()
    expect(document.querySelector('[data-slot="artifact"]')).not.toBeNull()
  })
})
