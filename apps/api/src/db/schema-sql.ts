// PostgreSQL DDL matching prisma/schema.prisma exactly.
// Used when bootstrapping embedded PGlite PostgreSQL locally or in tests.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "lat" DOUBLE PRECISION,
  "lng" DOUBLE PRECISION,
  "diet" TEXT NOT NULL DEFAULT 'veg',
  "allergens" TEXT[] NOT NULL DEFAULT '{}',
  "defaultBudget" INTEGER NOT NULL DEFAULT 500,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "User_city_idx" ON "User"("city");

CREATE TABLE IF NOT EXISTS "Restaurant" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "cuisine" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "rating" DOUBLE PRECISION NOT NULL,
  "openHours" TEXT NOT NULL,
  "isOpen" BOOLEAN NOT NULL DEFAULT TRUE,
  "priceBand" INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS "Restaurant_city_idx" ON "Restaurant"("city");
CREATE INDEX IF NOT EXISTS "Restaurant_cuisine_idx" ON "Restaurant"("cuisine");
CREATE INDEX IF NOT EXISTS "Restaurant_isOpen_idx" ON "Restaurant"("isOpen");
CREATE INDEX IF NOT EXISTS "Restaurant_rating_idx" ON "Restaurant"("rating");
CREATE INDEX IF NOT EXISTS "Restaurant_city_cuisine_isOpen_idx" ON "Restaurant"("city", "cuisine", "isOpen");

CREATE TABLE IF NOT EXISTS "Dish" (
  "id" TEXT PRIMARY KEY,
  "restaurantId" TEXT NOT NULL REFERENCES "Restaurant"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "vegType" TEXT NOT NULL,
  "jainFriendly" BOOLEAN NOT NULL DEFAULT FALSE,
  "spiceLevel" INTEGER NOT NULL DEFAULT 1,
  "allergens" TEXT[] NOT NULL DEFAULT '{}',
  "price" INTEGER NOT NULL,
  "prepMinutes" INTEGER NOT NULL,
  "rating" DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS "Dish_restaurantId_idx" ON "Dish"("restaurantId");
CREATE INDEX IF NOT EXISTS "Dish_vegType_idx" ON "Dish"("vegType");
CREATE INDEX IF NOT EXISTS "Dish_jainFriendly_idx" ON "Dish"("jainFriendly");
CREATE INDEX IF NOT EXISTS "Dish_price_idx" ON "Dish"("price");
CREATE INDEX IF NOT EXISTS "Dish_spiceLevel_idx" ON "Dish"("spiceLevel");

CREATE TABLE IF NOT EXISTS "Cart" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "restaurantId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "Cart_userId_status_idx" ON "Cart"("userId", "status");

CREATE TABLE IF NOT EXISTS "CartItem" (
  "id" TEXT PRIMARY KEY,
  "cartId" TEXT NOT NULL REFERENCES "Cart"("id") ON DELETE CASCADE,
  "dishId" TEXT NOT NULL REFERENCES "Dish"("id") ON DELETE CASCADE,
  "quantity" INTEGER NOT NULL,
  "unitPrice" INTEGER NOT NULL,
  UNIQUE("cartId", "dishId")
);
CREATE INDEX IF NOT EXISTS "CartItem_cartId_idx" ON "CartItem"("cartId");

CREATE TABLE IF NOT EXISTS "Order" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "restaurantId" TEXT NOT NULL REFERENCES "Restaurant"("id"),
  "status" TEXT NOT NULL DEFAULT 'PLACED',
  "deliveryAddress" TEXT NOT NULL,
  "deliveryInstructions" TEXT,
  "subtotal" INTEGER NOT NULL,
  "deliveryFee" INTEGER NOT NULL,
  "total" INTEGER NOT NULL,
  "estimatedDeliveryMinutes" INTEGER NOT NULL,
  "cancelReason" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_status_idx" ON "Order"("status");

CREATE TABLE IF NOT EXISTS "OrderItem" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
  "dishId" TEXT NOT NULL REFERENCES "Dish"("id"),
  "dishNameSnapshot" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitPrice" INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");

CREATE TABLE IF NOT EXISTS "OrderConfirmation" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "cartId" TEXT NOT NULL REFERENCES "Cart"("id") ON DELETE CASCADE,
  "restaurantId" TEXT NOT NULL,
  "cartSnapshot" JSONB NOT NULL,
  "subtotal" INTEGER NOT NULL,
  "deliveryFee" INTEGER NOT NULL,
  "total" INTEGER NOT NULL,
  "deliveryInstructions" TEXT,
  "acknowledgedHighTotal" BOOLEAN NOT NULL DEFAULT FALSE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "usedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "OrderConfirmation_userId_expiresAt_idx" ON "OrderConfirmation"("userId", "expiresAt");
CREATE INDEX IF NOT EXISTS "OrderConfirmation_cartId_idx" ON "OrderConfirmation"("cartId");

CREATE TABLE IF NOT EXISTS "Conversation" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL DEFAULT 'New Conversation',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "Conversation_userId_updatedAt_idx" ON "Conversation"("userId", "updatedAt");

CREATE TABLE IF NOT EXISTS "Message" (
  "id" TEXT PRIMARY KEY,
  "conversationId" TEXT NOT NULL REFERENCES "Conversation"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "toolTraces" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");
`;
