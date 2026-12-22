// ink 包内的 class 合并：clsx + tailwind-merge（与 @innate/ui 的 cn 同法）。
// 不直接依赖 @innate/ui，避免装饰层反向依赖 L1 primitive 包。
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type { ClassValue }
