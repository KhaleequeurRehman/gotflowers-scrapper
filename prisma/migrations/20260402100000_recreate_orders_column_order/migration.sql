-- Drop and recreate orders table with correct column order

DROP TABLE IF EXISTS "orders";

CREATE TABLE "orders" (
  "id"               SERIAL PRIMARY KEY,
  "order_id"         TEXT NOT NULL DEFAULT '',
  "order_number"     TEXT NOT NULL UNIQUE DEFAULT '',
  "order_status"     TEXT NOT NULL DEFAULT '',
  "recipient_name"   TEXT NOT NULL DEFAULT '',
  "recipient_phone"  TEXT NOT NULL DEFAULT '',
  "recipient_email"  TEXT NOT NULL DEFAULT '',
  "delivery_address1" TEXT NOT NULL DEFAULT '',
  "delivery_address2" TEXT NOT NULL DEFAULT '',
  "delivery_city"    TEXT NOT NULL DEFAULT '',
  "delivery_state"   TEXT NOT NULL DEFAULT '',
  "delivery_zip"     TEXT NOT NULL DEFAULT '',
  "delivery_date"    TEXT NOT NULL DEFAULT '',
  "delivery_time"    TEXT NOT NULL DEFAULT '',
  "total_amount"     TEXT NOT NULL DEFAULT '',
  "greeting_message" TEXT NOT NULL DEFAULT '',
  "instructions"     TEXT NOT NULL DEFAULT '',
  "instructions2"    TEXT NOT NULL DEFAULT '',
  "onfleet_task_id"  TEXT NOT NULL DEFAULT '',
  "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "orders_order_id_idx" ON "orders"("order_id");
CREATE INDEX "orders_delivery_date_idx" ON "orders"("delivery_date");
