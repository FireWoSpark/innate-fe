import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

/** 仓库根 = scripts/ 的上一级。 */
export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
)
/** 技能事实源：仓根 skills/。 */
export const SKILLS_ROOT = path.join(REPO_ROOT, "skills")

export async function listSkillDirectories() {
  const entries = await fs.readdir(SKILLS_ROOT, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory() && entry.name !== "skill-system")
    .map((entry) => entry.name)
}

export async function exists(targetPath) {
  try {
    await fs.access(targetPath)
    return true
  } catch {
    return false
  }
}

export async function copyDirectory(sourceDir, destinationDir) {
  await fs.mkdir(destinationDir, { recursive: true })
  const entries = await fs.readdir(sourceDir, { withFileTypes: true })
  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name)
    const destinationPath = path.join(destinationDir, entry.name)
    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, destinationPath)
      continue
    }
    await fs.copyFile(sourcePath, destinationPath)
  }
}
