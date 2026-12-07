<script setup lang="ts">
import { Menu, X } from '@lucide/vue';
import { safeSiteContentUrl } from '~/shared/site-content';

defineEmits<{ account: []; cart: [] }>();
const { t } = useHomeLocale();
const { siteContent } = useStorefrontContent();
const { blocks, storefrontMediaUrl } = useSiteLayout('header');
const links = [
  { id: 'referrals', to: '/club/referrals' },
  { id: 'about', to: '/about' },
  { id: 'booking', to: '/business#booking' },
  { id: 'catalog', to: '/catalog' },
  { id: 'partners', to: '/partnerships' },
  { id: 'courses', to: '/courses' },
];
function bookingLink(text: Record<string, string>) {
  return safeSiteContentUrl(text.bookingUrl) ? text.bookingUrl : '/booking';
}
const menuOpen = ref(false);
const route = useRoute();
watch(() => route.fullPath, () => { menuOpen.value = false; });
</script>

<template>
  <header class="sh-navigation sh-container sd-navigation" @keydown.esc="menuOpen = false">
    <template v-for="block in blocks" :key="block.id">
      <NuxtLink v-if="block.id === 'logo'" to="/" class="sd-logo" data-site-block="logo" :aria-label="block.text.title">
        <img v-if="block.images.logo" :src="storefrontMediaUrl(block.images.logo)" :alt="block.text.title" width="215" height="38" />
        <span v-else>{{ block.text.title }}</span>
      </NuxtLink>
      <template v-else-if="block.id === 'menu'">
        <button class="sh-menu-toggle" type="button" :aria-expanded="menuOpen" aria-controls="home-navigation" :aria-label="t(menuOpen ? 'Закрыть меню' : 'Открыть меню')" @click="menuOpen = !menuOpen">
          <X v-if="menuOpen" :size="24" /><Menu v-else :size="24" />
        </button>
        <nav id="home-navigation" class="sh-navigation-links sd-menu" data-site-block="menu" :class="{ 'is-open': menuOpen }" :aria-label="siteContent.brand.name">
          <img v-if="block.images.photo" class="sd-menu-photo" :src="storefrontMediaUrl(block.images.photo)" alt="" />
          <NuxtLink v-for="link in links" :key="link.id" :to="link.id === 'booking' ? bookingLink(block.text) : link.to" @click="menuOpen = false">{{ t(block.text[link.id]) }}</NuxtLink>
          <button type="button" @click="menuOpen = false; $emit('account')">{{ t(block.text.account) }}</button>
        </nav>
      </template>
      <SiteHomeRegion v-else data-site-block="region" :label="block.text.title" :russian-flag="storefrontMediaUrl(block.images.flag)" />
    </template>
  </header>
</template>
