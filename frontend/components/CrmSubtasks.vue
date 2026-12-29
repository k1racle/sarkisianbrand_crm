<script setup lang="ts">
import { GripVertical, ListChecks, Plus, X } from '@lucide/vue';
const props = defineProps<{ rows: any[]; busy: boolean; writable: boolean; description: string }>();
const title = defineModel<string>('title', { default: '' });
const comment = defineModel<string>('comment', { default: '' });
const emit = defineEmits<{ create: []; toggle: [task: any]; save: [task: any]; remove: [task: any]; reorder: [task: any, beforeId: string | null] }>();
const dragged = ref<any>(null);
function start(task: any, event: DragEvent) {
  if (props.busy || !props.writable) return event.preventDefault();
  dragged.value = task;
  if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', task.id); }
}
function drop(beforeId: string | null) {
  if (!dragged.value || props.busy || !props.writable || dragged.value.id === beforeId) return;
  emit('reorder', dragged.value, beforeId); dragged.value = null;
}
function moveByKeyboard(task: any, index: number, direction: number) {
  if (props.busy || !props.writable || index + direction < 0 || index + direction >= props.rows.length) return;
  emit('reorder', task, direction < 0 ? props.rows[index - 1].id : props.rows[index + 2]?.id || null);
}
</script>

<template>
  <section class="crm-detail-section">
    <h3 class="crm-icon-heading"><ListChecks :size="18" aria-hidden="true" /><span>Подзадачи · {{ rows.filter(row => row.completed).length }}/{{ rows.length }}</span></h3>
    <p class="crm-muted">{{ description }}</p>
    <p v-if="rows.length && writable" class="crm-muted">Название и комментарий сохраняются после выхода из поля. Порядок можно менять перетаскиванием или стрелками.</p>
    <p v-if="!rows.length" class="crm-muted">Разбейте работу на небольшие шаги. Каждый пункт остаётся внутри этой задачи.</p>
    <div v-for="(task, index) in rows" :key="task.id" class="crm-detail-subtask" :class="{ 'is-dragging': dragged?.id === task.id }" @dragover.prevent @drop.prevent="drop(task.id)">
      <button v-if="writable" type="button" class="crm-button crm-button--icon crm-subtask-drag" :draggable="!busy" :aria-label="`Переместить подзадачу: ${task.title}`" title="Перетащить или использовать стрелки вверх и вниз" :disabled="busy" @dragstart="start(task, $event)" @dragend="dragged = null" @keydown.up.prevent="moveByKeyboard(task, index, -1)" @keydown.down.prevent="moveByKeyboard(task, index, 1)"><GripVertical :size="18" /></button>
      <input class="crm-check" type="checkbox" :checked="task.completed" :disabled="busy || !writable" :aria-label="`Выполнено: ${task.title}`" @change="$emit('toggle', task)" />
      <div v-if="writable" class="crm-subtask-copy">
        <input v-model="task.title" class="crm-input" maxlength="200" :disabled="busy" :aria-label="`Название подзадачи ${index + 1}`" @change="$emit('save', task)" />
        <textarea v-model="task.comment" class="crm-input" rows="2" maxlength="2000" :disabled="busy" :aria-label="`Комментарий к подзадаче ${index + 1}`" placeholder="Комментарий к шагу (необязательно)" @change="$emit('save', task)" />
      </div>
      <div v-else class="crm-subtask-copy"><strong>{{ task.title }}</strong><small v-if="task.comment">{{ task.comment }}</small></div>
      <button v-if="writable" type="button" class="crm-button crm-button--icon" :disabled="busy" :aria-label="`Удалить подзадачу: ${task.title}`" @click="$emit('remove', task)"><X :size="17" /></button>
    </div>
    <div v-if="dragged" class="crm-subtask-drop-end" @dragover.prevent @drop.prevent="drop(null)">Отпустите, чтобы переместить в конец</div>
    <div v-if="writable" class="crm-detail-subtask-create">
      <label class="crm-field crm-detail-wide">Название подзадачи<input v-model="title" class="crm-input" maxlength="200" placeholder="Что нужно сделать?" :disabled="busy" @keydown.enter.prevent="$emit('create')" /></label>
      <label class="crm-field crm-detail-wide">Комментарий <small class="crm-muted">необязательно</small><textarea v-model="comment" class="crm-input" rows="2" maxlength="2000" placeholder="Уточнение, ссылка или ожидаемый результат" :disabled="busy" /></label>
      <button type="button" class="crm-button" :disabled="busy || !title.trim()" @click="$emit('create')"><Plus :size="16" />Добавить подзадачу</button>
    </div>
  </section>
</template>

<style scoped>
.crm-subtask-copy{display:grid;gap:7px;min-width:0;flex:1}.crm-subtask-copy textarea{resize:vertical}.crm-detail-subtask-create{align-items:end}.crm-detail-subtask-create>.crm-button{justify-self:start}
</style>
