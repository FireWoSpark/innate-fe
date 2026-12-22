# UC3 · 集成 domain（轨道 A）

**目标**：把 TanStack 写的业务模块挂进壳。domain 与壳**共用同一棵 React 树、同一个路由器**，源码直接打进宿主包——没有 iframe，没有独立进程。

**轨道判定**：能共用 React 树就选轨道 A（domain）；自带打包器、只能以 URL 出现就选轨道 B（iframe，见 [02](./02-apps-in-shell.md)）。

本篇的 domain 全部取自 examples 仓（[innate-fe-examples](https://github.com/qdriven/innate-fe-examples)），下文 `examples/<id>` 路径指该仓：

| domain                    | 包名                            | 说明                            |
| ------------------------- | ------------------------------- | ------------------------------- |
| `examples/admin-tanstack` | `@innate/domain-admin-tanstack` | 7 个 ToB 场景的参考实现         |
| `examples/awesome`        | `@innate/domain-awesome`        | 最小 domain，演示多 domain 共存 |

**profile**：`domain-one`（单个）、`domain-two`（两个合成）

---

## domain 的两条硬条件

`gen` 扫 `domains/` 时只认这两条，不满足会被跳过并给出警告：

1. `package.json` 的 `name` 以 **`@innate/domain-`** 开头（id = 去掉前缀后的部分）
2. 存在 **`src/index.ts`**，且导出 `webDomain`（壳靠它拿路由与 capability）

```ts
// examples/admin-tanstack/src/index.ts
export { webDomain } from "./web-domain"
```

---

## 场景 A · 挂 1 个 domain（admin-tanstack）

### 跑起来

```bash
pnpm run dev:domain-one
```

CLI 的计划：

```bash
bun innate-fe-cli/src/index.ts dev --profile domain-one --dry-run
# [dev] profile=domain-one
#   gen domain-one
#   start-webshell pnpm --filter @innate/webshell exec vite --port 4020
```

`gen` 这一步会做三件事：

1. **组装打包面** —— 把 `examples/admin-tanstack` 复制到 `domains/admin-tanstack`（这就是「打包面」：本次 build 的组装结果，不是源码位置）
2. **链接依赖** —— 复制出来的 domain 是**新的 workspace 成员**，`node_modules` 还没链接。CLI 会自动跑一次 `pnpm install` 补链接，否则壳构建时会报依赖解析错误
3. **写接缝** —— `modules.gen.ts` 指向打包面里的 domain，`styles.gen.css` 带上 domain 样式

### 预期看到什么

- 侧栏出现 **Admin** 入口
- 点进去是壳内的路由 `/admin-tanstack/scenes`（domain 自己的二级导航，**不进壳的侧栏**）
- 页面是 admin-tanstack 的场景总览；用的是同一套 `@innate/ui`，主题跟着壳一起变

### 怎么验证

```bash
# 打包面里有这个 domain
ls domains/admin-tanstack/src/index.ts

# 接缝指向打包面
cat shells/webshell/src/gen/modules.gen.ts

# 单独看这个 domain（不经过壳，:4015）
pnpm --filter @innate/domain-admin-tanstack dev:standalone
```

---

## 场景 B · 挂 2 个 domain 合成同一个壳（admin-tanstack + awesome）

### 跑起来

```bash
pnpm run dev:domain-two
```

### 预期看到什么

- 侧栏出现**两个**入口：Admin 与 Awesome
- 两段路由互不干扰：`/admin-tanstack/*` 与 `/awesome/*`
- 两个 domain 各自带自己的样式，壳按顺序叠加（`styles.gen.css` 的顺序 = 打包面顺序 = `plugin.json` 的 `order`）

### 怎么验证

```bash
# 打包面里两个 domain 都在
ls domains/

# 接缝里的模块清单
cat shells/webshell/src/gen/modules.gen.ts
```

---

## 自己加一个 domain

1. 在 `examples/<id>/`（或直接 `domains/<id>/`）建包：

```json
{
  "name": "@innate/domain-my-domain",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "main": "src/index.ts",
  "dependencies": {
    "@innate/ui": "workspace:*",
    "@innate/web-domain": "workspace:*"
  }
}
```

2. 写 `src/web-domain.tsx`（真实 API 是链式调用，`src/index.ts` 里 `export { webDomain } from "./web-domain"`）：

```tsx
import { createRoute, type AnyRoute } from "@tanstack/react-router"
import { createWebDomain } from "@innate/web-domain"
import { MyPage } from "./pages/my/page"

export const webDomain = createWebDomain("my-domain")
  .addRoute("app", (parent: AnyRoute) => {
    const layout = createRoute({
      getParentRoute: () => parent,
      id: "_my-domain",
      component: MyLayout,
    })
    const home = createRoute({
      getParentRoute: () => layout,
      path: "/my-domain",
      component: MyPage,
    })
    return layout.addChildren([home]) as unknown as AnyRoute
  })
  .addCapability("nav", { label: "我的域", path: "/my-domain" })
  .build()
```

> 完整可跑的参考：`examples/awesome/src/web-domain.tsx`（最小形态）、`examples/order-admin/src/web-domain.tsx`（多页 + homeTile）。

3. 在 `plugins.registry.yaml` 里登记：

```yaml
domain-one:
  domains:
    - id: admin-tanstack
      from: examples/admin-tanstack
    - id: my-domain
      from: examples/my-domain
  iframes: []
```

4. `pnpm install`，然后 `pnpm run dev:domain-one`。

> 写 `from: examples/<id>` 时，domain 会被**复制**进 `domains/<id>`（打包面）；不写 `from` 则视为**就地 domain**，源码必须已经在 `domains/<id>`，CLI 不会搬它。

---

## 常见坑

| 现象                                                  | 原因                         | 处理                                                                        |
| ----------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `[gen] 跳过 xxx: 包名 xxx 不以 @innate/domain- 开头`  | 包名不合规                   | 改成 `@innate/domain-<id>`                                                  |
| `[gen] 跳过 xxx: 缺少 src/index.ts（webDomain 出口）` | 缺出口文件                   | 补 `src/index.ts` 并 `export { webDomain }`                                 |
| 壳构建报 `Could not resolve "@innate/ui"`             | 复制出来的 domain 依赖没链接 | `pnpm install`（CLI 已自动跑一次；手动改过 `domains/` 里的东西后要再跑）    |
| `domains/` 里的东西被误提交                           | 打包面是生成物               | 已加进 `.gitignore`（`domains/*/`）                                         |
| 切回空壳后 `domains/` 还残留                          | 用了 `--skip-apply`          | `bun innate-fe-cli/src/index.ts gen --profile empty`（不带 `--skip-apply`） |

## 相关

- [01-empty-shell.md](./01-empty-shell.md) —— 基线
- [04-mixed-apps-and-domains.md](./04-mixed-apps-and-domains.md) —— domain 和 app 混挂
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 从私有仓库取资产
