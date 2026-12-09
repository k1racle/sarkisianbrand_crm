<script setup lang="ts">
import { ArrowRight, Eye, EyeOff, LockKeyhole } from '@lucide/vue';
import { safeInternalRedirect } from '~/shared/internal-redirect';
import { isCrmPath } from '~/shared/crm-workspace';
const route = useRoute();
const { login, completeTwoFactor, logoutWarning } = useWorkspaceSession();
const { online } = useCrmPwa();
const email = ref(''), password = ref(''), error = ref('');
const challengeToken = ref(''), verificationCode = ref('');
const twoFactorRequired = ref(false), recoveryMode = ref(false);
const codeInput = ref<HTMLInputElement | null>(null);
const loading = ref(false), showPassword = ref(false);
useHead({ title: 'Вход — SARKISIAN CRM' });
async function openWorkspace() {
  const redirect = safeInternalRedirect(route.query.redirect, '/crm/');
  await navigateTo(isCrmPath(redirect.split('?')[0].split('#')[0]) && !redirect.startsWith('/crm/login') ? redirect : '/crm/');
}
async function focusCode() { await nextTick(); codeInput.value?.focus(); }
async function submit() {
  if (loading.value || !online.value) return;
  error.value = ''; loading.value = true;
  try {
    const result = await login(email.value, password.value);
    if ('requiresTwoFactor' in result) {
      challengeToken.value = result.challengeToken;
      twoFactorRequired.value = true; recoveryMode.value = false; verificationCode.value = '';
      await focusCode(); return;
    }
    await openWorkspace();
  } catch (exception: any) { error.value = exception?.data?.message || exception?.message || 'Не удалось войти. Попробуйте ещё раз.'; }
  finally { loading.value = false; }
}
async function verify() {
  if (loading.value || !online.value || !challengeToken.value) return;
  error.value = ''; loading.value = true;
  try {
    await completeTwoFactor(challengeToken.value, verificationCode.value, recoveryMode.value);
    await openWorkspace();
  } catch (exception: any) { error.value = exception?.data?.message || exception?.message || 'Не удалось подтвердить вход'; verificationCode.value = ''; await focusCode(); }
  finally { loading.value = false; }
}
async function changeCodeMode() { recoveryMode.value = !recoveryMode.value; verificationCode.value = ''; error.value = ''; await focusCode(); }
function backToPassword() { twoFactorRequired.value = false; challengeToken.value = ''; verificationCode.value = ''; recoveryMode.value = false; error.value = ''; }
</script>
<template>
  <main class="crm-app-login">
    <header class="crm-login-brand"><img class="crm-brand-mark" src="/crm/pwa/icon.svg?v=brand2" width="42" height="42" alt="" /><strong>SARKISIAN CRM</strong><CrmThemeToggle /></header>
    <form class="crm-login-card" :aria-busy="loading" @submit.prevent="twoFactorRequired ? verify() : submit()">
      <LockKeyhole :size="28" aria-hidden="true" /><h1>Ваша команда.<br>Всё под рукой.</h1><p>{{ twoFactorRequired ? 'Подтвердите вход вторым фактором.' : 'Клиенты, сделки и задачи — в одном рабочем пространстве.' }}</p>
      <p v-if="logoutWarning" class="crm-login-error" role="alert">{{ logoutWarning }}</p>
      <template v-if="!twoFactorRequired">
        <label for="crm-email">Рабочая почта</label><input class="crm-input" id="crm-email" v-model.trim="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" :spellcheck="false" placeholder="name@company.ru" required :disabled="loading" />
        <label for="crm-password">Пароль</label><div class="crm-password"><input class="crm-input" id="crm-password" v-model="password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required :disabled="loading" /><button type="button" class="crm-icon-button" :aria-label="showPassword ? 'Скрыть пароль' : 'Показать пароль'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><component :is="showPassword ? EyeOff : Eye" :size="20" /></button></div>
      </template>
      <template v-else>
        <label for="crm-two-factor">{{ recoveryMode ? 'Резервный код' : 'Код из приложения' }}</label>
        <input ref="codeInput" class="crm-input crm-two-factor-input" id="crm-two-factor" v-model.trim="verificationCode" :type="recoveryMode ? 'text' : 'text'" :inputmode="recoveryMode ? 'text' : 'numeric'" :autocomplete="recoveryMode ? 'off' : 'one-time-code'" :maxlength="recoveryMode ? 10 : 6" :pattern="recoveryMode ? '[A-Za-z2-7]{10}' : '[0-9]{6}'" :placeholder="recoveryMode ? '10 букв или цифр' : '000000'" required :disabled="loading" />
        <small>{{ recoveryMode ? 'После использования резервный код больше не будет действовать.' : 'Откройте authenticator-приложение и введите текущий шестизначный код.' }}</small>
        <button type="button" class="crm-login-code-mode crm-button crm-button--text" :disabled="loading" @click="changeCodeMode">{{ recoveryMode ? 'Ввести код из приложения' : 'Использовать резервный код' }}</button>
      </template>
      <p v-if="error" class="crm-login-error" role="alert">{{ error }}</p><p v-if="!online" class="crm-login-error" role="status">Для входа подключитесь к интернету.</p>
      <button type="submit" class="crm-primary-button crm-button crm-button--primary" :disabled="loading || !online">{{ loading ? 'Проверяем…' : twoFactorRequired ? 'Подтвердить вход' : 'Войти в CRM' }}<ArrowRight :size="18" /></button>
      <button v-if="twoFactorRequired" type="button" class="crm-login-code-mode crm-button crm-button--text" :disabled="loading" @click="backToPassword">Вернуться ко входу с паролем</button>
      <small v-if="!twoFactorRequired">Используйте учётную запись сотрудника SARKISIAN.</small>
    </form>
    <div class="crm-login-install"><CrmInstallButton /><NuxtLink to="/">На сайт SARKISIAN <ArrowRight :size="16" /></NuxtLink></div>
  </main>
</template>
