CREATE TABLE "PartnerDocumentSigning" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "sendCount" INTEGER NOT NULL DEFAULT 1,
  "maxAttempts" INTEGER NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  "requestKey" TEXT NOT NULL,
  CONSTRAINT "PartnerDocumentSigning_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PartnerDocumentSigning_requestKey_key" UNIQUE ("requestKey")
);
CREATE INDEX "PartnerDocumentSigning_documentId_status_idx" ON "PartnerDocumentSigning" ("documentId", "status");
ALTER TABLE "PartnerDocumentSigning" ADD CONSTRAINT "PartnerDocumentSigning_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "PartnerGeneratedDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PartnerDocumentSigning" ADD CONSTRAINT "PartnerDocumentSigning_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "PartnerParticipant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
