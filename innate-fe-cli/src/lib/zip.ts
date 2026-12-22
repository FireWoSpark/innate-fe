/**
 * 极简 zip 读写：只依赖 node 内置（zlib / fs），不调用外部 `zip` / `unzip` 命令。
 *
 * 为什么要自己写：`pages pack` 要解压 GitHub Release 上的 pages-kit，
 * 而 `unzip` 在 Windows 原生环境并不存在（PowerShell 里也没有）。
 * 仓库原则是跨平台不依赖 bash / 外部二进制。
 *
 * 写：只支持 store（method 0），够写本地小产物与测试夹具。
 * 读：支持 store（0）与 deflate（8），覆盖标准 zip。
 */
import { inflateRawSync } from "node:zlib"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve, sep } from "node:path"

const LOCAL_SIG = 0x04034b50
const CENTRAL_SIG = 0x02014b50
const EOCD_SIG = 0x06054b50

// ---------------------------------------------------------------------------
// CRC32
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

// ---------------------------------------------------------------------------
// 写
// ---------------------------------------------------------------------------

export interface ZipEntry {
  /** zip 内的相对路径，用 / 分隔 */
  name: string
  data: Uint8Array
}

/** 生成 store-only 的 zip 字节流。 */
export function createZip(entries: readonly ZipEntry[]): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0

  for (const entry of entries) {
    const name = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8")
    const data = Buffer.from(entry.data)
    const crc = crc32(data)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(LOCAL_SIG, 0)
    local.writeUInt16LE(20, 4) // version needed
    local.writeUInt16LE(0, 6) // flags
    local.writeUInt16LE(0, 8) // method: store
    local.writeUInt16LE(0, 10) // time
    local.writeUInt16LE(0x21, 12) // date（1980-01-01，最小合法值）
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28) // extra length
    locals.push(local, name, data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(CENTRAL_SIG, 0)
    central.writeUInt16LE(20, 4) // version made by
    central.writeUInt16LE(20, 6) // version needed
    central.writeUInt16LE(0, 8) // flags
    central.writeUInt16LE(0, 10) // method: store
    central.writeUInt16LE(0, 12) // time
    central.writeUInt16LE(0x21, 14) // date
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30) // extra
    central.writeUInt16LE(0, 32) // comment
    central.writeUInt16LE(0, 34) // disk start
    central.writeUInt16LE(0, 36) // internal attrs
    central.writeUInt32LE(0, 38) // external attrs
    central.writeUInt32LE(offset, 42) // local header offset
    centrals.push(central, name)

    offset += local.length + name.length + data.length
  }

  const centralBuf = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(EOCD_SIG, 0)
  eocd.writeUInt16LE(0, 4) // disk
  eocd.writeUInt16LE(0, 6) // cd start disk
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16) // central dir offset
  eocd.writeUInt16LE(0, 20) // comment length

  return Buffer.concat([...locals, centralBuf, eocd])
}

// ---------------------------------------------------------------------------
// 读
// ---------------------------------------------------------------------------

function findEocd(buf: Buffer): number {
  const min = 22
  for (let i = buf.length - min; i >= 0; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i
  }
  throw new Error("不是有效的 zip：找不到 EOCD")
}

/**
 * 解压 zip 到目标目录。
 * - 拒绝路径逃逸（entry 名里带 `..` 或绝对路径直接报错）
 * - 目录项（以 / 结尾）只建目录
 */
export function extractZip(zipPath: string, outDir: string): string[] {
  const buf = readFileSync(zipPath)
  const eocd = findEocd(buf)
  const count = buf.readUInt16LE(eocd + 10)
  let ptr = buf.readUInt32LE(eocd + 16)
  const written: string[] = []

  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(ptr) !== CENTRAL_SIG) {
      throw new Error(`zip 中央目录损坏（第 ${i} 项）`)
    }
    const method = buf.readUInt16LE(ptr + 10)
    const crc = buf.readUInt32LE(ptr + 16)
    const compressedSize = buf.readUInt32LE(ptr + 20)
    const uncompressedSize = buf.readUInt32LE(ptr + 24)
    const nameLen = buf.readUInt16LE(ptr + 28)
    const extraLen = buf.readUInt16LE(ptr + 30)
    const commentLen = buf.readUInt16LE(ptr + 32)
    const localOffset = buf.readUInt32LE(ptr + 42)
    const name = buf.toString("utf8", ptr + 46, ptr + 46 + nameLen)

    ptr += 46 + nameLen + extraLen + commentLen

    if (name.endsWith("/")) {
      mkdirSync(join(outDir, name), { recursive: true })
      continue
    }

    // 安全边界：只允许落在 outDir 内
    const target = resolve(outDir, name)
    const base = resolve(outDir)
    if (target !== base && !target.startsWith(base + sep)) {
      throw new Error(`zip 条目路径逃逸: ${name}`)
    }

    // 跳到本地头，取出数据段
    if (buf.readUInt32LE(localOffset) !== LOCAL_SIG) {
      throw new Error(`zip 本地头损坏: ${name}`)
    }
    const localNameLen = buf.readUInt16LE(localOffset + 26)
    const localExtraLen = buf.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLen + localExtraLen
    const raw = buf.subarray(dataStart, dataStart + compressedSize)

    const data =
      method === 0
        ? Buffer.from(raw)
        : method === 8
          ? inflateRawSync(raw)
          : (() => {
              throw new Error(`不支持的压缩方式 ${method}：${name}`)
            })()

    if (uncompressedSize !== data.length || crc32(data) !== crc) {
      throw new Error(`zip 条目校验失败: ${name}`)
    }

    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, data)
    written.push(name)
  }

  return written
}
