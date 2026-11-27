<script setup lang="ts">
import { safeSiteContentUrl } from '~/shared/site-content';
const props = defineProps<{ page: any }>();
const { storefrontMediaUrl } = useStorefrontContent();
const route = useRoute();
const formats = [
  { id: 'authors', body: 'authorbody', to: '/account?tab=bloggers', legacy: 'bloggers' },
  { id: 'club', body: 'clubbody', to: '/club/referrals', legacy: 'referral' },
  { id: 'business', body: 'businessbody', to: '/business', legacy: 'business' },
  { id: 'market', body: 'marketbody', to: '/catalog', legacy: 'marketplaces' },
];
const format = ref(formats[0]);
watch(() => route.hash, hash => {
  const id = hash === '#bloggers' ? 'authors' : hash.slice(1);
  const match = formats.find(item => item.id === id);
  if (match) format.value = match;
}, { immediate: true });
const source = computed(() => (props.page.blocks || []).find((item: any) => item.id === format.value.legacy));
const actionUrl = computed(() => safeSiteContentUrl(source.value?.buttonUrl) ? source.value.buttonUrl : format.value.to);
</script>

<template>
  <article class="sd-partners sh-container">
    <SiteLayoutFlow page="partners" photos>
      <template #hero="{ text }">
        <header class="sd-partners-hero"><h1 class="sd-display sd-heading-glow">{{ text.title }}</h1><p>{{ text.body }}</p></header>
      </template>
      <template #formats="{ text, images }">
        <section id="bloggers" class="sd-partner-formats" :aria-label="text.title">
          <div class="sd-format-tabs">
            <button v-for="(item, index) in formats" :key="item.id" type="button" :aria-pressed="format.id === item.id" @click="format = item">
              <small aria-hidden="true">0{{ index + 1 }}</small>{{ text[item.id] }}
            </button>
          </div>
          <div class="sd-format-detail">
            <div><h2 class="sd-display sd-heading-glow">{{ text[format.id] }}</h2><p>{{ text[format.body] }}</p><p v-if="text.body">{{ text.body }}</p><NuxtLink :to="actionUrl" class="sh-pill">{{ text.action }}</NuxtLink></div>
            <img v-if="images[format.id]" :key="format.id" :src="storefrontMediaUrl(images[format.id])" alt="" loading="lazy" />
          </div>
        </section>
      </template>
      <template #abroad="{ text }">
        <section class="sd-partner-end"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink to="/contacts" class="sh-pill">{{ text.action }}</NuxtLink></section>
      </template>
    </SiteLayoutFlow>
  </article>
</template>

<style scoped>
@media (min-width: 1101px) {
  .sd-partners {
    --partners-unit: calc(min(100vw, 1512px) / 1512);
  }

  .sd-partners:has(> [data-site-block="hero"]:first-child) {
    padding-top: max(0px, calc(184 * var(--partners-unit) - var(--sd-head-size)));
  }

  .sd-partners-hero > h1.sd-display {
    font-size: calc(76 * var(--partners-unit)) !important;
    line-height: 1.04 !important;
    letter-spacing: 0;
  }
}
</style>
