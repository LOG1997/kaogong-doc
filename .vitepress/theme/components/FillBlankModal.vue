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
        /** 句子（不使用 slot 时的备选写法） */
        sentence?: string
        /** 额外干扰词，与句子内 [[!...]] 标记合并 */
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

        // 有序列表：重建 "1. " 编号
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
        // 无序列表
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
        // 列表项内部的 <p> 不加额外换行，避免 "1. \nxxx"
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

// ===== 解析句子：[[词]] 空位，[[!词]] 干扰词 =====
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
const answers = computed(() => parsed.value.answers)
const distractors = computed(() => parsed.value.distractors)

// ===== 按行组织 token，便于把空位归属到具体句子 =====
interface Token {
    type: 'text' | 'blank'
    content: string
    /** text token 为 -1，blank token 为其空位索引 */
    blankIndex: number
}
interface Line {
    tokens: Token[]
    blankIndices: number[]
}

const lines = computed<Line[]>(() => {
    const { parts, answers } = parsed.value
    const result: Line[] = []
    let current: Line = { tokens: [], blankIndices: [] }
    let blankIdx = 0

    function pushText(text: string) {
        const segs = text.split('\n')
        segs.forEach((seg, i) => {
            if (i > 0) {
                result.push(current)
                current = { tokens: [], blankIndices: [] }
            }
            if (seg) current.tokens.push({ type: 'text', content: seg, blankIndex: -1 })
        })
    }

    for (let i = 0; i < parts.length; i++) {
        pushText(parts[i])
        if (i < answers.length) {
            current.tokens.push({ type: 'blank', content: '', blankIndex: blankIdx })
            current.blankIndices.push(blankIdx)
            blankIdx++
        }
    }
    result.push(current)
    return result
})

/** 空位索引 -> 所在行索引 */
const blankToLine = computed(() => {
    const map: Record<number, number> = {}
    lines.value.forEach((line, lineIdx) => {
        line.blankIndices.forEach((b) => {
            map[b] = lineIdx
        })
    })
    return map
})

// ===== 状态 =====
const showModal = ref(false)
const filled = ref<string[]>([])
const filledWordIndices = ref<(number | null)[]>([])
const shuffledWords = ref<string[]>([])
const activeIndex = ref(0)
const wrongIndex = ref<number | null>(null)
const successIndex = ref<number | null>(null)
/** 曾经选错过的行索引集合 */
const wrongLines = ref<number[]>([])

const isComplete = computed(
    () => filled.value.length > 0 && filled.value.every((f) => f !== '')
)

// 全部填完后，才把曾选错的行标红
const showWrongLines = computed(
    () => isComplete.value && wrongLines.value.length > 0
)

const usedWordIndexSet = computed(() => {
    const set = new Set<number>()
    for (const idx of filledWordIndices.value) {
        if (idx !== null) set.add(idx)
    }
    return set
})

const isActive = (i: number) => i === activeIndex.value && filled.value[i] === ''
const isWrong = (i: number) => wrongIndex.value === i
const isSuccess = (i: number) => successIndex.value === i
const isWordUsed = (i: number) => usedWordIndexSet.value.has(i)

// ===== Fisher-Yates 洗牌 =====
function shuffle<T>(arr: T[]): T[] {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
            ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

// ===== 交互逻辑 =====
function openModal() {
    filled.value = answers.value.map(() => '')
    filledWordIndices.value = answers.value.map(() => null)
    activeIndex.value = 0
    wrongIndex.value = null
    successIndex.value = null
    wrongLines.value = []

    shuffledWords.value = shuffle([
        ...answers.value,
        ...distractors.value,
        ...props.jam,
    ])
    showModal.value = true
}

function selectWord(word: string, index: number) {
    if (activeIndex.value >= answers.value.length) return
    if (usedWordIndexSet.value.has(index)) return

    if (word === answers.value[activeIndex.value]) {
        const justFilled = activeIndex.value
        filled.value[justFilled] = word
        filledWordIndices.value[justFilled] = index
        wrongIndex.value = null

        successIndex.value = justFilled
        setTimeout(() => {
            if (successIndex.value === justFilled) successIndex.value = null
        }, 400)

        const next = filled.value.findIndex(
            (f, i) => i > justFilled && f === ''
        )
        activeIndex.value = next !== -1 ? next : filled.value.length

        if (isComplete.value) emit('complete')
    } else {
        // 记录当前空位所在行：该句子曾选错过
        const lineIdx = blankToLine.value[activeIndex.value]
        if (lineIdx !== undefined && !wrongLines.value.includes(lineIdx)) {
            wrongLines.value.push(lineIdx)
        }

        wrongIndex.value = activeIndex.value
        setTimeout(() => {
            if (wrongIndex.value === activeIndex.value) wrongIndex.value = null
        }, 600)
    }
}

// ===== 点击空位：激活 + 已填则清空重填 + 滚动到可见 =====
const sentenceEl = ref<HTMLElement | null>(null)

function clickBlank(i: number) {
    if (filled.value[i] !== '') {
        filled.value[i] = ''
        filledWordIndices.value[i] = null
    }
    wrongIndex.value = null
    activeIndex.value = i

    nextTick(() => {
        const el = sentenceEl.value?.querySelector(
            `[data-blank-index="${i}"]`
        ) as HTMLElement | null
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
}

function restart() {
    openModal()
}

// 句子变化时若弹窗开着，直接关闭，避免状态错位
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
    <!-- 触发按钮 -->
    <button class="fb-trigger" @click="openModal">{{ triggerText }}</button>

    <!-- 弹窗 -->
    <Teleport to="body">
        <Transition name="fb-modal">
            <div v-if="showModal" class="fb-mask" @click.self="showModal = false">
                <div class="fb-dialog" ref="dialogRef">
                    <!-- 头部 -->
                    <div class="fb-header">
                        <span>{{ title }}</span>
                        <button class="fb-close" @click="showModal = false">×</button>
                    </div>

                    <!-- 句子区域：可滚动，按行渲染 -->
                    <div class="fb-sentence-area">
                        <div class="fb-sentence" ref="sentenceEl">
                            <div v-for="(line, lineIdx) in lines" :key="lineIdx" class="fb-line" :class="{
                                'fb-line--wrong': showWrongLines && wrongLines.includes(lineIdx),
                            }">
                                <template v-for="(token, tIdx) in line.tokens" :key="tIdx">
                                    <span v-if="token.type === 'text'">{{ token.content }}</span>
                                    <span v-else class="fb-blank" :data-blank-index="token.blankIndex" :class="{
                                        'fb-blank--active': isActive(token.blankIndex),
                                        'fb-blank--wrong': isWrong(token.blankIndex),
                                        'fb-blank--success': isSuccess(token.blankIndex),
                                        'fb-blank--filled': filled[token.blankIndex] !== '',
                                    }" @click="clickBlank(token.blankIndex)">
                                        {{ filled[token.blankIndex] || '\u00A0\u00A0\u00A0\u00A0' }}
                                    </span>
                                </template>
                            </div>
                        </div>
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

                    <!-- 完成提示 -->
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
/* 触发按钮 */
.fb-trigger {
    padding: 8px 20px;
    border: 1px solid var(--vp-c-brand-1);
    border-radius: 6px;
    background: var(--vp-c-brand-1);
    color: #fff;
    cursor: pointer;
    font-size: 14px;
}

/* 遮罩与弹窗 */
.fb-mask {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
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

/* 头部 */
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

/* 句子区域：可滚动 */
.fb-sentence-area {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 24px 20px;
    overscroll-behavior: contain;
    scroll-padding-block: 24px;
}

.fb-sentence {
    font-size: 17px;
    line-height: 2;
    margin: 0;
}

/* 每个句子（按行） */
.fb-line {
    white-space: pre-wrap;
    border-radius: 4px;
    transition: background-color 0.3s;
}

/* 曾选错、且已全部填完的句子：红色底色 */
.fb-line--wrong {
    background-color: var(--vp-c-danger-soft, rgba(229, 62, 62, 0.14));
    padding: 0 4px;
    margin: 0 -4px;
}

/* 空位横线 */
.fb-blank {
    display: inline-block;
    min-width: 64px;
    padding: 0 6px;
    margin: 0 2px;
    border-bottom: 2px solid var(--vp-c-text-2);
    text-align: center;
    cursor: pointer;
    transition: border-color 0.2s, color 0.2s;
    vertical-align: baseline;
    border-radius: 2px;
    user-select: none;
}

/* 激活状态：闪烁 */
.fb-blank--active {
    animation: fb-blink 1s ease-in-out infinite;
    border-bottom-color: var(--vp-c-brand-1);
}

/* 填错：红色闪烁 */
.fb-blank--wrong {
    animation: fb-blink-red 0.6s ease-in-out;
    border-bottom-color: #e53e3e;
}

/* 填对：文字与下划线变为成功绿 */
.fb-blank--filled {
    color: #38a169;
    border-bottom-color: #38a169;
    cursor: pointer;
}

/* 填对瞬间的绿色背景闪现 */
.fb-blank--success {
    animation: fb-success 0.4s ease-out;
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

@keyframes fb-success {
    0% {
        background-color: rgba(56, 161, 105, 0.35);
    }

    100% {
        background-color: transparent;
    }
}

/* 词库：固定在底部，max-height 由 JS 动态设置为弹窗一半 */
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

/* 完成提示 */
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

/* 弹窗过渡 */
.fb-modal-enter-active,
.fb-modal-leave-active {
    transition: opacity 0.2s ease;
}

.fb-modal-enter-from,
.fb-modal-leave-to {
    opacity: 0;
}
</style>