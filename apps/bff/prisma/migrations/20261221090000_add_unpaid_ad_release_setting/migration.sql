-- CreateTable
CREATE TABLE "UnpaidAdReleaseSetting" (
    "id" TEXT NOT NULL,
    "nudgesEnabled" BOOLEAN NOT NULL DEFAULT true,
    "nudge1AfterHours" INTEGER NOT NULL DEFAULT 3,
    "nudge2AfterHours" INTEGER NOT NULL DEFAULT 24,
    "nudge3AfterHours" INTEGER NOT NULL DEFAULT 72,
    "autoReleaseEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoReleaseAfterHours" INTEGER NOT NULL DEFAULT 72,
    "autoReleaseIncludePreviewOnly" BOOLEAN NOT NULL DEFAULT false,
    "autoReleaseFrom" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnpaidAdReleaseSetting_pkey" PRIMARY KEY ("id")
);
