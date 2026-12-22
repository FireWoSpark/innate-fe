import type { LucideIcon } from "lucide-react"
import {
  BookOpenTextIcon,
  ClipboardCheckIcon,
  LayoutDashboardIcon,
  PanelsTopLeftIcon,
  Settings2Icon,
  ShieldCheckIcon,
} from "lucide-react"

import type { SceneCatalog } from "./create-scene-catalog"
import { getSceneDocument, type SceneDocument } from "./scene-documents"

type MatchMode = "exact" | "prefix"

export interface SidebarNavItem {
  title: string
  to: string
  icon: LucideIcon
  badge?: string
  match?: MatchMode
}

export interface SidebarNavSection {
  title: string
  entries: SidebarNavSectionEntry[]
}

export type SidebarNavSectionEntry =
  | {
      type: "item"
      item: SidebarNavItem
    }
  | {
      type: "group"
      title: string
      items: SidebarNavItem[]
    }

export interface PageMeta {
  title: string
  description: string
  docHref?: string
  docContent?: string
  sceneId?: string
}

export interface SpecNavigationOptions {
  catalog: SceneCatalog
  resolveRoute: (path: string) => string
  /** 场景规范文档链接（如 /docs/dashboard）的路径解析；默认与 resolveRoute 一致 */
  resolveDocHref?: (href: string) => string
  homePath: string
  docsDashboardPath?: string
  extraSecondaryNavItems?: SidebarNavItem[]
  extraPageMeta?: Record<string, PageMeta>
}

function createSectionItem(item: SidebarNavItem): SidebarNavSectionEntry {
  return {
    type: "item",
    item,
  }
}

function createSectionGroup(
  title: string,
  items: SidebarNavItem[]
): SidebarNavSectionEntry {
  return {
    type: "group",
    title,
    items,
  }
}

function createNavItemFromScene(scene: {
  navTitle?: string
  title: string
  route: string
  icon: LucideIcon
  badge?: string
}): SidebarNavItem {
  return {
    title: scene.navTitle ?? scene.title,
    to: scene.route,
    icon: scene.icon,
    badge: scene.badge,
    match: "exact",
  }
}

function createGroupedSceneEntries(
  scenes: Array<{
    navGroup?: string
    navTitle?: string
    title: string
    route: string
    icon: LucideIcon
    badge?: string
  }>
): SidebarNavSectionEntry[] {
  const entries: SidebarNavSectionEntry[] = []
  let currentGroupTitle: string | undefined
  let currentGroupItems: SidebarNavItem[] = []

  const flushCurrentGroup = () => {
    if (!currentGroupTitle || currentGroupItems.length === 0) {
      currentGroupTitle = undefined
      currentGroupItems = []
      return
    }

    if (currentGroupItems.length === 1) {
      entries.push(createSectionItem(currentGroupItems[0]))
    } else {
      entries.push(createSectionGroup(currentGroupTitle, currentGroupItems))
    }

    currentGroupTitle = undefined
    currentGroupItems = []
  }

  scenes.forEach((scene) => {
    if (!scene.navGroup) {
      flushCurrentGroup()
      entries.push(createSectionItem(createNavItemFromScene(scene)))
      return
    }

    const navItem = createNavItemFromScene(scene)

    if (currentGroupTitle && currentGroupTitle !== scene.navGroup) {
      flushCurrentGroup()
    }

    currentGroupTitle = scene.navGroup
    currentGroupItems.push(navItem)
  })

  flushCurrentGroup()

  return entries
}

export function createSpecNavigation({
  catalog,
  resolveRoute,
  resolveDocHref = resolveRoute,
  homePath,
  docsDashboardPath,
  extraSecondaryNavItems = [],
  extraPageMeta = {},
}: SpecNavigationOptions) {
  const {
    sceneSamples,
    specificSceneSamples,
    specificSceneSectionMeta,
    getSpecificSceneByRoute,
    getSpecificSceneSectionMeta,
  } = catalog

  const patternNavItems: SidebarNavItem[] = sceneSamples.map((scene) => ({
    title: scene.title,
    to: scene.route,
    icon: scene.icon,
    match: "exact",
  }))

  const secondaryNavItems: SidebarNavItem[] = [
    {
      title: "Core 平台能力",
      to: resolveRoute("/core"),
      icon: ShieldCheckIcon,
      match: "exact",
    },
    {
      title: "Patterns 模式库",
      to: resolveRoute("/patterns"),
      icon: PanelsTopLeftIcon,
      match: "exact",
    },
    {
      title: "治理与发布",
      to: resolveRoute("/governance"),
      icon: ClipboardCheckIcon,
      match: "exact",
    },
    {
      title: "系统设置",
      to: resolveRoute("/settings"),
      icon: Settings2Icon,
      match: "exact",
    },
    {
      title: "帮助中心",
      to: resolveRoute("/help"),
      icon: BookOpenTextIcon,
      match: "exact",
    },
    ...extraSecondaryNavItems,
  ]

  const specificNavSections: SidebarNavSection[] = [
    {
      title: "场景地图",
      entries: [
        createSectionItem({
          title: "ToB 场景总览",
          to: resolveRoute("/scenes"),
          icon: LayoutDashboardIcon,
          badge: String(specificSceneSamples.length),
          match: "exact",
        }),
      ],
    },
    {
      title: "基准 Demo",
      entries: sceneSamples.map((scene) =>
        createSectionItem({
          title: scene.title,
          to: scene.route,
          icon: scene.icon,
          match: "exact",
        })
      ),
    },
    ...specificSceneSectionMeta.map((section) => ({
      title: section.title,
      entries: createGroupedSceneEntries(
        specificSceneSamples.filter((scene) => scene.section === section.id)
      ),
    })),
  ]

  const scenePageMetaEntries = Object.fromEntries(
    sceneSamples.map((scene) => {
      const document: SceneDocument | undefined = getSceneDocument(scene.id)

      return [
        scene.route,
        {
          title: scene.title,
          description: scene.description,
          docHref: resolveDocHref(document?.href ?? scene.docHref),
          docContent: document?.content,
          sceneId: scene.id,
        },
      ]
    })
  ) satisfies Record<string, PageMeta>

  const pageMetaMap: Record<string, PageMeta> = {
    [homePath]: {
      title: "ToB 场景地图",
      description: "总览企业级复杂系统的通用场景分类、基准 Demo 与平台规范。",
    },
    [resolveRoute("/core")]: {
      title: "Core 平台能力",
      description:
        "统一横切能力：RBAC、审计态、单位策略、设施上下文、工单与同步健康",
      docHref: "/index.md",
    },
    [resolveRoute("/patterns")]: {
      title: "Patterns 模式库",
      description: "沉淀可复用交互与信息结构，减少场景组合爆炸",
      docHref: "/pattern-template.md",
    },
    [resolveRoute("/scenes")]: {
      title: "ToB 场景总览",
      description: "第一版先梳理企业级复杂系统应覆盖的全部高频场景与导航分类。",
    },
    [resolveRoute("/governance")]: {
      title: "治理与发布",
      description: "用版本、校验与验收清单保证规范可持续演进",
      docHref: "/index.md",
    },
    [resolveRoute("/settings")]: {
      title: "系统设置",
      description: "维护组织级默认策略、文档规范与发布参数",
    },
    [resolveRoute("/help")]: {
      title: "帮助中心",
      description: "查看规范使用指南、协作流程与常见问题",
    },
    ...(docsDashboardPath
      ? {
          [docsDashboardPath]: {
            title: "仪表盘规范",
            description: "Dashboard 场景源规范文档，供独立查看与弹框复用。",
          },
        }
      : {}),
    ...scenePageMetaEntries,
    ...extraPageMeta,
  }

  const fallbackMeta: PageMeta = {
    title: "ToB 场景规范系统",
    description: "统一企业级复杂系统的界面规范，支持按场景组织导航与 Demo。",
  }

  function isNavItemActive(pathname: string, item: SidebarNavItem) {
    if ((item.match ?? "exact") === "exact") {
      return pathname === item.to
    }

    return pathname === item.to || pathname.startsWith(`${item.to}/`)
  }

  function getPageMeta(pathname: string): PageMeta {
    const directMeta = pageMetaMap[pathname]
    if (directMeta) {
      return directMeta
    }

    const specificScene = getSpecificSceneByRoute(pathname)
    if (specificScene) {
      const sectionMeta = getSpecificSceneSectionMeta(specificScene.section)

      return {
        title: specificScene.title,
        description: `${sectionMeta.title} · ${specificScene.description}`,
        sceneId: specificScene.id,
      }
    }

    return fallbackMeta
  }

  return {
    patternNavItems,
    secondaryNavItems,
    specificNavSections,
    isNavItemActive,
    getPageMeta,
  }
}

export type SpecNavigation = ReturnType<typeof createSpecNavigation>
