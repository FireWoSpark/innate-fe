import type { StickerDef } from "../../art/types"
import { statusPointers } from "../../art/stickers/status-pointers"
import { spaceWeather } from "../../art/stickers/space-weather"
import { foodDrink } from "../../art/stickers/food-drink"
import { officeDesk } from "../../art/stickers/office-desk"
import { natureAnimals } from "../../art/stickers/nature-animals"
import { facesCelebrate } from "../../art/stickers/faces-celebrate"
import { badgesStamps } from "../../art/stickers/badges-stamps"

export const stickerBatches = {
  statusPointers,
  spaceWeather,
  foodDrink,
  officeDesk,
  natureAnimals,
  facesCelebrate,
  badgesStamps,
} as const
export const stickers = {
  ...statusPointers,
  ...spaceWeather,
  ...foodDrink,
  ...officeDesk,
  ...natureAnimals,
  ...facesCelebrate,
  ...badgesStamps,
} satisfies Record<string, StickerDef>
export type StickerName = keyof typeof stickers
