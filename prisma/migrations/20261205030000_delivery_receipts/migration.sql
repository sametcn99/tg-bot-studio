CREATE TABLE "delivery_receipts" (
    "bot_id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "message_id" INTEGER,
    PRIMARY KEY ("bot_id", "scope", "request_id"),
    FOREIGN KEY ("bot_id") REFERENCES "bots" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
