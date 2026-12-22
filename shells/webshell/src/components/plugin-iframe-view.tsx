"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { LoaderCircle, OctagonAlert } from "lucide-react"
import { Button, useLocale } from "@innate/ui"
import type { IframePluginManifest } from "@/plugins/types"

/**
 * 轨道 B 宿主：sandbox iframe + origin 白名单。
 * 消息桥（shell:hello / shell:ack）可选；未接入时静默展示页面，不打断内容区。
 */

/** 协议信封：innate.web-plugin.v1 */
interface PluginEnvelope {
  source: "innate-plugin"
  v: 1
  channel: string
  payload?: unknown
}

const PLUGIN_HANDSHAKE_TIMEOUT_MS = 8_000
/** 目标进程未起时 iframe 往往仍触发 onLoad；超时后给出可操作提示 */
const PLUGIN_LOAD_HINT_MS = 12_000

interface BridgeState {
  status: "waiting" | "ready" | "rejected" | "timeout"
  remoteOrigin: string | null
}

export function PluginIframeView({
  manifest,
}: {
  manifest: IframePluginManifest
}) {
  const { t } = useLocale()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">(
    "loading"
  )
  const [showLoadHint, setShowLoadHint] = useState(false)
  const [bridge, setBridge] = useState<BridgeState>({
    status: "waiting",
    remoteOrigin: null,
  })
  // "self" 运行时展开为当前 origin（静态导入产物 / 相对路径场景）
  const allowedOrigins = useMemo(() => {
    const set = new Set(manifest.origins.filter((o) => o !== "self"))
    if (manifest.origins.includes("self")) set.add(window.location.origin)
    return set
  }, [manifest])

  /** 重试：重挂 iframe（换 key 触发重新加载），清掉错误与提示态 */
  const [retryKey, setRetryKey] = useState(0)
  const retry = useCallback(() => {
    setLoadState("loading")
    setShowLoadHint(false)
    setRetryKey((key) => key + 1)
  }, [])

  const isPluginEnvelope = useCallback(
    (data: unknown): data is PluginEnvelope => {
      if (typeof data !== "object" || data === null) return false
      const v = data as Record<string, unknown>
      return (
        v.source === "innate-plugin" &&
        v.v === 1 &&
        typeof v.channel === "string"
      )
    },
    []
  )

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      // 安全边界：只信任 manifest 白名单内的 origin，其余消息直接丢弃
      if (!allowedOrigins.has(event.origin)) {
        console.warn(
          `[plugin:${manifest.id}] 丢弃未登记 origin 的消息: ${event.origin}`
        )
        return
      }
      if (event.source !== iframeRef.current?.contentWindow) return
      if (!isPluginEnvelope(event.data)) return

      if (event.data.channel === "shell:hello") {
        // 握手 ack：显式单播回插件窗口，targetOrigin 绝不用 "*"
        iframeRef.current?.contentWindow?.postMessage(
          {
            source: "innate-shell",
            v: 1,
            channel: "shell:ack",
            payload: { pluginId: manifest.id },
          },
          event.origin
        )
        setBridge({ status: "ready", remoteOrigin: event.origin })
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [allowedOrigins, isPluginEnvelope, manifest.id])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBridge((prev) =>
        prev.status === "waiting" ? { ...prev, status: "timeout" } : prev
      )
    }, PLUGIN_HANDSHAKE_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (loadState !== "loading") return
    const timer = window.setTimeout(
      () => setShowLoadHint(true),
      PLUGIN_LOAD_HINT_MS
    )
    // 复位放在 cleanup：离开 loading 时收起提示，且不在 effect 体内同步 setState
    return () => {
      window.clearTimeout(timer)
      setShowLoadHint(false)
    }
  }, [loadState])

  // manifest 级防线：iframeSrc 的 origin 不在（展开 self 后的）白名单 → 不加载
  const srcOrigin = useMemo(() => {
    try {
      return new URL(manifest.iframeSrc, window.location.origin).origin
    } catch {
      return null
    }
  }, [manifest.iframeSrc])

  if (srcOrigin === null || !allowedOrigins.has(srcOrigin)) {
    return (
      <ErrorState
        title={t("shell.plugin.originRejected")}
        detail={t("shell.plugin.originRejectedDetail", {
          src: manifest.iframeSrc,
          origin: srcOrigin ?? t("shell.plugin.originUnknown"),
        })}
      />
    )
  }

  return (
    <div className="relative h-full min-h-0 w-full flex-1">
      {/* 握手状态仅供 e2e / 辅助技术；默认不占内容版面 */}
      <span className="sr-only" data-testid="bridge-status">
        bridge:{" "}
        {bridge.status === "ready"
          ? `ready (${bridge.remoteOrigin})`
          : bridge.status === "timeout"
            ? t("shell.plugin.bridgeTimeout")
            : "waiting…"}
      </span>
      {loadState === "loading" ? (
        <div className="bg-background absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-sm">
          <LoaderCircle className="animate-spin size-5" />
          {t("shell.plugin.loading")}
          {showLoadHint ? (
            <p className="text-muted-foreground mt-2 max-w-md px-4 text-center text-xs">
              {t("shell.plugin.loadHint", { src: manifest.iframeSrc })}
            </p>
          ) : null}
        </div>
      ) : null}
      {loadState === "error" ? (
        <ErrorState
          title={t("shell.plugin.loadFailed")}
          detail={t("shell.plugin.loadHint", { src: manifest.iframeSrc })}
          onRetry={retry}
          retryLabel={t("shell.plugin.loadRetry")}
        />
      ) : (
        <iframe
          key={retryKey}
          ref={iframeRef}
          src={manifest.iframeSrc}
          title={manifest.name}
          className="h-full w-full border-0 bg-background"
          sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          onLoad={() => setLoadState("loaded")}
          onError={() => setLoadState("error")}
          data-testid="plugin-iframe"
        />
      )}
    </div>
  )
}

function ErrorState({
  title,
  detail,
  onRetry,
  retryLabel,
}: {
  title: string
  detail: string
  onRetry?: () => void
  retryLabel?: string
}) {
  return (
    <div
      className="border-destructive/40 bg-destructive/5 text-destructive flex h-full flex-col items-center justify-center gap-3 border p-10 text-center"
      data-testid="plugin-error"
    >
      <OctagonAlert className="size-8" />
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-sm">{detail}</p>
      </div>
      {onRetry && retryLabel ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          data-testid="plugin-retry"
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}
