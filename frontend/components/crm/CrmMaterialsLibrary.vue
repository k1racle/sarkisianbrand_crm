<script setup lang="ts">
import { ArrowUpRight, Copy, Link2, Pencil, Plus, RefreshCw, Save, Trash2, X } from '@lucide/vue';
const config = useRuntimeConfig(), session = useWorkspaceSession();
const { can } = useWorkspaceAccess();
const writable = computed(() => can('crm.write'));
const items = ref<any[]>([]), loading = ref(false), busy = ref(false), error = ref(''), notice = ref('');
const selected = ref<any>(null), editorOpen = ref(false), linkFormOpen = ref(false), linkEditingId = ref('');
const projectDraft = reactive({ title: '', description: '' });
const linkDraft = reactive({ title: '', url: '', note: '' });
const projectBaseline = ref(''), linkBaseline = ref('');
function api(path: string, options: any = {}) { return $fetch<any>(`/crm/materials${path}`, { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${session.token.value}` }, timeout: 20000, ...options }); }
function message(exception: any) { return Array.isArray(exception?.data?.message) ? exception.data.message.join(' · ') : exception?.data?.message || 'Не удалось выполнить действие'; }
const date = (value: string) => new Date(value).toLocaleDateString('ru-RU');
const hasDraft = computed(() => JSON.stringify(projectDraft) !== projectBaseline.value || JSON.stringify(linkDraft) !== linkBaseline.value);
const { panel, keyboard } = useCatalogDialog(computed(() => editorOpen.value), closeEditor);
async function load() {
  loading.value = true; error.value = '';
  try { items.value = await api(''); }
  catch (exception) { error.value = message(exception); }
  finally { loading.value = false; }
}
function applyProject(project: any) {
  if (selected.value?.id === project.id) selected.value = project;
  const index = items.value.findIndex(row => row.id === project.id);
  if (index >= 0) items.value[index] = project; else items.value.unshift(project);
}
function openProject(project?: any) {
  selected.value = project ? JSON.parse(JSON.stringify(project)) : null;
  Object.assign(projectDraft, { title: project?.title || '', description: project?.description || '' });
  Object.assign(linkDraft, { title: '', url: '', note: '' });
  projectBaseline.value = JSON.stringify(projectDraft); linkBaseline.value = JSON.stringify(linkDraft);
  linkEditingId.value = ''; linkFormOpen.value = false; error.value = ''; notice.value = ''; editorOpen.value = true;
}
function closeEditor() {
  if (busy.value) return;
  if (hasDraft.value && !window.confirm('Закрыть без сохранения изменений?')) return;
  editorOpen.value = false; selected.value = null; linkFormOpen.value = false; linkEditingId.value = '';
}
async function saveProject() {
  if (!writable.value || busy.value || !projectDraft.title.trim()) return;
  busy.value = true; error.value = ''; notice.value = '';
  try {
    const project = await api(selected.value ? `/${selected.value.id}` : '', { method: selected.value ? 'PATCH' : 'POST', body: { title: projectDraft.title.trim(), description: projectDraft.description.trim() } });
    const id = selected.value?.id; applyProject(project); if (!id) openProject(project);
    projectDraft.title = project.title; projectDraft.description = project.description; projectBaseline.value = JSON.stringify(projectDraft);
    notice.value = 'Проект сохранён';
  } catch (exception) { error.value = message(exception); }
  finally { busy.value = false; }
}
async function removeProject() {
  if (!selected.value || busy.value || !window.confirm(`Удалить проект «${selected.value.title}» и все его ссылки?`)) return;
  busy.value = true; error.value = '';
  try { await api(`/${selected.value.id}`, { method: 'DELETE' }); items.value = items.value.filter(row => row.id !== selected.value.id); editorOpen.value = false; selected.value = null; }
  catch (exception) { error.value = message(exception); }
  finally { busy.value = false; }
}
function editLink(link?: any) {
  Object.assign(linkDraft, { title: link?.title || '', url: link?.url || '', note: link?.note || '' });
  linkEditingId.value = link?.id || ''; linkFormOpen.value = true; error.value = ''; linkBaseline.value = JSON.stringify(linkDraft);
}
async function saveLink() {
  if (!selected.value || busy.value || !linkDraft.title.trim() || !linkDraft.url.trim()) return;
  busy.value = true; error.value = '';
  try {
    const project = await api(`/${selected.value.id}/links${linkEditingId.value ? `/${linkEditingId.value}` : ''}`, { method: linkEditingId.value ? 'PATCH' : 'POST', body: { title: linkDraft.title.trim(), url: linkDraft.url.trim(), note: linkDraft.note.trim() } });
    applyProject(project); Object.assign(linkDraft, { title: '', url: '', note: '' }); linkEditingId.value = ''; linkFormOpen.value = false; linkBaseline.value = JSON.stringify(linkDraft); notice.value = 'Ссылка сохранена';
  } catch (exception) { error.value = message(exception); }
  finally { busy.value = false; }
}
async function removeLink(link: any) {
  if (busy.value || !window.confirm(`Удалить ссылку «${link.title}»?`)) return;
  busy.value = true; error.value = '';
  try { applyProject(await api(`/${selected.value.id}/links/${link.id}`, { method: 'DELETE' })); }
  catch (exception) { error.value = message(exception); }
  finally { busy.value = false; }
}
async function copyLink(url: string) {
  try { await navigator.clipboard.writeText(url); notice.value = 'Ссылка скопирована'; }
  catch { error.value = 'Не удалось скопировать ссылку автоматически'; }
}
onMounted(load);
</script>

<template>
  <section class="materials-library" aria-label="Материалы команды">
    <header class="materials-library__heading"><div><h2>Материалы</h2><p>Проекты с рабочими ссылками: документы, видео, инструкции и полезные ресурсы.</p></div><div class="crm-action-bar"><button class="crm-button" type="button" :disabled="loading" @click="load"><RefreshCw :size="16" />Обновить</button><button v-if="writable" class="crm-button crm-button--primary" type="button" @click="openProject()"><Plus :size="17" />Новый проект</button></div></header>
    <p v-if="error && !editorOpen" class="operation-error" role="alert">{{ error }}</p><p v-if="notice && !editorOpen" role="status">{{ notice }}</p>
    <p v-if="loading" role="status">Загружаем проекты…</p>
    <div v-else-if="!items.length" class="materials-library__empty"><Link2 :size="28" /><h3>Проектов пока нет</h3><p>Создайте первый проект и соберите полезные ссылки в одном месте.</p><button v-if="writable" class="crm-button crm-button--primary" type="button" @click="openProject()"><Plus :size="16" />Создать проект</button></div>
    <div v-else class="materials-library__grid">
      <article v-for="project in items" :key="project.id" class="material-project">
        <button class="material-project__open" type="button" @click="openProject(project)"><span class="material-project__icon"><Link2 :size="19" /></span><span><strong>{{ project.title }}</strong><small>{{ project.links.length }} {{ project.links.length === 1 ? 'ссылка' : 'ссылок' }}</small></span><ArrowUpRight :size="16" /></button>
        <p v-if="project.description">{{ project.description }}</p><p v-else class="material-project__muted">Описание не добавлено</p>
        <div class="material-project__links"><a v-for="link in project.links.slice(0, 3)" :key="link.id" :href="link.url" target="_blank" rel="noopener noreferrer">{{ link.title }}<ArrowUpRight :size="12" /></a><small v-if="project.links.length > 3">Ещё {{ project.links.length - 3 }}</small></div>
        <footer><span>{{ project.ownerName }}</span><time>{{ date(project.updatedAt) }}</time></footer>
      </article>
    </div>

    <div v-if="editorOpen" class="admin-dialog-backdrop crm-detail-backdrop" @click.self="closeEditor">
      <div ref="panel" class="admin-dialog admin-dialog--drawer crm-detail-card materials-editor" role="dialog" aria-modal="true" :aria-label="selected ? 'Проект материалов' : 'Новый проект'" tabindex="-1" @keydown="keyboard">
        <header><div><p>{{ selected ? 'ПРОЕКТ МАТЕРИАЛОВ' : 'НОВЫЙ ПРОЕКТ' }}</p><h2>{{ selected?.title || 'Новый проект' }}</h2></div><button class="crm-button crm-button--icon" type="button" aria-label="Закрыть проект" :disabled="busy" @click="closeEditor"><X :size="18" /></button></header>
        <div class="admin-dialog-body crm-detail-body crm-stack">
          <p v-if="error" class="operation-error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
          <label class="crm-field">Название проекта<input v-model="projectDraft.title" class="crm-input" maxlength="160" required :disabled="!writable || busy" placeholder="Например, съёмка новой коллекции" /></label>
          <label class="crm-field">Описание<textarea v-model="projectDraft.description" class="crm-input" rows="3" maxlength="2000" :disabled="!writable || busy" placeholder="Что находится внутри проекта и чем он поможет команде" /></label>
          <button v-if="writable" class="crm-button crm-button--primary" type="button" :disabled="busy || !projectDraft.title.trim()" @click="saveProject"><Save :size="16" />{{ selected ? 'Сохранить проект' : 'Создать проект' }}</button>
          <template v-if="selected">
            <section class="materials-editor__links"><header><div><h3>Ссылки · {{ selected.links.length }}</h3><p>Документы и ресурсы этого проекта.</p></div><button v-if="writable && !linkFormOpen" class="crm-button" type="button" @click="editLink()"><Plus :size="15" />Добавить ссылку</button></header>
              <form v-if="linkFormOpen" class="materials-link-form" @submit.prevent="saveLink"><label class="crm-field">Название<input v-model="linkDraft.title" class="crm-input" maxlength="200" required :disabled="busy" placeholder="Видеообзор, договор, инструкция" /></label><label class="crm-field">Ссылка<input v-model="linkDraft.url" class="crm-input" type="url" maxlength="2000" required :disabled="busy" placeholder="https://…" /></label><label class="crm-field">Комментарий <small class="crm-muted">необязательно</small><textarea v-model="linkDraft.note" class="crm-input" rows="2" maxlength="2000" :disabled="busy" /></label><div class="crm-action-bar"><button class="crm-button crm-button--primary" type="submit" :disabled="busy || !linkDraft.title.trim() || !linkDraft.url.trim()"><Save :size="15" />{{ linkEditingId ? 'Сохранить ссылку' : 'Добавить ссылку' }}</button><button class="crm-button" type="button" :disabled="busy" @click="linkFormOpen = false; linkEditingId = ''">Отмена</button></div></form>
              <p v-if="!selected.links.length && !linkFormOpen" class="material-project__muted">В проекте ещё нет ссылок.</p>
              <article v-for="link in selected.links" :key="link.id" class="materials-link-row"><div><a :href="link.url" target="_blank" rel="noopener noreferrer"><strong>{{ link.title }}</strong><ArrowUpRight :size="13" /></a><small>{{ link.url }}</small><p v-if="link.note">{{ link.note }}</p></div><div class="materials-link-row__actions"><button class="crm-icon-button" type="button" aria-label="Копировать ссылку" title="Копировать" @click="copyLink(link.url)"><Copy :size="15" /></button><button v-if="writable" class="crm-icon-button" type="button" aria-label="Изменить ссылку" title="Изменить" @click="editLink(link)"><Pencil :size="15" /></button><button v-if="writable" class="crm-icon-button" type="button" aria-label="Удалить ссылку" title="Удалить" @click="removeLink(link)"><Trash2 :size="15" /></button></div></article>
            </section>
            <button v-if="writable" class="crm-button crm-button--danger materials-editor__delete" type="button" :disabled="busy" @click="removeProject"><Trash2 :size="16" />Удалить проект</button>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.materials-library{min-width:0}.materials-library__heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:18px}.materials-library__heading h2{margin:0;font-size:20px}.materials-library__heading p{margin:6px 0 0;color:var(--crm-muted);font-size:12px;line-height:1.5}.materials-library__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.material-project{display:flex;flex-direction:column;min-width:0;padding:16px;border:1px solid var(--crm-line);border-radius:14px;background:var(--crm-surface);box-shadow:0 5px 16px rgb(32 48 75 / 4%)}.material-project__open{display:flex;align-items:center;gap:10px;padding:0;border:0;background:transparent;color:var(--crm-ink);text-align:left}.material-project__open>span:nth-child(2){display:grid;gap:4px;min-width:0;flex:1}.material-project__open strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.material-project__open small{color:var(--crm-muted);font-size:10px}.material-project__open>svg{flex:none;color:var(--crm-muted)}.material-project__icon{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:11px;background:var(--crm-tint);color:var(--crm-accent)}.material-project>p{margin:14px 0 10px;color:var(--crm-ink);font-size:12px;line-height:1.5;overflow-wrap:anywhere}.material-project__muted{color:var(--crm-muted)!important}.material-project__links{display:grid;gap:6px;min-height:30px;margin-top:auto}.material-project__links a{display:flex;align-items:center;gap:5px;overflow:hidden;color:var(--crm-accent);font-size:11px;text-decoration:none;text-overflow:ellipsis;white-space:nowrap}.material-project__links a svg{flex:none}.material-project__links small{color:var(--crm-muted);font-size:10px}.material-project>footer{display:flex;justify-content:space-between;gap:10px;margin-top:14px;padding-top:10px;border-top:1px solid var(--crm-line);color:var(--crm-muted);font-size:10px}.materials-library__empty{display:grid;justify-items:center;gap:10px;padding:56px 18px;border:1px dashed var(--crm-line);border-radius:14px;color:var(--crm-muted);text-align:center}.materials-library__empty h3{margin:0;color:var(--crm-ink);font-size:16px}.materials-library__empty p{margin:0 0 6px;font-size:12px}.materials-editor__links{display:grid;gap:12px;padding-top:18px;border-top:1px solid var(--crm-line)}.materials-editor__links>header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.materials-editor__links h3{margin:0;font-size:15px}.materials-editor__links header p{margin:4px 0 0;color:var(--crm-muted);font-size:11px}.materials-link-form{display:grid;gap:11px;padding:12px;border:1px solid var(--crm-line);border-radius:11px;background:var(--crm-bg)}.materials-link-row{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-top:1px solid var(--crm-line)}.materials-link-row>div:first-child{display:grid;gap:5px;min-width:0;flex:1}.materials-link-row a{display:inline-flex;align-items:center;gap:5px;color:var(--crm-accent);text-decoration:none}.materials-link-row a strong{font-size:12px;overflow-wrap:anywhere}.materials-link-row small{overflow:hidden;color:var(--crm-muted);font-size:10px;text-overflow:ellipsis;white-space:nowrap}.materials-link-row p{margin:0;font-size:11px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.materials-link-row__actions{display:flex;gap:2px;flex:none}.materials-link-row__actions .crm-icon-button{width:30px;height:30px;min-height:30px}.materials-editor__delete{justify-self:start}@media(max-width:640px){.materials-library__heading{align-items:flex-start;flex-direction:column}.materials-library__heading .crm-action-bar{width:100%}.materials-library__grid{grid-template-columns:1fr}.materials-editor__links>header{flex-direction:column}}
</style>
