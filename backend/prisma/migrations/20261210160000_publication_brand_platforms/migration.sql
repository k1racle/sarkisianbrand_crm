ALTER TABLE "CrmPublication"
  ADD COLUMN "brand" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "platforms" TEXT[] NOT NULL DEFAULT '{}';

UPDATE "CrmPublication" SET "platforms" = ARRAY["platform"];
