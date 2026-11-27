<script setup lang="ts">
import { ArrowRight, Building2, Gift, PenLine } from '@lucide/vue';

const { siteContent } = useStorefrontContent();
const { openAuth } = useStorefrontPanels();
const props = defineProps<{ page?: any }>();
const pageBlocks = computed(() => Object.fromEntries((props.page?.blocks || []).map((block: any) => [block.id, block])));
const paragraphs = (body: string) => String(body || '').split(/\n+/).map(line => line.trim()).filter(Boolean);
const contentBlock = (id: string) => pageBlocks.value[id];
const fromPage = (id: string, fallback: any) => {
  const block = contentBlock(id);
  if (!block) return fallback;
  const lines = paragraphs(block.body);
  return { ...fallback, title: block.title || fallback.title, body: lines[0] || fallback.body, benefits: lines.slice(1, 4), url: block.buttonUrl || fallback.url, label: block.buttonLabel || fallback.label };
};

const directions = computed(() => {
  const home = siteContent.value.home;
  return [
    fromPage('buyers', {
      key: 'buyers',
      eyebrow: 'ДЛЯ МАСТЕРОВ И ПОКУПАТЕЛЕЙ',
      title: home.club.title,
      accent: home.club.accent,
      body: 'Покупайте материалы для работы, получайте бонусы и храните всю историю участия в одном личном кабинете.',
      benefits: home.club.benefits.map(item => item.text).slice(0, 3),
      url: '/club/referrals',
      label: 'Как работает клуб',
      icon: Gift,
      tone: 'light',
    }),
    fromPage('business', {
      key: 'business',
      eyebrow: 'ДЛЯ САЛОНОВ И БИЗНЕСА',
      title: home.business.title,
      accent: home.business.accent,
      body: home.business.body,
      benefits: home.business.visualLines.slice(0, 3),
      url: '/business',
      label: 'Решения для бизнеса',
      icon: Building2,
      tone: 'dark',
    }),
    fromPage('bloggers', {
      key: 'bloggers',
      eyebrow: 'ДЛЯ БЛОГЕРОВ И АВТОРОВ',
      title: home.bloggers.title,
      accent: home.bloggers.accent,
      body: home.bloggers.body,
      benefits: home.bloggers.visualLines.slice(0, 3),
      url: '/partnerships',
      label: 'Условия для авторов',
      icon: PenLine,
      tone: 'rose',
    }),
  ];
});
const footerBlock = computed(() => contentBlock('footer'));
const { storefrontMediaUrl } = useStorefrontContent();
</script>

<template>
<article class="sb-club-hub sh-container">
  <SiteLayoutFlow page="club" photos>
  <template #hero="{ text }">
  <header class="sb-club-hub__hero">
    <div>
      <h1 class="sd-display sd-heading-glow">{{ text.title }}</h1>
      <p class="sb-club-hub__lead">{{ text.body }}</p>
      <div class="sb-club-hub__actions">
        <button class="sh-pill" type="button" @click="openAuth('register')">{{ text.action }}</button>
        <NuxtLink class="sh-pill" to="/account">{{ text.secondary }}</NuxtLink>
      </div>
    </div>
  </header>
  </template>
  <template #directions="{ text, images }">
  <section class="sb-club-hub__directions" aria-labelledby="club-directions-title">
    <div class="sb-club-hub__section-head"><h2 id="club-directions-title" class="sd-heading-glow">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p></div>
    <div class="sb-club-hub__grid">
      <div v-for="direction in directions" :key="direction.key" class="sb-club-direction" :class="`is-${direction.tone}`">
        <img v-if="images[direction.key]" class="sd-club-direction-photo" :src="storefrontMediaUrl(images[direction.key])" alt="" loading="lazy" />
        <div class="sb-club-direction__top"><component :is="direction.icon" :size="21" /><span>{{ direction.eyebrow }}</span></div>
        <h3>{{ direction.title }} <em>{{ direction.accent }}</em></h3>
        <p>{{ direction.body }}</p>
        <ul><li v-for="benefit in direction.benefits" :key="benefit">{{ benefit }}</li></ul>
        <NuxtLink :to="direction.url">{{ direction.label }} <ArrowRight :size="17" /></NuxtLink>
      </div>
    </div>
  </section>
  </template>
  <template #contact="{ text }">
    <footer class="sb-club-hub__footer"><div><h2 class="sd-heading-glow">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p></div><NuxtLink class="sh-pill" :to="footerBlock?.buttonUrl || '/contacts'">{{ text.action }}</NuxtLink></footer>
  </template>
  </SiteLayoutFlow>
</article>
</template>
