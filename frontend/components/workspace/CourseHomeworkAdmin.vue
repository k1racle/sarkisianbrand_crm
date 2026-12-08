<script setup lang="ts">
const props = defineProps<{ lessonId: string; editable: boolean }>();
const session = useWorkspaceSession();
const assignment = ref<any>(null), submissions = ref<any[]>([]), form = reactive({ instructions: '', dueAt: '', isPublished: false, revision: undefined as number | undefined });
const loading = ref(false), busy = ref(false), error = ref(''), notice = ref('');
const statusNames: Record<string, string> = { SUBMITTED: 'На проверке', ACCEPTED: 'Принято', RETURNED: 'Возвращено на доработку' };
async function load() {
  loading.value = true; error.value = '';
  try {
    const [current, list] = await Promise.all([session.request(`/lms/admin/lessons/${props.lessonId}/homework`), session.request(`/lms/admin/lessons/${props.lessonId}/homework/submissions`)]);
    assignment.value = current; submissions.value = list.submissions || [];
    Object.assign(form, { instructions: current?.instructions || '', dueAt: current?.dueAt ? new Date(current.dueAt).toISOString().slice(0, 16) : '', isPublished: current?.isPublished || false, revision: current?.revision });
  } catch (e: any) { error.value = e?.data?.message || 'Не удалось загрузить задание'; }
  finally { loading.value = false; }
}
async function save() {
  if (busy.value || !form.instructions.trim()) return;
  busy.value = true; error.value = ''; notice.value = '';
  try { await session.request(`/lms/admin/lessons/${props.lessonId}/homework`, { method: 'PUT', body: { instructions: form.instructions.trim(), dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null, isPublished: form.isPublished, ...(form.revision ? { revision: form.revision } : {}) } }); notice.value = 'Задание сохранено'; await load(); }
  catch (e: any) { error.value = e?.data?.message || 'Не удалось сохранить задание'; }
  finally { busy.value = false; }
}
async function review(item: any, status: 'ACCEPTED' | 'RETURNED') {
  const feedback = window.prompt(status === 'ACCEPTED' ? 'Комментарий ученику (необязательно)' : 'Что нужно доработать?') || '';
  if (status === 'RETURNED' && !feedback.trim()) return;
  if (busy.value) return;
  busy.value = true; error.value = ''; notice.value = '';
  try { await session.request(`/lms/admin/homework/submissions/${item.id}`, { method: 'PATCH', body: { status, feedback: feedback.trim() || undefined, expectedRevision: item.revision } }); notice.value = status === 'ACCEPTED' ? 'Ответ принят' : 'Ответ возвращён ученику'; await load(); }
  catch (e: any) { error.value = e?.data?.message || 'Не удалось сохранить проверку'; }
  finally { busy.value = false; }
}
onMounted(load);
</script>
<template>
  <section class="course-module crm-surface course-homework-admin" aria-label="Домашнее задание">
    <header><div><h3>Домашнее задание</h3><p>Текст задания, ответы учеников и проверка преподавателем.</p></div></header>
    <p v-if="error" class="course-error" role="alert">{{ error }}</p><p v-if="notice" class="course-success" role="status">{{ notice }}</p>
    <p v-if="loading" class="course-hint">Загружаем задание…</p>
    <template v-else>
      <label>Текст задания<textarea v-model="form.instructions" class="crm-input" rows="5" maxlength="10000" :disabled="!editable || busy" /></label>
      <div class="course-form-grid"><label>Срок сдачи<input v-model="form.dueAt" class="crm-input" type="datetime-local" :disabled="!editable || busy" /></label><label class="course-check"><input v-model="form.isPublished" class="crm-check" type="checkbox" :disabled="!editable || busy" /> Задание опубликовано ученикам</label></div>
      <button class="crm-button" type="button" :disabled="!editable || busy || !form.instructions.trim()" @click="save">{{ busy ? 'Сохраняем…' : 'Сохранить задание' }}</button>
      <div v-if="submissions.length" class="course-homework-submissions"><h4>Ответы учеников</h4><article v-for="item in submissions" :key="item.id" class="course-homework-submission"><strong>{{ item.user?.name || 'Ученик' }} · {{ statusNames[item.status] || item.status }}</strong><small>{{ new Date(item.submittedAt).toLocaleString('ru-RU') }}</small><p>{{ item.body }}</p><a v-if="item.link" :href="item.link" target="_blank" rel="noopener noreferrer">Ссылка на работу</a><p v-if="item.feedback">Комментарий: {{ item.feedback }}</p><div v-if="editable && item.status !== 'ACCEPTED'" class="course-actions"><button class="crm-button" type="button" :disabled="busy" @click="review(item, 'ACCEPTED')">Принять</button><button class="crm-button" type="button" :disabled="busy" @click="review(item, 'RETURNED')">Вернуть на доработку</button></div></article></div>
      <p v-else-if="assignment" class="course-hint">Ответов пока нет.</p>
    </template>
  </section>
</template>
