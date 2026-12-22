import type { ArtDef } from "../../art/types"
import { nature } from "../../art/doodles/nature"
import { things } from "../../art/doodles/things"
import { marks } from "../../art/doodles/marks"

export const doodleBatches = { nature, things, marks } as const
export const doodles = { ...nature, ...things, ...marks } satisfies Record<
  string,
  ArtDef
>
export type DoodleName = keyof typeof doodles
