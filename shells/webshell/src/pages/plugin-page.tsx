import { Link, useParams } from "@tanstack/react-router"
import { useLocale } from "@innate/ui"
import { PluginIframeView } from "@/components/plugin-iframe-view"
import { getIframePlugin } from "@/plugins/registry"

/**
 * /plugins/$pluginId：主内容区全幅嵌入插件页面（无页头 / 无 bridge 条）。
 * 侧栏导航已标明当前插件，此处不再重复标题栏。
 */
export function PluginPage() {
  const { t } = useLocale()
  const { pluginId } = useParams({ strict: false }) as { pluginId: string }
  const manifest = getIframePlugin(pluginId)

  if (!manifest) {
    return (
      <div className="text-muted-foreground mx-auto max-w-4xl p-6 py-16 text-center">
        <h1 className="text-lg font-medium text-foreground">
          {t("shell.plugin.missing")}
        </h1>
        <p className="mt-1 text-sm">
          {t("shell.plugin.missingDetail", { id: pluginId })}
        </p>
        <Link
          to="/"
          className="text-primary mt-4 inline-block text-sm underline"
        >
          {t("shell.plugin.backHome")}
        </Link>
      </div>
    )
  }

  return (
    <div
      className="flex h-full min-h-0 flex-1 flex-col"
      data-testid="plugin-host"
    >
      <PluginIframeView manifest={manifest} />
    </div>
  )
}
