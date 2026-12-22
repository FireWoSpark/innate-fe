import { expect, test } from "@playwright/test"

/**
 * webshell 端到端冒烟（profile e2e：admin-tanstack + order-admin + example-external）：
 * 1. 壳启动 + 插件 tiles
 * 2. domain 导航 → 场景总览（admin-tanstack 自己的二级壳）
 * 3. domain 导航 → 订单列表（order-admin 黄金样例的 CRUD 入口）
 * 4. iframe 轨道：外部插件加载 + 消息桥握手
 * 5. 未登记插件 → 明确错误态
 */
test.describe("webshell", () => {
  test("首页渲染插件 tiles", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByTestId("tile-admin-tanstack")).toBeVisible()
    await expect(page.getByTestId("tile-order-admin")).toBeVisible()
    await expect(page.getByTestId("tile-example-external")).toBeVisible()
    await expect(page.getByTestId("plugin-count")).toHaveText(/插件/)
  })

  test("domain 插件：导航进入场景总览", async ({ page }) => {
    await page.goto("/")
    await page.getByTestId("nav-admin-tanstack").click()
    await expect(page).toHaveURL(/\/admin-tanstack\/scenes/)
    await expect(page.getByText("ToB 场景地图 V1")).toBeVisible()
    await expect(page.getByText("场景地图总览")).toBeVisible()
  })

  test("domain 插件：导航进入订单列表（order-admin）", async ({ page }) => {
    await page.goto("/")
    await page.getByTestId("nav-order-admin-orders").click()
    await expect(page).toHaveURL(/\/order-admin\/orders/)
    // 页面标题（侧栏 nav 同名，须用 heading 角色消歧）
    await expect(page.getByRole("heading", { name: "订单管理" })).toBeVisible()
    // 种子订单渲染：订单号 + 状态徽标 + 金额
    await expect(page.getByText("ORD-2026-0001")).toBeVisible()
    await expect(page.getByText("已支付")).toBeVisible()
    await expect(page.getByText("新建订单")).toBeVisible()
  })

  test("iframe 轨道：外部插件加载并完成消息桥握手", async ({ page }) => {
    await page.goto("/plugins/example-external")
    const iframe = page.getByTestId("plugin-iframe")
    await expect(iframe).toBeVisible()

    // 夹具收到 shell:ack 后把 #status 置为 ready
    const frame = page.frameLocator("[data-testid=plugin-iframe]")
    await expect(frame.locator("#status")).toHaveText("bridge: ready", {
      timeout: 10_000,
    })
    await expect(page.getByTestId("bridge-status")).toContainText("ready")
  })

  test("未登记插件 id → 明确错误态", async ({ page }) => {
    await page.goto("/plugins/does-not-exist")
    await expect(page.getByText("插件不存在或未启用")).toBeVisible()
  })
})
