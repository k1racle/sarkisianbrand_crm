import { LmsHomeworkService } from './lms-homework.service';

describe('LMS homework', () => {
  function fixture() {
    const state: any = { assignment: null, submission: null };
    const db: any = {
      lesson: { findUnique: jest.fn(async () => ({ id: 'lesson-1' })), findFirst: jest.fn(async () => ({ id: 'lesson-1' })) },
      lessonAssignment: {
        findUnique: jest.fn(async () => state.assignment),
        findFirst: jest.fn(async () => state.assignment?.isPublished ? state.assignment : null),
        upsert: jest.fn(async ({ create, update }: any) => {
          state.assignment = state.assignment ? { ...state.assignment, ...update, revision: state.assignment.revision + 1 } : { id: 'assignment-1', revision: 1, ...create };
          return state.assignment;
        }),
      },
      lessonSubmission: {
        findUnique: jest.fn(async () => state.submission),
        upsert: jest.fn(async ({ create, update }: any) => {
          state.submission = state.submission ? { ...state.submission, ...update, revision: state.submission.revision + 1 } : { id: 'submission-1', revision: 1, status: 'SUBMITTED', ...create };
          return state.submission;
        }),
        update: jest.fn(async ({ data }: any) => { Object.assign(state.submission, data); return state.submission; }),
      },
    };
    return { db, state, service: new LmsHomeworkService(db) };
  }

  it('publishes an assignment and accepts a student submission', async () => {
    const f = fixture();
    await f.service.saveAssignment('lesson-1', { instructions: 'Собрать коллекцию', isPublished: true });
    const result = await f.service.submit('student-1', 'course-1', 'lesson-1', { body: 'Готово', link: 'https://example.test/work' });
    expect(result).toMatchObject({ status: 'SUBMITTED', body: 'Готово' });
    expect(f.state.submission.userId).toBe('student-1');
  });

  it('reviews the exact submitted revision and requires feedback on return', async () => {
    const f = fixture();
    await f.service.saveAssignment('lesson-1', { instructions: 'Задание', isPublished: true });
    await f.service.submit('student-1', 'course-1', 'lesson-1', { body: 'Ответ' });
    await expect(f.service.review('submission-1', 'teacher-1', { status: 'RETURNED', expectedRevision: 1 })).rejects.toMatchObject({ status: 400 });
    await expect(f.service.review('submission-1', 'teacher-1', { status: 'ACCEPTED', feedback: 'Отлично', expectedRevision: 1 })).resolves.toMatchObject({ status: 'ACCEPTED', feedback: 'Отлично' });
    expect(f.state.submission.reviewedById).toBe('teacher-1');
    await expect(f.service.review('submission-1', 'teacher-1', { status: 'ACCEPTED', expectedRevision: 1 })).rejects.toMatchObject({ status: 409 });
  });

  it('rejects an empty response and does not overwrite an accepted submission', async () => {
    const f = fixture();
    await f.service.saveAssignment('lesson-1', { instructions: 'Задание', isPublished: true });
    await expect(f.service.submit('student-1', 'course-1', 'lesson-1', { body: ' ' })).rejects.toMatchObject({ status: 400 });
    await f.service.submit('student-1', 'course-1', 'lesson-1', { body: 'Готово' });
    await f.service.review('submission-1', 'teacher-1', { status: 'ACCEPTED', expectedRevision: 1 });
    await expect(f.service.submit('student-1', 'course-1', 'lesson-1', { body: 'Новая версия' })).rejects.toMatchObject({ status: 409 });
  });
});
