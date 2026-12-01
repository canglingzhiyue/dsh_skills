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
 *   状态读写走 Host 半侧的 `/dsh-session-proxy/state`（见 index.js）。
 *
 * 关键结论
 *   ★ 只订阅 `props.sessionId` 这一片数据：切会话时按钮自动跟着换成该会话的状态，
 *     这正是「只对打开的那个会话有效」在界面上的表现。
 *   ★ 样式全部用主题 token（`--dsw-alias-*`），亮色 / 暗色主题都跟着宿主走，
 *     不引任何 Harness Client 包（plain-JS 插件没有类型检查，引了会炸）。
 *   ★ 弹层用 `position: fixed` + 手动算坐标，而不是 `absolute`：slot 容器可能带
 *     `overflow: hidden`，absolute 会被裁掉。
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-session-proxy',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Host 半侧的状态接口。 */
    const ENDPOINT = '/dsh-proxy/state'

    /** 拿不到状态时的兜底值（与 Host 的默认值一致）。 */
    const FALLBACK = { enabled: false, host: '127.0.0.1', port: 7890 }

    /** 弹层宽度，用于把弹层夹在视口里。 */
    const POPOVER_WIDTH = 252

    // ========================================================================
    // 数据
    // ========================================================================

    /**
     * 从 Host 读一次某个会话的代理状态。
     *
     * @param {string} sessionId - 会话 id。
     * @returns {Promise<object>} 归一化后的状态；网络失败时返回 FALLBACK。
     */
    async function loadState(sessionId) {
      if (typeof sessionId !== 'string' || sessionId.length === 0) return { ...FALLBACK }
      try {
        const response = await fetch(`${ENDPOINT}?sessionId=${encodeURIComponent(sessionId)}`, {
          headers: { accept: 'application/json' },
        })
        const payload = await response.json()
        if (payload !== null && typeof payload === 'object' && payload.ok === true && payload.value) {
          return {
            enabled: payload.value.enabled === true,
            host: String(payload.value.host ?? FALLBACK.host),
            port: Number(payload.value.port) || FALLBACK.port,
          }
        }
      } catch {
        // 读不到就沿用兜底值：界面可用，只是显示成关闭。
      }
      return { ...FALLBACK }
    }

    /**
     * 把一个完整状态写回 Host。
     *
     * @param {string} sessionId - 会话 id。
     * @param {{ enabled: boolean, host: string, port: number }} next - 要保存的状态。
     * @returns {Promise<object>} Host 采纳后的状态（失败时原样返回 next）。
     */
    async function saveState(sessionId, next) {
      if (typeof sessionId !== 'string' || sessionId.length === 0) return next
      try {
        const response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sessionId, ...next }),
        })
        const payload = await response.json()
        if (payload !== null && typeof payload === 'object' && payload.ok === true && payload.value) {
          return {
            enabled: payload.value.enabled === true,
            host: String(payload.value.host ?? next.host),
            port: Number(payload.value.port) || next.port,
          }
        }
      } catch {
        // 保存失败保持乐观值，下一次交互会再写一次。
      }
      return next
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

    /**
     * 一行「标签 + 右侧内容」的排版。
     *
     * @param {{ label: string, children: import('react').ReactNode }} props - 行属性。
     * @returns {import('react').ReactElement} 行元素。
     */
    function Row(props) {
      return h('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          minHeight: '24px',
        },
      }, h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, props.label), props.children)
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

      const anchorRef = React.useRef(null)
      const popoverRef = React.useRef(null)
      const stateRef = React.useRef(state)
      stateRef.current = state

      // ---- 会话变化时重新拉取该会话自己的状态 ----
      React.useEffect(() => {
        let alive = true
        loadState(sessionId).then((next) => {
          if (alive) setState(next)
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
       * 提交一份新状态：先乐观更新界面，再写 Host。
       *
       * @param {Partial<{ enabled: boolean, host: string, port: number }>} patch - 要改的字段。
       * @returns {void}
       */
      const commit = (patch) => {
        const next = { ...stateRef.current, ...patch }
        stateRef.current = next
        setState(next)
        saveState(sessionId, next).then((applied) => {
          if (stateRef.current === next) {
            stateRef.current = applied
            setState(applied)
          }
        })
      }

      const enabled = state.enabled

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
        border: '1px solid transparent',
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
            }, '只对该会话里的命令生效（curl / git / pip 等），切换会话互不影响。')
          )
        : null

      return h(React.Fragment, null,
        h('button', {
          ref: anchorRef,
          type: 'button',
          'aria-expanded': open,
          'aria-label': enabled ? `会话代理已开启 ${state.host}:${state.port}` : '会话代理已关闭',
          'aria-haspopup': 'dialog',
          title: enabled ? `代理：${state.host}:${state.port}` : '代理：关闭',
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
