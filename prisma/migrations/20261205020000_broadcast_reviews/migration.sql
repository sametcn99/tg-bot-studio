-- CreateTable
CREATE TABLE "broadcast_reviews" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bot_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "request_json" TEXT,
    "result_ids" TEXT,
    CONSTRAINT "broadcast_reviews_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "broadcast_review_members" (
    "review_id" TEXT NOT NULL,
    "bot_id" TEXT NOT NULL,
    "telegram_id" BIGINT NOT NULL,

    PRIMARY KEY ("review_id", "telegram_id"),
    CONSTRAINT "broadcast_review_members_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "broadcast_reviews" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "broadcast_review_members_bot_id_telegram_id_fkey" FOREIGN KEY ("bot_id", "telegram_id") REFERENCES "bot_users" ("bot_id", "telegram_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "broadcast_reviews_bot_id_created_at_idx" ON "broadcast_reviews"("bot_id", "created_at");

-- CreateIndex
CREATE INDEX "broadcast_review_members_bot_id_telegram_id_idx" ON "broadcast_review_members"("bot_id", "telegram_id");
