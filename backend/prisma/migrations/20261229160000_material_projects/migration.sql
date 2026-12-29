CREATE TABLE "CrmMaterialProject" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "ownerName" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmMaterialProject_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CrmMaterialLink" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmMaterialLink_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CrmMaterialLink_projectId_url_key" UNIQUE ("projectId", "url")
);

CREATE INDEX "CrmMaterialProject_ownerId_updatedAt_idx" ON "CrmMaterialProject"("ownerId", "updatedAt");
CREATE INDEX "CrmMaterialLink_projectId_position_id_idx" ON "CrmMaterialLink"("projectId", "position", "id");

ALTER TABLE "CrmMaterialLink" ADD CONSTRAINT "CrmMaterialLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "CrmMaterialProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
