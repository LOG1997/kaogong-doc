<!-- .vitepress/theme/components/FillBlankModal.vue -->
<script setup lang="ts">
import {
    ref,
    computed,
    useSlots,
    watch,
    onBeforeUnmount,
    nextTick,
    type VNode,
} from 'vue'

const props = withDefaults(
    defineProps<{
        sentence?: string
        jam?: string[]
        triggerText?: string
        title?: string
    }>(),
    {
        jam: () => [],
        triggerText: '开始选词填空',
        title: '选词填空',
    }
)

const emit = defineEmits<{ (e: 'complete'): void }>()
const slots = useSlots()

// ===== 从 slot 的 VNode 树提取纯文本 =====
function extractText(nodes: VNode[] | undefined, inList = false): string {
    if (!nodes) return ''
    const parts: string[] = []
    for (const node of nodes) {
        if (typeof node === 'string') {
            parts.push(node)
            continue
        }
        const tag = typeof node.type === 'string' ? node.type : ''

        if (tag === 'ol' && Array.isArray(node.children)) {
            parts.push('\n')
            const lis = node.children.filter(
                (c): c is VNode => typeof c !== 'string' && typeof c.type === 'string'
            )
            lis.forEach((li, idx) => {
                parts.push(`${idx + 1}. `)
                if (typeof li.children === 'string') parts.push(li.children)
                else if (Array.isArray(li.children)) parts.push(extractText(li.children, true))
                parts.push('\n')
            })
            continue
        }
        if (tag === 'ul' && Array.isArray(node.children)) {
            parts.push('\n')
            const lis = node.children.filter(
                (c): c is VNode => typeof c !== 'string' && typeof c.type === 'string'
            )
            lis.forEach((li) => {
                parts.push('- ')
                if (typeof li.children === 'string') parts.push(li.children)
                else if (Array.isArray(li.children)) parts.push(extractText(li.children, true))
                parts.push('\n')
            })
            continue
        }

        const isBlock = ['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br'].includes(tag)
        const addBreak = isBlock && !(inList && tag === 'p')
        if (addBreak) parts.push('\n')
        if (typeof node.children === 'string') {
            parts.push(node.children)
        } else if (Array.isArray(node.children)) {
            parts.push(extractText(node.children, inList))
        }
        if (addBreak) parts.push('\n')
    }
    return parts.join('')
}

const rawSentence = computed(() => {
    const slotText = extractText(slots.default?.())
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    if (slotText) return slotText
    return props.sentence?.replace(/\n+/g, '\n').trim() ?? ''
})

// ===== 解析句子 =====
function parseSentence(text: string) {
    const regex = /\[\[(!?)(.+?)\]\]/g
    const parts: string[] = []
    const answers: string[] = []
    const distractors: string[] = []
    let last = 0
    let pending = ''
    let m: RegExpExecArray | null
    while ((m = regex.exec(text))) {
        pending += text.slice(last, m.index)
        if (m[1] === '!') {
            distractors.push(m[2].trim())
        } else {
            parts.push(pending)
            pending = ''
            answers.push(m[2].trim())
        }
        last = m.index + m[0].length
    }
    parts.push(pending + text.slice(last))
    return { parts, answers, distractors }
}

const parsed = computed(() => parseSentence(rawSentence.value))
const parts = computed(() => parsed.value.parts)
const answers = computed(() => parsed.value.answers)
const distractors = computed(() => parsed.value.distractors)

// ===== 状态 =====
const showModal = ref(false)
const filled = ref<string[]>([])
const shuffledWords = ref<string[]>([])
const usedWordIndices = ref<number[]>([])
const activeIndex = ref(0)
const wrongIndex = ref<number | null>(null)

const isComplete = computed(
    () => filled.value.length > 0 && filled.value.every((f) => f !== '')
)

const isActive = (i: number) => i === activeIndex.value && filled.value[i] === ''
const isWrong = (i: number) => wrongIndex.value === i
const isWordUsed = (i: number) => usedWordIndices.value.includes(i)

function shuffle<T>(arr: T[]): T[] {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
            ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function openModal() {
    filled.value = answers.value.map(() => '')
    usedWordIndices.value = []
    activeIndex.value = 0
    wrongIndex.value = null
    shuffledWords.value = shuffle([
        ...answers.value,
        ...distractors.value,
        ...props.jam,
    ])
    showModal.value = true
}

function selectWord(word: string, index: number) {
    if (activeIndex.value >= answers.value.length) return
    if (usedWordIndices.value.includes(index)) return
    if (word === answers.value[activeIndex.value]) {
        filled.value[activeIndex.value] = word
        usedWordIndices.value.push(index)
        wrongIndex.value = null
        const next = filled.value.findIndex(
            (f, i) => i > activeIndex.value && f === ''
        )
        activeIndex.value = next !== -1 ? next : filled.value.length
        if (isComplete.value) emit('complete')
    } else {
        wrongIndex.value = activeIndex.value
        setTimeout(() => {
            if (wrongIndex.value === activeIndex.value) wrongIndex.value = null
        }, 600)
    }
}

function restart() {
    openModal()
}

watch(rawSentence, () => {
    if (showModal.value) showModal.value = false
})

// ===== 滚动锁定 + 词库高度自适应 =====
const dialogRef = ref<HTMLElement | null>(null)
const wordbankRef = ref<HTMLElement | null>(null)

let savedOverflow = ''
let savedPaddingRight = ''
let ro: ResizeObserver | null = null

function lockBody(lock: boolean) {
    if (lock) {
        savedOverflow = document.body.style.overflow
        savedPaddingRight = document.body.style.paddingRight
        const scrollbarWidth =
            window.innerWidth - document.documentElement.clientWidth
        document.body.style.overflow = 'hidden'
        if (scrollbarWidth > 0) {
            document.body.style.paddingRight = `${scrollbarWidth}px`
        }
    } else {
        document.body.style.overflow = savedOverflow
        document.body.style.paddingRight = savedPaddingRight
    }
}

function updateWordbankMaxHeight() {
    if (!dialogRef.value || !wordbankRef.value) return
    const half = Math.floor(dialogRef.value.clientHeight / 2)
    wordbankRef.value.style.maxHeight = `${half}px`
}

function startObserve() {
    if (!dialogRef.value) return
    updateWordbankMaxHeight()
    ro = new ResizeObserver(() => updateWordbankMaxHeight())
    ro.observe(dialogRef.value)
}

function stopObserve() {
    ro?.disconnect()
    ro = null
}

watch(showModal, async (val) => {
    lockBody(val)
    if (val) {
        await nextTick()
        startObserve()
    } else {
        stopObserve()
        if (wordbankRef.value) wordbankRef.value.style.maxHeight = ''
    }
})

onBeforeUnmount(() => {
    lockBody(false)
    stopObserve()
})
</script>

<template>
    <button class="fb-trigger" @click="openModal">{{ triggerText }}</button>

    <Teleport to="body">
        <Transition name="fb-modal">
            <div v-if="showModal" class="fb-mask" @click.self="showModal = false">
                <div class="fb-dialog" ref="dialogRef">
                    <div class="fb-header">
                        <span>{{ title }}</span>
                        <button class="fb-close" @click="showModal = false">×</button>
                    </div>

                    <!-- 句子区域：可滚动 -->
                    <div class="fb-sentence-area">
                        <p class="fb-sentence">
                            <template v-for="(part, i) in parts" :key="i">
                                <span>{{ part }}</span>
                                <span v-if="i < answers.length" class="fb-blank" :class="{
                                    'fb-blank--active': isActive(i),
                                    'fb-blank--wrong': isWrong(i),
                                    'fb-blank--filled': filled[i] !== '',
                                }" @click="filled[i] === '' && (activeIndex = i)">
                                    {{ filled[i] || '\u00A0\u00A0\u00A0\u00A0' }}
                                </span>
                            </template>
                        </p>
                    </div>

                    <!-- 词库：固定底部，高度由 JS 限制为弹窗一半，超出滚动 -->
                    <div class="fb-wordbank" ref="wordbankRef">
                        <div class="fb-wordbank-title">待选词</div>
                        <div class="fb-words">
                            <button v-for="(word, i) in shuffledWords" :key="i" class="fb-word"
                                :class="{ 'fb-word--used': isWordUsed(i) }" :disabled="isWordUsed(i)"
                                @click="selectWord(word, i)">
                                {{ word }}
                            </button>
                        </div>
                    </div>

                    <div v-if="isComplete" class="fb-complete">
                        🎉 全部填对了！
                        <button class="fb-retry" @click="restart">再练一次</button>
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.fb-trigger {
    padding: 8px 20px;
    border: 1px solid var(--vp-c-brand-1);
    border-radius: 6px;
    background: var(--vp-c-brand-1);
    color: #fff;
    cursor: pointer;
    font-size: 14px;
}

.fb-mask {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    /* 遮罩自身也阻止滚动链 */
    overscroll-behavior: contain;
}

.fb-dialog {
    width: min(640px, 92vw);
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    background: var(--vp-c-bg);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    box-sizing: border-box;
    overscroll-behavior: contain;
}

.fb-header {
    flex-shrink: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 20px;
    border-bottom: 1px solid var(--vp-c-divider);
    font-weight: 600;
}

.fb-close {
    border: none;
    background: transparent;
    font-size: 22px;
    cursor: pointer;
    color: var(--vp-c-text-2);
    line-height: 1;
}

.fb-sentence-area {
    flex: 1 1 auto;
    min-height: 0;
    /* 关键：允许 flex 子项收缩并滚动 */
    overflow-y: auto;
    padding: 24px 20px;
    overscroll-behavior: contain;
}

.fb-sentence {
    font-size: 17px;
    line-height: 2;
    margin: 0;
    white-space: pre-wrap;
}

.fb-blank {
    display: inline-block;
    min-width: 64px;
    padding: 0 6px;
    margin: 0 2px;
    border-bottom: 2px solid var(--vp-c-text-2);
    text-align: center;
    cursor: pointer;
    transition: border-color 0.2s;
    vertical-align: baseline;
}

.fb-blank--active {
    animation: fb-blink 1s ease-in-out infinite;
    border-bottom-color: var(--vp-c-brand-1);
}

.fb-blank--wrong {
    animation: fb-blink-red 0.6s ease-in-out;
    border-bottom-color: #e53e3e;
}

.fb-blank--filled {
    border-bottom-color: var(--vp-c-text-1);
    cursor: default;
}

@keyframes fb-blink {

    0%,
    100% {
        border-bottom-color: var(--vp-c-brand-1);
    }

    50% {
        border-bottom-color: transparent;
    }
}

@keyframes fb-blink-red {

    0%,
    100% {
        border-bottom-color: #e53e3e;
    }

    25%,
    75% {
        border-bottom-color: transparent;
    }

    50% {
        border-bottom-color: #e53e3e;
    }
}

/* 词库：flex 列布局，max-height 由 JS 动态设置为弹窗一半 */
.fb-wordbank {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--vp-c-divider);
    padding: 14px 20px 18px;
    background: var(--vp-c-bg-soft);
    box-sizing: border-box;
    overflow: hidden;
}

.fb-wordbank-title {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--vp-c-text-2);
    margin-bottom: 10px;
}

/* 词条容器：自身滚动 */
.fb-words {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
}

.fb-word {
    padding: 6px 14px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
    background: var(--vp-c-bg);
    cursor: pointer;
    font-size: 14px;
    transition: all 0.15s;
}

.fb-word:hover:not(:disabled) {
    border-color: var(--vp-c-brand-1);
    color: var(--vp-c-brand-1);
}

.fb-word--used {
    opacity: 0.35;
    cursor: not-allowed;
}

.fb-complete {
    flex-shrink: 0;
    padding: 10px 20px;
    text-align: center;
    color: #38a169;
    font-weight: 600;
    border-top: 1px solid var(--vp-c-divider);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
}

.fb-retry {
    padding: 4px 12px;
    border: 1px solid var(--vp-c-brand-1);
    border-radius: 6px;
    background: transparent;
    color: var(--vp-c-brand-1);
    cursor: pointer;
    font-size: 13px;
}

.fb-modal-enter-active,
.fb-modal-leave-active {
    transition: opacity 0.2s ease;
}

.fb-modal-enter-from,
.fb-modal-leave-to {
    opacity: 0;
}
</style>