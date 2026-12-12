<script setup lang="ts">
import { ArrowUpRight, Gift, Package, RefreshCw, Search, Users } from '@lucide/vue';
import { orderTransfer, warehouseExecution, warehouseFactAt, warehouseNeedsReview, warehouseStatusLabel } from '~/shared/warehouse-execution';

const config = useRuntimeConfig();
const { token } = useWorkspaceSession();
const workspace = ref<any>(null), loading = ref(false), error = ref(''), search = ref('');
const gifts = computed<any[]>(() => workspace.value?.shipments || []);
const filteredGifts = computed(() => { const query = search.value.trim().toLocaleLowerCase('ru-RU'); return gifts.value.filter(gift => !query || [gift.order.orderNumber, gift.participant.displayName, gift.order.buyerName, ...gift.order.items.map((item: any) => item.productName)].join(' ').toLocaleLowerCase('ru-RU').includes(query)); });
const activeGifts = computed(() => gifts.value.filter(gift => !['DELIVERED', 'CANCELLED'].includes(gift.order.status)).length);
const statusLabels: Record<string, string> = { NEW: 'Новый', CONFIRMED: 'Подтверждён', ASSEMBLING: 'В сборке', SHIPPED: 'Отправлен', DELIVERED: 'Доставлен', CANCELLED: 'Отменён' };
const date = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Moscow' }) : 'Время не передано';
const orderTotal = (items: any[]) => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
async function load() {
  loading.value = true; error.value = '';
  try { workspace.value = await $fetch('/partners/admin/gifts', { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${token.value}` }, timeout: 30000 }); }
  catch (e: any) { error.value = e?.data?.message || 'Не удалось загрузить подарочные отправки'; }
  finally { loading.value = false; }
}
onMounted(load);
</script>

<template>
  <main class="partner-gifts crm-standard crm-management-workspace">
    <header class="crm-page-header"><div><h1>Подарки участникам</h1><p>Монитор отправок блогеров и партнёров. Новые отправки создаются из карточки участника через подпись служебной записки.</p></div><div class="partner-actions"><button type="button" class="crm-button" :disabled="loading" @click="load"><RefreshCw :size="16" :class="{ spin: loading }" />Обновить</button><NuxtLink class="crm-button crm-button--primary" to="/crm/bloggers/participants"><Users :size="17" />Открыть карточки участников</NuxtLink></div></header>
    <section class="gift-overview" aria-label="Сводка подарочных отправок"><div><span>Всего отправок</span><strong>{{ gifts.length }}</strong></div><div><span>Не завершены</span><strong>{{ activeGifts }}</strong></div><p><Package :size="19" /><span>Резерв, сборка, расход и складские документы показаны только по подтверждениям 1С.</span></p></section>
    <section class="gift-history crm-surface" aria-labelledby="gift-history-title">
      <header v-if="workspace" class="gift-history-head"><div><h2 id="gift-history-title">Подарочные отправки <span class="gift-count">{{ gifts.length }}</span></h2><p>Найдите подарок по участнику, номеру заказа или товару.</p></div><label class="gift-search crm-input-group"><Search :size="17" /><input v-model="search" class="crm-input" type="search" placeholder="Поиск отправки" aria-label="Поиск подарочных отправок" /></label></header>
      <div v-if="loading && !workspace" class="gift-empty" role="status"><RefreshCw :size="24" class="spin" /><p>Загружаем отправки…</p></div>
      <div v-else-if="error && !workspace" class="gift-empty crm-management-error" role="alert"><Gift :size="32" /><h3>Отправки недоступны</h3><p>{{ error }}</p><button type="button" class="crm-button" @click="load"><RefreshCw :size="16" />Повторить загрузку</button></div>
      <div v-else-if="!filteredGifts.length" class="gift-empty"><Gift :size="32" /><h3>{{ search ? 'Отправки не найдены' : 'Отправок пока нет' }}</h3><p>{{ search ? 'Попробуйте имя участника, номер заказа или название товара.' : 'Откройте карточку участника и сформируйте служебную записку. Заказ появится здесь после подписи.' }}</p><button v-if="search" type="button" class="crm-button" @click="search = ''">Сбросить поиск</button><NuxtLink v-else class="crm-button" to="/crm/bloggers/participants">К участникам</NuxtLink></div>
      <article v-for="gift in filteredGifts" :key="gift.id" class="gift-card"><div class="gift-card-main"><div class="gift-card-heading"><strong>{{ gift.order.orderNumber }}</strong><span class="gift-status" :data-status="gift.order.status">{{ statusLabels[gift.order.status] || gift.order.status }}</span></div><h3>{{ gift.participant.displayName }}</h3><p>{{ gift.order.buyerName }} · {{ gift.participant.code }}</p><ul><li v-for="item in gift.order.items" :key="item.id">{{ item.productName }} · {{ item.variantName }} <b>{{ item.quantity }} шт.</b></li></ul><small>{{ date(gift.createdAt) }} · {{ orderTotal(gift.order.items) }} шт. · 0 ₽</small></div><div class="gift-card-side"><span :class="['gift-sync', { 'is-synced': gift.order.isSynced1C && !gift.order.oneCSyncError }]">{{ orderTransfer(gift.order).label }}</span><small>Оплата не требуется · подарок участнику</small><small v-if="warehouseExecution(gift.order)">{{ warehouseExecution(gift.order)?.isCurrent === false ? 'Исторический статус склада' : 'Склад 1С' }}: {{ warehouseStatusLabel(warehouseExecution(gift.order)?.status) }}</small><small v-else>Подтверждённые складские данные ещё не получены.</small><small v-if="warehouseFactAt(gift.order)">Данные на {{ date(warehouseFactAt(gift.order)!) }}</small><small v-if="gift.order.trackingNumber">Трек: {{ gift.order.trackingNumber }}</small><small v-else>Трек и квитанция ожидаются от склада.</small><small v-if="warehouseNeedsReview(gift.order)" class="gift-sync-error">{{ warehouseExecution(gift.order)?.isCurrent === false ? 'Требуется новое подтверждение склада: прежние данные относятся к прошлой версии заказа или устарели.' : warehouseExecution(gift.order)?.error || 'Складское исполнение требует проверки.' }}</small><small v-if="warehouseExecution(gift.order)?.documentNumber || warehouseExecution(gift.order)?.documentId || gift.order.warehouseDocumentId" class="gift-warehouse-document">Документ 1С: {{ warehouseExecution(gift.order)?.documentNumber || warehouseExecution(gift.order)?.documentId || gift.order.warehouseDocumentId }}</small><small v-if="gift.order.oneCSyncError" class="gift-sync-error">{{ gift.order.oneCSyncError }}</small><NuxtLink class="crm-button" :to="'/crm/fulfillment?order=' + encodeURIComponent(gift.order.id)">Монитор склада 1С <ArrowUpRight :size="15" /></NuxtLink></div></article>
    </section>
  </main>
</template>
