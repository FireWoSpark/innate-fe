import path from "node:path"
import process from "node:process"

/**
 * Kimi Desktop global skills directory (Windows).
 * Override: KIMI_DESKTOP_SKILLS_DIR
 * Disable global sync: SKILLS_SYNC_GLOBAL=0
 */
export function resolveKimiDesktopSkillsDir() {
  if (process.env.KIMI_DESKTOP_SKILLS_DIR) {
    return path.resolve(process.env.KIMI_DESKTOP_SKILLS_DIR)
  }
  if (process.platform !== "win32" || !process.env.APPDATA) {
    return null
  }
  return path.join(
    process.env.APPDATA,
    "kimi-desktop",
    "daimon-share",
    "daimon",
    "skills"
  )
}

/** Repo-relative install targets. */
export const PROJECT_TARGETS = [
  {
    id: "agents",
    label: "Cursor + Kimi (project)",
    path: ".agents/skills",
    readme: "installed-README.md",
    clean: true,
  },
  {
    id: "claude",
    label: "Claude Code",
    path: ".claude/skills",
    readme: "installed-README.md",
    clean: true,
  },
  {
    id: "kimi-code",
    label: "Kimi Code CLI",
    path: ".kimi-code/skills",
    readme: "installed-README.md",
    clean: true,
  },
]

/** Machine-wide targets — only overwrite managed skills, never wipe the folder. */
export function getGlobalTargets() {
  if (
    process.env.SKILLS_SYNC_GLOBAL === "0" ||
    process.env.SKILLS_SYNC_GLOBAL === "false"
  ) {
    return []
  }
  const kimiDesktop = resolveKimiDesktopSkillsDir()
  if (!kimiDesktop) return []
  return [
    {
      id: "kimi-desktop",
      label: "Kimi Desktop (global)",
      path: kimiDesktop,
      readme: "installed-README-global.md",
      clean: false,
      absolute: true,
    },
  ]
}
