"use client"

import * as React from "react"
import {
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
} from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible"

type FileTreeContextValue = {
  expandedPaths: Set<string>
  togglePath: (path: string) => void
  selectedPath?: string
  onSelect?: (path: string) => void
}

// oxlint-disable-next-line eslint(no-empty-function)
const noop = () => {}

const FileTreeContext = React.createContext<FileTreeContextValue>({
  // oxlint-disable-next-line eslint-plugin-unicorn(no-new-builtin)
  expandedPaths: new Set(),
  togglePath: noop,
})

type FileTreeProps = Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  expanded?: Set<string>
  defaultExpanded?: Set<string>
  selectedPath?: string
  onSelect?: (path: string) => void
  onExpandedChange?: (expanded: Set<string>) => void
}

function FileTree({
  expanded: controlledExpanded,
  defaultExpanded = new Set<string>(),
  selectedPath,
  onSelect,
  onExpandedChange,
  className,
  children,
  ...props
}: FileTreeProps) {
  const [internalExpanded, setInternalExpanded] =
    React.useState(defaultExpanded)
  const expandedPaths = controlledExpanded ?? internalExpanded

  const togglePath = React.useCallback(
    (path: string) => {
      const newExpanded = new Set(expandedPaths)
      if (newExpanded.has(path)) {
        newExpanded.delete(path)
      } else {
        newExpanded.add(path)
      }
      setInternalExpanded(newExpanded)
      onExpandedChange?.(newExpanded)
    },
    [expandedPaths, onExpandedChange]
  )

  const contextValue = React.useMemo(
    () => ({ expandedPaths, onSelect, selectedPath, togglePath }),
    [expandedPaths, onSelect, selectedPath, togglePath]
  )

  return (
    <FileTreeContext.Provider value={contextValue}>
      <div
        className={cn(
          "rounded-lg border bg-background font-mono text-sm",
          className
        )}
        role="tree"
        {...props}
      >
        <div className="p-2">{children}</div>
      </div>
    </FileTreeContext.Provider>
  )
}

type FileTreeIconProps = React.HTMLAttributes<HTMLSpanElement>

function FileTreeIcon({ className, children, ...props }: FileTreeIconProps) {
  return (
    <span className={cn("shrink-0", className)} {...props}>
      {children}
    </span>
  )
}

type FileTreeNameProps = React.HTMLAttributes<HTMLSpanElement>

function FileTreeName({ className, children, ...props }: FileTreeNameProps) {
  return (
    <span className={cn("truncate", className)} {...props}>
      {children}
    </span>
  )
}

type FileTreeFolderProps = React.HTMLAttributes<HTMLDivElement> & {
  path: string
  name: string
}

function FileTreeFolder({
  path,
  name,
  className,
  children,
  ...props
}: FileTreeFolderProps) {
  const { expandedPaths, togglePath } = React.useContext(FileTreeContext)
  const isExpanded = expandedPaths.has(path)

  return (
    <Collapsible open={isExpanded} onOpenChange={() => togglePath(path)}>
      <div className={className} role="treeitem" {...props}>
        <CollapsibleTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start font-normal aria-expanded:bg-transparent aria-expanded:hover:bg-muted dark:aria-expanded:hover:bg-muted/50"
            />
          }
        >
          <ChevronRightIcon
            className="transition-transform group-aria-expanded/button:rotate-90"
            data-icon
          />
          {isExpanded ? <FolderOpenIcon data-icon /> : <FolderIcon data-icon />}
          {name}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="ml-4 flex flex-col">{children}</div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

type FileTreeFileProps = React.HTMLAttributes<HTMLDivElement> & {
  path: string
  name: string
  icon?: React.ReactNode
}

function FileTreeFile({
  path,
  name,
  icon,
  className,
  children,
  ...props
}: FileTreeFileProps) {
  const { selectedPath, onSelect } = React.useContext(FileTreeContext)
  const isSelected = selectedPath === path

  return (
    <div
      className={cn("flex w-full items-center gap-1", className)}
      role="treeitem"
      {...props}
    >
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "min-w-0 flex-1 justify-start font-normal",
          isSelected && "bg-accent text-accent-foreground"
        )}
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect?.(path)}
      >
        <FileTreeIcon>{icon ?? <FileIcon data-icon />}</FileTreeIcon>
        <FileTreeName>{name}</FileTreeName>
      </Button>
      {children}
    </div>
  )
}

type FileTreeActionsProps = React.HTMLAttributes<HTMLDivElement>

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation()

function FileTreeActions({
  className,
  children,
  ...props
}: FileTreeActionsProps) {
  return (
    <div
      className={cn("ml-auto flex items-center gap-1", className)}
      onClick={stopPropagation}
      onKeyDown={stopPropagation}
      role="group"
      {...props}
    >
      {children}
    </div>
  )
}

export {
  type FileTreeProps,
  type FileTreeIconProps,
  type FileTreeNameProps,
  type FileTreeFolderProps,
  type FileTreeFileProps,
  type FileTreeActionsProps,
  FileTree,
  FileTreeIcon,
  FileTreeName,
  FileTreeFolder,
  FileTreeFile,
  FileTreeActions,
}
