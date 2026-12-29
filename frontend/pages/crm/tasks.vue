<script setup lang="ts">
import { crmTaskDraft } from '~/shared/crm-task-draft';
useHead({ title: 'Задачи — SARKISIAN CRM' });
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  GanttChartSquare,
  LayoutGrid,
  List,
  ListChecks,
  MessageSquare,
  UsersRound,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
  CornerDownRight,
  FileCheck2,
  FileText,
  ShieldAlert,
} from "@lucide/vue";
const config = useRuntimeConfig(),
  route = useRoute();
const router = useRouter();
const { uploadAttachment: uploadTaskFile, size: fileSize } = useCrmDrive();
const { token, user } = useWorkspaceSession();
const { openContextMenu } = useContextMenu();
const taskFilterKey = (owner: string) => `sarkisian-crm-task-filters:v1:${encodeURIComponent(owner)}`;
function readTaskFilters() {
 const fallback = { search: '', view: 'kanban', taskView: 'all', pipelineId: '', month: new Date() };
 if (!import.meta.client || !user.value?.id) return fallback;
 try {
  const stored = JSON.parse(localStorage.getItem(taskFilterKey(user.value.id)) || 'null');
  const storedMonth = new Date(stored?.month);
  return {
   search: typeof stored?.search === 'string' ? stored.search : '',
   view: ['kanban', 'gantt', 'calendar', 'list'].includes(stored?.view) ? stored.view : 'kanban',
   taskView: ['all', 'mine', 'overdue'].includes(stored?.taskView) ? stored.taskView : 'all',
   pipelineId: typeof stored?.pipelineId === 'string' ? stored.pipelineId : '',
   month: Number.isFinite(+storedMonth) ? storedMonth : new Date(),
  };
 } catch { return fallback; }
}
const initialTaskFilters = readTaskFilters();
const tasks = ref<any[]>([]),
  team = ref<any[]>([]),
  leads = ref<any[]>([]),
  loading = ref(true),
  view = ref(initialTaskFilters.view),
  search = ref(initialTaskFilters.search),
  selected = ref<any>(null),
  dialog = ref(false),
  automationOpen = ref(false),
  saving = ref(false),
  notice = ref(""),
  comment = ref(""),
  dragged = ref(""),
  month = ref(initialTaskFilters.month);
const error = ref("");
const selectedBaseline = ref("");
const cardTab = ref('general');
const {panel:taskPanel,keyboard:taskKeys}=useCatalogDialog(computed(()=>!!selected.value),()=>{closeTask(true);});
const {panel:createPanel,keyboard:createKeys}=useCatalogDialog(computed(()=>dialog.value),closeCreate);
const createBaseline = ref("");
const createFiles = ref<{ id: string; file: File; uploaded: boolean }[]>([]), createdTaskId = ref(''), createUploadId = ref(''), createUploadProgress = ref(0);
const subtaskTitle = ref(''), subtaskComment = ref(''), attachmentBusy = ref(false), commentLoading = ref(false);
const createKind = ref<'task' | 'memo'>('task'), memoApprovers = ref<string[]>([]), memoRequestKey = ref('');
const { can } = useWorkspaceAccess();
const writable = computed(() => can('crm.write'));
const cardDrag = useCrmCardDrag((id, status, beforeId) => reorderTask(id, status, beforeId));
const taskChildren = computed(() => selected.value?.checklist || []);
const memoRequest = ref<any>(null);
const selectedMemoId = computed(() => selected.value?.labels?.find((label: string) => label.startsWith('PARTNER_MEMO:'))?.slice('PARTNER_MEMO:'.length) || '');
const isMemoTask = (task: any) => Boolean(task?.labels?.some((label: string) => label.startsWith('PARTNER_MEMO:')));
const dirty = computed(() => !!selected.value && JSON.stringify(selected.value) !== selectedBaseline.value);
const createDirty = computed(() => dialog.value && (JSON.stringify(draft) !== createBaseline.value || createFiles.value.length > 0 || memoApprovers.value.length > 0));
const cloneTask = crmTaskDraft;
function openTask(task: any) {
  if (!task) return;
  if (!task || saving.value || !closeTask()) return;
  cardTab.value = 'general';
  selected.value = cloneTask(tasks.value.find(item => item.id === task.id) || task);
  selectedBaseline.value = JSON.stringify(selected.value);
  subtaskTitle.value = ''; subtaskComment.value = '';
  error.value = "";
}
watch(selectedMemoId, async id => {
  memoRequest.value = null;
  if (!id || !selected.value) return;
  try { memoRequest.value = await $fetch(`/partners/admin/workspace/memos/task/${selected.value.id}`, { baseURL: config.public.apiBase, headers: headers.value }); }
  catch (exception) { failure(exception); }
});
async function printSelectedMemo() {
  if (!selectedMemoId.value) return;
  try {
    const response = await fetch(`${config.public.apiBase}/partners/admin/workspace/memos/${selectedMemoId.value}/print`, { headers: headers.value });
    if (!response.ok) throw new Error('print');
    const html = await response.text(), popup = window.open('', '_blank');
    if (!popup) throw new Error('popup');
    popup.opener = null;
    popup.document.open(); popup.document.write(html); popup.document.close(); popup.focus();
  } catch { error.value = 'Не удалось открыть служебную записку. Разрешите всплывающие окна и повторите.'; }
}
async function signSelectedMemo() {
  if (!selected.value || !selectedMemoId.value || saving.value || !memoRequest.value?.canSign || !window.confirm('Подписать служебную записку и передать отправку на склад? Будут созданы заказ и резерв товаров.')) return;
  saving.value = true; error.value = '';
  try {
    await $fetch(`/partners/admin/workspace/memos/${selectedMemoId.value}/sign`, { baseURL: config.public.apiBase, headers: headers.value, method: 'POST' });
    const fresh = await $fetch<any>(`/crm/tasks/${selected.value.id}`, { baseURL: config.public.apiBase, headers: headers.value });
    commitTask(fresh); selected.value = cloneTask(fresh); selectedBaseline.value = JSON.stringify(fresh);
    memoRequest.value = await $fetch(`/partners/admin/workspace/memos/task/${selected.value.id}`, { baseURL: config.public.apiBase, headers: headers.value });
    await refreshRelated(); flash('Служебная записка подписана, отправка передана на склад');
  } catch (exception) { failure(exception); }
  finally { saving.value = false; }
}
function canDiscard() {
  return !saving.value && !attachmentBusy.value && (!(dirty.value || createDirty.value || comment.value.trim() || subtaskTitle.value.trim() || subtaskComment.value.trim()) || window.confirm("Отменить несохранённые изменения и текст комментария?"));
}
function closeTask(clearLink = false) {
  if (!canDiscard()) return false;
  selected.value = null; selectedBaseline.value = ""; comment.value = ""; subtaskTitle.value = ''; subtaskComment.value = '';
  if (clearLink && route.query.task) void router.replace({ query: { ...route.query, task: undefined, tab: undefined, notification: undefined } });
  return true;
}
function closeCreate() {
  if (!canDiscard()) return false;
  dialog.value = false; createFiles.value = []; createdTaskId.value = ''; createKind.value = 'task'; memoApprovers.value = []; memoRequestKey.value = '';
  return true;
}
function addCreateFiles(event: Event) {
 const input = event.target as HTMLInputElement;
 for (const file of Array.from(input.files || [])) createFiles.value.push({ id: crypto.randomUUID(), file: markRaw(file), uploaded: false });
 input.value = '';
}
function removeCreateFile(id: string) { createFiles.value = createFiles.value.filter(item => item.id !== id); }
function failure(exception: any) {
  error.value = Array.isArray(exception?.data?.message) ? exception.data.message.join(", ") : exception?.data?.message || "Не удалось выполнить действие. Изменения не сохранены — повторите попытку.";
}
function commitTask(task: any) {
  tasks.value = tasks.value.map(item => item.id === task.id ? JSON.parse(JSON.stringify(task)) : item);
}
onBeforeRouteLeave(() => canDiscard());
const draft = reactive<any>({
  title: "",
  description: "",
  participants: [],
  assignedToId: "",
  leadId: "",
  status: "TODO",
  priority: "MEDIUM",
  progress: 0,
  startDate: "",
  dueDate: "",
  estimateMinutes: 60,
  labels: "",
  reminderBeforeMinutes: 60,
});
const headers = computed(() => ({ Authorization: `Bearer ${token.value}` }));
const pipelineId = ref(initialTaskFilters.pipelineId || '00000000-0000-4000-8000-000000000001');
const pipelines = ref<any[]>([]), departments = ref<any[]>([]), canManagePipelines = ref(false);
const pipelineEditor = ref(false), editingPipeline = ref<any>(null);
const activePipeline = computed(() => pipelines.value.find(item => item.id === pipelineId.value));
const baseColumns = [
  { id: "BACKLOG", label: "Бэклог", color: "#8b8f98" },
  { id: "TODO", label: "К выполнению", color: "#4f7dcf" },
  { id: "IN_PROGRESS", label: "В работе", color: "#d58a35" },
  { id: "REVIEW", label: "Проверка", color: "#7f65c7" },
  { id: "OVERDUE", label: "Просрочено", color: "#bb5145" },
  { id: "DONE", label: "Готово", color: "#2d9568" },
];
function pipelineColumns(pipeline: any, currentStatus?: string) {
 const labels = pipeline?.labels && Object.keys(pipeline.labels).length ? pipeline.labels : Object.fromEntries(baseColumns.map(column => [column.id, column.label]));
 const order = pipeline?.stageOrder?.length ? pipeline.stageOrder : Object.keys(labels);
 const result = order.filter(id => Object.prototype.hasOwnProperty.call(labels, id)).flatMap(id => baseColumns.filter(column => column.id === id).map(column => ({ ...column, label: labels[id] || column.label })));
 if (currentStatus && !result.some(column => column.id === currentStatus)) result.push(...baseColumns.filter(column => column.id === currentStatus));
 return result;
}
const columns = computed(() => pipelineColumns(activePipeline.value));
const selectedColumns = computed(() => pipelineColumns(pipelines.value.find(item => item.id === selected.value?.pipelineId), selected.value?.status));
function editPipeline(create = false) { editingPipeline.value = create ? null : activePipeline.value; pipelineEditor.value = true; }
async function pipelineSaved(id: string) { pipelineEditor.value = false; pipelineId.value = id; await load(); flash('Воронка сохранена'); }
async function changePipeline(event: Event) {
 const input = event.target as HTMLSelectElement;
 if (!canDiscard()) { input.value = pipelineId.value; return; }
 selected.value = null; dialog.value = false; pipelineId.value = input.value; await load();
}
const priorityLabels: any = {
  LOW: "Низкий",
  MEDIUM: "Обычный",
  HIGH: "Высокий",
  CRITICAL: "Критичный",
};
const taskSavedView = ref(initialTaskFilters.taskView);
function matchesTaskView(task:any, view=taskSavedView.value) {
  if(view==='mine')return Boolean(user.value?.id) && (task.assignedToId===user.value?.id || (task.participants || []).some((p:any)=>(p.userId || p.user?.id)===user.value?.id));
  if(view==='overdue')return !['DONE','CANCELLED'].includes(task.status) && Boolean(task.dueDate) && new Date(task.dueDate).getTime()<Date.now();
  return true;
}
const taskSavedViews = computed(()=>[{id:'all',label:'Все задачи',count:tasks.value.length},{id:'mine',label:'Мои задачи',count:tasks.value.filter(t=>matchesTaskView(t,'mine')).length},{id:'overdue',label:'Просроченные',count:tasks.value.filter(t=>matchesTaskView(t,'overdue')).length}]);
const currentSavedView = computed(() => ({ search:search.value, taskView:taskSavedView.value, layout:view.value }));
function applySavedView(filters: Record<string, any>) {
  search.value = String(filters.search || ''); taskSavedView.value = ['mine','overdue'].includes(filters.taskView) ? filters.taskView : 'all';
  if (['kanban','list','gantt','calendar'].includes(filters.layout)) view.value = filters.layout;
}
watch([search, view, taskSavedView, pipelineId, month], () => {
 if (!import.meta.client || !user.value?.id) return;
 try { localStorage.setItem(taskFilterKey(user.value.id), JSON.stringify({ search:search.value, view:view.value, taskView:taskSavedView.value, pipelineId:pipelineId.value, month:month.value.toISOString() })); } catch { /* Filtering still works when storage is unavailable. */ }
});
function restoreTaskFilters() {
 const next = readTaskFilters();
 search.value = next.search; view.value = next.view; taskSavedView.value = next.taskView; month.value = next.month;
 pipelineId.value = next.pipelineId || '00000000-0000-4000-8000-000000000001';
}
watch(() => user.value?.id, (id, previous) => { if (id && id !== previous) restoreTaskFilters(); });
function resetTaskSearch(){search.value='';taskSavedView.value='all';}
const filtered = computed(() =>
  tasks.value.filter(task => matchesTaskView(task)).filter(
    (t) =>
      !search.value ||
      `${t.title} ${t.description || ""} ${person(t.assignedTo)} ${t.assignedTo?.email || ""} ${(t.participants || []).map((row: any) => person(row.user)).join(' ')}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
);
const boardTasks = computed(() => filtered.value.filter(task => search.value || !task.parentId));
const board = ref<HTMLElement | null>(null);
const { boardScrollLeft, boardScrollMax, syncBoardScroll } = useCrmBoardScroll(board, [() => columns.value.length, () => filtered.value.length]);
const monthLabel = computed(() =>
  month.value.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }),
);
const taskDayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const selectedTaskDay = ref(taskDayKey(new Date()));
const calendarDays = computed(() => {
  const y = month.value.getFullYear(),
    m = month.value.getMonth(),
    first = new Date(y, m, 1),
    offset = (first.getDay() + 6) % 7,
    total = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, i) => {
    const day = i - offset + 1;
    const date = new Date(y, m, day);
    return {
      date,
      inside: day >= 1 && day <= total,
      tasks: filtered.value.filter(
        (t) =>
          t.dueDate &&
          new Date(t.dueDate).toDateString() === date.toDateString(),
      ),
    };
  });
});
const ganttRange = computed(() => {
  const dates = filtered.value.flatMap((t) =>
    [t.startDate, t.dueDate]
      .filter(Boolean)
      .map((x: string) => new Date(x).getTime()),
  );
  const start = dates.length ? Math.min(...dates) : Date.now();
  const end = dates.length ? Math.max(...dates) : Date.now() + 30 * 864e5;
  return {
    start: new Date(start - 864e5),
    end: new Date(Math.max(end + 864e5, start + 14 * 864e5)),
  };
});
function ganttStyle(t: any) {
  const s = new Date(t.startDate || t.createdAt).getTime(),
    e = new Date(t.dueDate || t.startDate || t.createdAt).getTime() + 864e5,
    total = ganttRange.value.end.getTime() - ganttRange.value.start.getTime();
  return {
    left: `${Math.max(0, ((s - ganttRange.value.start.getTime()) / total) * 100)}%`,
    width: `${Math.max(2, ((e - s) / total) * 100)}%`,
  };
}
async function load() {
  loading.value = true;
  error.value = "";
  try {
    const settings = await $fetch<any>('/crm/task-pipelines', { baseURL: config.public.apiBase, headers: headers.value });
    pipelines.value = settings.pipelines; departments.value = settings.departments; canManagePipelines.value = settings.canManage;
    if (!pipelines.value.some(item => item.id === pipelineId.value)) pipelineId.value = pipelines.value[0]?.id || '';
    [tasks.value, team.value, leads.value] = await Promise.all([
      $fetch("/crm/tasks", {
        query: { pipelineId: pipelineId.value },
        baseURL: config.public.apiBase,
        headers: headers.value,
      }),
      $fetch<any[]>("/crm/team", {
        baseURL: config.public.apiBase,
        headers: headers.value,
      }),
      $fetch<any[]>("/crm/leads", {
        baseURL: config.public.apiBase,
        headers: headers.value,
      }),
    ]);
  } catch (exception: any) {
    failure(exception);
  } finally {
    loading.value = false;
  }
}
function flash(v: string) {
  notice.value = v;
  setTimeout(() => (notice.value = ""), 2300);
}
function person(u: any) {
  return (
    [u?.firstName, u?.lastName].filter(Boolean).join(" ") ||
    u?.email ||
    "Не назначен"
  );
}
function openCreate(seed: any = {}, kind: 'task' | 'memo' = 'task') {
  if (!writable.value || saving.value || !closeTask()) return;
  createFiles.value = []; createdTaskId.value = ''; createKind.value = kind;
  memoApprovers.value = []; memoRequestKey.value = kind === 'memo' ? crypto.randomUUID() : '';
  Object.assign(draft, {
    pipelineId: pipelineId.value,
    title: "",
    description: "",
    participants: [],
    assignedToId: team.value.some(member => member.id === user.value?.id) ? user.value!.id : team.value[0]?.id || "",
    leadId: "",
    status: columns.value[0]?.id || "TODO",
    priority: "MEDIUM",
    progress: 0,
    startDate: "",
    dueDate: "",
    estimateMinutes: 60,
    labels: "",
    reminderBeforeMinutes: 60,
    ...seed,
  });
  dialog.value = true;
  createBaseline.value = JSON.stringify(draft);
}
async function createTask() {
  if (!writable.value || saving.value) return;
  if (createKind.value === 'memo' && (!draft.assignedToId || !memoApprovers.value.length)) { error.value = 'Выберите исполнителя и хотя бы одного согласующего'; return; }
  saving.value = true;
  error.value = "";
  try {
    const memo = createKind.value === 'memo';
    const created = createdTaskId.value ? { id: createdTaskId.value } : await $fetch<any>(memo ? "/crm/tasks/memo" : "/crm/tasks", {
      baseURL: config.public.apiBase,
      method: "POST",
      headers: headers.value,
      body: memo ? {
        title: draft.title.trim(), description: draft.description.trim(), executorId: draft.assignedToId,
        approverIds: memoApprovers.value, priority: draft.priority,
        dueDate: draft.dueDate ? new Date(draft.dueDate).toISOString() : undefined,
        reminderBeforeMinutes: Number(draft.reminderBeforeMinutes), requestKey: memoRequestKey.value,
      } : {
        ...draft,
        participants: undefined,
        participantIds: draft.participants.map((row: any) => row.userId),
        assignedToId: draft.assignedToId || undefined,
        leadId: draft.leadId || undefined,
        startDate: draft.startDate
          ? new Date(draft.startDate).toISOString()
          : undefined,
        dueDate: draft.dueDate
          ? new Date(draft.dueDate).toISOString()
          : undefined,
        estimateMinutes: Number(draft.estimateMinutes || 0) || undefined,
        reminderBeforeMinutes: Number(draft.reminderBeforeMinutes),
        labels: String(draft.labels || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      },
    });
    createdTaskId.value = created.id;
    for (const item of createFiles.value) {
      if (item.uploaded) continue;
      createUploadId.value = item.id; createUploadProgress.value = 0;
      await uploadTaskFile(`tasks/${createdTaskId.value}/files`, item.file, value => { createUploadProgress.value = value; });
      item.uploaded = true;
    }
    createFiles.value = []; createdTaskId.value = ''; createUploadId.value = '';
    dialog.value = false;
    await load();
    flash(createKind.value === 'memo' ? "Служебная записка отправлена на согласование" : "Задача создана");
    createKind.value = 'task'; memoApprovers.value = []; memoRequestKey.value = '';
  } catch (exception: any) {
    failure(exception);
  } finally {
    saving.value = false;
  }
}
async function respondMemo(payload: { decision: 'APPROVED' | 'REJECTED'; reason: string }) {
  if (!selected.value?.memo || saving.value) return;
  if (dirty.value) { error.value = 'Сначала сохраните изменения в карточке, затем отправьте решение'; return; }
  saving.value = true; error.value = '';
  try {
    const fresh = await $fetch<any>(`/crm/tasks/${selected.value.id}/memo/respond`, { baseURL: config.public.apiBase, method: 'POST', headers: headers.value, body: { ...payload, version: selected.value.memo.version } });
    commitTask(fresh); selected.value = cloneTask(fresh); selectedBaseline.value = JSON.stringify(fresh);
    await refreshRelated(); selectedBaseline.value = JSON.stringify(selected.value); flash(payload.decision === 'APPROVED' ? 'Решение сохранено' : 'Служебная записка отклонена');
  } catch (exception) { failure(exception); }
  finally { saving.value = false; }
}
async function patchTask(id: string, body: any) {
  const updated = await $fetch<any>(`/crm/tasks/${id}`, {
    baseURL: config.public.apiBase,
    method: "PATCH",
    headers: headers.value,
    body,
  });
  commitTask(updated);
  return updated;
}
async function moveTask(id: string, status: string) {
  const moving = tasks.value.find(item => item.id === id);
  if (!writable.value || !id || saving.value || moving?.status === status || (status === 'DONE' && isMemoTask(moving)) || (moving?.memo && moving.memo.status !== 'APPROVED')) return;
  if (selected.value?.id === id && !canDiscard()) return;
  saving.value = true; error.value = "";
  try {
    const updated = await patchTask(id, { status });
    if (selected.value?.id === id) {
      selected.value = cloneTask(updated); selectedBaseline.value = JSON.stringify(selected.value); comment.value = "";
    }
    await refreshRelated();
    flash("Статус задачи изменён");
  } catch (exception: any) { failure(exception); }
  finally { saving.value = false; dragged.value = ""; }
}
async function refreshRelated() {
  try { tasks.value = await $fetch<any[]>('/crm/tasks', { baseURL: config.public.apiBase, headers: headers.value, query: { pipelineId: pipelineId.value } }); }
  catch { error.value = 'Изменения сохранены, но обновить список не удалось. Нажмите «Обновить».'; return; }
  const fresh = tasks.value.find(task => task.id === selected.value?.id);
  if (fresh && selected.value) {
    const baseline = JSON.parse(selectedBaseline.value);
    for (const field of ['checklist', 'memo', 'progress', '_count']) { selected.value[field] = fresh[field]; baseline[field] = fresh[field]; }
    if (baseline.status === 'DONE' && fresh.status !== 'DONE') { selected.value.status = fresh.status; baseline.status = fresh.status; }
    selectedBaseline.value = JSON.stringify(baseline);
  }
}
async function reorderTask(id: string, status: string, beforeId?: string) {
  if (!id || saving.value || !writable.value || id === beforeId) return;
  saving.value = true; error.value = '';
  try {
    const updated = await $fetch<any>(`/crm/tasks/${id}/move`, { baseURL: config.public.apiBase, headers: headers.value, method: 'POST', body: { status, beforeId } });
    commitTask(updated);
    await refreshRelated(); flash('Задача перемещена');
  } catch (e) { failure(e); } finally { saving.value = false; cardDrag.finish(); }
}
async function reorderSubtask(task: any, beforeId: string | null) {
 if (!task?.id || saving.value || !writable.value || task.id === beforeId) return;
 saving.value = true; error.value = '';
 try {
  await $fetch(`/crm/tasks/${selected.value.id}/checklist/${task.id}`, { baseURL: config.public.apiBase, headers: headers.value, method: 'PATCH', body: { beforeId } });
  await refreshRelated(); flash('Порядок подзадач изменён');
 } catch (e) { failure(e); } finally { saving.value = false; }
}
async function addSubtask() {
  if (!writable.value || !selected.value || saving.value || !subtaskTitle.value.trim()) return;
  saving.value = true; error.value = '';
  try {
    await $fetch(`/crm/tasks/${selected.value.id}/checklist`, { baseURL: config.public.apiBase, headers: headers.value, method: 'POST', body: { title: subtaskTitle.value.trim(), comment: subtaskComment.value.trim() } });
    subtaskTitle.value = ''; subtaskComment.value = ''; await refreshRelated(); flash('Подзадача добавлена в чек-лист');
  } catch (e) { failure(e); } finally { saving.value = false; }
}
async function toggleSubtask(task: any) {
  if (!writable.value || saving.value) return; saving.value = true; error.value = '';
  try { await $fetch(`/crm/tasks/${selected.value.id}/checklist/${task.id}`, { baseURL: config.public.apiBase, headers: headers.value, method: 'PATCH', body: { completed: !task.completed } }); await refreshRelated(); }
  catch (e) { failure(e); } finally { saving.value = false; }
}
async function saveSubtask(task: any) {
  if (!writable.value || saving.value || !task.title.trim()) return;
  saving.value = true; error.value = '';
  try { await $fetch(`/crm/tasks/${selected.value.id}/checklist/${task.id}`, { baseURL: config.public.apiBase, headers: headers.value, method: 'PATCH', body: { title: task.title.trim(), comment: task.comment.trim() } }); await refreshRelated(); flash('Подзадача сохранена'); }
  catch (e) { failure(e); } finally { saving.value = false; }
}
async function removeSubtask(task: any) {
  if (!writable.value || saving.value || !window.confirm(`Удалить подзадачу «${task.title}»?`)) return;
  saving.value = true; error.value = '';
  try { await $fetch(`/crm/tasks/${selected.value.id}/checklist/${task.id}`, { baseURL: config.public.apiBase, headers: headers.value, method: 'DELETE' }); await refreshRelated(); flash('Подзадача удалена'); }
  catch (e) { failure(e); } finally { saving.value = false; }
}
async function moreComments() {
  if (!selected.value || commentLoading.value) return;
  const id = selected.value.id; commentLoading.value = true;
  try {
    const rows = await $fetch<any[]>(`/crm/tasks/${id}/comments`, { baseURL: config.public.apiBase, headers: headers.value, query: { before: selected.value.comments?.at(-1)?.id } });
    if (selected.value?.id !== id) return;
    const baseline = JSON.parse(selectedBaseline.value);
    for (const target of [selected.value, baseline]) target.comments = [...(target.comments || []), ...rows.filter(row => !target.comments?.some((old: any) => old.id === row.id))];
    selectedBaseline.value = JSON.stringify(baseline);
  } catch (e) { failure(e); } finally { commentLoading.value = false; }
}
async function saveSelected() {
  if (!writable.value || !selected.value || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    const updated = await $fetch<any>(`/crm/tasks/${selected.value.id}`, {
      baseURL: config.public.apiBase,
      method: "PATCH",
      headers: headers.value,
      body: {
        title: selected.value.title,
        pipelineId: selected.value.pipelineId,
        description: selected.value.description || undefined,
        assignedToId: selected.value.assignedToId,
        status: selected.value.status,
        priority: selected.value.priority,
        progress: Number(selected.value.progress || 0),
        startDate: selected.value.startDate
          ? new Date(selected.value.startDate).toISOString()
          : undefined,
        dueDate: selected.value.dueDate
          ? new Date(selected.value.dueDate).toISOString()
          : undefined,
        estimateMinutes:
          Number(selected.value.estimateMinutes || 0) || undefined,
        leadId: selected.value.leadId || undefined,
        labels: selected.value.labels || [],
      },
    });
    commitTask(updated);
    selected.value = cloneTask(updated);
    selectedBaseline.value = JSON.stringify(selected.value);
    flash("Задача сохранена");
    await refreshRelated();
    return true;
  } catch (exception: any) { failure(exception); return false; }
  finally {
    saving.value = false;
  }
}
async function completeSelected() {
 if (!selected.value || saving.value || taskChildren.value.some(task => !task.completed)) return;
 if (dirty.value && !await saveSelected()) return;
 await moveTask(selected.value.id, 'DONE');
}
async function archiveTask(item: any) {
  if (!writable.value || saving.value || (selected.value?.id === item.id && !canDiscard())) return;
  saving.value = true; error.value = "";
  try {
    await $fetch(`/crm/tasks/${item.id}`, {
    baseURL: config.public.apiBase,
    method: "DELETE",
    headers: headers.value,
  });
    tasks.value = tasks.value.filter(task => task.id !== item.id);
    if (selected.value?.id === item.id) { selected.value = null; selectedBaseline.value = ""; comment.value = ""; }
    flash("Задача перенесена в архив");
    await refreshRelated();
  } catch (exception: any) { failure(exception); }
  finally { saving.value = false; }
}
function requestArchiveTask(item: any) {
  if (writable.value && !saving.value && window.confirm("Перенести задачу в архив?")) void archiveTask(item);
}
function updateParticipants(rows: any[]) {
  if (!selected.value) return;
  const baseline = JSON.parse(selectedBaseline.value);
  selected.value.participants = rows; baseline.participants = rows;
  selectedBaseline.value = JSON.stringify(baseline);
  const task = tasks.value.find(item => item.id === selected.value.id);
  if (task) commitTask({ ...task, participants: rows });
}
async function addComment(mentionIds: string[] = []) {
  if (!writable.value || !selected.value || !comment.value.trim() || saving.value) return;
  const id = selected.value.id;
  saving.value = true; error.value = "";
  try {
    const created = await $fetch<any>(`/crm/tasks/${id}/comments`, {
    baseURL: config.public.apiBase,
    method: "POST",
    headers: headers.value,
    body: { body: comment.value, mentionIds },
  });
    comment.value = "";
    if (created.participants) updateParticipants(created.participants);
    const task = tasks.value.find(item => item.id === id);
    if (task) commitTask({ ...task, comments: [created, ...(task.comments || [])], _count: { ...task._count, comments: Number(task._count?.comments || 0) + 1 } });
    const baseline = JSON.parse(selectedBaseline.value);
    for (const target of [selected.value, baseline]) {
      target.comments = [created, ...(target.comments || [])];
      target._count = { ...target._count, comments: Number(target._count?.comments || 0) + 1 };
    }
    selectedBaseline.value = JSON.stringify(baseline);
    flash("Комментарий добавлен");
  } catch (exception: any) { failure(exception); }
  finally { saving.value = false; }
}
function menu(e: MouseEvent, t: any) {
  openContextMenu(
    e,
    t.title,
    [
      {
        label: "Открыть задачу",
        icon: "open",
        action: () => openTask(t),
      },
      ...(writable.value && !isMemoTask(t) && (!t.memo || t.memo.status === 'APPROVED') ? [{
        label: "Отметить выполненной",
        icon: "status" as const,
        action: () => moveTask(t.id, "DONE"),
      },
      {
        label: "Перенести в архив",
        icon: "archive" as const,
        danger: true,
        separator: true,
        confirm: `Архивировать задачу «${t.title}»?`,
        action: () => archiveTask(t),
      }] : []),
    ],
    person(t.assignedTo),
  );
}
function shiftMonth(n: number) {
  month.value = new Date(
    month.value.getFullYear(),
    month.value.getMonth() + n,
    1,
  );
}
let notificationTaskVersion = 0;
watch(() => [route.query.task, route.query.tab, route.query.notification], async ([id]) => {
  const version = ++notificationTaskVersion, identity = token.value;
  if (typeof id !== 'string' || !id || !closeTask()) return;
  try {
    const task = await $fetch<any>(`/crm/tasks/${encodeURIComponent(id)}`, { baseURL: config.public.apiBase, headers: headers.value });
    if (version !== notificationTaskVersion || identity !== token.value) return;
    pipelineId.value = task.pipelineId; await load();
    if (version === notificationTaskVersion && identity === token.value) { openTask(task); if (route.query.tab === 'comments') cardTab.value = 'comments'; }
  } catch (e) { if (version === notificationTaskVersion && identity === token.value) failure(e); }
});
onBeforeUnmount(() => { ++notificationTaskVersion; });
onMounted(async () => {
  restoreTaskFilters();
  let linkedTask: any = null;
  if (route.query.task) {
    try { const task = await $fetch<any>(`/crm/tasks/${encodeURIComponent(String(route.query.task))}`, { baseURL: config.public.apiBase, headers: headers.value }); linkedTask = task; pipelineId.value = task.pipelineId; }
    catch (e) { failure(e); loading.value = false; return; }
  }
  await load();
  if (route.query.lead) openCreate({ leadId: String(route.query.lead) });
  else if (route.query.create) openCreate();
  else if (route.query.task) {
    openTask(linkedTask || tasks.value.find((item) => item.id === String(route.query.task)));
    if (route.query.tab === 'comments') cardTab.value = 'comments';
  }
});
</script>
<template>
  <main data-v-ui-acc13851dfa0 class="tasks-page crm-standard crm-operational-page crm-ops-tasks crm-task-layout">
    <div data-v-ui-acc13851dfa0 v-if="error" class="operation-error" role="alert">{{ error }} <button class="crm-button" data-v-ui-acc13851dfa0 v-if="!selected && !dialog" :disabled="loading || saving" @click="load">Повторить загрузку</button></div>
    <WorkspaceLoading
      v-if="loading"
      label="Загружаем задачи команды"
    /><template v-else
      ><header data-v-ui-acc13851dfa0 class="page-head crm-page-header">
        <div data-v-ui-acc13851dfa0>
          <h1 data-v-ui-acc13851dfa0>Задачи</h1>
        </div>
        <div data-v-ui-acc13851dfa0>
          <button v-if="writable" data-v-ui-acc13851dfa0 class="light crm-button" @click="automationOpen = true">
            <Sparkles data-v-ui-acc13851dfa0 :size="16" />Автоматизация
          </button>
          <button data-v-ui-acc13851dfa0 class="light crm-button crm-button--refresh" :disabled="saving" @click="load">
            <RefreshCw data-v-ui-acc13851dfa0 :size="16" />Обновить</button
          ><button v-if="writable" class="light crm-button" data-v-ui-acc13851dfa0 @click="openCreate({}, 'memo')"><FileText :size="16" />Создать служебку</button>
          <button v-if="writable" class="crm-button crm-button--primary" data-v-ui-acc13851dfa0 @click="openCreate(view==='calendar'?{dueDate:selectedTaskDay}:{})">
            <Plus data-v-ui-acc13851dfa0 :size="16" />Новая задача
          </button>
        </div>
      </header>
      <div class="crm-task-controls">
        <div class="crm-task-viewbar">
          <nav class="crm-ops-views" aria-label="Представления задач"><button v-for="item in taskSavedViews" :key="item.id" class="crm-button crm-button--quiet" :aria-pressed="taskSavedView===item.id" @click="taskSavedView=item.id">{{ item.label }}<span>{{ item.count }}</span></button></nav>
          <CrmSavedViews :storage-key="`tasks:${user?.id || 'unknown'}`" :current="currentSavedView" @apply="applySavedView" />
        </div>
        <div class="crm-task-filterbar">
          <section class="crm-toolbar crm-task-pipeline-toolbar" aria-label="Воронки задач">
            <label class="crm-field"><span class="wn-sr-only">Воронка задач</span><select aria-label="Воронка задач" class="crm-input" :value="pipelineId" :disabled="saving" @change="changePipeline"><option v-for="pipeline in pipelines" :key="pipeline.id" :value="pipeline.id">{{ pipeline.name }}{{ pipeline.department ? ` · ${pipeline.department.name}` : '' }}</option></select></label>
            <button v-if="canManagePipelines" class="crm-button" :disabled="saving" @click="editPipeline()">Статусы</button>
            <button v-if="canManagePipelines" class="crm-button crm-button--icon" :disabled="saving" aria-label="Новая воронка" title="Новая воронка" @click="editPipeline(true)"><Plus :size="16" /></button>
          </section>
          <section data-v-ui-acc13851dfa0 class="toolbar crm-toolbar">
            <label class="crm-input-group" data-v-ui-acc13851dfa0><Search data-v-ui-acc13851dfa0 :size="15" /><input class="crm-input" data-v-ui-acc13851dfa0 id="task-query" aria-label="Поиск задач" v-model="search" placeholder="Найти задачу или сотрудника" /></label>
            <select class="crm-input crm-task-view-select" v-model="view" aria-label="Вид задач"><option value="kanban">Канбан</option><option value="gantt">Гант</option><option value="calendar">Календарь</option><option value="list">Список</option></select>
          </section>
        </div>
      </div>
      <div v-if="!error" class="crm-ops-result"><span role="status">Найдено задач: {{ filtered.length }}</span><button v-if="search || taskSavedView!=='all'" class="crm-button crm-button--text" @click="resetTaskSearch">Сбросить фильтры</button></div>
      <div v-if="view === 'kanban' && !error && filtered.length" class="crm-board-scroll-top"><input v-model.number="boardScrollLeft" class="crm-board-scroll-range" type="range" min="0" :max="Math.max(1, boardScrollMax)" step="1" :disabled="boardScrollMax === 0" aria-label="Горизонтальная прокрутка колонок задач" @input="syncBoardScroll('top')" /></div>
      <section v-if="!error && !filtered.length" class="crm-ops-empty" aria-label="Нет подходящих задач"><ListChecks :size="28" /><h2>{{ search || taskSavedView!=='all'?'Задачи не найдены':'Запланируйте работу команды' }}</h2><p>{{ search || taskSavedView!=='all'?'Измените запрос или выберите другое представление.':'Создайте задачу, назначьте ответственного и укажите срок.' }}</p><button v-if="search || taskSavedView!=='all'" class="crm-button" @click="resetTaskSearch">Показать все задачи</button><button v-else-if="writable" class="crm-button crm-button--primary" @click="openCreate()">Создать задачу</button></section>
      <section data-v-ui-acc13851dfa0 v-if="view === 'kanban'" v-show="!error" ref="board" class="kanban crm-board" @scroll.passive="syncBoardScroll('board')">
        <article class="crm-board-column crm-surface" data-v-ui-acc13851dfa0
          v-for="col in columns"
          :key="col.id"
          :data-crm-drop="col.id"
          :class="{ 'is-drop-target': cardDrag.over.value === col.id }"
          @dragover.prevent
          @drop.prevent="reorderTask(cardDrag.active.value, col.id)"
        >
          <header data-v-ui-acc13851dfa0>
            <i data-v-ui-acc13851dfa0 :style="{ background: col.color }"></i><b data-v-ui-acc13851dfa0>{{ col.label }}</b
            ><span data-v-ui-acc13851dfa0>{{
              boardTasks.filter((t) => t.status === col.id).length
            }}</span>
          </header>
          <div data-v-ui-acc13851dfa0>
            <div data-v-ui-acc13851dfa0
              v-for="t in boardTasks.filter((t) => t.status === col.id)"
              :key="t.id"
              class="task-card crm-item-card crm-card-action"
              :class="{ 'crm-card-lifted': cardDrag.active.value === t.id }"
              :draggable="!saving && writable && (!t.memo || t.memo.status === 'APPROVED')"
              :data-crm-card="t.id"
              @dragstart="cardDrag.start($event, t.id)"
              @dragend="cardDrag.finish"
              @touchstart.passive="!saving && writable && cardDrag.touchStart($event, t.id)"
              @drop.prevent.stop="reorderTask(cardDrag.active.value, col.id, t.id)"
              role="button" tabindex="0"
              @keydown.enter="openTask(t)"
              @keydown.space.prevent="openTask(t)"
              @click="cardDrag.allowClick() && openTask(t)"
              @contextmenu.prevent="menu($event, t)"
            >
              <div data-v-ui-acc13851dfa0>
                <em data-v-ui-acc13851dfa0 :class="t.priority.toLowerCase()">{{
                  priorityLabels[t.priority]
                }}</em
                ><small data-v-ui-acc13851dfa0>{{ t.progress }}%</small>
              </div>
              <h3 data-v-ui-acc13851dfa0>{{ t.title }}</h3>
              <progress class="crm-task-progress" :value="t.progress" max="100" :aria-label="`Выполнено ${t.progress}%`" />
              <small v-if="t.checklist?.length" class="crm-task-summary"><ListChecks :size="14" />{{ t.checklist.filter((c: any) => c.completed).length }}/{{ t.checklist.length }} подзадач</small>
              <p data-v-ui-acc13851dfa0 v-if="t.lead">
                Сделка: {{ t.lead.title || t.lead.contactName }}
              </p>
              <footer data-v-ui-acc13851dfa0>
                <span data-v-ui-acc13851dfa0>{{ person(t.assignedTo).slice(0, 1) }}</span
                ><time data-v-ui-acc13851dfa0 :class="{ late: t.status === 'OVERDUE' }"
                  ><Clock3 data-v-ui-acc13851dfa0 :size="12" />{{
                    t.dueDate
                      ? new Date(t.dueDate).toLocaleDateString("ru-RU")
                      : "Без срока"
                  }}</time
                >
              </footer>
              <small v-if="t._count?.comments" class="crm-task-summary"><MessageSquare :size="14" />{{ t._count.comments }} комм.</small>
              <small v-if="t.participants?.length" class="crm-task-summary"><UsersRound :size="14" />Участники: {{ t.participants.length }}</small>
            </div>
            <button v-if="writable" data-v-ui-acc13851dfa0 class="add crm-button" @click="openCreate({ status: col.id })">
              <Plus data-v-ui-acc13851dfa0 :size="13" />Добавить
            </button>
          </div>
        </article>
      </section>
      <section data-v-ui-acc13851dfa0 v-else-if="view === 'gantt'" v-show="!error" class="gantt panel crm-surface">
        <header data-v-ui-acc13851dfa0>
          <span data-v-ui-acc13851dfa0>Задача и ответственный</span
          ><b data-v-ui-acc13851dfa0
            >{{ ganttRange.start.toLocaleDateString("ru-RU") }} —
            {{ ganttRange.end.toLocaleDateString("ru-RU") }}</b
          >
        </header>
        <div data-v-ui-acc13851dfa0 v-for="t in filtered" class="gantt-row crm-card-action" role="button" tabindex="0" @keydown.enter.self="openTask(t)" @keydown.space.self.prevent="openTask(t)" @click="openTask(t)">
          <span data-v-ui-acc13851dfa0
            ><strong data-v-ui-acc13851dfa0>{{ t.title }}</strong
            ><small data-v-ui-acc13851dfa0>{{ person(t.assignedTo) }}</small></span
          >
          <div data-v-ui-acc13851dfa0>
            <i data-v-ui-acc13851dfa0 :style="ganttStyle(t)" :class="t.status.toLowerCase()"
              >{{ t.progress }}%</i
            >
          </div>
        </div>
      </section>
      <section data-v-ui-acc13851dfa0 v-else-if="view === 'calendar'" v-show="!error" class="calendar panel crm-surface">
        <header data-v-ui-acc13851dfa0>
          <button class="crm-button crm-button--icon" aria-label="Предыдущий месяц" data-v-ui-acc13851dfa0 @click="shiftMonth(-1)"><ChevronLeft data-v-ui-acc13851dfa0 :size="16" /></button>
          <h2 data-v-ui-acc13851dfa0>{{ monthLabel }}</h2>
          <button class="crm-button crm-button--icon" aria-label="Следующий месяц" data-v-ui-acc13851dfa0 @click="shiftMonth(1)"><ChevronRight data-v-ui-acc13851dfa0 :size="16" /></button>
        </header>
        <div data-v-ui-acc13851dfa0 class="week">
          <b data-v-ui-acc13851dfa0 v-for="d in ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']">{{ d }}</b>
        </div>
        <div data-v-ui-acc13851dfa0 class="calendar-grid">
          <article data-v-ui-acc13851dfa0
            v-for="day in calendarDays"
            :key="taskDayKey(day.date)"
            :class="{
              outside: !day.inside,
              today: day.date.toDateString() === new Date().toDateString(),
              'is-selected': selectedTaskDay === taskDayKey(day.date),
            }"
          >
            <header class="task-calendar-day-head"><button type="button" class="task-calendar-day-number crm-button crm-button--text" :aria-pressed="selectedTaskDay===taskDayKey(day.date)" :aria-label="'Выбрать '+day.date.toLocaleDateString('ru-RU')" @click="selectedTaskDay=taskDayKey(day.date)"><time>{{ day.date.getDate() }}</time></button><button v-if="writable" type="button" class="crm-button crm-button--icon task-calendar-add" :aria-label="'Создать задачу на '+day.date.toLocaleDateString('ru-RU')" @click="openCreate({dueDate:taskDayKey(day.date)})"><Plus :size="13" /></button></header>
            <button class="crm-button" data-v-ui-acc13851dfa0
              v-for="t in day.tasks.slice(0, 3)"
              @click="openTask(t)"
              :class="t.status.toLowerCase()" :title="t.title"
            >
              {{ t.title }}</button
            ><small data-v-ui-acc13851dfa0 v-if="day.tasks.length > 3"
              >+ ещё {{ day.tasks.length - 3 }}</small
            >
          </article>
        </div>
      </section>
      <section data-v-ui-acc13851dfa0 v-else v-show="!error" class="list panel crm-surface">
        <div data-v-ui-acc13851dfa0 class="list-row head crm-table-head">
          <span data-v-ui-acc13851dfa0>Задача</span><span data-v-ui-acc13851dfa0>Ответственный</span><span data-v-ui-acc13851dfa0>Статус</span
          ><span data-v-ui-acc13851dfa0>Приоритет</span><span data-v-ui-acc13851dfa0>Срок</span><span data-v-ui-acc13851dfa0>Прогресс</span>
        </div>
        <div data-v-ui-acc13851dfa0
          v-for="t in filtered"
          class="list-row crm-card-action" role="button" tabindex="0" @keydown.enter.self="openTask(t)" @keydown.space.self.prevent="openTask(t)"
            @click="openTask(t)"
          @contextmenu.prevent="menu($event, t)"
        >
          <strong data-v-ui-acc13851dfa0>{{ t.title }}</strong
          ><span data-v-ui-acc13851dfa0>{{ person(t.assignedTo) }}</span
          ><em data-v-ui-acc13851dfa0>{{ columns.find((c) => c.id === t.status)?.label }}</em
          ><span data-v-ui-acc13851dfa0>{{ priorityLabels[t.priority] }}</span
          ><span data-v-ui-acc13851dfa0>{{
            t.dueDate ? new Date(t.dueDate).toLocaleDateString("ru-RU") : "—"
          }}</span
          ><b data-v-ui-acc13851dfa0>{{ t.progress }}%</b>
        </div>
      </section></template
    >
    <aside data-v-ui-acc13851dfa0 v-if="selected" class="backdrop admin-dialog-backdrop crm-detail-backdrop" @click.self="closeTask(true)">
      <div data-v-ui-acc13851dfa0 ref="taskPanel" @keydown="taskKeys" tabindex="-1" role="dialog" aria-modal="true" aria-label="Карточка задачи" class="drawer admin-dialog admin-dialog--drawer crm-detail-card">
        <header data-v-ui-acc13851dfa0>
          <div data-v-ui-acc13851dfa0>
            <p data-v-ui-acc13851dfa0>КАРТОЧКА ЗАДАЧИ</p>
            <h2 data-v-ui-acc13851dfa0>{{ selected.title }}</h2>
          </div>
          <button class="crm-button crm-button--icon" data-v-ui-acc13851dfa0 :disabled="saving" aria-label="Закрыть задачу" @click="closeTask(true)"><X data-v-ui-acc13851dfa0 :size="18" /></button>
        </header>
        <CrmCardTabs v-model="cardTab" prefix="task" />
        <fieldset data-v-ui-acc13851dfa0 ui-inline-i-acc13851dfa0-1 class="body fields admin-dialog-body crm-detail-body" :disabled="saving" >
          <p data-v-ui-acc13851dfa0 v-if="error" class="operation-error" role="alert">{{ error }}</p>
          <p data-v-ui-acc13851dfa0 v-if="dirty" role="status">Есть несохранённые изменения</p>
          <section v-show="cardTab==='general'" id="task-general-panel" role="tabpanel" aria-labelledby="task-general-tab" class="crm-card-general crm-detail-general">
          <CrmMemoCard v-if="selected.memo" :memo="selected.memo" :busy="saving" @respond="respondMemo" />
          <section v-if="selectedMemoId" class="crm-memo-approval" aria-label="Подпись служебной записки">
            <ShieldAlert :size="24" />
            <div><strong>ЖЁСТКО КРИТИЧЕСКИ ВАЖНО</strong><h3>{{ memoRequest?.memoNumber || 'Служебная записка на отправку' }}</h3><p v-if="memoRequest?.status === 'SENT_TO_WAREHOUSE'">Подписана и передана на склад. Заказ и резерв созданы автоматически.</p><p v-else>Обычное завершение задачи отключено. После подписи CRM создаст заказ на 0 ₽, зарезервирует товары и передаст отправку на склад через 1С.</p><div><button type="button" class="crm-button" :disabled="saving" @click="printSelectedMemo"><FileText :size="17" />Открыть служебку</button><button v-if="memoRequest?.canSign" type="button" class="crm-button crm-button--primary" :disabled="saving || attachmentBusy" @click="signSelectedMemo"><FileCheck2 :size="17" />{{ saving ? 'Подписываем…' : 'Подписать и передать на склад' }}</button></div></div>
          </section>
          <label class="crm-field">Воронка<select v-model="selected.pipelineId" class="crm-input" :disabled="!writable || !!selected.parentId || !!selected._count?.children"><option v-for="pipeline in pipelines" :key="pipeline.id" :value="pipeline.id">{{ pipeline.name }}</option></select><small v-if="selected.parentId || selected._count?.children">Задачи с подзадачами остаются в одной воронке.</small></label>
          <label class="crm-field" data-v-ui-acc13851dfa0>Название<input :readonly="!writable" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.title" /></label
          ><label class="crm-field" data-v-ui-acc13851dfa0
            >Описание<textarea :readonly="!writable" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.description" rows="4" />
          </label>
          <div data-v-ui-acc13851dfa0 class="two">
            <label class="crm-field" data-v-ui-acc13851dfa0
              >Статус<select :disabled="!writable || !!selectedMemoId || (selected.memo && selected.memo.status !== 'APPROVED')" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.status">
                <option data-v-ui-acc13851dfa0 v-for="c in selectedColumns" :value="c.id">
                  {{ c.label }}
                </option>
              </select></label
            ><label class="crm-field" data-v-ui-acc13851dfa0
              >Приоритет<select :disabled="!writable || !!selectedMemoId" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.priority">
                <option data-v-ui-acc13851dfa0 v-for="(l, k) in priorityLabels" :value="k">
                  {{ l }}
                </option>
              </select></label
            >
          </div>
          <label class="crm-field" data-v-ui-acc13851dfa0
            >Ответственный<select :disabled="!writable || !!selectedMemoId || !!selected.memo" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.assignedToId">
              <option data-v-ui-acc13851dfa0 v-for="u in team" :value="u.id">{{ person(u) }}</option>
            </select></label
          >
          <div data-v-ui-acc13851dfa0 class="two">
            <label class="crm-field" data-v-ui-acc13851dfa0
              >Начало<input :readonly="!writable" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.startDate" type="date" /></label
            ><label class="crm-field" data-v-ui-acc13851dfa0>Срок<input :readonly="!writable" class="crm-input" data-v-ui-acc13851dfa0 v-model="selected.dueDate" type="date" /></label>
          </div>
          <CrmTaskParticipants :key="selected.id" :model-value="selected.participants || []" :task-id="selected.id" :writable="writable" :disabled="saving" @update:model-value="updateParticipants" @busy="attachmentBusy = $event" />
          <button v-if="selected.parent" class="crm-work-button crm-button" @click="openTask(tasks.find(t => t.id === selected.parent.id))"><CornerDownRight :size="16" />{{ selected.parent.title }}</button>
          <label data-v-ui-acc13851dfa0
            >Прогресс — {{ selected.progress }}%<input data-v-ui-acc13851dfa0
              v-model.number="selected.progress"
              :disabled="!!taskChildren.length || !writable"
              type="range"
              min="0"
              max="100" /></label
          >
          </section>
          <section v-show="cardTab==='subtasks'" id="task-subtasks-panel" role="tabpanel" aria-labelledby="task-subtasks-tab"><CrmSubtasks v-model:title="subtaskTitle" v-model:comment="subtaskComment" :rows="taskChildren" :busy="saving" :writable="writable" description="Простые шаги с комментариями и чекбоксами. Они не создают отдельные задачи. Общий прогресс рассчитывается по выполненным пунктам." @create="addSubtask" @toggle="toggleSubtask" @save="saveSubtask" @remove="removeSubtask" @reorder="reorderSubtask" /></section>
          <section v-show="cardTab==='files'" id="task-files-panel" role="tabpanel" aria-labelledby="task-files-tab"><CrmTaskFiles :key="selected.id" :task-id="selected.id" @busy="attachmentBusy = $event" /></section>
          <section v-show="cardTab==='comments'" id="task-comments-panel" role="tabpanel" aria-labelledby="task-comments-tab">
            <CrmCardComments :key="selected.id" v-model="comment" :task-id="selected.id" :entries="selected.comments || []" :total="selected._count?.comments || 0" :busy="saving || attachmentBusy" :writable="writable" @send="addComment">
              <button v-if="(selected.comments?.length || 0) < (selected._count?.comments || 0)" class="crm-button" :disabled="commentLoading" @click="moreComments">{{ commentLoading ? 'Загружаем…' : 'Ранее написанные комментарии' }}</button>
            </CrmCardComments>
          </section>
          <section v-if="cardTab==='history'" id="task-history-panel" role="tabpanel" aria-labelledby="task-history-tab"><CrmChangeHistory kind="tasks" :entity-id="selected.id" :team="team" /></section>
        </fieldset>
        <footer class="crm-detail-footer">
          <button v-if="writable && (!selectedMemoId || selected.status === 'DONE')" type="button" class="crm-button crm-button--danger" :disabled="saving || attachmentBusy" @click="requestArchiveTask(selected)"><Trash2 :size="18" />В архив</button>
          <button v-if="writable && !selectedMemoId && selected.status !== 'DONE' && !taskChildren.some(task => !task.completed) && (!selected.memo || selected.memo.status === 'APPROVED')" type="button" class="crm-button" :disabled="saving || attachmentBusy || selected.memo?.status === 'PENDING_APPROVAL'" @click="completeSelected"><CheckCircle2 :size="18" />Выполнить задачу</button>
          <button type="button" class="crm-button" :disabled="saving || attachmentBusy" @click="closeTask(true)">Отмена</button>
          <button v-if="writable" type="button" class="crm-button crm-button--primary" :disabled="saving || attachmentBusy || !dirty" @click="saveSelected">{{ saving ? 'Сохраняем…' : 'Сохранить изменения' }}</button>
        </footer>
      </div>
    </aside>
    <div data-v-ui-acc13851dfa0 v-if="dialog" class="backdrop admin-dialog-backdrop crm-detail-backdrop" @click.self="closeCreate">
      <form data-v-ui-acc13851dfa0 ref="createPanel" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="task-create-title" class="drawer create admin-dialog admin-dialog--drawer crm-detail-card" @keydown="createKeys" @submit.prevent="createTask">
        <header data-v-ui-acc13851dfa0>
          <div data-v-ui-acc13851dfa0>
            <h2 data-v-ui-acc13851dfa0 id="task-create-title">{{ createKind === 'memo' ? 'Создать служебную записку' : 'Создать задачу' }}</h2>
          </div>
          <button class="crm-button crm-button--icon" data-v-ui-acc13851dfa0 type="button" :disabled="saving" aria-label="Закрыть создание задачи" @click="closeCreate">
            <X data-v-ui-acc13851dfa0 :size="18" />
          </button>
        </header>
        <fieldset data-v-ui-acc13851dfa0 ui-inline-i-acc13851dfa0-2 class="body fields admin-dialog-body crm-detail-body" :disabled="saving" >
          <p data-v-ui-acc13851dfa0 v-if="error" class="operation-error" role="alert">{{ error }}</p>
          <label class="crm-field" data-v-ui-acc13851dfa0>Название<input class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.title" required /></label
          ><label class="crm-field" data-v-ui-acc13851dfa0
            >Описание<textarea class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.description" rows="4" />
          </label>
          <fieldset v-if="createKind === 'memo'" class="task-memo-approvers"><legend>Согласующие · {{ memoApprovers.length }}</legend><p>Все выбранные сотрудники получат запрос одновременно. Исполнитель получит задачу после одобрения всеми.</p><label v-for="u in team.filter(member => member.id !== user?.id && member.id !== draft.assignedToId)" :key="u.id" class="crm-toggle-row"><input v-model="memoApprovers" class="crm-check" type="checkbox" :value="u.id" /><span>{{ person(u) }}</span></label></fieldset>
          <div data-v-ui-acc13851dfa0 class="two">
            <label class="crm-field" data-v-ui-acc13851dfa0
              >{{ createKind === 'memo' ? 'Конечный исполнитель' : 'Ответственный' }}<select class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.assignedToId" :aria-label="createKind === 'memo' ? 'Конечный исполнитель' : 'Ответственный'">
                <option data-v-ui-acc13851dfa0 v-for="u in team" :value="u.id">{{ person(u) }}</option>
              </select></label
            ><label class="crm-field" data-v-ui-acc13851dfa0
              >Приоритет<select class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.priority">
                <option data-v-ui-acc13851dfa0 v-for="(l, k) in priorityLabels" :value="k">
                  {{ l }}
                </option>
              </select></label
            >
          </div>
          <label v-if="createKind === 'task'" class="crm-field" data-v-ui-acc13851dfa0
            >Связанная сделка<select class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.leadId">
              <option data-v-ui-acc13851dfa0 value="">Без сделки</option>
              <option data-v-ui-acc13851dfa0 v-for="l in leads" :value="l.id">
                {{ l.title || l.contactName }}
              </option>
            </select></label
          >
          <CrmTaskParticipants v-if="createKind === 'task'" v-model="draft.participants" :writable="writable" :disabled="saving" />
          <div data-v-ui-acc13851dfa0 class="two">
            <label class="crm-field" data-v-ui-acc13851dfa0
              >Начало<input class="crm-input" data-v-ui-acc13851dfa0
                v-model="draft.startDate"
                type="date" /></label
            ><label class="crm-field" data-v-ui-acc13851dfa0
              >Срок<input class="crm-input" data-v-ui-acc13851dfa0 v-model="draft.dueDate" type="date"
            /></label>
          </div>
          <label class="crm-field" data-v-ui-acc13851dfa0
            >Метки<input class="crm-input" data-v-ui-acc13851dfa0
              v-model="draft.labels"
              placeholder="Важно, звонок, документы"
          /></label>
          <label class="crm-field" data-v-ui-acc13851dfa0
            >Напомнить до срока<select class="crm-input" data-v-ui-acc13851dfa0 v-model.number="draft.reminderBeforeMinutes">
              <option data-v-ui-acc13851dfa0 :value="0">В момент наступления срока</option>
              <option data-v-ui-acc13851dfa0 :value="15">За 15 минут</option>
              <option data-v-ui-acc13851dfa0 :value="60">За 1 час</option>
              <option data-v-ui-acc13851dfa0 :value="1440">За 1 день</option>
              <option data-v-ui-acc13851dfa0 :value="4320">За 3 дня</option>
            </select></label
          >
          <div class="crm-field crm-create-files"><span class="crm-icon-heading"><Paperclip :size="18" />Вложения</span><label class="crm-button"><Plus :size="16" />Добавить файлы<input class="crm-visually-hidden" type="file" multiple aria-label="Добавить вложения к новой задаче" :disabled="saving" @change="addCreateFiles" /></label><div v-for="item in createFiles" :key="item.id" class="crm-create-file"><span>{{ item.file.name }}<small>{{ fileSize(item.file.size) }}</small></span><button type="button" class="crm-button crm-button--icon" aria-label="Убрать файл" :disabled="saving" @click="removeCreateFile(item.id)"><X :size="16" /></button><progress v-if="saving && createUploadId === item.id" :value="createUploadProgress" max="100" :aria-label="`Загрузка ${item.file.name}`" /></div><small v-if="createFiles.length">Файлы загрузятся сразу после создания задачи.</small></div>
        </fieldset>
        <footer data-v-ui-acc13851dfa0 class="crm-detail-footer">
          <button data-v-ui-acc13851dfa0 type="button" class="light crm-button" :disabled="saving" @click="closeCreate">
            Отмена</button
          ><button class="crm-button" data-v-ui-acc13851dfa0 :disabled="saving || (createKind === 'memo' && !memoApprovers.length)">{{ saving ? "Создаём…" : createKind === 'memo' ? 'Отправить на согласование' : 'Создать задачу' }}</button>
        </footer>
      </form>
    </div>
    <CrmTaskAutomation
      v-if="automationOpen && writable"
      v-model="automationOpen"
      :pipeline-id="pipelineId"
      @created="load(); flash('Задача создана по шаблону')"
    />
    <CrmTaskPipelineEditor v-if="pipelineEditor" :pipeline="editingPipeline" :pipelines="pipelines" :departments="departments" @close="pipelineEditor = false" @saved="pipelineSaved" @reordered="load" />
    <div data-v-ui-acc13851dfa0 v-if="notice" class="toast">{{ notice }}</div>
  </main>
</template>
<style scoped>
.task-memo-approvers{display:grid;gap:10px;max-height:290px;overflow:auto;margin:0;padding:14px;border:1px solid var(--crm-line);border-radius:12px;background:var(--crm-bg)}.task-memo-approvers legend{padding:0 4px;font-size:13px;font-weight:750}.task-memo-approvers>p{margin:0;color:var(--crm-muted);font-size:11px;line-height:1.5}
</style>
