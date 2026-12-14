<template>
    <div class="mm-wrap" ref="wrapRef">
        <markmap-view ref="mmRef" :content="content" :theme="theme" :layout="layout" toolbar
            color-scheme="auto"></markmap-view>
        <button class="mm-btn" @click="toggleFull">
            <svg v-if="isFull" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2">
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3">
                </path>
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3">
                </path>
            </svg>
        </button>
    </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
    content: string
    theme?: string
    layout?: string
}>()

const wrapRef = ref<HTMLDivElement | null>(null)
const mmRef = ref<HTMLElement | null>(null)
const isFull = ref(false)
let originStyle: Record<string, string> = {}

function setFullStyle(el: HTMLDivElement) {
    el.style.setProperty('position', 'fixed', 'important')
    el.style.setProperty('inset', '0', 'important')
    el.style.setProperty('z-index', '9999', 'important')
    el.style.setProperty('width', '100vw', 'important')
    el.style.setProperty('height', '100dvh', 'important')
    el.style.setProperty('border', 'none', 'important')
    el.style.setProperty('border-radius', '0', 'important')
}

function restoreStyle(el: HTMLDivElement) {
    el.style.setProperty('position', originStyle.position, 'important')
    el.style.setProperty('width', originStyle.width, 'important')
    el.style.setProperty('height', originStyle.height, 'important')
    el.style.setProperty('z-index', originStyle.zIndex, 'important')
    el.style.setProperty('inset', originStyle.inset, 'important')
    el.style.setProperty('border', originStyle.border, 'important')
    el.style.setProperty('border-radius', originStyle.borderRadius, 'important')
}

function centerMindmap() {
    const mm = (mmRef.value as any)?.markmap
    if (!mm) return
    mm.fit()
}

watch(() => props.content, () => {
    const mm = (mmRef.value as any)?.markmap
    if (mm) {
        mm.renderData(props.content)
    }
})

async function toggleFull() {
    const el = wrapRef.value
    if (!el) return

    if (!isFull.value) {
        originStyle = {
            position: el.style.position,
            width: el.style.width,
            height: el.style.height,
            zIndex: el.style.zIndex,
            inset: el.style.inset,
            border: el.style.border,
            borderRadius: el.style.borderRadius,
        }
        requestAnimationFrame(() => {
            setTimeout(() => {
                setFullStyle(el)
                setTimeout(centerMindmap, 60)
            }, 30)
        })
    } else {
        requestAnimationFrame(() => {
            setTimeout(() => {
                restoreStyle(el)
                setTimeout(centerMindmap, 60)
            }, 30)
        })
    }
    isFull.value = !isFull.value
}

// ESC 退出
function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isFull.value) {
        toggleFull()
    }
}

onMounted(() => {
    window.addEventListener('keydown', onKeyDown)
})
onUnmounted(() => {
    window.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.mm-wrap {
    position: relative;
    width: 100%;
    height: 600px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 8px;
    background: var(--vp-c-bg);
}

.mm-wrap :deep(markmap-view) {
    width: 100%;
    height: 100%;
    display: block;
}

.mm-btn {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 100;
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border: 1px solid var(--vp-c-divider);
    background: var(--vp-c-bg);
    border-radius: 6px;
    cursor: pointer;
    color: var(--vp-c-text-1);
}

.mm-btn:hover {
    background: var(--vp-c-bg-soft);
}
</style>

<style>
.markmap-popover {
    z-index: 10000 !important;
}
</style>
