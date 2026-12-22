import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  catalogIframePlugins,
  loadIframeFromProfileSelects,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
  type CatalogPlugin,
} from "./catalog"
import {
  collectIframeDevApps,
  findStaticDist,
  iframeSrcPort,
  isLocalLiveIframeSrc,
  isStaticIframeSrc,
  planDev,
  planPrepare,
  readPackageDevHints,
  summarizeDevPlan,
  type IframeDevApp,
  WEBSHELL_PORT,
} from "./dev-plan"
import { loadPackagingRegistry, lookupProfile } from "./packaging"
import { clearRepoRoot, paths, setRepoRoot } from "../root"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-dev-plan-"))

// 自包含的 profile 仓库夹具：examples/* 已迁出到 innate-fe-examples 仓，
// 框架仓的 plugins.registry.yaml 只剩 empty profile。这里的夹具复制了
// empty / admin / e2e / iframe-two / mixed 五个 profile + web-showcase /
// wandesk-ui / example-external 三个最小插件，让 dev/prepare 的 profile
// 解析接线可被测试，而不依赖已迁出的 examples 应用。
const FIXTURE_ROOT = join(import.meta.dir, "../../test-fixtures")

beforeAll(() => {
  // 让 paths()/scanRepoIframePlugins() 命中夹具仓（框架仓只剩 empty profile）。
  // dry-run 子进程用 cwd=FIXTURE_ROOT 自行探测，不依赖这里的缓存。
  setRepoRoot(FIXTURE_ROOT)
})

afterAll(() => {
  clearRepoRoot()
  rmSync(tmp, { recursive: true, force: true })
})

function app(
  partial: Partial<IframeDevApp> & Pick<IframeDevApp, "id" | "iframeSrc">
): IframeDevApp {
  return {
    absDir: join(FIXTURE_ROOT, "apps", partial.id),
    hasDevScript: false,
    hasBuildScript: false,
    staticReady: false,
    ...partial,
  }
}

describe("iframeSrc 判定", () => {
  it("相对路径是同源静态", () => {
    expect(isStaticIframeSrc("/plugins/wandesk-ui/index.html")).toBe(true)
    expect(isStaticIframeSrc("http://localhost:4003/")).toBe(false)
  })

  it("localhost / 127.0.0.1 才算本机 live", () => {
    expect(isLocalLiveIframeSrc("http://localhost:4003/")).toBe(true)
    expect(isLocalLiveIframeSrc("http://127.0.0.1:4010/")).toBe(true)
    expect(isLocalLiveIframeSrc("https://cdn.example.com/app")).toBe(false)
    expect(isLocalLiveIframeSrc("/plugins/x/index.html")).toBe(false)
  })

  it("从 URL 读端口，缺省不算", () => {
    expect(iframeSrcPort("http://localhost:4003/")).toBe(4003)
    expect(iframeSrcPort("http://localhost/")).toBeUndefined()
    expect(iframeSrcPort("/plugins/x")).toBeUndefined()
  })
})

describe("planDev：profile → 命令", () => {
  const showcase = app({
    id: "web-showcase",
    iframeSrc: "http://localhost:4003/",
    packageName: "@innate/web-showcase",
    hasDevScript: true,
  })
  const wandesk = app({
    id: "wandesk-ui",
    iframeSrc: "/plugins/wandesk-ui/index.html",
    packageName: "@innate/wandesk-ui",
    hasBuildScript: true,
    displayName: "Wandesktop",
  })
  const fixture = app({
    id: "example-external",
    iframeSrc: "http://localhost:5501/index.html",
  })

  it("empty：只 gen + 壳，不起 iframe", () => {
    expect(summarizeDevPlan(planDev("empty", []))).toEqual([
      "gen empty",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
  })

  it("起壳：命令不带 --filter，且 cwd 是壳目录（多份同名壳时只起一个 vite）", () => {
    const plan = planDev("empty", [], { webshellDir: "/repo/shells/webshell" })
    const shell = plan.items.find((i) => i.kind === "start-webshell")
    expect(shell).toMatchObject({
      cmd: ["pnpm", "exec", "vite", "--port", String(WEBSHELL_PORT)],
      cwd: "/repo/shells/webshell",
    })
    // --filter 会在整个 workspace 匹配所有同名副本 → 多个 vite 抢同一个端口
    expect(shell && "cmd" in shell ? shell.cmd.join(" ") : "").not.toContain(
      "--filter"
    )
  })

  it("admin：domain 进壳，不另起 standalone", () => {
    expect(summarizeDevPlan(planDev("admin", []))).toEqual([
      "gen admin",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
  })

  it("iframe-apps：live 起 showcase；静态缺产物才 prepare wandesk", () => {
    const plan = planDev("iframe-apps", [showcase, wandesk])
    expect(summarizeDevPlan(plan)).toEqual([
      "prepare-static wandesk-ui pnpm --filter @innate/wandesk-ui build",
      "start-iframe web-showcase pnpm --filter @innate/web-showcase dev :4003",
      "gen iframe-apps",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
    // from: 插件可能在别的 workspace，spawn 必须用插件目录当 cwd
    const start = plan.items.find((i) => i.kind === "start-iframe")
    expect(start).toMatchObject({
      id: "web-showcase",
      cwd: join(FIXTURE_ROOT, "apps", "web-showcase"),
    })
  })

  it("静态已在 public/ 则不 prepare", () => {
    const plan = planDev("iframe-apps", [
      showcase,
      { ...wandesk, staticReady: true },
    ])
    expect(summarizeDevPlan(plan)).toEqual([
      "start-iframe web-showcase pnpm --filter @innate/web-showcase dev :4003",
      "gen iframe-apps",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
  })

  it("apps：union = iframe 进程 + gen apps（仍无 domain 第二服务）", () => {
    const plan = planDev("apps", [showcase, { ...wandesk, staticReady: true }])
    expect(summarizeDevPlan(plan)).toEqual([
      "start-iframe web-showcase pnpm --filter @innate/web-showcase dev :4003",
      "gen apps",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
  })

  it("e2e：夹具无 scripts.dev 则不起进程", () => {
    const plan = planDev("e2e", [fixture])
    expect(summarizeDevPlan(plan)).toEqual([
      "gen e2e",
      `start-webshell pnpm exec vite --port ${WEBSHELL_PORT}`,
    ])
    expect(plan.notes.some((n) => n.includes("example-external"))).toBe(true)
  })

  it("有 scripts.dev 但 iframeSrc 是远端 URL：不起 pnpm dev", () => {
    const plan = planDev("custom", [
      app({
        id: "hosted",
        iframeSrc: "https://cdn.example.com/app/",
        packageName: "@innate/hosted",
        hasDevScript: true,
      }),
    ])
    expect(
      summarizeDevPlan(plan).some((l) => l.startsWith("start-iframe"))
    ).toBe(false)
    expect(plan.notes.some((n) => n.includes("hosted"))).toBe(true)
  })

  it("静态缺产物且无 build：不编造 prepare", () => {
    const plan = planDev("iframe-apps", [
      app({
        id: "static-only",
        iframeSrc: "/plugins/static-only/index.html",
      }),
    ])
    expect(
      summarizeDevPlan(plan).some((l) => l.startsWith("prepare-static"))
    ).toBe(false)
  })
})

describe("planPrepare：只准备同源静态", () => {
  const wandesk = app({
    id: "wandesk-ui",
    iframeSrc: "/plugins/wandesk-ui/index.html",
    packageName: "@innate/wandesk-ui",
    hasBuildScript: true,
  })
  const showcase = app({
    id: "web-showcase",
    iframeSrc: "http://localhost:4003/",
    packageName: "@innate/web-showcase",
    hasDevScript: true,
  })

  it("profile 下相对路径 iframe 缺产物才 prepare", () => {
    const plan = planPrepare("iframe-apps", [wandesk, showcase])
    expect(summarizeDevPlan(plan)).toEqual([
      "prepare-static wandesk-ui pnpm --filter @innate/wandesk-ui build",
    ])
    expect(plan.notes.some((n) => n.includes("web-showcase"))).toBe(false)
  })

  it("已存在则跳过，--force 重建", () => {
    const ready = { ...wandesk, staticReady: true }
    const skip = planPrepare("iframe-apps", [ready])
    expect(summarizeDevPlan(skip)).toEqual([])
    expect(skip.notes.some((n) => n.includes("--force"))).toBe(true)

    const forced = planPrepare("iframe-apps", [ready], { force: true })
    expect(summarizeDevPlan(forced)).toEqual([
      "prepare-static wandesk-ui pnpm --filter @innate/wandesk-ui build",
    ])
  })

  it("--id 过滤；非相对路径不能静态 prepare", () => {
    const plan = planPrepare("apps", [wandesk, showcase], {
      onlyIds: ["web-showcase"],
    })
    expect(summarizeDevPlan(plan)).toEqual([])
    expect(plan.notes.some((n) => n.includes("不是相对路径"))).toBe(true)
  })

  it("未知 id 记 note", () => {
    const plan = planPrepare("iframe-apps", [wandesk], {
      onlyIds: ["no-such-app"],
    })
    expect(summarizeDevPlan(plan)).toEqual([])
    expect(plan.notes.some((n) => n.includes("no-such-app"))).toBe(true)
  })

  it("buildCommand 覆盖默认构建：没有 scripts.build 也能 prepare", () => {
    const custom = app({
      id: "wandesk-ui",
      iframeSrc: "/plugins/wandesk-ui/index.html",
      buildCommand: "pnpm build:static",
    })
    const plan = planPrepare("iframe-apps", [custom])
    expect(summarizeDevPlan(plan)).toEqual([
      "prepare-static wandesk-ui pnpm build:static",
    ])
    // planDev 同样走 buildCommand
    const devPlan = planDev("iframe-apps", [custom])
    expect(
      summarizeDevPlan(devPlan).some(
        (l) => l === "prepare-static wandesk-ui pnpm build:static"
      )
    ).toBe(true)
  })

  it("collectIframeDevApps 从 profile 汇总的 map 带出 buildCommand", () => {
    // 最小 catalog 条目：collectIframeDevApps 只读 id / kind / iframeSrc / name
    const fakePlugin = {
      manifest: {
        protocol: "innate.web-plugin.v1",
        id: "wandesk-ui",
        kind: "iframe",
        iframeSrc: "/plugins/wandesk-ui/index.html",
        name: "Wandesk",
      },
      absDir: join(tmp, "wandesk-ui"),
      dir: "apps/wandesk-ui",
    } as unknown as CatalogPlugin
    const withCmd = collectIframeDevApps(
      [fakePlugin],
      ["wandesk-ui"],
      join(tmp, "public"),
      new Map([["wandesk-ui", "pnpm build:static"]])
    )
    expect(withCmd[0]?.buildCommand).toBe("pnpm build:static")
    expect(withCmd[0]?.absDir).toBe(join(tmp, "wandesk-ui"))
    const withoutCmd = collectIframeDevApps(
      [fakePlugin],
      ["wandesk-ui"],
      join(tmp, "public")
    )
    expect(withoutCmd[0]?.buildCommand).toBeUndefined()
  })
})

describe("readPackageDevHints / findStaticDist", () => {
  it("从 package.json 读 name 与 scripts.dev", () => {
    const dir = join(tmp, "with-dev")
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({
        name: "@innate/web-showcase",
        scripts: { dev: "next dev --port 4003", build: "next build" },
      })
    )
    expect(readPackageDevHints(dir)).toEqual({
      packageName: "@innate/web-showcase",
      hasDevScript: true,
      hasBuildScript: true,
    })
  })

  it("没有 package.json 则无证据", () => {
    const dir = join(tmp, "fixture-only")
    mkdirSync(dir, { recursive: true })
    expect(readPackageDevHints(dir)).toEqual({
      hasDevScript: false,
      hasBuildScript: false,
    })
  })

  it("在 ui/dist 找到静态产物", () => {
    const dir = join(tmp, "wandesk-layout")
    mkdirSync(join(dir, "ui/dist"), { recursive: true })
    writeFileSync(join(dir, "ui/dist/index.html"), "<html></html>")
    expect(findStaticDist(dir)).toBe(join(dir, "ui/dist"))
  })
})

describe("本仓 profile 映射", () => {
  function planFor(profileName: string) {
    const p = paths()
    const packaging = loadPackagingRegistry(p.yaml)
    const profile = lookupProfile(packaging, profileName)
    const catalog = scanRepoIframePlugins()
    // 与 dev 命令一致：profile 里带 from 的插件合并进 catalog
    const merged = [
      ...loadIframeFromProfileSelects(profile.iframes, p.root),
      ...catalog,
    ]
    const runtime = selectIframeRuntimeForProfile(
      profileName,
      profile.iframes,
      merged,
      profileName === "all"
    )
    const apps = collectIframeDevApps(
      merged,
      runtime.map((m) => m.id),
      p.pluginsPublic
    )
    return planDev(profileName, apps)
  }

  it("empty / admin / e2e 没有 start-iframe", () => {
    for (const name of ["empty", "admin", "e2e"] as const) {
      const lines = summarizeDevPlan(planFor(name))
      expect(lines.filter((l) => l.startsWith("start-iframe"))).toEqual([])
      expect(lines).toContain(`gen ${name}`)
    }
  })

  it("iframe-two / mixed 拉起 web-showcase，不拉起 wandesk-ui 的 dev", () => {
    for (const name of ["iframe-two", "mixed"] as const) {
      const lines = summarizeDevPlan(planFor(name))
      expect(
        lines.some(
          (l) =>
            l.startsWith("start-iframe") && l.includes("@innate/web-showcase")
        )
      ).toBe(true)
      expect(
        lines.some(
          (l) => l.includes("wandesk-ui") && l.startsWith("start-iframe")
        )
      ).toBe(false)
      expect(lines).toContain(`gen ${name}`)
    }
  })

  it("from 里的插件也能进 dev 计划（web-showcase 来自 examples/）", () => {
    const mixed = summarizeDevPlan(planFor("mixed"))
    expect(
      mixed.some(
        (l) =>
          l.startsWith("start-iframe") && l.includes("@innate/web-showcase")
      )
    ).toBe(true)
  })

  it("catalog 只含扫描根（e2e 夹具），examples/ 的插件走 from", () => {
    const ids = catalogIframePlugins(scanRepoIframePlugins()).map(
      (p) => p.manifest.id
    )
    expect(ids).toEqual(["example-external"])
    // 但 profile 的 from 能把它们带进运行时清单
    const packaging = loadPackagingRegistry(paths().yaml)
    const profile = lookupProfile(packaging, "iframe-two")
    const runtime = selectIframeRuntimeForProfile(
      "iframe-two",
      profile.iframes,
      scanRepoIframePlugins(),
      false
    )
    expect(runtime.map((m) => m.id).sort()).toEqual([
      "wandesk-ui",
      "web-showcase",
    ])
  })
})

describe("dev --dry-run（不启 vite）", () => {
  async function dryRun(extra: string[]) {
    const proc = Bun.spawn(
      [
        "bun",
        join(import.meta.dir, "../index.ts"),
        "dev",
        "--dry-run",
        ...extra,
      ],
      { cwd: FIXTURE_ROOT, stdout: "pipe", stderr: "pipe" }
    )
    const code = await proc.exited
    const out = `${await new Response(proc.stdout).text()}${await new Response(proc.stderr).text()}`
    return { code, out }
  }

  it("--profile admin 只 gen + 壳", async () => {
    const { code, out } = await dryRun(["--profile", "admin"])
    expect(code).toBe(0)
    expect(out).toContain("profile=admin")
    expect(out).toContain("gen admin")
    expect(out).not.toContain("start-iframe")
    expect(out).toContain("start-webshell")
  })

  it("位置参数 iframe-apps 含 web-showcase 与 admin-nextjs", async () => {
    const { code, out } = await dryRun(["iframe-two"])
    expect(code).toBe(0)
    expect(out).toContain("profile=iframe-two")
    expect(out).toContain("web-showcase")
    expect(out).toContain("@innate/web-showcase")
    expect(out).not.toMatch(/start-iframe wandesk-ui/)
  })
})

describe("prepare --dry-run（不 build）", () => {
  async function dryRun(extra: string[]) {
    const proc = Bun.spawn(
      [
        "bun",
        join(import.meta.dir, "../index.ts"),
        "prepare",
        "--dry-run",
        ...extra,
      ],
      { cwd: FIXTURE_ROOT, stdout: "pipe", stderr: "pipe" }
    )
    const code = await proc.exited
    const out = `${await new Response(proc.stdout).text()}${await new Response(proc.stderr).text()}`
    return { code, out }
  }

  it("--profile iframe-two 提到 wandesk-ui，不提 web-showcase 的 prepare", async () => {
    const { code, out } = await dryRun(["--profile", "iframe-two"])
    expect(code).toBe(0)
    expect(out).toContain("profile=iframe-two")
    expect(out).not.toContain("prepare-static web-showcase")
    expect(out).toMatch(/wandesk-ui/)
  })

  it("--id wandesk-ui 只计划这一项", async () => {
    const { code, out } = await dryRun(["--id", "wandesk-ui"])
    expect(code).toBe(0)
    expect(out).toMatch(/wandesk-ui/)
    expect(out).not.toContain("prepare-static web-showcase")
  })
})
