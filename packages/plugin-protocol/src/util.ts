/** Shared parse helpers (no runtime deps). */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function asString(value: unknown, field: string, ctx: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${ctx}: 字段 "${field}" 必须是非空字符串`)
  }
  return value
}
