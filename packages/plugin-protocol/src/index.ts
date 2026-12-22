/**
 * @innate/plugin-protocol — innate web plugin 协议（零运行时依赖）。
 *
 * 事实源：
 * - packages/plugin-protocol/src/plugin.ts（协议事实源）
 * - packages/plugin-protocol/src/packaging.ts（协议校验的事实源）
 */

export {
  PLUGIN_PROTOCOL,
  WEB_PLUGIN_PROTOCOL,
  PLUGIN_MESSAGE_SOURCE,
  SHELL_MESSAGE_SOURCE,
  SHELL_ACK_CHANNEL,
  SHELL_HELLO_CHANNEL,
  PLUGIN_ID_RE,
  DEFAULT_NAV_GROUP,
  parsePluginManifest,
  isPluginManifest,
  resolveNavItems,
  normalizeNavGroup,
  validateIframeOrigins,
  toIframeRuntimeManifest,
  isIframeRuntimeManifest,
  validateIframeRuntimeManifest,
  type PluginKind,
  type PluginNavUi,
  type PluginHomeTileUi,
  type PluginUi,
  type DomainPluginManifest,
  type IframePluginManifestJson,
  type PluginManifest,
  type IframeRuntimeManifest,
} from "./plugin"

export {
  groupNavItems,
  isDefaultNavGroup,
  type NavGroupable,
  type NavGroup,
} from "./nav"

export {
  PACKAGING_PROTOCOL,
  ALL_PROFILE,
  DEFAULT_SHELL_DIR,
  isAllProfile,
  emptyPackagingProfile,
  availableProfileNames,
  lookupProfile,
  resolveShellDir,
  parsePackagingRegistry,
  type DomainSelect,
  type IframeSelect,
  type PackagingProfile,
  type PackagingRegistryFile,
} from "./packaging"
