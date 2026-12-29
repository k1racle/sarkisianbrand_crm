<script setup lang="ts">
import { Check, Clock3, FileCheck2, UserRound, X } from '@lucide/vue';
const props = defineProps<{ memo: any; busy: boolean }>();
const emit = defineEmits<{ respond: [payload: { decision: 'APPROVED' | 'REJECTED'; reason: string }] }>();
const declining = ref(false), reason = ref('');
const myApproval = computed(() => props.memo.approvals.find((row: any) => row.canRespond));
const statusLabel = (status: string) => ({ PENDING_APPROVAL: 'На согласовании', APPROVED: 'Согласована и передана исполнителю', REJECTED: 'Отклонена' }[status] || status);
const responseLabel = (status: string) => ({ PENDING: 'Ждём ответа', APPROVED: 'Согласовано', REJECTED: 'Отклонено' }[status] || status);
const person = (user: any) => [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Сотрудник';
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '';
const counts = computed(() => ({ accepted: props.memo.approvals.filter((row: any) => row.status === 'APPROVED').length, pending: props.memo.approvals.filter((row: any) => row.status === 'PENDING').length, rejected: props.memo.approvals.filter((row: any) => row.status === 'REJECTED').length }));
</script>

<template>
  <section class="task-memo-card" aria-label="Согласование служебной записки">
    <header><span class="task-memo-card__icon"><FileCheck2 :size="20" /></span><div><p>СЛУЖЕБНАЯ ЗАПИСКА</p><h3>{{ statusLabel(memo.status) }}</h3></div></header>
    <p class="task-memo-card__executor"><UserRound :size="16" /><span>Исполнитель: <strong>{{ person(memo.executor) }}</strong>. Получит задачу после одобрения всеми.</span></p>
    <p class="task-memo-card__summary">Согласовали {{ counts.accepted }} · ждём {{ counts.pending }} · отклонили {{ counts.rejected }}</p>
    <div class="task-memo-card__people">
      <article v-for="approval in memo.approvals" :key="approval.id"><div><strong>{{ person(approval.approver) }}</strong><small :data-status="approval.status"><Clock3 v-if="approval.status === 'PENDING'" :size="13" /><Check v-else-if="approval.status === 'APPROVED'" :size="13" /><X v-else :size="13" />{{ responseLabel(approval.status) }}</small></div><p v-if="approval.comment">{{ approval.comment }}</p><small v-if="approval.respondedAt">{{ dateTime(approval.respondedAt) }}</small></article>
    </div>
    <p v-if="memo.status === 'REJECTED' && memo.rejectionReason" class="task-memo-card__rejection">Причина отклонения: {{ memo.rejectionReason }}</p>
    <section v-if="myApproval" class="task-memo-card__response" aria-label="Ваше решение по служебной записке">
      <h4>Требуется ваше согласование</h4><p>Проверьте содержание и вложения. Для работы исполнителя нужно одобрение всех согласующих.</p>
      <div class="crm-action-bar"><button type="button" class="crm-button crm-button--primary" :disabled="busy" @click="emit('respond', { decision: 'APPROVED', reason: '' })"><Check :size="16" />Согласовать</button><button type="button" class="crm-button" :disabled="busy" @click="declining = !declining"><X :size="16" />Отклонить</button></div>
      <template v-if="declining"><label class="crm-field">Причина отклонения<textarea v-model="reason" class="crm-input" rows="3" maxlength="2000" :disabled="busy" placeholder="Что нужно исправить или уточнить" /></label><button type="button" class="crm-button" :disabled="busy || !reason.trim()" @click="emit('respond', { decision: 'REJECTED', reason: reason.trim() })">Отправить отклонение</button></template>
    </section>
  </section>
</template>

<style scoped>
.task-memo-card{display:grid;gap:14px;padding:16px;border:1px solid var(--crm-line);border-radius:14px;background:var(--crm-bg)}.task-memo-card>header{display:flex;align-items:center;gap:11px}.task-memo-card__icon{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:var(--crm-tint);color:var(--crm-accent)}.task-memo-card header p{margin:0 0 4px;color:var(--crm-accent);font-size:10px;font-weight:750;letter-spacing:.07em}.task-memo-card h3{margin:0;font-size:16px;line-height:1.4}.task-memo-card__executor{display:flex;align-items:flex-start;gap:8px;margin:0;font-size:12px;line-height:1.5}.task-memo-card__executor svg{flex:none;margin-top:2px;color:var(--crm-accent)}.task-memo-card__summary{margin:0;color:var(--crm-muted);font-size:12px}.task-memo-card__people{display:grid;gap:8px}.task-memo-card__people article{display:grid;gap:5px;padding:10px 12px;border:1px solid var(--crm-line);border-radius:10px;background:var(--crm-surface)}.task-memo-card__people article>div{display:flex;align-items:center;justify-content:space-between;gap:12px}.task-memo-card__people strong{font-size:12px}.task-memo-card__people small{display:inline-flex;align-items:center;gap:4px;color:var(--crm-muted);font-size:10px}.task-memo-card__people small[data-status="APPROVED"]{color:#18734b}.task-memo-card__people small[data-status="REJECTED"]{color:#b4233c}.task-memo-card__people p{margin:0;font-size:12px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.task-memo-card__rejection{margin:0;padding:10px 12px;border-radius:10px;background:#fff1f2;color:#b4233c;font-size:12px;line-height:1.5}.task-memo-card__response{display:grid;gap:10px;padding-top:12px;border-top:1px solid var(--crm-line)}.task-memo-card__response h4{margin:0;font-size:14px}.task-memo-card__response>p{margin:0;color:var(--crm-muted);font-size:12px;line-height:1.5}@media(max-width:480px){.task-memo-card__people article>div{align-items:flex-start;flex-direction:column;gap:6px}}
</style>
