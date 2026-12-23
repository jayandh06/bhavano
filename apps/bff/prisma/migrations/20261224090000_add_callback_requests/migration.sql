-- CreateTable
CREATE TABLE "CallbackRequest" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "visitDate" DATE,
    "visitSlot" TEXT,
    "moveInDate" DATE,
    "sharingType" TEXT,
    "buyTimeline" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "ownerOpenedAt" TIMESTAMP(3),
    "ownerContactedAt" TIMESTAMP(3),
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CallbackRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallbackRequestSetting" (
    "id" TEXT NOT NULL,
    "pg" BOOLEAN NOT NULL DEFAULT false,
    "rent" BOOLEAN NOT NULL DEFAULT false,
    "sell" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallbackRequestSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CallbackRequest_listingId_confirmedAt_idx" ON "CallbackRequest"("listingId", "confirmedAt");

-- CreateIndex
CREATE INDEX "CallbackRequest_phone_createdAt_idx" ON "CallbackRequest"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "CallbackRequest_createdAt_idx" ON "CallbackRequest"("createdAt");

-- AddForeignKey
ALTER TABLE "CallbackRequest" ADD CONSTRAINT "CallbackRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

