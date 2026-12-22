/**
 * `innate-fe-cli verify-flags` — 原 tools/gen/verify-flags.ts 的 CLI 入口。
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { overlayFromFile } from "../lib/overlay"
import { collectPackedPluginIds, diffFlags } from "../lib/verify-flags"
import { paths } from "../root"

export async function runVerifyFlags(args: string[]): Promise<void> {
  const argv = args.filter((a) => a !== "verify-flags" && a !== "verify")
  const flag = (name: string) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] : undefined
  }

  const p = paths()
  const pluginIds = collectPackedPluginIds({ profile: flag("--profile") })
  const packed = await loadPackedFeatures(p.genOut)
  const overlay = loadOverlay(p.pluginsOut)

  const packedDiff = diffFlags(packed, pluginIds)
  const overlayDead = Object.keys(overlay).filter((k) => !pluginIds.includes(k))

  console.log(
    `打包面 ∪ yaml iframe ∪ 静态导入（${pluginIds.length}）: ${pluginIds.join(", ") || "(无)"}`
  )
  console.log(
    `packed features（${Object.keys(packed).length}）: ${Object.keys(packed).join(", ") || "(无)"}`
  )
  if (Object.keys(overlay).length > 0) {
    console.log(`overlay: ${Object.keys(overlay).join(", ")}`)
  }

  let failed = false
  if (packedDiff.deadFlags.length > 0) {
    console.error(`✗ packed 多出未进包 id: ${packedDiff.deadFlags.join(", ")}`)
    failed = true
  }
  if (packedDiff.missingFlags.length > 0) {
    console.error(
      `✗ packed 缺少已进包 id: ${packedDiff.missingFlags.join(", ")}`
    )
    failed = true
  }
  if (overlayDead.length > 0) {
    console.error(
      `✗ 死开关（overlay 指向未进包 id）: ${overlayDead.join(", ")}`
    )
    failed = true
  }
  if (!failed) console.log("✔ flags 与打包面一致")
  process.exit(failed ? 1 : 0)
}

async function loadPackedFeatures(
  outDir: string
): Promise<Record<string, unknown>> {
  const genPath = join(outDir, "site-features.gen.ts")
  if (!existsSync(genPath)) {
    throw new Error("缺少 site-features.gen.ts，请先运行 innate-fe-cli gen")
  }
  const { packedSiteFeatures } = (await import(genPath)) as {
    packedSiteFeatures: Record<string, unknown>
  }
  return packedSiteFeatures
}

function loadOverlay(outDir: string): Record<string, unknown> {
  const overlayPath = join(outDir, "site-features.overlay.json")
  if (!existsSync(overlayPath)) return {}
  // 坏文件不能吞成 {}：那等于跳过死开关校验，坏 overlay 会静默通过
  const raw = readFileSync(overlayPath, "utf8")
  try {
    return overlayFromFile(JSON.parse(raw))
  } catch (err) {
    throw new Error(
      `${overlayPath} 不是合法 JSON：${err instanceof Error ? err.message : String(err)}`
    )
  }
}
