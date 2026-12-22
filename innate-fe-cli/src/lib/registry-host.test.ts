import { describe, expect, it } from "bun:test"
import { join } from "node:path"
import {
  FE_CLI_HOME_ENV,
  cliHomeDir,
  cmdReferencesConfig,
  classifyPortOwner,
  isVerdaccioCmd,
  parseNetstatListeners,
  parsePidList,
  parseSsPids,
  parseWmicCommandLine,
  verdaccioState,
  verdaccioStateDir,
} from "./registry-host"

describe("全局状态目录", () => {
  it("默认在用户目录下（本地全局，不随仓库走）", () => {
    expect(cliHomeDir({}, "/home/u")).toBe(join("/home/u", ".innate-fe-cli"))
    expect(verdaccioStateDir({}, "/home/u")).toBe(
      join("/home/u", ".innate-fe-cli", "verdaccio")
    )
  })

  it("FE_CLI_HOME 可覆盖（测试隔离 / 多实例并行）", () => {
    expect(cliHomeDir({ [FE_CLI_HOME_ENV]: "/tmp/fe-home" }, "/home/u")).toBe(
      "/tmp/fe-home"
    )
  })

  it("状态文件都在同一个目录下", () => {
    const s = verdaccioState("/g/verdaccio")
    expect(s.config).toBe(join("/g/verdaccio", "config.yaml"))
    expect(s.htpasswd).toBe(join("/g/verdaccio", "htpasswd"))
    expect(s.storage).toBe(join("/g/verdaccio", "storage"))
    expect(s.pid).toBe(join("/g/verdaccio", "verdaccio.pid"))
    expect(s.log).toBe(join("/g/verdaccio", "verdaccio.log"))
    expect(s.auth).toBe(join("/g/verdaccio", "auth.json"))
    expect(s.npmrc).toBe(join("/g/verdaccio", "npmrc"))
  })
})

describe("端口占用解析", () => {
  const NETSTAT = `
  TCP    127.0.0.1:4873           0.0.0.0:0              LISTENING       64216
  TCP    127.0.0.1:48730          0.0.0.0:0              LISTENING       11111
  TCP    127.0.0.1:4873           127.0.0.1:52000         ESTABLISHED     22222
  TCP    [::]:4873                 [::]:0                 LISTENING       33333
`

  it("netstat：只取 LISTENING 且端口精确匹配的行", () => {
    expect(parseNetstatListeners(NETSTAT, 4873)).toEqual([64216, 33333])
    expect(parseNetstatListeners(NETSTAT, 48730)).toEqual([11111])
    expect(parseNetstatListeners(NETSTAT, 9999)).toEqual([])
  })

  it("lsof -t / ss 输出里的 PID", () => {
    expect(parsePidList("123\n456\n\n")).toEqual([123, 456])
    expect(
      parseSsPids(
        'LISTEN 0 511 127.0.0.1:4873 0.0.0.0:* users:(("node",pid=64216,fd=20))'
      )
    ).toEqual([64216])
  })

  it("wmic 输出里跳过表头", () => {
    expect(
      parseWmicCommandLine(
        'CommandLine\r\n"C:\\node.exe" "verdaccio" -c C:\\g\\config.yaml\r\n\r\n'
      )
    ).toBe('"C:\\node.exe" "verdaccio" -c C:\\g\\config.yaml')
    expect(parseWmicCommandLine("CommandLine\r\n\r\n")).toBe("")
  })
})

describe("端口占用方身份判定", () => {
  const globalConfig = "C:\\Users\\u\\.innate-fe-cli\\verdaccio\\config.yaml"

  it("命令行带 verdaccio → 是 Verdaccio", () => {
    expect(isVerdaccioCmd("node.exe verdaccio -c D:\\old\\config.yaml")).toBe(
      true
    )
    expect(isVerdaccioCmd("node.exe some-other-server")).toBe(false)
  })

  it("命令行引用全局 config → 是自己的实例", () => {
    const cmd = `node.exe verdaccio -c ${globalConfig} -l 127.0.0.1:4873`
    expect(cmdReferencesConfig(cmd, globalConfig)).toBe(true)
    expect(classifyPortOwner({ pid: 1, cmd }, globalConfig)).toBe("ours")
  })

  it("是 verdaccio 但不是全局实例 → 接管（先停掉再启动）", () => {
    const cmd =
      'node.exe "C:\\npx\\verdaccio" -c D:\\other-repo\\.verdaccio\\config.yaml -l 127.0.0.1:4873'
    expect(classifyPortOwner({ pid: 2, cmd }, globalConfig)).toBe("verdaccio")
  })

  it("不是 verdaccio → 不动别人的进程", () => {
    expect(classifyPortOwner({ pid: 3, cmd: "nginx.exe" }, globalConfig)).toBe(
      "foreign"
    )
  })

  it("命令行读不到 → unknown（交给上层判断）", () => {
    expect(classifyPortOwner({ pid: 4, cmd: "" }, globalConfig)).toBe("unknown")
  })
})
