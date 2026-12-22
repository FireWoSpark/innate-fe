"use client"

import * as React from "react"

import { Button } from "../ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "../ui/item"

// 本地复述 ai 包 ToolUIPart 的状态与审批形状，避免引入依赖
type ToolState =
  | "input-streaming"
  | "input-available"
  | "output-available"
  | "output-denied"
  | "output-error"
  | "approval-requested"
  | "approval-responded"

type ToolApproval =
  | { id: string; approved?: boolean; reason?: string }
  | undefined

type ConfirmationContextValue = {
  approval: ToolApproval
  state: ToolState
}

const ConfirmationContext =
  React.createContext<ConfirmationContextValue | null>(null)

function useConfirmation() {
  const context = React.useContext(ConfirmationContext)

  if (!context) {
    throw new Error("Confirmation components must be used within Confirmation")
  }

  return context
}

type ConfirmationProps = React.ComponentProps<typeof Item> & {
  approval?: ToolApproval
  state: ToolState
}

function Confirmation({
  className,
  approval,
  state,
  variant = "outline",
  size = "sm",
  children,
  ...props
}: ConfirmationProps) {
  const contextValue = React.useMemo(
    () => ({ approval, state }),
    [approval, state]
  )

  if (!approval || state === "input-streaming" || state === "input-available") {
    return null
  }

  return (
    <ConfirmationContext.Provider value={contextValue}>
      <Item variant={variant} size={size} className={className} {...props}>
        {children}
      </Item>
    </ConfirmationContext.Provider>
  )
}

type ConfirmationTitleProps = React.ComponentProps<typeof ItemTitle> & {
  description?: React.ReactNode
}

function ConfirmationTitle({
  className,
  description,
  children,
  ...props
}: ConfirmationTitleProps) {
  return (
    <ItemContent>
      <ItemTitle className={className} {...props}>
        {children}
      </ItemTitle>
      {description != null && <ItemDescription>{description}</ItemDescription>}
    </ItemContent>
  )
}

type ConfirmationRequestProps = {
  children?: React.ReactNode
}

function ConfirmationRequest({ children }: ConfirmationRequestProps) {
  const { state } = useConfirmation()

  // 只在等待审批时显示
  if (state !== "approval-requested") {
    return null
  }

  return <>{children}</>
}

type ConfirmationAcceptedProps = {
  children?: React.ReactNode
}

function ConfirmationAccepted({ children }: ConfirmationAcceptedProps) {
  const { approval, state } = useConfirmation()

  // 只在已批准且进入响应态后显示
  if (
    !approval?.approved ||
    (state !== "approval-responded" &&
      state !== "output-denied" &&
      state !== "output-available")
  ) {
    return null
  }

  return <>{children}</>
}

type ConfirmationRejectedProps = {
  children?: React.ReactNode
}

function ConfirmationRejected({ children }: ConfirmationRejectedProps) {
  const { approval, state } = useConfirmation()

  // 只在已拒绝且进入响应态后显示
  if (
    approval?.approved !== false ||
    (state !== "approval-responded" &&
      state !== "output-denied" &&
      state !== "output-available")
  ) {
    return null
  }

  return <>{children}</>
}

type ConfirmationActionsProps = React.ComponentProps<typeof ItemActions>

function ConfirmationActions({
  className,
  ...props
}: ConfirmationActionsProps) {
  const { state } = useConfirmation()

  // 只在等待审批时显示操作区
  if (state !== "approval-requested") {
    return null
  }

  return <ItemActions className={className} {...props} />
}

type ConfirmationActionProps = React.ComponentProps<typeof Button>

function ConfirmationAction({
  size = "sm",
  ...props
}: ConfirmationActionProps) {
  return <Button size={size} type="button" {...props} />
}

export {
  type ConfirmationProps,
  type ConfirmationTitleProps,
  type ConfirmationRequestProps,
  type ConfirmationAcceptedProps,
  type ConfirmationRejectedProps,
  type ConfirmationActionsProps,
  type ConfirmationActionProps,
  Confirmation,
  ConfirmationTitle,
  ConfirmationRequest,
  ConfirmationAccepted,
  ConfirmationRejected,
  ConfirmationActions,
  ConfirmationAction,
}
