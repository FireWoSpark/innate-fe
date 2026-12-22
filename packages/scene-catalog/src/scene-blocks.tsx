import type { ReactNode } from "react"
import { ChevronDownIcon, PencilIcon } from "lucide-react"
import { Badge, Button } from "@innate/ui"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@innate/ui"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@innate/ui"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from "@innate/ui"

export function SceneIntro({
  title,
  description,
  chips,
}: {
  title: string
  description: string
  chips: string[]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <Badge key={chip} variant="outline">
            {chip}
          </Badge>
        ))}
      </CardContent>
    </Card>
  )
}

export function MetricCards({
  items,
}: {
  items: Array<{ label: string; value: string; hint: string }>
}) {
  return (
    <div className="grid grid-cols-1 gap-[var(--spacing-section)] md:grid-cols-3">
      {items.map((item, index) => (
        <Card
          key={item.label}
          size="sm"
          className="animate-fade-in-up transition-shadow duration-base ease-out-soft hover:shadow-sm"
          style={{ animationDelay: `${index * 60}ms` }}
        >
          <CardHeader>
            <CardDescription>{item.label}</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {item.value}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {item.hint}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function InfoListCard({
  title,
  description,
  items,
  collapsible = false,
  defaultCollapsed = false,
}: {
  title: string
  description?: string
  items: Array<{ label: string; value: string; onEdit?: () => void }>
  /** 是否支持展开 / 收起；false 时保持普通展示卡。 */
  collapsible?: boolean
  /** 首次渲染时是否默认收起键值内容。 */
  defaultCollapsed?: boolean
}) {
  const content = (
    <CardContent className="flex flex-col gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2"
        >
          <span className="text-sm text-muted-foreground">{item.label}</span>
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-medium">{item.value}</span>
            {item.onEdit ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`编辑${item.label}`}
                onClick={item.onEdit}
              >
                <PencilIcon data-icon />
              </Button>
            ) : null}
          </div>
        </div>
      ))}
    </CardContent>
  )

  if (!collapsible) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description ? (
            <CardDescription>{description}</CardDescription>
          ) : null}
        </CardHeader>
        {content}
      </Card>
    )
  }

  return (
    <Collapsible defaultOpen={!defaultCollapsed} className="group/collapsible">
      <Card>
        <CardHeader>
          <CollapsibleTrigger className="flex w-full items-start justify-between gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <div className="grid auto-rows-min items-start gap-1">
              <CardTitle>{title}</CardTitle>
              {description ? (
                <CardDescription>{description}</CardDescription>
              ) : null}
            </div>
            <ChevronDownIcon
              data-icon
              className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-base group-data-[open]/collapsible:rotate-180"
            />
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>{content}</CollapsibleContent>
      </Card>
    </Collapsible>
  )
}

export function TableCard({
  title,
  description,
  headers,
  rows,
  children,
}: {
  title: string
  description?: string
  headers: string[]
  rows: string[][]
  /** 传入时替代默认静态表格（自定义行渲染：状态徽章、行内操作等）。 */
  children?: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {children ?? (
          <TableContent headers={headers} rows={rows} title={title} />
        )}
      </CardContent>
    </Card>
  )
}

function TableContent({
  title,
  headers,
  rows,
}: {
  title: string
  headers: string[]
  rows: string[][]
}) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 py-8 text-center">
        <p className="text-sm font-medium">暂无数据</p>
        <p className="text-muted-foreground text-xs">
          数据加载后此处会展示明细行
        </p>
      </div>
    )
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {headers.map((header) => (
            <TableHead key={header}>{header}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow
            key={`${title}-${index}`}
            className="transition-colors duration-fast"
          >
            {row.map((cell, cellIndex) => (
              <TableCell
                key={`${title}-${index}-${cellIndex}`}
                className={cn(
                  typeof cell === "number" || /^[\d,.]+%?$/.test(String(cell))
                    ? "tabular-nums"
                    : undefined
                )}
              >
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
