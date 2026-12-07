<script setup lang="ts">
import { siteContentPhoneHref } from '~/shared/site-content';
defineProps<{ reference?: boolean }>();
const { siteContent, storefrontMediaUrl } = useStorefrontContent();
const { t } = useHomeLocale();
</script>

<template>
  <footer id="contacts" class="sh-footer sh-container sd-footer">
    <SiteLayoutFlow page="footer">
      <template #footer-marks="{ text, images }">
        <div class="sh-footer-marks">
          <NuxtLink to="/" class="sh-signature" :aria-label="siteContent.brand.name"><img v-if="images.logo" :src="storefrontMediaUrl(images.logo)" :alt="siteContent.brand.name" width="534" height="120" fetchpriority="high" /></NuxtLink>
          <NuxtLink to="/" class="sh-footer-wordmark">{{ text.title }}</NuxtLink>
        </div>
      </template>
      <template #footer-links="{ text, images }">
        <div class="sh-footer-links">
          <nav :aria-label="t('О бренде')"><NuxtLink to="/club/referrals">{{ t(text.referrals) }}</NuxtLink><NuxtLink to="/about">{{ t(text.about) }}</NuxtLink><NuxtLink to="/partnerships">{{ t(text.partners) }}</NuxtLink></nav>
          <nav :aria-label="t('Каталог')"><NuxtLink to="/booking">{{ t(text.booking) }}</NuxtLink><NuxtLink to="/catalog">{{ t(text.catalog) }}</NuxtLink><NuxtLink to="/courses">{{ t(text.courses) }}</NuxtLink><NuxtLink v-if="!reference" to="/account">{{ t(text.account) }}</NuxtLink></nav>
          <div class="sh-footer-contacts"><NuxtLink to="/contacts">{{ t(text.contact) }}</NuxtLink><a :href="siteContentPhoneHref(siteContent.contacts.phone)">{{ siteContent.contacts.phone }}</a><a :href="'mailto:' + siteContent.contacts.email">{{ siteContent.contacts.email }}</a></div>
          <img v-if="images.photo" class="sd-footer-photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
        </div>
      </template>
      <template #footer-legal="{ text, images }">
        <div class="sh-footer-legal">
          <span>© {{ new Date().getFullYear() }} {{ text.title }}</span>
          <NuxtLink v-for="link in siteContent.footer.legalLinks" :key="link.id" :to="link.url" :target="link.newTab ? '_blank' : undefined" :rel="link.newTab ? 'noopener noreferrer' : undefined">{{ t(link.label) }}</NuxtLink>
          <img v-if="images.photo" class="sd-footer-photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
        </div>
      </template>
    </SiteLayoutFlow>
  </footer>
</template>
