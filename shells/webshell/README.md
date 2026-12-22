# @innate/webshell — 插件式 Web 工作台（宿主壳）

TanStack Router（code-based routes）+ Vite 的纯 SPA 宿主。业务不以「再写一套壳」的方式进来，只走两条轨道：

| 轨道         | 何时组合                                              | 参考实现（examples 仓）                                                                             | 入口                        |
| ------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------- |
| **A domain** | 构建期：源码打进同一份 Vite bundle，路由挂宿主 outlet | [`admin-tanstack`](https://github.com/qdriven/innate-fe-examples/tree/main/examples/admin-tanstack) | `dev --profile admin`       |
| **B iframe** | 运行期：独立 app 嵌在 `/plugins/$id`                  | `web-showcase`（:4003）、`admin-nextjs`（:4012）、`wandesk-ui`（同源静态）                          | `dev --profile iframe-apps` |

选包 / 写接缝 / 空壳 profile 的做法：[profile 打包与独立 domain](../../docs/use-cases/09-profile-packaging-and-independent-domains.md)。域 / iframe 两条轨道的取舍：[apps in shell](../../docs/use-cases/02-apps-in-shell.md) · [domains in shell](../../docs/use-cases/03-domains-in-shell.md)。

## 快速开始

在仓库根：

```bash
pnpm install
pnpm run dev                 # http://localhost:4020 空壳（gen empty --skip-apply + vite）
```

具名 profile 用 `bun innate-fe-cli/src/index.ts dev --profile <name>`。本框架仓的 `plugins.registry.yaml` 只有 `empty`；下表里的具名 profile 在 [examples 仓](https://github.com/qdriven/innate-fe-examples) 的 registry 里，需在该仓检出后运行。

| 命令                        | 打开后能看到                                   | 文档                                                                                                      |
| --------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm run dev`              | 空壳：侧栏「暂无启用插件」，首页无 tile        | [用例 1](../../docs/use-cases/01-empty-shell.md)                                                          |
| `dev --profile admin`       | **Admin** domain（`/admin-tanstack/scenes`）   | [用例 3](../../docs/use-cases/03-domains-in-shell.md)                                                     |
| `dev --profile iframe-apps` | **UI Showcase** + **Wandesk** + **Admin Next** | [用例 2](../../docs/use-cases/02-apps-in-shell.md) · [插件协议](../../packages/plugin-protocol/README.md) |
| `dev --profile apps`        | 上面三个一起：Admin + Showcase + Wandesk       | [用例 4](../../docs/use-cases/04-mixed-apps-and-domains.md)                                               |

domain 不经过壳、只看页面时：`pnpm --filter @innate/domain-admin-tanstack dev:standalone`（:4015）。那是最小 Vite 宿主，没有本壳的顶栏和插件侧栏。

---

## 架构

壳本身不包含业务页面。它只做三件事：选谁进这次运行、画出工作台（侧栏 / 顶栏 / 首页）、把启用的插件接到路由上。

### 仓库里怎么分层

```mermaid
flowchart TB
  yaml["plugins.registry.yaml<br/>这次 build 认谁"]
  cli["innate-fe-cli gen"]
  domains["domains/<id>/<br/>打包面 · 轨道 A"]
  gen["shells/webshell/src/gen/<br/>modules / styles / features / plugins"]
  contract["@innate/web-domain<br/>createWebDomain / collect*"]
  protocol["@innate/plugin-protocol<br/>innate.web-plugin.v1"]
  shell["shells/webshell<br/>AppShell / router / iframe 宿主"]
  apps["apps/*/plugin.json<br/>web-showcase · wandesk-ui"]

  yaml --> cli
  cli --> domains
  cli --> gen
  domains -->|"export webDomain"| contract
  gen -->|"相对路径 import"| shell
  contract --> shell
  apps --> cli
  protocol --> shell
  protocol --> apps
```

依赖方向是单向的：domain / iframe 应用依赖契约，**不依赖壳**。壳通过生成的 `modules.gen.ts` 去 import 打包面。domain 若再 import webshell，会形成循环，独立预览也会把整颗壳拖进去。

| 模块          | 路径                                                         | 职责                                                                   |
| ------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 选包登记      | [`plugins.registry.yaml`](../../plugins.registry.yaml)       | profile：点名哪些 domain / iframe                                      |
| 打包 CLI      | [`innate-fe-cli`](../../innate-fe-cli)                       | copy 打包面（就地包不 copy）、写四个 gen 文件                          |
| 编译期契约    | [`packages/web-domain`](../../packages/web-domain)           | `addRoute` / `addCapability("nav"\|"homeTile")`                        |
| 运行期 iframe | [`packages/plugin-protocol`](../../packages/plugin-protocol) | manifest、origin 白名单、握手信封                                      |
| 打包面        | [`domains/`](../../domains/)                                 | 本次 Vite 能 import 到的 domain 源码；框架仓为空（插件在 examples 仓） |
| 宿主          | 本目录                                                       | 布局、按 flag 派生路由、iframe sandbox                                 |

### 运行时组件

```mermaid
flowchart LR
  subgraph 接缝["src/gen · @generated"]
    modules["modules.gen.ts<br/>webModules"]
    iframes["plugins.gen.ts<br/>packedIframePlugins"]
    packed["site-features.gen.ts<br/>L1 packed = 全 true"]
    styles["styles.gen.css"]
  end

  overlay["site-features.ts<br/>L2 = packed ∪ overlay"]
  registry["buildRegistry()<br/>nav / tiles / enabled*"]
  router["createAppRouter()<br/>collectWebDomainRoutes"]
  ui["AppShell · HomePage · PluginPage"]

  modules --> registry
  iframes --> registry
  packed --> overlay --> registry
  registry --> router
  registry --> ui
  styles --> main["main.tsx 样式顺序:<br/>ui globals → styles.gen → app.css"]
```

三处 UI 消费点只读 `buildRegistry` 的输出，不各自维护一份插件清单：

- 侧栏 / 顶栏徽章 → `shellNavItems`
- 首页卡片 → `shellHomeTiles`
- `/plugins/$pluginId` → `getIframePlugin(id)`

壳的 JSX **不区分**这个导航项来自 domain 还是 iframe，只读 `kind`。domain 的二级侧栏（场景地图、Demo…）由插件自己画，壳没有这份数据。

---

## 工作原理

### 1. 选包 → 接缝 → 页面

```mermaid
flowchart TD
  start["pnpm run dev:* 或 innate-fe-cli dev --profile …"]
  yaml["读 plugins.registry.yaml 的具名 profile"]
  trackA["轨道 A<br/>就地包：不 copy，只写 import<br/>from 包：copy 进 domains/<id>/"]
  trackB["轨道 B<br/>不 copy 源码<br/>把选中的 apps/*/plugin.json 写成 plugins.gen.ts"]
  write["写出 src/gen/<br/>modules · styles · site-features · plugins"]
  vite["Vite 启动 :4020"]
  l2["site-features.ts 合并 L2 overlay"]
  flags{"features[id] === true ?"}
  on["挂路由 / 出现 nav 与 tile"]
  off["不挂。直达 URL → 404 或「插件不存在」"]

  start --> yaml
  yaml --> trackA
  yaml --> trackB
  trackA --> write
  trackB --> write
  write --> vite --> l2 --> flags
  flags -->|是| on
  flags -->|否| off
```

启用判定只有一句：**`features[id] === true`**。未进包的 id 不会出现在 packed 里；overlay 里写未进包 id 是死开关（`verify-flags` 失败）。不要在 `site-features.ts` 手写与插件 1:1 的清单。

空壳特殊：`pnpm run dev` 跑 `innate-fe-cli gen --profile empty --skip-apply`，写出空接缝、**不改** `domains/`。克隆下来就能起。

### 2. 用户点进一个插件

```mermaid
flowchart TD
  click["点侧栏或首页 tile"]
  kind{kind}
  domain["TanStack 导航到 domain 自己的 path<br/>例如 /admin-tanstack/scenes"]
  iframe["导航到壳提供的 /plugins/$id"]
  tree["同一棵 React 树、同一个路由器、同一份主题"]
  host["PluginPage 取 manifest"]
  miss{"登记且 enabled?"}
  err["「插件不存在或未启用」"]
  view["PluginIframeView<br/>sandbox iframe + origin 白名单"]

  click --> kind
  kind -->|domain| domain --> tree
  kind -->|iframe| iframe --> host --> miss
  miss -->|否| err
  miss -->|是| view
```

|             | 轨道 A domain                                                | 轨道 B iframe                                          |
| ----------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| 地址栏      | 插件自己的路径，可深链                                       | 固定 `/plugins/<id>`，内部路由由插件自己处理           |
| React 树    | 与壳同一棵                                                   | 另一个 document                                        |
| 样式 / 主题 | `styles.gen.css` 聚合进宿主；壳上的 `ThemeProvider` 直接覆盖 | 插件自己的页面；壳切主题，里面不跟着变                 |
| 通信        | 无 postMessage，可共享内存（仍禁止反向依赖壳）               | `shell:hello` → `shell:ack`；`targetOrigin` 禁止 `"*"` |

### 3. iframe 握手

握手是可选的。未接入时壳仍然展示页面，只把状态记在辅助文本里，不挡内容。

```mermaid
sequenceDiagram
  autonumber
  box 宿主
    participant Shell as PluginIframeView
  end
  box 插件
    participant Frame as iframe
  end

  Shell->>Frame: 加载 iframeSrc
  Note right of Shell: origin 不在 origins → 不加载

  rect rgb(238, 242, 255)
    Frame-->>Shell: shell:hello
    Note over Shell: origin ∈ 白名单<br/>source === contentWindow
    Shell->>Frame: shell:ack
    Note right of Frame: targetOrigin = event.origin<br/>禁止 "*"
  end

  opt 未接入或超时
    Note over Shell,Frame: 8s 无 hello → timeout（仍展示）
    Note over Shell,Frame: 12s 仍 loading → 提示先启动对方进程
  end
```

| 方向      | 信封                                                        |
| --------- | ----------------------------------------------------------- |
| 插件 → 壳 | `{ source: "innate-plugin", v: 1, channel: "shell:hello" }` |
| 壳 → 插件 | `{ source: "innate-shell", v: 1, channel: "shell:ack" }`    |

静态导入产物用相对路径，`origins` 必须含 `"self"`，运行时展开成 `window.location.origin`。清单来源：`plugins.gen.ts` ∪ `static-manifests.json`（同 id 时静态覆盖 gen）。

### 4. Profile 对照

`plugins.registry.yaml` 里的具名 profile（另有内置 `all`：盘上全部合法 domain + 全部已知 iframe）。**框架仓只有 `empty`**（2026-10-31 示例迁出），下表其余 profile 来自 examples 仓。

| Profile         | domains                           | iframes                                      | 谁用                                       |
| --------------- | --------------------------------- | -------------------------------------------- | ------------------------------------------ |
| `empty`（默认） | 无                                | 无                                           | `pnpm run dev`                             |
| `admin`         | `admin-tanstack`（就地，不 copy） | 无                                           | `dev --profile admin`                      |
| `iframe-apps`   | 无                                | `web-showcase`、`wandesk-ui`、`admin-nextjs` | `dev --profile iframe-apps`                |
| `apps`          | `admin-tanstack`                  | 上面两个 iframe                              | `dev --profile apps`                       |
| `e2e`           | `admin-tanstack`                  | `example-external`（夹具 :5501）             | `test:e2e`；本地也可用 `dev --profile e2e` |

`example-external` 只存在于 `e2e/fixtures/`，给 Playwright 验证消息桥；不是产品插件。线上打开会失败，属预期。

---

## 壳变体（classic / default / sidebar）

壳组件在 `src/components/` 下有三份实现，数据都来自 `registry.shellNavItems`，testid 契约一致（`nav-<id>` / `plugin-count` / `shell-sidebar`），flag 联动测试对三种变体同时生效：

| 文件                    | 导出                                                         | 说明                                                                        |
| ----------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `app-shell-classic.tsx` | `AppShellClassic`                                            | **缺省壳**：两栏可折叠侧栏，插件直接进 sidebar                              |
| `app-shell.tsx`         | `AppShell`（入口）、`AppShellDefault`、`resolveShellVariant` | 三栏壳（显式启用）：w-16 图标 rail + w-64 子菜单，抽取自 web-showcase       |
| `app-shell-sidebar.tsx` | `AppShellSidebar`                                            | 单栏下拉壳（显式启用，issue #45）：应用名图标 + 模块下拉 + 分类菜单，可折叠 |
| `shell-nav.ts`          | `iconFor`、`navTestId`、`buildRail` 等共享助手               | 三份壳共用的导航工具（图标映射 / testid / 分组派生）                        |

### classic 与 default 的差别与合并判断

两个壳建立在同一套 D0 tokens 与 `@innate/ui` primitives 上，**theme 本来就共享**——所以合并不能靠 theme 完成，差异在 L2 壳组合层：

| 维度         | 经典壳                                | 默认三栏壳（抽取自 web-showcase）                                              |
| ------------ | ------------------------------------- | ------------------------------------------------------------------------------ |
| 布局范式     | 两栏：可折叠 w-60 侧栏 + h-14 header  | 三栏：w-16 图标 rail + w-64 子菜单 + h-12 sticky header                        |
| 导航信息架构 | 全量扁平分组列表常驻侧栏              | rail 主菜单（Home + 每个分组）+ 随激活分组切换的上下文子菜单                   |
| 激活态视觉   | `bg-accent` 灰色                      | `bg-primary/10` + `text-primary` 品牌色高亮，`rounded-lg`                      |
| 移动端       | 侧栏 `hidden md:flex`，手机上没有导航 | Sheet 抽屉（rail + 子菜单双栏），导航不丢失                                    |
| 主题         | `ThemeSelector`                       | 同款 `ThemeSelector`；web-showcase 的 theme-editor 是 app 专属 wrapper，不进壳 |

web-showcase 看起来更好，原因在组合层而非 theme：品牌色激活态更醒目、rail + 上下文子菜单的信息架构把常驻视觉噪音降下来、header 更紧凑（h-12 + `tracking-tight`）、移动端保留完整导航。

合并方式：把 showcase 的壳组合**抽取**进 webshell 成为默认壳（导航数据仍来自 registry，不 import showcase 代码——它是 Next.js app，壳组件依赖 `next/link`，只能抽样式与结构、不能抽文件）；经典壳保留为可选变体。

### 如何替换壳

```bash
# 环境变量级：整站切到指定壳（dev / build 都生效）
VITE_SHELL_VARIANT=classic pnpm --filter @innate/webshell dev   # 缺省，两栏侧栏
VITE_SHELL_VARIANT=sidebar pnpm --filter @innate/webshell dev   # 单栏下拉壳

# 代码级：指定子树使用某个壳
<AppShell variant="sidebar">...</AppShell>
```

`resolveShellVariant` 的优先级：显式 `variant` prop > `VITE_SHELL_VARIANT` > 缺省 `classic`（非法值也回落 `classic`）。要新增第四种壳：在 `components/` 下实现新组件，在 `app-shell.tsx` 的 `ShellVariant` 联合类型与分发器里登记即可。

---

## 目录

```
src/
  main.tsx                     # 样式：@innate/ui globals → styles.gen → app.css
  router.tsx                   # createAppRouter：按 enabled features 派生路由树
  components/app-shell.tsx     # 壳入口 + 变体分发（classic / default / sidebar）
  components/app-shell-classic.tsx  # 缺省壳（两栏可折叠侧栏，variant="classic"）
  components/app-shell-sidebar.tsx  # 单栏下拉壳（variant="sidebar"）
  components/shell-nav.ts      # 三份壳共享的导航助手
  components/plugin-iframe-view.tsx  # sandbox iframe + 握手
  pages/home.tsx               # 首页 tiles
  pages/plugin-page.tsx        # /plugins/$pluginId
  plugins/
    registry.ts                # buildRegistry 纯函数 + 默认实例
    site-features.ts           # L2：packed ∪ overlay（不要手写插件清单）
    site-features.overlay.json # L2 overlay（可提交的空对象）
    static-manifests.json      # 静态导入产物登记（gitignore）
    types.ts                   # 再导出 @innate/plugin-protocol
  gen/
    plugins.gen.ts             # @generated — 本 profile 选中的 iframe 清单
    site-features.gen.ts       # @generated L1 packed features
    modules.gen.ts             # @generated — 相对路径 import 打包面
    styles.gen.css             # @generated
e2e/
  fixtures/example-external/   # iframe 夹具（握手）
```

仓库根还有：

- [`plugins.registry.yaml`](../../plugins.registry.yaml) — 选哪些 domain / iframe（框架仓只有 `empty`）
- [`innate-fe-cli`](../../innate-fe-cli) — 仓根打包 / 编排 CLI
- 参考 domain：examples 仓的 [`admin-tanstack`](https://github.com/qdriven/innate-fe-examples/tree/main/examples/admin-tanstack)（就地 domain 的 `from:` 写法见其 registry）

`iframe-manifests.ts` 已退役，iframe 清单只来自 `plugin.json` → `plugins.gen.ts`。

---

## 接入插件

### 轨道 A：domain（构建期）

1. 写 `@innate/domain-<id>`：`src/index.ts` 导出 `webDomain`（`createWebDomain(id).addRoute().addCapability().build()`）。就地开发直接放 `domains/<id>/`。
2. 在 `plugins.registry.yaml` 的某个 profile 里点名 `id`（就地包省略 `from`）。
3. `bun innate-fe-cli/src/index.ts gen --profile <name>` 写接缝。宿主 **不必** 为每个 domain 改 `package.json` 依赖。

### 轨道 B：iframe（运行期）

1. 在 `apps/<id>/` 放 `plugin.json`（`innate.plugin.v1`，`kind: "iframe"`）。
2. yaml `iframes` 选中该 id → `gen` 写入 `plugins.gen.ts`。
3. `origins` 必须包含 `iframeSrc` 的 origin；静态导入用相对路径 + `origins: ["self"]`。
4. 可选握手见上面的时序图。示例（examples 仓）：`web-showcase`（:4003）、`admin-nextjs`（:4012 live）、`wandesk-ui`（静态）；profile `iframe-apps`。新 iframe 的字段清单：[iframe 协议](../../packages/plugin-protocol/README.md)。

### 静态导入 / 准备同源 iframe

```bash
# 已有 dist：直接拷进 public/plugins/<id>/
bun innate-fe-cli/src/index.ts import <id> --from <dist目录> [--name 显示名]

# 按 plugin.json 相对路径 iframeSrc + package.json scripts.build：build 再 import
bun innate-fe-cli/src/index.ts prepare --profile iframe-apps
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui --force
```

产物进 `public/plugins/<id>/`，并登记 `static-manifests.json`。不写死某个 app：换 id 或 profile 即可。

---

## 命令

具名 profile 的实际入口是 `innate-fe-cli dev --profile`：先 gen，再按 `plugin.json` 决定要不要另起 iframe 进程，最后起壳。空壳 `pnpm run dev` 走 `gen --profile empty --skip-apply`。下表 profile 需要在 examples 仓（其 registry 含这些 profile）运行。

```bash
pnpm run dev                                                         # 4020 空壳（gen empty --skip-apply + vite）
bun innate-fe-cli/src/index.ts dev --profile admin             # 4020 + admin-tanstack
bun innate-fe-cli/src/index.ts dev --profile iframe-apps       # 4020 + showcase / wandesk / admin-nextjs
bun innate-fe-cli/src/index.ts dev --profile apps              # 4020 + 三个应用
bun innate-fe-cli/src/index.ts dev --dry-run --profile apps    # 只打印将启动的进程
bun innate-fe-cli/src/index.ts prepare --profile iframe-apps   # 只 build+import 同源静态 iframe
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui         # 只准备指定 id
pnpm --filter @innate/webshell build
pnpm --filter @innate/webshell test
pnpm --filter @innate/webshell test:e2e                              # gen --profile e2e 再 build（e2e profile 在 examples 仓）

bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply
bun innate-fe-cli/src/index.ts gen --check
bun innate-fe-cli/src/index.ts verify-flags
```

具名 profile（`admin` / `iframe-apps` / `apps` / `e2e`）写出的接缝不要提交。默认树保持空接缝。

---

## 部署

见 [docs/deploy.md](docs/deploy.md)。
