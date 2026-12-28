<script setup lang="ts">
import { siteMediaAttributes, type SiteMediaMeta } from '~/shared/site-layout';
defineProps<{ text: Record<string, string>; images: Record<string, string>; mediaMeta?: Record<string, Partial<SiteMediaMeta>>; to: string; headingShift?: boolean }>();
const { storefrontMediaUrl } = useStorefrontContent();
const { t } = useHomeLocale();
</script>

<template>
  <section class="sh-referral sd-referral-band">
    <div class="sh-container">
      <div class="sh-referral-copy"><p>{{ t(text.body) }}</p><NuxtLink :to="to" class="sh-pill">{{ t(text.action) }}</NuxtLink></div>
      <SiteHomeRevealText as="h2" class="sd-display sd-heading-glow" :class="{ 'sd-heading-glow--right': headingShift }" :text="t(text.title)" mode="letters" />
    </div>
    <div v-if="images.left || images.right" class="sh-referral-media" :class="{ 'sh-referral-media--pair': images.left && images.right }">
      <div v-for="key in ['left', 'right'].filter(key => images[key])" :key="key" :class="`sh-referral-photo--${key}`"><img :src="storefrontMediaUrl(images[key])" v-bind="siteMediaAttributes(mediaMeta, key)" loading="lazy" /></div>
    </div>
  </section>
</template>
