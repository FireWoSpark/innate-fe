import { sceneSpecContents } from "./scene-spec-contents"

export interface SceneDocument {
  content: string
  href: string
  sourcePath: string
  title: string
}

const sceneDocumentMap: Record<string, SceneDocument> = Object.fromEntries(
  Object.entries(sceneSpecContents).map(([sceneId, record]) => [
    sceneId,
    record,
  ])
)

export function getSceneDocument(sceneId?: string): SceneDocument | undefined {
  if (!sceneId) {
    return undefined
  }

  return sceneDocumentMap[sceneId]
}

export { sceneSpecContents }
