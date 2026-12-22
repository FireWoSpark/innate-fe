import type { ArtDef } from "../../art/types"
import { emptyScenes } from "../../art/scenes/empty-scenes"

export const sceneBatches = { emptyScenes } as const
export const scenes = { ...emptyScenes } satisfies Record<string, ArtDef>
export type SceneName = keyof typeof scenes
