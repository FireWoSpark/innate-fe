/**
 * 技能安装：把仓根 skills/（事实源）复制到目标 agent 目录。
 *
 *   node scripts/skills-install.mjs                       # 默认 .agents/skills（--clean --overwrite）
 *   node scripts/skills-install.mjs --target <dir>        # 任意目录（examples 仓等）
 *   pnpm skills:install                                   # 根脚本别名
 *
 * 安装副本带一份 skills/README.md 作为说明页（Do not edit here 指回事实源）。
 */
import fs from "node:fs/promises"
import path from "node:path"
import process from "node:process"

import {
  REPO_ROOT,
  SKILLS_ROOT,
  copyDirectory,
  exists,
  listSkillDirectories,
} from "./skills-common.mjs"

function parseArgs(argv) {
  const args = {
    target: ".agents/skills",
    overwrite: true,
    clean: true,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === "--target") {
      args.target = argv[i + 1] ?? args.target
      i += 1
      continue
    }
    if (token === "--no-clean") {
      args.clean = false
    }
    if (token === "--keep") {
      // 只补缺失，不覆盖已有（旧行为的 --overwrite 缺省；新缺省 = 全量刷新）
      args.overwrite = false
    }
  }
  return args
}

async function cleanTarget(targetRoot) {
  const entries = await fs.readdir(targetRoot, { withFileTypes: true })
  for (const entry of entries) {
    await fs.rm(path.join(targetRoot, entry.name), {
      recursive: true,
      force: true,
    })
  }
  // 说明页指回事实源
  const sourceReadme = path.join(SKILLS_ROOT, "README.md")
  if (await exists(sourceReadme)) {
    await fs.copyFile(sourceReadme, path.join(targetRoot, "README.md"))
  }
}

async function main() {
  const { target, overwrite, clean } = parseArgs(process.argv.slice(2))
  const targetRoot = path.isAbsolute(target)
    ? path.resolve(target)
    : path.resolve(REPO_ROOT, target)

  await fs.mkdir(targetRoot, { recursive: true })
  if (clean) {
    await cleanTarget(targetRoot)
  }
  const skillDirs = await listSkillDirectories()
  const installed = []
  const skipped = []

  for (const skillName of skillDirs) {
    const source = path.join(SKILLS_ROOT, skillName)
    const destination = path.join(targetRoot, skillName)
    const alreadyExists = await exists(destination)
    if (alreadyExists && !overwrite) {
      skipped.push(skillName)
      continue
    }
    if (alreadyExists && overwrite) {
      await fs.rm(destination, { recursive: true, force: true })
    }
    await copyDirectory(source, destination)
    installed.push(skillName)
  }

  console.log(`Target: ${targetRoot}`)
  console.log(`Installed: ${installed.length}`)
  if (installed.length > 0) console.log(`- ${installed.join("\n- ")}`)
  console.log(`Skipped: ${skipped.length}`)
  if (skipped.length > 0) {
    console.log(`- ${skipped.join("\n- ")}`)
    console.log("Tip: 缺省即全量刷新；--keep 只补缺失。")
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
