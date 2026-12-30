/**
 * dsh-pm-mpp-sync — 项目管理器：每次 DSH 启动（profile 加载）后只读同步 MS Project 文件（.mpp）。
 *
 * 生命周期：DSH 加载 profile 时 Cordis 调用本模块的 apply(ctx)（文档「插件与生命周期」：
 * 依赖就绪即执行 apply）。延迟 delayMs（默认 3s）等宿主启动稳定后 spawn
 * `collector/sync-mpp.mjs`，子进程 detached 运行，不阻塞 DSH 启动。
 *
 * 只读：同步脚本只读取 mpp 并写 data/mpp.json，绝不回写 mpp。
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'pm-mpp-sync'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_ROOT = path.resolve(HERE, '..')

function appendLog(file, message) {
  const line = '[' + new Date().toISOString() + '] [plugin] ' + message
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, line + '\n', 'utf8')
  } catch { /* 日志失败不影响启动 */ }
}

function resolveNode(config) {
  const candidates = [
    config.nodePath,
    process.env.PM_NODE,
    'C:\\Program Files\\nodejs\\node.exe',
    process.execPath,
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
    } catch { /* 下一个候选 */ }
  }
  return 'node'
}

export function apply(ctx, config = {}) {
  const root = path.resolve(config.projectRoot || process.env.PM_PROJECT_ROOT || DEFAULT_ROOT)
  const logFile = path.join(root, 'collector', 'logs', 'mpp-sync.log')
  const delayMs = Number(config.delayMs) >= 0 ? Number(config.delayMs) : 3000
  let disposed = false

  appendLog(logFile, 'plugin apply registered root=' + root + ' delayMs=' + delayMs)

  const timer = setTimeout(() => {
    if (disposed) return
    const script = path.join(root, 'collector', 'sync-mpp.mjs')
    if (!fs.existsSync(script)) {
      appendLog(logFile, 'sync script missing: ' + script)
      return
    }
    const node = resolveNode(config)
    try {
      const child = spawn(node, [script], {
        cwd: root,
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: { ...process.env, PM_MPP_TRIGGER: 'dsh-start' },
      })
      child.on('error', (error) => appendLog(logFile, 'spawn error: ' + (error && error.message ? error.message : String(error))))
      child.unref()
      appendLog(logFile, 'startup hook fired at ' + new Date().toISOString() + ' node=' + node + ' pid=' + child.pid + ' trigger=dsh-start')
    } catch (error) {
      appendLog(logFile, 'spawn failed: ' + (error && error.message ? error.message : String(error)))
    }
  }, delayMs)

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      disposed = true
      clearTimeout(timer)
    })
  }
}
