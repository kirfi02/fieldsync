/*
  Warnings:

  - You are about to drop the column `assignedById` on the `Assignment` table. All the data in the column will be lost.
  - You are about to drop the column `formVersionId` on the `Assignment` table. All the data in the column will be lost.
  - You are about to drop the column `actorUserId` on the `AuditLog` table. All the data in the column will be lost.
  - You are about to drop the column `entityId` on the `AuditLog` table. All the data in the column will be lost.
  - You are about to drop the column `entityType` on the `AuditLog` table. All the data in the column will be lost.
  - You are about to drop the column `invitedById` on the `Invitation` table. All the data in the column will be lost.
  - You are about to drop the column `assignmentId` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `clientCreatedAt` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `formVersionId` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `idempotencyKey` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `payload` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `serverReceivedAt` on the `Submission` table. All the data in the column will be lost.
  - You are about to drop the column `submittedById` on the `Submission` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId,organisationId]` on the table `Membership` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `createdById` to the `Assignment` table without a default value. This is not possible if the table is not empty.
  - Added the required column `resourceType` to the `AuditLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `AuditLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `senderId` to the `Invitation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `createdById` to the `Submission` table without a default value. This is not possible if the table is not empty.
  - Added the required column `data` to the `Submission` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Submission` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Assignment" DROP CONSTRAINT "Assignment_assignedById_fkey";

-- DropForeignKey
ALTER TABLE "Assignment" DROP CONSTRAINT "Assignment_formId_organisationId_fkey";

-- DropForeignKey
ALTER TABLE "Assignment" DROP CONSTRAINT "Assignment_formVersionId_formId_fkey";

-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_actorUserId_fkey";

-- DropForeignKey
ALTER TABLE "Invitation" DROP CONSTRAINT "Invitation_invitedById_fkey";

-- DropForeignKey
ALTER TABLE "Submission" DROP CONSTRAINT "Submission_assignmentId_organisationId_formId_formVersionI_fkey";

-- DropForeignKey
ALTER TABLE "Submission" DROP CONSTRAINT "Submission_formId_organisationId_fkey";

-- DropForeignKey
ALTER TABLE "Submission" DROP CONSTRAINT "Submission_formVersionId_formId_fkey";

-- DropForeignKey
ALTER TABLE "Submission" DROP CONSTRAINT "Submission_submittedById_fkey";

-- DropIndex
DROP INDEX "Assignment_id_organisationId_formId_formVersionId_key";

-- DropIndex
DROP INDEX "Assignment_organisationId_assigneeId_status_idx";

-- DropIndex
DROP INDEX "AuditLog_entityType_entityId_idx";

-- DropIndex
DROP INDEX "Form_id_organisationId_key";

-- DropIndex
DROP INDEX "FormVersion_id_formId_key";

-- DropIndex
DROP INDEX "Membership_organisationId_userId_key";

-- DropIndex
DROP INDEX "Membership_userId_status_idx";

-- DropIndex
DROP INDEX "Submission_organisationId_formId_serverReceivedAt_idx";

-- DropIndex
DROP INDEX "Submission_organisationId_idempotencyKey_key";

-- DropIndex
DROP INDEX "Submission_submittedById_serverReceivedAt_idx";

-- AlterTable
ALTER TABLE "Assignment" DROP COLUMN "assignedById",
DROP COLUMN "formVersionId",
ADD COLUMN     "createdById" UUID NOT NULL;

-- AlterTable
ALTER TABLE "AuditLog" DROP COLUMN "actorUserId",
DROP COLUMN "entityId",
DROP COLUMN "entityType",
ADD COLUMN     "resourceId" TEXT,
ADD COLUMN     "resourceType" TEXT NOT NULL,
ADD COLUMN     "userId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Invitation" DROP COLUMN "invitedById",
ADD COLUMN     "revokedAt" TIMESTAMP(3),
ADD COLUMN     "senderId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Submission" DROP COLUMN "assignmentId",
DROP COLUMN "clientCreatedAt",
DROP COLUMN "formVersionId",
DROP COLUMN "idempotencyKey",
DROP COLUMN "payload",
DROP COLUMN "serverReceivedAt",
DROP COLUMN "submittedById",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "createdById" UUID NOT NULL,
ADD COLUMN     "data" JSONB NOT NULL,
ADD COLUMN     "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "syncedAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_expiresAt_idx" ON "Session"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Assignment_organisationId_status_idx" ON "Assignment"("organisationId", "status");

-- CreateIndex
CREATE INDEX "Assignment_assigneeId_status_idx" ON "Assignment"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "Assignment_formId_idx" ON "Assignment"("formId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_resourceType_resourceId_idx" ON "AuditLog"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "FormVersion_formId_publishedAt_idx" ON "FormVersion"("formId", "publishedAt");

-- CreateIndex
CREATE INDEX "Invitation_expiresAt_idx" ON "Invitation"("expiresAt");

-- CreateIndex
CREATE INDEX "Membership_organisationId_role_idx" ON "Membership"("organisationId", "role");

-- CreateIndex
CREATE INDEX "Membership_organisationId_status_idx" ON "Membership"("organisationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_organisationId_key" ON "Membership"("userId", "organisationId");

-- CreateIndex
CREATE INDEX "Submission_organisationId_submittedAt_idx" ON "Submission"("organisationId", "submittedAt");

-- CreateIndex
CREATE INDEX "Submission_formId_submittedAt_idx" ON "Submission"("formId", "submittedAt");

-- CreateIndex
CREATE INDEX "Submission_createdById_submittedAt_idx" ON "Submission"("createdById", "submittedAt");

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
