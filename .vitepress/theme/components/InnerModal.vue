<!-- .vitepress/theme/components/Modal.vue -->
<script setup lang="ts">
import { watch, onUnmounted } from 'vue'
import { useModal } from '../composables/useModal'

const { state, close } = useModal()

const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close()
}

watch(
    () => state.visible,
    (visible) => {
        if (visible) {
            document.addEventListener('keydown', onKeydown)
        } else {
            document.removeEventListener('keydown', onKeydown)
        }
    }
)

onUnmounted(() => {
    document.removeEventListener('keydown', onKeydown)
})

const onIframeLoad = (e: Event) => {
    const win = (e.target as HTMLIFrameElement).contentWindow
    win?.addEventListener('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') close()
    })
}
</script>

<template>
    <Teleport to="body">
        <Transition name="vp-modal-fade">
            <div v-if="state.visible" class="vp-modal-mask" @click.self="close">
                <div class="vp-modal-container">
                    <button class="vp-modal-close" type="button" aria-label="关闭" @click="close">
                        &times;
                    </button>
                    <iframe class="vp-modal-iframe" :src="state.url" :title="state.title || '弹窗内容'"
                        @load="onIframeLoad" />
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.vp-modal-fade-enter-active,
.vp-modal-fade-leave-active {
    transition: opacity 0.2s ease;
}

.vp-modal-fade-enter-from,
.vp-modal-fade-leave-to {
    opacity: 0;
}

.vp-modal-mask {
    position: fixed;
    inset: 0;
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
}

.vp-modal-container {
    position: relative;
    width: 90%;
    max-width: 1200px;
    height: 85%;
    background-color: var(--vp-c-bg);
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
    overflow: hidden;
}

.vp-modal-close {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 10;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background-color: var(--vp-c-bg-soft);
    color: var(--vp-c-text-1);
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s;
}

.vp-modal-close:hover {
    background-color: var(--vp-c-bg-elv);
}

.vp-modal-iframe {
    width: 100%;
    height: 100%;
    border: none;
    display: block;
}
</style>