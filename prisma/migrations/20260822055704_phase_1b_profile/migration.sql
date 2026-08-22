-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN "consentRevokedAt" DATETIME;
ALTER TABLE "UserProfile" ADD COLUMN "consentVersion" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "generalAvailability" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "phone" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "preferredContactMethod" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "willingnessToRelocate" BOOLEAN;

-- CreateTable
CREATE TABLE "ProfilePreferredLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'BOTH',
    "division" TEXT,
    "district" TEXT,
    "upazila" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProfilePreferredLocation_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProfileOpportunityType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    CONSTRAINT "ProfileOpportunityType_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_NotificationPreference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "referralUpdates" BOOLEAN NOT NULL DEFAULT true,
    "applicationUpdates" BOOLEAN NOT NULL DEFAULT true,
    "potentialMatches" BOOLEAN NOT NULL DEFAULT true,
    "opportunityDeadlines" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_NotificationPreference" ("applicationUpdates", "emailEnabled", "id", "inAppEnabled", "potentialMatches", "referralUpdates", "userId") SELECT "applicationUpdates", "emailEnabled", "id", "inAppEnabled", "potentialMatches", "referralUpdates", "userId" FROM "NotificationPreference";
DROP TABLE "NotificationPreference";
ALTER TABLE "new_NotificationPreference" RENAME TO "NotificationPreference";
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ProfilePreferredLocation_profileId_key_key" ON "ProfilePreferredLocation"("profileId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileOpportunityType_profileId_type_key" ON "ProfileOpportunityType"("profileId", "type");
