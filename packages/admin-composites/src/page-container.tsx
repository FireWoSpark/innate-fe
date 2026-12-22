import type { ReactNode } from "react"

/** 骨架映射真实页面结构：heading 行 + 4 卡片网格 + 主表格区，非单一灰块。 */
function PageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="flex animate-pulse flex-1 flex-col gap-4 p-4 md:px-6"
    >
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="bg-muted h-8 w-48 animate-pulse rounded-md" />
          <div className="bg-muted h-4 w-96 animate-pulse rounded-md" />
        </div>
        <div className="bg-muted h-9 w-28 animate-pulse rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="bg-muted h-28 animate-pulse rounded-xl"
            style={{ animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
      <div className="bg-muted min-h-64 flex-1 animate-pulse rounded-xl" />
    </div>
  )
}

function PageHeading({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? (
        <p className="text-muted-foreground text-sm">{description}</p>
      ) : null}
    </div>
  )
}

export default function PageContainer({
  children,
  isLoading = false,
  access = true,
  accessFallback,
  pageTitle,
  pageDescription,
  pageHeaderAction,
}: {
  children: ReactNode
  isLoading?: boolean
  access?: boolean
  accessFallback?: ReactNode
  pageTitle?: string
  pageDescription?: string
  pageHeaderAction?: ReactNode
}) {
  if (!access) {
    return (
      <div className="flex flex-1 items-center justify-center p-4 md:px-6">
        {accessFallback ?? (
          <div className="text-muted-foreground text-center text-lg">
            You do not have access to this page.
          </div>
        )}
      </div>
    )
  }

  const content = isLoading ? <PageSkeleton /> : children
  const hasHeader = pageTitle || pageHeaderAction

  return (
    <div className="flex flex-1 flex-col px-4 pt-2 pb-4 md:px-6 md:pt-4">
      {hasHeader ? (
        <div className="mb-4 flex items-start justify-between gap-4">
          <PageHeading title={pageTitle ?? ""} description={pageDescription} />
          {pageHeaderAction ? (
            <div className="shrink-0">{pageHeaderAction}</div>
          ) : null}
        </div>
      ) : null}
      {/* 内容进场：fade-in-up（prefers-reduced-motion 由 tokens 全局关停） */}
      <div className="animate-fade-in-up flex flex-1 flex-col">{content}</div>
    </div>
  )
}
