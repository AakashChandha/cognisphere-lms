/*
  Warnings:

  - Added the required column `coordinator_signature` to the `certificates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `director_signature` to the `certificates` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "coordinator_signature" TEXT NOT NULL,
ADD COLUMN     "director_signature" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "user_signatures" (
    "user_id" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_signatures_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "user_signatures" ADD CONSTRAINT "user_signatures_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
