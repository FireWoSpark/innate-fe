import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "vitest"

afterEach(() => {
  cleanup()
})

// jsdom does not implement matchMedia; useIsMobile (and primitives built on
// it, e.g. Sidebar) require it.
if (!window.matchMedia) {
  vi.stubGlobal(
    "matchMedia",
    (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  )
}

// 当前 vitest/jsdom 组合下 localStorage 是不完整 stub（getItem 缺失），
// ThemeProvider 的持久化依赖它。
if (typeof window.localStorage?.getItem !== "function") {
  const store = new Map<string, string>()
  const stub = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
  }
  Object.defineProperty(window, "localStorage", {
    value: stub,
    configurable: true,
  })
}

// 壳文案默认中文；jsdom 的 navigator.language 是 en-US，不钉死会漂到 English。
window.localStorage.setItem("innate-locale", "zh-CN")

// jsdom 未实现 scrollTo；ScrollArea 等 primitive 在壳内使用时会在 stderr 刷噪音。
window.scrollTo = () => {}
