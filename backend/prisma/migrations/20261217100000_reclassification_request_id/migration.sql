ALTER TABLE "ProductClassificationReclassificationRun" ADD COLUMN "requestId" TEXT;
ALTER TABLE "ProductClassificationReclassificationRun" ADD COLUMN "recoveryEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductClassificationReclassificationRun" ADD COLUMN "targetItemIds" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "ProductClassificationReclassificationRun" ADD COLUMN "nextItemIndex" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "ProductClassificationReclassificationRun_familyGroupId_requestId_key"
  ON "ProductClassificationReclassificationRun"("familyGroupId", "requestId");

CREATE UNIQUE INDEX "reclassification_one_active_per_family"
  ON "ProductClassificationReclassificationRun"("familyGroupId")
  WHERE "completedAt" IS NULL AND "recoveryEnabled" = true;
