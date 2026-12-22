import { defineConfig } from "@playwright/test"

/**
 * E2E 冒烟：vite preview 服务 webshell 产物（4173），
 * 夹具服务模拟外部插件（5501，iframe 轨道 + 消息桥握手）。
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://localhost:4173",
    // 壳文案断言默认中文；Playwright Chromium 默认 en-US，不钉会漂到 English（同 src/test/setup.ts）
    locale: "zh-CN",
  },
  webServer: [
    {
      command: "bunx vite preview --port 4173 --strictPort",
      url: "http://localhost:4173",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "bun e2e/serve-fixture.ts",
      url: "http://localhost:5501",
      reuseExistingServer: !process.env.CI,
    },
  ],
})
