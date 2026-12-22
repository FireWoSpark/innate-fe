import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  FE_ROOT_CONFIG_BASENAME,
  FE_ROOT_ENV,
  collectInnateDepNames,
  ensureCliDevDependency,
  refreshInnateRanges,
  rewriteWorkspaceDeps,
  resolveConsumerDir,
  resolveFeRoot,
  type ResolveFeRootIo,
} from "./install"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-install-"))

/** 隔离真实 home：装过全局 CLI 的机器上 ~/.innate-fe-cli.json 会让 config 抢在 auto 前。 */
const isolatedHome = join(tmp, "isolated-home")
mkdirSync(isolatedHome, { recursive: true })

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

/**
 * 造一个基础仓：plugins.registry.yaml + packages/ 里至少一个 @innate/* 包。
 *
 * 判定标准是「真有可发布的 @innate/* 包」，不是「有 packages/ 目录」——消费方仓
 * 也会自带选包清单和自己的 packages/（业务包），那种目录不是基础仓。
 */
function makeFeRoot(name: string): string {
  const dir = join(tmp, name)
  mkdirSync(join(dir, "packages", "ui"), { recursive: true })
  writeFileSync(
    join(dir, "packages", "ui", "package.json"),
    JSON.stringify({ name: "@innate/ui", version: "0.1.0" })
  )
  writeFileSync(join(dir, "plugins.registry.yaml"), "# marker\n")
  return dir
}

/**
 * 隔离默认来源：flagRoot 给一个不存在的哨兵路径（undefined 会穿透到 peekRepoRoot，
 * 测试进程里 root.test.ts 可能已设置缓存，造成用例顺序依赖），env 置空，
 * homeDir 指向无配置文件的隔离目录，cwdDir 指向无 marker 的哨兵路径（默认 process.cwd()
 * 就是本仓根，会被"当前目录所在的基础仓"抢先命中），selfDir 同样给哨兵路径
 * （默认 import.meta.dir 就是本仓的 CLI 源码目录，会被"CLI 自己所在的基础仓"抢先命中）。
 * fs 不注入，走真实文件系统（用例在 tmp 里自建目录）。
 */
function baseIo(overrides: Partial<ResolveFeRootIo> = {}): ResolveFeRootIo {
  return {
    flagRoot: join(tmp, "no-flag-root"),
    env: {},
    homeDir: isolatedHome,
    cwdDir: join(tmp, "no-cwd-root"),
    selfDir: join(tmp, "no-self-root"),
    ...overrides,
  }
}

describe("resolveFeRoot 定位基础仓", () => {
  it("--root 优先于环境变量与配置文件", () => {
    const flag = makeFeRoot("flag-root")
    const env = makeFeRoot("env-root")
    const res = resolveFeRoot(
      join(tmp, "consumer"),
      baseIo({
        flagRoot: flag,
        env: { [FE_ROOT_ENV]: env },
      })
    )
    expect(res.source).toBe("flag")
    expect(res.root).toBe(flag)
  })

  it("环境变量 INNATE_FE_ROOT 次之", () => {
    const envRoot = makeFeRoot("env-only")
    const res = resolveFeRoot(
      join(tmp, "consumer"),
      baseIo({ env: { [FE_ROOT_ENV]: envRoot } })
    )
    expect(res.source).toBe("env")
    expect(res.root).toBe(envRoot)
  })

  it("配置文件：消费方目录优先于 home", () => {
    const local = makeFeRoot("cfg-local")
    const homeCfg = makeFeRoot("cfg-home")
    const consumer = join(tmp, "cfg-consumer")
    const home = join(tmp, "cfg-home-dir")
    mkdirSync(consumer, { recursive: true })
    mkdirSync(home, { recursive: true })
    writeFileSync(
      join(consumer, FE_ROOT_CONFIG_BASENAME),
      JSON.stringify({ feRoot: local })
    )
    writeFileSync(
      join(home, FE_ROOT_CONFIG_BASENAME),
      JSON.stringify({ feRoot: homeCfg })
    )
    const res = resolveFeRoot(consumer, baseIo({ homeDir: home }))
    expect(res.source).toBe("config")
    expect(res.root).toBe(local)
    expect(res.detail).toBe(join(consumer, FE_ROOT_CONFIG_BASENAME))
  })

  it("当前目录所在的基础仓优先于配置文件（人就在这棵树里）", () => {
    const cwdRoot = makeFeRoot("cwd-root")
    const cfgRoot = makeFeRoot("cfg-root")
    const consumer = join(tmp, "cwd-consumer")
    const home = join(tmp, "cwd-home")
    mkdirSync(consumer, { recursive: true })
    mkdirSync(home, { recursive: true })
    writeFileSync(
      join(home, FE_ROOT_CONFIG_BASENAME),
      JSON.stringify({ feRoot: cfgRoot })
    )
    const res = resolveFeRoot(
      consumer,
      baseIo({ cwdDir: join(cwdRoot, "packages"), homeDir: home })
    )
    expect(res.source).toBe("cwd")
    expect(res.root).toBe(cwdRoot)
  })

  it("消费方目录所在的基础仓优先于配置文件", () => {
    const fe = makeFeRoot("consumer-fe")
    const cfgRoot = makeFeRoot("cfg-root-2")
    const home = join(tmp, "consumer-home")
    mkdirSync(home, { recursive: true })
    writeFileSync(
      join(home, FE_ROOT_CONFIG_BASENAME),
      JSON.stringify({ feRoot: cfgRoot })
    )
    const consumer = join(fe, "apps", "some-app")
    mkdirSync(consumer, { recursive: true })
    const res = resolveFeRoot(consumer, baseIo({ homeDir: home }))
    expect(res.source).toBe("auto")
    expect(res.root).toBe(fe)
  })

  it("配置文件不是合法 JSON 时报错", () => {
    const consumer = join(tmp, "cfg-bad")
    mkdirSync(consumer, { recursive: true })
    writeFileSync(join(consumer, FE_ROOT_CONFIG_BASENAME), "{oops")
    expect(() => resolveFeRoot(consumer, baseIo())).toThrow("不是合法 JSON")
  })

  it("自动发现：消费方祖先目录下的约定子路径 framework/innate-fe", () => {
    // 结构：tmp/auto/framework/innate-fe + tmp/auto/apps/consumer
    const base = join(tmp, "auto")
    const feDir = join(base, "framework", "innate-fe")
    mkdirSync(join(feDir, "packages", "ui"), { recursive: true })
    writeFileSync(
      join(feDir, "packages", "ui", "package.json"),
      JSON.stringify({ name: "@innate/ui", version: "0.1.0" })
    )
    writeFileSync(join(feDir, "plugins.registry.yaml"), "# marker\n")
    const consumer = join(base, "apps", "consumer")
    mkdirSync(consumer, { recursive: true })
    const res = resolveFeRoot(consumer, baseIo())
    expect(res.source).toBe("auto")
    expect(res.root).toBe(feDir)
  })

  it("CLI 自己所在的基础仓：不用任何配置就能定位", () => {
    // bun 直跑 <feRoot>/innate-fe-cli/src/index.ts 时，CLI 自己就在那棵树里
    const fe = makeFeRoot("self-fe-root")
    const res = resolveFeRoot(
      join(tmp, "some-consumer"),
      baseIo({ selfDir: join(fe, "innate-fe-cli", "src", "commands") })
    )
    expect(res.source).toBe("self")
    expect(res.root).toBe(fe)
  })

  it("消费方自带 plugins.registry.yaml 与 packages/（业务包）时不算基础仓，继续往后找", () => {
    // 消费方仓：有自己的选包清单 + packages/tutorial-kit（不是 @innate/*）。
    // 它必须被跳过，否则 publish 会去它的 packages/ 里找 @innate/* 而失败。
    const base = join(tmp, "auto-consumer")
    const consumer = join(base, "apps", "my-app")
    mkdirSync(join(consumer, "packages", "tutorial-kit"), { recursive: true })
    writeFileSync(
      join(consumer, "packages", "tutorial-kit", "package.json"),
      JSON.stringify({ name: "tutorial-kit", version: "0.1.0" })
    )
    writeFileSync(join(consumer, "plugins.registry.yaml"), "# consumer\n")
    // 真正的基础仓在约定子路径下
    const fe = join(base, "framework", "innate-fe")
    mkdirSync(join(fe, "packages", "ui"), { recursive: true })
    writeFileSync(
      join(fe, "packages", "ui", "package.json"),
      JSON.stringify({ name: "@innate/ui", version: "0.1.0" })
    )
    writeFileSync(join(fe, "plugins.registry.yaml"), "# marker\n")
    const res = resolveFeRoot(
      consumer,
      baseIo({ cwdDir: join(consumer, "domains", "excel-animation") })
    )
    expect(res.root).toBe(fe)
    expect(res.source).toBe("auto")
  })

  it("自动发现：消费方本身在基础仓内（祖先命中）", () => {
    const fe = makeFeRoot("inside-fe")
    const consumer = join(fe, "apps", "some-app")
    mkdirSync(consumer, { recursive: true })
    const res = resolveFeRoot(consumer, baseIo())
    expect(res.source).toBe("auto")
    expect(res.root).toBe(fe)
  })

  it("消费方自带 plugins.registry.yaml 但没有 packages/ 时，继续自动发现 base/innate-fe", () => {
    const layout = join(tmp, "layout-skip")
    const consumer = join(layout, "innate-apps", "innate-fe-examples")
    mkdirSync(consumer, { recursive: true })
    writeFileSync(join(consumer, "plugins.registry.yaml"), "# consumer\n")
    const fe = join(layout, "base", "innate-fe")
    mkdirSync(join(fe, "packages", "ui"), { recursive: true })
    writeFileSync(
      join(fe, "packages", "ui", "package.json"),
      JSON.stringify({ name: "@innate/ui", version: "0.1.0" })
    )
    writeFileSync(join(fe, "plugins.registry.yaml"), "# base\n")
    const res = resolveFeRoot(consumer, baseIo({ cwdDir: consumer }))
    expect(res.source).toBe("auto")
    expect(res.root).toBe(fe)
  })

  it("都找不到时报错并提示四种途径", () => {
    // exists 只认 tmp 沙箱：机器祖先目录（如系统 Temp）残留的 plugins.registry.yaml 不影响
    expect(() =>
      resolveFeRoot(
        join(tmp, "nowhere"),
        baseIo({
          existsSync: (p) => p.startsWith(tmp) && existsSync(p),
        })
      )
    ).toThrow(FE_ROOT_ENV)
  })
})

describe("resolveConsumerDir：消费方目录定位", () => {
  it("在子目录里跑时上溯到 pnpm workspace 根", () => {
    const root = join(tmp, "ws-root")
    const domain = join(root, "domains", "excel-animation")
    mkdirSync(domain, { recursive: true })
    writeFileSync(
      join(root, "pnpm-workspace.yaml"),
      "packages:\n  - domains/*\n"
    )
    writeFileSync(join(root, "package.json"), "{}\n")
    expect(resolveConsumerDir(domain)).toBe(root)
  })

  it("workspace 根之外没有 pnpm-workspace.yaml 时退回起始目录", () => {
    const plain = join(tmp, "plain-dir")
    mkdirSync(plain, { recursive: true })
    expect(resolveConsumerDir(plain)).toBe(plain)
  })
})

describe("纯消费方模式：包名与版本刷新", () => {
  it("collectInnateDepNames 只收 @innate/* 的包名，去重保序", () => {
    const names = collectInnateDepNames({
      dependencies: { "@innate/ui": "^0.1.2", react: "^19" },
      devDependencies: { "@innate/innate-fe-cli": "^0.1.1" },
      peerDependencies: { "@innate/web-domain": "^0.1.1" },
    })
    expect(names).toEqual([
      "@innate/ui",
      "@innate/innate-fe-cli",
      "@innate/web-domain",
    ])
  })

  it("refreshInnateRanges 把 @innate/* 的范围刷到 registry 最新版本", () => {
    const { next, changes, missing } = refreshInnateRanges(
      {
        dependencies: { "@innate/ui": "^0.1.2", react: "^19.0.0" },
        devDependencies: { "@innate/innate-fe-cli": "^0.1.1" },
      },
      new Map([
        ["@innate/ui", "0.2.0"],
        ["@innate/innate-fe-cli", "0.1.2"],
      ])
    )
    const deps = next.dependencies as Record<string, string>
    expect(deps["@innate/ui"]).toBe("^0.2.0")
    expect(deps.react).toBe("^19.0.0") // 非 @innate/* 不动
    expect(
      (next.devDependencies as Record<string, string>)["@innate/innate-fe-cli"]
    ).toBe("^0.1.2")
    expect(changes).toHaveLength(2)
    expect(missing).toHaveLength(0)
  })

  it("refreshInnateRanges：registry 上没有的包进 missing，范围保持原样", () => {
    const { next, changes, missing } = refreshInnateRanges(
      { dependencies: { "@innate/ui": "^0.1.2" } },
      new Map()
    )
    expect((next.dependencies as Record<string, string>)["@innate/ui"]).toBe(
      "^0.1.2"
    )
    expect(changes).toHaveLength(0)
    expect(missing).toEqual(["@innate/ui"])
  })

  it("refreshInnateRanges：workspace: 协议也被刷成版本范围", () => {
    const { next } = refreshInnateRanges(
      { dependencies: { "@innate/ui": "workspace:*" } },
      new Map([["@innate/ui", "0.1.2"]])
    )
    expect((next.dependencies as Record<string, string>)["@innate/ui"]).toBe(
      "^0.1.2"
    )
  })

  it("refreshInnateRanges：已是目标范围时幂等，不产生改动", () => {
    const { changes } = refreshInnateRanges(
      { dependencies: { "@innate/ui": "^0.1.2" } },
      new Map([["@innate/ui", "0.1.2"]])
    )
    expect(changes).toHaveLength(0)
  })
})

describe("rewriteWorkspaceDeps 改写 workspace 协议", () => {
  const published = new Map([
    ["@innate/ui", "0.1.0"],
    ["@innate/web-domain", "0.2.0"],
  ])

  it("workspace:* 改写为 ^版本，范围型 workspace 保留范围", () => {
    const { next, changes, missing } = rewriteWorkspaceDeps(
      {
        dependencies: {
          "@innate/ui": "workspace:*",
          "@innate/web-domain": "workspace:~0.2.0",
          react: "^19.0.0",
        },
        devDependencies: { "@innate/ui": "workspace:^0.1.0" },
      },
      published
    )
    expect((next.dependencies as Record<string, string>)["@innate/ui"]).toBe(
      "^0.1.0"
    )
    expect(
      (next.dependencies as Record<string, string>)["@innate/web-domain"]
    ).toBe("~0.2.0")
    expect((next.dependencies as Record<string, string>).react).toBe("^19.0.0")
    expect((next.devDependencies as Record<string, string>)["@innate/ui"]).toBe(
      "^0.1.0"
    )
    expect(changes).toHaveLength(3)
    expect(missing).toHaveLength(0)
  })

  it("幂等：已是普通范围的 @innate 条目不动", () => {
    const { next, changes } = rewriteWorkspaceDeps(
      { dependencies: { "@innate/ui": "^0.1.0" } },
      published
    )
    expect((next.dependencies as Record<string, string>)["@innate/ui"]).toBe(
      "^0.1.0"
    )
    expect(changes).toHaveLength(0)
  })

  it("非 @innate 的 workspace 依赖不动", () => {
    const { next, changes } = rewriteWorkspaceDeps(
      { dependencies: { "@other/pkg": "workspace:*" } },
      published
    )
    expect((next.dependencies as Record<string, string>)["@other/pkg"]).toBe(
      "workspace:*"
    )
    expect(changes).toHaveLength(0)
  })

  it("发布集合里没有的 @innate 包收集到 missing", () => {
    const { missing } = rewriteWorkspaceDeps(
      { dependencies: { "@innate/tsconfig": "workspace:*" } },
      published
    )
    expect(missing).toEqual(["@innate/tsconfig"])
  })
})

describe("rewriteWorkspaceDeps 发布身份重命名", () => {
  const published = new Map([["@variableway/ui", "0.2.0"]])
  const renames = new Map([["@innate/ui", "@variableway/ui"]])

  it("workspace:* 同时改键名与范围", () => {
    const { next, changes, missing } = rewriteWorkspaceDeps(
      { dependencies: { "@innate/ui": "workspace:*" } },
      published,
      renames
    )
    const deps = next.dependencies as Record<string, string>
    expect(deps["@variableway/ui"]).toBe("^0.2.0")
    expect(deps["@innate/ui"]).toBeUndefined()
    expect(changes).toHaveLength(1)
    expect(missing).toHaveLength(0)
  })

  it("已是发布名的普通范围不动（幂等）", () => {
    const { next, changes } = rewriteWorkspaceDeps(
      { dependencies: { "@variableway/ui": "^0.2.0" } },
      published,
      renames
    )
    expect(
      (next.dependencies as Record<string, string>)["@variableway/ui"]
    ).toBe("^0.2.0")
    expect(changes).toHaveLength(0)
  })
})

describe("ensureCliDevDependency：CLI 写进消费方 devDependencies", () => {
  it("没有 devDependencies 时新增", () => {
    const { next, change } = ensureCliDevDependency(
      { name: "consumer" },
      "@innate/innate-fe-cli",
      "0.1.0"
    )
    expect(change).toBe("@innate/innate-fe-cli@^0.1.0")
    expect(next.devDependencies).toEqual({ "@innate/innate-fe-cli": "^0.1.0" })
  })

  it("清掉旧的无 scope 键并换成私有源包名", () => {
    const { next, change } = ensureCliDevDependency(
      {
        devDependencies: {
          "innate-fe-cli": "file:../innate-fe/innate-fe-cli",
          typescript: "^5.0.0",
        },
      },
      "@innate/innate-fe-cli",
      "0.1.0"
    )
    expect(change).toBe("innate-fe-cli → @innate/innate-fe-cli@^0.1.0")
    expect(next.devDependencies).toEqual({
      "@innate/innate-fe-cli": "^0.1.0",
      typescript: "^5.0.0",
    })
  })

  it("已是目标 range 且无旧键：幂等不改写", () => {
    const pkg = { devDependencies: { "@innate/innate-fe-cli": "^0.1.0" } }
    const { next, change } = ensureCliDevDependency(
      pkg,
      "@innate/innate-fe-cli",
      "0.1.0"
    )
    expect(change).toBeUndefined()
    expect(next).toBe(pkg)
  })

  it("版本升级时刷新 range（--bump 后跟随新版本）", () => {
    const { next, change } = ensureCliDevDependency(
      { devDependencies: { "@innate/innate-fe-cli": "^0.1.0" } },
      "@innate/innate-fe-cli",
      "0.2.0"
    )
    expect(change).toBe("@innate/innate-fe-cli@^0.2.0")
    expect(next.devDependencies).toEqual({ "@innate/innate-fe-cli": "^0.2.0" })
  })

  it("--publish-as 时用改写后的包名", () => {
    const { next } = ensureCliDevDependency(
      { devDependencies: {} },
      "@variableway/innate-fe-cli",
      "0.1.0"
    )
    expect(next.devDependencies).toEqual({
      "@variableway/innate-fe-cli": "^0.1.0",
    })
  })
})
