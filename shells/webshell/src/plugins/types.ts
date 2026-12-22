/**
 * 壳侧类型：收敛到 @innate/plugin-protocol（innate.web-plugin.v1 运行期）。
 * 清单本体由 gen 写出（plugins.gen.ts），不再手写 iframe-manifests.ts。
 */
export type { IframeRuntimeManifest as IframePluginManifest } from "@innate/plugin-protocol"
export {
  isIframeRuntimeManifest as isIframeManifest,
  validateIframeRuntimeManifest as validateIframeManifest,
  WEB_PLUGIN_PROTOCOL,
} from "@innate/plugin-protocol"
