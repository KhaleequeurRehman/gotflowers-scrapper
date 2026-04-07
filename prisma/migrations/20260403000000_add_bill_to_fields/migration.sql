-- Add billTo fields to orders table
ALTER TABLE "orders"
ADD COLUMN "bill_to_name"  TEXT NOT NULL DEFAULT '',
ADD COLUMN "bill_to_email" TEXT NOT NULL DEFAULT '',
ADD COLUMN "bill_to_phone" TEXT NOT NULL DEFAULT '';
