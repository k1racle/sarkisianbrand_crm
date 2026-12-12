ALTER TABLE "PartnerParticipant"
  ADD COLUMN "collaborationType" TEXT,
  ADD COLUMN "birthDate" DATE,
  ADD COLUMN "shippingAddress" TEXT NOT NULL DEFAULT '';

CREATE TABLE "PartnerContentItem" (
  "id" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "dueDate" DATE NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "submittedAt" TIMESTAMP(3),
  "publishedUrl" TEXT NOT NULL DEFAULT '',
  "movedFromDate" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PartnerContentItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PartnerContentItem_participantId_dueDate_idx"
  ON "PartnerContentItem"("participantId", "dueDate");

ALTER TABLE "PartnerContentItem"
  ADD CONSTRAINT "PartnerContentItem_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "PartnerParticipant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PartnerShipmentRequest" (
  "id" TEXT NOT NULL,
  "requestKey" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "memoNumber" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING_SIGNATURE',
  "approvalTaskId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdByName" TEXT NOT NULL,
  "signedById" TEXT,
  "signedByName" TEXT,
  "signedAt" TIMESTAMP(3),
  "orderId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PartnerShipmentRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PartnerShipmentRequest_requestKey_key" ON "PartnerShipmentRequest"("requestKey");
CREATE UNIQUE INDEX "PartnerShipmentRequest_memoNumber_key" ON "PartnerShipmentRequest"("memoNumber");
CREATE UNIQUE INDEX "PartnerShipmentRequest_approvalTaskId_key" ON "PartnerShipmentRequest"("approvalTaskId");
CREATE UNIQUE INDEX "PartnerShipmentRequest_orderId_key" ON "PartnerShipmentRequest"("orderId");
CREATE INDEX "PartnerShipmentRequest_participantId_createdAt_idx" ON "PartnerShipmentRequest"("participantId", "createdAt");
CREATE INDEX "PartnerShipmentRequest_status_createdAt_idx" ON "PartnerShipmentRequest"("status", "createdAt");

ALTER TABLE "PartnerShipmentRequest"
  ADD CONSTRAINT "PartnerShipmentRequest_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "PartnerParticipant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
