-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "googleBillingToken" TEXT,
ADD COLUMN     "googleReportAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "googleReportError" TEXT,
ADD COLUMN     "googleReportedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PaymentRefund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "refundedAt" TIMESTAMP(3) NOT NULL,
    "googleReportedAt" TIMESTAMP(3),
    "googleReportAttempts" INTEGER NOT NULL DEFAULT 0,
    "googleReportError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentRefund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentRefund_paymentId_idx" ON "PaymentRefund"("paymentId");

-- AddForeignKey
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
