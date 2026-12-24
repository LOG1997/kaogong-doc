// .vitepress/theme/utils/highlightHash.ts
export function highlightHashTarget(timeoutMs = 5000) {
    if (typeof window === 'undefined') return

    // 清除旧高亮
    document.querySelectorAll('.hash-highlight').forEach((el) => {
        el.classList.remove('hash-highlight')
    })

    const rawHash = window.location.hash.slice(1)
    if (!rawHash) return

    // URL hash 是编码过的，中文要 decode 才能和 id 匹配
    let hash = rawHash
    try {
        hash = decodeURIComponent(rawHash)
    } catch {
        /* ignore */
    }

    const tryFind = (): boolean => {
        const target =
            document.getElementById(hash) ?? document.getElementById(rawHash)
        if (!target) return false

        void (target as HTMLElement).offsetWidth // 强制 reflow，确保 transition 生效
        target.classList.add('hash-highlight')
        return true
    }

    if (tryFind()) return

    // 标题还没渲染出来 —— 轮询等待
    const start = Date.now()
    const interval = window.setInterval(() => {
        if (tryFind() || Date.now() - start > timeoutMs) {
            clearInterval(interval)
        }
    }, 100)
}