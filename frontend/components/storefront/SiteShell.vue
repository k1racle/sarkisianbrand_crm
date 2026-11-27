<script setup lang="ts">
import { Bell } from '@lucide/vue';
defineProps<{ editorial?: boolean; homeReference?: boolean; about?: boolean; account?: boolean; catalog?: boolean; product?: boolean; bareHeader?: boolean; hideDock?: boolean }>();
const { loadStorefrontContent } = useStorefrontContent();
useSiteLayoutPreview();
await loadStorefrontContent();
const { blocks, storefrontMediaUrl } = useSiteLayout('appearance');
const texture = computed(() => storefrontMediaUrl(blocks.value.find(block => block.id === 'background')?.images.texture));
const mascot = computed(() => blocks.value.find(block => block.id === 'mascot'));
</script>

<template>
  <div class="sb-storefront" :class="{ 'sb-home sd-site': editorial, 'sd-home-reference': homeReference, 'sb-about': about, 'sb-account-editorial': account, 'sb-catalog-editorial': catalog, 'sb-product-editorial': product }" :style="editorial ? { '--sd-wall': texture ? 'url(' + JSON.stringify(texture) + ')' : 'none' } : undefined">
    <SiteHomeEffects v-if="editorial" />
    <SiteHeader :editorial="editorial" :bare="bareHeader" />
    <main><slot /></main>
    <SiteHomeFooter v-if="editorial" :reference="homeReference" />
    <SiteFooter v-else />
    <SiteFloatingActions v-if="!hideDock" :reference="homeReference" />
    <NuxtLink v-if="editorial && mascot?.images.character" to="/contacts" class="sd-mascot" data-site-block="mascot" :aria-label="mascot.text.title" :title="mascot.text.title">
      <img :src="storefrontMediaUrl(mascot.images.character)" alt="" width="108" height="140" />
      <span><Bell :size="13" aria-hidden="true" /></span>
    </NuxtLink>
  </div>
</template>
