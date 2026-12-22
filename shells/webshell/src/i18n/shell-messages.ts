import type { MessageCatalog } from "@innate/ui"

export const shellMessages = {
  "zh-CN": {
    "ui.locale.select": "选择语言",
    "shell.brand": "工作台",
    "shell.sidebar.expand": "展开侧边栏",
    "shell.sidebar.collapse": "收起侧边栏",
    "shell.nav.home": "首页",
    "shell.nav.plugins": "插件",
    "shell.nav.menu": "菜单",
    "shell.nav.closeMenu": "关闭菜单",
    "shell.nav.skip": "跳到主要内容",
    "shell.nav.modules": "切换模块",
    "shell.plugins.empty": "（暂无启用插件）",
    "shell.plugins.count": "{n} 个插件",
    "shell.plugins.enabled": "{n} 个插件已启用",
    "shell.home.title": "插件式 Web 工作台",
    "shell.home.lead":
      "在这里打开你的业务应用：内置页面直接进入，外部站点在同一工作台内使用。",
    "shell.home.emptyGuide":
      "把业务应用注册到 plugins.registry.yaml 并启用对应 feature flag，它们就会出现在这里。接入指南提供 domain 与 iframe 两种方式。",
    "shell.home.enter": "进入",
    "shell.home.emptyAction": "查看插件接入指南",
    "shell.plugin.missing": "插件不存在或未启用",
    "shell.plugin.missingDetail":
      "未找到「{id}」这个应用（或它已被管理员关闭）。",
    "shell.plugin.backHome": "返回首页",
    "shell.plugin.originRejected": "外部应用来源未获信任",
    "shell.plugin.originRejectedDetail":
      "「{src}」的来源（{origin}）不在许可清单内，为安全起见已停止加载。",
    "shell.plugin.originUnknown": "无法识别",
    "shell.plugin.loading": "加载插件中…",
    "shell.plugin.loadFailed": "插件暂时无法打开",
    "shell.plugin.loadHint":
      "「{src}」没有响应。请确认对应服务已启动；如果是你自己在开发，可以在终端里运行该应用（如 web-showcase :4003 / wandesk-ui :4010）后再试。",
    "shell.plugin.loadRetry": "重新加载",
    "shell.plugin.bridgeTimeout": "插件已显示，但交互功能暂不可用",
    "shell.sidebar.resize": "调整侧栏宽度",
    "shell.sidebar.resizeHint":
      "拖动调整宽度，双击恢复默认（←/→ 微调，Home 重置）",
    "shell.notFound": "页面不存在",
  },
  en: {
    "ui.locale.select": "Select language",
    "shell.brand": "Workspace",
    "shell.sidebar.expand": "Expand sidebar",
    "shell.sidebar.collapse": "Collapse sidebar",
    "shell.nav.home": "Home",
    "shell.nav.plugins": "Plugins",
    "shell.nav.menu": "Menu",
    "shell.nav.closeMenu": "Close menu",
    "shell.nav.skip": "Skip to main content",
    "shell.nav.modules": "Switch module",
    "shell.plugins.empty": "(No plugins enabled)",
    "shell.plugins.count": "{n} plugins",
    "shell.plugins.enabled": "{n} plugin(s) enabled",
    "shell.home.title": "Plugin-based web workbench",
    "shell.home.lead":
      "Open your business apps from here: built-in pages start directly, and external sites run inside the same workbench.",
    "shell.home.emptyGuide":
      "Register your business apps in plugins.registry.yaml and enable their feature flags to show them here. The integration guide covers both domain and iframe options.",
    "shell.home.enter": "Open",
    "shell.home.emptyAction": "View plugin integration guide",
    "shell.plugin.missing": "Plugin missing or disabled",
    "shell.plugin.missingDetail":
      'The app "{id}" was not found (or it has been turned off by your administrator).',
    "shell.plugin.backHome": "Back to home",
    "shell.plugin.originRejected": "Untrusted plugin origin",
    "shell.plugin.originRejectedDetail":
      'The origin of "{src}" ({origin}) is not on the allow list, so loading was blocked for safety.',
    "shell.plugin.originUnknown": "unrecognized",
    "shell.plugin.loading": "Loading plugin…",
    "shell.plugin.loadFailed": "Plugin is not responding",
    "shell.plugin.loadHint":
      '"{src}" did not respond. Please check that the service is running; if you are developing it yourself, start the app in a terminal (e.g. web-showcase :4003 / wandesk-ui :4010) and try again.',
    "shell.plugin.loadRetry": "Reload",
    "shell.plugin.bridgeTimeout":
      "Plugin is displayed, but interactive features are unavailable",
    "shell.sidebar.resize": "Resize sidebar",
    "shell.sidebar.resizeHint":
      "Drag to resize, double-click to reset (←/→ to nudge, Home to reset)",
    "shell.notFound": "Page not found",
  },
} as const satisfies MessageCatalog
