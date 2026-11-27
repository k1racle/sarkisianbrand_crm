<script setup lang="ts">
import { Eye, EyeOff } from '@lucide/vue';
import { safeInternalRedirect } from '~/shared/internal-redirect';

const { login, hydrate, token, logoutWarning } = useB2BSession();
const route = useRoute();
const email = ref('');
const password = ref('');
const show = ref(false);
const loading = ref(false);
const error = ref('');
const signingOut = useState<boolean>('b2b-signing-out', () => false);
useSiteLayoutPreview();
const { loadStorefrontContent, storefrontMediaUrl } = useStorefrontContent();
await loadStorefrontContent();
const { blocks } = useSiteLayout('appearance');
const background = computed(() => storefrontMediaUrl(blocks.value.find(block => block.id === 'background')?.images.texture));

onMounted(() => {
  if (route.query.layoutPreview === '1' && window.parent !== window) return;
  hydrate();
  if (token.value && !signingOut.value) navigateTo('/b2b');
});

async function submit() {
  if (loading.value) return;
  loading.value = true;
  error.value = '';
  try {
    await login(email.value, password.value);
    await navigateTo(safeInternalRedirect(route.query.redirect, '/b2b'));
  } catch (caught: any) {
    error.value = caught?.data?.message || caught?.message || 'Не удалось войти';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <main class="sd-business-login" :style="{ '--sd-wall': background ? 'url(' + JSON.stringify(background) + ')' : 'none' }">
    <SiteLayoutFlow page="b2b-login">
      <template #brand="{ text, images }">
        <section class="sd-login-brand">
          <NuxtLink to="/" class="sd-login-logo" aria-label="SARKISIAN — на главную"><img v-if="images.logo" :src="storefrontMediaUrl(images.logo)" alt="SARKISIAN" /></NuxtLink>
          <h1 class="sd-heading-glow">{{ text.title }}</h1><p id="b2b-login-hint">{{ text.body }}</p>
        </section>
      </template>
      <template #form="{ text, images }">
        <form class="sd-login-form" :aria-busy="loading" @submit.prevent="submit">
          <h2 id="b2b-login-title">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p>
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" />
          <label for="b2b-email">{{ text.email }}</label>
          <input id="b2b-email" v-model.trim="email" type="email" name="username" autocomplete="username" autocapitalize="none" :spellcheck="false" inputmode="email" placeholder="name@company.ru" :disabled="loading" :aria-invalid="Boolean(error)" required />
          <label for="b2b-password">{{ text.password }}</label>
          <div class="sd-login-password"><input id="b2b-password" v-model="password" :type="show ? 'text' : 'password'" name="password" autocomplete="current-password" :disabled="loading" :aria-invalid="Boolean(error)" required /><button type="button" :disabled="loading" :aria-label="show ? 'Скрыть пароль' : 'Показать пароль'" :aria-pressed="show" aria-controls="b2b-password" @click="show = !show"><EyeOff v-if="show" :size="20" /><Eye v-else :size="20" /></button></div>
          <p v-if="error" class="sd-login-error" role="alert">{{ error }}</p>
          <p v-if="logoutWarning" class="sd-login-error" role="status">{{ logoutWarning }}</p>
          <button class="sd-login-submit" type="submit" :disabled="loading">{{ loading ? 'Проверяем данные…' : text.action }}</button>
          <NuxtLink to="/business-registration">{{ text.register }}</NuxtLink>
        </form>
      </template>
    </SiteLayoutFlow>
  </main>
</template>
