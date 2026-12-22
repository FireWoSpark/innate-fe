import type { ArtDef } from "../../art/types"
import { arrows } from "../../art/icons/arrows"
import { marks } from "../../art/icons/marks"
import { status } from "../../art/icons/status"
import { layout } from "../../art/icons/layout"
import { files } from "../../art/icons/files"
import { comms } from "../../art/icons/comms"
import { devData } from "../../art/icons/dev-data"
import { textNatureMisc } from "../../art/icons/text-nature-misc"
import { media } from "../../art/icons/media"
import { commerceTime } from "../../art/icons/commerce-time"

export const iconBatches = {
  arrows,
  marks,
  status,
  layout,
  files,
  comms,
  devData,
  textNatureMisc,
  media,
  commerceTime,
} as const
export const icons = {
  ...arrows,
  ...marks,
  ...status,
  ...layout,
  ...files,
  ...comms,
  ...devData,
  ...textNatureMisc,
  ...media,
  ...commerceTime,
} satisfies Record<string, ArtDef>
export type IconName = keyof typeof icons
export * from "../../art/icons/aliases"
