/**
 * dsh-session-proxy 的自检脚本。
 *
 * 这个文件干什么
 *   不进 DSH、不起 Host，直接 import Host 半侧的 `apply`，用假的 ctx / 假的
 *   `shellEnv` 服务把插件挂起来，然后逐项断言「哪些会话的 shellEnv.collect 会被
 *   叠上哪组代理变量」。
 *
 * 怎么用
 *   node selftest.mjs
 *
 * 验证的是什么 / 不是什么
 *   是：注入判定（会话归属、开关状态）、叠出来的变量名与取值、原有 DSH_* 变量是否保留、
 *      非法 host/port 归一化、pre-execute 只放行不改参数、卸载后是否恢复。
 *   不是：DSH 是否真的在子进程里用了这份 env —— 那条链路只能在真 Host 里验，
 *        见 README「验证」一节（/dsh-proxy/debug 的 events 里 phase=shellEnv 的记录）。
 *
 * 关键结论
 *   ★ 断言失败会打印 FAIL 并以退出码 1 结束；全过打印总结行。
 */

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
  console.log(`[${passed ? 'OK  ' : 'FAIL'}] ${label}${passed || detail === '' ? '' : `\n        ${detail}`}`)
}

/**
 * 造一个假的 Cordis ctx：截获路由、事件监听器、以及 shellEnv 注入。
 *
 * @returns {{ ctx: object, captured: object, shellEnv: object }} 假 ctx / 截获物 / 假服务。
 */
function makeFakeCtx() {
  /** 截获到的注册内容。 */
  const captured = { routes: [], listeners: new Map(), warnings: [], injectedDeps: [], collects: 0 }

  /** 假的 shellEnv 服务：只提供 collect，记下被调用次数。 */
  const shellEnv = {
    collect(execution) {
      captured.collects += 1
      return Object.freeze({
        DSH_HOME: 'C:\\fake\\dsh',
        DSH_SESSION_ID: execution?.agent?.id ?? 'none',
      })
    },
  }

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
    get(name) {
      return name === 'shellEnv' ? shellEnv : undefined
    },
    inject(deps, callback) {
      captured.injectedDeps.push(deps)
      const dispose = callback({ shellEnv })
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    logger: {
      info() {},
      warn(message) {
        captured.warnings.push(message)
      },
    },
  }

  return { ctx, captured, shellEnv }
}

/**
 * 造一次假的工具执行上下文（也就是 shellEnv.collect 的入参）。
 *
 * @param {string} sessionId - 会话 id。
 * @returns {object} 带 agent 的执行上下文。
 */
function makeExecution(sessionId) {
  return { agent: { id: sessionId, session: { header: { id: sessionId } } } }
}

// ============================================================================
// 开跑
// ============================================================================

const { apply } = await import('./index.js')

const { ctx, captured, shellEnv } = makeFakeCtx()
apply(ctx, { host: '127.0.0.1', port: 7890 })

const shared = globalThis[SHARED_KEY]
check('共享状态落在 globalThis 上', shared !== undefined && shared.sessions instanceof Map)
check('注册了 HTTP 路由 /dsh-proxy', captured.routes.some((r) => r.path === '/dsh-proxy'),
  JSON.stringify(captured.routes.map((r) => r.path)))
check('请求了 shellEnv 注入', captured.injectedDeps.some((deps) => Array.isArray(deps) && deps.includes('shellEnv')),
  JSON.stringify(captured.injectedDeps))
check('collect 已被包装（桥已安装）', shared.bridge !== undefined)

// ---- 1. 默认关闭：不叠任何代理变量，原有变量保留 ----
{
  const env = shellEnv.collect(makeExecution('session-aaaa'))
  check('默认关闭时不加代理变量', env.HTTPS_PROXY === undefined && env.HTTP_PROXY === undefined, JSON.stringify(env))
  check('原有 DSH_* 变量保留', env.DSH_HOME === 'C:\\fake\\dsh', JSON.stringify(env))
}

// ---- 2. 打开后叠上代理变量 ----
shared.sessions.set('session-aaaa', { enabled: true, host: '127.0.0.1', port: 7890 })
{
  const env = shellEnv.collect(makeExecution('session-aaaa'))
  check('打开后 HTTPS_PROXY 正确', env.HTTPS_PROXY === 'http://127.0.0.1:7890', JSON.stringify(env))
  check('打开后 HTTP_PROXY 正确', env.HTTP_PROXY === 'http://127.0.0.1:7890', JSON.stringify(env))
  check('打开后 ALL_PROXY 正确', env.ALL_PROXY === 'http://127.0.0.1:7890', JSON.stringify(env))
  check('小写 https_proxy 也在（pip / git 认小写）', env.https_proxy === 'http://127.0.0.1:7890', JSON.stringify(env))
  check('NO_PROXY 含回环豁免', typeof env.NO_PROXY === 'string' && env.NO_PROXY.includes('127.0.0.1'), String(env.NO_PROXY))
  check('原有 DSH_* 变量仍然保留', env.DSH_HOME === 'C:\\fake\\dsh', JSON.stringify(env))
}

// ---- 3. 别的会话不受影响 ----
{
  const env = shellEnv.collect(makeExecution('session-bbbb'))
  check('另一个会话不注入', env.HTTPS_PROXY === undefined, JSON.stringify(env))
}

// ---- 4. 关掉之后立刻停止注入 ----
{
  shared.sessions.set('session-aaaa', { enabled: false, host: '127.0.0.1', port: 7890 })
  const env = shellEnv.collect(makeExecution('session-aaaa'))
  check('关闭后不再注入', env.HTTPS_PROXY === undefined, JSON.stringify(env))
}

// ---- 5. 没有 agent 的执行不注入、也不炸 ----
{
  const env = shellEnv.collect({})
  check('没有 agent 时不注入', env.HTTPS_PROXY === undefined, JSON.stringify(env))
}

// ---- 6. 非法 host/port 退回默认 ----
{
  shared.sessions.set('session-bad', { enabled: true, host: '   ', port: 999999 })
  const env = shellEnv.collect(makeExecution('session-bad'))
  check('非法 host/port 退回 127.0.0.1:7890', env.HTTPS_PROXY === 'http://127.0.0.1:7890', String(env.HTTPS_PROXY))
}

// ---- 7. pre-execute 监听器只放行、不改参数（参数是 deepFreeze 的，改了会抛） ----
{
  const listener = (captured.listeners.get('tools/pre-execute') ?? [])[0]
  check('注册了 tools/pre-execute 诊断监听器', typeof listener === 'function')
  if (typeof listener === 'function') {
    const frozenArgs = Object.freeze({ command: 'curl https://example.com', description: 'x' })
    const exec = Object.freeze({ name: 'pwsh', arguments: frozenArgs, agent: { id: 'session-aaaa' }, signal: { aborted: false } })
    const decision = await listener(exec, async () => ({ kind: 'allow' }))
    check('pre-execute 仍然放行', decision?.kind === 'allow', JSON.stringify(decision))
    check('pre-execute 没有试图改冻结参数', frozenArgs.command === 'curl https://example.com', frozenArgs.command)
  }
}

// ---- 8. 卸载桥之后恢复原 collect ----
{
  const bridge = shared.bridge
  if (bridge !== undefined) {
    shellEnv.collect = bridge.original
    shared.bridge = undefined
    shared.sessions.set('session-aaaa', { enabled: true, host: '127.0.0.1', port: 7890 })
    const env = shellEnv.collect(makeExecution('session-aaaa'))
    check('卸载桥之后不再注入', env.HTTPS_PROXY === undefined, JSON.stringify(env))
  } else {
    check('卸载桥之后不再注入', false, 'bridge 不存在，无法验证')
  }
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
