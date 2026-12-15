// .vitepress/theme/index.ts
import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme'
import BuildTime from './components/BuildTime.vue'
import FlashCard from './components/FlashCard.vue'
import FlashCompare from './components/FlashCompare.vue'
import RegisterSW from './components/RegisterSW.vue'
import WhisCards from './components/WhisCards.vue'
import ArticleGrid from './components/ArticleGrid.vue'
import MarkmapFull from './components/MarkmapFull.vue'
import FeatureGroup from './components/FeatureGroup.vue'

import './styles/root.css'
import './styles/custom.css'


import '@markmap/element' // 注册 <markmap-view> 自定义元素

import { h } from 'vue'

export default {
    extends: DefaultTheme,
    Layout() {
        return h(DefaultTheme.Layout, null, {
            'layout-bottom': () => h(RegisterSW)
        })
    },
    enhanceApp({ app }: { app: any }) {
        // 全局注册自定义组件
        app.component('BuildTime', BuildTime),
            app.component('FlashCard', FlashCard),
            app.component('FlashCompare', FlashCompare),
            app.component('WhisCards', WhisCards),
            app.component('ArticleGrid', ArticleGrid),
            app.component('MarkmapFull', MarkmapFull),
            app.component('FeatureGroup', FeatureGroup)
    },
} satisfies Theme;