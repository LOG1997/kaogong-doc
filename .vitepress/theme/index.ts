// .vitepress/theme/index.ts
import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme'
import BuildTime from './components/BuildTime.vue'
import FlashCard from './components/FlashCard.vue'
import FlashCompare from './components/FlashCompare.vue'
import RegisterSW from './components/RegisterSW.vue'
import WhisCards from './components/WhisCards.vue'
import ArticleGrid from './components/ArticleGrid.vue'

import './styles/root.css'
import './styles/custom.css'

import { initComponent } from 'vitepress-plugin-legend/component';
// 导入 CSS
import 'vitepress-plugin-legend/dist/index.css';

import { h } from 'vue'

export default {
    extends: DefaultTheme,
    Layout() {
        return h(DefaultTheme.Layout, null, {
            'layout-bottom': () => h(RegisterSW)
        })
    },
    enhanceApp({ app }: { app: any }) {
        initComponent(app);
        // 全局注册自定义组件
        app.component('BuildTime', BuildTime),
            app.component('FlashCard', FlashCard),
            app.component('FlashCompare', FlashCompare),
            app.component('WhisCards', WhisCards),
            app.component('ArticleGrid', ArticleGrid)
    },
} satisfies Theme;