#!/usr/bin/env bun
/** E2E 夹具静态服务：端口 5501，服务 example-external 目录（playwright webServer 启动）。 */
import { join } from "node:path"

const root = join(import.meta.dir, "fixtures/example-external")
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
}

Bun.serve({
  port: 5501,
  fetch(request) {
    const url = new URL(request.url)
    const path = url.pathname === "/" ? "/index.html" : url.pathname
    const file = Bun.file(join(root, path))
    const ext = path.slice(path.lastIndexOf("."))
    return new Response(file, {
      headers: { "content-type": MIME[ext] ?? "application/octet-stream" },
    })
  },
})

console.log("[fixture] http://localhost:5501")
