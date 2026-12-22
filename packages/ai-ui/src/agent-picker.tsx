"use client"

import * as React from "react"
import { NativeSelect, NativeSelectOption } from "@innate/ui"

export type AgentPickerOption = {
  id: string
  name: string
  /** 名字后面的补充说明，例如「团队」 */
  hint?: string
}

export type AgentPickerProps = Omit<
  React.ComponentProps<typeof NativeSelect>,
  "value" | "onChange"
> & {
  agents: AgentPickerOption[]
  value: string
  onChange: (agentId: string) => void
  label?: string
}

/** 选执行目标：发给谁、由谁执行。原生下拉，键盘和读屏开箱可用。 */
export function AgentPicker({
  agents,
  value,
  onChange,
  label = "发送目标",
  className,
  ...props
}: AgentPickerProps) {
  return (
    <NativeSelect
      data-slot="agent-picker"
      size="sm"
      aria-label={label}
      className={className}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...props}
    >
      {agents.map((agent) => (
        <NativeSelectOption key={agent.id} value={agent.id}>
          {agent.name}
          {agent.hint ? ` · ${agent.hint}` : ""}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}
