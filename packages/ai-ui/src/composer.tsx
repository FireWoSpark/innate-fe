"use client"

import * as React from "react"
import {
  InputGroupAddon,
  NativeSelect,
  NativeSelectOption,
  PromptInput,
  PromptInputActionMenuTrigger,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  cn,
} from "@innate/ui"

export type ComposerStatus = "ready" | "submitted" | "streaming" | "error"

export type ComposerModel = {
  value: string
  label: string
}

export type ComposerProps = Omit<
  React.ComponentProps<typeof PromptInput>,
  "onSubmit"
> & {
  onSubmit: (payload: { text: string; files: File[] }) => void | Promise<void>
  status?: ComposerStatus
  placeholder?: string
  /** 右下角「发送给 …」的文字 */
  target?: React.ReactNode
  /** 模型选择；不传就不显示 */
  models?: ComposerModel[]
  model?: string
  onModelChange?: (model: string) => void
  modelLabel?: string
  /** 输入框上方的附加块，例如网页标注卡 */
  header?: React.ReactNode
  /** 左下角的操作按钮 */
  actions?: React.ReactNode
  sendLabel?: string
  /** textarea 的 id，便于外部聚焦 */
  textareaId?: string
  /** textarea 的可访问名称；不传用 placeholder */
  textareaLabel?: string
}

/**
 * 输入框：包在 AI Elements 的 PromptInput 外面，补上发送对象、模型选择和附加块。
 * Enter 发送、Shift+Enter 换行、附件都来自 PromptInput。
 */
export function Composer({
  onSubmit,
  status = "ready",
  placeholder,
  target,
  models,
  model,
  onModelChange,
  modelLabel = "模型",
  header,
  actions,
  sendLabel = "发送",
  textareaId,
  textareaLabel,
  className,
  ...props
}: ComposerProps) {
  const modelId = React.useId()
  return (
    <PromptInput
      data-slot="composer"
      onSubmit={(payload) => {
        void onSubmit(payload)
      }}
      className={cn(
        "rounded-2xl border bg-card shadow-composer transition-colors focus-within:border-ring",
        className
      )}
      {...props}
    >
      <PromptInputHeader>{header}</PromptInputHeader>
      <PromptInputTextarea
        id={textareaId}
        placeholder={placeholder}
        aria-label={textareaLabel ?? placeholder}
        className="min-h-14 max-h-36 px-4 pt-3 text-[13px]"
      />
      <InputGroupAddon align="block-end">
        {actions}
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {target ? (
            <span className="hidden truncate text-[10px] text-muted-foreground lg:inline">
              {target}
            </span>
          ) : null}
          {models && models.length > 0 ? (
            <>
              <label htmlFor={modelId} className="sr-only">
                {modelLabel}
              </label>
              <NativeSelect
                id={modelId}
                size="sm"
                aria-label={modelLabel}
                className="max-w-48 min-w-0"
                value={model}
                onChange={(event) => onModelChange?.(event.target.value)}
              >
                {models.map((item) => (
                  <NativeSelectOption key={item.value} value={item.value}>
                    {item.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </>
          ) : null}
          <PromptInputSubmit aria-label={sendLabel} status={status} />
        </div>
      </InputGroupAddon>
    </PromptInput>
  )
}

export type ComposerActionProps = Omit<
  React.ComponentProps<typeof PromptInputActionMenuTrigger>,
  "type"
>

/** 输入框左下角的操作按钮。不传 onClick 时默认打开文件选择。 */
export function ComposerAction({ className, ...props }: ComposerActionProps) {
  return (
    <PromptInputActionMenuTrigger
      data-slot="composer-action"
      type="button"
      className={className}
      {...props}
    />
  )
}
