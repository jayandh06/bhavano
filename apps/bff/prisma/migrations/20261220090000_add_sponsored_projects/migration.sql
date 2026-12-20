-- CreateTable
CREATE TABLE "ProjectEnquiry" (
    "id" TEXT NOT NULL,
    "projectSlug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "consentText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectEnquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SponsorStat" (
    "day" DATE NOT NULL,
    "projectSlug" TEXT NOT NULL,
    "placement" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SponsorStat_pkey" PRIMARY KEY ("day","projectSlug","placement")
);

-- CreateIndex
CREATE INDEX "ProjectEnquiry_createdAt_idx" ON "ProjectEnquiry"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectEnquiry_projectSlug_phone_key" ON "ProjectEnquiry"("projectSlug", "phone");
