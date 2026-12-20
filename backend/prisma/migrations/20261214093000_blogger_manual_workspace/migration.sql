ALTER TABLE "PartnerParticipant"
  ADD COLUMN "instagram" TEXT NOT NULL DEFAULT '';

CREATE TABLE "PartnerAttachment" (
  "id" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "requestId" TEXT,
  "category" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdByName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartnerAttachment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PartnerAttachment_storageKey_key" ON "PartnerAttachment"("storageKey");
CREATE INDEX "PartnerAttachment_participantId_category_createdAt_idx" ON "PartnerAttachment"("participantId", "category", "createdAt");
CREATE INDEX "PartnerAttachment_requestId_category_idx" ON "PartnerAttachment"("requestId", "category");

ALTER TABLE "PartnerAttachment"
  ADD CONSTRAINT "PartnerAttachment_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "PartnerParticipant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
