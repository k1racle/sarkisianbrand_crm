<script setup lang="ts">
import { safeSiteContentUrl } from '~/shared/site-content';
const props = defineProps<{ page: any }>();
const { storefrontMediaUrl } = useStorefrontContent();
const route = useRoute();
const formats = [
  { id: 'authors', body: 'authorbody', to: '/account?tab=bloggers', legacy: 'bloggers' },
  { id: 'club', body: 'clubbody', to: '/club/referrals', legacy: 'referral' },
  { id: 'market', body: 'marketbody', to: '/catalog', legacy: 'marketplaces' },
  { id: 'business', body: 'businessbody', to: '/business', legacy: 'business' },
];
const format = ref(formats[0]);
const formatOpen = ref(false);
function selectFormat(item: typeof formats[number]) {
  format.value = item;
  formatOpen.value = true;
}
watch(() => route.hash, hash => {
  const id = hash === '#bloggers' ? 'authors' : hash.slice(1);
  const match = formats.find(item => item.id === id);
  if (match) selectFormat(match);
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
      <template #creators="{ text, images }">
        <section class="sd-editorial-section" aria-labelledby="creator-features-title">
          <header class="sd-editorial-heading"><h2 id="creator-features-title" class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header>
          <div class="sd-editorial-cards sd-editorial-cards--four">
            <article v-for="key in ['first','second','third','fourth']" :key="key"><h3>{{ text[key + 'Title'] }}</h3><p>{{ text[key + 'Body'] }}</p></article>
          </div>
          <img v-if="images.poster" class="sd-editorial-wide-image" :src="storefrontMediaUrl(images.poster)" alt="" loading="lazy" />
          <NuxtLink class="sh-pill" to="/account?tab=bloggers">{{ text.action }}</NuxtLink>
        </section>
      </template>
      <template #earning="{ text, images }">
        <section class="sd-editorial-section">
          <header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header>
          <div class="sd-editorial-cards sd-editorial-cards--two">
            <article v-for="key in ['first','second']" :key="key"><img v-if="images[key]" :src="storefrontMediaUrl(images[key])" alt="" loading="lazy" /><h3>{{ text[key + 'Title'] }}</h3><p>{{ text[key + 'Body'] }}</p></article>
          </div>
        </section>
      </template>
      <template #formats="{ text, images }">
        <section id="bloggers" class="sd-partner-formats" :aria-label="text.title">
          <div class="sd-format-tabs">
            <button v-for="(item, index) in formats" :key="item.id" type="button" :aria-pressed="formatOpen && format.id === item.id" @click="selectFormat(item)">
              <small aria-hidden="true">0{{ index + 1 }}</small>
              <strong>{{ text[item.id] }}</strong>
              <span class="sd-format-tab-body">{{ text[item.body] }}</span>
              <span class="sd-format-tab-action">{{ text.action }} →</span>
            </button>
          </div>
          <div v-if="formatOpen" class="sd-format-detail">
            <div><h2 class="sd-display sd-heading-glow">{{ text[format.id] }}</h2><p>{{ text[format.body] }}</p><p v-if="text.body">{{ text.body }}</p><NuxtLink :to="actionUrl" class="sh-pill">{{ text.action }}</NuxtLink></div>
            <img v-if="images[format.id]" :key="format.id" :src="storefrontMediaUrl(images[format.id])" alt="" loading="lazy" />
          </div>
        </section>
      </template>
      <template #steps="{ text }">
        <section class="sd-editorial-section"><header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header><ol class="sd-editorial-steps"><li v-for="(key,index) in ['first','second','third']" :key="key"><span>0{{ index + 1 }}</span><p>{{ text[key] }}</p></li></ol></section>
      </template>
      <template #faq="{ text }">
        <section class="sd-editorial-section"><header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header><div class="sd-editorial-faq"><details v-for="key in ['first','second','third']" :key="key" name="partner-faq"><summary>{{ text[key] }}</summary><p>{{ text[key + 'answer'] }}</p></details></div></section>
      </template>
      <template #action="{ text, images }">
        <section class="sd-partner-end"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink to="/contacts" class="sh-pill">{{ text.action }}</NuxtLink><img v-if="images.photo" class="sd-editorial-wide-image" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" /></section>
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
    --partners-unit: calc(100vw / 1512);
  }

  .sd-partners:has(> [data-site-block="hero"]:first-child) {
    padding-top: max(0px, calc(184 * var(--partners-unit) - var(--sd-head-size)));
  }

  .sd-partners-hero > h1.sd-display {
    font-size: calc(76 * var(--partners-unit)) !important;
    line-height: 1.04 !important;
    letter-spacing: 0;
  }
  .sd-partners-hero > p {
    max-width: calc(640 * var(--partners-unit));
    margin-top: calc(34 * var(--partners-unit));
    font-size: calc(15 * var(--partners-unit));
    line-height: 1.5;
  }
  .sd-partners > .site-layout-slot + .site-layout-slot > .sd-partner-formats {
    margin-top: calc(34 * var(--partners-unit));
    padding-top: calc(25 * var(--partners-unit));
  }
  .sd-format-tabs { gap: calc(20 * var(--partners-unit)); }
  .sd-format-tabs button {
    min-height: calc(323 * var(--partners-unit));
    gap: calc(12 * var(--partners-unit));
    padding: calc(28 * var(--partners-unit));
    border: 1px solid var(--sh-line);
    background: #2e2e306b;
  }
  .sd-format-tabs button strong { font-size: calc(24 * var(--partners-unit)); line-height: 1.1; }
  .sd-format-tab-body { font-size: calc(14 * var(--partners-unit)); line-height: 1.45; }
  .sd-format-tab-action { align-self: end; font-size: calc(13 * var(--partners-unit)); }
}
</style>
