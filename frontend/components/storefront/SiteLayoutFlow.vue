<script setup lang="ts">
import type { SiteLayoutPage } from '~/shared/site-layout';
const props = defineProps<{ page: SiteLayoutPage; photos?: boolean }>();
const { blocks, storefrontMediaUrl } = useSiteLayout(props.page);
</script>

<template>
  <div v-for="block in blocks" :key="block.id" class="site-layout-slot" :data-site-block="block.id">
    <slot :name="block.id" :block="block" :text="block.text" :images="block.images" />
    <figure v-if="photos && block.images.photo" class="site-layout-photo sh-container">
      <img :src="storefrontMediaUrl(block.images.photo)" alt="" loading="lazy" />
    </figure>
  </div>
</template>
