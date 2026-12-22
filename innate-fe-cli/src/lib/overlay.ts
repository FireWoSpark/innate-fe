/**
 * L2 overlay 纯函数副本。独立 CLI 不 import shells/webshell。
 * 形状与 shells/webshell/src/plugins/site-features-overlay.ts 的 overlayFromFile 一致。
 */
export function overlayFromFile(value: unknown): Record<string, boolean> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {}
  }
  const out: Record<string, boolean> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === "boolean") out[key] = item
  }
  return out
}
