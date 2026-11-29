<template>
    <div class="shenlun-grid">
        <!-- 调试行，上线可以删掉 -->
        <!-- <div v-if="debug" class="debug-info">data长度：{{ data.length }}</div> -->
        <div v-for="(row, ri) in safeRows" :key="ri" class="shenlun-row">
            <div v-for="(char, ci) in row" :key="ci" class="shenlun-cell" :class="{ error: isErrorCell(ri, ci) }">
                {{ char }}
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
    data: {
        type: Array,
        default: () => []
    },
    errorCells: {
        type: Array,
        default: () => []
    },
    debug: {
        type: Boolean,
        default: true
    }
})

const COLS = 25

// 安全处理：每行固定25格，不足补空，超长截断
const safeRows = computed(() => {
    return props.data.map(rawRow => {
        const newRow = [...rawRow]
        while (newRow.length < COLS) {
            newRow.push('')
        }
        return newRow.slice(0, COLS)
    })
})

const isErrorCell = (r, c) => {
    if (!Array.isArray(props.errorCells)) return false
    return props.errorCells.some(([ri, ci]) => ri === r && ci === c)
}
</script>

<style scoped>
.debug-info {
    font-size: 12px;
    color: #666;
    margin-bottom: 4px;
}

.shenlun-grid {
    display: inline-block;
    border: 1px solid #555;
    margin: 8px 0;
}

.shenlun-row {
    display: flex;
}

.shenlun-cell {
    width: 30px;
    height: 30px;
    border: 1px solid #aaa;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    font-size: 17px;
}

.shenlun-cell.error {
    background-color: #ffecec;
    border-color: #e53935;
    color: #c62828;
}
</style>
