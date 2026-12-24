// .vitepress/theme/composables/useModal.ts
import { reactive, readonly } from 'vue'

export interface ModalState {
    visible: boolean
    url: string
    title: string
}

const state = reactive<ModalState>({
    visible: false,
    url: '',
    title: '',
})

export function useModal() {
    /** 打开模态框 */
    const open = (url: string, title = '') => {
        state.url = url
        state.title = title
        state.visible = true
    }

    /** 关闭模态框 */
    const close = () => {
        state.visible = false
        // 延后清空 url，避免关闭动画期间 iframe 闪烁成空白
        setTimeout(() => {
            state.url = ''
            state.title = ''
        }, 200)
    }

    return {
        state: readonly(state), // 对外只读，防止误改
        open,
        close,
    }
}