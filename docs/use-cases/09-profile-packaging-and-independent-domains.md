# UC9 · profile 打包与独立开发的 domain 如何合到一起

**目标**：回答一组打包问题——`plugin.registry.yaml` 到底管到哪一步、独立开发的小 domain
模块怎么跟基础仓一起打包、打包命令能不能按插件覆盖。这是 issue #37 整理出的选包事实源
说明；命令 flag 细节见 `innate-fe-cli/README.md`。

---

## 一、plugin.registry.yaml 管到的与管不到的

选包事实源是 `plugins.registry.yaml`（协议 `innate.web-plugin.packaging.v1`）。**所有
打包行为都以它为准**：这次 build 认哪些插件、从哪拿、用什么命令构建，全部由 profile
条目描述，CLI 不读第二份配置。

CLI 子命令与 registry 的关系：

| 子命令         | 读 registry 的什么                                                                  |
| -------------- | ----------------------------------------------------------------------------------- |
| `scan`         | profile 名单、每个 profile 选中的 domain / iframe（只读报告）                       |
| `gen`          | profile → `from` 复制 / 链接进 `domains/` 打包面，写接缝 `shells/webshell/src/gen/` |
| `dev`          | 同 `gen`，再按 profile 起 iframe 开发进程                                           |
| `prepare`      | profile 选中的相对路径 iframe：build + import 成 `public/plugins/<id>/`             |
| `verify-flags` | packed features（profile 的并集）与打包面对账，拦死开关                             |
| `all`          | scan → gen → prepare → build → assemble，全按 profile                               |
| `pages pack`   | 文稿仓的 `plugin.registry.yaml`（另一个协议 `innate.domain-pages.v1`）              |

**管不到的**（属于 plugin 自己，不进 registry）：

- plugin.json（`innate.plugin.v1`）：插件的 id / kind / 导航 / iframeSrc——插件身份由它声明
- iframe 的 `scripts.dev` / `scripts.build`：开发与默认构建命令，写在插件自己的 package.json
- overlay 开关（L2）：只能遮罩已进包的 id，进不进包由 profile（L1）决定

## 二、profile 条目完整形态

```yaml
protocol: innate.web-plugin.packaging.v1
version: 1
defaultProfile: workbench
shell: shells/webshell # 缺省值；profile 里可覆盖

profiles:
  empty: # 入库态空壳：接缝为空
    domains: []
    iframes: []
  workbench:
    domains:
      - id: dsh # 打包面已有 domains/dsh 就地用（不写 from）
        from: examples/dsh # 源码在 examples/dsh，gen 时复制/链接进 domains/dsh
        buildCommand: pnpm run gen # 可选：复制前在源目录执行的打包命令
    iframes:
      - id: wandesk-ui
        from: examples/wandesk-ui
        buildCommand: pnpm build:static # 可选：prepare 时替代 scripts.build
```

字段语义：

| 字段           | domain（轨道 A）                                         | iframe（轨道 B）                                               |
| -------------- | -------------------------------------------------------- | -------------------------------------------------------------- |
| `id`           | 打包面目录名，必须匹配 `PLUGIN_ID_RE`                    | 同左；还要与 plugin.json 的 id 一致                            |
| `from`         | 源码目录（相对 repo root 或绝对）。缺省 = 打包面就地源码 | 插件目录，缺省从 `apps/`、e2e fixtures 扫描                    |
| `buildCommand` | **gen 复制前**在 from 源目录执行（如代码生成、产物前置） | **prepare 时**替代 `pnpm --filter <pkg> build`，在插件目录执行 |

`buildCommand` 缺省就是不构建：domain 源码直接进壳（壳的构建器消费 TS 源码），iframe
用自己 package.json 的 `scripts.build`。**只有命令特殊（非默认）的插件才写**，写法见
`innate-fe-cli/README.md` §prepare。

## 三、独立开发的小 domain 怎么一起打包

场景：小 domain（如 workbench 的 dsh / pi / flashcard）在自己的仓库或 examples 仓里
独立开发、独立提交，基础壳不想把它们的源码收进来。三层各管一段：

```text
┌─ 基础仓（本仓 / 消费方仓）─────────────────────────────────────────┐
│ packages/*（@innate/ui 等） ──私有源──→ 消费方 node_modules        │
│ shells/webshell（壳）      ──私有源──→ 消费方 node_modules        │
│ @innate/innate-fe-cli      ──私有源──→ 消费方 devDependencies     │
└──────────────────────────────────────────────────────────────────┘
┌─ 消费方仓（如 agent-learning-workbench）──────────────────────────┐
│ plugins.registry.yaml   ← 选包事实源：profile + from + buildCommand│
│ examples/<id>/          ← domain 源码（独立开发，可独立成仓检出）  │
│ domains/<id>/           ← gen 的打包面（生成物，gitignore）        │
│ shells/webshell/src/gen/← gen 写的接缝（消费方入库的是空壳接缝）   │
└──────────────────────────────────────────────────────────────────┘
```

流程（消费方仓内）：

1. **接入私有源**（一次性）：`innate-fe-cli install` —— 发布基础仓 `@innate/*` +
   CLI 自己，写 `.npmrc`，CLI 进 `devDependencies`。此后 CLI 命令来自
   `node_modules/.bin/innate-fe-cli`，**不依赖基础仓在哪个本地目录**。
2. **登记插件**：`plugins.registry.yaml` 的目标 profile 里加
   `{ id, from: examples/<id> }`；命令特殊再加 `buildCommand`。
3. **打包**：`innate-fe-cli gen --profile <name>`（或 `dev` / `all`）。CLI 把
   `examples/<id>` 复制/链接进 `domains/<id>`，自动 `pnpm install` 收敛 lockfile，
   写接缝；壳构建时 domain 打进同一棵 React 树。
4. **domain 独立开发**：源码目录不变（`examples/<id>`，可以是从独立仓检出的子目录），
   想单独跑它自己的测试/构建就在那个目录里跑——`buildCommand` 负责把「特殊的命令」
   带进打包流程，默认命令不用写。
5. **入库红线**：提交的 `pnpm-lock.yaml` 不得有 `domains/*` importer（`gen empty`
   会收掉）；`shells/webshell/src/gen/` 入库的只有空壳接缝。

> examples 仓（qdriven/innate-fe-examples）就是这种模式：它有 `plugins.registry.yaml`
> 与 `examples/<id>`，但没有 `packages/`，不会被误认成要发布的基础仓。

## 四、静态站部署（GitHub Pages）

`innate-fe-cli all --profile <name>` 产出 `deploy/` 静态目录（壳 dist + 静态 iframe +
manifest.json）。部署到 GitHub Pages 的标准 workflow 模版随 CLI 发布：

```bash
# 模版位置（基础仓或 node_modules 里都有）
innate-fe-cli/templates/deploy-static-site.yml     # 基础仓路径
node_modules/@innate/innate-fe-cli/templates/deploy-static-site.yml
```

复制到消费方仓 `.github/workflows/`，改两个环境变量：`PROFILE`（profile 名）与
`PUBLIC_PATH`（项目站必须 `/repo`/；用户站 `/`）。`PUBLIC_PATH` 在构建期由壳的
vite `base` 与静态 iframe import 前缀消费，Pages 子路径部署才不会白屏。

私有源依赖（GitHub Packages）时在模版里打开注释掉的 auth 步骤，`NPM_TOKEN` 放 secrets。

## 相关

- [03-domains-in-shell.md](./03-domains-in-shell.md) —— domain 轨道细节与 `from` 语义
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 私有源与 install
- `innate-fe-cli/README.md` —— 命令与 flag 事实源；`packages/plugin-protocol/src/packaging.ts` —— 协议校验
