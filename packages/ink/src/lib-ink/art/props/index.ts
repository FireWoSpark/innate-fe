import type { ArtDef } from "../../art/types"

export const propBatches = {} as const
export const props = {} satisfies Record<string, ArtDef>
export type PropName = keyof typeof props
