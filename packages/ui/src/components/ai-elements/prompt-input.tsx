"use client"

import * as React from "react"
import {
  ArrowUpIcon,
  FileTextIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"

import { cn } from "../../lib/utils"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "../ui/attachment"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "../ui/input-group"
import { Spinner } from "../ui/spinner"

type PromptInputAttachment = {
  id: string
  name: string
  file: File
}

type PromptInputContextValue = {
  text: string
  setText: (text: string) => void
  attachments: PromptInputAttachment[]
  addFiles: (files: FileList | File[]) => void
  removeAttachment: (id: string) => void
  openFilePicker: () => void
  submit: () => void
  canSubmit: boolean
}

const PromptInputContext = React.createContext<PromptInputContextValue | null>(
  null
)

function usePromptInput() {
  const context = React.useContext(PromptInputContext)
  if (!context) {
    throw new Error("PromptInput parts must be used within PromptInput")
  }
  return context
}

type PromptInputProps = Omit<React.ComponentProps<"form">, "onSubmit"> & {
  onSubmit?: (payload: { text: string; files: File[] }) => void
  defaultValue?: string
  /** 受控文本：传了就由调用方持有输入状态，提交后经 onValueChange("") 清空 */
  value?: string
  onValueChange?: (text: string) => void
}

function PromptInput({
  className,
  onSubmit,
  defaultValue = "",
  value,
  onValueChange,
  children,
  ...props
}: PromptInputProps) {
  const [internalText, setInternalText] = React.useState(defaultValue)
  const text = value ?? internalText
  const setText = (next: string) => {
    if (value === undefined) {
      setInternalText(next)
    }
    onValueChange?.(next)
  }
  const [attachments, setAttachments] = React.useState<PromptInputAttachment[]>(
    []
  )
  const inputRef = React.useRef<HTMLInputElement>(null)
  const canSubmit = text.trim().length > 0 || attachments.length > 0

  const addFiles = (files: FileList | File[]) => {
    setAttachments((current) => [
      ...current,
      ...Array.from(files, (file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        file,
      })),
    ])
  }

  const removeAttachment = (id: string) => {
    setAttachments((current) => current.filter((item) => item.id !== id))
  }

  const openFilePicker = () => inputRef.current?.click()

  const submit = () => {
    if (!canSubmit) {
      return
    }
    onSubmit?.({ text, files: attachments.map((item) => item.file) })
    setText("")
    setAttachments([])
  }

  return (
    <PromptInputContext.Provider
      value={{
        text,
        setText,
        attachments,
        addFiles,
        removeAttachment,
        openFilePicker,
        submit,
        canSubmit,
      }}
    >
      <form
        data-slot="prompt-input"
        className={cn(className)}
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        {...props}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const selected = event.target.files
            if (selected && selected.length > 0) {
              addFiles(selected)
            }
            event.target.value = ""
          }}
        />
        <InputGroup>{children}</InputGroup>
      </form>
    </PromptInputContext.Provider>
  )
}

type PromptInputTextareaProps = Omit<
  React.ComponentProps<typeof InputGroupTextarea>,
  "value"
>

// Enter 发送，Shift+Enter 换行
function PromptInputTextarea({
  className,
  onChange,
  onKeyDown,
  ...props
}: PromptInputTextareaProps) {
  const { text, setText, submit } = usePromptInput()

  return (
    <InputGroupTextarea
      data-slot="prompt-input-textarea"
      className={cn("p-3", className)}
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        onChange?.(event)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault()
          submit()
        }
        onKeyDown?.(event)
      }}
      {...props}
    />
  )
}

// 附件 chips 行：没有附件且没有自定义内容时不渲染
function PromptInputHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof InputGroupAddon>) {
  const { attachments, removeAttachment } = usePromptInput()

  if (attachments.length === 0 && !children) {
    return null
  }

  return (
    <InputGroupAddon
      align="block-start"
      data-slot="prompt-input-header"
      className={cn("flex-wrap", className)}
      {...props}
    >
      {attachments.map((item) => (
        <Attachment key={item.id} size="sm">
          <AttachmentMedia>
            <FileTextIcon data-icon />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{item.name}</AttachmentTitle>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction
              aria-label={`Remove ${item.name}`}
              onClick={() => removeAttachment(item.id)}
            >
              <XIcon data-icon />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      ))}
      {children}
    </InputGroupAddon>
  )
}

function PromptInputActionMenuTrigger({
  className,
  onClick,
  children,
  ...props
}: React.ComponentProps<typeof InputGroupButton>) {
  const { openFilePicker } = usePromptInput()

  return (
    <InputGroupButton
      data-slot="prompt-input-action-menu-trigger"
      size="icon-sm"
      variant="outline"
      aria-label="Attach files"
      {...props}
      className={cn("rounded-full", className)}
      onClick={(event) => {
        if (onClick) {
          onClick(event)
        } else {
          openFilePicker()
        }
      }}
    >
      {children ?? <PlusIcon data-icon />}
    </InputGroupButton>
  )
}

function PromptInputSubmit({
  className,
  status = "ready",
  children,
  type,
  disabled,
  ...props
}: React.ComponentProps<typeof InputGroupButton> & {
  status?: "ready" | "submitted" | "streaming" | "error"
}) {
  const { canSubmit } = usePromptInput()

  return (
    <InputGroupButton
      data-slot="prompt-input-submit"
      type={type ?? "submit"}
      size="icon-sm"
      variant="default"
      aria-label="Send"
      disabled={
        disabled ??
        (status === "ready" || status === "error" ? !canSubmit : undefined)
      }
      {...props}
      className={cn("rounded-full", className)}
      onClick={(event) => {
        if (status === "streaming" || status === "submitted") {
          event.preventDefault()
        }
        props.onClick?.(event)
      }}
    >
      {children ??
        (status === "submitted" ? (
          <Spinner data-icon />
        ) : status === "streaming" ? (
          <SquareIcon data-icon />
        ) : (
          <ArrowUpIcon data-icon />
        ))}
    </InputGroupButton>
  )
}

export {
  PromptInput,
  PromptInputTextarea,
  PromptInputHeader,
  PromptInputActionMenuTrigger,
  PromptInputSubmit,
  usePromptInput,
}
export type { PromptInputAttachment }
