import type { ReactElement, ReactNode } from "react"
import { useState } from "react"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"
import {
  cn,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@innate/ui"
import {
  isNavItemActive,
  type NavSecondaryItem,
} from "./nav-secondary"

export type NavSectionEntry =
  | {
      type: "item"
      item: NavSecondaryItem
    }
  | {
      type: "group"
      title: string
      items: NavSecondaryItem[]
    }

export interface NavSection {
  title: string
  entries: NavSectionEntry[]
}

const navSectionStackClassName = "flex flex-col gap-[var(--spacing-block)]"
const navSectionSpacingClassName = "flex flex-col gap-5"
const primarySectionLabelClassName =
  "text-[12px] font-semibold tracking-[0.02em] text-sidebar-foreground/88"
const secondaryGroupLabelClassName =
  "text-[11px] font-medium text-sidebar-foreground/58"

interface NavSpecificScenesProps {
  sections: Array<NavSection>
  pathname: string
  renderLink: (item: NavSecondaryItem) => ReactElement
  /** 分区标题可折叠（nextjs 交互；默认与 tanstack 一致不折叠） */
  collapsibleSections?: boolean
}

function NavItemRow({
  item,
  pathname,
  renderLink,
}: {
  item: NavSecondaryItem
  pathname: string
  renderLink: (item: NavSecondaryItem) => ReactElement
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        className="h-9 rounded-lg px-2.5 text-[13px] font-medium text-sidebar-foreground/82 hover:bg-sidebar-accent/55 data-active:bg-sidebar-accent/78 data-active:text-sidebar-foreground"
        isActive={isNavItemActive(pathname, item)}
        render={renderLink(item)}
      >
        <item.icon data-icon />
        <span title={item.title}>{item.title}</span>
      </SidebarMenuButton>
      {item.badge ? <SidebarMenuBadge>{item.badge}</SidebarMenuBadge> : null}
    </SidebarMenuItem>
  )
}

function PrimarySectionHeader({
  title,
  expanded,
  onToggle,
}: {
  title: string
  expanded?: boolean
  onToggle?: () => void
}) {
  if (!onToggle) {
    return (
      <div className="px-1 pt-1">
        <div className={primarySectionLabelClassName}>{title}</div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center justify-between px-1 pt-1 text-left"
    >
      <div className={primarySectionLabelClassName}>{title}</div>
      {expanded ? (
        <ChevronDownIcon
          data-icon
          className="size-3.5 text-sidebar-foreground/50"
        />
      ) : (
        <ChevronRightIcon
          data-icon
          className="size-3.5 text-sidebar-foreground/50"
        />
      )}
    </button>
  )
}

function SecondaryGroupHeader({ title }: { title: string }) {
  return (
    <div className="px-1 pt-0.5">
      <div className={secondaryGroupLabelClassName}>{title}</div>
    </div>
  )
}

function renderNavEntryBlocks(
  entries: Array<NavSectionEntry>,
  pathname: string,
  renderLink: (item: NavSecondaryItem) => ReactElement
) {
  const blocks: Array<ReactNode> = []
  let pendingItems: Array<NavSecondaryItem> = []

  const flushPendingItems = () => {
    if (pendingItems.length === 0) {
      return
    }

    blocks.push(
      <div key={`items-${blocks.length}`} className={navSectionStackClassName}>
        <SidebarMenu>
          {pendingItems.map((item) => (
            <NavItemRow
              key={item.to}
              item={item}
              pathname={pathname}
              renderLink={renderLink}
            />
          ))}
        </SidebarMenu>
      </div>
    )
    pendingItems = []
  }

  entries.forEach((entry) => {
    if (entry.type === "item") {
      pendingItems.push(entry.item)
      return
    }

    flushPendingItems()

    blocks.push(
      <div key={`group-${entry.title}`} className="flex flex-col gap-1.5">
        <SecondaryGroupHeader title={entry.title} />
        <div className="ml-0.5 pl-0.5">
          <SidebarMenu>
            {entry.items.map((item) => (
              <NavItemRow
                key={item.to}
                item={item}
                pathname={pathname}
                renderLink={renderLink}
              />
            ))}
          </SidebarMenu>
        </div>
      </div>
    )
  })

  flushPendingItems()

  return blocks
}

/**
 * 分区场景导航：侧栏主列表（场景地图 / 基准 Demo / 各 section）。
 * 意图：按 section 组织的场景入口；pathname 与 Link 由 app 注入。
 */
export function NavSpecificScenes({
  sections,
  pathname,
  renderLink,
  collapsibleSections = false,
}: NavSpecificScenesProps) {
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >(() => {
    const initial: Record<string, boolean> = {}
    sections.forEach((section) => {
      initial[section.title] = true
    })
    return initial
  })

  const toggleSection = (title: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }))
  }

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupContent className={cn(navSectionSpacingClassName, "pb-4")}>
        {sections.map((section) => {
          const expanded = expandedSections[section.title] ?? true
          return (
            <div key={section.title} className="flex flex-col gap-2.5">
              <PrimarySectionHeader
                title={section.title}
                expanded={collapsibleSections ? expanded : undefined}
                onToggle={
                  collapsibleSections
                    ? () => toggleSection(section.title)
                    : undefined
                }
              />
              {collapsibleSections && !expanded ? null : (
                <div className="flex flex-col gap-3 px-1">
                  {renderNavEntryBlocks(
                    section.entries,
                    pathname,
                    renderLink
                  )}
                </div>
              )}
            </div>
          )
        })}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
