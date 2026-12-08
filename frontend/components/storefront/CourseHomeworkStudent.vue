<script setup lang="ts">
const props = defineProps<{ courseId: string; lessonId: string; token: string }>();
const config = useRuntimeConfig();
const assignment = ref<any>(null), submission = ref<any>(null), form = reactive({ body: '', link: '' });
const loading = ref(false), busy = ref(false), error = ref(''), notice = ref('');
const statusNames: Record<string, string> = { SUBMITTED: 'Отправлено на проверку', ACCEPTED: 'Принято преподавателем', RETURNED: 'Нужно доработать' };
async function load() {
  loading.value = true; error.value = '';
  try {
    const result = await $fetch<any>(`/lms/my/${encodeURIComponent(props.courseId)}/lessons/${encodeURIComponent(props.lessonId)}/homework`, { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${props.token}` } });
    assignment.value = result.assignment; submission.value = result.submission;
    if (submission.value && submission.value.status !== 'ACCEPTED') Object.assign(form, { body: submission.value.body, link: submission.value.link || '' });
  } catch (e: any) { error.value = e?.data?.message || 'Не удалось загрузить задание'; }
  finally { loading.value = false; }
}
async function submit() {
  if (busy.value || !form.body.trim()) return;
  busy.value = true; error.value = ''; notice.value = '';
  try { submission.value = await $fetch<any>(`/lms/my/${encodeURIComponent(props.courseId)}/lessons/${encodeURIComponent(props.lessonId)}/homework`, { baseURL: config.public.apiBase, method: 'POST', headers: { Authorization: `Bearer ${props.token}` }, body: { body: form.body.trim(), link: form.link.trim() || undefined } }); notice.value = 'Ответ отправлен преподавателю'; }
  catch (e: any) { error.value = e?.data?.message || 'Не удалось отправить ответ'; }
  finally { busy.value = false; }
}
onMounted(load);
</script>
<template>
  <section v-if="assignment" class="site-course-homework" aria-label="Домашнее задание">
    <h3>Домашнее задание</h3><p class="site-course-text">{{ assignment.instructions }}</p><small v-if="assignment.dueAt">Срок: {{ new Date(assignment.dueAt).toLocaleString('ru-RU') }}</small>
    <p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
    <template v-if="submission"><p><strong>{{ statusNames[submission.status] || submission.status }}</strong></p><p v-if="submission.feedback">Комментарий преподавателя: {{ submission.feedback }}</p></template>
    <form v-if="submission?.status !== 'ACCEPTED'" class="site-course-homework-form" @submit.prevent="submit">
      <label>Ваш ответ<textarea v-model="form.body" rows="6" maxlength="10000" required :disabled="busy" /></label>
      <label>Ссылка на работу (необязательно)<input v-model="form.link" type="url" maxlength="2048" placeholder="https://…" :disabled="busy" /></label>
      <button class="site-courses-button" type="submit" :disabled="busy || !form.body.trim()">{{ busy ? 'Отправляем…' : submission ? 'Отправить новую версию' : 'Отправить на проверку' }}</button>
    </form>
  </section>
</template>
