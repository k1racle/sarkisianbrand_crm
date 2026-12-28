<script setup lang="ts">
import { safeSiteContentUrl } from '~/shared/site-content';
import { brandSocialNetworks, siteMediaAttributes } from '~/shared/site-layout';
const props = defineProps<{ page: any }>();
const { content, storefrontMediaUrl } = useStorefrontContent();
const { t, language } = useHomeLocale();
useHead(() => ({ htmlAttrs: { lang: language.value } }));
const biography = computed(() => props.page.blocks?.find((block: any) => block.kind === 'biography'));
const networks = [{ key: 'vk', label: 'ВКонтакте' }, { key: 'telegram', label: 'Telegram' }, { key: 'instagram', label: 'Instagram' }, { key: 'youtube', label: 'YouTube' }, { key: 'tiktok', label: 'TikTok' }];
const founderSocials = computed(() => networks.map(network => ({ ...network, url: biography.value?.socials?.[network.key] })).filter(network => network.url && /^https:\/\//i.test(network.url) && safeSiteContentUrl(network.url)));
const { overrides } = useSiteLayout('about');
const mediaAttrs = (mediaMeta: Parameters<typeof siteMediaAttributes>[0], key: string, alt = '') => siteMediaAttributes(mediaMeta, key, alt);
const brandSocials = computed(() => {
  const fields = overrides.value.about?.blocks?.socials?.text;
  const configured = Object.entries(brandSocialNetworks).filter(([key]) => typeof fields?.[key] === 'string');
  const editedKeys = new Set(configured.map(([key]) => key));
  const previous = content.value.socialLinks
    .filter(social => !editedKeys.has(social.iconKey) && social.isActive !== false);
  const edited = configured.map(([key, name]) => ({ id: key, name, url: fields![key]!.trim() }));
  return [...previous, ...edited].filter(social => /^https:\/\//i.test(social.url) && safeSiteContentUrl(social.url));
});
const blocks = computed(() => (props.page.blocks || []).filter((block: any) => block.kind !== 'biography'));
const paragraphs = (body: string) => String(body || '').split(/\n+/).filter(Boolean);
</script>

<template>
  <article class="sa-page">
    <SiteLayoutFlow page="about" photos>
    <template #hero="{ text }"><SiteDesktopHero :title="text.title" :body="text.body" :slogan="text.slogan" heading-glow /></template>

    <template #manifesto="{ text, images, mediaMeta }">
    <section class="sa-intro sh-container" aria-labelledby="about-intro-title">
      <div v-if="images.portrait" class="sa-intro-media"><img :src="storefrontMediaUrl(images.portrait)" v-bind="mediaAttrs(mediaMeta, 'portrait', text.title)" loading="lazy" /></div>
      <div class="sa-intro-copy"><h2 id="about-intro-title">{{ t(text.title) }}</h2><div><p>{{ t(text.body) }}</p></div></div>
      <p class="sa-section-label" aria-hidden="true">{{ t(page.eyebrow || 'О бренде') }}</p>
    </section>
    </template>

    <template #story="{ text, images, mediaMeta }">
    <section class="sa-founder sh-container" aria-labelledby="about-founder-title">
      <div class="sa-founder-stage">
        <h2 id="about-founder-title"><span class="sd-heading-glow">{{ t(text.first) }}</span><span class="sd-heading-glow">{{ t(text.last) }}</span></h2>
        <img v-if="images.portrait" class="sa-founder-portrait" :src="storefrontMediaUrl(images.portrait)" v-bind="mediaAttrs(mediaMeta, 'portrait', text.first + ' ' + text.last)" width="630" height="880" loading="lazy" />
        <span class="sa-role sa-role-founder">{{ t(text.role) }}</span><span class="sa-role sa-role-blogger">{{ t(text.blogger) }}</span><span class="sa-role sa-role-master">{{ t(text.master) }}</span>
        <p class="sa-founder-copy sa-founder-copy-left">{{ t(text.body) }}</p>
        <div class="sa-founder-copy sa-founder-copy-right"><strong>{{ t(text.title) }}</strong><p>{{ t(text.story) }}</p></div>
        <p class="sa-founder-summary">{{ t(text.note) }}</p>
      </div>
      <div class="sa-founder-footer"><nav v-if="founderSocials.length" class="sa-founder-socials" aria-label="Личные соцсети Светланы Саркисян"><a v-for="social in founderSocials" :key="social.key" :href="social.url" target="_blank" rel="noopener noreferrer">{{ social.label }}<span class="sb-visually-hidden"> — {{ biography?.title || 'Светлана Саркисян' }}</span></a></nav><NuxtLink to="/catalog" class="sb-design-button">{{ t('Заказать') }}</NuxtLink></div>
    </section>
    </template>

    <template #socials="{ text }">
      <section v-if="brandSocials.length" id="brand-socials" class="sh-container sd-about-social">
        <h2 class="sd-heading-glow">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p>
        <nav class="sa-brand-socials" :aria-label="t(text.title)"><a v-for="social in brandSocials" :key="social.id" :href="social.url" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">+</span>{{ social.name }}</a></nav>
      </section>
    </template>
    <template #values="{ text }">
      <section class="sa-values sh-container">
        <header><h2 class="sd-heading-glow">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p></header>
        <section v-for="block in blocks" :id="block.id" :key="block.id" class="sa-value"><h3>{{ t(block.title) }}</h3><p v-for="(paragraph, index) in paragraphs(block.body)" :key="index">{{ t(paragraph) }}</p><SitePageBlockImages :images="block.images" /><NuxtLink v-if="block.buttonLabel && safeSiteContentUrl(block.buttonUrl)" :to="block.buttonUrl" class="sb-design-button">{{ t(block.buttonLabel) }}</NuxtLink></section>
      </section>
    </template>
    <template #production="{ text }">
      <section class="sd-production sh-container"><h2 class="sd-display sd-heading-glow">{{ t(text.title) }}</h2><p>{{ t(text.body) }}</p></section>
    </template>
    </SiteLayoutFlow>
  </article>
</template>
