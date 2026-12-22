import type { ArtDef } from "../../art/types"
import { poses } from "../../art/mascots/poses"
import * as mascotBody from "../../art/mascots/body"
import * as mascotProps from "../../art/mascots/props"

export const mascotBatches = { poses } as const
export const mascot = { ...poses } satisfies Record<string, ArtDef>
export type MascotPose = keyof typeof mascot
export { mascotBody }
export { mascotProps }
