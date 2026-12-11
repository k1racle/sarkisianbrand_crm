<script setup lang="ts">
import { GripVertical, Minus, Plus, X } from '@lucide/vue';
const props = defineProps<{ pipeline?: any; departments: any[]; pipelines?: any[] }>();
const emit = defineEmits<{ close: []; saved: [id: string]; reordered: [] }>();
const statusOptions = [
 { id: 'BACKLOG', label: 'Бэклог' },
 { id: 'TODO', label: 'К выполнению' },
 { id: 'IN_PROGRESS', label: 'В работе' },
 { id: 'REVIEW', label: 'Проверка' },
 { id: 'OVERDUE', label: 'Просрочено' },
 { id: 'DONE', label: 'Готово' },
];
const configuredLabels = props.pipeline?.labels && Object.keys(props.pipeline.labels).length ? props.pipeline.labels : props.pipeline ? Object.fromEntries(statusOptions.map(item => [item.id, item.label])) : {};
const draft = reactive({
 name: props.pipeline?.name || '',
 departmentId: props.pipeline?.departmentId || '',
 stages: Object.entries(configuredLabels).map(([status, label]) => ({ status, label: String(label) })),
});
const baseline = JSON.stringify(draft), busy = ref(false), error = ref('');
const config = useRuntimeConfig(), session = useWorkspaceSession();
const pipelineOrder = ref<any[]>([...(props.pipelines || [])]), draggedPipeline = ref(''), draggedStage = ref('');
watch(() => props.pipelines, value => { if (!draggedPipeline.value) pipelineOrder.value = [...(value || [])]; });
function discard() { return !busy.value && (JSON.stringify(draft) === baseline || window.confirm('Закрыть настройки без сохранения?')); }
function close() { if (discard()) emit('close'); }
const opened = ref(false);
const { panel, keyboard } = useCatalogDialog(computed(() => opened.value), close);
onMounted(() => { opened.value = true; });
onBeforeRouteLeave(discard);
function addStage() {
 const next = statusOptions.find(option => !draft.stages.some(stage => stage.status === option.id));
 if (next && draft.stages.length < statusOptions.length) draft.stages.push({ status: next.id, label: next.label });
}
function availableStages(current: string) {
 return statusOptions.filter(option => option.id === current || !draft.stages.some(stage => stage.status === option.id));
}
function startStage(stage: any, event: DragEvent) {
 if (busy.value) return event.preventDefault();
 draggedStage.value = stage.status;
 if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', stage.status); }
}
function moveStage(from: number, to: number) {
 if (busy.value || from < 0 || from >= draft.stages.length || to < 0 || to > draft.stages.length || from === to) return;
 const [stage] = draft.stages.splice(from, 1); draft.stages.splice(to, 0, stage);
}
function dropStage(index: number) {
 const from = draft.stages.findIndex(stage => stage.status === draggedStage.value);
 draggedStage.value = ''; moveStage(from, index);
}
async function movePipeline(from: number, to: number) {
 if (busy.value || from < 0 || from >= pipelineOrder.value.length || to < 0 || to > pipelineOrder.value.length || from === to) return;
 const previous = [...pipelineOrder.value], [pipeline] = pipelineOrder.value.splice(from, 1);
 pipelineOrder.value.splice(to, 0, pipeline); busy.value = true; error.value = '';
 try {
  await $fetch('/crm/task-pipelines/reorder', { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${session.token.value}` }, method: 'POST', body: { pipelineIds: pipelineOrder.value.map(item => item.id) } });
  emit('reordered');
 } catch (e: any) { pipelineOrder.value = previous; error.value = e?.data?.message || 'Не удалось сохранить порядок воронок'; }
 finally { busy.value = false; }
}
function startPipeline(pipeline: any, event: DragEvent) {
 if (busy.value) return event.preventDefault();
 draggedPipeline.value = pipeline.id;
 if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', pipeline.id); }
}
function dropPipeline(index: number) {
 const from = pipelineOrder.value.findIndex(item => item.id === draggedPipeline.value);
 draggedPipeline.value = ''; void movePipeline(from, index);
}
async function save() {
 if (busy.value || !draft.stages.length) return;
 busy.value = true; error.value = '';
 try {
  const result = await $fetch<any>(props.pipeline ? `/crm/task-pipelines/${props.pipeline.id}` : '/crm/task-pipelines', {
   baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${session.token.value}` }, method: props.pipeline ? 'PATCH' : 'POST',
   body: {
    name: draft.name,
    departmentId: draft.departmentId || null,
    labels: Object.fromEntries(draft.stages.map(stage => [stage.status, stage.label])),
    ...(props.pipeline ? { expectedVersion: props.pipeline.version } : {}),
   },
  });
  emit('saved', result.id);
 } catch (e: any) { error.value = e?.data?.message || 'Не удалось сохранить настройки'; }
 finally { busy.value = false; }
}
</script>
<template>
 <Teleport to="body"><div class="admin-dialog-backdrop crm-detail-backdrop" @click.self="close">
  <form ref="panel" class="admin-dialog admin-dialog--drawer crm-detail-card" role="dialog" aria-modal="true" aria-labelledby="task-pipeline-title" tabindex="-1" @keydown="keyboard" @submit.prevent="save">
   <header><h2 id="task-pipeline-title">{{ pipeline ? 'Настройки воронки' : 'Новая воронка задач' }}</h2><button type="button" class="crm-button crm-button--icon" aria-label="Закрыть настройки воронки" :disabled="busy" @click="close"><X :size="18" /></button></header>
   <fieldset class="admin-dialog-body crm-detail-body crm-stack ui-fieldset-reset" :disabled="busy">
    <p v-if="error" role="alert">{{ error }}</p>
    <label class="crm-field">Название воронки<input v-model="draft.name" class="crm-input" required maxlength="100" /></label>
    <label class="crm-field">Отдел<select aria-label="Отдел" v-model="draft.departmentId" class="crm-input" :disabled="pipeline?.id === '00000000-0000-4000-8000-000000000001'"><option value="">Все отделы</option><option v-for="department in departments" :key="department.id" :value="department.id">{{ department.name }}</option></select></label>
    <p class="crm-inline-note">Отдел помогает организовать работу. Доступ к задачам определяется правами сотрудников.</p>
    <div class="crm-task-pipeline-stages-heading"><h3>Этапы <small>{{ draft.stages.length }} / {{ statusOptions.length }}</small></h3><button type="button" class="crm-button crm-button--icon" aria-label="Добавить этап" title="Добавить этап" :disabled="busy || draft.stages.length >= statusOptions.length" @click="addStage"><Plus :size="18" /></button></div>
    <p v-if="!draft.stages.length" class="crm-inline-note">Добавьте первый этап через «+». Сохранить воронку без этапов нельзя.</p>
    <p v-else class="crm-inline-note">Перетаскивайте этапы за ручку или используйте стрелки вверх и вниз.</p>
    <div v-for="(stage, index) in draft.stages" :key="stage.status" class="crm-task-pipeline-stage" @dragover.prevent @drop.prevent="dropStage(index)">
     <button type="button" class="crm-button crm-button--icon crm-stage-drag" :draggable="!busy" :aria-label="`Переместить этап ${stage.label || index + 1}`" :disabled="busy" @dragstart="startStage(stage, $event)" @dragend="draggedStage = ''" @keydown.up.prevent="moveStage(index, index - 1)" @keydown.down.prevent="moveStage(index, index + 1)"><GripVertical :size="18" /></button>
     <label class="crm-field">Тип этапа<select v-model="stage.status" class="crm-input" :aria-label="`Тип этапа ${index + 1}`"><option v-for="option in availableStages(stage.status)" :key="option.id" :value="option.id">{{ option.label }}</option></select></label>
     <label class="crm-field">Название<input v-model="stage.label" class="crm-input" required maxlength="60" :aria-label="`Название этапа ${index + 1}`" /></label>
     <button type="button" class="crm-button crm-button--icon crm-button--danger" :aria-label="`Удалить этап ${stage.label || index + 1}`" :disabled="busy" @click="draft.stages.splice(index, 1)"><Minus :size="18" /></button>
    </div>
    <div v-if="draggedStage" class="crm-subtask-drop-end" @dragover.prevent @drop.prevent="dropStage(draft.stages.length)">Отпустите, чтобы переместить этап в конец</div>
    <p class="crm-inline-note">Можно добавить до шести этапов и задать свои названия. Этап с задачами удалить нельзя: сначала переместите их в другие этапы.</p>
    <section v-if="pipelineOrder.length" class="crm-pipeline-order" aria-label="Порядок воронок">
     <div class="crm-task-pipeline-stages-heading"><h3>Порядок воронок</h3></div>
     <p class="crm-inline-note">Перетаскивайте воронки за ручку или используйте стрелки. Новый порядок сохраняется сразу.</p>
     <div v-for="(item, index) in pipelineOrder" :key="item.id" class="crm-pipeline-order-row" @dragover.prevent @drop.prevent="dropPipeline(index)">
      <button type="button" class="crm-button crm-button--icon crm-pipeline-drag" :draggable="!busy" :aria-label="`Переместить воронку ${item.name}`" :disabled="busy" @dragstart="startPipeline(item, $event)" @dragend="draggedPipeline = ''" @keydown.up.prevent="movePipeline(index, index - 1)" @keydown.down.prevent="movePipeline(index, index + 1)"><GripVertical :size="18" /></button>
      <span><strong>{{ item.name }}</strong><small>{{ item.department?.name || 'Все отделы' }}</small></span>
     </div>
     <div v-if="draggedPipeline" class="crm-subtask-drop-end" @dragover.prevent @drop.prevent="dropPipeline(pipelineOrder.length)">Отпустите, чтобы переместить воронку в конец</div>
    </section>
   </fieldset>
   <footer class="crm-detail-footer"><button type="button" class="crm-button" :disabled="busy" @click="close">Отмена</button><button type="submit" class="crm-button crm-button--primary" :disabled="busy || !draft.stages.length">{{ busy ? 'Сохраняем…' : 'Сохранить воронку' }}</button></footer>
  </form>
 </div></Teleport>
</template>
