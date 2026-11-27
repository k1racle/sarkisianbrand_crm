<script setup lang="ts">
const props = withDefaults(defineProps<{ title: string; body?: string; slogan?: string; level?: 1 | 2; compact?: boolean; headingGlow?: boolean }>(), { level: 1 });
const { t } = useHomeLocale();
const titleLength = computed(() => Math.max(1, Array.from(props.title).length));
</script>

<template>
  <header class="sd-wordmark sh-container" :class="{ 'sd-wordmark--compact': compact }">
    <component :is="level === 1 ? 'h1' : 'h2'" :class="{ 'sd-heading-glow': headingGlow }" :style="{ '--sd-wordmark-scale': Math.min(1, 9 / titleLength) }">{{ t(title) }}</component>
    <div v-if="body || slogan" class="sd-wordmark-copy"><p>{{ t(body || '') }}</p><span>{{ t(slogan || '') }}</span></div>
  </header>
</template>
