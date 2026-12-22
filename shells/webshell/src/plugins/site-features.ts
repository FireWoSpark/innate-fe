/**
 * L2 运行时 features：L1 packed（site-features.gen.ts）+ overlay。
 * 不要在这里手写与插件 1:1 的字面量清单。
 * 协议：docs/specs/innate.web-plugin.packaging.v1.md
 */
import { packedSiteFeatures } from "../gen/site-features.gen"
import overlayJson from "./site-features.overlay.json"
import {
  mergeSiteFeatures,
  overlayFromFile,
  parseOverlayJson,
} from "./site-features-overlay"

export type { SiteFeatureKey } from "./site-features-overlay"
export {
  mergeSiteFeatures,
  overlayFromFile,
  parseOverlayJson,
} from "./site-features-overlay"

function loadOverlay(): Record<string, boolean> {
  const fromFile = overlayFromFile(overlayJson)
  const fromEnv = parseOverlayJson(
    import.meta.env.VITE_SITE_FEATURES_OVERLAY as string | undefined
  )
  return { ...fromFile, ...fromEnv }
}

export const siteFeaturesOverlay: Record<string, boolean> = loadOverlay()

export const siteFeatures: Record<string, boolean> = mergeSiteFeatures(
  packedSiteFeatures,
  siteFeaturesOverlay
)
