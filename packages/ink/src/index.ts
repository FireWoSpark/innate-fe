// @innate/ink —— 手绘装饰层（源自 MIT 的 looseleaf，ref/looseleaf）。
// 纸感对象 / 贴纸 / 印章 / 手绘标注与 ink 渲染引擎；零 Radix 依赖，
// 颜色全部走 --ll-* CSS 变量（见 ./ink.css），与 @innate/ui 主题体系解耦。
//
// 消费方式：
//   import { InkProvider, StickyNote, Highlight } from "@innate/ink"
//   import "@innate/ink/ink.css"     // --ll-* token + ll-* utilities + keyframes
//   import "@innate/ink/fonts.css"   // 可选：Kevin Sans 手写字体（本地 woff2）
//   <InkProvider><StickyNote>…</StickyNote></InkProvider>

// ── 引擎核心 ──
export * from "./lib-ink"
export { usePaperDecor, useShapedSheet } from "./hooks/use-paper-object"
export {
  MARK_WIPE,
  MARK_REVEAL,
  mergeLineRects,
  useMarkInk,
  useMarkPhase,
  type MarkPhase,
  type MarkRect,
  type UseMarkInkOptions,
  type UseMarkInkResult,
} from "./hooks/use-mark-ink"

// ── 纸感对象（纯 DOM，无 Radix）──
export { Paper, Fastener, PaperDefs } from "./components/paper"
export type { PaperProps } from "./components/paper"
export { Tape } from "./components/tape"
export { Sticker } from "./components/sticker"
export { Stamp } from "./components/stamp"
export { Doodle } from "./components/doodle"
export { Polaroid, PolaroidImage, PolaroidCaption } from "./components/polaroid"
export {
  IndexCard,
  IndexCardHeader,
  IndexCardTitle,
  IndexCardContent,
  IndexCardFooter,
} from "./components/index-card"
export {
  Napkin,
  NapkinTitle,
  NapkinContent,
  NapkinFooter,
} from "./components/napkin"
export {
  Receipt,
  ReceiptHeader,
  ReceiptLines,
  ReceiptLine,
  ReceiptTotal,
  ReceiptDivider,
} from "./components/receipt"
export { Ticket } from "./components/ticket"
export {
  StickyNote,
  StickyNoteTitle,
  StickyNoteContent,
  StickyNoteFooter,
} from "./components/sticky-note"

// ── 手绘标注（asChild 走本地 Slot，无 Radix）──
export { Arrow } from "./components/arrow"
export { Annotate } from "./components/annotate"
export { Circled } from "./components/circled"
export { Highlight } from "./components/highlight"
export { Scribble } from "./components/scribble"
export { Strike } from "./components/strike"
export { Underline } from "./components/underline"
export {
  Marker,
  MarkerIcon,
  MarkerContent,
  markerVariants,
} from "./components/marker"
