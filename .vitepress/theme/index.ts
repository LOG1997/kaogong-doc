// .vitepress/theme/index.ts
import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import BuildTime from "./components/BuildTime.vue";
import FlashCard from "./components/FlashCard.vue";
import FlashCompare from "./components/FlashCompare.vue";
import RegisterSW from "./components/RegisterSW.vue";
import WhisCards from "./components/WhisCards.vue";
import ArticleGrid from "./components/ArticleGrid.vue";
import MarkmapFull from "./components/MarkmapFull.vue";
import FeatureGroup from "./components/FeatureGroup.vue";
import InnerModal from "./components/InnerModal.vue";
import FillBlankModal from "./components/FillBlankModal.vue";

import "./styles/root.css";
import "./styles/custom.css";

import "@markmap/element"; // 注册 <markmap-view> 自定义元素


import { h, createApp } from "vue";

import { useModal } from './composables/useModal'
import { highlightHashTarget } from './utils/highlightHash'

let modalMounted = false
export default {
    extends: DefaultTheme,
    Layout() {
        return h(DefaultTheme.Layout, null, {
            "layout-bottom": () => h(RegisterSW),
        });
    },
    enhanceApp({ app, router }: { app: any, router: any }) {

        // 全局注册自定义组件
        (app.component("BuildTime", BuildTime),
            app.component("FlashCard", FlashCard),
            app.component("FlashCompare", FlashCompare),
            app.component("WhisCards", WhisCards),
            app.component("ArticleGrid", ArticleGrid),
            app.component("MarkmapFull", MarkmapFull),
            app.component("FeatureGroup", FeatureGroup),
            app.component("FillBlankModal", FillBlankModal)

        );

        if (typeof window === 'undefined' || modalMounted) return

        // ② 挂载 Modal 实例
        const mountPoint = document.createElement('div')
        mountPoint.id = 'vp-modal-root'
        document.body.appendChild(mountPoint)
        createApp(InnerModal).mount(mountPoint)
        modalMounted = true

        // ③ 把 a[modal] 的 href 挪走 → VitePress 不会处理这个链接
        const moveHref = () => {
            document
                .querySelectorAll<HTMLAnchorElement>('a[modal]:not([data-modal-ready])')
                .forEach((link) => {
                    const href = link.getAttribute('href')
                    if (!href) return
                    link.dataset.modalUrl = href
                    link.removeAttribute('href')     // 👈 关键
                    link.dataset.modalReady = '1'
                    link.style.cursor = 'pointer'    // 保留可点击的视觉
                })
        }

        new MutationObserver(moveHref).observe(document.body, {
            childList: true,
            subtree: true,
        })
        moveHref() // 初次执行

        // ④ 读取 data-modal-url 打开弹窗
        const { open } = useModal()
        document.addEventListener(
            'click',
            (e) => {
                const link = (e.target as HTMLElement | null)?.closest('a[modal]')
                if (!link) return
                e.preventDefault()
                e.stopImmediatePropagation()

                const url = (link as HTMLElement).dataset.modalUrl
                if (!url) return
                const fullUrl = new URL(url, window.location.href).href
                // open(fullUrl, link.textContent?.trim() || '')
                const urlObj = new URL(fullUrl)
                urlObj.searchParams.set('embed', 'true')   // 或者用 'hideSidebar'
                open(urlObj.href, link.textContent?.trim() || '')
            },
            true
        )

        const syncEmbedClass = () => {
            const params = new URLSearchParams(window.location.search)
            // 约定参数：?embed=true 或 ?hideSidebar=true 均可触发
            const shouldHide =
                params.get('embed') === 'true' || params.get('hideSidebar') === 'true'

            document.querySelector('#app')?.classList.toggle('vp-hide-sidebar', shouldHide)
        }

        // 首次加载时执行
        syncEmbedClass()
        // ③ 高亮 hash 目标 —— 新增
        const runHighlight = () =>
            requestAnimationFrame(() => requestAnimationFrame(() => highlightHashTarget()))

        // VitePress 路由变化时（站内跳转、切换页面、hash 变化）
        router.onAfterRouteChanged = () => { runHighlight(); syncEmbedClass() }

        // 原生 hashchange 兜底（某些锚点点击可能只改 hash 不走 router）
        window.addEventListener('hashchange', () => runHighlight())

        // 首次加载
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', runHighlight, { once: true })
        } else {
            runHighlight()
        }
    },
} satisfies Theme;