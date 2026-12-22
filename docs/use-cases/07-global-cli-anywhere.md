# UC7 · 全局安装 CLI，在任意位置开发前端

**场景**：把 `innate-fe-cli` 用 Bun 编译成**单个二进制**装进 `~/.local/bin`，
从此在任何目录、任何新建项目里都能敲 `innate-fe` 开发前端——不必 `cd` 进
monorepo，也不必先起 `bun` / `pnpm`。

> 一句话：**Bun 可以 build binary**。`bun build --compile` 把 TypeScript
> 源码和 Bun 运行时打成一个可执行文件，和 Go 编译出的二进制一样自带运行时，
> 目标机器不需要装 Node/Bun。

> 建项目本身（domain / iframe 骨架、接入壳）见
> [UC6 · 从零建项目](06-create-new-project-with-cli.md)；本篇专注
> **怎么把 CLI 装成全局命令，以及在任意位置怎么用它开发前端**。

---

## 前置条件

- 已安装 [Bun](https://bun.sh)（`bun --version` ≥ 1.x）
- 已 clone 本仓库（下称 `$FE`，即 `plugins.registry.yaml` 所在的仓库根）
- `~/.local/bin` 在 `PATH` 中

---

## 一、打 binary

```bash
cd $FE/innate-fe-cli
bun install
bun run build:exe        # 当前系统 → $WORKSPACE/bin/innate-fe-cli(.exe)
```

仓库根等价入口：

```bash
pnpm run cli:build       # 当前系统
pnpm run cli:build:win   # 交叉编译 windows x64
pnpm run cli:build:mac   # 交叉编译 darwin arm64
pnpm run cli:build:linux # 交叉编译 linux x64
```

**预期看到**：

```
[9ms]  bundle  26 modules
[316ms] compile  ../bin/innate-fe-cli.exe
```

> **注意产物路径**：`innate-fe-cli/package.json` 里 `--outfile ../bin/...`
> 是相对 `innate-fe-cli/` 的上一级目录，也就是**仓库根**的 `bin/` 里
> （仓库在 `~/work/innate-fe` 时，产物是 `~/work/innate-fe/bin/innate-fe-cli.exe`）。
> 该目录已被根 `.gitignore` 的 `/bin/` 忽略，不会误入版本库。
> 找不到产物时用跨平台方式定位：

```bash
ls -1 "$(git rev-parse --show-toplevel)/bin" 2>/dev/null || echo "产物不在默认位置"
```

> **历史坑**：CLI 从 `tools/innate-fe-cli` 搬到仓根时，这里少改了一级，
> `--outfile` 仍指向 `../../bin`，产物落到了**仓库外的上一级目录**——
> `publish-writing-shell.yml` 在 CI 里 `gh release create bin/innate-fe-cli-linux-x64`
> 找不到文件，发布因此失败。

## 二、安装到 PATH 目录

```bash
SRC="$(git rev-parse --show-toplevel)/bin/innate-fe-cli.exe"   # Windows
DST="$HOME/.local/bin"

mkdir -p "$DST"
cp "$SRC" "$DST/innate-fe-cli.exe"

# Windows：4 个命令名共享同一份磁盘数据（NTFS 硬链接，省 3 份空间）
cd "$DST"
fsutil hardlink create innate-fe-cli  innate-fe-cli.exe
fsutil hardlink create innate-fe.exe  innate-fe-cli.exe
fsutil hardlink create innate-fe      innate-fe-cli.exe
```

macOS / Linux 直接 `cp` + `chmod +x` 两个名字即可（`innate-fe-cli` 与
`innate-fe`，二进制约 90MB，或用 `ln` 硬链接）。

> **Windows 注意**：`$HOME/.local/bin` 在 Windows 上是 `C:\Users\<你>\.local\bin`，
> **默认不在 PATH 里**。装完要么把该目录加进用户 PATH
> （`setx PATH "%PATH%;%USERPROFILE%\.local\bin"`），要么直接用仓库同级那个
> `bin/` 目录。改完 PATH 要开新终端才生效。

**验证**：

```bash
innate-fe --help
# 用法: innate-fe-cli <scan|gen|dev|prepare|verify-flags|build|preview|import|assemble|all|pages|shadcn> [flags]
```

## 三、和当前项目结合（use case）

CLI 会**从当前目录向上查找 `plugins.registry.yaml`** 来定位工作区（壳、
profile、插件清单都登记在这个文件里），也可以用 `--root <dir>` 显式指定。

### 在 innate-fe 仓库内（任意子目录）

```bash
cd $FE/shells/webshell        # 或 domains/、packages/ 的任何子目录
innate-fe scan              # 看 registry 里登记了什么
innate-fe gen --profile admin
innate-fe dev --profile admin
```

**预期看到**：`scan` 打印 domain / iframe / 静态插件清单；`dev` 按
profile 生成编排产物并启动壳开发服。

### 在任意其他位置（显式 --root）

```bash
cd ~/playground              # 任何目录
innate-fe scan   --root $FE
innate-fe dev    --root $FE --profile admin
innate-fe build  --root $FE --profile admin
```

**预期看到**：和在仓库内运行完全一致——`--root` 覆盖「向上找 registry」。

### 「基础仓」与「工作区」是两回事

- **工作区**（壳、profile、插件清单在哪）：从当前目录向上找 `plugins.registry.yaml`，或 `--root <dir>`。
- **基础仓**（要发布的 `@innate/*` 包来自哪棵树）：只在**发布**时需要，解析顺序是
  `--root` > `INNATE_FE_ROOT` > 当前目录所在的基础仓 > **CLI 自己所在的基础仓** >
  消费方目录所在的基础仓 > 配置文件 `.innate-fe-cli.json` > 约定子路径自动发现。

「CLI 自己所在的基础仓」这条让全局安装的二进制也能认出自己来自哪棵树：bun 直跑
`<feRoot>/innate-fe-cli/src/index.ts` 时 CLI 自己就在那棵树里；从私有源装的 bundle 落在
消费方 `node_modules/` 下，向上找到的是消费方仓——它没有 `@innate/*` 包，判定会自动跳过。

消费方侧的 `install --refresh` / `--no-publish` 是**纯消费方模式**：只读 registry，
不需要基础仓，也不依赖任何本地路径。

### 新建项目后接入前端开发

在**任意位置**新建前端项目，用全局 CLI 接入。**两条轨道接法不同**：

**轨道 B · iframe 插件**——`import` 导入**静态产物**（产物根必须有 `index.html`）：

```bash
cd ~/projects/my-app
pnpm build                      # 先出纯静态产物

innate-fe import my-app --from ~/projects/my-app/dist --trust-source
# 拷到 public/plugins/my-app/，并在 static-manifests.json 登记
```

**轨道 A · domain**——`import` **不管 domain**，domain 靠 profile 的 `from:` 登记，
源码进仓后由 `gen` 复制进打包面：

```yaml
# $FE/plugins.registry.yaml
profiles:
  admin:
    domains:
      - id: my-domain
        from: examples/my-domain
    iframes: []
```

> 直接 `import` 一个**源码目录**会失败：`import` 要的是构建产物，
> 报 `产物根缺少 index.html（纯静态约定）` 就是指这个。

接进壳里开发：

```bash
innate-fe gen   --profile admin     # 重新生成编排
innate-fe dev   --profile admin     # 挂进壳里开发
innate-fe shadcn add button         # 共享 UI 组件
```

**预期看到**：`gen` 的产物里出现新插件，`dev` 启动的壳工作台里能访问它。

**验证**：

```bash
innate-fe verify-flags --profile admin        # 特性开关一致性
innate-fe prepare --id my-app --dry-run        # 先看会做什么
```

---

## 机制说明

| 机制                  | 说明                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `bun build --compile` | 把 `src/index.ts`（25 个模块）+ Bun 运行时编译成单文件；零 npm 运行时依赖，所以产物即插即用                                |
| 交叉编译              | `--target bun-darwin-arm64 / bun-linux-x64 / bun-windows-x64`，在任一平台都能打出其他平台的 binary                         |
| registry 发现         | 向上逐级找 `plugins.registry.yaml`；`--root` 显式指定，适合「人不在仓库里」的全局调用                                      |
| 硬链接安装            | Windows 下 `fsutil hardlink create` 让 `innate-fe` / `innate-fe-cli`（及 `.exe`）共享同一份磁盘数据，4 个名字只占 1 份空间 |

## 常见坑

| 现象                            | 处理                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `innate-fe: command not found`  | `~/.local/bin` 不在 `PATH`，或忘了开新终端                                                   |
| 找不到 `innate-fe-cli.exe` 产物 | `--outfile ../bin` 相对 `innate-fe-cli/` 的上一级，即仓库根的 `bin/`；见上文「注意产物路径」 |
| 在仓库外运行报找不到 registry   | 加 `--root <仓库根>`；registry 文件名必须是 `plugins.registry.yaml`                          |
| Windows 只有 `.exe` 名没有裸名  | bash 优先命中无后缀名，两个名字都要有；用硬链接不占双倍空间                                  |
| 硬链接 `fsutil` 报跨卷          | 源和目标必须在同一 NTFS 卷（都在 `C:` 即可）                                                 |
| 换了机器 binary 跑不起来        | 交叉编译目标选错平台；用 `build:exe` 重打当前平台版本                                        |
