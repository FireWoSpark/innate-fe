export const PAGES_PROTOCOL = "innate.domain-pages.v1" as const
export const PAGES_REGISTRY_FILE = "plugin.registry.yaml"

export interface PagesDomain {
  readonly id: string
  readonly content: string
  readonly mount: string
  readonly path: string
}

export interface PagesTemplate {
  readonly repo: string
  readonly release: string
  readonly shell: string
}

export interface PagesSite {
  readonly title: string
  readonly home: string
  readonly defaultPath: string
}

export interface PagesConfig {
  readonly outDir: string
}

export interface DomainPagesRegistry {
  readonly protocol: typeof PAGES_PROTOCOL
  readonly version: 1
  readonly template: PagesTemplate
  readonly site: PagesSite
  readonly domains: readonly PagesDomain[]
  readonly pages: PagesConfig
}

const DOMAIN_ID_RE = /^[a-z][a-z0-9-]*$/

export function normalizeGithubRepo(repo: string): string {
  return repo
    .replace(/^https?:\/\/github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/^\/*/, "")
}

export function parseDomainPagesRegistry(text: string): DomainPagesRegistry {
  const raw = Bun.YAML.parse(text) as Record<string, unknown>
  if (raw.protocol !== PAGES_PROTOCOL) {
    throw new Error(
      `${PAGES_REGISTRY_FILE} protocol 必须是 ${PAGES_PROTOCOL}，收到 ${String(raw.protocol)}`
    )
  }
  if (raw.version !== 1) {
    throw new Error(
      `${PAGES_REGISTRY_FILE} version 必须是 1，收到 ${String(raw.version)}`
    )
  }
  const templateIn = raw.template
  if (typeof templateIn !== "object" || templateIn === null) {
    throw new Error(`${PAGES_REGISTRY_FILE} 缺少 template`)
  }
  const t = templateIn as Record<string, unknown>
  if (typeof t.repo !== "string" || !t.repo) {
    throw new Error(`${PAGES_REGISTRY_FILE} template.repo 必填`)
  }
  const template: PagesTemplate = {
    repo: normalizeGithubRepo(t.repo),
    release:
      typeof t.release === "string" && t.release ? t.release : "pages-kit",
    shell:
      typeof t.shell === "string" && t.shell ? t.shell : "writing-shell.zip",
  }

  const domainsIn = raw.domains
  if (!Array.isArray(domainsIn) || domainsIn.length === 0) {
    throw new Error(`${PAGES_REGISTRY_FILE} 至少要有一个 domains[]`)
  }
  const domains = domainsIn.map((item, i) => normalizeDomain(item, i))

  const pagesIn =
    typeof raw.pages === "object" && raw.pages !== null
      ? (raw.pages as Record<string, unknown>)
      : {}
  const outDir =
    typeof pagesIn.outDir === "string" && pagesIn.outDir
      ? pagesIn.outDir
      : "site"

  return {
    protocol: PAGES_PROTOCOL,
    version: 1,
    template,
    site: normalizeSite(raw.site),
    domains,
    pages: { outDir },
  }
}

function normalizeSite(value: unknown): PagesSite {
  const row =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {}
  if (typeof row.home !== "string" || !row.home) {
    throw new Error(`${PAGES_REGISTRY_FILE} site.home 必填（站点首页正文）`)
  }
  return {
    title:
      typeof row.title === "string" && row.title ? row.title : "Innate WIP",
    home: row.home,
    defaultPath:
      typeof row.defaultPath === "string" && row.defaultPath
        ? row.defaultPath
        : "/",
  }
}

function normalizeDomain(value: unknown, index: number): PagesDomain {
  if (typeof value !== "object" || value === null) {
    throw new Error(`domains[${index}] 必须是对象`)
  }
  const row = value as Record<string, unknown>
  if (typeof row.id !== "string" || !DOMAIN_ID_RE.test(row.id)) {
    throw new Error(`domains[${index}].id 非法`)
  }
  const content =
    typeof row.content === "string" && row.content ? row.content : "./content"
  const mount =
    typeof row.mount === "string" && row.mount ? row.mount : "content"
  const path =
    typeof row.path === "string" && row.path ? row.path : `/${row.id}`
  return { id: row.id, content, mount, path }
}

export interface SiteManifestFile {
  title: string
  home: string
  defaultPath: string
  domains: Array<{ id: string; mount: string; path: string }>
}

export function siteManifestFromRegistry(
  registry: DomainPagesRegistry
): SiteManifestFile {
  return {
    title: registry.site.title,
    home: registry.site.home,
    defaultPath: registry.site.defaultPath,
    domains: registry.domains.map((domain) => ({
      id: domain.id,
      mount: domain.mount,
      path: domain.path,
    })),
  }
}
