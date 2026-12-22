import type { ReactNode } from "react"
import { FileTextIcon } from "lucide-react"
import {
  Button,
  Separator,
  SidebarTrigger,
  ThemeSelector,
} from "@innate/ui"

interface SiteHeaderProps {
  title: string
  docHref?: string
  /** 场景页：由 app 决定渲染「场景说明」弹框还是普通文档链接 */
  renderDocAction?: (docHref?: string) => ReactNode
  /** 标题右侧、ThemeSelector 之后的扩展位（登录态等） */
  trailing?: ReactNode
}

/**
 * 管理面顶栏：SidebarTrigger + 页标题 + ThemeSelector + 文档/扩展位。
 * 意图：统一 chrome；pathname→title 与登录态由 app 注入。
 */
export function SiteHeader({
  title,
  docHref,
  renderDocAction,
  trailing,
}: SiteHeaderProps) {
  const defaultDocAction = docHref ? (
    <Button
      size="sm"
      variant="outline"
      nativeButton={false}
      render={
        <a href={docHref} target="_blank" rel="noreferrer noopener" />
      }
    >
      <FileTextIcon data-icon />
      对应文档
    </Button>
  ) : null

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 data-vertical:self-auto"
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-medium" title={title}>
            {title}
          </h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ThemeSelector />
          {renderDocAction ? renderDocAction(docHref) : defaultDocAction}
          {trailing}
        </div>
      </div>
    </header>
  )
}
