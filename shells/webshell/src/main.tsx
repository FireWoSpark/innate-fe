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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LocaleProvider messages={shellMessages}>
        <RouterProvider router={router} />
      </LocaleProvider>
    </ThemeProvider>
  </StrictMode>
)
