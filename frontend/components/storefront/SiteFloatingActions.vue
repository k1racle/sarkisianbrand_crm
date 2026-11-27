<script setup lang="ts">
import { Heart, ShoppingBag } from '@lucide/vue';
defineProps<{ reference?: boolean }>();
const { user } = useStorefront();
const { openAuth, openCart, openFavorites } = useStorefrontPanels();
const { t } = useHomeLocale();
const accountAction = () => user.value ? navigateTo('/account') : openAuth();
</script>

<template>
  <nav class="sh-dock sh-icon-actions" :aria-label="t('Быстрый доступ')">
    <button type="button" :aria-label="t('Личный кабинет')" :title="t('Личный кабинет')" @click="accountAction">
      <svg v-if="reference" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">
        <circle cx="18" cy="18" r="16" /><circle cx="18" cy="13.2" r="5.2" fill="currentColor" stroke="none" />
        <path d="M9.6 26.2c0-4.3 3.4-6.6 8.4-6.6s8.4 2.3 8.4 6.6c0 .8-.6 1.3-1.3 1.3H10.9c-.7 0-1.3-.5-1.3-1.3z" fill="currentColor" stroke="none" />
      </svg>
      <img v-else src="/storefront/home/account.svg" alt="" />
    </button>
    <button type="button" :aria-label="t('Корзина')" :title="t('Корзина')" @click="openCart">
      <svg v-if="reference" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6.5 12h23l-1.6 20H8.1zM12.5 12V9.5a5.5 5.5 0 0 1 11 0V12M13 18.5c.9 3.2 3.2 4.8 5 4.8s4.1-1.6 5-4.8" />
      </svg>
      <ShoppingBag v-else :size="31" :stroke-width="1.85" />
      <SiteCartBadge />
    </button>
    <button type="button" :aria-label="t('Избранное')" :title="t('Избранное')" @click="openFavorites">
      <svg v-if="reference" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 31S4.5 23 4.5 13.5A7 7 0 0 1 18 10a7 7 0 0 1 13.5 3.5C31.5 23 18 31 18 31z" />
      </svg>
      <Heart v-else :size="31" :stroke-width="1.85" />
    </button>
  </nav>
</template>
