<script setup lang="ts">
import { BookmarkPlus, ChevronDown, Trash2, X } from '@lucide/vue';

type SavedView = { id: string; name: string; filters: Record<string, unknown> };
const props = defineProps<{ storageKey: string; current: Record<string, unknown> }>();
const emit = defineEmits<{ apply: [filters: Record<string, any>] }>();
const views = ref<SavedView[]>([]);
const selected = ref('');
const editor = ref(false), name = ref(''), error = ref('');
const key = computed(() => `sarkisian-crm-saved-views:v1:${props.storageKey}`);
function persist() { localStorage.setItem(key.value, JSON.stringify(views.value)); }
function selectView() {
  const view = views.value.find(item => item.id === selected.value);
  if (view) emit('apply', { ...view.filters });
}
function save() {
  const title = name.value.trim();
  if (!title) { error.value = 'Введите название представления'; return; }
  const view = { id:crypto.randomUUID(), name:title, filters:JSON.parse(JSON.stringify(props.current)) };
  views.value = [...views.value, view]; selected.value = view.id; persist();
  editor.value = false; name.value = ''; error.value = '';
}
function remove() {
  const view = views.value.find(item => item.id === selected.value);
  if (!view || !window.confirm(`Удалить представление «${view.name}»? Текущие фильтры останутся.`)) return;
  views.value = views.value.filter(item => item.id !== view.id); selected.value = ''; persist();
}
watch(() => props.current, current => {
  const view = views.value.find(item => item.id === selected.value);
  if (view && JSON.stringify(view.filters) !== JSON.stringify(current)) selected.value = '';
}, { deep:true });
onMounted(() => {
  try {
    const stored = JSON.parse(localStorage.getItem(key.value) || '[]');
    if (Array.isArray(stored)) views.value = stored.filter(item => typeof item?.id === 'string' && typeof item?.name === 'string' && item.name.trim() && item.filters && typeof item.filters === 'object' && !Array.isArray(item.filters)).slice(0, 30);
  } catch { views.value = []; }
});
</script>

<template>
  <section class="crm-saved-views" aria-label="Сохранённые представления">
    <label class="crm-saved-view-select"><span class="crm-visually-hidden">Сохранённое представление</span><BookmarkPlus :size="16" /><select v-model="selected" class="crm-input" aria-label="Сохранённое представление" @change="selectView"><option value="">Сохранённые представления</option><option v-for="view in views" :key="view.id" :value="view.id">{{ view.name }}</option></select><ChevronDown :size="15" aria-hidden="true" /></label>
    <button type="button" class="crm-button" :aria-expanded="editor" @click="editor = !editor; error = ''"><BookmarkPlus :size="16" /> Сохранить вид</button>
    <button v-if="selected" type="button" class="crm-icon-button crm-button--icon" aria-label="Удалить сохранённый вид" @click="remove"><Trash2 :size="16" /></button>
    <div v-if="editor" class="crm-saved-view-editor"><label><span>Название представления</span><input v-model="name" class="crm-input" maxlength="40" placeholder="Например: мои клиенты без заказов" @keydown.enter.prevent="save" /></label><button type="button" class="crm-button crm-button--primary" :disabled="!name.trim()" @click="save">Сохранить</button><button type="button" class="crm-icon-button crm-button--icon" aria-label="Отменить сохранение вида" @click="editor = false; name = ''; error = ''"><X :size="16" /></button></div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
  </section>
</template>
