-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "orderStatus" TEXT NOT NULL,
    "orderType" TEXT NOT NULL,
    "hasNotes" TEXT NOT NULL,
    "deliverTo" JSONB NOT NULL,
    "pickup" JSONB NOT NULL,
    "billTo" JSONB NOT NULL,
    "delivery" JSONB NOT NULL,
    "orderPlaced" JSONB NOT NULL,
    "products" JSONB NOT NULL,
    "pricing" JSONB NOT NULL,
    "greetingMessage" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "instructions2" TEXT NOT NULL,
    "payment" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "orders_orderId_key" ON "orders"("orderId");
