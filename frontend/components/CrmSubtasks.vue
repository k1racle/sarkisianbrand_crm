<script setup lang="ts">
import { GripVertical, ListChecks, MessageSquare, Plus, X } from '@lucide/vue';
const props = defineProps<{ rows: any[]; busy: boolean; writable: boolean; description: string }>();
const title = defineModel<string>('title', { default: '' });
const comment = defineModel<string>('comment', { default: '' });
const emit = defineEmits<{ create: []; toggle: [task: any]; save: [task: any]; remove: [task: any]; reorder: [task: any, beforeId: string | null] }>();
const dragged = ref<any>(null), expandedComments = ref<Set<string>>(new Set()), newCommentOpen = ref(false);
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
function toggleComment(id: string) {
  const next = new Set(expandedComments.value);
  if (next.has(id)) next.delete(id); else next.add(id);
  expandedComments.value = next;
}
</script>

<template>
  <section class="crm-detail-section">
    <h3 class="crm-icon-heading"><ListChecks :size="18" aria-hidden="true" /><span>Подзадачи · {{ rows.filter(row => row.completed).length }}/{{ rows.length }}</span></h3>
    <p class="crm-muted">{{ description }}</p>
    <p v-if="!rows.length" class="crm-muted">Разбейте работу на небольшие шаги. Каждый пункт остаётся внутри этой задачи.</p>
    <div v-for="(task, index) in rows" :key="task.id" class="crm-detail-subtask" :class="{ 'is-dragging': dragged?.id === task.id, 'is-readonly': !writable }" @dragover.prevent @drop.prevent="drop(task.id)">
      <button v-if="writable" type="button" class="crm-button crm-button--quiet crm-button--icon crm-subtask-drag" :draggable="!busy" :aria-label="`Переместить подзадачу: ${task.title}`" title="Перетащить или использовать стрелки вверх и вниз" :disabled="busy" @dragstart="start(task, $event)" @dragend="dragged = null" @keydown.up.prevent="moveByKeyboard(task, index, -1)" @keydown.down.prevent="moveByKeyboard(task, index, 1)"><GripVertical :size="14" /></button>
      <span class="crm-subtask-checkbox"><input class="crm-check" type="checkbox" :checked="task.completed" :disabled="busy || !writable" :aria-label="`Выполнено: ${task.title}`" @change="$emit('toggle', task)" /></span>
      <div v-if="writable" class="crm-subtask-copy">
        <input v-model="task.title" class="crm-input" maxlength="200" :disabled="busy" :aria-label="`Название подзадачи ${index + 1}`" @change="$emit('save', task)" />
        <button class="crm-subtask-comment-toggle" type="button" :aria-expanded="expandedComments.has(task.id)" @click="toggleComment(task.id)"><MessageSquare :size="13" /><span>{{ expandedComments.has(task.id) ? 'Скрыть комментарий' : task.comment || 'Добавить комментарий' }}</span></button>
        <textarea v-if="expandedComments.has(task.id)" v-model="task.comment" class="crm-input" rows="2" maxlength="2000" :disabled="busy" :aria-label="`Комментарий к подзадаче ${index + 1}`" placeholder="Комментарий к шагу (необязательно)" @change="$emit('save', task)" />
      </div>
      <div v-else class="crm-subtask-copy"><strong>{{ task.title }}</strong><small v-if="task.comment">{{ task.comment }}</small></div>
      <button v-if="writable" type="button" class="crm-button crm-button--quiet crm-button--icon crm-subtask-remove" :disabled="busy" :aria-label="`Удалить подзадачу: ${task.title}`" @click="$emit('remove', task)"><X :size="14" /></button>
    </div>
    <div v-if="dragged" class="crm-subtask-drop-end" @dragover.prevent @drop.prevent="drop(null)">Отпустите, чтобы переместить в конец</div>
    <div v-if="writable" class="crm-detail-subtask-create">
      <label class="crm-field crm-detail-wide">Название подзадачи<input v-model="title" class="crm-input" maxlength="200" placeholder="Что нужно сделать?" :disabled="busy" @keydown.enter.prevent="$emit('create')" /></label>
      <button v-if="!newCommentOpen" class="crm-subtask-comment-toggle" type="button" :aria-expanded="newCommentOpen" @click="newCommentOpen = true"><MessageSquare :size="13" /><span>Добавить комментарий</span></button>
      <label v-else class="crm-field crm-detail-wide">Комментарий <small class="crm-muted">необязательно</small><textarea v-model="comment" class="crm-input" rows="2" maxlength="2000" placeholder="Уточнение, ссылка или ожидаемый результат" :disabled="busy" /></label>
      <button type="button" class="crm-button" :disabled="busy || !title.trim()" @click="$emit('create')"><Plus :size="16" />Добавить подзадачу</button>
    </div>
  </section>
</template>

<style scoped>
.crm-detail-subtask{display:grid!important;grid-template-columns:28px minmax(0,1fr) 28px 28px;align-items:start!important;column-gap:12px!important;row-gap:4px!important;padding:8px 0!important}.crm-detail-subtask.is-readonly{grid-template-columns:28px minmax(0,1fr)}.crm-subtask-checkbox{display:grid;place-items:center;grid-column:1;grid-row:1;box-sizing:border-box;width:28px;height:36px;margin:0;padding:0}.crm-subtask-checkbox>.crm-check{position:relative!important;display:block!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;margin:0!important;padding:0!important}.crm-subtask-copy{display:grid;grid-column:2;grid-row:1;gap:4px;min-width:0}.crm-subtask-copy>.crm-input{min-height:36px!important;padding:6px 9px!important}.crm-subtask-copy textarea{resize:vertical}.crm-subtask-drag,.crm-subtask-remove{display:grid;place-items:center;width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;padding:4px!important;margin:4px 0 0!important;opacity:.55;pointer-events:auto;transition:opacity 120ms ease}.crm-subtask-drag{grid-column:3;grid-row:1;cursor:grab}.crm-subtask-drag:active{cursor:grabbing}.crm-subtask-remove{grid-column:4;grid-row:1}.crm-detail-subtask:hover :is(.crm-subtask-drag,.crm-subtask-remove),.crm-detail-subtask:focus-within :is(.crm-subtask-drag,.crm-subtask-remove){opacity:1}.crm-subtask-comment-toggle{display:inline-flex!important;align-items:center!important;justify-content:flex-start!important;justify-self:start!important;gap:5px!important;width:fit-content!important;max-width:100%!important;min-width:0!important;min-height:24px!important;padding:2px 0!important;margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:var(--crm-muted)!important;font-size:11px!important;font-weight:500!important;line-height:1.4!important;text-align:left!important;cursor:pointer}.crm-subtask-comment-toggle svg{flex:none}.crm-subtask-comment-toggle span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.crm-subtask-comment-toggle:hover{background:transparent!important;color:var(--crm-accent)!important}.crm-detail-subtask-create{align-items:end;gap:10px}.crm-detail-subtask-create>.crm-button{justify-self:start}@media(hover:none),(max-width:600px){.crm-subtask-drag,.crm-subtask-remove{opacity:1}}@media(prefers-reduced-motion:reduce){.crm-subtask-drag,.crm-subtask-remove{transition:none}}
</style>
