"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react"

export type ColorMode = "light" | "dark" | "system"
export type ThemeVariant =
  | "default"
  | "webshell"
  | "linear"
  | "notion"
  | "edu"
  | "aihot"
  | "custom"

/** 主题正交轴（见 tokens.css 末尾）：全部受控 opt-in，不传 = 不写属性 */
export type Density = "compact" | "comfortable" | "spacious"
export type RadiusAxis = "sharp" | "round" | "pill"
export type TouchAxis = "comfortable"

interface ThemeContextValue {
  colorMode: ColorMode
  variant: ThemeVariant
  resolvedColorMode: "light" | "dark"
  setColorMode: (mode: ColorMode) => void
  setVariant: (variant: ThemeVariant) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const THEME_STORAGE_EVENT = "innate-theme-storage"

function isColorMode(value: string | null): value is ColorMode {
  return value === "light" || value === "dark" || value === "system"
}

function isThemeVariant(value: string | null): value is ThemeVariant {
  // 2026-11 合并精简（issue #58）：11 个 variant 收敛为 4 + custom。
  // default = shadcn Neutral 基线；webshell = 产品品牌；linear = ToB/SaaS 效率风；
  // notion = 暖调编辑/教育风；edu = 手账纸感教育风（源自 MIT 的 looseleaf）；
  // aihot = 纸感编辑风（源自 innate-feeds 的 AIHot 调色板）。
  // shadcn 五色板与 studio 两套已移除，见 git 历史。
  return (
    value === "default" ||
    value === "webshell" ||
    value === "linear" ||
    value === "notion" ||
    value === "edu" ||
    value === "aihot" ||
    value === "custom"
  )
}

function getStoredColorMode(): ColorMode {
  if (typeof window === "undefined") return "system"
  const stored = window.localStorage.getItem("color-mode")
  return isColorMode(stored) ? stored : "system"
}

function getStoredVariant(fallback: ThemeVariant = "default"): ThemeVariant {
  if (typeof window === "undefined") return fallback
  const stored = window.localStorage.getItem("theme-variant")
  return isThemeVariant(stored) ? stored : fallback
}

function subscribeThemeStorage(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === "color-mode" ||
      event.key === "theme-variant"
    ) {
      onStoreChange()
    }
  }

  window.addEventListener("storage", handleStorage)
  window.addEventListener(THEME_STORAGE_EVENT, onStoreChange)
  return () => {
    window.removeEventListener("storage", handleStorage)
    window.removeEventListener(THEME_STORAGE_EVENT, onStoreChange)
  }
}

function emitThemeStorageChange() {
  window.dispatchEvent(new Event(THEME_STORAGE_EVENT))
}

function getSystemColorMode(): "light" | "dark" {
  if (typeof window === "undefined") return "dark"
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

function resolveColorMode(colorMode: ColorMode): "light" | "dark" {
  return colorMode === "system" ? getSystemColorMode() : colorMode
}

function subscribeSystemColorMode(onStoreChange: () => void) {
  const mql = window.matchMedia("(prefers-color-scheme: dark)")
  mql.addEventListener("change", onStoreChange)
  return () => mql.removeEventListener("change", onStoreChange)
}

interface ThemeAxes {
  density?: Density
  radius?: RadiusAxis
  touch?: TouchAxis
}

function applyTheme(
  resolvedColorMode: "light" | "dark",
  variant: ThemeVariant,
  axes?: ThemeAxes
) {
  const root = document.documentElement

  root.classList.toggle("dark", resolvedColorMode === "dark")
  root.setAttribute("data-theme", variant)
  applyAxes(root, axes)
}

/** 轴是受控的：传入写属性，comfortable/round 或不传则移除（回到上游/主题原值） */
function applyAxes(root: HTMLElement, axes?: ThemeAxes) {
  const density = axes?.density
  if (density && density !== "comfortable") {
    root.setAttribute("data-density", density)
  } else {
    root.removeAttribute("data-density")
  }
  const radius = axes?.radius
  if (radius && radius !== "round") {
    root.setAttribute("data-radius", radius)
  } else {
    root.removeAttribute("data-radius")
  }
  if (axes?.touch === "comfortable") {
    root.setAttribute("data-touch", "comfortable")
  } else {
    root.removeAttribute("data-touch")
  }
}

export interface ThemeProviderProps {
  children: React.ReactNode
  /** 未存储用户选择时使用的初始 variant；示例/预览可借此默认套用品牌主题。 */
  defaultVariant?: ThemeVariant
  /** 受控轴：density/radius/touch，传入即写到 <html> 属性；不传 = 上游原样 */
  density?: Density
  radius?: RadiusAxis
  touch?: TouchAxis
}

export function ThemeProvider({
  children,
  defaultVariant = "default",
  density,
  radius,
  touch,
}: ThemeProviderProps) {
  const colorMode = useSyncExternalStore<ColorMode>(
    subscribeThemeStorage,
    getStoredColorMode,
    () => "system"
  )
  const getVariant = useCallback(
    () => getStoredVariant(defaultVariant),
    [defaultVariant]
  )
  const variant = useSyncExternalStore<ThemeVariant>(
    subscribeThemeStorage,
    getVariant,
    () => defaultVariant
  )
  const systemColorMode = useSyncExternalStore<"light" | "dark">(
    subscribeSystemColorMode,
    getSystemColorMode,
    () => "dark"
  )
  const resolvedColorMode = colorMode === "system" ? systemColorMode : colorMode

  useEffect(() => {
    applyTheme(resolvedColorMode, variant, { density, radius, touch })
  }, [resolvedColorMode, variant, density, radius, touch])

  const setColorMode = useCallback(
    (mode: ColorMode) => {
      localStorage.setItem("color-mode", mode)
      applyTheme(resolveColorMode(mode), variant, { density, radius, touch })
      emitThemeStorageChange()
    },
    [variant, density, radius, touch]
  )

  const setVariant = useCallback(
    (v: ThemeVariant) => {
      localStorage.setItem("theme-variant", v)
      applyTheme(resolveColorMode(colorMode), v, { density, radius, touch })
      emitThemeStorageChange()
    },
    [colorMode, density, radius, touch]
  )

  const value = useMemo(
    () => ({ colorMode, variant, resolvedColorMode, setColorMode, setVariant }),
    [colorMode, variant, resolvedColorMode, setColorMode, setVariant]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider")
  return ctx
}
