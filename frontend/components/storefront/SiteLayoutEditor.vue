<script setup lang="ts">
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Monitor } from '@lucide/vue';
import { resolveSiteLayout, siteLayoutPages, type SiteLayoutPage, type SiteLayoutOverride, type SiteLayouts } from '~/shared/site-layout';
import type { SiteContent } from '~/shared/site-content';
import { catalogProductPath } from '~/shared/catalog-paths';

const props = defineProps<{ content: SiteContent; apiBase: string; token: string; disabled?: boolean }>();
const emit = defineEmits<{ change: [layouts: SiteLayouts] }>();
const page = ref<SiteLayoutPage>('home');
const selectedId = ref('hero');
const dragging = ref('');
const showPreview = ref(false);
const frame = ref<HTMLIFrameElement | null>(null);
const frameReady = ref(false);
const frameLoaded = ref(false);
const previewSample = ref('');
const previewError = ref('');
const blocks = computed(() => resolveSiteLayout(page.value, props.content));
const selected = computed(() => blocks.value.find(block => block.id === selectedId.value) || blocks.value[0]);
const definition = computed(() => siteLayoutPages[page.value]);
const previewPath = computed(() => {
  const path = definition.value.path || previewSample.value;
  return path ? path + '?layoutPreview=1' : '';
});

function update(changes: SiteLayoutOverride) {
  if (props.disabled) return;
  const layouts = props.content.layouts;
  emit('change', { ...layouts, [page.value]: { ...layouts[page.value], ...changes } });
}
function setValue(group: 'text' | 'images', key: string, value: string) {
  const current = props.content.layouts[page.value]?.blocks || {};
  const item = current[selected.value.id];
  update({ blocks: { ...current, [selected.value.id]: { ...item, [group]: { ...item?.[group], [key]: value } } } });
}
function resetBlock() {
  const edited = props.content.layouts[page.value]?.blocks || {};
  const { [selected.value.id]: _, ...rest } = edited;
  update({ blocks: rest });
}
function move(id: string, to: number) {
  const order = blocks.value.map(block => block.id);
  const from = order.indexOf(id);
  if (from < 0 || to < 0 || to >= order.length || from === to) return;
  order.splice(from, 1);
  order.splice(to, 0, id);
  update({ order });
}
function toggle(id: string) {
  const hidden = blocks.value.filter(block => block.id === id ? block.visible : !block.visible).map(block => block.id);
  update({ hidden });
}
function dragStart(event: DragEvent, id: string) {
  if (props.disabled || !event.dataTransfer) return;
  dragging.value = id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', id);
}
function drop(index: number) {
  if (dragging.value) move(dragging.value, index);
  dragging.value = '';
}
function sendPreview(block?: string) {
  if (!frame.value?.contentWindow || !frameReady.value) return;
  frame.value.contentWindow.postMessage({
    type: 'site-layout:draft',
    layouts: JSON.parse(JSON.stringify(props.content.layouts)),
    block,
  }, window.location.origin);
}
function previewReady(event: MessageEvent) {
  if (event.origin !== window.location.origin || event.source !== frame.value?.contentWindow || event.data?.type !== 'site-layout:ready') return;
  frameReady.value = true;
  sendPreview(selected.value?.id);
}
watch(page, () => { selectedId.value = blocks.value[0]?.id || ''; dragging.value = ''; });
watch([page, showPreview], () => { frameReady.value = false; frameLoaded.value = false; });
watch([page, showPreview], async ([type, open], _, onCleanup) => {
  previewSample.value = '';
  previewError.value = '';
  if (!open || siteLayoutPages[type].path) return;
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  try {
    const { items } = await $fetch<{ items: Array<{ id: string; slug?: string }> }>(type === 'product' ? '/products' : '/lms/catalog', {
      baseURL: props.apiBase,
      query: { limit: 1 },
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    const item = items[0];
    if (type === 'product' && item?.slug) previewSample.value = catalogProductPath({ ...item, slug: item.slug });
    else if (type === 'course' && item?.id) previewSample.value = '/courses/' + encodeURIComponent(item.id);
    else previewError.value = type === 'product' ? 'В каталоге пока нет товаров для предпросмотра.' : 'Опубликуйте курс, чтобы увидеть его страницу.';
  } catch {
    if (!controller.signal.aborted) previewError.value = 'Не удалось загрузить страницу для предпросмотра.';
  }
});
watch(() => props.content.layouts, () => sendPreview(), { flush: 'post' });
watch(selectedId, id => sendPreview(id), { flush: 'post' });
onMounted(() => window.addEventListener('message', previewReady));
onBeforeUnmount(() => window.removeEventListener('message', previewReady));
</script>

<template>
  <div class="sd-editor">
    <div class="sca-panel sd-editor-toolbar">
      <label class="sca-field"><span>Страница</span><select v-model="page"><option v-for="(item, key) in siteLayoutPages" :key="key" :value="key">{{ item.label }}</option></select></label>
      <div class="sca-actions">
        <button type="button" class="sca-button sca-button--white" :aria-expanded="showPreview" @click="showPreview = !showPreview"><Monitor :size="18" />{{ showPreview ? 'Закрыть предпросмотр' : 'Предпросмотр сайта' }}</button>
        <slot name="actions" />
      </div>
    </div>
    <section v-if="showPreview" class="sd-editor-preview">
      <p v-if="previewError || !frameReady" class="sca-help" role="status">{{ previewError || (frameLoaded ? 'Предпросмотр черновика для этой страницы недоступен.' : 'Загружаем страницу…') }}</p>
      <iframe v-if="previewPath" :key="page + ':' + previewPath" ref="frame" :src="previewPath" title="Предпросмотр страницы с черновиком" @load="frameLoaded = true" />
    </section>
    <div class="sd-editor-grid">
      <section class="sca-panel sd-editor-outline">
        <h3>Блоки страницы</h3>
        <p class="sca-help">Перетащите блок за ручку или переместите стрелками. Глаз управляет показом на сайте.</p>
        <ol class="sd-editor-list">
          <li v-for="(block, index) in blocks" :key="block.id" :class="{ 'is-current': selected?.id === block.id }" @dragover.prevent @drop.prevent="drop(index)">
            <button type="button" class="sd-editor-icon" :aria-label="'Перетащить ' + block.label" :draggable="!disabled" @dragstart="dragStart($event, block.id)" @dragend="dragging = ''"><GripVertical :size="16" /></button>
            <button type="button" class="sd-editor-pick" :aria-pressed="selected?.id === block.id" @click="selectedId = block.id"><strong>{{ block.label }}</strong><small>{{ block.visible ? 'На сайте' : 'Скрыт' }}</small></button>
            <button type="button" class="sd-editor-icon" :aria-label="(block.visible ? 'Скрыть ' : 'Показать ') + block.label" @click="toggle(block.id)"><Eye v-if="block.visible" :size="17" /><EyeOff v-else :size="17" /></button>
          </li>
        </ol>
      </section>
      <section v-if="selected" :key="selected.id" class="sca-panel sd-editor-fields">
        <header class="sca-group-head">
          <div><h3>{{ selected.label }}</h3><p class="sca-help">{{ selected.visible ? 'Показывается на сайте' : 'Скрыт на сайте' }}</p></div>
          <div class="sd-editor-tools">
            <button type="button" class="sd-editor-icon" aria-label="Поднять блок" :disabled="blocks[0]?.id === selected.id" @click="move(selected.id, blocks.indexOf(selected) - 1)"><ArrowUp :size="18" /></button>
            <button type="button" class="sd-editor-icon" aria-label="Опустить блок" :disabled="blocks.at(-1)?.id === selected.id" @click="move(selected.id, blocks.indexOf(selected) + 1)"><ArrowDown :size="18" /></button>
          </div>
        </header>
        <div v-if="Object.keys(selected.fields).length" class="sd-editor-form">
          <label v-for="([label, initial], key) in selected.fields" :key="key" class="sca-field">
            <span>{{ label }}</span>
            <textarea v-if="initial.length > 95 || initial.includes('\n') || ['body', 'note', 'story', 'places'].includes(key)" :value="selected.text[key]" maxlength="3000" rows="3" @input="setValue('text', key, ($event.target as HTMLTextAreaElement).value)" />
            <input v-else :value="selected.text[key]" maxlength="300" @input="setValue('text', key, ($event.target as HTMLInputElement).value)" />
          </label>
        </div>
        <div class="sd-editor-media">
          <AdminMediaPicker v-for="([label], key) in selected.media" :key="key" :label="label" :model-value="selected.images[key]" :api-base="apiBase" :token="token" :disabled="disabled" @update:model-value="setValue('images', key, $event)" />
        </div>
        <slot name="additional" :page="page" :block="selected.id" />
        <button v-if="content.layouts[page]?.blocks?.[selected.id]" type="button" class="sca-button sca-button--white sd-editor-reset" @click="resetBlock">Вернуть исходное наполнение</button>
      </section>
    </div>
  </div>
</template>
