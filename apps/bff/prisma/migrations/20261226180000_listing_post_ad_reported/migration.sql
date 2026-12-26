-- AlterTable
ALTER TABLE "Listing" ADD COLUMN "adsTrackingRefused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "postAdReportedAt" TIMESTAMP(3);
