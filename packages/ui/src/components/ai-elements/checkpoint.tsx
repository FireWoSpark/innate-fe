"use client"

import * as React from "react"
import type { LucideProps } from "lucide-react"
import { BookmarkIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Marker, MarkerContent, MarkerIcon } from "../ui/marker"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type CheckpointProps = React.HTMLAttributes<HTMLDivElement>

function Checkpoint({ className, children, ...props }: CheckpointProps) {
  return (
    <Marker variant="separator" className={className} {...props}>
      <MarkerContent className="inline-flex items-center gap-2">
        {children}
      </MarkerContent>
    </Marker>
  )
}

type CheckpointIconProps = LucideProps

function CheckpointIcon({
  className,
  children,
  ...props
}: CheckpointIconProps) {
  return (
    <MarkerIcon>
      {children ?? (
        <BookmarkIcon
          className={cn("size-4 shrink-0", className)}
          data-icon
          {...props}
        />
      )}
    </MarkerIcon>
  )
}

type CheckpointTriggerProps = React.ComponentProps<typeof Button> & {
  tooltip?: string
}

function CheckpointTrigger({
  children,
  variant = "outline",
  size = "xs",
  tooltip,
  ...props
}: CheckpointTriggerProps) {
  if (!tooltip) {
    return (
      <Button size={size} type="button" variant={variant} {...props}>
        {children}
      </Button>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button size={size} type="button" variant={variant} {...props} />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent align="start" side="bottom">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

export {
  type CheckpointProps,
  type CheckpointIconProps,
  type CheckpointTriggerProps,
  Checkpoint,
  CheckpointIcon,
  CheckpointTrigger,
}
