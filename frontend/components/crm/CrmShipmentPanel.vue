<script setup lang="ts">
const props = defineProps<{ order: any; reload: () => Promise<void> }>();
const config = useRuntimeConfig(), session = useWorkspaceSession(), access = useWorkspaceAccess();
const busy = ref(false), error = ref(''), notice = ref('');
const statusNames: Record<string, string> = { CREATED: 'Отправление создано', ACCEPTED: 'Принято СДЭК', IN_TRANSIT: 'В пути', DELIVERED: 'Доставлено', NOT_DELIVERED: 'Не доставлено', RETURNED: 'Возвращено' };
const status = computed(() => statusNames[props.order.shippingStatus] || props.order.shippingStatus || 'Отправление не создано');
async function action(path: string, success: string) {
  if (busy.value) return;
  busy.value = true; error.value = ''; notice.value = '';
  try {
    const body = path === 'ship' ? { city: props.order.shippingAddress?.city || '', address: props.order.shippingAddress?.address || '' } : {};
    const result = await $fetch<any>(`/shipping/orders/${encodeURIComponent(props.order.orderNumber)}/${path}`, { baseURL: config.public.apiBase, method: 'POST', headers: { Authorization: `Bearer ${session.token.value}` }, body, retry: 0 });
    if (path === 'label') { if (!result.url) throw new Error('СДЭК не вернул ссылку на этикетку'); window.open(result.url, '_blank', 'noopener'); }
    notice.value = success; await props.reload();
  } catch (e: any) { error.value = e?.data?.message || e?.message || 'Не удалось выполнить операцию СДЭК'; }
  finally { busy.value = false; }
}
</script>
<template>
  <section class="crm-order-shipment" aria-label="Отправление СДЭК">
    <div class="crm-order-section-heading"><h2>Отправление СДЭК</h2><span>{{ status }}</span></div>
    <p v-if="order.trackingNumber">Трек: <strong>{{ order.trackingNumber }}</strong></p>
    <p v-else>Будут использованы получатель, адрес и вес товаров из заказа. Создание отправления не меняет складской статус.</p>
    <p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
    <div class="crm-action-bar">
      <button v-if="!order.shippingExternalId && access.can('web_orders.write')" class="crm-button crm-button--primary" type="button" :disabled="busy" @click="action('ship', 'Отправление СДЭК создано')">Создать отправление</button>
      <button v-if="order.shippingExternalId" class="crm-button" type="button" :disabled="busy" @click="action('label', 'Ссылка на этикетку открыта')">Открыть этикетку</button>
      <button v-if="order.shippingExternalId && access.can('web_orders.write')" class="crm-button" type="button" :disabled="busy" @click="action('refresh', 'Статус СДЭК обновлён')">Обновить статус</button>
    </div>
  </section>
</template>
