# Innate FE Base

前端基础仓：**空壳工作台 + 可插拔业务 + 共享 UI / 场景资产**，放在同一个 pnpm monorepo 里。

默认跑起来是一个什么业务都没有的 Web Shell。业务以插件进来：TanStack 源码打进壳（domain），Next.js 或独立 app 嵌进 iframe。组件、主题、ToB 场景规范是跨 app 共享的，不在每个应用里再拷一份。

> **示例应用已迁出**：`examples/*` 现住在独立仓 [innate-fe-examples](https://github.com/qdriven/innate-fe-examples)。本仓现在只是空壳 base + `@innate/*` 包 + CLI；要看参考实现、跑完整 showcase，去 examples 仓（构建依赖本框架）。本仓也可经参考 registry 把该仓克隆到本地（`pnpm clone:reference`），再跑 `orders` profile（见 [docs/use-cases/10-reference-registry.md](docs/use-cases/10-reference-registry.md)）。本机已有并列检出的 examples 仓时，可以用目录联接（junction）把它接到仓根 `innate-fe-examples/` 位置，不必重复克隆——见[快速开始](#本机并列检出用-junction-代替克隆可选)。

## 这个仓库能做什么

| 你要…                        | 怎么用本仓库                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| 搭一个可插拔的 Web 工作台    | `shells/webshell`：侧栏、首页卡片、路由出口、iframe 宿主都在壳里；业务只声明自己                 |
| 把已有 TanStack 页面挂进壳   | 做成 `domains/<id>`，`export { webDomain }`，yaml 里点名，不必改壳源码（现成实现在 examples 仓） |
| 把 Next.js / 独立站点嵌进壳  | 放 `plugin.json` 走 iframe 轨道：新插件落 `apps/<id>/`，examples 仓里有现成参考                  |
| 做管理后台页面               | 7 个基准 ToB 场景（列表、详情、审批、报表向导…）有规范、mock、TanStack / Next 两套对照实现       |
| 统一按钮、表格、主题         | 只用 `@innate/ui`；换主题改一处，同 document 内的壳和 domain 一起变                              |
| 按这次 build 决定带哪些应用  | `plugins.registry.yaml` 的 profile（空壳 / 单插件 / 混合）                                       |
| 打成一份静态站、一个端口预览 | `innate-fe-cli all --profile apps` → `preview`（具名 profile 在 examples 仓）                    |

> 集成怎么用（空壳、iframe app、domain、混合、私有仓库）见 [`docs/use-cases/`](docs/use-cases/)。

## 技术栈与架构

### 技术栈

| 层              | 技术                                              | 说明                                                                        |
| --------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| Monorepo        | pnpm workspace                                    | 单一依赖树，package 之间用 workspace 协议                                   |
| 宿主壳          | React 18 + TanStack Router + Vite SPA             | `shells/webshell`，端口 4020                                                |
| Domain 契约     | `@innate/web-domain`                              | `createWebDomain` 声明路由与 capability，peer 只有 `@tanstack/react-router` |
| Iframe 协议     | `@innate/plugin-protocol`                         | `innate.web-plugin.v1`，`shell:hello` / `shell:ack` 握手                    |
| UI 组件库       | `@innate/ui`                                      | shadcn/ui + Tailwind CSS v4 + Base UI，全仓唯一 primitive 来源              |
| AI 工作台组合件 | `@innate/ai-ui`                                   | Dock、工具面板、工作台外框、输入框等 L2 组合件，纯界面、不带路由与数据      |
| 场景资产        | `scene-specs` / `scene-catalog` / `scene-mocks`   | 7 个 ToB 场景规范、catalog 导航与文档加载、typed mock 数据                  |
| 打包 CLI        | `innate-fe-cli`（Bun，仓根目录）                  | 选包 / gen / dev / prepare / 静态打包 / 私有 registry，可编译成单文件       |
| 质量工具        | oxlint / oxfmt / TypeScript / Vitest / Playwright | 根 `pnpm ci:check` 是门禁；Playwright e2e 随 examples 仓跑                  |

### 架构：两条轨道进同一个壳

```text
plugins.registry.yaml          选这次 build 认谁
          │
          ▼
innate-fe-cli gen              copy + 写接缝
          │
    ┌─────┴─────┐
    ▼           ▼
domains/<id>/   shells/webshell/src/gen/
（轨道 A）       modules / styles / features / plugins
    │               │
    │ webDomain     │ import 打包面
    ▼               ▼
@innate/web-domain ◄── shells/webshell
                       AppShell / router / iframe 宿主
                          ▲
                          │ innate.web-plugin.v1
                @innate/plugin-protocol
                          ▲
                          │ plugin.json
              innate-fe-examples: web-showcase · wandesk-ui
```

- **轨道 A（domain）**：构建期组合。源码进 `domains/`，Vite 打进宿主包，路由挂宿主 outlet。同 React 树、同路由器、同主题。适合 TanStack / Vite 业务。
- **轨道 B（iframe）**：运行期组合。独立 app 自己跑，壳在 `/plugins/$id` 嵌 iframe。适合 Next.js 等自带打包器的应用。

### UI 分层

```text
Apps / domains
    │  组装路由、装数据
    ▼
L3  scene-*               场景规范（7 个 ToB 场景）、catalog、mocks
L2  admin-composites      页壳、表格、图表、spec 导航
L2  ai-ui                 AI 工作台组合件：Dock、工具面板、外框、输入框
L1  @innate/ui           无业务语义的 primitive（含 AI Elements）
D0  globals.css + themes 语义 token 与主题变量
```

依赖只向下：App → L2/L3 → L1 → D0。package 不得 import 具体 app 的路由或业务服务。

## 主要特点

- **空壳可克隆即跑。** `pnpm run dev` 写空接缝、不改 `domains/`（CLI 就位后）。业务进包靠具名 profile，默认树保持干净。
- **两条轨道，不逼迁栈。** TanStack 与壳共用路由器和 React 树（深链、主题直接覆盖）；Next.js 等自带打包器的应用继续自己跑，壳只嵌页面。
- **业务不依赖壳。** domain 只依赖 `@innate/web-domain`；iframe 只依赖 `@innate/plugin-protocol`。壳通过生成的 `src/gen/` 去 import 打包面，避免循环依赖，domain 也能独立预览。
- **选包与开关分层。** yaml profile 决定这次进谁（L1）；overlay / 环境变量只遮罩已进包的 id（L2）。未进包的开关是死的，`verify-flags` 会拦住。
- **UI 只有一份。** primitive 只在 `@innate/ui`；app 不得新建 `components/ui/` 拷贝。token 在 `globals.css`，切换入口是共享 `ThemeSelector`。
- **壳可替换。** 缺省是经典两栏壳（插件直接进侧栏）；三栏壳（图标 rail + 上下文子菜单，抽取自 web-showcase）与单栏下拉壳（应用名图标 + 模块下拉 + 分类菜单）是可选变体，`VITE_SHELL_VARIANT=default / sidebar` 或 `<AppShell variant=…>` 切换。详见 [shells/webshell/README.md](shells/webshell/README.md)。
- **场景是规范，不是复制页面。** `scene-specs` 写「这个业务页该长什么样」；catalog / mocks / composites 给导航和积木；examples 仓的 `admin-tanstack`（TanStack domain）与 `web-showcase`（Next.js iframe）证明同一套资产能挂不同框架。

## 快速开始

环境要求：Node.js >= 20，pnpm（仓库 `package.json` 的 `packageManager` 字段声明了所需版本）；走 CLI 的命令还需要 Bun。

### 首次克隆：运行初始化脚本

初始化脚本会检测环境、安装依赖，并**持久化 pnpm 环境变量到你的 shell profile**，让后续直接运行 `pnpm install` 也能正常工作。

```bash
bun scripts/init.ts
```

脚本会写入以下环境变量（跨平台通用）：

| 环境变量                 | 值              | 作用                                                                 |
| ------------------------ | --------------- | -------------------------------------------------------------------- |
| `pnpm_config_store_dir`  | `~/.pnpm-store` | 指定 pnpm store 路径，避免项目盘与用户盘不同时 pnpm 在盘根创建 store |
| `pnpm_config_pm_on_fail` | `ignore`        | 跳过 packageManager 版本自动切换的下载步骤                           |

> **为什么不用 `.npmrc`？** pnpm 11+ 出于安全考虑，不允许项目 `.npmrc` 设置 `store-dir` 和 `pm-on-fail`（防止恶意项目重定向用户的 store 或绕过版本检查）。因此只能通过环境变量设置。

### 后续使用

环境变量持久化后，直接运行即可：

```bash
pnpm install
pnpm run dev                 # http://localhost:4020 空壳（默认 profile = empty）
pnpm docs:dev                # 文档站预览 http://localhost:3000
```

本仓默认树只有空壳。带业务插件（壳 + domain / iframe）的预览、单应用独立预览，都在 examples 仓跑（构建依赖本框架）：

```bash
# 在 innate-fe-examples 仓
pnpm --filter @innate/web-showcase dev          # http://localhost:4003（不经过壳）
pnpm --filter @innate/domain-admin-tanstack dev:standalone   # http://localhost:4015
```

如果不想运行初始化脚本，也可以手动在 shell profile 中添加上述环境变量（Windows 用 `setx` 写用户级永久变量，POSIX 写入 rc 文件）。

具名 profile 实际走 `bun innate-fe-cli/src/index.ts dev --profile <name>`；每条命令对应哪条路径、预期看到什么，见 [`docs/use-cases/`](docs/use-cases/)。examples 仓的 [`plugins.registry.yaml`](https://github.com/qdriven/innate-fe-examples/blob/main/plugins.registry.yaml) 保留了全部业务具名 profile（domain / iframe / mixed）；本仓自带 `empty`（空壳）、`orders`（参考 registry 场景测试，源在 gitignored 的克隆目录里），以及三个消费并列检出的 `examples-*` profile（见下）。

### 本机并列检出：用 junction 代替克隆（可选）

本机已有 examples 仓的并列检出（如 `D:\innate-workspace\apps\innate-fe-examples`）时，用目录联接把它接到仓根 `innate-fe-examples/` 标准位置，`clone-reference.mjs` 识别 origin 匹配会直接跳过（不必重复克隆），`orders` 与 `examples-*` profile 直接消费这份源码——本机改 examples 立即生效：

```powershell
# PowerShell（Windows junction，不需要管理员权限）
New-Item -ItemType Junction -Path <框架仓根>\innate-fe-examples -Target <examples 仓检出>
```

> **不要把软链/junction 放进 `domains/`**：`domains/*` 是 pnpm workspace 成员且是 `gen` 复制出来的打包面，CLI 会主动拆除链接（链接会让 `pnpm install --frozen-lockfile` 把 `workspace:*` 判成 outdated，CI 必挂）。`domains/` 里出现的 domain 一律是 `gen` 从 `from:` 复制进来的产物。

### examples-* profile：全部示例挂进框架壳

`plugins.registry.yaml` 里还有三个 profile，源码路径指向 `innate-fe-examples/`（junction 或克隆皆可，CI 上由 `pnpm ci:check` 自动克隆）：

| profile            | 内容                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `examples-domains` | 5 个 domain 示例（admin-tanstack / order-admin / making / awesome / sqlite-admin），`gen` 后它们出现在 `domains/` |
| `examples-iframes` | 2 个静态 iframe（web-showcase / wandesk-ui），`prepare` 后挂在 `/plugins/<id>/`                                   |
| `examples-all`     | 上面两者的大满贯（5 domain + 2 iframe）                                                                           |

```bash
# 5 个 domain 全进 domains/ 并起壳
bun innate-fe-cli/src/index.ts dev --profile examples-domains

# 静态 iframe 产物（public/plugins/<id>/ 已存在时跳过，--force 重建）
bun innate-fe-cli/src/index.ts prepare --profile examples-iframes --force

# 大满贯：先 gen（domain 进打包面）再起壳，iframe 走静态产物
bun innate-fe-cli/src/index.ts dev --profile examples-all
```

不想记命令的话，用 profile 选择器（等价入口，支持全部 profile）：

```bash
pnpm profiles                  # TUI：方向键选 profile → 选动作（dev / gen / prepare / dry-run）
pnpm profiles examples-domains # 直接 dev
pnpm profiles examples-all --dry-run
pnpm profiles --list           # 列出全部 profile 与内容摘要
pnpm profiles --reset          # 还原空壳（= gen --profile empty）
```

iframe 条目显式写了 `buildCommand: pnpm build`（在插件目录执行）——缺省的 `pnpm --filter <包名> build` 以框架仓为 workspace 根，解析不到 examples 仓的包。

`skel-lean-ui` / `admin-nextjs` 是 live iframe（要自己的 server），不进静态 profile；先在 examples 仓起服务，再临时挂壳：

```bash
bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply \
  --plugin-file <examples仓>/examples/skel-lean-ui/plugin.json
```

跑完具名 profile 提交前要还原空壳树（lockfile 会临时多出 `domains/*` importer）：

```bash
bun innate-fe-cli/src/index.ts gen --profile empty
git checkout -- pnpm-lock.yaml
pnpm install --frozen-lockfile
```

## 文档导航

### 文档站（docmd）

`docs/` 目录用 [docmd](https://docmd.io) 编译成静态文档站：

```bash
pnpm docs:dev                # 本地预览 http://localhost:3000（热更新）
pnpm docs:build              # 产出静态站到 ./docs-site（已 gitignore）
pnpm exec docmd validate     # 校验文档内部链接
```

配置在 [`docmd.config.json`](docmd.config.json)（`src: ./docs`，`out: ./docs-site`）。导航由目录结构自动生成，无需手写站点配置；构建还会顺带产出 `llms.txt` / `llms-full.txt`（给 LLM 读）与全文检索索引。

### 文档清单

仓内现存的说明文档。旧的 `docs/` 归档（modules / usage / use-cases / context）与 `packages/skills-kit/skills-archive/` 已于 2026-10-20 删除（skills-kit 包本身已于 2026-11-11 拆除，技能迁仓根 `skills/`）；use case 文档已按新布局重写到 `docs/use-cases/`。

| 目标                                | 文档                                                                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **集成怎么用（4 个 use case）**     | [空壳](docs/use-cases/01-empty-shell.md) · [iframe app](docs/use-cases/02-apps-in-shell.md) · [domain](docs/use-cases/03-domains-in-shell.md) · [混合](docs/use-cases/04-mixed-apps-and-domains.md) |
| **私有仓库怎么用**                  | [本地 registry 与 GitHub Packages](docs/use-cases/05-private-registry-and-github-packages.md)                                                                                                       |
| **从零建一个新项目**                | [用 innate-fe-cli 建项目](docs/use-cases/06-create-new-project-with-cli.md)                                                                                                                         |
| **全局安装 CLI**                    | [在任意位置用 innate-fe](docs/use-cases/07-global-cli-anywhere.md)                                                                                                                                  |
| **任务完成后自动合并 PR**           | [自动合并 hook](docs/use-cases/08-auto-merge-hook.md)                                                                                                                                               |
| **profile 打包与独立 domain**       | [profile 打包与独立 domain](docs/use-cases/09-profile-packaging-and-independent-domains.md)                                                                                                         |
| **参考 registry 与 orders profile** | [参考 registry](docs/use-cases/10-reference-registry.md)                                                                                                                                            |
| 宿主壳的命令与目录                  | [shells/webshell/README.md](shells/webshell/README.md)                                                                                                                                              |
| 场景规范（7 个 ToB 场景 + 模板）    | [packages/scene-specs/README.md](packages/scene-specs/README.md)                                                                                                                                    |
| 场景导航与 mock                     | [scene-catalog](packages/scene-catalog/README.md) · [scene-mocks](packages/scene-mocks/README.md)                                                                                                   |
| UI primitive 唯一来源               | [packages/ui/README.md](packages/ui/README.md)                                                                                                                                                      |
| AI 工作台组合件                     | [packages/ai-ui/README.md](packages/ai-ui/README.md)                                                                                                                                                |
| iframe 握手协议                     | [packages/plugin-protocol/README.md](packages/plugin-protocol/README.md)                                                                                                                            |
| 选包登记（profile 事实源）          | [plugins.registry.yaml](plugins.registry.yaml)                                                                                                                                                      |
| agent 技能与路由                    | [skills/README.md](skills/README.md) · [skill-routing.md](skills/skill-system/skill-routing.md)                                                                                                     |
| 技能重写方案（2026-10-20）          | [docs/fe-development/README.md](docs/fe-development/README.md)                                                                                                                                      |
| 参考插件                            | [innate-fe-examples 仓](https://github.com/qdriven/innate-fe-examples)（admin-tanstack · web-showcase · wandesk-ui · skel-lean-ui 等 11 个示例）                                                    |

参考实现（插件）在 examples 仓，按 `plugin.json` 里的 `kind` 分两条轨道：

| 示例                                    | 轨道     | 说明                                                   |
| --------------------------------------- | -------- | ------------------------------------------------------ |
| `admin-tanstack`                        | A domain | 7 个场景的 TanStack 参考实现（`dev:standalone` :4015） |
| `web-showcase`                          | B iframe | Next.js，展示 `@innate/ui` primitive 与场景（:4003）   |
| `wandesk-ui`                            | B iframe | 桌面 OS 风格参考 app（Vite + Tauri，:4010）            |
| `skel-lean-ui`                          | B iframe | 只用 `@innate/ui` 的独立参考 app（:4010）              |
| `admin-nextjs`                          | B iframe | Next.js 管理后台参考                                   |
| `order-admin`                           | A domain | 订单 CRUD 黄金样例（多页 + homeTile）                  |
| `sqlite-admin`                          | A domain | SQLite 数据管理（带本地 server）                       |
| `feed` `making` `cheatsheets` `awesome` | A domain | 额外 domain，需时挂壳                                  |

## 当前仓库状态

- **React 18**：react / react-dom 18.3.1、@types 18.3.31 / 18.3.7（2026-11-05 从 19 降级；`pnpm-workspace.yaml` 的 overrides 同步）
- 打包 CLI 在仓根 `innate-fe-cli/`（bun 项目）：`bun innate-fe-cli/src/index.ts <scan|gen|dev|prepare|verify-flags|build|preview|import|assemble|all|pages|shadcn|registry|install|fe-root>`
- `domains/` 为空、`apps/` 不存在；插件实现全部在 examples 仓，框架的 `plugins.registry.yaml` 保留 `empty` 空壳 profile、`orders` 参考 profile，以及 `examples-domains` / `examples-iframes` / `examples-all`（消费 gitignored 的 `innate-fe-examples/` 目录——本机 junction 并列检出或 `pnpm clone:reference` 幂等克隆皆可）
- `domains/` 是**打包面**（`gen` 复制进来的生成物），已 gitignore；入库的 `pnpm-lock.yaml` 不得有 `domains/*` importer
- 已删除：旧 `docs/` 归档与 `packages/skills-kit/skills-archive/`（2026-10-20）、`tasks/` 任务归档（2026-11-04）、`.claude/skills` / `.kimi-code/skills` 安装副本（2026-11-05，技能仍可 `pnpm skills:install --target` 到本地且已 gitignore）、`packages/skills-kit` 整包（2026-11-11，技能事实源迁仓根 `skills/`，校验/安装脚本进 `skills-scripts/`）、跨系统 shell 脚本 `init.sh` / `init.ps1` / `hooks/post-commit` / `install-hooks.mjs`（2026-11-15，统一为 bun 脚本；初始化用 `bun scripts/init.ts`，收口一律手动 `pnpm task:merge`）
- 技能正文的过期路径已同步修正；仍有偏差时对照 [current-skills.md](docs/fe-development/current-skills.md) 的「与当前检出的路径漂移」
- CI 检查：`pnpm ci:check`（typecheck → lint → test → Markdown 格式 → CLI typecheck/单测 → scripts / skills-scripts 单测 / 技能 validate → 接缝/锁文件校验 → 参考 registry 克隆 → profile 校验 → 构建）；`pnpm verify` 另含 e2e，e2e profile 只在 examples 仓
- 任务收口：`pnpm task:merge`（feature 分支 → PR → 合并回 main；手动执行，无自动 hook）
- `scripts/`：`init.ts`（bun 初始化：环境检测 + pnpm 环境变量持久化 + 依赖安装，替代原 init.sh/init.ps1）、`clean.mjs`、`ci-check.mjs`、`check-seam.mjs`、`auto-merge.mjs`（+测试，`pnpm task:merge` 执行体）、`clone-reference.mjs`（按 registry `references` 段克隆参考仓，`--update` 拉新 / `--check` 只验存在，+测试）、`profiles.mjs`（profile 选择器 TUI：`pnpm profiles` 交互选择 / `pnpm profiles <name>` 直接跑 / `--list` / `--reset`，+测试）、`next-allowed-dev-origins.js`（examples 仓的 Next 应用覆盖进来构建时引用，勿按“本仓无引用”删除）；`skills-scripts/`：技能校验/安装/单测（`pnpm skills:validate` / `pnpm skills:install`）
- 文档站：`docs/` 由 docmd 编译（`pnpm docs:dev` 预览 / `pnpm docs:build` 出静态站），配置在 `docmd.config.json`，产物 `docs-site/` 已 gitignore
