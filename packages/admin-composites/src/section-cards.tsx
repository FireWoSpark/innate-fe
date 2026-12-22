import { TrendingDownIcon, TrendingUpIcon } from "lucide-react"
import {
  cn,
  Badge,
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@innate/ui"
interface MetricCardProps {
  label: string
  value: string
  trend: "up" | "down"
  trendValue: string
  footerTitle: string
  footerDesc: string
}

function MetricCard({
  label,
  value,
  trend,
  trendValue,
  footerTitle,
  footerDesc,
}: MetricCardProps) {
  const isUp = trend === "up"
  const TrendIcon = isUp ? TrendingUpIcon : TrendingDownIcon

  return (
    <Card className="@container/card animate-fade-in-up transition-shadow duration-base ease-out-soft hover:shadow-sm">
      <CardHeader>
        <CardDescription className="text-xs font-medium tracking-wide uppercase text-muted-foreground/70">
          {label}
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          {value}
        </CardTitle>
        <CardAction>
          <Badge
            variant="outline"
            className={cn(
              "font-medium transition-colors duration-fast",
              isUp
                ? "border-success/30 bg-success/10 text-success-foreground"
                : "border-destructive/30 bg-destructive/10 text-destructive"
            )}
          >
            <TrendIcon data-icon="inline-start" />
            {trendValue}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardFooter className="flex-col items-start gap-1.5 text-sm">
        <div
          className={cn(
            "line-clamp-1 flex items-center gap-1.5 font-medium",
            isUp ? "text-success-foreground" : "text-destructive"
          )}
        >
          <TrendIcon className="size-3.5 shrink-0" />
          {footerTitle}
        </div>
        <div className="text-muted-foreground">{footerDesc}</div>
      </CardFooter>
    </Card>
  )
}

export function SectionCards() {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/8 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      <MetricCard
        label="总收入"
        value="$1,250.00"
        trend="up"
        trendValue="+12.5%"
        footerTitle="本月呈上升趋势"
        footerDesc="过去 6 个月的访客数据"
      />
      <MetricCard
        label="新增客户"
        value="1,234"
        trend="down"
        trendValue="-20%"
        footerTitle="本期下降 20%"
        footerDesc="获客情况需引起关注"
      />
      <MetricCard
        label="活跃账户"
        value="45,678"
        trend="up"
        trendValue="+12.5%"
        footerTitle="用户留存良好"
        footerDesc="参与度超出预期"
      />
      <MetricCard
        label="增长率"
        value="4.5%"
        trend="up"
        trendValue="+4.5%"
        footerTitle="表现稳步上升"
        footerDesc="符合增长预测"
      />
    </div>
  )
}
