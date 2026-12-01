/**
 * dsh-session-proxy —— Client 半侧（浏览器）。
 *
 * 这个文件干什么
 *   在输入框下方那一行工具按钮里（`conversation.input.left`，紧挨技能按钮）
 *   放一个「代理」按钮。关着的时候没有背景色；开着的时候整块用品牌色做背景。
 *   点一下弹出一个小框，里面是滑动开关 + 代理地址 + 端口。
 *
 * 怎么用
 *   由 bundle 的 `dsh.client` 声明自动加载，不需要手工注册：
 *     { "dsh": { "client": { "platform": "web", "immediately": true } } }
 *   状态读写走 Host 半侧的 `/dsh-proxy/state`（见 index.js）。
 *
 * 关键结论
 *   ★ 只订阅 `props.sessionId` 这一片数据：切会话时按钮自动跟着换成该会话的状态，
 *     这正是「只对打开的那个会话有效」在界面上的表现。
 *   ★ 样式全部用主题 token（`--dsw-alias-*`），亮色 / 暗色主题都跟着宿主走，
 *     不引任何 Harness Client 包（plain-JS 插件没有类型检查，引了会炸）。
 *   ★ 弹层用 `position: fixed` + 手动算坐标，而不是 `absolute`：slot 容器可能带
 *     `overflow: hidden`，absolute 会被裁掉。
 *
 * 两条健壮性规则（2026-12-01 修 bug 时补的，别再退回去）
 *   ① **端点要探测，不能写死。** Client bundle 与 Host 是两个独立更新的东西：
 *      刷新页面会加载新 Client，但 Host 仍可能是上一版（新路由 404、旧路由 200）。
 *      写死 `/dsh-proxy` 时，POST 打到 404、界面靠乐观更新显示"已开启"，下一次读取
 *      又 404 —— 表现就是"开关自己关掉了"。所以按候选列表探测，谁也别说谁过时。
 *   ② **"读不到"不等于"关着"。** 早先 loadState 把任何失败都返回成 FALLBACK
 *      （enabled:false），HTTP 一抖开关就被静默重置。现在失败只标记 syncError、
 *      不动开关状态；只有 Host 明确回了 `ok:true` 才采用它的值。
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-session-proxy',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /**
     * 候选端点前缀，按优先级排列。
     * `/dsh-proxy` 是当前 Host 的前缀；`/dsh-session-proxy` 是 2026-12-01 之前那版
     * 留下的前缀（同名路由在旧 fiber 上可能还没释放，所以新代码换了前缀）。
     * 探测到哪个就用哪个 —— 这样 Client 与 Host 版本不一致时仍然可用。
     */
    const ENDPOINTS = ['/dsh-proxy', '/dsh-session-proxy']

    /** 拿不到状态时的兜底值（与 Host 的默认值一致）。 */
    const FALLBACK = { enabled: false, host: '127.0.0.1', port: 7890 }

    /** 弹层宽度，用于把弹层夹在视口里。 */
    const POPOVER_WIDTH = 252

    /** 已确认可用的端点前缀；null 表示还没探测到。 */
    let resolvedBase = null

    // ========================================================================
    // 数据
    // ========================================================================

    /**
     * 把 Host 返回值收敛成组件状态。
     *
     * @param {object} value - Host 回的状态对象。
     * @returns {{ enabled: boolean, host: string, port: number }} 归一化后的状态。
     */
    function toState(value) {
      return {
        enabled: value.enabled === true,
        host: String(value.host ?? FALLBACK.host),
        port: Number(value.port) || FALLBACK.port,
      }
    }

    /**
     * 探测哪个端点前缀在当前 Host 上活着。
     *
     * 用一个不存在的 sessionId 去 GET：Host 对没设置过的会话返回默认值 + `ok: true`，
     * 所以 2xx 就证明这条路由在。探测结果缓存起来，失败时清空以便下次重试。
     *
     * @returns {Promise<string | null>} 可用的前缀，或全部失败时的 null。
     */
    async function resolveBase() {
      if (resolvedBase !== null) return resolvedBase
      for (const base of ENDPOINTS) {
        try {
          const response = await fetch(`${base}/state?sessionId=__probe__`, {
            headers: { accept: 'application/json' },
          })
          if (response.ok) {
            resolvedBase = base
            return base
          }
        } catch {
          // 试下一个候选
        }
      }
      return null
    }

    /**
     * 从 Host 读一次某个会话的代理状态。
     *
     * @param {string} sessionId - 会话 id。
     * @returns {Promise<{ ok: true, value: object } | { ok: false, reason: string }>}
     *   `ok: false` 表示**读不到**（404 / 网络错 / 载荷异常），此时调用方必须保持
     *   当前开关状态不变 —— 绝不能把它当成"关着"。
     */
    async function loadState(sessionId) {
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        return { ok: false, reason: 'no-session' }
      }
      const base = await resolveBase()
      if (base === null) return { ok: false, reason: 'no-host' }
      try {
        const response = await fetch(`${base}/state?sessionId=${encodeURIComponent(sessionId)}`, {
          headers: { accept: 'application/json' },
        })
        if (!response.ok) {
          resolvedBase = null
          return { ok: false, reason: `http-${response.status}` }
        }
        const payload = await response.json()
        if (payload !== null && typeof payload === 'object' && payload.ok === true && payload.value) {
          return { ok: true, value: toState(payload.value) }
        }
        return { ok: false, reason: 'bad-payload' }
      } catch {
        resolvedBase = null
        return { ok: false, reason: 'network' }
      }
    }

    /**
     * 把一个完整状态写回 Host。
     *
     * @param {string} sessionId - 会话 id。
     * @param {{ enabled: boolean, host: string, port: number }} next - 要保存的状态。
     * @returns {Promise<{ ok: true, value: object } | { ok: false, reason: string }>}
     *   `ok: true` 时 `value` 是 Host 归一化后的值（地址/端口可能被它修正）。
     */
    async function saveState(sessionId, next) {
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        return { ok: false, reason: 'no-session' }
      }
      const base = await resolveBase()
      if (base === null) return { ok: false, reason: 'no-host' }
      try {
        const response = await fetch(`${base}/state`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sessionId, ...next }),
        })
        if (!response.ok) {
          resolvedBase = null
          return { ok: false, reason: `http-${response.status}` }
        }
        const payload = await response.json()
        if (payload !== null && typeof payload === 'object' && payload.ok === true && payload.value) {
          return { ok: true, value: toState(payload.value) }
        }
        return { ok: false, reason: 'bad-payload' }
      } catch {
        resolvedBase = null
        return { ok: false, reason: 'network' }
      }
    }

    /**
     * 把同步失败原因翻成一句人话，显示在弹层底部。
     *
     * @param {string} reason - loadState / saveState 给出的原因码。
     * @returns {string} 面向用户的提示。
     */
    function describeSyncError(reason) {
      if (reason === 'no-host') {
        return 'Host 还没加载新版插件（重启 dsh web 后生效）。当前开关只在界面上，命令不会走代理。'
      }
      if (reason === 'no-session') return '当前没有会话，无法保存代理设置。'
      if (reason === 'network') return '连不上 Host，设置未生效。'
      return `Host 拒绝了请求（${reason}），设置未生效。`
    }

    // ========================================================================
    // 控件
    // ========================================================================

    /**
     * 地球图标 —— 表示「网络出口 / 代理」。
     *
     * @returns {import('react').ReactElement} 图标元素。
     */
    function ProxyIcon() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.35,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        style: { display: 'block', flex: 'none' },
      },
        h('circle', { cx: 8, cy: 8, r: 6.1 }),
        h('path', { d: 'M1.9 8h12.2' }),
        h('path', { d: 'M8 1.9c1.75 1.85 2.7 3.9 2.7 6.1S9.75 12.25 8 14.1C6.25 12.25 5.3 10.2 5.3 8S6.25 3.75 8 1.9z' })
      )
    }

    /**
     * 滑动开关（`role="switch"`，键盘可操作）。
     *
     * @param {{ checked: boolean, onChange: (next: boolean) => void, label: string }} props - 开关属性。
     * @returns {import('react').ReactElement} 开关元素。
     */
    function Switch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked,
        'aria-label': props.label,
        onClick: () => props.onChange(!props.checked),
        style: {
          position: 'relative',
          flex: 'none',
          width: '34px',
          height: '20px',
          padding: 0,
          border: 'none',
          borderRadius: '999px',
          cursor: 'pointer',
          background: props.checked ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)',
          transition: 'background 140ms ease',
        },
      }, h('span', {
        'aria-hidden': true,
        style: {
          position: 'absolute',
          top: '2px',
          left: props.checked ? '16px' : '2px',
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          background: 'var(--dsw-alias-bg-base)',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.28)',
          transition: 'left 140ms ease',
        },
      }))
    }

    // ========================================================================
    // 主组件
    // ========================================================================

    /**
     * 会话代理按钮 + 设置弹层。
     *
     * @param {{ sessionId?: string }} props - slot 注入的属性；`sessionId` 决定读写哪个会话。
     * @returns {import('react').ReactElement} 按钮与弹层。
     */
    function ProxyControl(props) {
      const sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''

      const [state, setState] = React.useState(FALLBACK)
      const [open, setOpen] = React.useState(false)
      const [hover, setHover] = React.useState(false)
      const [pos, setPos] = React.useState(null)
      /** 同步失败原因；null 表示与 Host 一致。 */
      const [syncError, setSyncError] = React.useState(null)

      const anchorRef = React.useRef(null)
      const popoverRef = React.useRef(null)
      const stateRef = React.useRef(state)
      stateRef.current = state
      /** 用户这次会话里是否动过开关 —— 动过之后，迟到的初始读取不许再覆盖。 */
      const dirtyRef = React.useRef(false)

      // ---- 会话变化时重新拉取该会话自己的状态 ----
      React.useEffect(() => {
        let alive = true
        dirtyRef.current = false
        if (sessionId.length === 0) {
          setSyncError('no-session')
          return undefined
        }
        loadState(sessionId).then((result) => {
          if (!alive) return
          if (!result.ok) {
            // 读不到就只标一个未同步，绝不把开关重置成关闭。
            setSyncError(result.reason)
            return
          }
          setSyncError(null)
          if (!dirtyRef.current) {
            stateRef.current = result.value
            setState(result.value)
          }
        })
        return () => {
          alive = false
        }
      }, [sessionId])

      // ---- 弹层坐标：贴着按钮往上弹，并夹在视口内 ----
      React.useEffect(() => {
        if (!open) {
          setPos(null)
          return undefined
        }
        const update = () => {
          const anchor = anchorRef.current
          if (anchor === null) return
          const rect = anchor.getBoundingClientRect()
          setPos({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8)),
            bottom: Math.max(8, window.innerHeight - rect.top + 8),
          })
        }
        update()
        window.addEventListener('resize', update)
        window.addEventListener('scroll', update, true)
        return () => {
          window.removeEventListener('resize', update)
          window.removeEventListener('scroll', update, true)
        }
      }, [open])

      // ---- 点外面 / 按 Escape 关掉弹层 ----
      React.useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const box = popoverRef.current
          const anchor = anchorRef.current
          if (box !== null && box.contains(event.target)) return
          if (anchor !== null && anchor.contains(event.target)) return
          setOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          setOpen(false)
        }
        document.addEventListener('mousedown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('mousedown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open])

      /**
       * 提交一份新状态：先乐观更新界面，再写 Host；Host 拒绝就如实标出来。
       *
       * @param {Partial<{ enabled: boolean, host: string, port: number }>} patch - 要改的字段。
       * @returns {void}
       */
      const commit = (patch) => {
        const next = { ...stateRef.current, ...patch }
        dirtyRef.current = true
        stateRef.current = next
        setState(next)
        saveState(sessionId, next).then((result) => {
          if (!result.ok) {
            setSyncError(result.reason)
            return
          }
          setSyncError(null)
          // Host 会归一化非法地址/端口，以它回的值为准（前提是用户没再改一次）。
          if (stateRef.current === next) {
            stateRef.current = result.value
            setState(result.value)
          }
        })
      }

      const enabled = state.enabled
      const degraded = syncError !== null

      // ---- 按钮本体 ----
      const buttonStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px',
        height: '28px',
        minWidth: '28px',
        padding: '0 7px',
        borderRadius: '8px',
        border: `1px solid ${degraded ? 'var(--dsw-alias-state-error-primary)' : 'transparent'}`,
        cursor: sessionId.length === 0 ? 'not-allowed' : 'pointer',
        font: 'inherit',
        fontSize: '12px',
        lineHeight: 1,
        transition: 'background 120ms ease, color 120ms ease',
        background: enabled
          ? 'var(--dsw-alias-brand-primary)'
          : hover ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
        color: enabled ? 'var(--dsw-alias-bg-base)' : 'var(--dsw-alias-label-secondary)',
        opacity: sessionId.length === 0 ? 0.55 : 1,
      }

      // ---- 弹层 ----
      const popoverStyle = {
        position: 'fixed',
        left: `${pos === null ? 0 : pos.left}px`,
        bottom: `${pos === null ? 0 : pos.bottom}px`,
        zIndex: 2147483000,
        width: `${POPOVER_WIDTH}px`,
        boxSizing: 'border-box',
        padding: '12px',
        borderRadius: '12px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.22)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '12px',
        visibility: pos === null ? 'hidden' : 'visible',
      }

      const inputStyle = {
        width: '100%',
        height: '26px',
        boxSizing: 'border-box',
        padding: '0 8px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
        font: 'inherit',
        fontSize: '12px',
        outline: 'none',
      }

      const stopKeys = (event) => event.stopPropagation()

      const popover = open
        ? h('div', {
            ref: popoverRef,
            role: 'dialog',
            'aria-label': '会话代理设置',
            style: popoverStyle,
            onMouseDown: (event) => event.stopPropagation(),
          },
            // 标题行：开关
            h('div', {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                marginBottom: '10px',
              },
            },
              h('span', { style: { fontWeight: 600 } }, '会话代理'),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                h('span', {
                  style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '11px' },
                }, enabled ? '已开启' : '已关闭'),
                h(Switch, {
                  checked: enabled,
                  label: '开启代理',
                  onChange: (next) => commit({ enabled: next }),
                })
              )
            ),

            // 地址 + 端口
            h('div', { style: { display: 'flex', gap: '8px' } },
              h('label', { style: { flex: '1 1 auto', minWidth: 0 } },
                h('span', {
                  style: {
                    display: 'block',
                    marginBottom: '4px',
                    color: 'var(--dsw-alias-label-secondary)',
                    fontSize: '11px',
                  },
                }, '地址'),
                h('input', {
                  type: 'text',
                  value: state.host,
                  spellCheck: false,
                  autoComplete: 'off',
                  'aria-label': '代理地址',
                  style: inputStyle,
                  onKeyDown: stopKeys,
                  onChange: (event) => {
                    const host = event.target.value
                    stateRef.current = { ...stateRef.current, host }
                    setState(stateRef.current)
                  },
                  onBlur: () => commit({ host: stateRef.current.host }),
                })
              ),
              h('label', { style: { width: '78px', flex: 'none' } },
                h('span', {
                  style: {
                    display: 'block',
                    marginBottom: '4px',
                    color: 'var(--dsw-alias-label-secondary)',
                    fontSize: '11px',
                  },
                }, '端口'),
                h('input', {
                  type: 'text',
                  inputMode: 'numeric',
                  value: String(state.port),
                  autoComplete: 'off',
                  'aria-label': '代理端口',
                  style: inputStyle,
                  onKeyDown: stopKeys,
                  onChange: (event) => {
                    const port = Number(event.target.value.replace(/[^\d]/g, '')) || 0
                    stateRef.current = { ...stateRef.current, port }
                    setState(stateRef.current)
                  },
                  onBlur: () => commit({ port: stateRef.current.port }),
                })
              )
            ),

            // 说明
            h('p', {
              style: {
                margin: '10px 0 0',
                color: 'var(--dsw-alias-label-secondary)',
                fontSize: '11px',
                lineHeight: 1.5,
              },
            }, '只对该会话里的命令生效（curl / git / pip 等），切换会话互不影响。'),

            // 同步失败提示
            degraded
              ? h('p', {
                  role: 'alert',
                  style: {
                    margin: '8px 0 0',
                    color: 'var(--dsw-alias-state-error-primary)',
                    fontSize: '11px',
                    lineHeight: 1.5,
                  },
                }, describeSyncError(syncError))
              : null
          )
        : null

      const titleText = degraded
        ? `代理：同步失败（${syncError}）`
        : enabled ? `代理：${state.host}:${state.port}` : '代理：关闭'

      return h(React.Fragment, null,
        h('button', {
          ref: anchorRef,
          type: 'button',
          'aria-expanded': open,
          'aria-label': enabled ? `会话代理已开启 ${state.host}:${state.port}` : '会话代理已关闭',
          'aria-haspopup': 'dialog',
          title: titleText,
          style: buttonStyle,
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => setHover(false),
          onClick: () => setOpen((value) => !value),
        },
          h(ProxyIcon),
          enabled ? h('span', { style: { fontSize: '11px', fontWeight: 500 } }, '代理') : null
        ),
        popover
      )
    }

    // ========================================================================
    // 注册
    // ========================================================================

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'session-proxy',
          order: 41,
        }, ProxyControl))
      },
    }
  },
})
