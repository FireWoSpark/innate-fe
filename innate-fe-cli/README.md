# innate-fe-cli

独立 bun 项目：webshell 插件打包 / 编排 CLI。零运行时 npm 依赖，可用 `bun build --compile` 打出单文件 binary。

在 innate-fe-base 仓库根（或任意子目录，向上找 `plugins.registry.yaml`）运行。也可用 `--root <dir>`。

## 开发

```bash
cd innate-fe-cli
bun src/index.ts --help
bun test
```

仓库根等价调用：

```bash
bun innate-fe-cli/src/index.ts gen --profile empty
bun innate-fe-cli/src/index.ts gen --profile all
bun innate-fe-cli/src/index.ts gen --check
bun innate-fe-cli/src/index.ts gen --check --profile all
bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply
bun innate-fe-cli/src/index.ts dev --profile admin
bun innate-fe-cli/src/index.ts dev --dry-run --profile iframe-apps
bun innate-fe-cli/src/index.ts prepare --profile iframe-apps
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui --dry-run
bun innate-fe-cli/src/index.ts verify-flags
bun innate-fe-cli/src/index.ts verify-store
bun innate-fe-cli/src/index.ts scan
bun innate-fe-cli/src/index.ts all
```

## 打包

仓库根（推荐）：

```bash
pnpm run cli:build:js     # npm 发布 bundle → innate-fe-cli/bin/index.js（shebang bun）
pnpm run cli:build        # 当前系统单文件 binary → 仓库根 bin/innate-fe-cli（Windows 会带 .exe）
pnpm run cli:build:mac    # 交叉编译 darwin arm64 → bin/innate-fe-cli-darwin-arm64
pnpm run cli:build:win    # 交叉编译 windows x64 → bin/innate-fe-cli.exe
```

或在本目录：

```bash
bun install
bun run build             # bin/index.js（随 npm 包发布，registry publish 前会自动构建）
bun run build:exe         # ../bin/innate-fe-cli（本地直跑的独立 binary）
```

运行（在仓库根，会向上找 `plugins.registry.yaml`）：

```bash
# macOS / Linux
./bin/innate-fe-cli dev --profile admin

# Windows
.\bin\innate-fe-cli.exe dev --profile admin
```

`build` 产出 npm 包里的可执行 JS（`bin/index.js`，包名 `@innate/innate-fe-cli`）；`build:exe` 产出 bun 编译的独立 binary 到仓库根 `bin/`。

## 子命令

| 命令           | 作用                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scan`         | 只读报告：profile / 打包面 / 静态插件                                                                                                                                                                                                            |
| `gen`          | 按 profile 处理打包面并写出生成接缝（具名 profile 跟 yaml；`all` 扫描 `domains/` 全部合法包 + 全部 iframe）。`--skip-apply` 只写接缝、不改 `domains/`                                                                                            |
| `dev`          | 按 profile gen，再拉起壳 + 该 profile 需要的 iframe 开发进程（`--dry-run` 只打印计划）                                                                                                                                                           |
| `prepare`      | 按 `plugin.json` 相对路径 iframeSrc + `scripts.build`，build 并 import 同源静态（`--profile` / `--id` / `--force` / `--dry-run`）                                                                                                                |
| `verify-flags` | packed features ∪ overlay 与打包面对账（死开关）                                                                                                                                                                                                 |
| `verify-store` | pnpm 全局 store 校验：store 位置、项目内 `.pnpm-store`、相对/解析到项目内的 store-dir 配置、npm/yarn/bun 外来锁文件、node_modules 硬链接抽样。`dev` 启动时自动跑同一套检查（error 级拦下启动，`--skip-store-check` 临时跳过）                    |
| `build`        | 只打 webshell（`vite build`，不跑会 gen empty 的 npm prebuild）                                                                                                                                                                                  |
| `preview`      | 一个端口端起 `shells/webshell/dist`（默认 :4173）                                                                                                                                                                                                |
| `import`       | 静态插件导入 `public/plugins/<id>/`                                                                                                                                                                                                              |
| `assemble`     | 组装 `deploy/`                                                                                                                                                                                                                                   |
| `all`          | scan → gen → prepare → build → assemble；打完用 `preview`                                                                                                                                                                                        |
| `pages pack`   | 文稿仓：按 `plugin.registry.yaml` 下载 pages-kit UI zip，叠 markdown，写出 `site/`                                                                                                                                                               |
| `registry`     | 私有 npm 源封装：`setup / start / stop / status / publish / migrate / init`（本地全局 Verdaccio 或 `--url` 远端源）                                                                                                                              |
| `install`      | 消费方一键接入私有源：发布基础仓 `@innate/*` + CLI 自己 → 写 `.npmrc` → 改 `workspace:` → CLI 进 `devDependencies` → `pnpm install`（`--refresh` / `--no-publish` 为纯消费方模式，**不需要基础仓**）（`--dev` 顺手起 dev，不要求在基础仓内运行） |
| `fe-root`      | 基础仓指针（全局 `~/.innate-fe-cli.json` 的 `feRoot`）：`show / set <dir> / unset`                                                                                                                                                               |

## `dev --profile`

灵活入口（也接受 `dev admin` 这种位置参数）。根目录 `pnpm run dev:admin` 等是薄别名。空壳默认是 `pnpm run dev` → `gen --profile empty --skip-apply` + vite。

```bash
bun innate-fe-cli/src/index.ts dev --profile <empty|admin|iframe-apps|apps|e2e|all>
bun innate-fe-cli/src/index.ts dev --dry-run --profile iframe-apps
bun innate-fe-cli/src/index.ts dev --skip-store-check   # 临时跳过 pnpm store 闸门
```

| Profile       | gen                              | 另起的进程                                                                                                                                                                            |
| ------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `empty`       | empty                            | 仅 webshell `:4020`                                                                                                                                                                   |
| `admin`       | admin（`admin-tanstack` 打进壳） | 仅 webshell；domain **不**另起 standalone                                                                                                                                             |
| `e2e`         | e2e                              | 仅 webshell；`example-external` 夹具无 `scripts.dev`，不另起（Playwright 自己起 :5501）                                                                                               |
| `iframe-apps` | iframe-apps                      | webshell + `web-showcase`（:4003）+ `admin-nextjs`（:4012，本机 URL → `pnpm --filter @innate/admin-nextjs-demo dev`）。`wandesk-ui` 是相对路径，走同源静态（缺产物才 build + import） |
| `apps`        | apps                             | 上两项并集：壳内 domain + showcase 进程 + wandesk 静态                                                                                                                                |
| `all`         | all                              | 扫描到的全部 iframe：有本机 URL + `scripts.dev` 才起进程                                                                                                                              |

iframe 是否起独立 `pnpm --filter <pkg> dev`，看 `apps/<id>/plugin.json` 的 `iframeSrc` 是否为本机 URL，以及同目录 `package.json` 是否有 `scripts.dev`。换 profile 或加 iframe 不必再堆 `dev:*` 脚本。

## `prepare`

只准备同源静态 iframe（build + import），不 gen、不起壳。不写死某个 app：相对路径 `iframeSrc` + `package.json` 的 `scripts.build` 才处理。

构建命令可被 profile 覆盖（协议 `innate.web-plugin.packaging.v1`）：

```yaml
profiles:
  workbench:
    domains:
      - id: dsh
        from: examples/dsh
        buildCommand: pnpm run gen # gen 复制前，在 examples/dsh 里执行
    iframes:
      - id: wandesk-ui
        buildCommand: pnpm build:static # prepare 时替代 pnpm --filter <pkg> build，在插件目录执行
```

不写 `buildCommand` 就是默认行为（domain 不构建直接复制；iframe 用 `scripts.build`）。详见 [用例 9](../../docs/use-cases/09-profile-packaging-and-independent-domains.md)。

### 打包面用链接还是复制

domain 源码进 `domains/` 打包面时**优先建链接**（链接里能看到源目录的实时改动，也保留
`node_modules`）；建链接失败才退回复制（复制会写 `.innate-packaging.json` 标记）。

链接类型按平台选：**Windows 用 junction（目录联接），POSIX 用符号链接**。

- Windows 的 `symlink`（`type: "dir"`）需要开发者模式或管理员，普通开发机上是 `EPERM`；
  junction 不需要该权限，语义还一致：`lstat` 照样报成符号链接、`readlink` 返回目标、
  `rm` 只删链接不碰目标目录。**所以 Windows 上不必开开发者模式。**
- 源目录不存在时会直接报错（`domain 源目录不存在`），不留悬空链接 —— 悬空链接会让
  该 domain 在构建时**静默消失**，比报错难查得多。

```bash
bun innate-fe-cli/src/index.ts prepare --profile iframe-apps
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui --force
bun innate-fe-cli/src/index.ts prepare --dry-run --profile apps
```

已有 `public/plugins/<id>/index.html` 时默认跳过；`--force` 重建。已有 dist 时也可直接 `import <id> --from <dir>`。

## `all` / `preview`

`all --profile <name>`：scan → gen → prepare（相对路径 iframe）→ build → assemble。
`plugin.json` 里仍是 `localhost` URL 的 iframe **不会**被 prepare，要进静态站须先 `import`。静态站部署（GitHub Pages 等）的标准 workflow 模版见 [`templates/deploy-static-site.yml`](./templates/deploy-static-site.yml)。

```bash
bun innate-fe-cli/src/index.ts all --profile apps
bun innate-fe-cli/src/index.ts preview   # http://localhost:4173
```

## `install`

在**消费方项目**（独立仓，如 daily-work / innate-wip / agent-learning-workbench）目录运行，一键完成私有源接入——发布、配置、改写、安装全流程，不要求当前目录在基础仓内：

```bash
innate-fe-cli install               # 发布 @innate/* + CLI → 写消费方 .npmrc → 改 workspace: → pnpm install
innate-fe-cli install --dev         # 装完顺手 pnpm dev
innate-fe-cli install --no-publish  # 跳过发布，直接用 registry 上已有版本（不需要基础仓）
innate-fe-cli install --refresh     # 纯消费方模式：把所有 @innate/* 刷到 registry 最新版本（不需要基础仓）
innate-fe-cli install --bump patch  # 基础仓源码改过后：升版本再发再装
innate-fe-cli install --publish-as @variableway
                                     # 发布身份：monorepo 包名不动，发布时改写为该 scope，
                                     # 消费方依赖名与 .npmrc 作用域行随之切换（GitHub Packages 的
                                     # scope=owner 限制下，@innate 组织不可用时用它发到 @variableway）
innate-fe-cli install --dry-run     # 只打印动作（发布顺序 / .npmrc / 改写预览）
```

**两种模式**：

| 模式                 | 触发                         | 要基础仓吗 | 做什么                                                                                                    |
| -------------------- | ---------------------------- | ---------- | --------------------------------------------------------------------------------------------------------- |
| **发布模式**（默认） | 不带 `--no-publish`          | **要**     | 发布基础仓的 `@innate/*`（含 CLI 自己）→ 写 `.npmrc` → 改写 → `pnpm install`                              |
| **纯消费方模式**     | `--refresh` / `--no-publish` | **不要**   | 只读 registry：包名取自消费方自己的 `package.json`，版本查 registry → 写 `.npmrc` → 改写 → `pnpm install` |

纯消费方模式**不依赖任何本地路径** —— 这才是消费方该有的样子：`@innate/*` 从私有源来，
消费方只认「registry 地址 + 版本范围 + lockfile」，换台机器照样能用。

- `--refresh`：把消费方**所有** `@innate/*` 的范围刷成 registry 上的最新版本（`^<latest>`），
  是「自动跟进最新发布版本」的官方入口（`pnpm update --latest @innate/*` 是 pnpm 原生等价物）。
- `--no-publish`：只改 `workspace:` 协议，已是普通范围的不动（幂等）。

装完之后**打包 CLI 来自私有源**：`@innate/innate-fe-cli`（bin 名仍是 `innate-fe-cli`）写进消费方 `devDependencies`，命令在 `node_modules/.bin/innate-fe-cli`。消费方脚本不要再引用基础仓的本地源码路径（如 `<基础仓>/innate-fe-cli/src/index.ts`）——基础仓在哪个目录、有没有检出，都与消费方无关。跑 CLI 需要 [bun](https://bun.sh)（bundle 的 shebang 是 `#!/usr/bin/env bun`）。

消费方 `package.json` 里推荐用薄包装器调 CLI（优先私有源安装的 bin，本地检出只作开发兜底）：

```js
// scripts/cli.mjs —— 解析顺序：INNATE_FE_CLI → node_modules/.bin/innate-fe-cli（私有源）→ feRoot 兜底
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"

const ROOT = resolve(import.meta.dirname, "..")
// pnpm 在 .bin 下放平台对应的 shim：Windows 是 .cmd
const local = join(
  ROOT,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "innate-fe-cli.cmd" : "innate-fe-cli"
)
const env = process.env.INNATE_FE_CLI

let command
if (env) command = { bin: env, args: [] }
else if (existsSync(local)) command = { bin: local, args: [] }
else {
  // 开发兜底：本地基础仓检出的平台二进制 / bun 源码直跑
  let feRoot = process.env.INNATE_FE_ROOT
  try {
    feRoot ??= JSON.parse(
      readFileSync(join(ROOT, ".innate-fe-cli.json"), "utf8")
    ).feRoot
  } catch {}
  if (!feRoot) {
    console.error(
      "未找到 innate-fe-cli：先 innate-fe-cli install（走私有源），或设 INNATE_FE_ROOT"
    )
    process.exit(1)
  }
  const exe = join(
    feRoot,
    "bin",
    process.platform === "win32" ? "innate-fe-cli.exe" : "innate-fe-cli"
  )
  command = existsSync(exe)
    ? { bin: exe, args: [] }
    : { bin: "bun", args: [join(feRoot, "innate-fe-cli", "src", "index.ts")] }
}
const r = spawnSync(command.bin, [...command.args, ...process.argv.slice(2)], {
  cwd: ROOT,
  stdio: "inherit",
  shell: process.platform === "win32",
})
process.exit(r.status ?? 1)
```

基础仓定位优先级：`--root <dir>` > 环境变量 `INNATE_FE_ROOT` > **当前目录所在的基础仓** >
**CLI 自己所在的基础仓** > 消费方目录所在的基础仓 > 配置文件 `.innate-fe-cli.json`
（消费方目录或 `~`，内容 `{"feRoot":"<基础仓路径>"}`）> 自动发现（当前目录向上的
`framework/innate-fe`、`base/innate-fe`、`innate-fe`）。

- 「当前目录所在的基础仓」排在配置文件前面：人站在哪棵检出里，就发哪棵树；配置文件常常还指着另一份旧检出。
- 「CLI 自己所在的基础仓」让「哪棵树」不必靠猜：`bun <feRoot>/innate-fe-cli/src/index.ts` 时 CLI 自己就在那棵树里；从私有源装的 bundle 落在消费方 `node_modules/` 下，向上找到的是消费方仓 —— 它没有 `@innate/*` 包，判定会自动跳过，不会把消费方误当成基础仓。

基础仓必须同时有 `plugins.registry.yaml` 和**至少一个可发布的 `@innate/*` 包**（`packages/` 下的包，或仓根的打包 CLI 自己）。只满足「有选包清单 + 有 `packages/` 目录」不算 —— 消费方仓（如 agent-learning-workbench 自带 `packages/tutorial-kit`）也会长这样，把它当基础仓就会去它的 `packages/` 里找 `@innate/*`，报「没有可发布的 @innate/* 包」。

**基础仓只在发布时需要**：`--refresh` / `--no-publish` 是纯消费方模式，不解析基础仓。

`workspace:*` 会被改写为 `^<发布版本>`（范围型 `workspace:^0.1.0` 保留范围）；已是普通
范围的条目不动，重复执行幂等。`--refresh` 则把**所有** `@innate/*` 范围刷到 registry 最新。
详见 [用例 5](../../docs/use-cases/05-private-registry-and-github-packages.md)。

## `registry`（本地私有源）

Verdaccio 是**本地全局**服务：所有检出共用同一个实例——同一份 storage、同一份
htpasswd、同一个账号。状态目录在系统级用户目录，不随仓库走：

```text
~/.innate-fe-cli/verdaccio/   config.yaml / htpasswd / storage/ / auth.json / verdaccio.pid / verdaccio.log
```

```bash
innate-fe-cli registry setup                     # 生成全局 config.yaml（幂等）
innate-fe-cli registry start                     # 后台启动；端口被别的检出的 Verdaccio 占用时先停掉再接管
innate-fe-cli registry status                    # pid / 端口归属 / ping
innate-fe-cli registry stop                      # 停止全局实例
innate-fe-cli registry publish [--only ui] [--bump patch]
# 发布 packages/ 下全部 @innate/*（含 private: true）+ 打包 CLI 自己
# （@innate/innate-fe-cli，发布前自动构建 bundle）。
# 发布清单临时去掉 private、展开 workspace:*，结束后还原 package.json
innate-fe-cli registry migrate --from <旧 .verdaccio>   # 旧私有源并进全局目录（只补缺的版本）
innate-fe-cli registry init <消费方目录>         # 给消费方写 .npmrc
```

端口上已经有别人时的行为：是自己拉起的全局实例就直接复用；是别的 Verdaccio 就先停掉、
由全局实例接管（旧实例的 storage / htpasswd 会先并进全局目录）；不是 Verdaccio 的进程
则不动它，报错让人换 `--port`。

## `fe-root`（基础仓指针）

`~/.innate-fe-cli.json` 里的 `feRoot` 是系统级指针，指向「该发布哪棵源码树」。它最常的
问题是还指着另一份旧检出：

```bash
innate-fe-cli fe-root show        # 当前解析到哪棵树、来源是什么
innate-fe-cli fe-root set <dir>   # 把指针指向这份基础仓
innate-fe-cli fe-root unset       # 删掉指针，回到自动发现
```
