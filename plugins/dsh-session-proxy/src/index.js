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
 *        GET  /dsh-session-proxy/state?sessionId=<id>
 *           → { ok: true, value: { enabled, host, port } }
 *        POST /dsh-session-proxy/state
 *           { sessionId, enabled: true, host: '127.0.0.1', port: 7890 }
 *        GET  /dsh-session-proxy/debug      （诊断：共享状态 + 最近 40 次工具执行观测）
 *   3. 打开后，该会话里模型跑的命令会自动带上：
 *        HTTP_PROXY / HTTPS_PROXY / ALL_PROXY = http://<host>:<port>
 *        NO_PROXY = localhost,127.0.0.1,::1,0.0.0.0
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
 *   ★ 为什么改 command 文本，而不是改 process.env：
 *     并发执行的多个会话共享同一个 Host 进程，改 process.env 会让别的会话一起走代理。
 *   ★ 为什么用 tools/pre-execute 而不是改 shell 服务：
 *     `shellEnv` 注册器在 register 时硬校验键名必须以 DSH_ 开头
 *     （dsh-shell-env/lib/index.js:64），注册不了 HTTP_PROXY；而 `ctx.shell` 是
 *     单实现服务，重复 provide 会抛错。pre-execute 是唯一不需要替换服务的注入点，
 *     且它拿得到 `exec.agent`（会话归属明确）。执行体是在
 *     `tool.execute(exec.arguments, exec)` 时才读参数的（dsh-tools/lib/index.js:3310），
 *     所以此处改写 `exec.arguments.command` 会生效。
 *   ★ 状态挂在 `globalThis[Symbol.for(...)]` 上，而不是 apply 的闭包里：
 *     这个 profile 是 live 的，插件可以被 disable/enable 重新 apply，而 webServer
 *     的 prefix 路由在旧 fiber 上可能还没释放（重复注册会抛 duplicate prefix route）。
 *     共享一份状态 + 只注册一次路由，重载就不会炸，开关状态也不会被清空。
 *   ⚠ 会话状态只存在内存里：DSH 进程重启后所有开关回到默认关闭状态。
 */

/** 共享状态在 globalThis 上的符号键（跨模块重载稳定）。 */
const STATE_KEY = Symbol.for('@local/dsh-session-proxy/shared-state')

/** 写进子进程的三个代理变量。 */
const PROXY_VARIABLES = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']

/** 本机地址永不经过代理，否则 Web UI 自己的回环请求会被绕出去。 */
const NO_PROXY_LIST = 'localhost,127.0.0.1,::1,0.0.0.0'

/** 需要注入代理的 shell 工具名（Windows 上是 pwsh，其它平台上 bash）。 */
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
// 纯函数区：校验、取值、生成命令前缀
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
 * 生成一段把代理写进当前 shell 会话环境的前置语句。
 *
 * @param {string} toolName - 'pwsh' 或 'bash'。
 * @param {string} proxyUrl - 形如 http://127.0.0.1:7890。
 * @returns {string} 以换行结尾的前置语句；拼在原命令之前即可。
 */
function proxyPrefixFor(toolName, proxyUrl) {
  if (toolName === 'bash') {
    const assignments = PROXY_VARIABLES.map((name) => `${name}='${proxyUrl}'`).join(' ')
    return `export ${assignments} NO_PROXY='${NO_PROXY_LIST}';\n`
  }
  const assignments = PROXY_VARIABLES.map((name) => `$env:${name}='${proxyUrl}'`).join('; ')
  return `${assignments}; $env:NO_PROXY='${NO_PROXY_LIST}';\n`
}

/**
 * 从一次工具执行里取出所有可能是会话 id 的候选值。
 *
 * 为什么要取两个：Agent 暴露了 `id`，而 shellEnv 用的是 `agent.session.header.id`
 * （dsh-shell-env/lib/index.js:89）。两者正常情况下相同，但这里不做假设 —— 只要
 * 任意一个命中状态表就算命中，避免"界面写的是 A、运行时看的是 B"这种静默失效。
 *
 * @param {object} exec - tools/pre-execute 的 ToolExecution。
 * @returns {string[]} 去重后的候选会话 id，按可信度排序。
 */
function sessionIdCandidates(exec) {
  const agent = exec.agent
  if (agent === undefined || agent === null) return []
  const ids = []
  if (typeof agent.id === 'string' && agent.id.length > 0) ids.push(agent.id)
  const nested = agent.session?.header?.id
  if (typeof nested === 'string' && nested.length > 0 && !ids.includes(nested)) ids.push(nested)
  return ids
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
 * @returns {{
 *   sessions: Map<string, { enabled: boolean, host: string, port: number }>,
 *   injected: WeakSet<object>,
 *   debugLog: object[],
 *   defaults: { host: string, port: number } | undefined,
 *   routeRegistered: boolean,
 *   bootedAt: number,
 * }} 共享状态对象。
 */
function sharedState() {
  const existing = globalThis[STATE_KEY]
  if (existing !== undefined) return existing
  const created = {
    sessions: new Map(),
    injected: new WeakSet(),
    debugLog: [],
    defaults: undefined,
    routeRegistered: false,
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
// 插件主体
// ============================================================================

/**
 * 挂载插件：登记会话代理状态表、HTTP 状态路由、以及工具执行前的注入钩子。
 *
 * @param {object} ctx - Cordis 上下文（已注入 webServer）。
 * @param {object} [config] - 来自 cordis.patch.yml 的 config。
 * @returns {void}
 */
export function apply(ctx, config = {}) {
  const shared = sharedState()
  if (shared.defaults === undefined) shared.defaults = normalizeProxy(config)
  const defaults = shared.defaults
  const { sessions, injected, debugLog } = shared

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

  // ---- 2. 工具执行前：给该会话的 shell 命令注入代理环境 ----
  //
  // 注册两份，是有意的冗余：
  //   * 插件根上下文上一份 —— 接收未打 scope 标签的 dispatch；
  //   * 每个 agent 自己的 ctx 上一份 —— `tools/pre-execute` 的 carrier 是
  //     `Scoped<ToolRuntime>`（dsh-tools/lib/index.js:3224 的 scopeTarget），
  //     scoped dispatch 只投给同一 scope 链上的监听器。
  // 两种机制命中同一个 `injected` WeakSet，重复调用不会重复加前缀。

  /**
   * 真正的注入逻辑：记一条诊断记录，然后按会话状态决定要不要加前缀。
   *
   * @param {object} exec - tools/pre-execute 的 ToolExecution。
   * @returns {void} 从不抛异常：注入失败不能挡住工具本身。
   */
  function handlePreExecute(exec) {
    let record
    try {
      const agent = exec.agent ?? undefined
      const candidates = sessionIdCandidates(exec)
      let state
      for (const candidate of candidates) {
        const found = sessions.get(candidate)
        if (found !== undefined) {
          state = found
          break
        }
      }
      record = {
        at: Date.now(),
        name: exec.name,
        hasAgent: agent !== undefined && agent !== null,
        agentId: typeof agent?.id === 'string' ? agent.id : null,
        sessionHeaderId: agent?.session?.header?.id ?? null,
        candidates,
        stateFound: state !== undefined,
        enabled: state?.enabled ?? null,
        argKeys: exec.arguments !== null && typeof exec.arguments === 'object'
          ? Object.keys(exec.arguments)
          : [],
        fired: false,
      }
      debugLog.push(record)
      if (debugLog.length > 40) debugLog.shift()

      if (state !== undefined && state.enabled && SHELL_TOOLS.has(exec.name)) {
        // 写入时已经归一化过一次，这里再归一化一次：内存里的值也可能被别处改坏，
        // 而拼进命令的 URL 一旦非法，整条命令都会失败。
        const safe = normalizeProxy(state)
        const args = exec.arguments
        if (args !== null && typeof args === 'object' && !injected.has(args)) {
          if (typeof args.command === 'string' && args.command.length > 0) {
            args.command = `${proxyPrefixFor(exec.name, `http://${safe.host}:${safe.port}`)}${args.command}`
            injected.add(args)
            record.fired = true
          }
        }
      }
    } catch (error) {
      // 注入失败绝不能挡住工具本身：带上下文记一条就放行。
      if (record !== undefined) record.error = String(error)
      ctx.logger?.warn?.(`[dsh-session-proxy] 注入代理失败（${exec.name}）：${String(error)}`)
    }
  }

  /** 包成 waterfall 监听器形状：先注入，再原样放行。 */
  const preExecuteListener = (exec, next) => {
    handlePreExecute(exec)
    return next()
  }

  // 2a. 插件根上下文
  ctx.on('tools/pre-execute', preExecuteListener)

  // 2b. 每个 agent 自己的作用域（含插件加载时已经存在的会话）
  /** agentId -> 该 agent scope 上的监听器 disposer。 */
  const agentDisposers = new Map()

  /**
   * 在一个 agent 的作用域上装一份监听器。
   *
   * @param {object} agent - 活的 Agent（有 `ctx` 与 `id`）。
   * @returns {void}
   */
  function registerForAgent(agent) {
    if (agent === undefined || agent === null || agent.ctx === undefined) return
    const key = typeof agent.id === 'string' ? agent.id : undefined
    if (key !== undefined && agentDisposers.has(key)) return
    const off = agent.ctx.on('tools/pre-execute', preExecuteListener)
    if (key !== undefined) agentDisposers.set(key, off)
  }

  ctx.on('agent/created', ({ agent }) => registerForAgent(agent))
  ctx.on('agent/disposed', ({ agent }) => {
    const key = typeof agent?.id === 'string' ? agent.id : undefined
    if (key === undefined) return
    const off = agentDisposers.get(key)
    if (off !== undefined) {
      off()
      agentDisposers.delete(key)
    }
  })

  // 已经存在的会话不会再有 agent/created，补一遍。
  const agentsService = ctx.get?.('agents')
  for (const agent of agentsService?.list?.() ?? []) registerForAgent(agent)

  // 插件卸载时把 agent scope 上的注册一并撤掉（agent.ctx 不会随插件卸载自动清理）。
  ctx.effect(() => () => {
    for (const off of [...agentDisposers.values()]) off()
    agentDisposers.clear()
  })
}
