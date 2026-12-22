import { Link } from "@tanstack/react-router"
import { ArrowRight, ExternalLink, Plug } from "lucide-react"
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  useLocale,
} from "@innate/ui"
import {
  groupNavItems,
  isDefaultNavGroup,
  shellHomeTiles,
} from "@/plugins/registry"
import type { ShellHomeTile } from "@/plugins/registry"

const PLUGIN_GUIDE_URL =
  "https://github.com/qdriven/innate-fe/blob/main/docs/use-cases/01-empty-shell.md"

/**
 * 首页：插件 tiles（registry 驱动）——三处插件消费点之二。
 * 翻 flag 后 tile 与 sidebar / header 联动出现/消失，零 JSX 改动。
 *
 * impeccable audit / onboard 发现的两处修正：
 * - 空态原是一行光秃文本（死胡同）：现在给出「是什么 → 怎么办」的引导，
 *   并用 Empty primitive 保持与设计系统一致；
 * - tiles 原是无差别平铺网格（>4 插件后认知负荷失控，且与侧栏分组 IA 脱节）：
 *   现在按 registry 分组渲染，组标题与侧栏一致（default 组不渲染标题）。
 */
export function HomePage({
  tiles = shellHomeTiles,
}: { tiles?: readonly ShellHomeTile[] } = {}) {
  const { t } = useLocale()

  // tiles 与 navItems 同构（同 group/order 字段），分组逻辑复用 groupNavItems；
  // ShellHomeTile 无 label，用 title 补齐 NavGroupable 形状
  const groups = groupNavItems(
    tiles.map((tile) => ({
      ...tile,
      label: tile.title,
    }))
  )

  return (
    <div className="w-full flex-1 overflow-auto p-6">
      <h1 className="text-2xl font-semibold">{t("shell.home.title")}</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("shell.home.lead")}
      </p>

      {tiles.length === 0 ? (
        <Empty
          className="border-border/70 bg-card/40 mt-8 border p-6 sm:p-12"
          data-testid="home-empty"
        >
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Plug />
            </EmptyMedia>
            <EmptyTitle>{t("shell.plugins.empty")}</EmptyTitle>
            <EmptyDescription>{t("shell.home.emptyGuide")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              nativeButton={false}
              render={
                <a href={PLUGIN_GUIDE_URL} target="_blank" rel="noreferrer" />
              }
            >
              {t("shell.home.emptyAction")}
              <ExternalLink data-icon />
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        groups.map((group) => (
          <section
            key={group.name}
            className={group.name === groups[0]?.name ? "mt-6" : "mt-8"}
          >
            {!isDefaultNavGroup(group.name) ? (
              <h2 className="text-muted-foreground mb-3 text-xs font-medium tracking-wide uppercase">
                {group.name}
              </h2>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2" data-testid="home-tiles">
              {group.items.map((tile) => (
                <TileCard key={`${tile.kind}:${tile.id}`} tile={tile} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}

function TileCard({ tile }: { tile: ShellHomeTile }) {
  const { t } = useLocale()
  return (
    <Link
      to={tile.path}
      className="border bg-card hover:bg-accent/50 flex min-h-20 flex-col gap-2 rounded-3xl p-5 transition-colors"
      data-testid={`tile-${tile.id}`}
    >
      <div className="flex items-center gap-2">
        <Plug className="text-primary size-4" />
        <span className="font-medium">{tile.title}</span>
        {tile.kind === "iframe" ? (
          <ExternalLink className="text-muted-foreground ml-auto size-3.5" />
        ) : null}
      </div>
      <p className="text-muted-foreground line-clamp-2 text-sm">
        {tile.description}
      </p>
      <span className="text-primary mt-auto inline-flex items-center gap-1 text-sm">
        {t("shell.home.enter")} <ArrowRight className="size-3.5" />
      </span>
    </Link>
  )
}
