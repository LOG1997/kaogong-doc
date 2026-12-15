<template>
    <section class="feature-group">
        <h2 v-if="groupTitle" class="feature-group-title">{{ groupTitle }}</h2>
        <article class="feature-grid">
            <a v-for="item in features" :key="item.link" class="feature-card" :href="item.link">
                <div v-if="item.icon" class="feature-icon">{{ item.icon }}</div>
                <h3>{{ item.title }}</h3>
                <p v-if="item.details">{{ item.details }}</p>
            </a>
        </article>
    </section>
</template>

<script setup lang="ts">
interface FeatureItem {
    title: string
    details?: string
    link: string
    icon?: string
}

const props = defineProps<{
    groupTitle?: string
    features: FeatureItem[]
}>()
</script>

<style scoped>
.feature-group {
    margin: 3rem 0;
    font-family: 'Bricolage Grotesque';
}

.feature-group-title {
    margin-bottom: 1rem;
    color: var(--vp-c-text-1);
    font-size: 1.25rem;
}

.feature-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 1.5rem;
}

.feature-card {
    display: block;
    padding: 1.5rem;
    border: 1px solid var(--vp-c-divider);
    border-radius: 12px;
    background: var(--vp-c-bg-soft);
    text-decoration: none;
    transition: border-color 0.2s, transform 0.2s;
}

.feature-card:hover {
    border-color: var(--vp-c-brand-1);
    transform: translateY(-2px);
}

.feature-icon {
    font-size: 2rem;
    margin-bottom: 0.8rem;
}

.feature-card h3 {
    margin: 0 0 0.5rem;
    color: var(--vp-c-text-1);
    font-weight: 600;
    line-height: 1.5;
    font-size: 1rem;
}

.feature-card p {
    margin: 0;
    color: var(--vp-c-text-2);
    line-height: 1.7;
    flex-grow: 1;
    padding-top: 0.5rem;
    font-size: 0.875rem;
    font-weight: 500;
}
</style>
