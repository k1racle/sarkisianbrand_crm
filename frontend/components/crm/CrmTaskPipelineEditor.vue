<script setup lang="ts">
import { Minus, Plus, X } from '@lucide/vue';
const props = defineProps<{ pipeline?: any; departments: any[] }>();
const emit = defineEmits<{ close: []; saved: [id: string] }>();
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
    <div v-for="(stage, index) in draft.stages" :key="stage.status" class="crm-task-pipeline-stage">
     <label class="crm-field">Тип этапа<select v-model="stage.status" class="crm-input" :aria-label="`Тип этапа ${index + 1}`"><option v-for="option in availableStages(stage.status)" :key="option.id" :value="option.id">{{ option.label }}</option></select></label>
     <label class="crm-field">Название<input v-model="stage.label" class="crm-input" required maxlength="60" :aria-label="`Название этапа ${index + 1}`" /></label>
     <button type="button" class="crm-button crm-button--icon crm-button--danger" :aria-label="`Удалить этап ${stage.label || index + 1}`" :disabled="busy" @click="draft.stages.splice(index, 1)"><Minus :size="18" /></button>
    </div>
    <p class="crm-inline-note">Можно добавить до шести этапов и задать свои названия. Этап с задачами удалить нельзя: сначала переместите их в другие этапы.</p>
   </fieldset>
   <footer class="crm-detail-footer"><button type="button" class="crm-button" :disabled="busy" @click="close">Отмена</button><button type="submit" class="crm-button crm-button--primary" :disabled="busy || !draft.stages.length">{{ busy ? 'Сохраняем…' : 'Сохранить воронку' }}</button></footer>
  </form>
 </div></Teleport>
</template>
