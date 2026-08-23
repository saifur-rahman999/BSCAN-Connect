-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "accessibilitySummary" TEXT;
ALTER TABLE "Organization" ADD COLUMN "organizationType" TEXT;
ALTER TABLE "Organization" ADD COLUMN "serviceAreaSummary" TEXT;

-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN "eligibilitySummary" TEXT;
