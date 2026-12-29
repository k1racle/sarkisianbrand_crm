<script setup lang="ts">
useHead({ title: 'Сделки — SARKISIAN CRM' });
import {
  CalendarClock,
  CircleDollarSign,
  MoreHorizontal,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  UserRound,
  X,
} from "@lucide/vue";
const config = useRuntimeConfig();
const route = useRoute();
const { token, user } = useWorkspaceSession();
const { openContextMenu, copyText } = useContextMenu();
const { can } = useWorkspaceAccess();
const cardDrag = useCrmCardDrag((id, stage) => moveLead(id, stage));
const pipeline = ref<any>({ stages: [] }),
  pipelines = ref<any[]>([]),
  activePipelineId = ref(""),
  settingsOpen = ref(false),
  team = ref<any[]>([]),
  loading = ref(true),
  pageLoaded = ref(false),
  saving = ref(false),
  search = ref(""),
  selected = ref<any>(null),
  createOpen = ref(false),
  notice = ref(""),
  error = ref(""),
  dragged = ref(""),
  activityText = ref("");
const cardTab=ref('general'),relatedBusy=ref(false),selectedBaseline=ref(''),createBaseline=ref('');
const customerCandidates = ref<any[]>([]);
const createLostStage = computed(() => pipeline.value.stages.some((stage:any) => stage.id === draft.stageId && stage.isLost));
const commentEntries=computed(()=>(selected.value?.interactions||[]).filter((entry:any)=>!['CREATED','STAGE_CHANGED'].includes(entry.type)).map((entry:any)=>({...entry,author:entry.user,body:entry.content})));
const selectedDirty=computed(()=>!!selected.value&&JSON.stringify(selected.value)!==selectedBaseline.value);
function canLeave(){return !saving.value&&!relatedBusy.value&&(!(selectedDirty.value||activityText.value.trim()||(createOpen.value&&JSON.stringify(draft)!==createBaseline.value))||window.confirm('Есть несохранённые изменения. Закрыть без сохранения?'));}
function closeLead(){if(canLeave()){selected.value=null;activityText.value='';}}
const {panel:leadPanel,keyboard:leadKeys}=useCatalogDialog(computed(()=>!!selected.value),closeLead);
function cloneLead(row:any){const result=JSON.parse(JSON.stringify(row));result.expectedCloseAt=result.expectedCloseAt?.slice(0,10)||'';result.nextContactAt=result.nextContactAt?new Date(new Date(result.nextContactAt).getTime()-new Date(result.nextContactAt).getTimezoneOffset()*60000).toISOString().slice(0,16):'';return result;}
async function openLead(row:any){if(!canLeave())return;error.value='';try{selected.value=cloneLead(await $fetch(`/crm/leads/${row.id}`,{baseURL:config.public.apiBase,headers:headers.value}));selectedBaseline.value=JSON.stringify(selected.value);cardTab.value='general';}catch(e:any){error.value=e?.data?.message||'Не удалось открыть сделку';}}
onBeforeRouteLeave(canLeave);
function beforeUnload(event:BeforeUnloadEvent){if(selectedDirty.value||saving.value||relatedBusy.value||activityText.value.trim()){event.preventDefault();event.returnValue='';}}
onMounted(()=>window.addEventListener('beforeunload',beforeUnload));onBeforeUnmount(()=>window.removeEventListener('beforeunload',beforeUnload));
const draft = reactive<any>({
  source: "MANUAL",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  title: "",
  amount: 0,
  managerId: "",
  stageId: "",
  expectedCloseAt: "",
  nextContactAt: "",
  tags: "",
  customerId: "",
  lostReason: "",
});
watch(() => [draft.contactPhone, draft.contactEmail], () => { customerCandidates.value = []; draft.customerId = ''; });
const headers = computed(() => ({ Authorization: `Bearer ${token.value}` }));
const money = (v: any) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Number(v || 0));
const dealSavedView = ref('all');
function matchesDealView(lead:any, view=dealSavedView.value){return view==='mine'?Boolean(user.value?.id) && lead.managerId===user.value?.id:view==='no-contact'?!lead.nextContactAt && !['WON','LOST'].includes(lead.status):true;}
const dealCount = computed(()=>filteredStages.value.reduce((sum:number,stage:any)=>sum+stage.leads.length,0));
function resetDealSearch(){search.value='';dealSavedView.value='all';}
const filteredStages = computed(() =>
  pipeline.value.stages.map((stage: any) => ({
    ...stage,
    leads: stage.leads.filter((lead:any) => matchesDealView(lead)).filter(
      (lead: any) =>
        !search.value ||
        `${lead.title} ${lead.contactName} ${lead.contactPhone} ${lead.organization?.name || ""}`
          .toLowerCase()
          .includes(search.value.toLowerCase()),
    ),
  })),
);
const board = ref<HTMLElement | null>(null);
const { boardScrollLeft, boardScrollMax, syncBoardScroll } = useCrmBoardScroll(board, [() => filteredStages.value.length]);
const dealSavedViews = computed(() => [
  { id: 'all', label: 'Все сделки' },
  { id: 'mine', label: 'Мои сделки' },
  { id: 'no-contact', label: 'Без следующего контакта' },
].map(item => ({ ...item, count: pipeline.value.stages.flatMap((stage: any) => stage.leads).filter((lead: any) => matchesDealView(lead, item.id)).length })));
const currentDealSavedView = computed(() => ({ search: search.value, view: dealSavedView.value, pipelineId: activePipelineId.value }));
async function applyDealSavedView(filters: Record<string, any>) {
  search.value = String(filters.search || '');
  dealSavedView.value = ['mine', 'no-contact'].includes(filters.view) ? filters.view : 'all';
  const nextPipelineId = String(filters.pipelineId || '');
  if (nextPipelineId && nextPipelineId !== activePipelineId.value && pipelines.value.some(item => item.id === nextPipelineId)) {
    activePipelineId.value = nextPipelineId;
    await switchPipeline();
  }
}
async function load() {
  loading.value = true;
  error.value = '';
  try {
    [pipelines.value, team.value] = await Promise.all([
      $fetch<any[]>("/crm/pipelines", {
        baseURL: config.public.apiBase,
        headers: headers.value,
      }),
      $fetch<any[]>("/crm/team", {
        baseURL: config.public.apiBase,
        headers: headers.value,
      }),
    ]);
    if (!pipelines.value.some((item) => item.id === activePipelineId.value))
      activePipelineId.value = pipelines.value[0]?.id || "";
    pipeline.value = await $fetch("/crm/pipeline", {
      baseURL: config.public.apiBase,
      headers: headers.value,
      query: activePipelineId.value
        ? { pipelineId: activePipelineId.value }
        : {},
    });
  } catch (reason:any) {
    error.value = typeof reason?.data?.message === 'string' ? reason.data.message : 'Не удалось загрузить воронку. Повторите попытку.';
  } finally {
    loading.value = false;
    pageLoaded.value = true;
  }
}
async function switchPipeline() {
  await load();
  navigateTo(
    { path: "/crm/deals", query: { pipeline: activePipelineId.value } },
    { replace: true },
  );
}
function flash(v: string) {
  notice.value = v;
  setTimeout(() => (notice.value = ""), 2400);
}
function openCreate(stage?: any) {
  if (!can('crm.write') || saving.value) return;
  Object.assign(draft, {
    source: "MANUAL",
    contactName: "",
    contactPhone: "",
    contactEmail: "",
    title: "",
    amount: 0,
    managerId: "",
    stageId: stage?.id || pipeline.value.stages[0]?.id || "",
    expectedCloseAt: "",
    nextContactAt: "",
    tags: "",
    customerId: "",
    lostReason: "",
  });
  customerCandidates.value = [];
  createOpen.value = true;
  createBaseline.value = JSON.stringify(draft);
  error.value = "";
}
async function createLead() {
  if (!can('crm.write') || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    await $fetch("/crm/leads", {
      baseURL: config.public.apiBase,
      method: "POST",
      headers: headers.value,
      body: {
        ...draft,
        stageId: draft.stageId || undefined,
        contactEmail: draft.contactEmail.trim() || undefined,
        amount: Number(draft.amount || 0),
        expectedCloseAt: draft.expectedCloseAt
          ? new Date(draft.expectedCloseAt).toISOString()
          : undefined,
        nextContactAt: draft.nextContactAt
          ? new Date(draft.nextContactAt).toISOString()
          : undefined,
        tags: String(draft.tags || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        managerId: draft.managerId || undefined,
        customerId: draft.customerId || undefined,
        lostReason: createLostStage.value ? draft.lostReason || undefined : undefined,
      },
    });
    createOpen.value = false;
    await load();
    flash("Сделка создана");
  } catch (e: any) {
    if (e?.data?.code === 'CRM_CUSTOMER_MATCH_AMBIGUOUS' && Array.isArray(e.data.candidates)) {
      customerCandidates.value = e.data.candidates;
      draft.customerId = '';
    }
    error.value = e?.data?.message || "Не удалось создать сделку";
  } finally {
    saving.value = false;
  }
}
async function moveLead(leadId: string, stageId: string) {
  if (!can('crm.write') || saving.value) return;
  const lead = pipeline.value.stages
    .flatMap((s: any) => s.leads)
    .find((x: any) => x.id === leadId);
  if (!lead || lead.stageId === stageId) return;
  await $fetch(`/crm/leads/${leadId}`, {
    baseURL: config.public.apiBase,
    method: "PATCH",
    headers: headers.value,
    body: { stageId },
  });
  await load();
  flash("Этап сделки изменён");
}
async function saveSelected() {
  if (!can('crm.write') || !selected.value || saving.value) return;
  saving.value = true;
  try {
    const body = {
      title: selected.value.title,
      contactName: selected.value.contactName,
      contactPhone: selected.value.contactPhone || "",
      contactEmail: selected.value.contactEmail || undefined,
      amount: Number(selected.value.amount || 0),
      probability: Number(selected.value.probability || 0),
      managerId: selected.value.managerId || undefined,
      stageId: selected.value.stageId,
      tags: selected.value.tags || [],
      expectedCloseAt: selected.value.expectedCloseAt
        ? new Date(selected.value.expectedCloseAt).toISOString()
        : undefined,
      nextContactAt: selected.value.nextContactAt
        ? new Date(selected.value.nextContactAt).toISOString()
        : undefined,
      lostReason: selected.value.lostReason || undefined,
    };
    selected.value = cloneLead(await $fetch(`/crm/leads/${selected.value.id}`, {
      baseURL: config.public.apiBase,
      method: "PATCH",
      headers: headers.value,
      body,
    }));
    selectedBaseline.value=JSON.stringify(selected.value);
    await load();
    flash("Сделка сохранена");
  } catch(e:any){error.value=e?.data?.message||'Не удалось сохранить сделку';
  } finally {
    saving.value = false;
  }
}
async function addActivity(type = "NOTE") {
  if (!can('crm.write') || !selected.value || !activityText.value.trim() || saving.value) return;
  saving.value=true;error.value='';try{
  const interaction=await $fetch(`/crm/leads/${selected.value.id}/interactions`, {
    baseURL: config.public.apiBase,
    method: "POST",
    headers: headers.value,
    body: { type, content: activityText.value },
  });
  activityText.value = "";
  selected.value.interactions=[interaction,...(selected.value.interactions||[])];
  const previous=JSON.parse(selectedBaseline.value);previous.interactions=selected.value.interactions;selectedBaseline.value=JSON.stringify(previous);
  flash("Действие добавлено");
  }catch(e:any){error.value=e?.data?.message||'Не удалось отправить комментарий';}finally{saving.value=false;}
}
function leadMenu(e: MouseEvent, lead: any) {
  openContextMenu(
    e,
    lead.title || lead.contactName,
    [
      {
        label: "Открыть сделку",
        icon: "open",
        action: () => openLead(lead),
      },
      ...(can('crm.write') ? [{
        label: "Создать задачу",
        icon: "status" as const,
        action: () => navigateTo(`/crm/tasks?lead=${lead.id}`),
      }] : []),
      {
        label: "Копировать телефон",
        icon: "copy",
        separator: true,
        action: () => copyText(lead.contactPhone, "Телефон скопирован"),
      },
    ],
    money(lead.amount),
  );
}
onMounted(async () => {
  activePipelineId.value = String(route.query.pipeline || "");
  await load();
  if (route.query.create) openCreate();
  const linkedLead = typeof route.query.lead === 'string' ? route.query.lead : '';
  if (linkedLead) await openLead({ id: linkedLead });
});
</script>
<template>
  <main data-v-ui-c1ada31b5812 class="pipeline-page crm-standard crm-operational-page crm-ops-deals crm-task-layout">
    <WorkspaceLoading
      v-if="loading && !pageLoaded"
      label="Загружаем воронку продаж"
    /><template v-else
      ><header data-v-ui-c1ada31b5812 class="page-head crm-page-header">
        <div data-v-ui-c1ada31b5812>
          <h1 data-v-ui-c1ada31b5812>{{ pipeline.name || 'Воронка продаж' }}</h1>
          <span data-v-ui-c1ada31b5812>Сделки, прогноз и история контактов в едином процессе</span>
        </div>
        <div data-v-ui-c1ada31b5812>
          <button data-v-ui-c1ada31b5812 class="light crm-button crm-button--refresh" @click="load">
            <RefreshCw data-v-ui-c1ada31b5812 :size="16" />Обновить</button
          ><button v-if="can('crm.write')" class="crm-button crm-button--primary" data-v-ui-c1ada31b5812 @click="openCreate()">
            <Plus data-v-ui-c1ada31b5812 :size="16" />Новая сделка
          </button>
        </div>
      </header>
      <p data-v-ui-c1ada31b5812 v-if="error" class="operation-error" role="alert">{{ error }} <button class="crm-button" :disabled="loading" @click="load">Повторить загрузку</button></p>
      <section v-if="pipeline.requiresSetup" class="crm-surface crm-register crm-stack" role="status"><h2>Воронка ещё не создана</h2><p>{{ can('crm.write') ? 'Создайте первую сделку — появится основная воронка со стандартными этапами. Или добавьте свою в настройках.' : 'Сотрудник с правом настройки продаж должен создать воронку.' }}</p></section>
      <div class="crm-task-controls"><div class="crm-task-viewbar"><nav class="crm-ops-views" aria-label="Представления сделок"><button v-for="item in dealSavedViews" :key="item.id" :aria-label="item.label" class="crm-button crm-button--quiet" :aria-pressed="dealSavedView===item.id" @click="dealSavedView=item.id">{{ item.label }}<span>{{ item.count }}</span></button></nav><CrmSavedViews :storage-key="`deals:${user?.id || 'unknown'}`" :current="currentDealSavedView" @apply="applyDealSavedView" /></div>
      <div class="crm-task-filterbar"><section class="crm-toolbar crm-task-pipeline-toolbar" aria-label="Воронка продаж"><label class="crm-field"><span class="wn-sr-only">Воронка продаж</span><select class="crm-input" v-model="activePipelineId" :disabled="!pipelines.length" aria-label="Воронка продаж" @change="switchPipeline"><option v-if="!pipelines.length" value="">Нет активных воронок</option><option v-for="item in pipelines" :key="item.id" :value="item.id">{{ item.name }}</option></select></label><button v-if="can('crm.write')" class="crm-button" @click="settingsOpen = true"><Settings2 :size="16" />Настроить</button><button v-if="can('crm.write')" class="crm-button crm-button--icon" aria-label="Новая воронка" title="Новая воронка" @click="settingsOpen = true"><Plus :size="16" /></button></section><section class="toolbar crm-toolbar"><label class="crm-input-group"><Search :size="16" /><input class="crm-input" id="pipeline-query" aria-label="Поиск сделок" v-model="search" placeholder="Название, контакт, телефон или компания" /></label><div class="crm-deal-summary"><span>{{ pipeline.stages.reduce((sum: number, stage: any) => sum + stage.leads.length, 0) }} сделок</span><b>{{ money(pipeline.stages.reduce((sum: number, stage: any) => sum + stage.leads.reduce((amount: number, lead: any) => amount + Number(lead.amount), 0), 0)) }}</b></div></section></div></div>
      <div v-if="!error" class="crm-ops-result"><span role="status">Найдено сделок: {{ dealCount }}</span><button v-if="search || dealSavedView!=='all'" class="crm-button crm-button--text" @click="resetDealSearch">Сбросить фильтры</button></div>
      <div v-if="!error && dealCount" class="crm-board-scroll-top"><input v-model.number="boardScrollLeft" class="crm-board-scroll-range" type="range" min="0" :max="Math.max(1, boardScrollMax)" step="1" :disabled="boardScrollMax === 0" aria-label="Горизонтальная прокрутка колонок сделок" @input="syncBoardScroll('top')" /></div>
      <div v-if="!error && !dealCount && !pipeline.requiresSetup" class="crm-ops-empty"><Search :size="28" /><h2>{{ search || dealSavedView!=='all'?'Сделки не найдены':'Начните с первой сделки' }}</h2><p>{{ search || dealSavedView!=='all'?'Измените запрос или выберите другое представление.':'Добавьте клиента, сумму и следующий контакт — команда увидит движение по этапам.' }}</p><button v-if="search || dealSavedView!=='all'" class="crm-button" @click="resetDealSearch">Показать все сделки</button><button v-else-if="can('crm.write')" class="crm-button crm-button--primary" @click="openCreate()">Создать сделку</button></div>
      <section data-v-ui-c1ada31b5812 v-show="!error" ref="board" class="board crm-board" @scroll.passive="syncBoardScroll('board')">
        <article data-v-ui-c1ada31b5812
          v-for="stage in filteredStages"
          :key="stage.id"
          class="column crm-board-column crm-surface"
          :data-crm-drop="stage.id"
          :class="{ 'is-drop-target': cardDrag.over.value === stage.id }"
          @dragover.prevent
          @drop.prevent="moveLead(cardDrag.active.value, stage.id)"
        >
          <header data-v-ui-c1ada31b5812>
            <i data-v-ui-c1ada31b5812 :style="{ background: stage.color }"></i>
            <div data-v-ui-c1ada31b5812>
              <strong data-v-ui-c1ada31b5812>{{ stage.name }}</strong
              ><small data-v-ui-c1ada31b5812
                >{{ stage.leads.length }} ·
                {{
                  money(
                    stage.leads.reduce(
                      (s: number, l: any) => s + Number(l.amount),
                      0,
                    ),
                  )
                }}</small
              >
            </div>
          </header>
          <div data-v-ui-c1ada31b5812 class="cards">
            <div data-v-ui-c1ada31b5812
              v-for="lead in stage.leads"
              :key="lead.id"
              class="deal crm-item-card crm-card-action"
              :draggable="!saving && can('crm.write')"
              :data-crm-card="lead.id"
              role="button" tabindex="0"
              @dragstart="cardDrag.start($event, lead.id)"
              @dragend="cardDrag.finish"
              @touchstart.passive="!saving && can('crm.write') && cardDrag.touchStart($event, lead.id)"
              @click="cardDrag.allowClick() && openLead(lead)"
              @keydown.enter="openLead(lead)"
              @keydown.space.prevent="openLead(lead)"
              @contextmenu.prevent="leadMenu($event, lead)"
            >
              <div data-v-ui-c1ada31b5812 class="deal-top">
                <em data-v-ui-c1ada31b5812>{{ lead.source }}</em
                ><MoreHorizontal data-v-ui-c1ada31b5812 :size="16" />
              </div>
              <h3 data-v-ui-c1ada31b5812>{{ lead.title || lead.contactName }}</h3>
              <p data-v-ui-c1ada31b5812>
                <UserRound data-v-ui-c1ada31b5812 :size="13" />{{
                  lead.organization?.name || lead.contactName
                }}
              </p>
              <p data-v-ui-c1ada31b5812 v-if="lead.contactPhone">
                <Phone data-v-ui-c1ada31b5812 :size="13" />{{ lead.contactPhone }}
              </p>
              <progress max="100" :value="Number(lead.probability || 0)" :aria-label="`Вероятность ${lead.probability || 0}%`"></progress>
              <footer data-v-ui-c1ada31b5812>
                <b data-v-ui-c1ada31b5812>{{ money(lead.amount) }}</b
                ><span data-v-ui-c1ada31b5812>{{ lead.probability }}%</span>
              </footer>
              <small data-v-ui-c1ada31b5812 v-if="lead.nextContactAt" class="next"
                ><CalendarClock data-v-ui-c1ada31b5812 :size="12" />Следующий контакт
                {{
                  new Date(lead.nextContactAt).toLocaleDateString("ru-RU")
                }}</small
              >
            </div>
            <button v-if="can('crm.write')" data-v-ui-c1ada31b5812 class="add-card crm-button" @click="openCreate(stage)">
              <Plus data-v-ui-c1ada31b5812 :size="14" />Добавить сделку
            </button>
          </div>
        </article>
      </section></template
    >
    <aside data-v-ui-c1ada31b5812 v-if="selected" class="backdrop admin-dialog-backdrop crm-detail-backdrop" @click.self="closeLead">
      <div data-v-ui-c1ada31b5812 ref="leadPanel" @keydown="leadKeys" tabindex="-1" role="dialog" aria-modal="true" aria-label="Карточка сделки" class="drawer admin-dialog admin-dialog--drawer crm-detail-card">
        <header data-v-ui-c1ada31b5812>
          <div data-v-ui-c1ada31b5812>
            <p data-v-ui-c1ada31b5812>КАРТОЧКА СДЕЛКИ</p>
            <h2 data-v-ui-c1ada31b5812>{{ selected.title || selected.contactName }}</h2>
          </div>
          <button class="crm-button crm-button--icon" data-v-ui-c1ada31b5812 aria-label="Закрыть сделку" @click="closeLead"><X data-v-ui-c1ada31b5812 :size="18" /></button>
        </header>
        <CrmCardTabs v-model="cardTab" prefix="lead" />
        <div data-v-ui-c1ada31b5812 class="drawer-body admin-dialog-body crm-detail-body">
          <p v-if="error" class="crm-work-error" role="alert">{{error}}</p><p v-if="selectedDirty" class="crm-muted">Есть несохранённые изменения</p>
          <section v-show="cardTab==='general'" id="lead-general-panel" role="tabpanel" aria-labelledby="lead-general-tab" class="crm-detail-general">
          <div data-v-ui-c1ada31b5812 class="fields two">
            <label class="crm-field" data-v-ui-c1ada31b5812>Название<input :readonly="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-model="selected.title" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Этап<select :disabled="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-model="selected.stageId">
                <option data-v-ui-c1ada31b5812 v-for="s in pipeline.stages" :value="s.id">
                  {{ s.name }}
                </option>
              </select></label
            ><label class="crm-field" data-v-ui-c1ada31b5812>Контакт<input :readonly="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-model="selected.contactName" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812>Телефон<input :readonly="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-model="selected.contactPhone" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Email<input class="crm-input" data-v-ui-c1ada31b5812
                :readonly="!can('crm.write')"
                v-model="selected.contactEmail"
                type="email" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Ответственный<select :disabled="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-model="selected.managerId">
                <option data-v-ui-c1ada31b5812 value="">Не назначен</option>
                <option data-v-ui-c1ada31b5812 v-for="u in team" :value="u.id">
                  {{
                    [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                    u.email
                  }}
                </option>
              </select></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Сумма, ₽<input class="crm-input" data-v-ui-c1ada31b5812
                :readonly="!can('crm.write')"
                v-model.number="selected.amount"
                type="number"
                min="0" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Вероятность, %<input class="crm-input" data-v-ui-c1ada31b5812
                :readonly="!can('crm.write')"
                v-model.number="selected.probability"
                type="number"
                min="0"
                max="100" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >План закрытия<input class="crm-input" data-v-ui-c1ada31b5812
                :readonly="!can('crm.write')"
                v-model="selected.expectedCloseAt"
                type="date" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Следующий контакт<input class="crm-input" data-v-ui-c1ada31b5812
                :readonly="!can('crm.write')"
                v-model="selected.nextContactAt"
                type="datetime-local" /></label
            ><label data-v-ui-c1ada31b5812 class="wide crm-field"
              >Причина проигрыша<select class="crm-input" data-v-ui-c1ada31b5812
                :disabled="!can('crm.write')"
                v-if="pipeline.lostReasons?.length"
                v-model="selected.lostReason"
                ><option data-v-ui-c1ada31b5812 value="">Не выбрана</option>
                <option data-v-ui-c1ada31b5812 v-for="reason in pipeline.lostReasons" :value="reason">
                  {{ reason }}
                </option></select
              ><input :readonly="!can('crm.write')" class="crm-input" data-v-ui-c1ada31b5812 v-else v-model="selected.lostReason"
            /></label>
          </div>
          </section>
          <section v-show="cardTab==='subtasks'" id="lead-subtasks-panel" role="tabpanel" aria-labelledby="lead-subtasks-tab"><CrmLeadTasks :key="selected.id" :lead-id="selected.id" :manager-id="selected.managerId" :team="team" @busy="relatedBusy=$event" /></section>
          <section v-show="cardTab==='files'" id="lead-files-panel" role="tabpanel" aria-labelledby="lead-files-tab"><CrmTaskFiles :key="selected.id" :lead-id="selected.id" @busy="relatedBusy=$event" /></section>
          <section v-show="cardTab==='comments'" id="lead-comments-panel" role="tabpanel" aria-labelledby="lead-comments-tab"><CrmCardComments v-model="activityText" :entries="commentEntries" :total="commentEntries.length" :busy="saving" :writable="can('crm.write')" @send="addActivity('NOTE')" /></section>
          <section v-if="cardTab==='history'" id="lead-history-panel" role="tabpanel" aria-labelledby="lead-history-tab"><CrmChangeHistory kind="leads" :entity-id="selected.id" :team="team" :stages="pipeline.stages" /></section>
        </div>
        <footer class="crm-detail-footer">
          <button type="button" class="crm-button" :disabled="saving || relatedBusy" @click="closeLead">Отмена</button>
          <button v-if="can('crm.write')" type="button" class="crm-button crm-button--primary" :disabled="saving || relatedBusy || !selectedDirty" @click="saveSelected">{{ saving ? 'Сохраняем…' : 'Сохранить изменения' }}</button>
        </footer>
      </div>
    </aside>
    <div data-v-ui-c1ada31b5812 v-if="createOpen" class="backdrop admin-dialog-backdrop crm-detail-backdrop" @click.self="createOpen = false">
      <form data-v-ui-c1ada31b5812 class="drawer create admin-dialog admin-dialog--drawer crm-detail-card" @submit.prevent="createLead">
        <header data-v-ui-c1ada31b5812>
          <div data-v-ui-c1ada31b5812>
            <p data-v-ui-c1ada31b5812>НОВАЯ ВОЗМОЖНОСТЬ</p>
            <h2 data-v-ui-c1ada31b5812>Создать сделку</h2>
          </div>
          <button class="crm-button crm-button--icon" data-v-ui-c1ada31b5812 aria-label="Закрыть создание сделки" type="button" @click="createOpen = false">
            <X data-v-ui-c1ada31b5812 :size="18" />
          </button>
        </header>
        <div data-v-ui-c1ada31b5812 class="drawer-body fields admin-dialog-body crm-detail-body">
          <label class="crm-field" data-v-ui-c1ada31b5812
            >Название сделки<input class="crm-input" data-v-ui-c1ada31b5812
              v-model="draft.title"
              placeholder="Например, стартовый набор для салона" /></label
          ><label class="crm-field" data-v-ui-c1ada31b5812
            >Контактное лицо<input class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.contactName" required
          /></label>
          <div data-v-ui-c1ada31b5812 class="two">
            <label class="crm-field" data-v-ui-c1ada31b5812>Телефон<input class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.contactPhone" :required="pipeline.requiresSetup || pipeline.requiredFields?.includes('contactPhone')" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Email<input class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.contactEmail" type="email"
            /></label>
          </div>
          <label class="crm-field" v-if="customerCandidates.length" data-v-ui-c1ada31b5812>Клиент для сделки
            <select class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.customerId" required>
              <option value="" disabled>Выберите клиента из совпадений</option>
              <option v-for="customer in customerCandidates" :key="customer.id" :value="customer.id">
                {{ [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Без имени' }} · {{ customer.email || customer.phone || 'Без контактов' }}
              </option>
            </select>
            <small>Показаны до 10 совпадений. Если нужного клиента нет, уточните телефон или email.</small>
          </label>
          <div data-v-ui-c1ada31b5812 class="two">
            <label class="crm-field" data-v-ui-c1ada31b5812
              >Этап<select class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.stageId">
                <option v-if="!pipeline.stages.length" value="">Первый этап основной воронки</option>
                <option data-v-ui-c1ada31b5812 v-for="s in pipeline.stages" :value="s.id">
                  {{ s.name }}
                </option>
              </select></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >Ответственный<select class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.managerId">
                <option data-v-ui-c1ada31b5812 value="">Я</option>
                <option data-v-ui-c1ada31b5812 v-for="u in team" :value="u.id">
                  {{
                    [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                    u.email
                  }}
                </option>
              </select></label
            >
          </div>
          <label class="crm-field" v-if="createLostStage" data-v-ui-c1ada31b5812>Причина отказа
            <select v-if="pipeline.lostReasons?.length" class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.lostReason" required>
              <option value="" disabled>Выберите причину</option>
              <option v-for="reason in pipeline.lostReasons" :key="reason" :value="reason">{{ reason }}</option>
            </select>
            <input v-else class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.lostReason" />
          </label>
          <div data-v-ui-c1ada31b5812 class="two">
            <label class="crm-field" data-v-ui-c1ada31b5812
              >Сумма, ₽<input class="crm-input" data-v-ui-c1ada31b5812
                v-model.number="draft.amount"
                type="number"
                min="0" /></label
            ><label class="crm-field" data-v-ui-c1ada31b5812
              >План закрытия<input class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.expectedCloseAt" type="date"
            /></label>
          </div>
          <label class="crm-field" data-v-ui-c1ada31b5812
            >Теги<input class="crm-input" data-v-ui-c1ada31b5812 v-model="draft.tags" placeholder="B2B, тёплый лид"
          /></label>
          <p data-v-ui-c1ada31b5812 v-if="error" class="error">{{ error }}</p>
        </div>
        <footer data-v-ui-c1ada31b5812 class="crm-detail-footer">
          <button data-v-ui-c1ada31b5812 type="button" class="light crm-button" @click="createOpen = false">
            Отмена</button
          ><button class="crm-button" data-v-ui-c1ada31b5812 :disabled="saving">
            {{ saving ? "Создаём…" : "Создать сделку" }}
          </button>
        </footer>
      </form>
    </div>
    <CrmPipelineSettings
      v-model="settingsOpen"
      :current-id="activePipelineId"
      @changed="load"
      @select="(id: string) => { activePipelineId = id; switchPipeline() }"
    />
    <div data-v-ui-c1ada31b5812 v-if="notice" class="toast">{{ notice }}</div>
  </main>
</template>
