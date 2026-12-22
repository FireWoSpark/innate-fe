import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "@tanstack/react-router"
import { LocaleProvider, ThemeProvider } from "@innate/ui"

// 样式聚合顺序（cycle 契约）：base(@innate/ui) → domains(styles.gen) → app(app.css 最终覆盖)
import "@innate/ui/globals.css"
import "./gen/styles.gen.css"
import "./app.css"

import { shellMessages } from "./i18n/shell-messages"
import { router } from "./router"
import { reloadOnceForChunkError } from "./lazy-with-reload"

// Vite 预加载模块失败（典型如 dev 重启后旧页面点击懒加载路由）：冷却后自愈刷新一次
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnceForChunkError()) event.preventDefault()
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LocaleProvider messages={shellMessages}>
        <RouterProvider router={router} />
      </LocaleProvider>
    </ThemeProvider>
  </StrictMode>
)
