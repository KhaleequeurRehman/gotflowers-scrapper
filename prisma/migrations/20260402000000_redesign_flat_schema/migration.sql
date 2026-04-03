-- DropIndex
DROP INDEX "orders_orderNumber_key";

-- AlterTable orders — drop all JSON blobs and old columns, add flat columns
ALTER TABLE "orders"
DROP COLUMN "billTo",
DROP COLUMN "createdAt",
DROP COLUMN "deliverTo",
DROP COLUMN "delivery",
DROP COLUMN "greetingMessage",
DROP COLUMN "hasNotes",
DROP COLUMN "onfleetTaskId",
DROP COLUMN "orderId",
DROP COLUMN "orderNumber",
DROP COLUMN "orderPlaced",
DROP COLUMN "orderStatus",
DROP COLUMN "orderType",
DROP COLUMN "payment",
DROP COLUMN "pickup",
DROP COLUMN "pricing",
DROP COLUMN "products",
DROP COLUMN "updatedAt",
ADD COLUMN "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "order_id"         TEXT NOT NULL DEFAULT '',
ADD COLUMN "order_number"     TEXT NOT NULL DEFAULT '',
ADD COLUMN "order_status"     TEXT NOT NULL DEFAULT '',
ADD COLUMN "recipient_name"   TEXT NOT NULL DEFAULT '',
ADD COLUMN "recipient_phone"  TEXT NOT NULL DEFAULT '',
ADD COLUMN "recipient_email"  TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_address1" TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_address2" TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_city"    TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_state"   TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_zip"     TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_date"    TEXT NOT NULL DEFAULT '',
ADD COLUMN "delivery_time"    TEXT NOT NULL DEFAULT '',
ADD COLUMN "total_amount"     TEXT NOT NULL DEFAULT '',
ADD COLUMN "greeting_message" TEXT NOT NULL DEFAULT '',
ADD COLUMN "onfleet_task_id"  TEXT NOT NULL DEFAULT '';

-- AlterTable scraping_logs — drop context and old camelCase columns, add flat columns
ALTER TABLE "scraping_logs"
DROP COLUMN "completedAt",
DROP COLUMN "context",
DROP COLUMN "createdAt",
DROP COLUMN "errorCode",
DROP COLUMN "errorMessage",
DROP COLUMN "startedAt",
DROP COLUMN "totalOrders",
ADD COLUMN "completed_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "error_code"    TEXT,
ADD COLUMN "error_message" TEXT,
ADD COLUMN "scrape_date"   TEXT NOT NULL DEFAULT '',
ADD COLUMN "started_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "total_orders"  INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders"("order_number");
CREATE INDEX "orders_order_id_idx" ON "orders"("order_id");
CREATE INDEX "orders_delivery_date_idx" ON "orders"("delivery_date");
