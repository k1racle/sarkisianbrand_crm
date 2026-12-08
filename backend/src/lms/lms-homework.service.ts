import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HomeworkAssignmentDto, HomeworkReviewDto, HomeworkSubmissionDto } from './lms-homework.dto';

export class LmsHomeworkService {
  constructor(private readonly db: PrismaService) {}

  private assignmentView(assignment: any) {
    return assignment ? { id: assignment.id, lessonId: assignment.lessonId, instructions: assignment.instructions, dueAt: assignment.dueAt, isPublished: assignment.isPublished, revision: assignment.revision, updatedAt: assignment.updatedAt } : null;
  }
  async adminAssignment(lessonId: string) {
    const lesson = await this.db.lesson.findUnique({ where: { id: lessonId }, select: { id: true } });
    if (!lesson) throw new NotFoundException('Урок не найден');
    return this.assignmentView(await this.db.lessonAssignment.findUnique({ where: { lessonId } }));
  }
  async saveAssignment(lessonId: string, dto: HomeworkAssignmentDto) {
    const lesson = await this.db.lesson.findUnique({ where: { id: lessonId }, select: { id: true } });
    if (!lesson) throw new NotFoundException('Урок не найден');
    const instructions = dto.instructions.trim();
    if (!instructions) throw new BadRequestException('Введите текст задания');
    const dueAt = dto.dueAt ? new Date(dto.dueAt) : null;
    if (dueAt && !Number.isFinite(dueAt.getTime())) throw new BadRequestException('Некорректный срок задания');
    const current = await this.db.lessonAssignment.findUnique({ where: { lessonId } });
    if (current && dto.revision !== undefined && current.revision !== dto.revision) throw new ConflictException('Задание изменилось. Обновите форму');
    const saved = await this.db.lessonAssignment.upsert({ where: { lessonId }, create: { lessonId, instructions, dueAt, isPublished: dto.isPublished ?? false }, update: { instructions, dueAt, isPublished: dto.isPublished ?? current?.isPublished, revision: { increment: 1 } } });
    return this.assignmentView(saved);
  }
  private async studentLesson(userId: string, courseId: string, lessonId: string) {
    const lesson = await this.db.lesson.findFirst({ where: { id: lessonId, courseId, isPublished: true, course: { enrollments: { some: { userId, accessStatus: 'ACTIVE', OR: [{ accessExpiresAt: null }, { accessExpiresAt: { gt: new Date() } }] } } } }, select: { id: true } });
    if (!lesson) throw new NotFoundException('Урок недоступен');
  }
  private submissionView(submission: any) {
    return submission ? { id: submission.id, body: submission.body, link: submission.link, status: submission.status, feedback: submission.feedback, revision: submission.revision, submittedAt: submission.submittedAt, updatedAt: submission.updatedAt, reviewedAt: submission.reviewedAt, user: submission.user ? { id: submission.user.id, name: [submission.user.firstName, submission.user.lastName].filter(Boolean).join(' ') || submission.user.email } : undefined } : null;
  }
  async studentAssignment(userId: string, courseId: string, lessonId: string) {
    await this.studentLesson(userId, courseId, lessonId);
    const assignment = await this.db.lessonAssignment.findFirst({ where: { lessonId, isPublished: true }, include: { submissions: { where: { userId } } } });
    return { assignment: this.assignmentView(assignment), submission: this.submissionView(assignment?.submissions[0]) };
  }
  async submit(userId: string, courseId: string, lessonId: string, dto: HomeworkSubmissionDto) {
    await this.studentLesson(userId, courseId, lessonId);
    const assignment = await this.db.lessonAssignment.findFirst({ where: { lessonId, isPublished: true } });
    if (!assignment) throw new NotFoundException('Домашнее задание недоступно');
    const body = dto.body.trim(), link = dto.link?.trim() || null;
    if (!body) throw new BadRequestException('Введите ответ на задание');
    if (link && !/^https?:\/\//i.test(link)) throw new BadRequestException('Ссылка должна начинаться с http:// или https://');
    const current = await this.db.lessonSubmission.findUnique({ where: { assignmentId_userId: { assignmentId: assignment.id, userId } } });
    if (current?.status === 'ACCEPTED') throw new ConflictException('Задание уже принято преподавателем');
    const saved = await this.db.lessonSubmission.upsert({ where: { assignmentId_userId: { assignmentId: assignment.id, userId } }, create: { assignmentId: assignment.id, userId, body, link }, update: { body, link, status: 'SUBMITTED', feedback: null, reviewedById: null, reviewedAt: null, submittedAt: new Date(), revision: { increment: 1 } } });
    return this.submissionView(saved);
  }
  async submissions(lessonId: string) {
    const assignment = await this.db.lessonAssignment.findUnique({ where: { lessonId }, include: { submissions: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } }, orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }] } } });
    return { assignment: this.assignmentView(assignment), submissions: assignment?.submissions.map(item => this.submissionView(item)) || [] };
  }
  async review(id: string, actorId: string, dto: HomeworkReviewDto) {
    const current = await this.db.lessonSubmission.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Ответ ученика не найден');
    if (dto.expectedRevision !== current.revision) throw new ConflictException('Ответ изменился. Обновите список');
    if (dto.status === 'RETURNED' && !dto.feedback?.trim()) throw new BadRequestException('При возврате на доработку укажите комментарий');
    const updated = await this.db.lessonSubmission.update({ where: { id }, data: { status: dto.status, feedback: dto.feedback?.trim() || null, reviewedById: actorId, reviewedAt: new Date(), revision: { increment: 1 } } });
    return this.submissionView(updated);
  }
}
