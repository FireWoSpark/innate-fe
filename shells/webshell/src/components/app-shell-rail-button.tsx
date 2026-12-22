import { Link } from "@tanstack/react-router"
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@innate/ui"
import type { RailEntry } from "@/components/shell-nav"

export function RailButton({
  entry,
  isActive,
}: {
  entry: RailEntry
  isActive: boolean
}) {
  const Icon = entry.icon
  return (
    <Tooltip>
      <TooltipTrigger render={<div className="w-14" />}>
        <Link
          to={entry.href}
          data-active={isActive}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex h-auto w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[10px] font-medium text-muted-foreground transition-colors",
            "hover:bg-accent hover:text-foreground",
            "data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
          )}
        >
          <Icon className="size-5 shrink-0" />
          {entry.label ? (
            <span className="w-full truncate px-0.5 text-center leading-tight">
              {entry.label}
            </span>
          ) : null}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right">{entry.label}</TooltipContent>
    </Tooltip>
  )
}
