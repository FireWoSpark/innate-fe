# UC5 · 用私有仓库（本地 registry 与 GitHub Packages）

**目标**：插件与共享包不都在本仓里时，从私有来源取：

- **共享包**（`@innate/ui` 这类 L1 资产）→ 私有 npm registry：本地 Verdaccio 或 GitHub Packages
- **静态插件产物** → 私有 Git 仓库，或 GitHub Release
- **文稿站产物**（pages-kit）→ GitHub Release

CLI 把这些能力都收在 `innate-fe-cli registry` 与 `innate-fe-cli import` 两个命令里。

---

## 一、本地私有 registry（Verdaccio）

本机起一个 Verdaccio，把 `@innate/*` 发布进去。适合：本地联调、离线演示、CI 内部源。

**Verdaccio 是「本地全局」服务**：所有 innate-fe 检出（不同路径、不同 worktree）共用
**同一个实例**——同一份 storage、同一份 htpasswd、同一个账号。状态目录因此放在系统级
用户目录，不随仓库走：

```text
~/.innate-fe-cli/verdaccio/
  config.yaml   # 指向同目录下的 storage / htpasswd
  htpasswd      # 账号（多检出共用）
  storage/      # 已发布的包
  auth.json     # 本机账号 + token
  verdaccio.pid # 监听端口的进程
  verdaccio.log
```

### 1. 准备与启动

```bash
bun innate-fe-cli/src/index.ts registry setup     # 生成全局 config.yaml（幂等）
bun innate-fe-cli/src/index.ts registry start     # 后台起 Verdaccio（默认 127.0.0.1:4873），自动注册本机账号
bun innate-fe-cli/src/index.ts registry status    # 看 pid、端口归属与在线状态
```

`registry start` 用 `npx --yes verdaccio` 按需拉 Verdaccio（首次需要网络，之后走缓存；默认走 npx 而非 pnpm dlx——后者在部分镜像/元数据缓存下会把依赖解析坏，可设 `FE_VERDACCIO_BOOTSTRAP=pnpm` 切回）。

**端口上已经有别人时怎么办**（这正是多检出共用一台机器时最容易踩的坑）：

| 端口上的进程                                  | CLI 的动作                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| 本 CLI 的全局实例（pid 记在 `verdaccio.pid`） | 直接复用                                                                   |
| 另一份 Verdaccio（别的检出按仓库拉起的那份）  | 先停掉它，再由全局实例接管端口；旧实例的 storage/htpasswd 会先并进全局目录 |
| 不是 Verdaccio 的进程                         | 不动别人的进程，报错让人换 `--port`                                        |

这样「不管在哪个检出跑 `install`，用的都是同一个源、同一个账号」——不会出现旧检出的
token 去登新检出的 htpasswd 而 401 的情况。

### 2. 发布共享包

```bash
bun innate-fe-cli/src/index.ts registry publish --dry-run   # 先看发布顺序
bun innate-fe-cli/src/index.ts registry publish
```

输出示例：

```
  发布顺序: @innate/ui@0.1.0 → @innate/web-domain@0.1.0
  ✔ 已发布到 http://127.0.0.1:4873。消费方：innate-fe-cli registry init <项目目录>
```

规则：

- 发布 `packages/` 下全部 **`@innate/*` 包**（`private: true` 也发——发布清单临时去掉该字段、展开 `workspace:*`，结束后还原）
- **含打包 CLI 自己**（`@innate/innate-fe-cli`，仓根 `innate-fe-cli/`）：发布的是 `bin/index.js` bundle（shebang `bun`），发布前没构建会自动构建
- 按内部依赖**拓扑排序**（被依赖的先发）
- registry 没起会自动拉起；端口被别的检出占用时先接管
- 版本已存在会跳过并提示（要新版号加 `--bump patch`）
- registry 上已有更新版本时会提示「本地这份落后了」
- `workspace:*` 依赖由 pnpm 在发布时转成真实版本号

### 3. 消费方接入

```bash
bun innate-fe-cli/src/index.ts registry init /path/to/consumer
```

会写消费方的 `.npmrc`：

```
@innate:registry=http://127.0.0.1:4873/
```

之后消费方 `pnpm add @innate/ui` 就走私有源。**团队共用**时把地址换成 registry 服务器的 IP，并提交该 `.npmrc`。

### 4. 一键：install（推荐）

消费方是独立仓（如 daily-work / innate-wip / agent-learning-workbench），`package.json` 里还有 `workspace:*` 时，`registry publish` + `registry init` + 手工改版本 + `pnpm install` 可以合成一条命令：

```bash
cd /path/to/consumer
innate-fe-cli install               # 发布 @innate/* + CLI → 写 .npmrc → 改 workspace: → pnpm install
innate-fe-cli install --dev         # 装完顺手 pnpm dev
innate-fe-cli install --no-publish  # 跳过发布，用 registry 上已有版本（不需要基础仓）
innate-fe-cli install --refresh     # 把 @innate/* 刷到 registry 最新版本（不需要基础仓）
innate-fe-cli install --bump patch  # 基础仓源码改过后：升版本再发再装
```

它**不要求**当前目录在基础仓内——基础仓位置按优先级解析（**只在发布时需要**）：

1. `--root <dir>`
2. 环境变量 `INNATE_FE_ROOT=<dir>`
3. **当前目录所在的基础仓**（人站在哪棵检出里，就发哪棵树）
4. **CLI 自己所在的基础仓**（bun 直跑 `<feRoot>/innate-fe-cli/src/index.ts` 时，CLI 自己就在那棵树里）
5. 消费方目录所在的基础仓
6. 配置文件 `.innate-fe-cli.json`（消费方目录或 `~`，内容 `{"feRoot":"<基础仓路径>"}`）
7. 自动发现：当前目录向上的 `framework/innate-fe`、`base/innate-fe`、`innate-fe`

基础仓必须**真有可发布的 `@innate/*` 包**（`packages/` 下的包，或仓根的打包 CLI 自己）；
只有选包清单 + 一个业务 `packages/` 的消费方仓不算基础仓。

`workspace:*` → `^<发布版本>`；范围型 `workspace:^0.1.0` 保留范围；已是普通范围的条目不动（幂等）。
`--refresh` 则把**所有** `@innate/*` 范围刷到 registry 最新（`^<latest>`），是「自动跟进最新
发布版本」的入口。消费方引用了 private 包时会报错并列出包名。

**纯消费方模式（`--refresh` / `--no-publish`）不依赖任何本地路径**：包名取自消费方自己的
`package.json`，版本直接查 registry。消费方只认「registry 地址 + 版本范围 + lockfile」，
换台机器照样能用。

**打包 CLI 也来自私有源**：install 会把 `@innate/innate-fe-cli`（bin 名仍是
`innate-fe-cli`）写进消费方 `devDependencies` 并随 `pnpm install` 装好——命令在
`node_modules/.bin/innate-fe-cli`。消费方脚本**不要**再引用基础仓的本地源码路径
（`<基础仓>/innate-fe-cli/src/index.ts` 这种写法在别人的机器上必炸，见 issue #37）；
本地检出只作为开发兜底。推荐的薄包装器（`scripts/cli.mjs`）与解析顺序见
`innate-fe-cli/README.md` §install。跑 CLI 需要 bun。

### 4.1 让消费方自动跟进最新版本

私有源上的 `@innate/*` 出了新版本，消费方有三条路：

```bash
# a) 范围内最新（^0.1.2 只允许 0.1.x）
pnpm update @innate/ui

# b) 忽略 semver 范围，直接取源上最新（跨 0.2/1.0 才需要）
pnpm update --latest @innate/*

# c) CLI 的官方入口：改写范围到 registry 最新 + 装依赖（纯消费方模式，不需要基础仓）
innate-fe-cli install --refresh
```

要**自动化**，在消费方仓挂一条定时 workflow 跑 c，把改动提交成 PR：

```yaml
- uses: oven-sh/setup-bun@v2 # 打包 CLI 是 bun 项目（用了 Bun.YAML / Bun.spawn）
  with:
    bun-version: latest
- name: 刷新 @innate/* 到私有源最新版本
  env:
    NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
  run: pnpm exec innate-fe-cli install --refresh --url "$INNATE_REGISTRY_URL"
```

要点：

- **CLI 的 registry 地址是 flag，不读 `.npmrc`** —— workflow 里必须显式传 `--url`
  （`.npmrc` 只是给 pnpm 装包用的路由）。
- **pnpm 的 bin shim 会按 shebang 找 `bun`**（`#!/usr/bin/env bun`），CI 里必须装 bun。
- 本机的私有源是**本地** Verdaccio（`127.0.0.1:4873`），GitHub 托管的 runner 访问不到：
  要么把 `--url` 指向远端私有源（GitHub Packages 等，配 `NPM_TOKEN`），要么把 runner 换成
  跑在同一台机器上的 self-hosted runner。
- workflow 建议**开 PR 而不是直接推 main**：依赖升级值得人看一眼。

参考实现：[agent-learning-workbench#11](https://github.com/qdriven/agent-learning-workbench/pull/11)。

### 4.2 把 packages/ 全部发布到私有源

`registry publish` **不带 `--only` 就是全量**：它扫 `packages/*` 与仓根的打包 CLI 自己，
按内部依赖拓扑序发布，发布时临时去掉 `private`、展开 `workspace:`，发完还原 package.json。

```bash
pnpm ui:sync                  # 仓库根别名 = registry publish（全量）
bun innate-fe-cli/src/index.ts registry publish          # 等价写法
bun innate-fe-cli/src/index.ts registry publish --only ui # 只发 ui
bun innate-fe-cli/src/index.ts registry publish --bump patch  # 顺带升版本再发
```

当前 `packages/` 下 9 个包 + 打包 CLI 共 10 个 `@innate/*` 都在私有源上（`@innate/fe-skillkits` 已随技能迁出 `packages/` 而移除）：

```text
@innate/ui 0.1.2 · @innate/web-domain 0.1.1 · @innate/plugin-protocol 0.2.1
@innate/admin-composites 0.1.0 · @innate/agent-ui 0.1.0 · @innate/scene-catalog 0.1.0
@innate/scene-mocks 0.1.0 · @innate/scene-specs 0.1.0
@innate/tsconfig 0.1.0 · @innate/innate-fe-cli 0.1.2
```

**新增 `packages/` 下的包不用改任何配置** —— 重跑一次全量发布就会带上（同名同版本会
自动跳过；要发新版先升版本号）。已发布的 8 个包在仓里是 `private: true`，发布时会被
临时去掉该字段（`private` 只挡公网 npm），发完还原。

要自动化：`.github/workflows/publish-private-registry.yml` 在打 tag 或手动触发时跑同一条
命令，目标是**远端**私有源（配 `NPM_TOKEN` secret 与 `INNATE_REGISTRY_URL` /
`INNATE_PUBLISH_SCOPE` 变量）。本机的本地 Verdaccio 只有开发机访问得到，本地发布直接
跑 `pnpm ui:sync` 就行。

### 5. 固定基础仓路径（feRoot）

配置文件 `~/.innate-fe-cli.json` 里的 `feRoot` 是**系统级**指针：所有检出、所有消费方
项目共用一个。它最常的问题是**指向了另一份旧检出**——于是 `install` 发出去的不是刚改的
那棵树。用专门的命令改它：

```bash
innate-fe-cli fe-root show          # 看当前解析到哪棵树、来源是什么
innate-fe-cli fe-root set <dir>     # 把全局指针指向这份基础仓（写 ~/.innate-fe-cli.json）
innate-fe-cli fe-root unset         # 删掉指针，回到自动发现
```

`fe-root show` 长这样：

```
全局配置: C:\Users\anyda\.innate-fe-cli.json
配置里的 feRoot: D:\innate-workspace\framework\innate-fe
当前解析到: C:\Users\anyda\orca\workspaces\innate-fe\innate-fe-cli-verdaccio-verdaccio（当前目录）
```

### 6. 把旧检出的私有源并进全局目录

升级前各检出各有自己的 `.verdaccio/`（storage / htpasswd / auth）。全局实例建好后，把
旧目录并进来（只补全局没有的版本，不覆盖）：

```bash
innate-fe-cli registry migrate --from D:\innate-workspace\framework\innate-fe\.verdaccio
```

### 7. 停止

```bash
bun innate-fe-cli/src/index.ts registry stop
```

---

## 二、GitHub Packages

同一个 `registry` 命令换个 `--url` 就指向远端私有库；此时 CLI **不会**拉起本机服务，token 走环境变量。

### 1. 发布

```bash
export NPM_TOKEN=<github PAT with packages:write>   # Windows PowerShell: $env:NPM_TOKEN="..."

bun innate-fe-cli/src/index.ts registry publish --url https://npm.pkg.github.com
```

`--token` 可以直接传，但**不要**写进仓库或 CI 日志；环境变量更安全。token 的查找顺序：`--token` → `NPM_TOKEN` → `NODE_AUTH_TOKEN` → `FE_REGISTRY_TOKEN`。

### 2. 消费方接入

```bash
bun innate-fe-cli/src/index.ts registry init --url https://npm.pkg.github.com /path/to/consumer
```

写出的 `.npmrc`：

```
@innate:registry=https://npm.pkg.github.com/
//npm.pkg.github.com/:_authToken=${NPM_TOKEN}
```

token 用 `${NPM_TOKEN}` 占位——消费方自己设环境变量，**密钥不会进版本库**。

### 3. 作用域要对上（@innate 组织不可用时：--publish-as）

GitHub Packages 要求包名作用域与组织一致：`<org>/<pkg>`。本仓的包是 `@innate/*`——若 GitHub 组织名 `innate` 可用，原样发布即可；**组织名不可用时不必改包名**，用发布身份：

```bash
# 发布：monorepo 包名不动，发布时把 name 与内部 @innate/* 依赖改写为 @variableway/*（发完自动还原）
bun innate-fe-cli/src/index.ts registry publish --url https://npm.pkg.github.com --publish-as @variableway

# 消费方：依赖名与 .npmrc 作用域行随之切换（@innate/ui → @variableway/ui）
bun innate-fe-cli/src/index.ts install --url https://npm.pkg.github.com --publish-as @variableway
```

注意：消费方**源码里的 import** 也要同步换名（`@innate/ui` → `@variableway/ui`），install 只改 package.json 与 .npmrc。`.npmrc` 里 `@variableway:registry=` 这一行只对 `@variableway` 作用域生效。

### 4. 本地源与远端源怎么共存

`registry` 命令一次只发一个目标。要同时维护两个源，就分别跑：

```bash
bun innate-fe-cli/src/index.ts registry publish                                        # 本地 verdaccio
bun innate-fe-cli/src/index.ts registry publish --url https://npm.pkg.github.com        # GitHub Packages
```

消费方的 `.npmrc` 用 `mergeNpmrc` 合并：只替换 `@innate:registry=` 那一行，其余行原样保留。

---

## 三、从私有 Git 仓库取静态插件

独立 app 已经构建好、放在私有 Git 仓库里时，用 `import` 把它变成壳能挂的静态插件。

```bash
bun innate-fe-cli/src/index.ts import <id> --from <git-url> --trust-source
```

- `--from` 可以是**本地产物目录**，也可以是 **git URL**（`https://`、`git@`、`ssh://git@`、`*.git`）
- git URL **必须**加 `--trust-source` 才会 clone——CLI 不替你决定信任一个远程仓库
- clone 后会在候选目录里找预构建的静态产物（`dist-standalone` / `dist` / `build` / `out` / `static`）；没有的话可以用 `--build-command "pnpm build"` 在克隆后执行一次**受信**构建
- 产物校验：必须有根 `index.html`；拒绝 symlink；拒绝路径逃逸
- 落地是原子的：先写 staging，再二次校验，最后 rename 换入 `shells/webshell/public/plugins/<id>/`；旧的挪到 `.trash`
- 同时登记 `shells/webshell/src/plugins/static-manifests.json`（`iframeSrc: /plugins/<id>/index.html`，`origins: ["self"]`）

装完就能被 profile 选中（同源静态插件要 `prepare` 出产物；import 过来的产物已经在位）：

```yaml
mixed:
  domains: []
  iframes:
    - id: my-private-app
```

移除：

```bash
bun innate-fe-cli/src/index.ts import --remove --from <id>
```

---

## 四、私有仓库的文稿站产物（pages）

文稿仓（innate-wip）用 `plugin.registry.yaml`（协议 `innate.domain-pages.v1`）声明模板来源：

```yaml
protocol: innate.domain-pages.v1
version: 1
template:
  repo: <your-org>/<pages-templates-repo> # GitHub 仓库：发布 pages-kit release 的那个
  release: pages-kit # release tag
  shell: writing-shell.zip # 资产文件名
site:
  title: Innate WIP
  home: ./pages/home.md
domains:
  - id: writing
    content: ./content
pages:
  outDir: site
```

> `template.repo` 必须是一个**真实存在**、并且发布了对应 release 与资产的仓库。
> 本仓 `variableway/innate-fe` 的 `pages-kit` release 里只有 innate-fe-cli 的预编译
> 二进制，**不含 `writing-shell.zip`**；产出 UI 模板 zip 的 Pages 工作流在消费方仓
> 自己（见 `docs/arch-design/innate-fe-cli-architecture.html`）。所以要让 `pages pack`
> 跑通，消费方得先有一个发布了 `writing-shell.zip` 的仓，填进 `template.repo`。

然后：

```bash
export FE_TEMPLATES_TOKEN=<PAT>            # 或 GH_TOKEN / GITHUB_TOKEN

bun innate-fe-cli/src/index.ts pages pack --dir /path/to/innate-wip
```

CLI 会用 `gh release download` 从 `template.repo` 的 `template.release` 里拉 **`template.shell`
指定的资产**（默认 `writing-shell.zip`，即 pages 的 UI 模板 zip），缓存到
`~/.cache/innate-fe-cli/pages-kit/`，解压后叠上文稿正文，产出可直接部署的静态目录。

> 注意 `pages-kit` 这个名字有两处含义，别混：
> **缓存目录**叫 `pages-kit`，**release tag** 默认也叫 `pages-kit`（可在
> `plugin.registry.yaml` 的 `template.release` 改），但**资产名**是 `template.shell`。
> 产出 UI 模板 zip 的 Pages 工作流在**消费方仓**，本仓 `variableway/innate-fe` 的
> `pages-kit` release 只发 innate-fe-cli 的预编译二进制。

> 解压用的是 CLI 内置的 zip 读写（`innate-fe-cli/src/lib/zip.ts`），不依赖系统 `unzip`——Windows 原生没有该命令。

---

## 五、命令速查

| 目的                          | 命令                                                |
| ----------------------------- | --------------------------------------------------- |
| 本地私有源：生成配置          | `registry setup`                                    |
| 本地私有源：启动              | `registry start`                                    |
| 本地私有源：看状态            | `registry status`                                   |
| 本地私有源：停止              | `registry stop`                                     |
| 旧私有源并进全局目录          | `registry migrate --from <旧 .verdaccio>`           |
| 发布包到私有源                | `registry publish [--only ui] [--bump patch]`       |
| 消费方一键接入（推荐）        | `install [--dev] [--no-publish] [--bump patch]`     |
| 固定/查看基础仓路径           | `fe-root show \| set \| unset`                      |
| 发到 GitHub Packages          | `registry publish --url https://npm.pkg.github.com` |
| 消费方写 `.npmrc`             | `registry init <dir> [--url <url>]`                 |
| 导入静态插件（本地目录）      | `import <id> --from <dir>`                          |
| 导入静态插件（私有 Git 仓库） | `import <id> --from <git-url> --trust-source`       |
| 移除导入的插件                | `import --remove --from <id>`                       |
| 打包文稿站产物                | `pages pack --dir <vault>`                          |

## 六、常见坑

| 现象                                                       | 原因                                                            | 处理                                                                                                                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `registry start` 卡在 120s 未就绪                          | Verdaccio 没拉下来（网络）或启动即崩                            | 看 `~/.innate-fe-cli/verdaccio/verdaccio.log`；先手动 `npx --yes verdaccio --version` 验证；本机 pnpm dlx 解析坏时默认已走 npx，可用 `FE_VERDACCIO_BOOTSTRAP=pnpm` 切换 |
| `registry start` 报「端口被非 Verdaccio 进程占用」         | 端口上有别的服务                                                | 换 `--port`，或自行结束该进程；CLI 不会动不是 Verdaccio 的进程                                                                                                          |
| 发布时 401 / bad username/password                         | 用了别的检出的 token 去登本机的 htpasswd（多份私有源并存）      | 现在 htpasswd 与 token 都在全局目录；旧实例用 `registry migrate --from <旧 .verdaccio>` 并进来，token 过期时 CLI 会自动重新登录换新 token                               |
| `install` 发布的不是刚改的那棵树                           | `~/.innate-fe-cli.json` 的 `feRoot` 指向另一份旧检出            | `innate-fe-cli fe-root set <正确的检出>`；或在正确的检出目录里跑（当前目录所在的基础仓优先）                                                                            |
| `install` 报「packages/ 下没有可发布的 @innate/* 包」      | 消费方仓被误当成基础仓（它也自带选包清单 + 自己的 `packages/`） | 现在基础仓判定要求**真有 `@innate/*` 包**；消费方仓会被跳过。可用 `fe-root show` 看解析到了哪棵树、`fe-root set <基础仓>` 固定                                          |
| 消费方报 `Module not found .../innate-fe-cli/src/index.ts` | 消费方脚本引用基础仓本地源码路径，那台机器上没有该目录          | 在消费方跑 `innate-fe-cli install`（CLI 进 devDependencies），脚本改调 `node_modules/.bin/innate-fe-cli`；包装器解析顺序见 `innate-fe-cli/README.md` §install           |
| `发布失败: @innate/ui`                                     | pnpm 不可用，退回 npm，npm 不转换 `workspace:*`                 | 装好 pnpm（本仓所有命令都基于 pnpm）                                                                                                                                    |
| GitHub Packages 报 404                                     | 包名作用域与组织不一致                                          | 改成 `@<org>/<pkg>`，消费方 `.npmrc` 的作用域行同步改                                                                                                                   |
| `import` 报「不是有效的 zip」/找不到 index.html            | 仓库里没有预构建产物                                            | 传 `--build-command "pnpm build"`，或先在本地构建好再 `--from <dir>`                                                                                                    |
| `import` 拒绝执行                                          | git URL 缺 `--trust-source`                                     | 确认来源可信后加上                                                                                                                                                      |
| 消费方装包 401                                             | 没设 token 变量                                                 | 导出 `NPM_TOKEN`                                                                                                                                                        |

## 相关

- [02-apps-in-shell.md](./02-apps-in-shell.md) —— 导入的静态插件怎么挂进壳
- [04-mixed-apps-and-domains.md](./04-mixed-apps-and-domains.md) —— 混合场景
- [09-profile-packaging-and-independent-domains.md](./09-profile-packaging-and-independent-domains.md) —— profile 打包与独立 domain
- `innate-fe-cli/README.md` —— CLI 全量命令
