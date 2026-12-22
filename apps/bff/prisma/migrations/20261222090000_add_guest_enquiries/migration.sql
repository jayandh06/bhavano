-- CreateTable
CREATE TABLE "GuestEnquiry" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "moveInDate" DATE,
    "message" TEXT,
    "codeHash" TEXT NOT NULL,
    "codeExpires" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestEnquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuestEnquiry_email_createdAt_idx" ON "GuestEnquiry"("email", "createdAt");

-- CreateIndex
CREATE INDEX "GuestEnquiry_listingId_idx" ON "GuestEnquiry"("listingId");

-- CreateIndex
CREATE INDEX "GuestEnquiry_createdAt_idx" ON "GuestEnquiry"("createdAt");

-- AddForeignKey
ALTER TABLE "GuestEnquiry" ADD CONSTRAINT "GuestEnquiry_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
