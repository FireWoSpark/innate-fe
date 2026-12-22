"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"

type ModelSelectorContextValue = {
  value?: string
  onValueChange?: (value: string) => void
}

const ModelSelectorContext = React.createContext<ModelSelectorContextValue>({})

type ModelSelectorProps = React.ComponentProps<typeof DropdownMenu> & {
  value?: string
  onValueChange?: (value: string) => void
}

function ModelSelector({ value, onValueChange, ...props }: ModelSelectorProps) {
  return (
    <ModelSelectorContext.Provider value={{ value, onValueChange }}>
      <DropdownMenu data-slot="model-selector" {...props} />
    </ModelSelectorContext.Provider>
  )
}

function ModelSelectorTrigger({
  ...props
}: React.ComponentProps<typeof DropdownMenuTrigger>) {
  return <DropdownMenuTrigger data-slot="model-selector-trigger" {...props} />
}

function ModelSelectorContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="model-selector-content"
      className={cn("w-48", className)}
      {...props}
    />
  )
}

// 选中的模型优先取 ModelSelector 的 value / onValueChange
function ModelSelectorList({
  value,
  onValueChange,
  ...props
}: React.ComponentProps<typeof DropdownMenuRadioGroup>) {
  const context = React.useContext(ModelSelectorContext)

  return (
    <DropdownMenuRadioGroup
      data-slot="model-selector-list"
      value={value ?? context.value}
      onValueChange={onValueChange ?? context.onValueChange}
      {...props}
    />
  )
}

function ModelSelectorGroup({
  heading,
  children,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuGroup> & {
  heading?: React.ReactNode
}) {
  return (
    <DropdownMenuGroup
      data-slot="model-selector-group"
      className={cn("gap-1", className)}
      {...props}
    >
      {heading != null && <DropdownMenuLabel>{heading}</DropdownMenuLabel>}
      {children}
    </DropdownMenuGroup>
  )
}

function ModelSelectorItem({
  closeOnClick = true,
  ...props
}: React.ComponentProps<typeof DropdownMenuRadioItem> & {
  closeOnClick?: boolean
}) {
  return (
    <DropdownMenuRadioItem
      data-slot="model-selector-item"
      closeOnClick={closeOnClick}
      {...props}
    />
  )
}

function ModelSelectorSeparator({
  ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
  return (
    <DropdownMenuSeparator data-slot="model-selector-separator" {...props} />
  )
}

function ModelSelectorShortcut({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuShortcut>) {
  return (
    <DropdownMenuShortcut
      data-slot="model-selector-shortcut"
      className={cn(className)}
      {...props}
    />
  )
}

function ModelSelectorLogo({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="model-selector-logo"
      aria-hidden="true"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-sm [&_img]:size-full [&_img]:object-cover [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function ModelSelectorLogoGroup({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="model-selector-logo-group"
      className={cn("flex min-w-0 items-center gap-2", className)}
      {...props}
    />
  )
}

function ModelSelectorName({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="model-selector-name"
      className={cn("truncate", className)}
      {...props}
    />
  )
}

export {
  ModelSelector,
  ModelSelectorTrigger,
  ModelSelectorContent,
  ModelSelectorList,
  ModelSelectorGroup,
  ModelSelectorItem,
  ModelSelectorSeparator,
  ModelSelectorShortcut,
  ModelSelectorLogo,
  ModelSelectorLogoGroup,
  ModelSelectorName,
}
