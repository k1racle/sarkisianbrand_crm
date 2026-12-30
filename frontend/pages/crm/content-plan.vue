<script setup lang="ts">
import { Archive, CalendarDays, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Kanban, Lightbulb, List, MessageSquare, Plus, RefreshCw, Search, UserRound, X } from '@lucide/vue';
import { contentPlatforms as platforms, contentFormats as formats, contentStages as stages, contentLocal, contentInstant } from '~/shared/content-plan';
useHead({title:'Контент-план — SARKISIAN CRM'});
const config=useRuntimeConfig(),route=useRoute(),{token,user}=useWorkspaceSession(),{can}=useWorkspaceAccess();
const writable=computed(()=>can('content_plan.write'));
const request=<T=any>(path='',options:any={})=>$fetch<T>(`/crm/content-plan${path}`,{baseURL:config.public.apiBase,...options,headers:{Authorization:`Bearer ${token.value}`},retry:0});
const items=ref<any[]>([]),team=ref<any[]>([]),total=ref(0),loading=ref(false),busy=ref(false),error=ref(''),notice=ref('');
const zone=ref('Europe/Moscow');
const view=ref('calendar'),search=ref(''),platform=ref(''),status=ref(''),assignee=ref(''),archived=ref(false),period=ref('month'),date=ref(contentLocal(new Date().toISOString(),zone.value).slice(0,10));
const contentFiltersOpen=ref(false);
const opened=ref(false),selected=ref<any>(null),baseline=ref(''),formError=ref(''),comments=ref<any[]>([]),comment=ref(''),commentsMore=ref(false),attachmentBusy=ref(false);
const blank=()=>({title:'',platforms:['INSTAGRAM'],brand:'',format:'REELS',assignedToId:user.value?.id||'',campaign:'',brief:'',script:'',caption:'',cta:'',scheduledAt:'',timezone:zone.value,status:'IDEA',publishedUrl:''});
const draft=reactive(blank());const dirty=computed(()=>opened.value&&(JSON.stringify(draft)!==baseline.value||!!comment.value.trim()));
const customPlatforms=ref<string[]>([]),customPlatform=ref('');
const platformChoices=computed(()=>[...Object.entries(platforms).map(([value,label])=>({value,label,custom:false})),...customPlatforms.value.map(value=>({value,label:value,custom:true}))]);
function publicationPlatforms(row:any){const values=row.platforms?.length?row.platforms:[row.platform];return values.map((value:string)=>platforms[value]||value).filter(Boolean).join(', ');}
function publicationMeta(row:any){return [row.brand,publicationPlatforms(row)].filter(Boolean).join(' · ');}
function addCustomPlatform(){const value=customPlatform.value.trim();if(!value||platformChoices.value.some(option=>option.value.toLocaleLowerCase('ru')===value.toLocaleLowerCase('ru')))return;customPlatforms.value.push(value);draft.platforms.push(value);customPlatform.value='';}
function removeCustomPlatform(value:string){customPlatforms.value=customPlatforms.value.filter(item=>item!==value);draft.platforms=draft.platforms.filter(item=>item!==value);}
function discard(){return !busy.value&&!attachmentBusy.value&&(!dirty.value||window.confirm('Закрыть без сохранения изменений и комментария?'));}
function close(){if(discard()){opened.value=false;formError.value='';}}
const {panel,keyboard}=useCatalogDialog(computed(()=>opened.value),close);
onBeforeRouteLeave(()=>discard());
function beforeUnload(e:BeforeUnloadEvent){if(dirty.value||busy.value||attachmentBusy.value){e.preventDefault();e.returnValue='';}}
const person=(p:any)=>[p?.firstName,p?.lastName].filter(Boolean).join(' ')||p?.email||'Не назначен';
const message=(e:any)=>Array.isArray(e?.data?.message)?e.data.message.join(', '):e?.data?.message||e?.message||'Не удалось выполнить действие';
const dayKey=(row:any)=>contentLocal(row.scheduledAt,zone.value).slice(0,10);
const today=computed(()=>contentLocal(new Date().toISOString(),zone.value).slice(0,10));
const bounds=computed(()=>{const start=new Date(date.value+'T12:00:00Z');if(period.value==='month')start.setUTCDate(1);else start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);const end=new Date(start);if(period.value==='month')end.setUTCMonth(end.getUTCMonth()+1);else end.setUTCDate(end.getUTCDate()+7);return {from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10)};});
const days=computed(()=>{const result:string[]=[];const d=new Date(bounds.value.from+'T12:00:00Z');while(d.toISOString().slice(0,10)<bounds.value.to){result.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1);}return result;});
const heading=computed(()=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date.value+'T12:00:00Z')));
const planned=computed(()=>items.value.filter(x=>x.scheduledAt)),unscheduled=computed(()=>items.value.filter(x=>!x.scheduledAt));
const hasFilters=computed(()=>Boolean(search.value||platform.value||status.value||assignee.value));
function resetFilters(){search.value='';platform.value='';status.value='';assignee.value='';}
const humanDay=(value:string)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
const periodHeading=computed(()=>period.value==='month'?heading.value:humanDay(bounds.value.from)+' — '+humanDay(days.value.at(-1)!));
const calendarCells=computed(()=>{
 if(period.value!=='month')return days.value;
 const leading=(new Date(bounds.value.from+'T12:00:00Z').getUTCDay()+6)%7,start=new Date(bounds.value.from+'T12:00:00Z');
 return Array.from({length:42},(_,index)=>{const day=new Date(start);day.setUTCDate(day.getUTCDate()+index-leading);return day.toISOString().slice(0,10);});
});
const insideMonth=(day:string)=>period.value!=='month'||day.startsWith(bounds.value.from.slice(0,7));
const focusedDay=ref(date.value);
watch(bounds,value=>{if(focusedDay.value<value.from||focusedDay.value>=value.to)focusedDay.value=today.value>=value.from&&today.value<value.to?today.value:value.from;});
const focusedItems=computed(()=>planned.value.filter(row=>dayKey(row)===focusedDay.value));
const plannedGroups=computed(()=>[...new Set(planned.value.map(dayKey))].sort().map(day=>({day,items:planned.value.filter(row=>dayKey(row)===day).sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt))})));
function goToday(){date.value=today.value;focusedDay.value=today.value;}
const late=(row:any)=>row.status!=='PUBLISHED'&&row.scheduledAt&&new Date(row.scheduledAt).getTime()<Date.now();
let sequence=0,timer:ReturnType<typeof setTimeout>|undefined;
async function load(more=false){const seq=++sequence;loading.value=true;error.value='';try{const result=await request<any>('',{query:{from:contentInstant(bounds.value.from+'T00:00',zone.value),to:contentInstant(bounds.value.to+'T00:00',zone.value),search:search.value||undefined,platform:platform.value||undefined,status:status.value||undefined,assignedToId:assignee.value||undefined,archived:String(archived.value),offset:more?items.value.length:0}});if(seq!==sequence)return;items.value=more?[...items.value,...result.items]:result.items;total.value=result.total;}catch(e){if(seq===sequence)error.value=message(e);}finally{if(seq===sequence)loading.value=false;}}
watch([search,platform,status,assignee,archived,date,period,zone],(next,previous)=>{clearTimeout(timer);++sequence;if(next[0]!==previous[0])timer=setTimeout(()=>load(),300);else void load();});
function shift(direction:number){const d=new Date(date.value+'T12:00:00Z');if(period.value==='month'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+direction);}else d.setUTCDate(d.getUTCDate()+7*direction);date.value=d.toISOString().slice(0,10);}
function setForm(row:any){customPlatforms.value=(row?.platforms||[]).filter((value:string)=>!platforms[value]);Object.assign(draft,blank(),row?{title:row.task.title,platforms:row.platforms?.length?row.platforms:[row.platform],brand:row.brand||'',format:row.format,assignedToId:row.task.assignedToId,campaign:row.campaign,brief:row.brief,script:row.script,caption:row.caption,cta:row.cta,scheduledAt:contentLocal(row.scheduledAt,row.timezone),timezone:row.timezone,status:row.status,publishedUrl:row.publishedUrl}:{});baseline.value=JSON.stringify(draft);}
async function open(row:any=null,day=''){if(!discard())return;selected.value=row;setForm(row);if(day){draft.scheduledAt=day+'T12:00';baseline.value=JSON.stringify(draft);}formError.value='';comment.value='';comments.value=[];opened.value=true;if(row)await loadComments();}
async function loadComments(more=false){const id=selected.value?.id;if(!id)return;try{const result=await request<any[]>(`/${id}/comments`,{query:{before:more?comments.value.at(-1)?.id:undefined}});if(selected.value?.id!==id)return;comments.value=more?[...comments.value,...result]:result;commentsMore.value=result.length===30;}catch(e){formError.value=message(e);}}
function payload(){return {title:draft.title.trim(),platforms:draft.platforms,brand:draft.brand.trim(),format:draft.format,assignedToId:draft.assignedToId||undefined,campaign:draft.campaign,brief:draft.brief,script:draft.script,caption:draft.caption,cta:draft.cta,scheduledAt:contentInstant(draft.scheduledAt,draft.timezone),timezone:draft.timezone};}
async function save(){if(busy.value||attachmentBusy.value||!writable.value)return;busy.value=true;formError.value='';try{const body:any=payload();if(!body.title)throw new Error('Введите тему публикации');if(!body.platforms.length)throw new Error('Выберите хотя бы одну площадку');if(selected.value?.id){body.version=selected.value.version;body.status=draft.status;body.publishedUrl=draft.publishedUrl;}
 if(selected.value?.sourceId)body.sourceId=selected.value.sourceId;
 const row=await request<any>(selected.value?.id?`/${selected.value.id}`:'',{method:selected.value?.id?'PATCH':'POST',body});selected.value=row;setForm(row);notice.value='Публикация сохранена';await load();await loadComments();}catch(e){formError.value=message(e);}finally{busy.value=false;}}
async function action(kind:'approve'|'archive'|'restore'){if(busy.value||attachmentBusy.value||!selected.value?.id)return;if(dirty.value){formError.value='Сначала сохраните изменения';return;}if(kind==='archive'&&!window.confirm('Переместить публикацию в архив? Материалы и задача сохранятся.'))return;
 busy.value=true;formError.value='';try{const row=await request<any>(`/${selected.value.id}/${kind}`,{method:'POST',body:{version:selected.value.version}});selected.value=row;setForm(row);if(kind!=='approve')opened.value=false;await load();await loadComments();}catch(e){formError.value=message(e);}finally{busy.value=false;}}
function variant(){if(!discard()||!selected.value?.id)return;const source=selected.value;selected.value={sourceId:source.id};draft.status='IDEA';draft.scheduledAt='';draft.publishedUrl='';comment.value='';comments.value=[];baseline.value=JSON.stringify(draft);notice.value='Выберите площадку и время для новой версии. Материалы будут прикреплены автоматически.';}
async function addComment(){if(busy.value||!comment.value.trim()||!selected.value?.id)return;busy.value=true;try{const row=await request<any>(`/${selected.value.id}/comments`,{method:'POST',body:{body:comment.value}});comments.value=[row,...comments.value];comment.value='';}catch(e){formError.value=message(e);}finally{busy.value=false;}}
async function move(id:string,next:string){const row=items.value.find(x=>x.id===id);if(!row||busy.value||!writable.value||archived.value)return;busy.value=true;error.value='';try{await request(`/${id}`,{method:'PATCH',body:{version:row.version,status:next}});await load();}catch(e){error.value=message(e);}finally{busy.value=false;}}
const drag=useCrmCardDrag((id,next)=>move(id,next));
async function moveDay(e:DragEvent,day:string){e.preventDefault();const id=e.dataTransfer?.getData('text/plain'),row=items.value.find(x=>x.id===id);if(!row||busy.value||!writable.value||archived.value)return;busy.value=true;try{await request(`/${row.id}`,{method:'PATCH',body:{version:row.version,scheduledAt:contentInstant(day+'T'+(contentLocal(row.scheduledAt,zone.value).slice(11)||'12:00'),zone.value)}});await load();}catch(err){error.value=message(err);}finally{busy.value=false;}}
async function fresh(){if(!discard())return;try{const row=await request<any>(`/${selected.value.id}`);selected.value=row;setForm(row);formError.value='';await loadComments();}catch(e){formError.value=message(e);}}
async function attachmentsChanged(){const id=selected.value?.id;if(!id)return;try{const row=await request<any>(`/${id}`);if(selected.value?.id!==id)return;selected.value=row;if(row.status==='REVIEW'&&draft.status!=='REVIEW'){draft.status='REVIEW';notice.value='Материалы изменились. Публикацию нужно согласовать повторно.';}await load();}catch(e){formError.value=message(e);}}
onMounted(async()=>{if(window.innerWidth<=800)view.value='list';window.addEventListener('beforeunload',beforeUnload);await load();try{team.value=await request<any[]>('/team');if(typeof route.query.id==='string')await open(await request('/'+route.query.id));}catch(e){error.value=message(e);}});
onBeforeUnmount(()=>{sequence++;clearTimeout(timer);window.removeEventListener('beforeunload',beforeUnload);});
</script>
<template>
 <main class="crm-work-page crm-content-page crm-standard crm-operational-page crm-ops-content-plan crm-task-layout">
  <header class="crm-work-header crm-page-header"><div><h1>Контент-план</h1><p>Публикации, идеи и согласование материалов команды</p></div><div class="crm-work-actions"><button class="crm-work-button crm-button crm-button--refresh" :disabled="loading" @click="load()"><RefreshCw :size="18" />Обновить</button><button v-if="writable" class="crm-primary-button crm-button crm-button--primary" @click="open()"><Plus :size="18" />Новая публикация</button></div></header>
  <p v-if="error" role="alert" class="crm-work-error">{{ error }}<button class="crm-button" :disabled="loading" @click="load()">Повторить загрузку</button></p><p v-if="notice" role="status" class="crm-content-notice">{{ notice }}</p>
  <section class="crm-content-workbar crm-surface crm-task-controls" aria-label="Управление контент-планом">
    <div class="crm-content-navigation crm-task-viewbar">
      <div class="crm-content-date-controls">
        <div class="crm-content-period-picker"><button class="crm-button crm-button--icon" aria-label="Предыдущий период" @click="shift(-1)"><ChevronLeft :size="18" /></button><strong>{{ periodHeading }}</strong><button class="crm-button crm-button--icon" aria-label="Следующий период" @click="shift(1)"><ChevronRight :size="18" /></button></div>
        <button class="crm-button" @click="goToday">Сегодня</button>
        <select class="crm-input" v-model="period" aria-label="Период"><option value="month">Месяц</option><option value="week">Неделя</option></select>
      </div>
      <div class="crm-content-view-switch" role="group" aria-label="Вид контент-плана">
        <button class="crm-button" :aria-pressed="view==='calendar'" @click="view='calendar'"><CalendarDays :size="18" /><span>Календарь</span></button>
        <button class="crm-button" :aria-pressed="view==='list'" @click="view='list'"><List :size="18" /><span>Список</span></button>
        <button class="crm-button" :aria-pressed="view==='board'" @click="view='board'"><Kanban :size="18" /><span>Доска</span></button>
      </div>
    </div>
    <div class="crm-content-filterbar" :class="{'is-expanded':contentFiltersOpen}" aria-label="Фильтры контент-плана">
      <div class="crm-input-group crm-content-filter-search"><Search :size="18" aria-hidden="true" /><input class="crm-input" v-model="search" type="search" placeholder="Тема, текст или кампания" aria-label="Поиск публикаций" /><button v-if="search" class="crm-directory-clear crm-button crm-button--icon" aria-label="Очистить поиск" @click="search=''"><X :size="16" /></button></div>
      <button class="crm-button crm-ops-filter-toggle" type="button" :aria-expanded="contentFiltersOpen" aria-controls="content-platform-filter content-status-filter content-assignee-filter content-archive-filter" @click="contentFiltersOpen=!contentFiltersOpen">Фильтры<span v-if="platform||status||assignee||archived"> · {{ Number(Boolean(platform))+Number(Boolean(status))+Number(Boolean(assignee))+Number(archived) }}</span></button>
      <select id="content-platform-filter" class="crm-input crm-content-advanced" v-model="platform" aria-label="Площадка"><option value="">Все площадки</option><option v-for="(name,key) in platforms" :key="key" :value="key">{{ name }}</option></select>
      <select id="content-status-filter" class="crm-input crm-content-advanced" v-model="status" aria-label="Этап"><option value="">Все этапы</option><option v-for="(name,key) in stages" :key="key" :value="key">{{ name }}</option></select>
      <select id="content-assignee-filter" class="crm-input crm-content-advanced" v-model="assignee" aria-label="Ответственный"><option value="">Вся команда</option><option v-for="p in team" :key="p.id" :value="p.id">{{ person(p) }}</option></select>
      <button id="content-archive-filter" class="crm-button crm-content-advanced" :aria-pressed="archived" @click="archived=!archived"><Archive :size="16" />Архив</button>
    </div>
    <div v-if="hasFilters||archived" class="crm-content-filter-state"><small>{{ archived?'Показаны архивные публикации':'Применены фильтры' }}</small><button v-if="hasFilters" class="crm-button crm-button--text" @click="resetFilters"><X :size="15" />Сбросить фильтры</button><button v-if="archived" class="crm-button crm-button--text" @click="archived=false">Вернуться к плану</button></div>
  </section>

  <div class="crm-content-result-bar"><span role="status">{{ error?'Не удалось обновить план':loading?'Обновляем план…':'Найдено: '+total }}</span><small>Время публикаций · {{ zone }}</small></div>
  <div v-if="view==='board'" class="crm-content-board crm-board" :aria-busy="loading">
    <section class="crm-board-column crm-surface" v-for="(name,key) in stages" :key="key" :data-crm-drop="key" @dragover.prevent @drop.prevent="move(drag.active.value || $event.dataTransfer?.getData('text/plain') || '', String(key)); drag.finish()">
      <header><h2>{{ name }}</h2><small>{{ items.filter(x=>x.status===key).length }}</small></header>
      <article role="button" tabindex="0" @keydown.enter="open(row)" @keydown.space.prevent="open(row)" v-for="row in items.filter(x=>x.status===key)" :key="row.id" class="crm-publication crm-item-card crm-card-action" :draggable="writable&&!archived" :data-crm-card="row.id" @dragstart="drag.start($event,row.id)" @dragend="drag.finish" @touchstart="drag.touchStart($event,row.id)" @click="drag.allowClick()&&open(row)">
        <small>{{ publicationMeta(row) }} · {{ formats[row.format] }}</small><strong>{{ row.task.title }}</strong><time :class="{'crm-content-late':late(row)}">{{ row.scheduledAt?humanDay(dayKey(row))+' · '+contentLocal(row.scheduledAt,zone).slice(11):'Без даты' }}</time><small>{{ person(row.task.assignedTo) }}</small>
      </article>
      <p v-if="!error && !items.some(x=>x.status===key)" class="crm-content-column-empty">Пока нет публикаций</p>
    </section>
  </div>

  <div v-else class="crm-content-planner" :aria-busy="loading">
    <section class="crm-surface crm-content-schedule" :aria-label="view==='calendar'?'Календарь публикаций':'Запланированные публикации'">
      <header class="crm-content-section-heading"><div><h2>{{ archived?'Архив по датам':'План публикаций' }}</h2><small>{{ humanDay(bounds.from) }} — {{ humanDay(days.at(-1)!) }} · С датой: {{ planned.length }}{{ items.length<total?' в загруженной части':'' }}</small></div><CalendarDays :size="20" /></header>
      <template v-if="view==='calendar'">
        <div class="crm-content-weekdays" aria-hidden="true"><span v-for="day in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="day">{{ day }}</span></div>
        <div class="crm-content-month-grid">
          <section v-for="day in calendarCells" :key="day" class="crm-content-date-cell" :class="{'is-today':day===today,'is-selected':day===focusedDay,'is-outside':!insideMonth(day)}" @dragover.prevent @drop="insideMonth(day)&&moveDay($event,day)">
            <header><span class="crm-content-desktop-day">{{ Number(day.slice(-2)) }}</span><button class="crm-content-day-number crm-button crm-card-action" :disabled="!insideMonth(day)" :aria-label="'Публикации на '+humanDay(day)" :aria-pressed="focusedDay===day" @click="focusedDay=day"><span>{{ Number(day.slice(-2)) }}</span></button><button v-if="writable&&!archived&&insideMonth(day)" class="crm-button crm-button--icon crm-content-day-add" :aria-label="'Добавить публикацию на '+day" @click="open(null,day)"><Plus :size="15" /></button></header>
            <span v-if="planned.some(x=>dayKey(x)===day)" class="crm-content-day-count">{{ planned.filter(x=>dayKey(x)===day).length }}</span>
            <button v-for="row in planned.filter(x=>dayKey(x)===day).slice(0,1)" :key="row.id" :draggable="writable&&!archived" class="crm-publication crm-button crm-card-action crm-item-card crm-content-calendar-entry" :title="row.task.title" @dragstart="$event.dataTransfer?.setData('text/plain',row.id)" @click="open(row)">
              <small :class="{'crm-content-late':late(row)}">{{ contentLocal(row.scheduledAt,zone).slice(11) }} · {{ publicationMeta(row) }}</small><strong>{{ row.task.title }}</strong><span class="crm-badge" :data-stage="row.status">{{ stages[row.status] }}</span>
            </button>
            <button v-if="planned.filter(x=>dayKey(x)===day).length>1" class="crm-button crm-card-action crm-content-day-more" @click="focusedDay=day">Ещё {{ planned.filter(x=>dayKey(x)===day).length-1 }}</button>
          </section>
        </div>
        <section class="crm-content-day-agenda" aria-label="Публикации выбранного дня">
          <header><strong>{{ humanDay(focusedDay) }}</strong><button v-if="writable&&!archived" class="crm-button crm-button--icon" :aria-label="'Добавить публикацию на '+focusedDay" @click="open(null,focusedDay)"><Plus :size="16" /></button></header>
          <button v-for="row in focusedItems" :key="row.id" class="crm-publication crm-button crm-card-action crm-item-card" @click="open(row)"><small>{{ contentLocal(row.scheduledAt,zone).slice(11) }} · {{ publicationMeta(row) }}</small><strong>{{ row.task.title }}</strong><span class="crm-badge" :data-stage="row.status">{{ stages[row.status] }}</span></button>
          <p v-if="!error && !focusedItems.length">На этот день публикаций нет.</p>
        </section>
      </template>
      <template v-else>
        <div v-for="group in plannedGroups" :key="group.day" class="crm-content-date-group"><h3>{{ humanDay(group.day) }} <span>{{ group.items.length }}</span></h3>
          <button v-for="row in group.items" :key="row.id" class="crm-publication crm-button crm-card-action crm-item-card crm-content-list-entry" @click="open(row)"><time :class="{'crm-content-late':late(row)}">{{ contentLocal(row.scheduledAt,zone).slice(11) }}</time><span class="crm-content-entry-title"><strong>{{ row.task.title }}</strong><small>{{ publicationMeta(row) }} · {{ formats[row.format] }}<template v-if="row.campaign"> · {{ row.campaign }}</template></small><small class="crm-content-entry-person"><UserRound :size="14" />{{ person(row.task.assignedTo) }}</small></span><span class="crm-badge" :data-stage="row.status">{{ stages[row.status] }}</span><ChevronRight :size="16" /></button>
        </div>
        <div v-if="!loading&&!error&&!planned.length" class="crm-content-empty">
          <CalendarDays :size="28" /><h2>{{ hasFilters?'Публикации не найдены':archived?'Архив за этот период пуст':'Период пока свободен' }}</h2><p>{{ hasFilters?'Измените условия поиска или сбросьте фильтры.':unscheduled.length?'Идеи без даты находятся рядом. Откройте идею и назначьте время публикации.':'Добавьте публикацию на нужный день или начните с идеи без даты.' }}</p><button v-if="hasFilters" class="crm-button" @click="resetFilters">Сбросить фильтры</button><button v-else-if="writable&&!archived" class="crm-button" @click="open(null,focusedDay)"><Plus :size="16" />Запланировать публикацию</button>
        </div>
      </template>
    </section>
    <aside class="crm-content-ideas crm-surface" aria-label="Идеи без даты">
      <header class="crm-content-section-heading"><div><h2>Идеи без даты <span>{{ unscheduled.length }}</span></h2><small>Назначьте день, когда материал будет готов</small></div><Lightbulb :size="20" /></header>
      <div class="crm-content-idea-list">
        <button v-for="row in unscheduled" :key="row.id" class="crm-publication crm-button crm-card-action crm-item-card crm-content-idea" @click="open(row)"><small>{{ publicationMeta(row) }} · {{ formats[row.format] }}</small><strong>{{ row.task.title }}</strong><span class="crm-badge" :data-stage="row.status">{{ stages[row.status] }}</span><small class="crm-content-entry-person"><UserRound :size="14" />{{ person(row.task.assignedTo) }}</small></button>
        <div v-if="!loading&&!error&&!unscheduled.length" class="crm-content-ideas-empty"><Lightbulb :size="26" /><strong>{{ archived?'Нет идей в архиве':'Место для новых идей' }}</strong><p>{{ hasFilters?'По этим фильтрам идей без даты нет.':'Сохраните тему сейчас. Сценарий, материалы и дату можно добавить позже.' }}</p></div>
        <button v-if="writable&&!archived" class="crm-button crm-content-add-idea" @click="open()"><Plus :size="16" />Добавить идею</button>
      </div>
    </aside>
  </div>
  <button v-if="items.length<total" :disabled="loading" class="crm-work-button crm-button crm-content-load-more" @click="load(true)">Показать ещё · {{ total-items.length }}</button>
  <p class="crm-muted crm-content-footnote">Публикации размещаются вручную. После размещения добавьте ссылку в карточку и выберите этап «Опубликовано».</p>  <Teleport to="body"><div v-if="opened" class="crm-work-overlay admin-dialog-backdrop crm-detail-backdrop" @click.self="close"><section ref="panel" class="admin-dialog admin-dialog--drawer crm-detail-card crm-content-editor" tabindex="-1" role="dialog" aria-modal="true" aria-label="Карточка публикации" @keydown="keyboard">
   <header class="crm-work-header"><div><h2>{{ selected?.id?'Публикация':selected?.sourceId?'Версия для другой площадки':'Новая публикация' }}</h2><p class="crm-muted">{{ selected?.archivedAt?'В архиве':selected?.approvedAt?'Сценарий и текст согласованы':'Подготовка и согласование материала' }}</p></div><button class="crm-icon-button crm-button crm-button--icon" aria-label="Закрыть публикацию" @click="close"><X :size="20" /></button></header>
   <div class="admin-dialog-body crm-detail-body">
   <p v-if="formError" class="crm-work-error" role="alert">{{ formError }}<button v-if="selected?.id" class="crm-work-button crm-button" @click="fresh">Перезагрузить карточку</button></p>
   <form id="crm-publication-form" @submit.prevent="save"><fieldset :disabled="busy||!writable||!!selected?.archivedAt" class="crm-content-fields">
    <label class="wide crm-field">Тема публикации<input class="crm-input" v-model="draft.title" maxlength="200" required /></label>
    <label class="crm-field">Бренд<input class="crm-input" v-model="draft.brand" maxlength="100" placeholder="Например, SARKISIAN" /></label>
    <label class="crm-field">Формат<select class="crm-input" v-model="draft.format"><option v-for="(name,key) in formats" :key="key" :value="key">{{ name }}</option></select></label>
    <fieldset class="wide crm-field crm-content-platform-picker"><legend>Площадки · {{ draft.platforms.length }}</legend>
     <div class="crm-content-platform-options"><label v-for="option in platformChoices" :key="option.value" class="crm-toggle-row"><span>{{ option.label }}</span><input v-model="draft.platforms" class="crm-check" type="checkbox" :value="option.value" /></label></div>
     <div class="crm-content-platform-add"><label class="crm-field">Новая площадка<input v-model="customPlatform" class="crm-input" maxlength="40" placeholder="Например, Facebook" @keydown.enter.prevent="addCustomPlatform" /></label><button type="button" class="crm-button" :disabled="!customPlatform.trim()" @click="addCustomPlatform"><Plus :size="16" />Добавить</button></div>
     <div v-if="customPlatforms.length" class="crm-content-platform-custom"><span v-for="value in customPlatforms" :key="value">{{ value }}<button type="button" class="crm-button crm-button--icon" :aria-label="`Удалить площадку ${value}`" @click="removeCustomPlatform(value)"><X :size="14" /></button></span></div>
     <p class="crm-inline-note">Можно выбрать несколько площадок. Своя площадка добавляется к списку, удалить её можно крестиком.</p>
    </fieldset>
    <label class="crm-field">Когда публикуем<input class="crm-input" v-model="draft.scheduledAt" type="datetime-local" /></label><label class="crm-field">Часовой пояс<input class="crm-input" v-model="draft.timezone" placeholder="Europe/Moscow" required /></label><label class="crm-field">Ответственный<select class="crm-input" v-model="draft.assignedToId" aria-label="Ответственный" required><option v-for="p in team" :key="p.id" :value="p.id">{{ person(p) }}</option></select></label><label class="crm-field">Кампания / рубрика<input class="crm-input" v-model="draft.campaign" maxlength="150" placeholder="Например, запуск новой коллекции" /></label>
    <label class="crm-field" v-if="selected?.id">Этап<select class="crm-input" v-model="draft.status"><option v-for="(name,key) in stages" :key="key" :value="key">{{ name }}</option></select></label><label class="crm-field" v-if="selected?.id">Ссылка на публикацию<input class="crm-input" v-model="draft.publishedUrl" type="url" maxlength="2048" placeholder="https://…" /></label>
    <label class="wide crm-field">Задача и идея<textarea class="crm-input" v-model="draft.brief" rows="3" maxlength="10000" placeholder="Для кого материал, что показываем и какой результат хотим получить" /></label><label class="wide crm-field">Сценарий<textarea class="crm-input" v-model="draft.script" rows="7" maxlength="30000" placeholder="Зацепка → сцены и реплики → демонстрация → финал. Можно указать таймкоды и что должно быть в кадре." /></label><label class="wide crm-field">Текст публикации<textarea class="crm-input" v-model="draft.caption" rows="4" maxlength="10000" /></label><label class="wide crm-field">Призыв к действию<input class="crm-input" v-model="draft.cta" maxlength="1000" placeholder="Что зритель должен сделать после просмотра" /></label></fieldset>
    <p v-if="selected?.approvedAt" class="crm-content-notice">При изменении сценария или текста потребуется повторное согласование. Перед правкой переведите материал на этап «Согласование».</p>
   </form>
   <div v-if="selected?.id" class="crm-content-related"><section class="crm-content-action-panel" aria-label="Действия и вложения публикации"><div class="crm-work-actions crm-content-related-actions"><NuxtLink v-if="can('crm.read')" class="crm-work-button crm-button" :to="`/crm/tasks?task=${selected.taskId}`"><ExternalLink :size="16" />Задача подготовки</NuxtLink><button v-if="writable&&!selected.archivedAt" class="crm-work-button crm-button" :disabled="busy" @click="variant"><Copy :size="16" />Версия для площадки</button><button v-if="writable" class="crm-work-button crm-button" :disabled="busy" @click="action(selected.archivedAt?'restore':'archive')"><Archive :size="16" />{{ selected.archivedAt?'Восстановить':'В архив' }}</button></div>
    <CrmTaskFiles :key="selected.id" :task-id="selected.taskId" :publication-id="selected.id" compact @busy="attachmentBusy=$event" @changed="attachmentsChanged" /></section>
    <section class="crm-content-comments"><h3 class="crm-icon-heading"><MessageSquare :size="18" aria-hidden="true" /><span>Обсуждение и согласование</span></h3><div v-if="writable" class="crm-content-comment-form"><label class="crm-field">Комментарий<textarea class="crm-input" v-model="comment" maxlength="10000" rows="3" @keydown.ctrl.enter.prevent="addComment" /></label><button class="crm-work-button crm-button" :disabled="busy||!comment.trim()" @click="addComment">Отправить комментарий</button></div><article v-for="entry in comments" :key="entry.id"><header><strong>{{ person(entry.author) }}</strong><time>{{ new Date(entry.createdAt).toLocaleString('ru-RU',{timeZone:zone}) }}</time></header><p>{{ entry.body }}</p></article><button v-if="commentsMore" class="crm-work-button crm-button" @click="loadComments(true)">Предыдущие комментарии</button></section>
   </div>
   </div>
   <footer class="crm-detail-footer">
     <button type="button" class="crm-button" :disabled="busy||attachmentBusy" @click="close">Закрыть</button>
     <button v-if="selected?.id&&can('content_plan.approve')&&draft.status==='REVIEW'&&!selected.approvedAt&&!selected.archivedAt" type="button" class="crm-button" :disabled="busy||attachmentBusy" @click="action('approve')">Согласовать</button>
     <button v-if="writable&&!selected?.archivedAt" type="submit" form="crm-publication-form" class="crm-button crm-button--primary" :disabled="busy||attachmentBusy"><Check :size="18" />{{ busy?'Сохраняем…':'Сохранить' }}</button>
   </footer>
  </section></div></Teleport>
 </main>
</template>
