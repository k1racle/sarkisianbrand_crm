<script setup lang="ts">
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Monitor, Smartphone } from '@lucide/vue';
import { resolveSiteLayout, siteLayoutPages, type SiteLayoutPage, type SiteLayoutOverride, type SiteLayouts } from '~/shared/site-layout';
import type { SiteContent } from '~/shared/site-content';
import { catalogProductPath } from '~/shared/catalog-paths';

const props = defineProps<{ content: SiteContent; apiBase: string; token: string; disabled?: boolean }>();
const emit = defineEmits<{ change: [layouts: SiteLayouts] }>();
const page = ref<SiteLayoutPage>('home');
const selectedId = ref('hero');
const dragging = ref('');
const showPreview = ref(false);
const previewMode = ref<'desktop' | 'mobile'>('desktop');
const frame = ref<HTMLIFrameElement | null>(null);
const frameReady = ref(false);
const frameLoaded = ref(false);
const previewSample = ref('');
const previewError = ref('');
const blocks = computed(() => resolveSiteLayout(page.value, props.content));
const selected = computed(() => blocks.value.find(block => block.id === selectedId.value) || blocks.value[0]);
const fieldGroups = computed(() => {
  const groups = [
    { id: 'content', label: 'Тексты и содержимое', fields: [] as Array<{ key: string; label: string; initial: string }> },
    { id: 'actions', label: 'Кнопки и ссылки', fields: [] as Array<{ key: string; label: string; initial: string }> },
  ];
  for (const [key, [label, initial]] of Object.entries(selected.value?.fields || {})) groups[/(action|secondary|student|login|register|url)$/i.test(key) ? 1 : 0]!.fields.push({ key, label, initial });
  return groups.filter(group => group.fields.length);
});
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
function setMediaValue(key: string, field: 'alt' | 'focusX' | 'focusY', value: string | number) {
  if (props.disabled) return;
  const current = props.content.layouts[page.value]?.blocks || {};
  const item = current[selected.value.id];
  const mediaMeta = item?.mediaMeta || {};
  update({ blocks: { ...current, [selected.value.id]: { ...item, mediaMeta: { ...mediaMeta, [key]: { ...mediaMeta[key], [field]: value } } } } });
}
function mediaPosition(key: string) {
  const item = selected.value.mediaMeta[key];
  return `${item?.focusX ?? 50}% ${item?.focusY ?? 50}%`;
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
      <div class="sd-editor-preview-toolbar">
        <div role="group" aria-label="Ширина предпросмотра">
          <button type="button" class="sca-button sca-button--white" :aria-pressed="previewMode === 'desktop'" @click="previewMode = 'desktop'"><Monitor :size="17" /> Desktop · 1440</button>
          <button type="button" class="sca-button sca-button--white" :aria-pressed="previewMode === 'mobile'" @click="previewMode = 'mobile'"><Smartphone :size="17" /> Mobile · 390</button>
        </div>
        <small>Интерактивный черновик. Изменения видны здесь до сохранения, на сайте — после публикации.</small>
      </div>
      <p v-if="previewError || !frameReady" class="sca-help" role="status">{{ previewError || (frameLoaded ? 'Предпросмотр черновика для этой страницы недоступен.' : 'Загружаем страницу…') }}</p>
      <iframe v-if="previewPath" :key="page + ':' + previewPath" ref="frame" :src="previewPath" :class="previewMode" :style="{ width: previewMode === 'mobile' ? '390px' : '1440px', height: previewMode === 'mobile' ? '844px' : '940px' }" title="Предпросмотр страницы с черновиком" @load="frameLoaded = true" />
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
        <section v-for="group in fieldGroups" :key="group.id" class="sd-editor-field-group">
          <h4>{{ group.label }}</h4>
          <div class="sd-editor-form">
            <label v-for="field in group.fields" :key="field.key" class="sca-field">
              <span>{{ field.label }}</span>
              <textarea v-if="field.initial.length > 95 || field.initial.includes('\n') || ['body', 'note', 'story', 'places'].includes(field.key)" :value="selected.text[field.key]" maxlength="3000" rows="3" @input="setValue('text', field.key, ($event.target as HTMLTextAreaElement).value)" />
              <input v-else :value="selected.text[field.key]" maxlength="300" @input="setValue('text', field.key, ($event.target as HTMLInputElement).value)" />
            </label>
          </div>
        </section>
        <div v-if="Object.keys(selected.media).length" class="sd-editor-media">
          <article v-for="([label], key) in selected.media" :key="key" class="sd-editor-media-item">
            <AdminMediaPicker :label="label" :model-value="selected.images[key]" :api-base="apiBase" :token="token" :disabled="disabled" crop-preview :object-position="mediaPosition(key)" @update:model-value="setValue('images', key, $event)" />
            <details>
              <summary>Кадрирование и доступность</summary>
              <p class="sca-help">Фокус задаёт видимую часть изображения при обрезке. Укажите alt для содержательного изображения; для декоративного оставьте поле пустым.</p>
              <div class="sd-editor-media-settings">
                <label class="sca-field"><span>Alt: {{ label.toLowerCase() }}</span><input :value="selected.mediaMeta[key]?.alt || ''" maxlength="300" :disabled="disabled" placeholder="Что изображено" @input="setMediaValue(key, 'alt', ($event.target as HTMLInputElement).value)" /></label>
                <label class="sca-field"><span>Фокус по горизонтали <span class="sd-editor-focus-value">{{ selected.mediaMeta[key]?.focusX ?? 50 }}%</span></span><input type="range" min="0" max="100" step="1" :value="selected.mediaMeta[key]?.focusX ?? 50" :disabled="disabled" @input="setMediaValue(key, 'focusX', Number(($event.target as HTMLInputElement).value))" /></label>
                <label class="sca-field"><span>Фокус по вертикали <span class="sd-editor-focus-value">{{ selected.mediaMeta[key]?.focusY ?? 50 }}%</span></span><input type="range" min="0" max="100" step="1" :value="selected.mediaMeta[key]?.focusY ?? 50" :disabled="disabled" @input="setMediaValue(key, 'focusY', Number(($event.target as HTMLInputElement).value))" /></label>
              </div>
            </details>
          </article>
        </div>
        <slot name="additional" :page="page" :block="selected.id" />
        <button v-if="content.layouts[page]?.blocks?.[selected.id]" type="button" class="sca-button sca-button--white sd-editor-reset" @click="resetBlock">Вернуть исходное наполнение</button>
      </section>
    </div>
  </div>
</template>
