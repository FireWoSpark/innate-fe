"use client"

import * as React from "react"
import { DownloadIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "../ui/message-scroller"

// 结构化消息形状，兼容 ai 包的 UIMessage，避免引入依赖
type MessageLike = {
  role: string
  parts: ReadonlyArray<{ type: string; text?: string }>
}

function getMessageText(message: MessageLike): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
}

function defaultFormatMessage(message: MessageLike): string {
  const roleLabel = message.role.charAt(0).toUpperCase() + message.role.slice(1)
  return `**${roleLabel}:** ${getMessageText(message)}`
}

type ConversationProps = React.ComponentProps<
  typeof MessageScrollerProvider
> & {
  className?: string
}

function Conversation({
  className,
  autoScroll = true,
  children,
  ...props
}: ConversationProps) {
  return (
    <MessageScrollerProvider autoScroll={autoScroll} {...props}>
      <MessageScroller className={className} role="log">
        {children}
      </MessageScroller>
    </MessageScrollerProvider>
  )
}

type ConversationContentProps = React.ComponentProps<
  typeof MessageScrollerContent
>

function ConversationContent({
  className,
  ...props
}: ConversationContentProps) {
  return (
    <MessageScrollerViewport>
      <MessageScrollerContent className={cn("p-4", className)} {...props} />
    </MessageScrollerViewport>
  )
}

type ConversationScrollButtonProps = React.ComponentProps<
  typeof MessageScrollerButton
>

function ConversationScrollButton(props: ConversationScrollButtonProps) {
  return <MessageScrollerButton {...props} />
}

type ConversationEmptyStateProps = React.ComponentProps<"div"> & {
  title?: string
  description?: string
  icon?: React.ReactNode
}

function ConversationEmptyState({
  className,
  title = "No messages yet",
  description = "Start a conversation to see messages here",
  icon,
  children,
  ...props
}: ConversationEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex size-full flex-col items-center justify-center gap-3 p-8 text-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          {icon && <div className="text-muted-foreground">{icon}</div>}
          <div className="space-y-1">
            <h3 className="font-medium text-sm">{title}</h3>
            {description && (
              <p className="text-muted-foreground text-sm">{description}</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function messagesToMarkdown<T extends MessageLike>(
  messages: T[],
  formatMessage: (message: T, index: number) => string = defaultFormatMessage
): string {
  return messages
    .map((message, index) => formatMessage(message, index))
    .join("\n\n")
}

type ConversationDownloadProps<T extends MessageLike = MessageLike> = Omit<
  React.ComponentProps<typeof Button>,
  "onClick"
> & {
  messages: T[]
  filename?: string
  formatMessage?: (message: T, index: number) => string
}

function ConversationDownload<T extends MessageLike>({
  messages,
  filename = "conversation.md",
  formatMessage = defaultFormatMessage,
  className,
  children,
  ...props
}: ConversationDownloadProps<T>) {
  const handleDownload = React.useCallback(() => {
    const markdown = messagesToMarkdown(messages, formatMessage)
    const blob = new Blob([markdown], { type: "text/markdown" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }, [messages, filename, formatMessage])

  return (
    <Button
      className={cn(
        "absolute top-4 right-4 rounded-full dark:bg-background dark:hover:bg-muted",
        className
      )}
      onClick={handleDownload}
      size="icon"
      type="button"
      variant="outline"
      {...props}
    >
      {children ?? <DownloadIcon className="size-4" data-icon />}
    </Button>
  )
}

export {
  type ConversationProps,
  type ConversationContentProps,
  type ConversationScrollButtonProps,
  type ConversationEmptyStateProps,
  type ConversationDownloadProps,
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  ConversationEmptyState,
  ConversationDownload,
  messagesToMarkdown,
}
