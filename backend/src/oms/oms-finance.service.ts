import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { OrderSource, Prisma } from '@prisma/client';
import { CrmReadAccess } from '../crm/read-access';
import { OperationalContext, withOperationalAccess } from '../common/operational-access';
import { orderAccessWhere } from './oms-read.service';
import { ReceivablesQueryDto, ReviewRefundDto } from './dto/order-finance.dto';
import { CreateOneCRequestDto } from '../1c-sync/dto/finance.dto';
import { oneCClosureState, oneCFinanceState, settlementBasis } from '../1c-sync/finance-policy';
import { OneCSyncService } from '../1c-sync/1c-sync.service';
const include = { items: true, execution: true, oneCFinance: true, oneCRequests: { orderBy: [{ createdAt: 'desc' as const }, { id: 'asc' as const }] }, executionOperations: true, _count: { select: { financeEntries: true } }, payments: { select: { id: true, provider: true, status: true, amount: true, currency: true, metadata: true, createdAt: true } } };
export class OmsFinanceService {
 constructor(private readonly prisma: PrismaService, private readonly access: CrmReadAccess, private readonly oneC?: Pick<OneCSyncService, 'stageOrderExport'>) {}
 private run<T>(actor: string, write: boolean, fn: (ctx: OperationalContext) => Promise<T>) {
  return withOperationalAccess(this.prisma, this.access, actor, 'oms', write, async ctx => {
   await this.access.resolve(ctx.db, actor, 'order_finance.read');
   if (write) await this.access.resolve(ctx.db, actor, 'order_finance.write');
   return fn(ctx);
  });
 }
 private view(order: any) {
  const snapshot = order.oneCFinance, state = oneCFinanceState(order);
  const refunds = (order.payments || []).flatMap((payment: any) => {
   const metadata = payment.metadata && typeof payment.metadata === 'object' && !Array.isArray(payment.metadata) ? payment.metadata : {};
   const refund = metadata.refundReconciliation;
   if (!refund) return [];
   return [{ id: payment.id, provider: payment.provider, status: payment.status, amount: payment.amount, currency: payment.currency, state: refund.state || 'REVIEW', refundedAmount: refund.refundedAmount ?? null, providerState: refund.providerState ?? null, access: refund.access || 'NOT_APPLICABLE', accountingReview: refund.accountingReview !== false, observedAt: refund.observedAt || payment.createdAt, reviewedAt: refund.reviewedAt || null, reviewedBy: refund.reviewedBy || null, reviewNote: refund.reviewNote || null }];
  });
  const reasons: string[] = [];
  if (order.execution?.settlementReviewRequired || (order.executionOperations || []).some((op: any) => ['RETURN', 'CANCEL_REMAINDER'].includes(op.kind) && ['REVIEW_REQUIRED', 'PENDING'].includes(op.settlementStatus))) reasons.push('Отмена или возврат товара требует документов сверки 1С');
  if (snapshot && Number(snapshot.refundDue) > 0) reasons.push('1С сообщает сумму к возврату');
  if (refunds.some((refund: any) => refund.accountingReview && !refund.reviewedAt)) reasons.push('Возврат провайдера требует проверки чека и учёта');
  return { id: order.id, orderNumber: order.orderNumber, source: 'ONE_C', updatedAt: order.updatedAt, ...state,
   legacyEntries: order._count.financeEntries, currency: order.currency, closure: oneCClosureState(order),
   snapshot: snapshot ? { revision: snapshot.revision, asOf: snapshot.asOf, validUntil: snapshot.validUntil, receivedAt: snapshot.receivedAt, total: snapshot.total, paid: snapshot.paid, refunded: snapshot.refunded, debt: snapshot.debt, refundDue: snapshot.refundDue, paymentDueAt: snapshot.paymentDueAt, documents: snapshot.documents, closeReason: snapshot.closeReason, adjustments: snapshot.adjustments } : null,
   review: { required: reasons.length > 0, reasons }, refunds,
   requests: order.oneCRequests.map((r: any) => ({ id: r.id, kind: r.kind, comment: r.comment, status: r.status, responseMessage: r.responseMessage, externalDocumentId: r.externalDocumentId, actorName: r.actorName, createdAt: r.createdAt, updatedAt: r.updatedAt })),
   operations: order.executionOperations.filter((op: any) => ['RETURN','CANCEL_REMAINDER'].includes(op.kind)).map((op: any) => ({ id: op.id, kind: op.kind, reason: op.reason, createdAt: op.createdAt, settlementStatus: op.settlementStatus })) };
 }
 get(actor: string, id: string) { return this.run(actor, false, async ctx => {
  const order = await ctx.db.order.findFirst({ where: { AND: [orderAccessWhere(ctx), { id }] }, include });
  if (!order) throw new NotFoundException('Заказ не найден или недоступен');
  return this.view(order);
 }); }
 list(actor: string, query: ReceivablesQueryDto) { return this.run(actor, false, async ctx => {
  const page = query.page || 1, limit = 30;
  const where: Prisma.OrderWhereInput = { AND: [orderAccessWhere(ctx), ...(query.channel && query.channel !== 'ALL' ? [{ source: query.channel as OrderSource }] : query.channel === 'ALL' ? [] : [{ source: 'B2B' as const }]), ...(query.search?.trim() ? [{ orderNumber: { contains: query.search.trim(), mode: 'insensitive' as const } }] : []), ...(query.reviewOnly === 'true' ? [{ OR: [
   { execution: { settlementReviewRequired: true } },
   { executionOperations: { some: { kind: { in: ['RETURN', 'CANCEL_REMAINDER'] }, settlementStatus: { in: ['REVIEW_REQUIRED', 'PENDING'] } } } },
   { oneCFinance: { refundDue: { gt: 0 } } },
   { payments: { some: { metadata: { path: ['refundReconciliation', 'accountingReview'], equals: true } } } },
  ] }] : [])] };
  const total = await ctx.db.order.count({ where });
  const rows = await ctx.db.order.findMany({ where, include, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page-1)*limit, take: limit });
  return { items: rows.map(order => { const { requests, operations, ...summary } = this.view(order); return summary; }), total, page, limit };
 }); }
 request(actor: string, id: string, dto: CreateOneCRequestDto) { return this.run(actor, true, async ctx => {
  const tx = ctx.db;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
  const order = await tx.order.findFirst({ where: { AND: [orderAccessWhere(ctx), { id }] }, include });
  if (!order) throw new NotFoundException('Заказ не найден или недоступен');
  const requestHash = createHash('sha256').update(JSON.stringify({ kind: dto.kind, comment: dto.comment.trim(), operationId: dto.operationId || null, expectedUpdatedAt: dto.expectedUpdatedAt })).digest('hex');
  const previous = order.oneCRequests.find(r => r.requestKey === dto.requestKey);
  if (previous) { if (previous.requestHash !== requestHash) throw new ConflictException('Ключ запроса уже использован'); return { id: previous.id, repeated: true }; }
  if (!this.oneC) throw new ConflictException('Очередь обмена с 1С недоступна');
  if (order.updatedAt.getTime() !== new Date(dto.expectedUpdatedAt).getTime()) throw new ConflictException('Заказ изменился. Обновите карточку');
  if (!dto.comment.trim()) throw new BadRequestException('Укажите основание запроса');
  if (dto.operationId && (dto.kind !== 'RETURN_REVIEW' || !order.executionOperations.some(op => op.id === dto.operationId && ['RETURN','CANCEL_REMAINDER'].includes(op.kind)))) throw new BadRequestException('Документ отмены или возврата недоступен');
  const basisHash = settlementBasis(order);
  if (order.oneCRequests.some(r => ['PENDING','RECEIVED'].includes(r.status) && r.kind === dto.kind && r.operationId === (dto.operationId || null) && r.basisHash === basisHash)) throw new ConflictException('Такой запрос уже ожидает ответа 1С');
  const actorRow = await tx.user.findUniqueOrThrow({ where: { id: actor }, select: { firstName: true, lastName: true } });
  const request = await tx.oneCOrderRequest.create({ data: { orderId: id, kind: dto.kind, requestKey: dto.requestKey, requestHash, comment: dto.comment.trim(), operationId: dto.operationId, basisHash, sourceRevision: order.oneCFinance?.revision || 0, actorId: actor, actorName: [actorRow.firstName, actorRow.lastName].filter(Boolean).join(' ') || 'Сотрудник' } });
  await tx.order.update({ where: { id }, data: { isSynced1C: false } });
  await tx.auditLog.create({ data: { actorId: actor, resource: 'oms', resourceId: id, action: 'ONE_C_REQUEST', payload: { requestId: request.id, kind: request.kind } } });
  await this.oneC.stageOrderExport(tx, id, actor);
  return { id: request.id, repeated: false };
 }); }
 reviewRefund(actor: string, id: string, dto: ReviewRefundDto) { return this.run(actor, true, async ctx => {
  const tx = ctx.db;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
  const order = await tx.order.findFirst({ where: { AND: [orderAccessWhere(ctx), { id }] }, include });
  if (!order) throw new NotFoundException('Заказ не найден или недоступен');
  const payment = order.payments.find((item: any) => item.id === dto.paymentId);
  if (!payment) throw new NotFoundException('Платёж для сверки не найден');
  const metadata = payment.metadata && typeof payment.metadata === 'object' && !Array.isArray(payment.metadata) ? payment.metadata as Record<string, any> : {};
  const refund = metadata.refundReconciliation as Record<string, any> | undefined;
  if (!refund) throw new BadRequestException('По этому платежу нет подтверждённого провайдером возврата');
  if (refund.reviewedAt) {
   if (refund.reviewRequestKey === dto.requestKey) return { id: payment.id, reviewed: true, repeated: true };
   throw new ConflictException('Возврат уже сверен. Обновите данные заказа');
  }
  if (refund.accountingReview === false) throw new ConflictException('Этот возврат не требует ручной сверки');
  if (order.updatedAt.getTime() !== new Date(dto.expectedUpdatedAt).getTime()) throw new ConflictException('Заказ изменился. Обновите карточку');
  if (!dto.note.trim()) throw new BadRequestException('Укажите результат проверки чека, провайдера и учёта');
  const actorRow = await tx.user.findUniqueOrThrow({ where: { id: actor }, select: { firstName: true, lastName: true } });
  const actorName = [actorRow.firstName, actorRow.lastName].filter(Boolean).join(' ') || 'Сотрудник';
  const reviewedAt = new Date().toISOString();
  await tx.payment.update({ where: { id: payment.id }, data: { metadata: { ...metadata, refundReconciliation: { ...refund, accountingReview: false, reviewedAt, reviewedBy: actor, reviewNote: dto.note.trim(), reviewRequestKey: dto.requestKey } } } });
  await tx.order.update({ where: { id: order.id }, data: { updatedAt: new Date() } });
  await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: order.status, changedBy: actor, comment: `Возврат ${payment.provider} сверен с провайдером, чеком и учётом: ${dto.note.trim()}. Проверил: ${actorName}. Денежных операций CRM не выполняла.` } });
  await tx.auditLog.create({ data: { actorId: actor, resource: 'oms', resourceId: order.id, action: 'REFUND_REVIEWED', payload: { paymentId: payment.id, state: refund.state || 'REVIEW', refundedAmount: refund.refundedAmount ?? null, note: dto.note.trim() } } });
  return { id: payment.id, reviewed: true, repeated: false };
 }); }
}
