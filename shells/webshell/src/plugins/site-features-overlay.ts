/**
 * L2 overlay 纯函数，供壳运行时与 verify-flags 共用。
 * 不 import 生成文件。
 */
export type SiteFeatureKey = string

/** overlay 只能改已进包的键；未进包的 overlay 键由 verify-flags 当死开关。 */
export function mergeSiteFeatures(
  packed: Record<string, boolean>,
  overlay: Record<string, boolean>
): Record<string, boolean> {
  const merged: Record<string, boolean> = { ...packed }
  for (const [id, value] of Object.entries(overlay)) {
    if (!Object.prototype.hasOwnProperty.call(packed, id)) continue
    merged[id] = value
  }
  return merged
}

export function parseOverlayJson(
  raw: string | undefined | null
): Record<string, boolean> {
  if (!raw || !raw.trim()) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error("site-features overlay JSON 无法解析")
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("site-features overlay 必须是 JSON 对象")
  }
  const out: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(
    parsed as Record<string, unknown>
  )) {
    if (typeof value === "boolean") out[key] = value
  }
  return out
}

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
