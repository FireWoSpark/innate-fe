import { lazy } from "react"
import type { ComponentType, LazyExoticComponent } from "react"

/**
 * 懒加载 chunk 拉取失败时的整页自愈：
 * Vite dev 重启或依赖重优化后，旧页面里的动态 import() 会拿到失效的模块 URL，
 * 导致 TanStack Router 兜底页报「Something went wrong / Failed to fetch dynamically imported module」。
 * 这里在冷却窗口内只自动刷新一次，避免服务真的挂掉时无限刷新。
 */
const RELOAD_COOLDOWN_MS = 20_000
const RELOAD_STORAGE_KEY = "innate:chunk-reload-at"

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "")
  return (
    message.includes("Failed to fetch dynamically imported module") ||
    message.includes("error loading dynamically imported module") ||
    message.includes("Importing a module script failed") ||
    message.includes("Failed to load module script") ||
    message.includes("Outdated Optimize Dep")
  )
}

export interface ReloadGuardOptions {
  storage?: Pick<Storage, "getItem" | "setItem">
  now?: number
  reload?: () => void
}

/**
 * 冷却窗口外：记录时间戳并触发整页刷新，返回 true（调用方应保持 Promise 挂起，
 * 让 Suspense 兜底页面撑到刷新完成，不冒泡进路由错误边界）。
 * 冷却窗口内：返回 false，把错误交给错误边界处理，防止死循环刷新。
 */
export function reloadOnceForChunkError(
  options: ReloadGuardOptions = {}
): boolean {
  const reload = options.reload ?? (() => window.location.reload())
  try {
    const storage = options.storage ?? window.sessionStorage
    const now = options.now ?? Date.now()
    const lastRaw = storage.getItem(RELOAD_STORAGE_KEY)
    const last = lastRaw === null ? NaN : Number(lastRaw)
    if (Number.isFinite(last) && now - last < RELOAD_COOLDOWN_MS) {
      return false
    }
    storage.setItem(RELOAD_STORAGE_KEY, String(now))
    reload()
    return true
  } catch {
    return false
  }
}

export function importWithReload<T>(
  factory: () => Promise<T>,
  options: ReloadGuardOptions = {}
): Promise<T> {
  return factory().catch((error: unknown) => {
    if (isChunkLoadError(error) && reloadOnceForChunkError(options)) {
      return new Promise<T>(() => {})
    }
    throw error
  })
}

export function lazyWithReload<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(() => importWithReload(factory))
}
