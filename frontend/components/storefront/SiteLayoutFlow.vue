<script setup lang="ts">
import { siteMediaAttributes, type SiteLayoutPage } from '~/shared/site-layout';
const props = defineProps<{ page: SiteLayoutPage; photos?: boolean }>();
const { blocks, storefrontMediaUrl } = useSiteLayout(props.page);
const { t } = useHomeLocale();
const localizedText = computed(() => Object.fromEntries(blocks.value.map(block => [block.id, Object.fromEntries(Object.entries(block.text).map(([key, value]) => [key, t(value)]))])));
</script>

<template>
  <div v-for="block in blocks" :key="block.id" class="site-layout-slot" :data-site-block="block.id">
    <slot :name="block.id" :block="block" :text="localizedText[block.id] || block.text" :images="block.images" :media-meta="block.mediaMeta" />
    <figure v-if="photos && block.images.photo" class="site-layout-photo sh-container">
      <img :src="storefrontMediaUrl(block.images.photo)" v-bind="siteMediaAttributes(block.mediaMeta, 'photo')" loading="lazy" />
    </figure>
  </div>
</template>
