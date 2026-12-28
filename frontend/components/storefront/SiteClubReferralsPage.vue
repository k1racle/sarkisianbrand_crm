<script setup lang="ts">
import { safeSiteContentUrl } from '~/shared/site-content';

const props = defineProps<{ page: any }>();
const { openAuth } = useStorefrontPanels();
const { user } = useStorefront();
const { storefrontMediaUrl } = useStorefrontContent();
const referral = computed(() => (props.page.blocks || []).find((block: any) => block.id === 'referral') || {});
const actionUrl = computed(() => safeSiteContentUrl(referral.value.buttonUrl) ? referral.value.buttonUrl : '/account?tab=referrals');
const join = () => user.value ? navigateTo(actionUrl.value) : openAuth('register');
const formats = [{ key: 'buyers', to: '/club' }, { key: 'salons', to: '/business' }, { key: 'authors', to: '/partnerships#bloggers' }];
</script>

<template>
  <article class="sd-referrals">
    <SiteLayoutFlow page="referrals" photos>
      <template #hero="{ text }">
        <section class="sd-referrals-hero sh-container">
          <h1 class="sd-referrals-hero-title" :aria-label="text.first + text.second + ' ' + text.third">
            <span v-for="key in ['first', 'second', 'third']" :key="key" class="sd-heading-glow sd-heading-glow--right">{{ text[key] }}</span>
          </h1>
          <p class="sd-referrals-intro">{{ text.body }}</p><p class="sd-referrals-note">{{ text.note }}</p><p class="sd-referrals-subtext">{{ text.subtext }}</p>
        </section>
      </template>
      <template #manifesto="{ text }">
        <section class="sd-referrals-manifesto sh-container">
          <div class="sd-referrals-section-top"><h2 class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.title }}</h2><div><NuxtLink :to="actionUrl">{{ text.secondary }}</NuxtLink><button class="sh-pill" type="button" @click="join">{{ text.action }}</button></div></div>
          <div class="sd-referrals-manifesto-line"><strong class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.left }}</strong><p>{{ text.body }}</p><strong class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.right }}</strong></div>
          <div class="sd-referral-benefits"><p>{{ text.balance }}</p><p>{{ text.level }}</p><p>{{ text.bonus }}</p></div>
        </section>
      </template>
      <template #club="{ text }">
        <section class="sh-club sh-container">
          <p>{{ text.body }}</p>
          <h2 class="sd-club-word">
            <span v-for="key in ['first', 'second', 'third']" :key="key" class="sd-heading-glow sd-heading-glow--right">{{ text[key] }}</span>
          </h2>
          <p>{{ text.note }}</p>
          <div class="sh-club-actions"><NuxtLink to="/club" class="sh-pill">{{ text.secondary }}</NuxtLink><button type="button" class="sh-pill" @click="join">{{ text.action }}</button></div>
        </section>
      </template>
      <template #referral="{ text, images, mediaMeta }"><SiteDesktopReferralBand :text="text" :images="images" :media-meta="mediaMeta" to="#how-it-works" heading-shift /></template>
      <template #formats="{ text, images }">
        <section id="how-it-works" class="sd-referral-formats sh-container">
          <div><h2 class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.title }}</h2><p>{{ text.body }}</p></div>
          <div class="sd-format-gallery">
            <figure v-for="item in formats" :key="item.key">
              <NuxtLink :to="item.to"><img v-if="images[item.key]" :src="storefrontMediaUrl(images[item.key])" alt="" loading="lazy" /></NuxtLink>
              <figcaption>{{ text[item.key] }}<NuxtLink :to="item.to" class="sh-pill">{{ text.action }}</NuxtLink></figcaption>
            </figure>
          </div>
        </section>
      </template>
      <template #action="{ text }">
        <section class="sd-referrals-final sh-container">
          <h2 class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.title }}</h2><p>{{ text.body }}</p>
          <div><NuxtLink to="/contacts" class="sh-pill">{{ text.secondary }}</NuxtLink><NuxtLink :to="actionUrl" class="sh-pill">{{ text.action }}</NuxtLink></div>
        </section>
      </template>
    </SiteLayoutFlow>
  </article>
</template>
