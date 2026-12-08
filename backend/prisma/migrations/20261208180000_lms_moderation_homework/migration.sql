ALTER TABLE "LmsLiveMessage"
ADD COLUMN "hiddenAt" TIMESTAMP(3),
ADD COLUMN "hiddenBy" TEXT,
ADD COLUMN "hiddenReason" TEXT;

CREATE TABLE "LessonAssignment" (
  "id" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "instructions" TEXT NOT NULL,
  "dueAt" TIMESTAMP(3),
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LessonAssignment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LessonAssignment_lessonId_key" UNIQUE ("lessonId")
);

CREATE TABLE "LessonSubmission" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "link" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "feedback" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "LessonSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LessonSubmission_assignmentId_userId_key" UNIQUE ("assignmentId", "userId")
);
CREATE INDEX "LessonSubmission_assignmentId_status_idx" ON "LessonSubmission" ("assignmentId", "status");
CREATE INDEX "LessonSubmission_userId_idx" ON "LessonSubmission" ("userId");

ALTER TABLE "LessonAssignment" ADD CONSTRAINT "LessonAssignment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonSubmission" ADD CONSTRAINT "LessonSubmission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "LessonAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonSubmission" ADD CONSTRAINT "LessonSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonSubmission" ADD CONSTRAINT "LessonSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
