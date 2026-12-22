import {
  baseSceneSamples,
  baseSpecificSceneSamples,
  baseSpecificSceneSectionMetaMap,
  specificSceneSectionMeta,
  type PatternSceneSample,
  type SpecificSceneSample,
  type SpecificSceneSection,
} from "./scene-catalog-base"

export type RouteResolver = (path: string) => string

function mapRoutes<T extends { route: string; docHref?: string }>(
  items: readonly T[],
  resolveRoute: RouteResolver
): T[] {
  return items.map((item) => ({
    ...item,
    route: resolveRoute(item.route),
    // 场景规范文档链接（/docs/{sceneId}）同样是 app 内路由，随 resolveRoute 加前缀
    ...(item.docHref?.startsWith("/docs/")
      ? { docHref: resolveRoute(item.docHref) }
      : {}),
  }))
}

export function createSceneCatalog(resolveRoute: RouteResolver) {
  const sceneSamples = mapRoutes(baseSceneSamples, resolveRoute)
  const specificSceneSamples = mapRoutes(baseSpecificSceneSamples, resolveRoute)

  function getPatternSceneById(id: string): PatternSceneSample | undefined {
    return sceneSamples.find((scene) => scene.id === id)
  }

  function getSpecificSceneById(id: string): SpecificSceneSample | undefined {
    return specificSceneSamples.find((scene) => scene.id === id)
  }

  function getSpecificSceneByRoute(
    route: string
  ): SpecificSceneSample | undefined {
    return specificSceneSamples.find((scene) => scene.route === route)
  }

  function getSpecificSceneSectionMeta(sectionId: SpecificSceneSection) {
    return baseSpecificSceneSectionMetaMap[sectionId]
  }

  return {
    sceneSamples,
    specificSceneSamples,
    specificSceneSectionMeta,
    getPatternSceneById,
    getSpecificSceneById,
    getSpecificSceneByRoute,
    getSpecificSceneSectionMeta,
  }
}

export type SceneCatalog = ReturnType<typeof createSceneCatalog>
