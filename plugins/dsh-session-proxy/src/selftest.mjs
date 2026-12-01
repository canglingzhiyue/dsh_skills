/**
 * dsh-session-proxy 的自检脚本。
 *
 * 这个文件干什么
 *   不进 DSH、不起 Host，直接 import Host 半侧的 `apply`，用假的 ctx 把插件挂起来，
 *   然后模拟 `tools/pre-execute` 的调用，逐项断言「哪些会话的哪些工具会被注入什么前缀」。
 *
 * 怎么用
 *   node --experimental-strip-types selftest.mjs        （本机 Node 24，直接跑）
 *   node selftest.mjs
 *
 * 验证的是什么 / 不是什么
 *   是：注入判定逻辑、前缀文本、host/port 归一化、会话隔离、重复注入防护。
 *   不是：DSH 是否真的会在 pre-execute 阶段调用这个监听器 —— 那条链路只能在真 Host 里验，
 *        见 README「验证」一节（/dsh-proxy/debug 的 events 数组）。
 *
 * 关键结论
 *   ★ 断言失败会打印 FAIL 并以退出码 1 结束；全过打印总结行。
 */

import { register } from 'node:module'

const SHARED_KEY = Symbol.for('@local/dsh-session-proxy/shared-state')

/** 逐项记录的断言结果。 */
const results = []

/**
 * 断言一个条件，记录结果而不是抛异常（一项失败不挡住后面的项）。
 *
 * @param {string} label - 断言名，出现在输出里。
 * @param {boolean} passed - 条件。
 * @param {string} [detail] - 失败时要人看懂的上下文。
 * @returns {void}
 */
function check(label, passed, detail = '') {
  results.push({ label, passed, detail })
  const mark = passed ? 'OK  ' : 'FAIL'
  console.log(`[${mark}] ${label}${passed || detail === '' ? '' : `\n        ${detail}`}`)
}

/**
 * 造一个假的 Cordis ctx，把 apply 需要的三个入口截获下来。
 *
 * @returns {{ ctx: object, captured: object }} 假 ctx 与截获的注册物。
 */
function makeFakeCtx() {
  /** 截获到的注册内容。 */
  const captured = { routes: [], listeners: new Map(), warnings: [] }
  const ctx = {
    webServer: {
      register(route) {
        captured.routes.push(route)
        return () => {}
      },
    },
    on(name, listener) {
      if (!captured.listeners.has(name)) captured.listeners.set(name, [])
      captured.listeners.get(name).push(listener)
      return () => {}
    },
    effect(callback) {
      const dispose = callback()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get() {
      return undefined
    },
    logger: {
      info() {},
      warn(message) {
        captured.warnings.push(message)
      },
    },
  }
  return { ctx, captured }
}

/**
 * 造一次假的工具执行输入。
 *
 * @param {{ name?: string, sessionId?: string | null, command?: string }} spec - 工具名、会话、命令。
 * @returns {object} 可以喂给监听器的 exec 对象。
 */
function makeExec(spec) {
  const name = spec.name ?? 'pwsh'
  const command = spec.command ?? 'curl https://example.com'
  const exec = {
    name,
    arguments: { command, description: 'test' },
    signal: { aborted: false },
  }
  if (spec.sessionId !== null) {
    exec.agent = { id: spec.sessionId ?? 'session-aaaa', session: { header: { id: spec.sessionId ?? 'session-aaaa' } } }
  }
  return exec
}

/**
 * 跑一次 pre-execute 监听器，返回它给出的 decision。
 *
 * @param {Function} listener - 被截获的监听器。
 * @param {object} exec - 工具执行输入。
 * @returns {Promise<unknown>} 监听器的返回值。
 */
async function fire(listener, exec) {
  const next = async () => ({ kind: 'allow' })
  return listener(exec, next)
}

// ============================================================================
// 开跑
// ============================================================================

const { apply } = await import('./index.js')

const { ctx, captured } = makeFakeCtx()
apply(ctx, { host: '127.0.0.1', port: 7890 })

const listeners = captured.listeners.get('tools/pre-execute') ?? []
check('apply 注册了 tools/pre-execute 监听器', listeners.length === 1, `实际 ${listeners.length} 个`)
check('apply 注册了 HTTP 路由', captured.routes.some((r) => r.path === '/dsh-proxy'), JSON.stringify(captured.routes.map((r) => r.path)))

const shared = globalThis[SHARED_KEY]
check('共享状态落在 globalThis 上', shared !== undefined && shared.sessions instanceof Map)

const listener = listeners[0]

// ---- 1. 默认关闭：什么都不注入 ----
{
  const exec = makeExec({ sessionId: 'session-aaaa' })
  const decision = await fire(listener, exec)
  check('默认关闭时不改命令', exec.arguments.command === 'curl https://example.com', exec.arguments.command)
  check('默认关闭时仍然放行（返回 allow）', decision?.kind === 'allow', JSON.stringify(decision))
}

// ---- 2. 打开后注入 pwsh 前缀 ----
shared.sessions.set('session-aaaa', { enabled: true, host: '127.0.0.1', port: 7890 })
{
  const exec = makeExec({ sessionId: 'session-aaaa' })
  await fire(listener, exec)
  const command = exec.arguments.command
  check('打开后命令被加上前缀', command.startsWith('$env:HTTP_PROXY='), command.slice(0, 120))
  check('前缀里有正确的代理地址', command.includes("$env:HTTPS_PROXY='http://127.0.0.1:7890'"), command.slice(0, 200))
  check('前缀里有 ALL_PROXY', command.includes("$env:ALL_PROXY='http://127.0.0.1:7890'"), command.slice(0, 200))
  check('前缀里有 NO_PROXY 回环豁免', command.includes('$env:NO_PROXY=') && command.includes('127.0.0.1'), command.slice(0, 240))
  check('原命令仍然在最后一行', command.endsWith('curl https://example.com'), command.slice(-60))
}

// ---- 3. 同一个 exec 不会被重复加前缀 ----
{
  const exec = makeExec({ sessionId: 'session-aaaa' })
  await fire(listener, exec)
  const once = exec.arguments.command
  await fire(listener, exec)
  check('同一个 exec 只注入一次', exec.arguments.command === once, exec.arguments.command.slice(0, 200))
}

// ---- 4. 别的会话不受影响 ----
{
  const exec = makeExec({ sessionId: 'session-bbbb' })
  await fire(listener, exec)
  check('另一个会话不注入', exec.arguments.command === 'curl https://example.com', exec.arguments.command)
}

// ---- 5. 只有 shell 工具才注入 ----
{
  const exec = makeExec({ sessionId: 'session-aaaa', name: 'read' })
  await fire(listener, exec)
  check('非 shell 工具（read）不注入', exec.arguments.command === 'curl https://example.com', exec.arguments.command)
}

// ---- 6. 没有 agent 的调用不炸也不注入 ----
{
  const exec = makeExec({ sessionId: null })
  await fire(listener, exec)
  check('没有 agent 的执行不注入', exec.arguments.command === 'curl https://example.com', exec.arguments.command)
}

// ---- 7. bash 工具用 export 语法 ----
{
  const exec = makeExec({ sessionId: 'session-aaaa', name: 'bash' })
  await fire(listener, exec)
  check('bash 用 export 语法', exec.arguments.command.startsWith("export HTTP_PROXY='http://127.0.0.1:7890'"), exec.arguments.command.slice(0, 160))
}

// ---- 8. 非法地址/端口退回默认 ----
{
  shared.sessions.set('session-bad', { enabled: true, host: '  ', port: 999999 })
  const exec = makeExec({ sessionId: 'session-bad' })
  await fire(listener, exec)
  check('非法 host/port 退回 127.0.0.1:7890', exec.arguments.command.includes('http://127.0.0.1:7890'), exec.arguments.command.slice(0, 160))
}

// ============================================================================
// 结论
// ============================================================================

const failed = results.filter((item) => !item.passed)
console.log('')
if (failed.length === 0) {
  console.log(`SELFTEST OK — ${results.length}/${results.length} 项通过`)
  process.exit(0)
}
console.log(`SELFTEST FAIL — ${failed.length}/${results.length} 项失败：`)
for (const item of failed) console.log(`  - ${item.label}${item.detail === '' ? '' : `：${item.detail}`}`)
process.exit(1)
