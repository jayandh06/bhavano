-- AlterTable
ALTER TABLE "OwnerAlertPreference" ADD COLUMN     "offChannels" TEXT[] DEFAULT ARRAY[]::TEXT[];
