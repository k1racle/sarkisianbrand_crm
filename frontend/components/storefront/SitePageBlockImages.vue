<script setup lang="ts">
import { safeSiteContentUrl } from '~/shared/site-content';
const props = defineProps<{ images?: string[] | null }>();
const { storefrontMediaUrl } = useStorefrontContent();
const media = computed(() => [...new Set((props.images || []).filter(url => safeSiteContentUrl(url, true)))]);
</script>

<template>
  <div v-if="media.length" class="sd-page-images">
    <img v-for="url in media" :key="url" :src="storefrontMediaUrl(url)" alt="" loading="lazy" />
  </div>
</template>
