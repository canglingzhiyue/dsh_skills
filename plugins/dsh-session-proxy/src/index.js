/**
 * dsh-session-proxy —— Host 半侧。
 *
 * 这个文件干什么
 *   给「当前打开的那个会话」挂一个可开关的 HTTP 代理。代理只作用在该会话的
 *   shell 工具执行（pwsh / bash 子进程）上，切到别的会话完全不受影响。
 *   同时用 `ctx.webServer` 暴露一个 GET/POST 路由，供 Web UI 的按钮读写状态。
 *
 * 怎么用
 *   1. 由 bundle 的 cordis.patch.yml 自动挂载，不需要手工调用。
 *   2. UI 侧：
 *        GET  /dsh-proxy/state?sessionId=<id>
 *           → { ok: true, value: { enabled, host, port } }
 *        POST /dsh-proxy/state
 *           { sessionId, enabled: true, host: '127.0.0.1', port: 7890 }
 *        GET  /dsh-proxy/debug      （诊断：共享状态 + 最近的工具执行观测）
 *   3. 打开后，该会话里模型跑的命令会自动带上：
 *        HTTP_PROXY / HTTPS_PROXY / ALL_PROXY = http://<host>:<port>
 *        NO_PROXY = localhost,127.0.0.1,::1,0.0.0.0
 *      （大小写各一份 —— curl、wget、pip、git 各自认的大小写不一样）
 *
 * 关键结论与限制（【实测】2026-12-01 读源码 + 本机环境确认）
 *   ★ 为什么只作用于 shell 子进程，而不是 LLM 请求：
 *     DSH 的出站代理由 `@deepseek-ai/dsh-http-proxy` 在**进程启动时**从环境变量
 *     解析一次，装成 undici 的全局 dispatcher（`globalThis` 的
 *     `Symbol.for('undici.globalDispatcher.1')` 槽位）。该包 README 原文写着
 *     "transport policy has one answer per process … 没有比进程更窄的作用域可赋予"，
 *     所以 LLM / web_fetch / MCP-over-HTTP 的流量**无法**按会话切换 —— 那属于进程级。
 *     shell 工具每次执行都单独 spawn 一个子进程，注入环境变量天然就是会话级的，
 *     这是这套架构下唯一真正能"只对当前会话有效"的代理作用点。
 *
 *   ★★ 注入点是 `shellEnv.collect()`，**不是** `tools/pre-execute` 改参数 ★★
 *     2026-12-01 第一版走的是 pre-execute 里改写 `exec.arguments.command`，实测报
 *     `TypeError: Cannot assign to read only property 'command'` —— 因为
 *     `dsh-tools/lib/index.js:3167` 用 `deepFreeze(detached)` 把参数**深度冻结**了，
 *     执行前就不可写。此路不通。
 *     真正的口子在下游：`dsh-tool-pwsh` / `dsh-tool-bash` 每次执行都调用
 *     `ctx.shellEnv.collect(exec)`（`dsh-tool-pwsh/lib/index.js:624`），而
 *     `dsh-pwsh-local` / `dsh-bash-local` 把它的返回值**原样展开进子进程环境**：
 *         env: { ...ENV_OVERRIDES, ...spec.env, ...spec.dshEnv }
 *     （`dsh-pwsh-local/lib/index.js:223-227`，最后一次展开优先级最高）。
 *     那边**没有** `DSH_` 前缀过滤（前缀检查只在 `shellEnv.register()` 的声明期，
 *     `dsh-shell-env/lib/index.js:64`，而我们是包装 collect、不注册 contributor）。
 *     于是包装 `collect(execution)` 再叠一层键，就既拿得到 `execution.agent`
 *     （会话归属明确）、又真的进了子进程。
 *
 *   ★ 为什么不改 `process.env`：并发会话共享同一个 Host 进程，动进程环境会让
 *     别的会话一起走代理，直接违背"只对当前会话"。
 *
 *   ★ 状态挂在 `globalThis[Symbol.for(...)]` 上，而不是 apply 的闭包里：
 *     这个 profile 是 live 的，插件可以被 disable/enable 重新 apply，而 webServer
 *     的 prefix 路由在旧 fiber 上可能还没释放（同名前缀会抛 duplicate prefix route）。
 *     共享一份状态 + 只注册一次路由，重载就不会炸，开关状态也不会被清空。
 *
 *   ⚠ 会话状态只存在内存里：DSH 进程重启后所有开关回到默认关闭状态。
 */

/** 共享状态在 globalThis 上的符号键（跨模块重载稳定）。 */
const STATE_KEY = Symbol.for('@local/dsh-session-proxy/shared-state')

/** 本机地址永不经过代理，否则 Web UI 自己的回环请求会被绕出去。 */
const NO_PROXY_LIST = 'localhost,127.0.0.1,::1,0.0.0.0'

/** 会调用 `shellEnv.collect()` 的 shell 工具名（其它工具不注入）。 */
const SHELL_TOOLS = new Set(['pwsh', 'bash'])

/**
 * 路由前缀。
 * ⚠ 刻意不跟包名同形（不用 `/dsh-session-proxy`）：profile 是 live 的，
 * 插件 disable/enable 会重新 apply，而 `webServer.register` 的 prefix 路由
 * 在旧 fiber 上可能还没释放，同名前缀会抛 "duplicate prefix route"。
 * 换一个独立前缀，热重载就不会再撞。重启 Host 后旧路由自然消失。
 */
const ROUTE_PREFIX = '/dsh-proxy'
const STATE_ROUTE = 'state'
const DEBUG_ROUTE = 'debug'

/** 配置里的默认值（与 cordis.patch.yml 的 config 保持一致）。 */
const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 7890

// ============================================================================
// 纯函数区：校验、取值、生成环境覆盖
// ============================================================================

/**
 * 把外部传进来的 host / port 收敛成合法值，非法就退回默认。
 *
 * @param {unknown} raw - 可能是 UI 传来的对象，也可能是插件的 config。
 * @returns {{ host: string, port: number }} 归一化后的代理地址。
 */
function normalizeProxy(raw) {
  const record = raw !== null && typeof raw === 'object' ? raw : {}
  const rawHost = typeof record.host === 'string' ? record.host.trim() : ''
  const host = rawHost.length > 0 && !/[\s'";]/.test(rawHost) ? rawHost : DEFAULT_HOST
  const portNumber = Number(record.port)
  const port = Number.isInteger(portNumber) && portNumber > 0 && portNumber < 65536
    ? portNumber
    : DEFAULT_PORT
  return { host, port }
}

/**
 * 由归一化后的地址生成要叠进子进程环境的那组变量。
 *
 * 大小写各来一份：`curl` 两种都认，`pip`/`git` 习惯小写，`npm` 认大写 ——
 * 但只写大写时 `https_proxy` 在部分工具里读不到，反之亦然。
 *
 * @param {{ host: string, port: number }} state - 归一化后的代理地址。
 * @returns {Record<string, string>} 环境变量覆盖。
 */
function proxyEnvValues(state) {
  const url = `http://${state.host}:${state.port}`
  return {
    HTTP_PROXY: url,
    HTTPS_PROXY: url,
    ALL_PROXY: url,
    http_proxy: url,
    https_proxy: url,
    all_proxy: url,
    NO_PROXY: NO_PROXY_LIST,
    no_proxy: NO_PROXY_LIST,
  }
}

/**
 * 从一次工具执行里取出所有可能是会话 id 的候选值。
 *
 * 为什么取两个：Agent 暴露了 `id`，而 shellEnv 用的是 `agent.session.header.id`
 * （`dsh-shell-env/lib/index.js:89`）。两者正常情况下相同，但这里不做假设 ——
 * 任意一个命中状态表就算命中，避免"界面写的是 A、运行时看的是 B"这种静默失效。
 *
 * @param {object} execution - 工具执行上下文（`shellEnv.collect` 的入参）。
 * @returns {string[]} 去重后的候选会话 id，按可信度排序。
 */
function sessionIdCandidates(execution) {
  const agent = execution?.agent
  if (agent === undefined || agent === null) return []
  const ids = []
  if (typeof agent.id === 'string' && agent.id.length > 0) ids.push(agent.id)
  const nested = agent.session?.header?.id
  if (typeof nested === 'string' && nested.length > 0 && !ids.includes(nested)) ids.push(nested)
  return ids
}

/**
 * 查这次执行所属会话的代理状态。
 *
 * @param {Map<string, { enabled: boolean, host: string, port: number }>} sessions - 会话状态表。
 * @param {object} execution - 工具执行上下文。
 * @returns {{ host: string, port: number } | undefined} 打开着就返回归一化地址，否则 undefined。
 */
function enabledProxyFor(sessions, execution) {
  for (const id of sessionIdCandidates(execution)) {
    const found = sessions.get(id)
    if (found !== undefined && found.enabled === true) return normalizeProxy(found)
  }
  return undefined
}

// ============================================================================
// 共享状态
// ============================================================================

/**
 * 取（或首次创建）进程级的共享状态。
 *
 * 为什么不让它住在 `apply` 的闭包里：profile 是 live 的，插件重新 enable 时
 * `apply` 会再跑一遍，而旧 fiber 的 prefix 路由可能还没释放 —— 闭包状态会丢，
 * 路由重复注册会抛错。挂到 globalThis 上，重载后开关和路由都还在。
 *
 * `bridge` 记录 `shellEnv.collect` 的包装是否已安装：模块被重新求值时它会丢失，
 * 但服务实例上的包装还在 —— 所以用 `bridge` 做幂等判断，避免叠两层。
 *
 * @returns {{
 *   sessions: Map<string, { enabled: boolean, host: string, port: number }>,
 *   debugLog: object[],
 *   defaults: { host: string, port: number } | undefined,
 *   routeRegistered: boolean,
 *   bridge: { shellEnv: object, original: Function, patched: Function } | undefined,
 *   bootedAt: number,
 * }} 共享状态对象。
 */
function sharedState() {
  const existing = globalThis[STATE_KEY]
  if (existing !== undefined) return existing
  const created = {
    sessions: new Map(),
    debugLog: [],
    defaults: undefined,
    routeRegistered: false,
    bridge: undefined,
    bootedAt: Date.now(),
  }
  globalThis[STATE_KEY] = created
  return created
}

// ============================================================================
// HTTP 辅助
// ============================================================================

/**
 * 读完整个请求体。
 *
 * @param {import('node:http').IncomingMessage} req - 原始请求。
 * @returns {Promise<string>} UTF-8 文本；空请求体返回空串。
 */
async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * 解析 JSON，坏数据返回空对象而不是抛异常。
 *
 * @param {string} text - 请求体文本。
 * @returns {Record<string, unknown>} 解析结果。
 */
function parseJson(text) {
  if (typeof text !== 'string' || text.trim().length === 0) return {}
  try {
    const parsed = JSON.parse(text)
    return parsed !== null && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * 回一个 JSON 响应。
 *
 * @param {import('node:http').ServerResponse} res - 响应对象。
 * @param {number} status - HTTP 状态码。
 * @param {unknown} value - 响应体。
 * @returns {void}
 */
function replyJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

// ============================================================================
// 注入：包装 shellEnv.collect
// ============================================================================

/**
 * 把 `ctx.shellEnv.collect` 包一层：该会话开着代理时，返回值里多叠一组代理环境变量。
 *
 * 幂等：`shared.bridge` 已存在就跳过（模块重载后包装仍在服务实例上）。
 *
 * @param {object} scoped - 已注入 `shellEnv` 的上下文。
 * @param {object} shared - 共享状态。
 * @returns {(() => void) | undefined} 卸载时恢复原方法的 disposer。
 */
function installShellEnvBridge(scoped, shared) {
  if (shared.bridge !== undefined) return undefined
  const shellEnv = scoped.shellEnv
  if (shellEnv === undefined || typeof shellEnv.collect !== 'function') return undefined

  const original = shellEnv.collect.bind(shellEnv)
  const patched = (execution) => {
    const env = original(execution)
    let proxy
    try {
      proxy = SHELL_TOOLS.size > 0 ? enabledProxyFor(shared.sessions, execution) : undefined
    } catch (error) {
      // 注入失败绝不能影响命令本身：放行原始环境，记一条诊断。
      shared.debugLog.push({ at: Date.now(), phase: 'shellEnv', error: String(error) })
      if (shared.debugLog.length > 60) shared.debugLog.shift()
      return env
    }
    if (proxy === undefined) return env
    shared.debugLog.push({
      at: Date.now(),
      phase: 'shellEnv',
      injected: true,
      target: `http://${proxy.host}:${proxy.port}`,
      sessionIds: sessionIdCandidates(execution),
    })
    if (shared.debugLog.length > 60) shared.debugLog.shift()
    return Object.freeze({ ...env, ...proxyEnvValues(proxy) })
  }

  shellEnv.collect = patched
  shared.bridge = { shellEnv, original, patched }

  return () => {
    if (shellEnv.collect === patched) shellEnv.collect = original
    if (shared.bridge !== undefined && shared.bridge.patched === patched) shared.bridge = undefined
  }
}

// ============================================================================
// 插件主体
// ============================================================================

/**
 * 挂载插件：登记会话代理状态表、HTTP 状态路由、以及 shell 环境注入桥。
 *
 * @param {object} ctx - Cordis 上下文（已注入 webServer）。
 * @param {object} [config] - 来自 cordis.patch.yml 的 config。
 * @returns {void}
 */
export function apply(ctx, config = {}) {
  const shared = sharedState()
  if (shared.defaults === undefined) shared.defaults = normalizeProxy(config)
  const defaults = shared.defaults
  const { sessions, debugLog } = shared

  /**
   * 读某个会话的当前状态；没设置过的会话返回默认值（默认关闭）。
   *
   * @param {string} sessionId - 会话 id。
   * @returns {{ enabled: boolean, host: string, port: number }} 状态的副本。
   */
  function viewFor(sessionId) {
    const stored = sessions.get(sessionId)
    if (stored === undefined) return { enabled: false, host: defaults.host, port: defaults.port }
    return { enabled: stored.enabled, host: stored.host, port: stored.port }
  }

  // ---- 1. HTTP 状态路由：UI 读写开关与地址（进程内只注册一次） ----

  const webServer = ctx.webServer ?? ctx.get?.('webServer')
  if (!shared.routeRegistered && webServer !== undefined) {
    try {
      webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: async (req, res) => {
          const url = new URL(req.url ?? '/', 'http://dsh-proxy')
          const route = url.pathname.replace(/^\/dsh-proxy\/?/, '')

          if (route === STATE_ROUTE && req.method === 'GET') {
            const sessionId = url.searchParams.get('sessionId') ?? ''
            if (sessionId.length === 0) {
              return replyJson(res, 400, { ok: false, error: 'sessionId is required' })
            }
            return replyJson(res, 200, { ok: true, value: viewFor(sessionId) })
          }

          if (route === STATE_ROUTE && req.method === 'POST') {
            const body = parseJson(await readBody(req))
            const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
            if (sessionId.length === 0) {
              return replyJson(res, 400, { ok: false, error: 'sessionId is required' })
            }
            const next = { enabled: body.enabled === true, ...normalizeProxy(body) }
            sessions.set(sessionId, next)
            ctx.logger?.info?.(
              `[dsh-session-proxy] 会话 ${sessionId.slice(0, 8)} 代理${next.enabled ? '开' : '关'}：${next.host}:${next.port}`,
            )
            return replyJson(res, 200, { ok: true, value: { ...next } })
          }

          if (route === DEBUG_ROUTE) {
            return replyJson(res, 200, {
              ok: true,
              value: {
                bootedAt: shared.bootedAt,
                defaults,
                bridge: shared.bridge !== undefined,
                sessions: [...sessions.entries()],
                events: debugLog,
              },
            })
          }

          return replyJson(res, 404, { ok: false, error: `unknown route: ${route}` })
        },
      })
      shared.routeRegistered = true
    } catch (error) {
      ctx.logger?.warn?.(`[dsh-session-proxy] 状态路由注册失败：${String(error)}`)
    }
  }

  // ---- 2. 注入桥：等 shellEnv 就绪后包装它的 collect ----

  ctx.inject(['shellEnv'], (scoped) => installShellEnvBridge(scoped, shared))

  // ---- 3. 诊断：记录每次工具调用的会话归属（不参与注入） ----

  ctx.on('tools/pre-execute', (exec, next) => {
    try {
      debugLog.push({
        at: Date.now(),
        phase: 'pre-execute',
        name: exec.name,
        sessionIds: sessionIdCandidates(exec),
        // 开关状态在这里只用于观测：真正注入发生在 shellEnv.collect。
        enabled: enabledProxyFor(sessions, exec) !== undefined,
      })
      if (debugLog.length > 60) debugLog.shift()
    } catch {
      // 诊断失败不影响执行
    }
    return next()
  })
}
