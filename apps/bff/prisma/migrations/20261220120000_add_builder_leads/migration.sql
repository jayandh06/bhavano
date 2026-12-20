-- CreateTable
CREATE TABLE "BuilderLead" (
    "id" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "projectName" TEXT,
    "companyWebsite" TEXT,
    "message" TEXT,
    "consentText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuilderLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BuilderLead_email_company_key" ON "BuilderLead"("email", "company");

-- CreateIndex
CREATE INDEX "BuilderLead_createdAt_idx" ON "BuilderLead"("createdAt");
