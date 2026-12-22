# UC11 · 一条龙：体检 → 装环境 → 建项目 → 启动 → 发布

**场景**：新机器 / 新同事 / 新项目，从「什么都没有」到「能跑起来」不再靠口口相传。

这条链路上现在有四个命令（都在 `innate-fe-cli` 里）：

| 命令      | 干什么                                                    | 有副作用吗 |
| --------- | --------------------------------------------------------- | ---------- |
| `doctor`  | 体检：工具链 / 私有源 / 工作区 / pnpm store 四层，只读    | 否         |
| `setup`   | 一键装环境：node → pnpm → bun → 全局 CLI → 私有源 → 依赖  | 是         |
| `init`    | 脚手架一个支持 innate-fe 的新项目（iframe 插件或 domain） | 是         |
| `release` | 一键式发布：构建 → 校验产物 → 打包 → 打印部署入口         | 是（构建） |

配套的既有命令：`dev`（一键起壳）、`install`（消费方接私有源）、`registry`（私有源本体）。

---

## 一、先体检：`innate-fe-cli doctor`

```bash
innate-fe-cli doctor
```

四层检查，缺什么、怎么补，一次列清楚：

```text
[1/4] 工具链
  ✔ Node.js v22.11.0
  ✔ pnpm 12.16.1
  ✔ bun 1.4.5
  ⚠ innate-fe-cli
      → innate-fe-cli setup --yes（自动装到全局）

[2/4] 私有源
  ✗ http://127.0.0.1:4873/（ECONNREFUSED）
  ⚠ 认证 token 缺失（发布 / 私有包安装会 401）
      → export NPM_TOKEN=<token>

[3/4] 工作区
  ✔ workspace 根：/path/to/repo
  ✔ lockfile（pnpm-lock.yaml）
  ✔ node_modules

[4/4] pnpm store
  ✔ 全局 store 去重生效
```

判定口径：

- **node** 低于 22（CI 基线）算不满足；**pnpm** 低于项目 `packageManager`
  声明的版本算不满足；两者都是「必须有」。
- **bun / innate-fe-cli** 缺失只是提醒——CLI 也能用 `bun` 直跑仓内源码。
- **私有源**不通算不满足：本机 Verdaccio 没起时 `pnpm install` 会一直重试，
  先在这里说清楚比让人干等强。
- **工作区**：lockfile / node_modules 缺失、`@innate/*` 没装齐，都会点名。

机器可读输出：`innate-fe-cli doctor --json`（退出码：就绪 0 / 未就绪 1）。

---

## 二、一键装环境：`innate-fe-cli setup`

```bash
innate-fe-cli setup --yes --registry http://127.0.0.1:4873
```

七步，**每步幂等**——已经装好且版本满足就直接跳过：

| 步  | 做什么                                                           | 装不上怎么办                           |
| --- | ---------------------------------------------------------------- | -------------------------------------- |
| 1   | node（缺了给安装命令，不硬来）                                   | 需管理员权限，给出 brew / winget 指引  |
| 2   | pnpm（按 `packageManager` 里的版本装）+ **持久化 pnpm 环境变量** | `npm install -g pnpm@<版本>`           |
| 3   | bun（CLI bundle 的运行时）                                       | 也能用 node 跑 bundle，不阻塞          |
| 4   | **innate-fe-cli 装到系统**（全局）                               | 私有源装不上 → 从本地基础仓 build 后装 |
| 5   | 私有源 `.npmrc`（`@innate` 作用域行）+ 可选拉起本机 Verdaccio    | token 走环境变量，不写进文件           |
| 6   | 当前目录 `pnpm install`                                          | 失败会明确报出来                       |
| 7   | 收尾再跑一次 `doctor`                                            | 还差的会列出来                         |

> **为什么第 2 步要持久化环境变量**：pnpm 11+ 出于安全**不读项目 `.npmrc` 里的
> `store-dir` / `pm-on-fail`**，只能走环境变量。不配的话每个项目都会长出自己的
> `.pnpm-store`（几百 MB × N），装得慢、还容易出「锁文件不一致」。
> `setup` 会把 `pnpm_config_store_dir` / `pnpm_config_pm_on_fail` 幂等写进
> `~/.zshrc` / `~/.bashrc`（Windows 用 `setx`）。

> **第 4 步会覆盖旧版**：全局已有一个旧的 `innate-fe-cli` 时，npm 默认会因
> 「文件已存在」直接失败——而「升级 CLI」恰恰是最常见的场景，所以这里带 `--force`。

常用开关：

```bash
--dry-run          只打印要做什么，不动系统
--skip-cli         不装 innate-fe-cli
--skip-install     不跑 pnpm install
--no-bun           不装 bun
--with-registry    把本机私有源（Verdaccio）也拉起来——私有源没起时装依赖会一直重试
--dev              装完直接起项目（等价于随后跑 innate-fe-cli dev）
--dir <dir>        指定项目目录（缺省当前目录）
--token <tok>      registry token（更推荐 export NPM_TOKEN=…，不进命令历史）
```

> **token 不写进 `.npmrc`**：`.npmrc` 会被提交，token 只走环境变量
> （`NPM_TOKEN` / `NODE_AUTH_TOKEN`），`doctor` 会检查它有没有配。

---

## 三、建项目：`innate-fe-cli init`

```bash
innate-fe-cli init ~/work/my-app --name my-app
```

生成一个**装完依赖就能 build、也能直接被壳挂上**的骨架：

```
my-app/
├── package.json          @innate/ui + @innate/innate-fe-cli + packageManager
├── pnpm-workspace.yaml
├── tsconfig.json
├── next.config.ts        transpilePackages: ["@innate/ui"] + PLUGIN_BASE_PATH 支持
├── postcss.config.mjs    Tailwind v4（@tailwindcss/postcss）
├── plugin.json           协议 innate.plugin.v1（iframe 轨道）
├── .npmrc                @innate 作用域 → 私有源
└── src/
    ├── app/{layout,page}.tsx
    └── styles/globals.css   @import "@innate/ui/globals.css"
```

- `--template domain` 生成 domain 骨架（轨道 A：与壳同一棵 React 树）。
- `@innate/ui` 与 CLI 的版本从私有源查最新；私有源不通时用占位版本，
  装完跑 `innate-fe-cli install --refresh` 刷成实际版本。
- `--no-install` 只生成文件不装依赖。

挂到壳里的三步：

```bash
# 1. 宿主仓 plugins.registry.yaml 加一行
#    iframes:
#      - id: my-app
#        from: ~/work/my-app
#        buildCommand: PLUGIN_BASE_PATH=/plugins/my-app pnpm build
# 2. 构建并导入
innate-fe-cli prepare --id my-app --force
# 3. 起壳
innate-fe-cli dev --profile <profile>
```

---

## 四、一键式启动

```bash
innate-fe-cli dev --profile examples-all
```

顺序固定：**store 校验 → gen 接缝 → prepare 静态插件 → 起 live iframe → 起壳**。

- 静态 iframe（相对路径 `iframeSrc`）缺产物才构建；
- live iframe（`http://localhost:<port>/`）用 `package.json` 的 `scripts.dev` 起；
- 壳固定在 4020，域名/插件清单来自 `plugins.registry.yaml` 的 profile。

> **壳只起一个**：vite 跑在 profile 解析出的壳目录里（`pnpm exec vite`），
> 不是 `pnpm --filter @innate/webshell exec vite`——后者会在整个 workspace 里
> 匹配所有同名副本（同时检出两份框架时就是两份），起出好几个 vite 抢端口；
> 而且哪个占住 4020 取决于启动顺序，接缝与 vite 服务目录可能不是同一份 →
> 壳里「0 个插件」。

> `dev` 是 **fail-fast** 的：它起的子进程里死一个，整组都会跟着停。
> 排查时别随手 kill 端口占用那个进程。

---

## 五、一键式发布：`innate-fe-cli release`

```bash
innate-fe-cli release --profile empty          # 宿主仓
innate-fe-cli release                          # 消费方项目
```

- **宿主仓**：`gen` → `prepare`（静态插件）→ `build`（壳）→ `assemble`（出 `deploy/`）
  → 打印该发哪去。`--to pages` 会额外提示怎么打成 Pages artifact。
- **消费方**：`pnpm build` → 校验产物（静态托管的硬要求：根必须有 `index.html`）
  → 打印部署指引。

它**不做「推上去」**这种有副作用的动作：产物落在磁盘上，最后一步只说该怎么发。

---

## 六、从零到能跑（消费方完整流程）

```bash
# 0. 有 bun 就能跑 CLI；没有就先装 bun（brew install bun / npm i -g bun）
bun innate-fe-cli/src/index.ts doctor

# 1. 一键装环境（node / pnpm / bun / 全局 CLI / 私有源 / 依赖）
bun innate-fe-cli/src/index.ts setup --yes

# 2. 建项目
innate-fe-cli init ~/work/my-app --name my-app

# 3. 装依赖（init 已带 --no-install 时）
cd ~/work/my-app && pnpm install

# 4. 起起来
pnpm dev            # http://localhost:4003

# 5. 接进壳（见第三节的三步）

# 6. 发布
innate-fe-cli release
```

---

## 七、排错速查

| 症状                              | 原因                                    | 处理                                                  |
| --------------------------------- | --------------------------------------- | ----------------------------------------------------- |
| `pnpm install` 一直重试           | 私有源没起 / token 缺失                 | `doctor` 看第 2 层；`registry start` 起源             |
| `No projects matched the filters` | 在 monorepo 根跑了一个非 workspace 的包 | 进那个包的目录再跑；或用 registry 的 buildCommand     |
| 壳里插件页空白                    | 静态产物没导入                          | `prepare --id <id> --force`                           |
| 壳里 0 个插件                     | 接缝与 vite 跑的不是同一份壳            | `doctor` 看工作区；确认 `shell:` 指向的目录           |
| iframe 里样式全丢                 | 静态导出没带 `PLUGIN_BASE_PATH`         | buildCommand 里加上（registry 里已默认带上）          |
| `doctor` 说 node 版本不够         | node < 22                               | 升级 node（CI 基线是 22）                             |
| pnpm 装出一堆 `.pnpm-store`       | 没走全局 store                          | `doctor` 第 4 层；跑 `scripts/init.ts` 持久化环境变量 |

---

## 相关

- [UC5 · 私有 registry 与 GitHub Packages](05-private-registry-and-github-packages.md)——
  私有源本体、token、发布身份
- [UC6 · 用 innate-fe-cli 从零建一个项目](06-create-new-project-with-cli.md)——
  四条路的取舍（仓内/仓外 × 独立/集成）
- [UC7 · 全局安装 CLI，在任意位置开发前端](07-global-cli-anywhere.md)——
  CLI 打成单文件二进制的细节
- [UC9 · profile 打包与独立 domain](09-profile-packaging-and-independent-domains.md)——
  profile 与产物怎么对应
