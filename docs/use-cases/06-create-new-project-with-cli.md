# UC6 · 用 innate-fe-cli 从零建一个项目

**目标**：拿 innate-fe 的 packages（`@innate/ui`、`@innate/web-domain` 等）做自己的项目。

这个需求有两组自由度，先把它们摊开：

| 维度         | 选项 A                                                                       | 选项 B                                                  |
| ------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------- |
| **代码放哪** | 仓内 / examples 仓（`examples/<id>` / `domains/<id>`），依赖用 `workspace:*` | 仓外（自己的 git 仓库），依赖用私有 registry 发布的版本 |
| **怎么活**   | 独立跑（自己的 dev server，不挂壳）                                          | 集成进壳（当 domain 或 iframe 插件）                    |

四条路都走通：**仓内独立** → **仓内集成** → **仓外独立** → **仓外集成**。

`innate-fe-cli` 在这四条路里扮演的角色不一样：

- **选包与组装**（`gen` / `build` / `assemble` / `all`）——决定这次壳里带哪些插件、产物怎么拼。
- **私有源**（`registry`）——把 `@innate/*` 发到 Verdaccio / GitHub Packages，让仓外项目能装。
- **插件导入**（`import`）——把外部项目的静态产物拉进壳。
- **UI 原语**（`shadcn`）——升级 `@innate/ui` 里的 shadcn 原语。

> ⚠️ **CLI 原先是「选包 + 组装 + 私有源」工具，没有脚手架**——"从零建项目"要手写最小骨架。
> 现在补上了：`innate-fe-cli init <dir>` 能直接生成骨架（见
> [UC11 · 一条龙](11-one-command-setup.md)），本页讲的是**四条路的取舍**与手写骨架的细节。

---

## 前置

```bash
# 1. 仓内开发：装依赖
pnpm install

# 2. CLI 需要 bun
bun -v

# 3. 打包 CLI（可选）
pnpm cli:build:js            # npm 发布 bundle → innate-fe-cli/bin/index.js
pnpm cli:build               # 单文件 binary → 仓库根 bin/innate-fe-cli
```

下文所有 CLI 命令都写成**源码直跑**（`bun innate-fe-cli/src/index.ts ...`），不需要先打包。
装了 `bin/innate-fe-cli` 的话可以替换成 `innate-fe-cli ...`。
消费方项目则是从私有源装 CLI（`innate-fe-cli install`，进 `devDependencies`），
见 [UC5](05-private-registry-and-github-packages.md)。
想把 CLI 装成全局命令 `innate-fe`（`bun build --compile` 单二进制 +
`~/.local/bin`），在任意目录调用本工作区，见
[UC7 · 全局安装 CLI](07-global-cli-anywhere.md)。

---

## 第 0 步：先定轨道

`innate-fe-cli` 只认两种插件形态，选错了后面全是白工：

|          | 轨道 A · domain                                                       | 轨道 B · iframe                                                |
| -------- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| 运行时   | 与壳同一棵 React 树、同一路由器                                       | 自带打包器的独立 app                                           |
| 进壳方式 | 源码打进宿主包                                                        | 壳在 `/plugins/<id>` 嵌 iframe                                 |
| 硬条件   | 包名以 `@innate/domain-` 开头 + `src/index.ts` 存在且导出 `webDomain` | 根目录有 `plugin.json`（`innate.plugin.v1`，`kind: "iframe"`） |
| 独立开发 | 自带 `dev:standalone`（Vite 单独跑）                                  | 自带 dev server（Next.js 等）                                  |
| 适合     | 要和壳共享路由 / 状态 / 设计语言                                      | 要独立发布、独立技术栈                                         |

**先判轨道，再动手。** 判错了的代价：domain 想独立发布 → 做不到（源码进宿主包）；iframe 想共享壳的状态 → 做不到（跨 iframe 受同源策略限制）。

---

## 路线 A · 仓内新建（推荐起点）

仓内开发用 `workspace:*` 依赖，**改 `@innate/ui` 立刻在项目里生效**，不用发版。绝大多数业务项目应该从这里开始。

### A1 · 选位置

| 位置            | 什么时候用                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `examples/<id>` | **推荐**。源码在 examples 仓（innate-fe-examples），`plugins.registry.yaml` 用 `from: examples/<id>` 引用；`domains/` 只是打包面（生成物，gitignore） |
| `domains/<id>`  | 就地 domain：不写 `from`，源码直接住在打包面里。改动直接进包，但没有"源码 vs 打包面"的隔离                                                            |

> 现成的参考插件都在 examples 仓（innate-fe-examples），profile 里的 `from` 指向 `examples/<id>`（在 examples 仓里）。照这个约定走。

### A2 · 建 domain 骨架

最小可用骨架（照抄 `examples/awesome`）：

```
examples/my-domain/
├── package.json      # 名字必须是 @innate/domain-my-domain
├── plugin.json       # 协议 innate.plugin.v1，kind: "domain"
├── tsconfig.json
├── vite.standalone.config.ts   # 独立开发用
└── src/
    ├── index.ts      # 必须导出 webDomain
    ├── web-domain.tsx # 路由与能力声明
    ├── globals.css   # 可选：进样式聚合
    └── standalone/   # 可选：独立开发入口
    ├── index.html
    └── main.tsx
```

**`package.json` 的三个硬条件**（`gen` 的 `scanDomains` 会逐条校验，不满足直接跳过你的包）：

```json
{
  "name": "@innate/domain-my-domain",
  "version": "0.1.0",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "pluginOrder": 20,
  "exports": {
    ".": "./src/index.ts",
    "./globals.css": "./src/globals.css"
  },
  "dependencies": {
    "@innate/ui": "workspace:*",
    "@innate/web-domain": "workspace:*",
    "@tanstack/react-router": "^1.132.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "peerDependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}
```

| 字段                             | 为什么                         | 不满足的后果                                      |
| -------------------------------- | ------------------------------ | ------------------------------------------------- |
| `name` 以 `@innate/domain-` 开头 | domain id 从包名去前缀得到     | `gen` 跳过：`包名 xxx 不以 @innate/domain- 开头`  |
| `src/index.ts` 存在              | 接缝从这里 import              | `gen` 跳过：`缺少 src/index.ts（webDomain 出口）` |
| `exports` 含 `"./globals.css"`   | 决定是否进样式聚合             | 不含 → 你的样式不进 `styles.gen.css`              |
| `pluginOrder`                    | 聚合顺序（小者靠前，缺省 100） | 只是排序，无校验                                  |

**`plugin.json`**——外观的唯一事实源，壳侧栏只读它：

```json
{
  "protocol": "innate.plugin.v1",
  "id": "my-domain",
  "kind": "domain",
  "category": "admin",
  "version": "0.1.0",
  "name": "我的 Domain",
  "entry": "src/index.ts",
  "styles": "src/globals.css",
  "order": 20,
  "ui": {
    "nav": {
      "label": "我的 Domain",
      "path": "/my-domain",
      "icon": "LayoutDashboard",
      "order": 20
    },
    "homeTile": {
      "title": "我的 Domain",
      "description": "一句话说明",
      "path": "/my-domain"
    }
  }
}
```

**`src/index.ts`**——接缝只认这一个出口：

```ts
export { webDomain } from "./web-domain"
```

**`src/web-domain.tsx`**——声明路由与能力：

```tsx
import { createRoute } from "@tanstack/react-router"
import type { AnyRoute } from "@tanstack/react-router"
import { createWebDomain } from "@innate/web-domain"

export const webDomain = createWebDomain("my-domain")
  .addRoute("app", (parent: AnyRoute) =>
    createRoute({
      getParentRoute: () => parent,
      id: "_my-domain",
      path: "/my-domain",
      component: () => <div>hello</div>,
    })
  )
  .addCapability("navItems", [
    { label: "我的 Domain", path: "/my-domain", icon: "LayoutDashboard" },
  ])
  .addCapability("homeTile", {
    title: "我的 Domain",
    description: "一句话说明",
    path: "/my-domain",
  })
  .build()
```

`createWebDomain` 的规则（`@innate/web-domain`）：

- id 必须匹配 `/^[a-z][a-z0-9-]*$/`（小写开头 + 连字符），否则抛 `WebDomainError`
- outlet 只能用 `app` 或 `admin`（`OUTLETS` 常量），传别的直接抛错
- 路由工厂拿到的是**宿主注入的布局路由**，你只管挂自己的子路由
- 能力用 `addCapability(key, value)` 显式协商，宿主不猜插件想要什么

### A3 · 独立开发（不挂壳）

domain 轨道在仓内可以单独跑。给 `package.json` 加脚本，参考 `examples/awesome`：

```json
"scripts": {
  "dev:standalone": "vite --config vite.standalone.config.ts",
  "build:standalone": "vite build --config vite.standalone.config.ts"
}
```

```bash
pnpm --filter @innate/domain-my-domain dev:standalone
```

`vite.standalone.config.ts` 要点：独立入口指向 `src/standalone/index.html`，alias 指向 `src/`，并把 `@innate/ui` 的 `globals.css` 一起引进来（否则没有设计语言）。

### A4 · 集成进壳

**第一步：登记 profile。** 编辑 `plugins.registry.yaml`：

```yaml
profiles:
  my-profile:
    domains:
      - id: my-domain
        from: examples/my-domain
    iframes: []
```

**第二步：生成接缝。**

```bash
bun innate-fe-cli/src/index.ts gen --profile my-profile
```

`gen` 会：把 `examples/my-domain` 复制进 `domains/my-domain`（打包面）→ 自动补依赖链接（跑全量 `pnpm install`）→ 写 4 个接缝文件。

**第三步：起壳。**

```bash
bun innate-fe-cli/src/index.ts dev --profile my-profile
```

或者在根 `package.json` 加个便捷脚本（和 `dev:domain-one` 一个套路）：

```json
"dev:my-domain": "bun innate-fe-cli/src/index.ts dev --profile my-profile"
```

**第四步：验证。**

```bash
# 接缝里有没有你的 domain
bun innate-fe-cli/src/index.ts scan --profile my-profile

# 开关与打包面是否一致（防止"死开关"）
bun innate-fe-cli/src/index.ts verify-flags --profile my-profile

# 接缝与 yaml 对账
bun innate-fe-cli/src/index.ts gen --check --profile my-profile
```

### A5 · 做成 iframe 插件（另一种仓内形态）

如果你的项目是 Next.js 等自带打包器的 app，就走轨道 B：

**`plugin.json`（`innate.plugin.v1`）**：

```json
{
  "protocol": "innate.plugin.v1",
  "id": "my-app",
  "kind": "iframe",
  "category": "apps",
  "version": "0.1.0",
  "name": "我的 App",
  "runtime": "iframe",
  "iframeSrc": "http://localhost:4099/",
  "origins": ["http://localhost:4099"],
  "ui": { "nav": { "label": "我的 App", "icon": "LayoutGrid", "order": 40 } }
}
```

**两种进壳方式**：

| 方式                                            | 命令                                                       | 适用                                    |
| ----------------------------------------------- | ---------------------------------------------------------- | --------------------------------------- |
| **本机 dev**（`iframeSrc` 指 `localhost`）      | profile 里 `from: examples/my-app`，然后 `dev --profile X` | 开发中，壳起 iframe 指向你的 dev server |
| **同源静态**（产物拷进 `public/plugins/<id>/`） | `prepare --profile X`（构建产物）或 `import`（外部产物）   | 交付态，一个端口搞定                    |

profile 写法：

```yaml
my-iframe:
  domains: []
  iframes:
    - id: my-app
      from: examples/my-app
```

---

## 路线 B · 仓外新建（消费发布版 @innate/*）

项目在**自己的 git 仓库**里，依赖从私有 registry 拉。这条路的意义是：innate-fe 的 UI 能力对**仓外团队**开放。

### B0 · 先认清哪些包发得出去

`registry publish` 的挑选规则（`discoverPublishablePackages`）：`packages/` 下、`name` 以 `@innate/` 开头、且 `private !== true`。

| 包                                                      | 能发布？           | 说明                                          |
| ------------------------------------------------------- | ------------------ | --------------------------------------------- |
| `@innate/ui`                                            | ✅                 | 唯一的 primitive 来源，外部项目最常要的就是它 |
| `@innate/web-domain`                                    | ✅                 | domain 契约，做轨道 A 才需要                  |
| `@innate/admin-composites`                              | ❌ `private: true` | 页壳 / 表格 / 图表，只能仓内用                |
| `@innate/plugin-protocol`                               | ❌ `private: true` | 清单解析，仓外项目要自己写 `plugin.json`      |
| `@innate/scene-specs` / `scene-catalog` / `scene-mocks` | ❌ `private: true` | 场景资产                                      |

> **这是路线 B 最大的限制**：仓外项目能装的主要是 `@innate/ui`。
> 需要 `admin-composites` 这类 L2 组合件，就得走路线 A（仓内），或者先把包从 `private: true` 改掉再发布。

### B1 · 起本地私有 registry

```bash
bun innate-fe-cli/src/index.ts registry setup     # 生成全局 config.yaml
bun innate-fe-cli/src/index.ts registry start     # 后台起 Verdaccio（4873），自动注册本机账号
bun innate-fe-cli/src/index.ts registry status    # 看进程、端口归属 + ping
```

Verdaccio 是**本地全局**服务：所有检出共用同一个实例，状态放在系统级用户目录
`~/.innate-fe-cli/verdaccio/`。端口上已经有别的检出的 Verdaccio 时，`start` 会先停掉它、
由全局实例接管（旧实例的 storage/htpasswd 会先并进全局目录），所以换目录跑也不会
出现「token 对不上账号」的 401。

团队共用时改成监听 `0.0.0.0`，用机器 IP 访问：

```bash
bun innate-fe-cli/src/index.ts registry start --host 0.0.0.0 --port 4873
```

停掉：`bun innate-fe-cli/src/index.ts registry stop`

### B2 · 发布 @innate/*

```bash
# 先干跑一遍，看发布顺序（拓扑序：被依赖的先发）
bun innate-fe-cli/src/index.ts registry publish --dry-run

# 真发
bun innate-fe-cli/src/index.ts registry publish
```

发 GitHub Packages：

```bash
$env:NPM_TOKEN = "<你的 PAT>"   # macOS/Linux: export NPM_TOKEN=...
bun innate-fe-cli/src/index.ts registry publish --url https://npm.pkg.github.com
```

细节见 [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md)。

### B3 · 新项目接入私有源

```bash
mkdir my-new-app && cd my-new-app

# 写 .npmrc：@innate 作用域 → 私有 registry
bun <仓库路径>/innate-fe-cli/src/index.ts registry init .

# 装包
pnpm add @innate/ui
pnpm add @innate/web-domain   # 做 domain 轨道才需要
```

`registry init` 写的 `.npmrc` 长这样：

```
@innate:registry=http://127.0.0.1:4873/
```

远端私有库会多一行 **占位**（真实 token 走环境变量，不落进会被提交的文件）：

```
@innate:registry=https://npm.pkg.github.com/
//npm.pkg.github.com/:_authToken=${NPM_TOKEN}
```

新项目里没有任何「基础仓路径」——消费方只认「registry 地址 + 版本范围 + lockfile」。
以后要跟进源上的新版本，用纯消费方模式刷新（**不需要基础仓检出**）：

```bash
innate-fe-cli install --refresh   # 把 @innate/* 刷到 registry 最新版本
```

### B4 · 独立开发

新项目就是一个普通前端工程，配好 `@innate/ui` 的 Tailwind 入口即可：

```css
/* app.css */
@import "@innate/ui/globals.css";
```

```ts
import { Button } from "@innate/ui"

export function App() {
  return <Button>开始</Button>
}
```

`@innate/ui` 的原语清单看 `packages/ui/src/index.ts`（导出清单就是事实源）。

### B5 · 集成回壳

仓外项目想被壳看到，做成**静态 iframe 插件**：

```bash
# 1. 项目先构建出纯静态产物（根目录有 index.html）
pnpm build

# 2. 导入壳（本地目录）
bun innate-fe-cli/src/index.ts import my-app --from ../my-new-app/dist
```

`import` 做四件事：校验产物（根有 `index.html`、无 symlink、无路径逃逸）→ 拷到 `public/plugins/my-app/` → 原子替换（旧的先挪 `.trash`）→ 在 `shells/webshell/src/plugins/static-manifests.json` 登记 `runtime: "iframe"` + `origins: ["self"]`。

从 git 仓库导入（远端默认拒绝执行任何 install/build，要显式 `--trust-source`）：

```bash
bun innate-fe-cli/src/index.ts import my-app --from https://github.com/acme/my-app.git --trust-source
```

没给 `--build-command` 时，CLI 在 clone 里按 `dist-standalone` → `dist` → `build` → `out` → `static` 顺序找预构建目录。

移除：

```bash
bun innate-fe-cli/src/index.ts import --remove --from my-app
```

---

## 一条龙：`all`

选包 → 准备静态产物 → 构建 → 组装成可部署目录，一条命令跑完：

```bash
bun innate-fe-cli/src/index.ts all --profile my-profile
```

依次执行 `scan` → `gen` → `prepare` → `build` → `assemble`，产物落在 `deploy/`：

```
deploy/
├── index.html + assets/   # 壳
├── plugins/               # 静态 iframe 插件
├── domains/<id>/          # --bundle-domains 时带 domain standalone 产物
└── manifest.json          # generatedAt / gitHead / domains / staticPlugins
```

一个端口预览：

```bash
bun innate-fe-cli/src/index.ts preview --profile my-profile   # http://localhost:4173
```

`--with-standalone` 会额外构建各 domain 的 `dist-standalone` 并打进 `deploy/domains/`。

---

## 验证清单

新项目接进体系后，逐条过：

```bash
# 1. 壳侧看得到
bun innate-fe-cli/src/index.ts scan --profile my-profile
#    → 打包面 domain 列表里应该有你的 id

# 2. 开关不打架（防止死开关：flag 有但插件没进包）
bun innate-fe-cli/src/index.ts verify-flags --profile my-profile
#    → ✔ flags 与打包面一致

# 3. 接缝与 yaml 对账
bun innate-fe-cli/src/index.ts gen --check --profile my-profile
#    → check 通过

# 4. 能构建
bun innate-fe-cli/src/index.ts build --profile my-profile

# 5. 复位回空壳接缝（入库只允许空壳接缝）
bun innate-fe-cli/src/index.ts gen --profile empty
```

全仓门禁：

```bash
pnpm ci:check
```

---

## 常见坑

| 现象                                                              | 原因                                                                            | 处理                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `gen` 跳过我的包，说"不以 @innate/domain- 开头"                   | 包名没按约定                                                                    | 改成 `@innate/domain-<id>`                                                                           |
| `gen` 跳过我的包，说"缺少 src/index.ts"                           | 接缝要 import 这个出口                                                          | 建 `src/index.ts` 并 `export { webDomain } from "./web-domain"`                                      |
| domain 在壳里没样式                                               | `exports` 里没有 `"./globals.css"`                                              | 补上，并确认 `src/globals.css` 存在                                                                  |
| 侧栏没入口                                                        | `plugin.json` 的 `ui.nav` 没写，或 `addCapability("navItems")` 没注册           | 两边都要有；`plugin.json` 是外观事实源                                                               |
| 路由挂载报错"未知 outlet"                                         | 用了 `app` / `admin` 之外的 outlet                                              | 只能用 `OUTLETS` 里列的两个                                                                          |
| `pnpm install` 报 `ERR_PNPM_IGNORED_BUILDS`                       | pnpm 12 的供应链策略拦了新包的构建脚本                                          | 在 `pnpm-workspace.yaml` 的 `allowBuilds` 里显式批准                                                 |
| 补依赖后其它包 `tsc` 全崩                                         | 用了 `pnpm install --filter`（部分安装会把虚拟存储裁剪）                        | 用**全量** `pnpm install`                                                                            |
| 仓外项目 `pnpm add @innate/ui` 说 404                             | 私有 registry 没起，或 `.npmrc` 没写                                            | `registry status` 看状态；`registry init <项目目录>` 重写 `.npmrc`                                   |
| 私有源发布报 401（bad username/password）                         | 机器上跑着多份私有源，用了旧检出的 token                                        | `registry start` 会把端口交给本地全局实例；旧实例用 `registry migrate --from <旧 .verdaccio>` 并进来 |
| `install` 发布的不是刚改的那棵树                                  | 全局 `feRoot` 指针还指着另一份旧检出                                            | `innate-fe-cli fe-root set <正确的检出>`；或在正确的检出目录里跑                                     |
| 仓外项目装了 `@innate/ui` 但用不了组合件                          | `admin-composites` / `plugin-protocol` / `scene-*` 是 `private: true`，发不出去 | 走路线 A，或先放开 `private` 再发布                                                                  |
| `import` 报"拒绝远端源"                                           | git 源默认不信任                                                                | 加 `--trust-source`（会 clone，可能执行构建）                                                        |
| `import` 报"clone 内未找到预构建静态目录"                         | 仓库里没有构建产物                                                              | 加 `--build-command "pnpm build"`，或传本地产物目录                                                  |
| `import` 报"产物根缺少 index.html"                                | 产物不是纯静态（根目录没有 index.html）                                         | 换产物目录，或用 `prepare`                                                                           |
| 改了 domain 源码但壳里没变化                                      | 改动在 `domains/`（打包面）而不是 `examples/`                                   | 源码改 `examples/<id>`，重新 `gen`                                                                   |
| `gen` 之后 `pnpm typecheck` 报找不到模块                          | 打包面新成员没链上依赖                                                          | `gen` 会自动跑全量 `pnpm install`；确认没被中断                                                      |
| `pnpm install --frozen-lockfile` 报 lockfile 与 package.json 不符 | 打包面被记进了 lockfile（`domains/*` importer）                                 | 跑 `gen --profile empty`，它会 `pnpm install` 把 importer 摘掉；`pnpm ci:check` 会拦这个问题         |

---

## 命令速查

```bash
# 选包与组装
innate-fe-cli scan --profile <p>            # 看这次带哪些插件
innate-fe-cli gen --profile <p>             # 写接缝 + 组装打包面
innate-fe-cli gen --check --profile <p>     # 接缝 ↔ yaml 对账
innate-fe-cli dev --profile <p>             # 起壳（+ 该起的 iframe 进程）
innate-fe-cli prepare --profile <p>         # 备静态 iframe 产物
innate-fe-cli build --profile <p>           # 构建壳
innate-fe-cli preview --profile <p>         # 预览产物（:4173）
innate-fe-cli assemble --profile <p>        # 组装 deploy/
innate-fe-cli all --profile <p>             # 一条龙
innate-fe-cli verify-flags --profile <p>    # 死开关检测

# 私有源
innate-fe-cli registry setup | start | stop | status
innate-fe-cli registry publish [--only ui] [--bump patch] [--url <registry>]
innate-fe-cli registry migrate --from <旧 .verdaccio>   # 旧私有源并进全局目录
innate-fe-cli registry init <消费方目录>     # 写消费方 .npmrc
innate-fe-cli fe-root show | set <dir> | unset            # 基础仓指针（全局）
innate-fe-cli install [--refresh | --no-publish | --bump patch]  # 消费方接入；--refresh/--no-publish 不需要基础仓

# 插件导入
innate-fe-cli import <id> --from <dir|git-url> [--trust-source] [--build-command cmd]
innate-fe-cli import --remove --from <id>

# UI 原语
innate-fe-cli shadcn diff | update | add <name>
```

---

## 相关

- [03-domains-in-shell.md](./03-domains-in-shell.md) —— domain 进壳的完整流程
- [02-apps-in-shell.md](./02-apps-in-shell.md) —— iframe app 进壳的完整流程
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 私有源细节（Verdaccio / GitHub Packages）
- [packages/web-domain/src/index.ts](../../packages/web-domain/src/index.ts) —— domain 契约源码
- [examples/awesome](https://github.com/qdriven/innate-fe-examples/tree/main/examples/awesome) —— 最小 domain 参考实现
- [examples/skel-lean-ui](https://github.com/qdriven/innate-fe-examples/tree/main/examples/skel-lean-ui) —— 独立 app（不挂壳）参考实现
