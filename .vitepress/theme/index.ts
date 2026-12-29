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

import "./styles/root.css";
import "./styles/custom.css";

import "@markmap/element";

import { h, createApp } from "vue";
import { useModal } from './composables/useModal'
import { highlightHashTarget } from './utils/highlightHash'

let modalMounted = false

const STORAGE_KEY = 'vitepress-details-marked'

function getMarkedSet(): Set<string> {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    try {
        return new Set<string>(JSON.parse(raw))
    } catch {
        return new Set()
    }
}

function saveMark(id: string): void {
    const set = getMarkedSet()
    set.add(id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
}

function removeMark(id: string): void {
    const set = getMarkedSet()
    set.delete(id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
}

function getUniqueKey(rawText: string): string {
    return `${location.pathname}|||${rawText.trim()}`
}

function syncMarkUI(): void {
    const marked = getMarkedSet()
    document.querySelectorAll<HTMLDetailsElement>('details').forEach(details => {
        const summary = details.querySelector<HTMLElement>('summary')
        if (!summary) return

        if (!summary.dataset.originalSummary) {
            summary.dataset.originalSummary = summary.textContent?.trim() ?? ''
        }
        const originalText = summary.dataset.originalSummary
        if (!originalText) return

        const markId = getUniqueKey(originalText)

        let label = summary.querySelector<HTMLLabelElement>('.mark-check-label')
        if (!label) {
            label = document.createElement('label')
            label.className = 'mark-check-label'
            label.innerHTML = `<input type="checkbox" class="mark-check"><span class="mark-text">已了解</span>`
            summary.appendChild(label)
        }
        const checkbox = label.querySelector<HTMLInputElement>('.mark-check')
        const textSpan = label.querySelector<HTMLSpanElement>('.mark-text')
        if (!checkbox || !textSpan) return

        const checked = marked.has(markId)
        checkbox.checked = checked
        textSpan.style.display = checked ? 'inline' : 'none'
    })
}

function setupCheckDelegate() {
    document.body.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement
        if (!target.classList.contains('mark-check')) return

        const details = target.closest<HTMLDetailsElement>('details')
        if (!details) return
        const summary = details.querySelector<HTMLElement>('summary')
        if (!summary || !summary.dataset.originalSummary) return

        const markId = getUniqueKey(summary.dataset.originalSummary)
        if (target.checked) {
            saveMark(markId)
        } else {
            removeMark(markId)
        }
        syncMarkUI()
    })
}

export default {
    extends: DefaultTheme,
    Layout() {
        return h(DefaultTheme.Layout, null, {
            "layout-bottom": () => h(RegisterSW),
        });
    },
    enhanceApp({ app, router }: { app: any, router: any }) {

        (app.component("BuildTime", BuildTime),
            app.component("FlashCard", FlashCard),
            app.component("FlashCompare", FlashCompare),
            app.component("WhisCards", WhisCards),
            app.component("ArticleGrid", ArticleGrid),
            app.component("MarkmapFull", MarkmapFull),
            app.component("FeatureGroup", FeatureGroup));

        if (typeof window === 'undefined' || modalMounted) return

        setupCheckDelegate()

        const mountPoint = document.createElement('div')
        mountPoint.id = 'vp-modal-root'
        document.body.appendChild(mountPoint)
        createApp(InnerModal).mount(mountPoint)
        modalMounted = true

        const moveHref = () => {
            document
                .querySelectorAll<HTMLAnchorElement>('a[modal]:not([data-modal-ready])')
                .forEach((link) => {
                    const href = link.getAttribute('href')
                    if (!href) return
                    link.dataset.modalUrl = href
                    link.removeAttribute('href')
                    link.dataset.modalReady = '1'
                    link.style.cursor = 'pointer'
                })
        }

        new MutationObserver(moveHref).observe(document.body, {
            childList: true,
            subtree: true,
        })
        moveHref()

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
                const urlObj = new URL(fullUrl)
                urlObj.searchParams.set('embed', 'true')
                open(urlObj.href, link.textContent?.trim() || '')
            },
            true
        )

        const syncEmbedClass = () => {
            const params = new URLSearchParams(window.location.search)
            const shouldHide =
                params.get('embed') === 'true' || params.get('hideSidebar') === 'true'

            document.querySelector('#app')?.classList.toggle('vp-hide-sidebar', shouldHide)
        }

        const runAfterRender = () => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    highlightHashTarget()
                    syncEmbedClass()
                    syncMarkUI()
                })
            })
        }

        router.onAfterRouteChanged = runAfterRender
        window.addEventListener('hashchange', runAfterRender)

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', runAfterRender, { once: true })
        } else {
            runAfterRender()
        }
    },
} satisfies Theme;
