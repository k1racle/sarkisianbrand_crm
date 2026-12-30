<script setup lang="ts">
import { CheckCircle2, CircleAlert, RefreshCw } from '@lucide/vue';

const { request } = useWorkspaceSession();
const data = ref<any>(null), loading = ref(false), error = ref('');
const statusLabels: Record<string, string> = { READY:'Готово', ATTENTION:'Нужна настройка', OPTIONAL:'По необходимости' };
async function load() {
  if (loading.value) return;
  loading.value = true; error.value = '';
  try { data.value = await request('/system-settings/readiness'); }
  catch (reason: any) { error.value = reason?.data?.message || 'Не удалось проверить готовность CRM'; }
  finally { loading.value = false; }
}
function itemTitle(value: string) {
  return String(value || '').replace(/^\s*\d+[.)]\s*/, '');
}
onMounted(load);
</script>

<template>
  <section class="crm-setup-readiness crm-surface" aria-labelledby="crm-setup-title">
    <header class="crm-setup-readiness-header"><div><h2 id="crm-setup-title">Мастер настройки</h2><p v-if="data">{{ data.canStart ? 'Первый вход доступен. Завершите важные проверки перед передачей данных команде.' : 'Сначала создайте активного администратора.' }}</p><p v-else>Проверка учётных записей, интеграций, файлов и безопасности.</p></div><button type="button" class="crm-button crm-button--icon" aria-label="Обновить готовность CRM" :disabled="loading" @click="load"><RefreshCw :size="17" :class="{ spin:loading }" /></button></header>
    <p v-if="error" class="form-error crm-setup-readiness-message" role="alert">{{ error }} <button type="button" class="crm-button" @click="load">Повторить</button></p>
    <p v-else-if="loading && !data" class="crm-setup-readiness-message" role="status">Проверяем готовность CRM…</p>
    <ol v-else-if="data" class="crm-setup-readiness-list">
      <li v-for="(item, index) in data.items" :key="item.id" :data-status="item.status">
        <NuxtLink :to="item.to" class="crm-setup-readiness-item">
          <span class="crm-setup-readiness-marker"><small>{{ String(index + 1).padStart(2, '0') }}</small><component :is="item.status === 'READY' ? CheckCircle2 : CircleAlert" :size="19" aria-hidden="true" /></span>
          <span class="crm-setup-readiness-copy"><strong>{{ itemTitle(item.title) }}</strong><small>{{ item.description }}</small></span>
          <em class="crm-setup-readiness-status">{{ statusLabels[item.status] }}</em>
        </NuxtLink>
      </li>
    </ol>
    <footer v-if="data" class="crm-setup-readiness-footer"><span :class="{ 'has-attention':data.attention }">Требуют внимания: {{ data.attention }}</span><small>Статусы вычислены на сервере и не меняются по клику.</small></footer>
  </section>
</template>
