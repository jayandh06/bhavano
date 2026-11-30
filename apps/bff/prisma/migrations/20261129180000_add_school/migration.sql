-- CreateTable
CREATE TABLE "School" (
    "id" TEXT NOT NULL,
    "districtId" TEXT NOT NULL,
    "districtName" TEXT NOT NULL,
    "stateFips" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "officialName" TEXT NOT NULL,
    "lowGrade" INTEGER,
    "highGrade" INTEGER,
    "elementary" BOOLEAN NOT NULL,
    "middle" BOOLEAN NOT NULL,
    "high" BOOLEAN NOT NULL,
    "dataYear" INTEGER NOT NULL,

    CONSTRAINT "School_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "School_districtId_idx" ON "School"("districtId");

-- CreateIndex
CREATE INDEX "School_stateFips_idx" ON "School"("stateFips");
